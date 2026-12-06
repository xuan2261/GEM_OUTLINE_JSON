/**
 * PPT-Master Handoff Exporter - Read-only deterministic Markdown handoff adapter.
 *
 * Emits a self-contained Stage 4A Markdown specification (`*-ppt-master-handoff.md`)
 * designed to be fed directly into an independently installed `hugohe3/ppt-master`
 * agent session (zero vendoring, zero runtime coupling).
 */

import { mkdir, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import type { NormalizedSlideData, SlideData, SlideItem } from '../schema-validator.js';
import { getTheme, getThemeNames, parseColor, type ColorPalette } from './themes.js';

export interface PptMasterExportResult {
  path: string;
  slides: number;
  markdown: string;
}

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
const KNOWN_THEMES = new Set<string>(getThemeNames());
const SKIP_SPEC_KEYS = new Set([
  '_purpose',
  'id',
  'from',
  'to',
  'direction',
  'layoutHint',
  'shape',
  'type',
  'theme',
  'renderFormat',
]);

/**
 * Match genuine mathematical notation (operators, powers, trig/log/frac functions,
 * LaTeX `$...$`, bitwise/modulo/multi-term equations) while avoiding false positives
 * on prose arrows (`→`) or bare status flags (`C=1`, `V=0`).
 */
const MATH_CORE_RE = new RegExp(
  [
    '[∑∫√±≤≥≠≈×÷²³ⁿ≪≫∞∂∈∉⊂⊃∪∩⊕τπΩμΣΔλφωθαβγ]',
    '(?:[A-Za-z0-9)\\]]\\s*\\^\\s*(?:[A-Za-z0-9(\\-−]|\\{)|\\b2\\^)',
    '\\\\(?:frac|sqrt|sum|int|alpha|beta|gamma|tau|pi|omega|cdot|times|bmod|pmod)\\b',
    '\\b(?:sin|cos|tan|log|ln)(?:_?\\d+)?\\s*\\(',
    '\\b(?:log_?\\d+)\\b',
    '\\bfrac\\s*[({]',
    '[A-Za-z0-9_)\\]][ \\t]+(?:XOR|mod)[ \\t]+[A-Za-z0-9_(~\\[]',
  ].join('|')
);

const EQUATION_WINDOW_CHARS = 80;
const PROSE_SLASH_PAIRS = new Set([
  'i/o',
  'r/w',
  's/n',
  'ac/dc',
  'tcp/ip',
  'http/https',
  'and/or',
  'or/and',
  'on/off',
  'in/out',
  'yes/no',
  'true/false',
  'read/write',
  'input/output',
  'set/reset',
  'high/low',
  'up/down',
  'master/slave',
  'client/server',
]);
const COMPACT_SUB_OPERAND_RE = /^(?:\d+(?:\.\d+)?|[A-Za-z](?:_[A-Za-z0-9]+)?)$/;
const PURE_ALPHA_3PLUS_RE = /^[A-Za-z]{3,}$/;
const URL_OR_QUERY_LHS_RE = /(?:[A-Za-z][A-Za-z0-9+.-]*:\/\/\S*|[?&/:@][A-Za-z0-9_.-]*)[ \t]*$/;

function isAsciiIdentChar(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (
    (c >= 48 && c <= 57) || // 0-9
    (c >= 65 && c <= 90) || // A-Z
    (c >= 97 && c <= 122) || // a-z
    c === 95 // _
  );
}

interface ParsedMathAtom {
  end: number;
  atom: string;
  innerGroup?: string;
}

function parseMathAtomAt(expr: string, start: number): ParsedMathAtom | null {
  const len = expr.length;
  let i = start;

  // Optional unary prefix (+, -, −, ~)
  let unaryCount = 0;
  while (
    i < len &&
    unaryCount < 2 &&
    (expr[i] === '+' || expr[i] === '-' || expr[i] === '−' || expr[i] === '~')
  ) {
    unaryCount++;
    i++;
    while (i < len && (expr[i] === ' ' || expr[i] === '\t')) i++;
  }
  if (i >= len) return null;

  // Reject if preceded immediately by a non-ASCII letter (e.g. inside a Vietnamese word)
  if (start > 0 && expr.charCodeAt(start - 1) > 127 && expr[start - 1] !== '−') {
    return null;
  }

  const ch = expr[i];
  if (ch === '(' || ch === '[') {
    const closeCh = ch === '(' ? ')' : ']';
    let depth = 1;
    let j = i + 1;
    while (j < len && j - i <= 64) {
      const cj = expr[j];
      if (cj === '\n' || cj === '=') return null;
      if (cj === ch) depth++;
      else if (cj === closeCh) {
        depth--;
        if (depth === 0) {
          return {
            end: j + 1,
            atom: expr.slice(i, j + 1),
            innerGroup: expr.slice(i + 1, j),
          };
        }
      }
      j++;
    }
    return null;
  }

  if (!isAsciiIdentChar(ch)) {
    return null;
  }

  let j = i;
  while (j < len && isAsciiIdentChar(expr[j])) j++;
  if (j < len && expr[j] === '.' && j + 1 < len && expr[j + 1] >= '0' && expr[j + 1] <= '9') {
    j++;
    while (j < len && expr[j] >= '0' && expr[j] <= '9') j++;
  }

  // Reject Vietnamese/Unicode words starting with an ASCII letter (e.g. "báo", "đọc", "khi" followed by diacritics)
  if (j < len && expr.charCodeAt(j) > 127 && expr[j] !== '−' && expr[j] !== '×' && expr[j] !== '÷' && expr[j] !== '⊕') {
    return null;
  }

  // Optional subscript group or function argument `C_(n-1)` / `C_in(MSB)`
  if (j < len && (expr[j] === '(' || (expr[j - 1] === '_' && expr[j] === '('))) {
    let depth = 1;
    let k = j + 1;
    while (k < len && k - j <= 40) {
      if (expr[k] === '(') depth++;
      else if (expr[k] === ')') {
        depth--;
        if (depth === 0) {
          j = k + 1;
          break;
        }
      }
      k++;
    }
  }

  return { end: j, atom: expr.slice(i, j) };
}

function isValidEquationBinaryOp(
  op: string,
  prevAtom: string,
  nextAtom: string,
  hadSpaceBefore: boolean,
  hadSpaceAfter: boolean,
  charAfterNextAtom: string
): boolean {
  if (op === '+' || op === '−' || op === '*') {
    return true;
  }
  if (op === 'XOR' || op === 'mod') {
    return hadSpaceBefore && hadSpaceAfter;
  }
  if (op === '-') {
    if (hadSpaceBefore && hadSpaceAfter) return true;
    if (
      prevAtom.endsWith(')') ||
      prevAtom.endsWith(']') ||
      nextAtom.startsWith('(') ||
      nextAtom.startsWith('[')
    ) {
      return true;
    }
    return COMPACT_SUB_OPERAND_RE.test(prevAtom) && COMPACT_SUB_OPERAND_RE.test(nextAtom);
  }
  if (op === '/') {
    const pairLower = `${prevAtom}/${nextAtom}`.toLowerCase();
    if (PROSE_SLASH_PAIRS.has(pairLower)) return false;
    if (hadSpaceBefore && hadSpaceAfter) return true;
    if (
      prevAtom.endsWith(')') ||
      prevAtom.endsWith(']') ||
      nextAtom.startsWith('(') ||
      nextAtom.startsWith('[')
    ) {
      return true;
    }
    // Reject date/path chains like 12/06/2026 or a/b/c
    if (charAfterNextAtom === '/') return false;
    // Reject MIME/path pairs like image/png, text/html, src/slides
    if (PURE_ALPHA_3PLUS_RE.test(prevAtom) && PURE_ALPHA_3PLUS_RE.test(nextAtom)) {
      return false;
    }
    return true;
  }
  return false;
}

function evalEquationStream(expr: string, requireFullConsumption: boolean, depth: number = 0): boolean {
  const len = expr.length;
  let i = 0;
  while (i < len && (expr[i] === ' ' || expr[i] === '\t')) i++;
  if (i >= len) return false;

  let prev = parseMathAtomAt(expr, i);
  if (!prev) return false;

  let foundOp = false;
  if (depth < 2 && prev.innerGroup && evalEquationStream(prev.innerGroup, false, depth + 1)) {
    foundOp = true;
  }

  let cursor = prev.end;
  while (cursor < len) {
    let wsStart = cursor;
    while (wsStart < len && (expr[wsStart] === ' ' || expr[wsStart] === '\t')) wsStart++;
    const hadSpaceBefore = wsStart > cursor;
    if (wsStart >= len) {
      cursor = wsStart;
      break;
    }

    let op = '';
    let afterOp = wsStart;
    const c = expr[wsStart];
    if (c === '+' || c === '-' || c === '−' || c === '*' || c === '/') {
      op = c;
      afterOp = wsStart + 1;
    } else if (expr.startsWith('XOR', wsStart) && !isAsciiIdentChar(expr[wsStart + 3] || '')) {
      op = 'XOR';
      afterOp = wsStart + 3;
    } else if (expr.startsWith('mod', wsStart) && !isAsciiIdentChar(expr[wsStart + 3] || '')) {
      op = 'mod';
      afterOp = wsStart + 3;
    } else {
      break;
    }

    let nextStart = afterOp;
    while (nextStart < len && (expr[nextStart] === ' ' || expr[nextStart] === '\t')) nextStart++;
    const hadSpaceAfter = nextStart > afterOp;

    const next = parseMathAtomAt(expr, nextStart);
    if (!next) {
      break;
    }

    const charAfterNext = next.end < len ? expr[next.end] : '';
    if (
      !isValidEquationBinaryOp(
        op,
        prev.atom,
        next.atom,
        hadSpaceBefore,
        hadSpaceAfter,
        charAfterNext
      )
    ) {
      // Stop on prose slash/hyphen token rather than scanning past it
      cursor = next.end;
      break;
    }

    foundOp = true;
    if (!requireFullConsumption) {
      return true;
    }
    prev = next;
    cursor = next.end;
  }

  if (requireFullConsumption) {
    while (cursor < len && (expr[cursor] === ' ' || expr[cursor] === '\t')) cursor++;
    return foundOp && cursor === len;
  }

  return foundOp;
}

function hasLhsBinaryMathOp(left: string): boolean {
  // Extract the trailing ASCII math expression slice immediately preceding '='
  let start = left.length;
  while (start > 0) {
    const ch = left[start - 1];
    const code = ch.charCodeAt(0);
    const isMathExprChar =
      isAsciiIdentChar(ch) ||
      ch === ' ' ||
      ch === '\t' ||
      ch === '(' ||
      ch === ')' ||
      ch === '[' ||
      ch === ']' ||
      ch === '+' ||
      ch === '-' ||
      ch === '−' ||
      ch === '*' ||
      ch === '/' ||
      ch === '~' ||
      ch === '.';
    if (!isMathExprChar || (code > 127 && ch !== '−')) {
      // If we stopped mid-word right after a non-ASCII char (e.g. 'h' of "tính"), skip forward past that word
      while (start < left.length && isAsciiIdentChar(left[start])) {
        start++;
      }
      break;
    }
    start--;
  }

  // Try candidate suffixes starting at token boundaries so leading English prose words ("compute A + B") are skipped
  let idx = start;
  const len = left.length;
  while (idx < len) {
    while (idx < len && (left[idx] === ' ' || left[idx] === '\t' || left[idx] === '.')) idx++;
    if (idx >= len) break;
    if (evalEquationStream(left.slice(idx), true)) {
      return true;
    }
    // Advance past current whitespace-delimited token
    while (idx < len && left[idx] !== ' ' && left[idx] !== '\t') idx++;
  }
  return false;
}

export function hasEquationWithMathOps(text: string): boolean {
  let pos = 0;
  const len = text.length;
  while (pos < len) {
    const eqIdx = text.indexOf('=', pos);
    if (eqIdx === -1) return false;

    const prevChar = eqIdx > 0 ? text[eqIdx - 1] : '';
    const nextChar = eqIdx + 1 < len ? text[eqIdx + 1] : '';

    // Reject !=, <=, >=, ==, ===, => and skip contiguous '=' runs in O(N)
    if (
      prevChar === '!' ||
      prevChar === '<' ||
      prevChar === '>' ||
      prevChar === '=' ||
      nextChar === '=' ||
      nextChar === '>'
    ) {
      pos = eqIdx + 1;
      while (pos < len && text[pos] === '=') pos++;
      continue;
    }

    const leftWindow = text.slice(Math.max(0, eqIdx - EQUATION_WINDOW_CHARS), eqIdx);
    // Reject URL / query-parameter assignments (?v=1/2, &k=1+2, https://...)
    if (URL_OR_QUERY_LHS_RE.test(leftWindow)) {
      pos = eqIdx + 1;
      continue;
    }

    const clauseCut = Math.max(
      leftWindow.lastIndexOf('\n'),
      leftWindow.lastIndexOf(';'),
      leftWindow.lastIndexOf(','),
      leftWindow.lastIndexOf(':'),
      leftWindow.lastIndexOf('!'),
      leftWindow.lastIndexOf('?')
    );
    const left = (clauseCut >= 0 ? leftWindow.slice(clauseCut + 1) : leftWindow).trimEnd();

    // Require valid LHS identifier or closing bracket immediately before '='
    if (!left || !/[A-Za-z0-9_)\]]$/.test(left)) {
      pos = eqIdx + 1;
      continue;
    }
    // Ensure final LHS identifier isn't part of a Vietnamese/non-ASCII word (e.g. "giá_trị=" ending in ASCII? rare, check!)
    let identStart = left.length - 1;
    while (identStart >= 0 && isAsciiIdentChar(left[identStart])) identStart--;
    if (
      left[left.length - 1] !== ')' &&
      left[left.length - 1] !== ']' &&
      identStart >= 0 &&
      left.charCodeAt(identStart) > 127
    ) {
      pos = eqIdx + 1;
      continue;
    }

    const rightRaw = text.slice(eqIdx + 1, Math.min(len, eqIdx + 1 + EQUATION_WINDOW_CHARS));
    const stopIdx = rightRaw.search(/[=\n;,!?]/);
    const right = stopIdx >= 0 ? rightRaw.slice(0, stopIdx) : rightRaw;

    if (evalEquationStream(right, false) || hasLhsBinaryMathOp(left)) {
      return true;
    }

    pos = eqIdx + 1;
  }
  return false;
}

function isUnescapedDollar(text: string, idx: number): boolean {
  let backslashes = 0;
  for (let i = idx - 1; i >= 0 && text[i] === '\\'; i--) {
    backslashes++;
  }
  return backslashes % 2 === 0;
}

/**
 * Linear O(N) scan for inline LaTeX `$...$` segments (prevents ReDoS backtracking on long unclosed `$` runs).
 */
export function hasLatexInlineMath(text: string): boolean {
  let i = 0;
  const len = text.length;
  while (i < len) {
    const open = text.indexOf('$', i);
    if (open === -1) return false;
    if (!isUnescapedDollar(text, open)) {
      i = open + 1;
      continue;
    }

    let searchFrom = open + 1;
    let close = -1;
    while (searchFrom < len) {
      const candidate = text.indexOf('$', searchFrom);
      if (candidate === -1) return false;
      if (isUnescapedDollar(text, candidate)) {
        close = candidate;
        break;
      }
      searchFrom = candidate + 1;
    }
    if (close === -1) return false;

    const inner = text.slice(open + 1, close);
    if (
      inner.length > 0 &&
      !inner.includes('\n') &&
      !/\s$/.test(inner) &&
      (/^[A-Za-z\\]/.test(inner) || (/^\d/.test(inner) && /[\\^_=+*/<>]/.test(inner)))
    ) {
      return true;
    }

    i = close;
  }
  return false;
}

/**
 * Build a Markdown fenced code delimiter strictly longer than any backtick run
 * contained inside `content`, preventing embedded triple backticks from breaking out.
 */
function makeFence(content: string): string {
  const matches = content.match(/`+/g);
  let maxBacktickRun = 0;
  if (matches) {
    for (const run of matches) {
      if (run.length > maxBacktickRun) {
        maxBacktickRun = run.length;
      }
    }
  }
  return '`'.repeat(Math.max(3, maxBacktickRun + 1));
}

function safeGetTheme(rawName: unknown): { themeName: string; palette: ColorPalette } {
  if (typeof rawName === 'string') {
    const trimmed = rawName.trim();
    if (trimmed.length > 0 && KNOWN_THEMES.has(trimmed)) {
      return { themeName: trimmed, palette: { ...getTheme(trimmed) } };
    }
  }
  return { themeName: 'education', palette: { ...getTheme('education') } };
}

function toHexWithHash(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim())) {
    return `#${parseColor(raw.trim()).toUpperCase()}`;
  }
  return `#${parseColor(fallback).toUpperCase()}`;
}

function resolveDeckPalette(data: SlideData): { themeName: string; palette: ColorPalette } {
  const raw = data as unknown as Record<string, unknown>;
  const { themeName, palette: base } = safeGetTheme(raw.theme);

  const defaultStyle =
    raw.defaultStyle && typeof raw.defaultStyle === 'object' && !Array.isArray(raw.defaultStyle)
      ? (raw.defaultStyle as Record<string, unknown>)
      : undefined;
  const dsPalette =
    defaultStyle?.colorPalette &&
    typeof defaultStyle.colorPalette === 'object' &&
    !Array.isArray(defaultStyle.colorPalette)
      ? (defaultStyle.colorPalette as Record<string, unknown>)
      : undefined;
  const deckPalette =
    data.colorPalette && typeof data.colorPalette === 'object' && !Array.isArray(data.colorPalette)
      ? (data.colorPalette as Record<string, unknown>)
      : undefined;

  // Unified H6 precedence: defaultStyle.colorPalette > data.colorPalette > data.theme > education
  const pick = (key: keyof ColorPalette): string => {
    const fromDefaultStyle =
      dsPalette && Object.prototype.hasOwnProperty.call(dsPalette, key)
        ? dsPalette[key]
        : undefined;
    if (typeof fromDefaultStyle === 'string' && HEX_COLOR_RE.test(fromDefaultStyle.trim())) {
      return toHexWithHash(fromDefaultStyle, base[key]);
    }
    const fromDeck =
      deckPalette && Object.prototype.hasOwnProperty.call(deckPalette, key)
        ? deckPalette[key]
        : undefined;
    if (typeof fromDeck === 'string' && HEX_COLOR_RE.test(fromDeck.trim())) {
      return toHexWithHash(fromDeck, base[key]);
    }
    return toHexWithHash(base[key], base[key]);
  };

  return {
    themeName,
    palette: {
      primary: pick('primary'),
      secondary: pick('secondary'),
      accent: pick('accent'),
      text: pick('text'),
      background: pick('background'),
    },
  };
}

function extractSlidePaletteOverride(
  slide: SlideItem,
  deckPalette: ColorPalette
): Array<{ role: keyof ColorPalette; hex: string }> {
  const styleObj =
    slide.style && typeof slide.style === 'object' && !Array.isArray(slide.style)
      ? (slide.style as Record<string, unknown>)
      : undefined;
  const rawPal =
    styleObj?.colorPalette &&
    typeof styleObj.colorPalette === 'object' &&
    !Array.isArray(styleObj.colorPalette)
      ? (styleObj.colorPalette as Record<string, unknown>)
      : undefined;
  if (!rawPal) return [];

  const keys: Array<keyof ColorPalette> = ['primary', 'secondary', 'accent', 'text', 'background'];
  const validEntries: Array<{ role: keyof ColorPalette; hex: string }> = [];
  let differsFromDeck = false;

  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(rawPal, key)) continue;
    const val = rawPal[key];
    if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
      const hex = `#${parseColor(val.trim()).toUpperCase()}`;
      validEntries.push({ role: key, hex });
      if (hex !== deckPalette[key].toUpperCase()) {
        differsFromDeck = true;
      }
    }
  }

  return differsFromDeck ? validEntries : [];
}

function escapeMdTableCell(text: unknown): string {
  return String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function collectSpecTextValues(root: unknown, out: string[]): void {
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === 'string') {
      out.push(node);
    } else if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        stack.push(node[i]);
      }
    } else if (node && typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      for (let i = entries.length - 1; i >= 0; i--) {
        const [key, val] = entries[i];
        if (!SKIP_SPEC_KEYS.has(key)) {
          stack.push(val);
        }
      }
    }
  }
}

export function hasMathContent(slide: SlideItem): boolean {
  const chunks: string[] = [];
  if (slide.title) chunks.push(slide.title);
  if (slide.objective) chunks.push(slide.objective);
  if (Array.isArray(slide.bulletsOnSlide)) {
    for (const b of slide.bulletsOnSlide) {
      if (typeof b === 'string') chunks.push(b);
    }
  }
  if (slide.definitionBox?.text) chunks.push(slide.definitionBox.text);
  if (Array.isArray(slide.rememberBox?.items)) {
    for (const item of slide.rememberBox.items) {
      if (typeof item === 'string') chunks.push(item);
    }
  }
  if (slide.visual?.description) chunks.push(slide.visual.description);
  if (slide.visual?.renderDescription) chunks.push(slide.visual.renderDescription);
  if (slide.visual?.visualSpec) {
    collectSpecTextValues(slide.visual.visualSpec, chunks);
  }
  const joined = chunks.join('\n');
  return MATH_CORE_RE.test(joined) || hasEquationWithMathOps(joined) || hasLatexInlineMath(joined);
}

function slugifyDeckName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'deck';
}

function buildKuCoverageMatrix(slides: SlideItem[]): string[] {
  const kuMap = new Map<string, Array<{ slideNumber: number; title: string }>>();

  for (const slide of slides) {
    if (!Array.isArray(slide.coveredKUs)) continue;
    for (const rawKu of slide.coveredKUs) {
      const ku = String(rawKu ?? '').trim();
      if (!ku) continue;
      if (!kuMap.has(ku)) {
        kuMap.set(ku, []);
      }
      kuMap.get(ku)!.push({
        slideNumber: slide.slideNumber,
        title: slide.title || `Slide ${slide.slideNumber}`,
      });
    }
  }

  const lines: string[] = ['### Knowledge Unit (KU) Coverage Matrix', ''];
  if (kuMap.size === 0) {
    lines.push('_No `coveredKUs` declared in source deck._', '');
    return lines;
  }

  const sortedKus = [...kuMap.keys()].sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })
  );

  lines.push('| KU | Slide Numbers | Slide Titles |');
  lines.push('| --- | --- | --- |');
  for (const ku of sortedKus) {
    const entries = kuMap.get(ku)!;
    const nums = entries.map((e) => `#${e.slideNumber}`).join(', ');
    const titles = entries.map((e) => escapeMdTableCell(e.title)).join('; ');
    lines.push(`| ${escapeMdTableCell(ku)} | ${nums} | ${titles} |`);
  }
  lines.push('');
  return lines;
}

function buildPacingSummary(slides: SlideItem[]): string[] {
  const lines: string[] = ['### Pacing Summary (45m / 90m Academic Blocks)', ''];
  const sessionTotals = new Map<string, { minutes: number; slides: number }>();
  let totalMinutes = 0;
  let pacedSlides = 0;

  for (const slide of slides) {
    const mins =
      typeof slide.pacing?.suggestedMinutes === 'number' &&
      Number.isFinite(slide.pacing.suggestedMinutes) &&
      slide.pacing.suggestedMinutes > 0
        ? slide.pacing.suggestedMinutes
        : 0;
    if (mins > 0) pacedSlides++;
    totalMinutes += mins;

    const sessionKey = slide.session?.trim() || 'Default Session';
    const curr = sessionTotals.get(sessionKey) || { minutes: 0, slides: 0 };
    curr.minutes += mins;
    curr.slides += 1;
    sessionTotals.set(sessionKey, curr);
  }

  const pct45 = totalMinutes > 0 ? ((totalMinutes / 45) * 100).toFixed(1) : '0.0';
  const pct90 = totalMinutes > 0 ? ((totalMinutes / 90) * 100).toFixed(1) : '0.0';
  const blocks45 = totalMinutes > 0 ? Math.ceil(totalMinutes / 45) : 0;

  lines.push(`- **Total Estimated Duration:** ${totalMinutes.toFixed(1)} minutes (${pacedSlides}/${slides.length} slides with explicit pacing)`);
  lines.push(`- **45-Minute Block (1 tiết) Fit:** ${pct45}% of 45m (${blocks45} × 45m block${blocks45 === 1 ? '' : 's'})`);
  lines.push(`- **90-Minute Block (2 tiết) Fit:** ${pct90}% of 90m`);

  if (sessionTotals.size > 0) {
    lines.push('');
    lines.push('| Session | Slides | Suggested Minutes | 45m Fit | 90m Fit |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const [session, info] of sessionTotals.entries()) {
      const s45 = `${((info.minutes / 45) * 100).toFixed(0)}%`;
      const s90 = `${((info.minutes / 90) * 100).toFixed(0)}%`;
      lines.push(
        `| ${escapeMdTableCell(session)} | ${info.slides} | ${info.minutes.toFixed(1)} min | ${s45} | ${s90} |`
      );
    }
  }

  lines.push('');
  return lines;
}

function formatSlideSection(slide: SlideItem, deckPalette: ColorPalette): string[] {
  const lines: string[] = [];
  const slideType = slide.type || 'content';
  const title = slide.title || `Slide ${slide.slideNumber}`;

  lines.push(`## Slide ${slide.slideNumber}: ${title}`);
  lines.push('');

  // Core metadata
  const kuText =
    Array.isArray(slide.coveredKUs) && slide.coveredKUs.length > 0
      ? slide.coveredKUs.join(', ')
      : 'None';
  const pacingText =
    typeof slide.pacing?.suggestedMinutes === 'number'
      ? `${slide.pacing.suggestedMinutes} min${slide.pacing.basis ? ` (${slide.pacing.basis})` : ''}`
      : 'Unspecified';

  lines.push(`- **Slide Number:** ${slide.slideNumber}`);
  lines.push(`- **Type:** \`${slideType}\``);
  if (slide.session) lines.push(`- **Session:** ${slide.session}`);
  if (slide.section) lines.push(`- **Section:** ${slide.section}`);
  lines.push(`- **Covered KUs:** ${kuText}`);
  lines.push(`- **Pacing:** ${pacingText}`);
  if (typeof slide.densityLevel === 'number') {
    lines.push(`- **Density Level:** ${slide.densityLevel}`);
  }
  if (slide.selfReadingHint === true) {
    lines.push(
      `- **Self-Reading Hint (TỰ HỌC):** Yes${slide.selfReadingNote ? ` — ${slide.selfReadingNote}` : ''}`
    );
  }
  const paletteOverride = extractSlidePaletteOverride(slide, deckPalette);
  if (paletteOverride.length > 0) {
    const overrideStr = paletteOverride
      .map((entry) => `${entry.role}=\`${entry.hex}\``)
      .join(', ');
    lines.push(`- **Color Palette Override:** ${overrideStr}`);
  }
  if (Array.isArray(slide.keyTerms) && slide.keyTerms.length > 0) {
    lines.push(`- **Key Terms:** ${slide.keyTerms.join(', ')}`);
  }
  if (slide.objective) {
    lines.push(`- **Objective:** ${slide.objective}`);
  }
  lines.push('');

  // On-slide bullets
  lines.push('### On-Slide Content (`bulletsOnSlide`)');
  lines.push('');
  if (Array.isArray(slide.bulletsOnSlide) && slide.bulletsOnSlide.length > 0) {
    for (const bullet of slide.bulletsOnSlide) {
      lines.push(`- ${String(bullet ?? '')}`);
    }
  } else {
    lines.push('_No bullets specified._');
  }
  lines.push('');

  // DefinitionBox & RememberBox
  if (slide.definitionBox?.text && slide.definitionBox.text.trim().length > 0) {
    const label = slide.definitionBox.label?.trim() || 'ĐỊNH NGHĨA';
    lines.push(`### Definition Box (\`${label}\`)`);
    lines.push('');
    lines.push(`> **${label}:** ${slide.definitionBox.text.trim()}`);
    lines.push('');
  }

  const rememberItems = Array.isArray(slide.rememberBox?.items)
    ? slide.rememberBox.items.map((it) => String(it ?? '').trim()).filter(Boolean)
    : [];
  if (rememberItems.length > 0) {
    const label = slide.rememberBox?.label?.trim() || 'GHI NHỚ';
    lines.push(`### Remember Box (\`${label}\`)`);
    lines.push('');
    for (const item of rememberItems) {
      lines.push(`- **${label}:** ${item}`);
    }
    lines.push('');
  }

  // OMML Native-Math Hint
  if (hasMathContent(slide)) {
    lines.push(
      '> **OMML Native-Math Hint:** Mathematical symbols/expressions detected on this slide. Prefer native PowerPoint OMML equations (`<a14:m>` / Equation Editor) rather than rasterized math bitmaps for crisp scaling and accessibility.'
    );
    lines.push('');
  }

  // Full Visual Contract
  if (slide.visual) {
    const v = slide.visual;
    lines.push('### Visual Contract');
    lines.push('');
    lines.push(`- **Kind:** \`${v.kind || 'text'}\``);
    if (v.mode) lines.push(`- **Mode:** \`${v.mode}\``);
    if (v.criticality) lines.push(`- **Criticality:** \`${v.criticality}\``);
    if (v.sourceAnchor) lines.push(`- **Source Anchor:** ${v.sourceAnchor}`);
    if (v.description) lines.push(`- **Description:** ${v.description}`);
    if (v.renderDescription) lines.push(`- **Render Description:** ${v.renderDescription}`);
    if (v.altText) lines.push(`- **Alt Text:** ${v.altText}`);
    if (v.caption) lines.push(`- **Caption:** ${v.caption}`);

    const mustInclude = Array.isArray(v.mustIncludeLabels) ? v.mustIncludeLabels.filter(Boolean) : [];
    lines.push(`- **Must Include Labels:** ${mustInclude.length > 0 ? mustInclude.join(', ') : 'None'}`);

    const mustNot = Array.isArray(v.mustNotInclude) ? v.mustNotInclude.filter(Boolean) : [];
    lines.push(`- **Must Not Include:** ${mustNot.length > 0 ? mustNot.join(', ') : 'None'}`);

    if (Array.isArray(v.allowedSymbols) && v.allowedSymbols.length > 0) {
      lines.push(`- **Allowed Symbols:** ${v.allowedSymbols.join(', ')}`);
    }

    if (v.visualSpec && typeof v.visualSpec === 'object' && Object.keys(v.visualSpec).length > 0) {
      const jsonContent = JSON.stringify(v.visualSpec, null, 2);
      const fence = makeFence(jsonContent);
      lines.push('');
      lines.push('**`visualSpec` JSON:**');
      lines.push(`${fence}json`);
      lines.push(jsonContent);
      lines.push(fence);
    }

    if (v.mermaidExport?.code && v.mermaidExport.code.trim().length > 0) {
      const mermaidCode = v.mermaidExport.code.trim();
      const fence = makeFence(mermaidCode);
      lines.push('');
      lines.push('**`mermaidExport`:**');
      lines.push(`${fence}mermaid`);
      lines.push(mermaidCode);
      lines.push(fence);
    }
    lines.push('');
  }

  // Sources
  lines.push('### Sources');
  lines.push('');
  const cleanSources = Array.isArray(slide.sources)
    ? slide.sources.map((s) => String(s ?? '').trim()).filter(Boolean)
    : [];
  if (cleanSources.length > 0) {
    for (const src of cleanSources) {
      lines.push(`- ${src}`);
    }
  } else {
    lines.push('_No sources listed._');
  }
  lines.push('');

  // Speaker Notes & Facilitation
  lines.push('### Speaker Notes & Classroom Facilitation');
  lines.push('');
  if (slide.speakerNotes && slide.speakerNotes.trim().length > 0) {
    lines.push('**Speaker Notes:**');
    lines.push('');
    lines.push(slide.speakerNotes.trim());
    lines.push('');
  } else {
    lines.push('_No speaker notes._');
    lines.push('');
  }

  if (Array.isArray(slide.notesElaboration) && slide.notesElaboration.length > 0) {
    lines.push('**Notes Elaboration:**');
    for (const note of slide.notesElaboration) {
      lines.push(`- ${String(note ?? '')}`);
    }
    lines.push('');
  }

  if (Array.isArray(slide.guidingQuestions) && slide.guidingQuestions.length > 0) {
    lines.push('**Guiding Questions:**');
    for (const gq of slide.guidingQuestions) {
      const meta = [gq.type, gq.timing].filter(Boolean).join(' / ');
      const purpose = gq.purpose ? ` _(Purpose: ${gq.purpose})_` : '';
      lines.push(`- ${meta ? `**[${meta}]** ` : ''}${gq.question || ''}${purpose}`);
    }
    lines.push('');
  }

  if (Array.isArray(slide.commonMistakes) && slide.commonMistakes.length > 0) {
    lines.push('**Common Mistakes:**');
    for (const mistake of slide.commonMistakes) {
      lines.push(`- ${String(mistake ?? '')}`);
    }
    lines.push('');
  }

  if (slide.miniCheck && (slide.miniCheck.question || slide.miniCheck.answer || slide.miniCheck.hint)) {
    lines.push('**Mini-Check:**');
    if (slide.miniCheck.question) lines.push(`- **Question / Note:** ${slide.miniCheck.question}`);
    if (slide.miniCheck.answer) lines.push(`- **Answer:** ${slide.miniCheck.answer}`);
    if (slide.miniCheck.hint) lines.push(`- **Hint:** ${slide.miniCheck.hint}`);
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  return lines;
}

/**
 * Format a NormalizedSlideData deck into a deterministic read-only Markdown handoff
 * specification suitable for an independently installed `hugohe3/ppt-master` agent session.
 */
export function formatPptMasterHandoff(data: NormalizedSlideData): string {
  const slides = Array.isArray(data.slides) ? data.slides : [];
  const deckTitle = data.deckName?.trim() || slides[0]?.title?.trim() || 'Untitled Presentation';
  const { themeName, palette } = resolveDeckPalette(data);

  const lines: string[] = [
    `# PPT-Master Handoff Specification: ${deckTitle}`,
    '',
    '> Read-only deterministic Stage 4A handoff generated by `json2slides` for an independently installed `hugohe3/ppt-master` session.',
    '',
    '## Deck Overview & Design Contract',
    '',
    `- **Deck Title:** ${deckTitle}`,
    `- **Total Slides:** ${slides.length}`,
    '- **Canvas Aspect Ratio:** `16:9` widescreen (`13.333in × 7.5in` / `1920×1080` reference)',
    `- **Theme:** \`${themeName}\``,
    '',
    '### Color Palette',
    '',
    '| Role | Hex |',
    '| --- | --- |',
    `| Primary | \`${palette.primary}\` |`,
    `| Secondary | \`${palette.secondary}\` |`,
    `| Accent | \`${palette.accent}\` |`,
    `| Text | \`${palette.text}\` |`,
    `| Background | \`${palette.background}\` |`,
    '',
    '### Typography, WCAG & Safe-Zone Rules',
    '',
    '- **Fonts:** Vietnamese Unicode-safe sans-serif stack (`Segoe UI`, `Roboto`, `Noto Sans`, `Arial`).',
    '- **Type Scale (Skill Gate #8):** Title `32–40pt` bold (`44pt` max on cover), Body `24–26pt`, Bullets `>= 22–24pt`, Callouts `18–20pt`, Captions `>= 18–20pt`, Footer/Citations `10–12pt`.',
    '- **WCAG Accessibility:** Enforce minimum `WCAG AA (>= 4.5:1)` contrast for body text and `>= 3.0:1` for large titles/graphics; always populate image `altText`.',
    '- **Safe-Zone Margin:** Maintain a minimum `30px` (`~0.35in`) outer safe-zone margin on all four edges; never overlap bullets, callout cards, visuals, citations, or slide numbers.',
    '- **Native Math (OMML):** Where slides carry an OMML Native-Math Hint, use native Office Math (`<a14:m>`) equations instead of bitmap formulas.',
    '',
    ...buildKuCoverageMatrix(slides),
    ...buildPacingSummary(slides),
    '---',
    '',
    '# Slide-by-Slide Specification',
    '',
  ];

  for (const slide of slides) {
    lines.push(...formatSlideSection(slide, palette));
  }

  return lines.join('\n').trimEnd() + '\n';
}

/**
 * Export a NormalizedSlideData deck to a deterministic `*-ppt-master-handoff.md` file.
 */
export async function exportPptMasterHandoff(
  data: NormalizedSlideData,
  outputPath?: string
): Promise<PptMasterExportResult> {
  const slides = Array.isArray(data.slides) ? data.slides : [];
  const deckTitle = data.deckName?.trim() || slides[0]?.title?.trim() || 'deck';
  const finalPath = resolve(
    outputPath || `${slugifyDeckName(deckTitle)}-ppt-master-handoff.md`
  );
  const markdown = formatPptMasterHandoff(data);

  await mkdir(dirname(finalPath), { recursive: true });
  await writeFile(finalPath, markdown, 'utf-8');

  return {
    path: finalPath,
    slides: slides.length,
    markdown,
  };
}

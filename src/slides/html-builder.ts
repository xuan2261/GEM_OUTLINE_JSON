/**
 * HTML Builder - Deterministic offline interactive 16:9 HTML slide deck renderer.
 *
 * Zero external dependencies, zero CDN URLs, strict XSS escaping, SVG sanitization,
 * and SHA-256 Content-Security-Policy suitable for Moodle/Canvas LMS sandboxes.
 */

import { createHash } from 'crypto';
import { mkdir, readFile, stat, writeFile } from 'fs/promises';
import { dirname } from 'path';
import type { SlideData, SlideItem, SlideVisual } from '../schema-validator.js';
import type { GeneratorResult } from '../visual/base-generator.js';
import {
  getTheme,
  getThemeNames,
  parseColor,
  getSemanticTokens,
  type ColorPalette,
} from './themes.js';
import {
  resolveLayoutArchetype,
  resolveSlideExplicitLayout,
  type LayoutArchetype,
} from './layouts.js';
import {
  MAX_SVG_USE_REFS,
  countSvgUseRefs,
  hasSvgUseAmplification,
  validateInlineSvgStructure,
  loadValidatedImageFile,
} from './media-utils.js';

export { MAX_SVG_USE_REFS };
export const MAX_VISUAL_MAP_SVG_BYTES = 2 * 1024 * 1024;

export interface HtmlBuilderConfig {
  theme?: string;
  /** Explicitly mark whether `theme` was user/CLI overridden (defaults to true for non-'education' themes). */
  themeExplicit?: boolean;
  palette?: Partial<ColorPalette>;
  title?: string;
  author?: string;
  /** Base directory used to resolve relative `visual.imageFile` paths safely. */
  baseDir?: string;
}

export interface HtmlBuildResult {
  path: string;
  slides: number;
  bytes: number;
}

export interface NormalizedTableData {
  title?: string;
  columns: string[];
  rows: string[][];
}

export interface NormalizedListData {
  title?: string;
  ordered: boolean;
  items: string[];
}

interface ParsedMcq {
  promptBullets: string[];
  options: Array<{ letter: string; text: string }>;
  correctLetter?: string;
  answerText?: string;
  questionOnlyText?: string;
  hintText?: string;
}

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
export const MCQ_OPTION_RE = /^[ \t]{0,12}([A-D])[.)][ \t]+([^\r\n\s][^\r\n]*)$/;
const LEADING_STEP_BADGE_RE = /^(?:câu\s*)?(\d{1,2})\s*(?:[.):]\s+|-\s+)(.+)$/i;
const MCQ_ELIGIBLE_TYPES = new Set(['quiz', 'check_previous_mcq', 'exercise']);
const EXPLICIT_ANSWER_LETTER_RE =
  /(?:đáp án(?:\s+đúng)?(?:\s+là)?|(?:correct(?:\s+answer)?|answer)(?:\s+is)?)(?:\s*[:\-–—]\s*|\s+)([A-D])(?=\s*[.):,\-(–—]|\s|$)/i;
const LEADING_ANSWER_LETTER_RE = /^\s*([A-D])(?:\s*[.):,\-(–—]|$)/i;
const ALLOWED_SVG_FRAGMENT_RE = /^#[A-Za-z_][A-Za-z0-9_.:-]*$/;
const ALLOWED_SVG_DATA_URI_RE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i;
const FALLBACK_SVG_MARKER_RE = /not available|Visual placeholder|Placeholder - Visual will be generated/i;
const OPENING_OR_DIVIDER_TYPES = new Set(['title', 'session_divider', 'section']);
const NATIVE_HTML_VISUAL_KINDS = new Set(['table', 'comparison', 'list']);
const KNOWN_THEMES = new Set<string>(getThemeNames());
const SAFE_FALLBACK_PALETTE: ColorPalette = {
  primary: '2E5266',
  secondary: '6E8898',
  accent: '9FB1BC',
  text: '2C3E50',
  background: 'FFFFFF',
};
const SVG_URI_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'data', 'poster', 'srcdoc']);
const SVG_ANIM_VALUE_ATTRS = new Set(['to', 'from', 'values', 'by']);

/**
 * Escape all HTML special characters to prevent XSS in text and attribute contexts.
 */
export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLocalXmlName(name: string): string {
  const idx = name.lastIndexOf(':');
  return (idx >= 0 ? name.slice(idx + 1) : name).toLowerCase();
}

function decodeXmlEntities(input: string): string {
  if (!input.includes('&')) return input;
  let out = input;
  for (let pass = 0; pass < 3; pass++) {
    const prev = out;
    out = out
      .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
        const cp = parseInt(hex, 16);
        return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&#(\d+);?/g, (_, dec: string) => {
        const cp = parseInt(dec, 10);
        return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&(colon|tab|newline|amp|lt|gt|quot|apos);/gi, (full, name: string) => {
        switch (name.toLowerCase()) {
          case 'colon':
            return ':';
          case 'tab':
            return '\t';
          case 'newline':
            return '\n';
          case 'amp':
            return '&';
          case 'lt':
            return '<';
          case 'gt':
            return '>';
          case 'quot':
            return '"';
          case 'apos':
            return "'";
          default:
            return full;
        }
      });
    if (out === prev) break;
  }
  return out;
}

function stripCssCommentsLinear(css: string): string {
  if (!css.includes('/*')) return css;
  let out = '';
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('/*', i);
    if (open === -1) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, open);
    const close = css.indexOf('*/', open + 2);
    if (close === -1) {
      // Unterminated comment: drop only '/*' so any hidden @import/url() payload after it is still inspected once
      out += ' ' + css.slice(open + 2);
      break;
    }
    out += ' ';
    i = close + 2;
  }
  return out;
}

function isDangerousCss(rawCss: string): boolean {
  const decoded = stripCssCommentsLinear(decodeXmlEntities(rawCss));
  const unescaped = decoded.includes('\\')
    ? decoded.replace(
        /\\(?:([0-9a-f]{1,6})\s?|([^0-9a-f\r\n]))/gi,
        (_, hex: string | undefined, nonHex: string | undefined) => {
          if (hex !== undefined) {
            const cp = parseInt(hex, 16);
            return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
          }
          return nonHex ?? '';
        }
      )
    : decoded;
  if (
    /@import\b/i.test(unescaped) ||
    /(?:javascript|vbscript)\s*:/i.test(unescaped) ||
    /expression\s*\(/i.test(unescaped) ||
    /-moz-binding\s*:/i.test(unescaped) ||
    /\bbehavior\s*:/i.test(unescaped) ||
    // CSS functions that can fetch external resources without url(): image-set(), image(), cross-fade(), src()
    /(?:image-set|cross-fade)\s*\(/i.test(unescaped) ||
    /\b(?:image|src)\s*\(/i.test(unescaped)
  ) {
    return true;
  }

  const urlRe = /url\s*\(([^)]*)\)/gi;
  let match: RegExpExecArray | null;
  while ((match = urlRe.exec(unescaped)) !== null) {
    const arg = match[1].trim().replace(/^(['"])([\s\S]*)\1$/, '$2').trim();
    if (!ALLOWED_SVG_FRAGMENT_RE.test(arg)) {
      return true;
    }
  }
  if (/url\s*\(/i.test(unescaped.replace(/url\s*\([^)]*\)/gi, ''))) {
    return true;
  }

  return false;
}

function isDangerousSvgUri(rawValue: string): boolean {
  const decoded = decodeXmlEntities(rawValue).trim();
  if (!decoded) return false;
  if (/[\u0000-\u001F\u007F]/.test(decoded.replace(/[\r\n ]+/g, ''))) {
    return true;
  }
  if (ALLOWED_SVG_FRAGMENT_RE.test(decoded)) {
    return false;
  }
  if (ALLOWED_SVG_DATA_URI_RE.test(decoded)) {
    return false;
  }
  return true;
}

interface RawTagAttr {
  name: string;
  value: string;
  hasValue: boolean;
  raw: string;
}

function parseTagAttributes(rawAttrs: string): { attrs: RawTagAttr[]; selfClosing: boolean } {
  const attrs: RawTagAttr[] = [];
  let i = 0;
  const len = rawAttrs.length;
  let selfClosing = false;

  while (i < len) {
    while (i < len && (/\s/.test(rawAttrs[i]) || rawAttrs[i] === '/')) {
      if (rawAttrs[i] === '/' && rawAttrs.slice(i + 1).trim().length === 0) {
        selfClosing = true;
        i = len;
        break;
      }
      i++;
    }
    if (i >= len) break;

    const start = i;
    while (i < len && !/[\s=/>"']/.test(rawAttrs[i])) {
      i++;
    }
    const name = rawAttrs.slice(start, i);
    if (!name) {
      i++;
      continue;
    }

    let j = i;
    while (j < len && /\s/.test(rawAttrs[j])) j++;

    if (j < len && rawAttrs[j] === '=') {
      j++;
      while (j < len && /\s/.test(rawAttrs[j])) j++;
      let value = '';
      if (j < len && (rawAttrs[j] === '"' || rawAttrs[j] === "'")) {
        const quote = rawAttrs[j];
        j++;
        const valStart = j;
        while (j < len && rawAttrs[j] !== quote) j++;
        value = rawAttrs.slice(valStart, j);
        if (j < len && rawAttrs[j] === quote) j++;
      } else {
        const valStart = j;
        while (j < len && !/[\s>]/.test(rawAttrs[j])) {
          if (rawAttrs[j] === '/' && rawAttrs.slice(j + 1).trim().length === 0) {
            break;
          }
          j++;
        }
        value = rawAttrs.slice(valStart, j);
      }
      attrs.push({ name, value, hasValue: true, raw: rawAttrs.slice(start, j) });
      i = j;
    } else {
      attrs.push({ name, value: '', hasValue: false, raw: name });
      i = j;
    }
  }

  return { attrs, selfClosing };
}

function isXmlNameStartCode(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

function isXmlNameCharCode(code: number): boolean {
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95 ||
    code === 46 ||
    code === 58 ||
    code === 45
  );
}

function transformOpeningTags(
  xml: string,
  handler: (tagName: string, rawAttrs: string, fullTag: string) => string,
  skipBareNonVoidTags: boolean = false
): string {
  let out: string | null = null;
  let lastCopy = 0;
  let i = 0;
  const len = xml.length;
  let noClosingStyleAfter = false;

  while (i < len) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) {
      break;
    }

    if (lt + 3 < len && xml.charCodeAt(lt + 1) === 33) {
      if (xml.startsWith('<!--', lt)) {
        const end = xml.indexOf('-->', lt + 4);
        if (end === -1) break;
        i = end + 3;
        continue;
      }
      if (xml.startsWith('<![CDATA[', lt)) {
        const end = xml.indexOf(']]>', lt + 9);
        if (end === -1) break;
        i = end + 3;
        continue;
      }
    }

    if (lt + 1 >= len) break;
    const nextCode = xml.charCodeAt(lt + 1);
    if (!isXmlNameStartCode(nextCode)) {
      if (nextCode === 63 || nextCode === 33 || nextCode === 47) {
        const closeToken = nextCode === 63 ? '?>' : '>';
        const end = xml.indexOf(closeToken, lt + 2);
        if (end === -1) break;
        i = end + closeToken.length;
      } else {
        i = lt + 1;
      }
      continue;
    }

    let nameEnd = lt + 2;
    while (nameEnd < len && isXmlNameCharCode(xml.charCodeAt(nameEnd))) {
      nameEnd++;
    }

    let tagEnd = nameEnd;
    let quoteCode = 0;
    while (tagEnd < len) {
      const code = xml.charCodeAt(tagEnd);
      if (quoteCode !== 0) {
        if (code === quoteCode) quoteCode = 0;
      } else if (code === 34 || code === 39) {
        quoteCode = code;
      } else if (code === 62) {
        break;
      }
      tagEnd++;
    }

    // Fast path for bare tags with zero attributes (e.g., `<style>`, `<g>`, `<defs>`)
    if (skipBareNonVoidTags && nameEnd === tagEnd && tagEnd < len) {
      let localStart = nameEnd - 1;
      while (localStart > lt + 1 && xml.charCodeAt(localStart - 1) !== 58) {
        localStart--;
      }
      // If bare tag is neither `br` nor `hr`, it needs zero attribute sanitization
      const localLen = nameEnd - localStart;
      const c0 = xml.charCodeAt(localStart) | 32;
      const c1 = localLen >= 2 ? xml.charCodeAt(localStart + 1) | 32 : 0;
      const isBrOrHr = localLen === 2 && (c0 === 98 || c0 === 104) && c1 === 114;
      if (!isBrOrHr) {
        i = tagEnd + 1;
        if (
          !noClosingStyleAfter &&
          localLen === 5 &&
          c0 === 115 &&
          c1 === 116 &&
          (xml.charCodeAt(localStart + 2) | 32) === 121 &&
          (xml.charCodeAt(localStart + 3) | 32) === 108 &&
          (xml.charCodeAt(localStart + 4) | 32) === 101
        ) {
          const closeRe = /<\/(?:[A-Za-z_][\w.-]*:)?style\s*>/gi;
          closeRe.lastIndex = i;
          const closeMatch = closeRe.exec(xml);
          if (closeMatch) {
            i = closeMatch.index + closeMatch[0].length;
          } else {
            noClosingStyleAfter = true;
          }
        }
        continue;
      }
    }

    const tagName = xml.slice(lt + 1, nameEnd);

    if (tagEnd >= len) {
      const rawAttrs = xml.slice(nameEnd);
      const fullTag = xml.slice(lt);
      const replacement = handler(tagName, rawAttrs, fullTag);
      if (replacement !== fullTag || out !== null) {
        if (out === null) out = '';
        out += xml.slice(lastCopy, lt) + replacement;
        lastCopy = len;
      }
      break;
    }

    const rawAttrs = xml.slice(nameEnd, tagEnd);
    const fullTag = xml.slice(lt, tagEnd + 1);
    const replacement = handler(tagName, rawAttrs, fullTag);
    if (replacement !== fullTag) {
      if (out === null) out = '';
      out += xml.slice(lastCopy, lt) + replacement;
      lastCopy = tagEnd + 1;
    }
    i = tagEnd + 1;

    // Skip raw CSS inside preserved <style> blocks so CSS combinators aren't parsed as XML tags
    const localName = getLocalXmlName(tagName);
    if (
      localName === 'style' &&
      !noClosingStyleAfter &&
      replacement.length > 0 &&
      !replacement.endsWith('/>')
    ) {
      const closeRe = /<\/(?:[A-Za-z_][\w.-]*:)?style\s*>/gi;
      closeRe.lastIndex = i;
      const closeMatch = closeRe.exec(xml);
      if (closeMatch) {
        i = closeMatch.index + closeMatch[0].length;
      } else {
        noClosingStyleAfter = true;
      }
    }
  }

  if (out === null) {
    return xml;
  }
  if (lastCopy < len) {
    out += xml.slice(lastCopy);
  }
  return out;
}

/**
 * Linear O(N) paired-tag block transformer. Once a closing tag `</...:name>` is absent in the
 * remainder of `xml`, `exhaustedClose` memoizes that fact so 50k unclosed `<style>` / `<script>` /
 * `<iframe>` / `<object>` / `<embed>` tags never trigger catastrophic O(N^2) rescanning to EOF.
 */
function replacePairedBlocksLinear(
  xml: string,
  tagPattern: string,
  targetCount: number,
  onBlock: (localName: string, rawAttrs: string, inner: string, fullBlock: string) => string,
  onUnclosedTail?: (localName: string, rawAttrs: string, tailAfterOpen: string) => boolean
): string {
  const openRe = new RegExp(
    `<(?:[A-Za-z_][\\w.-]*:)?(${tagPattern})\\b((?:"[^"]*"|'[^']*'|[^>"'])*)>`,
    'gi'
  );
  const closeRegexes = new Map<string, RegExp>();
  const exhaustedClose = new Set<string>();

  let out: string | null = null;
  let cursor = 0;
  let openMatch: RegExpExecArray | null;

  while ((openMatch = openRe.exec(xml)) !== null) {
    const openStart = openMatch.index;
    const openEnd = openStart + openMatch[0].length;
    const localName = openMatch[1].toLowerCase();
    const rawAttrs = openMatch[2];

    if (/\s*\/\s*>$/.test(openMatch[0])) {
      continue;
    }

    if (exhaustedClose.has(localName)) {
      if (exhaustedClose.size >= targetCount) {
        break;
      }
      continue;
    }

    let closeRe = closeRegexes.get(localName);
    if (!closeRe) {
      closeRe = new RegExp(`<\\/(?:[A-Za-z_][\\w.-]*:)?${localName}\\s*>`, 'gi');
      closeRegexes.set(localName, closeRe);
    }
    closeRe.lastIndex = openEnd;
    const closeMatch = closeRe.exec(xml);

    if (!closeMatch) {
      exhaustedClose.add(localName);
      if (onUnclosedTail && onUnclosedTail(localName, rawAttrs, xml.slice(openEnd))) {
        if (out === null) out = '';
        out += xml.slice(cursor, openStart);
        cursor = xml.length;
        break;
      }
      if (exhaustedClose.size >= targetCount) {
        break;
      }
      continue;
    }

    const closeEnd = closeMatch.index + closeMatch[0].length;
    const inner = xml.slice(openEnd, closeMatch.index);
    const fullBlock = xml.slice(openStart, closeEnd);
    const replacement = onBlock(localName, rawAttrs, inner, fullBlock);

    if (replacement !== fullBlock || out !== null) {
      if (out === null) out = '';
      out += xml.slice(cursor, openStart) + replacement;
      cursor = closeEnd;
    }
    openRe.lastIndex = closeEnd;
  }

  if (out === null) {
    return xml;
  }
  if (cursor < xml.length) {
    out += xml.slice(cursor);
  }
  return out;
}

function isDangerousTagAttribute(localTagName: string, attr: RawTagAttr): boolean {
  const localAttr = getLocalXmlName(attr.name);

  // Strip inline event handlers (onclick=, onload=, svg:onerror=, ...)
  if (/^on[a-z]+$/i.test(localAttr)) {
    return true;
  }

  // Strip dangerous URI attributes (href, xlink:href, *:href, src, action, formaction, data, poster, srcdoc)
  if (SVG_URI_ATTRS.has(localAttr)) {
    if (localAttr === 'srcdoc') return true;
    return isDangerousSvgUri(attr.value);
  }

  // Strip dangerous inline style attributes
  if (localAttr === 'style') {
    return isDangerousCss(attr.value);
  }

  // Strip dangerous URI payloads in <animate>/<set> value attributes
  if ((localTagName === 'animate' || localTagName === 'set') && SVG_ANIM_VALUE_ATTRS.has(localAttr)) {
    const decodedVal = decodeXmlEntities(attr.value).replace(/[\u0000-\u0020\u007F]+/g, '');
    if (decodedVal.includes(':') || decodedVal.startsWith('//')) {
      return isDangerousSvgUri(attr.value);
    }
    return false;
  }

  return false;
}

function isDangerousAnimateOrSet(rawAttrs: string): boolean {
  const { attrs } = parseTagAttributes(rawAttrs);
  for (const attr of attrs) {
    const localAttr = getLocalXmlName(attr.name);
    if (localAttr === 'attributename') {
      const target = getLocalXmlName(decodeXmlEntities(attr.value).trim());
      if (/^(?:href|src|action|formaction|data|poster|srcdoc|style|on[a-z]+)$/i.test(target) || /href/i.test(target)) {
        return true;
      }
    }
  }
  return false;
}

function isDangerousForeignObject(block: string): boolean {
  if (/<(?:[A-Za-z_][\w.-]*:)?(?:script|iframe|object|embed|applet|meta|link|base)\b/i.test(block)) {
    return true;
  }

  let dangerousStyle = false;
  replacePairedBlocksLinear(
    block,
    'style',
    1,
    (_local, _attrs, cssBody, full) => {
      if (!dangerousStyle && isDangerousCss(cssBody)) {
        dangerousStyle = true;
      }
      return full;
    },
    (_local, _attrs, tail) => {
      if (isDangerousCss(tail)) {
        dangerousStyle = true;
      }
      return false;
    }
  );
  if (dangerousStyle) {
    return true;
  }

  let dangerous = false;
  transformOpeningTags(block, (tagName, rawAttrs, fullTag) => {
    if (dangerous) return fullTag;
    const localTag = getLocalXmlName(tagName);
    const { attrs } = parseTagAttributes(rawAttrs);
    for (const attr of attrs) {
      if (isDangerousTagAttribute(localTag, attr)) {
        dangerous = true;
        break;
      }
    }
    return fullTag;
  });

  return dangerous;
}

/**
 * Normalize XML-sensitive SVG tag/attribute casing (`<SVG>`..`</SVG>` -> `<svg>`..`</svg>`,
 * `viewbox=` -> `viewBox=`) and ensure root `<svg>` declares `xmlns` (and `xmlns:xlink` when
 * `xlink:` attributes appear) so `data:image/svg+xml;base64,...` parses cleanly as strict XML.
 */
function normalizeSvgXmlNamespacesAndCase(svg: string): string {
  if (!svg.trim()) return svg;
  const needsXlinkNs = /\bxlink:[A-Za-z_][\w.-]*/i.test(svg);
  let seenRootSvg = false;

  const normalizedOpen = svg.replace(
    /<svg\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi,
    (_fullTag, rawAttrs: string) => {
      const { attrs, selfClosing } = parseTagAttributes(rawAttrs);
      let hasXmlns = false;
      let hasXmlnsXlink = false;
      const rebuiltAttrs: string[] = [];

      for (const attr of attrs) {
        const lower = attr.name.toLowerCase();
        if (lower === 'viewbox') {
          rebuiltAttrs.push(`viewBox${attr.raw.slice(attr.name.length)}`);
        } else if (lower === 'xmlns') {
          hasXmlns = true;
          rebuiltAttrs.push(`xmlns${attr.raw.slice(attr.name.length)}`);
        } else if (lower === 'xmlns:xlink') {
          hasXmlnsXlink = true;
          rebuiltAttrs.push(`xmlns:xlink${attr.raw.slice(attr.name.length)}`);
        } else {
          rebuiltAttrs.push(attr.raw);
        }
      }

      if (!seenRootSvg) {
        seenRootSvg = true;
        const injected: string[] = [];
        if (!hasXmlns) {
          injected.push('xmlns="http://www.w3.org/2000/svg"');
        }
        if (needsXlinkNs && !hasXmlnsXlink) {
          injected.push('xmlns:xlink="http://www.w3.org/1999/xlink"');
        }
        if (injected.length > 0) {
          rebuiltAttrs.unshift(...injected);
        }
      }

      const attrStr = rebuiltAttrs.length > 0 ? ` ${rebuiltAttrs.join(' ')}` : '';
      return `<svg${attrStr}${selfClosing ? '/>' : '>'}`;
    }
  );

  return normalizedOpen.replace(/<\/svg(\s*)>/gi, '</svg$1>');
}

/**
 * Sanitize SVG markup before embedding as a base64 image (defense-in-depth).
 * Operates strictly on XML tags/elements (never mangling text nodes like "online=1"),
 * strips DOCTYPE/ENTITY declarations, active scripts, processing instructions (`<?xml-stylesheet?>`),
 * dangerous `<style>` blocks, event handlers (`on*`), non-allowlisted URIs,
 * namespace-prefixed active tags (`meta`, `link`, `base`, `iframe`, `object`, `embed`, `applet`),
 * blocks `<use>` count & DAG amplification bombs, normalizes HTML `<br>` / `<hr>` inside
 * `<foreignObject>`, and ensures XML-valid `<svg>`, `viewBox`, `xmlns`, and `xmlns:xlink`.
 */
export function sanitizeSvg(rawSvg: string): string {
  let svg = String(rawSvg ?? '');

  if (countSvgUseRefs(svg) > MAX_SVG_USE_REFS || hasSvgUseAmplification(svg)) {
    return '';
  }

  // Run fixed-point loop (up to 5 passes) to neutralize nested reconstruction payloads
  for (let pass = 0; pass < 5; pass++) {
    const prev = svg;

    // 0. Strip <!ENTITY ...>, <!DOCTYPE ...>, and DTD declarations linearly (before tag checks)
    if (svg.includes('<!')) {
      svg = svg.replace(/<!(?:ENTITY|ELEMENT|ATTLIST|NOTATION)\b[^>]*>/gi, '');
      svg = svg.replace(/<!(?:ENTITY|ELEMENT|ATTLIST|NOTATION)\b[\s\S]*$/i, '');
      // Linear: disjoint alternatives ('[' vs non-'[') with no nested quantifier
      svg = svg.replace(/<!DOCTYPE\b(?:\[[^\]]*\]|[^>[])*>/gi, '');
      svg = svg.replace(/<!DOCTYPE\b[^>]*>/gi, '');
      svg = svg.replace(/<!DOCTYPE[\s\S]*$/i, '');
    }

    // 1. Strip <?xml-stylesheet ...?> and other non-<?xml?> processing instructions linearly
    if (svg.includes('<?')) {
      if (svg.includes('?>')) {
        svg = svg.replace(/<\?xml-stylesheet\b[\s\S]*?\?>/gi, '');
        svg = svg.replace(/<\?(?!xml(?:\s|\?>))[\s\S]*?\?>/gi, '');
      }
      svg = svg.replace(/<\?xml-stylesheet\b[\s\S]*$/i, '');
      svg = svg.replace(/<\?(?!xml(?:\s|\?>))[\s\S]*$/i, '');
    }

    // 2. Strip script-bearing or handler-bearing <foreignObject> blocks linearly
    if (/foreignobject/i.test(svg)) {
      svg = replacePairedBlocksLinear(svg, 'foreignObject', 1, (_local, _attrs, _inner, full) =>
        isDangerousForeignObject(full) ? '' : full
      );
      svg = svg.replace(
        /<(?:[A-Za-z_][\w.-]*:)?foreignObject\b(?:"[^"]*"|'[^']*'|[^>"'])*\/?>/gi,
        (tag) => (isDangerousForeignObject(tag) ? '' : tag)
      );
    }

    // 3. Strip <script> and namespace-prefixed <*:script> blocks and standalone tags linearly
    if (/script/i.test(svg)) {
      svg = replacePairedBlocksLinear(svg, 'script', 1, () => '');
      svg = svg.replace(/<(?:[A-Za-z_][\w.-]*:)?script\b(?:"[^"]*"|'[^']*'|[^>"'])*\/?>/gi, '');
    }

    // 4. Strip active/embedded document and metadata elements linearly
    if (/(?:iframe|object|embed|applet|meta|link|base)\b/i.test(svg)) {
      svg = replacePairedBlocksLinear(
        svg,
        'iframe|object|embed|applet|meta|link|base',
        7,
        () => ''
      );
      svg = svg.replace(
        /<(?:[A-Za-z_][\w.-]*:)?(iframe|object|embed|applet|meta|link|base)\b(?:"[^"]*"|'[^']*'|[^>"'])*\/?>/gi,
        ''
      );
    }

    // 5. Strip <style> blocks containing @import, url(http...), image-set(), javascript:, or expression()
    if (/style/i.test(svg)) {
      svg = replacePairedBlocksLinear(
        svg,
        'style',
        1,
        (_local, _attrs, cssBody, full) => (isDangerousCss(cssBody) ? '' : full),
        (_local, _attrs, tail) => isDangerousCss(tail)
      );
    }

    // 6. Strip paired <animate>/<set> targeting href or event handlers linearly
    if (/(?:animate|set)\b/i.test(svg)) {
      svg = replacePairedBlocksLinear(svg, 'animate|set', 2, (_local, rawAttrs, _inner, full) =>
        isDangerousAnimateOrSet(rawAttrs) ? '' : full
      );
    }

    // 7. Sanitize attributes strictly inside XML opening tags (never text nodes)
    //    and normalize HTML void tags <br> / <hr> to XML-valid <br/> / <hr/>
    svg = transformOpeningTags(svg, (tagName, rawAttrs, fullTag) => {
      const localTag = getLocalXmlName(tagName);
      const forceSelfClose = localTag === 'br' || localTag === 'hr';

      if (rawAttrs.length === 0 && !forceSelfClose) {
        return fullTag;
      }

      if ((localTag === 'animate' || localTag === 'set') && isDangerousAnimateOrSet(rawAttrs)) {
        return '';
      }

      const { attrs, selfClosing } = parseTagAttributes(rawAttrs);
      const safeAttrs: string[] = [];
      let strippedAny = false;

      for (const attr of attrs) {
        if (isDangerousTagAttribute(localTag, attr)) {
          strippedAny = true;
          continue;
        }
        safeAttrs.push(attr.raw);
      }

      if (!strippedAny && (!forceSelfClose || selfClosing)) {
        return fullTag;
      }

      const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(' ')}` : '';
      return `<${tagName}${attrStr}${selfClosing || forceSelfClose ? '/>' : '>'}`;
    }, true);

    // Remove stray </br> or </hr> closing tags left if input used <br></br>
    if (/<\/(?:[A-Za-z_][\w.-]*:)?(?:br|hr)\s*>/i.test(svg)) {
      svg = svg.replace(/<\/(?:[A-Za-z_][\w.-]*:)?(?:br|hr)\s*>/gi, '');
    }

    if (countSvgUseRefs(svg) > MAX_SVG_USE_REFS || hasSvgUseAmplification(svg)) {
      return '';
    }

    if (svg === prev) break;
  }

  return normalizeSvgXmlNamespacesAndCase(svg);
}

function safeGetTheme(name?: unknown): ColorPalette {
  if (typeof name === 'string') {
    const trimmed = name.trim();
    if (trimmed.length > 0 && KNOWN_THEMES.has(trimmed)) {
      return { ...getTheme(trimmed) };
    }
  }
  return { ...getTheme('education') };
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return parseColor(trimmed).toUpperCase();
    }
  }
  return parseColor(fallback).toUpperCase();
}

function extractValidPalette(raw: unknown): Partial<ColorPalette> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: Partial<ColorPalette> = {};
  const keys: Array<keyof ColorPalette> = ['primary', 'secondary', 'accent', 'text', 'background'];

  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
    const val = obj[key];
    if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
      out[key] = parseColor(val.trim()).toUpperCase();
    }
  }
  return out;
}

function relativeLuminance(hex: string): number {
  const clean = parseColor(hex);
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return 1;
  const toLinear = (byte: number): number => {
    const s = byte / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function isDarkHex(hex: string): boolean {
  return relativeLuminance(hex) < 0.4;
}

function buildPaletteCssVars(palette: ColorPalette): string {
  const safePalette: ColorPalette = {
    primary: sanitizeHexColor(palette?.primary, SAFE_FALLBACK_PALETTE.primary),
    secondary: sanitizeHexColor(palette?.secondary, SAFE_FALLBACK_PALETTE.secondary),
    accent: sanitizeHexColor(palette?.accent, SAFE_FALLBACK_PALETTE.accent),
    text: sanitizeHexColor(palette?.text, SAFE_FALLBACK_PALETTE.text),
    background: sanitizeHexColor(palette?.background, SAFE_FALLBACK_PALETTE.background),
  };
  const tokens = getSemanticTokens(safePalette);

  const dark = isDarkHex(safePalette.background);
  const headerText =
    contrastRatio('FFFFFF', safePalette.primary) >= contrastRatio('111827', safePalette.primary)
      ? '#FFFFFF'
      : '#111827';
  const tealPillBg =
    !dark &&
    contrastRatio('FFFFFF', tokens.accentTeal) < 4.5 &&
    contrastRatio('0F172A', tokens.accentTeal) < 4.5
      ? '#0F766E'
      : `#${tokens.accentTeal}`;
  const amberPillBg = dark
    ? `#${tokens.accentAmber}`
    : contrastRatio('FFFFFF', tokens.accentAmber) >= 4.5
      ? `#${tokens.accentAmber}`
      : '#B45309';
  const onTeal =
    contrastRatio('FFFFFF', tealPillBg) >= contrastRatio('0F172A', tealPillBg)
      ? '#FFFFFF'
      : '#0F172A';
  const onAmber =
    contrastRatio('FFFFFF', amberPillBg) >= contrastRatio('0F172A', amberPillBg)
      ? '#FFFFFF'
      : '#0F172A';

  if (dark) {
    return [
      `--bg:#${safePalette.background}`,
      `--text:#${safePalette.text}`,
      `--primary:#${safePalette.primary}`,
      `--secondary:#${safePalette.secondary}`,
      `--accent:#${safePalette.accent}`,
      `--accent-amber:#${tokens.accentAmber}`,
      `--accent-teal:#${tokens.accentTeal}`,
      `--accent-crimson:#${tokens.accentCrimson}`,
      `--teal-pill-bg:${tealPillBg}`,
      `--amber-pill-bg:${amberPillBg}`,
      `--on-teal:${onTeal}`,
      `--on-amber:${onAmber}`,
      `--card-bg:#${tokens.cardBg}`,
      `--card-border:#${tokens.cardBorder}`,
      `--hero-bg:#${tokens.heroBg}`,
      `--hero-text:#${tokens.heroText}`,
      `--hero-muted:#${tokens.heroMuted}`,
      `--stage-bg:#${tokens.stageBg}`,
      `--stage-border:#${tokens.stageBorder}`,
      `--table-border:#${tokens.tableBorder}`,
      `--heading-fg:#93C5FD`,
      `--meta-fg:#C7D2FE`,
      `--surface:rgba(255,255,255,0.06)`,
      `--surface-alt:rgba(255,255,255,0.10)`,
      `--border:rgba(255,255,255,0.22)`,
      `--muted:#CBD5E1`,
      `--def-bg:rgba(45,212,191,0.12)`,
      `--def-border:rgba(45,212,191,0.42)`,
      `--def-accent:#${tokens.accentTeal}`,
      `--def-label:#5EEAD4`,
      `--rem-bg:rgba(245,158,11,0.16)`,
      `--rem-border:rgba(251,191,36,0.48)`,
      `--rem-accent:#${tokens.accentAmber}`,
      `--rem-label:#FCD34D`,
      `--table-header-bg:#${safePalette.primary}`,
      `--table-header-text:${headerText}`,
      `--table-stripe:rgba(255,255,255,0.05)`,
      `--table-hover:rgba(255,255,255,0.10)`,
      `--badge-bg:rgba(245,158,11,0.22)`,
      `--badge-text:#FCD34D`,
      `--badge-border:#F59E0B`,
      `--mcq-bg:rgba(255,255,255,0.06)`,
      `--mcq-hover:rgba(96,165,250,0.18)`,
      `--mcq-selected-bg:rgba(59,130,246,0.26)`,
      `--mcq-selected-border:#60A5FA`,
      `--mcq-correct-bg:rgba(16,185,129,0.24)`,
      `--mcq-correct-border:#34D399`,
      `--mcq-wrong-bg:rgba(239,68,68,0.22)`,
      `--mcq-wrong-border:#F87171`,
    ].join(';');
  }

  const lightHeadingFg =
    contrastRatio(safePalette.primary, safePalette.background) >= 4.5
      ? `#${safePalette.primary}`
      : '#1E3A5F';
  // Enforce WCAG AA (>= 4.5:1 on both slide bg and #F1F5F9 surface-alt); education #6E8898 (3.72:1) upgrades to #4A6572 (>= 6.1:1)
  const lightMetaFg =
    contrastRatio(safePalette.secondary, safePalette.background) >= 4.5 &&
    contrastRatio(safePalette.secondary, 'F1F5F9') >= 4.5
      ? `#${safePalette.secondary}`
      : '#4A6572';

  return [
    `--bg:#${safePalette.background}`,
    `--text:#${safePalette.text}`,
    `--primary:#${safePalette.primary}`,
    `--secondary:#${safePalette.secondary}`,
    `--accent:#${safePalette.accent}`,
    `--accent-amber:#${tokens.accentAmber}`,
    `--accent-teal:#${tokens.accentTeal}`,
    `--accent-crimson:#${tokens.accentCrimson}`,
    `--teal-pill-bg:${tealPillBg}`,
    `--amber-pill-bg:${amberPillBg}`,
    `--on-teal:${onTeal}`,
    `--on-amber:${onAmber}`,
    `--card-bg:#${tokens.cardBg}`,
    `--card-border:#${tokens.cardBorder}`,
    `--hero-bg:#${tokens.heroBg}`,
    `--hero-text:#${tokens.heroText}`,
    `--hero-muted:#${tokens.heroMuted}`,
    `--stage-bg:#${tokens.stageBg}`,
    `--stage-border:#${tokens.stageBorder}`,
    `--table-border:#${tokens.tableBorder}`,
    `--heading-fg:${lightHeadingFg}`,
    `--meta-fg:${lightMetaFg}`,
    `--surface:#${tokens.stageBg}`,
    `--surface-alt:#${tokens.cardBg}`,
    `--border:#${tokens.cardBorder}`,
    `--muted:#4A6572`,
    `--def-bg:#EDF4F8`,
    `--def-border:#${tokens.cardBorder}`,
    `--def-accent:#${tokens.accentTeal}`,
    `--def-label:#${tokens.accentTeal}`,
    `--rem-bg:#FEF9E7`,
    `--rem-border:#${tokens.accentAmber}`,
    `--rem-accent:#${tokens.accentAmber}`,
    `--rem-label:#92400E`,
    `--table-header-bg:#${safePalette.primary}`,
    `--table-header-text:${headerText}`,
    `--table-stripe:#F8FAFC`,
    `--table-hover:#E6F0F6`,
    `--badge-bg:#FEF3C7`,
    `--badge-text:#92400E`,
    `--badge-border:#D97706`,
    `--mcq-bg:#${tokens.cardBg}`,
    `--mcq-hover:#E2ECF2`,
    `--mcq-selected-bg:#E0F2FE`,
    `--mcq-selected-border:#${safePalette.primary}`,
    `--mcq-correct-bg:#DCFCE7`,
    `--mcq-correct-border:#15803D`,
    `--mcq-wrong-bg:#FEE2E2`,
    `--mcq-wrong-border:#DC2626`,
  ].join(';');
}

export function formatCellValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.label === 'string' && typeof obj.text === 'string') {
      return `${obj.label}: ${obj.text}`;
    }
    if (typeof obj.title === 'string' && typeof obj.description === 'string') {
      return `${obj.title}: ${obj.description}`;
    }
    if (typeof obj.label === 'string') return obj.label;
    if (typeof obj.name === 'string') return obj.name;
    if (typeof obj.title === 'string') return obj.title;
    if (typeof obj.text === 'string') return obj.text;
    return JSON.stringify(value);
  }
  return String(value);
}

export function extractTableVisualData(visual: SlideVisual): NormalizedTableData | null {
  const spec = visual.visualSpec;
  if (!spec || typeof spec !== 'object') return null;

  const rawTable = spec.table;
  if (rawTable && typeof rawTable === 'object' && !Array.isArray(rawTable)) {
    const tbl = rawTable as Record<string, unknown>;
    const rawCols = Array.isArray(tbl.columns) && tbl.columns.length > 0
      ? tbl.columns
      : Array.isArray(tbl.headers) && tbl.headers.length > 0
        ? tbl.headers
        : [];
    const rawRows = Array.isArray(tbl.rows) ? tbl.rows : [];
    const columns = rawCols.map((c) => formatCellValue(c));
    const rows = rawRows.map((row) =>
      Array.isArray(row) ? row.map((cell) => formatCellValue(cell)) : [formatCellValue(row)]
    );
    if (columns.length > 0 || rows.length > 0) {
      const title =
        tbl.title !== undefined && tbl.title !== null && String(tbl.title).trim().length > 0
          ? String(tbl.title).trim()
          : undefined;
      return { title, columns, rows };
    }
  }

  return null;
}

export function extractComparisonVisualData(visual: SlideVisual): NormalizedTableData | null {
  const spec = visual.visualSpec;
  if (!spec || typeof spec !== 'object') return null;

  const rawComp = spec.comparison;
  if (rawComp && typeof rawComp === 'object' && !Array.isArray(rawComp)) {
    const comp = rawComp as Record<string, unknown>;
    const title =
      comp.title !== undefined && comp.title !== null && String(comp.title).trim().length > 0
        ? String(comp.title).trim()
        : undefined;

    // Shape 1: { items: [{ name, features: { [k]: v } }], features: [...] }
    const rawItems = Array.isArray(comp.items) ? comp.items : [];
    const rawFeatures = Array.isArray(comp.features) ? comp.features : [];
    if (rawItems.length > 0) {
      const itemObjs = rawItems.map((it, idx) => {
        if (it && typeof it === 'object' && !Array.isArray(it)) {
          const obj = it as Record<string, unknown>;
          return {
            name: formatCellValue(obj.name ?? obj.title ?? obj.label ?? `Option ${idx + 1}`),
            features:
              obj.features && typeof obj.features === 'object' && !Array.isArray(obj.features)
                ? (obj.features as Record<string, unknown>)
                : {},
          };
        }
        return { name: formatCellValue(it), features: {} as Record<string, unknown> };
      });

      let featureKeys = rawFeatures.map((f) => formatCellValue(f)).filter(Boolean);
      if (featureKeys.length === 0) {
        const keySet = new Set<string>();
        for (const item of itemObjs) {
          for (const key of Object.keys(item.features)) {
            keySet.add(key);
          }
        }
        featureKeys = [...keySet];
      }

      const columns = ['Tiêu chí', ...itemObjs.map((it) => it.name)];
      const rows = featureKeys.map((fk) => [
        fk,
        ...itemObjs.map((it) => {
          const rawVal = it.features[fk];
          return rawVal === undefined || rawVal === null || rawVal === '' ? '—' : formatCellValue(rawVal);
        }),
      ]);
      return { title, columns, rows };
    }

    // Shape 2: { columns/headers, rows } inside comparison
    const rawCols = Array.isArray(comp.columns) && comp.columns.length > 0
      ? comp.columns
      : Array.isArray(comp.headers) && comp.headers.length > 0
        ? comp.headers
        : [];
    const rawRows = Array.isArray(comp.rows) ? comp.rows : [];
    if (rawCols.length > 0 || rawRows.length > 0) {
      return {
        title,
        columns: rawCols.map((c) => formatCellValue(c)),
        rows: rawRows.map((row) =>
          Array.isArray(row) ? row.map((cell) => formatCellValue(cell)) : [formatCellValue(row)]
        ),
      };
    }
  }

  // Fallback: comparison kind using visualSpec.table
  return extractTableVisualData(visual);
}

export function extractListVisualData(visual: SlideVisual): NormalizedListData | null {
  const spec = visual.visualSpec;
  if (!spec || typeof spec !== 'object') return null;

  const rawList = spec.list;
  if (rawList && typeof rawList === 'object' && !Array.isArray(rawList)) {
    const list = rawList as Record<string, unknown>;
    const rawItems = Array.isArray(list.items) ? list.items : [];
    const items = rawItems.map((it) => formatCellValue(it)).filter((s) => s.trim().length > 0);
    if (items.length > 0) {
      const title =
        list.title !== undefined && list.title !== null && String(list.title).trim().length > 0
          ? String(list.title).trim()
          : undefined;
      return {
        title,
        ordered: Boolean(list.ordered),
        items,
      };
    }
  }

  return null;
}

/**
 * Determine whether a slide's visual can be rendered natively as semantic HTML
 * (`<table>` / `<ul>` / `<ol>`) without invoking Puppeteer.
 */
export function hasNativeHtmlVisual(slide: SlideItem): boolean {
  const visual = slide.visual;
  if (!visual || !visual.kind) return false;
  const kind = visual.kind.toLowerCase();
  if (!NATIVE_HTML_VISUAL_KINDS.has(kind)) return false;

  if (kind === 'table') return extractTableVisualData(visual) !== null;
  if (kind === 'comparison') return extractComparisonVisualData(visual) !== null;
  if (kind === 'list') return extractListVisualData(visual) !== null;
  return false;
}

function resolveTimerSeconds(slide: SlideItem): number {
  const suggested = slide.pacing?.suggestedMinutes;
  if (typeof suggested === 'number' && Number.isFinite(suggested) && suggested > 0) {
    return Math.max(10, Math.round(suggested * 60));
  }
  const type = slide.type || 'content';
  if (type === 'quiz' || type === 'check_previous_mcq') {
    return 60;
  }
  if (type === 'exercise' || type === 'check_previous_essay') {
    return 300;
  }
  return 120;
}

export function extractCorrectLetter(source: string): string | undefined {
  const normalized = String(source ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return undefined;
  const explicitMatch = normalized.match(EXPLICIT_ANSWER_LETTER_RE);
  if (explicitMatch) {
    return explicitMatch[1].toUpperCase();
  }
  const leadingMatch = normalized.match(LEADING_ANSWER_LETTER_RE);
  if (leadingMatch) {
    return leadingMatch[1].toUpperCase();
  }
  return undefined;
}

export function parseSequentialNumberedAnswers(answerText: string): {
  preamble: string;
  items: Array<{ num: string; text: string }>;
} | null {
  const trimmed = String(answerText ?? '').trim();
  if (!trimmed) return null;

  // Non-consuming delimiter lookbehind preserves the leading separator so skipping a non-sequential
  // equation number (e.g. "2³ = 8. 3. A") never consumes the space before "3. ".
  const multiNumRe = /(?<=^|[\s;\n])(?:Câu\s*)?(\d{1,2})[.:)]\s+/gi;
  const matches = [...trimmed.matchAll(multiNumRe)];
  const seqMatches: RegExpMatchArray[] = [];
  let expectedNum = 1;
  for (const m of matches) {
    if (parseInt(m[1], 10) === expectedNum) {
      seqMatches.push(m);
      expectedNum++;
    }
  }

  if (seqMatches.length < 2) {
    return null;
  }

  const firstMatchIdx = seqMatches[0].index ?? 0;
  const preamble = trimmed.slice(0, firstMatchIdx).trim();
  const items: Array<{ num: string; text: string }> = [];
  for (let i = 0; i < seqMatches.length; i++) {
    const startIdx = (seqMatches[i].index ?? 0) + seqMatches[i][0].length;
    const endIdx =
      i + 1 < seqMatches.length ? (seqMatches[i + 1].index ?? trimmed.length) : trimmed.length;
    const segText = trimmed.slice(startIdx, endIdx).replace(/[;\s]+$/, '').trim();
    if (segText) {
      items.push({ num: seqMatches[i][1], text: segText });
    }
  }

  return items.length >= 2 ? { preamble, items } : null;
}

function parseMcqFromSlide(slide: SlideItem, bullets: string[]): ParsedMcq | null {
  const slideType = (slide.type || 'content').toLowerCase();
  const isMcqCandidate = MCQ_ELIGIBLE_TYPES.has(slideType) || Boolean(slide.miniCheck);
  if (!isMcqCandidate) {
    return null;
  }

  const options: Array<{ letter: string; text: string }> = [];
  const promptBullets: string[] = [];

  for (const bullet of bullets) {
    const match = bullet.match(MCQ_OPTION_RE);
    if (match) {
      options.push({ letter: match[1].toUpperCase(), text: match[2].trim() });
    } else {
      promptBullets.push(bullet);
    }
  }

  if (options.length < 2) {
    return null;
  }

  const mc = slide.miniCheck;
  let answerText: string | undefined;
  let questionOnlyText: string | undefined;
  let hintText: string | undefined;
  let correctLetter: string | undefined;

  if (mc) {
    const rawAnswer = typeof mc.answer === 'string' ? mc.answer.trim() : '';
    const rawQuestion = typeof mc.question === 'string' ? mc.question.trim() : '';
    const rawHint = typeof mc.hint === 'string' ? mc.hint.trim() : '';

    if (rawAnswer) {
      answerText = rawAnswer;
    } else if (rawQuestion) {
      questionOnlyText = rawQuestion;
    }

    if (rawHint) {
      hintText = rawHint;
    }

    const searchSource = rawAnswer || rawQuestion;
    if (searchSource) {
      correctLetter = extractCorrectLetter(searchSource);
    }
  }

  return {
    promptBullets,
    options,
    correctLetter,
    answerText,
    questionOnlyText,
    hintText,
  };
}

function buildInlineControllerScript(): string {
  return `(function(){
  'use strict';
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  if (!slides.length) return;

  var total = slides.length;
  var current = 0;

  var progressBar = document.getElementById('progress-bar');
  var counterEl = document.getElementById('slide-counter');
  var prevBtn = document.getElementById('btn-prev');
  var nextBtn = document.getElementById('btn-next');
  var notesBtn = document.getElementById('btn-notes');
  var notesPanel = document.getElementById('notes-panel');
  var notesBody = document.getElementById('notes-body');
  var notesClose = document.getElementById('btn-notes-close');
  var overviewBtn = document.getElementById('btn-overview');
  var overviewModal = document.getElementById('overview-modal');
  var overviewClose = document.getElementById('btn-overview-close');
  var overviewCards = Array.prototype.slice.call(document.querySelectorAll('.overview-card'));
  var blackoutBtn = document.getElementById('btn-blackout');
  var blackoutOverlay = document.getElementById('blackout-overlay');
  var fullscreenBtn = document.getElementById('btn-fullscreen');
  var printBtn = document.getElementById('btn-print');
  var timerBtn = document.getElementById('btn-timer');
  var timerDisplay = document.getElementById('timer-display');
  var timerResetBtn = document.getElementById('btn-timer-reset');

  var timerInterval = null;
  var timerRunning = false;
  var timerRemaining = 60;

  function formatTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
  }

  function updateTimerUI() {
    if (!timerDisplay || !timerBtn) return;
    timerDisplay.textContent = formatTime(timerRemaining);
    timerBtn.classList.toggle('is-running', timerRunning);
    timerBtn.classList.toggle('is-warning', timerRemaining > 0 && timerRemaining <= 15);
    timerBtn.classList.toggle('is-expired', timerRemaining === 0);
  }

  function stopTimer() {
    if (timerInterval !== null) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    timerRunning = false;
    updateTimerUI();
  }

  function seedTimerForSlide(idx) {
    stopTimer();
    var sec = parseInt(slides[idx].getAttribute('data-timer-seconds') || '120', 10);
    timerRemaining = isNaN(sec) || sec <= 0 ? 120 : sec;
    updateTimerUI();
  }

  function toggleTimer() {
    if (timerRunning) {
      stopTimer();
      return;
    }
    if (timerRemaining <= 0) {
      seedTimerForSlide(current);
    }
    timerRunning = true;
    updateTimerUI();
    timerInterval = setInterval(function() {
      if (timerRemaining > 0) {
        timerRemaining -= 1;
        updateTimerUI();
      }
      if (timerRemaining <= 0) {
        stopTimer();
      }
    }, 1000);
  }

  function syncNotes(idx) {
    if (!notesBody) return;
    var src = slides[idx].querySelector('.slide-notes-source');
    if (src) {
      var clones = Array.prototype.map.call(src.childNodes, function(node) {
        return node.cloneNode(true);
      });
      notesBody.replaceChildren.apply(notesBody, clones);
    } else {
      var empty = document.createElement('p');
      empty.className = 'notes-empty';
      empty.textContent = 'Không có ghi chú giảng viên cho slide này.';
      notesBody.replaceChildren(empty);
    }
  }

  function showSlide(idx, updateHash) {
    var clamped = Math.max(0, Math.min(total - 1, idx));
    current = clamped;
    for (var i = 0; i < total; i++) {
      var active = i === current;
      slides[i].classList.toggle('is-active', active);
      slides[i].setAttribute('aria-hidden', active ? 'false' : 'true');
    }
    if (progressBar) {
      progressBar.style.width = (((current + 1) / total) * 100).toFixed(2) + '%';
    }
    if (counterEl) {
      counterEl.textContent = (current + 1) + ' / ' + total;
    }
    if (prevBtn) prevBtn.disabled = current === 0;
    if (nextBtn) nextBtn.disabled = current === total - 1;
    for (var j = 0; j < overviewCards.length; j++) {
      overviewCards[j].classList.toggle('is-current', j === current);
    }
    syncNotes(current);
    seedTimerForSlide(current);
    if (updateHash !== false && window.history && window.history.replaceState) {
      try {
        window.history.replaceState(null, '', '#slide-' + (current + 1));
      } catch (e) {}
    }
  }

  function toggleNotes(force) {
    if (!notesPanel) return;
    var nextState = typeof force === 'boolean' ? force : notesPanel.hidden;
    notesPanel.hidden = !nextState;
    if (notesBtn) {
      notesBtn.setAttribute('aria-expanded', nextState ? 'true' : 'false');
      notesBtn.classList.toggle('is-active', nextState);
    }
  }

  function toggleOverview(force) {
    if (!overviewModal) return;
    var nextState = typeof force === 'boolean' ? force : overviewModal.hidden;
    overviewModal.hidden = !nextState;
    if (overviewBtn) {
      overviewBtn.setAttribute('aria-expanded', nextState ? 'true' : 'false');
      overviewBtn.classList.toggle('is-active', nextState);
    }
    if (counterEl) {
      counterEl.setAttribute('aria-expanded', nextState ? 'true' : 'false');
      counterEl.classList.toggle('is-active', nextState);
    }
  }

  function toggleBlackout(force) {
    if (!blackoutOverlay) return;
    var nextState = typeof force === 'boolean' ? force : blackoutOverlay.hidden;
    blackoutOverlay.hidden = !nextState;
    if (blackoutBtn) {
      blackoutBtn.classList.toggle('is-active', nextState);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(function() {});
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function() {});
    }
  }

  function toggleMcqReveal(slideEl) {
    var box = slideEl.querySelector('.mcq-answer-box');
    var btn = slideEl.querySelector('.mcq-reveal-btn');
    var mcq = slideEl.querySelector('.mcq-block');
    if (!box) return;
    var revealing = box.hidden;
    box.hidden = !revealing;
    if (btn) {
      btn.setAttribute('aria-expanded', revealing ? 'true' : 'false');
      btn.textContent = revealing ? 'Ẩn đáp án (R)' : 'Hiện đáp án (R)';
    }
    if (mcq) {
      var correct = mcq.getAttribute('data-correct') || '';
      var opts = Array.prototype.slice.call(mcq.querySelectorAll('.mcq-option'));
      for (var i = 0; i < opts.length; i++) {
        var opt = opts[i];
        var letter = opt.getAttribute('data-option') || '';
        opt.classList.remove('is-correct', 'is-wrong');
        if (revealing && correct) {
          if (letter === correct) {
            opt.classList.add('is-correct');
          } else if (opt.classList.contains('is-selected')) {
            opt.classList.add('is-wrong');
          }
        }
      }
    }
  }

  document.addEventListener('click', function(ev) {
    var target = ev.target;
    if (!target || !target.closest) return;

    var optBtn = target.closest('.mcq-option');
    if (optBtn) {
      var mcq = optBtn.closest('.mcq-block');
      if (mcq) {
        var allOpts = Array.prototype.slice.call(mcq.querySelectorAll('.mcq-option'));
        for (var i = 0; i < allOpts.length; i++) {
          var isMe = allOpts[i] === optBtn;
          allOpts[i].classList.toggle('is-selected', isMe);
          allOpts[i].setAttribute('aria-pressed', isMe ? 'true' : 'false');
        }
        var box = mcq.querySelector('.mcq-answer-box');
        if (box && !box.hidden) {
          var correct = mcq.getAttribute('data-correct') || '';
          for (var j = 0; j < allOpts.length; j++) {
            var letter = allOpts[j].getAttribute('data-option') || '';
            allOpts[j].classList.remove('is-correct', 'is-wrong');
            if (correct) {
              if (letter === correct) allOpts[j].classList.add('is-correct');
              else if (allOpts[j].classList.contains('is-selected')) allOpts[j].classList.add('is-wrong');
            }
          }
        }
      }
      return;
    }

    var revealBtn = target.closest('.mcq-reveal-btn');
    if (revealBtn) {
      var slideEl = revealBtn.closest('.slide');
      if (slideEl) toggleMcqReveal(slideEl);
      return;
    }

    var card = target.closest('.overview-card');
    if (card) {
      var idx = parseInt(card.getAttribute('data-slide-index') || '0', 10);
      toggleOverview(false);
      showSlide(idx);
      return;
    }
  });

  if (prevBtn) prevBtn.addEventListener('click', function() { showSlide(current - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function() { showSlide(current + 1); });
  if (counterEl) counterEl.addEventListener('click', function() { toggleOverview(); });
  if (notesBtn) notesBtn.addEventListener('click', function() { toggleNotes(); });
  if (notesClose) notesClose.addEventListener('click', function() { toggleNotes(false); });
  if (overviewBtn) overviewBtn.addEventListener('click', function() { toggleOverview(); });
  if (overviewClose) overviewClose.addEventListener('click', function() { toggleOverview(false); });
  if (blackoutBtn) blackoutBtn.addEventListener('click', function() { toggleBlackout(); });
  if (blackoutOverlay) blackoutOverlay.addEventListener('click', function() { toggleBlackout(false); });
  if (fullscreenBtn) fullscreenBtn.addEventListener('click', function() { toggleFullscreen(); });
  if (printBtn) printBtn.addEventListener('click', function() { window.print(); });
  if (timerBtn) timerBtn.addEventListener('click', function() { toggleTimer(); });
  if (timerResetBtn) timerResetBtn.addEventListener('click', function() { seedTimerForSlide(current); });

  document.addEventListener('keydown', function(ev) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    var key = ev.key;
    if (key === 'Escape') {
      if (blackoutOverlay && !blackoutOverlay.hidden) { toggleBlackout(false); return; }
      if (overviewModal && !overviewModal.hidden) { toggleOverview(false); return; }
      if (notesPanel && !notesPanel.hidden) { toggleNotes(false); return; }
      return;
    }
    if (blackoutOverlay && !blackoutOverlay.hidden) {
      if (key === 'b' || key === 'B') { ev.preventDefault(); toggleBlackout(false); }
      return;
    }
    if (overviewModal && !overviewModal.hidden) {
      if (key === 'o' || key === 'O' || key === 'g' || key === 'G') { ev.preventDefault(); toggleOverview(false); }
      return;
    }

    if (key === 'ArrowRight' || key === 'PageDown') {
      ev.preventDefault();
      showSlide(current + 1);
    } else if (key === ' ') {
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      ev.preventDefault();
      showSlide(current + 1);
    } else if (key === 'ArrowLeft' || key === 'PageUp') {
      ev.preventDefault();
      showSlide(current - 1);
    } else if (key === 'Home') {
      ev.preventDefault();
      showSlide(0);
    } else if (key === 'End') {
      ev.preventDefault();
      showSlide(total - 1);
    } else if (key === 'n' || key === 'N' || key === 'p' || key === 'P') {
      ev.preventDefault();
      toggleNotes();
    } else if (key === 'f' || key === 'F') {
      ev.preventDefault();
      toggleFullscreen();
    } else if (key === 'b' || key === 'B') {
      ev.preventDefault();
      toggleBlackout();
    } else if (key === 'o' || key === 'O' || key === 'g' || key === 'G') {
      ev.preventDefault();
      toggleOverview();
    } else if (key === 't' || key === 'T') {
      ev.preventDefault();
      if (ev.shiftKey) {
        seedTimerForSlide(current);
      } else {
        toggleTimer();
      }
    } else if (key === 'r' || key === 'R') {
      ev.preventDefault();
      toggleMcqReveal(slides[current]);
    }
  });

  var initialIndex = 0;
  var hashMatch = (window.location.hash || '').match(/^#slide-(\\d+)$/);
  if (hashMatch) {
    var parsed = parseInt(hashMatch[1], 10) - 1;
    if (!isNaN(parsed) && parsed >= 0 && parsed < total) {
      initialIndex = parsed;
    }
  }
  showSlide(initialIndex, false);
})();`;
}

function buildStylesheet(rootPalette: ColorPalette): string {
  const rootVars = buildPaletteCssVars(rootPalette);
  return `
:root {
  ${rootVars};
  --font-sans: 'Segoe UI', 'Roboto', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif;
  --stage-radius: 10px;
  --toolbar-h: 52px;
}
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  font-family: var(--font-sans);
  background: #0F172A;
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}
.deck-shell {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px 16px calc(var(--toolbar-h) + 12px);
  overflow: hidden;
  position: relative;
}
.stage-viewport {
  position: relative;
  width: min(calc(100vw - 32px), calc((100vh - var(--toolbar-h) - 28px) * 16 / 9));
  aspect-ratio: 16 / 9;
  max-height: calc(100vh - var(--toolbar-h) - 28px);
  background: var(--bg);
  border-radius: var(--stage-radius);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.48), 0 0 0 1px rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.progress-track {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 5px;
  background: rgba(148, 163, 184, 0.28);
  z-index: 25;
}
.progress-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, var(--primary), var(--accent-teal), var(--accent-amber));
  transition: width 180ms ease;
}
.slide {
  display: none;
  position: absolute;
  inset: 0;
  background: var(--bg);
  color: var(--text);
  padding: clamp(14px, 2.1vw, 28px) clamp(20px, 3vw, 40px) clamp(12px, 1.7vw, 22px);
  flex-direction: column;
  justify-content: space-between;
  gap: clamp(8px, 1.15vh, 15px);
  overflow: hidden;
}
.slide.is-active {
  display: flex;
}
.slide-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 24px;
  flex-shrink: 0;
}
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: clamp(11px, 1.05vw, 14px);
  font-weight: 600;
  color: var(--meta-fg);
  letter-spacing: 0.01em;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.breadcrumb-sep {
  opacity: 0.72;
}
.header-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.badge-self-study {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: clamp(10px, 0.95vw, 12px);
  font-weight: 700;
  letter-spacing: 0.05em;
  background: var(--badge-bg);
  color: var(--badge-text);
  border: 1px solid var(--badge-border);
}
.badge-slide-type {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 6px;
  font-size: clamp(10px, 0.85vw, 11px);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  background: var(--surface-alt);
  color: var(--meta-fg);
  border: 1px solid var(--border);
}
.slide-title {
  margin: 0;
  padding-bottom: 6px;
  border-bottom: 2.5px solid var(--border);
  font-size: clamp(20px, 2.3vw, 33px);
  line-height: 1.2;
  font-weight: 800;
  color: var(--heading-fg);
  letter-spacing: -0.01em;
  flex-shrink: 0;
}
.archetype-visual-dominant .slide-title {
  border-bottom-color: var(--accent-teal);
}
.archetype-quiz-card .slide-title {
  border-bottom-color: var(--accent-amber);
}
.archetype-comparison-split .slide-title {
  border-bottom-color: var(--primary);
}
/* Archetype 1: Hero Cover (rich dark editorial canvas + framed right visual preview) */
.slide--hero.archetype-hero-cover {
  background: linear-gradient(135deg, var(--hero-bg) 0%, #102532 100%);
  color: var(--hero-text);
  box-shadow: inset 10px 0 0 var(--accent-amber);
}
.slide--hero.archetype-hero-cover .breadcrumb {
  color: var(--accent-amber);
}
.slide--hero.archetype-hero-cover .badge-slide-type {
  background: rgba(255, 255, 255, 0.12);
  color: var(--hero-text);
  border-color: rgba(255, 255, 255, 0.28);
}
.slide--hero.archetype-hero-cover .slide-title {
  border-bottom: none;
  padding-bottom: 0;
  color: var(--hero-text);
}
.slide--hero.archetype-hero-cover .hero-subtitles {
  color: var(--hero-muted);
}
.slide--hero.archetype-hero-cover .slide-footer {
  border-top-color: rgba(45, 212, 191, 0.35);
  color: var(--hero-muted);
}
.slide--hero.archetype-hero-cover .slide-number-tag {
  color: var(--hero-muted);
}
.slide--hero.archetype-hero-cover .visual-frame,
.slide--hero .visual-frame {
  background: #FFFFFF;
  color: #0F172A;
  --bg: #FFFFFF;
  --text: #0F172A;
  --heading-fg: #1E3A5F;
  --muted: #475569;
  --surface: #F1F6F9;
  --surface-alt: #EDF3F7;
  --border: #CBD5E1;
  --card-bg: #F8FAFC;
  --card-border: #CBD5E1;
  --table-border: #94A3B8;
  --table-stripe: #F8FAFC;
  --table-hover: #E6F0F6;
  border: 2px solid var(--card-border);
  border-top: 5px solid var(--accent-amber);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.32);
}
.slide--hero.archetype-hero-cover .visual-caption {
  color: var(--hero-muted);
}
.slide--hero .slide-main {
  justify-content: center;
  align-items: center;
  text-align: center;
}
.slide--hero .slide-title {
  font-size: clamp(26px, 3.1vw, 44px);
  text-align: center;
  margin-bottom: 10px;
}
.slide--hero.has-visual .slide-title {
  font-size: clamp(24px, 2.7vw, 38px);
  text-align: left;
}
.slide--hero.has-visual .slide-main {
  text-align: left;
  align-items: stretch;
}
.hero-accent-bar {
  width: 84px;
  height: 5px;
  border-radius: 3px;
  background: var(--accent-amber);
  margin: 0 auto 14px;
}
.slide--hero.has-visual .hero-accent-bar {
  margin: 0 0 14px;
}
.slide-main {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(14px, 1.9vw, 26px);
  align-items: stretch;
}
.slide-main.layout-split {
  grid-template-columns: minmax(0, 46%) minmax(0, 54%);
}
/* Archetype 2: Visual-Dominant (~36% compact annotation rail + ~64% dominant visual stage) */
.slide-main.layout-visual-primary {
  grid-template-columns: minmax(0, 36%) minmax(0, 64%);
}
/* Archetype 3: Comparison-Split (~38% key takeaways + ~62% prominent bordered table/comparison) */
.slide-main.layout-comparison {
  grid-template-columns: minmax(0, 38%) minmax(0, 62%);
}
/* Archetype 4: Cards-Grid (structured numbered cards/tiles) */
.slide-main.layout-cards-split {
  grid-template-columns: minmax(0, 47%) minmax(0, 53%);
}
.slide-main.layout-cards-full {
  grid-template-columns: 1fr;
}
/* Archetype 5: Quiz-Card (generous numbered question cards + compact reference rail) */
.slide-main.layout-quiz-split {
  grid-template-columns: minmax(0, 56%) minmax(0, 44%);
}
.slide-main.layout-visual-only {
  grid-template-columns: 1fr;
}
.slide-text-col {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: clamp(8px, 1.1vh, 14px);
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}
.archetype-visual-dominant.has-visual .slide-text-col {
  background: var(--surface);
  border: 1.5px solid var(--card-border);
  border-left: 5px solid var(--accent-teal);
  border-radius: 10px;
  padding: clamp(10px, 1.2vw, 16px);
}
.slide--hero:not(.has-visual) .slide-text-col {
  justify-content: center;
  align-items: center;
  max-width: 86%;
  margin: 0 auto;
}
.slide--hero.has-visual .slide-text-col {
  justify-content: center;
}
.hero-subtitles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: clamp(14px, 1.45vw, 22px);
  line-height: 1.48;
  color: var(--muted);
}
.bullet-list {
  margin: 0;
  padding-left: 1.25em;
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 0.9vh, 12px);
  font-size: clamp(13px, 1.32vw, 19.5px);
  line-height: 1.44;
}
.bullet-list li {
  color: var(--text);
}
.bullet-list li::marker {
  color: var(--heading-fg);
}
.bullet-list li.sub-bullet {
  margin-left: 1.1em;
  font-size: 0.93em;
  color: var(--muted);
  list-style-type: circle;
}
/* Structured numbered cards for cards-grid & quiz-card archetypes */
.cards-grid-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(8px, 1.05vh, 13px);
}
.layout-cards-full .cards-grid-list {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(10px, 1.3vw, 18px);
}
.tile-card {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: clamp(10px, 1.15vw, 15px) clamp(12px, 1.3vw, 17px);
  border-radius: 9px;
  background: var(--card-bg);
  border: 1.5px solid var(--card-border);
  border-left: 5px solid var(--primary);
  font-size: clamp(13px, 1.25vw, 18.5px);
  line-height: 1.42;
  color: var(--text);
}
.tile-card:nth-child(3n + 2) {
  border-left-color: var(--accent-teal);
}
.tile-card:nth-child(3n + 3) {
  border-left-color: var(--accent-amber);
}
.tile-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border-radius: 7px;
  background: var(--primary);
  color: var(--table-header-text);
  font-weight: 800;
  font-size: 0.85em;
  flex-shrink: 0;
}
.tile-card:nth-child(3n + 2) .tile-num {
  background: var(--teal-pill-bg, var(--accent-teal));
  color: var(--on-teal);
}
.tile-card:nth-child(3n + 3) .tile-num {
  background: var(--amber-pill-bg, #B45309);
  color: var(--on-amber);
}
.slide-text-col.has-tiles-and-callouts {
  gap: clamp(5px, 0.68vh, 8px);
}
.slide-text-col.has-tiles-and-callouts .cards-grid-list {
  gap: clamp(4px, 0.55vh, 6px);
}
.slide-text-col.has-tiles-and-callouts .tile-card {
  gap: 8px;
  padding: clamp(5px, 0.62vw, 8px) clamp(9px, 1vw, 12px);
  font-size: clamp(11.5px, 1.06vw, 15px);
  line-height: 1.3;
}
.slide-text-col.has-tiles-and-callouts .tile-num {
  min-width: 22px;
  height: 22px;
}
.slide-text-col.has-tiles-and-callouts .callout-card {
  padding: clamp(5px, 0.58vw, 8px) clamp(9px, 1vw, 12px);
  font-size: clamp(11px, 0.96vw, 13.5px);
  line-height: 1.3;
}
.slide-text-col.has-tiles-and-callouts .callout-label {
  font-size: clamp(9.5px, 0.85vw, 11.5px);
  margin-bottom: 2px;
}
.slide-text-col.has-tiles-and-callouts .callout-items {
  gap: 2px;
}
.quiz-question-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: clamp(5px, 0.72vh, 8px);
}
.quiz-question-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: clamp(7px, 0.78vw, 10px) clamp(10px, 1.15vw, 14px);
  border-radius: 8px;
  background: var(--card-bg);
  border: 1.5px solid var(--card-border);
  border-left: 5px solid var(--accent-amber);
  font-size: clamp(12px, 1.16vw, 16.5px);
  line-height: 1.36;
  color: var(--text);
}
.quiz-q-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--amber-pill-bg, #B45309);
  color: var(--on-amber);
  font-weight: 800;
  font-size: 0.85em;
  flex-shrink: 0;
}
.callout-card {
  border-radius: 8px;
  padding: clamp(8px, 1vw, 13px) clamp(10px, 1.2vw, 16px);
  border: 1.5px solid var(--def-border);
  border-left: 5px solid var(--def-accent);
  background: var(--def-bg);
  font-size: clamp(12px, 1.1vw, 16px);
  line-height: 1.42;
}
.callout-card--remember {
  background: var(--rem-bg);
  border-color: var(--rem-border);
  border-left-color: var(--rem-accent);
}
.callout-card--self-reading {
  background: var(--badge-bg);
  border-color: var(--badge-border);
  border-left-color: var(--badge-border);
}
.callout-label {
  font-size: clamp(10px, 0.95vw, 13px);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--def-label);
  margin-bottom: 4px;
}
.callout-card--remember .callout-label {
  color: var(--rem-label);
}
.callout-card--self-reading .callout-label {
  color: var(--badge-text);
}
.callout-items {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.callout-items li::before {
  content: '▸ ';
  color: var(--rem-accent);
  font-weight: 700;
}
.mcq-block {
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 0.8vh, 9px);
}
.mcq-prompt {
  margin: 0 0 2px;
  font-size: clamp(13px, 1.25vw, 17.5px);
  font-weight: 600;
  line-height: 1.38;
  color: var(--text);
}
.mcq-options {
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 0.8vh, 9px);
}
.mcq-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  text-align: left;
  padding: clamp(8px, 0.95vw, 12px) clamp(10px, 1.2vw, 14px);
  border-radius: 8px;
  border: 1.5px solid var(--border);
  background: var(--mcq-bg);
  color: var(--text);
  font-family: inherit;
  font-size: clamp(12px, 1.2vw, 17px);
  line-height: 1.38;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, transform 100ms ease;
}
.mcq-option:hover {
  background: var(--mcq-hover);
  border-color: var(--primary);
}
.mcq-option.is-selected {
  background: var(--mcq-selected-bg);
  border-color: var(--mcq-selected-border);
  box-shadow: 0 0 0 2px rgba(46, 82, 102, 0.16);
}
.mcq-option.is-correct {
  background: var(--mcq-correct-bg);
  border-color: var(--mcq-correct-border);
}
.mcq-option.is-wrong {
  background: var(--mcq-wrong-bg);
  border-color: var(--mcq-wrong-border);
}
.mcq-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: var(--primary);
  color: var(--table-header-text);
  font-weight: 800;
  font-size: 0.9em;
  flex-shrink: 0;
}
.mcq-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
}
.mcq-reveal-btn {
  padding: 6px 14px;
  border-radius: 7px;
  border: 1px solid var(--teal-pill-bg, var(--accent-teal));
  background: var(--teal-pill-bg, var(--accent-teal));
  color: var(--on-teal);
  font-family: inherit;
  font-size: clamp(11px, 1.05vw, 14px);
  font-weight: 700;
  cursor: pointer;
}
.mcq-reveal-btn:hover {
  filter: brightness(1.08);
}
.mcq-answer-box {
  padding: 9px 12px;
  border-radius: 9px;
  border: 1.5px solid var(--mcq-correct-border);
  background: var(--mcq-correct-bg);
  color: var(--text);
  font-size: clamp(11.5px, 1.05vw, 14.5px);
  line-height: 1.4;
}
.qa-answer-header {
  margin-bottom: 6px;
  font-size: clamp(11px, 1vw, 13.5px);
  letter-spacing: 0.02em;
}
.qa-answer-preamble {
  margin: 0 0 6px;
  font-weight: 600;
}
.qa-answer-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 6px;
}
.qa-answer-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 5px 9px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid var(--mcq-correct-border);
  color: #1E293B;
}
.qa-answer-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 21px;
  height: 21px;
  border-radius: 6px;
  background: var(--teal-pill-bg, var(--accent-teal));
  color: var(--on-teal);
  font-weight: 800;
  font-size: 0.85em;
  flex-shrink: 0;
}
.qa-answer-hint {
  margin-top: 6px;
  font-size: 0.92em;
  opacity: 0.92;
}
.slide-visual-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: stretch;
  min-height: 0;
  min-width: 0;
}
.visual-frame {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background: var(--stage-bg);
  border: 2px solid var(--stage-border);
  border-radius: 10px;
  padding: clamp(10px, 1.2vw, 16px);
  overflow: hidden;
}
.visual-frame--native {
  align-items: stretch;
  justify-content: flex-start;
  overflow: auto;
}
.visual-img {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}
.visual-svg-img {
  max-width: 100%;
  max-height: 100%;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.visual-title {
  font-size: clamp(12px, 1.15vw, 16px);
  font-weight: 700;
  color: var(--heading-fg);
  margin: 0 0 10px;
}
.native-table-wrap {
  width: 100%;
  overflow: auto;
}
.native-table {
  width: 100%;
  border-collapse: collapse;
  font-size: clamp(11.5px, 1.08vw, 15px);
  line-height: 1.4;
}
.native-table th,
.native-table td {
  border: 1.5px solid var(--table-border);
  padding: clamp(7px, 0.8vw, 11px) clamp(9px, 1vw, 14px);
  text-align: left;
  vertical-align: top;
}
.native-table td {
  color: var(--text);
}
.native-table thead th {
  background: var(--table-header-bg);
  color: var(--table-header-text);
  font-weight: 700;
}
.native-table tbody tr:nth-child(even) {
  background: var(--table-stripe);
}
.native-table tbody tr:hover {
  background: var(--table-hover);
}
.archetype-comparison-split .native-table tbody td:first-child {
  font-weight: 700;
}
.native-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 9px;
  font-size: clamp(12.5px, 1.18vw, 17px);
  line-height: 1.45;
}
.native-list li {
  background: var(--bg);
  border: 1.5px solid var(--card-border);
  border-left: 5px solid var(--accent-teal);
  border-radius: 8px;
  padding: clamp(8px, 0.9vw, 12px) clamp(11px, 1.15vw, 15px);
  color: var(--text);
}
ol.native-list {
  counter-reset: nl-counter;
}
ol.native-list li {
  counter-increment: nl-counter;
  border-left-color: var(--accent-amber);
}
ol.native-list li::before {
  content: counter(nl-counter) '. ';
  font-weight: 800;
  color: var(--heading-fg);
}
.visual-fallback-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  color: var(--text);
}
.visual-kind-pill {
  align-self: flex-start;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--primary);
  color: var(--table-header-text);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.visual-fallback-desc {
  margin: 0;
  font-size: clamp(12px, 1.15vw, 16px);
  line-height: 1.45;
}
.visual-label-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.visual-chip {
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--surface-alt);
  border: 1px solid var(--border);
  font-size: clamp(10px, 0.95vw, 13px);
  color: var(--text);
}
.visual-anchor {
  font-size: 11px;
  color: var(--muted);
}
.visual-caption {
  margin-top: 8px;
  font-size: clamp(11px, 0.98vw, 13.5px);
  font-style: italic;
  color: var(--muted);
  text-align: center;
}
.slide-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 6px;
  border-top: 1px solid var(--border);
  font-size: clamp(11px, 0.92vw, 13px);
  color: var(--muted);
  flex-shrink: 0;
}
.slide-sources {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.slide-number-tag {
  font-weight: 700;
  color: var(--muted);
  flex-shrink: 0;
}
.toolbar {
  position: fixed;
  left: 50%;
  bottom: 10px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 999px;
  color: #F8FAFC;
  font-size: 13px;
  z-index: 40;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}
.tb-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.08);
  color: #F8FAFC;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.tb-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.18);
}
.tb-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.tb-btn.is-active,
.tb-btn.is-running {
  background: #2563EB;
  border-color: #60A5FA;
}
.tb-btn.is-warning {
  background: #D97706;
  border-color: #FBBF24;
}
.tb-btn.is-expired {
  background: #DC2626;
  border-color: #FCA5A5;
}
.tb-counter {
  min-width: 54px;
  text-align: center;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #E2E8F0;
}
.tb-sep {
  width: 1px;
  height: 18px;
  background: rgba(148, 163, 184, 0.3);
  margin: 0 2px;
}
.notes-panel {
  position: fixed;
  top: 14px;
  right: 14px;
  bottom: calc(var(--toolbar-h) + 20px);
  width: min(420px, calc(100vw - 28px));
  background: #1E293B;
  color: #F8FAFC;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  z-index: 50;
  overflow: hidden;
}
.notes-panel[hidden] {
  display: none;
}
.notes-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #0F172A;
  border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  font-weight: 700;
  font-size: 14px;
}
.notes-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  font-size: 13.5px;
  line-height: 1.55;
}
.notes-section h4 {
  margin: 0 0 6px;
  font-size: 11.5px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #93C5FD;
}
.notes-section p {
  margin: 0;
  color: #E2E8F0;
}
.notes-section ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: #E2E8F0;
}
.notes-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ku-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.25);
  border: 1px solid rgba(147, 197, 253, 0.45);
  color: #BFDBFE;
  font-size: 11.5px;
  font-weight: 700;
}
.pacing-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(110, 231, 183, 0.45);
  color: #A7F3D0;
  font-size: 11.5px;
  font-weight: 700;
}
.overview-modal {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.94);
  z-index: 60;
  display: flex;
  flex-direction: column;
  padding: 20px 28px;
  color: #F8FAFC;
}
.overview-modal[hidden] {
  display: none;
}
.overview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.overview-grid {
  flex: 1 1 auto;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 14px;
  align-content: start;
}
.overview-card {
  text-align: left;
  padding: 14px;
  border-radius: 10px;
  border: 1.5px solid rgba(148, 163, 184, 0.28);
  background: #1E293B;
  color: #F8FAFC;
  font-family: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.overview-card:hover {
  border-color: #60A5FA;
  background: #273549;
}
.overview-card.is-current {
  border-color: #38BDF8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.35);
}
.overview-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #94A3B8;
  font-weight: 700;
}
.overview-card-title {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
  color: #F8FAFC;
}
.overview-card-meta {
  font-size: 11.5px;
  color: #CBD5E1;
}
.blackout-overlay {
  position: fixed;
  inset: 0;
  background: #000000;
  z-index: 80;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 24px;
  color: rgba(255, 255, 255, 0.25);
  font-size: 12px;
  cursor: pointer;
}
.blackout-overlay[hidden] {
  display: none;
}
@page {
  size: 13.333in 7.5in;
  margin: 0;
}
@media print {
  html, body {
    background: #FFFFFF !important;
    width: 13.333in;
    height: auto;
    overflow: visible !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .deck-shell {
    display: block;
    width: auto;
    height: auto;
    padding: 0;
    overflow: visible;
  }
  .stage-viewport {
    width: auto;
    max-height: none;
    aspect-ratio: auto;
    box-shadow: none;
    border-radius: 0;
    overflow: visible;
    background: transparent;
  }
  .progress-track,
  .toolbar,
  .notes-panel,
  .overview-modal,
  .blackout-overlay {
    display: none !important;
  }
  .slide {
    display: flex !important;
    position: relative !important;
    inset: auto !important;
    width: 13.333in;
    min-height: 7.5in;
    height: auto;
    padding: 0.26in 0.38in 0.2in;
    gap: 8px;
    page-break-after: always;
    break-after: page;
    break-inside: avoid;
    overflow: visible;
  }
  .slide-main {
    gap: 16px;
  }
  .slide-text-col,
  .visual-frame,
  .visual-frame--native,
  .native-table-wrap {
    overflow: visible !important;
  }
  .bullet-list {
    gap: 5px;
    font-size: 16px;
    line-height: 1.35;
  }
  .callout-card {
    padding: 7px 11px;
    font-size: 13.5px;
  }
  .slide:last-of-type {
    page-break-after: auto;
    break-after: auto;
  }
}
`;
}

export class HtmlBuilder {
  private config: HtmlBuilderConfig;
  private basePalette: ColorPalette;
  private deckPalette: ColorPalette;
  private html: string = '';
  private slideCount: number = 0;

  constructor(config: HtmlBuilderConfig = {}) {
    this.config = config;
    const base = safeGetTheme(config.theme);
    this.basePalette = config.palette
      ? { ...base, ...extractValidPalette(config.palette) }
      : base;
    this.deckPalette = { ...this.basePalette };
  }

  /**
   * Build the complete self-contained interactive 16:9 HTML deck string.
   */
  async build(
    jsonData: SlideData,
    visualMap: Map<number, GeneratorResult> = new Map(),
    baseDirOrOpts?: string | { baseDir?: string }
  ): Promise<string> {
    const effectiveBaseDir =
      (typeof baseDirOrOpts === 'string' ? baseDirOrOpts : baseDirOrOpts?.baseDir) ??
      this.config.baseDir;
    const rawData = jsonData as unknown as Record<string, unknown>;
    const deckThemeName =
      typeof rawData.theme === 'string' && rawData.theme.trim().length > 0
        ? rawData.theme.trim()
        : undefined;
    const defaultStyleObj =
      rawData.defaultStyle &&
      typeof rawData.defaultStyle === 'object' &&
      !Array.isArray(rawData.defaultStyle)
        ? (rawData.defaultStyle as Record<string, unknown>)
        : undefined;

    const hasExplicitTheme =
      this.config.themeExplicit ??
      Boolean(
        typeof this.config.theme === 'string' &&
          this.config.theme.trim().length > 0 &&
          this.config.theme.trim() !== 'education'
      );
    const explicitUserTheme = Boolean(this.config.palette) || hasExplicitTheme;

    // Resolve deck palette (unified H1/H6 precedence):
    // explicit CLI/user override > defaultStyle.colorPalette > data.colorPalette > data.theme > default
    if (this.config.palette) {
      this.deckPalette = {
        ...safeGetTheme(this.config.theme),
        ...extractValidPalette(this.config.palette),
      };
    } else if (explicitUserTheme) {
      this.deckPalette = safeGetTheme(this.config.theme);
    } else {
      const startPalette = deckThemeName ? safeGetTheme(deckThemeName) : { ...this.basePalette };
      this.deckPalette = {
        ...startPalette,
        ...extractValidPalette(jsonData.colorPalette),
        ...extractValidPalette(defaultStyleObj?.colorPalette),
      };
    }

    const slides = Array.isArray(jsonData.slides) ? jsonData.slides : [];
    this.slideCount = slides.length;

    const deckTitle =
      this.config.title?.trim() ||
      jsonData.deckName?.trim() ||
      slides[0]?.title?.trim() ||
      'Interactive Lecture Slides';

    const renderedSlides: string[] = [];
    const overviewCards: string[] = [];

    for (let idx = 0; idx < slides.length; idx++) {
      const slide = slides[idx];
      const slidePalette = this.resolveSlidePalette(slide, explicitUserTheme);
      const slideHtml = await this.renderSlide(
        slide,
        idx,
        slides.length,
        slidePalette,
        visualMap,
        effectiveBaseDir
      );
      renderedSlides.push(slideHtml);
      overviewCards.push(this.renderOverviewCard(slide, idx));
    }

    const inlineJs = buildInlineControllerScript();
    const scriptHash = createHash('sha256').update(inlineJs, 'utf8').digest('base64');
    const csp = [
      "default-src 'none'",
      "style-src 'unsafe-inline'",
      'img-src data:',
      `script-src 'sha256-${scriptHash}'`,
      "font-src 'none'",
      "connect-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join('; ') + ';';

    const css = buildStylesheet(this.deckPalette);

    this.html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="generator" content="json2slides-html-builder">
  <title>${escapeHtml(deckTitle)}</title>
  <style>${css}</style>
</head>
<body>
  <div class="deck-shell">
    <main class="stage-viewport" role="region" aria-label="${escapeHtml(deckTitle)}">
      <div class="progress-track" aria-hidden="true"><div id="progress-bar" class="progress-fill"></div></div>
      ${renderedSlides.join('\n      ')}
    </main>

    <nav class="toolbar" aria-label="Điều khiển trình chiếu">
      <button id="btn-prev" class="tb-btn" type="button" title="Slide trước (←)">◀</button>
      <button id="slide-counter" class="tb-btn tb-counter" type="button" aria-expanded="false" title="Nhảy nhanh tới slide (G / O)">1 / ${slides.length}</button>
      <button id="btn-next" class="tb-btn" type="button" title="Slide sau (→ / Space)">▶</button>
      <span class="tb-sep" aria-hidden="true"></span>
      <button id="btn-notes" class="tb-btn" type="button" aria-expanded="false" title="Ghi chú giảng viên (N / P)">Ghi chú (N)</button>
      <button id="btn-overview" class="tb-btn" type="button" aria-expanded="false" title="Tổng quan slide (G / O)">Tổng quan (G)</button>
      <button id="btn-timer" class="tb-btn" type="button" title="Bắt đầu/tạm dừng đồng hồ (T)">⏱ <span id="timer-display">00:00</span></button>
      <button id="btn-timer-reset" class="tb-btn" type="button" title="Đặt lại đồng hồ (Shift+T)">↻</button>
      <button id="btn-blackout" class="tb-btn" type="button" title="Màn hình đen (B)">Đen (B)</button>
      <button id="btn-fullscreen" class="tb-btn" type="button" title="Toàn màn hình (F)">⛶</button>
      <button id="btn-print" class="tb-btn" type="button" title="In / Xuất PDF">In</button>
    </nav>

    <aside id="notes-panel" class="notes-panel" hidden aria-label="Ghi chú giảng viên">
      <div class="notes-header">
        <span>Ghi chú giảng viên</span>
        <button id="btn-notes-close" class="tb-btn" type="button" aria-label="Đóng ghi chú">✕</button>
      </div>
      <div id="notes-body" class="notes-body"></div>
    </aside>

    <div id="overview-modal" class="overview-modal" hidden role="dialog" aria-modal="true" aria-label="Tổng quan toàn bộ slide">
      <div class="overview-header">
        <strong>Tổng quan bài giảng (${slides.length} slide)</strong>
        <button id="btn-overview-close" class="tb-btn" type="button">Đóng (Esc)</button>
      </div>
      <div class="overview-grid">
        ${overviewCards.join('\n        ')}
      </div>
    </div>

    <div id="blackout-overlay" class="blackout-overlay" hidden>
      <span>Nhấn B, Esc hoặc nhấp chuột để quay lại bài giảng</span>
    </div>
  </div>
  <script>${inlineJs}</script>
</body>
</html>
`;

    return this.html;
  }

  /**
   * Return the most recently built HTML document.
   */
  toHtml(): string {
    return this.html;
  }

  /**
   * Save built HTML deck to disk.
   */
  async save(outputPath: string): Promise<HtmlBuildResult> {
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, this.html, 'utf-8');
    return {
      path: outputPath,
      slides: this.slideCount,
      bytes: Buffer.byteLength(this.html, 'utf-8'),
    };
  }

  private resolveSlidePalette(slide: SlideItem, explicitUserTheme: boolean): ColorPalette {
    if (explicitUserTheme) {
      return { ...this.deckPalette };
    }
    const styleObj =
      slide.style && typeof slide.style === 'object'
        ? (slide.style as Record<string, unknown>)
        : undefined;
    if (styleObj?.colorPalette) {
      return {
        ...this.deckPalette,
        ...extractValidPalette(styleObj.colorPalette),
      };
    }
    return { ...this.deckPalette };
  }

  private collectBodyBullets(slide: SlideItem): string[] {
    const slideType = slide.type || 'content';
    const lines: string[] = [];

    const cleanBullets = Array.isArray(slide.bulletsOnSlide)
      ? slide.bulletsOnSlide
          .filter((b): b is string => typeof b === 'string')
          .map((b) => b.trim())
          .filter(Boolean)
      : [];

    if (cleanBullets.length > 0) {
      lines.push(...cleanBullets);
    } else if (typeof slide.objective === 'string' && OPENING_OR_DIVIDER_TYPES.has(slideType)) {
      const obj = slide.objective.trim();
      if (obj) lines.push(obj);
    }

    if (
      slideType === 'references' &&
      lines.length === 0 &&
      Array.isArray(slide.sources) &&
      slide.sources.length > 0
    ) {
      lines.push(
        ...slide.sources
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
      );
    }

    return lines;
  }

  private async renderVisualColumn(
    slide: SlideItem,
    visualMap: Map<number, GeneratorResult>,
    baseDir?: string
  ): Promise<string | null> {
    const visual = slide.visual;
    const visualResult = visualMap.get(slide.slideNumber);
    const kind = visual?.kind?.toLowerCase();
    const captionHtml = visual?.caption?.trim()
      ? `<figcaption class="visual-caption">${escapeHtml(visual.caption.trim())}</figcaption>`
      : '';
    const altText =
      visual?.altText?.trim() ||
      visual?.description?.trim() ||
      slide.title?.trim() ||
      'Slide visual';

    // 1. Author-drawn inline visual.svg (highest priority, works even when visualMap is empty)
    if (visual && typeof visual.svg === 'string' && visual.svg.trim().length > 0) {
      const checked = validateInlineSvgStructure(visual.svg);
      if (checked.ok) {
        const safeSvg = sanitizeSvg(checked.svg);
        if (safeSvg.trim().length > 0 && /^<svg(?=[\s/>])/i.test(safeSvg.trim())) {
          const base64 = Buffer.from(safeSvg, 'utf-8').toString('base64');
          return `<figure class="slide-visual-col" style="margin:0;">
          <div class="visual-frame"><img class="visual-svg-img" src="data:image/svg+xml;base64,${base64}" alt="${escapeHtml(altText)}"></div>
          ${captionHtml}
        </figure>`;
        }
        console.warn(`Slide ${slide.slideNumber}: visual.svg rejected by sanitizer; falling back`);
      } else {
        console.warn(`Slide ${slide.slideNumber}: invalid visual.svg (${checked.reason}); falling back`);
      }
    }

    // 2. Relative visual.imageFile inside baseDir (second priority, works even when visualMap is empty)
    if (visual && typeof visual.imageFile === 'string' && visual.imageFile.trim().length > 0) {
      const loaded = await loadValidatedImageFile(visual.imageFile, baseDir);
      if (loaded.ok) {
        const base64 = loaded.image.bytes.toString('base64');
        return `<figure class="slide-visual-col" style="margin:0;">
          <div class="visual-frame"><img class="visual-img" src="data:image/${loaded.image.mime};base64,${base64}" alt="${escapeHtml(altText)}"></div>
          ${captionHtml}
        </figure>`;
      }
      console.warn(`Slide ${slide.slideNumber}: skipping imageFile (${loaded.reason}); falling back`);
    }

    // 3. Native semantic HTML rendering for table / comparison / list when structured visualSpec exists
    if (visual && kind && NATIVE_HTML_VISUAL_KINDS.has(kind)) {
      const nativeHtml = this.renderNativeHtmlVisual(visual, kind);
      if (nativeHtml) {
        return `<figure class="slide-visual-col" style="margin:0;">
          <div class="visual-frame visual-frame--native">${nativeHtml}</div>
          ${captionHtml}
        </figure>`;
      }
    }

    // 4. Embedded sanitized SVG or raster PNG/JPEG from visualMap via base64 <img>
    //    Guard C1: ignore fallback/error placeholder SVGs and render structured visual card instead
    const isMarkedFallback = Boolean(
      (visualResult as { isFallback?: boolean } | undefined)?.isFallback === true
    );
    if (visualResult && !isMarkedFallback) {
      const imgHtml = await this.renderVisualMapImage(slide, visualResult);
      if (imgHtml) {
        return `<figure class="slide-visual-col" style="margin:0;">
          <div class="visual-frame">${imgHtml}</div>
          ${captionHtml}
        </figure>`;
      }
    }

    // 5. Clean styled text card fallback when visual is declared (and not 'text')
    if (visual && kind && kind !== 'text') {
      const desc = visual.description?.trim() || visual.altText?.trim() || '';
      const labels = Array.isArray(visual.mustIncludeLabels)
        ? visual.mustIncludeLabels.map((l) => String(l ?? '').trim()).filter(Boolean)
        : [];
      const fallbackBody = this.renderVisualFallbackCard(kind, desc, labels, visual);
      return `<figure class="slide-visual-col" style="margin:0;">
        <div class="visual-frame visual-frame--native">${fallbackBody}</div>
        ${captionHtml}
      </figure>`;
    }

    return null;
  }

  private renderNativeHtmlVisual(visual: SlideVisual, kind: string): string | null {
    if (kind === 'table') {
      const data = extractTableVisualData(visual);
      if (!data) return null;
      return this.renderSemanticTable(data);
    }
    if (kind === 'comparison') {
      const data = extractComparisonVisualData(visual);
      if (!data) return null;
      return this.renderSemanticTable(data);
    }
    if (kind === 'list') {
      const data = extractListVisualData(visual);
      if (!data) return null;
      const titleHtml = data.title ? `<div class="visual-title">${escapeHtml(data.title)}</div>` : '';
      const tag = data.ordered ? 'ol' : 'ul';
      const itemsHtml = data.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
      return `${titleHtml}<${tag} class="native-list">${itemsHtml}</${tag}>`;
    }
    return null;
  }

  private renderSemanticTable(data: NormalizedTableData): string {
    const titleHtml = data.title ? `<div class="visual-title">${escapeHtml(data.title)}</div>` : '';
    const theadHtml =
      data.columns.length > 0
        ? `<thead><tr>${data.columns.map((col) => `<th scope="col">${escapeHtml(col)}</th>`).join('')}</tr></thead>`
        : '';
    const tbodyHtml =
      data.rows.length > 0
        ? `<tbody>${data.rows
            .map(
              (row) =>
                `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
            )
            .join('')}</tbody>`
        : '';
    return `${titleHtml}<div class="native-table-wrap"><table class="native-table">${theadHtml}${tbodyHtml}</table></div>`;
  }

  private async renderVisualMapImage(
    slide: SlideItem,
    visualResult: GeneratorResult
  ): Promise<string | null> {
    if ((visualResult as { isFallback?: boolean }).isFallback === true) {
      return null;
    }

    const altText =
      slide.visual?.altText?.trim() ||
      slide.visual?.description?.trim() ||
      slide.title?.trim() ||
      'Slide visual';

    try {
      if (visualResult.format === 'svg') {
        const st = await stat(visualResult.path);
        if (!st.isFile() || st.size <= 0 || st.size > MAX_VISUAL_MAP_SVG_BYTES) {
          return null;
        }
        const rawSvg = await readFile(visualResult.path, 'utf-8');
        if (
          Buffer.byteLength(rawSvg, 'utf8') > MAX_VISUAL_MAP_SVG_BYTES ||
          FALLBACK_SVG_MARKER_RE.test(rawSvg)
        ) {
          return null;
        }
        const safeSvg = sanitizeSvg(rawSvg);
        if (!safeSvg.trim()) {
          return null;
        }
        const base64 = Buffer.from(safeSvg, 'utf-8').toString('base64');
        return `<img class="visual-img" src="data:image/svg+xml;base64,${base64}" alt="${escapeHtml(altText)}">`;
      }

      const rawBytes = await readFile(visualResult.path);
      const mime = visualResult.format === 'png' ? 'png' : 'jpeg';
      const base64 = rawBytes.toString('base64');
      return `<img class="visual-img" src="data:image/${mime};base64,${base64}" alt="${escapeHtml(altText)}">`;
    } catch {
      return null;
    }
  }

  private renderVisualFallbackCard(
    kind: string,
    description: string,
    labels: string[],
    visual: SlideVisual
  ): string {
    const spec = visual.visualSpec || {};
    let structuredStepsHtml = '';

    // Render clean native steps/nodes/events summary when available in visualSpec
    const proc = spec.process as Record<string, unknown> | undefined;
    const diag = (spec.diagram || spec.flowchart) as Record<string, unknown> | undefined;
    const timeline = spec.timeline as Record<string, unknown> | undefined;
    const tree = spec.tree as Record<string, unknown> | undefined;

    if (proc && Array.isArray(proc.steps) && proc.steps.length > 0) {
      const items = proc.steps.map((s) => `<li>${escapeHtml(formatCellValue(s))}</li>`).join('');
      structuredStepsHtml = `<ol class="native-list">${items}</ol>`;
    } else if (diag && Array.isArray(diag.nodes) && diag.nodes.length > 0) {
      const items = diag.nodes
        .map((n) => `<li>${escapeHtml(formatCellValue(n))}</li>`)
        .join('');
      structuredStepsHtml = `<ul class="native-list">${items}</ul>`;
    } else if (timeline && Array.isArray(timeline.events) && timeline.events.length > 0) {
      const titleHtml =
        typeof timeline.title === 'string' && timeline.title.trim().length > 0
          ? `<div class="visual-title">${escapeHtml(timeline.title.trim())}</div>`
          : '';
      const items = timeline.events
        .map((ev) => {
          if (ev && typeof ev === 'object' && !Array.isArray(ev)) {
            const obj = ev as Record<string, unknown>;
            const period = typeof obj.period === 'string' ? obj.period.trim() : '';
            const evItems = Array.isArray(obj.items)
              ? obj.items.map((it) => formatCellValue(it).trim()).filter(Boolean)
              : [];
            if (period && evItems.length > 0) {
              return `<li><strong>${escapeHtml(period)}:</strong> ${escapeHtml(evItems.join(' • '))}</li>`;
            }
            if (period) return `<li><strong>${escapeHtml(period)}</strong></li>`;
          }
          return `<li>${escapeHtml(formatCellValue(ev))}</li>`;
        })
        .join('');
      structuredStepsHtml = `${titleHtml}<ol class="native-list">${items}</ol>`;
    } else if (tree && (tree.root || Array.isArray(tree.children))) {
      const titleHtml =
        typeof tree.root === 'string' && tree.root.trim().length > 0
          ? `<div class="visual-title">${escapeHtml(tree.root.trim())}</div>`
          : '';
      const children = Array.isArray(tree.children) ? tree.children : [];
      const items = children
        .map((c) => `<li>${escapeHtml(formatCellValue(c))}</li>`)
        .join('');
      structuredStepsHtml = items ? `${titleHtml}<ul class="native-list">${items}</ul>` : titleHtml;
    }

    const labelsHtml =
      labels.length > 0
        ? `<div class="visual-label-chips">${labels
            .map((l) => `<span class="visual-chip">${escapeHtml(l)}</span>`)
            .join('')}</div>`
        : '';

    const anchorHtml = visual.sourceAnchor?.trim()
      ? `<div class="visual-anchor">${escapeHtml(visual.sourceAnchor.trim())}</div>`
      : '';

    return `<div class="visual-fallback-card">
      <span class="visual-kind-pill">${escapeHtml(kind)}</span>
      ${description ? `<p class="visual-fallback-desc">${escapeHtml(description)}</p>` : ''}
      ${structuredStepsHtml}
      ${labelsHtml}
      ${anchorHtml}
    </div>`;
  }

  /**
   * Parse multi-item numbered answer strings (e.g. "1. ... 2. ... 3. ... 4. ...") into
   * cleanly formatted multi-line Q&A answer cards so answers are NEVER squashed onto 1 raw line.
   * Single-item answers or non-sequential prose ratios (e.g. "tỉ số 1: 2 và 3: 4") stay inline verbatim.
   */
  private renderFormattedAnswerBody(answerText: string, labelText: string): string {
    const trimmed = answerText.trim();
    const parsedMulti = parseSequentialNumberedAnswers(trimmed);

    if (parsedMulti) {
      const preambleHtml = parsedMulti.preamble
        ? `<div class="qa-answer-preamble">${escapeHtml(parsedMulti.preamble)}</div>`
        : '';
      const itemsHtml = parsedMulti.items
        .map(
          (item) =>
            `<li class="qa-answer-item">` +
            `<span class="qa-answer-num">${escapeHtml(item.num)}</span>` +
            `<span class="qa-answer-text">${escapeHtml(item.text)}</span>` +
            `</li>`
        )
        .join('');
      return (
        `<div class="qa-answer-header"><strong>${escapeHtml(labelText)}</strong></div>` +
        preambleHtml +
        `<ol class="qa-answer-list">${itemsHtml}</ol>`
      );
    }

    // Also handle multi-line newline-separated answers
    const rawLines = trimmed
      .split(/\r?\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length >= 2) {
      const itemsHtml = rawLines
        .map(
          (line, idx) =>
            `<li class="qa-answer-item">` +
            `<span class="qa-answer-num">${idx + 1}</span>` +
            `<span class="qa-answer-text">${escapeHtml(line)}</span>` +
            `</li>`
        )
        .join('');
      return (
        `<div class="qa-answer-header"><strong>${escapeHtml(labelText)}</strong></div>` +
        `<ol class="qa-answer-list">${itemsHtml}</ol>`
      );
    }

    return `<strong>${escapeHtml(labelText)}</strong> ${escapeHtml(trimmed)}`;
  }

  private renderBodyContent(
    slide: SlideItem,
    isHero: boolean,
    archetype: LayoutArchetype
  ): string {
    const bullets = this.collectBodyBullets(slide);
    const parts: string[] = [];

    const parsedMcq = parseMcqFromSlide(slide, bullets);
    if (parsedMcq) {
      const promptsHtml = parsedMcq.promptBullets
        .map((p) => `<p class="mcq-prompt">${escapeHtml(p)}</p>`)
        .join('');
      const optionsHtml = parsedMcq.options
        .map(
          (opt) =>
            `<button type="button" class="mcq-option" data-option="${escapeHtml(opt.letter)}" aria-pressed="false">` +
            `<span class="mcq-letter">${escapeHtml(opt.letter)}</span>` +
            `<span>${escapeHtml(opt.text)}</span>` +
            `</button>`
        )
        .join('');

      let answerSection = '';
      if (parsedMcq.answerText) {
        const formattedAnswer = this.renderFormattedAnswerBody(parsedMcq.answerText, 'Đáp án:');
        answerSection =
          `<div class="mcq-actions">` +
          `<button type="button" class="mcq-reveal-btn" aria-expanded="false">Hiện đáp án (R)</button>` +
          `</div>` +
          `<div class="mcq-answer-box" hidden>` +
          formattedAnswer +
          `${parsedMcq.hintText ? `<div class="qa-answer-hint"><em>Gợi ý:</em> ${escapeHtml(parsedMcq.hintText)}</div>` : ''}` +
          `</div>`;
      } else if (parsedMcq.questionOnlyText) {
        answerSection =
          `<div class="mcq-actions">` +
          `<button type="button" class="mcq-reveal-btn" aria-expanded="false">Hiện đáp án (R)</button>` +
          `</div>` +
          `<div class="mcq-answer-box" hidden>` +
          `<strong>Gợi ý kiểm tra:</strong> ${escapeHtml(parsedMcq.questionOnlyText)}` +
          `${parsedMcq.hintText ? `<div class="qa-answer-hint"><em>Gợi ý:</em> ${escapeHtml(parsedMcq.hintText)}</div>` : ''}` +
          `</div>`;
      }

      const correctAttr = parsedMcq.correctLetter
        ? ` data-correct="${escapeHtml(parsedMcq.correctLetter)}"`
        : '';

      parts.push(
        `<div class="mcq-block"${correctAttr}>` +
          promptsHtml +
          `<div class="mcq-options">${optionsHtml}</div>` +
          answerSection +
          `</div>`
      );
    } else if (bullets.length > 0) {
      if (isHero) {
        parts.push(
          `<div class="hero-subtitles">${bullets
            .map((b) => `<div>${escapeHtml(b)}</div>`)
            .join('')}</div>`
        );
      } else if (archetype === 'cards-grid') {
        const tilesHtml = bullets
          .map((bullet, idx) => {
            const trimmed = bullet.trim();
            const isSub = trimmed.startsWith('- ') || trimmed.startsWith('– ');
            const content = isSub ? trimmed.slice(2).trim() : trimmed;
            const leadingMatch = content.match(LEADING_STEP_BADGE_RE);
            const badgeLabel = leadingMatch ? leadingMatch[1] : String(idx + 1);
            const displayText = leadingMatch ? leadingMatch[2].trim() : content;
            return (
              `<li class="tile-card">` +
              `<span class="tile-num">${escapeHtml(badgeLabel)}</span>` +
              `<span>${escapeHtml(displayText)}</span>` +
              `</li>`
            );
          })
          .join('');
        parts.push(`<ol class="cards-grid-list">${tilesHtml}</ol>`);
      } else if (archetype === 'quiz-card') {
        const cardsHtml = bullets
          .map((bullet, idx) => {
            const trimmed = bullet.trim();
            const isSub = trimmed.startsWith('- ') || trimmed.startsWith('– ');
            const content = isSub ? trimmed.slice(2).trim() : trimmed;
            const leadingMatch = content.match(LEADING_STEP_BADGE_RE);
            const badgeLabel = leadingMatch ? leadingMatch[1] : String(idx + 1);
            const displayText = leadingMatch ? leadingMatch[2].trim() : content;
            return (
              `<li class="quiz-question-card">` +
              `<span class="quiz-q-badge">${escapeHtml(badgeLabel)}</span>` +
              `<span>${escapeHtml(displayText)}</span>` +
              `</li>`
            );
          })
          .join('');
        parts.push(`<ol class="quiz-question-list">${cardsHtml}</ol>`);
      } else {
        const itemsHtml = bullets
          .map((bullet) => {
            const trimmed = bullet.trim();
            const isSub = trimmed.startsWith('- ') || trimmed.startsWith('– ');
            const content = isSub ? trimmed.slice(2).trim() : trimmed;
            return `<li${isSub ? ' class="sub-bullet"' : ''}>${escapeHtml(content)}</li>`;
          })
          .join('');
        parts.push(`<ul class="bullet-list">${itemsHtml}</ul>`);
      }
    }

    // Structured definitionBox (Teal accent card)
    if (slide.definitionBox?.text && slide.definitionBox.text.trim().length > 0) {
      const label = slide.definitionBox.label?.trim() || 'ĐỊNH NGHĨA';
      parts.push(
        `<div class="callout-card callout-card--definition">` +
          `<div class="callout-label">${escapeHtml(label)}</div>` +
          `<div>${escapeHtml(slide.definitionBox.text.trim())}</div>` +
          `</div>`
      );
    }

    // Structured rememberBox (Amber accent card)
    const rememberItems = Array.isArray(slide.rememberBox?.items)
      ? slide.rememberBox.items.map((it) => String(it ?? '').trim()).filter(Boolean)
      : [];
    if (rememberItems.length > 0) {
      const label = slide.rememberBox?.label?.trim() || 'GHI NHỚ';
      parts.push(
        `<div class="callout-card callout-card--remember">` +
          `<div class="callout-label">${escapeHtml(label)}</div>` +
          `<ul class="callout-items">${rememberItems
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join('')}</ul>` +
          `</div>`
      );
    }

    // Non-MCQ miniCheck collapsible check card with formatted multi-line Q&A answer cards
    if (!parsedMcq && slide.miniCheck && (slide.miniCheck.question || slide.miniCheck.answer)) {
      const q = slide.miniCheck.question?.trim() || '';
      const a = slide.miniCheck.answer?.trim() || '';
      const h = slide.miniCheck.hint?.trim() || '';
      const revealHtml = a
        ? this.renderFormattedAnswerBody(a, 'Đáp án:')
        : `<strong>Gợi ý kiểm tra:</strong> ${escapeHtml(q)}`;
      parts.push(
        `<div class="mcq-block">` +
          `${q && a ? `<p class="mcq-prompt">${escapeHtml(q)}</p>` : ''}` +
          `<div class="mcq-actions"><button type="button" class="mcq-reveal-btn" aria-expanded="false">Hiện đáp án (R)</button></div>` +
          `<div class="mcq-answer-box" hidden>${revealHtml}${h ? `<div class="qa-answer-hint"><em>Gợi ý:</em> ${escapeHtml(h)}</div>` : ''}</div>` +
          `</div>`
      );
    }

    // Self-reading guidance note strip when selfReadingHint is enabled and note exists
    if (slide.selfReadingHint === true && slide.selfReadingNote && slide.selfReadingNote.trim().length > 0) {
      parts.push(
        `<div class="callout-card callout-card--self-reading">` +
          `<div class="callout-label">HƯỚNG DẪN TỰ HỌC</div>` +
          `<div>${escapeHtml(slide.selfReadingNote.trim())}</div>` +
          `</div>`
      );
    }

    return parts.join('\n');
  }

  private renderPresenterNotesSource(slide: SlideItem): string {
    const sections: string[] = [];

    // Metadata pills: coveredKUs & pacing
    const metaPills: string[] = [];
    if (Array.isArray(slide.coveredKUs)) {
      for (const ku of slide.coveredKUs) {
        const clean = String(ku ?? '').trim();
        if (clean) metaPills.push(`<span class="ku-pill">${escapeHtml(clean)}</span>`);
      }
    }
    if (typeof slide.pacing?.suggestedMinutes === 'number' && Number.isFinite(slide.pacing.suggestedMinutes)) {
      const basis = slide.pacing.basis ? ` (${slide.pacing.basis})` : '';
      metaPills.push(
        `<span class="pacing-pill">⏱ ${escapeHtml(slide.pacing.suggestedMinutes)} phút${escapeHtml(basis)}</span>`
      );
    }
    if (metaPills.length > 0) {
      sections.push(
        `<div class="notes-section"><h4>Phạm vi KU &amp; Thời lượng</h4><div class="notes-meta-row">${metaPills.join('')}</div></div>`
      );
    }

    // Speaker notes
    if (slide.speakerNotes && slide.speakerNotes.trim().length > 0) {
      sections.push(
        `<div class="notes-section"><h4>Lời giảng (Speaker Notes)</h4><p>${escapeHtml(slide.speakerNotes.trim())}</p></div>`
      );
    }

    // Guiding questions
    if (Array.isArray(slide.guidingQuestions) && slide.guidingQuestions.length > 0) {
      const qItems = slide.guidingQuestions
        .map((gq) => {
          const prefix = [gq.type, gq.timing].filter(Boolean).join(' • ');
          const qText = gq.question?.trim() || '';
          const purpose = gq.purpose?.trim() ? ` — <em>${escapeHtml(gq.purpose.trim())}</em>` : '';
          return `<li>${prefix ? `<strong>[${escapeHtml(prefix)}]</strong> ` : ''}${escapeHtml(qText)}${purpose}</li>`;
        })
        .join('');
      sections.push(`<div class="notes-section"><h4>Câu hỏi gợi mở</h4><ul>${qItems}</ul></div>`);
    }

    // Common mistakes
    if (Array.isArray(slide.commonMistakes) && slide.commonMistakes.length > 0) {
      const mItems = slide.commonMistakes
        .map((m) => String(m ?? '').trim())
        .filter(Boolean)
        .map((m) => `<li>${escapeHtml(m)}</li>`)
        .join('');
      if (mItems) {
        sections.push(`<div class="notes-section"><h4>Lỗi thường gặp</h4><ul>${mItems}</ul></div>`);
      }
    }

    // MiniCheck answer reference for instructor
    if (slide.miniCheck && (slide.miniCheck.question || slide.miniCheck.answer)) {
      const parts = [
        slide.miniCheck.question ? `Câu hỏi/Ghi chú: ${slide.miniCheck.question}` : '',
        slide.miniCheck.answer ? `Đáp án: ${slide.miniCheck.answer}` : '',
        slide.miniCheck.hint ? `Gợi ý: ${slide.miniCheck.hint}` : '',
      ].filter(Boolean);
      sections.push(
        `<div class="notes-section"><h4>Kiểm tra nhanh (Mini-Check)</h4><p>${escapeHtml(parts.join(' | '))}</p></div>`
      );
    }

    // Self-reading note
    if (slide.selfReadingNote && slide.selfReadingNote.trim().length > 0) {
      sections.push(
        `<div class="notes-section"><h4>Ghi chú tự học</h4><p>${escapeHtml(slide.selfReadingNote.trim())}</p></div>`
      );
    }

    if (sections.length === 0) {
      sections.push('<p class="notes-empty">Không có ghi chú giảng viên cho slide này.</p>');
    }

    return `<div class="slide-notes-source" hidden>${sections.join('')}</div>`;
  }

  private renderOverviewCard(slide: SlideItem, idx: number): string {
    const meta = [slide.session, slide.section].filter(Boolean).join(' • ');
    const selfStudyBadge =
      slide.selfReadingHint === true
        ? '<span class="badge-self-study" style="padding:1px 6px;font-size:10px;">TỰ HỌC</span>'
        : '';

    return `<button type="button" class="overview-card${idx === 0 ? ' is-current' : ''}" data-slide-index="${idx}">
      <div class="overview-card-top">
        <span>Slide ${escapeHtml(slide.slideNumber)} • ${escapeHtml(slide.type || 'content')}</span>
        ${selfStudyBadge}
      </div>
      <div class="overview-card-title">${escapeHtml(slide.title || `Slide ${slide.slideNumber}`)}</div>
      ${meta ? `<div class="overview-card-meta">${escapeHtml(meta)}</div>` : ''}
    </button>`;
  }

  private async renderSlide(
    slide: SlideItem,
    index: number,
    totalSlides: number,
    palette: ColorPalette,
    visualMap: Map<number, GeneratorResult>,
    baseDir?: string
  ): Promise<string> {
    const slideType = slide.type || 'content';
    const visualHtml = await this.renderVisualColumn(slide, visualMap, baseDir);
    const hasVisual = visualHtml !== null;

    const bodyBullets = this.collectBodyBullets(slide);
    const hasDef = Boolean(slide.definitionBox?.text && slide.definitionBox.text.trim().length > 0);
    const hasRemember =
      Array.isArray(slide.rememberBox?.items) &&
      slide.rememberBox.items.some((it) => String(it ?? '').trim().length > 0);
    const hasMiniCheck = Boolean(
      slide.miniCheck &&
        ((typeof slide.miniCheck.question === 'string' && slide.miniCheck.question.trim().length > 0) ||
          (typeof slide.miniCheck.answer === 'string' && slide.miniCheck.answer.trim().length > 0))
    );
    const hasSelfReading = Boolean(
      slide.selfReadingHint === true &&
        slide.selfReadingNote &&
        slide.selfReadingNote.trim().length > 0
    );
    const hasBodyContent =
      bodyBullets.length > 0 || hasDef || hasRemember || hasMiniCheck || hasSelfReading;

    const explicitLayout = resolveSlideExplicitLayout(slide, hasVisual, hasBodyContent);
    const archetype = resolveLayoutArchetype(
      slideType,
      hasVisual,
      slide.visual?.layoutIntent,
      slide.visual?.kind,
      explicitLayout
    );
    const isHero = archetype === 'hero-cover';
    const bodyHtml = this.renderBodyContent(slide, isHero, archetype);
    const hasBody = bodyHtml.trim().length > 0;
    const hasTextCol = hasBody || isHero;

    let mainLayoutClass = archetype === 'cards-grid' ? 'layout-cards-full' : 'layout-full';
    if (hasVisual && hasTextCol) {
      if (isHero) {
        mainLayoutClass = 'layout-split';
      } else if (archetype === 'visual-dominant') {
        mainLayoutClass = 'layout-visual-primary';
      } else if (archetype === 'comparison-split') {
        mainLayoutClass = 'layout-comparison';
      } else if (archetype === 'cards-grid') {
        mainLayoutClass = 'layout-cards-split';
      } else if (archetype === 'quiz-card') {
        mainLayoutClass = 'layout-quiz-split';
      } else {
        mainLayoutClass = 'layout-split';
      }
    } else if (hasVisual && !hasTextCol) {
      mainLayoutClass = 'layout-visual-only';
    }

    const breadcrumbParts = [slide.session, slide.section]
      .map((p) => (typeof p === 'string' ? p.trim() : ''))
      .filter(Boolean);
    const breadcrumbHtml =
      breadcrumbParts.length > 0
        ? breadcrumbParts
            .map((part) => `<span>${escapeHtml(part)}</span>`)
            .join('<span class="breadcrumb-sep" aria-hidden="true">›</span>')
        : '<span></span>';

    const selfStudyBadgeHtml =
      slide.selfReadingHint === true
        ? `<span class="badge-self-study" title="${escapeHtml(slide.selfReadingNote || 'Nội dung sinh viên tự đọc thêm')}">TỰ HỌC</span>`
        : '';

    const sourcesList = Array.isArray(slide.sources)
      ? slide.sources.map((s) => String(s ?? '').trim()).filter(Boolean)
      : [];
    const sourcesHtml =
      sourcesList.length > 0
        ? `<div class="slide-sources"><strong>Nguồn:</strong> ${escapeHtml(sourcesList.join(' • '))}</div>`
        : '<div class="slide-sources"></div>';

    const timerSeconds = resolveTimerSeconds(slide);
    const slideVars = buildPaletteCssVars(palette);
    const slideClasses = [
      'slide',
      `archetype-${archetype}`,
      index === 0 ? 'is-active' : '',
      isHero ? 'slide--hero' : '',
      hasVisual ? 'has-visual' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const headerTitleHtml = !isHero && slide.title
      ? `<h1 class="slide-title">${escapeHtml(slide.title)}</h1>`
      : '';

    const heroTitleHtml = isHero && slide.title
      ? `<div class="hero-accent-bar" aria-hidden="true"></div><h1 class="slide-title">${escapeHtml(slide.title)}</h1>`
      : '';

    const hasTilesAndCallouts =
      bodyHtml.includes('class="cards-grid-list"') && bodyHtml.includes('class="callout-card');
    const textColClass = hasTilesAndCallouts
      ? 'slide-text-col has-tiles-and-callouts'
      : 'slide-text-col';

    const textColHtml = hasTextCol
      ? `<div class="${textColClass}">${heroTitleHtml}${bodyHtml}</div>`
      : '';

    const notesSourceHtml = this.renderPresenterNotesSource(slide);

    return `<section class="${slideClasses}" style="${slideVars}" data-slide-index="${index}" data-slide-number="${escapeHtml(slide.slideNumber)}" data-slide-type="${escapeHtml(slideType)}" data-timer-seconds="${timerSeconds}" data-layout-archetype="${escapeHtml(archetype)}" aria-hidden="${index === 0 ? 'false' : 'true'}">
        <header class="slide-header">
          <div class="breadcrumb">${breadcrumbHtml}</div>
          <div class="header-badges">
            ${selfStudyBadgeHtml}
            <span class="badge-slide-type">${escapeHtml(slideType)}</span>
          </div>
        </header>
        ${headerTitleHtml}
        <div class="slide-main ${mainLayoutClass}">
          ${textColHtml}
          ${visualHtml || ''}
        </div>
        <footer class="slide-footer">
          ${sourcesHtml}
          <span class="slide-number-tag">${escapeHtml(slide.slideNumber)} / ${totalSlides}</span>
        </footer>
        ${notesSourceHtml}
      </section>`;
  }
}

/**
 * Convenience function to build and write a self-contained offline HTML deck.
 */
export async function buildHtmlDeck(
  jsonData: SlideData,
  visualMap: Map<number, GeneratorResult>,
  outputPath: string,
  config?: HtmlBuilderConfig
): Promise<HtmlBuildResult> {
  const builder = new HtmlBuilder(config);
  await builder.build(jsonData, visualMap);
  return builder.save(outputPath);
}

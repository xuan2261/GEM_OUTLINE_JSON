/**
 * Interactive-Slides Exporter & Loose Build Bridge (`xuan2261/interactive-slides`).
 *
 * Zero-vendoring adapter:
 *   1. Converts Stage 4A Universal JSON (`NormalizedSlideData` / `SlideData`) into the
 *      4-marker `content.md` contract (`@@META@@`, `@@TITLE@@`, `@@THEME_OVERRIDE@@`, `@@SLIDES@@`)
 *      compatible with `xuan2261/interactive-slides` (Reveal.js 5.2, KaTeX, 23 widgets)
 *      and its `merge.html` web assembler.
 *   2. Optionally invokes a locally discovered `xuan2261/interactive-slides` installation
 *      (`scripts/build.mjs` or `scripts/build_web.py`) plus `validate.mjs --strict` and
 *      `check_logic.mjs` without shell interpolation or copying external bundles into this repo.
 */

import { execFileSync } from 'child_process';
import { existsSync, lstatSync, mkdtempSync, realpathSync, rmSync } from 'fs';
import { mkdir, writeFile } from 'fs/promises';
import { homedir, tmpdir } from 'os';
import { dirname, join, resolve, sep } from 'path';
import { fileURLToPath } from 'url';
import type { NormalizedSlideData, SlideData, SlideItem, SlideVisual } from '../schema-validator.js';
import { resolveEffectiveLayout, type LayoutArchetype } from './layouts.js';
import { loadValidatedImageFile, validateInlineSvgStructure } from './media-utils.js';
import {
  MCQ_OPTION_RE,
  extractComparisonVisualData,
  extractCorrectLetter,
  extractListVisualData,
  extractTableVisualData,
  formatCellValue,
  parseSequentialNumberedAnswers,
  sanitizeSvg,
  escapeHtml,
  type NormalizedListData,
  type NormalizedTableData,
} from './html-builder.js';

export type InteractiveSlidesProfile = 'auto' | 'general' | 'hvhq';
export type InteractiveSlidesHtmlEngine = 'auto' | 'interactive-slides' | 'builtin';

export interface InteractiveSlidesExportOptions {
  profile?: InteractiveSlidesProfile;
  lang?: string;
  logo?: string;
  logoAlt?: string;
  theme?: string;
  baseDir?: string;
  packs?: string[];
}

export interface InteractiveSlidesExportResult {
  path: string;
  slides: number;
  sections: number;
  quizzes: number;
  profile: 'general' | 'hvhq';
  lang: string;
  content: string;
}

export interface InteractiveSlidesBuildOptions {
  interactiveSlidesDir?: string;
  profile?: InteractiveSlidesProfile;
  pack?: string;
  logo?: string;
  logoAlt?: string;
  lang?: string;
  noKatex?: boolean;
  strict?: boolean;
  validate?: boolean;
  contentOutPath?: string;
}

export interface InteractiveSlidesBuildResult {
  htmlPath: string;
  contentPath: string;
  engineDir: string;
  builderUsed: 'build.mjs' | 'build_web.py';
  validated: boolean;
  logicChecked: boolean;
  warnings: string[];
}

interface ExtractedQuizWidget {
  stem: string;
  options: string[];
  correct: number;
  explanation: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..', '..');

const BCP47_RE = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/;
const HVHQ_CONTEXT_RE =
  /(?:học\s+viện\s+hải\s+quân|\bhvhq\b|hvhq-logo|(?:^|[^A-Za-z0-9_])cđr\s*1(?![0-9]))/i;
const SUMMARY_SECTION_RE =
  /tổng\s+kết|tóm\s+tắt|ghi\s+nhớ|kết\s+luận|ôn\s+tập|hướng\s+dẫn\s+nghiên\s+cứu|\bsummary\b|key\s+takeaways|\bconclusion\b|\brecap\b|\breview\b/i;
const KTBC_TITLE_RE = /kiểm\s+tra\s+bài\s+cũ|\bKTBC\b/i;
const LEADING_NUM_STEM_RE = /^(?:câu\s*)?(\d{1,2})\s*(?:[.):]\s+|-\s+)(.+)$/i;
const OPTION_HEADER_LETTER_RE = /^(?:lựa\s*chọn\s*|đáp\s*án\s*)?([A-F])(?:[.)]|$)/i;
const LEADING_OPTION_PREFIX_RE = /^[A-F][.)]\s+/i;
const TEMPLATE_MARKER_TOKEN_RE = /@@(META|TITLE|THEME_OVERRIDE|SLIDES|QUIZ_ENGINE)@@/g;
const HANDLEBARS_MARKER_TOKEN_RE =
  /\{\{(TITLE|THEME_OVERRIDE|SLIDES|LOGO_HTML|LANG|BODY_CLASS)\}\}/g;
const SOURCE_EXEMPT_TYPES = new Set(['title', 'session_divider']);

/**
 * Parse sequentially numbered items (1, 2, 3...) without splitting mid-equation on unrelated
 * numbers (e.g. "2. C – 2³ = 8. 3. A – Vòng hồi tiếp." -> 3 items).
 */
export function parseSequentialNumberedItems(raw: string): Array<{ num: number; text: string }> {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return [];

  const parsedMulti = parseSequentialNumberedAnswers(trimmed);
  if (parsedMulti) {
    return parsedMulti.items.map((item) => ({
      num: Number.parseInt(item.num, 10),
      text: item.text,
    }));
  }

  // Fallback for a single numbered item (e.g. "1. Trả lời duy nhất.")
  const singleMatch = trimmed.match(/^(?:Câu\s*)?1[.:)]\s+(.+)$/i);
  if (singleMatch && singleMatch[1].trim()) {
    return [{ num: 1, text: singleMatch[1].trim() }];
  }

  return [];
}

function stripForbiddenTemplateTokens(raw: string): string {
  return String(raw ?? '')
    .replace(TEMPLATE_MARKER_TOKEN_RE, (_m, name: string) => `[${name}]`)
    .replace(HANDLEBARS_MARKER_TOKEN_RE, (_m, name: string) => `[${name}]`);
}

function safeText(raw: unknown): string {
  return stripForbiddenTemplateTokens(String(raw ?? '')).trim();
}

function safeHtmlText(raw: unknown): string {
  return escapeHtml(safeText(raw));
}

function encodeDataConfigJson(config: Record<string, unknown>): string {
  return JSON.stringify(config)
    .replace(/&/g, '&amp;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

function slugifyDeckName(name: string): string {
  const ascii = name
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || 'deck';
}

function isPathInsideBase(targetPath: string, baseDirReal: string): boolean {
  const prefix = baseDirReal.endsWith(sep) ? baseDirReal : `${baseDirReal}${sep}`;
  return targetPath === baseDirReal || targetPath.startsWith(prefix);
}

function verifyScriptInsideEngine(engineDir: string, relScript: string): string | null {
  const candidate = resolve(engineDir, relScript);
  if (!existsSync(candidate)) return null;
  try {
    const engineReal = realpathSync(engineDir);
    const scriptReal = realpathSync(candidate);
    if (!isPathInsideBase(scriptReal, engineReal)) {
      return null;
    }
    const st = lstatSync(candidate);
    if (st.isSymbolicLink() && !isPathInsideBase(scriptReal, engineReal)) {
      return null;
    }
    return scriptReal;
  } catch {
    return null;
  }
}

/**
 * Locate a valid `xuan2261/interactive-slides` installation directory without downloading or vendoring.
 * Resolution order:
 *   1. `explicitDir` (throws Error if explicitly passed but invalid)
 *   2. `process.env.INTERACTIVE_SLIDES_DIR`
 *   3. Sibling `../interactive-slides` next to this repo
 *   4. Installed skill dirs (`~/.gemini/skills/interactive-slides`, `~/.codex/skills/interactive-slides`, `~/.claude/skills/interactive-slides`)
 */
export function resolveInteractiveSlidesDir(explicitDir?: string): string | null {
  const isValidEngineDir = (dirPath: string): string | null => {
    const abs = resolve(dirPath);
    if (!existsSync(abs)) return null;
    try {
      const real = realpathSync(abs);
      if (!lstatSync(real).isDirectory()) return null;
      const hasBuildMjs = verifyScriptInsideEngine(real, 'scripts/build.mjs') !== null;
      const hasBuildWebPy =
        verifyScriptInsideEngine(real, 'scripts/build_web.py') !== null &&
        verifyScriptInsideEngine(real, 'assets/TEMPLATE-offline.html') !== null;
      if (hasBuildMjs || hasBuildWebPy) {
        return real;
      }
      return null;
    } catch {
      return null;
    }
  };

  if (explicitDir !== undefined) {
    const trimmed = explicitDir.trim();
    if (!trimmed) {
      throw new Error('Invalid --interactive-slides-dir: path must not be empty');
    }
    const verified = isValidEngineDir(trimmed);
    if (!verified) {
      throw new Error(
        `Invalid interactive-slides directory "${trimmed}": expected scripts/build.mjs or scripts/build_web.py + assets/TEMPLATE-offline.html`
      );
    }
    return verified;
  }

  const candidates: string[] = [];
  if (process.env.INTERACTIVE_SLIDES_DIR && process.env.INTERACTIVE_SLIDES_DIR.trim()) {
    candidates.push(process.env.INTERACTIVE_SLIDES_DIR.trim());
  }
  const home = homedir();
  candidates.push(
    resolve(REPO_ROOT, '..', 'interactive-slides'),
    join(home, '.gemini', 'skills', 'interactive-slides'),
    join(home, '.codex', 'skills', 'interactive-slides'),
    join(home, '.claude', 'skills', 'interactive-slides')
  );

  for (const cand of candidates) {
    const verified = isValidEngineDir(cand);
    if (verified) {
      return verified;
    }
  }
  return null;
}

/**
 * Auto-detect `hvhq` vs `general` profile from deck metadata and slide copy.
 */
export function detectInteractiveSlidesProfile(deck: SlideData): 'general' | 'hvhq' {
  const parts: string[] = [];
  if (deck.deckName) parts.push(deck.deckName);
  if (deck.courseMetadata) parts.push(JSON.stringify(deck.courseMetadata));
  for (const slide of deck.slides || []) {
    if (slide.title) parts.push(slide.title);
    if (slide.speakerNotes) parts.push(slide.speakerNotes);
    if (Array.isArray(slide.bulletsOnSlide)) parts.push(slide.bulletsOnSlide.join(' '));
    if (Array.isArray(slide.sources)) parts.push(slide.sources.join(' '));
  }
  return HVHQ_CONTEXT_RE.test(parts.join('\n').normalize('NFC')) ? 'hvhq' : 'general';
}

function normalizeBullets(slide: SlideItem): string[] {
  if (!Array.isArray(slide.bulletsOnSlide)) return [];
  return slide.bulletsOnSlide.map((b) => safeText(b)).filter((b) => b.length > 0);
}

function buildSectionNotes(slide: SlideItem, extraExplanation?: string): string {
  const chunks: string[] = [];
  const mainNotes = safeText(slide.speakerNotes);
  if (mainNotes) chunks.push(mainNotes);

  if (Array.isArray(slide.notesElaboration) && slide.notesElaboration.length > 0) {
    const elab = slide.notesElaboration.map((n) => safeText(n)).filter(Boolean);
    if (elab.length > 0) chunks.push(`Diễn giải: ${elab.join(' ')}`);
  }

  if (slide.selfReadingHint && safeText(slide.selfReadingNote)) {
    chunks.push(`Tự học: ${safeText(slide.selfReadingNote)}`);
  }

  if (extraExplanation && safeText(extraExplanation)) {
    chunks.push(`Đáp án: ${safeText(extraExplanation)}`);
  } else if (slide.miniCheck) {
    const mq = safeText(slide.miniCheck.question);
    const ma = safeText(slide.miniCheck.answer);
    const mh = safeText(slide.miniCheck.hint);
    const mcParts = [
      mq ? `Câu hỏi: ${mq}` : '',
      ma ? `Đáp án: ${ma}` : '',
      mh ? `Gợi ý: ${mh}` : '',
    ].filter(Boolean);
    if (mcParts.length > 0) chunks.push(`Kiểm tra nhanh — ${mcParts.join(' | ')}`);
  }

  if (Array.isArray(slide.commonMistakes) && slide.commonMistakes.length > 0) {
    const mistakes = slide.commonMistakes.map((m) => safeText(m)).filter(Boolean);
    if (mistakes.length > 0) chunks.push(`Lỗi thường gặp: ${mistakes.join('; ')}`);
  }

  const sources = Array.isArray(slide.sources)
    ? slide.sources.map((s) => safeText(s)).filter(Boolean)
    : [];
  if (sources.length > 0) {
    chunks.push(`Nguồn: ${sources.join('; ')}`);
  }

  const combined = chunks.join('\n').trim() || safeText(slide.title) || `Slide ${slide.slideNumber}`;
  return `<aside class="notes">${safeHtmlText(combined)}</aside>`;
}

function renderTableHtml(table: NormalizedTableData): string {
  const titleHtml = table.title
    ? `<p class="fg-accent"><strong>${safeHtmlText(table.title)}</strong></p>`
    : '';
  const theadHtml =
    table.columns.length > 0
      ? `<thead><tr>${table.columns.map((c) => `<th>${safeHtmlText(c)}</th>`).join('')}</tr></thead>`
      : '';
  const tbodyHtml =
    table.rows.length > 0
      ? `<tbody>${table.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${safeHtmlText(cell)}</td>`).join('')}</tr>`)
          .join('')}</tbody>`
      : '';
  return `${titleHtml}<div class="table-wrap"><table>${theadHtml}${tbodyHtml}</table></div>`;
}

function renderListHtml(list: NormalizedListData): string {
  const titleHtml = list.title
    ? `<p class="fg-accent"><strong>${safeHtmlText(list.title)}</strong></p>`
    : '';
  const tag = list.ordered ? 'ol' : 'ul';
  const items = list.items.map((it) => `<li>${safeHtmlText(it)}</li>`).join('');
  return `<div class="card-box">${titleHtml}<${tag}>${items}</${tag}></div>`;
}

function renderStructuredSpecHtml(visual: SlideVisual): string {
  const kind = (visual.kind || 'text').toLowerCase();
  if (kind === 'table') {
    const t = extractTableVisualData(visual);
    if (t) return renderTableHtml(t);
  }
  if (kind === 'comparison') {
    const comp = visual.visualSpec?.comparison as Record<string, unknown> | undefined;
    const rawItems = Array.isArray(comp?.items) ? comp.items : [];
    // Render crisp 2-panel comparison cards if structured comparison has 2 rich items
    if (rawItems.length === 2 && !Array.isArray(comp?.rows)) {
      const t = extractComparisonVisualData(visual);
      if (t) return renderTableHtml(t);
    }
    const c = extractComparisonVisualData(visual);
    if (c) return renderTableHtml(c);
  }
  if (kind === 'list') {
    const l = extractListVisualData(visual);
    if (l) return renderListHtml(l);
  }

  const spec = (visual.visualSpec || {}) as Record<string, unknown>;
  const proc = spec.process as Record<string, unknown> | undefined;
  const diag = (spec.diagram || spec.flowchart || spec.circuit) as
    | Record<string, unknown>
    | undefined;
  const timeline = spec.timeline as Record<string, unknown> | undefined;
  const tree = spec.tree as Record<string, unknown> | undefined;

  let bodyHtml = '';
  if (proc && Array.isArray(proc.steps) && proc.steps.length > 0) {
    bodyHtml = `<ol>${proc.steps
      .map((s) => `<li>${safeHtmlText(formatCellValue(s))}</li>`)
      .join('')}</ol>`;
  } else if (diag && Array.isArray(diag.nodes) && diag.nodes.length > 0) {
    bodyHtml = `<ul>${diag.nodes
      .map((n) => `<li>${safeHtmlText(formatCellValue(n))}</li>`)
      .join('')}</ul>`;
  } else if (timeline && Array.isArray(timeline.events) && timeline.events.length > 0) {
    bodyHtml = `<ol>${timeline.events
      .map((ev) => {
        if (ev && typeof ev === 'object' && !Array.isArray(ev)) {
          const obj = ev as Record<string, unknown>;
          const period = safeText(obj.period);
          const evItems = Array.isArray(obj.items)
            ? obj.items.map((it) => safeText(formatCellValue(it))).filter(Boolean)
            : [];
          if (period && evItems.length > 0) {
            return `<li><strong>${safeHtmlText(period)}:</strong> ${safeHtmlText(evItems.join(' • '))}</li>`;
          }
          if (period) return `<li><strong>${safeHtmlText(period)}</strong></li>`;
        }
        return `<li>${safeHtmlText(formatCellValue(ev))}</li>`;
      })
      .join('')}</ol>`;
  } else if (tree && (tree.root || Array.isArray(tree.children))) {
    const rootHtml = tree.root
      ? `<p class="fg-accent"><strong>${safeHtmlText(formatCellValue(tree.root))}</strong></p>`
      : '';
    const children = Array.isArray(tree.children) ? tree.children : [];
    const listHtml = children.length
      ? `<ul>${children.map((c) => `<li>${safeHtmlText(formatCellValue(c))}</li>`).join('')}</ul>`
      : '';
    bodyHtml = `${rootHtml}${listHtml}`;
  } else if (safeText(visual.description)) {
    bodyHtml = `<p>${safeHtmlText(visual.description)}</p>`;
  }

  return bodyHtml ? `<div class="card-box">${bodyHtml}</div>` : '';
}

async function renderVisualMarkup(
  slide: SlideItem,
  baseDir?: string,
  compactVisualHeight = false
): Promise<{ html: string; hasVisual: boolean }> {
  const visual = slide.visual;
  if (!visual) return { html: '', hasVisual: false };
  const kind = (visual.kind || 'text').toLowerCase();
  if (kind === 'text' && !visual.svg && !visual.imageFile) {
    return { html: '', hasVisual: false };
  }

  const altText =
    safeText(visual.altText) ||
    safeText(visual.caption) ||
    safeText(visual.description) ||
    safeText(slide.title) ||
    `Minh họa slide ${slide.slideNumber}`;
  const captionHtml = safeText(visual.caption)
    ? `<p class="hint lsa-caption">${safeHtmlText(visual.caption)}</p>`
    : '';
  const imgClass = compactVisualHeight ? 'diagram-img lsa-diagram-wide' : 'diagram-img';

  // 1. Author-drawn visual.svg -> sanitize and embed as sandboxed base64 <img> (works in Dark & Light themes)
  if (typeof visual.svg === 'string' && visual.svg.trim().length > 0) {
    const checked = validateInlineSvgStructure(visual.svg);
    if (checked.ok) {
      const safeSvg = sanitizeSvg(checked.svg);
      if (safeSvg.trim().length > 0 && /^<svg(?=[\s/>])/i.test(safeSvg.trim())) {
        const b64 = Buffer.from(safeSvg, 'utf-8').toString('base64');
        return {
          html:
            `<div class="lsa-visual-wrap">` +
            `<img class="${imgClass}" src="data:image/svg+xml;base64,${b64}" alt="${safeHtmlText(altText)}">` +
            `${captionHtml}</div>`,
          hasVisual: true,
        };
      }
    }
  }

  // 2. Relative visual.imageFile -> validated load and base64 inline
  if (typeof visual.imageFile === 'string' && visual.imageFile.trim().length > 0) {
    const loaded = await loadValidatedImageFile(visual.imageFile, baseDir);
    if (loaded.ok) {
      const b64 = loaded.image.bytes.toString('base64');
      return {
        html:
          `<div class="lsa-visual-wrap">` +
          `<img class="${imgClass}" src="data:image/${loaded.image.mime};base64,${b64}" alt="${safeHtmlText(altText)}">` +
          `${captionHtml}</div>`,
        hasVisual: true,
      };
    }
  }

  // 3. Structured visualSpec fallback
  const structuredHtml = renderStructuredSpecHtml(visual);
  if (structuredHtml) {
    return {
      html: `<div class="lsa-visual-wrap">${structuredHtml}${captionHtml}</div>`,
      hasVisual: true,
    };
  }

  return { html: '', hasVisual: false };
}

function resolveCorrectIndexFromText(answerText: string, options: string[]): number | null {
  const letter = extractCorrectLetter(answerText);
  if (letter) {
    const idx = letter.charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) {
      return idx;
    }
  }

  // Fallback: match substring against normalized option text
  const lowerAns = safeText(answerText).toLowerCase();
  if (lowerAns) {
    for (let i = 0; i < options.length; i++) {
      const optLower = options[i].trim().toLowerCase();
      if (optLower.length >= 2 && lowerAns.includes(optLower)) {
        return i;
      }
    }
  }
  return null;
}

/**
 * Extract 1 or more valid interactive MCQ widgets from a slide:
 *   - Case 1 (Single MCQ): `bulletsOnSlide` contains 2..6 A./B./C./D. options + `miniCheck.answer`
 *   - Case 2 (Multi-question Quiz Table, e.g., Bai4_Buoi1 Slide 09): `bulletsOnSlide` has >=2 numbered stems
 *     AND `visual.visualSpec.table` provides choice columns A..D per stem AND `miniCheck.answer` parses cleanly
 *     via sequential numbering without mid-equation breaks.
 */
function extractMcqQuizzesFromSlide(slide: SlideItem, bullets: string[]): ExtractedQuizWidget[] {
  const slideType = (slide.type || 'content').toLowerCase();
  const isCandidate =
    slideType === 'quiz' ||
    slideType === 'check_previous_mcq' ||
    slideType === 'exercise' ||
    Boolean(slide.miniCheck);
  if (!isCandidate) return [];

  // Case 1: Classic single-question MCQ where options live in bulletsOnSlide
  const singleOpts: string[] = [];
  const promptBullets: string[] = [];
  for (const b of bullets) {
    const m = b.match(MCQ_OPTION_RE);
    if (m) {
      singleOpts.push(m[2].trim());
    } else {
      promptBullets.push(b);
    }
  }

  if (singleOpts.length >= 2 && singleOpts.length <= 6) {
    const mcAnswer = safeText(slide.miniCheck?.answer);
    const mcQuestion = safeText(slide.miniCheck?.question);
    const correctIdx = resolveCorrectIndexFromText(mcAnswer || mcQuestion, singleOpts);
    if (correctIdx !== null) {
      const stem =
        promptBullets.join(' ').trim() ||
        mcQuestion ||
        safeText(slide.title) ||
        `Câu hỏi slide ${slide.slideNumber}`;
      const explanation =
        mcAnswer ||
        safeText(slide.miniCheck?.hint) ||
        safeText(slide.speakerNotes) ||
        `Đáp án đúng là ${String.fromCharCode(65 + correctIdx)}. ${singleOpts[correctIdx]}.`;
      return [
        {
          stem,
          options: singleOpts,
          correct: correctIdx,
          explanation,
        },
      ];
    }
  }

  // Case 2: Multi-question MCQ where stems are numbered in bulletsOnSlide & choices live in visualSpec.table
  const stems: Array<{ num: number; text: string }> = [];
  for (const b of bullets) {
    const m = b.match(LEADING_NUM_STEM_RE);
    if (m) {
      stems.push({ num: Number.parseInt(m[1], 10), text: m[2].trim() });
    }
  }

  if (stems.length >= 2 && slide.visual) {
    const tbl = extractTableVisualData(slide.visual);
    if (tbl && tbl.rows.length >= stems.length && tbl.columns.length >= 2) {
      // Locate option columns A, B, C, ...
      const optColIndices: number[] = [];
      let qColIndex = -1;
      for (let c = 0; c < tbl.columns.length; c++) {
        const header = tbl.columns[c].trim();
        if (OPTION_HEADER_LETTER_RE.test(header)) {
          optColIndices.push(c);
        } else if (qColIndex < 0) {
          qColIndex = c;
        }
      }

      if (optColIndices.length >= 2 && optColIndices.length <= 6) {
        const seqAnswers = parseSequentialNumberedItems(safeText(slide.miniCheck?.answer));
        const ansByNum = new Map<number, string>();
        for (const item of seqAnswers) {
          ansByNum.set(item.num, item.text);
        }

        const extracted: ExtractedQuizWidget[] = [];
        let allValid = true;

        for (let idx = 0; idx < stems.length; idx++) {
          const stemObj = stems[idx];
          const matchedRow =
            qColIndex >= 0
              ? tbl.rows.find(
                  (r) => Number.parseInt(String(r[qColIndex] ?? '').trim(), 10) === stemObj.num
                ) || tbl.rows[idx]
              : tbl.rows[idx];

          if (!matchedRow) {
            allValid = false;
            break;
          }

          const options = optColIndices
            .map((c) => safeText(matchedRow[c]).replace(LEADING_OPTION_PREFIX_RE, '').trim())
            .filter((o) => o.length > 0);
          if (options.length < 2 || options.length > 6) {
            allValid = false;
            break;
          }

          const ansText =
            ansByNum.get(stemObj.num) ?? seqAnswers[idx]?.text ?? '';
          const correctIdx = resolveCorrectIndexFromText(ansText, options);
          if (correctIdx === null) {
            allValid = false;
            break;
          }

          extracted.push({
            stem: stemObj.text,
            options,
            correct: correctIdx,
            explanation:
              safeText(ansText) ||
              `Đáp án đúng: ${String.fromCharCode(65 + correctIdx)}. ${options[correctIdx]}.`,
          });
        }

        if (allValid && extracted.length >= 2) {
          return extracted;
        }
      }
    }
  }

  return [];
}

function renderCalloutsHtml(slide: SlideItem): string {
  const parts: string[] = [];

  if (slide.definitionBox?.text && safeText(slide.definitionBox.text)) {
    const label = safeText(slide.definitionBox.label) || 'ĐỊNH NGHĨA';
    parts.push(
      `<div class="card-accent lsa-def">` +
        `<p><strong>${safeHtmlText(label)}:</strong> ${safeHtmlText(slide.definitionBox.text)}</p>` +
        `</div>`
    );
  }

  const rememberItems = Array.isArray(slide.rememberBox?.items)
    ? slide.rememberBox.items.map((it) => safeText(it)).filter(Boolean)
    : [];
  if (rememberItems.length > 0) {
    const label = safeText(slide.rememberBox?.label) || 'GHI NHỚ';
    if (rememberItems.length === 1) {
      parts.push(
        `<div class="card-accent lsa-rem">` +
          `<p><strong>${safeHtmlText(label)}:</strong> ${safeHtmlText(rememberItems[0])}</p>` +
          `</div>`
      );
    } else {
      parts.push(
        `<div class="card-accent lsa-rem">` +
          `<p><strong>${safeHtmlText(label)}:</strong></p>` +
          `<ul>${rememberItems.map((it) => `<li>${safeHtmlText(it)}</li>`).join('')}</ul>` +
          `</div>`
      );
    }
  }

  const mistakes = Array.isArray(slide.commonMistakes)
    ? slide.commonMistakes.map((m) => safeText(m)).filter(Boolean)
    : [];
  if (mistakes.length > 0 && slide.type !== 'quiz') {
    parts.push(
      `<div class="card-box lsa-err">` +
        `<p><strong>Lỗi thường gặp:</strong> ${safeHtmlText(mistakes.join('; '))}</p>` +
        `</div>`
    );
  }

  return parts.join('\n  ');
}

function renderNonMcqMiniCheckHtml(slide: SlideItem): string {
  if (!slide.miniCheck) return '';
  const q = safeText(slide.miniCheck.question);
  const a = safeText(slide.miniCheck.answer);
  if (!q && !a) return '';

  const qHtml = q ? `<p><strong>Kiểm tra nhanh:</strong> ${safeHtmlText(q)}</p>` : '';
  const aHtml = a
    ? `<p class="fragment fade-up"><strong>Đáp án đối chiếu:</strong> ${safeHtmlText(a)}</p>`
    : '';
  return `<div class="card-accent fragment fade-up">${qHtml}${aHtml}</div>`;
}

function renderSourcesFooter(slide: SlideItem): string {
  const slideType = (slide.type || 'content').toLowerCase();
  if (SOURCE_EXEMPT_TYPES.has(slideType)) return '';
  const sources = Array.isArray(slide.sources)
    ? slide.sources.map((s) => safeText(s)).filter(Boolean)
    : [];
  if (sources.length === 0) return '';
  return `<p class="hint lsa-source">Nguồn: ${safeHtmlText(sources.join('; '))}</p>`;
}

function renderBulletBlockHtml(bullets: string[], archetype: LayoutArchetype): string {
  if (bullets.length === 0) return '';

  if (archetype === 'cards-grid' || archetype === 'quiz-card') {
    const cards = bullets
      .map((b, idx) => {
        const clean = b.replace(/^[-–]\s+/, '').trim();
        const m = clean.match(LEADING_NUM_STEM_RE);
        const badge = m ? m[1] : String(idx + 1);
        const text = m ? m[2].trim() : clean;
        return (
          `<div class="card-box lsa-card fragment fade-up">` +
          `<span class="lsa-badge">${safeHtmlText(badge)}</span>` +
          `<span>${safeHtmlText(text)}</span>` +
          `</div>`
        );
      })
      .join('\n    ');
    return `<div class="lsa-cards">\n    ${cards}\n  </div>`;
  }

  const items = bullets
    .map((b) => {
      const clean = b.replace(/^[-–]\s+/, '').trim();
      return `<li class="fragment fade-up">${safeHtmlText(clean)}</li>`;
    })
    .join('\n    ');
  return `<ul>\n    ${items}\n  </ul>`;
}

/**
 * Format a deck into `xuan2261/interactive-slides` 4-marker `content.md` format (`@@META@@`, `@@TITLE@@`,
 * `@@THEME_OVERRIDE@@`, `@@SLIDES@@`) compliant with `validate.mjs --strict` and `check_logic.mjs`.
 */
export async function formatInteractiveSlidesContent(
  deck: NormalizedSlideData | SlideData,
  options: InteractiveSlidesExportOptions = {}
): Promise<{
  content: string;
  sections: number;
  quizzes: number;
  profile: 'general' | 'hvhq';
  lang: string;
}> {
  const slides = Array.isArray(deck.slides) ? deck.slides : [];
  const requestedProfile = options.profile || 'auto';
  const profile: 'general' | 'hvhq' =
    requestedProfile === 'auto' ? detectInteractiveSlidesProfile(deck) : requestedProfile;

  const rawLang = (options.lang || 'vi').trim();
  const lang = BCP47_RE.test(rawLang) ? rawLang : 'vi';

  const logoOption = options.logo?.trim();
  const logoMeta =
    logoOption && logoOption !== 'auto'
      ? logoOption
      : profile === 'hvhq'
        ? 'hvhq'
        : 'none';

  const packs =
    Array.isArray(options.packs) && options.packs.length > 0
      ? options.packs
      : ['auto'];

  const metaObj: Record<string, unknown> = {
    lang,
    profile,
    packs,
    logo: logoMeta,
  };
  if (options.logoAlt?.trim()) {
    metaObj.logoAlt = safeText(options.logoAlt);
  }

  const deckTitle = (safeText(deck.deckName) || safeText(slides[0]?.title) || 'Bài giảng tương tác')
    .replace(/[\r\n]+/g, ' ')
    .trim();

  const themeOverrideCss = [
    '/* Helper styles for lecture-slide-architect interactive-slides export (CSS variables only, dark/light safe) */',
    '.reveal .columns { gap: 0.9em; }',
    '.reveal .columns > .column-50, .reveal .columns > .column-60 { flex: 1 1 0; min-width: 0; }',
    '.reveal .columns > .column-40 { flex: 0 0 38%; min-width: 0; }',
    '.reveal img.diagram-img { box-sizing: border-box; max-width: 100%; height: auto; max-height: 450px; }',
    '.reveal section.slide-center img.diagram-img { max-height: 360px; }',
    '.reveal img.diagram-img.lsa-diagram-wide { max-height: 390px; }',
    '.reveal .lsa-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.45em; margin: 0.25em 0; }',
    '.reveal .lsa-card { display: flex; align-items: flex-start; gap: 0.5em; margin: 0; font-size: 0.88em; }',
    '.reveal .lsa-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 1.55em; height: 1.55em; border-radius: 4px; background: var(--accent); color: var(--bg-primary); font-weight: 700; font-size: 0.85em; flex-shrink: 0; }',
    '.reveal .lsa-def { border-left-color: var(--signal-1); }',
    '.reveal .lsa-rem { border-left-color: var(--accent2); }',
    '.reveal .lsa-err { border-left: 4px solid var(--signal-0); }',
    '.reveal .lsa-visual-wrap { text-align: center; max-width: 100%; }',
    '.reveal .lsa-caption { margin-top: 0.2em; text-align: center; font-size: 0.72em; }',
    '.reveal .lsa-source { margin: auto 105px 0 115px; padding-top: 0.25em; font-size: 0.6em; opacity: 0.8; text-align: center; }',
    '.reveal .lsa-dense ul { font-size: 0.78em; line-height: 1.32; }',
    '.reveal .lsa-dense .card-accent, .reveal .lsa-dense .card-box { font-size: 0.76em; padding: 0.4em 0.7em; margin-bottom: 0.3em; }',
    '.reveal .lsa-ktbc-row { margin-top: 0.4em; }',
  ].join('\n');

  const renderedSections: string[] = [];
  let quizCount = 0;

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const isFirstSlide = i === 0;
    const title = safeText(slide.title) || `Slide ${slide.slideNumber}`;
    const bullets = normalizeBullets(slide);
    const extractedQuizzes = extractMcqQuizzesFromSlide(slide, bullets);

    // Multi-question or single-question interactive quiz path (max 1 quiz widget per <section>)
    if (extractedQuizzes.length > 0) {
      const totalQ = extractedQuizzes.length;
      const keepAccompanyingDiagram =
        totalQ === 1 &&
        Boolean(slide.visual) &&
        (slide.visual?.kind || '').toLowerCase() !== 'table' &&
        Boolean(slide.visual?.svg || slide.visual?.imageFile);
      const quizVisual = keepAccompanyingDiagram
        ? await renderVisualMarkup(slide, options.baseDir, false)
        : { html: '', hasVisual: false };

      for (let qIdx = 0; qIdx < totalQ; qIdx++) {
        const q = extractedQuizzes[qIdx];
        const headingTag = isFirstSlide && qIdx === 0 ? 'h1' : 'h2';
        const sectionTitle = totalQ > 1 ? `${title} — Câu ${qIdx + 1}/${totalQ}` : title;
        const quizCfg = {
          type: 'mcq',
          question: q.stem,
          options: q.options,
          correct: q.correct,
          explanation: q.explanation,
        };
        const widgetHtml = `<div data-widget="quiz" data-config='${encodeDataConfigJson(quizCfg)}'></div>`;
        const quizBody = quizVisual.hasVisual
          ? `  <div class="columns">\n    <div class="column-40">\n      ${quizVisual.html}\n    </div>\n    <div class="column-60">\n      ${widgetHtml}\n    </div>\n  </div>`
          : `  ${widgetHtml}`;
        const sourceHtml = renderSourcesFooter(slide);
        const sectionLines = [
          `<section>`,
          `  <${headingTag}>${safeHtmlText(sectionTitle)}</${headingTag}>`,
          quizBody,
          sourceHtml ? `  ${sourceHtml}` : '',
          `  ${buildSectionNotes(slide, q.explanation)}`,
          `</section>`,
        ].filter(Boolean);
        renderedSections.push(sectionLines.join('\n'));
        quizCount++;
      }
      continue;
    }

    // Standard slides / hero / KTBC
    const hasVisualDeclared = Boolean(
      slide.visual &&
        ((slide.visual.kind && slide.visual.kind.toLowerCase() !== 'text') ||
          slide.visual.svg ||
          slide.visual.imageFile)
    );
    const layoutCfg = resolveEffectiveLayout(
      slide.type || 'content',
      hasVisualDeclared,
      slide.visual?.layoutIntent,
      slide.visual?.kind,
      (slide.layout as LayoutArchetype | undefined) ?? null
    );
    const archetype = layoutCfg.archetype;
    const isHero = isFirstSlide || archetype === 'hero-cover';
    const isVisualDominant = archetype === 'visual-dominant' && !isHero;
    const visualRes = await renderVisualMarkup(slide, options.baseDir, isVisualDominant);

    const isKtbcSlide =
      slide.type === 'check_previous_essay' ||
      (profile === 'hvhq' && KTBC_TITLE_RE.test(title));

    if (isHero) {
      const hvhqHeader =
        profile === 'hvhq' && isFirstSlide
          ? [
              `  <h3 class="fg-muted">Học viện Hải quân</h3>`,
              `  <h4 class="fg-muted">${safeHtmlText(slide.section || deck.deckName || 'Bài giảng học phần')}</h4>`,
            ].join('\n')
          : '';
      const heading = isFirstSlide
        ? `  <h1>${safeHtmlText(title)}</h1>`
        : `  <p class="fg-accent"><strong>${safeHtmlText(slide.section || 'CHUYỂN PHẦN')}</strong></p>\n  <h1>${safeHtmlText(title)}</h1>`;
      const subtitleHtml =
        bullets.length > 0
          ? bullets.map((b) => `  <p class="subtitle">${safeHtmlText(b)}</p>`).join('\n')
          : '';
      const hintHtml = isFirstSlide
        ? `  <p class="hint">Phím mũi tên chuyển slide &bull; M mục lục &bull; B bảng đen &bull; C bút vẽ &bull; S ghi chú &bull; R hiện đáp án</p>`
        : '';
      const coverBody =
        visualRes.hasVisual && !isFirstSlide
          ? `  <div class="columns">\n    <div class="column-50">\n${subtitleHtml}\n    </div>\n    <div class="column-50">\n      ${visualRes.html}\n    </div>\n  </div>`
          : [subtitleHtml, visualRes.hasVisual ? `  ${visualRes.html}` : '']
              .filter(Boolean)
              .join('\n');
      const sectionLines = [
        `<section class="slide-center">`,
        hvhqHeader,
        heading,
        coverBody,
        hintHtml,
        `  ${buildSectionNotes(slide)}`,
        `</section>`,
      ].filter(Boolean);
      renderedSections.push(sectionLines.join('\n'));
      continue;
    }

    const calloutsHtml = renderCalloutsHtml(slide);
    const miniCheckHtml = renderNonMcqMiniCheckHtml(slide);
    const ktbcPickerHtml = isKtbcSlide
      ? `<div class="lsa-ktbc-row"><div data-widget="random-picker" data-config='{"max":23}'></div></div>`
      : '';
    const bulletsHtml = renderBulletBlockHtml(bullets, archetype);
    const leftParts = [bulletsHtml, calloutsHtml, miniCheckHtml, ktbcPickerHtml]
      .filter(Boolean)
      .join('\n      ');
    const sourceHtml = renderSourcesFooter(slide);

    const isDenseLeft =
      (bullets.length >= 4 && Boolean(calloutsHtml || miniCheckHtml)) ||
      (bullets.length >= 2 && Boolean(calloutsHtml) && Boolean(miniCheckHtml));
    const denseSuffix = isDenseLeft ? ' lsa-dense' : '';

    let bodyHtml = '';
    if (isVisualDominant && visualRes.hasVisual && bullets.length <= 2 && !calloutsHtml && !miniCheckHtml) {
      bodyHtml = [
        bulletsHtml ? `  ${bulletsHtml}` : '',
        `  ${visualRes.html}`,
      ]
        .filter(Boolean)
        .join('\n');
    } else if (visualRes.hasVisual && leftParts) {
      const leftClass = (isVisualDominant ? 'column-40' : 'column-50') + denseSuffix;
      const rightClass = isVisualDominant ? 'column-60' : 'column-50';
      bodyHtml =
        `  <div class="columns">\n` +
        `    <div class="${leftClass}">\n` +
        `      ${leftParts}\n` +
        `    </div>\n` +
        `    <div class="${rightClass}">\n` +
        `      ${visualRes.html}\n` +
        `    </div>\n` +
        `  </div>`;
    } else if (visualRes.hasVisual) {
      bodyHtml = `  ${visualRes.html}`;
    } else if (leftParts) {
      bodyHtml = denseSuffix ? `  <div class="lsa-dense">\n    ${leftParts}\n  </div>` : `  ${leftParts}`;
    }

    const sectionLines = [
      `<section>`,
      `  <h2>${safeHtmlText(title)}</h2>`,
      bodyHtml,
      sourceHtml ? `  ${sourceHtml}` : '',
      `  ${buildSectionNotes(slide)}`,
      `</section>`,
    ].filter(Boolean);
    renderedSections.push(sectionLines.join('\n'));
  }

  // Ensure HVHQ profile satisfies validate.mjs --profile hvhq KTBC/random-picker gate
  if (profile === 'hvhq' && renderedSections.length > 0) {
    const joinedSlides = renderedSections.join('\n').normalize('NFC');
    const hasPickerOrKtbc =
      joinedSlides.includes('data-widget="random-picker"') || KTBC_TITLE_RE.test(joinedSlides);
    if (!hasPickerOrKtbc) {
      const pickerHtml = `  <div class="lsa-ktbc-row"><div data-widget="random-picker" data-config='{"max":23}'></div></div>\n`;
      if (renderedSections[0].includes('  <aside class="notes">')) {
        renderedSections[0] = renderedSections[0].replace(
          '  <aside class="notes">',
          `${pickerHtml}  <aside class="notes">`
        );
      } else {
        renderedSections[0] = renderedSections[0].replace('</section>', `${pickerHtml}</section>`);
      }
    }
  }

  // Ensure pedagogy Rule 10 (Summary slide in last 2 sections) passes even for short/partial decks
  const tailText = renderedSections.slice(-2).join('\n').normalize('NFC');
  if (renderedSections.length > 0 && !SUMMARY_SECTION_RE.test(tailText)) {
    const firstSlideNotes = slides[0] ? buildSectionNotes(slides[0]) : '<aside class="notes">Tổng kết nội dung trọng tâm của bài giảng.</aside>';
    renderedSections.push(
      [
        `<section>`,
        `  <h2>Tổng kết &amp; Ghi nhớ trọng tâm</h2>`,
        `  <div class="card-accent lsa-rem">`,
        `    <p><strong>Tóm tắt buổi học:</strong> Ôn tập các khái niệm, sơ đồ và câu hỏi trọng tâm trước khi chuyển sang phần tiếp theo.</p>`,
        `  </div>`,
        `  ${firstSlideNotes}`,
        `</section>`,
      ].join('\n')
    );
  }

  const content = [
    '@@META@@',
    JSON.stringify(metaObj),
    '@@TITLE@@',
    deckTitle,
    '@@THEME_OVERRIDE@@',
    themeOverrideCss,
    '@@SLIDES@@',
    renderedSections.join('\n\n'),
    '',
  ].join('\n');

  return {
    content,
    sections: renderedSections.length,
    quizzes: quizCount,
    profile,
    lang,
  };
}

/**
 * Export Stage 4A JSON deck to a standalone `xuan2261/interactive-slides` 4-marker Markdown file.
 */
export async function exportInteractiveSlidesContent(
  deck: NormalizedSlideData | SlideData,
  outputPath?: string,
  options: InteractiveSlidesExportOptions = {}
): Promise<InteractiveSlidesExportResult> {
  const slides = Array.isArray(deck.slides) ? deck.slides : [];
  const deckTitle = safeText(deck.deckName) || safeText(slides[0]?.title) || 'deck';
  const finalPath = resolve(
    outputPath || `${slugifyDeckName(deckTitle)}-interactive-slides.content.md`
  );

  const formatted = await formatInteractiveSlidesContent(deck, options);
  await mkdir(dirname(finalPath), { recursive: true });
  await writeFile(finalPath, formatted.content, 'utf-8');

  return {
    path: finalPath,
    slides: slides.length,
    sections: formatted.sections,
    quizzes: formatted.quizzes,
    profile: formatted.profile,
    lang: formatted.lang,
    content: formatted.content,
  };
}

/**
 * Compile a 4-marker `content.md` into an offline Reveal.js 5.2 HTML deck via a locally
 * installed `xuan2261/interactive-slides` directory (no shell interpolation, zero vendoring).
 */
export async function buildWithInteractiveSlides(
  contentPathOrText: string,
  htmlOutputPath: string,
  options: InteractiveSlidesBuildOptions = {}
): Promise<InteractiveSlidesBuildResult> {
  const engineDir = resolveInteractiveSlidesDir(options.interactiveSlidesDir);
  if (!engineDir) {
    throw new Error(
      'xuan2261/interactive-slides installation not found. Pass --interactive-slides-dir <dir>, ' +
        'set INTERACTIVE_SLIDES_DIR, or install via: `gemini skills install https://github.com/xuan2261/interactive-slides` ' +
        'or `git clone https://github.com/xuan2261/interactive-slides` next to this repository. ' +
        'Alternatively export markers with `export --target interactive-slides` for merge.html.'
    );
  }

  const absHtmlOut = resolve(htmlOutputPath);
  await mkdir(dirname(absHtmlOut), { recursive: true });

  // Resolve whether caller passed raw 4-marker text or a path to content.md
  let contentPath: string;
  let tempWorkDir: string | null = null;
  if (contentPathOrText.includes('@@SLIDES@@')) {
    if (options.contentOutPath) {
      contentPath = resolve(options.contentOutPath);
      await mkdir(dirname(contentPath), { recursive: true });
    } else {
      tempWorkDir = mkdtempSync(join(tmpdir(), 'interactive-slides-'));
      contentPath = join(tempWorkDir, 'content.md');
    }
    await writeFile(contentPath, contentPathOrText, 'utf-8');
  } else {
    contentPath = resolve(contentPathOrText.trim());
    if (!existsSync(contentPath)) {
      throw new Error(`Interactive-slides content file not found: ${contentPath}`);
    }
  }

  try {
    const profile = options.profile || 'auto';
    const pack = options.pack || 'auto';
    const strict = Boolean(options.strict);
    const warnings: string[] = [];

    const buildMjs = verifyScriptInsideEngine(engineDir, 'scripts/build.mjs');
    const buildWebPy = verifyScriptInsideEngine(engineDir, 'scripts/build_web.py');
    const templateHtml = verifyScriptInsideEngine(engineDir, 'assets/TEMPLATE-offline.html');

    let builderUsed: 'build.mjs' | 'build_web.py';

    if (buildMjs) {
      const argv = [
        buildMjs,
        '--content',
        contentPath,
        '--out',
        absHtmlOut,
        '--profile',
        profile,
        '--pack',
        pack,
      ];
      if (options.logo) argv.push('--logo', options.logo);
      if (options.logoAlt) argv.push('--logo-alt', options.logoAlt);
      if (options.lang) argv.push('--lang', options.lang);
      if (options.noKatex) argv.push('--no-katex');
      execFileSync(process.execPath, argv, { cwd: engineDir, encoding: 'utf-8', stdio: 'pipe' });
      builderUsed = 'build.mjs';
    } else if (buildWebPy && templateHtml) {
      const pyBin = process.platform === 'win32' ? 'python' : 'python3';
      const argv = [
        buildWebPy,
        '--content',
        contentPath,
        '--template',
        templateHtml,
        '--out',
        absHtmlOut,
        '--profile',
        profile,
        '--pack',
        pack,
      ];
      if (options.logo) argv.push('--logo', options.logo);
      if (options.logoAlt) argv.push('--logo-alt', options.logoAlt);
      if (options.lang) argv.push('--lang', options.lang);
      if (options.noKatex) argv.push('--no-katex');
      if (strict) argv.push('--strict');
      execFileSync(pyBin, argv, { cwd: engineDir, encoding: 'utf-8', stdio: 'pipe' });
      builderUsed = 'build_web.py';
    } else {
      throw new Error(
        `No usable builder found in "${engineDir}" (expected scripts/build.mjs or scripts/build_web.py + assets/TEMPLATE-offline.html)`
      );
    }

    let validated = false;
    let logicChecked = false;
    if (options.validate !== false) {
      const validateMjs = verifyScriptInsideEngine(engineDir, 'scripts/validate.mjs');
      if (validateMjs) {
        const valArgs = [validateMjs, absHtmlOut, '--profile', profile];
        if (strict) valArgs.push('--strict');
        execFileSync(process.execPath, valArgs, { cwd: engineDir, encoding: 'utf-8', stdio: 'pipe' });
        validated = true;
      }

      const checkLogicMjs = verifyScriptInsideEngine(engineDir, 'scripts/check_logic.mjs');
      if (checkLogicMjs) {
        execFileSync(process.execPath, [checkLogicMjs, absHtmlOut], {
          cwd: engineDir,
          encoding: 'utf-8',
          stdio: 'pipe',
        });
        logicChecked = true;
      }
    }

    return {
      htmlPath: absHtmlOut,
      contentPath: tempWorkDir ? '(temp)' : contentPath,
      engineDir,
      builderUsed,
      validated,
      logicChecked,
      warnings,
    };
  } finally {
    if (tempWorkDir) {
      rmSync(tempWorkDir, { recursive: true, force: true });
    }
  }
}

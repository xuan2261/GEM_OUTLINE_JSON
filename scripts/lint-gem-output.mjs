#!/usr/bin/env node
/**
 * Automated GEM Output Linter (v6.1.1 — 45-min default, 16 gates)
 *
 * Zero-dependency Node 22 ESM linter for Stage 3 Markdown prompts and
 * Stage 4A Universal JSON (batch wrapper `{ slides: [...] }` or full deck).
 *
 * Usage:
 *   node scripts/lint-gem-output.mjs <file.json|file.md> [--strict] [--json] [--session-minutes <45|90>]
 */

import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// Canonical v6.1.1 Shared Contract constants (45-min default)
// ---------------------------------------------------------------------------

export const LINTER_VERSION = 'v6.1.1 (45-min default)';

export const DEFAULT_SESSION_MINUTES = 45;

export const SESSION_SLIDE_LIMITS = {
  45: { targetMax: 15, hardCap: 18 },
  90: { targetMax: 30, hardCap: 35 },
};

export const CANONICAL_SLIDE_TYPES = new Set([
  'title',
  'hook',
  'outcomes',
  'agenda',
  'session_divider',
  'check_previous_essay',
  'check_previous_mcq',
  'purpose',
  'section',
  'concept',
  'diagram',
  'table',
  'comparison',
  'mechanism',
  'example',
  'application',
  'tool',
  'workflow',
  'exercise',
  'quiz',
  'recap',
  'conclusion_guidance',
  'summary',
  'references',
  'appendix',
]);

export const LEGACY_SLIDE_TYPES = new Set(['content', 'action', 'conclusion']);

export const LEVEL1_SLIDE_TYPES = new Set([
  'title',
  'hook',
  'outcomes',
  'agenda',
  'session_divider',
  'check_previous_essay',
  'check_previous_mcq',
  'purpose',
  'section',
  'exercise',
  'quiz',
  'references',
  'appendix',
]);

export const LEVEL_1_TYPES = LEVEL1_SLIDE_TYPES;

export const CORE_CONTENT_SLIDE_TYPES = new Set([
  'concept',
  'diagram',
  'table',
  'comparison',
  'mechanism',
  'example',
  'application',
  'tool',
  'workflow',
  'content', // legacy compat
]);

export const VISUAL_HEAVY_SLIDE_TYPES = new Set([
  'diagram',
  'table',
  'comparison',
  'mechanism',
  'workflow',
]);

export const CLOSING_SLIDE_TYPES = new Set([
  'recap',
  'conclusion_guidance',
  'summary',
  'conclusion', // legacy compat
  'action',     // legacy compat
]);

const NON_VISUAL_KINDS = new Set(['text', 'none']);

const STRUCTURAL_SLIDE_TYPES = new Set([
  'title',
  'agenda',
  'session_divider',
  'section',
  'references',
  'appendix',
]);

export const SOURCES_EXEMPT_TYPES = new Set(['title', 'session_divider']);

export const CANONICAL_VISUAL_KINDS = new Set([
  'diagram',
  'table',
  'flowchart',
  'timeline',
  'process',
  'image',
  'circuit',
  'comparison',
  'tree',
  'list',
  'text',
]);

export const ACADEMIC_VISUAL_KINDS = new Set([
  'diagram',
  'table',
  'flowchart',
  'timeline',
  'process',
  'circuit',
  'comparison',
  'tree',
]);

export const STRUCTURED_VISUAL_KINDS = new Set([
  'table',
  'comparison',
  'diagram',
  'flowchart',
  'process',
  'timeline',
  'tree',
  'circuit',
  'list',
]);

export const SLIDE_META_TALK_PATTERNS = [
  /(?:được\s+)?(?:dẫn|nêu|trình\s+bày|mô\s+tả)\s+(?:theo|trong)\s+giáo\s+án/iu,
  /(?:^|[^\p{L}\p{N}_])giáo\s+án\s+(?:nêu|chỉ\s+rõ|mô\s+tả|trình\s+bày|phân\s+loại)(?=$|[^\p{L}\p{N}_])/iu,
  /các\s+dạng\s+theo\s+giáo\s+án/iu,
  /tái\s+dựng\s+theo\s+hình\s+nguồn/iu,
  /không\s+phải\s+giới\s+hạn\s+chung/iu,
  /as\s+(?:stated|described|noted)\s+in\s+the\s+(?:lesson\s+plan|syllabus)/iu,
  /reconstructed\s+from\s+source\s+figure/iu,
];

const PLACEHOLDER_RE = /^(n\/a|none|null|undefined|-|—|tbd|\[\]|\{\})$/i;
const QUOTE_CHARS = new Set(['"', "'", '“', '”']);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isMeaningful(value) {
  if (value === null || value === undefined) return false;
  const s = String(value).trim();
  return s.length > 0 && !PLACEHOLDER_RE.test(s);
}

function hasMeaningfulRow(row) {
  if (Array.isArray(row)) return row.some(isMeaningful);
  if (row && typeof row === 'object') return Object.values(row).some(isMeaningful);
  return isMeaningful(row);
}

function hasMeaningfulNode(node) {
  if (typeof node === 'string' || typeof node === 'number') return isMeaningful(node);
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    return (
      isMeaningful(node.label) ||
      isMeaningful(node.name) ||
      isMeaningful(node.title) ||
      isMeaningful(node.text) ||
      isMeaningful(node.id)
    );
  }
  return false;
}

function hasMeaningfulEdge(edge) {
  if (!edge || typeof edge !== 'object' || Array.isArray(edge)) return false;
  return isMeaningful(edge.from) && isMeaningful(edge.to);
}

function hasMeaningfulComparisonItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const hasName =
    isMeaningful(item.name) || isMeaningful(item.title) || isMeaningful(item.label);
  if (!hasName) return false;
  const feats = item.features;
  if (feats && typeof feats === 'object' && !Array.isArray(feats)) {
    return Object.entries(feats).some(([k, v]) => isMeaningful(k) && isMeaningful(v));
  }
  if (Array.isArray(feats)) {
    return feats.some(isMeaningful);
  }
  return false;
}

const TREE_MAX_DEPTH = 8;
const TREE_NODE_BUDGET = 64;

function hasMeaningfulTreeChild(
  child,
  depth = 0,
  maxDepth = TREE_MAX_DEPTH,
  nodeBudget = { count: 0, max: TREE_NODE_BUDGET }
) {
  if (depth > maxDepth || nodeBudget.count >= nodeBudget.max) return false;
  nodeBudget.count++;

  if (typeof child === 'string' || typeof child === 'number') return isMeaningful(child);
  if (child && typeof child === 'object' && !Array.isArray(child)) {
    if (
      isMeaningful(child.label) ||
      isMeaningful(child.name) ||
      isMeaningful(child.title) ||
      isMeaningful(child.text)
    ) {
      return true;
    }
    if (Array.isArray(child.children) && depth < maxDepth) {
      for (const nested of child.children) {
        if (nodeBudget.count >= nodeBudget.max) return false;
        if (hasMeaningfulTreeChild(nested, depth + 1, maxDepth, nodeBudget)) {
          return true;
        }
      }
    }
  }
  return false;
}

function hasMeaningfulTimelineEvent(ev) {
  if (typeof ev === 'string' || typeof ev === 'number') return isMeaningful(ev);
  if (ev && typeof ev === 'object' && !Array.isArray(ev)) {
    if (
      isMeaningful(ev.period) ||
      isMeaningful(ev.date) ||
      isMeaningful(ev.label) ||
      isMeaningful(ev.title) ||
      isMeaningful(ev.name) ||
      isMeaningful(ev.text)
    ) {
      return true;
    }
    if (Array.isArray(ev.items)) return ev.items.some(isMeaningful);
  }
  return false;
}

function hasMeaningfulStepOrItem(item) {
  if (typeof item === 'string' || typeof item === 'number') return isMeaningful(item);
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    return (
      isMeaningful(item.label) ||
      isMeaningful(item.title) ||
      isMeaningful(item.name) ||
      isMeaningful(item.text) ||
      isMeaningful(item.description)
    );
  }
  return false;
}

function hasMeaningfulComponent(comp) {
  if (typeof comp === 'string' || typeof comp === 'number') return isMeaningful(comp);
  if (comp && typeof comp === 'object' && !Array.isArray(comp)) {
    return (
      isMeaningful(comp.kind) ||
      isMeaningful(comp.label) ||
      isMeaningful(comp.name) ||
      isMeaningful(comp.value)
    );
  }
  return false;
}

export function hasPopulatedVisualSpec(visual) {
  if (!visual || typeof visual !== 'object') return false;
  if (isMeaningful(visual.mermaidExport?.code)) return true;

  const spec = visual.visualSpec;
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return false;

  if (Array.isArray(spec.table?.rows) && spec.table.rows.some(hasMeaningfulRow)) {
    return true;
  }
  if (
    (Array.isArray(spec.comparison?.items) &&
      spec.comparison.items.some(hasMeaningfulComparisonItem)) ||
    (Array.isArray(spec.comparison?.rows) && spec.comparison.rows.some(hasMeaningfulRow))
  ) {
    return true;
  }
  if (
    (Array.isArray(spec.diagram?.nodes) && spec.diagram.nodes.some(hasMeaningfulNode)) ||
    (Array.isArray(spec.diagram?.edges) && spec.diagram.edges.some(hasMeaningfulEdge))
  ) {
    return true;
  }
  if (
    (Array.isArray(spec.flowchart?.nodes) && spec.flowchart.nodes.some(hasMeaningfulNode)) ||
    (Array.isArray(spec.flowchart?.steps) &&
      spec.flowchart.steps.some(hasMeaningfulStepOrItem)) ||
    (Array.isArray(spec.flowchart?.edges) && spec.flowchart.edges.some(hasMeaningfulEdge))
  ) {
    return true;
  }
  if (
    Array.isArray(spec.process?.steps) &&
    spec.process.steps.some(hasMeaningfulStepOrItem)
  ) {
    return true;
  }
  if (
    Array.isArray(spec.timeline?.events) &&
    spec.timeline.events.some(hasMeaningfulTimelineEvent)
  ) {
    return true;
  }
  if (Array.isArray(spec.tree?.children)) {
    const nodeBudget = { count: 0, max: TREE_NODE_BUDGET };
    for (const child of spec.tree.children) {
      if (nodeBudget.count >= nodeBudget.max) break;
      if (hasMeaningfulTreeChild(child, 0, TREE_MAX_DEPTH, nodeBudget)) {
        return true;
      }
    }
  }
  if (
    (Array.isArray(spec.circuit?.components) &&
      spec.circuit.components.some(hasMeaningfulComponent)) ||
    (isMeaningful(spec.circuit?.type) &&
      String(spec.circuit.type).trim().toLowerCase() !== 'generic')
  ) {
    return true;
  }
  if (Array.isArray(spec.list?.items) && spec.list.items.some(hasMeaningfulStepOrItem)) {
    return true;
  }

  return false;
}

function normalizeCompareText(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasNonEmptyDefinitionBox(box) {
  if (!box) return false;
  if (typeof box === 'string') return isMeaningful(box);
  if (typeof box === 'object' && !Array.isArray(box)) {
    return (
      isMeaningful(box.text) ||
      (Array.isArray(box.items) && box.items.some(isMeaningful))
    );
  }
  return false;
}

function hasNonEmptyRememberBox(box) {
  if (!box) return false;
  if (typeof box === 'string') return isMeaningful(box);
  if (Array.isArray(box)) return box.some(isMeaningful);
  if (typeof box === 'object') {
    return (
      (Array.isArray(box.items) && box.items.some(isMeaningful)) ||
      isMeaningful(box.text)
    );
  }
  return false;
}

export function hasNonEmptyCalloutBox(slide) {
  return (
    hasNonEmptyDefinitionBox(slide?.definitionBox) ||
    hasNonEmptyRememberBox(slide?.rememberBox)
  );
}

function extractStudentFacingEntries(slide) {
  const entries = [];
  const pushText = (field, val) => {
    if (typeof val === 'string' && val.trim().length > 0) {
      entries.push({ field, text: val.trim() });
    }
  };

  pushText('title', slide?.title);
  pushText('subtitle', slide?.subtitle);

  if (Array.isArray(slide?.bulletsOnSlide)) {
    slide.bulletsOnSlide.forEach((b, idx) => pushText(`bulletsOnSlide[${idx}]`, b));
  }
  if (Array.isArray(slide?.bullets) && slide.bullets !== slide.bulletsOnSlide) {
    slide.bullets.forEach((b, idx) => pushText(`bullets[${idx}]`, b));
  }

  pushText('visual.caption', slide?.visual?.caption);

  const defBox = slide?.definitionBox;
  if (typeof defBox === 'string') {
    pushText('definitionBox', defBox);
  } else if (defBox && typeof defBox === 'object' && !Array.isArray(defBox)) {
    pushText('definitionBox.label', defBox.label);
    pushText('definitionBox.text', defBox.text);
    if (Array.isArray(defBox.items)) {
      defBox.items.forEach((item, idx) => pushText(`definitionBox.items[${idx}]`, item));
    }
  }

  const remBox = slide?.rememberBox;
  if (typeof remBox === 'string') {
    pushText('rememberBox', remBox);
  } else if (Array.isArray(remBox)) {
    remBox.forEach((item, idx) => pushText(`rememberBox[${idx}]`, item));
  } else if (remBox && typeof remBox === 'object') {
    pushText('rememberBox.label', remBox.label);
    pushText('rememberBox.text', remBox.text);
    if (Array.isArray(remBox.items)) {
      remBox.items.forEach((item, idx) => pushText(`rememberBox.items[${idx}]`, item));
    }
  }

  return entries;
}

export function findSlideMetaTalk(slide) {
  const hits = [];
  for (const entry of extractStudentFacingEntries(slide)) {
    for (const pattern of SLIDE_META_TALK_PATTERNS) {
      const m = entry.text.match(pattern);
      if (m) {
        hits.push({
          field: entry.field,
          text: entry.text,
          matched: m[0].trim(),
        });
        break;
      }
    }
  }
  return hits;
}

function parseVisualTextRatioPercent(ratioStr) {
  if (typeof ratioStr !== 'string') return null;
  const m = ratioStr.trim().match(/^(\d{1,3})\s*\/\s*(\d{1,3})$/);
  if (!m) return null;
  const first = Number.parseInt(m[1], 10);
  return Number.isFinite(first) && first >= 0 && first <= 100 ? first : null;
}

function resolveSlideVisualPercent(slide, defaultStyle) {
  const intentPct = slide?.visual?.layoutIntent?.visualPercent;
  if (typeof intentPct === 'number' && Number.isFinite(intentPct)) {
    return intentPct;
  }
  const slideRatio = parseVisualTextRatioPercent(slide?.style?.layout?.visualTextRatio);
  if (slideRatio !== null) return slideRatio;
  return parseVisualTextRatioPercent(defaultStyle?.layout?.visualTextRatio);
}

/**
 * Count whitespace-delimited words using strictly linear O(n) boundary quote trimming
 * (avoids catastrophic regex backtracking on long runs of quote characters).
 *
 * @param {unknown} text
 * @returns {number}
 */
export function countWords(text) {
  if (!text || typeof text !== 'string') return 0;
  let start = 0;
  let end = text.length;
  while (start < end && QUOTE_CHARS.has(text[start])) start++;
  while (end > start && QUOTE_CHARS.has(text[end - 1])) end--;
  const cleaned = text.slice(start, end).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function stripBulletPrefix(line) {
  return line
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s+/, '')
    .replace(/^\s*[*•-]\s+/, '')
    .trim();
}

/**
 * Strip Markdown bold markers (`**` / `__`) wrapping a key name (colon inside or outside).
 */
function stripBoldKeyPrefix(text) {
  return text
    .replace(/^(?:\*\*|__)([^:*_\n][^:\n]*?):(?:\*\*|__)(.*)$/, '$1:$2')
    .replace(/^(?:\*\*|__)([^:*_\n][^:\n]*?)(?:\*\*|__)\s*:(.*)$/, '$1:$2');
}

/**
 * Clean outer Markdown code/bold wrappers from scalar enum tokens (type, kind, mode).
 */
function cleanMdScalar(value) {
  let out = String(value ?? '').trim();
  if (out.length >= 2 && out.startsWith('`') && out.endsWith('`')) {
    out = out.slice(1, -1).trim();
  }
  if (out.length >= 4 && out.startsWith('**') && out.endsWith('**')) {
    out = out.slice(2, -2).trim();
  }
  if (out.length >= 4 && out.startsWith('__') && out.endsWith('__')) {
    out = out.slice(2, -2).trim();
  }
  return out;
}

/**
 * Strip a single outer Markdown code fence (```json ... ``` or ``` ... ```) in O(n) time.
 */
function stripJsonCodeFence(rawText) {
  const trimmed = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!trimmed.startsWith('```')) return trimmed;
  const firstNewline = trimmed.indexOf('\n');
  if (firstNewline === -1) return trimmed;
  const openingTag = trimmed.slice(3, firstNewline).trim().toLowerCase();
  if (openingTag !== '' && openingTag !== 'json') return trimmed;
  const lastNewline = trimmed.lastIndexOf('\n');
  if (lastNewline <= firstNewline) return trimmed;
  const closingLine = trimmed.slice(lastNewline + 1).trim();
  if (closingLine !== '```') return trimmed;
  return trimmed.slice(firstNewline + 1, lastNewline).trim();
}

// ---------------------------------------------------------------------------
// Parsers (JSON + Stage 3 Markdown)
// ---------------------------------------------------------------------------

export function detectFormat(filePath, rawText) {
  const ext = extname(filePath).toLowerCase();
  const trimmed = rawText.replace(/^\uFEFF/, '').trimStart();

  if (ext === '.json') return 'json';
  if (ext === '.md' || ext === '.markdown') return 'markdown';
  const unfenced = stripJsonCodeFence(rawText);
  if (unfenced.startsWith('{') || unfenced.startsWith('[')) return 'json';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
  return 'markdown';
}

export function parseJsonDeck(rawText) {
  const cleaned = stripJsonCodeFence(rawText);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`Invalid JSON syntax: ${err.message}`);
  }

  if (Array.isArray(parsed)) {
    return {
      formatLabel: 'JSON (Slide array)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: parsed,
    };
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.slides)) {
    throw new Error('JSON root must be an object containing a "slides" array (or a slide array).');
  }

  const isFullDeck =
    typeof parsed.deckName === 'string' || typeof parsed.totalSlides === 'number';

  return {
    formatLabel: isFullDeck ? 'JSON (Full deck)' : 'JSON (Stage 4A batch)',
    isFullDeck,
    totalSlidesDeclared:
      typeof parsed.totalSlides === 'number' ? parsed.totalSlides : null,
    deckName: typeof parsed.deckName === 'string' ? parsed.deckName : null,
    defaultStyle:
      parsed.defaultStyle &&
      typeof parsed.defaultStyle === 'object' &&
      !Array.isArray(parsed.defaultStyle)
        ? parsed.defaultStyle
        : null,
    theme:
      typeof parsed.theme === 'string' && parsed.theme.trim().length > 0
        ? parsed.theme.trim()
        : null,
    slides: parsed.slides,
  };
}

export function parseMarkdownPrompts(rawText) {
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  const slideStarts = [];
  const headingRe = /^#{2,4}\s+SLIDE\s+(\d+)\b(?:\s*[:\-–—]\s*(.*))?$/i;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(headingRe);
    if (m) {
      slideStarts.push({
        lineIndex: i,
        slideNumber: Number.parseInt(m[1], 10),
        title: (m[2] || '').trim(),
      });
    }
  }

  if (slideStarts.length === 0) {
    throw new Error(
      'No slides detected in Markdown (expected headings like "### SLIDE 01: Title").'
    );
  }

  const slides = [];
  for (let s = 0; s < slideStarts.length; s++) {
    const start = slideStarts[s].lineIndex;
    const end = s + 1 < slideStarts.length ? slideStarts[s + 1].lineIndex : lines.length;
    const blockLines = lines.slice(start + 1, end);
    slides.push(
      parseMarkdownSlideBlock(
        slideStarts[s].slideNumber,
        slideStarts[s].title,
        blockLines
      )
    );
  }

  return {
    formatLabel: 'Markdown (Stage 3 prompts)',
    isFullDeck: false,
    totalSlidesDeclared: null,
    deckName: null,
    defaultStyle: null,
    theme: null,
    slides,
  };
}

function detectMdSection(line) {
  const t = line.trim();
  if (/^(?:📋\s*)?(?:\*\*|__)?METADATA:?(?:\*\*|__)?:?$/i.test(t)) return 'metadata';
  if (/^(?:📝\s*)?(?:\*\*|__)?CONTENT:?(?:\*\*|__)?:?$/i.test(t)) return 'content';
  if (/^(?:🖼️?\s*)?(?:\*\*|__)?VISUAL:?(?:\*\*|__)?:?$/i.test(t)) return 'visual';
  if (/^(?:🎨\s*)?(?:\*\*|__)?STYLE:?(?:\*\*|__)?:?$/i.test(t)) return 'style';
  if (/^(?:💬\s*)?(?:\*\*|__)?SPEAKER\s+NOTES:?(?:\*\*|__)?:?$/i.test(t)) return 'speakerNotes';
  if (/^(?:📚\s*)?(?:\*\*|__)?SOURCES:?(?:\*\*|__)?:?$/i.test(t)) return 'sources';
  return null;
}

const CONTENT_SUBFIELD_RE =
  /^\s*(?:[-*•]\s*)?(?:\*\*|__)?(Bullets\s*\(On-slide\)|Notes\s+elaboration|Key\s+terms|Definition\s+box|Remember\s+box|Mini-check|Common\s+mistakes|Guiding\s+questions|Self-reading\s+hint|Self-reading\s+note|Objective|Goal|Learning\s+objective|Density\s+level|Pacing|Takeaway|Transition)(?:\*\*|__)?\s*:(?:\*\*|__)?(.*)$/i;

const UNKNOWN_CONTENT_SUBFIELD_RE =
  /^(?:[-*•]\s+)?(?:\*\*|__)?([A-Za-z][A-Za-z0-9 ()/_-]{0,38}[A-Za-z0-9)])(?:\*\*|__)?\s*:(?:\*\*|__)?(?:\s+(.*)|\s*)$/;

const PURE_MARKDOWN_PUNCT_RE = /^[*_`~:\s]+$/;

function getIndentWidth(line) {
  let width = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ' ') width += 1;
    else if (line[i] === '\t') width += 2;
    else break;
  }
  return width;
}

function parseMarkdownSlideBlock(slideNumber, headingTitle, blockLines) {
  const slide = {
    slideNumber,
    title: headingTitle,
    type: '',
    session: '',
    section: '',
    coveredKUs: [],
    bulletsOnSlide: [],
    visual: null,
    style: null,
    speakerNotes: '',
    sources: [],
  };

  let currentSection = null;
  let contentSubfield = null;
  let listHeaderIndent = 0;
  let listHeaderIsListItem = false;
  let hasVisualSection = false;
  const visualObj = {};
  const speakerLines = [];
  const sourceLines = [];
  const definitionLines = [];
  const rememberLines = [];
  let marginPx = undefined;

  for (const rawLine of blockLines) {
    const trimmed = rawLine.trim();
    if (trimmed === '---') {
      // Separator at end of slide block
      if (currentSection === 'sources' || currentSection === 'speakerNotes') {
        currentSection = null;
        contentSubfield = null;
      }
      continue;
    }

    const nextSection = detectMdSection(trimmed);
    if (nextSection) {
      currentSection = nextSection;
      contentSubfield = null;
      if (nextSection === 'visual') hasVisualSection = true;
      continue;
    }

    if (!trimmed) continue;

    if (currentSection === 'metadata') {
      const stripped = stripBulletPrefix(trimmed);
      // Support pipe-separated line: "Slide: 01 | **Type:** title | **Session:** Buổi 1 | **Section:** S1"
      const parts = stripped.split('|').map((p) => stripBoldKeyPrefix(p.trim()));
      for (const part of parts) {
        let m;
        if ((m = part.match(/^Type\s*:\s*(.+)$/i))) {
          slide.type = cleanMdScalar(m[1]);
        } else if ((m = part.match(/^Session\s*:\s*(.+)$/i))) {
          slide.session = cleanMdScalar(m[1]);
        } else if ((m = part.match(/^Section\s*:\s*(.+)$/i))) {
          slide.section = cleanMdScalar(m[1]);
        } else if ((m = part.match(/^Covered\s+KUs?\s*:\s*(.+)$/i))) {
          const val = m[1].trim().replace(/^\[|\]$/g, '');
          if (isMeaningful(val)) {
            slide.coveredKUs = val
              .split(',')
              .map((k) => k.trim().replace(/^["'`]|["'`]$/g, ''))
              .filter(isMeaningful);
          }
        }
      }
      continue;
    }

    if (currentSection === 'content') {
      const rawIndent = getIndentWidth(rawLine);
      const isListLine = /^[-*•]\s+/.test(trimmed);
      const subMatch = trimmed.match(CONTENT_SUBFIELD_RE);
      if (subMatch) {
        const label = subMatch[1].toLowerCase().replace(/\s+/g, ' ');
        const afterColon = (subMatch[2] || '').trim();
        if (label.startsWith('bullets')) {
          contentSubfield = 'bullets';
          listHeaderIndent = rawIndent;
          listHeaderIsListItem = isListLine;
          // Check inline content after colon (skip header-only lines, markdown emphasis markers, and template hints)
          if (
            afterColon &&
            !PURE_MARKDOWN_PUNCT_RE.test(afterColon) &&
            !afterColon.startsWith('[') &&
            isMeaningful(afterColon)
          ) {
            slide.bulletsOnSlide.push(afterColon);
          }
        } else if (label === 'definition box') {
          contentSubfield = 'definition box';
          listHeaderIndent = rawIndent;
          listHeaderIsListItem = isListLine;
          if (
            afterColon &&
            !PURE_MARKDOWN_PUNCT_RE.test(afterColon) &&
            !/^\[.*\]$/.test(afterColon) &&
            isMeaningful(afterColon)
          ) {
            definitionLines.push(afterColon);
          }
        } else if (label === 'remember box') {
          contentSubfield = 'remember box';
          listHeaderIndent = rawIndent;
          listHeaderIsListItem = isListLine;
          if (
            afterColon &&
            !PURE_MARKDOWN_PUNCT_RE.test(afterColon) &&
            !/^\[.*\]$/.test(afterColon) &&
            isMeaningful(afterColon)
          ) {
            rememberLines.push(afterColon);
          }
        } else {
          contentSubfield = label;
        }
        continue;
      }

      if (
        contentSubfield === 'bullets' ||
        contentSubfield === 'definition box' ||
        contentSubfield === 'remember box'
      ) {
        const isAtSiblingLevel =
          rawIndent <= listHeaderIndent &&
          (listHeaderIsListItem || !isListLine);
        if (isAtSiblingLevel) {
          const unknownMatch = trimmed.match(UNKNOWN_CONTENT_SUBFIELD_RE);
          if (unknownMatch) {
            contentSubfield = unknownMatch[1].trim().toLowerCase();
            continue;
          }
        }
        const item = stripBulletPrefix(trimmed);
        if (item && !PURE_MARKDOWN_PUNCT_RE.test(item)) {
          if (contentSubfield === 'bullets') {
            slide.bulletsOnSlide.push(item);
          } else if (contentSubfield === 'definition box') {
            definitionLines.push(item);
          } else if (contentSubfield === 'remember box') {
            rememberLines.push(item);
          }
        }
      }
      continue;
    }

    if (currentSection === 'visual') {
      const stripped = stripBoldKeyPrefix(stripBulletPrefix(trimmed));
      let m;
      if ((m = stripped.match(/^Kind\s*:\s*(.+)$/i))) {
        visualObj.kind = cleanMdScalar(m[1]);
      } else if ((m = stripped.match(/^Mode\s*:\s*(.+)$/i))) {
        visualObj.mode = cleanMdScalar(m[1]);
      } else if ((m = stripped.match(/^Alt\s*text\s*:\s*(.*)$/i))) {
        visualObj.altText = m[1].trim();
      } else if ((m = stripped.match(/^Render\s*description\s*:\s*(.*)$/i))) {
        visualObj.renderDescription = m[1].trim();
      } else if ((m = stripped.match(/^Description\s*:\s*(.*)$/i))) {
        visualObj.description = m[1].trim();
      } else if ((m = stripped.match(/^Caption\s*:\s*(.*)$/i))) {
        visualObj.caption = m[1].trim();
      } else if ((m = stripped.match(/^Source\s*anchor\s*:\s*(.*)$/i))) {
        visualObj.sourceAnchor = m[1].trim();
      }
      continue;
    }

    if (currentSection === 'style') {
      const normalizedStyle = trimmed
        .split('|')
        .map((p) => stripBoldKeyPrefix(stripBulletPrefix(p.trim())))
        .join(' | ');
      const m =
        normalizedStyle.match(/marginPx\s*:\s*(\d+)/i) ||
        normalizedStyle.match(/Safe\s+margin\s*[:=]?\s*(\d+)\s*px/i) ||
        normalizedStyle.match(/Safe\s+zone\s*[:=]?\s*(\d+)\s*px/i);
      if (m) {
        marginPx = Number.parseInt(m[1], 10);
      }
      continue;
    }

    if (currentSection === 'speakerNotes') {
      speakerLines.push(trimmed);
      continue;
    }

    if (currentSection === 'sources') {
      const cleanedSrc = stripBulletPrefix(trimmed);
      const isBatchPreamble =
        /^(chào bạn|dưới đây là|tiếp theo|here (is|are))\b/i.test(cleanedSrc) ||
        /SLIDE GENERATION PROMPTS\s*\(BATCH/i.test(cleanedSrc);
      if (isMeaningful(cleanedSrc) && !isBatchPreamble) {
        sourceLines.push(cleanedSrc);
      }
    }
  }

  if (definitionLines.length === 1) {
    slide.definitionBox = definitionLines[0];
  } else if (definitionLines.length > 1) {
    slide.definitionBox = { items: definitionLines };
  }
  if (rememberLines.length === 1) {
    slide.rememberBox = rememberLines[0];
  } else if (rememberLines.length > 1) {
    slide.rememberBox = { items: rememberLines };
  }

  if (hasVisualSection && Object.keys(visualObj).length > 0) {
    slide.visual = visualObj;
  }
  if (marginPx !== undefined) {
    slide.style = { layout: { marginPx } };
  }
  slide.speakerNotes = speakerLines.join(' ').trim();
  slide.sources = sourceLines;

  return slide;
}

// ---------------------------------------------------------------------------
// Linter Engine
// ---------------------------------------------------------------------------

export function lintDeck(parsedDeck, options = {}) {
  const rawMinutes = options?.sessionMinutes ?? DEFAULT_SESSION_MINUTES;
  const sessionMinutes = Number(rawMinutes);
  const sessionLimits = SESSION_SLIDE_LIMITS[sessionMinutes];
  if (!Number.isInteger(sessionMinutes) || !sessionLimits) {
    throw new Error(
      `Unsupported sessionMinutes "${String(rawMinutes)}" — expected 45 or 90.`
    );
  }
  const { targetMax, hardCap } = sessionLimits;
  const strict = Boolean(options?.strict);

  const slides = parsedDeck.slides || [];
  const errors = [];
  const warnings = [];

  const addError = (slideNumber, rule, message) => {
    errors.push({ slideNumber, rule, severity: 'error', message });
  };
  const addWarning = (slideNumber, rule, message) => {
    warnings.push({ slideNumber, rule, severity: 'warning', message });
  };

  if (slides.length === 0) {
    addError(null, 'deck-empty', 'Deck contains 0 slides.');
    return buildReport(parsedDeck, {}, errors, warnings, sessionMinutes);
  }

  // Deck-level structural checks
  if (
    parsedDeck.totalSlidesDeclared !== null &&
    parsedDeck.totalSlidesDeclared !== slides.length
  ) {
    addError(
      null,
      'total-slides',
      `Declared totalSlides (${parsedDeck.totalSlidesDeclared}) does not match actual slide count (${slides.length}).`
    );
  }

  const seenNumbers = new Set();
  const isMarkdownInput = String(parsedDeck.formatLabel || '').startsWith('Markdown');
  const metrics = {
    slideTypes: { label: 'Slide types (§9 canonical)', passed: 0, total: 0, status: 'PASS' },
    visualKinds: { label: 'Visual kinds (11 canonical)', passed: 0, total: 0, status: 'PASS' },
    visualSpec: { label: 'Structured visualSpec / mermaidExport', passed: 0, total: 0, status: 'PASS' },
    visualRatio: { label: 'Academic visual ratio (≥40%)', passed: 0, total: 0, status: 'N/A' },
    checkPrevOrder: { label: 'Check-previous order (Essay→MCQ)', passed: 0, total: 0, status: 'N/A' },
    sources: { label: 'Sources present (non-title/divider)', passed: 0, total: 0, status: 'PASS' },
    altText: { label: 'Visual altText present', passed: 0, total: 0, status: 'PASS' },
    safeMargin: { label: 'Safe margin (marginPx = 30)', passed: 0, total: 0, status: 'PASS' },
    bulletCount: { label: 'Bullet count (2–5 visual; 3–6 text; 0–6 L1)', passed: 0, total: 0, status: 'PASS' },
    bulletWords: { label: 'Bullet length (≤20 words)', passed: 0, total: 0, status: 'PASS' },
    speakerNotes: { label: 'Speaker notes (non-empty; ≥60w)', passed: 0, total: 0, status: 'PASS' },
    coveredKUs: { label: 'Covered KUs (core content)', passed: 0, total: 0, status: 'PASS' },
    sessionSlideCap: {
      label: `Session slide cap (≤${targetMax}; cap ≤${hardCap})`,
      passed: 0,
      total: 0,
      status: 'N/A',
    },
    distinctRenderDescription: {
      label: 'Distinct visual renderDescription',
      passed: 0,
      total: 0,
      status: 'PASS',
    },
    noSlideMetaTalk: {
      label: 'No slide meta-talk (student-facing)',
      passed: 0,
      total: 0,
      status: 'PASS',
    },
    pedagogicalRichness: {
      label: 'Pedagogical richness (callouts/captions/layout)',
      passed: 0,
      total: 0,
      status: 'N/A',
    },
  };

  // Validate deck-level defaultStyle.layout.marginPx when present so omitting per-slide style never bypasses Gate #7
  const defaultMarginPx = parsedDeck.defaultStyle?.layout?.marginPx;
  if (defaultMarginPx !== undefined && defaultMarginPx !== null && defaultMarginPx !== 30) {
    addError(
      null,
      'safe-margin',
      `defaultStyle.layout.marginPx is ${defaultMarginPx}px — must be 30px.`
    );
    metrics.safeMargin.status = 'FAIL';
  }

  // Group slides by session to verify Essay -> MCQ order and session slide cap
  const sessionSlides = new Map();
  let academicVisualCount = 0;
  const renderCopyPasteViolations = [];

  for (let idx = 0; idx < slides.length; idx++) {
    const slide = slides[idx];
    const num =
      typeof slide?.slideNumber === 'number' && Number.isInteger(slide.slideNumber)
        ? slide.slideNumber
        : idx + 1;

    if (typeof slide?.slideNumber !== 'number' || !Number.isInteger(slide.slideNumber) || slide.slideNumber < 1) {
      addError(num, 'slide-number', `Missing or invalid slideNumber at index ${idx}.`);
    } else if (seenNumbers.has(slide.slideNumber)) {
      addError(num, 'slide-number', `Duplicate slideNumber ${slide.slideNumber}.`);
    } else {
      seenNumbers.add(slide.slideNumber);
    }

    const type = typeof slide?.type === 'string' ? slide.type.trim() : '';

    // 1. Slide type check
    metrics.slideTypes.total++;
    if (CANONICAL_SLIDE_TYPES.has(type)) {
      metrics.slideTypes.passed++;
    } else if (LEGACY_SLIDE_TYPES.has(type)) {
      addWarning(
        num,
        'slide-type-legacy',
        `Legacy slide type "${type}" — prefer a canonical §9 type (e.g., concept, workflow, conclusion_guidance).`
      );
      if (metrics.slideTypes.status === 'PASS') metrics.slideTypes.status = 'WARN';
    } else {
      addError(
        num,
        'slide-type',
        `Invalid slide type "${type || '(missing)'}" — must be one of the 25 canonical §9 types.`
      );
      metrics.slideTypes.status = 'FAIL';
    }

    // Track session membership for Check-Previous ordering
    const sessionKey = isMeaningful(slide?.session)
      ? String(slide.session).trim()
      : '__default__';
    if (!sessionSlides.has(sessionKey)) sessionSlides.set(sessionKey, []);
    sessionSlides.get(sessionKey).push({ num, type });

    // 2. Visual checks (kind, altText, structured visualSpec, academic ratio, distinct renderDescription)
    const visual = slide?.visual;
    if (visual && typeof visual === 'object') {
      const kind = typeof visual.kind === 'string' ? visual.kind.trim() : '';
      metrics.visualKinds.total++;
      if (CANONICAL_VISUAL_KINDS.has(kind)) {
        metrics.visualKinds.passed++;
        if (ACADEMIC_VISUAL_KINDS.has(kind)) {
          academicVisualCount++;
        }
      } else {
        addError(
          num,
          'visual-kind',
          `Invalid visual.kind "${kind || '(missing)'}" — must be one of the 11 canonical kinds.`
        );
        metrics.visualKinds.status = 'FAIL';
      }

      // Structured JSON visuals should include populated visualSpec data or mermaidExport.code
      if (!isMarkdownInput && STRUCTURED_VISUAL_KINDS.has(kind)) {
        metrics.visualSpec.total++;
        if (hasPopulatedVisualSpec(visual)) {
          metrics.visualSpec.passed++;
        } else {
          addWarning(
            num,
            'visual-spec',
            `Structured visual ("${kind}") is missing populated visualSpec data and mermaidExport.code.`
          );
          if (metrics.visualSpec.status === 'PASS') metrics.visualSpec.status = 'WARN';
        }
      }

      // altText required whenever visual is present
      metrics.altText.total++;
      if (isMeaningful(visual.altText)) {
        metrics.altText.passed++;
      } else {
        addError(
          num,
          'visual-alt-text',
          `Missing or empty visual.altText (required whenever visual is present).`
        );
        metrics.altText.status = 'FAIL';
      }

      const isNonVisualKind = NON_VISUAL_KINDS.has(kind.toLowerCase());

      // Gate 14: distinctRenderDescription (anti-copy-paste visual specs; exempt non-visual 'text'/'none')
      if (!isNonVisualKind) {
        const normRender = normalizeCompareText(visual.renderDescription);
        const normDesc = normalizeCompareText(visual.description);
        const normAlt = normalizeCompareText(visual.altText);

        if (normRender.length > 0) {
          metrics.distinctRenderDescription.total++;
          const duplicatedFields = [];
          if (normDesc.length > 0 && normRender === normDesc) {
            duplicatedFields.push('visual.description');
          }
          if (normAlt.length > 0 && normRender === normAlt) {
            duplicatedFields.push('visual.altText');
          }
          if (duplicatedFields.length > 0) {
            renderCopyPasteViolations.push({
              slideNumber: num,
              message: `visual.renderDescription is verbatim identical to ${duplicatedFields.join(' and ')} — write concrete visual layout/node/axis instructions instead of copy-pasting prose.`,
            });
          } else {
            metrics.distinctRenderDescription.passed++;
          }
        } else if (!isMarkdownInput && normDesc.length > 0 && normAlt.length > 0) {
          metrics.distinctRenderDescription.total++;
          if (normDesc === normAlt) {
            renderCopyPasteViolations.push({
              slideNumber: num,
              message: `visual.description is verbatim identical to visual.altText (and visual.renderDescription is omitted) — write distinct description, altText, and renderDescription.`,
            });
          } else {
            metrics.distinctRenderDescription.passed++;
          }
        }
      }
    }

    // 3. Sources check (required on all slides except title and session_divider)
    if (!SOURCES_EXEMPT_TYPES.has(type)) {
      metrics.sources.total++;
      const srcs = Array.isArray(slide?.sources)
        ? slide.sources.filter(isMeaningful)
        : [];
      if (srcs.length > 0) {
        metrics.sources.passed++;
      } else {
        addError(
          num,
          'sources',
          `Missing or empty sources (required on all slides except title and session_divider).`
        );
        metrics.sources.status = 'FAIL';
      }
    }

    // 4. Safe margin check (resolve per-slide override or deck-level defaultStyle.layout.marginPx)
    const slideMarginPx = slide?.style?.layout?.marginPx;
    const marginPx = slideMarginPx ?? defaultMarginPx;
    if (marginPx !== undefined && marginPx !== null) {
      metrics.safeMargin.total++;
      if (marginPx === 30) {
        metrics.safeMargin.passed++;
      } else {
        metrics.safeMargin.status = 'FAIL';
        if (slideMarginPx !== undefined && slideMarginPx !== null) {
          addError(
            num,
            'safe-margin',
            `style.layout.marginPx is ${slideMarginPx}px — must be 30px.`
          );
        }
      }
    }

    // 5. Bullets count & word count (2–5 visual-heavy; 3–6 text-led core/closing; 0–6 Level 1; ≤10 max)
    const bullets = Array.isArray(slide?.bulletsOnSlide)
      ? slide.bulletsOnSlide.filter((b) => typeof b === 'string' && b.trim().length > 0)
      : [];
    const visualKind = typeof visual?.kind === 'string' ? visual.kind.trim() : '';
    const isLevel1 = LEVEL1_SLIDE_TYPES.has(type);
    const isVisualHeavy =
      !isLevel1 &&
      (VISUAL_HEAVY_SLIDE_TYPES.has(type) ||
        (Boolean(visualKind) && ACADEMIC_VISUAL_KINDS.has(visualKind)));

    metrics.bulletCount.total++;
    if (bullets.length > 10) {
      addError(
        num,
        'bullet-count',
        `Slide has ${bullets.length} bullets (>10 max allowed).`
      );
      metrics.bulletCount.status = 'FAIL';
    } else if (isVisualHeavy) {
      if (bullets.length < 2) {
        addWarning(
          num,
          'bullet-count',
          `Visual-heavy slide ("${type}") has only ${bullets.length} bullet(s) (target 2–5).`
        );
        if (metrics.bulletCount.status === 'PASS') metrics.bulletCount.status = 'WARN';
      } else if (bullets.length > 5) {
        addWarning(
          num,
          'bullet-count',
          `Visual-heavy slide ("${type}") has ${bullets.length} bullets (target 2–5; trim to keep visual dominant).`
        );
        if (metrics.bulletCount.status === 'PASS') metrics.bulletCount.status = 'WARN';
      } else {
        metrics.bulletCount.passed++;
      }
    } else if (isLevel1) {
      if (bullets.length > 6) {
        addWarning(
          num,
          'bullet-count',
          `Level 1 slide ("${type}") has ${bullets.length} bullets (target 0–6; >6 should be trimmed or split).`
        );
        if (metrics.bulletCount.status === 'PASS') metrics.bulletCount.status = 'WARN';
      } else {
        metrics.bulletCount.passed++;
      }
    } else if (bullets.length > 6) {
      addWarning(
        num,
        'bullet-count',
        `Content/closing slide ("${type}") has ${bullets.length} bullets (target 3–6; >6 should be trimmed or split).`
      );
      if (metrics.bulletCount.status === 'PASS') metrics.bulletCount.status = 'WARN';
    } else if (bullets.length < 3) {
      addWarning(
        num,
        'bullet-count',
        `Content/closing slide ("${type}") has only ${bullets.length} bullet(s) (target 3–6; 2–5 visual-heavy; 0–6 Level 1).`
      );
      if (metrics.bulletCount.status === 'PASS') metrics.bulletCount.status = 'WARN';
    } else {
      metrics.bulletCount.passed++;
    }

    for (let bIdx = 0; bIdx < bullets.length; bIdx++) {
      const wc = countWords(bullets[bIdx]);
      metrics.bulletWords.total++;
      if (wc > 20) {
        addWarning(
          num,
          'bullet-length',
          `Bullet #${bIdx + 1} has ${wc} words (target 10–16, warn >20).`
        );
        if (metrics.bulletWords.status === 'PASS') metrics.bulletWords.status = 'WARN';
      } else {
        metrics.bulletWords.passed++;
      }
    }

    // 6. Speaker notes (error if empty, warn if <60 words)
    metrics.speakerNotes.total++;
    const notesText = typeof slide?.speakerNotes === 'string' ? slide.speakerNotes.trim() : '';
    const notesWords = countWords(notesText);
    if (!isMeaningful(notesText) || notesWords === 0) {
      addError(num, 'speaker-notes', 'Missing or empty speakerNotes (target 80–120 words).');
      metrics.speakerNotes.status = 'FAIL';
    } else if (notesWords < 60) {
      addWarning(
        num,
        'speaker-notes',
        `speakerNotes is too short (${notesWords} words; target 80–120, warn <60).`
      );
      if (metrics.speakerNotes.status === 'PASS') metrics.speakerNotes.status = 'WARN';
    } else {
      metrics.speakerNotes.passed++;
    }

    // 7. coveredKUs on core content slides
    if (CORE_CONTENT_SLIDE_TYPES.has(type)) {
      metrics.coveredKUs.total++;
      const kus = Array.isArray(slide?.coveredKUs)
        ? slide.coveredKUs.filter(isMeaningful)
        : [];
      if (kus.length > 0) {
        metrics.coveredKUs.passed++;
      } else {
        addWarning(
          num,
          'covered-kus',
          `Core content slide ("${type}") is missing coveredKUs.`
        );
        if (metrics.coveredKUs.status === 'PASS') metrics.coveredKUs.status = 'WARN';
      }
    }

    // Gate 15: noSlideMetaTalk (scan student-facing slide text only; never speakerNotes)
    metrics.noSlideMetaTalk.total++;
    const metaTalkHits = findSlideMetaTalk(slide);
    if (metaTalkHits.length === 0) {
      metrics.noSlideMetaTalk.passed++;
    } else {
      metrics.noSlideMetaTalk.status = 'FAIL';
      for (const hit of metaTalkHits) {
        const preview = hit.text.length > 90 ? `${hit.text.slice(0, 87)}...` : hit.text;
        addError(
          num,
          'slide-meta-talk',
          `Student-facing field ${hit.field} contains AI/pipeline meta-talk ("${hit.matched}"): "${preview}" — move source/syllabus disclaimers to speakerNotes.`
        );
      }
    }
  }

  // Finalize Gate 14 (distinctRenderDescription): error when >=2 slides copy-paste OR --strict; warning for isolated 1-slide copy-paste in default mode
  if (renderCopyPasteViolations.length > 0) {
    const escalateToError = strict || renderCopyPasteViolations.length >= 2;
    for (const v of renderCopyPasteViolations) {
      if (escalateToError) {
        addError(v.slideNumber, 'distinct-render-description', v.message);
      } else {
        addWarning(v.slideNumber, 'distinct-render-description', v.message);
      }
    }
    metrics.distinctRenderDescription.status = escalateToError ? 'FAIL' : 'WARN';
  }

  // 7b. Full-deck slideNumber contiguity & sequence gap check (e.g., [1, 2, 5])
  if (parsedDeck.isFullDeck && seenNumbers.size > 0) {
    const sortedNums = [...seenNumbers].sort((a, b) => a - b);
    const missing = [];
    let expected = 1;
    for (const sn of sortedNums) {
      while (expected < sn && missing.length < 10) {
        missing.push(expected);
        expected++;
      }
      if (expected < sn) {
        missing.push(`...${sn - 1}`);
        expected = sn;
      }
      if (sn === expected) {
        expected++;
      }
    }
    while (expected <= slides.length && missing.length < 10) {
      missing.push(expected);
      expected++;
    }
    if (missing.length > 0) {
      addError(
        null,
        'slide-number-gap',
        `Full deck has non-contiguous slideNumber sequence (missing: ${missing.join(', ')}).`
      );
    } else {
      for (let i = 0; i < slides.length; i++) {
        const sn = slides[i]?.slideNumber;
        if (typeof sn === 'number' && Number.isInteger(sn) && sn !== i + 1) {
          addError(
            sn,
            'slide-number-gap',
            `Full deck slideNumber out of sequence at position ${i + 1} (expected ${i + 1}, got ${sn}).`
          );
          break;
        }
      }
    }
  }

  // 8. Check-previous order per session: ALL check_previous_essay BEFORE first check_previous_mcq
  for (const [sessionName, items] of sessionSlides.entries()) {
    const essays = items.filter((s) => s.type === 'check_previous_essay');
    const mcqs = items.filter((s) => s.type === 'check_previous_mcq');
    if (essays.length > 0 && mcqs.length > 0) {
      metrics.checkPrevOrder.total++;
      const firstMcqIdx = items.findIndex((s) => s.type === 'check_previous_mcq');
      let lastEssayIdx = -1;
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].type === 'check_previous_essay') {
          lastEssayIdx = i;
          break;
        }
      }
      if (lastEssayIdx > firstMcqIdx) {
        const mcqSlide = items[firstMcqIdx].num;
        const essaySlide = items[lastEssayIdx].num;
        const sessionLabel = sessionName === '__default__' ? 'default session' : `"${sessionName}"`;
        addError(
          essaySlide,
          'check-previous-order',
          `check_previous_essay (Slide ${essaySlide}) appears after check_previous_mcq (Slide ${mcqSlide}) in ${sessionLabel} — all Essay slides must precede MCQ.`
        );
        metrics.checkPrevOrder.status = 'FAIL';
      } else {
        metrics.checkPrevOrder.passed++;
        if (metrics.checkPrevOrder.status === 'N/A') metrics.checkPrevOrder.status = 'PASS';
      }
    }
  }

  // 9. Academic visual ratio >= 40% for decks with >= 5 slides
  if (slides.length >= 5) {
    metrics.visualRatio.passed = academicVisualCount;
    metrics.visualRatio.total = slides.length;
    const ratio = academicVisualCount / slides.length;
    if (ratio >= 0.4) {
      metrics.visualRatio.status = 'PASS';
    } else {
      const pct = (ratio * 100).toFixed(1);
      addError(
        null,
        'visual-ratio',
        `Academic visual ratio is ${academicVisualCount}/${slides.length} (${pct}%) — minimum required is 40% for decks ≥5 slides.`
      );
      metrics.visualRatio.status = 'FAIL';
    }
  }

  // 10. Session slide cap (Metric #13):
  // Default 45-min session: target <=15 (warn >15 && <=18), hard cap <=18 (error >18).
  // With --session-minutes 90: target <=30 (warn >30 && <=35), hard cap <=35 (error >35).
  // For unlabeled decks (single "__default__" bucket), check total count ONLY when > hardCap.
  for (const [sessionName, items] of sessionSlides.entries()) {
    const isDefaultBucket = sessionName === '__default__';
    const count = items.length;
    if (isDefaultBucket && count <= hardCap) {
      continue;
    }

    metrics.sessionSlideCap.total++;
    const sessionLabel = isDefaultBucket
      ? 'Unlabeled deck (default session)'
      : `Session "${sessionName}"`;
    if (count > hardCap) {
      addError(
        null,
        'session-slide-cap',
        `${sessionLabel} has ${count} slides — exceeds hard cap of ${hardCap} for a ${sessionMinutes}-min session (target ≤${targetMax}).`
      );
      metrics.sessionSlideCap.status = 'FAIL';
    } else if (count > targetMax) {
      addWarning(
        null,
        'session-slide-cap',
        `${sessionLabel} has ${count} slides — exceeds target ≤${targetMax} for a ${sessionMinutes}-min session (hard cap ≤${hardCap}).`
      );
      if (metrics.sessionSlideCap.status !== 'FAIL') {
        metrics.sessionSlideCap.status = 'WARN';
      }
    } else {
      metrics.sessionSlideCap.passed++;
      if (metrics.sessionSlideCap.status === 'N/A') {
        metrics.sessionSlideCap.status = 'PASS';
      }
    }
  }

  // 11. Gate 16 — Pedagogical richness (Callouts, Captions & Anti-Monotony) on multi-slide JSON decks (≥6 slides)
  if (!isMarkdownInput && slides.length >= 6) {
    const reportRichnessIssue = (rule, message) => {
      if (strict) {
        addError(null, rule, message);
        metrics.pedagogicalRichness.status = 'FAIL';
      } else {
        addWarning(null, rule, message);
        if (metrics.pedagogicalRichness.status !== 'FAIL') {
          metrics.pedagogicalRichness.status = 'WARN';
        }
      }
    };

    // 16a. Callout boxes: apply only when (isFullDeck && slides.length >= 6) OR batch has >= 4 Core/Closing slides
    const coreClosingSlides = slides.filter((s) => {
      const t = typeof s?.type === 'string' ? s.type.trim() : '';
      return CORE_CONTENT_SLIDE_TYPES.has(t) || CLOSING_SLIDE_TYPES.has(t);
    });
    if ((parsedDeck.isFullDeck && slides.length >= 6) || coreClosingSlides.length >= 4) {
      metrics.pedagogicalRichness.total++;
      const calloutCount = slides.filter(hasNonEmptyCalloutBox).length;
      const requiredCallouts = Math.max(2, Math.ceil(coreClosingSlides.length * 0.25));
      if (calloutCount >= requiredCallouts) {
        metrics.pedagogicalRichness.passed++;
        if (metrics.pedagogicalRichness.status === 'N/A') {
          metrics.pedagogicalRichness.status = 'PASS';
        }
      } else {
        reportRichnessIssue(
          'pedagogical-callouts',
          `Deck has only ${calloutCount}/${slides.length} slide(s) with definitionBox or rememberBox across ${coreClosingSlides.length} core/closing slide(s) — require at least ${requiredCallouts} callout box(es) (max(2, ceil(25% of core/closing))).`
        );
      }
    }

    // 16b. Visual captions: require >= 50% of slides with visuals (excluding non-visual 'text'/'none') to have non-empty visual.caption
    // (exempt legacy v4/v5 compat fixtures marked with visualSpec._purpose: "documentation-only" and no defaultStyle)
    const slidesWithVisual = slides.filter((s) => {
      if (!s?.visual || typeof s.visual !== 'object') return false;
      const k = typeof s.visual.kind === 'string' ? s.visual.kind.trim().toLowerCase() : '';
      return !NON_VISUAL_KINDS.has(k);
    });
    const isLegacyV4CompatDeck =
      !parsedDeck.defaultStyle &&
      slidesWithVisual.length > 0 &&
      slidesWithVisual.every(
        (s) =>
          typeof s?.visual?.visualSpec?._purpose === 'string' &&
          /documentation[- ]only/i.test(s.visual.visualSpec._purpose)
      );

    if (slidesWithVisual.length > 0 && !isLegacyV4CompatDeck) {
      metrics.pedagogicalRichness.total++;
      const captionedCount = slidesWithVisual.filter((s) =>
        isMeaningful(s?.visual?.caption)
      ).length;
      const captionRatio = captionedCount / slidesWithVisual.length;
      if (captionRatio >= 0.5) {
        metrics.pedagogicalRichness.passed++;
        if (metrics.pedagogicalRichness.status === 'N/A') {
          metrics.pedagogicalRichness.status = 'PASS';
        }
      } else {
        const pct = (captionRatio * 100).toFixed(1);
        reportRichnessIssue(
          'visual-captions',
          `Only ${captionedCount}/${slidesWithVisual.length} (${pct}%) slides with visuals have a non-empty visual.caption — minimum required is 50% on decks ≥6 slides.`
        );
      }
    }

    // 16c. Layout variety: on full decks (>= 8 slides), flag monotony when >= 80% of content slides share identical (visualPercent, bulletCount)
    if (parsedDeck.isFullDeck && slides.length >= 8) {
      const contentSlides = slides.filter((s) => {
        const t = typeof s?.type === 'string' ? s.type.trim() : '';
        return !STRUCTURAL_SLIDE_TYPES.has(t);
      });

      if (contentSlides.length >= 4) {
        const pairCounts = new Map();
        for (const s of contentSlides) {
          const vpRaw = resolveSlideVisualPercent(s, parsedDeck.defaultStyle);
          const vp = vpRaw === null ? 'default' : vpRaw;
          const bCount = Array.isArray(s?.bulletsOnSlide)
            ? s.bulletsOnSlide.filter((b) => typeof b === 'string' && b.trim().length > 0).length
            : 0;
          const key = `${vp}|${bCount}`;
          pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
        }

        metrics.pedagogicalRichness.total++;
        let maxPairKey = '';
        let maxPairCount = 0;
        for (const [k, c] of pairCounts.entries()) {
          if (c > maxPairCount) {
            maxPairCount = c;
            maxPairKey = k;
          }
        }
        const monotonyRatio = maxPairCount / contentSlides.length;
        if (monotonyRatio >= 0.8) {
          const [vpStr, bStr] = maxPairKey.split('|');
          const pct = (monotonyRatio * 100).toFixed(1);
          reportRichnessIssue(
            'layout-monotony',
            `${maxPairCount}/${contentSlides.length} (${pct}%) content slides repeat the identical layout (visualPercent=${vpStr}, bullets=${bStr}) — vary bullet counts and visual proportions across slide types (<80% identical).`
          );
        } else {
          metrics.pedagogicalRichness.passed++;
          if (metrics.pedagogicalRichness.status === 'N/A') {
            metrics.pedagogicalRichness.status = 'PASS';
          }
        }
      }
    }
  }

  // Mark empty applicable metrics as N/A
  for (const key of [
    'visualKinds',
    'visualSpec',
    'altText',
    'safeMargin',
    'bulletWords',
    'coveredKUs',
    'sources',
    'distinctRenderDescription',
  ]) {
    if (metrics[key].total === 0) {
      metrics[key].status = 'N/A';
    }
  }

  return buildReport(parsedDeck, metrics, errors, warnings, sessionMinutes);
}

function buildReport(parsedDeck, metrics, errors, warnings, sessionMinutes = DEFAULT_SESSION_MINUTES) {
  const formattedMetrics = {};
  for (const [key, m] of Object.entries(metrics)) {
    const percent = m.total > 0 ? Number(((m.passed / m.total) * 100).toFixed(1)) : null;
    formattedMetrics[key] = {
      label: m.label,
      passed: m.passed,
      total: m.total,
      percent,
      status: m.status,
    };
  }

  return {
    version: LINTER_VERSION,
    format: parsedDeck.formatLabel,
    deckName: parsedDeck.deckName,
    slideCount: (parsedDeck.slides || []).length,
    sessionMinutes,
    errorCount: errors.length,
    warningCount: warnings.length,
    metrics: formattedMetrics,
    errors,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Formatting Output
// ---------------------------------------------------------------------------

export function formatTextReport(filePath, report, strict) {
  const lines = [];
  const passed = report.errorCount === 0 && (!strict || report.warningCount === 0);
  const sessionMinutes = report.sessionMinutes ?? DEFAULT_SESSION_MINUTES;

  lines.push(`GEM Output Linter ${LINTER_VERSION}`);
  lines.push(`File:   ${filePath}`);
  lines.push(
    `Format: ${report.format} | Slides: ${report.slideCount} | Session: ${sessionMinutes}m | Mode: ${strict ? 'strict' : 'default'}`
  );
  lines.push('');

  // Compliance summary table
  const colMetric = 49;
  const colScore = 12;
  const colPct = 8;
  const colStatus = 8;
  const sep = `${'-'.repeat(colMetric)}+-${'-'.repeat(colScore)}+-${'-'.repeat(colPct)}+-${'-'.repeat(colStatus)}`;

  lines.push(
    `${'Metric'.padEnd(colMetric)}| ${'Pass/Total'.padEnd(colScore)}| ${'Rate'.padEnd(colPct)}| ${'Status'.padEnd(colStatus)}`
  );
  lines.push(sep);

  for (const m of Object.values(report.metrics)) {
    const scoreStr = m.total > 0 ? `${m.passed}/${m.total}` : '—';
    const pctStr = m.percent !== null ? `${m.percent.toFixed(1)}%` : 'N/A';
    lines.push(
      `${m.label.padEnd(colMetric)}| ${scoreStr.padEnd(colScore)}| ${pctStr.padEnd(colPct)}| ${m.status.padEnd(colStatus)}`
    );
  }

  lines.push('');

  if (report.errors.length > 0) {
    lines.push(`Errors (${report.errors.length}):`);
    for (const e of report.errors) {
      const loc = e.slideNumber !== null ? `Slide ${String(e.slideNumber).padStart(2, '0')}` : 'Deck';
      lines.push(`  [ERROR] [${loc}] (${e.rule}) ${e.message}`);
    }
    lines.push('');
  }

  if (report.warnings.length > 0) {
    lines.push(`Warnings (${report.warnings.length}):`);
    for (const w of report.warnings) {
      const loc = w.slideNumber !== null ? `Slide ${String(w.slideNumber).padStart(2, '0')}` : 'Deck';
      lines.push(`  [WARN ] [${loc}] (${w.rule}) ${w.message}`);
    }
    lines.push('');
  }

  const verdict = passed
    ? `PASS (${report.errorCount} errors, ${report.warningCount} warnings)`
    : `FAIL (${report.errorCount} errors, ${report.warningCount} warnings${strict && report.errorCount === 0 ? ', failed under --strict' : ''})`;
  lines.push(`Result: ${verdict}`);

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// CLI Entrypoint
// ---------------------------------------------------------------------------

function printUsage() {
  console.log(
    [
      'Usage: node scripts/lint-gem-output.mjs <file.json|file.md> [--strict] [--json] [--session-minutes <45|90>]',
      '',
      'Options:',
      '  --strict                   Treat warnings as failures (exit code 1)',
      '  --json                     Output machine-readable JSON report',
      '  --session-minutes <45|90>  Session duration for slide cap (default: 45; 45→≤15/cap ≤18, 90→≤30/cap ≤35)',
      '  -h, --help                 Show this help message',
    ].join('\n')
  );
}

function parseSessionMinutesArg(rawVal) {
  const trimmed = typeof rawVal === 'string' ? rawVal.trim() : '';
  const parsed = Number(trimmed);
  if (!trimmed || !Number.isInteger(parsed) || !(parsed in SESSION_SLIDE_LIMITS)) {
    return null;
  }
  return parsed;
}

function main() {
  const args = process.argv.slice(2);
  let strict = false;
  let jsonOutput = false;
  let sessionMinutes = DEFAULT_SESSION_MINUTES;
  let targetFile = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--strict') {
      strict = true;
    } else if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--session-minutes') {
      const next = args[++i];
      const parsedMinutes = parseSessionMinutesArg(next);
      if (parsedMinutes === null) {
        console.error(`Invalid --session-minutes value "${next ?? ''}" — expected 45 or 90.`);
        printUsage();
        process.exit(1);
      }
      sessionMinutes = parsedMinutes;
    } else if (arg.startsWith('--session-minutes=')) {
      const rawVal = arg.slice('--session-minutes='.length);
      const parsedMinutes = parseSessionMinutesArg(rawVal);
      if (parsedMinutes === null) {
        console.error(`Invalid --session-minutes value "${rawVal}" — expected 45 or 90.`);
        printUsage();
        process.exit(1);
      }
      sessionMinutes = parsedMinutes;
    } else if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else if (arg.startsWith('-')) {
      console.error(`Unknown option: ${arg}`);
      printUsage();
      process.exit(1);
    } else if (!targetFile) {
      targetFile = arg;
    } else {
      console.error(`Unexpected extra argument: ${arg}`);
      printUsage();
      process.exit(1);
    }
  }

  if (!targetFile) {
    printUsage();
    process.exit(1);
  }

  const resolvedPath = resolve(targetFile);
  let rawText;
  try {
    rawText = readFileSync(resolvedPath, 'utf-8');
  } catch (err) {
    const msg = `Cannot read file "${targetFile}": ${err.message}`;
    if (jsonOutput) {
      console.log(JSON.stringify({ file: targetFile, passed: false, parseError: msg }, null, 2));
    } else {
      console.error(`Error: ${msg}`);
    }
    process.exit(1);
  }

  let parsedDeck;
  try {
    const fmt = detectFormat(resolvedPath, rawText);
    parsedDeck = fmt === 'json' ? parseJsonDeck(rawText) : parseMarkdownPrompts(rawText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (jsonOutput) {
      console.log(JSON.stringify({ file: targetFile, passed: false, parseError: msg }, null, 2));
    } else {
      console.error(`Parse Error: ${msg}`);
    }
    process.exit(1);
  }

  const report = lintDeck(parsedDeck, { sessionMinutes, strict });
  const passed = report.errorCount === 0 && (!strict || report.warningCount === 0);

  if (jsonOutput) {
    console.log(
      JSON.stringify(
        {
          file: targetFile,
          strict,
          passed,
          ...report,
        },
        null,
        2
      )
    );
  } else {
    console.log(formatTextReport(targetFile, report, strict));
  }

  process.exit(passed ? 0 : 1);
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);

if (isDirectRun) {
  main();
}

/**
 * HTML Builder - Deterministic offline interactive 16:9 HTML slide deck renderer.
 *
 * Zero external dependencies, zero CDN URLs, strict XSS escaping, SVG sanitization,
 * and SHA-256 Content-Security-Policy suitable for Moodle/Canvas LMS sandboxes.
 */

import { createHash } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname } from 'path';
import type { SlideData, SlideItem, SlideVisual } from '../schema-validator.js';
import type { GeneratorResult } from '../visual/base-generator.js';
import { createTheme, getTheme, parseColor, type ColorPalette } from './themes.js';

export interface HtmlBuilderConfig {
  theme?: string;
  palette?: Partial<ColorPalette>;
  title?: string;
  author?: string;
}

export interface HtmlBuildResult {
  path: string;
  slides: number;
  bytes: number;
}

interface NormalizedTableData {
  title?: string;
  columns: string[];
  rows: string[][];
}

interface NormalizedListData {
  title?: string;
  ordered: boolean;
  items: string[];
}

interface ParsedMcq {
  promptBullets: string[];
  options: Array<{ letter: string; text: string }>;
  correctLetter?: string;
  answerText?: string;
  hintText?: string;
}

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
const MCQ_OPTION_RE = /^\s*([A-D])[.)]\s+(.+)$/;
const CORRECT_LETTER_RE = /(?:đáp\s*án(?:\s+đúng)?\s*[:\-]\s*|^)([A-D])(?:\b|[.)])/i;
const OPENING_OR_DIVIDER_TYPES = new Set(['title', 'session_divider', 'section']);
const VISUAL_PRIMARY_TYPES = new Set(['diagram', 'table', 'comparison', 'workflow']);
const NATIVE_HTML_VISUAL_KINDS = new Set(['table', 'comparison', 'list']);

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

/**
 * Sanitize SVG markup before embedding as a base64 image (defense-in-depth).
 * Removes `<script>` blocks, inline event handlers (`on*`), dangerous URI schemes
 * (`javascript:`, `vbscript:`, `data:text/html`), dangerous embedded elements,
 * and script-bearing `<foreignObject>` blocks.
 */
export function sanitizeSvg(rawSvg: string): string {
  let svg = String(rawSvg ?? '');

  // Run fixed-point loop (up to 5 passes) to neutralize nested reconstruction payloads
  for (let pass = 0; pass < 5; pass++) {
    const prev = svg;

    // 1. Strip script-bearing or handler-bearing <foreignObject> blocks completely
    svg = svg.replace(
      /<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi,
      (match) => {
        if (
          /<script\b|\bon[a-z]+\s*=|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|<iframe\b|<object\b|<embed\b/i.test(
            match
          )
        ) {
          return '';
        }
        return match;
      }
    );
    svg = svg.replace(/<foreignObject\b[^>]*>/gi, (tag) => {
      if (/\bon[a-z]+\s*=|javascript\s*:|vbscript\s*:/i.test(tag)) {
        return '';
      }
      return tag;
    });

    // 2. Strip <script>...</script> and unclosed/self-closing <script> tags
    svg = svg.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
    svg = svg.replace(/<script\b[^>]*\/?>/gi, '');

    // 3. Strip active embedded document elements
    svg = svg.replace(/<(iframe|object|embed|applet)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
    svg = svg.replace(/<(iframe|object|embed|applet)\b[^>]*\/?>/gi, '');

    // 4. Strip <animate> / <set> elements targeting href or event handlers
    svg = svg.replace(
      /<(?:animate|set)\b[^>]*\battributeName\s*=\s*(?:"[^"]*(?:href|on[a-z]+)[^"]*"|'[^']*(?:href|on[a-z]+)[^']*'|[^\s>]*(?:href|on[a-z]+)[^\s>]*)[^>]*\/?>/gi,
      ''
    );

    // 5. Strip inline event handler attributes (onclick=, onload=, onerror=, ...)
    svg = svg.replace(
      /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      ''
    );

    // 6. Strip href/xlink:href/src/action attributes carrying dangerous or external URIs
    svg = svg.replace(
      /\s+(?:xlink:)?(?:href|src|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (full, dVal: string | undefined, sVal: string | undefined, uVal: string | undefined) => {
        const val = (dVal ?? sVal ?? uVal ?? '').replace(/[\u0000-\u0020]+/g, '');
        if (/^(?:javascript|vbscript|data\s*:\s*text\/html|https?):/i.test(val)) {
          return '';
        }
        return full;
      }
    );

    // 7. Strip any residual javascript:/vbscript: URIs (e.g., inside style="background:url(...)")
    svg = svg.replace(/(?:javascript|vbscript)\s*:/gi, 'blocked:');

    if (svg === prev) break;
  }

  return svg;
}

function extractValidPalette(raw: unknown): Partial<ColorPalette> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: Partial<ColorPalette> = {};
  const keys: Array<keyof ColorPalette> = ['primary', 'secondary', 'accent', 'text', 'background'];

  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
      out[key] = parseColor(val.trim());
    }
  }
  return out;
}

function isDarkHex(hex: string): boolean {
  const clean = parseColor(hex);
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.42;
}

function buildPaletteCssVars(palette: ColorPalette): string {
  const dark = isDarkHex(palette.background);
  const primaryIsDark = isDarkHex(palette.primary);
  const headerText = primaryIsDark ? '#FFFFFF' : '#111827';

  if (dark) {
    return [
      `--bg:#${palette.background}`,
      `--text:#${palette.text}`,
      `--primary:#${palette.primary}`,
      `--secondary:#${palette.secondary}`,
      `--accent:#${palette.accent}`,
      `--surface:rgba(255,255,255,0.06)`,
      `--surface-alt:rgba(255,255,255,0.10)`,
      `--border:rgba(255,255,255,0.18)`,
      `--muted:#94A3B8`,
      `--def-bg:rgba(59,130,246,0.16)`,
      `--def-border:rgba(147,197,253,0.38)`,
      `--def-accent:#60A5FA`,
      `--def-label:#93C5FD`,
      `--rem-bg:rgba(245,158,11,0.16)`,
      `--rem-border:rgba(251,191,36,0.42)`,
      `--rem-accent:#FBBF24`,
      `--rem-label:#FCD34D`,
      `--table-header-bg:#${palette.primary}`,
      `--table-header-text:${headerText}`,
      `--table-stripe:rgba(255,255,255,0.04)`,
      `--table-hover:rgba(255,255,255,0.09)`,
      `--badge-bg:rgba(245,158,11,0.22)`,
      `--badge-text:#FCD34D`,
      `--badge-border:#F59E0B`,
      `--mcq-bg:rgba(255,255,255,0.05)`,
      `--mcq-hover:rgba(96,165,250,0.18)`,
      `--mcq-selected-bg:rgba(59,130,246,0.26)`,
      `--mcq-selected-border:#60A5FA`,
      `--mcq-correct-bg:rgba(16,185,129,0.24)`,
      `--mcq-correct-border:#34D399`,
      `--mcq-wrong-bg:rgba(239,68,68,0.22)`,
      `--mcq-wrong-border:#F87171`,
    ].join(';');
  }

  return [
    `--bg:#${palette.background}`,
    `--text:#${palette.text}`,
    `--primary:#${palette.primary}`,
    `--secondary:#${palette.secondary}`,
    `--accent:#${palette.accent}`,
    `--surface:#F8FAFC`,
    `--surface-alt:#F1F5F9`,
    `--border:#CBD5E1`,
    `--muted:#64748B`,
    `--def-bg:#EDF4F8`,
    `--def-border:#CBD5E1`,
    `--def-accent:#${palette.primary}`,
    `--def-label:#${palette.primary}`,
    `--rem-bg:#FEF9E7`,
    `--rem-border:#FDE68A`,
    `--rem-accent:#D97706`,
    `--rem-label:#92400E`,
    `--table-header-bg:#${palette.primary}`,
    `--table-header-text:${headerText}`,
    `--table-stripe:#F8FAFC`,
    `--table-hover:#EEF6FB`,
    `--badge-bg:#FEF3C7`,
    `--badge-text:#92400E`,
    `--badge-border:#F59E0B`,
    `--mcq-bg:#F8FAFC`,
    `--mcq-hover:#EDF4F8`,
    `--mcq-selected-bg:#E0F2FE`,
    `--mcq-selected-border:#${palette.primary}`,
    `--mcq-correct-bg:#DCFCE7`,
    `--mcq-correct-border:#16A34A`,
    `--mcq-wrong-bg:#FEE2E2`,
    `--mcq-wrong-border:#DC2626`,
  ].join(';');
}

function formatCellValue(value: unknown): string {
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
    if (typeof obj.name === 'string') return obj.name;
    if (typeof obj.text === 'string') return obj.text;
    return JSON.stringify(value);
  }
  return String(value);
}

function extractTableVisualData(visual: SlideVisual): NormalizedTableData | null {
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

function extractComparisonVisualData(visual: SlideVisual): NormalizedTableData | null {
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

function extractListVisualData(visual: SlideVisual): NormalizedListData | null {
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

function parseMcqFromSlide(slide: SlideItem, bullets: string[]): ParsedMcq | null {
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
  let hintText: string | undefined;
  let correctLetter: string | undefined;

  if (mc) {
    const rawAnswer = typeof mc.answer === 'string' ? mc.answer.trim() : '';
    const rawQuestion = typeof mc.question === 'string' ? mc.question.trim() : '';
    const rawHint = typeof mc.hint === 'string' ? mc.hint.trim() : '';

    if (rawAnswer) {
      answerText = rawQuestion && rawQuestion !== rawAnswer ? `${rawAnswer} — ${rawQuestion}` : rawAnswer;
    } else if (rawQuestion) {
      answerText = rawQuestion;
    }

    if (rawHint) {
      hintText = rawHint;
    }

    const searchSource = rawAnswer || rawQuestion;
    const letterMatch = searchSource.match(CORRECT_LETTER_RE);
    if (letterMatch) {
      correctLetter = letterMatch[1].toUpperCase();
    }
  }

  return {
    promptBullets,
    options,
    correctLetter,
    answerText,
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
    notesBody.innerHTML = src ? src.innerHTML : '<p class="notes-empty">Không có ghi chú giảng viên cho slide này.</p>';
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
      btn.textContent = revealing ? 'Ẩn đáp án' : 'Hiện đáp án';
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
      if (key === 'o' || key === 'O') { ev.preventDefault(); toggleOverview(false); }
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
    } else if (key === 'o' || key === 'O') {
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
  var hashMatch = (window.location.hash || '').match(/^#slide-(\d+)$/);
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
  height: 4px;
  background: rgba(148, 163, 184, 0.22);
  z-index: 20;
}
.progress-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, var(--primary), var(--accent));
  transition: width 180ms ease;
}
.slide {
  display: none;
  position: absolute;
  inset: 0;
  background: var(--bg);
  color: var(--text);
  padding: clamp(14px, 2.2vw, 30px) clamp(20px, 3vw, 42px) clamp(12px, 1.8vw, 24px);
  flex-direction: column;
  justify-content: space-between;
  gap: clamp(8px, 1.2vh, 16px);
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
  color: var(--secondary);
  letter-spacing: 0.01em;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.breadcrumb-sep {
  opacity: 0.55;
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
  padding: 2px 8px;
  border-radius: 6px;
  font-size: clamp(10px, 0.85vw, 11px);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background: var(--surface-alt);
  color: var(--secondary);
  border: 1px solid var(--border);
}
.slide-title {
  margin: 0;
  font-size: clamp(20px, 2.35vw, 34px);
  line-height: 1.2;
  font-weight: 800;
  color: var(--primary);
  letter-spacing: -0.01em;
  flex-shrink: 0;
}
.slide--hero .slide-main {
  justify-content: center;
  align-items: center;
  text-align: center;
}
.slide--hero .slide-title {
  font-size: clamp(24px, 3vw, 44px);
  text-align: center;
  margin-bottom: 8px;
}
.slide--hero.has-visual .slide-title {
  font-size: clamp(22px, 2.5vw, 36px);
  text-align: left;
}
.slide--hero.has-visual .slide-main {
  text-align: left;
  align-items: stretch;
}
.hero-accent-bar {
  width: 72px;
  height: 5px;
  border-radius: 3px;
  background: var(--primary);
  margin: 0 auto 14px;
}
.slide--hero.has-visual .hero-accent-bar {
  margin: 0 0 12px;
}
.slide-main {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(14px, 2vw, 28px);
  align-items: stretch;
}
.slide-main.layout-split {
  grid-template-columns: minmax(0, 48%) minmax(0, 1fr);
}
.slide-main.layout-visual-primary {
  grid-template-columns: minmax(0, 42%) minmax(0, 1fr);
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
.slide--hero:not(.has-visual) .slide-text-col {
  justify-content: center;
  align-items: center;
  max-width: 86%;
  margin: 0 auto;
}
.hero-subtitles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: clamp(14px, 1.45vw, 22px);
  line-height: 1.45;
  color: var(--secondary);
}
.bullet-list {
  margin: 0;
  padding-left: 1.25em;
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 0.9vh, 12px);
  font-size: clamp(13px, 1.35vw, 20px);
  line-height: 1.42;
}
.bullet-list li {
  color: var(--text);
}
.bullet-list li::marker {
  color: var(--primary);
}
.bullet-list li.sub-bullet {
  margin-left: 1.1em;
  font-size: 0.93em;
  color: var(--secondary);
  list-style-type: circle;
}
.callout-card {
  border-radius: 8px;
  padding: clamp(8px, 1vw, 13px) clamp(10px, 1.2vw, 16px);
  border: 1px solid var(--def-border);
  border-left: 5px solid var(--def-accent);
  background: var(--def-bg);
  font-size: clamp(12px, 1.1vw, 16px);
  line-height: 1.4;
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
  gap: clamp(6px, 0.9vh, 10px);
}
.mcq-prompt {
  margin: 0 0 2px;
  font-size: clamp(13px, 1.35vw, 19px);
  font-weight: 600;
  line-height: 1.4;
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
  padding: 7px 14px;
  border-radius: 7px;
  border: 1px solid var(--primary);
  background: var(--primary);
  color: var(--table-header-text);
  font-family: inherit;
  font-size: clamp(11px, 1.05vw, 14px);
  font-weight: 700;
  cursor: pointer;
}
.mcq-reveal-btn:hover {
  filter: brightness(1.08);
}
.mcq-answer-box {
  padding: 9px 13px;
  border-radius: 8px;
  border: 1.5px solid var(--mcq-correct-border);
  background: var(--mcq-correct-bg);
  color: var(--text);
  font-size: clamp(12px, 1.1vw, 15px);
  line-height: 1.42;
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
  background: var(--surface);
  border: 1px solid var(--border);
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
.visual-title {
  font-size: clamp(12px, 1.15vw, 16px);
  font-weight: 700;
  color: var(--primary);
  margin: 0 0 10px;
}
.native-table-wrap {
  width: 100%;
  overflow: auto;
}
.native-table {
  width: 100%;
  border-collapse: collapse;
  font-size: clamp(11px, 1.08vw, 15px);
  line-height: 1.38;
}
.native-table th,
.native-table td {
  border: 1px solid var(--border);
  padding: clamp(6px, 0.75vw, 10px) clamp(8px, 0.95vw, 13px);
  text-align: left;
  vertical-align: top;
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
.native-list {
  margin: 0;
  padding-left: 1.35em;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: clamp(12px, 1.2vw, 17px);
  line-height: 1.45;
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
.visual-caption {
  margin-top: 8px;
  font-size: clamp(10px, 0.95vw, 13px);
  font-style: italic;
  color: var(--secondary);
  text-align: center;
}
.slide-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 6px;
  border-top: 1px solid var(--border);
  font-size: clamp(9px, 0.85vw, 12px);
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
  color: var(--secondary);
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
    height: 7.5in;
    page-break-after: always;
    break-after: page;
    break-inside: avoid;
    overflow: hidden;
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
    if (config.palette) {
      this.basePalette = createTheme(config.palette, config.theme);
    } else {
      this.basePalette = getTheme(config.theme || 'education');
    }
    this.deckPalette = { ...this.basePalette };
  }

  /**
   * Build the complete self-contained interactive 16:9 HTML deck string.
   */
  async build(
    jsonData: SlideData,
    visualMap: Map<number, GeneratorResult> = new Map()
  ): Promise<string> {
    const rawData = jsonData as unknown as Record<string, unknown>;
    const deckThemeName =
      typeof rawData.theme === 'string' && rawData.theme.trim().length > 0
        ? rawData.theme.trim()
        : undefined;
    const defaultStyleObj =
      rawData.defaultStyle && typeof rawData.defaultStyle === 'object'
        ? (rawData.defaultStyle as Record<string, unknown>)
        : undefined;

    const explicitUserTheme =
      Boolean(this.config.palette) ||
      (typeof this.config.theme === 'string' &&
        this.config.theme.trim().length > 0 &&
        this.config.theme !== 'education');

    // Resolve deck palette: explicit user override > deck colorPalette / defaultStyle / deck theme > default theme
    if (this.config.palette) {
      this.deckPalette = createTheme(this.config.palette, this.config.theme);
    } else if (explicitUserTheme) {
      this.deckPalette = getTheme(this.config.theme!);
    } else {
      const startPalette = deckThemeName ? getTheme(deckThemeName) : { ...this.basePalette };
      this.deckPalette = {
        ...startPalette,
        ...extractValidPalette(defaultStyleObj?.colorPalette),
        ...extractValidPalette(jsonData.colorPalette),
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
      const slideHtml = await this.renderSlide(slide, idx, slides.length, slidePalette, visualMap);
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
      <span id="slide-counter" class="tb-counter">1 / ${slides.length}</span>
      <button id="btn-next" class="tb-btn" type="button" title="Slide sau (→ / Space)">▶</button>
      <span class="tb-sep" aria-hidden="true"></span>
      <button id="btn-notes" class="tb-btn" type="button" aria-expanded="false" title="Ghi chú giảng viên (N / P)">Ghi chú (N)</button>
      <button id="btn-overview" class="tb-btn" type="button" aria-expanded="false" title="Tổng quan slide (O)">Tổng quan (O)</button>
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

    if (Array.isArray(slide.bulletsOnSlide) && slide.bulletsOnSlide.length > 0) {
      lines.push(...slide.bulletsOnSlide.map((b) => String(b ?? '')));
    } else if (slide.objective && OPENING_OR_DIVIDER_TYPES.has(slideType)) {
      lines.push(slide.objective);
    }

    if (
      slideType === 'references' &&
      lines.length === 0 &&
      Array.isArray(slide.sources) &&
      slide.sources.length > 0
    ) {
      lines.push(...slide.sources.map((s) => String(s ?? '')));
    }

    return lines;
  }

  private async renderVisualColumn(
    slide: SlideItem,
    visualMap: Map<number, GeneratorResult>
  ): Promise<string | null> {
    const visual = slide.visual;
    const visualResult = visualMap.get(slide.slideNumber);
    const kind = visual?.kind?.toLowerCase();

    // 1. Native semantic HTML rendering for table / comparison / list when structured visualSpec exists
    if (visual && kind && NATIVE_HTML_VISUAL_KINDS.has(kind)) {
      const nativeHtml = this.renderNativeHtmlVisual(visual, kind);
      if (nativeHtml) {
        const captionHtml = visual.caption?.trim()
          ? `<figcaption class="visual-caption">${escapeHtml(visual.caption.trim())}</figcaption>`
          : '';
        return `<figure class="slide-visual-col" style="margin:0;">
          <div class="visual-frame visual-frame--native">${nativeHtml}</div>
          ${captionHtml}
        </figure>`;
      }
    }

    // 2. Embedded sanitized SVG or raster PNG/JPEG from visualMap via base64 <img>
    if (visualResult) {
      const imgHtml = await this.renderVisualMapImage(slide, visualResult);
      if (imgHtml) {
        const captionHtml = visual?.caption?.trim()
          ? `<figcaption class="visual-caption">${escapeHtml(visual.caption.trim())}</figcaption>`
          : '';
        return `<figure class="slide-visual-col" style="margin:0;">
          <div class="visual-frame">${imgHtml}</div>
          ${captionHtml}
        </figure>`;
      }
    }

    // 3. Clean styled text card fallback when visual is declared (and not 'text')
    if (visual && kind && kind !== 'text') {
      const desc = visual.description?.trim() || visual.altText?.trim() || '';
      const labels = Array.isArray(visual.mustIncludeLabels)
        ? visual.mustIncludeLabels.map((l) => String(l ?? '').trim()).filter(Boolean)
        : [];
      const fallbackBody = this.renderVisualFallbackCard(kind, desc, labels, visual);
      const captionHtml = visual.caption?.trim()
        ? `<figcaption class="visual-caption">${escapeHtml(visual.caption.trim())}</figcaption>`
        : '';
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
    const altText =
      slide.visual?.altText?.trim() ||
      slide.visual?.description?.trim() ||
      slide.title?.trim() ||
      'Slide visual';

    try {
      if (visualResult.format === 'svg') {
        const rawSvg = await readFile(visualResult.path, 'utf-8');
        const safeSvg = sanitizeSvg(rawSvg);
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

    // Render clean native steps/nodes summary when available in visualSpec
    const proc = spec.process as Record<string, unknown> | undefined;
    if (proc && Array.isArray(proc.steps) && proc.steps.length > 0) {
      const items = proc.steps.map((s) => `<li>${escapeHtml(formatCellValue(s))}</li>`).join('');
      structuredStepsHtml = `<ol class="native-list">${items}</ol>`;
    } else {
      const diag = (spec.diagram || spec.flowchart) as Record<string, unknown> | undefined;
      if (diag && Array.isArray(diag.nodes) && diag.nodes.length > 0) {
        const items = diag.nodes
          .map((n) => `<li>${escapeHtml(formatCellValue(n))}</li>`)
          .join('');
        structuredStepsHtml = `<ul class="native-list">${items}</ul>`;
      }
    }

    const labelsHtml =
      labels.length > 0
        ? `<div class="visual-label-chips">${labels
            .map((l) => `<span class="visual-chip">${escapeHtml(l)}</span>`)
            .join('')}</div>`
        : '';

    const anchorHtml = visual.sourceAnchor?.trim()
      ? `<div style="font-size:11px;color:var(--muted);">${escapeHtml(visual.sourceAnchor.trim())}</div>`
      : '';

    return `<div class="visual-fallback-card">
      <span class="visual-kind-pill">${escapeHtml(kind)}</span>
      ${description ? `<p class="visual-fallback-desc">${escapeHtml(description)}</p>` : ''}
      ${structuredStepsHtml}
      ${labelsHtml}
      ${anchorHtml}
    </div>`;
  }

  private renderBodyContent(slide: SlideItem, isHero: boolean): string {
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

      const answerSection = parsedMcq.answerText
        ? `<div class="mcq-actions">` +
          `<button type="button" class="mcq-reveal-btn" aria-expanded="false">Hiện đáp án</button>` +
          `</div>` +
          `<div class="mcq-answer-box" hidden>` +
          `<strong>Đáp án:</strong> ${escapeHtml(parsedMcq.answerText)}` +
          `${parsedMcq.hintText ? `<div style="margin-top:4px;"><em>Gợi ý:</em> ${escapeHtml(parsedMcq.hintText)}</div>` : ''}` +
          `</div>`
        : '';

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

    // Structured definitionBox
    if (slide.definitionBox?.text && slide.definitionBox.text.trim().length > 0) {
      const label = slide.definitionBox.label?.trim() || 'ĐỊNH NGHĨA';
      parts.push(
        `<div class="callout-card callout-card--definition">` +
          `<div class="callout-label">${escapeHtml(label)}</div>` +
          `<div>${escapeHtml(slide.definitionBox.text.trim())}</div>` +
          `</div>`
      );
    }

    // Structured rememberBox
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

    // Non-MCQ miniCheck collapsible check card
    if (!parsedMcq && slide.miniCheck && (slide.miniCheck.question || slide.miniCheck.answer)) {
      const q = slide.miniCheck.question?.trim() || '';
      const a = slide.miniCheck.answer?.trim() || '';
      const h = slide.miniCheck.hint?.trim() || '';
      const revealPayload = a || q;
      parts.push(
        `<div class="mcq-block">` +
          `${q && a ? `<p class="mcq-prompt">${escapeHtml(q)}</p>` : ''}` +
          `<div class="mcq-actions"><button type="button" class="mcq-reveal-btn" aria-expanded="false">Hiện đáp án</button></div>` +
          `<div class="mcq-answer-box" hidden>${escapeHtml(revealPayload)}${h ? `<div><em>Gợi ý:</em> ${escapeHtml(h)}</div>` : ''}</div>` +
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
    visualMap: Map<number, GeneratorResult>
  ): Promise<string> {
    const slideType = slide.type || 'content';
    const isHero = OPENING_OR_DIVIDER_TYPES.has(slideType);
    const visualHtml = await this.renderVisualColumn(slide, visualMap);
    const hasVisual = visualHtml !== null;
    const bodyHtml = this.renderBodyContent(slide, isHero);
    const hasBody = bodyHtml.trim().length > 0;

    let mainLayoutClass = 'layout-full';
    if (hasVisual && hasBody) {
      mainLayoutClass = VISUAL_PRIMARY_TYPES.has(slideType)
        ? 'layout-visual-primary'
        : 'layout-split';
    } else if (hasVisual && !hasBody) {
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

    const textColHtml =
      hasBody || isHero
        ? `<div class="slide-text-col">${heroTitleHtml}${bodyHtml}</div>`
        : '';

    const notesSourceHtml = this.renderPresenterNotesSource(slide);

    return `<section class="${slideClasses}" style="${slideVars}" data-slide-index="${index}" data-slide-number="${escapeHtml(slide.slideNumber)}" data-slide-type="${escapeHtml(slideType)}" data-timer-seconds="${timerSeconds}" aria-hidden="${index === 0 ? 'false' : 'true'}">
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

/**
 * Slide Builder - Main class for building PowerPoint presentations using PptxGenJS.
 *
 * v6.2.1:
 * - Honors explicit `slides[].layout` archetypes (`hero-cover`, `visual-dominant`,
 *   `comparison-split`, `cards-grid`, `quiz-card`, `content-split`) and author-drawn
 *   `visual.svg` / `visual.imageFile` figures ahead of generic visual fallbacks.
 * - Zero corrupt SVG-in-PNG fallbacks: rasterizes SVGs to genuine 2x high-DPI PNGs
 *   (true `\x89PNG\r\n\x1a\n` magic bytes) via a lazy shared headless Chromium page,
 *   with a spec-compliant pure-Node PNG encoder fallback if Chromium is unavailable.
 * - Adaptive list/card typography (`>= 14pt` body floor, overflow bullet fallback),
 *   native PowerPoint tables/cards, and accessible OOXML `descr` altText.
 */

import PptxGenJSModule from 'pptxgenjs';
import { createHash } from 'crypto';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { deflateSync } from 'zlib';
import {
  resolveEffectiveLayout,
  resolveSlideExplicitLayout,
  shouldShowVisual,
  type BoxRect,
  type LayoutArchetype,
  type LayoutConfig,
} from './layouts.js';
import {
  getTheme,
  createTheme,
  parseColor,
  isDarkColor,
  getContrastingTextColor,
  getSemanticTokens,
  type ColorPalette,
  type SemanticTokens,
} from './themes.js';
import { sanitizeSvg } from './html-builder.js';
import {
  MAX_SVG_USE_REFS,
  countSvgUseRefs,
  hasSvgUseAmplification,
  extractFirstSvgOpenTag,
  parseSvgViewBoxValue,
  parseSvgPositiveLength,
  measurePngDimensions,
  measureJpegDimensions,
  validateInlineSvgStructure,
  loadValidatedImageFile,
  type LoadedImageFile,
} from './media-utils.js';
import { resolveChromiumPath } from '../visual/html-generator.js';
import type { SlideData, SlideItem, SlideVisual } from '../schema-validator.js';
import type { GeneratorResult } from '../visual/base-generator.js';

export { isDarkColor, getContrastingTextColor };

// Handle ESM/CJS default export
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PptxGenJS = (PptxGenJSModule as any).default || PptxGenJSModule;

export interface BuilderConfig {
  theme?: string;
  /** Explicitly mark whether `theme` was user/CLI overridden (defaults to true for non-'education' themes). */
  themeExplicit?: boolean;
  palette?: Partial<ColorPalette>;
  author?: string;
  company?: string;
  subject?: string;
  /** Disable headless Chromium SVG rasterization (uses pure-Node valid PNG fallback). */
  skipBrowser?: boolean;
  /** Base directory used to resolve relative `visual.imageFile` paths safely. */
  baseDir?: string;
}

export interface BuildResult {
  path: string;
  slides: number;
}

// PptxGenJS types
type PptxInstance = InstanceType<typeof PptxGenJS>;
type Slide = ReturnType<PptxInstance['addSlide']>;

interface CalloutStyle {
  fillColor: string;
  borderColor: string;
  accentColor: string;
  labelColor: string;
}

export interface NativeTableData {
  title?: string;
  headers: string[];
  rows: string[][];
  boldFirstColumn?: boolean;
}

export interface NativeListData {
  title?: string;
  ordered: boolean;
  items: string[];
}

interface NativeSlideAltRecord {
  tableAlt?: string;
  listContainerName?: string;
  listAlt?: string;
}

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const VIETNAMESE_CHAR_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const XML_ILLEGAL_CTRL_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g;
const UNPAIRED_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const MAX_RASTER_SVG_BYTES = 2 * 1024 * 1024;
const ALLOWED_RASTER_DATA_URI_RE = /^data:image\/(?:png|jpeg|webp|gif);base64,/i;

// Process-level bounded in-memory SVG -> PNG cache keyed by SHA-256 of SVG content
const SVG_PNG_CACHE = new Map<string, { png: Buffer; width: number; height: number }>();
const MAX_SVG_PNG_CACHE = 64;

export function sanitizeXmlText(value: unknown): string {
  return String(value ?? '')
    .replace(XML_ILLEGAL_CTRL_RE, '')
    .replace(UNPAIRED_SURROGATE_RE, '');
}

function escapeXmlAttr(value: string): string {
  return sanitizeXmlText(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function relativeLuminanceHex(hex: string): number {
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

function contrastRatioHex(hexA: string, hexB: string): number {
  const l1 = relativeLuminanceHex(hexA);
  const l2 = relativeLuminanceHex(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function hasXmlAttr(attrBody: string, targetName: string): boolean {
  const attrRe = /(?:^|\s)([A-Za-z_][\w:.-]*)\s*=\s*(?:"[^"]*"|'[^']*')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrBody)) !== null) {
    if (m[1].toLowerCase() === targetName.toLowerCase()) {
      return true;
    }
  }
  return false;
}

function getXmlAttr(attrBody: string, targetName: string): string | undefined {
  const attrRe = /(?:^|\s)([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrBody)) !== null) {
    if (m[1].toLowerCase() === targetName.toLowerCase()) {
      return m[2] ?? m[3] ?? '';
    }
  }
  return undefined;
}

// IEEE 802.3 CRC32 lookup table for pure-Node PNG encoding
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Pure-Node spec-compliant RGB PNG encoder (always starts with `\x89PNG\r\n\x1a\n`).
 * Used as a safe fallback when headless Chromium is unavailable so `.png` media entries
 * NEVER contain raw SVG XML.
 */
export function encodeFallbackCardPng(width = 800, height = 450): Buffer {
  const w = Math.max(64, Math.min(1600, Math.round(width)));
  const h = Math.max(64, Math.min(1200, Math.round(height)));

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = 1 + w * 3;
  const raw = Buffer.alloc(stride * h);
  const headerH = Math.min(48, Math.round(h * 0.11));

  for (let y = 0; y < h; y++) {
    const rowOff = y * stride;
    raw[rowOff] = 0; // filter type None
    for (let x = 0; x < w; x++) {
      const pxOff = rowOff + 1 + x * 3;
      const isOuterBorder = x < 3 || x >= w - 3 || y < 3 || y >= h - 3;
      const isHeader = y >= 3 && y < headerH;
      const isAccentRule = y >= headerH && y < headerH + 3;

      if (isOuterBorder) {
        // #3D5A6C crisp border
        raw[pxOff] = 0x3d;
        raw[pxOff + 1] = 0x5a;
        raw[pxOff + 2] = 0x6c;
      } else if (isHeader) {
        // #2E5266 header bar
        raw[pxOff] = 0x2e;
        raw[pxOff + 1] = 0x52;
        raw[pxOff + 2] = 0x66;
      } else if (isAccentRule) {
        // #D97706 signal amber rule
        raw[pxOff] = 0xd9;
        raw[pxOff + 1] = 0x77;
        raw[pxOff + 2] = 0x06;
      } else {
        // #F1F6F9 clean stage canvas
        raw[pxOff] = 0xf1;
        raw[pxOff + 1] = 0xf6;
        raw[pxOff + 2] = 0xf9;
      }
    }
  }

  const idat = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Safely extract display text from primitive or object table cells (never `[object Object]`).
 */
export function formatTableCell(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map((v) => formatTableCell(v)).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidate = obj.label ?? obj.name ?? obj.text ?? obj.title;
    if (candidate !== undefined && candidate !== null) {
      return formatTableCell(candidate);
    }
    return Object.values(obj)
      .map((v) => formatTableCell(v))
      .filter(Boolean)
      .join(': ');
  }
  return String(value);
}

/**
 * Extract structured native PPTX table data for `table` and `comparison` visuals.
 */
export function extractNativeTableData(visual: SlideVisual | undefined): NativeTableData | null {
  if (!visual) return null;
  const kind = typeof visual.kind === 'string' ? visual.kind.trim().toLowerCase() : '';
  if (kind !== 'table' && kind !== 'comparison') return null;

  const spec =
    visual.visualSpec && typeof visual.visualSpec === 'object' && !Array.isArray(visual.visualSpec)
      ? (visual.visualSpec as Record<string, unknown>)
      : null;
  if (!spec) return null;

  // 1. Structured comparison: comparison.items (+ optional comparison.features)
  const compRaw = spec.comparison;
  if (compRaw && typeof compRaw === 'object' && !Array.isArray(compRaw)) {
    const comp = compRaw as {
      title?: unknown;
      items?: Array<Record<string, unknown> | unknown>;
      features?: unknown[];
      columns?: unknown[];
      headers?: unknown[];
      rows?: unknown[][];
    };
    const items = Array.isArray(comp.items) ? comp.items : [];
    const rawFeatures = Array.isArray(comp.features) ? comp.features : [];

    if (items.length > 0) {
      let features = rawFeatures.map((f) => formatTableCell(f).trim()).filter(Boolean);
      if (features.length === 0) {
        const inferred = new Set<string>();
        for (const item of items) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const obj = item as Record<string, unknown>;
            if (obj.features && typeof obj.features === 'object' && !Array.isArray(obj.features)) {
              for (const key of Object.keys(obj.features as Record<string, unknown>)) {
                if (key.trim()) inferred.add(key.trim());
              }
            } else {
              for (const key of Object.keys(obj)) {
                if (!['name', 'title', 'label', 'id', 'features'].includes(key) && key.trim()) {
                  inferred.add(key.trim());
                }
              }
            }
          }
        }
        features = [...inferred];
      }

      if (features.length > 0) {
        const itemNames = items.map((it, idx) => {
          if (it && typeof it === 'object' && !Array.isArray(it)) {
            const obj = it as Record<string, unknown>;
            return formatTableCell(obj.name ?? obj.title ?? obj.label ?? `Option ${idx + 1}`).trim();
          }
          return formatTableCell(it).trim() || `Option ${idx + 1}`;
        });
        const sampleText = [formatTableCell(comp.title), ...itemNames, ...features].join(' ');
        const firstColHeader = VIETNAMESE_CHAR_RE.test(sampleText) ? 'Tiêu chí' : 'Feature';
        const headers = [firstColHeader, ...itemNames];
        const rows = features.map((featureKey) => {
          const values = items.map((it) => {
            let rawVal: unknown;
            if (it && typeof it === 'object' && !Array.isArray(it)) {
              const obj = it as Record<string, unknown>;
              if (obj.features && typeof obj.features === 'object' && !Array.isArray(obj.features)) {
                rawVal = (obj.features as Record<string, unknown>)[featureKey];
              } else {
                rawVal = obj[featureKey];
              }
            }
            const formatted = formatTableCell(rawVal).trim();
            return formatted === '' ? '—' : formatted;
          });
          return [featureKey, ...values];
        });
        const titleStr = formatTableCell(comp.title).trim();
        return { title: titleStr || undefined, headers, rows, boldFirstColumn: true };
      }
    }

    // Comparison spec given as tabular columns/headers + rows
    const compCols =
      Array.isArray(comp.columns) && comp.columns.length > 0
        ? comp.columns
        : Array.isArray(comp.headers) && comp.headers.length > 0
          ? comp.headers
          : [];
    const compRows = Array.isArray(comp.rows) ? comp.rows : [];
    if (compCols.length > 0 && compRows.length > 0) {
      const headers = compCols.map((c) => formatTableCell(c).trim());
      const rows = compRows.map((row) => {
        const arr = Array.isArray(row) ? row : [row];
        return headers.map((_, idx) => formatTableCell(arr[idx]));
      });
      const titleStr = formatTableCell(comp.title).trim();
      return { title: titleStr || undefined, headers, rows, boldFirstColumn: true };
    }
  }

  // 2. Structured table: table.columns / table.headers + table.rows
  const tableRaw = spec.table;
  if (tableRaw && typeof tableRaw === 'object' && !Array.isArray(tableRaw)) {
    const table = tableRaw as {
      title?: unknown;
      columns?: unknown[];
      headers?: unknown[];
      rows?: unknown[][];
    };
    const cols =
      Array.isArray(table.columns) && table.columns.length > 0
        ? table.columns
        : Array.isArray(table.headers) && table.headers.length > 0
          ? table.headers
          : [];
    const rawRows = Array.isArray(table.rows) ? table.rows : [];
    if (cols.length > 0 && rawRows.length > 0) {
      const headers = cols.map((c) => formatTableCell(c).trim());
      const rows = rawRows.map((row) => {
        const arr = Array.isArray(row) ? row : [row];
        return headers.map((_, idx) => formatTableCell(arr[idx]));
      });
      const titleStr = formatTableCell(table.title).trim();
      return {
        title: titleStr || undefined,
        headers,
        rows,
        boldFirstColumn: kind === 'comparison',
      };
    }
  }

  return null;
}

/**
 * Extract structured native PPTX list data for `list` visuals so they render as
 * crisp native PowerPoint styled cards instead of ugly letterboxed raster PNGs.
 */
export function extractNativeListData(visual: SlideVisual | undefined): NativeListData | null {
  if (!visual) return null;
  const kind = typeof visual.kind === 'string' ? visual.kind.trim().toLowerCase() : '';
  if (kind !== 'list') return null;

  const spec =
    visual.visualSpec && typeof visual.visualSpec === 'object' && !Array.isArray(visual.visualSpec)
      ? (visual.visualSpec as Record<string, unknown>)
      : null;
  if (!spec) return null;

  const rawList = spec.list;
  if (!rawList || typeof rawList !== 'object' || Array.isArray(rawList)) {
    return null;
  }

  const listObj = rawList as { title?: unknown; ordered?: unknown; items?: unknown[] };
  const rawItems = Array.isArray(listObj.items) ? listObj.items : [];
  const items = rawItems.map((it) => formatTableCell(it).trim()).filter(Boolean);
  if (items.length === 0) return null;

  const titleStr = formatTableCell(listObj.title).trim();
  return {
    title: titleStr || undefined,
    ordered: Boolean(listObj.ordered),
    items,
  };
}

/**
 * Determine whether SlideBuilder renders this slide's visual natively (editable `<a:tbl>`
 * or native styled list cards) so Pipeline can skip Puppeteer / HTMLGenerator.
 */
export function hasNativePptxVisual(slide: SlideItem): boolean {
  return extractNativeTableData(slide.visual) !== null || extractNativeListData(slide.visual) !== null;
}

/**
 * Backwards-compatible alias consumed by Pipeline (`src/pipeline.ts`).
 * Returns true for structured native tables, comparisons, AND structured lists.
 */
export function hasNativePptxTable(slide: SlideItem): boolean {
  return hasNativePptxVisual(slide);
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

function clampPt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.round(Math.min(max, Math.max(min, value)));
}

export function measureImageDimensions(
  content: Buffer | string,
  format: 'svg' | 'png' | 'jpeg',
  fallbackW?: number,
  fallbackH?: number
): { width: number; height: number } | null {
  if (format === 'png' && Buffer.isBuffer(content)) {
    const pngDims = measurePngDimensions(content);
    if (pngDims) {
      return pngDims;
    }
  } else if (format === 'jpeg' && Buffer.isBuffer(content)) {
    const jpegDims = measureJpegDimensions(content);
    if (jpegDims) {
      return jpegDims;
    }
  } else if (format === 'svg' && typeof content === 'string') {
    const openTag = extractFirstSvgOpenTag(content, false);
    if (openTag) {
      const vbAttr = openTag.attrs.find((a) => a.name.toLowerCase() === 'viewbox');
      if (vbAttr) {
        const vb = parseSvgViewBoxValue(vbAttr.value);
        if (vb) {
          return { width: vb.width, height: vb.height };
        }
      }
      const wAttr = openTag.attrs.find((a) => a.name.toLowerCase() === 'width');
      const hAttr = openTag.attrs.find((a) => a.name.toLowerCase() === 'height');
      if (wAttr && hAttr) {
        const sw = parseSvgPositiveLength(wAttr.value);
        const sh = parseSvgPositiveLength(hAttr.value);
        if (sw !== null && sh !== null) {
          return { width: sw, height: sh };
        }
      }
    }
  }

  if (
    typeof fallbackW === 'number' &&
    typeof fallbackH === 'number' &&
    Number.isFinite(fallbackW) &&
    Number.isFinite(fallbackH) &&
    fallbackW > 0 &&
    fallbackH > 0
  ) {
    return { width: fallbackW, height: fallbackH };
  }

  return null;
}

function getArchetypeBadgeLabel(archetype: LayoutArchetype, slideType: string, isVietnamese: boolean): string {
  switch (archetype) {
    case 'visual-dominant':
      if (slideType === 'mechanism') return isVietnamese ? 'CƠ CHẾ' : 'MECHANISM';
      if (slideType === 'workflow' || slideType === 'process') return isVietnamese ? 'QUY TRÌNH' : 'WORKFLOW';
      if (slideType === 'timeline') return isVietnamese ? 'TIẾN TRÌNH' : 'TIMELINE';
      return isVietnamese ? 'SƠ ĐỒ' : 'DIAGRAM';
    case 'comparison-split':
      return slideType === 'comparison'
        ? isVietnamese ? 'SO SÁNH' : 'COMPARE'
        : isVietnamese ? 'BẢNG DỮ LIỆU' : 'DATA TABLE';
    case 'cards-grid':
      if (slideType === 'agenda') return isVietnamese ? 'NỘI DUNG' : 'AGENDA';
      if (slideType === 'purpose' || slideType === 'outcomes' || slideType === 'objectives') {
        return isVietnamese ? 'MỤC TIÊU' : 'OBJECTIVES';
      }
      return isVietnamese ? 'TỔNG KẾT' : 'SUMMARY';
    case 'quiz-card':
      if (slideType === 'exercise' || slideType === 'practice') {
        return isVietnamese ? 'THỰC HÀNH' : 'PRACTICE';
      }
      return isVietnamese ? 'KIỂM TRA' : 'QUIZ';
    default:
      return isVietnamese ? 'TRỌNG TÂM' : 'CONCEPT';
  }
}

export class SlideBuilder {
  private pres: PptxInstance;
  private palette: ColorPalette;
  private deckPalette: ColorPalette;
  private deckDefaultStyle?: Record<string, unknown>;
  private themeOverridden: boolean = false;
  private config: BuilderConfig;
  private effectiveBaseDir?: string;
  private slideCount: number = 0;
  private slideNativeAltTexts: Map<number, NativeSlideAltRecord> = new Map();

  // Lazy shared Chromium browser/page for fast batch SVG -> high-DPI PNG rasterization
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private rasterBrowser: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private rasterPage: any = null;
  private rasterBrowserFailed: boolean = false;

  constructor(config: BuilderConfig = {}) {
    this.config = config;
    this.effectiveBaseDir = config.baseDir;
    this.pres = new PptxGenJS();

    // Set presentation metadata
    this.pres.author = sanitizeXmlText(config.author || 'JSON2Slides');
    this.pres.company = sanitizeXmlText(config.company || '');
    this.pres.subject = sanitizeXmlText(config.subject || 'Generated Presentation');

    // Set layout to 16:9 widescreen (13.333" x 7.5") matching layouts.ts coordinates
    this.pres.layout = 'LAYOUT_WIDE';

    // Set theme
    if (config.palette) {
      this.palette = createTheme(config.palette, config.theme);
    } else {
      this.palette = getTheme(config.theme || 'education');
    }
    this.deckPalette = { ...this.palette };

    // Set theme fonts
    this.pres.theme = {
      headFontFace: 'Arial',
      bodyFontFace: 'Arial',
    };
  }

  /**
   * Build presentation from JSON data.
   */
  async build(
    jsonData: SlideData,
    visualMap: Map<number, GeneratorResult> = new Map(),
    baseDirOrOpts?: string | { baseDir?: string }
  ): Promise<void> {
    const buildBaseDir =
      typeof baseDirOrOpts === 'string'
        ? baseDirOrOpts
        : baseDirOrOpts && typeof baseDirOrOpts === 'object'
          ? baseDirOrOpts.baseDir
          : undefined;
    this.effectiveBaseDir = buildBaseDir ?? this.config.baseDir;

    this.pres.title = sanitizeXmlText(jsonData.deckName || 'Untitled');
    this.deckDefaultStyle =
      jsonData.defaultStyle &&
      typeof jsonData.defaultStyle === 'object' &&
      !Array.isArray(jsonData.defaultStyle)
        ? (jsonData.defaultStyle as Record<string, unknown>)
        : undefined;

    const hasExplicitTheme =
      this.config.themeExplicit ??
      Boolean(this.config.theme && this.config.theme !== 'education');
    this.themeOverridden = Boolean(this.config.palette) || hasExplicitTheme;

    // Resolve deck palette: CLI override > defaultStyle.colorPalette > deck.colorPalette > deck.theme > default
    this.deckPalette = { ...this.palette };
    if (!this.themeOverridden) {
      if (typeof jsonData.theme === 'string' && jsonData.theme.trim().length > 0) {
        this.deckPalette = { ...getTheme(jsonData.theme.trim()) };
      }
      if (jsonData.colorPalette) {
        this.deckPalette = {
          ...this.deckPalette,
          ...extractValidPalette(jsonData.colorPalette),
        };
      }
      if (this.deckDefaultStyle?.colorPalette) {
        this.deckPalette = {
          ...this.deckPalette,
          ...extractValidPalette(this.deckDefaultStyle.colorPalette),
        };
      }
    }

    try {
      for (const slideData of jsonData.slides || []) {
        await this.addSlide(slideData, visualMap);
      }
    } finally {
      await this.closeRasterBrowser();
    }
  }

  private async closeRasterBrowser(): Promise<void> {
    if (this.rasterPage) {
      try {
        await this.rasterPage.close();
      } catch {
        // Ignore close errors
      }
      this.rasterPage = null;
    }
    if (this.rasterBrowser) {
      try {
        await this.rasterBrowser.close();
      } catch {
        // Ignore close errors
      }
      this.rasterBrowser = null;
    }
  }

  /**
   * Rasterize an SVG markup string to a genuine high-DPI PNG buffer (`\x89PNG\r\n\x1a\n`).
   * Reuses a single Chromium page per `build()` and caches results by SHA-256 hash.
   */
  private async rasterizeSvgToPng(
    svgMarkup: string,
    width: number,
    height: number
  ): Promise<{ png: Buffer; width: number; height: number }> {
    const safeW = Math.max(200, Math.min(1600, Math.round(width || 800)));
    const safeH = Math.max(120, Math.min(1200, Math.round(height || 450)));

    // Reject oversized SVGs (> 2 MiB) or SVG <use> amplification bombs (> 64 occurrences)
    const rawSvgBytes = Buffer.byteLength(svgMarkup, 'utf8');
    if (
      rawSvgBytes > MAX_RASTER_SVG_BYTES ||
      countSvgUseRefs(svgMarkup) > MAX_SVG_USE_REFS ||
      hasSvgUseAmplification(svgMarkup)
    ) {
      return { png: encodeFallbackCardPng(safeW, safeH), width: safeW, height: safeH };
    }

    const safeSvg = sanitizeSvg(svgMarkup);
    if (
      !safeSvg.trim() ||
      countSvgUseRefs(safeSvg) > MAX_SVG_USE_REFS ||
      hasSvgUseAmplification(safeSvg)
    ) {
      return { png: encodeFallbackCardPng(safeW, safeH), width: safeW, height: safeH };
    }

    const cacheKey = createHash('sha256')
      .update(`${safeW}x${safeH}:${safeSvg}`, 'utf8')
      .digest('hex');

    const cached = SVG_PNG_CACHE.get(cacheKey);
    if (cached) {
      return cached;
    }

    const skipBrowser = this.config.skipBrowser || process.env.SKIP_SVG_CHROMIUM === '1';

    if (!skipBrowser && !this.rasterBrowserFailed) {
      const rasterTimeoutMs = 15_000;
      try {
        if (!this.rasterBrowser) {
          const puppeteer = await import('puppeteer');
          const executablePath = resolveChromiumPath(
            puppeteer.default as unknown as { executablePath?: () => string }
          );
          const launchArgs =
            process.env.ALLOW_NO_SANDBOX === '1'
              ? ['--no-sandbox', '--disable-setuid-sandbox']
              : [];
          this.rasterBrowser = await puppeteer.default.launch({
            headless: true,
            args: launchArgs,
            timeout: rasterTimeoutMs,
            ...(executablePath ? { executablePath } : {}),
          });
        }

        if (!this.rasterPage) {
          const page = await this.rasterBrowser.newPage();
          await page.setJavaScriptEnabled(false);
          await page.setRequestInterception(true);
          page.on('request', (req: { url: () => string; continue: () => Promise<void>; abort: () => Promise<void> }) => {
            const url = req.url();
            if (url === 'about:blank' || ALLOWED_RASTER_DATA_URI_RE.test(url)) {
              void req.continue().catch(() => {});
            } else {
              void req.abort().catch(() => {});
            }
          });
          this.rasterPage = page;
        }

        const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:${safeW}px;height:${safeH}px;overflow:hidden;background:#FFFFFF;}svg{display:block;width:${safeW}px;height:${safeH}px;}</style></head><body>${safeSvg}</body></html>`;

        let watchdogTimer: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          watchdogTimer = setTimeout(() => {
            void this.closeRasterBrowser();
            reject(new Error(`SVG rasterization timed out after ${rasterTimeoutMs}ms`));
          }, rasterTimeoutMs);
        });

        const renderPromise = (async () => {
          await this.rasterPage.setViewport({
            width: safeW,
            height: safeH,
            deviceScaleFactor: 2,
          });
          await this.rasterPage.setContent(html, {
            waitUntil: 'domcontentloaded',
            timeout: rasterTimeoutMs,
          });
          return await this.rasterPage.screenshot({
            type: 'png',
            clip: { x: 0, y: 0, width: safeW, height: safeH },
          });
        })();
        renderPromise.catch(() => {});

        let rawShot: unknown;
        try {
          rawShot = await Promise.race([renderPromise, timeoutPromise]);
        } finally {
          if (watchdogTimer !== undefined) {
            clearTimeout(watchdogTimer);
          }
        }

        const pngBuf = Buffer.isBuffer(rawShot) ? rawShot : Buffer.from(rawShot as ArrayBuffer);
        if (pngBuf.length >= 24 && pngBuf.subarray(0, 8).equals(PNG_SIGNATURE)) {
          const entry = { png: pngBuf, width: safeW, height: safeH };
          if (SVG_PNG_CACHE.size >= MAX_SVG_PNG_CACHE) {
            const oldestKey = SVG_PNG_CACHE.keys().next().value;
            if (oldestKey) SVG_PNG_CACHE.delete(oldestKey);
          }
          SVG_PNG_CACHE.set(cacheKey, entry);
          return entry;
        }
      } catch (err) {
        if (!this.rasterBrowserFailed) {
          this.rasterBrowserFailed = true;
          const detail = err instanceof Error ? err.message : String(err);
          console.warn(
            `Chromium SVG rasterization failed (${detail}); falling back to built-in PNG card. ` +
              `Set PUPPETEER_EXECUTABLE_PATH or ALLOW_NO_SANDBOX=1 if running in a restricted sandbox.`
          );
        }
        await this.closeRasterBrowser();
      }
    }

    // Spec-compliant pure-Node valid PNG fallback (never raw SVG XML inside .png!)
    const fallbackPng = encodeFallbackCardPng(safeW, safeH);
    return { png: fallbackPng, width: safeW, height: safeH };
  }

  /**
   * Add a single slide to the presentation.
   */
  private async addSlide(
    data: SlideItem,
    visualMap: Map<number, GeneratorResult>
  ): Promise<void> {
    const slideType = data.type || 'content';
    const slideNum = data.slideNumber;

    // Resolve per-slide colorPalette (slide.style.colorPalette > deckPalette > theme)
    const styleObj =
      data.style && typeof data.style === 'object'
        ? (data.style as Record<string, unknown>)
        : undefined;
    const slidePalette: ColorPalette =
      !this.themeOverridden && styleObj?.colorPalette
        ? { ...this.deckPalette, ...extractValidPalette(styleObj.colorPalette) }
        : { ...this.deckPalette };
    const tokens: SemanticTokens = getSemanticTokens(slidePalette);

    const asPlainObj = (value: unknown): Record<string, unknown> | undefined =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

    const defaultTypography = asPlainObj(this.deckDefaultStyle?.typography);
    const defaultTypographyPt = asPlainObj(this.deckDefaultStyle?.typographyPt);
    const slideTypography = asPlainObj(styleObj?.typography);
    const slideTypographyPt = asPlainObj(styleObj?.typographyPt);
    const typographyPt =
      defaultTypography || defaultTypographyPt || slideTypography || slideTypographyPt
        ? {
            ...(defaultTypography || {}),
            ...(defaultTypographyPt || {}),
            ...(slideTypography || {}),
            ...(slideTypographyPt || {}),
          }
        : undefined;

    // Gather body content & callout presence up front for explicit layout resolution
    const bodyBullets = this.collectBodyLines(data, slideType);
    const defTextRaw =
      typeof data.definitionBox?.text === 'string' ? sanitizeXmlText(data.definitionBox.text).trim() : '';
    const defBox =
      defTextRaw.length > 0
        ? {
            label:
              (typeof data.definitionBox?.label === 'string'
                ? sanitizeXmlText(data.definitionBox.label).trim()
                : '') || 'ĐỊNH NGHĨA',
            text: defTextRaw,
          }
        : null;
    const remItems = Array.isArray(data.rememberBox?.items)
      ? data.rememberBox.items
          .filter((item): item is string => typeof item === 'string')
          .map((item) => sanitizeXmlText(item).trim())
          .filter(Boolean)
      : [];
    const remBox =
      remItems.length > 0
        ? {
            label:
              (typeof data.rememberBox?.label === 'string'
                ? sanitizeXmlText(data.rememberBox.label).trim()
                : '') || 'GHI NHỚ',
            items: remItems,
          }
        : null;
    const hasBodyContent = bodyBullets.length > 0 || Boolean(defBox || remBox);

    // Resolve visual priority FIRST: inline visual.svg -> relative visual.imageFile -> visualMap / native table / list
    let inlineSvgMarkup: string | null = null;
    if (typeof data.visual?.svg === 'string' && data.visual.svg.trim().length > 0) {
      const svgStruct = validateInlineSvgStructure(data.visual.svg);
      if (svgStruct.ok) {
        const sanitizedInline = sanitizeSvg(svgStruct.svg);
        if (sanitizedInline.trim() && countSvgUseRefs(sanitizedInline) <= MAX_SVG_USE_REFS) {
          inlineSvgMarkup = sanitizedInline;
        } else {
          console.warn(`[Slide ${slideNum}] Skipping inline visual.svg: rejected by SVG sanitizer.`);
        }
      } else {
        console.warn(`[Slide ${slideNum}] Skipping invalid visual.svg: ${svgStruct.reason}`);
      }
    }

    let loadedImageFile: LoadedImageFile | null = null;
    if (!inlineSvgMarkup && data.visual?.imageFile !== undefined && data.visual?.imageFile !== null) {
      const imgRes = await loadValidatedImageFile(data.visual.imageFile, this.effectiveBaseDir);
      if (imgRes.ok) {
        loadedImageFile = imgRes.image;
      } else {
        console.warn(`[Slide ${slideNum}] Skipping invalid visual.imageFile: ${imgRes.reason}`);
      }
    }

    // Resolve visual presence & archetype-driven non-overlapping effective layout
    const visualResult = visualMap.get(slideNum);
    const nativeTable = extractNativeTableData(data.visual);
    const nativeList = extractNativeListData(data.visual);
    const hasVisual = shouldShowVisual(
      slideType,
      Boolean(inlineSvgMarkup || loadedImageFile || nativeTable || nativeList || visualResult)
    );
    const explicitLayout = resolveSlideExplicitLayout(data, hasVisual, hasBodyContent);
    const layout: LayoutConfig = resolveEffectiveLayout(
      slideType,
      hasVisual,
      data.visual?.layoutIntent,
      data.visual?.kind,
      explicitLayout
    );
    const archetype = layout.archetype;
    const isHero = archetype === 'hero-cover';

    const darkBg = isHero ? true : isDarkColor(slidePalette.background);
    const bgUpper = slidePalette.background.toUpperCase();
    const darkSurfaceFill = bgUpper === '283548' ? '162032' : '283548';
    const mutedTextColor = isHero ? tokens.heroMuted : darkBg ? 'CBD5E1' : '4A6572';

    const slide = this.pres.addSlide();
    this.slideCount++;
    const currentSlideOrder = this.slideCount;
    const rectShape = this.pres.ShapeType?.rect ?? 'rect';

    const safeBulletsForLang = Array.isArray(data.bulletsOnSlide)
      ? data.bulletsOnSlide.filter((b): b is string => typeof b === 'string')
      : [];
    const safeSourcesForLang = Array.isArray(data.sources)
      ? data.sources.filter((s): s is string => typeof s === 'string')
      : [];
    const isVietnamese = VIETNAMESE_CHAR_RE.test(
      `${sanitizeXmlText(data.title || '')} ${safeBulletsForLang.join(' ')} ${safeSourcesForLang.join(' ')}`
    );

    // 1. Background & Archetype Chrome
    if (isHero) {
      slide.background = { color: tokens.heroBg };

      // Left Signal Amber editorial bar
      slide.addShape(rectShape, {
        x: 0,
        y: 0,
        w: 0.16,
        h: 7.5,
        fill: { color: tokens.accentAmber },
        line: { color: tokens.accentAmber, width: 0 },
      });

      // Subtle bottom Feedback Teal hairline
      slide.addShape(rectShape, {
        x: 0.55,
        y: 6.9,
        w: 12.23,
        h: 0.035,
        fill: { color: tokens.accentTeal },
        line: { color: tokens.accentTeal, width: 0 },
      });

      // Session / section metadata eyebrow
      if (data.session || data.section) {
        const metaLabel = sanitizeXmlText(
          [data.session, data.section]
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .join('  •  ')
            .toUpperCase()
        );
        if (metaLabel) {
          slide.addText(metaLabel, {
            x: layout.title.x,
            y: hasVisual ? 0.72 : 1.15,
            w: layout.title.w,
            h: 0.36,
            fontSize: 14,
            bold: true,
            color: tokens.accentAmber,
            fontFace: 'Arial',
            align: layout.title.align,
            valign: 'middle',
            wrap: true,
          });
        }
      }

      // Signal Amber accent rule above H1
      const ruleW = 1.45;
      const ruleX = hasVisual ? layout.title.x : (13.333 - ruleW) / 2;
      const ruleY = hasVisual ? 1.12 : 1.7;
      slide.addShape(rectShape, {
        x: ruleX,
        y: ruleY,
        w: ruleW,
        h: 0.075,
        fill: { color: tokens.accentAmber },
        line: { color: tokens.accentAmber, width: 0 },
      });
    } else {
      slide.background = { color: slidePalette.background };

      // Archetype-distinct header accent rule & subtle badge pill
      const headerAccentColor =
        archetype === 'quiz-card'
          ? tokens.accentAmber
          : archetype === 'visual-dominant'
            ? tokens.accentTeal
            : slidePalette.primary;

      slide.addShape(rectShape, {
        x: 0.45,
        y: 1.12,
        w: 12.43,
        h: 0.03,
        fill: { color: darkBg ? '334155' : 'CBD5E1' },
        line: { color: darkBg ? '334155' : 'CBD5E1', width: 0 },
      });
      slide.addShape(rectShape, {
        x: 0.45,
        y: 1.11,
        w: archetype === 'quiz-card' || archetype === 'visual-dominant' ? 2.6 : 1.8,
        h: 0.055,
        fill: { color: headerAccentColor },
        line: { color: headerAccentColor, width: 0 },
      });

      // Compact archetype tag pill top-right
      const badgeText = getArchetypeBadgeLabel(archetype, slideType, isVietnamese);
      const badgeW = 1.65;
      const badgeBg =
        archetype === 'quiz-card'
          ? tokens.accentAmber
          : archetype === 'visual-dominant'
            ? tokens.accentTeal
            : slidePalette.primary;
      const badgeFg = getContrastingTextColor(badgeBg);
      slide.addText(badgeText, {
        x: 12.88 - badgeW,
        y: 0.36,
        w: badgeW,
        h: 0.34,
        fontSize: 12,
        bold: true,
        color: badgeFg,
        fill: { color: badgeBg },
        fontFace: 'Arial',
        align: 'center',
        valign: 'middle',
        wrap: true,
      });
    }

    // 2. Title
    if (data.title) {
      const titleFontSize = isHero
        ? clampPt(typographyPt?.h1, 36, hasVisual ? 40 : 44, layout.title.fontSize)
        : clampPt(typographyPt?.h2, 28, 36, layout.title.fontSize);

      const titleColor = isHero
        ? tokens.heroText
        : darkBg
          ? contrastRatioHex(slidePalette.primary, slidePalette.background) >= 4.5
            ? slidePalette.primary
            : '93C5FD'
          : contrastRatioHex(slidePalette.primary, slidePalette.background) >= 4.5
            ? slidePalette.primary
            : '1E3A5F';

      const titleW = isHero ? layout.title.w : Math.max(6, layout.title.w - 1.85);
      const cleanTitle = sanitizeXmlText(data.title);

      slide.addText(cleanTitle, {
        x: layout.title.x,
        y: layout.title.y,
        w: titleW,
        h: layout.title.h,
        fontSize: titleFontSize,
        bold: layout.title.bold,
        color: titleColor,
        fontFace: 'Arial',
        align: layout.title.align,
        valign: 'middle',
        wrap: true,
      });
    }

    // 3. Body Content + Structured Callout Cards (definitionBox & rememberBox)
    const hasCallouts = Boolean(defBox || remBox);
    const { bulletsBox, defRect, remRect } = this.allocateBodyRegions(
      layout.body,
      bodyBullets.length > 0,
      defBox,
      remBox
    );

    if (bodyBullets.length > 0) {
      if (isHero) {
        const subtitlePt = clampPt(typographyPt?.body, 18, 22, hasVisual ? 20 : 22);
        slide.addText(bodyBullets.join('\n'), {
          x: bulletsBox.x,
          y: bulletsBox.y,
          w: bulletsBox.w,
          h: bulletsBox.h,
          fontSize: subtitlePt,
          color: tokens.heroMuted,
          fontFace: 'Arial',
          align: hasVisual ? 'left' : 'center',
          valign: 'top',
          paraSpaceAfter: 10,
          wrap: true,
        });
      } else if (archetype === 'cards-grid' || archetype === 'quiz-card') {
        const cardFontSize = this.resolveBulletFontSize(
          bodyBullets,
          typographyPt,
          hasVisual,
          hasCallouts
        );
        this.addStyledItemCards(
          slide,
          bodyBullets,
          bulletsBox,
          cardFontSize,
          slidePalette,
          tokens,
          darkBg,
          archetype === 'quiz-card',
          !hasVisual && bodyBullets.length >= 3
        );
      } else {
        // Subtle tinted annotation rail on visual-dominant slides
        if (archetype === 'visual-dominant' && hasVisual) {
          slide.addShape(rectShape, {
            x: bulletsBox.x,
            y: bulletsBox.y,
            w: bulletsBox.w,
            h: bulletsBox.h,
            fill: { color: darkBg ? darkSurfaceFill : 'F7FAFC' },
            line: { color: darkBg ? '475569' : tokens.cardBorder, width: 1 },
          });
          slide.addShape(rectShape, {
            x: bulletsBox.x,
            y: bulletsBox.y,
            w: 0.08,
            h: bulletsBox.h,
            fill: { color: tokens.accentTeal },
            line: { color: tokens.accentTeal, width: 0 },
          });
          const paddedBox: BoxRect = {
            x: bulletsBox.x + 0.14,
            y: bulletsBox.y + 0.08,
            w: Math.max(1.5, bulletsBox.w - 0.22),
            h: Math.max(1.0, bulletsBox.h - 0.16),
          };
          const bulletFontSize = this.resolveBulletFontSize(
            bodyBullets,
            typographyPt,
            hasVisual,
            hasCallouts,
            paddedBox.w,
            paddedBox.h
          );
          this.addBullets(slide, bodyBullets, paddedBox, bulletFontSize, slidePalette);
        } else {
          const bulletFontSize = this.resolveBulletFontSize(
            bodyBullets,
            typographyPt,
            hasVisual,
            hasCallouts,
            bulletsBox.w,
            bulletsBox.h
          );
          this.addBullets(slide, bodyBullets, bulletsBox, bulletFontSize, slidePalette);
        }
      }
    }

    // Render definitionBox (Feedback Teal accent card) & rememberBox (Signal Amber accent card)
    if (defBox && defRect) {
      const defStyle: CalloutStyle = darkBg
        ? {
            fillColor: darkSurfaceFill,
            borderColor: '475569',
            accentColor: tokens.accentTeal,
            labelColor: tokens.accentTeal,
          }
        : {
            fillColor: 'EDF4F8',
            borderColor: tokens.cardBorder,
            accentColor: tokens.accentTeal,
            labelColor: tokens.accentTeal,
          };

      this.addCalloutBox(
        slide,
        defBox.label,
        [defBox.text],
        defRect,
        defStyle,
        slidePalette,
        false,
        darkBg
      );
    }

    if (remBox && remRect) {
      const remStyle: CalloutStyle = darkBg
        ? {
            fillColor: '2D2412',
            borderColor: 'B45309',
            accentColor: tokens.accentAmber,
            labelColor: 'FCD34D',
          }
        : {
            fillColor: 'FEF9E7',
            borderColor: tokens.accentAmber,
            accentColor: tokens.accentAmber,
            labelColor: '92400E',
          };

      this.addCalloutBox(
        slide,
        remBox.label,
        remBox.items,
        remRect,
        remStyle,
        slidePalette,
        true,
        darkBg
      );
    }

    // 4. Visual Stage (inline visual.svg, validated visual.imageFile, Native Table, Native List Cards, or High-DPI PNG)
    if (hasVisual && (inlineSvgMarkup || loadedImageFile || nativeTable || nativeList || visualResult)) {
      const altText =
        sanitizeXmlText(
          data.visual?.altText?.trim() ||
            data.visual?.description?.trim() ||
            data.title?.trim() ||
            'Slide visual'
        ) || 'Slide visual';
      const caption = sanitizeXmlText(data.visual?.caption?.trim() || '');
      const captionPt = clampPt(typographyPt?.caption, 14, 16, 14);
      const visualDarkBg = isHero ? false : darkBg;
      const visualTokens =
        isHero && darkBg
          ? getSemanticTokens({ ...slidePalette, background: 'FFFFFF' })
          : tokens;

      const renderAsNativeList =
        !inlineSvgMarkup && !loadedImageFile && !nativeTable && Boolean(nativeList);

      let visualArea: BoxRect = { ...layout.visual };

      // Framed stage container (crisp 2pt border on visual-dominant, framed light card on dark hero cover)
      if (isHero) {
        slide.addShape(rectShape, {
          x: visualArea.x,
          y: visualArea.y,
          w: visualArea.w,
          h: visualArea.h,
          fill: { color: 'FFFFFF' },
          line: { color: visualTokens.cardBorder, width: 1.5 },
        });
        slide.addShape(rectShape, {
          x: visualArea.x,
          y: visualArea.y,
          w: visualArea.w,
          h: 0.08,
          fill: { color: visualTokens.accentAmber },
          line: { color: visualTokens.accentAmber, width: 0 },
        });
        visualArea = {
          x: visualArea.x + 0.16,
          y: visualArea.y + 0.18,
          w: Math.max(1, visualArea.w - 0.32),
          h: Math.max(1, visualArea.h - 0.34),
        };
      } else if (!renderAsNativeList) {
        const stageBorderW = archetype === 'visual-dominant' ? 2 : 1.5;
        const stageFill = darkBg ? darkSurfaceFill : tokens.stageBg;
        slide.addShape(rectShape, {
          x: visualArea.x,
          y: visualArea.y,
          w: visualArea.w,
          h: visualArea.h,
          fill: { color: stageFill },
          line: { color: tokens.stageBorder, width: stageBorderW },
        });
        visualArea = {
          x: visualArea.x + 0.14,
          y: visualArea.y + 0.12,
          w: Math.max(1, visualArea.w - 0.28),
          h: Math.max(1, visualArea.h - 0.24),
        };
      }

      const captionReserve = caption ? 0.46 : 0;
      const visualBox: BoxRect = {
        x: visualArea.x,
        y: visualArea.y,
        w: visualArea.w,
        h: Math.max(1.5, visualArea.h - captionReserve),
      };

      if (inlineSvgMarkup) {
        await this.addInlineSvgVisual(
          slide,
          inlineSvgMarkup,
          visualBox,
          altText,
          slidePalette,
          visualDarkBg
        );
      } else if (loadedImageFile) {
        this.addLoadedImageVisual(slide, loadedImageFile, visualBox, altText);
      } else if (nativeTable) {
        this.addNativeTable(
          slide,
          nativeTable,
          visualBox,
          slidePalette,
          visualTokens,
          visualDarkBg,
          altText,
          currentSlideOrder
        );
      } else if (nativeList) {
        this.addNativeList(
          slide,
          nativeList,
          visualBox,
          slidePalette,
          visualTokens,
          visualDarkBg,
          altText,
          currentSlideOrder,
          isVietnamese
        );
      } else if (visualResult) {
        await this.addVisual(slide, visualResult, visualBox, altText, slidePalette, visualDarkBg);
      }

      if (caption) {
        slide.addText(caption, {
          x: visualArea.x,
          y: visualBox.y + visualBox.h + 0.05,
          w: visualArea.w,
          h: 0.4,
          fontSize: captionPt,
          italic: true,
          color: isHero ? '4A6572' : mutedTextColor,
          fontFace: 'Arial',
          align: 'center',
          valign: 'top',
          wrap: true,
        });
      }
    }

    // 5. Sources footer (>= 11pt, strictly inside canvas)
    if (!isHero && Array.isArray(data.sources)) {
      const cleanSources = data.sources
        .filter((s): s is string => typeof s === 'string')
        .map((s) => sanitizeXmlText(s).trim())
        .filter(Boolean);
      if (cleanSources.length > 0) {
        const joined = cleanSources.join(' • ');
        const prefix = VIETNAMESE_CHAR_RE.test(joined + (data.title || ''))
          ? 'Nguồn: '
          : 'Sources: ';
        const fullText = `${prefix}${joined}`;
        const footerText = sanitizeXmlText(
          fullText.length > 135 ? `${fullText.slice(0, 132)}...` : fullText
        );

        slide.addText(footerText, {
          x: 0.45,
          y: 7.04,
          w: 11.45,
          h: 0.34,
          fontSize: 11,
          color: mutedTextColor,
          fontFace: 'Arial',
          align: 'left',
          valign: 'middle',
          wrap: true,
        });
      }
    }

    // 6. Rich speaker notes preserving all pedagogy fields
    const richNotes = this.buildRichSpeakerNotes(data);
    if (richNotes) {
      slide.addNotes(richNotes);
    }

    // 7. Slide number (>= 11pt, strictly inside 13.333" x 7.5" canvas: x + w = 13.03")
    slide.slideNumber = {
      x: 12.23,
      y: 7.04,
      w: 0.8,
      h: 0.34,
      align: 'right',
      valign: 'middle',
      color: mutedTextColor,
      fontFace: 'Arial',
      fontSize: 11,
    };
  }

  /**
   * Render structured numbered cards/tiles for `cards-grid` and `quiz-card` archetypes.
   * Uses native OOXML bullets (`>= 20pt`, `wrap: true`) inside tinted bordered cards with
   * semantic left accent stripes so slides with 2–4 items have crisp visual rhythm and zero dead voids.
   */
  private addStyledItemCards(
    slide: Slide,
    items: string[],
    rect: BoxRect,
    fontSize: number,
    palette: ColorPalette,
    tokens: SemanticTokens,
    darkBg: boolean,
    isQuiz: boolean,
    twoColumns: boolean
  ): void {
    const rectShape = this.pres.ShapeType?.rect ?? 'rect';
    const count = items.length;
    if (count === 0) return;

    const cardFill = darkBg ? (palette.background.toUpperCase() === '283548' ? '162032' : '283548') : tokens.cardBg;
    const cardBorder = darkBg ? '64748B' : tokens.cardBorder;
    const textColor =
      darkBg && isDarkColor(palette.text)
        ? getContrastingTextColor(cardFill)
        : !darkBg && !isDarkColor(palette.text)
          ? getContrastingTextColor(cardFill)
          : palette.text;

    const maxCardFontSize = Math.max(20, Math.min(22, fontSize));
    const minCardFontSize = 14;
    const accentCycle = isQuiz
      ? [tokens.accentAmber, tokens.accentAmber, tokens.accentAmber, tokens.accentAmber]
      : [palette.primary, tokens.accentTeal, tokens.accentAmber, palette.primary];

    const cols = twoColumns ? 2 : 1;
    const rows = Math.ceil(count / cols);
    const gapX = 0.2;
    const gapY = count <= 2 ? 0.22 : count <= 4 ? 0.14 : 0.1;
    const cardW = (rect.w - gapX * (cols - 1)) / cols;
    const maxCardH = count <= 2 ? 1.85 : count <= 3 ? 1.48 : 1.26;
    const minCardH = 0.72;
    const availH = Math.max(0.45, Math.min(rect.y + rect.h, 6.88) - rect.y);
    const rawCardH = (availH - gapY * Math.max(0, rows - 1)) / Math.max(1, rows);

    // Degrade gracefully to clean wrapped bullets when >5 cards cannot meet min readable card height
    if (count > 5 && rawCardH < minCardH) {
      this.addBullets(
        slide,
        items,
        { ...rect, h: availH },
        Math.max(14, Math.min(18, fontSize)),
        palette
      );
      return;
    }

    const clampedGapY =
      rows > 1 && gapY * (rows - 1) > availH * 0.35
        ? (availH * 0.25) / (rows - 1)
        : gapY;
    const strictRawCardH = Math.max(
      0.28,
      (availH - clampedGapY * Math.max(0, rows - 1)) / Math.max(1, rows)
    );
    const cardH = Math.min(maxCardH, strictRawCardH);

    const parsedItems = items.map((raw) => {
      const rawText = sanitizeXmlText(String(raw ?? '')).trim();
      const isOption = isQuiz && /^[A-D][.)]\s+/.test(rawText);
      const isSub = rawText.startsWith('- ') || rawText.startsWith('– ');
      const displayText = isSub ? rawText.slice(2).trim() : rawText;
      return { rawText, isOption, isSub, displayText };
    });

    const barW = 0.09;
    const textW = Math.max(1.0, cardW - barW - 0.18);
    const usableTextPt = Math.max(40, textW * 72 - 28);
    const cardPadV = cardH < 0.85 ? 0.02 : 0.04;
    const availCardTextH = Math.max(0.24, cardH - cardPadV * 2);

    let chosenCardFontSize: number | null = null;
    for (let fs = maxCardFontSize; fs >= minCardFontSize; fs--) {
      const cpl = Math.max(10, Math.floor(usableTextPt / (0.53 * fs)));
      let fitsAll = true;
      for (const item of parsedItems) {
        const segs = item.displayText.split(/\r?\n/);
        let lineCount = 0;
        for (const seg of segs) {
          lineCount += Math.max(1, Math.ceil(seg.length / cpl));
        }
        const estH = (lineCount * fs * 1.15) / 72;
        if (estH > availCardTextH || (lineCount >= 2 && cardH < 0.6)) {
          fitsAll = false;
          break;
        }
      }
      if (fitsAll) {
        chosenCardFontSize = fs;
        break;
      }
    }

    if (chosenCardFontSize === null) {
      this.addBullets(
        slide,
        items,
        { ...rect, h: availH },
        Math.max(14, Math.min(18, fontSize)),
        palette
      );
      return;
    }

    const totalUsedH = cardH * rows + clampedGapY * Math.max(0, rows - 1);
    const startY = rect.y + Math.max(0, Math.min(0.35, (availH - totalUsedH) * 0.22));

    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = rect.x + c * (cardW + gapX);
      const y = startY + r * (cardH + clampedGapY);

      const { isOption, isSub, displayText } = parsedItems[i];
      const barColor = isOption ? palette.primary : accentCycle[i % accentCycle.length];

      // Card container
      slide.addShape(rectShape, {
        x,
        y,
        w: cardW,
        h: cardH,
        fill: { color: cardFill },
        line: { color: cardBorder, width: 1.25 },
      });

      // Left semantic accent stripe
      slide.addShape(rectShape, {
        x,
        y,
        w: barW,
        h: cardH,
        fill: { color: barColor },
        line: { color: barColor, width: 0 },
      });

      // Native OOXML bullet text inside card (editable + wrap:true)
      const alreadyNumbered = /^(?:Câu\s*\d+|Q\d+|\d+[.)]|[A-D][.)])\s*/i.test(displayText);
      const bulletOpt = alreadyNumbered
        ? { characterCode: '25B8' }
        : { type: 'number', numberStartAt: i + 1 };

      slide.addText(
        [
          {
            text: displayText,
            options: {
              bullet: bulletOpt,
              indentLevel: isSub ? 1 : 0,
              fontSize: chosenCardFontSize,
              bold: isQuiz && !isOption && i === 0 && count > 2,
              color: textColor,
              fontFace: 'Arial',
            },
          },
        ],
        {
          x: x + barW + 0.1,
          y: y + cardPadV,
          w: textW,
          h: availCardTextH,
          valign: 'middle',
          margin: [2, 6, 2, 6],
          wrap: true,
        }
      );
    }
  }

  /**
   * Render `visual.kind === 'list'` / `visualSpec.list` directly as crisp native
   * PowerPoint styled cards (matching html-builder.ts `.native-list`) with zero letterboxing.
   */
  private addNativeList(
    slide: Slide,
    listData: NativeListData,
    position: BoxRect,
    palette: ColorPalette,
    tokens: SemanticTokens,
    darkBg: boolean,
    altText: string,
    slideOrder: number,
    isVietnamese: boolean
  ): void {
    const rectShape = this.pres.ShapeType?.rect ?? 'rect';
    const containerName = `VisualListContainer_${slideOrder}`;
    this.slideNativeAltTexts.set(slideOrder, {
      ...(this.slideNativeAltTexts.get(slideOrder) || {}),
      listContainerName: containerName,
      listAlt: altText,
    });

    const stageFill = darkBg
      ? palette.background.toUpperCase() === '283548'
        ? '162032'
        : '283548'
      : isDarkColor(tokens.stageBg)
        ? 'F1F6F9'
        : tokens.stageBg;
    const stageBorder = darkBg
      ? tokens.stageBorder
      : isDarkColor(tokens.stageBorder)
        ? 'CBD5E1'
        : tokens.stageBorder;

    // Outer framed visual panel carrying accessible altText via objectName + OOXML descr
    slide.addShape(rectShape, {
      x: position.x,
      y: position.y,
      w: position.w,
      h: position.h,
      fill: { color: stageFill },
      line: { color: stageBorder, width: 1.75 },
      objectName: containerName,
    });

    const headerH = 0.5;
    const headerTitle = sanitizeXmlText(
      listData.title ||
        (listData.ordered
          ? isVietnamese ? 'TRÌNH TỰ THỰC HIỆN' : 'STEP-BY-STEP'
          : isVietnamese ? 'ĐIỂM CHÍNH' : 'KEY POINTS')
    );
    const headerFg = getContrastingTextColor(palette.primary);

    // Panel header bar + Signal Amber accent hairline
    slide.addShape(rectShape, {
      x: position.x,
      y: position.y,
      w: position.w,
      h: headerH,
      fill: { color: palette.primary },
      line: { color: palette.primary, width: 0 },
    });
    slide.addShape(rectShape, {
      x: position.x,
      y: position.y + headerH - 0.04,
      w: position.w,
      h: 0.04,
      fill: { color: tokens.accentAmber },
      line: { color: tokens.accentAmber, width: 0 },
    });
    slide.addText(headerTitle, {
      x: position.x + 0.16,
      y: position.y + 0.03,
      w: Math.max(1.0, position.w - 0.32),
      h: headerH - 0.08,
      fontSize: 15,
      bold: true,
      color: headerFg,
      fontFace: 'Arial',
      align: 'left',
      valign: 'middle',
      wrap: true,
    });

    // Inner styled cards for each list item (strictly bounded above bottom edge & caption)
    const innerX = position.x + 0.18;
    const innerY = position.y + headerH + 0.14;
    const innerW = Math.max(1.2, position.w - 0.36);
    const usableInnerH = Math.max(0.5, position.h - headerH - 0.22);

    const allItems = listData.items
      .map((item) => sanitizeXmlText(typeof item === 'string' ? item : String(item ?? '')).trim())
      .filter(Boolean);
    const visibleItems = allItems.slice(0, 7);
    const hiddenCount = Math.max(0, allItems.length - visibleItems.length);
    const overflowIndicatorH = hiddenCount > 0 ? 0.26 : 0;
    const cardsBudgetH = Math.max(
      0.35,
      usableInnerH - (hiddenCount > 0 ? overflowIndicatorH + 0.06 : 0)
    );

    const count = visibleItems.length;
    const baseGapY = count <= 3 ? 0.16 : 0.1;
    const gapY =
      count > 1 && baseGapY * (count - 1) > cardsBudgetH * 0.28
        ? (cardsBudgetH * 0.22) / (count - 1)
        : baseGapY;
    const maxItemH = count <= 3 ? 1.32 : count <= 4 ? 1.04 : 0.84;
    const rawItemH = (cardsBudgetH - gapY * Math.max(0, count - 1)) / Math.max(1, count);
    const itemH = Math.max(0.24, Math.min(maxItemH, rawItemH));
    const totalCardsH = itemH * count + gapY * Math.max(0, count - 1);
    const startY = innerY + Math.max(0, (cardsBudgetH - totalCardsH) / 2);

    const itemFill = darkBg ? '0F172A' : 'FFFFFF';
    const itemBorder = darkBg
      ? '64748B'
      : isDarkColor(tokens.cardBorder)
        ? 'CBD5E1'
        : tokens.cardBorder;
    const itemTextColor = darkBg
      ? 'F8FAFC'
      : isDarkColor(palette.text)
        ? palette.text
        : getContrastingTextColor(itemFill);
    const itemFontSize = count >= 6 || itemH < 0.45 ? 14 : count >= 5 ? 15 : 16.5;
    const accentColors = [tokens.accentTeal, palette.primary, tokens.accentAmber];

    visibleItems.forEach((itemText, idx) => {
      const y = startY + idx * (itemH + gapY);
      const accent = listData.ordered ? tokens.accentAmber : accentColors[idx % accentColors.length];

      // Card body
      slide.addShape(rectShape, {
        x: innerX,
        y,
        w: innerW,
        h: itemH,
        fill: { color: itemFill },
        line: { color: itemBorder, width: 1.25 },
      });

      // Left accent bar
      slide.addShape(rectShape, {
        x: innerX,
        y,
        w: 0.08,
        h: itemH,
        fill: { color: accent },
        line: { color: accent, width: 0 },
      });

      // Ordered numeric badge or crisp marker badge (avoiding double-numbering unordered items!)
      const badgeSize = Math.min(0.32, Math.max(0.2, itemH - 0.08));
      const badgeX = innerX + 0.18;
      const badgeY = y + (itemH - badgeSize) / 2;
      if (listData.ordered) {
        slide.addText(String(idx + 1), {
          x: badgeX,
          y: badgeY,
          w: badgeSize,
          h: badgeSize,
          fontSize: 12,
          bold: true,
          color: getContrastingTextColor(accent),
          fill: { color: accent },
          fontFace: 'Arial',
          align: 'center',
          valign: 'middle',
        });
      } else {
        slide.addShape(rectShape, {
          x: badgeX + 0.08,
          y: y + itemH / 2 - 0.07,
          w: 0.14,
          h: 0.14,
          fill: { color: accent },
          line: { color: accent, width: 0 },
        });
      }

      const textX = listData.ordered ? badgeX + badgeSize + 0.12 : badgeX + 0.32;
      slide.addText(itemText, {
        x: textX,
        y: y + 0.03,
        w: Math.max(0.8, innerX + innerW - textX - 0.12),
        h: Math.max(0.2, itemH - 0.06),
        fontSize: itemFontSize,
        color: itemTextColor,
        fontFace: 'Arial',
        align: 'left',
        valign: 'middle',
        wrap: true,
      });
    });

    if (hiddenCount > 0) {
      const indicatorY = Math.min(
        position.y + position.h - overflowIndicatorH - 0.04,
        startY + totalCardsH + 0.05
      );
      const overflowLabel = isVietnamese
        ? `... và ${hiddenCount} mục khác`
        : `... and ${hiddenCount} more`;
      slide.addText(sanitizeXmlText(overflowLabel), {
        x: innerX,
        y: indicatorY,
        w: innerW,
        h: overflowIndicatorH,
        fontSize: 12,
        italic: true,
        color: darkBg ? 'CBD5E1' : '475569',
        fontFace: 'Arial',
        align: 'right',
        valign: 'middle',
        wrap: true,
      });
    }
  }

  /**
   * Compute lecture-hall bullet font size (22pt default; gently scale down to 20pt when dense,
   * and smoothly down toward a 15pt floor if bullets + paragraph spacing would overflow `boxH`).
   */
  private resolveBulletFontSize(
    bullets: string[],
    typographyPt: Record<string, unknown> | undefined,
    hasVisual: boolean,
    hasCallouts: boolean,
    boxW?: number,
    boxH?: number
  ): number {
    let fontSize = clampPt(typographyPt?.bullets, 20, 24, 22);

    // Keep split columns clean without overflowing vertically
    if (hasVisual && fontSize > 22) {
      fontSize = 22;
    }

    const longBulletCount = bullets.filter((b) => b.length > 55).length;
    const totalChars = bullets.reduce((sum, b) => sum + b.length, 0);

    if (
      (bullets.length > 5 && longBulletCount >= 2) ||
      totalChars > 380 ||
      (hasCallouts && bullets.length >= 4) ||
      (hasVisual && bullets.length >= 4 && totalChars > 260)
    ) {
      fontSize = Math.min(fontSize, 20);
    }

    fontSize = Math.max(20, fontSize);

    if (
      typeof boxW === 'number' &&
      typeof boxH === 'number' &&
      Number.isFinite(boxW) &&
      Number.isFinite(boxH) &&
      boxW > 0 &&
      boxH > 0 &&
      bullets.length > 0
    ) {
      const minBulletFontSize = 15;
      const usablePt = Math.max(36, boxW * 72 - 18);
      for (let fs = fontSize; fs >= minBulletFontSize; fs--) {
        const cpl = Math.max(8, Math.floor(usablePt / (0.52 * fs)));
        const paraGapPt = fs < 18 ? 4 : fs < 20 ? 6 : 8;
        let totalPt = 0;
        for (let i = 0; i < bullets.length; i++) {
          const clean = bullets[i].replace(/^(?:-\s+|–\s+)/, '').trim();
          const lines = Math.max(1, Math.ceil(clean.length / cpl));
          totalPt += lines * fs * 1.2 + (i < bullets.length - 1 ? paraGapPt : 0);
        }
        if (totalPt / 72 <= boxH) {
          return fs;
        }
      }
      return minBulletFontSize;
    }

    return fontSize;
  }

  /**
   * Allocate vertical space inside `body` between bullet list and optional callout boxes.
   */
  private allocateBodyRegions(
    body: BoxRect,
    hasBullets: boolean,
    defBox: { label: string; text: string } | null,
    remBox: { label: string; items: string[] } | null
  ): { bulletsBox: BoxRect; defRect: BoxRect | null; remRect: BoxRect | null } {
    if (!defBox && !remBox) {
      return { bulletsBox: { ...body }, defRect: null, remRect: null };
    }

    const gap = 0.14;
    const charsPerLine = Math.max(24, Math.floor((body.w - 0.35) * 7.8));

    let defHeight = 0;
    if (defBox) {
      const lines = Math.max(1, Math.ceil(defBox.text.length / charsPerLine));
      defHeight = Math.min(1.55, Math.max(0.95, 0.48 + lines * 0.27));
    }

    let remHeight = 0;
    if (remBox) {
      const totalLines = remBox.items.reduce(
        (sum, item) => sum + Math.max(1, Math.ceil((item.length + 2) / charsPerLine)),
        0
      );
      remHeight = Math.min(1.75, Math.max(1.0, 0.48 + totalLines * 0.25));
    }

    const calloutCount = (defBox ? 1 : 0) + (remBox ? 1 : 0);
    const totalGaps = (hasBullets ? calloutCount : calloutCount - 1) * gap;
    let totalCalloutsHeight = defHeight + remHeight + totalGaps;

    if (hasBullets) {
      const minBulletsHeight = Math.min(body.h * 0.58, 3.0);
      const maxCalloutsHeight = Math.max(1.0, body.h - minBulletsHeight);
      if (totalCalloutsHeight > maxCalloutsHeight) {
        const scale = (maxCalloutsHeight - totalGaps) / Math.max(0.1, defHeight + remHeight);
        defHeight *= scale;
        remHeight *= scale;
        totalCalloutsHeight = maxCalloutsHeight;
      }
    }

    const bulletsHeight = hasBullets ? Math.max(1.2, body.h - totalCalloutsHeight) : 0;
    const bulletsBox: BoxRect = {
      x: body.x,
      y: body.y,
      w: body.w,
      h: bulletsHeight,
    };

    let cursorY = hasBullets ? body.y + bulletsHeight + gap : body.y;
    let defRect: BoxRect | null = null;
    let remRect: BoxRect | null = null;

    if (defBox) {
      defRect = { x: body.x, y: cursorY, w: body.w, h: defHeight };
      cursorY += defHeight + gap;
    }

    if (remBox) {
      remRect = { x: body.x, y: cursorY, w: body.w, h: remHeight };
    }

    return { bulletsBox, defRect, remRect };
  }

  /**
   * Render a styled callout card with soft tinted background and colored left accent bar.
   */
  private addCalloutBox(
    slide: Slide,
    label: string,
    lines: string[],
    rect: BoxRect,
    style: CalloutStyle,
    palette: ColorPalette,
    prefixItems: boolean,
    darkBg: boolean = false
  ): void {
    const rectShape = this.pres.ShapeType?.rect ?? 'rect';

    // Soft tinted fill rectangle with crisp >= 1pt border
    slide.addShape(rectShape, {
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      fill: { color: style.fillColor },
      line: { color: style.borderColor, width: 1.25 },
    });

    // Colored left accent bar (Teal for definitionBox, Amber for rememberBox)
    const accentWidth = 0.1;
    slide.addShape(rectShape, {
      x: rect.x,
      y: rect.y,
      w: accentWidth,
      h: rect.h,
      fill: { color: style.accentColor },
      line: { color: style.accentColor, width: 0 },
    });

    const bodyTextColor =
      darkBg && isDarkColor(palette.text)
        ? getContrastingTextColor(style.fillColor)
        : !darkBg && !isDarkColor(palette.text)
          ? getContrastingTextColor(style.fillColor)
          : palette.text;
    const bodyFontSize = lines.length > 2 || lines.join(' ').length > 150 ? 14 : 15.5;
    const runs: Array<{ text: string; options: Record<string, unknown> }> = [
      {
        text: sanitizeXmlText(label),
        options: {
          bold: true,
          fontSize: 14,
          color: style.labelColor,
          fontFace: 'Arial',
          breakLine: true,
        },
      },
    ];

    for (let i = 0; i < lines.length; i++) {
      const cleanLine = sanitizeXmlText(lines[i]);
      const content = prefixItems ? `▸ ${cleanLine}` : cleanLine;
      runs.push({
        text: content,
        options: {
          fontSize: bodyFontSize,
          color: bodyTextColor,
          fontFace: 'Arial',
          breakLine: i < lines.length - 1,
        },
      });
    }

    slide.addText(runs, {
      x: rect.x + accentWidth + 0.1,
      y: rect.y + 0.05,
      w: Math.max(0.5, rect.w - accentWidth - 0.18),
      h: Math.max(0.4, rect.h - 0.1),
      valign: 'middle',
      margin: [2, 4, 2, 4],
      wrap: true,
    });
  }

  /**
   * Render a native editable PowerPoint table with explicit >= 1pt cell borders,
   * zebra striping, auto-contrasting headers, and accessible OOXML altText (`descr`).
   */
  private addNativeTable(
    slide: Slide,
    tableData: NativeTableData,
    position: BoxRect,
    palette: ColorPalette,
    tokens: SemanticTokens,
    darkBg: boolean,
    altText: string,
    slideOrder: number
  ): void {
    const cleanAltText = sanitizeXmlText(altText) || 'Slide visual';
    this.slideNativeAltTexts.set(slideOrder, {
      ...(this.slideNativeAltTexts.get(slideOrder) || {}),
      tableAlt: cleanAltText,
    });

    let tableRect: BoxRect = { ...position };

    if (tableData.title) {
      const tableTitleColor = darkBg
        ? 'E2E8F0'
        : contrastRatioHex(palette.primary, 'FFFFFF') >= 4.5
          ? palette.primary
          : '1E3A5F';
      slide.addText(sanitizeXmlText(tableData.title), {
        x: position.x,
        y: position.y,
        w: position.w,
        h: 0.4,
        fontSize: 16,
        bold: true,
        color: tableTitleColor,
        fontFace: 'Arial',
        align: 'left',
        valign: 'middle',
        wrap: true,
      });
      tableRect = {
        x: position.x,
        y: position.y + 0.44,
        w: position.w,
        h: Math.max(1.2, position.h - 0.44),
      };
    }

    const colCount = tableData.headers.length;
    const rowCount = tableData.rows.length;
    const maxCellLen = Math.max(
      ...tableData.headers.map((h) => h.length),
      ...tableData.rows.flatMap((r) => r.map((c) => c.length))
    );

    // Scale font cleanly for dense tables (>8 rows: 10–14pt) so 16-row tables never overflow 7.5"
    let fontSize: number;
    if (rowCount > 12) {
      fontSize = 10;
    } else if (rowCount > 10) {
      fontSize = 11;
    } else if (rowCount > 8) {
      fontSize = 12;
    } else if (rowCount >= 6 || colCount >= 4 || maxCellLen > 38) {
      fontSize = 14;
    } else if (rowCount >= 5) {
      fontSize = 15;
    } else {
      fontSize = 16;
    }

    const cellMargin: [number, number, number, number] =
      rowCount > 8 ? [2, 4, 2, 4] : [5, 7, 5, 7];

    const borderColor = darkBg
      ? '475569'
      : isDarkColor(tokens.tableBorder)
        ? 'CBD5E1'
        : tokens.tableBorder;
    const evenRowFill = darkBg ? '1E293B' : 'FFFFFF';
    const oddRowFill = darkBg ? '0F172A' : 'F8FAFC';
    const textColor =
      darkBg && isDarkColor(palette.text)
        ? getContrastingTextColor(evenRowFill)
        : !darkBg && !isDarkColor(palette.text)
          ? getContrastingTextColor(evenRowFill)
          : palette.text;
    const headerTextColor = getContrastingTextColor(palette.primary);

    const tableRows: Array<Array<{ text: string; options: Record<string, unknown> }>> = [];

    // Header row (auto-contrasting text color against palette.primary)
    tableRows.push(
      tableData.headers.map((header) => ({
        text: sanitizeXmlText(header),
        options: {
          bold: true,
          fontSize,
          color: headerTextColor,
          fill: { color: palette.primary },
          fontFace: 'Arial',
          align: 'left',
          valign: 'middle',
          margin: cellMargin,
        },
      }))
    );

    // Zebra-striped body rows
    for (let rIdx = 0; rIdx < tableData.rows.length; rIdx++) {
      const row = tableData.rows[rIdx];
      const rowFill = rIdx % 2 === 0 ? evenRowFill : oddRowFill;
      tableRows.push(
        row.map((cell, cIdx) => ({
          text: sanitizeXmlText(cell),
          options: {
            bold: Boolean(tableData.boldFirstColumn && cIdx === 0),
            fontSize,
            color: textColor,
            fill: { color: rowFill },
            fontFace: 'Arial',
            align: 'left',
            valign: 'middle',
            margin: cellMargin,
          },
        }))
      );
    }

    // Proportional column widths bounded so narrow columns stay compact and wide columns wrap cleanly
    const colWeights = tableData.headers.map((header, cIdx) => {
      const colMaxLen = Math.max(
        header.length,
        ...tableData.rows.map((r) => (r[cIdx] || '').length)
      );
      return Math.min(36, Math.max(8, colMaxLen));
    });
    const totalWeight = colWeights.reduce((sum, w) => sum + w, 0) || colCount;
    const colW = colWeights.map((w) => Number(((w / totalWeight) * tableRect.w).toFixed(3)));
    const allocatedW = colW.reduce((sum, w) => sum + w, 0);
    if (colW.length > 0) {
      colW[colW.length - 1] = Number((colW[colW.length - 1] + (tableRect.w - allocatedW)).toFixed(3));
    }

    const totalRows = tableRows.length;
    const rowH = Number(Math.min(0.48, Math.max(0.22, tableRect.h / totalRows)).toFixed(3));

    slide.addTable(tableRows, {
      x: tableRect.x,
      y: tableRect.y,
      w: tableRect.w,
      colW,
      rowH,
      border: { pt: 1.1, color: borderColor },
      fontFace: 'Arial',
      valign: 'middle',
      autoPage: false,
      objectName: cleanAltText.slice(0, 120),
    });
  }

  /**
   * Build rich speaker notes combining `speakerNotes` and optional pedagogy sections.
   */
  private buildRichSpeakerNotes(data: SlideItem): string {
    const sections: string[] = [];

    if (typeof data.speakerNotes === 'string' && data.speakerNotes.trim().length > 0) {
      sections.push(data.speakerNotes.trim());
    }

    if (Array.isArray(data.guidingQuestions) && data.guidingQuestions.length > 0) {
      const qLines = data.guidingQuestions
        .filter((q) => q && typeof q.question === 'string' && q.question.trim().length > 0)
        .map((q) => {
          const meta = [q.type?.trim(), q.timing?.trim()].filter(Boolean).join(' / ');
          const purpose =
            typeof q.purpose === 'string' && q.purpose.trim().length > 0
              ? ` — Mục đích: ${q.purpose.trim()}`
              : '';
          return `- ${meta ? `(${meta}) ` : ''}${q.question!.trim()}${purpose}`;
        });
      if (qLines.length > 0) {
        sections.push(`[Câu hỏi dẫn dắt]\n${qLines.join('\n')}`);
      }
    }

    if (Array.isArray(data.commonMistakes) && data.commonMistakes.length > 0) {
      const mistakes = data.commonMistakes
        .map((m) => String(m ?? '').trim())
        .filter(Boolean);
      if (mistakes.length > 0) {
        sections.push(`[Lỗi thường gặp]\n${mistakes.map((m) => `- ${m}`).join('\n')}`);
      }
    }

    const selfNote =
      typeof data.selfReadingNote === 'string' ? data.selfReadingNote.trim() : '';
    if (selfNote.length > 0) {
      sections.push(`[Gợi ý tự đọc]\n${selfNote}`);
    } else if (data.selfReadingHint === true) {
      sections.push('[Gợi ý tự đọc]\nSinh viên tự đọc tài liệu tham khảo cho nội dung này.');
    }

    if (data.miniCheck && typeof data.miniCheck === 'object') {
      const q = typeof data.miniCheck.question === 'string' ? data.miniCheck.question.trim() : '';
      const a = typeof data.miniCheck.answer === 'string' ? data.miniCheck.answer.trim() : '';
      const h = typeof data.miniCheck.hint === 'string' ? data.miniCheck.hint.trim() : '';
      const miniLines: string[] = [];
      if (q && a) {
        miniLines.push(`Câu hỏi: ${q}`);
        miniLines.push(`Đáp án: ${a}`);
      } else if (q) {
        miniLines.push(q);
      } else if (a) {
        miniLines.push(`Đáp án: ${a}`);
      }
      if (h) {
        miniLines.push(`Gợi ý: ${h}`);
      }
      if (miniLines.length > 0) {
        sections.push(`[Kiểm tra nhanh]\n${miniLines.join('\n')}`);
      }
    }

    return sanitizeXmlText(sections.join('\n\n'));
  }

  /**
   * Gather on-slide body lines from bulletsOnSlide.
   */
  private collectBodyLines(data: SlideItem, slideType: string): string[] {
    const lines: string[] = [];

    if (Array.isArray(data.bulletsOnSlide) && data.bulletsOnSlide.length > 0) {
      const cleanBullets = data.bulletsOnSlide
        .filter((b): b is string => typeof b === 'string')
        .map((b) => sanitizeXmlText(b).trim())
        .filter(Boolean);
      lines.push(...cleanBullets);
    } else if (
      typeof data.objective === 'string' &&
      data.objective.trim().length > 0 &&
      (slideType === 'title' || slideType === 'session_divider' || slideType === 'section')
    ) {
      const cleanObj = sanitizeXmlText(data.objective).trim();
      if (cleanObj) lines.push(cleanObj);
    }

    if (typeof data.miniCheck?.question === 'string' && lines.length === 0) {
      const cleanQ = sanitizeXmlText(data.miniCheck.question).trim();
      if (cleanQ) lines.push(cleanQ);
    }

    if (
      slideType === 'references' &&
      lines.length === 0 &&
      Array.isArray(data.sources) &&
      data.sources.length > 0
    ) {
      const cleanRefs = data.sources
        .filter((s): s is string => typeof s === 'string')
        .map((s) => sanitizeXmlText(s).trim())
        .filter(Boolean);
      lines.push(...cleanRefs);
    }

    return lines;
  }

  /**
   * Add bullet points to slide with proper word-wrap (`wrap: true`).
   */
  private addBullets(
    slide: Slide,
    bullets: string[],
    position: BoxRect,
    fontSize: number,
    palette: ColorPalette
  ): void {
    const textItems: Array<{ text: string; options: Record<string, unknown> }> = [];
    const darkBg = isDarkColor(palette.background);
    const bulletTextColor =
      darkBg && isDarkColor(palette.text)
        ? getContrastingTextColor(palette.background)
        : !darkBg && !isDarkColor(palette.text)
          ? getContrastingTextColor(palette.background)
          : palette.text;

    for (const rawBullet of bullets) {
      if (typeof rawBullet !== 'string') continue;
      // Check for sub-bullets (require space after dash so negative numbers like "-128 đến +127" stay intact)
      const trimmed = sanitizeXmlText(rawBullet).trim();
      if (!trimmed) continue;
      const isSubBullet = trimmed.startsWith('- ') || trimmed.startsWith('– ');
      const text = isSubBullet ? trimmed.slice(2).trim() : trimmed;
      if (!text) continue;
      const indentLevel = isSubBullet ? 1 : 0;

      textItems.push({
        text,
        options: {
          bullet: true,
          indentLevel,
          fontSize,
          color: bulletTextColor,
          fontFace: 'Arial',
          breakLine: true,
          paraSpaceAfter: fontSize < 18 ? 4 : fontSize < 20 ? 6 : 8,
        },
      });
    }

    if (textItems.length === 0) return;

    slide.addText(textItems, {
      x: position.x,
      y: position.y,
      w: position.w,
      h: position.h,
      valign: 'top',
      wrap: true,
    });
  }

  /**
   * Rasterize author-drawn inline `visual.svg` to PNG while preserving viewBox aspect ratio.
   */
  private async addInlineSvgVisual(
    slide: Slide,
    svgMarkup: string,
    position: BoxRect,
    altText: string,
    palette: ColorPalette,
    darkBg: boolean = false
  ): Promise<void> {
    try {
      const rawDims = measureImageDimensions(svgMarkup, 'svg') ?? { width: 800, height: 450 };
      const aspect = rawDims.width / Math.max(1, rawDims.height);
      let targetW = Math.max(800, Math.round(rawDims.width));
      let targetH = Math.round(targetW / Math.max(0.05, aspect));
      if (targetW > 1400) {
        targetW = 1400;
        targetH = Math.round(targetW / Math.max(0.05, aspect));
      }
      if (targetH > 1050) {
        targetH = 1050;
        targetW = Math.max(200, Math.round(targetH * aspect));
      }
      if (targetH < 120) {
        targetH = 120;
        targetW = Math.min(1600, Math.round(targetH * aspect));
      }

      const raster = await this.rasterizeSvgToPng(svgMarkup, targetW, targetH);
      const dataUri = `image/png;base64,${raster.png.toString('base64')}`;
      const intrinsicW = raster.width / 96;
      const intrinsicH = raster.height / 96;

      slide.addImage({
        data: dataUri,
        x: position.x,
        y: position.y,
        w: intrinsicW,
        h: intrinsicH,
        altText: sanitizeXmlText(altText) || 'Slide visual',
        sizing: {
          type: 'contain',
          w: position.w,
          h: position.h,
        },
      });
    } catch (error) {
      console.warn('Failed to rasterize inline visual.svg:', error);
      const darkFallbackFill = palette.background.toUpperCase() === '283548' ? '162032' : '283548';
      slide.addText('[Visual: Unable to embed]', {
        x: position.x,
        y: position.y,
        w: position.w,
        h: position.h,
        align: 'center',
        valign: 'middle',
        color: darkBg ? 'CBD5E1' : '4A6572',
        fontSize: 14,
        fill: { color: darkBg ? darkFallbackFill : 'F5F5F5' },
        wrap: true,
      });
    }
  }

  /**
   * Embed a validated local PNG/JPEG file from `visual.imageFile` with contain sizing.
   */
  private addLoadedImageVisual(
    slide: Slide,
    image: LoadedImageFile,
    position: BoxRect,
    altText: string
  ): void {
    const dataUri = `image/${image.mime};base64,${image.bytes.toString('base64')}`;
    const intrinsicW = image.width ? image.width / 96 : position.w;
    const intrinsicH = image.height ? image.height / 96 : position.h;

    slide.addImage({
      data: dataUri,
      x: position.x,
      y: position.y,
      w: intrinsicW,
      h: intrinsicH,
      altText: sanitizeXmlText(altText) || 'Slide visual',
      sizing: {
        type: 'contain',
        w: position.w,
        h: position.h,
      },
    });
  }

  /**
   * Embed visual to slide as a genuine high-DPI PNG (`image/png;base64,...`) with real altText
   * and aspect-ratio-preserving contain sizing — NEVER passing raw SVG XML to PptxGenJS `.png`.
   */
  private async addVisual(
    slide: Slide,
    visual: GeneratorResult,
    position: BoxRect,
    altText: string,
    palette: ColorPalette,
    darkBg: boolean = false
  ): Promise<void> {
    try {
      let dataUri: string;
      let dims: { width: number; height: number } | null;

      if (visual.format === 'svg') {
        const svgData = await readFile(visual.path, 'utf-8');
        const svgDims = measureImageDimensions(svgData, 'svg', visual.width, visual.height) ?? {
          width: 800,
          height: 450,
        };
        const raster = await this.rasterizeSvgToPng(svgData, svgDims.width, svgDims.height);
        dataUri = `image/png;base64,${raster.png.toString('base64')}`;
        dims = { width: raster.width, height: raster.height };
      } else {
        const imgData = await readFile(visual.path);
        if (visual.format === 'png') {
          if (imgData.length >= 24 && imgData.subarray(0, 8).equals(PNG_SIGNATURE)) {
            dataUri = `image/png;base64,${imgData.toString('base64')}`;
            dims = measureImageDimensions(imgData, 'png', visual.width, visual.height);
          } else {
            // Guard against mislabeled SVG bytes stored in a .png file
            const textHead = imgData.subarray(0, 256).toString('utf-8').trim();
            if (textHead.startsWith('<svg') || textHead.startsWith('<?xml')) {
              const svgText = imgData.toString('utf-8');
              const svgDims = measureImageDimensions(svgText, 'svg', visual.width, visual.height) ?? {
                width: 800,
                height: 450,
              };
              const raster = await this.rasterizeSvgToPng(svgText, svgDims.width, svgDims.height);
              dataUri = `image/png;base64,${raster.png.toString('base64')}`;
              dims = { width: raster.width, height: raster.height };
            } else {
              const fallbackPng = encodeFallbackCardPng(visual.width || 800, visual.height || 450);
              dataUri = `image/png;base64,${fallbackPng.toString('base64')}`;
              dims = { width: visual.width || 800, height: visual.height || 450 };
            }
          }
        } else {
          dataUri = `image/jpeg;base64,${imgData.toString('base64')}`;
          dims =
            measureJpegDimensions(imgData) ??
            measureImageDimensions(imgData, 'jpeg', visual.width, visual.height);
        }
      }

      const intrinsicW = dims ? dims.width / 96 : position.w;
      const intrinsicH = dims ? dims.height / 96 : position.h;

      slide.addImage({
        data: dataUri,
        x: position.x,
        y: position.y,
        w: intrinsicW,
        h: intrinsicH,
        altText: sanitizeXmlText(altText) || 'Slide visual',
        sizing: {
          type: 'contain',
          w: position.w,
          h: position.h,
        },
      });
    } catch (error) {
      console.warn(`Failed to embed visual: ${visual.path}`, error);

      const darkFallbackFill = palette.background.toUpperCase() === '283548' ? '162032' : '283548';
      slide.addText('[Visual: Unable to embed]', {
        x: position.x,
        y: position.y,
        w: position.w,
        h: position.h,
        align: 'center',
        valign: 'middle',
        color: darkBg ? 'CBD5E1' : '4A6572',
        fontSize: 14,
        fill: { color: darkBg ? darkFallbackFill : 'F5F5F5' },
        wrap: true,
      });
    }
  }

  /**
   * Inject OOXML `descr="..."` altText onto native `<p:graphicFrame>` tables and
   * native list container shapes (PptxGenJS only writes `descr` on `addImage`/`addChart`).
   */
  private async finalizePptxBuffer(): Promise<Buffer> {
    const rawBuf = (await this.pres.write({ outputType: 'nodebuffer' })) as Buffer;
    if (this.slideNativeAltTexts.size === 0) {
      return rawBuf;
    }

    try {
      const zipModName = 'jszip';
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const zipMod: any = await import(zipModName);
      const JSZip = zipMod.default || zipMod;
      const zip = await JSZip.loadAsync(rawBuf);
      let modified = false;

      for (const [slideOrder, record] of this.slideNativeAltTexts.entries()) {
        const entryPath = `ppt/slides/slide${slideOrder}.xml`;
        const fileObj = zip.file(entryPath);
        if (!fileObj) continue;

        let xml: string = await fileObj.async('string');
        const original = xml;

        if (record.tableAlt) {
          const safeDescr = escapeXmlAttr(record.tableAlt);
          const tableRe =
            /(<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr\b)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?>)/g;
          let tableReplaced = false;
          xml = xml.replace(tableRe, (full, prefix: string, attrBody: string, close: string) => {
            if (tableReplaced || hasXmlAttr(attrBody, 'descr')) return full;
            tableReplaced = true;
            return `${prefix}${attrBody} descr="${safeDescr}"${close}`;
          });
        }

        if (record.listContainerName && record.listAlt) {
          const rawName = sanitizeXmlText(record.listContainerName);
          const safeName = escapeXmlAttr(rawName);
          const safeDescr = escapeXmlAttr(record.listAlt);
          const listCNvPrRe = /(<p:cNvPr\b)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?>)/g;
          let listReplaced = false;
          xml = xml.replace(listCNvPrRe, (full, prefix: string, attrBody: string, close: string) => {
            if (listReplaced) return full;
            const nodeName = getXmlAttr(attrBody, 'name');
            if (nodeName !== safeName && nodeName !== rawName) {
              return full;
            }
            listReplaced = true;
            if (hasXmlAttr(attrBody, 'descr')) {
              return full;
            }
            return `${prefix}${attrBody} descr="${safeDescr}"${close}`;
          });
        }

        if (xml !== original) {
          zip.file(entryPath, xml);
          modified = true;
        }
      }

      if (!modified) {
        return rawBuf;
      }
      return (await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })) as Buffer;
    } catch {
      return rawBuf;
    }
  }

  /**
   * Save presentation to file.
   */
  async save(outputPath: string): Promise<BuildResult> {
    const finalBuf = await this.finalizePptxBuffer();
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, finalBuf);

    return {
      path: outputPath,
      slides: this.slideCount,
    };
  }

  /**
   * Get presentation as buffer.
   */
  async toBuffer(): Promise<Buffer> {
    return this.finalizePptxBuffer();
  }

  /**
   * Get presentation as base64.
   */
  async toBase64(): Promise<string> {
    const buf = await this.finalizePptxBuffer();
    return buf.toString('base64');
  }
}

/**
 * Build and save presentation from JSON.
 */
export async function buildPresentation(
  jsonData: SlideData,
  visualMap: Map<number, GeneratorResult>,
  outputPath: string,
  config?: BuilderConfig
): Promise<BuildResult> {
  const builder = new SlideBuilder(config);
  await builder.build(jsonData, visualMap);
  return builder.save(outputPath);
}

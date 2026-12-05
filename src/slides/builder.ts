/**
 * Slide Builder - Main class for building PowerPoint presentations using PptxGenJS.
 */

import PptxGenJSModule from 'pptxgenjs';
import { readFile } from 'fs/promises';
import { resolveEffectiveLayout, shouldShowVisual, type BoxRect } from './layouts.js';
import { getTheme, createTheme, parseColor, type ColorPalette } from './themes.js';
import type { SlideData, SlideItem, SlideVisual } from '../schema-validator.js';
import type { GeneratorResult } from '../visual/base-generator.js';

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

interface NativeTableData {
  title?: string;
  headers: string[];
  rows: string[][];
  boldFirstColumn?: boolean;
}

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const VIETNAMESE_CHAR_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/**
 * Determine whether a hex color is dark using WCAG relative luminance (< 0.4).
 */
export function isDarkColor(hex: string): boolean {
  if (typeof hex !== 'string') return false;
  const clean = hex.trim().replace(/^#/, '');
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9A-Fa-f]{6}$/.test(expanded)) return false;

  const toLinear = (channel: number): number => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };

  const r = toLinear(parseInt(expanded.slice(0, 2), 16));
  const g = toLinear(parseInt(expanded.slice(2, 4), 16));
  const b = toLinear(parseInt(expanded.slice(4, 6), 16));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.4;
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

function measureImageDimensions(
  content: Buffer | string,
  format: 'svg' | 'png',
  fallbackW?: number,
  fallbackH?: number
): { width: number; height: number } | null {
  if (format === 'png' && Buffer.isBuffer(content)) {
    if (
      content.length >= 24 &&
      content.subarray(0, 8).equals(PNG_SIGNATURE) &&
      content.subarray(12, 16).toString('ascii') === 'IHDR'
    ) {
      const width = content.readUInt32BE(16);
      const height = content.readUInt32BE(20);
      if (width > 0 && height > 0) {
        return { width, height };
      }
    }
  } else if (format === 'svg' && typeof content === 'string') {
    const svgTagMatch = content.match(/<svg\b[^>]*>/i);
    if (svgTagMatch) {
      const tag = svgTagMatch[0];
      const viewBoxMatch = tag.match(/\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (viewBoxMatch) {
        const vw = Number.parseFloat(viewBoxMatch[1]);
        const vh = Number.parseFloat(viewBoxMatch[2]);
        if (Number.isFinite(vw) && Number.isFinite(vh) && vw > 0 && vh > 0) {
          return { width: vw, height: vh };
        }
      }
      const wMatch = tag.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
      const hMatch = tag.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
      if (wMatch && hMatch) {
        const sw = Number.parseFloat(wMatch[1]);
        const sh = Number.parseFloat(hMatch[1]);
        if (Number.isFinite(sw) && Number.isFinite(sh) && sw > 0 && sh > 0) {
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

export class SlideBuilder {
  private pres: PptxInstance;
  private palette: ColorPalette;
  private deckPalette: ColorPalette;
  private deckDefaultStyle?: Record<string, unknown>;
  private themeOverridden: boolean = false;
  private config: BuilderConfig;
  private slideCount: number = 0;

  constructor(config: BuilderConfig = {}) {
    this.config = config;
    this.pres = new PptxGenJS();

    // Set presentation metadata
    this.pres.author = config.author || 'JSON2Slides';
    this.pres.company = config.company || '';
    this.pres.subject = config.subject || 'Generated Presentation';

    // Set layout to 16:9 widescreen (13.33" x 7.5") matching layouts.ts coordinates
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
    visualMap: Map<number, GeneratorResult> = new Map()
  ): Promise<void> {
    // Set title (supports Stage 4A batch wrapper where deckName may be omitted)
    this.pres.title = jsonData.deckName || 'Untitled';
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

    // Add slides
    for (const slideData of jsonData.slides || []) {
      await this.addSlide(slideData, visualMap);
    }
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
    const isOpeningOrDivider =
      slideType === 'title' || slideType === 'session_divider' || slideType === 'section';

    // Resolve per-slide colorPalette (slide.style.colorPalette > deckPalette > theme)
    const styleObj =
      data.style && typeof data.style === 'object'
        ? (data.style as Record<string, unknown>)
        : undefined;
    const slidePalette: ColorPalette =
      !this.themeOverridden && styleObj?.colorPalette
        ? { ...this.deckPalette, ...extractValidPalette(styleObj.colorPalette) }
        : { ...this.deckPalette };

    const defaultTypographyPt =
      this.deckDefaultStyle?.typographyPt && typeof this.deckDefaultStyle.typographyPt === 'object'
        ? (this.deckDefaultStyle.typographyPt as Record<string, unknown>)
        : undefined;
    const slideTypographyPt =
      styleObj?.typographyPt && typeof styleObj.typographyPt === 'object'
        ? (styleObj.typographyPt as Record<string, unknown>)
        : undefined;
    const typographyPt =
      defaultTypographyPt || slideTypographyPt
        ? { ...(defaultTypographyPt || {}), ...(slideTypographyPt || {}) }
        : undefined;

    const darkBg = isDarkColor(slidePalette.background);

    // Resolve visual presence & non-overlapping effective layout (prefer native editable PPTX tables)
    const visualResult = visualMap.get(slideNum);
    const nativeTable = this.extractNativeTableData(data.visual);
    const hasVisual = shouldShowVisual(slideType, Boolean(nativeTable || visualResult));
    const layout = resolveEffectiveLayout(slideType, hasVisual);

    const slide = this.pres.addSlide();
    this.slideCount++;

    // Set background color
    slide.background = { color: slidePalette.background };

    // Optional session/section metadata header on divider slides
    if (
      (slideType === 'session_divider' || slideType === 'section') &&
      (data.session || data.section)
    ) {
      const metaLabel = [data.session, data.section].filter(Boolean).join(' • ');
      slide.addText(metaLabel, {
        x: hasVisual ? layout.title.x : 0.5,
        y: hasVisual ? 1.15 : 1.55,
        w: hasVisual ? layout.title.w : 12.33,
        h: 0.45,
        fontSize: 16,
        bold: true,
        color: slidePalette.secondary,
        fontFace: 'Arial',
        align: hasVisual ? 'left' : 'center',
        valign: 'middle',
      });
    }

    // Add title (32–40pt lecture-hall scale)
    if (data.title) {
      const titleFontSize = isOpeningOrDivider
        ? clampPt(typographyPt?.h1, 32, hasVisual ? 36 : 40, layout.title.fontSize)
        : clampPt(typographyPt?.h2, 32, 40, layout.title.fontSize);

      slide.addText(data.title, {
        x: layout.title.x,
        y: layout.title.y,
        w: layout.title.w,
        h: layout.title.h,
        fontSize: titleFontSize,
        bold: layout.title.bold,
        color: slidePalette.primary,
        fontFace: 'Arial',
        align: layout.title.align,
        valign: 'middle',
      });
    }

    // Gather body bullets & separate structured callout boxes
    const bodyBullets = this.collectBodyLines(data, slideType);
    const defBox =
      data.definitionBox?.text && data.definitionBox.text.trim().length > 0
        ? {
            label: data.definitionBox.label?.trim() || 'ĐỊNH NGHĨA',
            text: data.definitionBox.text.trim(),
          }
        : null;
    const remItems = Array.isArray(data.rememberBox?.items)
      ? data.rememberBox.items.map((item) => String(item ?? '').trim()).filter(Boolean)
      : [];
    const remBox =
      remItems.length > 0
        ? {
            label: data.rememberBox?.label?.trim() || 'GHI NHỚ',
            items: remItems,
          }
        : null;

    const hasCallouts = Boolean(defBox || remBox);
    const { bulletsBox, defRect, remRect } = this.allocateBodyRegions(
      layout.body,
      bodyBullets.length > 0,
      defBox,
      remBox
    );

    if (bodyBullets.length > 0) {
      if (isOpeningOrDivider) {
        const subtitlePt = clampPt(typographyPt?.body, 20, 24, hasVisual ? 20 : 22);
        slide.addText(bodyBullets.join('\n'), {
          x: bulletsBox.x,
          y: bulletsBox.y,
          w: bulletsBox.w,
          h: bulletsBox.h,
          fontSize: subtitlePt,
          color: slidePalette.secondary,
          fontFace: 'Arial',
          align: hasVisual ? 'left' : 'center',
          valign: 'top',
          paraSpaceAfter: 8,
        });
      } else {
        const bulletFontSize = this.resolveBulletFontSize(
          bodyBullets,
          typographyPt,
          hasVisual,
          hasCallouts
        );
        this.addBullets(slide, bodyBullets, bulletsBox, bulletFontSize, slidePalette);
      }
    }

    // Render definitionBox and rememberBox with light/dark background-aware contrast
    if (defBox && defRect) {
      const defStyle: CalloutStyle = darkBg
        ? {
            fillColor: '1E293B',
            borderColor: '475569',
            accentColor: slidePalette.primary,
            labelColor: 'E2E8F0',
          }
        : {
            fillColor: 'EDF4F8',
            borderColor: 'CBD5E1',
            accentColor: slidePalette.primary,
            labelColor: slidePalette.primary,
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
            borderColor: '78350F',
            accentColor: 'F59E0B',
            labelColor: 'FCD34D',
          }
        : {
            fillColor: 'FEF9E7',
            borderColor: 'FDE68A',
            accentColor: 'D97706',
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

    // Render native editable PPTX table or embed raster/vector visual with caption
    if (hasVisual && (nativeTable || visualResult)) {
      const altText =
        data.visual?.altText?.trim() ||
        data.visual?.description?.trim() ||
        data.title?.trim() ||
        'Slide visual';
      const caption = data.visual?.caption?.trim() || '';
      const captionPt = clampPt(typographyPt?.caption, 14, 16, 14);

      let visualArea: BoxRect = { ...layout.visual };

      // Clean card container behind visual on title slides
      if (slideType === 'title') {
        const rectShape = this.pres.ShapeType?.rect ?? 'rect';
        slide.addShape(rectShape, {
          x: visualArea.x,
          y: visualArea.y,
          w: visualArea.w,
          h: visualArea.h,
          fill: { color: darkBg ? '1E293B' : 'F8FAFC' },
          line: { color: darkBg ? '475569' : 'E2E8F0', width: 1 },
        });
        visualArea = {
          x: visualArea.x + 0.15,
          y: visualArea.y + 0.15,
          w: Math.max(1, visualArea.w - 0.3),
          h: Math.max(1, visualArea.h - 0.3),
        };
      }

      const captionReserve = caption ? 0.52 : 0;
      const visualBox: BoxRect = {
        x: visualArea.x,
        y: visualArea.y,
        w: visualArea.w,
        h: Math.max(1.5, visualArea.h - captionReserve),
      };

      if (nativeTable) {
        this.addNativeTable(slide, nativeTable, visualBox, slidePalette, darkBg);
      } else if (visualResult) {
        await this.addVisual(slide, visualResult, visualBox, altText, slidePalette, darkBg);
      }

      if (caption) {
        slide.addText(caption, {
          x: visualArea.x,
          y: visualBox.y + visualBox.h + 0.06,
          w: visualArea.w,
          h: 0.44,
          fontSize: captionPt,
          italic: true,
          color: slidePalette.secondary,
          fontFace: 'Arial',
          align: 'center',
          valign: 'top',
        });
      }
    }

    // Render subtle sources footer on non-title slides when sources are present
    if (slideType !== 'title' && Array.isArray(data.sources)) {
      const cleanSources = data.sources
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean);
      if (cleanSources.length > 0) {
        const joined = cleanSources.join(' • ');
        const prefix = VIETNAMESE_CHAR_RE.test(joined + (data.title || ''))
          ? 'Nguồn: '
          : 'Sources: ';
        const fullText = `${prefix}${joined}`;
        const footerText = fullText.length > 145 ? `${fullText.slice(0, 142)}...` : fullText;

        slide.addText(footerText, {
          x: 0.5,
          y: 7.05,
          w: 11.4,
          h: 0.32,
          fontSize: 10,
          color: darkBg ? '94A3B8' : '64748B',
          fontFace: 'Arial',
          align: 'left',
          valign: 'middle',
        });
      }
    }

    // Add rich speaker notes preserving pedagogy fields
    const richNotes = this.buildRichSpeakerNotes(data);
    if (richNotes) {
      slide.addNotes(richNotes);
    }

    // Add slide number (bottom right)
    slide.slideNumber = {
      x: '95%',
      y: '95%',
      color: slidePalette.secondary,
      fontSize: 10,
    };
  }

  /**
   * Compute lecture-hall bullet font size (22pt default; gently scale down to 20pt when dense).
   */
  private resolveBulletFontSize(
    bullets: string[],
    typographyPt: Record<string, unknown> | undefined,
    hasVisual: boolean,
    hasCallouts: boolean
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
      totalChars > 420 ||
      (hasCallouts && bullets.length >= 4)
    ) {
      fontSize = Math.min(fontSize, 20);
    }

    return Math.max(20, fontSize);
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
    const charsPerLine = Math.max(26, Math.floor((body.w - 0.35) * 8.0));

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

    // Soft tinted fill rectangle
    slide.addShape(rectShape, {
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      fill: { color: style.fillColor },
      line: { color: style.borderColor, width: 0.75 },
    });

    // Colored left accent bar
    const accentWidth = 0.09;
    slide.addShape(rectShape, {
      x: rect.x,
      y: rect.y,
      w: accentWidth,
      h: rect.h,
      fill: { color: style.accentColor },
      line: { color: style.accentColor, width: 0 },
    });

    const bodyTextColor = darkBg && isDarkColor(palette.text) ? 'F1F5F9' : palette.text;
    const bodyFontSize = lines.length > 2 || lines.join(' ').length > 160 ? 14 : 16;
    const runs: Array<{ text: string; options: Record<string, unknown> }> = [
      {
        text: label,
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
      const content = prefixItems ? `▸ ${lines[i]}` : lines[i];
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
    });
  }

  /**
   * Extract structured native PPTX table data for `table` and `comparison` visuals.
   * Returns null when visualSpec lacks non-empty structured rows so callers can fall back to image embedding.
   */
  private extractNativeTableData(visual: SlideVisual | undefined): NativeTableData | null {
    if (!visual) return null;
    const kind = typeof visual.kind === 'string' ? visual.kind.trim().toLowerCase() : '';
    if (kind !== 'table' && kind !== 'comparison') return null;

    const spec =
      visual.visualSpec && typeof visual.visualSpec === 'object' && !Array.isArray(visual.visualSpec)
        ? (visual.visualSpec as Record<string, unknown>)
        : null;
    if (!spec) return null;

    // 1. Structured comparison: comparison.items + comparison.features
    const compRaw = spec.comparison;
    if (compRaw && typeof compRaw === 'object' && !Array.isArray(compRaw)) {
      const comp = compRaw as {
        title?: unknown;
        items?: Array<{ name?: unknown; features?: Record<string, unknown> }>;
        features?: unknown[];
        columns?: unknown[];
        headers?: unknown[];
        rows?: unknown[][];
      };
      const items = Array.isArray(comp.items) ? comp.items : [];
      const features = Array.isArray(comp.features) ? comp.features : [];
      if (items.length > 0 && features.length > 0) {
        const sampleText = [
          String(comp.title ?? ''),
          ...items.map((i) => String(i?.name ?? '')),
          ...features.map((f) => String(f ?? '')),
        ].join(' ');
        const firstColHeader = VIETNAMESE_CHAR_RE.test(sampleText) ? 'Tiêu chí' : 'Feature';
        const headers = [firstColHeader, ...items.map((i) => String(i?.name ?? '').trim())];
        const rows = features.map((feature) => {
          const featureKey = String(feature ?? '').trim();
          const values = items.map((item) => {
            const rawVal = item?.features?.[featureKey];
            return rawVal === undefined || rawVal === null || String(rawVal).trim() === ''
              ? '—'
              : String(rawVal);
          });
          return [featureKey, ...values];
        });
        const title =
          typeof comp.title === 'string' && comp.title.trim().length > 0
            ? comp.title.trim()
            : undefined;
        return { title, headers, rows, boldFirstColumn: true };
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
        const headers = compCols.map((c) => String(c ?? '').trim());
        const rows = compRows.map((row) => {
          const arr = Array.isArray(row) ? row : [row];
          return headers.map((_, idx) => String(arr[idx] ?? ''));
        });
        const title =
          typeof comp.title === 'string' && comp.title.trim().length > 0
            ? comp.title.trim()
            : undefined;
        return { title, headers, rows, boldFirstColumn: true };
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
        const headers = cols.map((c) => String(c ?? '').trim());
        const rows = rawRows.map((row) => {
          const arr = Array.isArray(row) ? row : [row];
          return headers.map((_, idx) => String(arr[idx] ?? ''));
        });
        const title =
          typeof table.title === 'string' && table.title.trim().length > 0
            ? table.title.trim()
            : undefined;
        return { title, headers, rows, boldFirstColumn: false };
      }
    }

    return null;
  }

  /**
   * Render a native editable PowerPoint table directly inside the visual zone.
   */
  private addNativeTable(
    slide: Slide,
    tableData: NativeTableData,
    position: BoxRect,
    palette: ColorPalette,
    darkBg: boolean
  ): void {
    let tableRect: BoxRect = { ...position };

    if (tableData.title) {
      slide.addText(tableData.title, {
        x: position.x,
        y: position.y,
        w: position.w,
        h: 0.4,
        fontSize: 16,
        bold: true,
        color: darkBg ? 'E2E8F0' : palette.primary,
        fontFace: 'Arial',
        align: 'left',
        valign: 'middle',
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
    const fontSize =
      rowCount >= 6 || colCount >= 4 || maxCellLen > 38 ? 14 : rowCount >= 5 ? 15 : 16;

    const borderColor = darkBg ? '475569' : 'CBD5E1';
    const textColor = darkBg && isDarkColor(palette.text) ? 'F1F5F9' : palette.text;
    const evenRowFill = darkBg ? '1E293B' : 'FFFFFF';
    const oddRowFill = darkBg ? '0F172A' : 'F8FAFC';

    const tableRows: Array<Array<{ text: string; options: Record<string, unknown> }>> = [];

    // Header row
    tableRows.push(
      tableData.headers.map((header) => ({
        text: header,
        options: {
          bold: true,
          fontSize,
          color: 'FFFFFF',
          fill: { color: palette.primary },
          fontFace: 'Arial',
          align: 'left',
          valign: 'middle',
          margin: [4, 6, 4, 6],
        },
      }))
    );

    // Zebra-striped body rows
    for (let rIdx = 0; rIdx < tableData.rows.length; rIdx++) {
      const row = tableData.rows[rIdx];
      const rowFill = rIdx % 2 === 0 ? evenRowFill : oddRowFill;
      tableRows.push(
        row.map((cell, cIdx) => ({
          text: cell,
          options: {
            bold: Boolean(tableData.boldFirstColumn && cIdx === 0),
            fontSize,
            color: textColor,
            fill: { color: rowFill },
            fontFace: 'Arial',
            align: 'left',
            valign: 'middle',
            margin: [4, 6, 4, 6],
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
    const rowH = Math.min(0.65, Math.max(0.36, Number((tableRect.h / totalRows).toFixed(3))));

    slide.addTable(tableRows, {
      x: tableRect.x,
      y: tableRect.y,
      w: tableRect.w,
      colW,
      rowH,
      border: { pt: 0.75, color: borderColor },
      fontFace: 'Arial',
      valign: 'middle',
      autoPage: false,
    });
  }

  /**
   * Build rich speaker notes combining `speakerNotes` and optional pedagogy sections
   * (`guidingQuestions`, `commonMistakes`, `selfReadingNote`/`selfReadingHint`, `miniCheck`).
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

    return sections.join('\n\n');
  }

  /**
   * Gather on-slide body lines from bulletsOnSlide (excluding structured callout boxes
   * which are rendered as distinct cards).
   */
  private collectBodyLines(data: SlideItem, slideType: string): string[] {
    const lines: string[] = [];

    if (Array.isArray(data.bulletsOnSlide) && data.bulletsOnSlide.length > 0) {
      lines.push(...data.bulletsOnSlide);
    } else if (
      data.objective &&
      (slideType === 'title' || slideType === 'session_divider' || slideType === 'section')
    ) {
      lines.push(data.objective);
    }

    if (data.miniCheck?.question && lines.length === 0) {
      lines.push(data.miniCheck.question);
    }

    if (
      slideType === 'references' &&
      lines.length === 0 &&
      Array.isArray(data.sources) &&
      data.sources.length > 0
    ) {
      lines.push(...data.sources);
    }

    return lines;
  }

  /**
   * Add bullet points to slide.
   */
  private addBullets(
    slide: Slide,
    bullets: string[],
    position: BoxRect,
    fontSize: number,
    palette: ColorPalette
  ): void {
    const textItems: Array<{ text: string; options: Record<string, unknown> }> = [];

    for (const bullet of bullets) {
      // Check for sub-bullets (starting with -)
      const isSubBullet = bullet.trim().startsWith('-');
      const text = isSubBullet ? bullet.trim().substring(1).trim() : bullet;
      const indentLevel = isSubBullet ? 1 : 0;

      textItems.push({
        text,
        options: {
          bullet: true,
          indentLevel,
          fontSize,
          color: palette.text,
          fontFace: 'Arial',
          breakLine: true,
          paraSpaceAfter: 6,
        },
      });
    }

    slide.addText(textItems, {
      x: position.x,
      y: position.y,
      w: position.w,
      h: position.h,
      valign: 'top',
    });
  }

  /**
   * Add visual to slide with real altText and aspect-ratio-preserving contain sizing.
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
        const base64 = Buffer.from(svgData).toString('base64');
        dataUri = `image/svg+xml;base64,${base64}`;
        dims = measureImageDimensions(svgData, 'svg', visual.width, visual.height);
      } else {
        const imgData = await readFile(visual.path);
        const base64 = imgData.toString('base64');
        const ext = visual.format === 'png' ? 'png' : 'jpeg';
        dataUri = `image/${ext};base64,${base64}`;
        dims = measureImageDimensions(imgData, 'png', visual.width, visual.height);
      }

      const intrinsicW = dims ? dims.width / 96 : position.w;
      const intrinsicH = dims ? dims.height / 96 : position.h;

      slide.addImage({
        data: dataUri,
        x: position.x,
        y: position.y,
        w: intrinsicW,
        h: intrinsicH,
        altText,
        sizing: {
          type: 'contain',
          w: position.w,
          h: position.h,
        },
      });
    } catch (error) {
      console.warn(`Failed to embed visual: ${visual.path}`, error);

      // Add placeholder text instead
      slide.addText('[Visual: Unable to embed]', {
        x: position.x,
        y: position.y,
        w: position.w,
        h: position.h,
        align: 'center',
        valign: 'middle',
        color: palette.secondary,
        fontSize: 14,
        fill: { color: darkBg ? '1E293B' : 'F5F5F5' },
      });
    }
  }

  /**
   * Save presentation to file.
   */
  async save(outputPath: string): Promise<BuildResult> {
    await this.pres.writeFile({ fileName: outputPath });

    return {
      path: outputPath,
      slides: this.slideCount,
    };
  }

  /**
   * Get presentation as buffer.
   */
  async toBuffer(): Promise<Buffer> {
    const output = await this.pres.write({ outputType: 'nodebuffer' });
    return output as Buffer;
  }

  /**
   * Get presentation as base64.
   */
  async toBase64(): Promise<string> {
    const output = await this.pres.write({ outputType: 'base64' });
    return output as string;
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

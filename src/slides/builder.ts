/**
 * Slide Builder - Main class for building PowerPoint presentations using PptxGenJS.
 */

import PptxGenJSModule from 'pptxgenjs';
import { readFile } from 'fs/promises';
import { resolveEffectiveLayout, shouldShowVisual, type BoxRect } from './layouts.js';
import { getTheme, createTheme, parseColor, type ColorPalette } from './themes.js';
import type { SlideData, SlideItem } from '../schema-validator.js';
import type { GeneratorResult } from '../visual/base-generator.js';

// Handle ESM/CJS default export
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PptxGenJS = (PptxGenJSModule as any).default || PptxGenJSModule;

export interface BuilderConfig {
  theme?: string;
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

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const VIETNAMESE_CHAR_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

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

    // Merge deck-level colorPalette unless user explicitly overrode palette or chose a non-default theme
    this.deckPalette = { ...this.palette };
    if (
      !this.config.palette &&
      (!this.config.theme || this.config.theme === 'education') &&
      jsonData.colorPalette
    ) {
      this.deckPalette = {
        ...this.deckPalette,
        ...extractValidPalette(jsonData.colorPalette),
      };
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
    const slidePalette: ColorPalette = !this.config.palette && styleObj?.colorPalette
      ? { ...this.deckPalette, ...extractValidPalette(styleObj.colorPalette) }
      : { ...this.deckPalette };

    const typographyPt =
      styleObj?.typographyPt && typeof styleObj.typographyPt === 'object'
        ? (styleObj.typographyPt as Record<string, unknown>)
        : undefined;

    // Resolve visual presence & non-overlapping effective layout (never drop generated visuals)
    const visualResult = visualMap.get(slideNum);
    const hasVisual = shouldShowVisual(slideType, Boolean(visualResult));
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

    // Render definitionBox and rememberBox as distinct styled callout boxes
    if (defBox && defRect) {
      this.addCalloutBox(
        slide,
        defBox.label,
        [defBox.text],
        defRect,
        {
          fillColor: 'EDF4F8',
          borderColor: 'CBD5E1',
          accentColor: slidePalette.primary,
          labelColor: slidePalette.primary,
        },
        slidePalette,
        false
      );
    }

    if (remBox && remRect) {
      this.addCalloutBox(
        slide,
        remBox.label,
        remBox.items,
        remRect,
        {
          fillColor: 'FEF9E7',
          borderColor: 'FDE68A',
          accentColor: 'D97706',
          labelColor: '92400E',
        },
        slidePalette,
        true
      );
    }

    // Embed visual (with real altText, aspect-ratio contain sizing, optional title card & caption)
    if (hasVisual && visualResult) {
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
          fill: { color: 'F8FAFC' },
          line: { color: 'E2E8F0', width: 1 },
        });
        visualArea = {
          x: visualArea.x + 0.15,
          y: visualArea.y + 0.15,
          w: Math.max(1, visualArea.w - 0.3),
          h: Math.max(1, visualArea.h - 0.3),
        };
      }

      const captionReserve = caption ? 0.52 : 0;
      const imageBox: BoxRect = {
        x: visualArea.x,
        y: visualArea.y,
        w: visualArea.w,
        h: Math.max(1.5, visualArea.h - captionReserve),
      };

      await this.addVisual(slide, visualResult, imageBox, altText, slidePalette);

      if (caption) {
        slide.addText(caption, {
          x: visualArea.x,
          y: imageBox.y + imageBox.h + 0.06,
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
          color: '64748B',
          fontFace: 'Arial',
          align: 'left',
          valign: 'middle',
        });
      }
    }

    // Add speaker notes
    if (data.speakerNotes) {
      slide.addNotes(data.speakerNotes);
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
    prefixItems: boolean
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
          color: palette.text,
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
    palette: ColorPalette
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
        fill: { color: 'F5F5F5' },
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

/**
 * Slide Builder - Main class for building PowerPoint presentations using PptxGenJS.
 */

import PptxGenJSModule from 'pptxgenjs';
import { readFile } from 'fs/promises';
import { getLayout, shouldShowVisual } from './layouts.js';
import { getTheme, createTheme, type ColorPalette } from './themes.js';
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

export class SlideBuilder {
  private pres: PptxInstance;
  private palette: ColorPalette;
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
    const layout = getLayout(slideType);
    const slideNum = data.slideNumber;

    const slide = this.pres.addSlide();
    this.slideCount++;

    // Set background color
    slide.background = { color: this.palette.background };

    // Optional session/section metadata header on divider slides
    if (
      (slideType === 'session_divider' || slideType === 'section') &&
      (data.session || data.section)
    ) {
      const metaLabel = [data.session, data.section].filter(Boolean).join(' • ');
      slide.addText(metaLabel, {
        x: 0.5,
        y: 1.7,
        w: 12.33,
        h: 0.5,
        fontSize: 16,
        bold: true,
        color: this.palette.secondary,
        fontFace: 'Arial',
        align: 'center',
        valign: 'middle',
      });
    }

    // Add title
    if (data.title) {
      slide.addText(data.title, {
        x: layout.title.x,
        y: layout.title.y,
        w: layout.title.w,
        h: layout.title.h,
        fontSize: layout.title.fontSize,
        bold: layout.title.bold,
        color: this.palette.primary,
        fontFace: 'Arial',
        align: layout.title.align,
        valign: 'middle',
      });
    }

    // Check if we have a visual
    const visualResult = visualMap.get(slideNum);
    const hasVisual = shouldShowVisual(slideType, !!visualResult);

    // Expand body across visual area when layout supports visuals but slide has none
    const bodyWidth = hasVisual
      ? layout.body.w
      : layout.visual.w > 0
        ? layout.visual.x + layout.visual.w - layout.body.x
        : layout.body.w;

    // Assemble bullets (plus Stage 4A fallback content if bulletsOnSlide is empty)
    const bodyBullets = this.collectBodyLines(data, slideType);

    if (bodyBullets.length > 0) {
      if (slideType === 'title' || slideType === 'session_divider' || slideType === 'section') {
        // Render divider subtitle centered without bullet markers
        slide.addText(bodyBullets.join('\n'), {
          x: layout.body.x,
          y: layout.body.y,
          w: bodyWidth,
          h: layout.body.h,
          fontSize: 18,
          color: this.palette.secondary,
          fontFace: 'Arial',
          align: 'center',
          valign: 'top',
        });
      } else {
        this.addBullets(slide, bodyBullets, {
          x: layout.body.x,
          y: layout.body.y,
          w: bodyWidth,
          h: layout.body.h,
        });
      }
    }

    // Add visual
    if (hasVisual && visualResult) {
      await this.addVisual(slide, visualResult, layout.visual);
    }

    // Add speaker notes
    if (data.speakerNotes) {
      slide.addNotes(data.speakerNotes);
    }

    // Add slide number (bottom right)
    slide.slideNumber = {
      x: '95%',
      y: '95%',
      color: this.palette.secondary,
      fontSize: 10,
    };
  }

  /**
   * Gather on-slide body lines from bulletsOnSlide and Stage 4A structured boxes when applicable.
   */
  private collectBodyLines(data: SlideItem, slideType: string): string[] {
    const lines: string[] = [];

    if (Array.isArray(data.bulletsOnSlide) && data.bulletsOnSlide.length > 0) {
      lines.push(...data.bulletsOnSlide);
    } else if (data.objective && (slideType === 'title' || slideType === 'session_divider' || slideType === 'section')) {
      lines.push(data.objective);
    }

    if (data.definitionBox?.text) {
      const label = data.definitionBox.label || 'Definition';
      lines.push(`${label}: ${data.definitionBox.text}`);
    }

    if (data.rememberBox?.items && data.rememberBox.items.length > 0) {
      const label = data.rememberBox.label || 'Remember';
      lines.push(`${label}:`);
      for (const item of data.rememberBox.items) {
        lines.push(`- ${item}`);
      }
    }

    if (data.miniCheck?.question && lines.length === 0) {
      lines.push(data.miniCheck.question);
    }

    if (slideType === 'references' && lines.length === 0 && Array.isArray(data.sources) && data.sources.length > 0) {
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
    position: { x: number; y: number; w: number; h: number }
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
          bullet: { type: 'bullet' },
          indentLevel,
          fontSize: 16,
          color: this.palette.text,
          fontFace: 'Arial',
          breakLine: true,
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
   * Add visual to slide.
   */
  private async addVisual(
    slide: Slide,
    visual: GeneratorResult,
    position: { x: number; y: number; w: number; h: number }
  ): Promise<void> {
    try {
      if (visual.format === 'svg') {
        // PptxGenJS supports SVG directly
        const svgData = await readFile(visual.path, 'utf-8');
        const base64 = Buffer.from(svgData).toString('base64');

        slide.addImage({
          data: `image/svg+xml;base64,${base64}`,
          x: position.x,
          y: position.y,
          w: position.w,
          h: position.h,
        });
      } else {
        // PNG image
        const imgData = await readFile(visual.path);
        const base64 = imgData.toString('base64');
        const ext = visual.format === 'png' ? 'png' : 'jpeg';

        slide.addImage({
          data: `image/${ext};base64,${base64}`,
          x: position.x,
          y: position.y,
          w: position.w,
          h: position.h,
        });
      }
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
        color: this.palette.secondary,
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

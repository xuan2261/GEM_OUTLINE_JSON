/**
 * Pipeline - Main orchestration for JSON to Slides conversion.
 */

import { readFile, mkdir } from 'fs/promises';
import { join, dirname, basename, resolve } from 'path';
import { cleanAndParse } from './json-cleaner.js';
import { validateAll, type SlideData, type NormalizedSlideData } from './schema-validator.js';
import { normalizeDeck } from './normalizer.js';
import { batchRouteVisuals, VisualCache, getVisualStats, type GeneratorResult } from './visual/index.js';
import {
  SlideBuilder,
  HtmlBuilder,
  hasNativeHtmlVisual,
  formatInteractiveSlidesContent,
  buildWithInteractiveSlides,
  resolveInteractiveSlidesDir,
  type BuilderConfig,
  type BuildResult,
  type HtmlBuilderConfig,
  type HtmlBuildResult,
  type InteractiveSlidesHtmlEngine,
  type InteractiveSlidesProfile,
} from './slides/index.js';
import { hasNativePptxTable } from './slides/builder.js';

export type OutputFormat = 'pptx' | 'html' | 'both';

const VALID_FORMATS = new Set<OutputFormat>(['pptx', 'html', 'both']);

export interface PipelineConfig {
  skipVisuals?: boolean;
  theme?: string;
  /** Explicitly mark whether `theme` was user/CLI overridden (e.g., `-t education` overrides `theme: "dark"`). */
  themeExplicit?: boolean;
  palette?: Record<string, string>;
  cacheDir?: string;
  verbose?: boolean;
  /** Output format: 'pptx' (default), 'html', or 'both'. */
  format?: OutputFormat;
  /** Enforce Stage 4A academic quality gates during validation. */
  strict?: boolean;
  /** Warn and continue on validation errors instead of failing closed. */
  lenient?: boolean;
  /** HTML engine selector: 'auto' prefers interactive-slides when locally available, else built-in HtmlBuilder. */
  htmlEngine?: InteractiveSlidesHtmlEngine;
  /** Explicit path to local xuan2261/interactive-slides clone or installed skill directory. */
  interactiveSlidesDir?: string;
  /** Profile passed to interactive-slides ('auto' | 'general' | 'hvhq'). */
  interactiveSlidesProfile?: InteractiveSlidesProfile;
  /** Optional BCP-47 language override for interactive-slides ('vi', 'en', ...). */
  interactiveSlidesLang?: string;
}

export interface PipelineResult {
  success: boolean;
  outputPath?: string;
  htmlOutputPath?: string;
  htmlEngineUsed?: 'interactive-slides' | 'builtin';
  interactiveSlidesContentPath?: string;
  slides?: number;
  visuals?: number;
  errors?: string[];
  warnings?: string[];
}

function replaceExtOrAppend(filePath: string, stripPattern: RegExp, newExt: string): string {
  if (stripPattern.test(filePath)) {
    return filePath.replace(stripPattern, newExt);
  }
  return `${filePath}${newExt}`;
}

function slugifyDeckFilename(filePath: string): string {
  const stem = basename(filePath).replace(/\.json$/i, '');
  const slug = stem
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .toLowerCase();
  return slug || 'deck';
}

function resolveOutputPaths(
  inputPath: string,
  outputPath: string | undefined,
  format: OutputFormat
): { pptxOutputPath?: string; htmlOutputPath?: string; baseDir: string } {
  if (format === 'pptx') {
    const pptxOutputPath = outputPath || replaceExtOrAppend(inputPath, /\.json$/i, '.pptx');
    return { pptxOutputPath, baseDir: dirname(pptxOutputPath) };
  }

  if (format === 'html') {
    const htmlOutputPath = outputPath || replaceExtOrAppend(inputPath, /\.json$/i, '.html');
    return { htmlOutputPath, baseDir: dirname(htmlOutputPath) };
  }

  // format === 'both'
  const base = outputPath
    ? outputPath.replace(/\.(pptx|html?)$/i, '')
    : inputPath.replace(/\.json$/i, '');
  const pptxOutputPath = `${base}.pptx`;
  const htmlOutputPath = `${base}.html`;
  return { pptxOutputPath, htmlOutputPath, baseDir: dirname(pptxOutputPath) };
}

class ValidationFailureError extends Error {
  public readonly validationErrors: string[];
  public readonly validationWarnings: string[];

  constructor(errors: string[], warnings: string[]) {
    super(`Validation failed with ${errors.length} error(s): ${errors.join('; ')}`);
    this.name = 'ValidationFailureError';
    this.validationErrors = errors;
    this.validationWarnings = warnings;
  }
}

export class Pipeline {
  private config: PipelineConfig;
  private cache?: VisualCache;
  private logger: (msg: string) => void;

  constructor(config: PipelineConfig = {}) {
    this.config = config;
    this.logger = config.verbose ? console.log : () => {};

    if (!config.skipVisuals && config.cacheDir) {
      this.cache = new VisualCache(config.cacheDir);
    }
  }

  /**
   * Run pipeline on single JSON file.
   */
  async run(
    inputPath: string,
    outputPath?: string,
    runOptions?: { visualDir?: string }
  ): Promise<PipelineResult> {
    this.logger(`Processing: ${inputPath}`);

    try {
      const format: OutputFormat = this.config.format || 'pptx';
      if (!VALID_FORMATS.has(format)) {
        return {
          success: false,
          errors: [`Invalid format '${String(format)}'. Expected one of: pptx, html, both`],
        };
      }

      // Phase 1: Load and validate JSON (fail-closed unless lenient=true)
      this.logger('Phase 1: JSON Validation');
      const { data, warnings } = await this.loadAndValidate(inputPath);

      // Compute final output path(s) early so visuals/ lives beside output, never mutating input dir
      const inputBaseDir = dirname(resolve(inputPath));
      const { pptxOutputPath, htmlOutputPath, baseDir } = resolveOutputPaths(
        inputPath,
        outputPath,
        format
      );
      await mkdir(baseDir, { recursive: true });

      const htmlEngineMode = this.config.htmlEngine || 'auto';
      const detectedInteractiveDir =
        (format === 'html' || format === 'both') && htmlEngineMode !== 'builtin'
          ? resolveInteractiveSlidesDir(this.config.interactiveSlidesDir)
          : null;
      if ((format === 'html' || format === 'both') && htmlEngineMode === 'interactive-slides' && !detectedInteractiveDir) {
        throw new Error(
          'interactive-slides HTML engine requested (--html-engine interactive-slides) but installation was not found. ' +
            'Pass --interactive-slides-dir <dir>, set INTERACTIVE_SLIDES_DIR, or clone https://github.com/xuan2261/interactive-slides.'
        );
      }
      const willUseInteractiveSlidesForHtmlOnly = format === 'html' && detectedInteractiveDir !== null;

      // Phase 2: Generate visuals
      let visualMap = new Map<number, GeneratorResult>();
      if (!this.config.skipVisuals && !willUseInteractiveSlidesForHtmlOnly) {
        this.logger('Phase 2: Visual Generation');
        const visualDir = runOptions?.visualDir || join(baseDir, 'visuals');
        visualMap = await this.generateVisuals(data, visualDir, format, inputBaseDir);
        this.logger(`Generated ${visualMap.size} visuals`);
      } else {
        this.logger(
          willUseInteractiveSlidesForHtmlOnly
            ? 'Phase 2: Skipped browser rasterization (interactive-slides native HTML/SVG engine)'
            : 'Phase 2: Skipped (--skip-visuals)'
        );
      }

      // Phase 3: Render slides
      this.logger(`Phase 3: Slide Rendering (${format})`);
      let pptxResult: BuildResult | undefined;
      let htmlResult:
        | (HtmlBuildResult & {
            htmlEngineUsed?: 'interactive-slides' | 'builtin';
            interactiveSlidesContentPath?: string;
          })
        | undefined;

      if ((format === 'pptx' || format === 'both') && pptxOutputPath) {
        pptxResult = await this.renderSlides(data, visualMap, pptxOutputPath, inputBaseDir);
        this.logger(`Output PPTX: ${pptxResult.path}`);
      }

      if ((format === 'html' || format === 'both') && htmlOutputPath) {
        htmlResult = await this.renderHtmlSlides(
          data,
          visualMap,
          htmlOutputPath,
          inputBaseDir,
          detectedInteractiveDir
        );
        this.logger(
          `Output HTML (${htmlResult.htmlEngineUsed || 'builtin'}): ${htmlResult.path}`
        );
      }

      const primaryOutput = pptxResult?.path || htmlResult?.path;
      const slideCount = pptxResult?.slides ?? htmlResult?.slides ?? data.slides.length;

      return {
        success: true,
        outputPath: primaryOutput,
        ...(htmlResult ? { htmlOutputPath: htmlResult.path } : {}),
        ...(htmlResult?.htmlEngineUsed ? { htmlEngineUsed: htmlResult.htmlEngineUsed } : {}),
        ...(htmlResult?.interactiveSlidesContentPath
          ? { interactiveSlidesContentPath: htmlResult.interactiveSlidesContentPath }
          : {}),
        slides: slideCount,
        visuals: visualMap.size,
        ...(warnings.length > 0 ? { warnings } : {}),
      };
    } catch (error) {
      if (error instanceof ValidationFailureError) {
        return {
          success: false,
          errors: error.validationErrors,
          ...(error.validationWarnings.length > 0
            ? { warnings: error.validationWarnings }
            : {}),
        };
      }
      const message = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        errors: [message],
      };
    }
  }

  /**
   * Run pipeline on all JSON files in directory.
   * Isolates each deck's visuals under `visuals/<slug>/` so decks never clobber one another.
   */
  async runBatch(inputDir: string, outputDir?: string): Promise<PipelineResult[]> {
    const { glob } = await import('glob');
    const jsonFiles = await glob(join(inputDir, '*.json').replace(/\\/g, '/'));

    this.logger(`Batch mode: ${jsonFiles.length} files found`);

    const finalOutputDir = outputDir || join(inputDir, 'output');
    await mkdir(finalOutputDir, { recursive: true });

    const format: OutputFormat = this.config.format || 'pptx';
    const batchExt = format === 'html' ? '.html' : '.pptx';
    const results: PipelineResult[] = [];
    const usedSlugs = new Map<string, number>();

    for (let i = 0; i < jsonFiles.length; i++) {
      const jsonFile = jsonFiles[i];
      this.logger(`[${i + 1}/${jsonFiles.length}] ${basename(jsonFile)}`);

      const baseSlug = slugifyDeckFilename(jsonFile);
      const count = usedSlugs.get(baseSlug) ?? 0;
      usedSlugs.set(baseSlug, count + 1);
      const uniqueSlug = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;

      const outputPath = join(finalOutputDir, basename(jsonFile).replace(/\.json$/i, batchExt));
      const visualDir = join(finalOutputDir, 'visuals', uniqueSlug);
      const result = await this.run(jsonFile, outputPath, { visualDir });
      results.push(result);
    }

    return results;
  }

  /**
   * Load JSON file, clean, validate (fail-closed by default), and normalize.
   */
  private async loadAndValidate(
    inputPath: string
  ): Promise<{ data: NormalizedSlideData; warnings: string[] }> {
    const rawJson = await readFile(inputPath, 'utf-8');
    const data = cleanAndParse<SlideData>(rawJson);

    const { valid, errors, warnings } = validateAll(data, {
      strict: this.config.strict,
    });

    const combinedWarnings = [...warnings];

    if (warnings.length > 0) {
      this.logger(`Validation warnings: ${warnings.length}`);
      for (const warn of warnings.slice(0, 5)) {
        this.logger(`  ⚠ ${warn}`);
      }
    }

    if (!valid && errors.length > 0) {
      if (!this.config.lenient) {
        console.error(`Validation failed (${errors.length} error(s)) for ${inputPath}:`);
        for (const err of errors) {
          console.error(`  ✗ ${err}`);
        }
        throw new ValidationFailureError(errors, combinedWarnings);
      }

      // Lenient mode: warn and continue
      console.warn(
        `Validation errors bypassed (--lenient) for ${inputPath}: ${errors.length} error(s)`
      );
      for (const err of errors) {
        console.warn(`  ⚠ ${err}`);
        combinedWarnings.push(err);
      }
    }

    const normalized = normalizeDeck(data);
    this.logger(`Loaded ${normalized.totalSlides ?? normalized.slides.length} slides`);

    return { data: normalized, warnings: combinedWarnings };
  }

  /**
   * Generate visuals for slides.
   * Skips HTMLGenerator / Puppeteer for structured `table` and `comparison` slides in ALL modes
   * (SlideBuilder renders native `<a:tbl>`, HtmlBuilder renders native `<table>`), and also skips
   * structured `list` visuals in HTML-only mode.
   */
  private async generateVisuals(
    data: SlideData,
    outputDir: string,
    format: OutputFormat = 'pptx',
    baseDir?: string
  ): Promise<Map<number, GeneratorResult>> {
    const targetData: SlideData = {
      ...data,
      slides: (data.slides || []).filter((slide) => {
        if (format === 'html') {
          return !hasNativeHtmlVisual(slide);
        }
        return !hasNativePptxTable(slide);
      }),
    };

    const slidesNeedingVisuals = (targetData.slides || []).filter(
      (slide) => slide.visual && slide.visual.kind && slide.visual.kind !== 'text'
    );

    if (slidesNeedingVisuals.length === 0) {
      this.logger('No external visual assets required');
      return new Map<number, GeneratorResult>();
    }

    await mkdir(outputDir, { recursive: true });

    const stats = getVisualStats(targetData);
    this.logger(`Visual types: ${JSON.stringify(stats)}`);

    const visualMap = await batchRouteVisuals(targetData, outputDir, {
      cache: this.cache,
      baseDir,
      onProgress: (current, total, msg) => {
        if (current % 5 === 0 || current === total) {
          this.logger(`  Visual ${current}/${total}: ${msg}`);
        }
      },
    });

    return visualMap;
  }

  private resolveThemeExplicit(): boolean {
    if (this.config.themeExplicit !== undefined) {
      return this.config.themeExplicit;
    }
    return typeof this.config.theme === 'string' && this.config.theme.trim().length > 0;
  }

  /**
   * Render slides to PowerPoint.
   */
  private async renderSlides(
    data: SlideData,
    visualMap: Map<number, GeneratorResult>,
    outputPath: string,
    baseDir?: string
  ): Promise<BuildResult> {
    const builderConfig: BuilderConfig = {
      theme: this.config.theme || 'education',
      themeExplicit: this.resolveThemeExplicit(),
      palette: this.config.palette,
      baseDir,
    };

    const builder = new SlideBuilder(builderConfig);
    await builder.build(data, visualMap, baseDir);

    return builder.save(outputPath);
  }

  /**
   * Render slides to deterministic offline interactive HTML.
   */
  private async renderHtmlSlides(
    data: SlideData,
    visualMap: Map<number, GeneratorResult>,
    outputPath: string,
    baseDir?: string,
    resolvedInteractiveDir?: string | null
  ): Promise<
    HtmlBuildResult & {
      htmlEngineUsed?: 'interactive-slides' | 'builtin';
      interactiveSlidesContentPath?: string;
    }
  > {
    if (resolvedInteractiveDir) {
      const exported = await formatInteractiveSlidesContent(data, {
        profile: this.config.interactiveSlidesProfile || 'auto',
        lang: this.config.interactiveSlidesLang,
        theme: this.config.theme,
        baseDir,
      });
      const built = await buildWithInteractiveSlides(exported.content, outputPath, {
        interactiveSlidesDir: resolvedInteractiveDir,
        profile: exported.profile,
        lang: exported.lang,
        strict: this.config.strict,
      });
      const { stat } = await import('fs/promises');
      const st = await stat(built.htmlPath);
      return {
        path: built.htmlPath,
        slides: exported.sections,
        bytes: st.size,
        htmlEngineUsed: 'interactive-slides',
        interactiveSlidesContentPath: built.contentPath,
      };
    }

    const htmlConfig: HtmlBuilderConfig & { themeExplicit?: boolean } = {
      theme: this.config.theme,
      themeExplicit: this.resolveThemeExplicit(),
      palette: this.config.palette,
      baseDir,
    };

    const builder = new HtmlBuilder(htmlConfig);
    await builder.build(data, visualMap, baseDir);

    const saved = await builder.save(outputPath);
    return {
      ...saved,
      htmlEngineUsed: 'builtin',
    };
  }
}

/**
 * Convenience function for single file conversion.
 */
export async function convert(
  inputPath: string,
  outputPath?: string,
  options?: PipelineConfig
): Promise<PipelineResult> {
  const pipeline = new Pipeline(options);
  return pipeline.run(inputPath, outputPath);
}

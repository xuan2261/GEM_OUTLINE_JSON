/**
 * Pipeline - Main orchestration for JSON to Slides conversion.
 */

import { readFile, mkdir } from 'fs/promises';
import { join, dirname, basename } from 'path';
import { cleanAndParse } from './json-cleaner.js';
import { validateAll, type SlideData, type NormalizedSlideData } from './schema-validator.js';
import { normalizeDeck } from './normalizer.js';
import { batchRouteVisuals, VisualCache, getVisualStats, type GeneratorResult } from './visual/index.js';
import { SlideBuilder, type BuilderConfig, type BuildResult } from './slides/index.js';

export interface PipelineConfig {
  skipVisuals?: boolean;
  theme?: string;
  palette?: Record<string, string>;
  cacheDir?: string;
  verbose?: boolean;
  /** Enforce Stage 4A academic quality gates during validation. */
  strict?: boolean;
  /** Warn and continue on validation errors instead of failing closed. */
  lenient?: boolean;
}

export interface PipelineResult {
  success: boolean;
  outputPath?: string;
  slides?: number;
  visuals?: number;
  errors?: string[];
  warnings?: string[];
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
  async run(inputPath: string, outputPath?: string): Promise<PipelineResult> {
    this.logger(`Processing: ${inputPath}`);

    try {
      // Phase 1: Load and validate JSON (fail-closed unless lenient=true)
      this.logger('Phase 1: JSON Validation');
      const { data, warnings } = await this.loadAndValidate(inputPath);

      // Compute final output path early so visuals/ lives beside outputPath, never mutating input dir
      const finalOutput = outputPath || inputPath.replace(/\.json$/i, '.pptx');
      await mkdir(dirname(finalOutput), { recursive: true });

      // Phase 2: Generate visuals
      let visualMap = new Map<number, GeneratorResult>();
      if (!this.config.skipVisuals) {
        this.logger('Phase 2: Visual Generation');
        const visualDir = join(dirname(finalOutput), 'visuals');
        visualMap = await this.generateVisuals(data, visualDir);
        this.logger(`Generated ${visualMap.size} visuals`);
      } else {
        this.logger('Phase 2: Skipped (--skip-visuals)');
      }

      // Phase 3: Render slides
      this.logger('Phase 3: Slide Rendering');
      const result = await this.renderSlides(data, visualMap, finalOutput);

      this.logger(`Output: ${result.path}`);

      return {
        success: true,
        outputPath: result.path,
        slides: result.slides,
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
   */
  async runBatch(inputDir: string, outputDir?: string): Promise<PipelineResult[]> {
    const { glob } = await import('glob');
    const jsonFiles = await glob(join(inputDir, '*.json').replace(/\\/g, '/'));

    this.logger(`Batch mode: ${jsonFiles.length} files found`);

    const finalOutputDir = outputDir || join(inputDir, 'output');
    await mkdir(finalOutputDir, { recursive: true });

    const results: PipelineResult[] = [];

    for (let i = 0; i < jsonFiles.length; i++) {
      const jsonFile = jsonFiles[i];
      this.logger(`[${i + 1}/${jsonFiles.length}] ${basename(jsonFile)}`);

      const outputPath = join(finalOutputDir, basename(jsonFile).replace(/\.json$/i, '.pptx'));
      const result = await this.run(jsonFile, outputPath);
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
    this.logger(`Loaded ${normalized.totalSlides} slides`);

    return { data: normalized, warnings: combinedWarnings };
  }

  /**
   * Generate visuals for all slides.
   */
  private async generateVisuals(
    data: SlideData,
    outputDir: string
  ): Promise<Map<number, GeneratorResult>> {
    await mkdir(outputDir, { recursive: true });

    const stats = getVisualStats(data);
    this.logger(`Visual types: ${JSON.stringify(stats)}`);

    const visualMap = await batchRouteVisuals(data, outputDir, {
      cache: this.cache,
      onProgress: (current, total, msg) => {
        if (current % 5 === 0 || current === total) {
          this.logger(`  Visual ${current}/${total}: ${msg}`);
        }
      },
    });

    return visualMap;
  }

  /**
   * Render slides to PowerPoint.
   */
  private async renderSlides(
    data: SlideData,
    visualMap: Map<number, GeneratorResult>,
    outputPath: string
  ): Promise<BuildResult> {
    const builderConfig: BuilderConfig = {
      theme: this.config.theme || 'education',
      palette: this.config.palette,
    };

    const builder = new SlideBuilder(builderConfig);
    await builder.build(data, visualMap);

    return builder.save(outputPath);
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

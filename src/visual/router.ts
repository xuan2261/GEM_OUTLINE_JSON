/**
 * Visual Router - Route visual specs to appropriate generators.
 */

import { readFile } from 'fs/promises';
import {
  PlaceholderGenerator,
  sanitizeKind,
  type GeneratorResult,
  type VisualSpec,
} from './base-generator.js';
import { MermaidGenerator } from './mermaid-generator.js';
import { CircuitGenerator } from './circuit-generator.js';
import { HTMLGenerator } from './html-generator.js';
import { ImageGenerator } from './image-generator.js';
import { VisualCache } from './cache.js';
import { sanitizeSvg } from '../slides/html-builder.js';
import {
  MAX_SVG_USE_REFS,
  countSvgUseRefs,
  isValidImageFile,
  validateInlineSvgStructure,
} from '../slides/media-utils.js';
import type { SlideData } from '../schema-validator.js';

const STALE_FALLBACK_MARKERS = [
  'Mermaid CLI not available',
  'Puppeteer not available',
  'Placeholder - Visual will be generated',
];

async function isStalePlaceholderSvg(filePath: string): Promise<boolean> {
  if (!filePath.toLowerCase().endsWith('.svg')) return false;
  try {
    const content = await readFile(filePath, 'utf-8');
    return STALE_FALLBACK_MARKERS.some((marker) => content.includes(marker));
  } catch {
    return false;
  }
}

async function hasAuthorProvidedVisual(
  visual: { svg?: unknown; imageFile?: unknown } | undefined,
  baseDir?: string
): Promise<boolean> {
  if (!visual) return false;

  if (typeof visual.svg === 'string' && visual.svg.trim().length > 0) {
    const svgCheck = validateInlineSvgStructure(visual.svg);
    if (svgCheck.ok) {
      const sanitized = sanitizeSvg(svgCheck.svg);
      if (sanitized.trim() && countSvgUseRefs(sanitized) <= MAX_SVG_USE_REFS) {
        return true;
      }
    }
  }

  if (visual.imageFile !== undefined && visual.imageFile !== null) {
    if (await isValidImageFile(visual.imageFile, baseDir)) {
      return true;
    }
  }

  return false;
}

// Generator instances
const generators = {
  circuit: new CircuitGenerator(),
  diagram: new MermaidGenerator('flowchart'),
  flowchart: new MermaidGenerator('flowchart'),
  process: new MermaidGenerator('flowchart'),
  timeline: new MermaidGenerator('timeline'),
  tree: new MermaidGenerator('mindmap'),
  table: new HTMLGenerator('table'),
  comparison: new HTMLGenerator('table'),
  list: new HTMLGenerator('list'),
  image: new ImageGenerator(),
  placeholder: new PlaceholderGenerator(),
};

type GeneratorKind = keyof typeof generators;

/**
 * Route visual to appropriate generator.
 */
export async function routeVisual(
  visual: VisualSpec & { svg?: unknown; imageFile?: unknown },
  outputDir: string,
  slideNumber: number,
  cache?: VisualCache,
  options?: { baseDir?: string }
): Promise<GeneratorResult | null> {
  if (await hasAuthorProvidedVisual(visual, options?.baseDir)) {
    return null;
  }

  const rawKind = visual.kind;
  const kind = rawKind !== undefined && rawKind !== '' ? sanitizeKind(rawKind) : 'text';

  // Skip text-only slides
  if (kind === 'text') {
    return null;
  }

  // Build full spec for generation
  const spec: VisualSpec = {
    ...((visual.visualSpec as Record<string, unknown>) || {}),
    ...(visual.mermaidExport ? { mermaidExport: visual.mermaidExport } : {}),
    ...(visual.sourceAnchor ? { sourceAnchor: visual.sourceAnchor } : {}),
    ...(visual.layoutIntent ? { layoutIntent: visual.layoutIntent } : {}),
    kind,
    description: visual.description || '',
    renderDescription: visual.renderDescription || '',
    mode: visual.mode || 'conceptual',
  };

  // Check cache (ignoring stale error placeholder SVGs)
  if (cache) {
    const cached = await cache.get(spec);
    if (cached && !(await isStalePlaceholderSvg(cached))) {
      return {
        path: cached,
        format: cached.endsWith('.svg') ? 'svg' : 'png',
      };
    }
  }

  // Get appropriate generator (avoid prototype lookups)
  const generator = Object.prototype.hasOwnProperty.call(generators, kind)
    ? generators[kind as GeneratorKind]
    : generators.placeholder;

  try {
    const result = await generator.generate(spec, outputDir, slideNumber);

    // Persist in cache only for genuine rendered visuals (never poison cache with fallback placeholders)
    if (cache && !result.isFallback) {
      await cache.put(spec, result.path);
    }

    return result;
  } catch (error) {
    console.error(`Visual generation failed for ${kind}:`, error);

    // Fall back to placeholder (never cached)
    return generators.placeholder.generate(spec, outputDir, slideNumber);
  }
}

/**
 * Get statistics about visual kinds in deck.
 */
export function getVisualStats(data: SlideData): Record<string, number> {
  const stats: Record<string, number> = {};

  for (const slide of data.slides || []) {
    const kind = slide.visual?.kind || 'none';
    stats[kind] = (stats[kind] || 0) + 1;
  }

  return stats;
}

/**
 * Route all visuals in a deck.
 */
export async function batchRouteVisuals(
  data: SlideData,
  outputDir: string,
  options?: {
    cache?: VisualCache;
    baseDir?: string;
    onProgress?: (current: number, total: number, message: string) => void;
  }
): Promise<Map<number, GeneratorResult>> {
  const { cache, baseDir, onProgress } = options || {};
  const visualMap = new Map<number, GeneratorResult>();
  const slides = data.slides || [];
  const total = slides.length;

  // Ensure cache directory exists
  if (cache) {
    await cache.ensureDir();
  }

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const slideNum = slide.slideNumber;

    if (slide.visual && slide.visual.kind !== 'text') {
      if (await hasAuthorProvidedVisual(slide.visual, baseDir)) {
        if (onProgress) {
          onProgress(i + 1, total, `Slide ${slideNum}`);
        }
        continue;
      }

      try {
        const result = await routeVisual(
          slide.visual as VisualSpec & { svg?: unknown; imageFile?: unknown },
          outputDir,
          slideNum,
          cache,
          { baseDir }
        );

        if (result) {
          visualMap.set(slideNum, result);
        }
      } catch (error) {
        console.warn(`Slide ${slideNum} visual failed:`, error);
      }
    }

    if (onProgress) {
      onProgress(i + 1, total, `Slide ${slideNum}`);
    }
  }

  return visualMap;
}

export { VisualCache };
export type { GeneratorResult, VisualSpec };

/**
 * Normalizer - Normalize visualSpec and deck structure for consistency.
 */

import type { SlideData, NormalizedSlideData, SlideItem, SlideVisual } from './schema-validator.js';
import { validateJsonDepth } from './schema-validator.js';
import { sanitizeKind } from './visual/base-generator.js';

// Default visualSpec structures per kind
const DEFAULT_SPECS: Record<string, Record<string, unknown>> = {
  circuit: { circuit: { components: [], type: 'generic' } },
  diagram: { diagram: { nodes: [], edges: [], layoutHint: 'auto' } },
  flowchart: { flowchart: { nodes: [], edges: [], direction: 'TD' } },
  process: { process: { steps: [] } },
  timeline: { timeline: { events: [] } },
  table: { table: { columns: [], rows: [] } },
  comparison: { comparison: { items: [], features: [] } },
  tree: { tree: { root: '', children: [] } },
  image: { image: { subject: '', style: 'technical illustration' } },
  list: { list: { items: [] } },
  text: {},
};

/**
 * Deep clone an object.
 */
function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripDangerousKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key) || val === undefined) continue;
      clean[key] = stripDangerousKeys(val);
    }
    return clean as T;
  }
  return value;
}

/**
 * Recursively merge plain objects up to `maxDepth` nested levels without mutating inputs.
 * Ignores prototype-pollution keys (`__proto__`, `constructor`, `prototype`).
 */
function mergePlainObjects(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
  maxDepth: number
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(base)) {
    if (DANGEROUS_KEYS.has(key) || value === undefined) continue;
    merged[key] = stripDangerousKeys(deepClone(value));
  }

  for (const [key, value] of Object.entries(override)) {
    if (DANGEROUS_KEYS.has(key) || value === undefined) continue;
    const existing = Object.prototype.hasOwnProperty.call(merged, key) ? merged[key] : undefined;
    if (maxDepth > 0 && isPlainObject(existing) && isPlainObject(value)) {
      merged[key] = mergePlainObjects(existing, value, maxDepth - 1);
    } else {
      merged[key] = stripDangerousKeys(deepClone(value));
    }
  }

  return merged;
}

/**
 * Merge deck-level `defaultStyle` with per-slide `slideStyle` (slide overrides win).
 * Merges top-level keys and up to 2 nested object levels (e.g., `colorPalette`,
 * `typography`, `typographyPt`, `layout`, and `layout.signatureOverlay`).
 */
export function mergeStyle(
  defaultStyle?: Record<string, unknown>,
  slideStyle?: Record<string, unknown>
): Record<string, unknown> | undefined {
  const hasDefault = isPlainObject(defaultStyle);
  const hasSlide = isPlainObject(slideStyle);

  if (!hasDefault && !hasSlide) return undefined;
  if (!hasDefault) return stripDangerousKeys(deepClone(slideStyle!));
  if (!hasSlide) return stripDangerousKeys(deepClone(defaultStyle!));

  return mergePlainObjects(defaultStyle!, slideStyle!, 2);
}

/**
 * Normalize a single visual object and sanitize its kind against path traversal.
 */
export function normalizeVisual(visual: SlideVisual | undefined): SlideVisual {
  if (!visual) return { kind: 'text' };

  const result = deepClone(visual);
  const kind = result.kind !== undefined && result.kind !== '' ? sanitizeKind(result.kind) : 'text';
  const spec =
    result.visualSpec && typeof result.visualSpec === 'object' && !Array.isArray(result.visualSpec)
      ? result.visualSpec
      : {};

  // Get default structure for this kind
  const defaults = Object.prototype.hasOwnProperty.call(DEFAULT_SPECS, kind)
    ? DEFAULT_SPECS[kind]
    : {};

  // Merge defaults with existing spec
  for (const [key, defaultValue] of Object.entries(defaults)) {
    if (!(key in spec)) {
      spec[key] = deepClone(defaultValue);
    } else if (
      typeof defaultValue === 'object' &&
      defaultValue !== null &&
      typeof spec[key] === 'object' &&
      spec[key] !== null &&
      !Array.isArray(spec[key])
    ) {
      // Merge nested objects
      const nested = defaultValue as Record<string, unknown>;
      const specNested = spec[key] as Record<string, unknown>;
      for (const [subKey, subValue] of Object.entries(nested)) {
        if (!(subKey in specNested)) {
          specNested[subKey] = deepClone(subValue);
        }
      }
    }
  }

  result.visualSpec = spec;
  result.kind = kind;

  return result;
}

/**
 * Normalize a single slide.
 */
export function normalizeSlide(slide: SlideItem): SlideItem {
  const result = deepClone(slide);

  // Normalize visual if present
  if (result.visual) {
    result.visual = normalizeVisual(result.visual);
  }

  // Ensure common fields have safe defaults
  if (!result.bulletsOnSlide) {
    result.bulletsOnSlide = [];
  }
  if (result.speakerNotes === undefined) {
    result.speakerNotes = '';
  }
  if (!result.sources) {
    result.sources = [];
  }

  return result;
}

/**
 * Normalize entire slide deck (handles both full deck and Stage 4A batch wrapper).
 */
export function normalizeDeck(data: SlideData): NormalizedSlideData {
  // Reject pathologically deep input before recursive JSON.stringify/deepClone (RangeError otherwise)
  const depthErrors = validateJsonDepth(data);
  if (depthErrors.length > 0) {
    throw new Error(depthErrors[0]);
  }
  const result = deepClone(data);
  const isBatchWrapper = result.deckName === undefined && result.totalSlides === undefined;

  const rawDeckColorPalette = isPlainObject(result.colorPalette)
    ? (result.colorPalette as Record<string, string>)
    : undefined;
  const rawDefaultStyle = isPlainObject(result.defaultStyle) ? result.defaultStyle : undefined;
  const hasExplicitTheme = typeof result.theme === 'string' && result.theme.trim().length > 0;

  // Build effective deck base style with priority: slide.style > defaultStyle > deck.colorPalette
  const baseStyle = mergeStyle(
    rawDeckColorPalette ? { colorPalette: deepClone(rawDeckColorPalette) } : undefined,
    rawDefaultStyle
  );

  // Normalize each slide while preserving valid positive integer slideNumbers
  const slides = Array.isArray(result.slides)
    ? result.slides.map((slide, index) => {
        const normalizedSlide = normalizeSlide(slide);
        const hasValidSlideNumber =
          typeof normalizedSlide.slideNumber === 'number' &&
          Number.isInteger(normalizedSlide.slideNumber) &&
          normalizedSlide.slideNumber >= 1;
        if (!hasValidSlideNumber) {
          normalizedSlide.slideNumber = index + 1;
        }
        if (baseStyle) {
          const slideStyle = isPlainObject(normalizedSlide.style)
            ? normalizedSlide.style
            : undefined;
          const mergedStyle = mergeStyle(baseStyle, slideStyle);
          if (mergedStyle) {
            normalizedSlide.style = mergedStyle;
          }
        }
        return normalizedSlide;
      })
    : [];

  // Resolve root colorPalette with unified precedence (defaultStyle.colorPalette > deck.colorPalette)
  // without fabricating a light palette over an explicit deck theme.
  const defaultStylePalette = isPlainObject(rawDefaultStyle?.colorPalette)
    ? (stripDangerousKeys(deepClone(rawDefaultStyle.colorPalette)) as Record<string, string>)
    : undefined;
  const effectiveDeckPalette =
    rawDeckColorPalette && defaultStylePalette
      ? (mergePlainObjects(rawDeckColorPalette, defaultStylePalette, 1) as Record<string, string>)
      : defaultStylePalette
        ? defaultStylePalette
        : rawDeckColorPalette
          ? (stripDangerousKeys(deepClone(rawDeckColorPalette)) as Record<string, string>)
          : undefined;
  const colorPalette =
    effectiveDeckPalette ||
    (hasExplicitTheme
      ? undefined
      : {
          primary: '#2E5266',
          secondary: '#6E8898',
          accent: '#9FB1BC',
          text: '#2C3E50',
          background: '#FFFFFF',
        });

  // Preserve Stage 4A batch-wrapper semantics (omitting deckName & totalSlides)
  // so multi-batch decks starting at slideNumber > 1 remain valid under validateAll.
  if (isBatchWrapper) {
    return {
      ...result,
      ...(colorPalette ? { colorPalette } : {}),
      slides,
    } as NormalizedSlideData;
  }

  // Ensure deckName exists for full decks
  const deckName =
    typeof result.deckName === 'string' && result.deckName.trim().length > 0
      ? result.deckName
      : 'Untitled';

  // Ensure totalSlides matches actual slide count
  const totalSlides = slides.length;

  return {
    ...result,
    deckName,
    totalSlides,
    ...(colorPalette ? { colorPalette } : {}),
    slides,
  };
}

/**
 * Extract all visual specs from deck for processing.
 */
export function extractVisualSpecs(data: SlideData): Array<{
  slideNumber: number;
  kind: string;
  spec: Record<string, unknown>;
  description: string;
  mode: string;
}> {
  const specs: Array<{
    slideNumber: number;
    kind: string;
    spec: Record<string, unknown>;
    description: string;
    mode: string;
  }> = [];

  for (const slide of data.slides || []) {
    const visual = slide.visual;
    if (visual && visual.kind !== 'text') {
      specs.push({
        slideNumber: slide.slideNumber,
        kind: sanitizeKind(visual.kind || 'text'),
        spec: visual.visualSpec || {},
        description: visual.description || '',
        mode: visual.mode || 'conceptual',
      });
    }
  }

  return specs;
}

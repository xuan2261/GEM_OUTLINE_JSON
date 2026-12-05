/**
 * Normalizer - Normalize visualSpec and deck structure for consistency.
 */

import type { SlideData, NormalizedSlideData, SlideItem, SlideVisual } from './schema-validator.js';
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
  const result = deepClone(data);
  const isBatchWrapper = result.deckName === undefined && result.totalSlides === undefined;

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
        return normalizedSlide;
      })
    : [];

  // Default color palette
  const colorPalette = result.colorPalette || {
    primary: '#2E5266',
    secondary: '#6E8898',
    accent: '#9FB1BC',
    text: '#2C3E50',
    background: '#FFFFFF',
  };

  // Preserve Stage 4A batch-wrapper semantics (omitting deckName & totalSlides)
  // so multi-batch decks starting at slideNumber > 1 remain valid under validateAll.
  if (isBatchWrapper) {
    return {
      ...result,
      colorPalette,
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
    colorPalette,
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

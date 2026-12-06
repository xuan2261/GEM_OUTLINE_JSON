/**
 * Schema Validator - Validate JSON against Single Schema SSOT using AJV.
 */

import Ajv from 'ajv';
import type { ValidateFunction, ErrorObject } from 'ajv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Canonical 25 slide types (§9)
export const CANONICAL_SLIDE_TYPES = [
  'title',
  'hook',
  'outcomes',
  'agenda',
  'session_divider',
  'check_previous_essay',
  'check_previous_mcq',
  'purpose',
  'section',
  'concept',
  'diagram',
  'table',
  'comparison',
  'mechanism',
  'example',
  'application',
  'tool',
  'workflow',
  'exercise',
  'quiz',
  'recap',
  'conclusion_guidance',
  'summary',
  'references',
  'appendix',
] as const;

// Legacy compatibility aliases
export const LEGACY_SLIDE_TYPES = ['content', 'action', 'conclusion'] as const;

// All valid slide types (25 canonical + 3 legacy)
export const VALID_TYPES = new Set<string>([
  ...CANONICAL_SLIDE_TYPES,
  ...LEGACY_SLIDE_TYPES,
]);

// Canonical 11 visual kinds
export const VALID_KINDS = new Set<string>([
  'diagram',
  'table',
  'flowchart',
  'timeline',
  'process',
  'image',
  'circuit',
  'comparison',
  'tree',
  'list',
  'text',
]);

// Opening slide types exempt from non-empty `sources` in strict mode
const SOURCE_EXEMPT_TYPES = new Set<string>(['title', 'session_divider']);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ValidateOptions {
  strict?: boolean;
}

export interface SlideVisual {
  kind?: string;
  mode?: string;
  criticality?: string;
  sourceAnchor?: string;
  description?: string;
  renderDescription?: string;
  altText?: string;
  caption?: string;
  layoutIntent?: {
    twoColumn?: boolean;
    visualPercent?: number;
    captionPosition?: string;
  };
  mustIncludeLabels?: string[];
  mustNotInclude?: string[];
  allowedSymbols?: string[];
  assumptions?: string[];
  validationChecklist?: string[];
  visualSpec?: Record<string, unknown>;
  /** Author-drawn inline SVG (≤ 16384 UTF-8 bytes); rendered before imageFile / visualSpec. */
  svg?: string;
  /** Relative PNG/JPEG path (resolved against the input JSON directory); rendered before visualSpec. */
  imageFile?: string;
  mermaidExport?: {
    type?: string;
    code?: string;
    theme?: string;
    renderFormat?: string;
  } | null;
}

export interface SlideItem {
  slideNumber: number;
  title: string;
  type: string;
  /** Optional explicit layout archetype honored before type/kind heuristics. */
  layout?: string;
  session?: string;
  section?: string;
  coveredKUs?: string[];
  objective?: string;
  selfReadingHint?: boolean;
  selfReadingNote?: string | null;
  bulletsOnSlide?: string[];
  notesElaboration?: string[];
  densityLevel?: number;
  definitionBox?: { label?: string; text?: string } | null;
  rememberBox?: { label?: string; items?: string[] } | null;
  keyTerms?: string[];
  miniCheck?: { question?: string; answer?: string; hint?: string } | null;
  commonMistakes?: string[];
  guidingQuestions?: Array<{
    type?: string;
    question?: string;
    purpose?: string;
    timing?: string;
  }>;
  visual?: SlideVisual;
  speakerNotes?: string;
  sources?: string[];
  pacing?: {
    suggestedMinutes?: number;
    basis?: string;
  };
  style?: Record<string, unknown>;
  animation?: {
    allowed?: string[];
    recommended?: string;
  };
  wcag?: {
    contrastMinimum?: string;
  };
}

export interface SlideData {
  deckName?: string;
  totalSlides?: number;
  slides: SlideItem[];
  colorPalette?: Record<string, string>;
  defaultStyle?: Record<string, unknown>;
  theme?: string;
  courseMetadata?: Record<string, unknown>;
}

export interface NormalizedSlideData extends SlideData {
  deckName: string;
  totalSlides: number;
}

let validateFn: ValidateFunction | null = null;

function getValidator(): ValidateFunction {
  if (!validateFn) {
    // Handle both ESM default export and CommonJS
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AjvClass = (Ajv as any).default ?? Ajv;
    const ajv = new AjvClass({ allErrors: true, strict: false });
    const schemaPath = join(__dirname, 'schemas', 'slide-schema.json');
    const schema = JSON.parse(readFileSync(schemaPath, 'utf-8'));
    validateFn = ajv.compile(schema);
  }
  return validateFn!;
}

/**
 * Validate JSON data against schema.
 */
export function validateSchema(data: unknown): string[] {
  const validate = getValidator();
  const valid = validate(data);

  if (valid) return [];

  return (validate.errors || []).map((err: ErrorObject) => {
    const path = err.instancePath || 'root';
    return `${path}: ${err.message}`;
  });
}

/**
 * Validate that totalSlides matches actual slide count (when totalSlides is provided).
 */
export function validateSlideCount(data: SlideData): string[] {
  if (data.totalSlides === undefined) {
    return [];
  }
  const expected = data.totalSlides;
  const actual = data.slides?.length || 0;

  if (expected !== actual) {
    return [`totalSlides (${expected}) does not match actual count (${actual})`];
  }
  return [];
}

/**
 * Validate that slide numbers are sequential.
 * Full decks (with deckName or totalSlides) must start at 1;
 * Stage 4A batch files ({ slides: [...] }) must be contiguous starting from the first slide's number (>= 1).
 */
export function validateSlideNumbers(data: SlideData): string[] {
  const errors: string[] = [];
  const slides = data.slides || [];
  if (slides.length === 0) return errors;

  const isBatchWrapper = data.deckName === undefined && data.totalSlides === undefined;
  const start =
    isBatchWrapper && typeof slides[0].slideNumber === 'number' && slides[0].slideNumber >= 1
      ? slides[0].slideNumber
      : 1;

  for (let i = 0; i < slides.length; i++) {
    const expected = start + i;
    const actual = slides[i].slideNumber;
    if (actual !== expected) {
      errors.push(`Slide at index ${i} has slideNumber ${actual}, expected ${expected}`);
    }
  }
  return errors;
}

/**
 * Validate that all visual kinds are recognized.
 */
export function validateVisualKinds(data: SlideData): string[] {
  const errors: string[] = [];

  for (const slide of data.slides || []) {
    const kind = slide.visual?.kind;
    if (kind && !VALID_KINDS.has(kind)) {
      errors.push(`Slide ${slide.slideNumber}: unknown visual kind '${kind}'`);
    }
  }
  return errors;
}

/**
 * Validate slide types.
 */
export function validateSlideTypes(data: SlideData): string[] {
  const warnings: string[] = [];

  for (const slide of data.slides || []) {
    if (!VALID_TYPES.has(slide.type)) {
      warnings.push(`Slide ${slide.slideNumber}: non-standard type '${slide.type}'`);
    }
  }
  return warnings;
}

/**
 * Stage 4A strict academic quality gates:
 * - Non-empty `sources` on non-opening slides (`title` and `session_divider` exempt)
 * - Non-empty `visual.altText` when `visual` is present
 * - Non-empty `speakerNotes`
 */
export function validateStrictQualityGates(data: SlideData): string[] {
  const errors: string[] = [];

  for (const slide of data.slides || []) {
    if (!SOURCE_EXEMPT_TYPES.has(slide.type)) {
      const hasValidSource =
        Array.isArray(slide.sources) &&
        slide.sources.some((s) => typeof s === 'string' && s.trim().length > 0);
      if (!hasValidSource) {
        errors.push(
          `Slide ${slide.slideNumber}: strict mode requires non-empty 'sources' (type '${slide.type}')`
        );
      }
    }

    if (slide.visual) {
      const hasAltText =
        typeof slide.visual.altText === 'string' && slide.visual.altText.trim().length > 0;
      if (!hasAltText) {
        errors.push(
          `Slide ${slide.slideNumber}: strict mode requires non-empty 'visual.altText' when 'visual' is present`
        );
      }
    }

    const hasSpeakerNotes =
      typeof slide.speakerNotes === 'string' && slide.speakerNotes.trim().length > 0;
    if (!hasSpeakerNotes) {
      errors.push(`Slide ${slide.slideNumber}: strict mode requires non-empty 'speakerNotes'`);
    }
  }

  return errors;
}

/** Maximum JSON nesting depth accepted before any recursive processing (deepClone, AJV, exporters). */
export const MAX_JSON_DEPTH = 64;
export const JSON_DEPTH_ERROR_PREFIX = 'root: JSON nesting depth exceeds';

/**
 * Iteratively measure JSON nesting depth (root container = depth 1), stopping early once
 * `limit` is exceeded. Never recurses, so it is safe on inputs nested 100k+ levels deep.
 */
export function measureJsonDepth(data: unknown, limit: number = MAX_JSON_DEPTH): number {
  if (data === null || typeof data !== 'object') return 0;
  let maxDepth = 0;
  const stack: Array<{ node: object; depth: number }> = [{ node: data as object, depth: 1 }];
  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    if (depth > maxDepth) {
      maxDepth = depth;
      if (maxDepth > limit) return maxDepth;
    }
    const values = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
    for (const child of values) {
      if (child !== null && typeof child === 'object') {
        stack.push({ node: child as object, depth: depth + 1 });
      }
    }
  }
  return maxDepth;
}

/**
 * Validate that JSON nesting depth stays within MAX_JSON_DEPTH.
 */
export function validateJsonDepth(data: unknown): string[] {
  const depth = measureJsonDepth(data, MAX_JSON_DEPTH);
  if (depth > MAX_JSON_DEPTH) {
    return [`${JSON_DEPTH_ERROR_PREFIX} ${MAX_JSON_DEPTH} levels`];
  }
  return [];
}

/**
 * Run all validations.
 */
export function validateAll(data: unknown, options: ValidateOptions = {}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Depth guard first: deeply nested input would blow the stack in recursive walkers
  const depthErrors = validateJsonDepth(data);
  if (depthErrors.length > 0) {
    return { valid: false, errors: depthErrors, warnings };
  }

  // Schema validation
  errors.push(...validateSchema(data));

  // If schema fails, return early
  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  const slideData = data as SlideData;

  // Custom validations
  errors.push(...validateSlideCount(slideData));
  errors.push(...validateSlideNumbers(slideData));
  errors.push(...validateVisualKinds(slideData));

  if (options.strict) {
    errors.push(...validateStrictQualityGates(slideData));
  }

  // Warnings (non-fatal)
  warnings.push(...validateSlideTypes(slideData));

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Convenience wrapper for strict Stage 4A validation.
 */
export function validateStrict(data: unknown): ValidationResult {
  return validateAll(data, { strict: true });
}

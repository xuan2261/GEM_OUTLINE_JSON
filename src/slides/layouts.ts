/**
 * Slide Layouts - Layout configurations & distinct visual archetypes for all 25 canonical (§9)
 * slide types plus legacy/extended aliases.
 * Coordinates target 16:9 widescreen (13.333" x 7.5" = LAYOUT_WIDE).
 */

export type LayoutArchetype =
  | 'hero-cover'
  | 'visual-dominant'
  | 'comparison-split'
  | 'cards-grid'
  | 'quiz-card'
  | 'content-split';

export interface LayoutIntentHint {
  twoColumn?: boolean;
  visualPercent?: number;
  captionPosition?: string;
}

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutConfig {
  archetype: LayoutArchetype;
  title: BoxRect & {
    fontSize: number;
    bold: boolean;
    color: string;
    align: 'left' | 'center' | 'right';
  };
  body: BoxRect;
  visual: BoxRect;
  hasVisual: boolean;
}

const CARDS_GRID_LAYOUT = (fontSize = 32, align: 'left' | 'center' = 'left'): LayoutConfig => ({
  archetype: 'cards-grid',
  title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize, bold: true, color: '2E5266', align },
  body: { x: 0.45, y: 1.28, w: 12.43, h: 5.54 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

const CONTENT_SPLIT_LAYOUT = (fontSize = 32): LayoutConfig => ({
  archetype: 'content-split',
  title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.45, y: 1.28, w: 5.45, h: 5.54 },
  visual: { x: 6.18, y: 1.24, w: 6.7, h: 5.6 },
  hasVisual: true,
});

const VISUAL_DOMINANT_LAYOUT = (fontSize = 32): LayoutConfig => ({
  archetype: 'visual-dominant',
  title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.45, y: 1.28, w: 4.45, h: 5.54 },
  visual: { x: 5.15, y: 1.24, w: 7.73, h: 5.6 },
  hasVisual: true,
});

const COMPARISON_SPLIT_LAYOUT = (fontSize = 32): LayoutConfig => ({
  archetype: 'comparison-split',
  title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.45, y: 1.28, w: 4.65, h: 5.54 },
  visual: { x: 5.35, y: 1.24, w: 7.53, h: 5.6 },
  hasVisual: true,
});

const QUIZ_CARD_LAYOUT = (fontSize = 32): LayoutConfig => ({
  archetype: 'quiz-card',
  title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.45, y: 1.28, w: 12.43, h: 5.54 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

const HERO_COVER_LAYOUT = (fontSize = 42): LayoutConfig => ({
  archetype: 'hero-cover',
  title: { x: 0.65, y: 1.95, w: 12.03, h: 1.65, fontSize, bold: true, color: 'FFFFFF', align: 'center' },
  body: { x: 1.0, y: 3.85, w: 11.33, h: 2.5 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

// Layout configurations for all 25 canonical §9 slide types + legacy & domain aliases
export const LAYOUTS: Record<string, LayoutConfig> = {
  // Opening / divider slides (hero-cover)
  title: HERO_COVER_LAYOUT(42),
  session_divider: HERO_COVER_LAYOUT(40),
  section: HERO_COVER_LAYOUT(38),

  // Session framing & closing slides (cards-grid)
  outcomes: CARDS_GRID_LAYOUT(32),
  objectives: CARDS_GRID_LAYOUT(32),
  agenda: CARDS_GRID_LAYOUT(32),
  purpose: CARDS_GRID_LAYOUT(32),
  recap: CARDS_GRID_LAYOUT(32),
  conclusion_guidance: CARDS_GRID_LAYOUT(32),
  summary: CARDS_GRID_LAYOUT(32),
  takeaways: CARDS_GRID_LAYOUT(32),
  references: CARDS_GRID_LAYOUT(32),
  action: CARDS_GRID_LAYOUT(32),
  conclusion: CARDS_GRID_LAYOUT(32),

  // Interactive check & practice slides (quiz-card)
  quiz: QUIZ_CARD_LAYOUT(32),
  check_previous_mcq: QUIZ_CARD_LAYOUT(32),
  check_previous_essay: QUIZ_CARD_LAYOUT(32),
  exercise: QUIZ_CARD_LAYOUT(32),
  practice: QUIZ_CARD_LAYOUT(32),

  // Core teaching slides (editorial content-split)
  hook: CONTENT_SPLIT_LAYOUT(32),
  concept: CONTENT_SPLIT_LAYOUT(32),
  example: CONTENT_SPLIT_LAYOUT(32),
  application: CONTENT_SPLIT_LAYOUT(32),
  tool: CONTENT_SPLIT_LAYOUT(32),
  appendix: CONTENT_SPLIT_LAYOUT(32),
  content: CONTENT_SPLIT_LAYOUT(32),

  // Visual-dominant slides (~36% compact rail + ~62% dominant visual stage)
  diagram: VISUAL_DOMINANT_LAYOUT(32),
  mechanism: VISUAL_DOMINANT_LAYOUT(32),
  workflow: VISUAL_DOMINANT_LAYOUT(32),
  architecture: VISUAL_DOMINANT_LAYOUT(32),
  chart: VISUAL_DOMINANT_LAYOUT(32),
  timeline: VISUAL_DOMINANT_LAYOUT(32),
  process: VISUAL_DOMINANT_LAYOUT(32),

  // Structured comparison & tabular slides (comparison-split)
  table: COMPARISON_SPLIT_LAYOUT(32),
  comparison: COMPARISON_SPLIT_LAYOUT(32),
};

// Default layout for unknown types
export const DEFAULT_LAYOUT: LayoutConfig = LAYOUTS.content;

const HERO_TYPES = new Set(['title', 'session_divider', 'section']);
const VISUAL_DOMINANT_TYPES = new Set([
  'diagram',
  'mechanism',
  'workflow',
  'architecture',
  'chart',
  'timeline',
  'process',
]);
const COMPARISON_TYPES = new Set(['comparison', 'table']);
const CARDS_GRID_TYPES = new Set([
  'agenda',
  'purpose',
  'outcomes',
  'objectives',
  'summary',
  'conclusion',
  'conclusion_guidance',
  'takeaways',
  'recap',
  'references',
  'action',
]);
const QUIZ_TYPES = new Set(['quiz', 'check_previous_mcq', 'check_previous_essay', 'exercise', 'practice']);

/** All six valid `slides[].layout` archetype values (mirrors slide-schema.json enum). */
export const LAYOUT_ARCHETYPES: readonly LayoutArchetype[] = [
  'hero-cover',
  'visual-dominant',
  'content-split',
  'comparison-split',
  'cards-grid',
  'quiz-card',
];
const LAYOUT_ARCHETYPE_SET = new Set<string>(LAYOUT_ARCHETYPES);

/** Base (no-visual) geometry per archetype, used when an explicit `layout` overrides the type default. */
const ARCHETYPE_BASE_LAYOUTS: Record<LayoutArchetype, LayoutConfig> = {
  'hero-cover': HERO_COVER_LAYOUT(40),
  'visual-dominant': VISUAL_DOMINANT_LAYOUT(32),
  'content-split': CONTENT_SPLIT_LAYOUT(32),
  'comparison-split': COMPARISON_SPLIT_LAYOUT(32),
  'cards-grid': CARDS_GRID_LAYOUT(32),
  'quiz-card': QUIZ_CARD_LAYOUT(32),
};

export function isLayoutArchetype(value: unknown): value is LayoutArchetype {
  return typeof value === 'string' && LAYOUT_ARCHETYPE_SET.has(value);
}

/** Content facts used to decide whether an explicit `layout` can be honored. */
export interface ExplicitLayoutContext {
  /** Slide carries quiz data (miniCheck, MCQ options, questions, or a quiz slide type). */
  hasQuizData?: boolean;
  /** Number of content columns available for a comparison (table/comparison columns or text + visual). */
  comparisonColumns?: number;
}

/**
 * Validate an explicit `slides[].layout` value. Returns the archetype to honor, or `null`
 * to fall back to type/kind heuristics (unknown value, `quiz-card` without quiz data,
 * `comparison-split` with fewer than 2 content columns). Never throws.
 */
export function resolveExplicitLayout(
  layout: unknown,
  ctx: ExplicitLayoutContext = {}
): LayoutArchetype | null {
  if (typeof layout !== 'string') return null;
  const norm = layout.trim().toLowerCase();
  if (!isLayoutArchetype(norm)) return null;
  if (norm === 'quiz-card' && !ctx.hasQuizData) return null;
  if (norm === 'comparison-split' && (ctx.comparisonColumns ?? 0) < 2) return null;
  return norm;
}

const MCQ_OPTION_LINE_RE = /^\s{0,8}[A-D][.)][ \t]/;

interface LayoutSlideLike {
  type?: string;
  layout?: unknown;
  bulletsOnSlide?: unknown;
  miniCheck?: { question?: unknown; answer?: unknown } | null;
  visual?: { visualSpec?: Record<string, unknown> } | null;
}

function countSpecColumns(spec: Record<string, unknown> | undefined): number {
  if (!spec || typeof spec !== 'object') return 0;
  let best = 0;
  for (const key of ['comparison', 'table']) {
    const node = spec[key];
    if (!node || typeof node !== 'object' || Array.isArray(node)) continue;
    const obj = node as Record<string, unknown>;
    for (const field of ['columns', 'headers', 'items']) {
      const arr = obj[field];
      if (Array.isArray(arr)) best = Math.max(best, arr.length);
    }
  }
  return best;
}

/**
 * Build the explicit-layout context for a slide and resolve its honored archetype (or `null`).
 * Shared by the PPTX and HTML builders so both make the same decision.
 */
export function resolveSlideExplicitLayout(
  slide: LayoutSlideLike,
  hasVisualContent: boolean,
  hasBodyContent: boolean
): LayoutArchetype | null {
  if (slide.layout === undefined || slide.layout === null) return null;
  const bullets = Array.isArray(slide.bulletsOnSlide)
    ? slide.bulletsOnSlide.filter((b): b is string => typeof b === 'string')
    : [];
  const mc = slide.miniCheck;
  const hasMiniCheck = Boolean(
    mc &&
      ((typeof mc.question === 'string' && mc.question.trim().length > 0) ||
        (typeof mc.answer === 'string' && mc.answer.trim().length > 0))
  );
  const mcqOptionCount = bullets.filter((b) => MCQ_OPTION_LINE_RE.test(b)).length;
  const hasQuestion = bullets.some((b) => b.includes('?'));
  const normType = typeof slide.type === 'string' ? slide.type.trim().toLowerCase() : '';
  const hasQuizData = hasMiniCheck || mcqOptionCount >= 2 || hasQuestion || QUIZ_TYPES.has(normType);

  const specColumns = countSpecColumns(slide.visual?.visualSpec);
  const comparisonColumns =
    specColumns >= 2 ? specColumns : (hasBodyContent ? 1 : 0) + (hasVisualContent ? 1 : 0);

  return resolveExplicitLayout(slide.layout, { hasQuizData, comparisonColumns });
}

/**
 * Resolve the visual layout archetype driven by slideType, layoutIntent, and visualKind.
 * An already-validated explicit archetype (see `resolveExplicitLayout`) always wins.
 */
export function resolveLayoutArchetype(
  slideType: string,
  hasVisualContent: boolean,
  layoutIntent?: LayoutIntentHint,
  visualKind?: string,
  explicitLayout?: LayoutArchetype | null
): LayoutArchetype {
  if (isLayoutArchetype(explicitLayout)) {
    return explicitLayout;
  }
  const normType = typeof slideType === 'string' ? slideType.trim().toLowerCase() : 'content';
  const normKind = typeof visualKind === 'string' ? visualKind.trim().toLowerCase() : '';

  if (HERO_TYPES.has(normType)) {
    return 'hero-cover';
  }
  if (QUIZ_TYPES.has(normType)) {
    return 'quiz-card';
  }
  if (CARDS_GRID_TYPES.has(normType)) {
    // Allow explicit high-visual layoutIntent on framing slides if >= 60%
    if (hasVisualContent && typeof layoutIntent?.visualPercent === 'number' && layoutIntent.visualPercent >= 60) {
      return 'visual-dominant';
    }
    return 'cards-grid';
  }
  // Taxonomy trees benefit from the wide visual-dominant stage even on comparison slides (e.g. S12)
  if (hasVisualContent && normKind === 'tree') {
    return 'visual-dominant';
  }
  if (COMPARISON_TYPES.has(normType)) {
    return 'comparison-split';
  }
  if (VISUAL_DOMINANT_TYPES.has(normType)) {
    return 'visual-dominant';
  }
  if (
    hasVisualContent &&
    typeof layoutIntent?.visualPercent === 'number' &&
    layoutIntent.visualPercent >= 60
  ) {
    return 'visual-dominant';
  }
  return 'content-split';
}

/**
 * Get layout configuration for a slide type.
 */
export function getLayout(slideType: string): LayoutConfig {
  const normType = typeof slideType === 'string' ? slideType.trim().toLowerCase() : 'content';
  return Object.prototype.hasOwnProperty.call(LAYOUTS, normType)
    ? LAYOUTS[normType]
    : DEFAULT_LAYOUT;
}

/**
 * Determine if layout should show visual based on visual presence.
 * Whenever visual content has been generated for a slide, always render it
 * rather than silently dropping generated visuals.
 */
export function shouldShowVisual(_slideType: string, hasVisualContent: boolean): boolean {
  return Boolean(hasVisualContent);
}

/**
 * Resolve effective non-overlapping boxes for a slide given visual presence, layoutIntent, and visualKind.
 * - Produces >= 5 genuinely distinct slide geometries (`hero-cover`, `visual-dominant`,
 *   `comparison-split`, `cards-grid`, `quiz-card`, `content-split`).
 * - If no visual is present, expands body cleanly across the full width.
 * - An explicit validated archetype (from `slides[].layout`) overrides the type default geometry.
 */
export function resolveEffectiveLayout(
  slideType: string,
  hasVisualContent: boolean,
  layoutIntent?: LayoutIntentHint,
  visualKind?: string,
  explicitLayout?: LayoutArchetype | null
): LayoutConfig {
  const normType = typeof slideType === 'string' ? slideType.trim().toLowerCase() : 'content';
  const explicit = isLayoutArchetype(explicitLayout) ? explicitLayout : null;
  const base = explicit ? ARCHETYPE_BASE_LAYOUTS[explicit] : getLayout(normType);
  const archetype = resolveLayoutArchetype(normType, hasVisualContent, layoutIntent, visualKind, explicit);

  if (!hasVisualContent) {
    const expandedBodyWidth =
      base.visual.w > 0 ? base.visual.x + base.visual.w - base.body.x : base.body.w;

    return {
      archetype,
      title: { ...base.title },
      body: { ...base.body, w: expandedBodyWidth },
      visual: { x: 0, y: 0, w: 0, h: 0 },
      hasVisual: false,
    };
  }

  if (archetype === 'hero-cover') {
    const isTitle = normType === 'title';
    return {
      archetype: 'hero-cover',
      title: {
        ...base.title,
        x: 0.55,
        y: isTitle ? 1.25 : 1.7,
        w: 6.05,
        h: isTitle ? 2.05 : 1.75,
        fontSize: isTitle ? 38 : 36,
        align: 'left',
      },
      body: { x: 0.55, y: isTitle ? 3.5 : 3.65, w: 6.05, h: 2.95 },
      visual: { x: 6.9, y: 0.92, w: 5.93, h: 5.66 },
      hasVisual: true,
    };
  }

  if (archetype === 'visual-dominant') {
    // ~36% compact annotation rail + ~62% dominant visual stage
    return {
      archetype: 'visual-dominant',
      title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize: 32, bold: true, color: '2E5266', align: 'left' },
      body: { x: 0.45, y: 1.28, w: 4.45, h: 5.54 },
      visual: { x: 5.15, y: 1.24, w: 7.73, h: 5.6 },
      hasVisual: true,
    };
  }

  if (archetype === 'comparison-split') {
    // ~37% concise takeaway rail + ~61% prominent high-contrast table/comparison stage
    return {
      archetype: 'comparison-split',
      title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize: 32, bold: true, color: '2E5266', align: 'left' },
      body: { x: 0.45, y: 1.28, w: 4.65, h: 5.54 },
      visual: { x: 5.35, y: 1.24, w: 7.53, h: 5.6 },
      hasVisual: true,
    };
  }

  if (archetype === 'quiz-card') {
    // ~55% generous numbered question cards + ~43% reference/rubric table
    return {
      archetype: 'quiz-card',
      title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize: 32, bold: true, color: '2E5266', align: 'left' },
      body: { x: 0.45, y: 1.28, w: 6.85, h: 5.54 },
      visual: { x: 7.55, y: 1.24, w: 5.33, h: 5.6 },
      hasVisual: true,
    };
  }

  if (archetype === 'cards-grid') {
    // ~46% structured numbered cards + ~52% structured panel / list cards
    return {
      archetype: 'cards-grid',
      title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize: 32, bold: true, color: '2E5266', align: 'left' },
      body: { x: 0.45, y: 1.28, w: 5.75, h: 5.54 },
      visual: { x: 6.45, y: 1.24, w: 6.43, h: 5.6 },
      hasVisual: true,
    };
  }

  // Default editorial content-split (~44% body + ~54% visual stage)
  return {
    archetype: 'content-split',
    title: { x: 0.45, y: 0.3, w: 12.43, h: 0.8, fontSize: 32, bold: true, color: '2E5266', align: 'left' },
    body: { x: 0.45, y: 1.28, w: 5.45, h: 5.54 },
    visual: { x: 6.18, y: 1.24, w: 6.7, h: 5.6 },
    hasVisual: true,
  };
}

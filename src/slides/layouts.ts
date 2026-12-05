/**
 * Slide Layouts - Layout configurations for all 25 canonical (§9) slide types
 * plus 3 legacy compatibility aliases (content, action, conclusion).
 * Coordinates target 16:9 widescreen (13.33" x 7.5" = LAYOUT_WIDE).
 */

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutConfig {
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

const FULL_WIDTH_LAYOUT = (fontSize = 32, align: 'left' | 'center' = 'left'): LayoutConfig => ({
  title: { x: 0.5, y: 0.35, w: 12.33, h: 0.85, fontSize, bold: true, color: '2E5266', align },
  body: { x: 0.5, y: 1.35, w: 12.33, h: 5.45 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

const SPLIT_LAYOUT = (fontSize = 32): LayoutConfig => ({
  title: { x: 0.5, y: 0.35, w: 12.33, h: 0.85, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.5, y: 1.35, w: 5.8, h: 5.45 },
  visual: { x: 6.6, y: 1.35, w: 6.23, h: 5.45 },
  hasVisual: true,
});

const VISUAL_PRIMARY_LAYOUT = (fontSize = 32): LayoutConfig => ({
  title: { x: 0.5, y: 0.35, w: 12.33, h: 0.85, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.5, y: 1.35, w: 5.0, h: 5.45 },
  visual: { x: 5.8, y: 1.35, w: 7.03, h: 5.45 },
  hasVisual: true,
});

const DIVIDER_LAYOUT = (fontSize = 38): LayoutConfig => ({
  title: { x: 0.5, y: 2.2, w: 12.33, h: 1.5, fontSize, bold: true, color: '2E5266', align: 'center' },
  body: { x: 1.0, y: 3.9, w: 11.33, h: 2.4 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

// Layout configurations for all 25 canonical §9 slide types + 3 legacy aliases
export const LAYOUTS: Record<string, LayoutConfig> = {
  // Opening / divider slides
  title: {
    title: { x: 0.5, y: 2.1, w: 12.33, h: 1.6, fontSize: 40, bold: true, color: '2E5266', align: 'center' },
    body: { x: 0.8, y: 3.95, w: 11.73, h: 2.5 },
    visual: { x: 0, y: 0, w: 0, h: 0 },
    hasVisual: false,
  },
  session_divider: DIVIDER_LAYOUT(40),
  section: DIVIDER_LAYOUT(38),

  // Session framing & review slides
  hook: SPLIT_LAYOUT(32),
  outcomes: FULL_WIDTH_LAYOUT(32),
  agenda: FULL_WIDTH_LAYOUT(32),
  purpose: FULL_WIDTH_LAYOUT(32),
  check_previous_mcq: FULL_WIDTH_LAYOUT(32),
  check_previous_essay: FULL_WIDTH_LAYOUT(32),

  // Core teaching slides (text + visual split)
  concept: SPLIT_LAYOUT(32),
  mechanism: SPLIT_LAYOUT(32),
  example: SPLIT_LAYOUT(32),
  application: SPLIT_LAYOUT(32),
  tool: SPLIT_LAYOUT(32),
  exercise: SPLIT_LAYOUT(32),
  appendix: SPLIT_LAYOUT(32),

  // Visual-primary teaching slides (larger visual area)
  diagram: VISUAL_PRIMARY_LAYOUT(32),
  table: VISUAL_PRIMARY_LAYOUT(32),
  comparison: VISUAL_PRIMARY_LAYOUT(32),
  workflow: VISUAL_PRIMARY_LAYOUT(32),

  // Interactive check & closing slides
  quiz: {
    title: { x: 0.5, y: 0.35, w: 12.33, h: 0.85, fontSize: 32, bold: true, color: '2E5266', align: 'left' },
    body: { x: 0.5, y: 1.35, w: 12.33, h: 5.45 },
    visual: { x: 0, y: 0, w: 0, h: 0 },
    hasVisual: false,
  },
  recap: FULL_WIDTH_LAYOUT(32),
  conclusion_guidance: FULL_WIDTH_LAYOUT(32),
  summary: FULL_WIDTH_LAYOUT(32),
  references: FULL_WIDTH_LAYOUT(32),

  // Legacy compatibility aliases
  content: SPLIT_LAYOUT(32),
  action: FULL_WIDTH_LAYOUT(32),
  conclusion: FULL_WIDTH_LAYOUT(32),
};

// Default layout for unknown types
export const DEFAULT_LAYOUT: LayoutConfig = LAYOUTS.content;

/**
 * Get layout configuration for a slide type.
 */
export function getLayout(slideType: string): LayoutConfig {
  return Object.prototype.hasOwnProperty.call(LAYOUTS, slideType)
    ? LAYOUTS[slideType]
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
 * Resolve effective non-overlapping boxes for a slide given whether a visual is embedded.
 * - If no visual is present, expands body across any unused visual area.
 * - If a visual is present on a layout with `hasVisual: false` (or no visual box),
 *   dynamically computes a clean non-overlapping right-side visual region.
 */
export function resolveEffectiveLayout(slideType: string, hasVisualContent: boolean): LayoutConfig {
  const base = getLayout(slideType);

  if (!hasVisualContent) {
    const expandedBodyWidth =
      base.visual.w > 0 ? base.visual.x + base.visual.w - base.body.x : base.body.w;

    return {
      title: { ...base.title },
      body: { ...base.body, w: expandedBodyWidth },
      visual: { x: 0, y: 0, w: 0, h: 0 },
      hasVisual: false,
    };
  }

  // Layout already defines a clean non-overlapping visual region
  if (base.hasVisual && base.visual.w > 0 && base.visual.h > 0) {
    return {
      title: { ...base.title },
      body: { ...base.body },
      visual: { ...base.visual },
      hasVisual: true,
    };
  }

  // Title slide with visual: readable left-column title/subtitle + right-half visual card
  if (slideType === 'title') {
    return {
      title: {
        ...base.title,
        x: 0.5,
        y: 1.05,
        w: 6.45,
        h: 2.0,
        fontSize: 34,
        align: 'left',
      },
      body: { x: 0.5, y: 3.25, w: 6.45, h: 3.35 },
      visual: { x: 7.3, y: 1.05, w: 5.53, h: 5.55 },
      hasVisual: true,
    };
  }

  // Session / section divider with visual: left title/subtitle + right visual
  if (slideType === 'session_divider' || slideType === 'section') {
    return {
      title: {
        ...base.title,
        x: 0.5,
        y: 1.75,
        w: 6.45,
        h: 1.7,
        fontSize: 34,
        align: 'left',
      },
      body: { x: 0.5, y: 3.65, w: 6.45, h: 2.95 },
      visual: { x: 7.3, y: 1.25, w: 5.53, h: 5.35 },
      hasVisual: true,
    };
  }

  // Dynamic split for all other full-width layouts (outcomes, purpose, quiz, summary, etc.):
  // ~54% left content column (6.65") + 0.38" gutter + ~40% slide-width right visual (5.30")
  return {
    title: {
      ...base.title,
      x: 0.5,
      y: 0.35,
      w: 12.33,
      h: 0.85,
      align: 'left',
    },
    body: { x: 0.5, y: 1.35, w: 6.65, h: 5.45 },
    visual: { x: 7.53, y: 1.35, w: 5.3, h: 5.45 },
    hasVisual: true,
  };
}

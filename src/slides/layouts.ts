/**
 * Slide Layouts - Layout configurations for all 25 canonical (§9) slide types
 * plus 3 legacy compatibility aliases (content, action, conclusion).
 * Coordinates target 16:9 widescreen (13.33" x 7.5" = LAYOUT_WIDE).
 */

export interface LayoutConfig {
  title: {
    x: number;
    y: number;
    w: number;
    h: number;
    fontSize: number;
    bold: boolean;
    color: string;
    align: 'left' | 'center' | 'right';
  };
  body: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  visual: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  hasVisual: boolean;
}

const FULL_WIDTH_LAYOUT = (fontSize = 32, align: 'left' | 'center' = 'left'): LayoutConfig => ({
  title: { x: 0.5, y: 0.4, w: 12.33, h: 0.8, fontSize, bold: true, color: '2E5266', align },
  body: { x: 0.5, y: 1.4, w: 12.33, h: 5.5 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

const SPLIT_LAYOUT = (fontSize = 28): LayoutConfig => ({
  title: { x: 0.5, y: 0.4, w: 12.33, h: 0.8, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.5, y: 1.4, w: 5.5, h: 5.5 },
  visual: { x: 6.5, y: 1.4, w: 6.33, h: 5.5 },
  hasVisual: true,
});

const VISUAL_PRIMARY_LAYOUT = (fontSize = 28): LayoutConfig => ({
  title: { x: 0.5, y: 0.4, w: 12.33, h: 0.8, fontSize, bold: true, color: '2E5266', align: 'left' },
  body: { x: 0.5, y: 1.4, w: 4.5, h: 5.5 },
  visual: { x: 5.3, y: 1.4, w: 7.53, h: 5.5 },
  hasVisual: true,
});

const DIVIDER_LAYOUT = (fontSize = 40): LayoutConfig => ({
  title: { x: 0.5, y: 2.4, w: 12.33, h: 1.5, fontSize, bold: true, color: '2E5266', align: 'center' },
  body: { x: 1.0, y: 4.2, w: 11.33, h: 2.3 },
  visual: { x: 0, y: 0, w: 0, h: 0 },
  hasVisual: false,
});

// Layout configurations for all 25 canonical §9 slide types + 3 legacy aliases
export const LAYOUTS: Record<string, LayoutConfig> = {
  // Opening / divider slides
  title: {
    title: { x: 0.5, y: 2.5, w: 12.33, h: 1.5, fontSize: 44, bold: true, color: '2E5266', align: 'center' },
    body: { x: 0.5, y: 4.5, w: 12.33, h: 2.0 },
    visual: { x: 0, y: 0, w: 0, h: 0 },
    hasVisual: false,
  },
  session_divider: DIVIDER_LAYOUT(40),
  section: DIVIDER_LAYOUT(38),

  // Session framing & review slides
  hook: SPLIT_LAYOUT(30),
  outcomes: FULL_WIDTH_LAYOUT(32),
  agenda: FULL_WIDTH_LAYOUT(32),
  purpose: FULL_WIDTH_LAYOUT(32),
  check_previous_mcq: FULL_WIDTH_LAYOUT(28),
  check_previous_essay: FULL_WIDTH_LAYOUT(28),

  // Core teaching slides (text + visual split)
  concept: SPLIT_LAYOUT(28),
  mechanism: SPLIT_LAYOUT(28),
  example: SPLIT_LAYOUT(28),
  application: SPLIT_LAYOUT(28),
  tool: SPLIT_LAYOUT(28),
  exercise: SPLIT_LAYOUT(28),
  appendix: SPLIT_LAYOUT(28),

  // Visual-primary teaching slides (larger visual area)
  diagram: VISUAL_PRIMARY_LAYOUT(28),
  table: VISUAL_PRIMARY_LAYOUT(28),
  comparison: VISUAL_PRIMARY_LAYOUT(28),
  workflow: VISUAL_PRIMARY_LAYOUT(28),

  // Interactive check & closing slides
  quiz: {
    title: { x: 0.5, y: 0.4, w: 12.33, h: 0.8, fontSize: 28, bold: true, color: '2E5266', align: 'center' },
    body: { x: 1.0, y: 1.5, w: 11.33, h: 5.5 },
    visual: { x: 0, y: 0, w: 0, h: 0 },
    hasVisual: false,
  },
  recap: FULL_WIDTH_LAYOUT(32),
  conclusion_guidance: FULL_WIDTH_LAYOUT(32),
  summary: FULL_WIDTH_LAYOUT(32),
  references: FULL_WIDTH_LAYOUT(28),

  // Legacy compatibility aliases
  content: SPLIT_LAYOUT(28),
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
 * Determine if layout should show visual based on type and visual presence.
 */
export function shouldShowVisual(slideType: string, hasVisualContent: boolean): boolean {
  const layout = getLayout(slideType);
  return layout.hasVisual && hasVisualContent;
}

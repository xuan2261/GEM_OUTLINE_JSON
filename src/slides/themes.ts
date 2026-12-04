/**
 * Theme Manager - Manage color palettes and themes.
 */

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  background: string;
}

// Predefined themes
const THEMES: Record<string, ColorPalette> = {
  education: {
    primary: '2E5266',
    secondary: '6E8898',
    accent: '9FB1BC',
    text: '2C3E50',
    background: 'FFFFFF',
  },

  corporate: {
    primary: '1A365D',
    secondary: '2D4A6F',
    accent: '4299E1',
    text: '1A202C',
    background: 'FFFFFF',
  },

  modern: {
    primary: '6366F1',
    secondary: '8B5CF6',
    accent: 'EC4899',
    text: '1F2937',
    background: 'FFFFFF',
  },

  nature: {
    primary: '059669',
    secondary: '10B981',
    accent: '34D399',
    text: '064E3B',
    background: 'FFFFFF',
  },

  dark: {
    primary: '3B82F6',
    secondary: '6366F1',
    accent: '8B5CF6',
    text: 'F9FAFB',
    background: '1F2937',
  },

  minimal: {
    primary: '374151',
    secondary: '6B7280',
    accent: '9CA3AF',
    text: '111827',
    background: 'FFFFFF',
  },

  engineering: {
    primary: '2563EB',
    secondary: '3B82F6',
    accent: 'F59E0B',
    text: '1E3A8A',
    background: 'FFFFFF',
  },
};

/**
 * Get theme by name.
 */
export function getTheme(name: string): ColorPalette {
  return THEMES[name] || THEMES.education;
}

/**
 * Get all available theme names.
 */
export function getThemeNames(): string[] {
  return Object.keys(THEMES);
}

/**
 * Parse color string, removing # if present.
 */
export function parseColor(color: string): string {
  return color.replace(/^#/, '');
}

/**
 * Create custom theme from partial palette.
 */
export function createTheme(partial: Partial<ColorPalette>, baseName: string = 'education'): ColorPalette {
  const base = getTheme(baseName);
  return {
    primary: parseColor(partial.primary || base.primary),
    secondary: parseColor(partial.secondary || base.secondary),
    accent: parseColor(partial.accent || base.accent),
    text: parseColor(partial.text || base.text),
    background: parseColor(partial.background || base.background),
  };
}

/**
 * Get text properties for title styling.
 */
export function getTitleStyle(palette: ColorPalette): Record<string, unknown> {
  return {
    color: palette.primary,
    fontFace: 'Arial',
    bold: true,
  };
}

/**
 * Get text properties for body styling.
 */
export function getBodyStyle(palette: ColorPalette): Record<string, unknown> {
  return {
    color: palette.text,
    fontFace: 'Arial',
    fontSize: 18,
  };
}

/**
 * Get text properties for bullet styling.
 */
export function getBulletStyle(palette: ColorPalette): Record<string, unknown> {
  return {
    color: palette.text,
    fontFace: 'Arial',
    fontSize: 16,
    bullet: { type: 'bullet' },
  };
}

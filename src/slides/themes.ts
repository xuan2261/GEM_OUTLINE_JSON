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
    secondary: '93C5FD',
    accent: 'A5B4FC',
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

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;

function relativeLuminance(hex: string): number | null {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9A-Fa-f]{6}$/.test(expanded)) return null;

  const toLinear = (channel: number): number => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };

  const r = toLinear(parseInt(expanded.slice(0, 2), 16));
  const g = toLinear(parseInt(expanded.slice(2, 4), 16));
  const b = toLinear(parseInt(expanded.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const DARK_TEXT_HEX = '1E293B';
const LIGHT_TEXT_HEX = 'FFFFFF';
const DARK_TEXT_LUMINANCE = relativeLuminance(DARK_TEXT_HEX) ?? 0.02096;
const LIGHT_TEXT_LUMINANCE = 1.0;

/**
 * Determine whether a hex color is dark using WCAG relative luminance (< 0.4).
 */
export function isDarkColor(hex: string): boolean {
  const lum = relativeLuminance(hex);
  return lum !== null && lum < 0.4;
}

/**
 * Return `'FFFFFF'` or `'1E293B'` maximizing WCAG contrast against `bgHex`.
 */
export function getContrastingTextColor(bgHex: string): string {
  const lum = relativeLuminance(bgHex);
  if (lum === null) return DARK_TEXT_HEX;
  const contrastWithWhite = (LIGHT_TEXT_LUMINANCE + 0.05) / (lum + 0.05);
  const contrastWithDark = (lum + 0.05) / (DARK_TEXT_LUMINANCE + 0.05);
  return contrastWithWhite >= contrastWithDark ? LIGHT_TEXT_HEX : DARK_TEXT_HEX;
}

/**
 * Get theme by name (prototype-safe lookup; falls back to education).
 */
export function getTheme(name: string): ColorPalette {
  if (typeof name !== 'string') {
    return { ...THEMES.education };
  }
  const key = name.trim();
  const palette = Object.prototype.hasOwnProperty.call(THEMES, key)
    ? THEMES[key]
    : THEMES.education;
  return { ...palette };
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
  return typeof color === 'string' ? color.trim().replace(/^#/, '') : '';
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) {
    return parseColor(value);
  }
  return parseColor(fallback);
}

/**
 * Create custom theme from partial palette (invalid hex values fall back to base theme).
 */
export function createTheme(partial: Partial<ColorPalette>, baseName: string = 'education'): ColorPalette {
  const base = getTheme(baseName);
  const safePartial = partial && typeof partial === 'object' ? partial : {};
  return {
    primary: sanitizeHexColor(safePartial.primary, base.primary),
    secondary: sanitizeHexColor(safePartial.secondary, base.secondary),
    accent: sanitizeHexColor(safePartial.accent, base.accent),
    text: sanitizeHexColor(safePartial.text, base.text),
    background: sanitizeHexColor(safePartial.background, base.background),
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

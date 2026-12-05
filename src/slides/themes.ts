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

export interface SemanticTokens {
  accentAmber: string;
  accentTeal: string;
  accentCrimson: string;
  cardBg: string;
  cardBorder: string;
  heroBg: string;
  heroText: string;
  heroMuted: string;
  stageBg: string;
  stageBorder: string;
  tableBorder: string;
}

export interface ThemePalette extends ColorPalette, SemanticTokens {}

const LIGHT_SEMANTIC_DEFAULTS: SemanticTokens = {
  accentAmber: 'D97706',
  accentTeal: '0F766E',
  accentCrimson: 'DC2626',
  cardBg: 'EDF3F7',
  cardBorder: '527082',
  heroBg: '1B3646',
  heroText: 'FFFFFF',
  heroMuted: 'CBD5E1',
  stageBg: 'F1F6F9',
  stageBorder: '3D5A6C',
  tableBorder: '7C96A6',
};

const DARK_SEMANTIC_DEFAULTS: SemanticTokens = {
  accentAmber: 'F59E0B',
  accentTeal: '2DD4BF',
  accentCrimson: 'F87171',
  cardBg: '283548',
  cardBorder: '64748B',
  heroBg: '0F172A',
  heroText: 'F9FAFB',
  heroMuted: 'CBD5E1',
  stageBg: '162032',
  stageBorder: '64748B',
  tableBorder: '475569',
};

// Predefined themes with projector-safe (>= 3:1 border/surface) semantic accent tokens
const THEMES: Record<string, ThemePalette> = {
  education: {
    primary: '2E5266',
    secondary: '6E8898',
    accent: '9FB1BC',
    text: '2C3E50',
    background: 'FFFFFF',
    ...LIGHT_SEMANTIC_DEFAULTS,
    heroBg: '1B3646',
  },

  corporate: {
    primary: '1A365D',
    secondary: '2D4A6F',
    accent: '4299E1',
    text: '1A202C',
    background: 'FFFFFF',
    ...LIGHT_SEMANTIC_DEFAULTS,
    heroBg: '122644',
    stageBorder: '2D4A6F',
  },

  modern: {
    primary: '6366F1',
    secondary: '8B5CF6',
    accent: 'EC4899',
    text: '1F2937',
    background: 'FFFFFF',
    ...LIGHT_SEMANTIC_DEFAULTS,
    cardBg: 'EEF2FF',
    cardBorder: '4F46E5',
    heroBg: '1E1B4B',
    stageBg: 'F5F3FF',
    stageBorder: '4338CA',
  },

  nature: {
    primary: '059669',
    secondary: '10B981',
    accent: '34D399',
    text: '064E3B',
    background: 'FFFFFF',
    ...LIGHT_SEMANTIC_DEFAULTS,
    cardBg: 'ECFDF5',
    cardBorder: '047857',
    heroBg: '064E3B',
    stageBg: 'F0FDF4',
    stageBorder: '065F46',
  },

  dark: {
    primary: '3B82F6',
    secondary: '93C5FD',
    accent: 'A5B4FC',
    text: 'F9FAFB',
    background: '1F2937',
    ...DARK_SEMANTIC_DEFAULTS,
  },

  minimal: {
    primary: '374151',
    secondary: '6B7280',
    accent: '9CA3AF',
    text: '111827',
    background: 'FFFFFF',
    ...LIGHT_SEMANTIC_DEFAULTS,
    cardBg: 'F3F4F6',
    cardBorder: '4B5563',
    heroBg: '1F2937',
    stageBg: 'F9FAFB',
    stageBorder: '374151',
  },

  engineering: {
    primary: '2563EB',
    secondary: '3B82F6',
    accent: 'F59E0B',
    text: '1E3A8A',
    background: 'FFFFFF',
    ...LIGHT_SEMANTIC_DEFAULTS,
    cardBg: 'EFF6FF',
    cardBorder: '1D4ED8',
    heroBg: '172554',
    stageBg: 'F1F5F9',
    stageBorder: '1E40AF',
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
 * Darken a 6-digit hex color by factor (0..1) for rich hero canvases when custom palettes are supplied.
 */
function darkenHex(hex: string, factor: number): string {
  const clean = parseColor(hex);
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return '1B3646';
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(parseInt(clean.slice(0, 2), 16) * factor);
  const g = clamp(parseInt(clean.slice(2, 4), 16) * factor);
  const b = clamp(parseInt(clean.slice(4, 6), 16) * factor);
  return [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Resolve projector-safe semantic accent and surface tokens for any ColorPalette or ThemePalette.
 */
export function getSemanticTokens(palette: ColorPalette | Partial<ThemePalette>): SemanticTokens {
  const bg = typeof palette?.background === 'string' ? palette.background : 'FFFFFF';
  const dark = isDarkColor(bg);
  const defaults = dark ? DARK_SEMANTIC_DEFAULTS : LIGHT_SEMANTIC_DEFAULTS;
  const tp = palette as Partial<ThemePalette>;

  let defaultHeroBg = defaults.heroBg;
  if (!dark && typeof palette?.primary === 'string' && HEX_COLOR_RE.test(palette.primary.trim())) {
    const cleanPrimary = parseColor(palette.primary).toUpperCase();
    // Derive a rich dark editorial hero canvas from primary if not already very dark
    defaultHeroBg = cleanPrimary === '2E5266' ? '1B3646' : darkenHex(cleanPrimary, 0.58);
    if (!isDarkColor(defaultHeroBg)) {
      defaultHeroBg = '1B3646';
    }
  }

  return {
    accentAmber: sanitizeHexColor(tp.accentAmber, defaults.accentAmber),
    accentTeal: sanitizeHexColor(tp.accentTeal, defaults.accentTeal),
    accentCrimson: sanitizeHexColor(tp.accentCrimson, defaults.accentCrimson),
    cardBg: sanitizeHexColor(tp.cardBg, defaults.cardBg),
    cardBorder: sanitizeHexColor(tp.cardBorder, defaults.cardBorder),
    heroBg: sanitizeHexColor(tp.heroBg, defaultHeroBg),
    heroText: sanitizeHexColor(tp.heroText, defaults.heroText),
    heroMuted: sanitizeHexColor(tp.heroMuted, defaults.heroMuted),
    stageBg: sanitizeHexColor(tp.stageBg, defaults.stageBg),
    stageBorder: sanitizeHexColor(tp.stageBorder, defaults.stageBorder),
    tableBorder: sanitizeHexColor(tp.tableBorder, defaults.tableBorder),
  };
}

/**
 * Get theme by name (prototype-safe lookup; falls back to education).
 */
export function getTheme(name: string): ThemePalette {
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
    return parseColor(value).toUpperCase();
  }
  return parseColor(fallback).toUpperCase();
}

/**
 * Create custom theme from partial palette (invalid hex values fall back to base theme).
 */
export function createTheme(
  partial: Partial<ThemePalette>,
  baseName: string = 'education'
): ThemePalette {
  const base = getTheme(baseName);
  const safePartial = partial && typeof partial === 'object' ? partial : {};
  const core: ColorPalette = {
    primary: sanitizeHexColor(safePartial.primary, base.primary),
    secondary: sanitizeHexColor(safePartial.secondary, base.secondary),
    accent: sanitizeHexColor(safePartial.accent, base.accent),
    text: sanitizeHexColor(safePartial.text, base.text),
    background: sanitizeHexColor(safePartial.background, base.background),
  };
  const baseSemantic = getSemanticTokens({
    ...core,
    accentAmber: safePartial.accentAmber ?? base.accentAmber,
    accentTeal: safePartial.accentTeal ?? base.accentTeal,
    accentCrimson: safePartial.accentCrimson ?? base.accentCrimson,
    cardBg: safePartial.cardBg ?? base.cardBg,
    cardBorder: safePartial.cardBorder ?? base.cardBorder,
    heroBg: safePartial.heroBg,
    heroText: safePartial.heroText ?? base.heroText,
    heroMuted: safePartial.heroMuted ?? base.heroMuted,
    stageBg: safePartial.stageBg ?? base.stageBg,
    stageBorder: safePartial.stageBorder ?? base.stageBorder,
    tableBorder: safePartial.tableBorder ?? base.tableBorder,
  });
  return {
    ...core,
    ...baseSemantic,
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

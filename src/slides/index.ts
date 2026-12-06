export { SlideBuilder, buildPresentation, sanitizeXmlText, type BuilderConfig, type BuildResult } from './builder.js';
export {
  HtmlBuilder,
  buildHtmlDeck,
  escapeHtml,
  sanitizeSvg,
  hasNativeHtmlVisual,
  MCQ_OPTION_RE,
  type HtmlBuilderConfig,
  type HtmlBuildResult,
} from './html-builder.js';
export {
  MAX_SVG_USE_REFS,
  MAX_INLINE_SVG_BYTES,
  MAX_IMAGE_FILE_BYTES,
  countSvgUseRefs,
  validateInlineSvgStructure,
  loadValidatedImageFile,
  isValidImageFile,
  type LoadedImageFile,
} from './media-utils.js';
export {
  exportPptMasterHandoff,
  formatPptMasterHandoff,
  hasMathContent,
  type PptMasterExportResult,
} from './ppt-master-exporter.js';
export {
  getLayout,
  shouldShowVisual,
  resolveLayoutArchetype,
  resolveEffectiveLayout,
  resolveExplicitLayout,
  resolveSlideExplicitLayout,
  LAYOUT_ARCHETYPES,
  LAYOUTS,
  type LayoutArchetype,
  type LayoutConfig,
} from './layouts.js';
export { getTheme, getThemeNames, createTheme, type ColorPalette } from './themes.js';

export {
  SlideBuilder,
  buildPresentation,
  sanitizeXmlText,
  measureImageDimensions,
  type BuilderConfig,
  type BuildResult,
} from './builder.js';
export {
  HtmlBuilder,
  buildHtmlDeck,
  escapeHtml,
  sanitizeSvg,
  hasNativeHtmlVisual,
  MCQ_OPTION_RE,
  MAX_VISUAL_MAP_SVG_BYTES,
  type HtmlBuilderConfig,
  type HtmlBuildResult,
} from './html-builder.js';
export {
  MAX_SVG_USE_REFS,
  MAX_INLINE_SVG_BYTES,
  MAX_IMAGE_FILE_BYTES,
  MAX_IMAGE_DIMENSION,
  MAX_IMAGE_PIXELS,
  countSvgUseRefs,
  hasSvgUseAmplification,
  measurePngDimensions,
  measureJpegDimensions,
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
  exportInteractiveSlidesContent,
  formatInteractiveSlidesContent,
  buildWithInteractiveSlides,
  resolveInteractiveSlidesDir,
  detectInteractiveSlidesProfile,
  parseSequentialNumberedItems,
  type InteractiveSlidesProfile,
  type InteractiveSlidesHtmlEngine,
  type InteractiveSlidesExportOptions,
  type InteractiveSlidesExportResult,
  type InteractiveSlidesBuildOptions,
  type InteractiveSlidesBuildResult,
} from './interactive-slides-exporter.js';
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

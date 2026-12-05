export { SlideBuilder, buildPresentation, type BuilderConfig, type BuildResult } from './builder.js';
export {
  HtmlBuilder,
  buildHtmlDeck,
  escapeHtml,
  sanitizeSvg,
  hasNativeHtmlVisual,
  type HtmlBuilderConfig,
  type HtmlBuildResult,
} from './html-builder.js';
export {
  exportPptMasterHandoff,
  formatPptMasterHandoff,
  type PptMasterExportResult,
} from './ppt-master-exporter.js';
export { getLayout, shouldShowVisual, LAYOUTS, type LayoutConfig } from './layouts.js';
export { getTheme, getThemeNames, createTheme, type ColorPalette } from './themes.js';

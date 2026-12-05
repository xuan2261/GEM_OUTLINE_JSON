/**
 * json2slides - Convert Universal JSON to PowerPoint presentations
 *
 * Main entry point for the library.
 */

// Core functionality
export {
  cleanJson,
  cleanAndParse,
  cleanCitations,
  cleanTrailingCommas,
  stripBomAndFences,
  stripCommentsAndTrailingCommas,
  cleanFile,
} from './json-cleaner.js';
export {
  validateAll,
  validateStrict,
  validateStrictQualityGates,
  validateSchema,
  validateSlideCount,
  validateSlideNumbers,
  validateVisualKinds,
  validateSlideTypes,
  CANONICAL_SLIDE_TYPES,
  LEGACY_SLIDE_TYPES,
  VALID_TYPES,
  VALID_KINDS,
  type SlideData,
  type SlideItem,
  type SlideVisual,
  type NormalizedSlideData,
  type ValidationResult,
  type ValidateOptions,
} from './schema-validator.js';
export { normalizeDeck, normalizeSlide, normalizeVisual, extractVisualSpecs } from './normalizer.js';
export { mergeDecks, type MergeDecksOptions } from './merger.js';

// Visual generation
export {
  PlaceholderGenerator,
  MermaidGenerator,
  CircuitGenerator,
  HTMLGenerator,
  ImageGenerator,
  VisualCache,
  canonicalStringify,
  sanitizeKind,
  sanitizeSlideNumber,
  resolveSafeOutputPath,
  routeVisual,
  batchRouteVisuals,
  getVisualStats,
  type GeneratorResult,
  type VisualSpec,
} from './visual/index.js';

// Slide building
export {
  SlideBuilder,
  buildPresentation,
  HtmlBuilder,
  buildHtmlDeck,
  escapeHtml,
  sanitizeSvg,
  hasNativeHtmlVisual,
  exportPptMasterHandoff,
  formatPptMasterHandoff,
  getLayout,
  shouldShowVisual,
  LAYOUTS,
  getTheme,
  getThemeNames,
  createTheme,
  type BuilderConfig,
  type BuildResult,
  type HtmlBuilderConfig,
  type HtmlBuildResult,
  type PptMasterExportResult,
  type ColorPalette,
  type LayoutConfig,
} from './slides/index.js';

// Pipeline
export {
  Pipeline,
  convert,
  type OutputFormat,
  type PipelineConfig,
  type PipelineResult,
} from './pipeline.js';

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
  validateJsonDepth,
  measureJsonDepth,
  MAX_JSON_DEPTH,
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
  sanitizeXmlText,
  HtmlBuilder,
  buildHtmlDeck,
  escapeHtml,
  sanitizeSvg,
  hasNativeHtmlVisual,
  MCQ_OPTION_RE,
  MAX_SVG_USE_REFS,
  exportPptMasterHandoff,
  formatPptMasterHandoff,
  hasMathContent,
  exportInteractiveSlidesContent,
  formatInteractiveSlidesContent,
  buildWithInteractiveSlides,
  resolveInteractiveSlidesDir,
  detectInteractiveSlidesProfile,
  parseSequentialNumberedItems,
  getLayout,
  shouldShowVisual,
  resolveLayoutArchetype,
  resolveEffectiveLayout,
  resolveExplicitLayout,
  resolveSlideExplicitLayout,
  LAYOUT_ARCHETYPES,
  LAYOUTS,
  getTheme,
  getThemeNames,
  createTheme,
  type BuilderConfig,
  type BuildResult,
  type HtmlBuilderConfig,
  type HtmlBuildResult,
  type PptMasterExportResult,
  type InteractiveSlidesProfile,
  type InteractiveSlidesHtmlEngine,
  type InteractiveSlidesExportOptions,
  type InteractiveSlidesExportResult,
  type InteractiveSlidesBuildOptions,
  type InteractiveSlidesBuildResult,
  type ColorPalette,
  type LayoutArchetype,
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

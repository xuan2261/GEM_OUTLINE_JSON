export {
  PlaceholderGenerator,
  sanitizeKind,
  sanitizeSlideNumber,
  resolveSafeOutputPath,
  type GeneratorResult,
  type VisualSpec,
} from './base-generator.js';
export { MermaidGenerator } from './mermaid-generator.js';
export { CircuitGenerator } from './circuit-generator.js';
export { HTMLGenerator } from './html-generator.js';
export { ImageGenerator } from './image-generator.js';
export { VisualCache, canonicalStringify } from './cache.js';
export { routeVisual, batchRouteVisuals, getVisualStats } from './router.js';

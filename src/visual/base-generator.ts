/**
 * Base Generator - Abstract interface for visual generators and path-safety helpers.
 */

import * as path from 'path';

const SAFE_KIND_REGEX = /^[a-z0-9_-]+$/;

/**
 * Sanitize a visual kind string to prevent path traversal and invalid filenames.
 * Only allows lowercase alphanumeric characters, underscores, and hyphens.
 */
export function sanitizeKind(kind: unknown): string {
  if (typeof kind !== 'string') return 'unknown';
  const trimmed = kind.trim().toLowerCase();
  if (!trimmed || !SAFE_KIND_REGEX.test(trimmed)) {
    return 'unknown';
  }
  return trimmed;
}

/**
 * Sanitize slide number to a safe non-negative integer string for filenames.
 */
export function sanitizeSlideNumber(slideNumber: number): number {
  if (typeof slideNumber !== 'number' || !Number.isFinite(slideNumber) || slideNumber < 0) {
    return 0;
  }
  return Math.floor(slideNumber);
}

/**
 * Resolve an output filename within outputDir and assert it does not escape outputDir.
 */
export function resolveSafeOutputPath(outputDir: string, filename: string): string {
  const resolvedDir = path.resolve(outputDir);
  const resolvedOut = path.resolve(resolvedDir, filename);
  const expectedPrefix = resolvedDir.endsWith(path.sep) ? resolvedDir : resolvedDir + path.sep;

  if (!resolvedOut.startsWith(expectedPrefix)) {
    throw new Error(
      `Path traversal detected: '${filename}' resolves outside '${resolvedDir}'`
    );
  }
  return resolvedOut;
}

/**
 * Truncate plain text to maxLength characters before escaping.
 */
export function truncateText(text: unknown, maxLength: number): string {
  const str = String(text ?? '');
  if (maxLength <= 0) return '';
  return str.length > maxLength ? str.slice(0, maxLength) : str;
}

/**
 * Escape XML special characters safely.
 */
export function escapeXml(text: unknown): string {
  return String(text ?? '').replace(/[<>&"']/g, (c) => (
    { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c] || c
  ));
}

export interface GeneratorResult {
  path: string;
  format: 'svg' | 'png';
  width?: number;
  height?: number;
  isFallback?: boolean;
}

export interface VisualSpec {
  kind: string;
  description?: string;
  renderDescription?: string;
  sourceAnchor?: string;
  mode?: string;
  [key: string]: unknown;
}

export abstract class BaseGenerator {
  abstract readonly name: string;
  abstract readonly outputFormat: 'svg' | 'png';

  /**
   * Generate visual from spec.
   * @param spec - Visual specification
   * @param outputDir - Output directory path
   * @param slideNumber - Slide number for naming
   */
  abstract generate(
    spec: VisualSpec,
    outputDir: string,
    slideNumber: number
  ): Promise<GeneratorResult>;

  /**
   * Check if this generator can handle the spec.
   */
  abstract canHandle(spec: VisualSpec): boolean;
}

/**
 * Placeholder Generator - Creates placeholder images for unsupported visuals.
 */
export class PlaceholderGenerator extends BaseGenerator {
  readonly name = 'placeholder';
  readonly outputFormat = 'svg' as const;

  canHandle(): boolean {
    return true; // Fallback for anything
  }

  async generate(
    spec: VisualSpec,
    outputDir: string,
    slideNumber: number
  ): Promise<GeneratorResult> {
    const fs = await import('fs/promises');

    const safeKind = sanitizeKind(spec.kind);
    const safeSlideNum = sanitizeSlideNumber(slideNumber);
    const description = spec.description || `${safeKind} visual`;

    // Create simple SVG placeholder
    const svg = this.createPlaceholderSvg(safeKind, description);

    const filename = `placeholder_slide${safeSlideNum}_${safeKind}.svg`;
    const outputPath = resolveSafeOutputPath(outputDir, filename);

    await fs.mkdir(path.resolve(outputDir), { recursive: true });
    await fs.writeFile(outputPath, svg, 'utf-8');

    return {
      path: outputPath,
      format: 'svg',
      width: 800,
      height: 600,
      isFallback: true,
    };
  }

  private createPlaceholderSvg(kind: string, description: string): string {
    const colors: Record<string, string> = {
      circuit: '#3498db',
      diagram: '#2ecc71',
      flowchart: '#16a085',
      process: '#9b59b6',
      timeline: '#e74c3c',
      table: '#f39c12',
      comparison: '#1abc9c',
      tree: '#27ae60',
      image: '#e91e63',
      list: '#00bcd4',
      text: '#607d8b',
    };

    const color = colors[kind] || '#95a5a6';
    const escapedDesc = escapeXml(truncateText(description, 60));

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#f5f5f5"/>
  <rect x="50" y="50" width="700" height="500" rx="10" fill="${color}" opacity="0.1" stroke="${color}" stroke-width="2" stroke-dasharray="10,5"/>
  <text x="400" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="${color}">[${kind.toUpperCase()}]</text>
  <text x="400" y="320" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#666">${escapedDesc}</text>
  <text x="400" y="350" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#999">Placeholder - Visual will be generated</text>
</svg>`;
  }
}

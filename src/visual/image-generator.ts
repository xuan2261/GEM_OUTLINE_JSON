/**
 * Image Generator - Placeholder generator for image visuals.
 * DALL-E integration skipped per plan validation.
 */

import {
  BaseGenerator,
  sanitizeSlideNumber,
  resolveSafeOutputPath,
  type GeneratorResult,
  type VisualSpec,
} from './base-generator.js';
import { writeFile, mkdir } from 'fs/promises';
import { resolve } from 'path';

interface ImageSpec {
  image?: {
    subject?: string;
    style?: string;
    description?: string;
  };
}

export class ImageGenerator extends BaseGenerator {
  readonly name = 'image';
  readonly outputFormat = 'svg' as const;

  canHandle(spec: VisualSpec): boolean {
    return spec.kind === 'image';
  }

  async generate(
    spec: VisualSpec,
    outputDir: string,
    slideNumber: number
  ): Promise<GeneratorResult> {
    await mkdir(resolve(outputDir), { recursive: true });

    const imageSpec = spec as ImageSpec;
    const image = imageSpec.image || {};
    const subject = image.subject || spec.description || 'Image placeholder';
    const style = image.style || 'technical illustration';
    const safeSlideNum = sanitizeSlideNumber(slideNumber);

    const outputFile = resolveSafeOutputPath(outputDir, `image_slide${safeSlideNum}.svg`);
    const svg = this.createImagePlaceholder(subject, style);

    await writeFile(outputFile, svg, 'utf-8');

    return {
      path: outputFile,
      format: 'svg',
      width: 800,
      height: 600,
    };
  }

  private createImagePlaceholder(subject: string, style: string): string {
    const escapedSubject = subject
      .replace(/[<>&"']/g, (c) => (
        { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c] || c
      ))
      .substring(0, 80);

    const escapedStyle = style.replace(/[<>&"']/g, (c) => (
      { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c] || c
    ));

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e0e0e0" stroke-width="1"/>
    </pattern>
    <linearGradient id="placeholder-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#e91e63;stop-opacity:0.1"/>
      <stop offset="100%" style="stop-color:#9c27b0;stop-opacity:0.1"/>
    </linearGradient>
  </defs>

  <rect width="100%" height="100%" fill="url(#grid)"/>
  <rect width="100%" height="100%" fill="url(#placeholder-gradient)"/>

  <!-- Image icon -->
  <g transform="translate(350, 220)">
    <rect x="0" y="0" width="100" height="80" rx="5" fill="none" stroke="#e91e63" stroke-width="3"/>
    <circle cx="25" cy="25" r="10" fill="#e91e63" opacity="0.5"/>
    <path d="M10,70 L40,45 L60,60 L90,35 L90,70 Z" fill="#e91e63" opacity="0.3"/>
  </g>

  <!-- Labels -->
  <text x="400" y="340" text-anchor="middle" font-family="Arial" font-size="20" font-weight="bold" fill="#e91e63">[IMAGE PLACEHOLDER]</text>
  <text x="400" y="370" text-anchor="middle" font-family="Arial" font-size="14" fill="#666">${escapedSubject}</text>
  <text x="400" y="395" text-anchor="middle" font-family="Arial" font-size="12" fill="#999">Style: ${escapedStyle}</text>
  <text x="400" y="420" text-anchor="middle" font-family="Arial" font-size="11" fill="#bbb">AI image generation skipped</text>
</svg>`;
  }
}

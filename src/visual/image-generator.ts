/**
 * Image Generator - Clean academic visual brief card generator for image visuals.
 */

import {
  BaseGenerator,
  sanitizeSlideNumber,
  resolveSafeOutputPath,
  escapeXml,
  truncateText,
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

/**
 * Wrap plain text into lines of at most `maxChars` characters (up to `maxLines`).
 * Truncates on plain strings BEFORE XML escaping so entities are never split.
 */
function wrapPlainText(text: string, maxChars: number, maxLines: number): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned || maxChars <= 0 || maxLines <= 0) return [];

  const tokens = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  const pushLine = (line: string): boolean => {
    if (lines.length < maxLines) {
      lines.push(line);
      return true;
    }
    truncated = true;
    return false;
  };

  for (const token of tokens) {
    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }

    if (token.length > maxChars) {
      if (current) {
        if (!pushLine(current)) break;
        current = '';
      }
      let offset = 0;
      while (offset < token.length) {
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
        const chunk = token.slice(offset, offset + maxChars);
        offset += maxChars;
        if (offset < token.length) {
          if (!pushLine(chunk)) break;
        } else {
          current = chunk;
        }
      }
      continue;
    }

    if (!current) {
      current = token;
    } else if (current.length + 1 + token.length <= maxChars) {
      current = `${current} ${token}`;
    } else {
      if (!pushLine(current)) {
        current = '';
        break;
      }
      current = token;
    }
  }

  if (current) {
    pushLine(current);
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    lines[lastIdx] = `${truncateText(lines[lastIdx], Math.max(1, maxChars - 1))}…`;
  }

  return lines;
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

    const description =
      (typeof spec.description === 'string' && spec.description.trim()) ||
      (typeof image.description === 'string' && image.description.trim()) ||
      (typeof image.subject === 'string' && image.subject.trim()) ||
      'Academic visual illustration reference';

    const renderDescription =
      (typeof spec.renderDescription === 'string' && spec.renderDescription.trim()) ||
      (typeof image.subject === 'string' &&
      image.subject.trim() &&
      image.subject.trim() !== description
        ? image.subject.trim()
        : '');

    const sourceAnchor =
      typeof spec.sourceAnchor === 'string' && spec.sourceAnchor.trim()
        ? spec.sourceAnchor.trim()
        : '';

    const style =
      typeof image.style === 'string' && image.style.trim() ? image.style.trim() : '';

    const safeSlideNum = sanitizeSlideNumber(slideNumber);
    const outputFile = resolveSafeOutputPath(outputDir, `image_slide${safeSlideNum}.svg`);
    const svg = this.createAcademicVisualCard({
      description,
      renderDescription,
      sourceAnchor,
      style,
    });

    await writeFile(outputFile, svg, 'utf-8');

    return {
      path: outputFile,
      format: 'svg',
      width: 800,
      height: 600,
    };
  }

  private createAcademicVisualCard(input: {
    description: string;
    renderDescription: string;
    sourceAnchor: string;
    style: string;
  }): string {
    const descLines = wrapPlainText(input.description, 46, 4);
    const renderLines = input.renderDescription
      ? wrapPlainText(input.renderDescription, 62, 6)
      : [];
    const sourceLines = input.sourceAnchor
      ? wrapPlainText(`Source: ${input.sourceAnchor}`, 68, 2)
      : [];
    const escapedStyle = input.style ? escapeXml(truncateText(input.style, 38)) : '';

    const descStartY = 148;
    const descLineHeight = 32;
    const descElements = descLines
      .map(
        (line, i) =>
          `  <text x="64" y="${descStartY + i * descLineHeight}" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#1E293B">${escapeXml(line)}</text>`
      )
      .join('\n');

    const renderSectionY = descStartY + Math.max(1, descLines.length) * descLineHeight + 28;
    let renderBlock = '';
    if (renderLines.length > 0) {
      const renderTextEls = renderLines
        .map(
          (line, i) =>
            `  <text x="64" y="${renderSectionY + 26 + i * 24}" font-family="Arial, sans-serif" font-size="16" fill="#334155">${escapeXml(line)}</text>`
        )
        .join('\n');
      renderBlock = `  <text x="64" y="${renderSectionY}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" letter-spacing="1" fill="#2E5266">RENDER BRIEF</text>\n${renderTextEls}`;
    }

    const footerLines: string[] = [];
    if (sourceLines.length > 0) {
      const baseFooterY = sourceLines.length > 1 ? 516 : 532;
      for (let i = 0; i < sourceLines.length; i++) {
        footerLines.push(
          `  <text x="64" y="${baseFooterY + i * 20}" font-family="Arial, sans-serif" font-size="13" fill="#475569">${escapeXml(sourceLines[i])}</text>`
        );
      }
    }

    const styleBadge = escapedStyle
      ? `  <text x="744" y="72" text-anchor="end" font-family="Arial, sans-serif" font-size="13" fill="#64748B">${escapedStyle}</text>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg">
  <rect width="800" height="600" fill="#FFFFFF"/>
  <rect x="24" y="24" width="752" height="552" rx="10" fill="#F8FAFC" stroke="#2E5266" stroke-width="2"/>
  <rect x="24" y="24" width="12" height="552" rx="4" fill="#2E5266"/>

  <!-- Academic header -->
  <g transform="translate(64, 52)">
    <rect x="0" y="0" width="28" height="22" rx="3" fill="none" stroke="#2E5266" stroke-width="2"/>
    <circle cx="8" cy="7" r="2.5" fill="#2E5266"/>
    <path d="M3,19 L11,11 L17,16 L24,9 L24,19 Z" fill="#2E5266" opacity="0.35"/>
  </g>
  <text x="104" y="70" font-family="Arial, sans-serif" font-size="15" font-weight="bold" letter-spacing="1.2" fill="#2E5266">VISUAL REFERENCE</text>
${styleBadge}
  <line x1="64" y1="96" x2="744" y2="96" stroke="#CBD5E1" stroke-width="1.5"/>

  <!-- Primary visual description -->
${descElements}

  <!-- Render specification details -->
${renderBlock}

  <!-- Source anchor footer -->
  <line x1="64" y1="494" x2="744" y2="494" stroke="#E2E8F0" stroke-width="1"/>
${footerLines.join('\n')}
</svg>`;
  }
}

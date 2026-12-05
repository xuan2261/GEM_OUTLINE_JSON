/**
 * HTML Generator - Generate tables, lists, comparisons as PNG via Puppeteer.
 */

import {
  BaseGenerator,
  sanitizeKind,
  sanitizeSlideNumber,
  resolveSafeOutputPath,
  escapeXml,
  truncateText,
  type GeneratorResult,
  type VisualSpec,
} from './base-generator.js';
import { writeFile, mkdir } from 'fs/promises';
import { resolve } from 'path';

interface TableSpec {
  table?: {
    columns?: unknown[];
    headers?: unknown[];
    rows?: unknown[][];
    title?: unknown;
    headerStyle?: Record<string, string>;
  };
}

interface ListSpec {
  list?: {
    items?: unknown[];
    ordered?: boolean;
    title?: unknown;
  };
}

interface ComparisonSpec {
  comparison?: {
    items?: Array<{ name?: unknown; features?: Record<string, unknown> }>;
    features?: unknown[];
    title?: unknown;
  };
}

export class HTMLGenerator extends BaseGenerator {
  readonly name = 'html';
  readonly outputFormat = 'png' as const;

  private htmlType: 'table' | 'list';

  constructor(htmlType: 'table' | 'list' = 'table') {
    super();
    this.htmlType = htmlType;
  }

  canHandle(spec: VisualSpec): boolean {
    return ['table', 'comparison', 'list'].includes(sanitizeKind(spec.kind));
  }

  async generate(
    spec: VisualSpec,
    outputDir: string,
    slideNumber: number
  ): Promise<GeneratorResult> {
    await mkdir(resolve(outputDir), { recursive: true });

    const safeKind = sanitizeKind(spec.kind);
    const safeSlideNum = sanitizeSlideNumber(slideNumber);
    const html = this.toHtml(spec, safeKind);

    const outputFile = resolveSafeOutputPath(outputDir, `${safeKind}_slide${safeSlideNum}.png`);

    // Try Puppeteer, fallback to SVG
    try {
      const dims = await this.renderWithPuppeteer(html, outputFile);
      return {
        path: outputFile,
        format: 'png',
        width: dims.width,
        height: dims.height,
      };
    } catch {
      // Fallback: create SVG instead
      const svgFile = resolveSafeOutputPath(outputDir, `${safeKind}_slide${safeSlideNum}.svg`);
      const svg = this.createFallbackSvg(safeKind, spec);
      await writeFile(svgFile, svg, 'utf-8');

      return {
        path: svgFile,
        format: 'svg',
        width: 800,
        height: 600,
      };
    }
  }

  private async renderWithPuppeteer(
    html: string,
    outputFile: string
  ): Promise<{ width: number; height: number }> {
    const puppeteer = await import('puppeteer');
    const launchArgs = process.env.ALLOW_NO_SANDBOX === '1'
      ? ['--no-sandbox', '--disable-setuid-sandbox']
      : [];
    const browser = await puppeteer.default.launch({ headless: true, args: launchArgs });

    // Use timeout to prevent resource leaks
    const timeout = setTimeout(async () => {
      try {
        await browser.close();
      } catch {
        /* ignore */
      }
    }, 30000);

    try {
      const page = await browser.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const url = req.url();
        if (url.startsWith('data:') || url === 'about:blank') {
          void req.continue();
        } else {
          void req.abort();
        }
      });
      await page.setViewport({ width: 800, height: 600 });
      await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 15000 });

      const rootEl = await page.$('body > .visual-root');
      const box = rootEl ? await rootEl.boundingBox() : null;

      if (box && box.width > 0 && box.height > 0) {
        const clipX = Math.max(0, Math.floor(box.x - 10));
        const clipY = Math.max(0, Math.floor(box.y - 10));
        const clipWidth = Math.min(800 - clipX, Math.ceil(box.width + 20));
        const clipHeight = Math.ceil(box.height + 20);

        if (clipY + clipHeight > 600) {
          await page.setViewport({ width: 800, height: clipY + clipHeight + 20 });
        }

        await page.screenshot({
          path: outputFile as `${string}.png`,
          clip: {
            x: clipX,
            y: clipY,
            width: clipWidth,
            height: clipHeight,
          },
        });
        return { width: clipWidth, height: clipHeight };
      }

      await page.screenshot({ path: outputFile as `${string}.png`, fullPage: true });
      return { width: 800, height: 600 };
    } finally {
      clearTimeout(timeout);
      await browser.close();
    }
  }

  public toHtml(spec: VisualSpec, kind?: string): string {
    const resolvedKind = sanitizeKind(kind ?? spec.kind);
    const baseStyle = `
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Segoe UI', Arial, sans-serif;
          background: white;
          padding: 20px;
          display: flex;
          justify-content: center;
          align-items: flex-start;
        }
        .visual-root {
          width: 100%;
          max-width: 760px;
        }
        table {
          border-collapse: collapse;
          width: 100%;
          max-width: 760px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        th, td {
          border: 1px solid #e0e0e0;
          padding: 12px 16px;
          text-align: left;
        }
        th {
          background: #2E5266;
          color: white;
          font-weight: 600;
        }
        tr:nth-child(even) { background: #f5f5f5; }
        tr:hover { background: #e8f4fc; }
        ul, ol {
          padding-left: 24px;
          max-width: 760px;
        }
        li {
          margin: 8px 0;
          line-height: 1.6;
        }
        h3 {
          color: #2E5266;
          margin-bottom: 16px;
        }
      </style>
    `;

    switch (resolvedKind) {
      case 'table':
        return this.tableToHtml(spec as TableSpec, baseStyle);
      case 'comparison':
        return this.comparisonToHtml(spec as ComparisonSpec, baseStyle);
      case 'list':
        return this.listToHtml(spec as ListSpec, baseStyle);
      default:
        return `<!DOCTYPE html><html><head><meta charset="UTF-8">${baseStyle}</head><body><div class="visual-root"><p>Unknown kind: ${this.escape(resolvedKind)}</p></div></body></html>`;
    }
  }

  private tableToHtml(spec: TableSpec, baseStyle: string): string {
    const table = spec.table || {};
    const columns =
      Array.isArray(table.columns) && table.columns.length > 0
        ? table.columns
        : Array.isArray(table.headers) && table.headers.length > 0
          ? table.headers
          : ['Column 1', 'Column 2'];
    const rows = Array.isArray(table.rows) ? table.rows : [['Data 1', 'Data 2']];
    const titleHtml =
      table.title !== undefined && table.title !== null && String(table.title).trim().length > 0
        ? `<h3>${this.escape(table.title)}</h3>`
        : '';

    const headerHtml = columns.map((c) => `<th>${this.escape(c)}</th>`).join('');
    const rowsHtml = rows
      .map((row) => {
        const cells = Array.isArray(row) ? row : [row];
        return `<tr>${cells.map((cell) => `<td>${this.escape(cell)}</td>`).join('')}</tr>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">${baseStyle}</head>
<body>
  <div class="visual-root">
    ${titleHtml}
    <table>
      <thead><tr>${headerHtml}</tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`;
  }

  private comparisonToHtml(spec: ComparisonSpec, baseStyle: string): string {
    const comparison = spec.comparison || {};
    const items = Array.isArray(comparison.items) ? comparison.items : [];
    const features = Array.isArray(comparison.features) ? comparison.features : [];
    const titleHtml =
      comparison.title !== undefined &&
      comparison.title !== null &&
      String(comparison.title).trim().length > 0
        ? `<h3>${this.escape(comparison.title)}</h3>`
        : '';

    if (items.length === 0) {
      return this.tableToHtml(
        { table: { columns: ['Feature', 'Option A', 'Option B'], rows: [], title: comparison.title } },
        baseStyle
      );
    }

    const headerHtml = `<th>Feature</th>${items.map((i) => `<th>${this.escape(i?.name ?? '')}</th>`).join('')}`;
    const rowsHtml = features
      .map((feature) => {
        const featureKey = String(feature ?? '');
        const cells = items
          .map((item) => {
            const rawValue = item?.features?.[featureKey];
            const value = rawValue === undefined || rawValue === null || rawValue === '' ? '-' : rawValue;
            return `<td>${this.escape(value)}</td>`;
          })
          .join('');
        return `<tr><td><strong>${this.escape(featureKey)}</strong></td>${cells}</tr>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">${baseStyle}</head>
<body>
  <div class="visual-root">
    ${titleHtml}
    <table>
      <thead><tr>${headerHtml}</tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`;
  }

  private listToHtml(spec: ListSpec, baseStyle: string): string {
    const list = spec.list || {};
    const items = Array.isArray(list.items) && list.items.length > 0
      ? list.items
      : ['Item 1', 'Item 2', 'Item 3'];
    const ordered = Boolean(list.ordered);
    const title = list.title;

    const tag = ordered ? 'ol' : 'ul';
    const itemsHtml = items.map((item) => `<li>${this.escape(item)}</li>`).join('');
    const titleHtml =
      title !== undefined && title !== null && String(title).trim().length > 0
        ? `<h3>${this.escape(title)}</h3>`
        : '';

    return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">${baseStyle}</head>
<body>
  <div class="visual-root">
    ${titleHtml}
    <${tag}>${itemsHtml}</${tag}>
  </div>
</body>
</html>`;
  }

  private escape(text: unknown): string {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private createFallbackSvg(kind: string, spec: VisualSpec): string {
    const description = escapeXml(truncateText(spec.description || `${kind} visual`, 60));
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <rect x="50" y="50" width="700" height="500" rx="10" fill="none" stroke="#f39c12" stroke-width="2"/>
  <text x="400" y="280" text-anchor="middle" font-family="Arial" font-size="20" fill="#f39c12">[${kind.toUpperCase()}]</text>
  <text x="400" y="310" text-anchor="middle" font-family="Arial" font-size="14" fill="#666">${description}</text>
  <text x="400" y="340" text-anchor="middle" font-family="Arial" font-size="12" fill="#999">Puppeteer not available</text>
</svg>`;
  }
}

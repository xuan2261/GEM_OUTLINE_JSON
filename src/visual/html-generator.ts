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
import { existsSync } from 'fs';
import { writeFile, mkdir } from 'fs/promises';
import { resolve } from 'path';

const SVG_FONT_FAMILY = 'DejaVu Sans, Arial, sans-serif';
const VIETNAMESE_CHAR_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const SYSTEM_CHROME_CANDIDATES = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

/**
 * Resolve an available Chromium / Google Chrome executable path for Puppeteer.
 */
export function resolveChromiumPath(puppeteerMod?: { executablePath?: () => string }): string | undefined {
  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
  if (envPath && existsSync(envPath)) {
    return envPath;
  }

  try {
    const bundled = puppeteerMod?.executablePath?.();
    if (bundled && existsSync(bundled)) {
      return bundled;
    }
  } catch {
    // Bundled Chromium not installed
  }

  for (const candidate of SYSTEM_CHROME_CANDIDATES) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

function formatCellValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map((v) => formatCellValue(v)).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidate = obj.label ?? obj.name ?? obj.text ?? obj.title;
    if (candidate !== undefined && candidate !== null) {
      return formatCellValue(candidate);
    }
    return Object.values(obj)
      .map((v) => formatCellValue(v))
      .filter(Boolean)
      .join(': ');
  }
  return String(value);
}

function wrapPlainLines(text: string, maxChars: number, maxLines: number): string[] {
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
        if (!pushLine(current)) {
          current = '';
          break;
        }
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

  if (current) pushLine(current);
  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx].trim();
    while (last.length >= maxChars && last.includes(' ')) {
      last = last.slice(0, last.lastIndexOf(' ')).trim();
    }
    last = last.replace(/[,;:\-–]+$/, '').trim();
    lines[lastIdx] = `${last || truncateText(lines[lastIdx], Math.max(1, maxChars - 1))}…`;
  }
  return lines;
}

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
    items?: Array<{ name?: unknown; title?: unknown; label?: unknown; features?: Record<string, unknown>; [key: string]: unknown }>;
    features?: unknown[];
    columns?: unknown[];
    headers?: unknown[];
    rows?: unknown[][];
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

    // Try Puppeteer, then pure-TS structured vector SVG, then error fallback
    try {
      const dims = await this.renderWithPuppeteer(html, outputFile);
      return {
        path: outputFile,
        format: 'png',
        width: dims.width,
        height: dims.height,
        isFallback: false,
      };
    } catch {
      const svgFile = resolveSafeOutputPath(outputDir, `${safeKind}_slide${safeSlideNum}.svg`);
      const vectorSvg = this.renderStructuredVectorSvg(spec, safeKind);
      if (vectorSvg) {
        await writeFile(svgFile, vectorSvg, 'utf-8');
        return {
          path: svgFile,
          format: 'svg',
          width: 800,
          height: 450,
          isFallback: false,
        };
      }

      // Only emit fallback placeholder when structured data is absent
      const svg = this.createFallbackSvg(safeKind, spec);
      await writeFile(svgFile, svg, 'utf-8');

      return {
        path: svgFile,
        format: 'svg',
        width: 800,
        height: 450,
        isFallback: true,
      };
    }
  }

  private resolveChromeExecutablePath(puppeteerMod: { executablePath?: () => string }): string | undefined {
    return resolveChromiumPath(puppeteerMod);
  }

  private async renderWithPuppeteer(
    html: string,
    outputFile: string
  ): Promise<{ width: number; height: number }> {
    const puppeteer = await import('puppeteer');
    const launchArgs = process.env.ALLOW_NO_SANDBOX === '1'
      ? ['--no-sandbox', '--disable-setuid-sandbox']
      : [];
    const executablePath = this.resolveChromeExecutablePath(
      puppeteer.default as unknown as { executablePath?: () => string }
    );
    const browser = await puppeteer.default.launch({
      headless: true,
      args: launchArgs,
      ...(executablePath ? { executablePath } : {}),
    });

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
      await page.setViewport({ width: 800, height: 600, deviceScaleFactor: 2 });
      await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 15000 });

      const rootEl = await page.$('body > .visual-root');
      const box = rootEl ? await rootEl.boundingBox() : null;

      if (box && box.width > 0 && box.height > 0) {
        const clipX = Math.max(0, Math.floor(box.x - 10));
        const clipY = Math.max(0, Math.floor(box.y - 10));
        const clipWidth = Math.min(800 - clipX, Math.ceil(box.width + 20));
        const clipHeight = Math.ceil(box.height + 20);

        if (clipY + clipHeight > 600) {
          await page.setViewport({ width: 800, height: clipY + clipHeight + 20, deviceScaleFactor: 2 });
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
          font-family: 'Segoe UI', 'DejaVu Sans', Arial, sans-serif;
          background: #FFFFFF;
          color: #1E293B;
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
          border: 2px solid #3D5A6C;
          border-radius: 8px;
          overflow: hidden;
        }
        th, td {
          border: 1.5px solid #7C96A6;
          padding: 12px 16px;
          text-align: left;
          font-size: 16px;
          line-height: 1.45;
        }
        th {
          background: #2E5266;
          color: #FFFFFF;
          font-weight: 700;
        }
        tr:nth-child(even) td { background: #F1F6F9; }
        ul, ol {
          list-style: none;
          padding: 0;
          max-width: 760px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        li {
          background: #EDF3F7;
          border: 1.5px solid #527082;
          border-left: 6px solid #0F766E;
          border-radius: 8px;
          padding: 14px 18px;
          font-size: 17px;
          line-height: 1.5;
          color: #1E293B;
        }
        ol { counter-reset: list-idx; }
        ol li { counter-increment: list-idx; border-left-color: #D97706; }
        ol li::before {
          content: counter(list-idx) '. ';
          font-weight: 700;
          color: #2E5266;
        }
        h3 {
          color: #FFFFFF;
          background: #2E5266;
          border-bottom: 3px solid #D97706;
          border-radius: 8px 8px 0 0;
          padding: 12px 16px;
          margin-bottom: 14px;
          font-size: 18px;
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
    const titleStr = formatCellValue(table.title).trim();
    const titleHtml = titleStr ? `<h3>${this.escape(titleStr)}</h3>` : '';

    const headerHtml = columns.map((c) => `<th>${this.escape(formatCellValue(c))}</th>`).join('');
    const rowsHtml = rows
      .map((row) => {
        const cells = Array.isArray(row) ? row : [row];
        return `<tr>${cells.map((cell) => `<td>${this.escape(formatCellValue(cell))}</td>`).join('')}</tr>`;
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
    const titleStr = formatCellValue(comparison.title).trim();
    const titleHtml = titleStr ? `<h3>${this.escape(titleStr)}</h3>` : '';

    if (items.length === 0) {
      const cols =
        Array.isArray(comparison.columns) && comparison.columns.length > 0
          ? comparison.columns
          : Array.isArray(comparison.headers) && comparison.headers.length > 0
            ? comparison.headers
            : ['Feature', 'Option A', 'Option B'];
      const rows = Array.isArray(comparison.rows) ? comparison.rows : [];
      return this.tableToHtml(
        { table: { columns: cols, rows, title: comparison.title } },
        baseStyle
      );
    }

    const features = this.resolveComparisonFeatures(items, comparison.features);
    const headerHtml = `<th>Feature</th>${items
      .map((i, idx) => `<th>${this.escape(formatCellValue(i?.name ?? i?.title ?? i?.label ?? `Option ${idx + 1}`))}</th>`)
      .join('')}`;
    const rowsHtml = features
      .map((featureKey) => {
        const cells = items
          .map((item) => {
            const rawValue = this.getComparisonCellValue(item, featureKey);
            const value = formatCellValue(rawValue).trim() || '-';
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
    const titleStr = formatCellValue(list.title).trim();

    const tag = ordered ? 'ol' : 'ul';
    const itemsHtml = items.map((item) => `<li>${this.escape(formatCellValue(item))}</li>`).join('');
    const titleHtml = titleStr ? `<h3>${this.escape(titleStr)}</h3>` : '';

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

  private resolveComparisonFeatures(
    items: Array<{ name?: unknown; title?: unknown; label?: unknown; features?: Record<string, unknown>; [key: string]: unknown }>,
    rawFeatures?: unknown[]
  ): string[] {
    if (Array.isArray(rawFeatures) && rawFeatures.length > 0) {
      const explicit = rawFeatures.map((f) => formatCellValue(f).trim()).filter(Boolean);
      if (explicit.length > 0) return explicit;
    }
    const inferred = new Set<string>();
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (item.features && typeof item.features === 'object' && !Array.isArray(item.features)) {
        for (const k of Object.keys(item.features)) {
          if (k.trim()) inferred.add(k.trim());
        }
      } else {
        for (const k of Object.keys(item)) {
          if (!['name', 'title', 'label', 'id', 'features'].includes(k) && k.trim()) {
            inferred.add(k.trim());
          }
        }
      }
    }
    return [...inferred];
  }

  private getComparisonCellValue(
    item: { features?: Record<string, unknown>; [key: string]: unknown } | undefined,
    featureKey: string
  ): unknown {
    if (!item || typeof item !== 'object') return undefined;
    if (item.features && typeof item.features === 'object' && !Array.isArray(item.features)) {
      return item.features[featureKey];
    }
    return item[featureKey];
  }

  /**
   * Render a crisp pure-TS vector SVG (`800x450`) for structured `table`, `comparison`,
   * or `list` specs when Puppeteer is unavailable. Returns `null` when structured data is absent.
   */
  public renderStructuredVectorSvg(spec: VisualSpec, kind?: string): string | null {
    const resolvedKind = sanitizeKind(kind ?? spec.kind);

    if (resolvedKind === 'list') {
      const list = (spec as ListSpec).list;
      const rawItems = Array.isArray(list?.items) ? list.items : [];
      const items = rawItems.map((it) => formatCellValue(it).trim()).filter(Boolean);
      if (items.length === 0) return null;
      const title =
        formatCellValue(list?.title).trim() ||
        (typeof spec.description === 'string' ? spec.description.trim() : '') ||
        'DANH SÁCH NỘI DUNG';
      return this.renderListVectorSvg(title, items, Boolean(list?.ordered));
    }

    if (resolvedKind === 'comparison') {
      const comp = (spec as ComparisonSpec).comparison;
      if (comp && typeof comp === 'object') {
        const items = Array.isArray(comp.items) ? comp.items : [];
        if (items.length > 0) {
          const features = this.resolveComparisonFeatures(items, comp.features);
          if (features.length > 0) {
            const itemNames = items.map((it, idx) =>
              formatCellValue(it?.name ?? it?.title ?? it?.label ?? `Option ${idx + 1}`).trim()
            );
            const sample = [formatCellValue(comp.title), ...itemNames, ...features].join(' ');
            const firstCol = VIETNAMESE_CHAR_RE.test(sample) ? 'Tiêu chí' : 'Feature';
            const headers = [firstCol, ...itemNames];
            const rows = features.map((fk) => [
              fk,
              ...items.map((it) => formatCellValue(this.getComparisonCellValue(it, fk)).trim() || '—'),
            ]);
            const title =
              formatCellValue(comp.title).trim() ||
              (typeof spec.description === 'string' ? spec.description.trim() : '') ||
              'SO SÁNH';
            return this.renderTableVectorSvg(title, headers, rows, true);
          }
        }
        const compCols =
          Array.isArray(comp.columns) && comp.columns.length > 0
            ? comp.columns
            : Array.isArray(comp.headers) && comp.headers.length > 0
              ? comp.headers
              : [];
        const compRows = Array.isArray(comp.rows) ? comp.rows : [];
        if (compCols.length > 0 && compRows.length > 0) {
          const headers = compCols.map((c) => formatCellValue(c).trim());
          const rows = compRows.map((row) => {
            const arr = Array.isArray(row) ? row : [row];
            return headers.map((_, idx) => formatCellValue(arr[idx]).trim());
          });
          const title =
            formatCellValue(comp.title).trim() ||
            (typeof spec.description === 'string' ? spec.description.trim() : '') ||
            'SO SÁNH';
          return this.renderTableVectorSvg(title, headers, rows, true);
        }
      }
    }

    if (resolvedKind === 'table' || resolvedKind === 'comparison') {
      const table = (spec as TableSpec).table;
      if (!table || typeof table !== 'object') return null;
      const rawCols =
        Array.isArray(table.columns) && table.columns.length > 0
          ? table.columns
          : Array.isArray(table.headers) && table.headers.length > 0
            ? table.headers
            : [];
      const rawRows = Array.isArray(table.rows) ? table.rows : [];
      if (rawCols.length === 0 && rawRows.length === 0) return null;

      const colCount =
        rawCols.length > 0
          ? rawCols.length
          : Math.max(...rawRows.map((r) => (Array.isArray(r) ? r.length : 1)), 1);
      const headers =
        rawCols.length > 0
          ? rawCols.map((c) => formatCellValue(c).trim())
          : Array.from({ length: colCount }, (_, idx) => `Cột ${idx + 1}`);
      const rows = rawRows.map((row) => {
        const arr = Array.isArray(row) ? row : [row];
        return headers.map((_, idx) => formatCellValue(arr[idx]).trim());
      });
      const title =
        formatCellValue(table.title).trim() ||
        (typeof spec.description === 'string' ? spec.description.trim() : '') ||
        'BẢNG DỮ LIỆU';
      return this.renderTableVectorSvg(title, headers, rows, resolvedKind === 'comparison');
    }

    return null;
  }

  private renderListVectorSvg(title: string, items: string[], ordered: boolean): string {
    const safeTitle = escapeXml(truncateText(title, 66));
    const maxVisible = 8;
    const visibleItems = items.slice(0, maxVisible);
    const count = visibleItems.length;
    const areaX = 28;
    const areaY = 66;
    const areaW = 744;
    const areaH = items.length > maxVisible ? 336 : 362;
    const gap = Math.min(12, Math.max(6, 48 / Math.max(1, count)));
    const itemH = Math.min(82, Math.max(36, (areaH - gap * (count - 1)) / count));
    const fontSize = count >= 6 ? 12.5 : 14;
    const charsPerLine = Math.max(34, Math.floor((areaW - 76) / (fontSize * 0.56)));
    const maxLines = itemH >= 56 ? 2 : 1;

    const parts: string[] = [];
    visibleItems.forEach((itemText, idx) => {
      const y = areaY + idx * (itemH + gap);
      const cy = y + itemH / 2;

      parts.push(
        `  <rect x="${areaX}" y="${y.toFixed(1)}" width="${areaW}" height="${itemH.toFixed(1)}" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.3"/>`
      );
      parts.push(
        `  <rect x="${areaX}" y="${y.toFixed(1)}" width="5" height="${itemH.toFixed(1)}" rx="2.5" fill="#2E5266"/>`
      );

      if (ordered) {
        parts.push(
          `  <circle cx="${areaX + 28}" cy="${cy.toFixed(1)}" r="13" fill="#2E5266"/>`
        );
        parts.push(
          `  <text x="${areaX + 28}" y="${(cy + 4.5).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );
      } else {
        parts.push(
          `  <circle cx="${areaX + 26}" cy="${cy.toFixed(1)}" r="5" fill="#2E5266"/>`
        );
      }

      const lines = wrapPlainLines(itemText, charsPerLine, maxLines);
      const lineStep = Math.round(fontSize * 1.35);
      const textStartY = cy - ((lines.length - 1) * lineStep) / 2 + fontSize * 0.35;
      lines.forEach((line, lIdx) => {
        parts.push(
          `  <text x="${areaX + 54}" y="${(textStartY + lIdx * lineStep).toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}" fill="#1E293B">${escapeXml(line)}</text>`
        );
      });
    });

    if (items.length > maxVisible) {
      parts.push(
        `  <text x="400" y="428" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" font-weight="bold" fill="#4A6572">+ ${items.length - maxVisible} mục khác (tổng ${items.length} mục)</text>`
      );
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <rect width="800" height="450" fill="#FFFFFF"/>
  <rect x="8" y="8" width="784" height="434" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <rect x="8" y="8" width="784" height="44" rx="10" fill="#2E5266"/>
  <rect x="8" y="36" width="784" height="16" fill="#2E5266"/>
  <text x="26" y="36" font-family="${SVG_FONT_FAMILY}" font-size="15" font-weight="bold" fill="#FFFFFF">${safeTitle}</text>
${parts.join('\n')}
</svg>`;
  }

  private renderTableVectorSvg(
    title: string,
    headers: string[],
    rows: string[][],
    boldFirstColumn: boolean
  ): string {
    const safeTitle = escapeXml(truncateText(title, 66));
    const maxVisibleRows = 12;
    const visibleRows = rows.slice(0, maxVisibleRows);
    const totalRows = 1 + visibleRows.length;

    const tblX = 22;
    const tblY = 62;
    const tblW = 756;
    const tblMaxH = rows.length > maxVisibleRows ? 344 : 368;
    const rowH = Math.min(54, Math.max(24, tblMaxH / Math.max(1, totalRows)));
    const fontSize = totalRows > 9 ? 10.5 : totalRows > 6 ? 11.5 : 12.5;

    // Proportional column widths
    const colWeights = headers.map((h, cIdx) => {
      const maxLen = Math.max(h.length, ...visibleRows.map((r) => (r[cIdx] || '').length));
      return Math.min(36, Math.max(8, maxLen));
    });
    const totalWeight = colWeights.reduce((sum, w) => sum + w, 0) || headers.length;
    const colWidths = colWeights.map((w) => (w / totalWeight) * tblW);

    const parts: string[] = [];

    // Header row
    parts.push(
      `  <rect x="${tblX}" y="${tblY}" width="${tblW}" height="${rowH.toFixed(1)}" fill="#2E5266"/>`
    );
    let cursorX = tblX;
    headers.forEach((header, cIdx) => {
      const cw = colWidths[cIdx];
      const maxChars = Math.max(6, Math.floor((cw - 14) / (fontSize * 0.62)));
      const lines = wrapPlainLines(header, maxChars, rowH >= 36 ? 2 : 1);
      const lineStep = Math.round(fontSize * 1.25);
      const startY = tblY + rowH / 2 - ((lines.length - 1) * lineStep) / 2 + fontSize * 0.35;
      lines.forEach((ln, lIdx) => {
        parts.push(
          `  <text x="${(cursorX + 8).toFixed(1)}" y="${(startY + lIdx * lineStep).toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}" font-weight="bold" fill="#FFFFFF">${escapeXml(ln)}</text>`
        );
      });
      if (cIdx > 0) {
        parts.push(
          `  <line x1="${cursorX.toFixed(1)}" y1="${tblY}" x2="${cursorX.toFixed(1)}" y2="${(tblY + rowH * totalRows).toFixed(1)}" stroke="#CBD5E1" stroke-width="1"/>`
        );
      }
      cursorX += cw;
    });

    // Data rows
    visibleRows.forEach((row, rIdx) => {
      const ry = tblY + (rIdx + 1) * rowH;
      const fill = rIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      parts.push(
        `  <rect x="${tblX}" y="${ry.toFixed(1)}" width="${tblW}" height="${rowH.toFixed(1)}" fill="${fill}" stroke="#CBD5E1" stroke-width="0.8"/>`
      );
      let cellX = tblX;
      headers.forEach((_, cIdx) => {
        const cw = colWidths[cIdx];
        const cellVal = row[cIdx] || '';
        const maxChars = Math.max(6, Math.floor((cw - 14) / (fontSize * 0.58)));
        const lines = wrapPlainLines(cellVal, maxChars, rowH >= 38 ? 2 : 1);
        const lineStep = Math.round(fontSize * 1.25);
        const startY = ry + rowH / 2 - ((lines.length - 1) * lineStep) / 2 + fontSize * 0.35;
        const weightAttr = boldFirstColumn && cIdx === 0 ? ' font-weight="bold"' : '';
        lines.forEach((ln, lIdx) => {
          parts.push(
            `  <text x="${(cellX + 8).toFixed(1)}" y="${(startY + lIdx * lineStep).toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}"${weightAttr} fill="#1E293B">${escapeXml(ln)}</text>`
          );
        });
        cellX += cw;
      });
    });

    // Outer table border
    parts.push(
      `  <rect x="${tblX}" y="${tblY}" width="${tblW}" height="${(rowH * totalRows).toFixed(1)}" fill="none" stroke="#2E5266" stroke-width="1.5"/>`
    );

    if (rows.length > maxVisibleRows) {
      parts.push(
        `  <text x="400" y="430" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="11.5" font-weight="bold" fill="#4A6572">+ ${rows.length - maxVisibleRows} dòng tiếp theo (tổng ${rows.length} dòng)</text>`
      );
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <rect width="800" height="450" fill="#FFFFFF"/>
  <rect x="8" y="8" width="784" height="434" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <rect x="8" y="8" width="784" height="42" rx="10" fill="#2E5266"/>
  <rect x="8" y="34" width="784" height="16" fill="#2E5266"/>
  <text x="24" y="34" font-family="${SVG_FONT_FAMILY}" font-size="14" font-weight="bold" fill="#FFFFFF">${safeTitle}</text>
${parts.join('\n')}
</svg>`;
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
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <rect x="50" y="40" width="700" height="370" rx="10" fill="none" stroke="#f39c12" stroke-width="2"/>
  <text x="400" y="205" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="20" fill="#f39c12">[${kind.toUpperCase()}]</text>
  <text x="400" y="235" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="14" fill="#666">${description}</text>
  <text x="400" y="265" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" fill="#999">Puppeteer not available</text>
</svg>`;
  }
}

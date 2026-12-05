/**
 * Mermaid Generator - Generate diagrams using Mermaid CLI.
 * Handles: diagram, flowchart, process, timeline, tree (mindmap)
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
import { spawn } from 'child_process';
import { writeFile, mkdir } from 'fs/promises';
import { resolve } from 'path';

/**
 * Execute command safely using spawn (no shell injection) with bounded timeout.
 */
function execCommand(command: string, args: string[], timeoutMs: number = 25000): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const proc = spawn(command, args, { stdio: 'pipe' });
    proc.stdout?.resume();
    proc.stderr?.resume();

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          proc.kill('SIGKILL');
        } catch {
          // Ignore kill errors
        }
        reject(new Error(`Command '${command}' timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    proc.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code === 0) resolvePromise();
      else reject(new Error(`Command failed with code ${code}`));
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

const SVG_FONT_FAMILY = 'DejaVu Sans, Arial, sans-serif';

function wrapSvgPlainText(text: string, maxChars: number, maxLines: number): string[] {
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

type DiagramType = 'flowchart' | 'timeline' | 'mindmap' | 'graph';

type StepItem =
  | string
  | {
      label?: unknown;
      name?: unknown;
      text?: unknown;
      title?: unknown;
      [key: string]: unknown;
    };

interface ProcessSpec {
  process?: {
    title?: unknown;
    steps?: StepItem[];
    direction?: 'LR' | 'TD' | 'RL' | 'BT';
  };
}

interface DiagramSpec {
  diagram?: {
    title?: unknown;
    nodes?: Array<{ id?: string; label: unknown; shape?: string }>;
    edges?: Array<{ from: string; to: string; label?: unknown }>;
    layoutHint?: string;
    direction?: 'LR' | 'TD' | 'RL' | 'BT';
  };
}

interface FlowchartSpec {
  flowchart?: {
    title?: unknown;
    nodes?: Array<{ id?: string; label: unknown; shape?: string }>;
    edges?: Array<{ from: string; to: string; label?: unknown }>;
    steps?: StepItem[];
    direction?: 'LR' | 'TD' | 'RL' | 'BT';
  };
  mermaidExport?: {
    code?: string;
  };
}

interface TimelineSpec {
  timeline?: {
    title?: unknown;
    events?: Array<{ period?: unknown; items?: unknown[] }>;
  };
}

interface TreeNodeNormalized {
  label: string;
  children: TreeNodeNormalized[];
}

interface TreeSpec {
  tree?: {
    title?: unknown;
    root?: unknown;
    children?: unknown[];
  };
}

export class MermaidGenerator extends BaseGenerator {
  readonly name = 'mermaid';
  readonly outputFormat = 'svg' as const;

  private diagramType: DiagramType;

  constructor(diagramType: DiagramType = 'flowchart') {
    super();
    this.diagramType = diagramType;
  }

  canHandle(spec: VisualSpec): boolean {
    const kind = sanitizeKind(spec.kind);
    return ['diagram', 'flowchart', 'process', 'timeline', 'tree'].includes(kind);
  }

  async generate(
    spec: VisualSpec,
    outputDir: string,
    slideNumber: number
  ): Promise<GeneratorResult> {
    const safeKind = sanitizeKind(spec.kind);
    const safeSlideNum = sanitizeSlideNumber(slideNumber);
    const mmdContent = this.buildMermaid(spec, safeKind);

    await mkdir(resolve(outputDir), { recursive: true });

    const mmdFile = resolveSafeOutputPath(outputDir, `temp_${safeSlideNum}.mmd`);
    const outputFile = resolveSafeOutputPath(outputDir, `${safeKind}_slide${safeSlideNum}.svg`);

    await writeFile(mmdFile, mmdContent, 'utf-8');

    try {
      // Try using mermaid-cli (mmdc) - safe spawn, no shell injection
      await execCommand('mmdc', ['-i', mmdFile, '-o', outputFile, '-t', 'neutral', '-b', 'transparent']);
      return {
        path: outputFile,
        format: 'svg',
        width: 800,
        height: 600,
        isFallback: false,
      };
    } catch {
      // Pure-TS academic vector SVG rendering when structured data is present
      const vectorSvg = this.renderStructuredVectorSvg(spec, safeKind);
      if (vectorSvg) {
        await writeFile(outputFile, vectorSvg, 'utf-8');
        return {
          path: outputFile,
          format: 'svg',
          width: 800,
          height: 450,
          isFallback: false,
        };
      }

      // Only emit fallback placeholder when spec has zero structured data and mmdc failed
      const fallbackSvg = this.createFallbackSvg(safeKind, spec.description || '');
      await writeFile(outputFile, fallbackSvg, 'utf-8');
      return {
        path: outputFile,
        format: 'svg',
        width: 800,
        height: 450,
        isFallback: true,
      };
    } finally {
      // Cleanup temp file
      try {
        const fs = await import('fs/promises');
        await fs.unlink(mmdFile);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  /**
   * Build Mermaid source from visual spec.
   */
  public buildMermaid(spec: VisualSpec, kind?: string): string {
    const resolvedKind = sanitizeKind(kind ?? spec.kind);

    // Prefer explicit Stage 4A mermaidExport.code when provided
    const mermaidExport = (spec as FlowchartSpec).mermaidExport;
    if (mermaidExport && typeof mermaidExport.code === 'string' && mermaidExport.code.trim().length > 0) {
      return mermaidExport.code.trim();
    }

    switch (resolvedKind) {
      case 'process':
        return this.processToMermaid(spec as ProcessSpec);
      case 'flowchart':
        return this.flowchartToMermaid(spec as FlowchartSpec & DiagramSpec & ProcessSpec);
      case 'diagram':
        return this.diagramToMermaid(spec as DiagramSpec);
      case 'timeline':
        return this.timelineToMermaid(spec as TimelineSpec);
      case 'tree':
        return this.treeToMermaid(spec as TreeSpec);
      default:
        return this.defaultFlowchart(spec.description || 'Diagram');
    }
  }

  private extractStepText(step: unknown, fallback = ''): string {
    if (typeof step === 'string') return step;
    if (step !== null && typeof step === 'object') {
      const obj = step as Record<string, unknown>;
      const candidate = obj.label ?? obj.name ?? obj.text ?? obj.title;
      if (candidate !== undefined && candidate !== null) {
        return String(candidate);
      }
    }
    if (step === undefined || step === null) return fallback;
    return String(step);
  }

  private processToMermaid(spec: ProcessSpec): string {
    const process = spec.process || {};
    const steps =
      Array.isArray(process.steps) && process.steps.length > 0
        ? process.steps
        : ['Step 1', 'Step 2', 'Step 3'];
    const direction = process.direction || 'LR';

    const nodes = steps
      .map((step, i) => {
        const text = this.extractStepText(step, `Step ${i + 1}`).trim() || `Step ${i + 1}`;
        return `S${i}["${this.escapeLabel(text)}"]`;
      })
      .join(' --> ');

    return `flowchart ${direction}\n    ${nodes}`;
  }

  private flowchartToMermaid(spec: FlowchartSpec & DiagramSpec & ProcessSpec): string {
    const fc = spec.flowchart;
    if (fc) {
      if (Array.isArray(fc.nodes) && fc.nodes.length > 0) {
        return this.renderNodesAndEdges(fc.nodes, fc.edges || [], fc.direction || 'TD');
      }
      if (Array.isArray(fc.steps) && fc.steps.length > 0) {
        return this.processToMermaid({
          process: { steps: fc.steps, direction: fc.direction || 'TD' },
        });
      }
    }

    if (spec.diagram && (spec.diagram.nodes?.length || spec.diagram.edges?.length)) {
      return this.diagramToMermaid(spec);
    }

    if (spec.process && spec.process.steps?.length) {
      return this.processToMermaid(spec);
    }

    return this.defaultFlowchart((spec as VisualSpec).description || 'Flowchart');
  }

  private diagramToMermaid(spec: DiagramSpec): string {
    const diagram = spec.diagram || {};
    const nodes = diagram.nodes || [];
    const edges = diagram.edges || [];

    if (nodes.length === 0 && edges.length === 0) {
      return this.defaultFlowchart((spec as VisualSpec).description || 'Diagram');
    }

    return this.renderNodesAndEdges(nodes, edges, diagram.direction || 'TD');
  }

  private renderNodesAndEdges(
    nodes: Array<{ id?: string; label: unknown; shape?: string }>,
    edges: Array<{ from: string; to: string; label?: unknown }>,
    direction: string
  ): string {
    let mmd = `flowchart ${direction}\n`;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const id = node.id || `S${i}`;
      const labelText = this.extractStepText(node.label, id).trim() || id;
      const shape =
        node.shape === 'diamond'
          ? `{${this.escapeLabel(labelText)}}`
          : node.shape === 'circle'
            ? `((${this.escapeLabel(labelText)}))`
            : `["${this.escapeLabel(labelText)}"]`;
      mmd += `    ${id}${shape}\n`;
    }

    for (const edge of edges) {
      const edgeText = edge.label !== undefined && edge.label !== null
        ? this.extractStepText(edge.label, '').trim()
        : '';
      const label = edgeText ? `|${this.escapeLabel(edgeText)}|` : '';
      mmd += `    ${edge.from} -->${label} ${edge.to}\n`;
    }

    return mmd;
  }

  private timelineToMermaid(spec: TimelineSpec): string {
    const timeline = spec.timeline || {};
    const title = this.extractStepText(timeline.title, 'Timeline').trim() || 'Timeline';
    const events = Array.isArray(timeline.events) ? timeline.events : [];

    let mmd = `timeline\n    title ${this.escapeLabel(title)}\n`;

    for (const event of events) {
      const period = this.extractStepText(event?.period, 'Period').trim() || 'Period';
      mmd += `    ${this.escapeLabel(period)}\n`;
      for (const item of event?.items || []) {
        const itemText = this.extractStepText(item, '').trim();
        if (itemText) {
          mmd += `        : ${this.escapeLabel(itemText)}\n`;
        }
      }
    }

    return mmd;
  }

  private treeToMermaid(spec: TreeSpec): string {
    const tree = spec.tree || { root: 'Root' };
    const rawRoot = this.extractStepText(tree.root, '').trim();
    const fallbackRoot = this.extractStepText((spec as VisualSpec).description, '').trim();
    const safeRoot = rawRoot || fallbackRoot || 'Root';

    let mmd = 'mindmap\n';
    mmd += `  root((${this.escapeLabel(safeRoot)}))\n`;

    const addChildren = (children: unknown[], indent: number) => {
      if (!Array.isArray(children)) return;
      for (const child of children) {
        const spaces = '  '.repeat(indent);
        if (typeof child === 'string') {
          const text = child.trim();
          if (text) {
            mmd += `${spaces}${this.escapeLabel(text)}\n`;
          }
        } else if (typeof child === 'object' && child !== null) {
          const c = child as { label?: unknown; name?: unknown; text?: unknown; children?: unknown[] };
          const childText = this.extractStepText(c, 'Node').trim() || 'Node';
          mmd += `${spaces}${this.escapeLabel(childText)}\n`;
          if (c.children) {
            addChildren(c.children, indent + 1);
          }
        }
      }
    };

    if (tree.children) {
      addChildren(tree.children, 2);
    }

    return mmd;
  }

  private defaultFlowchart(title: string): string {
    return `flowchart TD\n    S0["${this.escapeLabel(title)}"]`;
  }

  private escapeLabel(text: unknown): string {
    return String(text ?? '')
      .replace(/"/g, "'")
      .replace(/\n/g, ' ')
      .substring(0, 100);
  }

  /**
   * Render a crisp pure-TS academic vector SVG (`800x450`) from structured visual specs
   * (`diagram`/`flowchart` nodes+edges, `process` steps, `timeline` events, `tree` root+children).
   * Returns `null` when no structured visual data is available.
   */
  public renderStructuredVectorSvg(spec: VisualSpec, kind?: string): string | null {
    const resolvedKind = sanitizeKind(kind ?? spec.kind);
    const fullSpec = spec as DiagramSpec & FlowchartSpec & ProcessSpec & TimelineSpec & TreeSpec;

    if (resolvedKind === 'process') {
      const steps = Array.isArray(fullSpec.process?.steps) ? fullSpec.process.steps : [];
      if (steps.length > 0) {
        const title =
          this.extractStepText(fullSpec.process?.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderProcessVectorSvg(steps, fullSpec.process?.direction || 'LR', title);
      }
      return null;
    }

    if (resolvedKind === 'flowchart' || resolvedKind === 'diagram') {
      const primary = resolvedKind === 'flowchart' ? fullSpec.flowchart : fullSpec.diagram;
      const secondary = resolvedKind === 'flowchart' ? fullSpec.diagram : fullSpec.flowchart;
      const graphObj =
        primary && ((primary.nodes?.length ?? 0) > 0 || (primary.edges?.length ?? 0) > 0)
          ? primary
          : secondary && ((secondary.nodes?.length ?? 0) > 0 || (secondary.edges?.length ?? 0) > 0)
            ? secondary
            : undefined;

      if (graphObj) {
        const rawNodes = Array.isArray(graphObj.nodes) ? graphObj.nodes : [];
        const rawEdges = Array.isArray(graphObj.edges) ? graphObj.edges : [];
        const layoutHint =
          'layoutHint' in graphObj && typeof graphObj.layoutHint === 'string'
            ? graphObj.layoutHint
            : '';
        const direction = graphObj.direction || (resolvedKind === 'flowchart' ? 'TD' : 'TD');
        const title =
          this.extractStepText(graphObj.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderGraphVectorSvg(rawNodes, rawEdges, direction, layoutHint, title, resolvedKind);
      }

      const fcSteps = Array.isArray(fullSpec.flowchart?.steps) ? fullSpec.flowchart.steps : [];
      if (fcSteps.length > 0) {
        const title =
          this.extractStepText(fullSpec.flowchart?.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderProcessVectorSvg(fcSteps, fullSpec.flowchart?.direction || 'TD', title);
      }

      const procSteps = Array.isArray(fullSpec.process?.steps) ? fullSpec.process.steps : [];
      if (procSteps.length > 0) {
        const title =
          this.extractStepText(fullSpec.process?.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderProcessVectorSvg(procSteps, fullSpec.process?.direction || 'LR', title);
      }

      return null;
    }

    if (resolvedKind === 'timeline') {
      const events = Array.isArray(fullSpec.timeline?.events) ? fullSpec.timeline.events : [];
      if (events.length > 0) {
        const title =
          this.extractStepText(fullSpec.timeline?.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderTimelineVectorSvg(events, title);
      }
      return null;
    }

    if (resolvedKind === 'tree') {
      const tree = fullSpec.tree;
      if (!tree) return null;
      const rootLabel = this.extractStepText(tree.root, '').trim();
      const children = this.normalizeTreeChildren(tree.children);
      if (rootLabel.length > 0 || children.length > 0) {
        const effectiveRoot =
          rootLabel ||
          (typeof spec.description === 'string' && spec.description.trim()
            ? spec.description.trim()
            : 'Root');
        const title = this.extractStepText(tree.title, '').trim();
        return this.renderTreeVectorSvg(effectiveRoot, children, title);
      }
      return null;
    }

    return null;
  }

  private normalizeTreeChildren(raw: unknown): TreeNodeNormalized[] {
    if (!Array.isArray(raw)) return [];
    const out: TreeNodeNormalized[] = [];
    for (const item of raw) {
      if (typeof item === 'string') {
        const label = item.trim();
        if (label) out.push({ label, children: [] });
      } else if (item && typeof item === 'object') {
        const obj = item as { label?: unknown; name?: unknown; text?: unknown; title?: unknown; children?: unknown[] };
        const label = this.extractStepText(obj, '').trim();
        const nested = this.normalizeTreeChildren(obj.children);
        if (label || nested.length > 0) {
          out.push({ label: label || 'Node', children: nested });
        }
      }
    }
    return out;
  }

  private wrapVectorSvgFrame(headerTitle: string, badgeLabel: string, bodySvg: string): string {
    const safeHeader = escapeXml(truncateText(headerTitle || badgeLabel, 68));
    const safeBadge = escapeXml(truncateText(badgeLabel, 20));
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="#2E5266"/>
    </marker>
  </defs>
  <rect width="800" height="450" fill="#FFFFFF"/>
  <rect x="8" y="8" width="784" height="434" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <rect x="8" y="8" width="784" height="42" rx="10" fill="#2E5266"/>
  <rect x="8" y="34" width="784" height="16" fill="#2E5266"/>
  <text x="24" y="34" font-family="${SVG_FONT_FAMILY}" font-size="14" font-weight="bold" fill="#FFFFFF">${safeHeader}</text>
  <rect x="694" y="17" width="84" height="22" rx="11" fill="#FFFFFF" fill-opacity="0.18"/>
  <text x="736" y="32" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="#FFFFFF">${safeBadge}</text>
${bodySvg}
</svg>`;
  }

  private renderCenteredTextLines(
    lines: string[],
    cx: number,
    cy: number,
    fontSize: number,
    fill: string,
    bold: boolean = false
  ): string {
    const lineHeight = Math.round(fontSize * 1.32);
    const totalHeight = lines.length * lineHeight;
    const startY = cy - totalHeight / 2 + fontSize * 0.85;
    const weightAttr = bold ? ' font-weight="bold"' : '';
    return lines
      .map(
        (line, i) =>
          `  <text x="${cx.toFixed(1)}" y="${(startY + i * lineHeight).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}"${weightAttr} fill="${fill}">${escapeXml(line)}</text>`
      )
      .join('\n');
  }

  private renderGraphVectorSvg(
    rawNodes: Array<{ id?: string; label: unknown; shape?: string }>,
    rawEdges: Array<{ from: string; to: string; label?: unknown }>,
    direction: string,
    layoutHint: string,
    title: string,
    kind: string
  ): string {
    // Normalize nodes & synthesize any edge endpoints not explicitly listed
    const nodeMap = new Map<string, { id: string; label: string; shape: string; order: number }>();
    rawNodes.forEach((n, idx) => {
      const id = (typeof n?.id === 'string' && n.id.trim()) || `S${idx}`;
      const label = this.extractStepText(n?.label, id).trim() || id;
      const shape = typeof n?.shape === 'string' ? n.shape.toLowerCase() : 'rect';
      if (!nodeMap.has(id)) {
        nodeMap.set(id, { id, label, shape, order: nodeMap.size });
      }
    });

    const edges: Array<{ from: string; to: string; label: string }> = [];
    for (const e of rawEdges) {
      if (!e || typeof e.from !== 'string' || typeof e.to !== 'string') continue;
      const from = e.from.trim();
      const to = e.to.trim();
      if (!from || !to) continue;
      if (!nodeMap.has(from)) {
        nodeMap.set(from, { id: from, label: from, shape: 'rect', order: nodeMap.size });
      }
      if (!nodeMap.has(to)) {
        nodeMap.set(to, { id: to, label: to, shape: 'rect', order: nodeMap.size });
      }
      const label =
        e.label !== undefined && e.label !== null ? this.extractStepText(e.label, '').trim() : '';
      edges.push({ from, to, label });
    }

    const nodes = [...nodeMap.values()];
    if (nodes.length === 0) {
      return this.createFallbackSvg(kind, title);
    }

    // Compute topological layers (bounded relaxation to stay safe on cyclic graphs)
    const layerOf = new Map<string, number>();
    const inDegree = new Map<string, number>();
    for (const n of nodes) {
      layerOf.set(n.id, 0);
      inDegree.set(n.id, 0);
    }
    for (const e of edges) {
      if (e.from !== e.to) {
        inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
      }
    }

    const maxRelax = Math.min(nodes.length, 12);
    for (let iter = 0; iter < maxRelax; iter++) {
      let changed = false;
      for (const e of edges) {
        if (e.from === e.to) continue;
        const fromLayer = layerOf.get(e.from) ?? 0;
        const toLayer = layerOf.get(e.to) ?? 0;
        if (toLayer < fromLayer + 1 && fromLayer + 1 < maxRelax) {
          layerOf.set(e.to, fromLayer + 1);
          changed = true;
        }
      }
      if (!changed) break;
    }

    // Group nodes by layer
    const maxLayer = Math.max(...layerOf.values(), 0);
    const layers: Array<Array<{ id: string; label: string; shape: string; order: number }>> =
      Array.from({ length: maxLayer + 1 }, () => []);
    for (const n of nodes) {
      layers[layerOf.get(n.id) ?? 0].push(n);
    }
    for (const grp of layers) {
      grp.sort((a, b) => a.order - b.order);
    }

    const dirUpper = String(direction || 'TD').toUpperCase();
    const isHorizontal =
      dirUpper === 'LR' ||
      dirUpper === 'RL' ||
      /lr|rl|left-to-right|horizontal/i.test(layoutHint);
    if (dirUpper === 'RL' || dirUpper === 'BT') {
      layers.reverse();
    }

    // Bounding area inside frame
    const areaX = 24;
    const areaY = 64;
    const areaW = 752;
    const areaH = 366;
    const numLayers = layers.length;

    interface BoxPos {
      id: string;
      label: string;
      shape: string;
      x: number;
      y: number;
      w: number;
      h: number;
      cx: number;
      cy: number;
      layer: number;
    }

    const posMap = new Map<string, BoxPos>();

    if (isHorizontal) {
      const gapX = numLayers > 1 ? Math.min(62, Math.max(36, 150 / numLayers)) : 0;
      const cellW = (areaW - gapX * (numLayers - 1)) / numLayers;
      const nodeW = Math.min(220, Math.max(110, cellW));
      const totalSpanW = nodeW * numLayers + gapX * (numLayers - 1);
      const startX = areaX + (areaW - totalSpanW) / 2;

      layers.forEach((grp, lIdx) => {
        const count = grp.length;
        const gapY = count > 1 ? Math.min(28, Math.max(12, 80 / count)) : 0;
        const maxH = (areaH - gapY * (count - 1)) / count;
        const nodeH = Math.min(92, Math.max(48, maxH));
        const totalSpanH = nodeH * count + gapY * (count - 1);
        const startY = areaY + (areaH - totalSpanH) / 2;
        const x = startX + lIdx * (nodeW + gapX);

        grp.forEach((node, nIdx) => {
          const y = startY + nIdx * (nodeH + gapY);
          posMap.set(node.id, {
            id: node.id,
            label: node.label,
            shape: node.shape,
            x,
            y,
            w: nodeW,
            h: nodeH,
            cx: x + nodeW / 2,
            cy: y + nodeH / 2,
            layer: lIdx,
          });
        });
      });
    } else {
      const gapY = numLayers > 1 ? Math.min(30, Math.max(16, 100 / numLayers)) : 0;
      const maxH = (areaH - gapY * (numLayers - 1)) / numLayers;
      const nodeH = Math.min(72, Math.max(40, maxH));
      const totalSpanH = nodeH * numLayers + gapY * (numLayers - 1);
      const startY = areaY + (areaH - totalSpanH) / 2;

      layers.forEach((grp, lIdx) => {
        const count = grp.length;
        const gapX = count > 1 ? Math.min(36, Math.max(16, 90 / count)) : 0;
        const maxW = (areaW - gapX * (count - 1)) / count;
        const nodeW = Math.min(340, Math.max(140, maxW));
        const totalSpanW = nodeW * count + gapX * (count - 1);
        const startX = areaX + (areaW - totalSpanW) / 2;
        const y = startY + lIdx * (nodeH + gapY);

        grp.forEach((node, nIdx) => {
          const x = startX + nIdx * (nodeW + gapX);
          posMap.set(node.id, {
            id: node.id,
            label: node.label,
            shape: node.shape,
            x,
            y,
            w: nodeW,
            h: nodeH,
            cx: x + nodeW / 2,
            cy: y + nodeH / 2,
            layer: lIdx,
          });
        });
      });
    }

    const parts: string[] = [];

    // 1. Edges & edge labels
    for (const edge of edges) {
      const src = posMap.get(edge.from);
      const dst = posMap.get(edge.to);
      if (!src || !dst || src.id === dst.id) continue;

      let x1: number;
      let y1: number;
      let x2: number;
      let y2: number;

      if (isHorizontal) {
        if (src.cx <= dst.cx) {
          x1 = src.x + src.w;
          y1 = src.cy;
          x2 = dst.x - 3;
          y2 = dst.cy;
        } else {
          x1 = src.x;
          y1 = src.cy;
          x2 = dst.x + dst.w + 3;
          y2 = dst.cy;
        }
      } else {
        if (src.cy <= dst.cy) {
          x1 = src.cx;
          y1 = src.y + src.h;
          x2 = dst.cx;
          y2 = dst.y - 3;
        } else {
          x1 = src.cx;
          y1 = src.y;
          x2 = dst.cx;
          y2 = dst.y + dst.h + 3;
        }
      }

      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const isStraight = Math.abs(x1 - x2) < 2 || Math.abs(y1 - y2) < 2;

      if (isStraight) {
        parts.push(
          `  <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#2E5266" stroke-width="1.8" marker-end="url(#arrow)"/>`
        );
      } else if (isHorizontal) {
        parts.push(
          `  <path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="#2E5266" stroke-width="1.8" marker-end="url(#arrow)"/>`
        );
      } else {
        parts.push(
          `  <path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="#2E5266" stroke-width="1.8" marker-end="url(#arrow)"/>`
        );
      }

      if (edge.label) {
        const shortLabel = truncateText(edge.label, 22);
        const pillW = Math.min(130, Math.max(38, shortLabel.length * 6.8 + 14));
        const pillH = 19;
        parts.push(
          `  <rect x="${(midX - pillW / 2).toFixed(1)}" y="${(midY - pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="9" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1"/>`
        );
        parts.push(
          `  <text x="${midX.toFixed(1)}" y="${(midY + 4).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="#2E5266">${escapeXml(shortLabel)}</text>`
        );
      }
    }

    // 2. Nodes
    for (const pos of posMap.values()) {
      const fontSize = pos.h <= 48 ? 11 : pos.h <= 62 ? 11.5 : 12.5;
      const charsPerLine = Math.max(12, Math.floor((pos.w - 22) / (fontSize * 0.6)));
      const maxLines = pos.h <= 50 ? 2 : 3;
      const lines = wrapSvgPlainText(pos.label, charsPerLine, maxLines);

      if (pos.shape === 'diamond') {
        const hw = Math.min(pos.w * 0.48, 120);
        const hh = pos.h * 0.52;
        const pts = `${pos.cx.toFixed(1)},${(pos.cy - hh).toFixed(1)} ${(pos.cx + hw).toFixed(1)},${pos.cy.toFixed(1)} ${pos.cx.toFixed(1)},${(pos.cy + hh).toFixed(1)} ${(pos.cx - hw).toFixed(1)},${pos.cy.toFixed(1)}`;
        parts.push(`  <polygon points="${pts}" fill="#EDF4F8" stroke="#2E5266" stroke-width="2"/>`);
        parts.push(this.renderCenteredTextLines(lines, pos.cx, pos.cy, fontSize, '#1E293B', true));
      } else if (pos.shape === 'circle') {
        const rx = Math.min(pos.w * 0.45, 95);
        const ry = pos.h * 0.48;
        parts.push(
          `  <ellipse cx="${pos.cx.toFixed(1)}" cy="${pos.cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="#EDF4F8" stroke="#2E5266" stroke-width="2"/>`
        );
        parts.push(this.renderCenteredTextLines(lines, pos.cx, pos.cy, fontSize, '#1E293B', true));
      } else {
        const isRoot = pos.layer === 0;
        const fill = isRoot ? '#EDF4F8' : '#F8FAFC';
        parts.push(
          `  <rect x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" width="${pos.w.toFixed(1)}" height="${pos.h.toFixed(1)}" rx="8" fill="${fill}" stroke="#2E5266" stroke-width="1.8"/>`
        );
        parts.push(
          `  <rect x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" width="5" height="${pos.h.toFixed(1)}" rx="2.5" fill="#2E5266"/>`
        );
        parts.push(this.renderCenteredTextLines(lines, pos.cx + 2, pos.cy, fontSize, '#1E293B', isRoot));
      }
    }

    const badge = kind === 'flowchart' ? 'FLOWCHART' : 'DIAGRAM';
    return this.wrapVectorSvgFrame(title || badge, badge, parts.join('\n'));
  }

  private renderProcessVectorSvg(steps: StepItem[], direction: string, title: string): string {
    const cleanSteps = steps
      .map((s, idx) => this.extractStepText(s, `Bước ${idx + 1}`).trim() || `Bước ${idx + 1}`);
    const total = cleanSteps.length;
    const maxVisible = 12;
    const visibleSteps = cleanSteps.slice(0, maxVisible);
    const dirUpper = String(direction || 'LR').toUpperCase();
    const parts: string[] = [];

    if (visibleSteps.length <= 5 && dirUpper !== 'TD' && dirUpper !== 'BT') {
      // Single horizontal row of step cards with numbered badges & arrows
      const count = visibleSteps.length;
      const areaX = 24;
      const areaW = 752;
      const arrowGap = 28;
      const cardW = (areaW - arrowGap * (count - 1)) / count;
      const cardH = 210;
      const cardY = 148;
      const fontSize = count >= 5 ? 11.5 : 12.5;
      const charsPerLine = Math.max(12, Math.floor((cardW - 20) / (fontSize * 0.6)));

      visibleSteps.forEach((stepText, idx) => {
        const x = areaX + idx * (cardW + arrowGap);
        const cx = x + cardW / 2;

        // Card container
        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="${cardH}" rx="10" fill="#F8FAFC" stroke="#2E5266" stroke-width="1.8"/>`
        );
        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="8" rx="4" fill="#2E5266"/>`
        );
        // Step circle badge
        parts.push(
          `  <circle cx="${cx.toFixed(1)}" cy="${cardY}" r="18" fill="#2E5266" stroke="#FFFFFF" stroke-width="3"/>`
        );
        parts.push(
          `  <text x="${cx.toFixed(1)}" y="${cardY + 5}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="13" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );

        const lines = wrapSvgPlainText(stepText, charsPerLine, 6);
        parts.push(
          this.renderCenteredTextLines(lines, cx, cardY + cardH / 2 + 10, fontSize, '#1E293B', false)
        );

        // Arrow to next card
        if (idx < count - 1) {
          const ax1 = x + cardW + 3;
          const ax2 = x + cardW + arrowGap - 5;
          const ay = cardY + cardH / 2;
          parts.push(
            `  <line x1="${ax1.toFixed(1)}" y1="${ay}" x2="${ax2.toFixed(1)}" y2="${ay}" stroke="#2E5266" stroke-width="2.2" marker-end="url(#arrow)"/>`
          );
        }
      });
    } else if (visibleSteps.length <= 5) {
      // Vertical stack for TD direction
      const count = visibleSteps.length;
      const areaY = 66;
      const areaH = 362;
      const gapY = 18;
      const cardH = Math.min(68, (areaH - gapY * (count - 1)) / count);
      const totalH = cardH * count + gapY * (count - 1);
      const startY = areaY + (areaH - totalH) / 2;
      const cardW = 620;
      const cardX = (800 - cardW) / 2;

      visibleSteps.forEach((stepText, idx) => {
        const y = startY + idx * (cardH + gapY);
        const cy = y + cardH / 2;
        parts.push(
          `  <rect x="${cardX}" y="${y.toFixed(1)}" width="${cardW}" height="${cardH.toFixed(1)}" rx="8" fill="#F8FAFC" stroke="#2E5266" stroke-width="1.8"/>`
        );
        parts.push(
          `  <circle cx="${cardX + 28}" cy="${cy.toFixed(1)}" r="14" fill="#2E5266"/>`
        );
        parts.push(
          `  <text x="${cardX + 28}" y="${(cy + 4.5).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );
        const lines = wrapSvgPlainText(stepText, 64, 2);
        const lineHeight = 16;
        const textStartY = cy - ((lines.length - 1) * lineHeight) / 2 + 4;
        lines.forEach((line, lIdx) => {
          parts.push(
            `  <text x="${cardX + 54}" y="${(textStartY + lIdx * lineHeight).toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="12.5" fill="#1E293B">${escapeXml(line)}</text>`
          );
        });
        if (idx < count - 1) {
          parts.push(
            `  <line x1="400" y1="${(y + cardH + 2).toFixed(1)}" x2="400" y2="${(y + cardH + gapY - 4).toFixed(1)}" stroke="#2E5266" stroke-width="2" marker-end="url(#arrow)"/>`
          );
        }
      });
    } else {
      // Multi-row grid (up to 4 cards per row)
      const cols = Math.min(4, Math.ceil(Math.sqrt(visibleSteps.length * 1.4)));
      const rows = Math.ceil(visibleSteps.length / cols);
      const areaX = 24;
      const areaY = 66;
      const areaW = 752;
      const areaH = total > maxVisible ? 334 : 362;
      const gapX = 22;
      const gapY = 20;
      const cardW = (areaW - gapX * (cols - 1)) / cols;
      const cardH = Math.min(108, (areaH - gapY * (rows - 1)) / rows);

      visibleSteps.forEach((stepText, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = areaX + c * (cardW + gapX);
        const y = areaY + r * (cardH + gapY);
        const cx = x + cardW / 2;

        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cardW.toFixed(1)}" height="${cardH.toFixed(1)}" rx="8" fill="#F8FAFC" stroke="#2E5266" stroke-width="1.6"/>`
        );
        parts.push(
          `  <circle cx="${(x + 18).toFixed(1)}" cy="${(y + 18).toFixed(1)}" r="11" fill="#2E5266"/>`
        );
        parts.push(
          `  <text x="${(x + 18).toFixed(1)}" y="${(y + 22).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );
        const lines = wrapSvgPlainText(stepText, Math.max(12, Math.floor((cardW - 22) / 7)), 3);
        parts.push(this.renderCenteredTextLines(lines, cx, y + cardH / 2 + 8, 11, '#1E293B', false));

        if (c < cols - 1 && idx < visibleSteps.length - 1) {
          parts.push(
            `  <line x1="${(x + cardW + 2).toFixed(1)}" y1="${(y + cardH / 2).toFixed(1)}" x2="${(x + cardW + gapX - 4).toFixed(1)}" y2="${(y + cardH / 2).toFixed(1)}" stroke="#2E5266" stroke-width="1.8" marker-end="url(#arrow)"/>`
          );
        }
      });

      if (total > maxVisible) {
        parts.push(
          `  <text x="400" y="428" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" font-weight="bold" fill="#4A6572">+ ${total - maxVisible} bước tiếp theo (tổng ${total} bước)</text>`
        );
      }
    }

    return this.wrapVectorSvgFrame(title || 'QUY TRÌNH XỬ LÝ', 'PROCESS', parts.join('\n'));
  }

  private renderTimelineVectorSvg(
    events: Array<{ period?: unknown; items?: unknown[] }>,
    title: string
  ): string {
    const cleanEvents = events.slice(0, 6).map((ev, idx) => {
      const period = this.extractStepText(ev?.period, `Giai đoạn ${idx + 1}`).trim() || `Giai đoạn ${idx + 1}`;
      const items = Array.isArray(ev?.items)
        ? ev.items.map((it) => this.extractStepText(it, '').trim()).filter(Boolean)
        : [];
      return { period, items };
    });

    const count = cleanEvents.length;
    const areaX = 26;
    const areaW = 748;
    const gapX = 14;
    const colW = (areaW - gapX * (count - 1)) / count;
    const spineY = 128;
    const cardY = 162;
    const cardH = 258;
    const parts: string[] = [];

    // Horizontal timeline spine
    const firstCx = areaX + colW / 2;
    const lastCx = areaX + (count - 1) * (colW + gapX) + colW / 2;
    if (count > 1) {
      parts.push(
        `  <line x1="${firstCx.toFixed(1)}" y1="${spineY}" x2="${lastCx.toFixed(1)}" y2="${spineY}" stroke="#2E5266" stroke-width="3.5" stroke-linecap="round"/>`
      );
    }

    const fontSize = count >= 5 ? 10.5 : 12;
    const charsPerLine = Math.max(12, Math.floor((colW - 22) / (fontSize * 0.6)));

    cleanEvents.forEach((ev, idx) => {
      const x = areaX + idx * (colW + gapX);
      const cx = x + colW / 2;

      // Period pill badge above spine
      const pillW = Math.min(colW - 4, 150);
      parts.push(
        `  <rect x="${(cx - pillW / 2).toFixed(1)}" y="74" width="${pillW.toFixed(1)}" height="30" rx="15" fill="#2E5266"/>`
      );
      parts.push(
        `  <text x="${cx.toFixed(1)}" y="93" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="11.5" font-weight="bold" fill="#FFFFFF">${escapeXml(truncateText(ev.period, 20))}</text>`
      );

      // Vertical connector + milestone circle on spine
      parts.push(
        `  <line x1="${cx.toFixed(1)}" y1="104" x2="${cx.toFixed(1)}" y2="${cardY}" stroke="#2E5266" stroke-width="2"/>`
      );
      parts.push(
        `  <circle cx="${cx.toFixed(1)}" cy="${spineY}" r="8" fill="#FFFFFF" stroke="#2E5266" stroke-width="3.5"/>`
      );

      // Detail card below spine
      parts.push(
        `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${colW.toFixed(1)}" height="${cardH}" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>`
      );
      parts.push(
        `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${colW.toFixed(1)}" height="5" rx="2.5" fill="#2E5266"/>`
      );

      let cursorY = cardY + 26;
      const lineStep = Math.round(fontSize * 1.4);
      const itemsToShow = ev.items.length > 0 ? ev.items : [ev.period];
      for (const item of itemsToShow) {
        if (cursorY > cardY + cardH - 18) break;
        const wrapped = wrapSvgPlainText(item, charsPerLine, 4);
        wrapped.forEach((line, lIdx) => {
          if (cursorY > cardY + cardH - 12) return;
          const prefix = lIdx === 0 ? '• ' : '  ';
          parts.push(
            `  <text x="${(x + 10).toFixed(1)}" y="${cursorY}" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}" fill="#1E293B">${escapeXml(prefix + line)}</text>`
          );
          cursorY += lineStep;
        });
        cursorY += 6;
      }
    });

    return this.wrapVectorSvgFrame(title || 'TIẾN TRÌNH THỜI GIAN', 'TIMELINE', parts.join('\n'));
  }

  private renderTreeVectorSvg(
    rootLabel: string,
    children: TreeNodeNormalized[],
    title: string
  ): string {
    const parts: string[] = [];
    const hasDepth2 = children.some((c) => c.children.length > 0);

    // Depth 0: Root node
    const rootW = Math.min(340, Math.max(180, rootLabel.length * 9 + 40));
    const rootH = 46;
    const rootX = (800 - rootW) / 2;
    const rootY = 66;
    const rootBottomY = rootY + rootH;

    parts.push(
      `  <rect x="${rootX.toFixed(1)}" y="${rootY}" width="${rootW.toFixed(1)}" height="${rootH}" rx="10" fill="#2E5266"/>`
    );
    const rootLines = wrapSvgPlainText(rootLabel, Math.floor((rootW - 24) / 8), 2);
    parts.push(this.renderCenteredTextLines(rootLines, 400, rootY + rootH / 2, 13, '#FFFFFF', true));

    if (children.length > 0) {
      const visibleBranches = children.slice(0, 6);
      const count = visibleBranches.length;
      const areaX = 24;
      const areaW = 752;
      const gapX = 14;
      const colW = (areaW - gapX * (count - 1)) / count;
      const branchY = hasDepth2 ? 148 : 190;
      const branchH = hasDepth2 ? 52 : 76;
      const elbowY = (rootBottomY + branchY) / 2;

      // Vertical trunk down from root
      parts.push(
        `  <line x1="400" y1="${rootBottomY}" x2="400" y2="${elbowY.toFixed(1)}" stroke="#2E5266" stroke-width="2"/>`
      );
      if (count > 1) {
        const firstCx = areaX + colW / 2;
        const lastCx = areaX + (count - 1) * (colW + gapX) + colW / 2;
        parts.push(
          `  <line x1="${firstCx.toFixed(1)}" y1="${elbowY.toFixed(1)}" x2="${lastCx.toFixed(1)}" y2="${elbowY.toFixed(1)}" stroke="#2E5266" stroke-width="2"/>`
        );
      }

      const branchFont = count >= 5 ? 10.5 : 12;
      const branchChars = Math.max(10, Math.floor((colW - 18) / (branchFont * 0.6)));

      visibleBranches.forEach((branch, bIdx) => {
        const x = areaX + bIdx * (colW + gapX);
        const cx = x + colW / 2;

        // Vertical drop to branch card
        parts.push(
          `  <line x1="${cx.toFixed(1)}" y1="${elbowY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${branchY}" stroke="#2E5266" stroke-width="2"/>`
        );
        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${branchY}" width="${colW.toFixed(1)}" height="${branchH}" rx="8" fill="#EDF4F8" stroke="#2E5266" stroke-width="1.8"/>`
        );
        const bLines = wrapSvgPlainText(branch.label, branchChars, 2);
        parts.push(
          this.renderCenteredTextLines(bLines, cx, branchY + branchH / 2, branchFont, '#1E293B', true)
        );

        // Depth 2: Recursive children under this branch
        if (branch.children.length > 0) {
          const leaves = branch.children.slice(0, 5);
          const leafStartY = branchY + branchH + 22;
          const availH = 432 - leafStartY;
          const leafGap = 8;
          const leafH = Math.min(44, Math.max(28, (availH - leafGap * (leaves.length - 1)) / leaves.length));
          const spineX = x + 12;

          // Stem from branch bottom to spine
          parts.push(
            `  <line x1="${cx.toFixed(1)}" y1="${branchY + branchH}" x2="${cx.toFixed(1)}" y2="${(branchY + branchH + 11).toFixed(1)}" stroke="#4A6572" stroke-width="1.5"/>`
          );
          parts.push(
            `  <line x1="${cx.toFixed(1)}" y1="${(branchY + branchH + 11).toFixed(1)}" x2="${spineX.toFixed(1)}" y2="${(branchY + branchH + 11).toFixed(1)}" stroke="#4A6572" stroke-width="1.5"/>`
          );

          const lastLeafMidY = leafStartY + (leaves.length - 1) * (leafH + leafGap) + leafH / 2;
          parts.push(
            `  <line x1="${spineX.toFixed(1)}" y1="${(branchY + branchH + 11).toFixed(1)}" x2="${spineX.toFixed(1)}" y2="${lastLeafMidY.toFixed(1)}" stroke="#4A6572" stroke-width="1.5"/>`
          );

          const leafCardX = spineX + 10;
          const leafCardW = Math.max(40, colW - 22);
          const leafFont = count >= 4 ? 10 : 11;
          const leafChars = Math.max(10, Math.floor((leafCardW - 14) / (leafFont * 0.6)));

          leaves.forEach((leaf, lIdx) => {
            const ly = leafStartY + lIdx * (leafH + leafGap);
            const lMidY = ly + leafH / 2;
            const nestedSuffix =
              leaf.children.length > 0
                ? ` (${leaf.children.map((gc) => gc.label).join(', ')})`
                : '';
            const fullLeafText = `${leaf.label}${nestedSuffix}`;

            parts.push(
              `  <line x1="${spineX.toFixed(1)}" y1="${lMidY.toFixed(1)}" x2="${leafCardX.toFixed(1)}" y2="${lMidY.toFixed(1)}" stroke="#4A6572" stroke-width="1.5"/>`
            );
            parts.push(
              `  <rect x="${leafCardX.toFixed(1)}" y="${ly.toFixed(1)}" width="${leafCardW.toFixed(1)}" height="${leafH.toFixed(1)}" rx="6" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2"/>`
            );
            parts.push(
              `  <rect x="${leafCardX.toFixed(1)}" y="${ly.toFixed(1)}" width="4" height="${leafH.toFixed(1)}" rx="2" fill="#2E5266"/>`
            );

            const lLines = wrapSvgPlainText(fullLeafText, leafChars, 2);
            const lineH = Math.round(leafFont * 1.25);
            const lStartY = lMidY - ((lLines.length - 1) * lineH) / 2 + leafFont * 0.35;
            lLines.forEach((ln, lnIdx) => {
              parts.push(
                `  <text x="${(leafCardX + 10).toFixed(1)}" y="${(lStartY + lnIdx * lineH).toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="${leafFont}" fill="#1E293B">${escapeXml(ln)}</text>`
              );
            });
          });
        }
      });
    }

    return this.wrapVectorSvgFrame(title || rootLabel, 'TREE', parts.join('\n'));
  }

  private createFallbackSvg(kind: string, description: string): string {
    const escapedDesc = escapeXml(truncateText(description, 50));
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <text x="400" y="215" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="20" fill="#333">[${kind}: ${escapedDesc}]</text>
  <text x="400" y="245" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" fill="#666">Mermaid CLI not available</text>
</svg>`;
  }
}

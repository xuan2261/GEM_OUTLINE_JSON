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
import { writeFile, mkdir, unlink } from 'fs/promises';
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
const MAX_TREE_DEPTH = 8;
const MAX_TREE_NODES = 64;

const PALETTE = {
  primary: '#2E5266',
  primaryDark: '#1B3646',
  border: '#3D5A6C',
  borderMuted: '#527082',
  surface: '#F1F6F9',
  surfaceStrong: '#EDF3F7',
  text: '#1E293B',
  muted: '#4A6572',
  amber: '#D97706',
  amberBg: '#FFFBEB',
  teal: '#0F766E',
  tealBg: '#F0FDFA',
  crimson: '#DC2626',
  crimsonBg: '#FEF2F2',
};

type FlowDirection = 'LR' | 'RL' | 'TD' | 'BT';

/**
 * Resolve flow direction honoring schema's `layoutHint` first, then `direction`, then fallback.
 */
function resolveDiagramDirection(
  layoutHint: unknown,
  direction: unknown,
  fallback: FlowDirection = 'TD'
): FlowDirection {
  const parseToken = (raw: unknown): FlowDirection | null => {
    if (typeof raw !== 'string') return null;
    const t = raw.trim().toLowerCase();
    if (!t) return null;
    if (t === 'lr' || t === 'left-to-right' || t === 'horizontal' || /\blr\b/.test(t)) return 'LR';
    if (t === 'rl' || t === 'right-to-left' || /\brl\b/.test(t)) return 'RL';
    if (t === 'bt' || t === 'bottom-to-top' || /\bbt\b/.test(t)) return 'BT';
    if (t === 'td' || t === 'tb' || t === 'top-to-bottom' || t === 'vertical' || /\b(?:td|tb)\b/.test(t)) {
      return 'TD';
    }
    return null;
  };
  return parseToken(layoutHint) ?? parseToken(direction) ?? fallback;
}

/**
 * Vietnamese word-boundary smart wrapper (ZERO mid-word truncation).
 */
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

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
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

  if (current) {
    pushLine(current);
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx].trim();
    // Trim cleanly at word boundary before appending ellipsis (never cut mid-word!)
    while (last.length >= maxChars && last.includes(' ')) {
      last = last.slice(0, last.lastIndexOf(' ')).trim();
    }
    last = last.replace(/[,;:\-–]+$/, '').trim();
    if (!last) {
      last = truncateText(lines[lastIdx], Math.max(1, maxChars - 1));
    }
    lines[lastIdx] = `${last}…`;
  }

  return lines;
}

interface NodeStyleAccent {
  fill: string;
  stroke: string;
  bar: string;
}

function classifyNodeAccent(label: string, isRoot: boolean): NodeStyleAccent {
  const lower = label.toLowerCase();
  // Alert Crimson: active-low / clear / falling edge / overflow / error / warning
  if (
    /\b(?:cl|clear|reset|sườn âm|mức thấp|tràn|overflow|lỗi|cảnh báo|warning|error)\b/i.test(lower) ||
    lower.includes('sườn âm') ||
    lower.includes('mức thấp') ||
    lower.includes('tràn số')
  ) {
    return { fill: PALETTE.crimsonBg, stroke: PALETTE.crimson, bar: PALETTE.crimson };
  }
  // Signal Amber: clock / rising edge / preset / start / trigger highlight
  if (
    /\b(?:ck|clk|clock|pr|preset|start|bắt đầu|xung)\b/i.test(lower) ||
    lower.includes('sườn dương') ||
    lower.includes('đồng hồ')
  ) {
    return { fill: PALETTE.amberBg, stroke: PALETTE.amber, bar: PALETTE.amber };
  }
  // Feedback Teal: feedback / memory / state / sequential / synchronous
  if (
    /\b(?:feedback|memory|state|ff|flip-flop)\b/i.test(lower) ||
    lower.includes('hồi tiếp') ||
    lower.includes('có nhớ') ||
    lower.includes('trạng thái') ||
    lower.includes('đồng bộ')
  ) {
    return { fill: PALETTE.tealBg, stroke: PALETTE.teal, bar: PALETTE.teal };
  }
  if (isRoot) {
    return { fill: PALETTE.surfaceStrong, stroke: PALETTE.primary, bar: PALETTE.amber };
  }
  return { fill: PALETTE.surface, stroke: PALETTE.border, bar: PALETTE.primary };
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
    layoutHint?: string;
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
    layoutHint?: string;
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
    const configFile = resolveSafeOutputPath(outputDir, `temp_${safeSlideNum}_mermaid_config.json`);
    const outputFile = resolveSafeOutputPath(outputDir, `${safeKind}_slide${safeSlideNum}.svg`);

    await writeFile(mmdFile, mmdContent, 'utf-8');
    await writeFile(
      configFile,
      JSON.stringify({ securityLevel: 'strict', flowchart: { htmlLabels: false } }),
      'utf-8'
    );

    try {
      // Try using mermaid-cli (mmdc) - safe spawn, no shell injection, strict securityLevel
      await execCommand('mmdc', [
        '-i',
        mmdFile,
        '-o',
        outputFile,
        '-c',
        configFile,
        '-t',
        'neutral',
        '-b',
        'transparent',
      ]);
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
      // Cleanup temp files
      await unlink(mmdFile).catch(() => {});
      await unlink(configFile).catch(() => {});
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
    const direction = resolveDiagramDirection(process.layoutHint, process.direction, 'LR');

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
      const dir = resolveDiagramDirection(fc.layoutHint, fc.direction, 'TD');
      if (Array.isArray(fc.nodes) && fc.nodes.length > 0) {
        return this.renderNodesAndEdges(fc.nodes, fc.edges || [], dir);
      }
      if (Array.isArray(fc.steps) && fc.steps.length > 0) {
        return this.processToMermaid({
          process: { steps: fc.steps, direction: dir },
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

    const dir = resolveDiagramDirection(diagram.layoutHint, diagram.direction, 'TD');
    return this.renderNodesAndEdges(nodes, edges, dir);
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

    if (!Array.isArray(tree.children) || tree.children.length === 0) {
      return mmd;
    }

    const stack: Array<{ node: unknown; depth: number }> = [];
    for (let i = tree.children.length - 1; i >= 0; i--) {
      stack.push({ node: tree.children[i], depth: 1 });
    }

    let emittedNodes = 1;
    while (stack.length > 0 && emittedNodes < MAX_TREE_NODES) {
      const { node: child, depth } = stack.pop()!;
      if (depth > MAX_TREE_DEPTH) continue;
      const spaces = '  '.repeat(depth + 1);
      if (typeof child === 'string') {
        const text = child.trim();
        if (text) {
          mmd += `${spaces}${this.escapeLabel(text)}\n`;
          emittedNodes++;
        }
      } else if (typeof child === 'object' && child !== null) {
        const c = child as { label?: unknown; name?: unknown; text?: unknown; children?: unknown[] };
        const childText = this.extractStepText(c, 'Node').trim() || 'Node';
        mmd += `${spaces}${this.escapeLabel(childText)}\n`;
        emittedNodes++;
        if (depth < MAX_TREE_DEPTH && Array.isArray(c.children)) {
          for (let i = c.children.length - 1; i >= 0; i--) {
            stack.push({ node: c.children[i], depth: depth + 1 });
          }
        }
      }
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
        const dir = resolveDiagramDirection(fullSpec.process?.layoutHint, fullSpec.process?.direction, 'LR');
        return this.renderProcessVectorSvg(steps, dir, title);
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
        const direction = resolveDiagramDirection(layoutHint, graphObj.direction, 'TD');
        const title =
          this.extractStepText(graphObj.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderGraphVectorSvg(rawNodes, rawEdges, direction, title, resolvedKind);
      }

      const fcSteps = Array.isArray(fullSpec.flowchart?.steps) ? fullSpec.flowchart.steps : [];
      if (fcSteps.length > 0) {
        const title =
          this.extractStepText(fullSpec.flowchart?.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        const dir = resolveDiagramDirection(fullSpec.flowchart?.layoutHint, fullSpec.flowchart?.direction, 'TD');
        return this.renderProcessVectorSvg(fcSteps, dir, title);
      }

      const procSteps = Array.isArray(fullSpec.process?.steps) ? fullSpec.process.steps : [];
      if (procSteps.length > 0) {
        const title =
          this.extractStepText(fullSpec.process?.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        const dir = resolveDiagramDirection(fullSpec.process?.layoutHint, fullSpec.process?.direction, 'LR');
        return this.renderProcessVectorSvg(procSteps, dir, title);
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
        const title =
          this.extractStepText(tree.title, '').trim() ||
          (typeof spec.description === 'string' ? spec.description.trim() : '');
        return this.renderTreeVectorSvg(effectiveRoot, children, title);
      }
      return null;
    }

    return null;
  }

  private normalizeTreeChildren(raw: unknown): TreeNodeNormalized[] {
    if (!Array.isArray(raw)) return [];
    const rootChildren: TreeNodeNormalized[] = [];
    let totalNodes = 1; // count root node
    const queue: Array<{ rawChildren: unknown[]; target: TreeNodeNormalized[]; depth: number }> = [
      { rawChildren: raw, target: rootChildren, depth: 1 },
    ];
    let head = 0;

    while (head < queue.length && totalNodes < MAX_TREE_NODES) {
      const { rawChildren, target, depth } = queue[head++];
      if (depth > MAX_TREE_DEPTH) continue;

      for (const item of rawChildren) {
        if (totalNodes >= MAX_TREE_NODES) break;
        if (typeof item === 'string') {
          const label = item.trim();
          if (label) {
            target.push({ label, children: [] });
            totalNodes++;
          }
        } else if (item && typeof item === 'object') {
          const obj = item as {
            label?: unknown;
            name?: unknown;
            text?: unknown;
            title?: unknown;
            children?: unknown[];
          };
          const label = this.extractStepText(obj, '').trim();
          const hasNested =
            depth < MAX_TREE_DEPTH && Array.isArray(obj.children) && obj.children.length > 0;
          if (label || hasNested) {
            const node: TreeNodeNormalized = { label: label || 'Node', children: [] };
            target.push(node);
            totalNodes++;
            if (hasNested && obj.children) {
              queue.push({ rawChildren: obj.children, target: node.children, depth: depth + 1 });
            }
          }
        }
      }
    }

    return rootChildren;
  }

  private computeHeaderMetrics(headerTitle: string, badgeLabel: string): {
    lines: string[];
    headerH: number;
    bodyTopY: number;
  } {
    const raw = (headerTitle || badgeLabel).replace(/\s+/g, ' ').trim();
    const lines = wrapSvgPlainText(raw, 58, 3);
    const lineCount = Math.max(1, lines.length);
    const headerH = lineCount === 1 ? 44 : lineCount === 2 ? 60 : 76;
    const bodyTopY = 8 + headerH + 12;
    return { lines: lines.length > 0 ? lines : [badgeLabel], headerH, bodyTopY };
  }

  private wrapVectorSvgFrame(
    headerTitle: string,
    badgeLabel: string,
    bodySvg: string,
    precomputed?: { lines: string[]; headerH: number }
  ): string {
    const headerInfo = precomputed ?? this.computeHeaderMetrics(headerTitle, badgeLabel);
    const { lines, headerH } = headerInfo;
    const safeBadge = escapeXml(wrapSvgPlainText(badgeLabel, 18, 1)[0] || badgeLabel);

    const fontSize = lines.length >= 3 ? 12 : lines.length === 2 ? 12.5 : 13.5;
    const lineStep = Math.round(fontSize * 1.32);
    const textCenterY = 8 + headerH / 2;
    const firstLineY = textCenterY - ((lines.length - 1) * lineStep) / 2 + fontSize * 0.36;

    const tspans = lines
      .map(
        (ln, i) =>
          `<tspan x="24" ${i === 0 ? `y="${firstLineY.toFixed(1)}"` : `dy="${lineStep}"`}>${escapeXml(ln)}</tspan>`
      )
      .join('');

    const badgeY = Math.round(8 + (headerH - 22) / 2);

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="${PALETTE.primary}"/>
    </marker>
    <marker id="arrow-feedback" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="${PALETTE.teal}"/>
    </marker>
    <marker id="arrow-accent" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="${PALETTE.amber}"/>
    </marker>
  </defs>
  <rect width="800" height="450" fill="#FFFFFF"/>
  <rect x="8" y="8" width="784" height="434" rx="10" fill="#FFFFFF" stroke="${PALETTE.borderMuted}" stroke-width="1.8"/>
  <rect x="8" y="8" width="784" height="${headerH}" rx="10" fill="${PALETTE.primary}"/>
  <rect x="8" y="${8 + headerH - 12}" width="784" height="12" fill="${PALETTE.primary}"/>
  <rect x="8" y="${8 + headerH - 3}" width="784" height="3" fill="${PALETTE.amber}"/>
  <text x="24" y="${firstLineY.toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}" font-weight="bold" fill="#FFFFFF">${tspans}</text>
  <rect x="692" y="${badgeY}" width="86" height="22" rx="11" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="1"/>
  <text x="735" y="${badgeY + 15}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="#FFFFFF">${safeBadge}</text>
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
    if (lines.length === 0) return '';
    const lineHeight = Math.round(fontSize * 1.32);
    const totalHeight = lines.length * lineHeight;
    const startY = cy - totalHeight / 2 + fontSize * 0.84;
    const weightAttr = bold ? ' font-weight="bold"' : '';
    const tspans = lines
      .map(
        (line, i) =>
          `<tspan x="${cx.toFixed(1)}" ${i === 0 ? `y="${startY.toFixed(1)}"` : `dy="${lineHeight}"`}>${escapeXml(line)}</tspan>`
      )
      .join('');
    return `  <text x="${cx.toFixed(1)}" y="${startY.toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}"${weightAttr} fill="${fill}">${tspans}</text>`;
  }

  private renderGraphVectorSvg(
    rawNodes: Array<{ id?: string; label: unknown; shape?: string }>,
    rawEdges: Array<{ from: string; to: string; label?: unknown }>,
    direction: FlowDirection,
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

    interface GraphEdge {
      from: string;
      to: string;
      label: string;
      isBackEdge: boolean;
    }

    const edges: GraphEdge[] = [];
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
      edges.push({ from, to, label, isBackEdge: from === to });
    }

    const nodes = [...nodeMap.values()];
    if (nodes.length === 0) {
      return this.createFallbackSvg(kind, title);
    }

    // 1. Identify cycle back-edges via DFS so feedback loops NEVER corrupt topological layers
    const adj = new Map<string, number[]>();
    const inDeg = new Map<string, number>();
    for (const n of nodes) {
      adj.set(n.id, []);
      inDeg.set(n.id, 0);
    }
    edges.forEach((e, idx) => {
      adj.get(e.from)!.push(idx);
      if (e.from !== e.to) {
        inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1);
      }
    });

    const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=on-stack, 2=done
    const dfsIterative = (startId: string) => {
      const stack: Array<{ id: string; nextIdx: number }> = [{ id: startId, nextIdx: 0 }];
      state.set(startId, 1);
      while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        const outgoing = adj.get(frame.id) ?? [];
        if (frame.nextIdx >= outgoing.length) {
          state.set(frame.id, 2);
          stack.pop();
          continue;
        }
        const edge = edges[outgoing[frame.nextIdx++]];
        const target = edge.to;
        const st = state.get(target) ?? 0;
        if (st === 1) {
          edge.isBackEdge = true;
        } else if (st === 0) {
          state.set(target, 1);
          stack.push({ id: target, nextIdx: 0 });
        }
      }
    };

    // Start DFS from roots (in-degree 0) first in declaration order, then remaining nodes
    const sortedStarts = [...nodes].sort((a, b) => {
      const da = (inDeg.get(a.id) ?? 0) === 0 ? 0 : 1;
      const db = (inDeg.get(b.id) ?? 0) === 0 ? 0 : 1;
      return da !== db ? da - db : a.order - b.order;
    });
    for (const n of sortedStarts) {
      if ((state.get(n.id) ?? 0) === 0) {
        dfsIterative(n.id);
      }
    }

    // 2. Compute clean DAG topological layers ignoring back-edges
    const layerOf = new Map<string, number>();
    for (const n of nodes) {
      layerOf.set(n.id, 0);
    }
    const forwardEdges = edges.filter((e) => !e.isBackEdge && e.from !== e.to);
    const maxRelax = Math.min(nodes.length, 16);
    for (let iter = 0; iter < maxRelax; iter++) {
      let changed = false;
      for (const e of forwardEdges) {
        const fromLayer = layerOf.get(e.from) ?? 0;
        const toLayer = layerOf.get(e.to) ?? 0;
        if (toLayer < fromLayer + 1) {
          layerOf.set(e.to, fromLayer + 1);
          changed = true;
        }
      }
      if (!changed) break;
    }

    // Mark any edge going backwards/same-layer against topological order as feedback
    for (const e of edges) {
      const fl = layerOf.get(e.from) ?? 0;
      const tl = layerOf.get(e.to) ?? 0;
      if (tl <= fl) {
        e.isBackEdge = true;
      }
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

    const isHorizontal = direction === 'LR' || direction === 'RL';
    if (direction === 'RL' || direction === 'BT') {
      layers.reverse();
    }

    const badge = kind === 'flowchart' ? 'FLOWCHART' : 'DIAGRAM';
    const headerInfo = this.computeHeaderMetrics(title || badge, badge);
    const hasFeedback = edges.some((e) => e.isBackEdge);

    // Bounding area inside frame, reserving collision-free corridor for curved feedback arcs
    const areaX = 24;
    const areaY = headerInfo.bodyTopY;
    const areaW = isHorizontal ? 752 : hasFeedback ? 632 : 752;
    const areaH = isHorizontal
      ? Math.max(180, 434 - areaY - (hasFeedback ? 84 : 8))
      : Math.max(200, 434 - areaY - 8);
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
      order: number;
    }

    const posMap = new Map<string, BoxPos>();

    if (isHorizontal) {
      const gapX = numLayers > 1 ? Math.min(58, Math.max(24, 140 / numLayers)) : 0;
      const cellW = (areaW - gapX * (numLayers - 1)) / numLayers;
      const nodeW = Math.min(220, Math.max(106, cellW));
      const totalSpanW = nodeW * numLayers + gapX * (numLayers - 1);
      const startX = areaX + (areaW - totalSpanW) / 2;

      layers.forEach((grp, lIdx) => {
        const count = grp.length;
        const gapY = count > 1 ? Math.min(24, Math.max(10, 68 / count)) : 0;
        const maxH = (areaH - gapY * (count - 1)) / count;
        const nodeH = Math.min(88, Math.max(46, maxH));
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
            order: node.order,
          });
        });
      });
    } else {
      const gapY = numLayers > 1 ? Math.min(30, Math.max(16, 96 / numLayers)) : 0;
      const maxH = (areaH - gapY * (numLayers - 1)) / numLayers;
      const nodeH = Math.min(72, Math.max(42, maxH));
      const totalSpanH = nodeH * numLayers + gapY * (numLayers - 1);
      const startY = areaY + (areaH - totalSpanH) / 2;

      layers.forEach((grp, lIdx) => {
        const count = grp.length;
        const gapX = count > 1 ? Math.min(34, Math.max(16, 86 / count)) : 0;
        const maxW = (areaW - gapX * (count - 1)) / count;
        const nodeW = Math.min(320, Math.max(132, maxW));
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
            order: node.order,
          });
        });
      });
    }

    const parts: string[] = [];
    const maxNodeBottom = Math.max(...[...posMap.values()].map((p) => p.y + p.h), areaY + 80);
    const maxNodeRight = Math.max(...[...posMap.values()].map((p) => p.x + p.w), areaX + 200);
    let feedbackIdx = 0;
    let skipIdx = 0;
    const allPosList = [...posMap.values()];
    const forwardPairCounts = new Map<string, number>();
    for (const e of edges) {
      if (e.isBackEdge || e.from === e.to) continue;
      const key = e.from < e.to ? `${e.from}\0${e.to}` : `${e.to}\0${e.from}`;
      forwardPairCounts.set(key, (forwardPairCounts.get(key) ?? 0) + 1);
    }
    const forwardPairSeen = new Map<string, number>();

    // 3. Draw forward edges first, then non-colliding curved feedback edges in Feedback Teal (#0F766E)
    for (const edge of edges) {
      const src = posMap.get(edge.from);
      const dst = posMap.get(edge.to);
      if (!src || !dst) continue;

      if (edge.isBackEdge || src.id === dst.id) {
        const fbOrder = feedbackIdx++;
        if (isHorizontal) {
          // Smooth curved cubic Bezier feedback arc below all node boxes
          const sx = src.id === dst.id ? src.cx + Math.min(26, src.w * 0.25) : src.cx;
          const dx = src.id === dst.id ? dst.cx - Math.min(26, dst.w * 0.25) : dst.cx;
          const sy = src.y + src.h;
          const dy = dst.y + dst.h + 4;
          const ctrlY = Math.min(416, Math.max(maxNodeBottom + 48, sy + 52) + fbOrder * 26);

          parts.push(
            `  <path class="feedback-edge" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${ctrlY.toFixed(1)}, ${dx.toFixed(1)} ${ctrlY.toFixed(1)}, ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="${PALETTE.teal}" stroke-width="2.5" marker-end="url(#arrow-feedback)"/>`
          );

          if (edge.label) {
            const labelLines = wrapSvgPlainText(edge.label, 28, 1);
            const pillText = labelLines[0] || edge.label;
            const pillW = Math.min(210, Math.max(66, pillText.length * 7.2 + 22));
            const pillH = 22;
            const midX = (sx + dx) / 2;
            const curveMidY = 0.25 * ((sy + dy) / 2) + 0.75 * ctrlY;
            const pillCy = Math.min(426, curveMidY + 16);
            parts.push(
              `  <rect x="${(midX - pillW / 2).toFixed(1)}" y="${(pillCy - pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="11" fill="${PALETTE.tealBg}" stroke="${PALETTE.teal}" stroke-width="1.6"/>`
            );
            parts.push(
              `  <text x="${midX.toFixed(1)}" y="${(pillCy + 4).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="11" font-weight="bold" fill="${PALETTE.teal}">${escapeXml(pillText)}</text>`
            );
          }
        } else {
          // Smooth curved cubic Bezier feedback arc along right corridor for TD/BT graphs
          const sx = src.x + src.w;
          const sy = src.id === dst.id ? src.cy + 12 : src.cy;
          const dx = dst.x + dst.w + 4;
          const dy = src.id === dst.id ? dst.cy - 12 : dst.cy;
          const ctrlX = Math.min(770, Math.max(maxNodeRight + 56, sx + 58) + fbOrder * 28);

          parts.push(
            `  <path class="feedback-edge" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${ctrlX.toFixed(1)} ${sy.toFixed(1)}, ${ctrlX.toFixed(1)} ${dy.toFixed(1)}, ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="${PALETTE.teal}" stroke-width="2.5" marker-end="url(#arrow-feedback)"/>`
          );

          if (edge.label) {
            const labelLines = wrapSvgPlainText(edge.label, 16, 1);
            const pillText = labelLines[0] || edge.label;
            const pillW = Math.min(130, Math.max(58, pillText.length * 6.8 + 18));
            const pillH = 21;
            const curveMidX = 0.25 * ((sx + dx) / 2) + 0.75 * ctrlX;
            const pillCx = Math.min(782 - pillW / 2, curveMidX);
            const midY = (sy + dy) / 2;
            parts.push(
              `  <rect x="${(pillCx - pillW / 2).toFixed(1)}" y="${(midY - pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="10.5" fill="${PALETTE.tealBg}" stroke="${PALETTE.teal}" stroke-width="1.6"/>`
            );
            parts.push(
              `  <text x="${pillCx.toFixed(1)}" y="${(midY + 4).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="${PALETTE.teal}">${escapeXml(pillText)}</text>`
            );
          }
        }
        continue;
      }

      // Parallel forward-edge tracking (between same node pair)
      const pairKey = src.id < dst.id ? `${src.id}\0${dst.id}` : `${dst.id}\0${src.id}`;
      const pairTotal = forwardPairCounts.get(pairKey) ?? 1;
      const pairIdx = forwardPairSeen.get(pairKey) ?? 0;
      forwardPairSeen.set(pairKey, pairIdx + 1);
      const pairOffsetIndex = pairIdx - (pairTotal - 1) / 2;

      const isSkipLayer = Math.abs(dst.layer - src.layer) > 1;
      let pillCx: number;
      let pillCy: number;

      if (isSkipLayer) {
        const skipOrder = skipIdx++;
        const minL = Math.min(src.layer, dst.layer);
        const maxL = Math.max(src.layer, dst.layer);
        const interNodes = allPosList.filter((p) => p.layer > minL && p.layer < maxL);

        if (isHorizontal) {
          const interMinY = Math.min(...interNodes.map((n) => n.y), src.y, dst.y);
          const interMaxY = Math.max(...interNodes.map((n) => n.y + n.h), src.y + src.h, dst.y + dst.h);
          const spaceAbove = interMinY - areaY;
          const spaceBelow = areaY + areaH - interMaxY;
          const goAbove = hasFeedback ? spaceAbove >= 16 : spaceAbove >= spaceBelow;
          const dirSign = src.cx <= dst.cx ? 1 : -1;
          const sx = src.cx + dirSign * Math.min(20, src.w * 0.2) + pairOffsetIndex * 10;
          const dx = dst.cx - dirSign * Math.min(20, dst.w * 0.2) + pairOffsetIndex * 10;
          const sy = goAbove ? src.y : src.y + src.h;
          const dy = goAbove ? dst.y - 4 : dst.y + dst.h + 4;
          const ctrlY = goAbove
            ? Math.max(areaY + 6, interMinY - 30 - skipOrder * 20)
            : Math.min(areaY + areaH - 6, interMaxY + 30 + skipOrder * 20);

          parts.push(
            `  <path class="skip-edge" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${ctrlY.toFixed(1)}, ${dx.toFixed(1)} ${ctrlY.toFixed(1)}, ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
          );
          pillCx = (sx + dx) / 2 + pairOffsetIndex * 36;
          pillCy = Math.max(
            areaY + 12,
            Math.min(areaY + areaH - 12, 0.25 * ((sy + dy) / 2) + 0.75 * ctrlY)
          );
        } else {
          const interMinX = Math.min(...interNodes.map((n) => n.x), src.x, dst.x);
          const interMaxX = Math.max(...interNodes.map((n) => n.x + n.w), src.x + src.w, dst.x + dst.w);
          const spaceLeft = interMinX - areaX;
          const spaceRight = areaX + areaW - interMaxX;
          const goLeft = hasFeedback ? spaceLeft >= 20 : spaceLeft >= spaceRight;
          const dirSign = src.cy <= dst.cy ? 1 : -1;
          const sy = src.cy + dirSign * Math.min(14, src.h * 0.2) + pairOffsetIndex * 8;
          const dy = dst.cy - dirSign * Math.min(14, dst.h * 0.2) + pairOffsetIndex * 8;
          const sx = goLeft ? src.x : src.x + src.w;
          const dx = goLeft ? dst.x - 4 : dst.x + dst.w + 4;
          const ctrlX = goLeft
            ? Math.max(areaX + 6, interMinX - 38 - skipOrder * 22)
            : Math.min(areaX + areaW - 6, interMaxX + 38 + skipOrder * 22);

          parts.push(
            `  <path class="skip-edge" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${ctrlX.toFixed(1)} ${sy.toFixed(1)}, ${ctrlX.toFixed(1)} ${dy.toFixed(1)}, ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
          );
          pillCx = 0.25 * ((sx + dx) / 2) + 0.75 * ctrlX;
          pillCy = (sy + dy) / 2 + pairOffsetIndex * 24;
        }
      } else {
        // Adjacent-layer forward edge
        let x1: number;
        let y1: number;
        let x2: number;
        let y2: number;

        if (isHorizontal) {
          const shiftY = pairTotal > 1 ? pairOffsetIndex * Math.min(14, Math.min(src.h, dst.h) * 0.28) : 0;
          if (src.cx <= dst.cx) {
            x1 = src.x + src.w;
            y1 = src.cy + shiftY;
            x2 = dst.x - 4;
            y2 = dst.cy + shiftY;
          } else {
            x1 = src.x;
            y1 = src.cy + shiftY;
            x2 = dst.x + dst.w + 4;
            y2 = dst.cy + shiftY;
          }
        } else {
          const shiftX = pairTotal > 1 ? pairOffsetIndex * Math.min(28, Math.min(src.w, dst.w) * 0.22) : 0;
          if (src.cy <= dst.cy) {
            x1 = src.cx + shiftX;
            y1 = src.y + src.h;
            x2 = dst.cx + shiftX;
            y2 = dst.y - 4;
          } else {
            x1 = src.cx + shiftX;
            y1 = src.y;
            x2 = dst.cx + shiftX;
            y2 = dst.y + dst.h + 4;
          }
        }

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;

        if (pairTotal > 1) {
          if (isHorizontal) {
            const ctrlOffset = pairOffsetIndex * 42;
            parts.push(
              `  <path class="parallel-edge" d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${midX.toFixed(1)} ${(y1 + ctrlOffset).toFixed(1)}, ${midX.toFixed(1)} ${(y2 + ctrlOffset).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
            );
            pillCx = midX;
            pillCy = midY + 0.75 * ctrlOffset;
          } else {
            const ctrlOffset = pairOffsetIndex * 54;
            parts.push(
              `  <path class="parallel-edge" d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + ctrlOffset).toFixed(1)} ${midY.toFixed(1)}, ${(x2 + ctrlOffset).toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
            );
            pillCx = midX + 0.75 * ctrlOffset;
            pillCy = midY + pairOffsetIndex * 24;
          }
        } else {
          const isStraight = Math.abs(x1 - x2) < 2 || Math.abs(y1 - y2) < 2;
          if (isStraight) {
            parts.push(
              `  <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
            );
          } else if (isHorizontal) {
            parts.push(
              `  <path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
            );
          } else {
            parts.push(
              `  <path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
            );
          }
          pillCx = midX;
          pillCy = midY;
        }
      }

      if (edge.label) {
        const shortLabel = wrapSvgPlainText(edge.label, 24, 1)[0] || edge.label;
        const pillW = Math.min(160, Math.max(44, shortLabel.length * 6.8 + 16));
        const pillH = 20;
        const clampedCx = Math.max(areaX + pillW / 2, Math.min(776 - pillW / 2, pillCx));
        const clampedCy = Math.max(areaY + pillH / 2, Math.min(430 - pillH / 2, pillCy));
        parts.push(
          `  <rect x="${(clampedCx - pillW / 2).toFixed(1)}" y="${(clampedCy - pillH / 2).toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="10" fill="#FFFFFF" stroke="${PALETTE.borderMuted}" stroke-width="1.3"/>`
        );
        parts.push(
          `  <text x="${clampedCx.toFixed(1)}" y="${(clampedCy + 4).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="${PALETTE.primary}">${escapeXml(shortLabel)}</text>`
        );
      }
    }

    // 4. Nodes with projector-safe borders & semantic accents
    for (const pos of posMap.values()) {
      const fontSize = pos.h <= 48 ? 11.5 : pos.h <= 64 ? 12 : 13;
      const charsPerLine = Math.max(10, Math.floor((pos.w - 22) / (fontSize * 0.57)));
      const maxLines = pos.h <= 50 ? 2 : 3;
      const lines = wrapSvgPlainText(pos.label, charsPerLine, maxLines);
      const isRoot = (layerOf.get(pos.id) ?? 0) === 0;
      const accent = classifyNodeAccent(pos.label, isRoot);

      if (pos.shape === 'diamond') {
        const hw = Math.min(pos.w * 0.48, 124);
        const hh = pos.h * 0.52;
        const pts = `${pos.cx.toFixed(1)},${(pos.cy - hh).toFixed(1)} ${(pos.cx + hw).toFixed(1)},${pos.cy.toFixed(1)} ${pos.cx.toFixed(1)},${(pos.cy + hh).toFixed(1)} ${(pos.cx - hw).toFixed(1)},${pos.cy.toFixed(1)}`;
        parts.push(`  <polygon points="${pts}" fill="${PALETTE.amberBg}" stroke="${PALETTE.amber}" stroke-width="2"/>`);
        parts.push(this.renderCenteredTextLines(lines, pos.cx, pos.cy, fontSize, PALETTE.text, true));
      } else if (pos.shape === 'circle') {
        const rx = Math.min(pos.w * 0.45, 95);
        const ry = pos.h * 0.48;
        parts.push(
          `  <ellipse cx="${pos.cx.toFixed(1)}" cy="${pos.cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${accent.fill}" stroke="${accent.stroke}" stroke-width="2"/>`
        );
        parts.push(this.renderCenteredTextLines(lines, pos.cx, pos.cy, fontSize, PALETTE.text, true));
      } else {
        parts.push(
          `  <rect x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" width="${pos.w.toFixed(1)}" height="${pos.h.toFixed(1)}" rx="8" fill="${accent.fill}" stroke="${accent.stroke}" stroke-width="2"/>`
        );
        parts.push(
          `  <rect x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" width="6" height="${pos.h.toFixed(1)}" rx="3" fill="${accent.bar}"/>`
        );
        parts.push(this.renderCenteredTextLines(lines, pos.cx + 3, pos.cy, fontSize, PALETTE.text, isRoot || pos.label.length <= 16));
      }
    }

    return this.wrapVectorSvgFrame(title || badge, badge, parts.join('\n'), headerInfo);
  }

  private renderProcessVectorSvg(steps: StepItem[], direction: FlowDirection, title: string): string {
    const cleanSteps = steps
      .map((s, idx) => this.extractStepText(s, `Bước ${idx + 1}`).trim() || `Bước ${idx + 1}`);
    const total = cleanSteps.length;
    const maxVisible = 12;
    const visibleSteps = cleanSteps.slice(0, maxVisible);
    const headerInfo = this.computeHeaderMetrics(title || 'QUY TRÌNH XỬ LÝ', 'PROCESS');
    const parts: string[] = [];
    const stepAccents = [PALETTE.amber, PALETTE.primary, PALETTE.teal, PALETTE.primary];

    if (visibleSteps.length <= 5 && direction !== 'TD' && direction !== 'BT') {
      const count = visibleSteps.length;
      const areaX = 24;
      const areaW = 752;
      const arrowGap = 28;
      const cardW = (areaW - arrowGap * (count - 1)) / count;
      const cardY = Math.max(headerInfo.bodyTopY + 46, 138);
      const cardH = Math.min(220, 424 - cardY);
      const fontSize = count >= 5 ? 11.5 : 12.5;
      const charsPerLine = Math.max(12, Math.floor((cardW - 20) / (fontSize * 0.58)));

      visibleSteps.forEach((stepText, idx) => {
        const x = areaX + idx * (cardW + arrowGap);
        const cx = x + cardW / 2;
        const barColor = stepAccents[idx % stepAccents.length];

        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="${cardH}" rx="10" fill="${PALETTE.surface}" stroke="${PALETTE.border}" stroke-width="2"/>`
        );
        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${cardW.toFixed(1)}" height="8" rx="4" fill="${barColor}"/>`
        );
        parts.push(
          `  <circle cx="${cx.toFixed(1)}" cy="${cardY}" r="18" fill="${barColor}" stroke="#FFFFFF" stroke-width="3"/>`
        );
        parts.push(
          `  <text x="${cx.toFixed(1)}" y="${cardY + 5}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="13" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );

        const lines = wrapSvgPlainText(stepText, charsPerLine, 6);
        parts.push(
          this.renderCenteredTextLines(lines, cx, cardY + cardH / 2 + 10, fontSize, PALETTE.text, false)
        );

        if (idx < count - 1) {
          const ax1 = x + cardW + 3;
          const ax2 = x + cardW + arrowGap - 5;
          const ay = cardY + cardH / 2;
          parts.push(
            `  <line x1="${ax1.toFixed(1)}" y1="${ay}" x2="${ax2.toFixed(1)}" y2="${ay}" stroke="${PALETTE.primary}" stroke-width="2.2" marker-end="url(#arrow)"/>`
          );
        }
      });
    } else if (visibleSteps.length <= 5) {
      const count = visibleSteps.length;
      const areaY = headerInfo.bodyTopY + 4;
      const areaH = 432 - areaY;
      const gapY = 16;
      const cardH = Math.min(66, (areaH - gapY * (count - 1)) / count);
      const totalH = cardH * count + gapY * (count - 1);
      const startY = areaY + (areaH - totalH) / 2;
      const cardW = 640;
      const cardX = (800 - cardW) / 2;

      visibleSteps.forEach((stepText, idx) => {
        const y = startY + idx * (cardH + gapY);
        const cy = y + cardH / 2;
        const barColor = stepAccents[idx % stepAccents.length];
        parts.push(
          `  <rect x="${cardX}" y="${y.toFixed(1)}" width="${cardW}" height="${cardH.toFixed(1)}" rx="8" fill="${PALETTE.surface}" stroke="${PALETTE.border}" stroke-width="1.8"/>`
        );
        parts.push(
          `  <circle cx="${cardX + 28}" cy="${cy.toFixed(1)}" r="14" fill="${barColor}"/>`
        );
        parts.push(
          `  <text x="${cardX + 28}" y="${(cy + 4.5).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );
        const lines = wrapSvgPlainText(stepText, 64, 2);
        const lineHeight = 16;
        const textStartY = cy - ((lines.length - 1) * lineHeight) / 2 + 4;
        const tspans = lines
          .map(
            (line, lIdx) =>
              `<tspan x="${cardX + 54}" ${lIdx === 0 ? `y="${textStartY.toFixed(1)}"` : `dy="${lineHeight}"`}>${escapeXml(line)}</tspan>`
          )
          .join('');
        parts.push(
          `  <text x="${cardX + 54}" y="${textStartY.toFixed(1)}" font-family="${SVG_FONT_FAMILY}" font-size="12.5" fill="${PALETTE.text}">${tspans}</text>`
        );
        if (idx < count - 1) {
          parts.push(
            `  <line x1="400" y1="${(y + cardH + 2).toFixed(1)}" x2="400" y2="${(y + cardH + gapY - 4).toFixed(1)}" stroke="${PALETTE.primary}" stroke-width="2" marker-end="url(#arrow)"/>`
          );
        }
      });
    } else {
      const cols = Math.min(4, Math.ceil(Math.sqrt(visibleSteps.length * 1.4)));
      const rows = Math.ceil(visibleSteps.length / cols);
      const areaX = 24;
      const areaY = headerInfo.bodyTopY + 4;
      const areaW = 752;
      const areaH = (total > maxVisible ? 408 : 430) - areaY;
      const gapX = 20;
      const gapY = 18;
      const cardW = (areaW - gapX * (cols - 1)) / cols;
      const cardH = Math.min(108, (areaH - gapY * (rows - 1)) / rows);

      visibleSteps.forEach((stepText, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = areaX + c * (cardW + gapX);
        const y = areaY + r * (cardH + gapY);
        const cx = x + cardW / 2;

        parts.push(
          `  <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cardW.toFixed(1)}" height="${cardH.toFixed(1)}" rx="8" fill="${PALETTE.surface}" stroke="${PALETTE.border}" stroke-width="1.8"/>`
        );
        parts.push(
          `  <circle cx="${(x + 18).toFixed(1)}" cy="${(y + 18).toFixed(1)}" r="11" fill="${stepAccents[idx % stepAccents.length]}"/>`
        );
        parts.push(
          `  <text x="${(x + 18).toFixed(1)}" y="${(y + 22).toFixed(1)}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="10.5" font-weight="bold" fill="#FFFFFF">${idx + 1}</text>`
        );
        const lines = wrapSvgPlainText(stepText, Math.max(12, Math.floor((cardW - 22) / 7)), 3);
        parts.push(this.renderCenteredTextLines(lines, cx, y + cardH / 2 + 8, 11, PALETTE.text, false));

        if (c < cols - 1 && idx < visibleSteps.length - 1) {
          parts.push(
            `  <line x1="${(x + cardW + 2).toFixed(1)}" y1="${(y + cardH / 2).toFixed(1)}" x2="${(x + cardW + gapX - 4).toFixed(1)}" y2="${(y + cardH / 2).toFixed(1)}" stroke="${PALETTE.primary}" stroke-width="2" marker-end="url(#arrow)"/>`
          );
        }
      });

      if (total > maxVisible) {
        parts.push(
          `  <text x="400" y="428" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" font-weight="bold" fill="${PALETTE.muted}">+ ${total - maxVisible} bước tiếp theo (tổng ${total} bước)</text>`
        );
      }
    }

    return this.wrapVectorSvgFrame(title || 'QUY TRÌNH XỬ LÝ', 'PROCESS', parts.join('\n'), headerInfo);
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

    const headerInfo = this.computeHeaderMetrics(title || 'TIẾN TRÌNH THỜI GIAN', 'TIMELINE');
    const count = cleanEvents.length;
    const areaX = 26;
    const areaW = 748;
    const gapX = 14;
    const colW = (areaW - gapX * (count - 1)) / count;
    const pillY = headerInfo.bodyTopY + 4;
    const spineY = pillY + 52;
    const cardY = spineY + 32;
    const cardH = Math.max(160, 424 - cardY);
    const parts: string[] = [];

    const firstCx = areaX + colW / 2;
    const lastCx = areaX + (count - 1) * (colW + gapX) + colW / 2;
    if (count > 1) {
      parts.push(
        `  <line x1="${firstCx.toFixed(1)}" y1="${spineY}" x2="${lastCx.toFixed(1)}" y2="${spineY}" stroke="${PALETTE.primary}" stroke-width="3.5" stroke-linecap="round"/>`
      );
    }

    const fontSize = count >= 5 ? 10.5 : 12;
    const charsPerLine = Math.max(12, Math.floor((colW - 22) / (fontSize * 0.58)));
    const milestoneColors = [PALETTE.amber, PALETTE.primary, PALETTE.teal, PALETTE.primary];

    cleanEvents.forEach((ev, idx) => {
      const x = areaX + idx * (colW + gapX);
      const cx = x + colW / 2;
      const accentColor = milestoneColors[idx % milestoneColors.length];

      const maxPillW = Math.max(72, colW - 4);
      const pillChars = Math.max(8, Math.floor((maxPillW - 20) / 6.8));
      const periodText = wrapSvgPlainText(ev.period, pillChars, 1)[0] || ev.period;
      const pillW = Math.min(maxPillW, Math.max(Math.min(maxPillW, 110), periodText.length * 6.8 + 20));
      parts.push(
        `  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY}" width="${pillW.toFixed(1)}" height="30" rx="15" fill="${accentColor}"/>`
      );
      parts.push(
        `  <text x="${cx.toFixed(1)}" y="${pillY + 19}" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="11.5" font-weight="bold" fill="#FFFFFF">${escapeXml(periodText)}</text>`
      );

      parts.push(
        `  <line x1="${cx.toFixed(1)}" y1="${pillY + 30}" x2="${cx.toFixed(1)}" y2="${cardY}" stroke="${PALETTE.border}" stroke-width="2"/>`
      );
      parts.push(
        `  <circle cx="${cx.toFixed(1)}" cy="${spineY}" r="8" fill="#FFFFFF" stroke="${accentColor}" stroke-width="3.5"/>`
      );

      parts.push(
        `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${colW.toFixed(1)}" height="${cardH}" rx="8" fill="${PALETTE.surface}" stroke="${PALETTE.border}" stroke-width="1.8"/>`
      );
      parts.push(
        `  <rect x="${x.toFixed(1)}" y="${cardY}" width="${colW.toFixed(1)}" height="5" rx="2.5" fill="${accentColor}"/>`
      );

      let cursorY = cardY + 26;
      const lineStep = Math.round(fontSize * 1.4);
      const itemsToShow = ev.items.length > 0 ? ev.items : [ev.period];
      for (const item of itemsToShow) {
        if (cursorY > cardY + cardH - 16) break;
        const wrapped = wrapSvgPlainText(item, charsPerLine, 4);
        wrapped.forEach((line, lIdx) => {
          if (cursorY > cardY + cardH - 10) return;
          const prefix = lIdx === 0 ? '• ' : '  ';
          parts.push(
            `  <text x="${(x + 10).toFixed(1)}" y="${cursorY}" font-family="${SVG_FONT_FAMILY}" font-size="${fontSize}" fill="${PALETTE.text}">${escapeXml(prefix + line)}</text>`
          );
          cursorY += lineStep;
        });
        cursorY += 6;
      }
    });

    return this.wrapVectorSvgFrame(title || 'TIẾN TRÌNH THỜI GIAN', 'TIMELINE', parts.join('\n'), headerInfo);
  }

  /**
   * Full recursive multi-depth (depth 0 -> L1 -> L2 -> L3+) hierarchy tree renderer
   * with proportional leaf widths, horizontal side-by-side siblings, and orthogonal elbow connectors.
   */
  private renderTreeVectorSvg(
    rootLabel: string,
    children: TreeNodeNormalized[],
    title: string
  ): string {
    const headerInfo = this.computeHeaderMetrics(title || rootLabel, 'TREE');

    interface TreeLayoutNode {
      label: string;
      depth: number;
      branchIdx: number;
      weight: number;
      x: number;
      y: number;
      w: number;
      h: number;
      cx: number;
      cy: number;
      children: TreeLayoutNode[];
    }

    let builtNodes = 0;
    const buildLayoutTree = (
      node: TreeNodeNormalized,
      depth: number,
      branchIdx: number
    ): TreeLayoutNode => {
      builtNodes++;
      const canExpand = depth < MAX_TREE_DEPTH && builtNodes < MAX_TREE_NODES;
      const cappedChildren = canExpand ? node.children.slice(0, 6) : [];
      const childNodes: TreeLayoutNode[] = [];
      for (let idx = 0; idx < cappedChildren.length; idx++) {
        if (builtNodes >= MAX_TREE_NODES) break;
        childNodes.push(
          buildLayoutTree(cappedChildren[idx], depth + 1, depth === 0 ? idx : branchIdx)
        );
      }
      // Leaf weight accounts for label length so wide Vietnamese labels like "JK-FF (Khử bất định)" fit cleanly
      const selfMinWeight = Math.max(1.0, Math.min(3.2, node.label.length / 7.5));
      const childrenWeight = childNodes.reduce((sum, c) => sum + c.weight, 0);
      const weight = childNodes.length > 0 ? Math.max(selfMinWeight, childrenWeight) : selfMinWeight;

      return {
        label: node.label,
        depth,
        branchIdx,
        weight,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        cx: 0,
        cy: 0,
        children: childNodes,
      };
    };

    const rootNode = buildLayoutTree({ label: rootLabel, children }, 0, 0);

    const getMaxDepth = (n: TreeLayoutNode): number =>
      n.children.length === 0 ? n.depth : Math.max(...n.children.map(getMaxDepth));
    const maxDepth = getMaxDepth(rootNode);
    const totalLevels = maxDepth + 1;

    const areaX = 22;
    const areaW = 756;
    const areaY = headerInfo.bodyTopY + 4;
    const areaH = 432 - areaY;

    const gapY =
      totalLevels >= 7
        ? 12
        : totalLevels >= 5
          ? 16
          : totalLevels === 4
            ? 26
            : totalLevels === 3
              ? 34
              : 44;
    const maxFitBoxH = (areaH - gapY * Math.max(0, totalLevels - 1)) / totalLevels;
    const minBoxH = totalLevels <= 4 ? 40 : 18;
    const boxH = Math.min(58, Math.max(minBoxH, maxFitBoxH), maxFitBoxH);
    const totalTreeH = boxH * totalLevels + gapY * Math.max(0, totalLevels - 1);
    const startY = areaY + Math.max(0, (areaH - totalTreeH) / 2);

    const assignCoords = (node: TreeLayoutNode, spanL: number, spanR: number) => {
      const spanW = Math.max(48, spanR - spanL);
      const y = startY + node.depth * (boxH + gapY);

      if (node.depth === 0) {
        const w = Math.min(300, Math.max(170, node.label.length * 9.5 + 48));
        node.w = Math.min(spanW, w);
        node.x = spanL + (spanW - node.w) / 2;
      } else if (node.children.length > 0) {
        // Internal branch: sized comfortably to fit label & stay centered above children
        const desiredW = Math.min(260, Math.max(120, node.label.length * 8.5 + 36));
        node.w = Math.min(spanW - 6, desiredW);
        node.x = spanL + (spanW - node.w) / 2;
      } else {
        // Leaf node: fills allocated horizontal cell cleanly with breathing room
        const maxLeafW = node.depth === 1 ? 260 : 210;
        node.w = Math.min(maxLeafW, Math.max(54, spanW - 4));
        node.x = spanL + (spanW - node.w) / 2;
      }

      node.y = y;
      node.h = boxH;
      node.cx = node.x + node.w / 2;
      node.cy = node.y + node.h / 2;

      if (node.children.length > 0) {
        const siblingGap = node.depth === 0 ? 18 : 10;
        const availW = Math.max(40, spanW - siblingGap * (node.children.length - 1));
        const totalChildWeight = node.children.reduce((s, c) => s + c.weight, 0) || 1;
        let cursor = spanL;
        for (const child of node.children) {
          const childSpan = (child.weight / totalChildWeight) * availW;
          assignCoords(child, cursor, cursor + childSpan);
          cursor += childSpan + siblingGap;
        }
        // Re-center internal non-root nodes cleanly over the midpoint of their children
        if (node.depth > 0) {
          const firstCx = node.children[0].cx;
          const lastCx = node.children[node.children.length - 1].cx;
          const midCx = (firstCx + lastCx) / 2;
          node.x = Math.max(spanL, Math.min(spanR - node.w, midCx - node.w / 2));
          node.cx = node.x + node.w / 2;
        }
      }
    };

    assignCoords(rootNode, areaX, areaX + areaW);

    const edgeParts: string[] = [];
    const nodeParts: string[] = [];
    const branchAccents = [PALETTE.amber, PALETTE.teal, PALETTE.primary, PALETTE.crimson];

    const renderSubtree = (node: TreeLayoutNode) => {
      // Orthogonal elbow connectors from parent to horizontal side-by-side children
      if (node.children.length > 0) {
        const pBottomY = node.y + node.h;
        const cTopY = node.children[0].y;
        const elbowY = pBottomY + (cTopY - pBottomY) / 2;
        const connectorColor = node.depth === 0 ? PALETTE.primary : PALETTE.border;

        // Vertical trunk down from parent
        edgeParts.push(
          `  <line x1="${node.cx.toFixed(1)}" y1="${pBottomY.toFixed(1)}" x2="${node.cx.toFixed(1)}" y2="${elbowY.toFixed(1)}" stroke="${connectorColor}" stroke-width="2"/>`
        );

        const minBusX = Math.min(node.cx, ...node.children.map((c) => c.cx));
        const maxBusX = Math.max(node.cx, ...node.children.map((c) => c.cx));
        if (maxBusX - minBusX > 0.5) {
          edgeParts.push(
            `  <line x1="${minBusX.toFixed(1)}" y1="${elbowY.toFixed(1)}" x2="${maxBusX.toFixed(1)}" y2="${elbowY.toFixed(1)}" stroke="${connectorColor}" stroke-width="2"/>`
          );
        }

        for (const child of node.children) {
          edgeParts.push(
            `  <line x1="${child.cx.toFixed(1)}" y1="${elbowY.toFixed(1)}" x2="${child.cx.toFixed(1)}" y2="${child.y.toFixed(1)}" stroke="${connectorColor}" stroke-width="2"/>`
          );
        }
      }

      // Draw this node box with depth-distinct styling & semantic branch accent
      const branchColor = branchAccents[node.branchIdx % branchAccents.length];
      const isLeaf = node.children.length === 0;
      const maxNodeLines =
        node.h < 30 ? 1 : isLeaf && node.h >= 46 && node.label.length > 20 ? 3 : 2;
      if (node.depth === 0) {
        nodeParts.push(
          `  <rect class="tree-node" data-depth="0" x="${node.x.toFixed(1)}" y="${node.y.toFixed(1)}" width="${node.w.toFixed(1)}" height="${node.h.toFixed(1)}" rx="10" fill="${PALETTE.primary}" stroke="${PALETTE.primaryDark}" stroke-width="1.8"/>`
        );
        const fontSize = node.h < 34 ? 11 : 13.5;
        const chars = Math.max(10, Math.floor((node.w - 20) / (fontSize * 0.58)));
        const lines = wrapSvgPlainText(node.label, chars, maxNodeLines);
        nodeParts.push(this.renderCenteredTextLines(lines, node.cx, node.cy, fontSize, '#FFFFFF', true));
      } else if (node.depth === 1) {
        nodeParts.push(
          `  <rect class="tree-node" data-depth="1" x="${node.x.toFixed(1)}" y="${node.y.toFixed(1)}" width="${node.w.toFixed(1)}" height="${node.h.toFixed(1)}" rx="8" fill="${PALETTE.surfaceStrong}" stroke="${PALETTE.border}" stroke-width="2"/>`
        );
        nodeParts.push(
          `  <rect x="${node.x.toFixed(1)}" y="${node.y.toFixed(1)}" width="${node.w.toFixed(1)}" height="5" rx="2.5" fill="${branchColor}"/>`
        );
        const fontSize =
          node.h < 34
            ? 10
            : node.w < 110 || (isLeaf && node.label.length > 22 && node.w < 145)
              ? 11
              : 12.5;
        const charFactor = isLeaf ? 0.52 : 0.58;
        const chars = Math.max(10, Math.floor((node.w - 14) / (fontSize * charFactor)));
        const lines = wrapSvgPlainText(node.label, chars, maxNodeLines);
        nodeParts.push(this.renderCenteredTextLines(lines, node.cx, node.cy + 2, fontSize, PALETTE.text, true));
      } else {
        const isDeep = node.depth >= 3;
        const fill = isDeep ? PALETTE.tealBg : PALETTE.surface;
        const stroke = isDeep ? PALETTE.teal : PALETTE.border;
        nodeParts.push(
          `  <rect class="tree-node" data-depth="${node.depth}" x="${node.x.toFixed(1)}" y="${node.y.toFixed(1)}" width="${node.w.toFixed(1)}" height="${node.h.toFixed(1)}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>`
        );
        nodeParts.push(
          `  <rect x="${node.x.toFixed(1)}" y="${node.y.toFixed(1)}" width="4.5" height="${node.h.toFixed(1)}" rx="2" fill="${isDeep ? PALETTE.teal : branchColor}"/>`
        );
        const fontSize =
          node.h < 30
            ? 9.5
            : node.w < 82 || (isLeaf && node.label.length > 18 && node.w < 115)
              ? 10.2
              : node.w < 120
                ? 11
                : 11.8;
        const charFactor = isLeaf ? 0.5 : 0.56;
        const chars = Math.max(10, Math.floor((node.w - 11) / (fontSize * charFactor)));
        const lines = wrapSvgPlainText(node.label, chars, maxNodeLines);
        nodeParts.push(
          this.renderCenteredTextLines(
            lines,
            node.cx + 2,
            node.cy,
            fontSize,
            PALETTE.text,
            !isLeaf
          )
        );
      }

      for (const child of node.children) {
        renderSubtree(child);
      }
    };

    renderSubtree(rootNode);

    return this.wrapVectorSvgFrame(
      title || rootLabel,
      'TREE',
      [...edgeParts, ...nodeParts].join('\n'),
      headerInfo
    );
  }

  private createFallbackSvg(kind: string, description: string): string {
    const escapedDesc = escapeXml(wrapSvgPlainText(description, 52, 1)[0] || description);
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <text x="400" y="215" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="20" fill="#333">[${kind}: ${escapedDesc}]</text>
  <text x="400" y="245" text-anchor="middle" font-family="${SVG_FONT_FAMILY}" font-size="12" fill="#666">Mermaid CLI not available</text>
</svg>`;
  }
}

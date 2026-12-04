/**
 * Mermaid Generator - Generate diagrams using Mermaid CLI.
 * Handles: diagram, flowchart, process, timeline, tree (mindmap)
 */

import {
  BaseGenerator,
  sanitizeKind,
  sanitizeSlideNumber,
  resolveSafeOutputPath,
  type GeneratorResult,
  type VisualSpec,
} from './base-generator.js';
import { spawn } from 'child_process';
import { writeFile, mkdir } from 'fs/promises';
import { resolve } from 'path';

/**
 * Execute command safely using spawn (no shell injection).
 */
function execCommand(command: string, args: string[]): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const proc = spawn(command, args, { stdio: 'pipe' });
    proc.on('close', (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`Command failed with code ${code}`));
    });
    proc.on('error', reject);
  });
}

type DiagramType = 'flowchart' | 'timeline' | 'mindmap' | 'graph';

interface ProcessSpec {
  process?: {
    steps?: string[];
    direction?: 'LR' | 'TD' | 'RL' | 'BT';
  };
}

interface DiagramSpec {
  diagram?: {
    nodes?: Array<{ id?: string; label: string; shape?: string }>;
    edges?: Array<{ from: string; to: string; label?: string }>;
    layoutHint?: string;
    direction?: 'LR' | 'TD' | 'RL' | 'BT';
  };
}

interface FlowchartSpec {
  flowchart?: {
    nodes?: Array<{ id?: string; label: string; shape?: string }>;
    edges?: Array<{ from: string; to: string; label?: string }>;
    steps?: string[];
    direction?: 'LR' | 'TD' | 'RL' | 'BT';
  };
  mermaidExport?: {
    code?: string;
  };
}

interface TimelineSpec {
  timeline?: {
    title?: string;
    events?: Array<{ period: string; items: string[] }>;
  };
}

interface TreeSpec {
  tree?: {
    root: string;
    children?: Array<{ label: string; children?: unknown[] }>;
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
    } catch {
      // Fallback: create SVG from mermaid content directly (basic rendering)
      const fallbackSvg = this.createFallbackSvg(safeKind, spec.description || '');
      await writeFile(outputFile, fallbackSvg, 'utf-8');
    }

    // Cleanup temp file
    try {
      const fs = await import('fs/promises');
      await fs.unlink(mmdFile);
    } catch {
      // Ignore cleanup errors
    }

    return {
      path: outputFile,
      format: 'svg',
      width: 800,
      height: 600,
    };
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

  private processToMermaid(spec: ProcessSpec): string {
    const process = spec.process || {};
    const steps = process.steps && process.steps.length > 0 ? process.steps : ['Step 1', 'Step 2', 'Step 3'];
    const direction = process.direction || 'LR';

    const nodes = steps
      .map((step, i) => `S${i}["${this.escapeLabel(step)}"]`)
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
    nodes: Array<{ id?: string; label: string; shape?: string }>,
    edges: Array<{ from: string; to: string; label?: string }>,
    direction: string
  ): string {
    let mmd = `flowchart ${direction}\n`;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const id = node.id || `S${i}`;
      const shape =
        node.shape === 'diamond'
          ? `{${this.escapeLabel(node.label)}}`
          : node.shape === 'circle'
            ? `((${this.escapeLabel(node.label)}))`
            : `["${this.escapeLabel(node.label)}"]`;
      mmd += `    ${id}${shape}\n`;
    }

    for (const edge of edges) {
      const label = edge.label ? `|${this.escapeLabel(edge.label)}|` : '';
      mmd += `    ${edge.from} -->${label} ${edge.to}\n`;
    }

    return mmd;
  }

  private timelineToMermaid(spec: TimelineSpec): string {
    const timeline = spec.timeline || {};
    const title = timeline.title || 'Timeline';
    const events = timeline.events || [];

    let mmd = `timeline\n    title ${this.escapeLabel(title)}\n`;

    for (const event of events) {
      mmd += `    ${this.escapeLabel(event.period)}\n`;
      for (const item of event.items || []) {
        mmd += `        : ${this.escapeLabel(item)}\n`;
      }
    }

    return mmd;
  }

  private treeToMermaid(spec: TreeSpec): string {
    const tree = spec.tree || { root: 'Root' };

    let mmd = 'mindmap\n';
    mmd += `  root((${this.escapeLabel(tree.root)}))\n`;

    const addChildren = (children: unknown[], indent: number) => {
      if (!Array.isArray(children)) return;
      for (const child of children) {
        if (typeof child === 'object' && child !== null) {
          const c = child as { label?: string; children?: unknown[] };
          const spaces = '  '.repeat(indent);
          mmd += `${spaces}${this.escapeLabel(c.label || 'Node')}\n`;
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

  private escapeLabel(text: string): string {
    return text
      .replace(/"/g, "'")
      .replace(/\n/g, ' ')
      .substring(0, 100);
  }

  private escapeXml(text: string): string {
    return text.replace(/[<>&"']/g, (c) => (
      { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c] || c
    ));
  }

  private createFallbackSvg(kind: string, description: string): string {
    const escapedDesc = this.escapeXml(description.substring(0, 50));
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <text x="400" y="300" text-anchor="middle" font-family="Arial" font-size="20" fill="#333">[${kind}: ${escapedDesc}]</text>
  <text x="400" y="330" text-anchor="middle" font-family="Arial" font-size="12" fill="#666">Mermaid CLI not available</text>
</svg>`;
  }
}

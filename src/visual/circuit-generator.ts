/**
 * Circuit Generator - Generate circuit diagrams.
 * Uses schemdraw (Python) via subprocess for advanced circuits,
 * or creates SVG placeholders if schemdraw is not available.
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

interface CircuitComponent {
  kind: string;
  label?: string;
  value?: string;
  direction?: 'right' | 'down' | 'left' | 'up';
}

interface CircuitSpec {
  circuit?: {
    type?: string;
    components?: CircuitComponent[];
    description?: string;
  };
}

// Element mapping for schemdraw
const ELEMENT_MAP: Record<string, string> = {
  resistor: 'elm.Resistor',
  capacitor: 'elm.Capacitor',
  inductor: 'elm.Inductor',
  diode: 'elm.Diode',
  led: 'elm.LED',
  transistor_npn: 'elm.BjtNpn',
  transistor_pnp: 'elm.BjtPnp',
  opamp: 'elm.Opamp',
  voltage_source: 'elm.SourceV',
  current_source: 'elm.SourceI',
  ground: 'elm.Ground',
  switch: 'elm.Switch',
  wire: 'elm.Line',
  dot: 'elm.Dot',
};

export class CircuitGenerator extends BaseGenerator {
  readonly name = 'circuit';
  readonly outputFormat = 'svg' as const;

  canHandle(spec: VisualSpec): boolean {
    return spec.kind === 'circuit';
  }

  async generate(
    spec: VisualSpec,
    outputDir: string,
    slideNumber: number
  ): Promise<GeneratorResult> {
    await mkdir(resolve(outputDir), { recursive: true });

    const circuitSpec = spec as CircuitSpec;
    const circuit = circuitSpec.circuit || {};
    const safeSlideNum = sanitizeSlideNumber(slideNumber);
    const outputFile = resolveSafeOutputPath(outputDir, `circuit_slide${safeSlideNum}.svg`);

    // Try schemdraw first
    const pythonBin = await this.findSchemdrawPython();

    if (pythonBin && circuit.components?.length) {
      try {
        await this.generateWithSchemdraw(circuit, outputFile, outputDir, safeSlideNum, pythonBin);
        return { path: outputFile, format: 'svg', width: 800, height: 600 };
      } catch {
        // Fall through to SVG generation
      }
    }

    // Generate SVG directly
    const svg = this.generateCircuitSvg(circuit, spec.description || '');
    await writeFile(outputFile, svg, 'utf-8');

    return {
      path: outputFile,
      format: 'svg',
      width: 800,
      height: 600,
    };
  }

  private async findSchemdrawPython(): Promise<string | null> {
    for (const bin of ['python3', 'python']) {
      try {
        await execCommand(bin, ['-c', 'import schemdraw']);
        return bin;
      } catch {
        // Try next interpreter
      }
    }
    return null;
  }

  private async generateWithSchemdraw(
    circuit: CircuitSpec['circuit'],
    outputPath: string,
    outputDir: string,
    safeSlideNum: number,
    pythonBin: string
  ): Promise<void> {
    const components = circuit?.components || [];

    // Generate Python script passing outputPath safely via sys.argv[1] (no string interpolation)
    let pythonCode = `import sys
import schemdraw
import schemdraw.elements as elm

output_path = sys.argv[1]

with schemdraw.Drawing() as d:
    d.config(unit=3)
`;

    for (const comp of components) {
      const elmClass = Object.prototype.hasOwnProperty.call(ELEMENT_MAP, comp.kind)
        ? ELEMENT_MAP[comp.kind]
        : undefined;
      if (elmClass) {
        const safeLabel = comp.label
          ? `.label(${JSON.stringify(comp.label.replace(/[\r\n]/g, ' ').substring(0, 50))})`
          : '';
        const direction =
          comp.direction === 'down'
            ? '.down()'
            : comp.direction === 'left'
              ? '.left()'
              : comp.direction === 'up'
                ? '.up()'
                : '';
        pythonCode += `    d += ${elmClass}()${direction}${safeLabel}\n`;
      }
    }

    pythonCode += `    d.save(output_path)\n`;

    // Execute Python script - safe spawn, outputPath passed via argv[1]
    const tempPy = resolveSafeOutputPath(outputDir, `circuit_slide${safeSlideNum}.py`);
    await writeFile(tempPy, pythonCode, 'utf-8');

    try {
      await execCommand(pythonBin, [tempPy, outputPath]);
    } finally {
      const fs = await import('fs/promises');
      await fs.unlink(tempPy).catch(() => {});
    }
  }

  private generateCircuitSvg(
    circuit: CircuitSpec['circuit'],
    description: string
  ): string {
    const components = circuit?.components || [];
    const circuitType = circuit?.type || 'generic';

    // Generate a visual representation based on circuit type
    if (
      circuitType === 'rc_lowpass' ||
      components.some(
        (c) => c.kind === 'resistor' && components.some((c2) => c2.kind === 'capacitor')
      )
    ) {
      return this.createRCLowpassSvg();
    }

    if (circuitType === 'voltage_divider') {
      return this.createVoltageDividerSvg();
    }

    // Generic circuit placeholder
    return this.createGenericCircuitSvg(description, components);
  }

  private createRCLowpassSvg(): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="400" xmlns="http://www.w3.org/2000/svg">
  <style>
    .wire { stroke: #333; stroke-width: 2; fill: none; }
    .component { stroke: #333; stroke-width: 2; fill: none; }
    .label { font-family: Arial; font-size: 14px; fill: #333; }
    .title { font-family: Arial; font-size: 16px; fill: #2E5266; font-weight: bold; }
  </style>

  <!-- Title -->
  <text x="400" y="30" text-anchor="middle" class="title">RC Low-Pass Filter</text>

  <!-- Input -->
  <text x="80" y="195" class="label">Vin</text>
  <line x1="100" y1="200" x2="200" y2="200" class="wire"/>

  <!-- Resistor -->
  <path d="M200,200 L220,200 L225,185 L235,215 L245,185 L255,215 L265,185 L275,215 L280,200 L300,200" class="component"/>
  <text x="250" y="170" text-anchor="middle" class="label">R</text>

  <!-- Wire to capacitor -->
  <line x1="300" y1="200" x2="400" y2="200" class="wire"/>

  <!-- Capacitor -->
  <line x1="400" y1="170" x2="400" y2="230" class="component"/>
  <line x1="420" y1="170" x2="420" y2="230" class="component"/>
  <text x="410" y="155" text-anchor="middle" class="label">C</text>

  <!-- Ground connection -->
  <line x1="410" y1="230" x2="410" y2="280" class="wire"/>
  <line x1="390" y1="280" x2="430" y2="280" class="wire"/>
  <line x1="395" y1="290" x2="425" y2="290" class="wire"/>
  <line x1="400" y1="300" x2="420" y2="300" class="wire"/>

  <!-- Output -->
  <line x1="420" y1="200" x2="520" y2="200" class="wire"/>
  <text x="540" y="195" class="label">Vout</text>

  <!-- Ground return -->
  <line x1="100" y1="280" x2="390" y2="280" class="wire"/>
  <line x1="100" y1="200" x2="100" y2="280" class="wire"/>
</svg>`;
  }

  private createVoltageDividerSvg(): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="600" height="500" xmlns="http://www.w3.org/2000/svg">
  <style>
    .wire { stroke: #333; stroke-width: 2; fill: none; }
    .component { stroke: #333; stroke-width: 2; fill: none; }
    .label { font-family: Arial; font-size: 14px; fill: #333; }
    .title { font-family: Arial; font-size: 16px; fill: #2E5266; font-weight: bold; }
  </style>

  <text x="300" y="30" text-anchor="middle" class="title">Voltage Divider</text>

  <!-- Vin -->
  <text x="260" y="85" class="label">Vin</text>
  <line x1="300" y1="80" x2="300" y2="120" class="wire"/>

  <!-- R1 -->
  <path d="M300,120 L300,140 L285,145 L315,155 L285,165 L315,175 L285,185 L315,195 L300,200 L300,220" class="component"/>
  <text x="330" y="175" class="label">R1</text>

  <!-- Middle point (Vout) -->
  <line x1="300" y1="220" x2="380" y2="220" class="wire"/>
  <text x="395" y="225" class="label">Vout</text>

  <!-- R2 -->
  <path d="M300,220 L300,240 L285,245 L315,255 L285,265 L315,275 L285,285 L315,295 L300,300 L300,320" class="component"/>
  <text x="330" y="275" class="label">R2</text>

  <!-- Ground -->
  <line x1="300" y1="320" x2="300" y2="360" class="wire"/>
  <line x1="280" y1="360" x2="320" y2="360" class="wire"/>
  <line x1="285" y1="370" x2="315" y2="370" class="wire"/>
  <line x1="290" y1="380" x2="310" y2="380" class="wire"/>
</svg>`;
  }

  private createGenericCircuitSvg(description: string, components: CircuitComponent[]): string {
    const componentList = escapeXml(
      truncateText(components.map((c) => c.kind).join(', ') || 'circuit components', 80)
    );
    const escapedDesc = escapeXml(truncateText(description, 60));

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <rect x="50" y="50" width="700" height="500" rx="10" fill="none" stroke="#3498db" stroke-width="2" stroke-dasharray="10,5"/>
  <text x="400" y="280" text-anchor="middle" font-family="Arial" font-size="20" fill="#3498db">[CIRCUIT]</text>
  <text x="400" y="310" text-anchor="middle" font-family="Arial" font-size="14" fill="#666">${escapedDesc}</text>
  <text x="400" y="340" text-anchor="middle" font-family="Arial" font-size="12" fill="#999">Components: ${componentList}</text>
</svg>`;
  }
}

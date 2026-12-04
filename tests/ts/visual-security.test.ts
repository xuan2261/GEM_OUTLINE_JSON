import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, rm, access } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve, sep } from 'path';
import {
  PlaceholderGenerator,
  sanitizeKind,
  resolveSafeOutputPath,
} from '../../src/visual/base-generator.js';
import { MermaidGenerator } from '../../src/visual/mermaid-generator.js';
import { CircuitGenerator } from '../../src/visual/circuit-generator.js';
import { routeVisual } from '../../src/visual/router.js';
import { normalizeVisual } from '../../src/normalizer.js';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('visual security & generator fixes', () => {
  it('sanitizes malicious kind strings and prevents path traversal outside outputDir', async () => {
    expect(sanitizeKind('../../../evil')).toBe('unknown');
    expect(sanitizeKind('foo/bar')).toBe('unknown');
    expect(sanitizeKind('foo\\bar')).toBe('unknown');
    expect(sanitizeKind('a..b')).toBe('unknown');
    expect(sanitizeKind('flowchart')).toBe('flowchart');
    expect(sanitizeKind('check_kind-1')).toBe('check_kind-1');

    const outDir = await makeTempDir('j2s-sec-');
    expect(() => resolveSafeOutputPath(outDir, '../../evil.svg')).toThrow(/Path traversal/);

    const placeholder = new PlaceholderGenerator();
    const res1 = await placeholder.generate(
      { kind: '../../../evil', description: 'Attack attempt' },
      outDir,
      1
    );
    expect(resolve(res1.path).startsWith(resolve(outDir) + sep)).toBe(true);
    expect(res1.path).toContain('placeholder_slide1_unknown.svg');
    await expect(access(res1.path)).resolves.toBeUndefined();

    // routeVisual must also defend against traversal and prototype pollution keys
    const res2 = await routeVisual({ kind: '../../../evil', description: 'Attack' }, outDir, 2);
    expect(res2).not.toBeNull();
    expect(resolve(res2!.path).startsWith(resolve(outDir) + sep)).toBe(true);

    const res3 = await routeVisual({ kind: 'toString', description: 'Proto lookup' }, outDir, 3);
    expect(res3).not.toBeNull();
    expect(resolve(res3!.path).startsWith(resolve(outDir) + sep)).toBe(true);

    // normalizeVisual sanitizes malicious kind as well
    expect(normalizeVisual({ kind: '../../../evil' }).kind).toBe('unknown');
  });

  it('MermaidGenerator handles >26 process steps with S0..S29 IDs and supports flowchart kind', async () => {
    const gen = new MermaidGenerator('flowchart');
    expect(gen.canHandle({ kind: 'flowchart' })).toBe(true);

    const steps = Array.from({ length: 30 }, (_, i) => `Step ${i + 1}`);
    const mmd = gen.buildMermaid(
      { kind: 'process', process: { steps, direction: 'LR' } },
      'process'
    );

    expect(mmd).toContain('S0["Step 1"]');
    expect(mmd).toContain('S26["Step 27"]');
    expect(mmd).toContain('S29["Step 30"]');
    // Must never generate ASCII overflow characters like [ or \ as node IDs
    expect(mmd).not.toMatch(/\s\[["]/);

    // Flowchart spec with nodes & edges
    const fcMmd = gen.buildMermaid(
      {
        kind: 'flowchart',
        flowchart: {
          direction: 'TD',
          nodes: [
            { id: 'Start', label: 'Begin', shape: 'circle' },
            { id: 'Decide', label: 'Valid?', shape: 'diamond' },
          ],
          edges: [{ from: 'Start', to: 'Decide', label: 'next' }],
        },
      },
      'flowchart'
    );
    expect(fcMmd).toContain('flowchart TD');
    expect(fcMmd).toContain('Start((Begin))');
    expect(fcMmd).toContain('Decide{Valid?}');
    expect(fcMmd).toContain('Start -->|next| Decide');

    // Routing flowchart writes file inside outputDir
    const outDir = await makeTempDir('j2s-fc-');
    const routed = await routeVisual(
      {
        kind: 'flowchart',
        description: 'Decision flow',
        visualSpec: { flowchart: { steps: ['A', 'B'] } },
      },
      outDir,
      4
    );
    expect(routed).not.toBeNull();
    expect(routed!.path).toContain('flowchart_slide4.svg');
    expect(resolve(routed!.path).startsWith(resolve(outDir) + sep)).toBe(true);
  });

  it('CircuitGenerator safely handles output paths containing quotes', async () => {
    const baseDir = await makeTempDir('j2s-circuit-');
    const quotedDir = join(baseDir, "user's_deck");

    const gen = new CircuitGenerator();
    const result = await gen.generate(
      {
        kind: 'circuit',
        description: 'RC filter',
        circuit: {
          type: 'rc_lowpass',
          components: [
            { kind: 'resistor', label: "R'1" },
            { kind: 'capacitor', label: 'C1' },
          ],
        },
      },
      quotedDir,
      1
    );

    expect(result.format).toBe('svg');
    expect(resolve(result.path).startsWith(resolve(quotedDir) + sep)).toBe(true);
    await expect(access(result.path)).resolves.toBeUndefined();
  });
});

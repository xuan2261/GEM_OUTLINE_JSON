import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, writeFile, unlink, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join, dirname } from 'path';
import { VisualCache, canonicalStringify } from '../../src/visual/cache.js';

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

describe('VisualCache', () => {
  it('produces distinct hashes for distinct nested steps, components, and rows', () => {
    const cache = new VisualCache('/tmp/unused');

    const processA = {
      kind: 'process',
      process: { steps: ['Load', 'Validate', 'Render'], direction: 'LR' },
    };
    const processB = {
      kind: 'process',
      process: { steps: ['Load', 'Transform', 'Save'], direction: 'LR' },
    };
    expect(cache.getKey(processA)).not.toBe(cache.getKey(processB));

    const circuitA = {
      kind: 'circuit',
      circuit: { type: 'rc', components: [{ kind: 'resistor', label: 'R1' }] },
    };
    const circuitB = {
      kind: 'circuit',
      circuit: { type: 'rc', components: [{ kind: 'capacitor', label: 'C1' }] },
    };
    expect(cache.getKey(circuitA)).not.toBe(cache.getKey(circuitB));

    const tableA = {
      kind: 'table',
      table: { columns: ['A', 'B'], rows: [['1', '2']] },
    };
    const tableB = {
      kind: 'table',
      table: { columns: ['A', 'B'], rows: [['1', '999']] },
    };
    expect(cache.getKey(tableA)).not.toBe(cache.getKey(tableB));
  });

  it('produces identical hashes regardless of key order at any nesting level', () => {
    const cache = new VisualCache('/tmp/unused');

    const spec1 = {
      kind: 'diagram',
      description: 'Arch',
      diagram: {
        layoutHint: 'LR',
        nodes: [{ label: 'API', id: 'n1' }],
        edges: [{ to: 'n2', from: 'n1' }],
      },
    };
    const spec2 = {
      diagram: {
        edges: [{ from: 'n1', to: 'n2' }],
        nodes: [{ id: 'n1', label: 'API' }],
        layoutHint: 'LR',
      },
      description: 'Arch',
      kind: 'diagram',
    };

    expect(canonicalStringify(spec1)).toBe(canonicalStringify(spec2));
    expect(cache.getKey(spec1)).toBe(cache.getKey(spec2));
  });

  it('persists copied files in cacheDir across fresh VisualCache instances', async () => {
    const workDir = await makeTempDir('j2s-cache-work-');
    const cacheDir = await makeTempDir('j2s-cache-store-');

    const spec = {
      kind: 'process',
      process: { steps: ['Step 1', 'Step 2'] },
    };

    const generatedFile = join(workDir, 'process_slide1.svg');
    const svgContent = '<svg><text>cached diagram</text></svg>';
    await writeFile(generatedFile, svgContent, 'utf-8');

    const cache1 = new VisualCache(cacheDir);
    const cachedPath = await cache1.put(spec, generatedFile);

    // Must be stored inside cacheDir with content-addressed key name
    expect(dirname(cachedPath)).toBe(cacheDir);
    expect(cachedPath).toContain(cache1.getKey(spec));
    expect(cachedPath.endsWith('.svg')).toBe(true);

    // Delete original file to prove cache does not depend on slide-numbered path
    await unlink(generatedFile);

    // Fresh VisualCache instance must hit the persisted file on disk
    const cache2 = new VisualCache(cacheDir);
    const hitPath = await cache2.get(spec);
    expect(hitPath).toBe(cachedPath);
    expect(await readFile(hitPath!, 'utf-8')).toBe(svgContent);
  });
});

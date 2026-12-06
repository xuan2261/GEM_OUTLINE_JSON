import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, rm, access, readdir } from 'fs/promises';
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
import { getLayout, resolveEffectiveLayout } from '../../src/slides/layouts.js';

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

  it('v6.1.0 MermaidGenerator: honors layoutHint LR, draws curved non-colliding Feedback Teal (#0F766E) arcs, wraps headers on word boundaries, and renders depth-3 trees', () => {
    const gen = new MermaidGenerator('flowchart');

    // 1. Honors layoutHint: "LR" in BOTH Mermaid syntax and vector SVG coordinates
    const feedbackSpec = {
      kind: 'diagram',
      description: 'Sơ đồ khái niệm khối logic với một đường hồi tiếp từ đầu ra về đầu vào.',
      diagram: {
        layoutHint: 'LR',
        nodes: [
          { id: '0', label: 'Đầu vào' },
          { id: '1', label: 'Cổng logic' },
          { id: '2', label: 'Đầu ra' },
        ],
        edges: [
          { from: '0', to: '1' },
          { from: '1', to: '2' },
          { from: '2', to: '1', label: 'Hồi tiếp' },
        ],
      },
    };
    const mmd = gen.buildMermaid(feedbackSpec, 'diagram');
    expect(mmd).toMatch(/^flowchart LR\b/);

    const fbSvg = gen.renderStructuredVectorSvg(feedbackSpec, 'diagram');
    expect(fbSvg).not.toBeNull();
    // Zero mid-word truncation ("...về đầu v" NEVER happens; full phrase preserved across <tspan>)
    expect(fbSvg!).toContain('<tspan');
    expect(fbSvg!).toContain('ra về đầu vào.</tspan>');
    expect(fbSvg!).not.toContain('về đầu v<');
    expect(fbSvg!).not.toContain('về đầu v…');

    // Curved cubic Bezier feedback path in Feedback Teal (#0F766E) with dedicated teal arrowhead
    expect(fbSvg!).toContain('class="feedback-edge"');
    expect(fbSvg!).toContain('stroke="#0F766E"');
    expect(fbSvg!).toContain('stroke-width="2.5"');
    expect(fbSvg!).toContain('marker-end="url(#arrow-feedback)"');
    expect(fbSvg!).toContain('Hồi tiếp');

    // Verify LR horizontal ordering: x(Đầu vào) < x(Cổng logic) < x(Đầu ra)
    const boxXs = [...fbSvg!.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="8"/g)].map(
      (m) => ({ x: parseFloat(m[1]), y: parseFloat(m[2]), h: parseFloat(m[4]) })
    );
    expect(boxXs.length).toBe(3);
    expect(boxXs[0].x).toBeLessThan(boxXs[1].x);
    expect(boxXs[1].x).toBeLessThan(boxXs[2].x);

    // Feedback Bezier control point sits strictly BELOW node boxes (zero collision with forward arrows!)
    const fbPathMatch = fbSvg!.match(/class="feedback-edge" d="M [\d.]+ ([\d.]+) C [\d.]+ ([\d.]+),/);
    expect(fbPathMatch).not.toBeNull();
    const startY = parseFloat(fbPathMatch![1]);
    const ctrlY = parseFloat(fbPathMatch![2]);
    expect(ctrlY).toBeGreaterThan(startY + 30);

    // 2. Long Vietnamese header on S10 wraps cleanly without mid-word truncation ("...Pr mức cao, CL ")
    const s10Svg = gen.renderStructuredVectorSvg(
      {
        kind: 'diagram',
        description:
          'Hình 4.1: FF, các đầu vào điều khiển, CK sườn dương, Pr mức cao, CL mức thấp, Q và Q̅.',
        diagram: {
          layoutHint: 'LR',
          nodes: [
            { id: '0', label: 'CK' },
            { id: '1', label: 'CL' },
            { id: '2', label: 'FF' },
          ],
          edges: [
            { from: '0', to: '2' },
            { from: '1', to: '2' },
          ],
        },
      },
      'diagram'
    );
    expect(s10Svg).not.toBeNull();
    expect(s10Svg!).toContain('CL mức thấp, Q và Q̅.');
    // Semantic accents: Signal Amber (#D97706) for CK, Alert Crimson (#DC2626) for CL, Teal (#0F766E) for FF
    expect(s10Svg!).toContain('#D97706');
    expect(s10Svg!).toContain('#DC2626');
    expect(s10Svg!).toContain('#0F766E');

    // 3. Full depth-3 hierarchy tree (S12) with horizontal side-by-side siblings & orthogonal connectors
    const treeSvg = gen.renderStructuredVectorSvg(
      {
        kind: 'tree',
        description: 'Cây phân loại FF theo chức năng và phương thức làm việc.',
        tree: {
          root: 'Flip-flop',
          children: [
            {
              label: 'Chức năng',
              children: [{ label: 'RS' }, { label: 'JK' }, { label: 'D' }, { label: 'T' }],
            },
            {
              label: 'Phương thức',
              children: [
                { label: 'Không đồng bộ' },
                {
                  label: 'Đồng bộ',
                  children: [{ label: 'Thường' }, { label: 'Chính-phụ' }],
                },
              ],
            },
          ],
        },
      },
      'tree'
    );
    expect(treeSvg).not.toBeNull();
    // Must NEVER flatten depth-3 children into parenthetical text!
    expect(treeSvg!).not.toContain('Đồng bộ (Thường, Chính-phụ)');
    expect(treeSvg!).toContain('Không đồng bộ');
    expect(treeSvg!).toContain('Đồng bộ');
    expect(treeSvg!).toContain('Thường');
    expect(treeSvg!).toContain('Chính-phụ');

    // Verify all 4 depths (0, 1, 2, 3) exist as separate <rect class="tree-node"> boxes
    const depth2Nodes = [...treeSvg!.matchAll(/class="tree-node" data-depth="2" x="([\d.]+)" y="([\d.]+)"/g)];
    const depth3Nodes = [...treeSvg!.matchAll(/class="tree-node" data-depth="3" x="([\d.]+)" y="([\d.]+)"/g)];
    expect(depth2Nodes.length).toBe(6); // RS, JK, D, T, Không đồng bộ, Đồng bộ
    expect(depth3Nodes.length).toBe(2); // Thường, Chính-phụ
    // Depth-2 siblings sit side-by-side on the exact same y coordinate; depth-3 sits strictly below depth-2
    const d2Y = parseFloat(depth2Nodes[0][2]);
    const d3Y = parseFloat(depth3Nodes[0][2]);
    expect(depth2Nodes.every((m) => parseFloat(m[2]) === d2Y)).toBe(true);
    expect(depth3Nodes.every((m) => parseFloat(m[2]) === d3Y)).toBe(true);
    expect(d3Y).toBeGreaterThan(d2Y + 50);
    // Depth-3 siblings sit horizontally side-by-side (different x coordinates)
    expect(parseFloat(depth3Nodes[0][1])).toBeLessThan(parseFloat(depth3Nodes[1][1]));
  });

  it('caps depth-6000 nested tree without stack overflow and keeps depth-5+ tree <= 442px in 450px viewBox', () => {
    const gen = new MermaidGenerator();

    // Build depth-6000 singly-linked chain safely iteratively
    let deepLeaf: Record<string, unknown> = { label: 'N6000', children: [] };
    for (let i = 5999; i >= 1; i--) {
      deepLeaf = { label: `N${i}`, children: [deepLeaf] };
    }
    const deepSpec = {
      kind: 'tree',
      description: 'Deep tree test',
      tree: {
        root: 'N0',
        children: [deepLeaf],
      },
    };

    const mmd = gen.buildMermaid(deepSpec, 'tree');
    expect(mmd).toContain('N8');
    expect(mmd).not.toContain('N9');
    expect(mmd).not.toContain('N6000');

    const deepSvg = gen.renderStructuredVectorSvg(deepSpec, 'tree');
    expect(deepSvg).not.toBeNull();
    const deepNodeRects = [
      ...deepSvg!.matchAll(/class="tree-node" data-depth="(\d+)" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g),
    ];
    expect(deepNodeRects.length).toBeLessThanOrEqual(64);
    expect(Math.max(...deepNodeRects.map((m) => parseInt(m[1], 10)))).toBeLessThanOrEqual(8);

    const depth5Bottoms = deepNodeRects.map((m) => parseFloat(m[3]) + parseFloat(m[5]));
    expect(Math.max(...depth5Bottoms)).toBeLessThanOrEqual(442);
  });

  it('curves skip-layer edges cleanly outside intermediate nodes and offsets parallel edge pills', () => {
    const gen = new MermaidGenerator();
    const spec = {
      kind: 'diagram',
      description: 'Skip and parallel edges',
      diagram: {
        layoutHint: 'LR',
        nodes: [
          { id: 'A', label: 'Khối A' },
          { id: 'B', label: 'Khối trung gian B' },
          { id: 'C', label: 'Khối C' },
        ],
        edges: [
          { from: 'A', to: 'B', label: 'Nhánh 1' },
          { from: 'A', to: 'B', label: 'Nhánh 2' },
          { from: 'B', to: 'C', label: 'Tiếp nối' },
          { from: 'A', to: 'C', label: 'Nhảy tầng AC' },
        ],
      },
    };

    const svg = gen.renderStructuredVectorSvg(spec, 'diagram');
    expect(svg).not.toBeNull();
    expect(svg!).toContain('class="skip-edge"');
    expect(svg!).toContain('class="parallel-edge"');

    // Parallel edge pills (Nhánh 1 vs Nhánh 2) must sit at distinct vertical y positions
    const pillMatches = [
      ...svg!.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="20" rx="10"/g),
    ];
    expect(pillMatches.length).toBeGreaterThanOrEqual(4);
    const pillYs = pillMatches.map((m) => parseFloat(m[2]));
    expect(Math.max(...pillYs) - Math.min(...pillYs)).toBeGreaterThanOrEqual(18);

    // Skip edge curve control point must sit outside intermediate node B's vertical interior
    const skipPath = svg!.match(/class="skip-edge" d="M [\d.]+ ([\d.]+) C [\d.]+ ([\d.]+), [\d.]+ ([\d.]+), [\d.]+ ([\d.]+)"/);
    expect(skipPath).not.toBeNull();
    const ctrlY = parseFloat(skipPath![2]);
    const bRects = [...svg!.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" rx="8"/g)];
    expect(bRects.length).toBe(3);
    const midBoxY = parseFloat(bRects[1][1]);
    const midBoxBottom = midBoxY + parseFloat(bRects[1][2]);
    expect(ctrlY < midBoxY || ctrlY > midBoxBottom).toBe(true);
  });

  it('scales timeline pill width dynamically inside colW for 6-event timelines', () => {
    const gen = new MermaidGenerator();
    const spec = {
      kind: 'timeline',
      description: '6-stage timeline',
      timeline: {
        events: [
          { period: 'Giai đoạn 01 - Khởi tạo', items: ['Bước A'] },
          { period: 'Giai đoạn 02 - Phân tích', items: ['Bước B'] },
          { period: 'Giai đoạn 03 - Thiết kế', items: ['Bước C'] },
          { period: 'Giai đoạn 04 - Lắp mạch', items: ['Bước D'] },
          { period: 'Giai đoạn 05 - Đo kiểm', items: ['Bước E'] },
          { period: 'Giai đoạn 06 - Tối ưu', items: ['Bước F'] },
        ],
      },
    };

    const svg = gen.renderStructuredVectorSvg(spec, 'timeline');
    expect(svg).not.toBeNull();
    const pills = [
      ...svg!.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="30" rx="15"/g),
    ].map((m) => ({ x: parseFloat(m[1]), w: parseFloat(m[2]) }));
    expect(pills.length).toBe(6);

    for (let i = 0; i < pills.length; i++) {
      expect(pills[i].x).toBeGreaterThanOrEqual(20);
      expect(pills[i].x + pills[i].w).toBeLessThanOrEqual(780);
      if (i > 0) {
        expect(pills[i - 1].x + pills[i - 1].w).toBeLessThan(pills[i].x);
      }
    }
  });

  it('tracks topological isRoot before RL/BT reversal and cleans up temp Mermaid config files', async () => {
    const gen = new MermaidGenerator();
    const rlDiagram = {
      layoutHint: 'RL',
      nodes: [
        { id: 'origin', label: 'Khối nguồn' },
        { id: 'mid', label: 'Khối giữa' },
        { id: 'sink', label: 'Khối đích' },
      ],
      edges: [
        { from: 'origin', to: 'mid' },
        { from: 'mid', to: 'sink' },
      ],
    };
    const rlSpec = {
      kind: 'diagram',
      description: 'RL Root Test',
      diagram: rlDiagram,
    };

    const svg = gen.renderStructuredVectorSvg(rlSpec, 'diagram');
    expect(svg).not.toBeNull();
    const nodeRects = [
      ...svg!.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="[\d.]+" height="[\d.]+" rx="8" fill="([^"]+)" stroke="([^"]+)"/g),
    ].map((m) => ({ x: parseFloat(m[1]), fill: m[2], stroke: m[3] }));
    expect(nodeRects.length).toBe(3);

    // In RL layout, topological root 'origin' sits on the rightmost x and carries root styling
    nodeRects.sort((a, b) => a.x - b.x);
    expect(nodeRects[2].fill).toBe('#EDF3F7');
    expect(nodeRects[2].stroke).toBe('#2E5266');
    expect(nodeRects[0].fill).toBe('#F1F6F9');

    // generate() must leave no temporary .mmd or _mermaid_config.json behind
    const workDir = await makeTempDir('j2s-mermaid-clean-');
    const res = await gen.generate(
      { kind: 'diagram', description: 'RL Root Test', visualSpec: { diagram: rlDiagram } },
      workDir,
      2
    );
    expect(res.format).toBe('svg');
    const files = await readdir(workDir);
    expect(files.some((f) => f.includes('.mmd') || f.includes('mermaid_config'))).toBe(false);
  });

  it('normalizes whitespace and case in getLayout() and resolveEffectiveLayout()', () => {
    expect(getLayout(' TITLE ')).toEqual(getLayout('title'));
    expect(getLayout(' Comparison ')).toEqual(getLayout('comparison'));
    const heroLayout = resolveEffectiveLayout(' TITLE ', true);
    expect(heroLayout.archetype).toBe('hero-cover');
    expect(heroLayout.visual.w).toBeGreaterThan(0);
    expect(resolveEffectiveLayout(' COMPARISON ', true).archetype).toBe('comparison-split');
  });

  it('skips router generation when valid visual.svg or valid visual.imageFile is present, while blocking symlink/traversal escapes', async () => {
    const { writeFile, mkdir, symlink } = await import('fs/promises');
    const {
      MAX_INLINE_SVG_BYTES,
      validateInlineSvgStructure,
      loadValidatedImageFile,
    } = await import('../../src/slides/media-utils.js');
    const { batchRouteVisuals } = await import('../../src/visual/router.js');

    const baseDir = await makeTempDir('j2s-media-base-');
    const outDir = await makeTempDir('j2s-router-out-');
    const outsideDir = await makeTempDir('j2s-media-out-');
    await mkdir(join(baseDir, 'assets'), { recursive: true });

    // Valid 1x1 PNG
    const validPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    await writeFile(join(baseDir, 'assets', 'wave.png'), validPng);
    await writeFile(join(outsideDir, 'secret.png'), validPng);

    let symlinkCreated = false;
    try {
      await symlink(join(outsideDir, 'secret.png'), join(baseDir, 'assets', 'link.png'));
      symlinkCreated = true;
    } catch {
      symlinkCreated = false;
    }

    expect(
      validateInlineSvgStructure('<svg viewBox="0 0 200 100"><rect width="10" height="10"/></svg>').ok
    ).toBe(true);
    expect(validateInlineSvgStructure('<svg><rect width="10" height="10"/></svg>').ok).toBe(false);
    expect(
      validateInlineSvgStructure(
        `<svg viewBox="0 0 10 10">${'a'.repeat(MAX_INLINE_SVG_BYTES + 10)}</svg>`
      ).ok
    ).toBe(false);

    expect((await loadValidatedImageFile('assets/wave.png', baseDir)).ok).toBe(true);
    expect((await loadValidatedImageFile('../secret.png', baseDir)).ok).toBe(false);
    expect((await loadValidatedImageFile('/etc/passwd.png', baseDir)).ok).toBe(false);
    expect((await loadValidatedImageFile('file:///tmp/a.png', baseDir)).ok).toBe(false);
    if (symlinkCreated) {
      expect((await loadValidatedImageFile('assets/link.png', baseDir)).ok).toBe(false);
    }

    // Router skips slides with valid svg or valid imageFile, but generates fallback for unsafe imageFile
    const routed = await batchRouteVisuals(
      {
        slides: [
          {
            slideNumber: 1,
            title: 'Inline SVG',
            type: 'mechanism',
            visual: {
              kind: 'circuit',
              description: 'RC circuit',
              svg: '<svg viewBox="0 0 400 200"><path d="M0 100 L400 100"/></svg>',
            } as never,
          },
          {
            slideNumber: 2,
            title: 'Relative PNG',
            type: 'concept',
            visual: {
              kind: 'diagram',
              description: 'Waveform PNG',
              imageFile: 'assets/wave.png',
            } as never,
          },
          {
            slideNumber: 3,
            title: 'Unsafe Traversal Falls Back to Generator',
            type: 'concept',
            visual: {
              kind: 'diagram',
              description: 'Fallback diagram',
              imageFile: '../secret.png',
              visualSpec: { diagram: { nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'b' }] } },
            } as never,
          },
        ],
      },
      outDir,
      { baseDir }
    );

    expect(routed.has(1)).toBe(false);
    expect(routed.has(2)).toBe(false);
    expect(routed.has(3)).toBe(true);

    // Also routeVisual directly obeys skip priority
    const directSkip = await routeVisual(
      {
        kind: 'circuit',
        description: 'Inline',
        svg: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="20"/></svg>',
      } as never,
      outDir,
      9,
      undefined,
      { baseDir }
    );
    expect(directSkip).toBeNull();
  });

  it('v6.2.1: wraps Vietnamese tree leaf labels like "JK-FF (Khử bất định)" without truncation, blocks <use> DAGs, and enforces valid JPEG SOF & 8192px/25MP image bounds', async () => {
    const { writeFile, mkdir } = await import('fs/promises');
    const {
      MAX_IMAGE_DIMENSION,
      MAX_IMAGE_PIXELS,
      validateInlineSvgStructure,
      loadValidatedImageFile,
      isValidImageFile,
    } = await import('../../src/slides/media-utils.js');

    // 1. Tree leaf label allowance (~26-28 chars / multi-line wrap) keeps "JK-FF (Khử bất định)" intact
    const gen = new MermaidGenerator();
    const ffTreeSvg = gen.renderStructuredVectorSvg(
      {
        kind: 'tree',
        description: 'Phân loại Flip-Flop theo chức năng và đồng bộ',
        tree: {
          root: 'Các họ Flip-Flop',
          children: [
            {
              label: 'Theo chức năng',
              children: [
                { label: 'RS-FF (Đặt/Xóa cơ bản)' },
                { label: 'JK-FF (Khử bất định)' },
                { label: 'D-FF (Lưu trễ dữ liệu)' },
                { label: 'T-FF (Đếm lật trạng thái)' },
              ],
            },
            {
              label: 'Theo điều khiển xung',
              children: [
                { label: 'Không đồng bộ' },
                { label: 'Đồng bộ sườn xung' },
              ],
            },
          ],
        },
      },
      'tree'
    );
    expect(ffTreeSvg).not.toBeNull();
    // Reconstruct joined text inside each <text> element to verify zero ellipsis truncation on "JK-FF (Khử bất định)"
    const renderedTextNodes = [...ffTreeSvg!.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    );
    expect(renderedTextNodes).toContain('JK-FF (Khử bất định)');
    expect(renderedTextNodes).toContain('RS-FF (Đặt/Xóa cơ bản)');
    expect(renderedTextNodes).toContain('D-FF (Lưu trễ dữ liệu)');
    expect(renderedTextNodes).toContain('T-FF (Đếm lật trạng thái)');

    // 2. validateInlineSvgStructure supports comma/signed/scientific viewBox & blocks <use> DAG amplification
    expect(
      validateInlineSvgStructure(
        '<svg data-expr="a > b" viewBox="-10, -20, +4e2, 2.5e2"><rect width="10" height="10"/></svg>'
      ).ok
    ).toBe(true);
    expect(
      validateInlineSvgStructure(
        '<svg viewBox="0 0 100 100"><defs><g id="a"><use href="#b"/></g></defs><use href="#a"/></svg>'
      ).ok
    ).toBe(false);
    expect(
      validateInlineSvgStructure(
        '<svg viewBox="0 0 100 100"><symbol id="s"><use xlink:href="#b"/></symbol><use xlink:href="#s"/></svg>'
      ).ok
    ).toBe(false);

    // 3. Corrupt 4-byte JPEG rejected + PNG/JPEG dimension & pixel caps (8192px, 25MP) enforced
    expect(MAX_IMAGE_DIMENSION).toBe(8192);
    expect(MAX_IMAGE_PIXELS).toBe(25_000_000);

    const imgDir = await makeTempDir('j2s-img-bounds-');
    await mkdir(join(imgDir, 'img'), { recursive: true });

    // Helper to build minimal header-valid JPEG with given SOF0 width x height
    const makeSofJpeg = (w: number, h: number): Buffer => {
      const buf = Buffer.alloc(24);
      // SOI FF D8
      buf[0] = 0xff;
      buf[1] = 0xd8;
      // SOF0 FF C0, length = 17, precision = 8, height, width, 3 components
      buf[2] = 0xff;
      buf[3] = 0xc0;
      buf.writeUInt16BE(17, 4);
      buf[6] = 8;
      buf.writeUInt16BE(h, 7);
      buf.writeUInt16BE(w, 9);
      buf[11] = 3;
      // EOI FF D9 at end
      buf[22] = 0xff;
      buf[23] = 0xd9;
      return buf;
    };

    // Helper to build PNG header buffer with custom IHDR width x height
    const makeIhdrPng = (w: number, h: number): Buffer => {
      const buf = Buffer.alloc(33);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
      buf.writeUInt32BE(13, 8);
      buf.write('IHDR', 12, 'ascii');
      buf.writeUInt32BE(w, 16);
      buf.writeUInt32BE(h, 20);
      buf[24] = 8;
      buf[25] = 2;
      return buf;
    };

    // 4-byte corrupt JPEG (FF D8 FF D9) and EOI-before-SOF JPEG
    await writeFile(join(imgDir, 'img', 'corrupt4.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    const eoiBeforeSof = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
      makeSofJpeg(100, 100).subarray(2),
    ]);
    await writeFile(join(imgDir, 'img', 'eoi_first.jpg'), eoiBeforeSof);
    await writeFile(join(imgDir, 'img', 'valid.jpg'), makeSofJpeg(640, 480));
    await writeFile(join(imgDir, 'img', 'wide_bomb.jpg'), makeSofJpeg(8193, 100));
    await writeFile(join(imgDir, 'img', 'pixel_bomb.jpg'), makeSofJpeg(5001, 5000)); // 25,005,000 > 25MP
    await writeFile(join(imgDir, 'img', 'wide_bomb.png'), makeIhdrPng(100, 8193));
    await writeFile(join(imgDir, 'img', 'pixel_bomb.png'), makeIhdrPng(5001, 5000));
    await writeFile(join(imgDir, 'img', 'ok_max.png'), makeIhdrPng(5000, 5000)); // 25,000,000 <= 25MP

    expect((await loadValidatedImageFile('img/corrupt4.jpg', imgDir)).ok).toBe(false);
    expect(await isValidImageFile('img/corrupt4.jpg', imgDir)).toBe(false);
    expect((await loadValidatedImageFile('img/eoi_first.jpg', imgDir)).ok).toBe(false);
    expect(await isValidImageFile('img/eoi_first.jpg', imgDir)).toBe(false);

    const validJpg = await loadValidatedImageFile('img/valid.jpg', imgDir);
    expect(validJpg.ok).toBe(true);
    if (validJpg.ok) {
      expect(validJpg.image.width).toBe(640);
      expect(validJpg.image.height).toBe(480);
    }
    expect(await isValidImageFile('img/valid.jpg', imgDir)).toBe(true);

    expect((await loadValidatedImageFile('img/wide_bomb.jpg', imgDir)).ok).toBe(false);
    expect(await isValidImageFile('img/wide_bomb.jpg', imgDir)).toBe(false);
    expect((await loadValidatedImageFile('img/pixel_bomb.jpg', imgDir)).ok).toBe(false);
    expect(await isValidImageFile('img/pixel_bomb.jpg', imgDir)).toBe(false);
    expect((await loadValidatedImageFile('img/wide_bomb.png', imgDir)).ok).toBe(false);
    expect(await isValidImageFile('img/wide_bomb.png', imgDir)).toBe(false);
    expect((await loadValidatedImageFile('img/pixel_bomb.png', imgDir)).ok).toBe(false);
    expect(await isValidImageFile('img/pixel_bomb.png', imgDir)).toBe(false);

    expect((await loadValidatedImageFile('img/ok_max.png', imgDir)).ok).toBe(true);
    expect(await isValidImageFile('img/ok_max.png', imgDir)).toBe(true);
  });
});



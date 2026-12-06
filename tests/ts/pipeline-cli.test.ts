import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, writeFile, readFile, rm, access } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { mergeDecks } from '../../src/merger.js';
import { Pipeline } from '../../src/pipeline.js';
import {
  validateAll,
  CANONICAL_SLIDE_TYPES,
  LEGACY_SLIDE_TYPES,
  type SlideData,
} from '../../src/schema-validator.js';
import { LAYOUTS, SlideBuilder } from '../../src/slides/index.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(__dirname, '..', '..');
const CLI_PATH = join(REPO_ROOT, 'dist', 'cli.js');
const TEST_INPUT_PATH = join(REPO_ROOT, 'test-input.json');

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

describe('mergeDecks, layouts, Pipeline, and built CLI E2E', () => {
  it('merges multiple Stage 4A batch objects into a single sequentially numbered deck', () => {
    const batch1: SlideData = {
      slides: [
        {
          slideNumber: 1,
          title: 'Title',
          type: 'title',
          speakerNotes: 'Intro',
        },
        {
          slideNumber: 2,
          title: 'Hook',
          type: 'hook',
          speakerNotes: 'Hook notes',
          sources: ['Book Ch.1'],
        },
      ],
    };

    const batch2: SlideData = {
      slides: [
        {
          slideNumber: 1, // deliberately restarted numbering in batch 2
          title: 'Concept',
          type: 'concept',
          speakerNotes: 'Concept notes',
          sources: ['Book Ch.2'],
        },
        {
          slideNumber: 2,
          title: 'Summary',
          type: 'conclusion_guidance',
          speakerNotes: 'Closing notes',
          sources: ['Syllabus'],
        },
      ],
    };

    const merged = mergeDecks([batch1, batch2], { deckName: 'Merged Lecture' });
    expect(merged.deckName).toBe('Merged Lecture');
    expect(merged.totalSlides).toBe(4);
    expect(merged.slides.map((s) => s.slideNumber)).toEqual([1, 2, 3, 4]);
    expect(validateAll(merged, { strict: true }).valid).toBe(true);
  });

  it('has explicit layouts and renders all 25 §9 slide types + 3 legacy aliases cleanly', async () => {
    const allTypes = [...CANONICAL_SLIDE_TYPES, ...LEGACY_SLIDE_TYPES];
    for (const t of allTypes) {
      expect(LAYOUTS[t]).toBeDefined();
    }

    const deck: SlideData = {
      deckName: 'All 28 Types',
      totalSlides: allTypes.length,
      slides: allTypes.map((type, idx) => ({
        slideNumber: idx + 1,
        title: `Slide ${idx + 1}: ${type}`,
        type,
        session: 'Buổi 1',
        section: 'S1',
        bulletsOnSlide: ['Point A', '- Subpoint A1'],
        speakerNotes: `Speaker notes for ${type}`,
        sources: ['Textbook'],
      })),
    };

    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(deck);
    const buf = await builder.toBuffer();
    expect(buf.length).toBeGreaterThan(1000);
    // PPTX is a ZIP archive starting with PK\x03\x04
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  });

  it('Pipeline fails closed by default on invalid input, succeeds with lenient=true, and puts visuals beside outputPath', async () => {
    const inputDir = await makeTempDir('j2s-pipe-in-');
    const outputDir = await makeTempDir('j2s-pipe-out-');

    const invalidFile = join(inputDir, 'invalid.json');
    await writeFile(
      invalidFile,
      JSON.stringify({
        deckName: 'Broken Deck',
        totalSlides: 99, // mismatch!
        slides: [{ slideNumber: 1, title: 'Only One', type: 'concept' }],
      }),
      'utf-8'
    );

    const outFail = join(outputDir, 'fail.pptx');
    const strictDefaultPipeline = new Pipeline({ skipVisuals: true });
    const failRes = await strictDefaultPipeline.run(invalidFile, outFail);
    expect(failRes.success).toBe(false);
    expect(failRes.errors && failRes.errors.length).toBeGreaterThan(0);
    await expect(access(outFail)).rejects.toThrow();

    // Lenient mode succeeds and writes output
    const outLenient = join(outputDir, 'lenient.pptx');
    const lenientPipeline = new Pipeline({ skipVisuals: true, lenient: true });
    const lenientRes = await lenientPipeline.run(invalidFile, outLenient);
    expect(lenientRes.success).toBe(true);
    await expect(access(outLenient)).resolves.toBeUndefined();

    // Valid batch with visual writes visuals/ next to outputPath, NOT inputDir
    const batchFile = join(inputDir, 'batch.json');
    await writeFile(
      batchFile,
      JSON.stringify({
        slides: [
          {
            slideNumber: 1,
            title: 'Flowchart Slide',
            type: 'workflow',
            visual: {
              kind: 'flowchart',
              description: 'Workflow steps',
              altText: 'Flowchart of steps',
              visualSpec: { flowchart: { steps: ['Start', 'End'] } },
            },
            speakerNotes: 'Explain workflow',
            sources: ['Spec'],
          },
        ],
      }),
      'utf-8'
    );

    const outBatch = join(outputDir, 'batch.pptx');
    const batchPipeline = new Pipeline({ strict: true });
    const batchRes = await batchPipeline.run(batchFile, outBatch);
    expect(batchRes.success).toBe(true);
    expect(batchRes.slides).toBe(1);
    expect(batchRes.visuals).toBe(1);
    await expect(access(join(outputDir, 'visuals', 'flowchart_slide1.svg'))).resolves.toBeUndefined();
    await expect(access(join(inputDir, 'visuals'))).rejects.toThrow();
  });

  it('E2E CLI smoke test: validate, convert, fail-closed, and merge using built dist/cli.js', async () => {
    const workDir = await makeTempDir('j2s-cli-e2e-');

    // 1. validate test-input.json succeeds in default mode
    const valOk = await execFileAsync(process.execPath, [CLI_PATH, 'validate', TEST_INPUT_PATH]);
    expect(valOk.stdout).toContain('Valid JSON');

    // 2. validate test-input.json --strict fails (missing sources & altText) with exit 1
    let strictFailed = false;
    try {
      await execFileAsync(process.execPath, [CLI_PATH, 'validate', TEST_INPUT_PATH, '--strict']);
    } catch (err: unknown) {
      strictFailed = true;
      const e = err as { code?: number; stderr?: string };
      expect(e.code).toBe(1);
      expect(e.stderr).toContain('Errors');
    }
    expect(strictFailed).toBe(true);

    // 3. convert test-input.json --skip-visuals -o <tmp>/smoke.pptx succeeds
    const smokePptx = join(workDir, 'smoke.pptx');
    const convOk = await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      TEST_INPUT_PATH,
      '--skip-visuals',
      '-o',
      smokePptx,
    ]);
    expect(convOk.stdout).toContain('1 file(s) converted successfully');
    const pptxBytes = await readFile(smokePptx);
    expect(pptxBytes.length).toBeGreaterThan(1000);
    expect(pptxBytes[0]).toBe(0x50);
    expect(pptxBytes[1]).toBe(0x4b);

    // 4. convert invalid JSON fails closed with exit 1
    const badJson = join(workDir, 'bad.json');
    await writeFile(
      badJson,
      JSON.stringify({ slides: [{ slideNumber: 1, title: 'Bad', type: 'not_a_type' }] }),
      'utf-8'
    );
    const badOut = join(workDir, 'bad.pptx');
    let convFailed = false;
    try {
      await execFileAsync(process.execPath, [
        CLI_PATH,
        'convert',
        badJson,
        '--skip-visuals',
        '-o',
        badOut,
      ]);
    } catch (err: unknown) {
      convFailed = true;
      const e = err as { code?: number; stderr?: string };
      expect(e.code).toBe(1);
      expect(e.stderr).toContain('failed');
    }
    expect(convFailed).toBe(true);
    await expect(access(badOut)).rejects.toThrow();

    // 5. merge CLI subcommand merges two Stage 4A batch files
    const b1 = join(workDir, 'b1.json');
    const b2 = join(workDir, 'b2.json');
    const mergedOut = join(workDir, 'merged.json');

    await writeFile(
      b1,
      JSON.stringify({
        slides: [{ slideNumber: 1, title: 'Intro', type: 'title', speakerNotes: 'Hi' }],
      }),
      'utf-8'
    );
    await writeFile(
      b2,
      JSON.stringify({
        slides: [
          {
            slideNumber: 2,
            title: 'Concept',
            type: 'concept',
            speakerNotes: 'Explain',
            sources: ['Ref 1'],
          },
        ],
      }),
      'utf-8'
    );

    const mergeRes = await execFileAsync(process.execPath, [
      CLI_PATH,
      'merge',
      b1,
      b2,
      '-o',
      mergedOut,
      '--name',
      'CLI Merged Deck',
      '--strict',
    ]);
    expect(mergeRes.stdout).toContain('Merged 2 file(s) into 2 slides');

    const mergedData = JSON.parse(await readFile(mergedOut, 'utf-8')) as SlideData;
    expect(mergedData.deckName).toBe('CLI Merged Deck');
    expect(mergedData.totalSlides).toBe(2);
    expect(mergedData.slides.map((s) => s.slideNumber)).toEqual([1, 2]);
  });

  it('converts v6.2.0 deck with explicit layout, waveform visual.svg, and relative visual.imageFile across both formats', async () => {
    const { mkdir } = await import('fs/promises');
    const workDir = await makeTempDir('j2s-v620-e2e-');
    await mkdir(join(workDir, 'figures'), { recursive: true });

    const validPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAAAe+0t9AAAAFElEQVR42mP8z8BQz0AEYBxVSF8ABwYBA/9G92wAAAAASUVORK5CYII=',
      'base64'
    );
    await writeFile(join(workDir, 'figures', 'scope.png'), validPng);

    const waveformSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320">',
      '<rect width="800" height="320" fill="#F8FAFC"/>',
      '<polyline points="40,220 140,220 140,90 320,90 320,220 500,220 500,90 680,90 680,220 760,220" fill="none" stroke="#0F766E" stroke-width="4"/>',
      '<text x="400" y="280" text-anchor="middle" font-size="20" fill="#1E293B">Square Clock Waveform</text>',
      '</svg>',
    ].join('');

    const inputPath = join(workDir, 'v620_deck.json');
    const outBase = join(workDir, 'out', 'deck');
    await writeFile(
      inputPath,
      JSON.stringify({
        deckName: 'Digital Waveforms v6.2.0',
        totalSlides: 2,
        slides: [
          {
            slideNumber: 1,
            title: 'Clock Signal Waveform',
            type: 'content',
            layout: 'visual-dominant',
            bulletsOnSlide: ['Chu kỳ xung vuông $T = t_H + t_L$'],
            sources: ['Digital Electronics Lab'],
            speakerNotes: 'Observe rising and falling clock edges on the oscilloscope trace.',
            visual: {
              kind: 'circuit',
              description: 'Square clock waveform',
              altText: 'Square wave clock trace',
              svg: waveformSvg,
            },
          },
          {
            slideNumber: 2,
            title: 'Oscilloscope Capture',
            type: 'content',
            layout: 'content-split',
            bulletsOnSlide: ['Dạng sóng đo trực tiếp từ kênh CH1'],
            sources: ['Lab Capture'],
            speakerNotes: 'Notice the measured voltage peak from CH1.',
            visual: {
              kind: 'image',
              description: 'CH1 scope screenshot',
              altText: 'Measured CH1 PNG',
              imageFile: 'figures/scope.png',
            },
          },
        ],
      }),
      'utf-8'
    );

    const cliRes = await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      inputPath,
      '-f',
      'both',
      '-o',
      outBase,
    ]);
    expect(cliRes.stdout).toContain('0 visuals');

    const pptxBuf = await readFile(`${outBase}.pptx`);
    const htmlStr = await readFile(`${outBase}.html`, 'utf-8');

    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(pptxBuf);
    const mediaEntries = Object.keys(zip.files).filter(
      (k) => k.startsWith('ppt/media/') && !zip.files[k].dir
    );
    expect(mediaEntries.length).toBeGreaterThanOrEqual(2);
    for (const entry of mediaEntries) {
      const bytes = await zip.file(entry)!.async('nodebuffer');
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    }

    const s1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    const s2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string');
    expect(s1Xml).toContain('Square wave clock trace');
    expect(s2Xml).toContain('Measured CH1 PNG');

    expect(htmlStr).toContain('data-layout-archetype="visual-dominant"');
    expect(htmlStr).toContain('data-layout-archetype="content-split"');
    expect(htmlStr).toContain('class="visual-svg-img" src="data:image/svg+xml;base64,');
    expect(htmlStr).toContain('class="visual-img" src="data:image/png;base64,');
  });

  it('v6.2.1 E2E: converts omit-xmlns comma-viewBox visual.svg and rejects 4-byte corrupt JPEG in favor of fallback across PPTX & HTML', async () => {
    const { mkdir } = await import('fs/promises');
    const workDir = await makeTempDir('j2s-v621-cli-');
    await mkdir(join(workDir, 'assets'), { recursive: true });

    // 4-byte corrupt JPEG must NOT be accepted as a valid imageFile
    await writeFile(join(workDir, 'assets', 'corrupt.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));

    const noXmlnsCommaSvg =
      '<svg viewbox="0, 0, 800, 500"><rect width="100" height="100" fill="#2E5266"/></svg>';

    const inputPath = join(workDir, 'v621_deck.json');
    const outBase = join(workDir, 'out', 'v621');
    await writeFile(
      inputPath,
      JSON.stringify({
        deckName: 'v6.2.1 E2E Verification',
        totalSlides: 2,
        slides: [
          {
            slideNumber: 1,
            title: 'Omit xmlns SVG',
            type: 'concept',
            layout: 'visual-dominant',
            bulletsOnSlide: ['SVG không khai báo xmlns vẫn hiển thị chuẩn'],
            sources: ['Spec v6.2.1'],
            speakerNotes: 'Verify xmlns injection on base64 SVG.',
            visual: {
              kind: 'diagram',
              description: 'Rect figure',
              altText: 'Normalized SVG figure',
              svg: noXmlnsCommaSvg,
            },
          },
          {
            slideNumber: 2,
            title: 'Corrupt 4-Byte JPEG Rejected',
            type: 'concept',
            bulletsOnSlide: ['File JPEG 4 byte hỏng phải bị từ chối và chuyển về sơ đồ dự phòng'],
            sources: ['Spec v6.2.1'],
            speakerNotes: 'Verify corrupt 4-byte JPEG falls back to structured diagram.',
            visual: {
              kind: 'diagram',
              description: 'Fallback diagram',
              altText: 'Fallback diagram alt',
              imageFile: 'assets/corrupt.jpg',
              visualSpec: {
                diagram: {
                  nodes: [
                    { id: 'A', label: 'Đầu vào' },
                    { id: 'B', label: 'Đầu ra' },
                  ],
                  edges: [{ from: 'A', to: 'B' }],
                },
              },
            },
          },
        ],
      }),
      'utf-8'
    );

    const cliRes = await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      inputPath,
      '-f',
      'both',
      '-o',
      outBase,
    ]);
    // Slide 1 skipped router (valid visual.svg), Slide 2 routed to structured diagram because corrupt.jpg was rejected!
    expect(cliRes.stdout).toContain('1 visuals');

    const htmlStr = await readFile(`${outBase}.html`, 'utf-8');
    expect(htmlStr).not.toContain('data:image/jpeg;base64,');
    const svgMatches = [...htmlStr.matchAll(/src="data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"/g)];
    expect(svgMatches.length).toBe(2);
    const decodedSlide1Svg = Buffer.from(svgMatches[0][1], 'base64').toString('utf-8');
    expect(decodedSlide1Svg.startsWith('<svg ')).toBe(true);
    expect(decodedSlide1Svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(decodedSlide1Svg).toContain('viewBox="0, 0, 800, 500"');
  });
});


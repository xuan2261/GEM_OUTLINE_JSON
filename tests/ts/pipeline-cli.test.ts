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
});

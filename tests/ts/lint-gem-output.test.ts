import { describe, it, expect, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmod, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error ESM script module without companion .d.ts
import {
  checkVisualImageFile,
  checkVisualSvg,
  countWords,
  findNotesMetaTalk,
  findSlideMetaTalk,
  hasMiniCheck,
  hasNonEmptyCalloutBox,
  hasPopulatedVisualSpec,
  isCheckpointSlide,
  isTechnicalFigureCandidate,
  isUndrawnTechnicalFigure,
  isWorkedExampleSlide,
  lintDeck,
  parseJsonDeck,
  parseMarkdownPrompts,
  slideMinutes,
  tokenJaccard,
  tokenSet,
  LEVEL1_SLIDE_TYPES,
  LEVEL_1_TYPES,
  MAX_JSON_DEPTH,
  VISUAL_HEAVY_SLIDE_TYPES,
} from '../../scripts/lint-gem-output.mjs';

const REPO_ROOT = resolve(__dirname, '..', '..');
const LINTER_SCRIPT = join(REPO_ROOT, 'scripts', 'lint-gem-output.mjs');

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makePngHeader(width: number, height: number): Buffer {
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width >>> 0, 16);
  buf.writeUInt32BE(height >>> 0, 20);
  buf[24] = 8; // bit depth
  buf[25] = 6; // RGBA
  return buf;
}

function makeJpegHeader(width: number, height: number): Buffer {
  const buf = Buffer.alloc(41);
  // SOI + JFIF APP0 (16 bytes)
  Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
    0x01, 0x00, 0x01, 0x00, 0x00,
  ]).copy(buf, 0);
  // SOF0 marker (17-byte segment)
  buf[20] = 0xff;
  buf[21] = 0xc0;
  buf.writeUInt16BE(17, 22);
  buf[24] = 8;
  buf.writeUInt16BE(height & 0xffff, 25);
  buf.writeUInt16BE(width & 0xffff, 27);
  buf[29] = 3;
  // EOI
  buf[39] = 0xff;
  buf[40] = 0xd9;
  return buf;
}

const VALID_SPEAKER_NOTES =
  'Xin chào các em sinh viên trong tiết học hôm nay chúng ta cùng phân tích chi tiết cơ chế hoạt động và các nguyên lý nền tảng quan trọng nhất của chủ đề bài giảng này. ' +
  'Trước hết hãy quan sát sơ đồ khối ở bên phải để nhận diện rõ luồng tín hiệu đi qua từng khối chức năng chính cũng như mối quan hệ phụ thuộc giữa các tham số kỹ thuật. ' +
  'Khi nắm vững quy trình này các em sẽ dễ dàng áp dụng vào bài tập thực hành và tránh được những sai sót thường gặp trong quá trình thiết kế hệ thống thực tế.';

function makeValidSlide(slideNumber: number, session: string) {
  const visualPercent = slideNumber % 2 === 0 ? 60 : 50;
  const calloutField =
    slideNumber % 3 === 1
      ? {
          definitionBox: {
            label: 'ĐỊNH NGHĨA CHUẨN',
            text: `Khái niệm cốt lõi chuẩn hóa cho nội dung bài giảng số ${slideNumber}.`,
          },
        }
      : slideNumber % 3 === 2
        ? {
            rememberBox: {
              label: 'GHI NHỚ',
              items: [
                `Kiểm chứng luồng tín hiệu đầu vào và đầu ra ở bước ${slideNumber}.`,
              ],
            },
          }
        : {};

  return {
    slideNumber,
    title: `Khái niệm cốt lõi số ${slideNumber}`,
    type: 'concept',
    session,
    section: 'S1',
    coveredKUs: [`KU-${String(slideNumber).padStart(2, '0')}`],
    bulletsOnSlide: [
      'Định nghĩa chuẩn hóa các thành phần cơ bản trong hệ thống bài giảng học thuật.',
      'Phân tích mối liên hệ trực tiếp giữa tín hiệu đầu vào và đáp ứng đầu ra.',
      'So sánh ưu nhược điểm của từng cấu trúc phần cứng trong điều kiện hoạt động chuẩn.',
      'Tổng hợp các bước kiểm chứng thông số kỹ thuật trước khi triển khai thực tế.',
    ],
    ...calloutField,
    visual: {
      kind: 'diagram',
      mode: 'reconstruct',
      altText: `Sơ đồ khối minh họa cơ chế hoạt động của khối chức năng số ${slideNumber}.`,
      description: `Sơ đồ khối 3 bước minh họa luồng xử lý bài ${slideNumber}.`,
      renderDescription: `DIAGRAM TYPE: block diagram (LR). NODES: IN -> PROC_${slideNumber} -> OUT. STYLE: academic blue #2E5266.`,
      caption: `Hình 1.${slideNumber}: Luồng xử lý tín hiệu khối chức năng số ${slideNumber}.`,
      layoutIntent: {
        twoColumn: true,
        visualPercent,
        captionPosition: 'below_visual',
      },
      visualSpec: {
        diagram: {
          nodes: [
            { id: 'IN', label: 'Đầu vào' },
            { id: 'PROC', label: `Khối xử lý ${slideNumber}` },
            { id: 'OUT', label: 'Đầu ra' },
          ],
          edges: [
            { from: 'IN', to: 'PROC' },
            { from: 'PROC', to: 'OUT' },
          ],
        },
      },
    },
    style: {
      layout: {
        marginPx: 30,
      },
    },
    speakerNotes: VALID_SPEAKER_NOTES,
    sources: [`Giáo trình Chương 1, Mục 1.${slideNumber}`],
  };
}

function buildParsedDeck(slideCount: number, session = 'Buổi 1') {
  const midIdx = Math.floor(slideCount / 2);
  const slides = Array.from({ length: slideCount }, (_, idx) => {
    const s = makeValidSlide(idx + 1, session) as Record<string, unknown>;
    if (slideCount >= 3 && idx === 1) {
      s.type = 'example';
      s.title = 'Ví dụ minh họa tính toán số 2';
    }
    if (slideCount >= 3 && idx === midIdx) {
      s.type = 'quiz';
      s.title = `Kiểm tra nhanh số ${idx + 1}`;
      s.miniCheck = {
        question: 'Kiểm chứng trạng thái đầu ra ở giữa buổi học?',
        answer: 'Đầu ra thay đổi đúng theo bảng chân lý.',
      };
    }
    return s;
  });
  return {
    formatLabel: 'JSON (Full deck)',
    isFullDeck: true,
    totalSlidesDeclared: slideCount,
    deckName: `test-deck-${slideCount}`,
    slides,
  };
}

function runLinterCliJson(args: string[]) {
  const stdout = execFileSync('node', [LINTER_SCRIPT, ...args, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf-8',
  });
  return JSON.parse(stdout);
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('lint-gem-output Metric #13 (session-slide-cap)', () => {
  it('passes a 45-min session with 12 slides (Buổi 1)', () => {
    const report = lintDeck(buildParsedDeck(12, 'Buổi 1'));
    expect(report.version).toBe('v6.2.1 (45-min default)');
    expect(report.sessionMinutes).toBe(45);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.metrics.sessionSlideCap).toEqual({
      label: 'Session slide cap (≤15; cap ≤18)',
      passed: 1,
      total: 1,
      percent: 100,
      status: 'PASS',
    });
  });

  it('warns on a 45-min session with 16 slides (>15 and <=18)', () => {
    const report = lintDeck(buildParsedDeck(16, 'Buổi 1'));
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(1);
    expect(report.warnings[0].rule).toBe('session-slide-cap');
    expect(report.warnings[0].message).toContain('Buổi 1');
    expect(report.metrics.sessionSlideCap.status).toBe('WARN');
    expect(report.metrics.sessionSlideCap.passed).toBe(0);
    expect(report.metrics.sessionSlideCap.total).toBe(1);
  });

  it('fails with error on a 45-min session with 19 slides (>18 hard cap)', () => {
    const report = lintDeck(buildParsedDeck(19, 'Buổi 1'));
    expect(report.errorCount).toBe(1);
    expect(report.warningCount).toBe(0);
    expect(report.errors[0].rule).toBe('session-slide-cap');
    expect(report.errors[0].message).toContain('19 slides');
    expect(report.metrics.sessionSlideCap.status).toBe('FAIL');
    expect(report.metrics.sessionSlideCap.passed).toBe(0);
    expect(report.metrics.sessionSlideCap.total).toBe(1);
  });

  it('passes a 19-slide session when --session-minutes 90 is explicitly passed', async () => {
    const dir = await makeTempDir('lint-session-90-');
    const deckPath = join(dir, 'deck19.json');
    const deck = {
      deckName: 'session-90-deck',
      totalSlides: 19,
      slides: buildParsedDeck(19, 'Buổi 1').slides,
    };
    await writeFile(deckPath, JSON.stringify(deck, null, 2), 'utf-8');

    const report = runLinterCliJson([deckPath, '--session-minutes', '90', '--strict']);
    expect(report.passed).toBe(true);
    expect(report.sessionMinutes).toBe(90);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.metrics.sessionSlideCap).toEqual({
      label: 'Session slide cap (≤30; cap ≤35)',
      passed: 1,
      total: 1,
      percent: 100,
      status: 'PASS',
    });
  });

  it('passes golden fixtures (ky_thuat_xung_mini and merged batch1+batch2) under --strict with 0 errors and 0 warnings', async () => {
    const miniPath = join(REPO_ROOT, 'evals', 'golden', 'ky_thuat_xung_mini.stage4a.json');
    const miniReport = runLinterCliJson([miniPath, '--strict']);
    expect(miniReport.passed).toBe(true);
    expect(miniReport.errorCount).toBe(0);
    expect(miniReport.warningCount).toBe(0);
    expect(miniReport.metrics.sessionSlideCap.status).toBe('PASS');

    const batch1 = JSON.parse(
      await readFile(
        join(REPO_ROOT, 'evals', 'golden', 'batch1_he_thong_so_dem.stage4a.json'),
        'utf-8'
      )
    );
    const batch2 = JSON.parse(
      await readFile(
        join(REPO_ROOT, 'evals', 'golden', 'batch2_he_thong_so_dem.stage4a.json'),
        'utf-8'
      )
    );

    const dir = await makeTempDir('lint-merged-golden-');
    const mergedPath = join(dir, 'merged_he_thong_so_dem.stage4a.json');
    await writeFile(
      mergedPath,
      JSON.stringify({ slides: [...batch1.slides, ...batch2.slides] }, null, 2),
      'utf-8'
    );

    const mergedReport = runLinterCliJson([mergedPath, '--strict']);
    expect(mergedReport.passed).toBe(true);
    expect(mergedReport.slideCount).toBe(9);
    expect(mergedReport.errorCount).toBe(0);
    expect(mergedReport.warningCount).toBe(0);
    expect(mergedReport.metrics.sessionSlideCap.status).toBe('PASS');
  });
});

describe('lint-gem-output v5.1.1 security & parity regressions', () => {
  it('avoids ReDoS in countWords() on 60k quote characters (< 200ms)', () => {
    const leadingQuotes = '"'.repeat(60_000) + 'a';
    const sandwichedQuotes = 'a' + '"'.repeat(60_000) + 'a';
    const onlyQuotes = '"'.repeat(60_000);

    const start = performance.now();
    expect(countWords(leadingQuotes)).toBe(1);
    expect(countWords(sandwichedQuotes)).toBe(1);
    expect(countWords(onlyQuotes)).toBe(0);

    const slide = makeValidSlide(1, 'Buổi 1');
    slide.bulletsOnSlide[0] = sandwichedQuotes;
    const report = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      slides: [slide],
    });
    const elapsedMs = performance.now() - start;

    expect(report.errorCount).toBe(0);
    expect(elapsedMs).toBeLessThan(200);
  });

  it('unifies all 13 Level 1 types so purpose and check_previous_essay with 2 bullets PASS --strict', async () => {
    expect(LEVEL_1_TYPES).toBe(LEVEL1_SLIDE_TYPES);
    expect(LEVEL1_SLIDE_TYPES.size).toBe(13);
    for (const t of [
      'title',
      'hook',
      'outcomes',
      'agenda',
      'session_divider',
      'check_previous_essay',
      'check_previous_mcq',
      'purpose',
      'section',
      'exercise',
      'quiz',
      'references',
      'appendix',
    ]) {
      expect(LEVEL1_SLIDE_TYPES.has(t)).toBe(true);
    }

    const dir = await makeTempDir('lint-level1-strict-');
    const deckPath = join(dir, 'level1.stage4a.json');
    const slides = [
      {
        ...makeValidSlide(1, 'Buổi 1'),
        type: 'purpose',
        bulletsOnSlide: [
          'Trình bày mục tiêu nhận thức trọng tâm của chương học.',
          'Kết nối bài học với bài tập thiết kế mạch thực hành.',
        ],
      },
      {
        ...makeValidSlide(2, 'Buổi 1'),
        type: 'check_previous_essay',
        bulletsOnSlide: [
          'Câu hỏi tự luận 1: Phân tích nguyên lý mạch RC tích phân.',
          'Câu hỏi tự luận 2: Giải thích ảnh hưởng hằng số thời gian τ.',
        ],
      },
      {
        ...makeValidSlide(3, 'Buổi 1'),
        type: 'check_previous_mcq',
        bulletsOnSlide: [
          'Câu hỏi trắc nghiệm nhanh kiểm tra công thức hằng số thời gian.',
        ],
      },
      {
        ...makeValidSlide(4, 'Buổi 1'),
        type: 'outcomes',
        bulletsOnSlide: [
          'LO1: Phân tích được đáp ứng quá độ của mạch xung cơ bản.',
          'LO2: Tính toán chính xác thông số linh kiện theo yêu cầu thiết kế.',
        ],
      },
      {
        ...makeValidSlide(5, 'Buổi 1'),
        type: 'references',
        bulletsOnSlide: ['Giáo trình Kỹ thuật Xung, Chương 1–2, NXB ĐHQG.'],
      },
    ];
    await writeFile(deckPath, JSON.stringify({ slides }, null, 2), 'utf-8');

    const report = runLinterCliJson([deckPath, '--strict']);
    expect(report.passed).toBe(true);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.metrics.bulletCount.label).toBe('Bullet count (2–5 visual; 3–6 text; 0–6 L1)');
    expect(report.metrics.bulletCount.status).toBe('PASS');

    // Text-led core content slide (non-academic visual.kind) with 2 bullets must still trigger a bullet-count warning
    const coreSlide = makeValidSlide(1, 'Buổi 1');
    coreSlide.visual.kind = 'text';
    coreSlide.bulletsOnSlide = ['Bullet 1 ngắn gọn.', 'Bullet 2 ngắn gọn.'];
    const coreReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      slides: [coreSlide],
    });
    expect(coreReport.warningCount).toBe(1);
    expect(coreReport.warnings[0].rule).toBe('bullet-count');
  });

  it('fails Essay -> MCQ -> Essay interleaving in the same session and passes Essay -> Essay -> MCQ', () => {
    const interleaved = [
      { ...makeValidSlide(1, 'Buổi 2'), type: 'check_previous_essay' },
      { ...makeValidSlide(2, 'Buổi 2'), type: 'check_previous_mcq' },
      { ...makeValidSlide(3, 'Buổi 2'), type: 'check_previous_essay' },
    ];
    const failReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      slides: interleaved,
    });
    expect(failReport.errorCount).toBe(1);
    expect(failReport.errors[0].rule).toBe('check-previous-order');
    expect(failReport.errors[0].slideNumber).toBe(3);
    expect(failReport.metrics.checkPrevOrder.status).toBe('FAIL');

    const ordered = [
      { ...makeValidSlide(1, 'Buổi 2'), type: 'check_previous_essay' },
      { ...makeValidSlide(2, 'Buổi 2'), type: 'check_previous_essay' },
      { ...makeValidSlide(3, 'Buổi 2'), type: 'check_previous_mcq' },
    ];
    const passReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      slides: ordered,
    });
    expect(passReport.errorCount).toBe(0);
    expect(passReport.metrics.checkPrevOrder.status).toBe('PASS');
  });

  it('parses Markdown with bold keys (- **Type:**, - **Kind:**) and header-only - **Bullets (On-slide):** with 0 fake "**" bullets', () => {
    const md = [
      '### SLIDE 01: Cơ chế hoạt động của mạch tạo xung',
      '',
      '**METADATA**',
      '- **Slide:** 01 | **Type:** concept | **Session:** Buổi 1 | **Section:** S1 | **Covered KUs:** [KU-01, KU-02]',
      '',
      '**CONTENT**',
      '- **Bullets (On-slide):**',
      '  - Định nghĩa chuẩn hóa các thành phần cơ bản trong hệ thống bài giảng học thuật.',
      '  - Phân tích mối liên hệ trực tiếp giữa tín hiệu đầu vào và đáp ứng đầu ra.',
      '  - So sánh ưu nhược điểm của từng cấu trúc mạch trong điều kiện hoạt động chuẩn.',
      '  - Tổng hợp các bước kiểm chứng thông số kỹ thuật trước khi triển khai thực tế.',
      '- **Notes elaboration:**',
      '  - Phần giải thích chi tiết dành cho giảng viên trình bày trên lớp.',
      '',
      '**VISUAL**',
      '- **Kind:** diagram',
      '- **Mode:** reconstruct',
      '- **Alt text:** Sơ đồ khối minh họa cơ chế hoạt động của mạch tạo xung cơ bản.',
      '- **Source anchor:** Giáo trình Chương 1, Hình 1.1',
      '',
      '**STYLE**',
      '- **Ratio:** 16:9 | **Safe margin:** 30px',
      '',
      '**SPEAKER NOTES**',
      VALID_SPEAKER_NOTES,
      '',
      '**SOURCES**',
      '- Giáo trình Chương 1, Mục 1.1',
      '---',
    ].join('\n');

    const parsed = parseMarkdownPrompts(md);
    expect(parsed.slides).toHaveLength(1);
    const s = parsed.slides[0];
    expect(s.type).toBe('concept');
    expect(s.session).toBe('Buổi 1');
    expect(s.section).toBe('S1');
    expect(s.coveredKUs).toEqual(['KU-01', 'KU-02']);
    expect(s.visual?.kind).toBe('diagram');
    expect(s.visual?.mode).toBe('reconstruct');
    expect(s.style?.layout?.marginPx).toBe(30);
    expect(s.bulletsOnSlide).toHaveLength(4);
    expect(s.bulletsOnSlide.some((b: string) => b.trim() === '**')).toBe(false);

    const report = lintDeck(parsed);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
  });

  it('supports fenced ```json ... ``` input in JSON mode', async () => {
    const inner = JSON.stringify({ slides: [makeValidSlide(1, 'Buổi 1')] }, null, 2);
    const fenced = '```json\n' + inner + '\n```\n';

    const parsed = parseJsonDeck(fenced);
    expect(parsed.slides).toHaveLength(1);
    expect(parsed.slides[0].type).toBe('concept');

    const dir = await makeTempDir('lint-fenced-json-');
    const fencedPath = join(dir, 'fenced.stage4a.json');
    await writeFile(fencedPath, fenced, 'utf-8');

    const report = runLinterCliJson([fencedPath, '--strict']);
    expect(report.passed).toBe(true);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
  });
});

describe('lint-gem-output v6.0.0 defaultStyle & visualSpec hardening', () => {
  it('preserves root defaultStyle and theme in parseJsonDeck and validates defaultStyle.layout.marginPx = 30 (PASS)', async () => {
    const slideNoStyle = {
      ...makeValidSlide(1, 'Buổi 1'),
      pacing: { suggestedMinutes: 2 },
    } as Record<string, unknown>;
    delete slideNoStyle.style;

    const raw = JSON.stringify({
      deckName: 'DefaultStyle Pass Deck',
      totalSlides: 1,
      theme: 'dark',
      defaultStyle: {
        colorPalette: { primary: '#38BDF8', background: '#0F172A' },
        layout: { ratio: '16:9', marginPx: 30 },
      },
      slides: [slideNoStyle],
    });

    const parsed = parseJsonDeck(raw);
    expect(parsed.theme).toBe('dark');
    expect(parsed.defaultStyle?.layout?.marginPx).toBe(30);

    const report = lintDeck(parsed);
    expect(report.version).toBe('v6.2.1 (45-min default)');
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.metrics.safeMargin).toEqual({
      label: 'Safe margin (marginPx = 30)',
      passed: 1,
      total: 1,
      percent: 100,
      status: 'PASS',
    });
  });

  it('fails Gate #7 when defaultStyle.layout.marginPx !== 30 even if per-slide style is omitted', () => {
    const slideNoStyle = { ...makeValidSlide(1, 'Buổi 1') } as Record<string, unknown>;
    delete slideNoStyle.style;

    const parsed = parseJsonDeck(
      JSON.stringify({
        deckName: 'Bad Margin DefaultStyle Deck',
        totalSlides: 1,
        defaultStyle: {
          layout: { marginPx: 20 },
        },
        slides: [slideNoStyle],
      })
    );

    const report = lintDeck(parsed);
    expect(report.errorCount).toBe(1);
    expect(report.errors[0].rule).toBe('safe-margin');
    expect(report.errors[0].message).toContain('defaultStyle.layout.marginPx is 20px');
    expect(report.metrics.safeMargin.status).toBe('FAIL');
    expect(report.metrics.safeMargin.passed).toBe(0);
    expect(report.metrics.safeMargin.total).toBe(1);
  });

  it('warns when a structured JSON visual has neither populated visualSpec nor mermaidExport.code, and passes when either is present', () => {
    const emptyVisualSlide = makeValidSlide(1, 'Buổi 1');
    emptyVisualSlide.visual = {
      kind: 'table',
      mode: 'reconstruct',
      altText: 'Bảng dữ liệu kiểm tra thiếu visualSpec.',
      description: 'Bảng so sánh không có dữ liệu visualSpec.',
    } as typeof emptyVisualSlide.visual;

    const warnReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [emptyVisualSlide],
    });
    expect(warnReport.errorCount).toBe(0);
    expect(warnReport.warningCount).toBe(1);
    expect(warnReport.warnings[0].rule).toBe('visual-spec');
    expect(warnReport.metrics.visualSpec.status).toBe('WARN');

    // Adding mermaidExport.code satisfies the structured visual check cleanly
    const mermaidSlide = makeValidSlide(1, 'Buổi 1');
    mermaidSlide.visual = {
      kind: 'flowchart',
      mode: 'reconstruct',
      altText: 'Lưu đồ có mã mermaidExport hợp lệ.',
      description: 'Lưu đồ 2 bước.',
      mermaidExport: { type: 'flowchart', code: 'flowchart LR\nA[Start] --> B[End]' },
    } as typeof mermaidSlide.visual;

    const okReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [mermaidSlide],
    });
    expect(okReport.errorCount).toBe(0);
    expect(okReport.warningCount).toBe(0);
    expect(okReport.metrics.visualSpec.status).toBe('PASS');
  });
});

describe('lint-gem-output v6.1.0 golden fixtures & hardening', () => {
  it('passes evals/golden/he_thong_so_dem_45m_v6.stage4a.json across all 22 gates under --strict', () => {
    const goldenV6Path = join(REPO_ROOT, 'evals', 'golden', 'he_thong_so_dem_45m_v6.stage4a.json');
    const report = runLinterCliJson([goldenV6Path, '--strict']);

    expect(report.version).toBe('v6.2.1 (45-min default)');
    expect(report.passed).toBe(true);
    expect(report.slideCount).toBe(10);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);

    const metricEntries = Object.entries(report.metrics) as Array<[string, { status: string }]>;
    expect(metricEntries).toHaveLength(22);
    const expectedNaKeys = new Set(['svgSafety', 'imageFile', 'technicalFigure']);
    for (const [key, m] of metricEntries) {
      if (expectedNaKeys.has(key)) {
        expect(m.status, `Expected metric "${key}" to be N/A`).toBe('N/A');
      } else {
        expect(m.status, `Expected metric "${key}" to be PASS`).toBe('PASS');
      }
    }
    expect(report.metrics.layoutArchetype.passed).toBe(10);
    expect(report.metrics.notesPace.passed).toBe(10);
    expect(report.metrics.teachingMoves.passed).toBe(2);

    const miniPath = join(REPO_ROOT, 'evals', 'golden', 'ky_thuat_xung_mini.stage4a.json');
    const miniReport = runLinterCliJson([miniPath, '--strict', '--session-minutes', '45']);
    expect(miniReport.passed).toBe(true);
    expect(Object.keys(miniReport.metrics)).toHaveLength(22);
    expect(miniReport.metrics.layoutArchetype).toMatchObject({ passed: 6, total: 6, status: 'PASS' });
    expect(miniReport.metrics.svgSafety).toMatchObject({ passed: 3, total: 3, status: 'PASS' });
    expect(miniReport.metrics.technicalFigure).toMatchObject({ passed: 3, total: 3, status: 'PASS' });
    expect(miniReport.metrics.notesPace).toMatchObject({ passed: 6, total: 6, status: 'PASS' });
  });

  it('fails evals/golden/invalid_sample.stage4a.json with non-zero exit code and canonical §9 legacy warning', () => {
    const invalidPath = join(REPO_ROOT, 'evals', 'golden', 'invalid_sample.stage4a.json');
    const proc = spawnSync('node', [LINTER_SCRIPT, invalidPath, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
    });

    expect(proc.status).toBe(1);
    const report = JSON.parse(proc.stdout);
    expect(report.passed).toBe(false);
    expect(report.errorCount).toBeGreaterThan(0);

    const errorRules = new Set(report.errors.map((e: { rule: string }) => e.rule));
    expect(errorRules.has('slide-type')).toBe(true);
    expect(errorRules.has('visual-kind')).toBe(true);
    expect(errorRules.has('check-previous-order')).toBe(true);
    expect(errorRules.has('safe-margin')).toBe(true);
    expect(errorRules.has('sources')).toBe(true);

    // Legacy slide type warning must NOT contain stale v4.3.0 text
    const legacyWarn = report.warnings.find(
      (w: { rule: string; message: string }) => w.rule === 'slide-type-legacy'
    );
    expect(legacyWarn).toBeDefined();
    expect(legacyWarn.message).toContain('canonical §9 type');
    expect(legacyWarn.message).not.toContain('v4.3.0');
  });

  it('detects slideNumber sequence gaps ([1, 2, 5]) on full decks while allowing non-1-based Stage 4A batches', () => {
    const gappedDeck = {
      formatLabel: 'JSON (Full deck)',
      isFullDeck: true,
      totalSlidesDeclared: 3,
      deckName: 'Gapped Deck',
      defaultStyle: null,
      theme: null,
      slides: [
        makeValidSlide(1, 'Buổi 1'),
        makeValidSlide(2, 'Buổi 1'),
        makeValidSlide(5, 'Buổi 1'),
      ],
    };

    const failReport = lintDeck(gappedDeck);
    expect(failReport.errorCount).toBe(1);
    expect(failReport.errors[0].rule).toBe('slide-number-gap');
    expect(failReport.errors[0].message).toContain('3, 4');

    // Stage 4A batch starting at slide 6 (isFullDeck = false) must NOT trigger gap error
    const batchDeck = {
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [
        makeValidSlide(6, 'Buổi 1'),
        makeValidSlide(7, 'Buổi 1'),
        makeValidSlide(8, 'Buổi 1'),
      ],
    };
    const batchReport = lintDeck(batchDeck);
    expect(batchReport.errorCount).toBe(0);
    expect(batchReport.warningCount).toBe(0);
  });

  it('flags comparison.items with 0 features and empty visualSpec sub-keys via hasPopulatedVisualSpec()', () => {
    expect(
      hasPopulatedVisualSpec({
        kind: 'comparison',
        visualSpec: {
          comparison: {
            items: [
              { name: 'Phương pháp A' },
              { name: 'Phương pháp B', features: {} },
            ],
          },
        },
      })
    ).toBe(false);

    expect(
      hasPopulatedVisualSpec({
        kind: 'comparison',
        visualSpec: {
          comparison: {
            items: [{ name: 'A', features: { 'Tốc độ': '' } }],
          },
        },
      })
    ).toBe(false);

    expect(
      hasPopulatedVisualSpec({
        kind: 'table',
        visualSpec: { table: { columns: ['A', 'B'], rows: [['', '']] } },
      })
    ).toBe(false);

    expect(
      hasPopulatedVisualSpec({
        kind: 'tree',
        visualSpec: { tree: { root: 'Gốc', children: [] } },
      })
    ).toBe(false);

    expect(
      hasPopulatedVisualSpec({
        kind: 'diagram',
        visualSpec: { diagram: { nodes: [{}], edges: [{}] } },
      })
    ).toBe(false);

    expect(
      hasPopulatedVisualSpec({
        kind: 'comparison',
        visualSpec: {
          comparison: {
            items: [{ name: 'Bù 1', features: { 'Số 0': 'Hai mã (+0, -0)' } }],
          },
        },
      })
    ).toBe(true);
  });

  it('prevents unknown Markdown subfields under CONTENT: (e.g., Objective:, Pedagogy note:) from leaking into bulletsOnSlide', () => {
    const md = [
      '### SLIDE 01: Cơ chế biểu diễn số có dấu',
      '',
      '**METADATA**',
      '- **Slide:** 01 | **Type:** concept | **Session:** Buổi 1 | **Section:** S1 | **Covered KUs:** [KU-01]',
      '',
      '**CONTENT**',
      '- **Bullets (On-slide):**',
      '  - Quy ước: bit MSB bằng 0 biểu thị số dương, bằng 1 biểu thị số âm.',
      '  - Mã bù 1 đảo toàn bộ các bit của giá trị tuyệt đối trên thanh ghi.',
      '  - Mã bù 2 lấy mã bù 1 cộng thêm một tại vị trí bit thấp nhất.',
      '  - Phép trừ chuyển thành phép cộng bù 2 dùng chung một bộ cộng.',
      '- **Objective:** Giải thích nguyên lý biểu diễn bù 2 trên thanh ghi 8 bit.',
      '- **Custom Pedagogy Note:**',
      '  - Nhấn mạnh lỗi nhầm giữa cờ nhớ Carry Out và cờ tràn Overflow.',
      '',
      '**VISUAL**',
      '- **Kind:** diagram',
      '- **Mode:** reconstruct',
      '- **Alt text:** Sơ đồ cấu trúc bit dấu MSB và phần độ lớn.',
      '',
      '**STYLE**',
      '- **Ratio:** 16:9 | **Safe margin:** 30px',
      '',
      '**SPEAKER NOTES**',
      VALID_SPEAKER_NOTES,
      '',
      '**SOURCES**',
      '- Giáo trình Điện tử số, Chương 1',
      '---',
    ].join('\n');

    const parsed = parseMarkdownPrompts(md);
    expect(parsed.slides).toHaveLength(1);
    const s = parsed.slides[0];
    expect(s.bulletsOnSlide).toHaveLength(4);
    expect(s.bulletsOnSlide[0]).toContain('Quy ước: bit MSB');
    expect(s.bulletsOnSlide.some((b: string) => /Objective|Custom Pedagogy|Carry Out/i.test(b))).toBe(false);

    const report = lintDeck(parsed);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
  });
});

describe('lint-gem-output v6.1.0 16-gate semantic quality & visual-heavy bullets', () => {
  it('allows 2–5 bullets on visual-heavy core types and 3–6 on text-led core/closing types without filler padding', () => {
    for (const vt of ['diagram', 'table', 'comparison', 'mechanism', 'workflow']) {
      expect(VISUAL_HEAVY_SLIDE_TYPES.has(vt)).toBe(true);
    }
    for (const nonCanonical of ['architecture', 'chart', 'timeline', 'process', 'equation']) {
      expect(VISUAL_HEAVY_SLIDE_TYPES.has(nonCanonical)).toBe(false);
    }

    // Visual-heavy slides with 2 bullets PASS cleanly under strict mode
    const visualSlides = [
      {
        ...makeValidSlide(1, 'Buổi 1'),
        type: 'diagram',
        bulletsOnSlide: [
          'Mạch tổ hợp không nhớ; mạch tuần tự có đường hồi tiếp.',
          'Đường hồi tiếp đưa trạng thái đầu ra trở lại khối logic.',
        ],
      },
      {
        ...makeValidSlide(2, 'Buổi 1'),
        type: 'table',
        bulletsOnSlide: [
          'Bốn ký hiệu kích biểu diễn tác động theo mức và theo sườn.',
          'Vòng tròn nhỏ chỉ tích cực mức thấp; tam giác chỉ kích sườn.',
        ],
      },
      {
        ...makeValidSlide(3, 'Buổi 1'),
        type: 'comparison',
        bulletsOnSlide: [
          'Bù 1 có hai số 0 (+0, −0) với dải [−127, +127].',
          'Bù 2 chỉ giữ một số 0, mở rộng dải thành [−128, +127].',
          'Cộng bù 2 bỏ bit nhớ tràn MSB, không cần cộng vòng.',
        ],
      },
      // Text-led core & closing types with 3 bullets PASS cleanly
      {
        ...makeValidSlide(4, 'Buổi 1'),
        type: 'concept',
        bulletsOnSlide: [
          'Thanh ghi n bit tách thành một bit dấu MSB và n−1 bit độ lớn.',
          'MSB bằng 0 biểu thị số dương; MSB bằng 1 biểu thị số âm.',
          'Biểu diễn dấu - độ lớn có hai mã số 0 gây phức tạp mạch cộng.',
        ],
      },
      {
        ...makeValidSlide(5, 'Buổi 1'),
        type: 'conclusion_guidance',
        bulletsOnSlide: [
          'Mã bù 2 chuẩn hóa biểu diễn số nguyên có dấu trong CPU hiện đại.',
          'Phép trừ quy về phép cộng bù 2 dùng chung một bộ cộng ALU.',
          'Hoàn thành bài tập 1.12–1.18 và đọc trước Mục 1.3 về BCD/Gray.',
        ],
      },
    ];

    const passReport = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: visualSlides,
      },
      { strict: true }
    );
    expect(passReport.errorCount).toBe(0);
    expect(passReport.warningCount).toBe(0);
    expect(passReport.metrics.bulletCount.status).toBe('PASS');

    // Visual-heavy slide with 1 bullet or 6 bullets triggers bullet-count warning
    const tooFewVisual = {
      ...makeValidSlide(1, 'Buổi 1'),
      type: 'diagram',
      bulletsOnSlide: ['Chỉ có đúng một gạch đầu dòng quá thưa.'],
    };
    const tooManyVisual = {
      ...makeValidSlide(2, 'Buổi 1'),
      type: 'table',
      bulletsOnSlide: [
        'Ý 1 ngắn gọn.',
        'Ý 2 ngắn gọn.',
        'Ý 3 ngắn gọn.',
        'Ý 4 ngắn gọn.',
        'Ý 5 ngắn gọn.',
        'Ý 6 gây rối bố cục bảng.',
      ],
    };
    const warnReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [tooFewVisual, tooManyVisual],
    });
    expect(warnReport.errorCount).toBe(0);
    expect(warnReport.warningCount).toBe(2);
    expect(warnReport.warnings.every((w: { rule: string }) => w.rule === 'bullet-count')).toBe(true);
    expect(warnReport.metrics.bulletCount.status).toBe('WARN');
  });

  it('Gate 14 (distinctRenderDescription): warns on isolated 1-slide copy-paste in default mode, errors in --strict and on >=2 copy-pasted slides', () => {
    const copiedSlide = makeValidSlide(1, 'Buổi 1');
    copiedSlide.visual.description = 'Sơ đồ khối luồng tín hiệu vào ra của hệ thống logic.';
    copiedSlide.visual.renderDescription = '  SƠ ĐỒ KHỐI   luồng tín hiệu vào ra của hệ thống logic. ';

    const singleBatch = {
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [copiedSlide],
    };

    const defaultReport = lintDeck(singleBatch, { strict: false });
    expect(defaultReport.errorCount).toBe(0);
    expect(defaultReport.warningCount).toBe(1);
    expect(defaultReport.warnings[0].rule).toBe('distinct-render-description');
    expect(defaultReport.metrics.distinctRenderDescription.status).toBe('WARN');

    const strictReport = lintDeck(singleBatch, { strict: true });
    expect(strictReport.errorCount).toBe(1);
    expect(strictReport.errors[0].rule).toBe('distinct-render-description');
    expect(strictReport.metrics.distinctRenderDescription.status).toBe('FAIL');

    // >= 2 slides copy-pasting escalates to hard ERROR even in default mode (also tests omitted renderDescription with description === altText)
    const copiedAltSlide = makeValidSlide(2, 'Buổi 1');
    delete (copiedAltSlide.visual as Record<string, unknown>).renderDescription;
    copiedAltSlide.visual.description = copiedAltSlide.visual.altText;

    const multiReport = lintDeck(
      {
        ...singleBatch,
        slides: [copiedSlide, copiedAltSlide],
      },
      { strict: false }
    );
    expect(multiReport.errorCount).toBe(2);
    expect(multiReport.errors.every((e: { rule: string }) => e.rule === 'distinct-render-description')).toBe(true);
    expect(multiReport.metrics.distinctRenderDescription.status).toBe('FAIL');
    expect(multiReport.metrics.distinctRenderDescription.passed).toBe(0);
    expect(multiReport.metrics.distinctRenderDescription.total).toBe(2);
  });

  it('Gate 15 (noSlideMetaTalk): rejects AI/pipeline meta-talk on student-facing fields and in speakerNotes (notes-meta-talk), while passing caveats in notesElaboration', () => {
    const metaSlides = [
      {
        ...makeValidSlide(1, 'Buổi 1'),
        bulletsOnSlide: [
          'Xung Clock xác định thời điểm chuyển trạng thái của mạch đồng bộ.',
          'Giáo án nêu khoảng tần số Clock 1–25 MHz cho CMOS, TTL.',
          'Khoảng tần số trên được dẫn theo giáo án, không phải giới hạn chung.',
          'Mạch đồng bộ lấy mẫu đầu vào tại sườn kích quy định.',
        ],
      },
      {
        ...makeValidSlide(2, 'Buổi 1'),
        subtitle: 'Giáo án mô tả các dạng theo giáo án',
        bulletsOnSlide: [
          'Đường hồi tiếp đưa tín hiệu đầu ra quay về đầu vào khối logic.',
          'Đây là một trong hai dạng chính được nêu trong giáo án.',
          'Giáo án chỉ rõ vai trò của trạng thái trước đó trong mạch.',
          'Phân biệt các dạng mạch tuần tự đã trình bày trong giáo án.',
        ],
        visual: {
          ...makeValidSlide(2, 'Buổi 1').visual,
          caption: 'Hình 4.1: Tái dựng theo hình nguồn (reconstructed from source figure).',
        },
      },
      {
        ...makeValidSlide(3, 'Buổi 1'),
        definitionBox: {
          label: 'ĐỊNH NGHĨA',
          text: 'Synchronous circuits operate as stated in the lesson plan.',
        },
      },
    ];

    const failReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: metaSlides,
    });
    expect(failReport.metrics.noSlideMetaTalk.status).toBe('FAIL');
    expect(failReport.metrics.noSlideMetaTalk.passed).toBe(0);
    expect(failReport.metrics.noSlideMetaTalk.total).toBe(3);

    const metaErrors = failReport.errors.filter((e: { rule: string }) => e.rule === 'slide-meta-talk');
    // S1: 2 bullets; S2: subtitle + 3 bullets + caption; S3: definitionBox.text => 8 errors
    expect(metaErrors).toHaveLength(8);
    expect(findSlideMetaTalk(metaSlides[1]).map((h: { field: string }) => h.field)).toContain('subtitle');
    expect(findSlideMetaTalk(metaSlides[1]).map((h: { field: string }) => h.field)).toContain('visual.caption');

    // v6.2.0: Meta-talk inside speakerNotes MUST FAIL with notes-meta-talk (must speak directly to learners)
    const speakerMetaSlide = makeValidSlide(1, 'Buổi 1');
    speakerMetaSlide.speakerNotes =
      'Giáo án nêu khoảng tần số 1–25 MHz cho thiết bị CMOS và TTL; khoảng tần số trên được dẫn theo giáo án, không phải giới hạn chung. ' +
      VALID_SPEAKER_NOTES;

    const notesFailReport = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [speakerMetaSlide],
      },
      { strict: true }
    );
    expect(notesFailReport.errorCount).toBe(1);
    expect(notesFailReport.errors[0].rule).toBe('notes-meta-talk');
    expect(notesFailReport.metrics.noSlideMetaTalk.status).toBe('FAIL');

    // Moving source caveats to notesElaboration while keeping speakerNotes direct speech PASSES
    const elaborationSlide = {
      ...makeValidSlide(1, 'Buổi 1'),
      notesElaboration: [
        'Giáo án nêu khoảng tần số 1–25 MHz cho thiết bị CMOS và TTL; khoảng tần số trên được dẫn theo giáo án, không phải giới hạn chung.',
        'Hình vẽ được tái dựng theo hình nguồn (reconstructed from source figure).',
      ],
      speakerNotes: VALID_SPEAKER_NOTES,
    };

    const okReport = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [elaborationSlide],
      },
      { strict: true }
    );
    expect(okReport.errorCount).toBe(0);
    expect(okReport.warningCount).toBe(0);
    expect(okReport.metrics.noSlideMetaTalk.status).toBe('PASS');
  });

  it('Gate 16 (pedagogicalRichness): checks callouts (>=2), captions (>=50%), and layout variety (<80% identical) on decks >=6 slides', () => {
    // Empty callout objects must NOT count as valid callout boxes
    expect(hasNonEmptyCalloutBox({ definitionBox: { label: 'ĐỊNH NGHĨA', text: '   ' } })).toBe(false);
    expect(hasNonEmptyCalloutBox({ rememberBox: { label: 'GHI NHỚ', items: ['', 'N/A'] } })).toBe(false);
    expect(hasNonEmptyCalloutBox({ definitionBox: { label: 'ĐỊNH NGHĨA', text: 'Nội dung hợp lệ.' } })).toBe(true);

    // Build an 8-slide full deck with 0 callouts, 0 captions, and 100% identical (visualPercent=50, bullets=4)
    const monotonousSlides = Array.from({ length: 8 }, (_, idx) => {
      const s = makeValidSlide(idx + 1, 'Buổi 1') as Record<string, unknown>;
      delete s.definitionBox;
      delete s.rememberBox;
      const v = { ...(s.visual as Record<string, unknown>) };
      delete v.caption;
      v.layoutIntent = { twoColumn: true, visualPercent: 50, captionPosition: 'below_visual' };
      s.visual = v;
      if (idx === 1) s.title = 'Ví dụ minh họa số 2';
      if (idx === 4) s.miniCheck = { question: 'Câu kiểm tra nhanh?', answer: 'Đáp án mẫu.' };
      return s;
    });

    const parsedMonotonous = {
      formatLabel: 'JSON (Full deck)',
      isFullDeck: true,
      totalSlidesDeclared: 8,
      deckName: 'Monotonous Deck',
      defaultStyle: { layout: { marginPx: 30 } },
      theme: 'education',
      slides: monotonousSlides,
    };

    const defaultReport = lintDeck(parsedMonotonous, { strict: false });
    expect(defaultReport.errorCount).toBe(0);
    expect(defaultReport.warningCount).toBe(3);
    expect(new Set(defaultReport.warnings.map((w: { rule: string }) => w.rule))).toEqual(
      new Set(['pedagogical-callouts', 'visual-captions', 'layout-monotony'])
    );
    expect(defaultReport.metrics.pedagogicalRichness.status).toBe('WARN');
    expect(defaultReport.metrics.pedagogicalRichness.passed).toBe(0);
    expect(defaultReport.metrics.pedagogicalRichness.total).toBe(3);

    const strictReport = lintDeck(parsedMonotonous, { strict: true });
    expect(strictReport.errorCount).toBe(3);
    expect(new Set(strictReport.errors.map((e: { rule: string }) => e.rule))).toEqual(
      new Set(['pedagogical-callouts', 'visual-captions', 'layout-monotony'])
    );
    expect(strictReport.metrics.pedagogicalRichness.status).toBe('FAIL');

    // Small <6 slide deck skips Gate 16 cleanly (N/A)
    const miniReport = lintDeck(
      {
        ...parsedMonotonous,
        totalSlidesDeclared: 5,
        slides: monotonousSlides.slice(0, 5),
      },
      { strict: true }
    );
    expect(miniReport.errorCount).toBe(0);
    expect(miniReport.metrics.pedagogicalRichness.status).toBe('N/A');
  });

  it('closes the 13/13 Hollow PASS paradox: a 14-slide deck mirroring Bai4_Buoi1_Universal.json FAILS Gates 14, 15, and 16 under --strict', async () => {
    const slideSpecs: Array<{
      type: string;
      kind: string;
      bullets: string[];
      desc: string;
    }> = [
      {
        type: 'title',
        kind: 'diagram',
        bullets: ['Buổi 1 · Tổng quan về hệ tuần tự', 'Kỹ thuật xung – số · 45 phút'],
        desc: 'Sơ đồ khái niệm tín hiệu vào, mạch logic có nhớ và tín hiệu ra.',
      },
      {
        type: 'agenda',
        kind: 'list',
        bullets: ['Trình bày đặc điểm và phân loại mạch tổ hợp?', 'Trình bày phương pháp thiết kế mạch tổ hợp?'],
        desc: 'Ba nội dung học lần lượt: khái niệm, phân loại, khái quát flip-flop.',
      },
      {
        type: 'purpose',
        kind: 'list',
        bullets: [
          'Trình bày khái niệm, đặc điểm của hệ tuần tự và flip-flop.',
          'Phân biệt mạch tổ hợp, mạch tuần tự và các dạng cơ bản.',
          'Xác định số tổ hợp trạng thái từ số biến trạng thái.',
          'Nhận dạng cấu trúc, ký hiệu và các nhóm flip-flop thông dụng.',
        ],
        desc: 'Trọng tâm, thời gian, phương pháp và tổ chức học.',
      },
      {
        type: 'concept',
        kind: 'comparison',
        bullets: [
          'Mạch tổ hợp có đầu ra phụ thuộc vào tín hiệu vào hiện tại.',
          'Mạch tuần tự phụ thuộc cả tín hiệu vào và trạng thái trước đó.',
          'Khả năng nhớ làm cho mạch tuần tự khác với mạch tổ hợp.',
          'Bảng trạng thái mô tả quan hệ giữa đầu vào và trạng thái.',
        ],
        desc: 'Đối chiếu quan hệ đầu vào, trạng thái trước và đầu ra của hai loại mạch.',
      },
      {
        type: 'concept',
        kind: 'table',
        bullets: [
          'Trạng thái của mạch được biểu diễn bằng tập hợp các biến trạng thái.',
          'Giá trị biến trạng thái chứa thông tin về các trạng thái trước đó.',
          'Bảng trạng thái biểu diễn quan hệ chuyển trạng thái của mạch tuần tự.',
          'Với n biến nhị phân có tối đa 2^n tổ hợp trạng thái.',
        ],
        desc: 'Bảng minh họa số tổ hợp 2^n cho n bằng 1, 2 và 3.',
      },
      {
        type: 'mechanism',
        kind: 'diagram',
        bullets: [
          'Xung Clock xác định thời điểm thay đổi trạng thái của nhiều mạch tuần tự.',
          'Mạch đồng bộ làm việc theo tín hiệu Clock phù hợp với thiết kế.',
          'Giáo án nêu khoảng tần số Clock 1–25 MHz cho thiết bị CMOS, TTL.',
          'Khoảng tần số trên được dẫn theo giáo án, không phải giới hạn chung.',
        ],
        desc: 'Dạng xung Clock minh họa mức cao, mức thấp, sườn dương và sườn âm.',
      },
      {
        type: 'diagram',
        kind: 'diagram',
        bullets: [
          'Mạch có hồi tiếp sử dụng các cổng logic thông thường.',
          'Các vòng hồi tiếp đưa tín hiệu của mạch trở lại đầu vào.',
          'Đường hồi tiếp là cơ sở tạo khả năng nhớ trong mạch logic.',
          'Đây là một trong hai dạng chính được nêu trong giáo án.',
        ],
        desc: 'Sơ đồ khái niệm khối logic với một đường hồi tiếp từ đầu ra về đầu vào.',
      },
      {
        type: 'comparison',
        kind: 'comparison',
        bullets: [
          'Máy trạng thái đồng bộ sử dụng các phần tử nhớ trong mạch.',
          'Sự thay đổi trạng thái gắn với tín hiệu Clock theo phương thức đồng bộ.',
          'Mạch có hồi tiếp và máy trạng thái đồng bộ là hai dạng chính.',
          'Các dạng đa xung, đa pha được ứng dụng trong hệ thống VLSI.',
        ],
        desc: 'Bảng phân loại mạch có hồi tiếp, máy trạng thái đồng bộ và dạng đa xung, đa pha.',
      },
      {
        type: 'concept',
        kind: 'diagram',
        bullets: [
          'Flip-flop (FF) là phần tử nhớ đơn bit trong mạch logic tuần tự.',
          'Mỗi FF có khả năng nhớ một trong hai trạng thái logic.',
          'Hai trạng thái logic của phần tử nhớ được biểu diễn bằng 0 và 1.',
          'Flip-flop là phần tử cơ sở để xây dựng các mạch tuần tự.',
        ],
        desc: 'Hai trạng thái 0 và 1 của một phần tử nhớ đơn bit.',
      },
      {
        type: 'diagram',
        kind: 'diagram',
        bullets: [
          'FF có một hoặc nhiều đầu vào điều khiển, tùy thuộc từng loại.',
          'Q và Q_bar biểu diễn hai đầu ra phủ định nhau trong chế độ hợp lệ.',
          'Preset (Pr) thiết lập Q = 1; Clear (CL) thiết lập Q = 0.',
          'Clock (CK) là đầu vào đồng bộ thường có trên phần tử FF.',
        ],
        desc: 'Hình 4.1: FF, các đầu vào điều khiển, CK sườn dương, Pr mức cao, CL mức thấp, Q và Q_bar.',
      },
      {
        type: 'table',
        kind: 'table',
        bullets: [
          'Đầu vào tích cực mức cao được biểu diễn không có vòng tròn.',
          'Đầu vào tích cực mức thấp được nhận biết bằng vòng tròn nhỏ.',
          'Ký hiệu tam giác tại đầu vào biểu thị tác động theo sườn xung.',
          'Tam giác kèm vòng tròn ở đầu vào biểu thị sườn âm của xung.',
        ],
        desc: 'Bảng bốn ký hiệu: mức cao, mức thấp, sườn dương, sườn âm.',
      },
      {
        type: 'comparison',
        kind: 'tree',
        bullets: [
          'Theo chức năng của đầu vào điều khiển, có bốn loại FF thông dụng.',
          'Các loại gồm RS (Reset–Set), JK, D (Delay) và T (Toggle).',
          'FF không đồng bộ không cần tín hiệu đồng bộ để hoạt động.',
          'FF đồng bộ gồm loại đồng bộ thường và đồng bộ chính-phụ (Master–Slave).',
        ],
        desc: 'Cây phân loại FF theo chức năng và phương thức làm việc.',
      },
      {
        type: 'quiz',
        kind: 'table',
        bullets: [
          'Câu 1. Vì sao mạch tuần tự được gọi là mạch logic có nhớ?',
          'Câu 2. Mạch có ba biến trạng thái có bao nhiêu tổ hợp trạng thái?',
          'Câu 3. Một flip-flop nhớ được bao nhiêu bit?',
          'Câu 4. Tam giác kèm vòng tròn ở đầu vào biểu thị gì?',
        ],
        desc: 'Bảng bốn câu hỏi, thời gian và hình thức kiểm tra nhanh.',
      },
      {
        type: 'conclusion_guidance',
        kind: 'list',
        bullets: [
          'Nắm vững đặc điểm mạch tuần tự và vai trò của trạng thái trước.',
          'Phân biệt các dạng mạch tuần tự đã trình bày trong giáo án.',
          'Ghi nhớ khái niệm, cấu trúc, ký hiệu và cách phân loại flip-flop.',
          'Chuẩn bị nghiên cứu cấu trúc, bảng trạng thái của bốn loại FF cơ bản.',
        ],
        desc: 'Ba nội dung ghi nhớ và nhiệm vụ đọc trước mục I.3.b.',
      },
    ];

    const hollowDeck = {
      deckName: 'Bài 4. Hệ tuần tự – Buổi 1 (Hollow PASS Regression Fixture)',
      totalSlides: 14,
      theme: 'education',
      defaultStyle: {
        layout: { ratio: '16:9', marginPx: 30, visualTextRatio: '50/50' },
      },
      slides: slideSpecs.map((spec, idx) => ({
        slideNumber: idx + 1,
        title: `Slide ${idx + 1}`,
        type: spec.type,
        session: 'Buổi 1',
        section: 'S1',
        coveredKUs: [`KU${String(idx + 1).padStart(2, '0')}`],
        bulletsOnSlide: spec.bullets,
        // Intentionally NO definitionBox, NO rememberBox, NO visual.caption, copy-pasted renderDescription === description === altText, identical visualPercent: 50
        visual: {
          kind: spec.kind,
          mode: 'conceptual',
          description: spec.desc,
          altText: spec.desc,
          renderDescription: spec.desc,
          layoutIntent: { twoColumn: idx > 0, visualPercent: 50, captionPosition: 'below_visual' },
          visualSpec:
            spec.kind === 'list'
              ? { list: { items: ['Mục 1', 'Mục 2'] } }
              : spec.kind === 'tree'
                ? { tree: { root: 'FF', children: [{ label: 'RS' }, { label: 'JK' }] } }
                : spec.kind === 'table' || spec.kind === 'comparison'
                  ? { table: { columns: ['A', 'B'], rows: [['1', '2']] } }
                  : { diagram: { nodes: [{ id: '0', label: 'Vào' }, { id: '1', label: 'Ra' }], edges: [{ from: '0', to: '1' }] } },
        },
        speakerNotes: VALID_SPEAKER_NOTES,
        sources: ['Bai_4_DaChuyenDoi.docx – tr. 5–8'],
      })),
    };

    const dir = await makeTempDir('lint-hollow-pass-');
    const hollowPath = join(dir, 'bai4_hollow_mirror.json');
    await writeFile(hollowPath, JSON.stringify(hollowDeck, null, 2), 'utf-8');

    const proc = spawnSync('node', [LINTER_SCRIPT, hollowPath, '--strict', '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
    });

    expect(proc.status).toBe(1);
    const report = JSON.parse(proc.stdout);
    expect(report.passed).toBe(false);
    expect(report.errorCount).toBe(21);

    // All legacy structural gates still pass (proving why v6.0.1 gave a Hollow PASS)
    for (const legacyKey of [
      'slideTypes',
      'visualKinds',
      'visualSpec',
      'visualRatio',
      'sources',
      'altText',
      'safeMargin',
      'bulletCount',
      'bulletWords',
      'speakerNotes',
      'coveredKUs',
      'sessionSlideCap',
    ]) {
      expect(report.metrics[legacyKey].status, `Legacy gate ${legacyKey} should PASS`).toBe('PASS');
    }

    // All 3 new v6.1.0 semantic quality gates MUST FAIL loudly
    expect(report.metrics.distinctRenderDescription.status).toBe('FAIL');
    expect(report.metrics.distinctRenderDescription.passed).toBe(0);
    expect(report.metrics.distinctRenderDescription.total).toBe(14);

    expect(report.metrics.noSlideMetaTalk.status).toBe('FAIL');
    expect(report.metrics.noSlideMetaTalk.passed).toBe(11);
    expect(report.metrics.noSlideMetaTalk.total).toBe(14);

    expect(report.metrics.pedagogicalRichness.status).toBe('FAIL');
    expect(report.metrics.pedagogicalRichness.passed).toBe(0);
    expect(report.metrics.pedagogicalRichness.total).toBe(3);

    const errorRules = new Set(report.errors.map((e: { rule: string }) => e.rule));
    expect(errorRules.has('distinct-render-description')).toBe(true);
    expect(errorRules.has('slide-meta-talk')).toBe(true);
    expect(errorRules.has('pedagogical-callouts')).toBe(true);
    expect(errorRules.has('visual-captions')).toBe(true);
    expect(errorRules.has('layout-monotony')).toBe(true);
  });
});

describe('lint-gem-output v6.1.1 gate accuracy & recursion hardening', () => {
  it('excludes visual.kind "text" and "none" from Gate 14 (distinctRenderDescription) and Gate 16b (visual-captions)', () => {
    // Deck of 6 slides: 3 academic diagram slides with captions + 3 non-visual "text" slides with identical prose and no captions
    const mixedSlides = Array.from({ length: 6 }, (_, idx) => {
      const s = makeValidSlide(idx + 1, 'Buổi 1') as Record<string, unknown>;
      if (idx === 1) s.title = 'Ví dụ minh họa số 2';
      if (idx === 2) s.miniCheck = { question: 'Kiểm tra nhanh nội dung mục 1?', answer: 'Đáp án mẫu.' };
      if (idx >= 3) {
        s.bulletsOnSlide = [
          'Khái niệm cơ bản về hệ thống số và phép biểu diễn nhị phân.',
          'Quy ước đọc trọng số từ bit MSB sang bit LSB trên thanh ghi.',
          'Ứng dụng trong phân tích trạng thái phần cứng số cơ bản.',
        ];
        s.visual = {
          kind: 'text',
          mode: 'conceptual',
          description: 'Khối văn bản thuần không có hình minh họa.',
          altText: 'Khối văn bản thuần không có hình minh họa.',
          renderDescription: 'Khối văn bản thuần không có hình minh họa.',
          layoutIntent: { twoColumn: false, visualPercent: 20 + idx * 5 },
        };
      }
      return s;
    });

    const mixedReport = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 6,
        deckName: 'Mixed Text Visual Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: mixedSlides,
      },
      { strict: true }
    );
    expect(mixedReport.errorCount).toBe(0);
    expect(mixedReport.warningCount).toBe(0);
    // Only the 3 diagram slides count toward Gate 14 and Gate 16b
    expect(mixedReport.metrics.distinctRenderDescription.passed).toBe(3);
    expect(mixedReport.metrics.distinctRenderDescription.total).toBe(3);
    expect(mixedReport.metrics.pedagogicalRichness.status).toBe('PASS');

    // All-text 6-slide deck with copy-pasted text descriptions and no captions skips Gate 14 (N/A) and Gate 16b without false positives
    const allTextSlides = mixedSlides.slice(3).concat(
      mixedSlides.slice(3).map((s, idx) => ({ ...s, slideNumber: idx + 4 }))
    ).map((s, idx) => ({ ...s, slideNumber: idx + 1 }));
    // Keep academic visualRatio >= 40% out of this check by using 4-slide batch for Gate 14 + 6-slide with 'none' check
    const fourTextSlides = allTextSlides.slice(0, 4);
    const allTextBatch = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: fourTextSlides,
      },
      { strict: true }
    );
    expect(allTextBatch.errorCount).toBe(0);
    expect(allTextBatch.metrics.distinctRenderDescription.status).toBe('N/A');

    // visual.kind = "none" still triggers Gate 2 (visual-kind), NOT Gate 14 or Gate 16b
    const noneSlides = Array.from({ length: 6 }, (_, idx) => {
      const s = makeValidSlide(idx + 1, 'Buổi 1') as Record<string, unknown>;
      s.visual = {
        kind: 'none',
        mode: 'conceptual',
        description: 'Không có hình ảnh.',
        altText: 'Không có hình ảnh.',
        renderDescription: 'Không có hình ảnh.',
      };
      return s;
    });
    const noneReport = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 6,
        deckName: 'None Visual Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: noneSlides,
      },
      { strict: true }
    );
    const noneRules = new Set(noneReport.errors.map((e: { rule: string }) => e.rule));
    expect(noneRules.has('visual-kind')).toBe(true);
    expect(noneRules.has('distinct-render-description')).toBe(false);
    expect(noneRules.has('visual-captions')).toBe(false);
    expect(noneReport.metrics.distinctRenderDescription.status).toBe('N/A');
  });

  it('allows 2–5 bullets on canonical mechanism/workflow and concept + academic visual.kind, while keeping text-led Core/Closing at 3–6 and L1 at 0–6', () => {
    const twoBullets = [
      'Khối xử lý nhận tín hiệu đầu vào và đồng bộ theo sườn xung Clock.',
      'Đường hồi tiếp đưa trạng thái trước quay lại cập nhật đầu ra kế tiếp.',
    ];
    const sixBullets = [
      'Ý thứ nhất trình bày khái niệm cốt lõi của nội dung bài giảng.',
      'Ý thứ hai giải thích điều kiện hoạt động trong miền thông số chuẩn.',
      'Ý thứ ba phân tích mối quan hệ giữa đầu vào và đáp ứng hệ thống.',
      'Ý thứ tư minh họa cách kiểm chứng số liệu thực tế trên mô hình.',
      'Ý thứ năm tổng hợp lưu ý sai sót phổ biến khi tính toán thiết kế.',
      'Ý thứ sáu định hướng nội dung thực hành ứng dụng ở phần tiếp theo.',
    ];

    const validSlides = [
      // Canonical visual-heavy types (mechanism, workflow) with 2 bullets PASS even with non-academic visual kind 'image'
      {
        ...makeValidSlide(1, 'Buổi 1'),
        type: 'mechanism',
        bulletsOnSlide: twoBullets,
        visual: {
          kind: 'image',
          mode: 'conceptual',
          altText: 'Ảnh minh họa cơ chế chuyển trạng thái đồng bộ.',
          description: 'Ảnh cơ chế hoạt động.',
          renderDescription: 'IMAGE: photograph of digital test bench hardware setup with callouts.',
          caption: 'Hình 1: Cơ chế chuyển trạng thái.',
        },
      },
      {
        ...makeValidSlide(2, 'Buổi 1'),
        type: 'workflow',
        bulletsOnSlide: twoBullets,
        visual: {
          kind: 'image',
          mode: 'conceptual',
          altText: 'Ảnh minh họa quy trình thiết kế.',
          description: 'Ảnh quy trình thiết kế.',
          renderDescription: 'IMAGE: workflow diagram board showing 4 design stages.',
          caption: 'Hình 2: Quy trình thiết kế mạch.',
        },
      },
      // Text-led concept carrying an academic visual.kind ('diagram') becomes visual-heavy -> 2 bullets PASS
      {
        ...makeValidSlide(3, 'Buổi 1'),
        type: 'concept',
        bulletsOnSlide: twoBullets,
      },
      // Text-led Core/Closing (concept + kind: 'text', conclusion_guidance + kind: 'list') allow 3–6 bullets (6 bullets PASS)
      {
        ...makeValidSlide(4, 'Buổi 1'),
        type: 'concept',
        bulletsOnSlide: sixBullets,
        visual: {
          kind: 'text',
          mode: 'conceptual',
          altText: 'Khối văn bản tóm tắt khái niệm.',
          description: 'Văn bản trình bày khái niệm.',
        },
      },
      {
        ...makeValidSlide(5, 'Buổi 1'),
        type: 'conclusion_guidance',
        bulletsOnSlide: sixBullets,
        visual: {
          kind: 'list',
          mode: 'conceptual',
          altText: 'Danh sách nhiệm vụ tự học.',
          description: 'Danh sách ôn tập cuối buổi.',
          renderDescription: 'CHECKLIST: 3-item numbered list card for post-session homework.',
          caption: 'Hình 5: Nhiệm vụ tự học.',
          visualSpec: { list: { items: ['Ôn bài', 'Làm bài tập'] } },
        },
      },
      // Level 1 slide (title) with academic visual.kind 'diagram' and 1 bullet STILL obeys 0–6 L1 rule -> PASS
      {
        ...makeValidSlide(6, 'Buổi 1'),
        type: 'title',
        bulletsOnSlide: ['Học phần Kỹ thuật số — Tiết 1 (45 phút).'],
      },
      // Example slide carrying academic visual.kind 'flowchart' also obeys visual-heavy 2–5 bullets -> 3/7 (42.9% >= 40%)
      {
        ...makeValidSlide(7, 'Buổi 1'),
        type: 'example',
        bulletsOnSlide: twoBullets,
        visual: {
          kind: 'flowchart',
          mode: 'conceptual',
          altText: 'Lưu đồ ví dụ minh họa các bước giải bài toán logic.',
          description: 'Lưu đồ 2 bước giải bài tập mẫu.',
          renderDescription: 'FLOWCHART: 2-step example solution flow from Input to Verified Output.',
          caption: 'Hình 7: Lưu đồ giải ví dụ.',
          visualSpec: { flowchart: { steps: ['Phân tích đầu vào', 'Kiểm tra kết quả'] } },
        },
      },
    ];

    const passReport = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: validSlides,
      },
      { strict: true }
    );
    expect(passReport.errorCount).toBe(0);
    expect(passReport.warningCount).toBe(0);
    expect(passReport.metrics.bulletCount.status).toBe('PASS');

    // Text-led concept (kind: 'text') with 2 bullets warns, and visual-heavy concept (kind: 'diagram') with 6 bullets warns
    const warnSlides = [
      {
        ...makeValidSlide(1, 'Buổi 1'),
        type: 'concept',
        bulletsOnSlide: twoBullets,
        visual: {
          kind: 'text',
          mode: 'conceptual',
          altText: 'Khối chữ minh họa khái niệm.',
          description: 'Nội dung chữ thuần.',
        },
      },
      {
        ...makeValidSlide(2, 'Buổi 1'),
        type: 'concept',
        bulletsOnSlide: sixBullets,
      },
    ];
    const warnReport = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: warnSlides,
    });
    expect(warnReport.warningCount).toBe(2);
    expect(warnReport.warnings.every((w: { rule: string }) => w.rule === 'bullet-count')).toBe(true);
  });

  it('Gate 16a (pedagogical-callouts): exempts framing-only Batch 1 (<4 core/closing) and requires max(2, ceil(coreClosing * 0.25)) on full decks', () => {
    // Framing-only 6-slide Batch 1: 5 Level 1 slides + 1 Core slide (<4 core/closing), 0 callouts -> MUST PASS strict
    const framingBatchSlides = [
      { ...makeValidSlide(1, 'Buổi 2'), type: 'title' },
      { ...makeValidSlide(2, 'Buổi 2'), type: 'agenda' },
      { ...makeValidSlide(3, 'Buổi 2'), type: 'check_previous_essay' },
      { ...makeValidSlide(4, 'Buổi 2'), type: 'check_previous_mcq' },
      { ...makeValidSlide(5, 'Buổi 2'), type: 'purpose' },
      { ...makeValidSlide(6, 'Buổi 2'), type: 'concept' },
    ].map((s) => {
      const copy = { ...s } as Record<string, unknown>;
      delete copy.definitionBox;
      delete copy.rememberBox;
      return copy;
    });

    const framingReport = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: framingBatchSlides,
      },
      { strict: true }
    );
    expect(framingReport.errorCount).toBe(0);
    expect(framingReport.warningCount).toBe(0);

    // A 6-slide batch with >=4 Core/Closing slides and 0 callouts DOES trigger Gate 16a
    const coreBatchSlides = framingBatchSlides.map((s, idx) =>
      idx >= 2 ? { ...s, type: 'concept' } : s
    );
    const coreBatchFail = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: coreBatchSlides,
      },
      { strict: true }
    );
    expect(coreBatchFail.errors.some((e: { rule: string }) => e.rule === 'pedagogical-callouts')).toBe(true);

    // Full deck with 14 slides (10 core/closing + 4 L1) requires max(2, ceil(10 * 0.25)) = 3 callouts
    const full14Slides = Array.from({ length: 14 }, (_, idx) => {
      const s = makeValidSlide(idx + 1, 'Buổi 1') as Record<string, unknown>;
      delete s.definitionBox;
      delete s.rememberBox;
      if (idx === 0) s.type = 'title';
      else if (idx === 1) s.type = 'agenda';
      else if (idx === 2) s.type = 'purpose';
      else if (idx === 4) s.title = 'Ví dụ minh họa số 5';
      else if (idx === 6) s.miniCheck = { question: 'Câu kiểm tra nhanh giữa buổi?', answer: 'Đáp án mẫu.' };
      else if (idx === 12) s.type = 'quiz';
      else if (idx === 13) s.type = 'conclusion_guidance';
      // Only 2 callouts (slides 4 and 5) -> 2 < 3 MUST FAIL
      if (idx === 3 || idx === 4) {
        s.definitionBox = { label: 'ĐỊNH NGHĨA', text: `Khái niệm chuẩn hóa số ${idx + 1}.` };
      }
      return s;
    });

    const twoCalloutsFail = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 14,
        deckName: 'Proportional Callout Fail Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: full14Slides,
      },
      { strict: true }
    );
    const calloutErr = twoCalloutsFail.errors.find(
      (e: { rule: string }) => e.rule === 'pedagogical-callouts'
    );
    expect(calloutErr).toBeDefined();
    expect(calloutErr.message).toContain('at least 3');

    // Adding a 3rd callout satisfies max(2, ceil(10 * 0.25)) = 3 -> PASS
    (full14Slides[7] as Record<string, unknown>).rememberBox = {
      label: 'GHI NHỚ',
      items: ['Kiểm tra lại điều kiện đồng bộ xung Clock.'],
    };
    const threeCalloutsPass = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 14,
        deckName: 'Proportional Callout Pass Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: full14Slides,
      },
      { strict: true }
    );
    expect(threeCalloutsPass.errorCount).toBe(0);
    expect(threeCalloutsPass.warningCount).toBe(0);
  });

  it('Gate 16c (layout-monotony): catches monotony across 8+ uniform slides even when visualPercent is omitted', () => {
    const omittedVpSlides = Array.from({ length: 8 }, (_, idx) => {
      const s = makeValidSlide(idx + 1, 'Buổi 1') as Record<string, unknown>;
      const v = { ...(s.visual as Record<string, unknown>) };
      delete v.layoutIntent;
      s.visual = v;
      if (idx === 1) s.title = 'Ví dụ minh họa số 2';
      if (idx === 3) s.miniCheck = { question: 'Câu kiểm tra nhanh giữa buổi?', answer: 'Đáp án mẫu.' };
      return s;
    });

    const monotonousReport = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 8,
        deckName: 'Omitted VisualPercent Monotonous Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: omittedVpSlides,
      },
      { strict: true }
    );
    const monotonyErr = monotonousReport.errors.find(
      (e: { rule: string }) => e.rule === 'layout-monotony'
    );
    expect(monotonyErr).toBeDefined();
    expect(monotonyErr.message).toContain('visualPercent=default, bullets=4');

    // Varying bullet counts (2, 3, 4, 5) with omitted visualPercent breaks monotony -> PASS
    omittedVpSlides.forEach((s, idx) => {
      const targetLen = 2 + (idx % 4);
      s.bulletsOnSlide = (s.bulletsOnSlide as string[]).slice(0, targetLen);
      while ((s.bulletsOnSlide as string[]).length < targetLen) {
        (s.bulletsOnSlide as string[]).push(
          'Bổ sung ý phân tích mạch tuần tự trên thanh ghi.'
        );
      }
    });
    const variedReport = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 8,
        deckName: 'Omitted VisualPercent Varied Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: omittedVpSlides,
      },
      { strict: true }
    );
    expect(variedReport.errorCount).toBe(0);
    expect(variedReport.warningCount).toBe(0);
  });

  it('Gate 15 (noSlideMetaTalk): parses Markdown Definition box: and Remember box: blocks and flags meta-talk inside them', () => {
    const mdWithCalloutMetaTalk = [
      '### SLIDE 01: Cơ chế xung Clock trong mạch tuần tự',
      '',
      '**METADATA**',
      '- **Slide:** 01 | **Type:** concept | **Session:** Buổi 1 | **Section:** S1 | **Covered KUs:** [KU-01]',
      '',
      '**CONTENT**',
      '- **Bullets (On-slide):**',
      '  - Xung Clock đồng bộ hóa thời điểm chuyển trạng thái của toàn mạch.',
      '  - Mạch đồng bộ lấy mẫu đầu vào tại mức hoặc sườn xung xác định.',
      '  - Chu kỳ xung quyết định tần số hoạt động tối đa của hệ thống.',
      '- **Definition box:** Khoảng tần số trên được dẫn theo giáo án, không phải giới hạn chung.',
      '- **Remember box:**',
      '  - Mạch đồng bộ luôn có tín hiệu Clock đi kèm.',
      '  - Các dạng mạch này được trình bày trong giáo án ở mục I.2.',
      '',
      '**VISUAL**',
      '- **Kind:** diagram',
      '- **Mode:** conceptual',
      '- **Alt text:** Sơ đồ khối mạch đồng bộ theo xung Clock.',
      '',
      '**STYLE**',
      '- **Ratio:** 16:9 | **Safe margin:** 30px',
      '',
      '**SPEAKER NOTES**',
      VALID_SPEAKER_NOTES,
      '',
      '**SOURCES**',
      '- Giáo trình Kỹ thuật xung – số, Chương 4',
      '---',
    ].join('\n');

    const parsed = parseMarkdownPrompts(mdWithCalloutMetaTalk);
    expect(parsed.slides).toHaveLength(1);
    const slide = parsed.slides[0];
    expect(slide.bulletsOnSlide).toHaveLength(3);
    expect(slide.definitionBox).toContain('được dẫn theo giáo án');
    expect(slide.rememberBox).toEqual({
      items: [
        'Mạch đồng bộ luôn có tín hiệu Clock đi kèm.',
        'Các dạng mạch này được trình bày trong giáo án ở mục I.2.',
      ],
    });

    const failReport = lintDeck(parsed, { strict: true });
    const metaErrors = failReport.errors.filter(
      (e: { rule: string }) => e.rule === 'slide-meta-talk'
    );
    expect(metaErrors).toHaveLength(2);
    expect(metaErrors.map((e: { message: string }) => e.message).join('\n')).toContain('definitionBox');
    expect(metaErrors.map((e: { message: string }) => e.message).join('\n')).toContain('rememberBox.items[1]');

    // Clean Markdown callout boxes pass cleanly without leaking into bulletsOnSlide
    const cleanMd = mdWithCalloutMetaTalk
      .replace(
        'Khoảng tần số trên được dẫn theo giáo án, không phải giới hạn chung.',
        'Xung Clock là tín hiệu tuần hoàn dùng làm mốc đồng bộ chuyển trạng thái.'
      )
      .replace(
        'Các dạng mạch này được trình bày trong giáo án ở mục I.2.',
        'Phân biệt rõ kích mức (level-triggered) và kích sườn (edge-triggered).'
      );
    const cleanParsed = parseMarkdownPrompts(cleanMd);
    const cleanReport = lintDeck(cleanParsed, { strict: true });
    expect(cleanReport.errorCount).toBe(0);
    expect(cleanReport.warningCount).toBe(0);
  });

  it('bounds tree.children recursion (maxDepth=8, nodeBudget=64) so depth-5000 nested trees never throw RangeError', () => {
    // Build depth-5000 nested tree.children JSON iteratively (no call stack overflow during construction)
    let deepLeaf: Record<string, unknown> = { label: 'Deep leaf past maxDepth' };
    for (let i = 0; i < 5000; i++) {
      deepLeaf = { children: [deepLeaf] };
    }

    const deepVisual = {
      kind: 'tree',
      mode: 'conceptual',
      altText: 'Cây phân cấp sâu 5000 tầng kiểm thử giới hạn đệ quy.',
      description: 'Cây kiểm thử tấn công stack overflow.',
      renderDescription: 'TREE: depth-bounded security stress test diagram.',
      visualSpec: {
        tree: {
          root: 'Gốc',
          children: [deepLeaf],
        },
      },
    };

    expect(() => hasPopulatedVisualSpec(deepVisual)).not.toThrow();
    expect(hasPopulatedVisualSpec(deepVisual)).toBe(false);

    // Wide empty tree (>200 siblings) also halts within nodeBudget without crashing
    const wideEmpty = Array.from({ length: 200 }, () => ({ children: [{}, {}] }));
    expect(
      hasPopulatedVisualSpec({
        kind: 'tree',
        visualSpec: { tree: { root: 'Gốc', children: wideEmpty } },
      })
    ).toBe(false);

    // Depth-8 valid leaf is still accepted within maxDepth=8
    let depth8Valid: Record<string, unknown> = { label: 'Valid depth-8 leaf' };
    for (let i = 0; i < 7; i++) {
      depth8Valid = { children: [depth8Valid] };
    }
    expect(
      hasPopulatedVisualSpec({
        kind: 'tree',
        visualSpec: { tree: { root: 'Gốc', children: [depth8Valid] } },
      })
    ).toBe(true);

    // Running full lintDeck on a slide with depth-5000 tree completes cleanly without RangeError
    const maliciousSlide = makeValidSlide(1, 'Buổi 1');
    maliciousSlide.visual = deepVisual as unknown as typeof maliciousSlide.visual;
    const report = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [maliciousSlide],
    });
    expect(report.errorCount).toBe(0);
    expect(report.warnings.some((w: { rule: string }) => w.rule === 'visual-spec')).toBe(true);
  });
});

describe('lint-gem-output v6.2.0 22-gate suite', () => {
  const SAFE_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">' +
    '<defs><linearGradient id="g"><stop offset="0" stop-color="#2E5266"/></linearGradient><rect id="box" width="40" height="40"/></defs>' +
    '<rect width="960" height="540" fill="url(#g)"/>' +
    '<use href="#box" x="10" y="10"/>' +
    '<text x="100" y="100" font-size="18">Clock</text>' +
    '</svg>';

  it('G_layout: validates layout-invalid, layout-variety (>=4 distinct when >=50% content declare), and layout-consecutive (<=2 in a row)', () => {
    // 1. Invalid layout archetype -> error
    const invalidSlide = { ...makeValidSlide(1, 'Buổi 1'), layout: 'split-3col' };
    const invalidRes = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [invalidSlide],
    });
    expect(invalidRes.errorCount).toBe(1);
    expect(invalidRes.errors[0].rule).toBe('layout-invalid');
    expect(invalidRes.metrics.layoutArchetype.status).toBe('FAIL');

    // 2. <4 distinct archetypes AND >2 consecutive -> warn default, error --strict (1 finding per run)
    const monoLayoutSlides = [
      { ...makeValidSlide(1, 'Buổi 1'), layout: 'content-split' },
      { ...makeValidSlide(2, 'Buổi 1'), layout: 'content-split' },
      { ...makeValidSlide(3, 'Buổi 1'), layout: 'content-split' },
      { ...makeValidSlide(4, 'Buổi 1'), layout: 'visual-dominant' },
      { ...makeValidSlide(5, 'Buổi 1'), layout: 'visual-dominant' },
      { ...makeValidSlide(6, 'Buổi 1'), layout: 'cards-grid' },
    ];
    monoLayoutSlides[1].title = 'Ví dụ minh họa số 2';
    (monoLayoutSlides[3] as Record<string, unknown>).miniCheck = { question: 'Q?', answer: 'A' };

    const layoutWarn = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: monoLayoutSlides,
      },
      { strict: false }
    );
    expect(layoutWarn.errorCount).toBe(0);
    expect(new Set(layoutWarn.warnings.map((w: { rule: string }) => w.rule))).toEqual(
      new Set(['layout-variety', 'layout-consecutive'])
    );
    const runWarn = layoutWarn.warnings.find((w: { rule: string }) => w.rule === 'layout-consecutive');
    expect(runWarn.slideNumber).toBe(1);
    expect(runWarn.message).toContain('01–03');
    expect(layoutWarn.metrics.layoutArchetype.status).toBe('WARN');

    const layoutStrict = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: monoLayoutSlides,
      },
      { strict: true }
    );
    expect(layoutStrict.errorCount).toBe(2);
    expect(layoutStrict.metrics.layoutArchetype.status).toBe('FAIL');

    // 3. <50% content slides declaring layout exempts deck-level variety & consecutive checks
    const partialSlides = Array.from({ length: 6 }, (_, i) => {
      const s = makeValidSlide(i + 1, 'Buổi 1') as Record<string, unknown>;
      if (i < 2) s.layout = 'content-split';
      return s;
    });
    const partialRes = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: partialSlides,
      },
      { strict: true }
    );
    expect(partialRes.errorCount).toBe(0);
    expect(partialRes.warningCount).toBe(0);
    expect(partialRes.metrics.layoutArchetype).toMatchObject({ passed: 2, total: 2, status: 'PASS' });
  });

  it('G_svg: enforces svg-unsafe sanitizer rules and svg-text-size (<14) warning', () => {
    expect(checkVisualSvg(SAFE_SVG)).toEqual({ errors: [], warnings: [] });
    expect(checkVisualSvg(123 as unknown as string).errors[0]).toContain('must be a string');
    expect(checkVisualSvg('<div>nope</div>').errors).toContain('must start with "<svg"');
    expect(checkVisualSvg('<svg><rect width="10" height="10"/></svg>').errors).toContain(
      'is missing a viewBox attribute'
    );

    const oversized = `<svg viewBox="0 0 960 540">${'x'.repeat(16500)}</svg>`;
    expect(checkVisualSvg(oversized).errors.some((e: string) => e.includes('16384'))).toBe(true);

    const badPayloads = [
      '<svg viewBox="0 0 100 100"><script>alert(1)</script></svg>',
      '<svg viewBox="0 0 100 100"><foreignObject><div>x</div></foreignObject></svg>',
      '<svg viewBox="0 0 100 100"><image href="x.png"/></svg>',
      '<!DOCTYPE svg><svg viewBox="0 0 100 100"></svg>',
      '<svg viewBox="0 0 100 100"><!ENTITY x "y"></svg>',
      '<svg viewBox="0 0 100 100" onload="alert(1)"></svg>',
      '<svg viewBox="0 0 100 100"><use href="https://evil.test/s.svg#a"/></svg>',
      '<svg viewBox="0 0 100 100"><use xlink:href="https://evil.test/s.svg#a"/></svg>',
      '<svg viewBox="0 0 100 100"><rect fill="url(https://evil.test/a.png)"/></svg>',
      '<svg viewBox="0 0 100 100"><style>@import "x.css";</style></svg>',
      '<svg viewBox="0 0 100 100"><rect style="background:image-set(url(#a) 1x)"/></svg>',
      '<svg viewBox="0 0 100 100"><a href="#ok" xlink:href="javascript:alert(1)"></a></svg>',
    ];
    for (const payload of badPayloads) {
      const slide = makeValidSlide(1, 'Buổi 1');
      (slide.visual as Record<string, unknown>).svg = payload;
      const r = lintDeck({
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [slide],
      });
      expect(r.errors.some((e: { rule: string }) => e.rule === 'svg-unsafe'), `Expected svg-unsafe for: ${payload}`).toBe(true);
      expect(r.metrics.svgSafety.status).toBe('FAIL');
    }

    // Small font-size warning (< 14)
    const smallTextSlide = makeValidSlide(1, 'Buổi 1');
    (smallTextSlide.visual as Record<string, unknown>).svg =
      '<svg viewBox="0 0 960 540"><text x="10" y="30" style="font-size: 11px">Tiny</text></svg>';
    const smallRes = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [smallTextSlide],
    });
    expect(smallRes.errorCount).toBe(0);
    expect(smallRes.warnings[0].rule).toBe('svg-text-size');
    expect(smallRes.metrics.svgSafety.status).toBe('WARN');
  });

  it('G_imageFile: rejects unsafe paths, >5 MiB files, and magic-byte mismatches; warns on missing files; passes valid PNG/JPEG', async () => {
    const dir = await makeTempDir('lint-image-file-');
    const validPng = join(dir, 'wave.png');
    const validJpg = join(dir, 'circuit.jpg');
    const fakePng = join(dir, 'fake.png');
    const hugePng = join(dir, 'huge.png');

    await writeFile(validPng, makePngHeader(960, 540));
    await writeFile(validJpg, makeJpegHeader(960, 540));
    await writeFile(fakePng, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])); // JPEG disguised as .png
    await writeFile(hugePng, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(5 * 1024 * 1024 + 10)]));

    for (const badPath of ['', '/abs.png', '\\win.png', 'C:\\pic.jpg', 'https://x.test/a.png', 'data:image/png;base64,AA', '../escape.png', 'a\0b.png', 'vector.svg']) {
      expect(checkVisualImageFile(badPath, dir).errors.length, `Expected unsafe error for ${JSON.stringify(badPath)}`).toBeGreaterThan(0);
    }
    expect(checkVisualImageFile('fake.png', dir).errors[0]).toContain('magic bytes');
    expect(checkVisualImageFile('huge.png', dir).errors[0]).toContain('5 MiB');
    expect(checkVisualImageFile('missing.png', dir).warnings[0]).toContain('not found');
    expect(checkVisualImageFile('wave.png', null).warnings[0]).toContain('not found');

    const pngSlide = makeValidSlide(1, 'Buổi 1');
    (pngSlide.visual as Record<string, unknown>).imageFile = 'wave.png';
    const jpgSlide = makeValidSlide(2, 'Buổi 1');
    (jpgSlide.visual as Record<string, unknown>).imageFile = 'circuit.jpg';
    const missingSlide = makeValidSlide(3, 'Buổi 1');
    (missingSlide.visual as Record<string, unknown>).imageFile = 'missing.png';
    const unsafeSlide = makeValidSlide(4, 'Buổi 1');
    (unsafeSlide.visual as Record<string, unknown>).imageFile = '../outside.png';

    const okRes = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [pngSlide, jpgSlide],
      },
      { baseDir: dir, strict: true }
    );
    expect(okRes.errorCount).toBe(0);
    expect(okRes.warningCount).toBe(0);
    expect(okRes.metrics.imageFile).toMatchObject({ passed: 2, total: 2, status: 'PASS' });

    const mixRes = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [missingSlide, unsafeSlide],
      },
      { baseDir: dir }
    );
    expect(mixRes.errors[0].rule).toBe('image-file-unsafe');
    expect(mixRes.warnings[0].rule).toBe('image-file-missing');
    expect(mixRes.metrics.imageFile.status).toBe('FAIL');
  });

  it('G_techfig: counts only non-exempt technical-figure candidates, respects case-sensitive FF/IC, and passes when svg/imageFile is present', () => {
    // Non-exempt diagram WITHOUT techfig terms must NOT increment technicalFigure.total
    const nonTechDiagram = makeValidSlide(1, 'Buổi 1');
    expect(isTechnicalFigureCandidate(nonTechDiagram.visual)).toBe(false);

    // Exempt process/flowchart/table with 'mạch' must NOT increment technicalFigure.total
    const exemptProcess = makeValidSlide(2, 'Buổi 1');
    exemptProcess.visual.kind = 'process';
    exemptProcess.visual.description = 'Quy trình mạch cộng bù 2.';

    // Lowercase 'ff' / 'ic' inside prose must NOT trigger CS FF / IC rule
    const lowercaseFalseCheck = makeValidSlide(3, 'Buổi 1');
    lowercaseFalseCheck.visual.description = 'Mô hình offset ff và ic thường không phải linh kiện.';
    expect(isTechnicalFigureCandidate(lowercaseFalseCheck.visual)).toBe(false);

    // Real technical-figure candidates: CI ('xung') and CS ('FF', 'IC')
    const undrawnPulse = makeValidSlide(4, 'Buổi 1');
    undrawnPulse.visual.kind = 'image';
    undrawnPulse.visual.description = 'Giản đồ dạng sóng xung đồng hồ Clock.';
    expect(isUndrawnTechnicalFigure(undrawnPulse.visual)).toBe(true);

    const undrawnFf = makeValidSlide(5, 'Buổi 1');
    undrawnFf.visual.kind = 'diagram';
    undrawnFf.visual.description = 'Ký hiệu phần tử nhớ FF đồng bộ.';
    expect(isUndrawnTechnicalFigure(undrawnFf.visual)).toBe(true);

    const drawnIc = makeValidSlide(6, 'Buổi 1');
    drawnIc.visual.kind = 'circuit';
    drawnIc.visual.description = 'Sơ đồ chân IC đếm 74LS90.';
    (drawnIc.visual as Record<string, unknown>).svg = SAFE_SVG;
    expect(isTechnicalFigureCandidate(drawnIc.visual)).toBe(true);
    expect(isUndrawnTechnicalFigure(drawnIc.visual)).toBe(false);

    const report = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [nonTechDiagram, exemptProcess, lowercaseFalseCheck, undrawnPulse, undrawnFf, drawnIc],
    });
    expect(report.metrics.technicalFigure).toMatchObject({
      passed: 1,
      total: 3,
      status: 'WARN',
    });
    const tfWarnings = report.warnings.filter((w: { rule: string }) => w.rule === 'technical-figure');
    expect(tfWarnings.map((w: { slideNumber: number }) => w.slideNumber)).toEqual([4, 5]);
  });

  it('G_notes_pace & G_teaching: validates spoken words/min, mid-deck checkpoint (by time and by index), and worked-example detection', () => {
    // 1. notes-pace: 110 words / 3 min = 36.7 w/min < 40 -> WARN; 110 words / 2 min = 55 >= 40 -> PASS; no minutes -> skipped
    const slowSlide = { ...makeValidSlide(1, 'Buổi 1'), pacing: { suggestedMinutes: 3 } };
    const fastSlide = { ...makeValidSlide(2, 'Buổi 1'), suggestedMinutes: 2 };
    const noMinSlide = makeValidSlide(3, 'Buổi 1');
    expect(slideMinutes(slowSlide)).toBe(3);
    expect(slideMinutes(fastSlide)).toBe(2);
    expect(slideMinutes(noMinSlide)).toBeNull();

    const paceRes = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [slowSlide, fastSlide, noMinSlide],
    });
    expect(paceRes.metrics.notesPace).toMatchObject({ passed: 1, total: 2, status: 'WARN' });
    expect(paceRes.warnings).toHaveLength(1);
    expect(paceRes.warnings[0]).toMatchObject({ slideNumber: 1, rule: 'notes-pace' });

    // 2. teaching-checkpoint + teaching-worked-example on full deck >= 30 min
    const noMovesSlides = Array.from({ length: 6 }, (_, idx) => ({
      ...makeValidSlide(idx + 1, 'Buổi 1'),
      ...(idx === 0 ? { type: 'quiz', title: 'Kiểm tra đầu giờ' } : {}), // outside middle third!
    }));
    const missingMoves = lintDeck({
      formatLabel: 'JSON (Full deck)',
      isFullDeck: true,
      totalSlidesDeclared: 6,
      deckName: 'No Teaching Moves 45m',
      defaultStyle: { layout: { marginPx: 30 } },
      theme: 'education',
      slides: noMovesSlides,
    });
    expect(missingMoves.metrics.teachingMoves).toMatchObject({ passed: 0, total: 2, status: 'WARN' });
    expect(new Set(missingMoves.warnings.map((w: { rule: string }) => w.rule))).toEqual(
      new Set(['teaching-checkpoint', 'teaching-worked-example'])
    );

    // Time-interval middle third (all slides have minutes, total = 32m -> middle third (10.67, 21.33))
    const timedSlides = Array.from({ length: 6 }, (_, idx) => ({
      ...makeValidSlide(idx + 1, 'Buổi 1'),
      pacing: { suggestedMinutes: idx === 2 ? 12 : 4 }, // total 32 min; slide 3 covers [8, 20) -> overlaps (10.67, 21.33)
      speakerNotes: Array(idx === 2 ? 5 : 2).fill(VALID_SPEAKER_NOTES).join(' '),
      ...(idx === 1 ? { title: 'Bài tập mẫu tính toán số 2' } : {}),
      ...(idx === 2 ? { title: 'Mini-check giữa tiết' } : {}),
    }));
    expect(isWorkedExampleSlide(timedSlides[1])).toBe(true);
    expect(isCheckpointSlide(timedSlides[2])).toBe(true);
    const timedPass = lintDeck(
      {
        formatLabel: 'JSON (Full deck)',
        isFullDeck: true,
        totalSlidesDeclared: 6,
        deckName: 'Timed Teaching Moves Deck',
        defaultStyle: { layout: { marginPx: 30 } },
        theme: 'education',
        slides: timedSlides,
      },
      { strict: true }
    );
    expect(timedPass.errorCount).toBe(0);
    expect(timedPass.warningCount).toBe(0);
    expect(timedPass.metrics.teachingMoves).toMatchObject({ passed: 2, total: 2, status: 'PASS' });
  });

  it('G14 Jaccard>=0.6, G15 widened meta-talk family, and case-insensitive set checks', () => {
    // 1. G14 Jaccard >= 0.6 paraphrase vs < 0.6 distinct
    expect(tokenSet('Sơ đồ khối!').size).toBe(3);
    const sCopy = makeValidSlide(1, 'Buổi 1');
    sCopy.visual.description = 'Sơ đồ khối mô tả bộ đếm đồng bộ 4 bit dùng flip flop JK.';
    sCopy.visual.renderDescription = 'Mô tả sơ đồ khối bộ đếm đồng bộ 4 bit dùng flip flop D.';
    const jac = tokenJaccard(sCopy.visual.description, sCopy.visual.renderDescription);
    expect(jac).toBeGreaterThanOrEqual(0.6);
    expect(jac).toBeLessThan(1.0);

    const g14Res = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [sCopy],
      },
      { strict: true }
    );
    expect(g14Res.errors.some((e: { rule: string }) => e.rule === 'distinct-render-description')).toBe(true);
    expect(g14Res.errors.find((e: { rule: string }) => e.rule === 'distinct-render-description').message).toContain(
      '≥ 0.6'
    );

    // 2. G15 widened patterns in slide face & speakerNotes (NFC/NFD)
    const widenedPhrases = [
      'Nội dung trình bày theo giáo trình chuẩn.',
      'Trong tài liệu phần này được chia làm hai mục.',
      'Dẫn theo tài liệu chuyên ngành điện tử.',
      'Giáo án cho biết chu kỳ làm việc của mạch.',
      'Tài liệu ghi rõ ngưỡng điện áp vào.',
      'Nguồn cho biết giá trị tần số danh định.',
      'Hình vẽ minh họa khái niệm cơ bản về xung.',
      'Slide này trình bày nguyên lý đếm nhị phân.',
    ];
    for (const phrase of widenedPhrases) {
      const nfdSlide = { ...makeValidSlide(1, 'Buổi 1'), speakerNotes: `${phrase.normalize('NFD')} ${VALID_SPEAKER_NOTES}` };
      expect(findNotesMetaTalk(nfdSlide), `Expected notes meta-talk match for: ${phrase}`).not.toBeNull();
      const faceSlide = { ...makeValidSlide(1, 'Buổi 1'), subtitle: phrase };
      expect(findSlideMetaTalk(faceSlide).length, `Expected slide meta-talk match for: ${phrase}`).toBeGreaterThan(0);
    }

    // 3. Case-insensitive set membership vs exact schema-enum validity
    const upperSlide = {
      ...makeValidSlide(1, 'Buổi 1'),
      type: 'TITLE', // invalid exact enum -> slide-type error, but SOURCES_EXEMPT_TYPES matches 'title' case-insensitively (no sources error)
      sources: [],
      visual: {
        kind: 'DIAGRAM', // invalid exact enum -> visual-kind error, but ACADEMIC_VISUAL_KINDS & STRUCTURED_VISUAL_KINDS still match
        mode: 'conceptual',
        altText: 'Sơ đồ kiểm thử chữ hoa.',
        description: 'Sơ đồ kiểm thử.',
        renderDescription: 'FLOWCHART: uppercase kind check.',
        visualSpec: { diagram: { nodes: [{ id: 'A', label: 'A' }] } },
      },
    };
    const caseRes = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [upperSlide],
    });
    const caseErrRules = new Set(caseRes.errors.map((e: { rule: string }) => e.rule));
    expect(caseErrRules.has('slide-type')).toBe(true);
    expect(caseErrRules.has('visual-kind')).toBe(true);
    expect(caseErrRules.has('sources')).toBe(false); // title exempt case-insensitively
    expect(caseRes.metrics.visualSpec).toMatchObject({ passed: 1, total: 1, status: 'PASS' });
  });
});

describe('lint-gem-output v6.2.1 security, SVG gate accuracy & recursion hardening', () => {
  it('[S-P1.1] rejects symlinks escaping baseDir, 0-byte images, and unreadable files without crashing', async () => {
    const baseDir = await makeTempDir('lint-symlink-base-');
    const outsideDir = await makeTempDir('lint-symlink-outside-');

    const outsidePng = join(outsideDir, 'secret.png');
    await writeFile(outsidePng, makePngHeader(400, 300));

    const insidePng = join(baseDir, 'local.png');
    await writeFile(insidePng, makePngHeader(400, 300));

    const escapeLink = join(baseDir, 'escape.png');
    await symlink(outsidePng, escapeLink);

    const danglingEscapeLink = join(baseDir, 'dangling-escape.png');
    await symlink(join(outsideDir, 'missing-secret.png'), danglingEscapeLink);

    const safeInsideLink = join(baseDir, 'alias-local.png');
    await symlink(insidePng, safeInsideLink);

    const emptyPng = join(baseDir, 'empty.png');
    await writeFile(emptyPng, Buffer.alloc(0));

    const unreadablePng = join(baseDir, 'unreadable.png');
    await writeFile(unreadablePng, makePngHeader(400, 300));
    await chmod(unreadablePng, 0o000);

    try {
      const escapeRes = checkVisualImageFile('escape.png', baseDir);
      expect(escapeRes.errors[0]).toContain('resolves outside the JSON directory');

      const danglingEscapeRes = checkVisualImageFile('dangling-escape.png', baseDir);
      expect(danglingEscapeRes.errors[0]).toContain('resolves outside the JSON directory');

      const safeLinkRes = checkVisualImageFile('alias-local.png', baseDir);
      expect(safeLinkRes).toEqual({ errors: [], warnings: [] });

      const emptyRes = checkVisualImageFile('empty.png', baseDir);
      expect(emptyRes.errors[0]).toContain('empty');

      // Unreadable file must never throw an uncaught EACCES exception
      expect(() => checkVisualImageFile('unreadable.png', baseDir)).not.toThrow();
      if (process.getuid && process.getuid() !== 0) {
        expect(checkVisualImageFile('unreadable.png', baseDir).errors.length).toBeGreaterThan(0);
      }

      // Deck-level rule ID check for symlink escape -> image-file-unsafe
      const slide = makeValidSlide(1, 'Buổi 1');
      (slide.visual as Record<string, unknown>).imageFile = 'escape.png';
      const deckReport = lintDeck(
        {
          formatLabel: 'JSON (Stage 4A batch)',
          isFullDeck: false,
          totalSlidesDeclared: null,
          deckName: null,
          defaultStyle: null,
          theme: null,
          slides: [slide],
        },
        { baseDir }
      );
      expect(deckReport.errors.some((e: { rule: string }) => e.rule === 'image-file-unsafe')).toBe(true);
      expect(
        deckReport.errors.find((e: { rule: string }) => e.rule === 'image-file-unsafe')?.message
      ).toContain('resolves outside the JSON directory');
      expect(deckReport.metrics.imageFile.status).toBe('FAIL');
    } finally {
      await chmod(unreadablePng, 0o644).catch(() => {});
    }
  });

  it('[S-P1.1] rejects corrupt 4-byte JPEGs, truncated PNGs, >8192px dimensions, and >25MP decompression bombs with image-file-unsafe', async () => {
    const dir = await makeTempDir('lint-img-bounds-');

    const corrupt4ByteJpg = join(dir, 'corrupt4.jpg');
    const truncatedPng = join(dir, 'truncated.png');
    const widePng = join(dir, 'wide-9000.png');
    const bombJpg = join(dir, 'bomb-65535.jpg');
    const megaPixelPng = join(dir, 'megapixel-26m.png');
    const maxAllowedPng = join(dir, 'valid-4000x4000.png');

    await writeFile(corrupt4ByteJpg, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    await writeFile(truncatedPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]));
    await writeFile(widePng, makePngHeader(8193, 100));
    await writeFile(bombJpg, makeJpegHeader(65535, 65535));
    await writeFile(megaPixelPng, makePngHeader(5100, 5100)); // 26,010,000 > 25,000,000
    await writeFile(maxAllowedPng, makePngHeader(4000, 4000)); // 16,000,000 <= 25,000,000

    expect(checkVisualImageFile('valid-4000x4000.png', dir)).toEqual({ errors: [], warnings: [] });

    for (const badFile of [
      'corrupt4.jpg',
      'truncated.png',
      'wide-9000.png',
      'bomb-65535.jpg',
      'megapixel-26m.png',
    ]) {
      const slide = makeValidSlide(1, 'Buổi 1');
      (slide.visual as Record<string, unknown>).imageFile = badFile;
      const report = lintDeck(
        {
          formatLabel: 'JSON (Stage 4A batch)',
          isFullDeck: false,
          totalSlidesDeclared: null,
          deckName: null,
          defaultStyle: null,
          theme: null,
          slides: [slide],
        },
        { baseDir: dir }
      );
      expect(
        report.errors.some((e: { rule: string }) => e.rule === 'image-file-unsafe'),
        `Expected image-file-unsafe for ${badFile}`
      ).toBe(true);
      expect(report.metrics.imageFile.status).toBe('FAIL');
    }
  });

  it('[S-P1.2] avoids quadratic ReDoS on 50,000 unclosed "<" in visual.svg (< 50 ms)', () => {
    const fiftyKUnclosed = '<svg viewBox="0 0 960 540">' + '<'.repeat(50_000);
    const underCapUnclosed = '<svg viewBox="0 0 960 540">' + '<'.repeat(16_000) + '</svg>';

    const t0 = performance.now();
    const res50k = checkVisualSvg(fiftyKUnclosed);
    const elapsed50k = performance.now() - t0;

    expect(res50k.errors.length).toBeGreaterThan(0);
    expect(res50k.errors[0]).toContain('16384');
    expect(elapsed50k).toBeLessThan(25);

    const t1 = performance.now();
    const res16k = checkVisualSvg(underCapUnclosed);
    const elapsed16k = performance.now() - t1;

    expect(res16k.errors.length).toBeGreaterThan(0);
    expect(elapsed16k).toBeLessThan(25);

    const slide = makeValidSlide(1, 'Buổi 1');
    (slide.visual as Record<string, unknown>).svg = fiftyKUnclosed;
    const tDeck = performance.now();
    const report = lintDeck({
      formatLabel: 'JSON (Stage 4A batch)',
      isFullDeck: false,
      totalSlidesDeclared: null,
      deckName: null,
      defaultStyle: null,
      theme: null,
      slides: [slide],
    });
    const deckElapsed = performance.now() - tDeck;

    expect(report.errors.some((e: { rule: string }) => e.rule === 'svg-unsafe')).toBe(true);
    expect(deckElapsed).toBeLessThan(50);
  });

  it('[P2-1] catches CSS comment/escape obfuscation and child tags in <style>, while allowing url(\'#g1\') and url("#g1")', () => {
    const safeQuotedUrlSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">' +
      '<defs><linearGradient id="g1"><stop offset="0%" stop-color="#2E5266"/></linearGradient></defs>' +
      '<style>.panel { fill: url(\'#g1\'); stroke: url("#g1"); }</style>' +
      '<rect class="panel" width="400" height="200" fill="url(\'#g1\')" style="fill: url(\'#g1\')"/>' +
      '<text x="100" y="100" font-size="18">Clean</text>' +
      '</svg>';
    expect(checkVisualSvg(safeQuotedUrlSvg)).toEqual({ errors: [], warnings: [] });

    const safeSlide = makeValidSlide(1, 'Buổi 1');
    (safeSlide.visual as Record<string, unknown>).svg = safeQuotedUrlSvg;
    const passReport = lintDeck(
      {
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [safeSlide],
      },
      { strict: true }
    );
    expect(passReport.errorCount).toBe(0);
    expect(passReport.warningCount).toBe(0);

    const obfuscatedCssPayloads = [
      '<svg viewBox="0 0 960 540"><style>/*comment*/ @\\69mport "https://evil.test/x.css";</style></svg>',
      '<svg viewBox="0 0 960 540"><style>@/*split*/\\000069 mport url("https://evil.test/x.css");</style></svg>',
      '<svg viewBox="0 0 960 540"><rect style="background: u/*c*/\\72l(https://evil.test/a.png)"/></svg>',
      '<svg viewBox="0 0 960 540"><rect style="width: expr&#x65;ssion(alert(1))"/></svg>',
      '<svg viewBox="0 0 960 540"><rect style="background: \\76 bscript:msgbox(1)"/></svg>',
      '<svg viewBox="0 0 960 540"><rect style="background: \\000076bscript:msgbox(1)"/></svg>',
      '<svg viewBox="0 0 960 540"><style><g id="nested"/></style></svg>',
    ];

    for (const payload of obfuscatedCssPayloads) {
      const slide = makeValidSlide(1, 'Buổi 1');
      (slide.visual as Record<string, unknown>).svg = payload;
      const r = lintDeck({
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [slide],
      });
      expect(
        r.errors.some((e: { rule: string }) => e.rule === 'svg-unsafe'),
        `Expected svg-unsafe for: ${payload}`
      ).toBe(true);
    }
  });

  it('[P2-2, P2-3] blocks quote-paired href smuggling, *:href namespaces, banned SMIL/embed tags, >64 <use>, <use> in <defs>/<symbol>, and invalid viewBox', () => {
    // 64 <use> outside <defs>/<symbol> is allowed
    const uses64 = Array.from({ length: 64 }, (_, i) => `<use href="#b" x="${i}"/>`).join('');
    const valid64Svg = `<svg viewBox="0 0 960 540"><defs><rect id="b" width="5" height="5"/></defs>${uses64}</svg>`;
    expect(checkVisualSvg(valid64Svg)).toEqual({ errors: [], warnings: [] });

    const uses65 = Array.from({ length: 65 }, (_, i) => `<use href="#b" x="${i}"/>`).join('');
    const overCap65Svg = `<svg viewBox="0 0 960 540"><defs><rect id="b" width="5" height="5"/></defs>${uses65}</svg>`;

    const unsafePayloads = [
      '<svg viewBox="0 0 100 100"><use data-a=\' href="#\' href="https://evil.test/s.svg#a"/></svg>',
      '<svg viewBox="0 0 100 100"><use data-a=" href=\'#\" href="https://evil.test/s.svg#a\'"/></svg>',
      '<svg xmlns:xl="http://www.w3.org/1999/xlink" viewBox="0 0 100 100"><use xl:href="https://evil.test/s.svg#a"/></svg>',
      overCap65Svg,
      '<svg viewBox="0 0 100 100"><defs><rect id="a" width="10" height="10"/><use href="#a"/></defs></svg>',
      '<svg viewBox="0 0 100 100"><symbol id="s"><use href="#a"/></symbol></svg>',
      '<svg viewBox="0 0 0 100"><rect width="10" height="10"/></svg>',
      '<svg viewBox="0 0 100 -20"><rect width="10" height="10"/></svg>',
      '<svg viewBox="0 0 100"><rect width="10" height="10"/></svg>',
      '<svg viewBox="0 0 NaN 100"><rect width="10" height="10"/></svg>',
      '<svg viewBox="0 0 100 100"><animate attributeName="href" to="https://evil"/></svg>',
      '<svg viewBox="0 0 100 100"><set attributeName="onload" to="alert(1)"/></svg>',
      '<svg viewBox="0 0 100 100"><iframe/></svg>',
      '<svg viewBox="0 0 100 100"><embed/></svg>',
      '<svg viewBox="0 0 100 100"><object/></svg>',
      '<svg viewBox="0 0 100 100"><discard/></svg>',
    ];

    for (const payload of unsafePayloads) {
      const slide = makeValidSlide(1, 'Buổi 1');
      (slide.visual as Record<string, unknown>).svg = payload;
      const r = lintDeck({
        formatLabel: 'JSON (Stage 4A batch)',
        isFullDeck: false,
        totalSlidesDeclared: null,
        deckName: null,
        defaultStyle: null,
        theme: null,
        slides: [slide],
      });
      expect(
        r.errors.some((e: { rule: string }) => e.rule === 'svg-unsafe'),
        `Expected svg-unsafe for: ${payload.slice(0, 120)}`
      ).toBe(true);
    }
  });

  it('[P2-4] enforces iterative MAX_JSON_DEPTH = 64 in parseJsonDeck and caps hasMiniCheck recursion at depth <= 4', async () => {
    expect(MAX_JSON_DEPTH).toBe(64);

    // 1. 2,000-deep JSON throws clean depth Error (never RangeError)
    const deep2000 = '{"a":'.repeat(2000) + '1' + '}'.repeat(2000);
    let caughtErr: unknown = null;
    try {
      parseJsonDeck(deep2000);
    } catch (err) {
      caughtErr = err;
    }
    expect(caughtErr).toBeInstanceOf(Error);
    expect(caughtErr).not.toBeInstanceOf(RangeError);
    expect((caughtErr as Error).message).toContain('depth');

    // Depth 65 array also fails cleanly
    const deep65 = '['.repeat(65) + ']'.repeat(65);
    expect(() => parseJsonDeck(deep65)).toThrow(/depth/i);

    // Brackets inside JSON string values do NOT count toward JSON nesting depth
    const slideWithManyBracketsInString = makeValidSlide(1, 'Buổi 1');
    slideWithManyBracketsInString.speakerNotes = `${VALID_SPEAKER_NOTES} ${'['.repeat(200)}${']'.repeat(200)}`;
    expect(() =>
      parseJsonDeck(JSON.stringify({ slides: [slideWithManyBracketsInString] }))
    ).not.toThrow();

    // CLI exits cleanly with Parse Error on 2,000-deep JSON file
    const dir = await makeTempDir('lint-deep-json-');
    const deepPath = join(dir, 'deep2000.json');
    await writeFile(deepPath, deep2000, 'utf-8');
    const proc = spawnSync('node', [LINTER_SCRIPT, deepPath, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
    });
    expect(proc.status).toBe(1);
    const cliOut = JSON.parse(proc.stdout);
    expect(cliOut.passed).toBe(false);
    expect(cliOut.parseError).toMatch(/depth/i);

    // 2. hasMiniCheck caps recursion at depth <= 4 without RangeError on 5,000-deep object
    let deepMc: Record<string, unknown> = { question: 'Deep Q?' };
    for (let i = 0; i < 5000; i++) {
      deepMc = { items: [deepMc] };
    }
    expect(() => hasMiniCheck(deepMc)).not.toThrow();
    expect(hasMiniCheck(deepMc)).toBe(false);
    expect(isCheckpointSlide({ type: 'concept', title: 'Khái niệm', miniCheck: deepMc })).toBe(false);

    // Valid shallow miniCheck structures at depth <= 4 still return true
    expect(hasMiniCheck({ question: 'Câu hỏi kiểm tra nhanh?' })).toBe(true);
    expect(hasMiniCheck({ items: [{ questions: [{ text: 'Mini check hợp lệ?' }] }] })).toBe(true);
  });
});






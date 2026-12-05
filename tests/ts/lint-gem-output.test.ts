import { describe, it, expect, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error ESM script module without companion .d.ts
import {
  countWords,
  hasPopulatedVisualSpec,
  lintDeck,
  parseJsonDeck,
  parseMarkdownPrompts,
  LEVEL1_SLIDE_TYPES,
  LEVEL_1_TYPES,
} from '../../scripts/lint-gem-output.mjs';

const REPO_ROOT = resolve(__dirname, '..', '..');
const LINTER_SCRIPT = join(REPO_ROOT, 'scripts', 'lint-gem-output.mjs');

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

const VALID_SPEAKER_NOTES =
  'Xin chào các em sinh viên trong tiết học hôm nay chúng ta cùng phân tích chi tiết cơ chế hoạt động và các nguyên lý nền tảng quan trọng nhất của chủ đề bài giảng này. ' +
  'Trước hết hãy quan sát sơ đồ khối ở bên phải để nhận diện rõ luồng tín hiệu đi qua từng khối chức năng chính cũng như mối quan hệ phụ thuộc giữa các tham số kỹ thuật. ' +
  'Khi nắm vững quy trình này các em sẽ dễ dàng áp dụng vào bài tập thực hành và tránh được những sai sót thường gặp trong quá trình thiết kế hệ thống thực tế.';

function makeValidSlide(slideNumber: number, session: string) {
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
      'So sánh ưu nhược điểm của từng cấu trúc mạch trong điều kiện hoạt động chuẩn.',
      'Tổng hợp các bước kiểm chứng thông số kỹ thuật trước khi triển khai thực tế.',
    ],
    visual: {
      kind: 'diagram',
      mode: 'reconstruct',
      altText: `Sơ đồ khối minh họa cơ chế hoạt động của khối chức năng số ${slideNumber}.`,
      description: `Sơ đồ khối 3 bước minh họa luồng xử lý bài ${slideNumber}.`,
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
  const slides = Array.from({ length: slideCount }, (_, idx) =>
    makeValidSlide(idx + 1, session)
  );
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
    expect(report.version).toBe('v6.0.1 (45-min default)');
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
    expect(report.metrics.bulletCount.label).toBe('Bullet count (4–6 core; 0–6 L1; ≤10 max)');
    expect(report.metrics.bulletCount.status).toBe('PASS');

    // Core content slide with 2 bullets must still trigger a bullet-count warning
    const coreSlide = makeValidSlide(1, 'Buổi 1');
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
    const slideNoStyle = { ...makeValidSlide(1, 'Buổi 1') } as Record<string, unknown>;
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
    expect(report.version).toBe('v6.0.1 (45-min default)');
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

describe('lint-gem-output v6.0.1 golden fixtures & hardening', () => {
  it('passes evals/golden/he_thong_so_dem_45m_v6.stage4a.json with ALL 13 metrics PASS under --strict', () => {
    const goldenV6Path = join(REPO_ROOT, 'evals', 'golden', 'he_thong_so_dem_45m_v6.stage4a.json');
    const report = runLinterCliJson([goldenV6Path, '--strict']);

    expect(report.version).toBe('v6.0.1 (45-min default)');
    expect(report.passed).toBe(true);
    expect(report.slideCount).toBe(10);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);

    const metricEntries = Object.entries(report.metrics) as Array<[string, { status: string }]>;
    expect(metricEntries).toHaveLength(13);
    for (const [key, m] of metricEntries) {
      expect(m.status, `Expected metric "${key}" to be PASS`).toBe('PASS');
    }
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


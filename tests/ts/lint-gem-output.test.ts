import { describe, it, expect, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
// @ts-expect-error ESM script module without companion .d.ts
import { lintDeck } from '../../scripts/lint-gem-output.mjs';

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

describe('lint-gem-output Metric #12 (session-slide-cap)', () => {
  it('passes a 45-min session with 12 slides (Buổi 1)', () => {
    const report = lintDeck(buildParsedDeck(12, 'Buổi 1'));
    expect(report.version).toBe('v5.1.0 (45-min default)');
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

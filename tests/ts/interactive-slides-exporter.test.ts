import { describe, it, expect, afterEach } from 'vitest';
import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { promisify } from 'util';
import {
  exportInteractiveSlidesContent,
  formatInteractiveSlidesContent,
  buildWithInteractiveSlides,
  resolveInteractiveSlidesDir,
  detectInteractiveSlidesProfile,
  parseSequentialNumberedItems,
} from '../../src/slides/index.js';
import type { SlideData } from '../../src/schema-validator.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(__dirname, '..', '..');
const CLI_PATH = join(REPO_ROOT, 'dist', 'cli.js');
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

function buildSampleInteractiveDeck(): SlideData {
  return {
    deckName: 'Bài 4 – Hệ tuần tự <HVHQ & CĐR 1>',
    totalSlides: 3,
    courseMetadata: {
      institution: 'Học viện Hải quân',
      course: 'Kỹ thuật số',
      targetOutcome: 'CĐR 1',
    },
    slides: [
      {
        slideNumber: 1,
        title: 'Mạch tuần tự đồng bộ & không đồng bộ',
        type: 'title',
        layout: 'hero-cover',
        bulletsOnSlide: ['Học viện Hải quân – CĐR 1', 'Kiến trúc tổng quan'],
        speakerNotes: 'Chào mừng các học viên đến với bài giảng mạch tuần tự và phần tử nhớ.',
      },
      {
        slideNumber: 2,
        title: 'Kiểm tra cuối giờ – Mạch dãy & Bộ đếm',
        type: 'quiz',
        layout: 'quiz-card',
        bulletsOnSlide: [
          '1. Vì sao bộ đếm không đồng bộ bị trễ tích lũy?',
          '2. Bộ đếm 3 Flip-Flop biểu diễn tối đa bao nhiêu trạng thái?',
          '3. Đặc trưng cơ bản của mạch logic dãy là gì?',
        ],
        visual: {
          kind: 'table',
          description: 'Bảng lựa chọn 3 câu trắc nghiệm',
          altText: 'Bảng lựa chọn A/B/C/D',
          visualSpec: {
            table: {
              columns: ['Câu', 'A', 'B', 'C', 'D'],
              rows: [
                ['1', 'Xung chung', 'CLK nối tiếp qua từng tầng', 'Không có CLK', 'Tần số gấp đôi'],
                ['2', '4 trạng thái', '6 trạng thái', '8 trạng thái (2³)', '16 trạng thái'],
                ['3', 'Vòng hồi tiếp nhớ trạng thái', 'Không có nhớ', 'Chỉ dùng AND/OR', 'Tĩnh hoàn toàn'],
              ],
            },
          },
        } as never,
        miniCheck: {
          question: 'Chọn đáp án đúng cho 3 câu hỏi trên',
          answer:
            '1. B – Vì CLK nối tiếp qua từng tầng tạo trễ truyền dẫn cộng dồn. 2. C – 2³ = 8. 3. A – Vòng hồi tiếp đưa trạng thái hiện tại về ngõ vào.',
        },
        sources: ['Giáo trình Kỹ thuật số, Chương 4'],
        speakerNotes:
          'Các em lần lượt phân tích từng câu trắc nghiệm về xung CLK, công thức 2 mũ n và vòng hồi tiếp.',
      },
      {
        slideNumber: 3,
        title: 'Xung đồng hồ và Ký hiệu Flip-Flop',
        type: 'diagram',
        layout: 'visual-dominant',
        bulletsOnSlide: ['1. Cạnh lên dương kích hoạt chuyển trạng thái tại CK', '2. Vòng tròn nhỏ chỉ tín hiệu tích cực thấp'],
        visual: {
          kind: 'circuit',
          description: 'Ký hiệu Flip-Flop với sườn xung và ngõ điều khiển',
          altText: 'Sơ đồ Flip-Flop với <script>alert(1)</script> được làm sạch',
          caption: 'Sơ đồ khối Flip-Flop JK kích cạnh dương.',
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300"><script>alert(1)</script><rect width="600" height="300" fill="#FFFFFF"/><text x="30" y="50" font-size="22" fill="#2E5266">CLK Rising Edge</text></svg>',
        } as never,
        rememberBox: {
          label: 'GHI NHỚ',
          items: ['Ngõ vào Pr và CL tích cực mức thấp (mức 0) tác động bất đồng bộ.'],
        } as never,
        sources: ['Giáo trình Kỹ thuật số, Hình 4.2'],
        speakerNotes:
          'Các em quan sát ký hiệu tam giác tại chân CK biểu diễn kích hoạt theo sườn xung dương.',
      },
    ],
  };
}

describe('interactive-slides-exporter (v6.3.0 loose composition)', () => {
  it('parses sequential numbered answers preserving "2³ = 8." and emits compliant 4-marker content.md', async () => {
    const seq = parseSequentialNumberedItems(
      '1. B – CLK nối tiếp. 2. C – 2³ = 8. 3. A – Vòng hồi tiếp.'
    );
    expect(seq).toEqual([
      { num: 1, text: 'B – CLK nối tiếp.' },
      { num: 2, text: 'C – 2³ = 8.' },
      { num: 3, text: 'A – Vòng hồi tiếp.' },
    ]);

    const deck = buildSampleInteractiveDeck();
    expect(detectInteractiveSlidesProfile(deck)).toBe('hvhq');

    const res = await formatInteractiveSlidesContent(deck);
    expect(res.profile).toBe('hvhq');
    expect(res.lang).toBe('vi');
    expect(res.quizzes).toBe(3);

    // Exact 4 markers
    expect(res.content).toContain('@@META@@');
    expect(res.content).toContain('@@TITLE@@\nBài 4 – Hệ tuần tự <HVHQ & CĐR 1>\n'); // raw unescaped title
    expect(res.content).toContain('@@THEME_OVERRIDE@@');
    expect(res.content).toContain('@@SLIDES@@');

    const slidesRegion = res.content.split('@@SLIDES@@')[1];
    // Zero inline #hex inside style="..." attributes on <section>
    expect(slidesRegion).not.toMatch(/style\s*=\s*(?:"[^"]*#[0-9a-fA-F]{3,8}[^"]*"|'[^']*#[0-9a-fA-F]{3,8}[^']*')/);

    // Slide 01 uses <h1> and injects random-picker for HVHQ profile
    const sections = slidesRegion.match(/<section\b[^>]*>[\s\S]*?<\/section>/g) || [];
    expect(sections.length).toBe(5); // Title (<section class="slide-center">) + 3 split quizzes + Circuit slide (GHI NHỚ)
    expect(sections[0]).toContain('<h1>');
    expect(sections[0]).toContain('data-widget="random-picker"');

    // Rule: max 1 exercise widget per <section>, and <aside class="notes"> on every slide after slide 0
    for (let i = 0; i < sections.length; i++) {
      const quizWidgets = sections[i].match(/data-widget="quiz"/g) || [];
      expect(quizWidgets.length).toBeLessThanOrEqual(1);
      if (i > 0) {
        expect(sections[i]).toContain('<aside class="notes">');
      }
    }

    // Equation integrity preserved inside quiz config
    expect(slidesRegion).toContain('2³ = 8.');

    // SVG XSS stripped in encoded base64 diagram image
    const svgMatch = slidesRegion.match(/src="data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"/);
    expect(svgMatch).not.toBeNull();
    const decodedSvg = Buffer.from(svgMatch![1], 'base64').toString('utf-8');
    expect(decodedSvg).toContain('CLK Rising Edge');
    expect(decodedSvg).not.toContain('<script');

    // Last section satisfies Rule 10 via GHI NHỚ
    expect(sections[sections.length - 1]).toContain('GHI NHỚ');

    // General profile omits HVHQ logo/random-picker and auto-appends Tổng kết summary when missing
    const generalDeck: SlideData = {
      deckName: 'Toán rời rạc',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Đồ thị vô hướng',
          type: 'title',
          bulletsOnSlide: ['Tổng quan đồ thị'],
          speakerNotes: 'Mở đầu bài giảng đồ thị.',
        },
      ],
    };
    expect(detectInteractiveSlidesProfile(generalDeck)).toBe('general');
    const genRes = await formatInteractiveSlidesContent(generalDeck);
    expect(genRes.profile).toBe('general');
    expect(genRes.sections).toBe(2);
    expect(genRes.content).toContain('"logo":"none"');
    expect(genRes.content).toContain('Tổng kết');
    expect(genRes.content).not.toContain('data-widget="random-picker"');
  });

  it('rejects escaping imageFile symlinks and strips dangerous template tokens', async () => {
    const baseDir = await makeTempDir('is-base-');
    const outsideDir = await makeTempDir('is-outside-');
    const secretPng = join(outsideDir, 'secret.png');
    await writeFile(secretPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const evilLink = join(baseDir, 'escape.png');
    await symlink(secretPng, evilLink);

    const deck: SlideData = {
      deckName: 'Security {{SLIDES}} @@META@@ Test',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Slide @@SLIDES@@ Title',
          type: 'concept',
          bulletsOnSlide: ['Kiểm tra symlink escape'],
          visual: {
            kind: 'image',
            description: 'Mô tả hình thay thế an toàn',
            altText: 'Symlink bị chặn',
            imageFile: 'escape.png',
          } as never,
          sources: ['Spec'],
          speakerNotes: 'Kiểm tra an toàn đường dẫn.',
        },
      ],
    };

    const res = await formatInteractiveSlidesContent(deck, { baseDir });
    expect(res.content).not.toContain('data:image/png;base64,');
    // Forbidden template marker tokens in text were neutered
    const markerCount = (res.content.match(/@@SLIDES@@/g) || []).length;
    expect(markerCount).toBe(1);
    expect(res.content).not.toContain('{{SLIDES}}');
  });

  it('builds via buildWithInteractiveSlides and CLI export/convert with mock interactive-slides engine, failing cleanly when missing', async () => {
    const workDir = await makeTempDir('is-cli-verify-');
    const mockEngineDir = join(workDir, 'interactive-slides');
    await mkdir(join(mockEngineDir, 'scripts'), { recursive: true });
    const callLogPath = join(workDir, 'calls.log');

    await writeFile(
      join(mockEngineDir, 'scripts', 'build.mjs'),
      `import fs from 'node:fs';
const a = process.argv.slice(2);
const out = a[a.indexOf('--out') + 1];
const c = a[a.indexOf('--content') + 1];
fs.appendFileSync(${JSON.stringify(callLogPath)}, 'build.mjs:' + a.join(' ') + '\\n');
fs.writeFileSync(out, '<!DOCTYPE html><html><head><title>Mock</title></head><body>' + fs.readFileSync(c, 'utf8') + '</body></html>');
`,
      'utf-8'
    );
    await writeFile(
      join(mockEngineDir, 'scripts', 'validate.mjs'),
      `import fs from 'node:fs';
fs.appendFileSync(${JSON.stringify(callLogPath)}, 'validate.mjs:' + process.argv.slice(2).join(' ') + '\\n');
`,
      'utf-8'
    );
    await writeFile(
      join(mockEngineDir, 'scripts', 'check_logic.mjs'),
      `import fs from 'node:fs';
fs.appendFileSync(${JSON.stringify(callLogPath)}, 'check_logic.mjs:' + process.argv.slice(2).join(' ') + '\\n');
`,
      'utf-8'
    );

    expect(resolveInteractiveSlidesDir(mockEngineDir)).toBeTruthy();
    expect(() => resolveInteractiveSlidesDir(join(workDir, 'missing-dir'))).toThrow(/Invalid interactive-slides/);

    const deck = buildSampleInteractiveDeck();
    const contentPath = join(workDir, 'exported.content.md');
    const exported = await exportInteractiveSlidesContent(deck, contentPath);
    expect(existsSync(exported.path)).toBe(true);

    const builtHtmlPath = join(workDir, 'built.html');
    const built = await buildWithInteractiveSlides(exported.path, builtHtmlPath, {
      interactiveSlidesDir: mockEngineDir,
      profile: exported.profile,
      strict: true,
    });
    expect(built.builderUsed).toBe('build.mjs');
    expect(built.validated).toBe(true);
    expect(built.logicChecked).toBe(true);
    expect(existsSync(builtHtmlPath)).toBe(true);

    const callsTxt = await readFile(callLogPath, 'utf-8');
    expect(callsTxt).toContain('build.mjs:');
    expect(callsTxt).toContain('validate.mjs:');
    expect(callsTxt).toContain('--strict');
    expect(callsTxt).toContain('check_logic.mjs:');

    // CLI export --target interactive-slides + convert -f html --html-engine interactive-slides
    const inputJsonPath = join(workDir, 'deck.json');
    await writeFile(inputJsonPath, JSON.stringify(deck, null, 2), 'utf-8');

    const cliContentOut = join(workDir, 'cli.content.md');
    const cliBuiltHtmlOut = join(workDir, 'cli_export.html');
    const expCli = await execFileAsync(process.execPath, [
      CLI_PATH,
      'export',
      inputJsonPath,
      '--target',
      'interactive-slides',
      '-o',
      cliContentOut,
      '--interactive-slides-dir',
      mockEngineDir,
      '--build-html',
      cliBuiltHtmlOut,
      '--lenient',
    ]);
    expect(expCli.stdout).toContain('Exported');
    expect(existsSync(cliContentOut)).toBe(true);
    expect(existsSync(cliBuiltHtmlOut)).toBe(true);

    const cliConvertHtmlOut = join(workDir, 'cli_convert.html');
    const convCli = await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      inputJsonPath,
      '--format',
      'html',
      '--html-engine',
      'interactive-slides',
      '--interactive-slides-dir',
      mockEngineDir,
      '-o',
      cliConvertHtmlOut,
      '--lenient',
    ]);
    expect(convCli.stdout).toContain('converted successfully');
    expect(convCli.stdout).toContain('interactive-slides');
    expect(existsSync(cliConvertHtmlOut)).toBe(true);

    // Requesting interactive-slides engine when engine does not exist fails cleanly
    let failedMissing = false;
    try {
      await execFileAsync(process.execPath, [
        CLI_PATH,
        'convert',
        inputJsonPath,
        '--format',
        'html',
        '--html-engine',
        'interactive-slides',
        '--interactive-slides-dir',
        join(workDir, 'nonexistent-is'),
        '-o',
        join(workDir, 'never.html'),
        '--lenient',
      ]);
    } catch {
      failedMissing = true;
    }
    expect(failedMissing).toBe(true);
  });
});

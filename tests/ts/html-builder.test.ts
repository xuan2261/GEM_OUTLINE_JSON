import { describe, it, expect, afterEach } from 'vitest';
import { createHash } from 'crypto';
import { mkdtemp, writeFile, readFile, rm, access, readdir } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import {
  HtmlBuilder,
  buildHtmlDeck,
  escapeHtml,
  sanitizeSvg,
  hasNativeHtmlVisual,
  exportPptMasterHandoff,
  formatPptMasterHandoff,
} from '../../src/slides/index.js';
import { Pipeline } from '../../src/pipeline.js';
import { normalizeDeck } from '../../src/normalizer.js';
import type { SlideData } from '../../src/schema-validator.js';
import type { GeneratorResult } from '../../src/visual/base-generator.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(__dirname, '..', '..');
const GOLDEN_PATH = join(REPO_ROOT, 'evals', 'golden', 'ky_thuat_xung_mini.stage4a.json');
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

describe('HtmlBuilder security, offline CSP, and classroom interactivity', () => {
  it('emits zero CDN URLs and matches exact SHA-256 CSP script hash', async () => {
    const rawGolden = JSON.parse(await readFile(GOLDEN_PATH, 'utf-8')) as SlideData;
    const deck = normalizeDeck(rawGolden);

    const builder = new HtmlBuilder({ theme: 'education' });
    const html = await builder.build(deck);

    // (a) Zero CDN / external HTTP(S) URLs in tags, imports, or src/href attributes
    expect(html).not.toMatch(/<link\b[^>]*https?:\/\//i);
    expect(html).not.toMatch(/<script\b[^>]*\bsrc\s*=/i);
    expect(html).not.toMatch(/@import\s+(?:url\()?["']?https?:\/\//i);
    expect(html).not.toMatch(/\bsrc\s*=\s*["']https?:\/\//i);
    expect(html).not.toMatch(/https?:\/\//i);

    // System Vietnamese Unicode font stack present
    expect(html).toContain("'Segoe UI', 'Roboto', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif");

    // (b) Strict CSP directives + exact SHA-256 hash of inline <script>
    const cspMetaMatch = html.match(
      /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i
    );
    expect(cspMetaMatch).not.toBeNull();
    const csp = cspMetaMatch![1];
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("style-src 'unsafe-inline'");
    expect(csp).toContain('img-src data:');
    expect(csp).toContain("font-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("form-action 'none'");

    const hashMatch = csp.match(/script-src\s+'sha256-([^']+)'/);
    expect(hashMatch).not.toBeNull();

    const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(scriptMatches.length).toBe(1);
    const inlineJs = scriptMatches[0][1];
    const computedHash = createHash('sha256').update(inlineJs, 'utf8').digest('base64');
    expect(hashMatch![1]).toBe(computedHash);

    // Zero inline DOM event handlers (required under strict script-src SHA-256 CSP)
    const htmlWithoutScript = html.replace(/<script>[\s\S]*?<\/script>/g, '');
    expect(htmlWithoutScript).not.toMatch(/\son[a-z]+\s*=/i);

    // Reasonable offline size budget (< 500 KB)
    expect(Buffer.byteLength(html, 'utf-8')).toBeLessThan(500 * 1024);
  });

  it('escapes all XSS payloads in slide fields and sanitizes malicious SVGs with base64 img defense-in-depth', async () => {
    const dir = await makeTempDir('j2s-html-xss-');
    const evilSvgPath = join(dir, 'evil.svg');
    const evilSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" onload="alert(1)">
  <script>alert('svg-xss')</script>
  <rect width="100" height="100" onclick="alert(2)" onmouseover = "alert(3)" />
  <a xlink:href="javascript:alert(4)" href="javascript:alert(5)"><text x="10" y="20">Safe Label</text></a>
  <foreignObject width="100" height="50"><body><script>evil()</script></body></foreignObject>
</svg>`;
    await writeFile(evilSvgPath, evilSvg, 'utf-8');

    // Direct sanitizeSvg unit verification
    const cleanedSvg = sanitizeSvg(evilSvg);
    expect(cleanedSvg).not.toMatch(/<script/i);
    expect(cleanedSvg).not.toMatch(/\bon[a-z]+\s*=/i);
    expect(cleanedSvg).not.toMatch(/javascript:/i);
    expect(cleanedSvg).not.toMatch(/<foreignObject/i);
    expect(cleanedSvg).toContain('Safe Label');

    // Direct escapeHtml verification
    expect(escapeHtml(`<script>alert(1)</script><img onerror=alert(1)>`)).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;&lt;img onerror=alert(1)&gt;'
    );

    const xssDeck: SlideData = {
      deckName: 'Deck <script>alert(1)</script>',
      totalSlides: 2,
      slides: [
        {
          slideNumber: 1,
          title: 'XSS Title <script>alert(1)</script>',
          type: 'concept',
          session: '<img src=x onerror=alert(1)>',
          section: 'javascript:alert(1)',
          coveredKUs: ['KU-<script>x</script>'],
          bulletsOnSlide: [
            '<script>alert(1)</script>',
            '<img src=x onerror=alert(1)>',
            'javascript:alert(1)',
          ],
          definitionBox: {
            label: '<b>DEF</b>',
            text: '<script>steal()</script>',
          },
          rememberBox: {
            label: '<i>REM</i>',
            items: ['<img onerror=alert(9)>'],
          },
          guidingQuestions: [
            { type: 'check', question: '<script>q()</script>', purpose: '<img onerror=p()>' },
          ],
          commonMistakes: ['<script>m()</script>'],
          speakerNotes: 'Notes <script>alert("notes")</script> <img onerror=alert(1)>',
          sources: ['javascript:alert(1) <script>s()</script>'],
          visual: {
            kind: 'diagram',
            description: '<script>v()</script>',
            altText: '" onmouseover="alert(1)" <script>a()</script>',
            caption: '<img onerror=alert(8)>',
          },
        },
        {
          slideNumber: 2,
          title: 'Table XSS',
          type: 'table',
          visual: {
            kind: 'table',
            altText: 'Safe table',
            visualSpec: {
              table: {
                columns: ['<b>Col</b>', '<script>c()</script>'],
                rows: [['<img onerror=alert(1)>', 'javascript:alert(1)']],
              },
            },
          },
          speakerNotes: 'Safe',
          sources: ['Book'],
        },
      ],
    };

    const visualMap = new Map<number, GeneratorResult>([
      [1, { path: evilSvgPath, format: 'svg', width: 400, height: 200 }],
    ]);

    const builder = new HtmlBuilder();
    const html = await builder.build(xssDeck, visualMap);

    // Only the single trusted controller <script> tag may exist
    const scriptTags = html.match(/<script\b/gi) || [];
    expect(scriptTags.length).toBe(1);

    // No raw unescaped XSS HTML payloads anywhere outside script
    const withoutController = html.replace(/<script>[\s\S]*?<\/script>/g, '');
    expect(withoutController).not.toContain('<script>alert(1)</script>');
    expect(withoutController).not.toMatch(/<img\b[^>]*\bonerror\s*=/i);
    // Verify no HTML element carries an actual unescaped on*= event handler or javascript: href/src
    const htmlTags = withoutController.match(/<[a-z][^>]*>/gi) || [];
    for (const tag of htmlTags) {
      const attrNamesOnly = tag.replace(/="[^"]*"/g, '=""').replace(/='[^']*'/g, "=''");
      expect(attrNamesOnly).not.toMatch(/\son[a-z]+\s*=/i);
      expect(tag).not.toMatch(/\b(?:href|src)\s*=\s*["']\s*javascript:/i);
    }
    expect(withoutController).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(withoutController).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(withoutController).toContain('alt="&quot; onmouseover=&quot;alert(1)&quot;');

    // SVG embedded via data:image/svg+xml;base64 and sanitized payload inside decoded SVG
    const imgMatch = withoutController.match(/src="data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"/);
    expect(imgMatch).not.toBeNull();
    const decodedSvg = Buffer.from(imgMatch![1], 'base64').toString('utf-8');
    expect(decodedSvg).not.toMatch(/<script/i);
    expect(decodedSvg).not.toMatch(/\bon[a-z]+\s*=/i);
    expect(decodedSvg).not.toMatch(/javascript:/i);
    expect(decodedSvg).not.toMatch(/<foreignObject/i);
    expect(decodedSvg).toContain('Safe Label');
  });

  it('renders interactive MCQ, presenter notes, TỰ HỌC badge, native tables/lists, timer seeds, dark theme, and print CSS', async () => {
    const deck: SlideData = {
      deckName: 'Interactive Academic Suite',
      totalSlides: 4,
      slides: [
        {
          slideNumber: 1,
          title: 'Kiểm tra trắc nghiệm',
          type: 'quiz',
          session: 'Buổi 1',
          section: 'S1 - Kiểm tra',
          coveredKUs: ['KU-01', 'KU-02'],
          bulletsOnSlide: [
            'Câu hỏi: Chọn đáp án đúng về hằng số thời gian RC',
            'A. τ = R + C',
            'B. τ = R / C',
            'C. τ = R × C',
            'D. τ = 1 / (R × C)',
          ],
          miniCheck: {
            question: 'Công thức hằng số thời gian',
            answer: 'C (τ = R × C)',
            hint: 'Đơn vị là giây (Ω × F = s)',
          },
          guidingQuestions: [
            {
              type: 'prediction',
              question: 'Nếu tăng R gấp đôi thì τ thay đổi thế nào?',
              purpose: 'Củng cố trực giác tuyến tính',
              timing: 'after_diagram',
            },
          ],
          commonMistakes: ['Nhầm công thức τ = RC với fc = 1/(2πRC)'],
          speakerNotes: 'Cho sinh viên 60 giây suy nghĩ và giơ thẻ đáp án.',
          sources: ['Giáo trình Kỹ thuật xung – Trang 14'],
          // No pacing.suggestedMinutes -> quiz defaults to 60s
        },
        {
          slideNumber: 2,
          title: 'Bài tập tự luận',
          type: 'exercise',
          selfReadingHint: true,
          selfReadingNote: 'Tự làm thêm bài 1.5 và 1.6 trong sách bài tập.',
          bulletsOnSlide: ['Tính τ khi R = 10 kΩ, C = 100 nF', 'Vẽ dạng sóng Vout'],
          definitionBox: {
            label: 'ĐỊNH NGHĨA CHUẨN',
            text: 'Hằng số thời gian đặc trưng cho tốc độ quá độ nạp xả của mạch RC.',
          },
          rememberBox: {
            label: 'GHI NHỚ',
            items: ['τ ≥ 5·tx → tích phân', 'τ ≤ 0,1·tx → vi phân'],
          },
          visual: {
            kind: 'comparison',
            altText: 'Bảng so sánh',
            visualSpec: {
              comparison: {
                title: 'So sánh 2 chế độ',
                features: ['Điều kiện', 'Áp ra'],
                items: [
                  { name: 'Tích phân', features: { 'Điều kiện': 'τ ≫ tx', 'Áp ra': 'Trên C' } },
                  { name: 'Vi phân', features: { 'Điều kiện': 'τ ≪ tx', 'Áp ra': 'Trên R' } },
                ],
              },
            },
          },
          speakerNotes: 'Cho 5 phút làm bài tập tại lớp.',
          sources: ['Sách bài tập K18000'],
          // No pacing.suggestedMinutes -> exercise defaults to 300s
        },
        {
          slideNumber: 3,
          title: 'Danh sách kiểm tra thực hành',
          type: 'tool',
          pacing: { suggestedMinutes: 3.5, basis: 'base rate' },
          bulletsOnSlide: ['Chuẩn bị môi trường mô phỏng Proteus'],
          visual: {
            kind: 'list',
            altText: 'Các bước thực hành',
            visualSpec: {
              list: {
                title: 'Quy trình 3 bước',
                ordered: true,
                items: ['Mở Proteus', 'Đặt linh kiện R và C', 'Đo dạng sóng bằng Oscilloscope'],
              },
            },
          },
          speakerNotes: 'Hướng dẫn thao tác nhanh trên màn chiếu.',
          sources: ['Tài liệu thực hành Proteus'],
        },
        {
          slideNumber: 4,
          title: 'Ôn tập bài cũ MCQ',
          type: 'check_previous_mcq',
          bulletsOnSlide: ['A) Đúng', 'B) Sai'],
          speakerNotes: 'Kiểm tra bài cũ 1 phút.',
          sources: ['Bài trước'],
        },
      ],
    };

    const outDir = await makeTempDir('j2s-html-build-');
    const outFile = join(outDir, 'dark-deck.html');
    const buildRes = await buildHtmlDeck(deck, new Map(), outFile, { theme: 'dark' });

    expect(buildRes.slides).toBe(4);
    expect(buildRes.bytes).toBeGreaterThan(2000);
    const html = await readFile(outFile, 'utf-8');

    // Interactive MCQ cards & reveal button
    expect(html).toContain('class="mcq-block" data-correct="C"');
    expect(html).toContain('data-option="A"');
    expect(html).toContain('data-option="D"');
    expect(html).toContain('Hiện đáp án');
    expect(html).toContain('C (τ = R × C)');

    // Presenter Notes content (speakerNotes, guidingQuestions, commonMistakes, coveredKUs, pacing)
    expect(html).toContain('Cho sinh viên 60 giây suy nghĩ và giơ thẻ đáp án.');
    expect(html).toContain('Nếu tăng R gấp đôi thì τ thay đổi thế nào?');
    expect(html).toContain('Nhầm công thức τ = RC với fc = 1/(2πRC)');
    expect(html).toContain('KU-01');
    expect(html).toContain('KU-02');
    expect(html).toContain('3.5 phút');

    // TỰ HỌC badge, definitionBox, rememberBox, Nguồn footer
    expect(html).toContain('TỰ HỌC');
    expect(html).toContain('Tự làm thêm bài 1.5 và 1.6 trong sách bài tập.');
    expect(html).toContain('ĐỊNH NGHĨA CHUẨN');
    expect(html).toContain('GHI NHỚ');
    expect(html).toContain('<strong>Nguồn:</strong> Giáo trình Kỹ thuật xung – Trang 14');

    // Native semantic HTML table (comparison) & ordered list (list)
    expect(html).toContain('<table class="native-table">');
    expect(html).toContain('<th scope="col">Tích phân</th>');
    expect(html).toContain('<ol class="native-list"><li>Mở Proteus</li>');

    // Countdown timer seeds: slide 1 quiz=60, slide 2 exercise=300, slide 3 pacing 3.5m=210, slide 4 check_previous_mcq=60
    expect(html).toContain('data-slide-number="1" data-slide-type="quiz" data-timer-seconds="60"');
    expect(html).toContain('data-slide-number="2" data-slide-type="exercise" data-timer-seconds="300"');
    expect(html).toContain('data-slide-number="3" data-slide-type="tool" data-timer-seconds="210"');
    expect(html).toContain('data-slide-number="4" data-slide-type="check_previous_mcq" data-timer-seconds="60"');

    // Dark theme palette applied (#1F2937 background, #F9FAFB text)
    expect(html).toContain('--bg:#1F2937');
    expect(html).toContain('--text:#F9FAFB');

    // Print / PDF CSS rules
    expect(html).toContain('@page');
    expect(html).toContain('size: 13.333in 7.5in;');
    expect(html).toContain('@media print');
  });
});

describe('Pipeline E2E (format: html & both) on golden Stage 4A fixture', () => {
  it('runs Pipeline with format=html on ky_thuat_xung_mini, skipping Puppeteer tables while embedding SVG diagrams', async () => {
    const outDir = await makeTempDir('j2s-pipe-html-');
    const htmlOut = join(outDir, 'ky_thuat_xung.html');

    const pipeline = new Pipeline({ format: 'html', strict: true });
    const res = await pipeline.run(GOLDEN_PATH, htmlOut);

    expect(res.success).toBe(true);
    expect(res.outputPath).toBe(htmlOut);
    expect(res.htmlOutputPath).toBe(htmlOut);
    expect(res.slides).toBe(6);
    // Slides 4 and 5 are structured tables (native HTML) -> skipped from batchRouteVisuals!
    // Slides 1 (image), 2 (process), 3 (circuit), 6 (diagram) -> 4 SVG visuals generated.
    expect(res.visuals).toBe(4);

    const visualFiles = await readdir(join(outDir, 'visuals'));
    expect(visualFiles.some((f) => f.includes('table_slide4'))).toBe(false);
    expect(visualFiles.some((f) => f.includes('table_slide5'))).toBe(false);
    expect(visualFiles.some((f) => f.includes('circuit_slide3'))).toBe(true);
    expect(visualFiles.some((f) => f.includes('diagram_slide6'))).toBe(true);

    const html = await readFile(htmlOut, 'utf-8');
    expect(Buffer.byteLength(html, 'utf-8')).toBeLessThan(500 * 1024);

    // Native HTML tables rendered for Slide 4 & Slide 5
    expect(html).toContain('Tiêu chí so sánh');
    expect(html).toContain('Mạch vi phân RC');
    expect(html).toContain('Tỉ số τ / tx');

    // Slide 5 interactive MCQ + miniCheck.question answer reveal
    expect(html).toContain('class="mcq-block" data-correct="C"');
    expect(html).toContain('Hiện đáp án');
    expect(html).toContain('Lấy Vout trên tụ C và τ = 10 ms ≥ 5 × tx');

    // Slide 6 TỰ HỌC badge & rememberBox
    expect(html).toContain('TỰ HỌC');
    expect(html).toContain('Tụ tích phân (Vout trên C, τ ≫ tx)');

    // Embedded sanitized SVG images for diagram/circuit/process
    expect(html).toContain('src="data:image/svg+xml;base64,');

    // Helper predicate sanity check on golden slides
    const rawGolden = JSON.parse(await readFile(GOLDEN_PATH, 'utf-8')) as SlideData;
    expect(hasNativeHtmlVisual(rawGolden.slides[3])).toBe(true); // slide 4 table
    expect(hasNativeHtmlVisual(rawGolden.slides[4])).toBe(true); // slide 5 table
    expect(hasNativeHtmlVisual(rawGolden.slides[2])).toBe(false); // slide 3 circuit
  });

  it('runs Pipeline with format=both and emits both valid PPTX and offline HTML', async () => {
    const outDir = await makeTempDir('j2s-pipe-both-');
    const outTarget = join(outDir, 'lecture.pptx');

    const pipeline = new Pipeline({ format: 'both', skipVisuals: true, strict: true });
    const res = await pipeline.run(GOLDEN_PATH, outTarget);

    expect(res.success).toBe(true);
    expect(res.outputPath).toBe(join(outDir, 'lecture.pptx'));
    expect(res.htmlOutputPath).toBe(join(outDir, 'lecture.html'));
    expect(res.slides).toBe(6);

    const pptxBytes = await readFile(res.outputPath!);
    expect(pptxBytes[0]).toBe(0x50); // 'P'
    expect(pptxBytes[1]).toBe(0x4b); // 'K'

    const html = await readFile(res.htmlOutputPath!, 'utf-8');
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('BÀI 1: KỸ THUẬT XUNG VÀ MẠCH BIẾN ĐỔI XUNG RC');
  });
});

describe('ppt-master read-only handoff exporter & CLI integration', () => {
  it('formats and exports deterministic ppt-master handoff preserving all KUs, pacing, visuals, OMML hints, sources, and notes', async () => {
    const rawGolden = JSON.parse(await readFile(GOLDEN_PATH, 'utf-8')) as SlideData;
    const normalized = normalizeDeck(rawGolden);

    const md1 = formatPptMasterHandoff(normalized);
    const md2 = formatPptMasterHandoff(normalized);
    // Strictly deterministic (byte-for-byte identical across invocations)
    expect(md1).toBe(md2);

    const outDir = await makeTempDir('j2s-ppt-master-');
    const handoffPath = join(outDir, 'ky-thuat-xung-ppt-master-handoff.md');
    const res = await exportPptMasterHandoff(normalized, handoffPath);

    expect(res.path).toBe(handoffPath);
    expect(res.slides).toBe(6);
    expect(res.markdown).toBe(md1);

    const onDisk = await readFile(handoffPath, 'utf-8');
    expect(onDisk).toBe(md1);

    // Deck header: title, 16:9, palette hexes, font/WCAG/30px safe-zone rules
    expect(onDisk).toContain('# PPT-Master Handoff Specification: Bài 1: Kỹ thuật xung và Mạch biến đổi xung RC');
    expect(onDisk).toContain('16:9');
    expect(onDisk).toContain('#2E5266');
    expect(onDisk).toContain('#6E8898');
    expect(onDisk).toContain('WCAG AA');
    expect(onDisk).toContain('30px');

    // KU Coverage Matrix (all 4 KUs preserved)
    expect(onDisk).toContain('Knowledge Unit (KU) Coverage Matrix');
    expect(onDisk).toContain('| KU-01 |');
    expect(onDisk).toContain('| KU-02 |');
    expect(onDisk).toContain('| KU-03 |');
    expect(onDisk).toContain('| KU-04 |');

    // 45m / 90m pacing summary (2 + 2 + 4 + 3.5 + 2.5 + 3 = 17.0 minutes)
    expect(onDisk).toContain('17.0 minutes');
    expect(onDisk).toContain('45-Minute Block');
    expect(onDisk).toContain('90-Minute Block');

    // Slide-by-slide visual contract, OMML native-math hint, definitionBox, rememberBox, sources, notes, guidingQuestions, miniCheck
    expect(onDisk).toContain('## Slide 3: MẠCH TÍCH PHÂN RC (LỌC THÔNG THẤP TUYẾN TÍNH)');
    expect(onDisk).toContain('OMML Native-Math Hint');
    expect(onDisk).toContain('Bài giảng Kỹ thuật xung số – Hình 1.6 Mạch tích phân RC – Trang 14');
    expect(onDisk).toContain('Vin, R, C, Vout, GND');
    expect(onDisk).toContain('op-amp, transistor, cuộn cảm L');
    expect(onDisk).toContain('"type": "rc_lowpass"');
    expect(onDisk).toContain('ĐỊNH NGHĨA CHUẨN');
    expect(onDisk).toContain('GHI NHỚ');
    expect(onDisk).toContain('Bài giảng Kỹ thuật xung số và Vi xử lý (K18000) – Mục 1.2.2, Hình 1.6 – Trang 14');
    expect(onDisk).toContain('Nếu ta giảm giá trị tụ C đi 10 lần');
    expect(onDisk).toContain('Đáp án đúng: C (Lấy Vout trên tụ C và τ = 10 ms ≥ 5 × tx).');
    expect(onDisk).toContain('Khép lại Bài 1 hôm nay');
  });

  it('supports CLI convert --format html|both and export --target ppt-master via dist/cli.js', async () => {
    // Check if dist/cli.js is built; run CLI smoke checks when present
    try {
      await access(CLI_PATH);
    } catch {
      return;
    }

    const workDir = await makeTempDir('j2s-cli-html-');

    // 1. convert --format html
    const htmlOut = join(workDir, 'cli-deck.html');
    const htmlRes = await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      GOLDEN_PATH,
      '--format',
      'html',
      '--strict',
      '-o',
      htmlOut,
    ]);
    expect(htmlRes.stdout).toContain('1 file(s) converted successfully');
    const htmlContent = await readFile(htmlOut, 'utf-8');
    expect(htmlContent).toContain('Content-Security-Policy');

    // 2. convert --format both prints both PPTX & HTML paths
    const bothBase = join(workDir, 'cli-both.pptx');
    const bothRes = await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      GOLDEN_PATH,
      '-f',
      'both',
      '--skip-visuals',
      '--strict',
      '-o',
      bothBase,
    ]);
    expect(bothRes.stdout).toContain('PPTX:');
    expect(bothRes.stdout).toContain('HTML:');
    await expect(access(join(workDir, 'cli-both.pptx'))).resolves.toBeUndefined();
    await expect(access(join(workDir, 'cli-both.html'))).resolves.toBeUndefined();

    // 3. convert --format invalid fails with exit code 1
    let invalidFormatFailed = false;
    try {
      await execFileAsync(process.execPath, [
        CLI_PATH,
        'convert',
        GOLDEN_PATH,
        '--format',
        'pdf',
      ]);
    } catch (err: unknown) {
      invalidFormatFailed = true;
      expect((err as { code?: number }).code).toBe(1);
    }
    expect(invalidFormatFailed).toBe(true);

    // 4. export --target ppt-master
    const exportOut = join(workDir, 'cli-handoff.md');
    const expRes = await execFileAsync(process.execPath, [
      CLI_PATH,
      'export',
      GOLDEN_PATH,
      '--target',
      'ppt-master',
      '--strict',
      '-o',
      exportOut,
    ]);
    expect(expRes.stdout).toContain('Exported 6 slides (ppt-master)');
    const exportedMd = await readFile(exportOut, 'utf-8');
    expect(exportedMd).toContain('PPT-Master Handoff Specification');
  });
});

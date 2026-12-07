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
import { extractCorrectLetter, parseSequentialNumberedAnswers } from '../../src/slides/html-builder.js';
import { hasLatexInlineMath, hasMathContent } from '../../src/slides/ppt-master-exporter.js';
import { resolveChromiumPath } from '../../src/visual/html-generator.js';
import { Pipeline } from '../../src/pipeline.js';
import { normalizeDeck } from '../../src/normalizer.js';
import type { SlideData } from '../../src/schema-validator.js';
import type { GeneratorResult } from '../../src/visual/base-generator.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(__dirname, '..', '..');
const GOLDEN_PATH = join(REPO_ROOT, 'evals', 'golden', 'ky_thuat_xung_mini.stage4a.json');
const GOLDEN_V6_PATH = join(REPO_ROOT, 'evals', 'golden', 'he_thong_so_dem_45m_v6.stage4a.json');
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
    // Slides 1 (image), 3 (circuit), and 6 (diagram) have inline visual.svg -> skipped from redundant external generation.
    // Slide 2 (process) -> 1 external SVG visual generated.
    expect(res.visuals).toBe(1);

    const visualFiles = await readdir(join(outDir, 'visuals'));
    expect(visualFiles.some((f) => f.includes('table_slide4'))).toBe(false);
    expect(visualFiles.some((f) => f.includes('table_slide5'))).toBe(false);
    expect(visualFiles.some((f) => f.includes('process_slide2'))).toBe(true);
    expect(visualFiles.some((f) => f.includes('circuit_slide3'))).toBe(false);
    expect(visualFiles.some((f) => f.includes('diagram_slide6'))).toBe(false);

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
    // Fail explicitly if dist/cli.js is missing instead of silently passing (no false-green skip)
    await expect(
      access(CLI_PATH),
      'dist/cli.js must exist before running CLI integration tests (run `npm run build`)'
    ).resolves.toBeUndefined();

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
  }, 25000);
});

describe('v6.0.1 regressions: SVG sanitization, fallback guard, security, contrast, MCQ, layout, and exporter', () => {
  it('C3 & F4: sanitizeSvg preserves online=1/only=2 in text & foreignObject, self-closes br/hr, and blocks PI/style/entity/ns/nested-svg vectors', () => {
    const mermaidLikeSvg = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="https://evil.example/xsl.xsl"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 600 300" onload="alert(1)">
  <style>#m .label { fill: #2E5266; marker-end: url(#arrow); }</style>
  <style>@import url("https://evil.example/evil.css");</style>
  <style>.x { background: url(https://evil.example/track.png); }</style>
  <style>.y { background: url(javascript:alert(9)); }</style>
  <svg:script>alert('ns-script')</svg:script>
  <g>
    <text x="10" y="20">Status: online=1 and only=2</text>
    <foreignObject width="220" height="80">
      <div xmlns="http://www.w3.org/1999/xhtml">
        <span class="nodeLabel">online=1<br>only=2<hr class="sep">done</span>
      </div>
    </foreignObject>
    <a xlink:href="&#x6a;avascript:alert(1)" ns:href="&#106;&#97;vascript&#58;alert(2)" href="data&#58;text/html,&lt;script&gt;x()&lt;/script&gt;">
      <text x="10" y="60">Keep Link Label</text>
    </a>
    <image href="data:image/svg+xml;base64,PHN2Zy8+" width="50" height="50"/>
    <use xlink:href="data:image/svg+xml,&lt;svg/&gt;"/>
    <use xlink:href="#arrow"/>
  </g>
</svg>`;

    const cleaned = sanitizeSvg(mermaidLikeSvg);

    // Preserves XML declaration, safe Mermaid <style>, safe <use #arrow>, and literal text online=1 / only=2
    expect(cleaned).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(cleaned).toContain('#m .label { fill: #2E5266; marker-end: url(#arrow); }');
    expect(cleaned).toContain('Status: online=1 and only=2');
    expect(cleaned).toContain('<foreignObject width="220" height="80">');
    expect(cleaned).toContain('online=1<br/>only=2<hr class="sep"/>done');
    expect(cleaned).toContain('Keep Link Label');
    expect(cleaned).toContain('xlink:href="#arrow"');

    // Strips dangerous vectors
    expect(cleaned).not.toContain('xml-stylesheet');
    expect(cleaned).not.toContain('@import');
    expect(cleaned).not.toContain('evil.example');
    expect(cleaned).not.toMatch(/<[^>]*script/i);
    expect(cleaned).not.toMatch(/\bonload\s*=/i);
    expect(cleaned).not.toContain('&#x6a;avascript');
    expect(cleaned).not.toContain('&#106;&#97;vascript');
    expect(cleaned).not.toContain('data&#58;text/html');
    expect(cleaned).not.toContain('data:image/svg+xml');
  });

  it('C1: renderVisualColumn ignores isFallback visualResult and error/placeholder SVGs, rendering structured fallback card', async () => {
    const dir = await makeTempDir('j2s-c1-fallback-');
    const mermaidErrSvg = join(dir, 'diagram_slide1.svg');
    const placeholderSvg = join(dir, 'process_slide2.svg');
    const validButFlaggedSvg = join(dir, 'timeline_slide3.svg');

    await writeFile(
      mermaidErrSvg,
      '<svg xmlns="http://www.w3.org/2000/svg"><text>Mermaid CLI not available</text></svg>',
      'utf-8'
    );
    await writeFile(
      placeholderSvg,
      '<svg xmlns="http://www.w3.org/2000/svg"><text>Visual placeholder</text></svg>',
      'utf-8'
    );
    await writeFile(
      validButFlaggedSvg,
      '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>',
      'utf-8'
    );

    const deck: SlideData = {
      deckName: 'Fallback Guard Deck',
      totalSlides: 3,
      slides: [
        {
          slideNumber: 1,
          title: 'Slide 1',
          type: 'diagram',
          bulletsOnSlide: ['Diagram overview'],
          visual: {
            kind: 'diagram',
            description: 'Sơ đồ khối hệ thống',
            caption: 'Hình 1: Khối hệ thống',
            mustIncludeLabels: ['Input', 'Output'],
            visualSpec: {
              diagram: {
                nodes: [
                  { id: 'A', label: 'Khối vào' },
                  { id: 'B', label: 'Khối ra' },
                ],
              },
            },
          },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
        {
          slideNumber: 2,
          title: 'Slide 2',
          type: 'workflow',
          bulletsOnSlide: ['Workflow'],
          visual: {
            kind: 'process',
            description: 'Quy trình 2 bước',
            visualSpec: {
              process: { steps: ['Bước 1: Nhập', 'Bước 2: Xử lý'] },
            },
          },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
        {
          slideNumber: 3,
          title: 'Slide 3',
          type: 'purpose',
          bulletsOnSlide: ['Timeline'],
          visual: {
            kind: 'timeline',
            description: 'Lộ trình 45 phút',
            visualSpec: {
              timeline: {
                title: 'Phân bổ thời gian',
                events: [{ period: '00–10 phút', items: ['Khởi động'] }],
              },
            },
          },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
      ],
    };

    const flaggedResult: GeneratorResult & { isFallback?: boolean } = {
      path: validButFlaggedSvg,
      format: 'svg',
      width: 800,
      height: 600,
      isFallback: true,
    };

    const visualMap = new Map<number, GeneratorResult>([
      [1, { path: mermaidErrSvg, format: 'svg', width: 800, height: 600 }],
      [2, { path: placeholderSvg, format: 'svg', width: 800, height: 600 }],
      [3, flaggedResult],
    ]);

    const html = await new HtmlBuilder().build(deck, visualMap);

    // None of the error/fallback SVGs should be embedded as <img>
    expect(html).not.toContain('data:image/svg+xml;base64,');
    // Structured fallback cards with human-readable node labels, steps, and timeline events rendered instead
    expect(html).toContain('class="visual-fallback-card"');
    expect(html).toContain('<li>Khối vào</li>');
    expect(html).toContain('<li>Khối ra</li>');
    expect(html).toContain('<li>Bước 1: Nhập</li>');
    expect(html).toContain('<strong>00–10 phút:</strong> Khởi động');
    expect(html).toContain('Hình 1: Khối hệ thống');
  });

  it('F3, H1, H6 & prototype guard: blocks palette CSS breakout, handles theme=toString, and honors themeExplicit precedence', async () => {
    const baseSlide: SlideData['slides'][number] = {
      slideNumber: 1,
      title: 'Theme Test',
      type: 'concept',
      bulletsOnSlide: ['Point 1'],
      speakerNotes: 'Notes',
      sources: ['Src'],
    };

    // F3: Malicious programmatic config.palette cannot break out of <style> or style=""
    const breakoutHtml = await new HtmlBuilder({
      palette: {
        primary: 'red;}</style><script>alert(1)</script>',
        background: 'FFFFFF" onmouseover="alert(1)',
        text: 'not-a-hex',
      },
    }).build({ deckName: 'F3', totalSlides: 1, slides: [baseSlide] });

    expect(breakoutHtml).not.toContain('alert(1)');
    expect(breakoutHtml).not.toMatch(/\sonmouseover\s*=/i);
    expect((breakoutHtml.match(/<script\b/gi) || []).length).toBe(1);
    expect(breakoutHtml).toContain('--primary:#2E5266');
    expect(breakoutHtml).toContain('--bg:#FFFFFF');

    // Prototype keys on theme fall back safely to education
    const protoHtml = await new HtmlBuilder({ theme: 'toString' }).build({
      deckName: 'Proto',
      totalSlides: 1,
      theme: 'constructor',
      slides: [baseSlide],
    });
    expect(protoHtml).toContain('--bg:#FFFFFF');
    expect(protoHtml).toContain('--primary:#2E5266');

    // H1: themeExplicit: true overrides deck theme: "dark" and deck colorPalette
    const darkDeck: SlideData = {
      deckName: 'Dark Deck',
      totalSlides: 1,
      theme: 'dark',
      colorPalette: { primary: '#112233', background: '#111827' },
      slides: [baseSlide],
    };
    const overriddenHtml = await new HtmlBuilder({
      theme: 'education',
      themeExplicit: true,
    }).build(darkDeck);
    expect(overriddenHtml).toContain('--bg:#FFFFFF');
    expect(overriddenHtml).toContain('--primary:#2E5266');

    // H1/H6: when themeExplicit is false/omitted for default 'education', respect defaultStyle.colorPalette > colorPalette > theme
    const unifiedDeck: SlideData = {
      deckName: 'Unified H6 Deck',
      totalSlides: 1,
      theme: 'dark',
      colorPalette: { primary: '#112233', background: '#111827' },
      defaultStyle: { colorPalette: { primary: '#445566' } },
      slides: [baseSlide],
    };
    const unifiedHtml = await new HtmlBuilder({
      theme: 'education',
      themeExplicit: false,
    }).build(unifiedDeck);
    expect(unifiedHtml).toContain('--primary:#445566');
    expect(unifiedHtml).toContain('--bg:#111827');
  });

  it('H3: applies WCAG AA contrast tokens in both light (education #4A6572) and dark (#93C5FD/#C7D2FE/#CBD5E1) modes', async () => {
    const deck: SlideData = {
      deckName: 'Contrast Deck',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Contrast Check',
          type: 'concept',
          session: 'Buổi 1',
          section: 'S1',
          bulletsOnSlide: ['Item 1'],
          speakerNotes: 'Notes',
          sources: ['Book p.1'],
        },
      ],
    };

    const lightHtml = await new HtmlBuilder({ theme: 'education', themeExplicit: true }).build(deck);
    expect(lightHtml).toContain('--meta-fg:#4A6572');
    expect(lightHtml).toContain('--muted:#4A6572');
    expect(lightHtml).toContain('.breadcrumb {\n  display: flex;');
    expect(lightHtml).toMatch(/\.breadcrumb\s*\{[^}]*color:\s*var\(--meta-fg\)/);
    expect(lightHtml).toMatch(/\.visual-caption\s*\{[^}]*color:\s*var\(--muted\)/);
    expect(lightHtml).toMatch(/\.slide-footer\s*\{[^}]*color:\s*var\(--muted\)/);

    const darkHtml = await new HtmlBuilder({ theme: 'dark', themeExplicit: true }).build(deck);
    expect(darkHtml).toContain('--heading-fg:#93C5FD');
    expect(darkHtml).toContain('--meta-fg:#C7D2FE');
    expect(darkHtml).toContain('--muted:#CBD5E1');
    expect(darkHtml).toMatch(/\.badge-slide-type\s*\{[^}]*color:\s*var\(--meta-fg\)/);
    expect(darkHtml).toMatch(/\.visual-title\s*\{[^}]*color:\s*var\(--heading-fg\)/);
  });

  it('H4: restricts MCQ parsing, separates answer vs question-only reveal labels, and extracts Vietnamese/English answer letters accurately', async () => {
    const deck: SlideData = {
      deckName: 'MCQ Precision Deck',
      totalSlides: 5,
      slides: [
        {
          slideNumber: 1,
          title: 'Normal Concept With A/B Labels',
          type: 'concept',
          bulletsOnSlide: ['A. Khái niệm thứ nhất', 'B. Khái niệm thứ hai'],
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
        {
          slideNumber: 2,
          title: 'Vietnamese Answer Pattern',
          type: 'quiz',
          bulletsOnSlide: ['Chọn đáp án:', 'A. Sai', 'B. Sai', 'C. Đúng', 'D. Sai'],
          miniCheck: {
            question: 'Câu hỏi kiểm tra không lặp vào ô đáp án',
            answer: 'Đáp án đúng là C',
          },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
        {
          slideNumber: 3,
          title: 'English Answer Pattern Avoiding Leading Article A',
          type: 'check_previous_mcq',
          bulletsOnSlide: ['A. Base 10', 'B. Base 2', 'C. Base 8', 'D. Base 16'],
          miniCheck: {
            answer: 'A binary system uses base 2 (correct is B)',
          },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
        {
          slideNumber: 4,
          title: 'Question Only MiniCheck Never Falsely Labeled Answer',
          type: 'quiz',
          bulletsOnSlide: ['A. Option 1', 'B. Option 2'],
          miniCheck: {
            question: 'Suy nghĩ thêm về ứng dụng thực tế',
          },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
        {
          slideNumber: 5,
          title: 'Concept With Explicit MiniCheck Still Enables MCQ',
          type: 'concept',
          bulletsOnSlide: ['A. Đúng', 'B. Sai'],
          miniCheck: { answer: 'A. Đúng' },
          speakerNotes: 'Notes',
          sources: ['Src'],
        },
      ],
    };

    const html = await new HtmlBuilder().build(deck);

    // Split sections by slide for targeted assertions
    const sections = html.split('<section ').slice(1);
    expect(sections.length).toBe(5);

    // Slide 1: concept without miniCheck stays normal bullet list (NOT mcq-block)
    expect(sections[0]).toContain('<ul class="bullet-list">');
    expect(sections[0]).not.toContain('class="mcq-block"');

    // Slide 2: "Đáp án đúng là C" -> data-correct="C", ONLY rawAnswer in reveal box (no "— rawQuestion")
    expect(sections[1]).toContain('class="mcq-block" data-correct="C"');
    expect(sections[1]).toContain('<strong>Đáp án:</strong> Đáp án đúng là C');
    expect(sections[1]).not.toContain('Đáp án đúng là C — Câu hỏi kiểm tra không lặp vào ô đáp án');

    // Slide 3: "A binary system uses base 2 (correct is B)" -> data-correct="B" (NOT "A")
    expect(sections[2]).toContain('class="mcq-block" data-correct="B"');

    // Slide 4: question-only miniCheck uses "Gợi ý kiểm tra:", NOT "Đáp án:"
    expect(sections[3]).toContain('<strong>Gợi ý kiểm tra:</strong> Suy nghĩ thêm về ứng dụng thực tế');
    expect(sections[3]).not.toContain('<strong>Đáp án:</strong>');

    // Slide 5: explicit miniCheck on concept slide enables MCQ
    expect(sections[4]).toContain('class="mcq-block" data-correct="A"');
  });

  it('M4 & F8: print CSS prevents overflow clipping, hero+visual without body uses 2-col layout-split, and generated HTML has zero innerHTML sinks', async () => {
    const deck: SlideData = {
      deckName: 'Hero Layout & Safe DOM Cloning',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'COVER TITLE ONLY',
          type: 'title',
          visual: {
            kind: 'image',
            description: 'Cover art',
            altText: 'Cover illustration',
          },
          speakerNotes: 'Welcome speaker notes',
          sources: [],
        },
      ],
    };

    const html = await new HtmlBuilder().build(deck);

    // F8: Zero innerHTML anywhere in generated HTML (including inline script)
    expect(html).not.toContain('innerHTML');
    expect(html).toContain('replaceChildren');
    expect(html).toContain('cloneNode(true)');

    // M4: Print CSS uses overflow: visible (no clipping on .slide)
    const printCss = html.slice(html.indexOf('@media print'));
    expect(printCss).toContain('overflow: visible');
    expect(printCss).not.toContain('overflow: hidden');

    // M4: Hero slide with visual and no body uses 2-column layout-split, NOT layout-visual-only
    expect(html).toContain('class="slide-main layout-split"');
    expect(html).not.toContain('class="slide-main layout-visual-only"');
  });

  it('F6, L2 & Gate #8: ppt-master-exporter uses dynamic backtick fences, tightened math regex, Gate #8 typography, per-slide palette overrides, and safe theme lookup', () => {
    const deck = normalizeDeck({
      deckName: 'Exporter Security & Parity Test',
      totalSlides: 3,
      theme: 'toString',
      slides: [
        {
          slideNumber: 1,
          title: 'Agenda With Prose Arrows & JSON Flags',
          type: 'agenda',
          bulletsOnSlide: ['Tự luận → Trắc nghiệm', 'Trạng thái hợp lệ (C=1, V=0)'],
          visual: {
            kind: 'diagram',
            description: 'Flow A → B',
            visualSpec: {
              diagram: {
                'C=1': 'Hợp lệ',
                'V=0': 'Không tràn',
                note: 'Embedded ``` triple backticks inside JSON',
              },
            },
            mermaidExport: {
              type: 'flowchart',
              code: 'flowchart LR\n  A["Contains ```backticks```"] --> B["Safe"]',
            },
          },
          speakerNotes: 'No math on this slide.',
          sources: ['Src 1'],
        },
        {
          slideNumber: 2,
          title: 'Genuine Math Slide',
          type: 'concept',
          bulletsOnSlide: ['Dải 8 bit: −2^(n−1) đến 2^(n−1) − 1', 'Kiểm tra tràn: V = C_(n−1) XOR C_n'],
          style: {
            colorPalette: {
              primary: '#B91C1C',
              background: '#0F172A',
            },
          },
          speakerNotes: 'Has genuine math and per-slide palette override.',
          sources: ['Src 2'],
        },
        {
          slideNumber: 3,
          title: 'LaTeX Math Slide',
          type: 'concept',
          bulletsOnSlide: ['Công thức $\\frac{1}{2}$ và tổng $\\sum x_i$'],
          speakerNotes: 'LaTeX math.',
          sources: ['Src 3'],
        },
      ],
    });

    const md = formatPptMasterHandoff(deck);

    // Prototype key theme safely falls back to education
    expect(md).toContain('- **Theme:** `education`');
    expect(md).toContain('| Primary | `#2E5266` |');

    // Skill Gate #8 typography alignment
    expect(md).toContain('Bullets `>= 22–24pt`');
    expect(md).toContain('Captions `>= 18–20pt`');

    // F6: Dynamic 4-backtick fences protect both visualSpec JSON and mermaidExport code blocks
    expect(md).toContain('````json\n');
    expect(md).toContain('````mermaid\n');

    // Split by slide sections to verify L2 math hint accuracy & per-slide palette override
    const slide1Section = md.slice(md.indexOf('## Slide 1:'), md.indexOf('## Slide 2:'));
    const slide2Section = md.slice(md.indexOf('## Slide 2:'), md.indexOf('## Slide 3:'));
    const slide3Section = md.slice(md.indexOf('## Slide 3:'));

    expect(slide1Section).not.toContain('OMML Native-Math Hint');
    expect(slide2Section).toContain('OMML Native-Math Hint');
    expect(slide2Section).toContain(
      '- **Color Palette Override:** primary=`#B91C1C`, background=`#0F172A`'
    );
    expect(slide3Section).toContain('OMML Native-Math Hint');
  });

  it('E2E: builds offline HTML and ppt-master handoff cleanly on evals/golden/he_thong_so_dem_45m_v6.stage4a.json', async () => {
    const outDir = await makeTempDir('j2s-v6-golden-');
    const htmlOut = join(outDir, 'he_thong_so_dem.html');

    const pipeline = new Pipeline({ format: 'html', strict: true });
    const res = await pipeline.run(GOLDEN_V6_PATH, htmlOut);

    expect(res.success).toBe(true);
    expect(res.slides).toBe(10);

    const html = await readFile(htmlOut, 'utf-8');
    expect(html).not.toContain('innerHTML');
    expect(html).not.toMatch(/https?:\/\//i);
    expect(Buffer.byteLength(html, 'utf-8')).toBeLessThan(500 * 1024);

    // Exact CSP SHA-256 hash matches controller script
    const cspHash = html.match(/script-src\s+'sha256-([^']+)'/)?.[1];
    const inlineJs = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(cspHash).toBeDefined();
    expect(inlineJs).toBeDefined();
    expect(createHash('sha256').update(inlineJs!, 'utf8').digest('base64')).toBe(cspHash);

    // Slide 2 (check_previous_mcq) & Slide 9 (quiz) interactive MCQs with clean reveal (no duplicated question)
    expect(html).toContain('class="mcq-block" data-correct="B"');
    expect(html).toContain('class="mcq-block" data-correct="C"');
    expect(html).toContain('<strong>Đáp án:</strong> B. B6_16');
    expect(html).toContain('<strong>Đáp án:</strong> C. 11010011_2');
    expect(html).not.toContain('B. B6_16 (1011_2 = 11_10 = B_16 và 0110_2 = 6_10 = 6_16). — Chuỗi nhị phân');

    // Slide 10 TỰ HỌC badge & WCAG AA light contrast
    expect(html).toContain('TỰ HỌC');
    expect(html).toContain('--meta-fg:#4A6572');

    // C1: Never embeds "Mermaid CLI not available" placeholder SVG; renders structured fallback cards if mmdc absent
    const embeddedSvgs = [...html.matchAll(/src="data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"/g)];
    for (const match of embeddedSvgs) {
      const decoded = Buffer.from(match[1], 'base64').toString('utf-8');
      expect(decoded).not.toMatch(/not available|Visual placeholder/i);
    }

    // Exporter E2E on he_thong_so_dem_45m_v6.stage4a.json
    const rawV6 = JSON.parse(await readFile(GOLDEN_V6_PATH, 'utf-8')) as SlideData;
    const md = formatPptMasterHandoff(normalizeDeck(rawV6));
    expect(md).toContain('45.0 minutes');
    expect(md).toContain('Bullets `>= 22–24pt`');
    expect(md).toContain('Captions `>= 18–20pt`');
    // Slide 3 (purpose with prose arrow "Tự luận → Trắc nghiệm") must NOT falsely get OMML math hint
    const slide3Md = md.slice(md.indexOf('## Slide 3:'), md.indexOf('## Slide 4:'));
    expect(slide3Md).not.toContain('OMML Native-Math Hint');
    // Slide 7 & Slide 8 (2's complement overflow & ALU XOR equations) DO get OMML math hint
    const slide7Md = md.slice(md.indexOf('## Slide 7:'), md.indexOf('## Slide 8:'));
    const slide8Md = md.slice(md.indexOf('## Slide 8:'), md.indexOf('## Slide 9:'));
    expect(slide7Md).toContain('OMML Native-Math Hint');
    expect(slide8Md).toContain('OMML Native-Math Hint');
  });

  it('v6.1.0 HTML Overhaul: emits >=5 distinct layout archetypes, formatted multi-line Q&A answer cards, clickable slide counter + G shortcut, and preserves strict SHA-256 CSP & zero innerHTML', async () => {
    const deck: SlideData = {
      deckName: 'Bài 4. Hệ tuần tự — v6.1.0 Archetype Verification',
      totalSlides: 6,
      slides: [
        {
          slideNumber: 1,
          title: 'Bài 4. Hệ tuần tự',
          type: 'title',
          session: 'Buổi 1',
          section: 'S0',
          bulletsOnSlide: ['Tổng quan hệ tuần tự', '45 phút'],
          visual: {
            kind: 'diagram',
            altText: 'Sơ đồ hệ tuần tự',
            description: 'Tín hiệu vào → Mạch logic có nhớ → Tín hiệu ra',
          },
          speakerNotes: 'Giới thiệu buổi học.',
          sources: ['Bai_4.docx – tr. 1'],
        },
        {
          slideNumber: 2,
          title: 'Nội dung buổi học',
          type: 'agenda',
          bulletsOnSlide: ['Ôn tập mạch tổ hợp', 'Mục tiêu hệ tuần tự'],
          visual: {
            kind: 'list',
            altText: 'Danh sách nội dung',
            visualSpec: {
              list: {
                ordered: false,
                items: ['I.1. Khái niệm', 'I.2. Phân loại', 'I.3. Flip-flop'],
              },
            },
          },
          speakerNotes: 'Trình bày agenda.',
          sources: ['Bai_4.docx – tr. 2'],
        },
        {
          slideNumber: 3,
          title: 'Mạch tuần tự có hồi tiếp',
          type: 'diagram',
          bulletsOnSlide: ['Sử dụng cổng logic và vòng hồi tiếp'],
          definitionBox: {
            label: 'ĐỊNH NGHĨA',
            text: 'Mạch tuần tự có đầu ra phụ thuộc vào đầu vào hiện tại và trạng thái trước.',
          },
          visual: {
            kind: 'diagram',
            altText: 'Sơ đồ hồi tiếp',
            description: 'Khối logic và vòng hồi tiếp',
            layoutIntent: { twoColumn: true, visualPercent: 65 },
          },
          speakerNotes: 'Giải thích hồi tiếp.',
          sources: ['Bai_4.docx – tr. 6'],
        },
        {
          slideNumber: 4,
          title: 'So sánh hai dạng hệ tuần tự',
          type: 'comparison',
          bulletsOnSlide: ['Đối chiếu có hồi tiếp và đồng bộ'],
          visual: {
            kind: 'comparison',
            altText: 'Bảng so sánh',
            visualSpec: {
              table: {
                columns: ['Dạng', 'Đặc điểm'],
                rows: [
                  ['Có hồi tiếp', 'Cổng logic + vòng hồi tiếp'],
                  ['Đồng bộ', 'Phần tử nhớ + Clock'],
                ],
              },
            },
          },
          speakerNotes: 'So sánh.',
          sources: ['Bai_4.docx – tr. 6'],
        },
        {
          slideNumber: 5,
          title: 'Kiểm tra củng cố',
          type: 'quiz',
          bulletsOnSlide: [
            'Câu 1. Vì sao mạch tuần tự là mạch logic có nhớ?',
            'Câu 2. Ba biến trạng thái có bao nhiêu tổ hợp?',
            'Câu 3. Một flip-flop nhớ được bao nhiêu bit?',
            'Câu 4. Tam giác kèm vòng tròn biểu thị gì?',
          ],
          miniCheck: {
            question: 'Đáp án 4 câu củng cố',
            answer: '1. Phụ thuộc trạng thái trước. 2. 2³ = 8 tổ hợp. 3. Một bit. 4. Sườn âm.',
            hint: 'Dựa vào khái niệm và ký hiệu đã học.',
          },
          visual: {
            kind: 'table',
            altText: 'Bảng trọng tâm 4 câu',
            visualSpec: {
              table: {
                columns: ['Câu', 'Trọng tâm'],
                rows: [
                  ['1', 'Đặc điểm'],
                  ['2', 'Số tổ hợp'],
                ],
              },
            },
          },
          speakerNotes: 'Kiểm tra củng cố.',
          sources: ['Bai_4.docx – tr. 8'],
        },
        {
          slideNumber: 6,
          title: 'Khái niệm flip-flop',
          type: 'concept',
          bulletsOnSlide: ['Flip-flop là phần tử nhớ đơn bit'],
          rememberBox: {
            label: 'GHI NHỚ',
            items: ['Mỗi FF lưu trữ 1 bit (0 hoặc 1).'],
          },
          speakerNotes: 'Khái niệm FF.',
          sources: ['Bai_4.docx – tr. 7'],
        },
      ],
    };

    const html = await new HtmlBuilder({ theme: 'education' }).build(deck);

    // 1. All 6 distinct layout archetypes emitted in markup & CSS
    const archetypes = [...html.matchAll(/data-layout-archetype="([^"]+)"/g)].map((m) => m[1]);
    expect(archetypes).toEqual([
      'hero-cover',
      'cards-grid',
      'visual-dominant',
      'comparison-split',
      'quiz-card',
      'content-split',
    ]);
    expect(new Set(archetypes).size).toBeGreaterThanOrEqual(5);
    expect(html).toContain('archetype-hero-cover');
    expect(html).toContain('archetype-cards-grid');
    expect(html).toContain('archetype-visual-dominant');
    expect(html).toContain('archetype-comparison-split');
    expect(html).toContain('archetype-quiz-card');
    expect(html).toContain('archetype-content-split');

    // 2. Formatted multi-line Q&A answer cards on Slide 5 (NEVER squashed onto 1 raw line!)
    expect(html).toContain('<ol class="quiz-question-list">');
    expect(html).toContain('<ol class="qa-answer-list">');
    const qaItemCount = (html.match(/class="qa-answer-item"/g) || []).length;
    expect(qaItemCount).toBe(4);
    expect(html).toContain('Phụ thuộc trạng thái trước.');
    expect(html).toContain('2³ = 8 tổ hợp.');
    expect(html).toContain('Một bit.');
    expect(html).toContain('Sườn âm.');

    // 3. Semantic Teal definitionBox & Amber rememberBox rendered prominently
    expect(html).toContain('callout-card--definition');
    expect(html).toContain('callout-card--remember');
    expect(html).toContain('--accent-teal:#0F766E');
    expect(html).toContain('--accent-amber:#D97706');

    // 4. Progress bar + clickable slide counter + G key slide-jump overview
    expect(html).toContain('id="progress-bar"');
    expect(html).toContain('<button id="slide-counter"');
    expect(html).toContain("key === 'g' || key === 'G'");

    // 5. Strict zero-CDN, zero innerHTML, exact SHA-256 CSP
    expect(html).not.toContain('innerHTML');
    expect(html).not.toMatch(/https?:\/\//i);
    const cspHash = html.match(/script-src\s+'sha256-([^']+)'/)?.[1];
    const inlineJs = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(cspHash).toBeDefined();
    expect(inlineJs).toBeDefined();
    expect(createHash('sha256').update(inlineJs!, 'utf8').digest('base64')).toBe(cspHash);
  });
});

describe('Worker 3 html-builder, SVG sanitizer & ppt-master-exporter regressions', () => {
  it('extractCorrectLetter handles 3,500+ adversarial spaces linearly without ReDoS (< 20ms)', () => {
    const validSlow = `Đáp án đúng${' '.repeat(3500)}: C. Giải thích ngắn`;
    const nonMatchingSlow = `Đáp án đúng${' '.repeat(3500)} không có chữ cái hợp lệ X`;

    const t0 = performance.now();
    const matched = extractCorrectLetter(validSlow);
    const unmatched = extractCorrectLetter(nonMatchingSlow);
    const elapsedMs = performance.now() - t0;

    expect(matched).toBe('C');
    expect(unmatched).toBeUndefined();
    expect(elapsedMs).toBeLessThan(20);
  });

  it('sanitizeSvg blocks <!DOCTYPE>, <!ENTITY>, <meta>, <link>, <base>, @i\\mport, and dangerous URI schemes while preserving #fragment refs', () => {
    const malicious = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
      <defs>
        <marker id="arrow"><path d="M0 0 L10 5 L0 10 Z"/></marker>
        <style>@i\\mport url("https://evil.example/a.css"); .ok{fill:url(#grad1);}</style>
        <linearGradient id="grad1"><stop offset="0%" stop-color="#0F766E"/></linearGradient>
      </defs>
      <meta http-equiv="refresh" content="0;url=https://evil.example"/>
      <link rel="stylesheet" href="https://evil.example/b.css"/>
      <base href="https://evil.example/"/>
      <foreignObject width="100" height="40"><meta charset="utf-8"/><div>bad</div></foreignObject>
      <a href="file:///etc/passwd"><text x="10" y="20">File</text></a>
      <image href="ftp://evil.example/x.png" width="10" height="10"/>
      <image href="blob:https://evil.example/123" width="10" height="10"/>
      <use href="data:text/xml,&lt;svg/&gt;"/>
      <path d="M10 10 L90 10" marker-end="url(#arrow)" style="stroke:#000"/>
      <use href="#arrow"/>
    </svg>`;

    const cleaned = sanitizeSvg(malicious);
    expect(cleaned).not.toMatch(/<!DOCTYPE/i);
    expect(cleaned).not.toMatch(/<!ENTITY/i);
    expect(cleaned).not.toMatch(/<meta\b/i);
    expect(cleaned).not.toMatch(/<link\b/i);
    expect(cleaned).not.toMatch(/<base\b/i);
    expect(cleaned).not.toMatch(/@i\\?mport/i);
    expect(cleaned).not.toMatch(/file:\/\/\//i);
    expect(cleaned).not.toMatch(/ftp:\/\//i);
    expect(cleaned).not.toMatch(/blob:/i);
    expect(cleaned).not.toMatch(/data:text\/xml/i);
    expect(cleaned).toContain('marker-end="url(#arrow)"');
    expect(cleaned).toContain('href="#arrow"');
  });

  it('enforces dark-mode --on-teal/--on-amber/hero ink tokens, avoids [1] Câu 1 double-numbering, preserves Q&A preambles, and skips ratio splitting', async () => {
    const deck: SlideData = {
      title: 'Dark Contrast & Quiz Format',
      topic: 'QA',
      totalDurationMinutes: 20,
      slides: [
        {
          slideNumber: 1,
          type: 'title',
          title: 'Hero Dark với Bảng trắng',
          bulletsOnSlide: ['', '   ', 'Phụ đề hợp lệ'],
          visual: {
            kind: 'table',
            description: 'Hero visual table',
            visualSpec: {
              table: {
                title: 'Bảng trong Hero',
                headers: ['Thông số', 'Giá trị'],
                rows: [['Tần số', '50 Hz']],
              },
            },
          },
        },
        {
          slideNumber: 2,
          type: 'quiz',
          title: 'Kiểm tra đánh số & Q&A',
          bulletsOnSlide: [
            '',
            'Câu 1. Mạch đếm đồng bộ dùng chung tín hiệu nào?',
            'Câu 3. Tại sao ưu tiên flip-flop kích sườn?',
          ],
          miniCheck: {
            question: 'Giải thích ngắn',
            answer: 'Lưu ý chung trước khi liệt kê: 1. Chung xung CLK 2. Không trễ gợn sóng',
          },
        },
        {
          slideNumber: 3,
          type: 'quiz',
          title: 'Không tách tỉ số prose thành danh sách',
          bulletsOnSlide: ['Câu hỏi tỉ số'],
          miniCheck: {
            question: 'Tỉ số truyền đạt?',
            answer: 'Tỉ số truyền đạt là 1: 2 và 3: 4 theo thiết kế.',
          },
        },
      ],
    };

    const darkHtml = await new HtmlBuilder({ theme: 'dark' }).build(deck);
    expect(darkHtml).toContain('--on-teal:#0F172A');
    expect(darkHtml).toContain('--on-amber:#0F172A');
    expect(darkHtml).toMatch(/\.slide--hero[\s\S]*?\.visual-frame[\s\S]*?--text:\s*#0F172A/);
    expect(darkHtml).toMatch(/\.slide--hero[\s\S]*?\.visual-frame[\s\S]*?--heading-fg:\s*#1E3A5F/);

    const lightHtml = await new HtmlBuilder({ theme: 'education' }).build(deck);
    expect(lightHtml).toContain('--amber-pill-bg:#B45309');
    expect(lightHtml).toContain('--on-amber:#FFFFFF');

    // No "[1] Câu 1." double-numbering; non-sequential ordinal "3" preserved cleanly
    expect(darkHtml).not.toContain('Câu 1. Mạch đếm');
    expect(darkHtml).toContain('Mạch đếm đồng bộ dùng chung tín hiệu nào?');
    expect(darkHtml).toContain('>3<');
    expect(darkHtml).toContain('Tại sao ưu tiên flip-flop kích sườn?');

    // Q&A preamble preserved and numbered items parsed; prose ratios NOT split
    expect(darkHtml).toContain('qa-answer-preamble');
    expect(darkHtml).toContain('Lưu ý chung trước khi liệt kê:');
    expect(darkHtml).toContain('Chung xung CLK');
    expect(darkHtml).toContain('Không trễ gợn sóng');
    expect(darkHtml).toContain('Tỉ số truyền đạt là 1: 2 và 3: 4 theo thiết kế.');
    const olAnswerLists = (darkHtml.match(/<ol class="qa-answer-list">/g) || []).length;
    expect(olAnswerLists).toBe(1);

    // Blank bullets skipped cleanly on Slide 1 hero
    expect(darkHtml).toContain('Phụ đề hợp lệ');
  });

  it('hasLatexInlineMath and hasMathContent scan unbalanced 16k+ strings linearly (< 20ms)', () => {
    const adversarial = `$1${'+'.repeat(16000)}a`;
    const t0 = performance.now();
    const inlineMatched = hasLatexInlineMath(adversarial);
    const slideMatched = hasMathContent({ bulletsOnSlide: [adversarial] });
    const elapsedMs = performance.now() - t0;

    expect(inlineMatched).toBe(false);
    expect(slideMatched).toBe(false);
    expect(elapsedMs).toBeLessThan(20);
    expect(hasLatexInlineMath('Công thức $a + b = c$ hợp lệ')).toBe(true);
    expect(hasMathContent({ bulletsOnSlide: ['Tổng $x_1 + x_2$'] })).toBe(true);
  });

  it('golden he_thong_so_dem_45m_v6 Slide 10 applies compact class and fits 1280x720 with zero overflow', async () => {
    const rawGolden = JSON.parse(await readFile(GOLDEN_V6_PATH, 'utf-8')) as Record<string, unknown>;
    const deck = normalizeDeck(rawGolden);
    const html = await new HtmlBuilder({ theme: 'education' }).build(deck);
    expect(html).toContain('has-tiles-and-callouts');

    const chromeExe = resolveChromiumPath();
    if (!chromeExe || process.env.SKIP_SVG_CHROMIUM === '1') {
      return;
    }

    const workDir = await makeTempDir('j2s-slide10-fit-');
    const htmlPath = join(workDir, 'golden_v6.html');
    await writeFile(htmlPath, html, 'utf-8');

    const puppeteer = await import('puppeteer');
    const browser = await puppeteer.default.launch({
      headless: true,
      executablePath: chromeExe,
      args: process.env.ALLOW_NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-setuid-sandbox'] : [],
    });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
      await page.goto(`file://${htmlPath}`, { waitUntil: 'domcontentloaded' });
      const report: Array<{ slide: number; scrollH: number; clientH: number; overflow: number }> = [];
      for (let i = 0; i < deck.slides.length; i++) {
        if (i > 0) await page.click('#btn-next');
        const item = await page.evaluate((idx) => {
          const el = document.querySelectorAll('.slide')[idx] as HTMLElement;
          const tc = el.querySelector('.slide-text-col') as HTMLElement | null;
          return {
            slide: idx + 1,
            scrollH: tc ? tc.scrollHeight : el.scrollHeight,
            clientH: tc ? tc.clientHeight : el.clientHeight,
            overflow: tc
              ? Math.max(0, tc.scrollHeight - tc.clientHeight)
              : Math.max(0, el.scrollHeight - el.clientHeight),
          };
        }, i);
        report.push(item);
      }
      for (const item of report) {
        expect(item.clientH, `Slide ${item.slide} not active`).toBeGreaterThan(0);
        expect(item.overflow, `Slide ${item.slide} overflowed`).toBe(0);
      }
    } finally {
      await browser.close();
    }
  }, 45000);

  it('v6.2.0: blocks 50k DOCTYPE ReDoS, image-set(, >64 <use> bombs, linearizes MCQ_OPTION_RE & math scan, preserves decimals, and honors layout/visual.svg/imageFile priority', async () => {
    const { MCQ_OPTION_RE } = await import('../../src/slides/html-builder.js');
    const { mkdir } = await import('fs/promises');

    // 1. P1-S1 DOCTYPE 50k ReDoS (< 200ms) & image-set( blocked
    const tDoc0 = performance.now();
    const evilDoctype = `<!DOCTYPE ${'a'.repeat(50000)}><svg viewBox="0 0 100 100"><rect width="10" height="10"/></svg>`;
    const docClean = sanitizeSvg(evilDoctype);
    expect(performance.now() - tDoc0).toBeLessThan(200);
    expect(docClean).not.toContain('<!DOCTYPE');
    expect(docClean).toContain('<rect');

    const imgSetClean = sanitizeSvg(
      '<svg viewBox="0 0 100 100"><style>.x{background:image-set("https://evil.test/a.png" 1x)}</style><rect width="10" height="10"/></svg>'
    );
    expect(imgSetClean).not.toContain('image-set(');
    expect(imgSetClean).not.toContain('evil.test');

    // 2. P2 <use> bomb (>64) rejected on HTML sanitizer & HtmlBuilder path
    const okUseSvg = `<svg viewBox="0 0 100 100">${'<use href="#x"/>'.repeat(64)}</svg>`;
    const bombUseSvg = `<svg viewBox="0 0 100 100">${'<use href="#x"/>'.repeat(65)}</svg>`;
    expect(sanitizeSvg(okUseSvg)).toContain('<use');
    expect(sanitizeSvg(bombUseSvg)).toBe('');

    // 3. P2 MCQ_OPTION_RE 50k linear (< 200ms)
    const tMcq0 = performance.now();
    const evilMcq = `A.${' '.repeat(50000)}\n`;
    expect(MCQ_OPTION_RE.test(evilMcq)).toBe(false);
    expect(performance.now() - tMcq0).toBeLessThan(200);
    expect(MCQ_OPTION_RE.test('  B) Đáp án B')).toBe(true);

    // 4. P2 MATH_SYMBOL_RE 50k linear (< 200ms) & keeps valid equations
    const tMath0 = performance.now();
    expect(hasMathContent({ bulletsOnSlide: ['a'.repeat(50000), `x = ${'b'.repeat(50000)}`] })).toBe(false);
    expect(performance.now() - tMath0).toBeLessThan(200);
    expect(hasMathContent({ bulletsOnSlide: ['V_out = V_in * R2 / (R1 + R2)'] })).toBe(true);
    expect(hasMathContent({ bulletsOnSlide: ['Q = D XOR K'] })).toBe(true);
    expect(hasMathContent({ bulletsOnSlide: ['r = a mod b'] })).toBe(true);

    // 5. P1-C1 decimals/section numbers preserved + valid step badges matched + explicit layout & media priority
    const baseDir = await makeTempDir('j2s-html-v620-');
    const outsideDir = await makeTempDir('j2s-html-out-');
    await mkdir(join(baseDir, 'img'), { recursive: true });
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    await writeFile(join(baseDir, 'img', 'ok.png'), pngBytes);
    await writeFile(join(outsideDir, 'escape.png'), pngBytes);

    const waveformSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 220"><polyline points="20,160 120,160 120,60 280,60 280,160 440,160" fill="none" stroke="#0F766E" stroke-width="4"/></svg>';

    const deck: SlideData = {
      deckName: 'v6.2.0 HTML Suite',
      totalSlides: 6,
      slides: [
        {
          slideNumber: 1,
          title: 'Badges vs Decimals',
          type: 'summary',
          layout: 'cards-grid',
          bulletsOnSlide: [
            '12.5% sinh viên đạt điểm tối đa',
            '1.2.3 là mục tổng quan hệ thống',
            '1. Nội dung thứ nhất',
            'Câu 2: Nội dung thứ hai',
            '3) Nội dung thứ ba',
            '4 - Nội dung thứ tư',
          ],
          sources: ['Ref A'],
        },
        {
          slideNumber: 2,
          title: 'Inline Waveform Priority',
          type: 'content',
          layout: 'visual-dominant',
          bulletsOnSlide: ['Quan sát biên độ xung vuông'],
          visual: {
            kind: 'circuit',
            description: 'Square waveform',
            altText: 'Waveform trace',
            svg: waveformSvg,
          } as never,
          sources: ['Ref B'],
        },
        {
          slideNumber: 3,
          title: 'Relative PNG Asset',
          type: 'content',
          layout: 'content-split',
          bulletsOnSlide: ['Ảnh minh họa cục bộ'],
          visual: {
            kind: 'image',
            description: 'Local image',
            altText: 'Valid PNG',
            imageFile: 'img/ok.png',
          } as never,
          sources: ['Ref C'],
        },
        {
          slideNumber: 4,
          title: 'Traversal Image Rejected',
          type: 'content',
          bulletsOnSlide: ['Nội dung an toàn'],
          visual: {
            kind: 'image',
            description: 'Traversal fallback',
            imageFile: '../escape.png',
          } as never,
          sources: ['Ref D'],
        },
        {
          slideNumber: 5,
          title: 'SVG Use Bomb Rejected',
          type: 'content',
          bulletsOnSlide: ['Fallback text'],
          visual: {
            kind: 'diagram',
            description: 'Bomb rejected',
            svg: bombUseSvg,
          } as never,
          sources: ['Ref E'],
        },
        {
          slideNumber: 6,
          title: 'Explicit Layout Fallback Without Quiz Data',
          type: 'content',
          layout: 'quiz-card',
          bulletsOnSlide: ['Chỉ có một ý thông thường, không có câu hỏi'],
          sources: ['Ref F'],
        },
        {
          slideNumber: 7,
          title: 'Quiz Card Decimal Preservation',
          type: 'quiz',
          layout: 'quiz-card',
          bulletsOnSlide: [
            'Câu 1: Tỉ lệ 12.5% sinh viên chọn gì?',
            '1.2.3 là mục nào trong giáo trình?',
            '1. Phương án một',
          ],
          sources: ['Ref G'],
        },
      ],
    };

    const html = await new HtmlBuilder({ theme: 'education', baseDir }).build(deck, new Map());

    // Decimals & section numbers remain intact without a numeric tile-num badge across both cards-grid and quiz-card
    expect(html).not.toContain('<span class="tile-num">12</span>');
    expect(html).not.toContain('<span class="tile-num">1.2</span>');
    expect(html).toContain('12.5% sinh viên đạt điểm tối đa');
    expect(html).toContain('1.2.3 là mục tổng quan hệ thống');
    expect(html).toContain('Tỉ lệ 12.5% sinh viên chọn gì?');
    expect(html).toContain('1.2.3 là mục nào trong giáo trình?');
    // Valid numbered formats match
    expect(html).toContain('<span class="tile-num">1</span>');
    expect(html).toContain('<span class="tile-num">2</span>');
    expect(html).toContain('Nội dung thứ hai');
    expect(html).toContain('<span class="tile-num">3</span>');
    expect(html).toContain('<span class="tile-num">4</span>');

    // Explicit layout + waveform SVG + valid PNG + invalid layout fallback
    expect(html).toContain('data-layout-archetype="visual-dominant"');
    expect(html).toContain('data-layout-archetype="content-split"');
    expect(html).toContain('class="visual-svg-img" src="data:image/svg+xml;base64,');
    expect(html).toContain('class="visual-img" src="data:image/png;base64,');
    expect(html).toContain('Fallback text');
    // Slide 6 had layout: 'quiz-card' with no quiz data -> fell back cleanly to content-split
    expect(html).toContain('Chỉ có một ý thông thường, không có câu hỏi');
    expect(html).toMatch(/data-slide-number="6"[^>]*data-layout-archetype="content-split"/);
    // Only 1 valid PNG data URI (not 2 from traversal)
    expect(html.match(/src="data:image\/png;base64,/g)).toHaveLength(1);
    // Only 1 SVG data URI (bomb on slide 5 was rejected)
    expect(html.match(/src="data:image\/svg\+xml;base64,/g)).toHaveLength(1);
  });

  it('v6.2.1 [C-P1.1]: injects missing xmlns & xmlns:xlink, normalizes <SVG> & viewbox=, and renders naturalWidth > 0 in Chromium', async () => {
    // 1. Missing xmlns on <svg viewBox="...">
    const noXmlnsSvg = '<svg viewBox="0 0 800 500"><rect width="100" height="100" fill="#2E5266"/></svg>';
    const cleanedPlain = sanitizeSvg(noXmlnsSvg);
    expect(cleanedPlain).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(cleanedPlain).not.toContain('xmlns:xlink=');
    expect(cleanedPlain).toContain('viewBox="0 0 800 500"');

    // 2. Uppercase <SVG>..</SVG>, lowercase viewbox=, quoted fake xmlns inside data-note, and xlink:href without xmlns:xlink
    const upperXlinkSvg =
      '<SVG data-note="xmlns=fake" viewbox="0, 0, 400, 200"><defs><rect id="r" width="40" height="40" fill="#0F766E"/></defs><use xlink:href="#r"/></SVG>';
    const cleanedXlink = sanitizeSvg(upperXlinkSvg);
    expect(cleanedXlink.startsWith('<svg ')).toBe(true);
    expect(cleanedXlink.endsWith('</svg>')).toBe(true);
    expect(cleanedXlink).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(cleanedXlink).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"');
    expect(cleanedXlink).toContain('viewBox="0, 0, 400, 200"');

    // 3. HtmlBuilder embeds valid XML SVG data URI & Chromium decodes it with naturalWidth > 0
    const deck: SlideData = {
      deckName: 'C-P1.1 Missing xmlns SVG',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Author SVG Without xmlns',
          type: 'concept',
          layout: 'visual-dominant',
          bulletsOnSlide: ['Kiểm tra hiển thị SVG thiếu xmlns'],
          visual: {
            kind: 'diagram',
            description: 'Rect diagram without xmlns',
            altText: 'No xmlns SVG',
            svg: noXmlnsSvg,
          } as never,
          sources: ['Spec'],
        },
      ],
    };

    const html = await new HtmlBuilder({ theme: 'education' }).build(deck);
    const dataUriMatch = html.match(/src="(data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+))"/);
    expect(dataUriMatch).not.toBeNull();
    const decodedSvg = Buffer.from(dataUriMatch![2], 'base64').toString('utf-8');
    expect(decodedSvg).toContain('xmlns="http://www.w3.org/2000/svg"');

    const chromeExe = resolveChromiumPath();
    if (chromeExe && process.env.SKIP_SVG_CHROMIUM !== '1') {
      const workDir = await makeTempDir('j2s-cp11-chrome-');
      const htmlPath = join(workDir, 'cp11.html');
      await writeFile(htmlPath, html, 'utf-8');

      const puppeteer = await import('puppeteer');
      const browser = await puppeteer.default.launch({
        headless: true,
        executablePath: chromeExe,
        args:
          process.env.ALLOW_NO_SANDBOX === '1'
            ? ['--no-sandbox', '--disable-setuid-sandbox']
            : [],
      });
      try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
        await page.goto(`file://${htmlPath}`, { waitUntil: 'load' });
        const imgStats = await page.evaluate(() => {
          const img = document.querySelector('img.visual-svg-img') as HTMLImageElement | null;
          return img
            ? { complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight }
            : null;
        });
        expect(imgStats).not.toBeNull();
        expect(imgStats!.complete).toBe(true);
        expect(imgStats!.naturalWidth).toBeGreaterThan(0);
        expect(imgStats!.naturalHeight).toBeGreaterThan(0);
      } finally {
        await browser.close();
      }
    }
  }, 30000);

  it('v6.2.1 [S-P1.2, P2-1, P2-2, P2-5]: enforces 2 MiB visualMap SVG cap, <50ms on 50k unclosed <style>, blocks <use> DAG amplification, and hardens hasEquationWithMathOps (<30ms)', async () => {
    const { hasEquationWithMathOps } = await import('../../src/slides/ppt-master-exporter.js');

    // 1. 50k unclosed <style> (and unclosed <script>/<iframe>/<object>/<embed>) completes in < 50ms
    const unclosedStyles = `<svg viewBox="0 0 100 100">${'<style>'.repeat(50000)}</svg>`;
    const tStyle0 = performance.now();
    sanitizeSvg(unclosedStyles);
    const styleElapsed = performance.now() - tStyle0;
    expect(styleElapsed).toBeLessThan(50);

    const unclosedScripts = `<svg viewBox="0 0 100 100">${'<script>'.repeat(20000)}${'<iframe>'.repeat(10000)}${'<object>'.repeat(10000)}${'<embed>'.repeat(10000)}</svg>`;
    const tActive0 = performance.now();
    const cleanedActive = sanitizeSvg(unclosedScripts);
    expect(performance.now() - tActive0).toBeLessThan(80);
    expect(cleanedActive).not.toMatch(/<(?:script|iframe|object|embed)\b/i);

    // 2. <use> DAG amplification rejected even when total <use> count <= 64
    const defsDagSvg =
      '<svg viewBox="0 0 100 100"><defs><g id="g0"><rect width="10" height="10"/></g><g id="g1"><use href="#g0"/><use href="#g0"/></g></defs><use href="#g1"/></svg>';
    const symbolDagSvg =
      '<svg viewBox="0 0 100 100"><symbol id="s1"><use href="#g0"/></symbol><use href="#s1"/></svg>';
    const topLevelDagSvg =
      '<svg viewBox="0 0 100 100"><g id="g0"><rect width="5" height="5"/></g><g id="g1"><use href="#g0"/><use href="#g0"/></g><use href="#g1"/></svg>';
    expect(sanitizeSvg(defsDagSvg)).toBe('');
    expect(sanitizeSvg(symbolDagSvg)).toBe('');
    expect(sanitizeSvg(topLevelDagSvg)).toBe('');

    // 3. 2 MiB byte cap in renderVisualMapImage before sanitizeSvg
    const dir = await makeTempDir('j2s-2mib-svg-');
    const hugeSvgPath = join(dir, 'huge.svg');
    const bodyPad = `<rect width="10" height="10" data-pad="${'x'.repeat(1000)}"/>`.repeat(2200);
    await writeFile(
      hugeSvgPath,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${bodyPad}</svg>`,
      'utf-8'
    );
    const capDeck: SlideData = {
      deckName: '2 MiB Cap Deck',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Oversized External SVG',
          type: 'concept',
          bulletsOnSlide: ['Kiểm tra giới hạn 2 MiB'],
          visual: { kind: 'diagram', description: 'Fallback card expected', altText: 'Oversized' },
          sources: ['Sec'],
        },
      ],
    };
    const visualMap = new Map<number, GeneratorResult>([
      [1, { path: hugeSvgPath, format: 'svg', width: 800, height: 450 }],
    ]);
    const capHtml = await new HtmlBuilder().build(capDeck, visualMap);
    expect(capHtml).not.toContain('src="data:image/svg+xml;base64,');
    expect(capHtml).toContain('Fallback card expected');

    // 4. P2-5 hasEquationWithMathOps precision + <30ms on 50k 'a' / '='
    expect(hasEquationWithMathOps('U = E - I')).toBe(true);
    expect(hasEquationWithMathOps('U = E − I')).toBe(true);
    expect(hasEquationWithMathOps('A + (~B) + 1 = Y')).toBe(true);
    expect(hasEquationWithMathOps('Fx = 1 / Tx')).toBe(true);
    expect(hasEquationWithMathOps('Q = D XOR K')).toBe(true);

    // Reject relational/arrow operators & missing LHS
    expect(hasEquationWithMathOps('a != b + c')).toBe(false);
    expect(hasEquationWithMathOps('a <= b + c')).toBe(false);
    expect(hasEquationWithMathOps('a >= b - c')).toBe(false);
    expect(hasEquationWithMathOps('a == b + c')).toBe(false);
    expect(hasEquationWithMathOps('x => x + 1')).toBe(false);
    expect(hasEquationWithMathOps(' = a + b')).toBe(false);

    // Reject prose slashes, hyphenated words, bare flags followed by prose, and URL query strings
    expect(hasEquationWithMathOps('Z=0 báo hiệu cổng I/O sẵn sàng')).toBe(false);
    expect(hasEquationWithMathOps('C=1 khi thực hiện đọc/ghi bộ nhớ')).toBe(false);
    expect(hasEquationWithMathOps('Mode = I/O')).toBe(false);
    expect(hasEquationWithMathOps('Chế độ = đọc/ghi')).toBe(false);
    expect(hasEquationWithMathOps('Logic = and/or')).toBe(false);
    expect(hasEquationWithMathOps('Loại = JK-FF')).toBe(false);
    expect(hasEquationWithMathOps('https://example.test/watch?v=1/2')).toBe(false);
    expect(hasEquationWithMathOps('?v=1/2')).toBe(false);

    const tEqA = performance.now();
    expect(hasEquationWithMathOps('a'.repeat(50000))).toBe(false);
    expect(performance.now() - tEqA).toBeLessThan(30);

    const tEqEq = performance.now();
    expect(hasEquationWithMathOps('='.repeat(50000))).toBe(false);
    expect(performance.now() - tEqEq).toBeLessThan(30);
  });

  it('v6.3.0 [P1-1]: splits sequential numbered miniCheck answers without breaking mid-equation on "2³ = 8. 3."', async () => {
    const rawAnswer =
      '1. B – Không đồng bộ chỉ đưa CLK vào một Flip-Flop. 2. C – 2³ = 8. 3. A – Vòng hồi tiếp.';
    const parsed = parseSequentialNumberedAnswers(rawAnswer);
    expect(parsed).not.toBeNull();
    expect(parsed!.items).toHaveLength(3);
    expect(parsed!.items[0]).toEqual({
      num: '1',
      text: 'B – Không đồng bộ chỉ đưa CLK vào một Flip-Flop.',
    });
    expect(parsed!.items[1]).toEqual({
      num: '2',
      text: 'C – 2³ = 8.',
    });
    expect(parsed!.items[2]).toEqual({
      num: '3',
      text: 'A – Vòng hồi tiếp.',
    });

    const deck: SlideData = {
      deckName: 'P1-1 Equation Answer Split Test',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Kiểm tra cuối giờ',
          type: 'quiz',
          layout: 'quiz-card',
          bulletsOnSlide: [
            '1. Đưa xung CLK chung hay nối tiếp?',
            '2. Bộ đếm 3 Flip-Flop có bao nhiêu trạng thái?',
            '3. Đâu là đặc trưng mạch dãy?',
          ],
          miniCheck: {
            question: 'Chọn đáp án đúng cho 3 câu trên',
            answer: rawAnswer,
          },
          sources: ['Bài 4'],
        },
      ],
    };

    const html = await new HtmlBuilder({ theme: 'education' }).build(deck);
    expect(html).toContain('C – 2³ = 8.');
    expect(html.match(/<li class="qa-answer-item">/g)).toHaveLength(3);
  });
});



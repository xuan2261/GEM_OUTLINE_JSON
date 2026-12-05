import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { Pipeline } from '../../src/pipeline.js';
import { SlideBuilder, isDarkColor } from '../../src/slides/builder.js';
import { mergeStyle, normalizeDeck } from '../../src/normalizer.js';
import { mergeDecks } from '../../src/merger.js';
import { validateAll, type SlideData } from '../../src/schema-validator.js';
import { HTMLGenerator } from '../../src/visual/html-generator.js';
import { MermaidGenerator } from '../../src/visual/mermaid-generator.js';
import { PlaceholderGenerator } from '../../src/visual/base-generator.js';
import { CircuitGenerator } from '../../src/visual/circuit-generator.js';
import { ImageGenerator } from '../../src/visual/image-generator.js';
import { routeVisual } from '../../src/visual/router.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(__dirname, '..', '..');
const MINI_GOLDEN = join(REPO_ROOT, 'evals', 'golden', 'ky_thuat_xung_mini.stage4a.json');
const BATCH2_GOLDEN = join(REPO_ROOT, 'evals', 'golden', 'batch2_he_thong_so_dem.stage4a.json');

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

interface SlideOoxmlReport {
  slideEntries: string[];
  notesEntries: string[];
  slides: Record<
    string,
    {
      picCount: number;
      picDescrs: string[];
      tblCount: number;
      tblRows: number;
      tblTexts: string[];
      tblFills: string[];
      bgColor: string;
      bulletSizes: number[];
      allTexts: string[];
      calloutFills: string[];
    }
  >;
  notes: Record<string, string>;
}

async function inspectPptxOoxml(pptxPath: string): Promise<SlideOoxmlReport> {
  const pyScript = `
import json, re, sys, zipfile
import xml.etree.ElementTree as ET

NS = {
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
}

pptx_path = sys.argv[1]
with zipfile.ZipFile(pptx_path, 'r') as zf:
    names = zf.namelist()
    slide_entries = sorted(
        [n for n in names if re.fullmatch(r'ppt/slides/slide\\d+\\.xml', n)],
        key=lambda s: int(re.search(r'(\\d+)', s).group(1)),
    )
    notes_entries = sorted(
        [n for n in names if re.fullmatch(r'ppt/notesSlides/notesSlide\\d+\\.xml', n)],
        key=lambda s: int(re.search(r'(\\d+)', s).group(1)),
    )

    slides_info = {}
    for entry in slide_entries:
        root = ET.fromstring(zf.read(entry))
        pics = root.findall('.//p:pic', NS)
        descrs = []
        for pic in pics:
            cnvpr = pic.find('.//p:nvPicPr/p:cNvPr', NS)
            descrs.append(cnvpr.attrib.get('descr', '') if cnvpr is not None else '')

        tbls = root.findall('.//a:tbl', NS)
        tbl_rows = sum(len(t.findall('./a:tr', NS)) for t in tbls)
        tbl_texts = [
            ''.join(t.text or '' for t in tc.findall('.//a:t', NS)).strip()
            for tbl in tbls
            for tc in tbl.findall('.//a:tc', NS)
        ]
        tbl_texts = [t for t in tbl_texts if t]
        tbl_fills = []
        for tbl in tbls:
            for srgb in tbl.findall('.//a:tcPr/a:solidFill/a:srgbClr', NS):
                if 'val' in srgb.attrib:
                    tbl_fills.append(srgb.attrib['val'].upper())

        bg_el = root.find('./p:cSld/p:bg/p:bgPr/a:solidFill/a:srgbClr', NS)
        bg_color = bg_el.attrib.get('val', '').upper() if bg_el is not None else ''

        bullet_sizes = []
        for p in root.findall('.//a:p', NS):
            ppr = p.find('a:pPr', NS)
            has_bullet = ppr is not None and (
                ppr.find('a:buChar', NS) is not None or ppr.find('a:buAutoNum', NS) is not None
            )
            if has_bullet:
                for r in p.findall('a:r', NS):
                    rpr = r.find('a:rPr', NS)
                    if rpr is not None and 'sz' in rpr.attrib:
                        bullet_sizes.append(int(rpr.attrib['sz']))

        all_texts = [''.join(t.text or '' for t in p.findall('.//a:t', NS)) for p in root.findall('.//a:p', NS)]
        all_texts = [t for t in all_texts if t.strip()]

        callout_fills = []
        for sp in root.findall('.//p:sp', NS):
            srgb = sp.find('./p:spPr/a:solidFill/a:srgbClr', NS)
            if srgb is not None and 'val' in srgb.attrib:
                callout_fills.append(srgb.attrib['val'].upper())

        slides_info[entry] = {
            'picCount': len(pics),
            'picDescrs': descrs,
            'tblCount': len(tbls),
            'tblRows': tbl_rows,
            'tblTexts': tbl_texts,
            'tblFills': tbl_fills,
            'bgColor': bg_color,
            'bulletSizes': bullet_sizes,
            'allTexts': all_texts,
            'calloutFills': callout_fills,
        }

    notes_info = {}
    for entry in notes_entries:
        root = ET.fromstring(zf.read(entry))
        txt = ' '.join((t.text or '') for t in root.findall('.//a:t', NS)).strip()
        notes_info[entry] = txt

    print(json.dumps({
        'slideEntries': slide_entries,
        'notesEntries': notes_entries,
        'slides': slides_info,
        'notes': notes_info,
    }, ensure_ascii=False))
`;

  const { stdout } = await execFileAsync('python3', ['-c', pyScript, pptxPath]);
  return JSON.parse(stdout) as SlideOoxmlReport;
}

describe('OOXML PPTX quality & v5.1.1/v6.0.0 regressions', () => {
  it('converts ky_thuat_xung_mini.stage4a.json with native <a:tbl> for tables, <p:pic> for non-tables, >=20pt bullets, rich notes, callouts, and sources footers', async () => {
    const outDir = await makeTempDir('j2s-ooxml-mini-');
    const outPptx = join(outDir, 'ky_thuat_xung_mini.pptx');
    const rawDeck = JSON.parse(await readFile(MINI_GOLDEN, 'utf-8')) as SlideData;

    const pipeline = new Pipeline({ strict: true });
    const res = await pipeline.run(MINI_GOLDEN, outPptx);
    expect(res.success).toBe(true);
    expect(res.slides).toBe(6);
    expect(res.visuals).toBe(6);

    const ooxml = await inspectPptxOoxml(outPptx);

    // 1. Exactly 6 slides (ppt/slides/slide1..6.xml)
    expect(ooxml.slideEntries).toEqual([
      'ppt/slides/slide1.xml',
      'ppt/slides/slide2.xml',
      'ppt/slides/slide3.xml',
      'ppt/slides/slide4.xml',
      'ppt/slides/slide5.xml',
      'ppt/slides/slide6.xml',
    ]);

    // 2 & 3. Non-table slides (1=image, 2=process, 3=circuit, 6=diagram) contain <p:pic> with real altText;
    // structured table slides (4=table, 5=table) render native editable <a:tbl> without duplicate <p:pic>
    for (let i = 0; i < rawDeck.slides.length; i++) {
      const entry = `ppt/slides/slide${i + 1}.xml`;
      const slideInfo = ooxml.slides[entry];
      const slideData = rawDeck.slides[i];

      if (slideData.visual?.kind === 'table') {
        expect(slideInfo.tblCount).toBe(1);
        expect(slideInfo.tblRows).toBeGreaterThanOrEqual(5);
        expect(slideInfo.picCount).toBe(0);
      } else {
        const expectedAlt = slideData.visual?.altText;
        expect(slideInfo.picCount).toBeGreaterThanOrEqual(1);
        expect(slideInfo.picDescrs.some((d) => d === 'preencoded.png')).toBe(false);
        expect(slideInfo.picDescrs).toContain(expectedAlt);
        expect(slideInfo.tblCount).toBe(0);
      }
    }

    // Verify native table text & styling on slide 4 and slide 5
    const slide4 = ooxml.slides['ppt/slides/slide4.xml'];
    expect(slide4.tblTexts).toContain('Mạch vi phân RC');
    expect(slide4.tblTexts).toContain('Mạch tích phân RC');
    expect(slide4.tblFills).toContain('2E5266');
    expect(slide4.tblFills).toContain('F8FAFC');

    const slide5 = ooxml.slides['ppt/slides/slide5.xml'];
    expect(slide5.tblTexts).toContain('Phương án');
    expect(slide5.tblTexts).toContain('Trên tụ điện C');

    // 4. Bullet text runs use sz >= 2000 (>= 20pt–22pt, NOT 1600)
    const contentSlides = [2, 3, 4, 5, 6];
    for (const num of contentSlides) {
      const slideInfo = ooxml.slides[`ppt/slides/slide${num}.xml`];
      expect(slideInfo.bulletSizes.length).toBeGreaterThan(0);
      for (const sz of slideInfo.bulletSizes) {
        expect(sz).toBeGreaterThanOrEqual(2000);
      }
    }

    // 5. All 6 notes slides exist with Vietnamese speaker notes + appended pedagogy sections
    expect(ooxml.notesEntries).toHaveLength(6);
    for (let i = 0; i < rawDeck.slides.length; i++) {
      const noteText = ooxml.notes[`ppt/notesSlides/notesSlide${i + 1}.xml`];
      expect(noteText).toBeDefined();
      expect(noteText.length).toBeGreaterThan(30);
      const expectedSnippet = rawDeck.slides[i].speakerNotes!.slice(0, 28);
      expect(noteText).toContain(expectedSnippet);
    }
    expect(ooxml.notes['ppt/notesSlides/notesSlide3.xml']).toContain('[Câu hỏi dẫn dắt]');
    expect(ooxml.notes['ppt/notesSlides/notesSlide4.xml']).toContain('[Câu hỏi dẫn dắt]');
    expect(ooxml.notes['ppt/notesSlides/notesSlide5.xml']).toContain('[Kiểm tra nhanh]');
    expect(ooxml.notes['ppt/notesSlides/notesSlide6.xml']).toContain('[Gợi ý tự đọc]');

    // 6. Sources footer text appears on all content slides (slides 2..6)
    for (const num of contentSlides) {
      const slideInfo = ooxml.slides[`ppt/slides/slide${num}.xml`];
      const joinedText = slideInfo.allTexts.join('\n');
      expect(joinedText).toContain('Nguồn:');
      expect(joinedText).toContain('K18000');
    }

    // Bonus: Light-theme callout cards (definitionBox on slide 3, rememberBox on slide 6) render distinct styled fill shapes
    expect(ooxml.slides['ppt/slides/slide3.xml'].calloutFills).toContain('EDF4F8');
    expect(ooxml.slides['ppt/slides/slide3.xml'].allTexts.join('\n')).toContain('ĐỊNH NGHĨA CHUẨN');
    expect(ooxml.slides['ppt/slides/slide6.xml'].calloutFills).toContain('FEF9E7');
    expect(ooxml.slides['ppt/slides/slide6.xml'].allTexts.join('\n')).toContain('GHI NHỚ');
  }, 60000);

  it('renders slide.visual.caption cleanly below the visual in OOXML', async () => {
    const outDir = await makeTempDir('j2s-ooxml-caption-');
    const outPptx = join(outDir, 'caption.pptx');

    const imgGen = new ImageGenerator();
    const imgRes = await imgGen.generate(
      { kind: 'image', description: 'Sample waveform' },
      outDir,
      1
    );

    const deck: SlideData = {
      deckName: 'Caption Test',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Visual With Caption',
          type: 'outcomes',
          bulletsOnSlide: ['First outcome', 'Second outcome'],
          visual: {
            kind: 'image',
            altText: 'Annotated waveform figure',
            caption: 'Hình 1.1: Dạng sóng xung vuông thực tế',
          },
          speakerNotes: 'Explain caption figure.',
          sources: ['Textbook p. 5'],
        },
      ],
    };

    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(deck, new Map([[1, imgRes]]));
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);
    const slide1 = ooxml.slides['ppt/slides/slide1.xml'];
    expect(slide1.picCount).toBe(1);
    expect(slide1.picDescrs).toContain('Annotated waveform figure');
    expect(slide1.allTexts.join('\n')).toContain('Hình 1.1: Dạng sóng xung vuông thực tế');
  });

  it('HTMLGenerator handles numeric table cells [1, 2, 3], headers alias, and wraps output in .visual-root', async () => {
    const gen = new HTMLGenerator('table');
    const spec = {
      kind: 'table',
      description: 'Numeric table test',
      table: {
        title: 'Bảng hệ đếm',
        headers: ['Hệ 10', 'Hệ 2', 'Hệ 16'],
        rows: [
          [1, 2, 3],
          [10, 1010, 'A'],
        ],
      },
    };

    const html = gen.toHtml(spec, 'table');
    expect(html).toContain('<div class="visual-root">');
    expect(html).toContain('<h3>Bảng hệ đếm</h3>');
    expect(html).toContain('<th>Hệ 10</th>');
    expect(html).toContain('<td>1</td><td>2</td><td>3</td>');

    // Also works when normalizer has injected empty columns: [] alongside headers
    const htmlWithEmptyCols = gen.toHtml(
      {
        kind: 'table',
        table: {
          columns: [],
          headers: ['Cột A', 'Cột B'],
          rows: [[0, 42]],
        },
      },
      'table'
    );
    expect(htmlWithEmptyCols).toContain('<th>Cột A</th><th>Cột B</th>');
    expect(htmlWithEmptyCols).toContain('<td>0</td><td>42</td>');

    const outDir = await makeTempDir('j2s-html-num-');
    const result = await gen.generate(spec, outDir, 1);
    expect(['png', 'svg']).toContain(result.format);
  }, 30000);

  it('MermaidGenerator handles object steps [{ label: "Bước 1" }] and guards empty tree root', () => {
    const gen = new MermaidGenerator('flowchart');

    const processMmd = gen.buildMermaid(
      {
        kind: 'process',
        process: {
          direction: 'LR',
          steps: [
            { label: 'Bước 1' },
            { name: 'Bước 2' },
            { text: 'Bước 3' },
            'Bước 4',
          ],
        },
      },
      'process'
    );
    expect(processMmd).toContain('S0["Bước 1"]');
    expect(processMmd).toContain('S1["Bước 2"]');
    expect(processMmd).toContain('S2["Bước 3"]');
    expect(processMmd).toContain('S3["Bước 4"]');

    const emptyRootTreeMmd = gen.buildMermaid(
      {
        kind: 'tree',
        tree: { root: '', children: [{ label: 'Branch A' }] },
      },
      'tree'
    );
    expect(emptyRootTreeMmd).not.toContain('root(())');
    expect(emptyRootTreeMmd).toContain('root((Root))');
    expect(emptyRootTreeMmd).toContain('Branch A');
  });

  it('normalizeDeck preserves slideNumbers 6..9 on batch2_he_thong_so_dem.stage4a.json and passes validateAll', async () => {
    const batch2 = JSON.parse(await readFile(BATCH2_GOLDEN, 'utf-8')) as SlideData;
    const normalized = normalizeDeck(batch2);

    expect(normalized.slides.map((s) => s.slideNumber)).toEqual([6, 7, 8, 9]);

    const normalRes = validateAll(normalized);
    expect(normalRes.valid).toBe(true);
    expect(normalRes.errors).toEqual([]);

    const strictRes = validateAll(normalized, { strict: true });
    expect(strictRes.valid).toBe(true);
    expect(strictRes.errors).toEqual([]);
  });

  it('truncates plain strings BEFORE XML-escaping across SVG generators so entities are never broken', async () => {
    const outDir = await makeTempDir('j2s-xml-entity-');
    // Craft strings with `&` and `"` straddling both the 60-char and 80-char boundaries
    const tricky60 = `${'A'.repeat(58)}&"<>tail`;
    const tricky80 = `${'B'.repeat(78)}&"<>tail`;

    const placeholderRes = await new PlaceholderGenerator().generate(
      { kind: 'custom', description: tricky60 },
      outDir,
      1
    );
    const circuitRes = await new CircuitGenerator().generate(
      { kind: 'circuit', description: tricky60, circuit: { type: 'generic', components: [] } },
      outDir,
      2
    );
    const imageRes = await new ImageGenerator().generate(
      { kind: 'image', image: { subject: tricky80, style: 'clean & "bold"' } },
      outDir,
      3
    );

    // Every generated SVG must parse cleanly as valid XML
    const parseCheck = `
import sys, xml.etree.ElementTree as ET
for p in sys.argv[1:]:
    ET.parse(p)
print("OK")
`;
    const { stdout } = await execFileAsync('python3', [
      '-c',
      parseCheck,
      placeholderRes.path,
      circuitRes.path,
      imageRes.path,
    ]);
    expect(stdout.trim()).toBe('OK');
  });

  it('uses dark-theme callout contrast (never EDF4F8/FEF9E7), dark table fills, and rich pedagogy notes when deck theme is dark', async () => {
    expect(isDarkColor('#1F2937')).toBe(true);
    expect(isDarkColor('0F172A')).toBe(true);
    expect(isDarkColor('#FFFFFF')).toBe(false);
    expect(isDarkColor('#F8FAFC')).toBe(false);

    const outDir = await makeTempDir('j2s-ooxml-dark-');
    const outPptx = join(outDir, 'dark.pptx');

    const deck: SlideData = {
      deckName: 'Dark Theme Lecture',
      totalSlides: 2,
      theme: 'dark',
      slides: [
        {
          slideNumber: 1,
          title: 'Dark Callouts & Pedagogy Notes',
          type: 'concept',
          bulletsOnSlide: ['Bullet 1 on dark slide', 'Bullet 2 on dark slide'],
          definitionBox: {
            label: 'ĐỊNH NGHĨA',
            text: 'Băng thông kênh là dải tần số mà tín hiệu truyền qua suy hao nhỏ hơn 3 dB.',
          },
          rememberBox: {
            label: 'GHI NHỚ',
            items: ['Kiểm tra tương phản WCAG trên nền tối.', 'Luôn giữ kích thước chữ >= 20pt.'],
          },
          guidingQuestions: [
            {
              type: 'prediction',
              question: 'Điều gì xảy ra nếu tăng tần số cắt gấp đôi?',
              purpose: 'Kiểm tra hiểu biết quan hệ fc và RC',
              timing: 'after_diagram',
            },
          ],
          commonMistakes: ['Quên hệ số 2π khi tính tần số cắt fc.'],
          selfReadingHint: true,
          selfReadingNote: 'Đọc thêm mục 2.3 trong giáo trình trang 45–50.',
          miniCheck: {
            question: 'Công thức tần số cắt mạch RC là gì?',
            answer: 'fc = 1 / (2πRC)',
          },
          speakerNotes: 'Giảng viên giải thích định nghĩa trên nền tối.',
          sources: ['Giáo trình Chương 2'],
        },
        {
          slideNumber: 2,
          title: 'Dark Comparison Native Table',
          type: 'comparison',
          bulletsOnSlide: ['So sánh trực tiếp hai kiến trúc'],
          visual: {
            kind: 'comparison',
            altText: 'Bảng so sánh RISC và CISC',
            caption: 'Bảng 2.1: Đối chiếu kiến trúc RISC và CISC',
            visualSpec: {
              comparison: {
                items: [
                  { name: 'RISC', features: { 'Tập lệnh': 'Đơn giản', 'Độ dài lệnh': 'Cố định' } },
                  { name: 'CISC', features: { 'Tập lệnh': 'Phức tạp', 'Độ dài lệnh': 'Biến đổi' } },
                ],
                features: ['Tập lệnh', 'Độ dài lệnh'],
              },
            },
          },
          speakerNotes: 'So sánh RISC và CISC.',
          sources: ['Giáo trình Kiến trúc Máy tính'],
        },
      ],
    };

    // Pass default CLI theme ('education') so jsonData.theme = 'dark' takes effect automatically
    const normalized = normalizeDeck(deck);
    expect(validateAll(normalized, { strict: true }).valid).toBe(true);
    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(normalized);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);
    const slide1 = ooxml.slides['ppt/slides/slide1.xml'];
    expect(slide1.bgColor).toBe('1F2937');
    expect(slide1.calloutFills).toContain('1E293B');
    expect(slide1.calloutFills).toContain('2D2412');
    expect(slide1.calloutFills).not.toContain('EDF4F8');
    expect(slide1.calloutFills).not.toContain('FEF9E7');

    const note1 = ooxml.notes['ppt/notesSlides/notesSlide1.xml'];
    expect(note1).toContain('Giảng viên giải thích định nghĩa trên nền tối.');
    expect(note1).toContain('[Câu hỏi dẫn dắt]');
    expect(note1).toContain('Điều gì xảy ra nếu tăng tần số cắt gấp đôi?');
    expect(note1).toContain('[Lỗi thường gặp]');
    expect(note1).toContain('Quên hệ số 2π');
    expect(note1).toContain('[Gợi ý tự đọc]');
    expect(note1).toContain('Đọc thêm mục 2.3');
    expect(note1).toContain('[Kiểm tra nhanh]');
    expect(note1).toContain('Công thức tần số cắt mạch RC là gì?');
    expect(note1).toContain('fc = 1 / (2πRC)');

    // Slide 2: native comparison <a:tbl> with dark zebra fills and caption
    const slide2 = ooxml.slides['ppt/slides/slide2.xml'];
    expect(slide2.bgColor).toBe('1F2937');
    expect(slide2.tblCount).toBe(1);
    expect(slide2.picCount).toBe(0);
    expect(slide2.tblRows).toBe(3);
    expect(slide2.tblTexts).toContain('Tiêu chí');
    expect(slide2.tblTexts).toContain('RISC');
    expect(slide2.tblTexts).toContain('CISC');
    expect(slide2.tblFills).toContain('1E293B');
    expect(slide2.tblFills).toContain('0F172A');
    expect(slide2.allTexts.join('\n')).toContain('Bảng 2.1: Đối chiếu kiến trúc RISC và CISC');
  });

  it('falls back gracefully to visualResult image when table visualSpec has empty rows', async () => {
    const outDir = await makeTempDir('j2s-ooxml-tbl-fallback-');
    const outPptx = join(outDir, 'fallback.pptx');
    const fallbackImg = await new PlaceholderGenerator().generate(
      { kind: 'table', description: 'Fallback table image' },
      outDir,
      1
    );

    const deck: SlideData = {
      deckName: 'Table Fallback',
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: 'Empty Table Spec',
          type: 'table',
          bulletsOnSlide: ['Fallback bullet'],
          visual: {
            kind: 'table',
            altText: 'Fallback table graphic',
            visualSpec: { table: { columns: [], rows: [] } },
          },
          speakerNotes: 'Table fallback test.',
          sources: ['Doc'],
        },
      ],
    };

    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(deck, new Map([[1, fallbackImg]]));
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);
    const slide1 = ooxml.slides['ppt/slides/slide1.xml'];
    expect(slide1.tblCount).toBe(0);
    expect(slide1.picCount).toBe(1);
    expect(slide1.picDescrs).toContain('Fallback table graphic');
  });

  it('inherits deck defaultStyle across normalizer, merger (with differing batch styles), and SlideBuilder', async () => {
    const mergedStyle = mergeStyle(
      {
        colorPalette: { primary: '#222222', background: '#0F172A', text: '#F8FAFC' },
        layout: {
          marginPx: 30,
          signatureOverlay: { enabled: false, position: 'bottom-right', heightPx: 24 },
        },
      },
      {
        colorPalette: { primary: '#38BDF8' },
        layout: { signatureOverlay: { enabled: true } },
      }
    );
    expect(mergedStyle?.colorPalette).toEqual({
      primary: '#38BDF8',
      background: '#0F172A',
      text: '#F8FAFC',
    });
    expect((mergedStyle?.layout as Record<string, unknown>)?.marginPx).toBe(30);
    expect((mergedStyle?.layout as Record<string, unknown>)?.signatureOverlay).toEqual({
      enabled: true,
      position: 'bottom-right',
      heightPx: 24,
    });

    // Batch wrapper normalization preserves batch semantics & priority: slide.style > defaultStyle > deck.colorPalette
    const batch1: SlideData = {
      theme: 'dark',
      colorPalette: { accent: '#AAAAAA', primary: '#111111' },
      defaultStyle: {
        colorPalette: { primary: '#38BDF8', background: '#0F172A', text: '#F8FAFC' },
        layout: { marginPx: 30 },
      },
      slides: [
        {
          slideNumber: 6,
          title: 'Batch Slide 6',
          type: 'concept',
          definitionBox: { label: 'ĐỊNH NGHĨA', text: 'Nội dung nền tối từ defaultStyle.' },
          speakerNotes: 'Notes 6',
          sources: ['Ref 6'],
        },
      ],
    };
    const normBatch = normalizeDeck(batch1);
    expect(normBatch.deckName).toBeUndefined();
    expect(normBatch.totalSlides).toBeUndefined();
    expect(validateAll(normBatch, { strict: true }).valid).toBe(true);
    expect((normBatch.slides[0].style?.colorPalette as Record<string, string>)?.primary).toBe('#38BDF8');
    expect((normBatch.slides[0].style?.colorPalette as Record<string, string>)?.accent).toBe('#AAAAAA');

    // mergeDecks preserves root defaultStyle & theme and materializes differing per-batch defaultStyles
    const batch2: SlideData = {
      defaultStyle: {
        colorPalette: { primary: '#22C55E', background: '#111827', text: '#F9FAFB' },
        layout: { marginPx: 30 },
      },
      slides: [
        {
          slideNumber: 7,
          title: 'Batch Slide 7',
          type: 'concept',
          speakerNotes: 'Notes 7',
          sources: ['Ref 7'],
        },
      ],
    };
    const mergedDeck = mergeDecks([batch1, batch2], { deckName: 'Merged Styled Deck' });
    expect(mergedDeck.theme).toBe('dark');
    expect(mergedDeck.defaultStyle).toBeDefined();
    expect(validateAll(mergedDeck, { strict: true }).valid).toBe(true);
    expect((mergedDeck.slides[0].style?.colorPalette as Record<string, string>)?.primary).toBe('#38BDF8');
    expect((mergedDeck.slides[1].style?.colorPalette as Record<string, string>)?.primary).toBe('#22C55E');

    // SlideBuilder inherits defaultStyle.colorPalette even without pre-normalizing slide.style
    const outDir = await makeTempDir('j2s-ooxml-defstyle-');
    const outPptx = join(outDir, 'default-style.pptx');
    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(batch1);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);
    const slide1 = ooxml.slides['ppt/slides/slide1.xml'];
    expect(slide1.bgColor).toBe('0F172A');
    expect(slide1.calloutFills).toContain('1E293B');
    expect(slide1.calloutFills).not.toContain('EDF4F8');
  });

  it('forwards renderDescription and sourceAnchor in routeVisual and renders a clean academic card in ImageGenerator', async () => {
    const outDir = await makeTempDir('j2s-img-card-');
    const routed = await routeVisual(
      {
        kind: 'image',
        description: 'Sơ đồ hệ thống radar cảnh giới trên nền học thuật',
        renderDescription: 'STYLE: clean academic illustration. SUBJECT: pulse radar display.',
        sourceAnchor: 'Bài giảng Kỹ thuật xung – Trang 1',
      },
      outDir,
      1
    );
    expect(routed).not.toBeNull();
    const svg = await readFile(routed!.path, 'utf-8');
    expect(svg).toContain('#F8FAFC');
    expect(svg).toContain('#2E5266');
    const plainSvgText = svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(plainSvgText).toContain('Sơ đồ hệ thống radar cảnh giới trên nền học thuật');
    expect(plainSvgText).toContain('pulse radar display.');
    expect(plainSvgText).toContain('Bài giảng Kỹ thuật xung – Trang 1');
    expect(svg).not.toContain('[IMAGE PLACEHOLDER]');
    expect(svg).not.toContain('AI image generation skipped');
    expect(svg).not.toContain('#e91e63');
  });
});

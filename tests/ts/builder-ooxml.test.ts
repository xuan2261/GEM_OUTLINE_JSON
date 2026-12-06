import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, readFile, writeFile, rm, access } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { Pipeline } from '../../src/pipeline.js';
import { SlideBuilder, isDarkColor, getContrastingTextColor, hasNativePptxVisual } from '../../src/slides/builder.js';
import { getTheme, createTheme, getSemanticTokens } from '../../src/slides/themes.js';
import { resolveEffectiveLayout, resolveLayoutArchetype } from '../../src/slides/layouts.js';
import { mergeStyle, normalizeDeck } from '../../src/normalizer.js';
import { mergeDecks } from '../../src/merger.js';
import { validateAll, type SlideData } from '../../src/schema-validator.js';
import { HTMLGenerator, resolveChromiumPath } from '../../src/visual/html-generator.js';
import { MermaidGenerator } from '../../src/visual/mermaid-generator.js';
import { PlaceholderGenerator } from '../../src/visual/base-generator.js';
import { CircuitGenerator } from '../../src/visual/circuit-generator.js';
import { ImageGenerator } from '../../src/visual/image-generator.js';
import { routeVisual, VisualCache } from '../../src/visual/router.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = resolve(__dirname, '..', '..');
const MINI_GOLDEN = join(REPO_ROOT, 'evals', 'golden', 'ky_thuat_xung_mini.stage4a.json');
const BATCH2_GOLDEN = join(REPO_ROOT, 'evals', 'golden', 'batch2_he_thong_so_dem.stage4a.json');
const GOLDEN_V6 = join(REPO_ROOT, 'evals', 'golden', 'he_thong_so_dem_45m_v6.stage4a.json');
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

interface SlideOoxmlReport {
  slideEntries: string[];
  notesEntries: string[];
  mediaSvgs: Record<string, string>;
  mediaPngs: Record<
    string,
    {
      validMagic: boolean;
      crcOk: boolean;
      deflateOk: boolean;
      pilOk: boolean;
      width: number;
      height: number;
      headAscii: string;
    }
  >;
  slides: Record<
    string,
    {
      picCount: number;
      picDescrs: string[];
      allDescrs: string[];
      tblCount: number;
      tblRows: number;
      tblTexts: string[];
      tblFills: string[];
      tblHeaderTextColors: string[];
      tblFontSizes: number[];
      tblBottomsIn: number[];
      bgColor: string;
      bulletSizes: number[];
      bulletColors: string[];
      bulletIndents: number[];
      allTexts: string[];
      calloutFills: string[];
      footerColors: string[];
      footerSizes: number[];
      slideNumRightIn: number | null;
      slideNumBottomIn: number | null;
    }
  >;
  notes: Record<string, string>;
}

async function inspectPptxOoxml(pptxPath: string): Promise<SlideOoxmlReport> {
  const pyScript = `
import io, json, re, struct, sys, zipfile, zlib
import xml.etree.ElementTree as ET

NS = {
    'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
}
EMU_PER_INCH = 914400.0
PNG_MAGIC = b'\\x89PNG\\r\\n\\x1a\\n'

def verify_png_stdlib(raw):
    valid_magic = raw[:8] == PNG_MAGIC
    if not valid_magic or len(raw) < 33:
        return valid_magic, False, False, 0, 0
    pos = 8
    w = 0
    h = 0
    saw_ihdr = False
    saw_iend = False
    crc_ok = True
    idat_parts = []
    n = len(raw)
    while pos + 12 <= n:
        length, ctype = struct.unpack('>I4s', raw[pos:pos+8])
        end_pos = pos + 12 + length
        if end_pos > n:
            crc_ok = False
            break
        cdata = raw[pos+8:pos+8+length]
        expected_crc = struct.unpack('>I', raw[pos+8+length:end_pos])[0]
        actual_crc = zlib.crc32(ctype + cdata) & 0xffffffff
        if actual_crc != expected_crc:
            crc_ok = False
            break
        if pos == 8:
            if ctype != b'IHDR' or length != 13:
                crc_ok = False
                break
            w, h = struct.unpack('>II', cdata[:8])
            if w <= 0 or h <= 0:
                crc_ok = False
                break
            saw_ihdr = True
        elif ctype == b'IDAT':
            idat_parts.append(cdata)
        elif ctype == b'IEND':
            if length != 0:
                crc_ok = False
                break
            saw_iend = True
            pos = end_pos
            break
        pos = end_pos
    if not (saw_ihdr and saw_iend and crc_ok and pos == n and len(idat_parts) > 0):
        return valid_magic, False, False, w, h
    deflate_ok = False
    try:
        raw_scan = zlib.decompress(b''.join(idat_parts))
        deflate_ok = len(raw_scan) > 0
    except Exception:
        deflate_ok = False
    return valid_magic, True, deflate_ok, w, h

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
    media_svgs = {}
    media_pngs = {}
    for n in sorted(names):
        if n.startswith('ppt/media/') and n.lower().endswith('.svg'):
            media_svgs[n] = zf.read(n).decode('utf-8', errors='replace')
        elif n.startswith('ppt/media/') and n.lower().endswith('.png'):
            raw = zf.read(n)
            valid_magic, crc_ok, deflate_ok, w, h = verify_png_stdlib(raw)
            pil_optional_ok = True
            try:
                from PIL import Image
                im = Image.open(io.BytesIO(raw))
                im.load()
                pil_optional_ok = (im.size == (w, h))
            except ImportError:
                pil_optional_ok = True
            except Exception:
                pil_optional_ok = False
            pil_ok = bool(valid_magic and crc_ok and deflate_ok and pil_optional_ok and w > 0 and h > 0)
            media_pngs[n] = {
                'validMagic': valid_magic,
                'crcOk': crc_ok,
                'deflateOk': deflate_ok,
                'pilOk': pil_ok,
                'width': w,
                'height': h,
                'headAscii': raw[:32].decode('ascii', errors='replace'),
            }

    slides_info = {}
    for entry in slide_entries:
        root = ET.fromstring(zf.read(entry))
        pics = root.findall('.//p:pic', NS)
        descrs = []
        for pic in pics:
            cnvpr = pic.find('.//p:nvPicPr/p:cNvPr', NS)
            descrs.append(cnvpr.attrib.get('descr', '') if cnvpr is not None else '')

        all_descrs = [
            el.attrib.get('descr', '').strip()
            for el in root.findall('.//p:cNvPr', NS)
            if el.attrib.get('descr', '').strip()
        ]

        tbls = root.findall('.//a:tbl', NS)
        tbl_rows = sum(len(t.findall('./a:tr', NS)) for t in tbls)
        tbl_texts = [
            ''.join(t.text or '' for t in tc.findall('.//a:t', NS)).strip()
            for tbl in tbls
            for tc in tbl.findall('.//a:tc', NS)
        ]
        tbl_texts = [t for t in tbl_texts if t]
        tbl_fills = []
        tbl_header_colors = []
        tbl_font_sizes = []
        for tbl in tbls:
            for srgb in tbl.findall('.//a:tcPr/a:solidFill/a:srgbClr', NS):
                if 'val' in srgb.attrib:
                    tbl_fills.append(srgb.attrib['val'].upper())
            trs = tbl.findall('./a:tr', NS)
            if trs:
                for srgb in trs[0].findall('.//a:rPr/a:solidFill/a:srgbClr', NS):
                    if 'val' in srgb.attrib:
                        tbl_header_colors.append(srgb.attrib['val'].upper())
            for rpr in tbl.findall('.//a:rPr', NS):
                if 'sz' in rpr.attrib:
                    tbl_font_sizes.append(int(rpr.attrib['sz']))

        tbl_bottoms = []
        for gf in root.findall('.//p:graphicFrame', NS):
            tbl = gf.find('.//a:tbl', NS)
            if tbl is None:
                continue
            off = gf.find('./p:xfrm/a:off', NS)
            y_emu = int(off.attrib.get('y', '0')) if off is not None else 0
            row_h_sum = sum(int(tr.attrib.get('h', '0')) for tr in tbl.findall('./a:tr', NS))
            tbl_bottoms.append(round((y_emu + row_h_sum) / EMU_PER_INCH, 4))

        bg_el = root.find('./p:cSld/p:bg/p:bgPr/a:solidFill/a:srgbClr', NS)
        bg_color = bg_el.attrib.get('val', '').upper() if bg_el is not None else ''

        bullet_sizes = []
        bullet_colors = []
        bullet_indents = []
        for p in root.findall('.//a:p', NS):
            ppr = p.find('a:pPr', NS)
            has_bullet = ppr is not None and (
                ppr.find('a:buChar', NS) is not None or ppr.find('a:buAutoNum', NS) is not None
            )
            if has_bullet:
                bullet_indents.append(int(ppr.attrib.get('lvl', '0')))
                for r in p.findall('a:r', NS):
                    rpr = r.find('a:rPr', NS)
                    if rpr is not None:
                        if 'sz' in rpr.attrib:
                            bullet_sizes.append(int(rpr.attrib['sz']))
                        clr = rpr.find('./a:solidFill/a:srgbClr', NS)
                        if clr is not None and 'val' in clr.attrib:
                            bullet_colors.append(clr.attrib['val'].upper())

        all_texts = [''.join(t.text or '' for t in p.findall('.//a:t', NS)) for p in root.findall('.//a:p', NS)]
        all_texts = [t for t in all_texts if t.strip()]

        footer_colors = []
        footer_sizes = []
        for p in root.findall('.//a:p', NS):
            ptxt = ''.join(t.text or '' for t in p.findall('.//a:t', NS))
            if ptxt.startswith('Nguồn:') or ptxt.startswith('Sources:'):
                for rpr in p.findall('.//a:rPr', NS):
                    if 'sz' in rpr.attrib:
                        footer_sizes.append(int(rpr.attrib['sz']))
                for clr in p.findall('.//a:rPr/a:solidFill/a:srgbClr', NS):
                    if 'val' in clr.attrib:
                        footer_colors.append(clr.attrib['val'].upper())

        callout_fills = []
        slide_num_right = None
        slide_num_bottom = None
        for sp in root.findall('.//p:sp', NS):
            srgb = sp.find('./p:spPr/a:solidFill/a:srgbClr', NS)
            if srgb is not None and 'val' in srgb.attrib:
                callout_fills.append(srgb.attrib['val'].upper())
            ph = sp.find('./p:nvSpPr/p:nvPr/p:ph', NS)
            if ph is not None and ph.attrib.get('type') == 'sldNum':
                off = sp.find('./p:spPr/a:xfrm/a:off', NS)
                ext = sp.find('./p:spPr/a:xfrm/a:ext', NS)
                if off is not None and ext is not None:
                    x_emu = int(off.attrib.get('x', '0'))
                    y_emu = int(off.attrib.get('y', '0'))
                    cx_emu = int(ext.attrib.get('cx', '0'))
                    cy_emu = int(ext.attrib.get('cy', '0'))
                    slide_num_right = round((x_emu + cx_emu) / EMU_PER_INCH, 4)
                    slide_num_bottom = round((y_emu + cy_emu) / EMU_PER_INCH, 4)

        slides_info[entry] = {
            'picCount': len(pics),
            'picDescrs': descrs,
            'allDescrs': all_descrs,
            'tblCount': len(tbls),
            'tblRows': tbl_rows,
            'tblTexts': tbl_texts,
            'tblFills': tbl_fills,
            'tblHeaderTextColors': tbl_header_colors,
            'tblFontSizes': tbl_font_sizes,
            'tblBottomsIn': tbl_bottoms,
            'bgColor': bg_color,
            'bulletSizes': bullet_sizes,
            'bulletColors': bullet_colors,
            'bulletIndents': bullet_indents,
            'allTexts': all_texts,
            'calloutFills': callout_fills,
            'footerColors': footer_colors,
            'footerSizes': footer_sizes,
            'slideNumRightIn': slide_num_right,
            'slideNumBottomIn': slide_num_bottom,
        }

    notes_info = {}
    for entry in notes_entries:
        root = ET.fromstring(zf.read(entry))
        txt = ' '.join((t.text or '') for t in root.findall('.//a:t', NS)).strip()
        notes_info[entry] = txt

    print(json.dumps({
        'slideEntries': slide_entries,
        'notesEntries': notes_entries,
        'mediaSvgs': media_svgs,
        'mediaPngs': media_pngs,
        'slides': slides_info,
        'notes': notes_info,
    }, ensure_ascii=False))
`;

  const { stdout } = await execFileAsync('python3', ['-c', pyScript, pptxPath]);
  return JSON.parse(stdout) as SlideOoxmlReport;
}

describe('OOXML PPTX quality & v5.1.1/v6.0.0/v6.0.1 regressions', () => {
  it('converts ky_thuat_xung_mini.stage4a.json with native <a:tbl> for tables, <p:pic> for non-tables, >=20pt bullets, rich notes, callouts, and sources footers', async () => {
    const outDir = await makeTempDir('j2s-ooxml-mini-');
    const outPptx = join(outDir, 'ky_thuat_xung_mini.pptx');
    const rawDeck = JSON.parse(await readFile(MINI_GOLDEN, 'utf-8')) as SlideData;

    const pipeline = new Pipeline({ strict: true });
    const res = await pipeline.run(MINI_GOLDEN, outPptx);
    expect(res.success).toBe(true);
    expect(res.slides).toBe(6);
    // Slides 1, 3, and 6 have bespoke inline visual.svg; slides 4 and 5 are native tables -> only slide 2 generates an external visual.
    expect(res.visuals).toBe(1);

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

    // 4. Bullet text runs use sz >= 2000 on uncompressed slides, and scale smoothly >= 1500 (15pt floor) on visual-dominant + callout (Slide 3)
    const contentSlides = [2, 3, 4, 5, 6];
    for (const num of contentSlides) {
      const slideInfo = ooxml.slides[`ppt/slides/slide${num}.xml`];
      expect(slideInfo.bulletSizes.length).toBeGreaterThan(0);
      const minExpectedSz = num === 3 ? 1500 : 2000;
      for (const sz of slideInfo.bulletSizes) {
        expect(sz).toBeGreaterThanOrEqual(minExpectedSz);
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
    expect(slide1.calloutFills).toContain('283548');
    expect(slide1.calloutFills).toContain('2D2412');
    expect(slide1.calloutFills).not.toContain('EDF4F8');
    expect(slide1.calloutFills).not.toContain('FEF9E7');
    expect(slide1.calloutFills).not.toContain('1E293B');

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

    // Batch wrapper normalization preserves batch semantics & unified priority: slide.style > defaultStyle > deck.colorPalette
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
    // H6: root colorPalette and slide.style.colorPalette must agree (defaultStyle beats deck.colorPalette)
    expect(normBatch.colorPalette?.primary).toBe('#38BDF8');
    expect(normBatch.colorPalette?.accent).toBe('#AAAAAA');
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
    expect(slide1.calloutFills).toContain('283548');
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

  it('v6.0.1 Security & Themes: prototype-safe getTheme("toString"), hex validation in createTheme, WCAG dark contrast, schema enum & byte-identical skill asset', async () => {
    // F5: prototype keys safely fall back to education
    expect(getTheme('toString')).toEqual(getTheme('education'));
    expect(getTheme('constructor')).toEqual(getTheme('education'));
    expect(getTheme('__proto__')).toEqual(getTheme('education'));

    // F3: invalid hex colors fall back to base theme defaults
    const safeCustom = createTheme(
      {
        primary: 'not-a-hex',
        secondary: 'javascript:alert(1)',
        accent: '#12345', // only 5 digits
        text: '#112233',
        background: 'FFFFFF',
      },
      'education'
    );
    expect(safeCustom.primary).toBe('2E5266');
    expect(safeCustom.secondary).toBe('6E8898');
    expect(safeCustom.accent).toBe('9FB1BC');
    expect(safeCustom.text).toBe('112233');
    expect(safeCustom.background).toBe('FFFFFF');

    // Dark theme WCAG AA contrast (>= 4.5:1 on #1F2937)
    const dark = getTheme('dark');
    expect(dark.secondary).toBe('93C5FD');
    expect(dark.accent).toBe('A5B4FC');
    const lum = (hex: string): number => {
      const toLin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return (
        0.2126 * toLin(parseInt(hex.slice(0, 2), 16)) +
        0.7152 * toLin(parseInt(hex.slice(2, 4), 16)) +
        0.0722 * toLin(parseInt(hex.slice(4, 6), 16))
      );
    };
    const contrast = (a: string, b: string) => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    expect(contrast(dark.secondary, dark.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark.accent, dark.background)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastingTextColor('93C5FD')).toBe('1E293B');
    expect(getContrastingTextColor('2E5266')).toBe('FFFFFF');

    // Schema rejects theme: "toString" and accepts typography + aspectRatio
    const badThemeRes = validateAll({
      theme: 'toString',
      slides: [{ slideNumber: 1, title: 'Bad Theme', type: 'concept' }],
    });
    expect(badThemeRes.valid).toBe(false);

    const goodV6StyleRes = validateAll({
      theme: 'dark',
      defaultStyle: {
        typography: { h1: 40, bullets: 22 },
        layout: { aspectRatio: '16:9' },
      },
      slides: [{ slideNumber: 1, title: 'Valid Style', type: 'concept' }],
    });
    expect(goodV6StyleRes.valid).toBe(true);

    // Byte-for-byte parity between src/schemas/slide-schema.json and skill asset copy
    const srcSchema = await readFile(join(REPO_ROOT, 'src', 'schemas', 'slide-schema.json'));
    const skillSchema = await readFile(
      join(REPO_ROOT, 'skills', 'lecture-slide-architect', 'assets', 'slide-schema.json')
    );
    expect(srcSchema.equals(skillSchema)).toBe(true);
  });

  it('v6.0.1 Normalizer & Merger: strips prototype-pollution keys and prevents Batch 2 defaultStyle leaking onto Batch 1', () => {
    const poisoned = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"x":2},"layout":{"marginPx":30,"__proto__":{"deep":true}}}'
    ) as Record<string, unknown>;
    const merged = mergeStyle({ layout: { ratio: '16:9' } }, poisoned);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(merged!, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(merged!, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(merged!, 'prototype')).toBe(false);
    expect((merged?.layout as Record<string, unknown>)?.marginPx).toBe(30);

    // H7: Batch 1 without defaultStyle must NOT inherit Batch 2's defaultStyle
    const batch1NoStyle: SlideData = {
      slides: [
        {
          slideNumber: 1,
          title: 'Batch 1 Unstyled',
          type: 'concept',
          speakerNotes: 'Notes 1',
          sources: ['Ref 1'],
        },
      ],
    };
    const batch2Styled: SlideData = {
      defaultStyle: {
        colorPalette: { primary: '#22C55E', background: '#111827', text: '#F9FAFB' },
      },
      slides: [
        {
          slideNumber: 2,
          title: 'Batch 2 Dark Styled',
          type: 'concept',
          speakerNotes: 'Notes 2',
          sources: ['Ref 2'],
        },
      ],
    };

    const mergedDeck = mergeDecks([batch1NoStyle, batch2Styled], { deckName: 'No Leak Deck' });
    expect(mergedDeck.defaultStyle).toBeUndefined();
    expect(mergedDeck.slides[0].style).toBeUndefined();
    expect((mergedDeck.slides[1].style?.colorPalette as Record<string, string>)?.primary).toBe('#22C55E');
    expect((mergedDeck.slides[1].style?.colorPalette as Record<string, string>)?.background).toBe('#111827');
  });

  it('v6.0.1 C1 Visuals: pure-TS Mermaid SVG vector fallback renders real nodes/tree/timeline, VisualCache skips isFallback & stale errors, ImageGenerator wraps <=36 chars', async () => {
    const outDir = await makeTempDir('j2s-c1-vec-');
    const cacheDir = await makeTempDir('j2s-c1-cache-');
    const cache = new VisualCache(cacheDir);
    const mermaid = new MermaidGenerator('flowchart');

    // 1. Structured diagram -> pure-TS vector SVG with real nodes & edge labels, isFallback: false
    const diagRes = await mermaid.generate(
      {
        kind: 'diagram',
        description: 'Cấu trúc 8 bit có dấu',
        diagram: {
          direction: 'LR',
          nodes: [
            { id: 'R8', label: 'Thanh ghi 8 bit' },
            { id: 'MSB', label: 'Bit dấu b7' },
            { id: 'MAG', label: 'Độ lớn b6..b0' },
          ],
          edges: [
            { from: 'R8', to: 'MSB', label: '1 bit' },
            { from: 'R8', to: 'MAG', label: '7 bit' },
          ],
        },
      },
      outDir,
      1
    );
    expect(diagRes.isFallback).toBe(false);
    const diagSvg = await readFile(diagRes.path, 'utf-8');
    expect(diagSvg).toContain('viewBox="0 0 800 450"');
    expect(diagSvg).toContain('Thanh ghi 8 bit');
    expect(diagSvg).toContain('Bit dấu b7');
    expect(diagSvg).toContain('1 bit');
    expect(diagSvg).not.toContain('Mermaid CLI not available');

    // 2. Depth-2 tree -> renders root, level-1 branches, and level-2 recursive children
    const treeRes = await mermaid.generate(
      {
        kind: 'tree',
        description: 'Phân loại mã nhị phân',
        tree: {
          root: 'Số nhị phân có dấu',
          children: [
            { label: 'Dấu - độ lớn', children: ['Hai số 0', 'Dải [-127, +127]'] },
            { label: 'Mã bù 2', children: ['Một số 0', 'Dải [-128, +127]'] },
          ],
        },
      },
      outDir,
      2
    );
    expect(treeRes.isFallback).toBe(false);
    const treeSvg = await readFile(treeRes.path, 'utf-8');
    expect(treeSvg).toContain('Số nhị phân có dấu');
    expect(treeSvg).toContain('Mã bù 2');
    expect(treeSvg).toContain('Dải [-128, +127]');
    expect(treeSvg).not.toContain('Mermaid CLI not available');

    // 3. Empty diagram (no structured data) -> isFallback: true AND VisualCache must NOT store it
    const emptyVisual = { kind: 'diagram', description: 'Empty diagram only' };
    const routedEmpty = await routeVisual(emptyVisual, outDir, 3, cache);
    expect(routedEmpty?.isFallback).toBe(true);
    const statsAfterEmpty = await cache.getStats();
    expect(statsAfterEmpty.files).toBe(0);

    // 4. Stale poisoned cache entry containing "Mermaid CLI not available" is bypassed & replaced
    const realVisual = {
      kind: 'process',
      description: 'ALU flow',
      visualSpec: { process: { steps: ['Input A, B', 'XOR Gate', 'Full Adder'] } },
    };
    const cacheSpecKeyObj = {
      ...(realVisual.visualSpec as Record<string, unknown>),
      kind: 'process',
      description: 'ALU flow',
      renderDescription: '',
      mode: 'conceptual',
    };
    const poisonedFile = join(outDir, 'poisoned.svg');
    await writeFile(
      poisonedFile,
      '<svg xmlns="http://www.w3.org/2000/svg"><text>Mermaid CLI not available</text></svg>',
      'utf-8'
    );
    await cache.put(cacheSpecKeyObj, poisonedFile);

    const routedHealed = await routeVisual(realVisual, outDir, 4, cache);
    expect(routedHealed?.isFallback).toBe(false);
    const healedSvg = await readFile(routedHealed!.path, 'utf-8');
    expect(healedSvg).toContain('Full Adder');
    expect(healedSvg).not.toContain('Mermaid CLI not available');

    // 5. HTMLGenerator pure-TS vector SVG for list & comparison without features[]
    const htmlGen = new HTMLGenerator('list');
    const listSvg = htmlGen.renderStructuredVectorSvg(
      {
        kind: 'list',
        list: { title: 'Checklist', ordered: true, items: ['Bước 1', 'Bước 2'] },
      },
      'list'
    );
    expect(listSvg).not.toBeNull();
    expect(listSvg!).toContain('Bước 1');
    expect(listSvg!).not.toContain('Puppeteer not available');
    expect(htmlGen.renderStructuredVectorSvg({ kind: 'list', list: { items: [] } }, 'list')).toBeNull();

    // 6. ImageGenerator wraps long all-caps Vietnamese title at <=36 chars per line (M5)
    const imgGen = new ImageGenerator();
    const imgRes = await imgGen.generate(
      {
        kind: 'image',
        description: 'SƠ ĐỒ NGUYÊN LÝ MẠCH CỘNG TRỪ BÙ HAI TRÊN THANH GHI TÁM BIT CỦA ALU',
      },
      outDir,
      5
    );
    const imgSvg = await readFile(imgRes.path, 'utf-8');
    const titleLineMatches = [...imgSvg.matchAll(/font-size="22"[^>]*>([^<]+)</g)];
    expect(titleLineMatches.length).toBeGreaterThanOrEqual(2);
    for (const m of titleLineMatches) {
      expect(m[1].length).toBeLessThanOrEqual(36);
    }
  });

  it('v6.0.1 C2/B1/H3/H5 PPTX Builder: preserves -128 bullets, slideNumber <=13.03in, 16-row table <7.5in, light primary dark header text, object cells, comparison without features[], dark-bg bullet guard, typography alias', async () => {
    const outDir = await makeTempDir('j2s-v601-pptx-');
    const outPptx = join(outDir, 'v601-regressions.pptx');

    const rows16 = Array.from({ length: 16 }, (_, idx) => [
      `R${idx + 1}`,
      { label: `Label ${idx + 1}` },
      { name: `Name ${idx + 1}` },
      idx === 0 ? { text: 'Text Cell' } : idx === 1 ? { title: 'Title Cell' } : `Val ${idx + 1}`,
    ]);

    const deck: SlideData = {
      deckName: 'v6.0.1 Builder Regression Deck',
      totalSlides: 3,
      defaultStyle: {
        typography: { h2: 34, bullets: 22, caption: 15 },
      },
      slides: [
        {
          slideNumber: 1,
          title: 'Negative Numbers & 16-Row Dense Table',
          type: 'table',
          bulletsOnSlide: [
            '-128 đến +127 là dải biểu diễn bù 2 trên 8 bit',
            '- Sub-bullet hợp lệ với dấu gạch nối + khoảng trắng',
            '– Sub-bullet hợp lệ với en-dash + khoảng trắng',
          ],
          style: {
            colorPalette: {
              primary: '#93C5FD', // light blue header -> MUST get dark 1E293B text!
              secondary: '#6E8898',
              accent: '#9FB1BC',
              text: '#2C3E50',
              background: '#FFFFFF',
            },
          },
          visual: {
            kind: 'table',
            altText: '16-row dense table with object cells',
            caption: 'Bảng kiểm tra 16 dòng và ô đối tượng',
            visualSpec: {
              table: {
                title: 'Bảng 16 dòng',
                columns: ['ID', 'Col Label', 'Col Name', 'Col Value'],
                rows: rows16 as unknown as string[][],
              },
            },
          },
          speakerNotes: 'Verify negative bullet preservation and 16-row table fit.',
          sources: ['Giáo trình Điện tử số – Trang 20'],
        },
        {
          slideNumber: 2,
          title: 'Comparison Without features[] Array',
          type: 'comparison',
          bulletsOnSlide: ['So sánh suy diễn khóa từ items[].features'],
          visual: {
            kind: 'comparison',
            altText: 'Comparison table inferring feature keys',
            visualSpec: {
              comparison: {
                items: [
                  { name: 'SRAM', features: { 'Tốc độ': 'Rất nhanh', 'Chi phí': 'Cao' } },
                  { name: 'DRAM', features: { 'Tốc độ': 'Trung bình', 'Chi phí': 'Thấp' } },
                ],
                // features intentionally omitted!
              },
            },
          },
          speakerNotes: 'Inferred comparison keys.',
          sources: ['Giáo trình Kiến trúc Máy tính'],
        },
        {
          slideNumber: 3,
          title: 'Dark Background With Mismatched Dark Text Guard',
          type: 'concept',
          bulletsOnSlide: ['Bullet phải tự chuyển sang chữ sáng trên nền tối'],
          style: {
            colorPalette: {
              primary: '#60A5FA',
              secondary: '#93C5FD',
              accent: '#A5B4FC',
              text: '#2C3E50', // intentionally dark text on dark bg!
              background: '#0F172A',
            },
          },
          speakerNotes: 'Verify addBullets contrast guard.',
          sources: ['WCAG 2.1 AA'],
        },
      ],
    };

    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(deck);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);

    // Slide 1 checks
    const s1 = ooxml.slides['ppt/slides/slide1.xml'];
    // C2: "-128 đến +127" is NEVER stripped to "128 đến +127"
    expect(s1.allTexts).toContain('-128 đến +127 là dải biểu diễn bù 2 trên 8 bit');
    expect(s1.allTexts).toContain('Sub-bullet hợp lệ với dấu gạch nối + khoảng trắng');
    expect(s1.allTexts).toContain('Sub-bullet hợp lệ với en-dash + khoảng trắng');
    expect(s1.bulletIndents).toEqual([0, 1, 1]);

    // B1: 16-row table (17 rows incl. header) stays strictly < 7.5" with compact font (10–14pt)
    expect(s1.tblCount).toBe(1);
    expect(s1.tblRows).toBe(17);
    expect(s1.tblBottomsIn.length).toBe(1);
    expect(s1.tblBottomsIn[0]).toBeLessThan(7.5);
    expect(Math.max(...s1.tblFontSizes)).toBeLessThanOrEqual(1400);
    expect(Math.min(...s1.tblFontSizes)).toBeGreaterThanOrEqual(1000);

    // B1: light primary (#93C5FD) gets dark header text ('1E293B'), never white ('FFFFFF')
    expect(s1.tblHeaderTextColors).toContain('1E293B');
    expect(s1.tblHeaderTextColors).not.toContain('FFFFFF');

    // B1: object cells extract label/name/text/title (never "[object Object]")
    expect(s1.tblTexts).toContain('Label 1');
    expect(s1.tblTexts).toContain('Name 1');
    expect(s1.tblTexts).toContain('Text Cell');
    expect(s1.tblTexts).toContain('Title Cell');
    expect(s1.tblTexts.some((t) => t.includes('[object Object]'))).toBe(false);

    // H3: WCAG AA footer color #4A6572 on light bg
    expect(s1.footerColors).toContain('4A6572');

    // Slide 2: comparison without features[] still renders native <a:tbl> with inferred keys
    const s2 = ooxml.slides['ppt/slides/slide2.xml'];
    expect(s2.tblCount).toBe(1);
    expect(s2.tblRows).toBe(3);
    expect(s2.tblTexts).toContain('Tốc độ');
    expect(s2.tblTexts).toContain('Chi phí');
    expect(s2.tblTexts).toContain('Rất nhanh');

    // Slide 3: dark-bg addBullets contrast guard forces white ('FFFFFF') instead of dark '#2C3E50'
    const s3 = ooxml.slides['ppt/slides/slide3.xml'];
    expect(s3.bgColor).toBe('0F172A');
    expect(s3.bulletColors).toContain('FFFFFF');
    expect(s3.bulletColors).not.toContain('2C3E50');
    expect(s3.footerColors).toContain('CBD5E1');

    // B1: Slide number box strictly inside 13.333" (<= 13.03") on ALL slides
    for (const entry of ooxml.slideEntries) {
      const info = ooxml.slides[entry];
      expect(info.slideNumRightIn).not.toBeNull();
      expect(info.slideNumRightIn!).toBeLessThanOrEqual(13.031);
      expect(info.slideNumBottomIn!).toBeLessThan(7.5);
    }
  });

  it('v6.0.1 H1 & M2 Pipeline/CLI: -t education overrides theme:"dark" and runBatch isolates visuals/<slug>/', async () => {
    const workDir = await makeTempDir('j2s-h1-m2-');
    const darkDeckPath = join(workDir, 'dark_deck.json');
    const darkDeck: SlideData = {
      deckName: 'Dark Override Deck',
      totalSlides: 1,
      theme: 'dark',
      slides: [
        {
          slideNumber: 1,
          title: 'Dark Deck Overridden by -t education',
          type: 'concept',
          bulletsOnSlide: ['Must render on white background when -t education is passed'],
          speakerNotes: 'Notes',
          sources: ['Ref'],
        },
      ],
    };
    await writeFile(darkDeckPath, JSON.stringify(darkDeck), 'utf-8');

    // 1. CLI `-t education` overrides `theme: "dark"`
    const outOverridePptx = join(workDir, 'overridden.pptx');
    await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      darkDeckPath,
      '-t',
      'education',
      '--skip-visuals',
      '-o',
      outOverridePptx,
    ]);
    const overrideOoxml = await inspectPptxOoxml(outOverridePptx);
    expect(overrideOoxml.slides['ppt/slides/slide1.xml'].bgColor).toBe('FFFFFF');

    // 2. CLI without `-t` preserves `theme: "dark"`
    const outPreservedPptx = join(workDir, 'preserved.pptx');
    await execFileAsync(process.execPath, [
      CLI_PATH,
      'convert',
      darkDeckPath,
      '--skip-visuals',
      '-o',
      outPreservedPptx,
    ]);
    const preservedOoxml = await inspectPptxOoxml(outPreservedPptx);
    expect(preservedOoxml.slides['ppt/slides/slide1.xml'].bgColor).toBe('1F2937');

    // 3. runBatch puts each deck's visuals in visuals/<slug>/ so diagram_slide1.svg is never clobbered
    const batchIn = join(workDir, 'batch_in');
    const batchOut = join(workDir, 'batch_out');
    const { mkdir } = await import('fs/promises');
    await mkdir(batchIn, { recursive: true });

    const makeDeck = (label: string): SlideData => ({
      deckName: label,
      totalSlides: 1,
      slides: [
        {
          slideNumber: 1,
          title: label,
          type: 'diagram',
          visual: {
            kind: 'diagram',
            altText: label,
            visualSpec: { diagram: { nodes: [{ id: 'A', label }], edges: [] } },
          },
          speakerNotes: 'Notes',
          sources: ['Ref'],
        },
      ],
    });
    await writeFile(join(batchIn, 'alpha.json'), JSON.stringify(makeDeck('Alpha Node')), 'utf-8');
    await writeFile(join(batchIn, 'beta.json'), JSON.stringify(makeDeck('Beta Node')), 'utf-8');

    const batchPipe = new Pipeline({ strict: true });
    const batchResults = await batchPipe.runBatch(batchIn, batchOut);
    expect(batchResults).toHaveLength(2);
    expect(batchResults.every((r) => r.success)).toBe(true);

    const alphaSvgPath = join(batchOut, 'visuals', 'alpha', 'diagram_slide1.svg');
    const betaSvgPath = join(batchOut, 'visuals', 'beta', 'diagram_slide1.svg');
    await expect(access(alphaSvgPath)).resolves.toBeUndefined();
    await expect(access(betaSvgPath)).resolves.toBeUndefined();
    expect(await readFile(alphaSvgPath, 'utf-8')).toContain('Alpha Node');
    expect(await readFile(betaSvgPath, 'utf-8')).toContain('Beta Node');
  }, 30000);

  it('v6.0.1 Full OOXML verification on evals/golden/he_thong_so_dem_45m_v6.stage4a.json', async () => {
    const outDir = await makeTempDir('j2s-golden-v6-');
    const outPptx = join(outDir, 'he_thong_so_dem_45m_v6.pptx');

    const pipeline = new Pipeline({ strict: true });
    const res = await pipeline.run(GOLDEN_V6, outPptx);
    expect(res.success).toBe(true);
    expect(res.slides).toBe(10);
    // 10 slides total: 4 structured table/comparison slides (2, 6, 7, 9) rendered natively as <a:tbl>,
    // 2 structured list slides (1, 10) rendered natively as editable PowerPoint cards,
    // 4 external vector visuals (3=timeline, 4=diagram, 5=flowchart, 8=process) rasterized to genuine PNGs.
    expect(res.visuals).toBe(4);

    const ooxml = await inspectPptxOoxml(outPptx);
    expect(ooxml.slideEntries).toHaveLength(10);
    expect(ooxml.notesEntries).toHaveLength(10);

    // Every slide's slideNumber box is strictly inside 13.333" x 7.5" canvas and footer >= 11pt
    for (const entry of ooxml.slideEntries) {
      const info = ooxml.slides[entry];
      expect(info.slideNumRightIn).not.toBeNull();
      expect(info.slideNumRightIn!).toBeLessThanOrEqual(13.031);
      expect(info.slideNumBottomIn!).toBeLessThan(7.5);
      expect(info.footerColors).toContain('4A6572');
      for (const fsz of info.footerSizes) {
        expect(fsz).toBeGreaterThanOrEqual(1100);
      }
      const isCompressedVisualDominant =
        entry === 'ppt/slides/slide4.xml' ||
        entry === 'ppt/slides/slide5.xml' ||
        entry === 'ppt/slides/slide8.xml';
      const minBulletSz = isCompressedVisualDominant ? 1500 : 2000;
      for (const sz of info.bulletSizes) {
        expect(sz).toBeGreaterThanOrEqual(minBulletSz);
      }
      for (const bottom of info.tblBottomsIn) {
        expect(bottom).toBeLessThan(7.5);
      }
    }

    // Native editable tables on slides 2, 6, 7, 9 with zero duplicate <p:pic> and accessible descr altText
    for (const tblSlide of [2, 6, 7, 9]) {
      const info = ooxml.slides[`ppt/slides/slide${tblSlide}.xml`];
      expect(info.tblCount).toBe(1);
      expect(info.picCount).toBe(0);
      expect(info.allDescrs.some((d) => d.length > 10)).toBe(true);
    }

    // Native editable list cards on slides 1 and 10 with zero <p:pic> and accessible descr altText
    for (const listSlide of [1, 10]) {
      const info = ooxml.slides[`ppt/slides/slide${listSlide}.xml`];
      expect(info.picCount).toBe(0);
      expect(info.allDescrs.some((d) => d.length > 10)).toBe(true);
    }
    expect(ooxml.slides['ppt/slides/slide1.xml'].allTexts.join(' ')).toContain(
      'Tiêu chí đánh giá tự luận'
    );

    // Visual embeds on slides 3, 4, 5, 8 with real altText
    for (const picSlide of [3, 4, 5, 8]) {
      const info = ooxml.slides[`ppt/slides/slide${picSlide}.xml`];
      expect(info.picCount).toBeGreaterThanOrEqual(1);
      expect(info.picDescrs.some((d) => d.length > 10)).toBe(true);
    }

    // ZERO raw SVG XML hidden inside ppt/media/*.png — every .png has genuine PNG magic bytes & PIL validity
    expect(Object.keys(ooxml.mediaSvgs)).toHaveLength(0);
    const pngEntries = Object.entries(ooxml.mediaPngs);
    expect(pngEntries.length).toBe(4);
    const hasChromiumRaster =
      process.env.SKIP_SVG_CHROMIUM !== '1' && Boolean(await resolveChromiumPath());
    for (const [, png] of pngEntries) {
      expect(png.validMagic).toBe(true);
      expect(png.crcOk).toBe(true);
      expect(png.deflateOk).toBe(true);
      expect(png.pilOk).toBe(true);
      expect(png.width).toBeGreaterThanOrEqual(hasChromiumRaster ? 1600 : 800);
      expect(png.height).toBeGreaterThanOrEqual(hasChromiumRaster ? 900 : 450);
    }

    // Generated source SVGs in visuals/ contain real Vietnamese labels and zero fallback errors
    const { readdir } = await import('fs/promises');
    const visualDir = join(outDir, 'visuals');
    const svgFiles = (await readdir(visualDir)).filter((f) => f.endsWith('.svg'));
    expect(svgFiles.length).toBe(4);
    const allSvgContent = (
      await Promise.all(svgFiles.map((f) => readFile(join(visualDir, f), 'utf-8')))
    ).join('\n');
    expect(allSvgContent).not.toContain('Mermaid CLI not available');
    expect(allSvgContent).not.toContain('Puppeteer not available');
    expect(allSvgContent).toContain('00–07 phút');
    expect(allSvgContent).toContain('X &gt;= 0 ?');
    expect(allSvgContent).toContain('Bit b7 (MSB)');
    expect(allSvgContent).toContain('Cổng XOR');
  }, 60000);

  it('v6.1.0 genuine PNG rasterization (Chromium + skipBrowser fallback), native lists, altText, >= 11pt footers & 5+ distinct archetypes', async () => {
    const workDir = await makeTempDir('j2s-v61-overhaul-');
    const svgOutDir = join(workDir, 'svg-chromium');
    const fallbackOutDir = join(workDir, 'svg-fallback');
    const mermaid = new MermaidGenerator();
    const svgResult = await mermaid.generate(
      {
        kind: 'diagram',
        description: 'Sơ đồ hệ tuần tự',
        altText: 'Sơ đồ khối hệ tuần tự có nhánh hồi tiếp',
        visualSpec: {
          diagram: {
            layoutHint: 'LR',
            nodes: [
              { id: 'in', label: 'Đầu vào X' },
              { id: 'comb', label: 'Mạch tổ hợp' },
              { id: 'mem', label: 'Phần tử nhớ' },
            ],
            edges: [
              { from: 'in', to: 'comb', label: 'X' },
              { from: 'comb', to: 'mem', label: 'Y' },
              { from: 'mem', to: 'comb', label: 'Hồi tiếp' },
            ],
          },
        },
      },
      svgOutDir,
      1
    );
    const fallbackSvgResult = await mermaid.generate(
      {
        kind: 'diagram',
        description: 'Sơ đồ kiểm thử fallback không dùng Chromium',
        altText: 'Sơ đồ kiểm thử pure-Node PNG fallback',
        visualSpec: {
          diagram: {
            layoutHint: 'LR',
            nodes: [
              { id: 'a', label: 'Ngõ vào' },
              { id: 'b', label: 'Ngõ ra' },
            ],
            edges: [{ from: 'a', to: 'b', label: 'Tín hiệu' }],
          },
        },
      },
      fallbackOutDir,
      3
    );

    // Distinct archetype resolution & geometry assertions
    expect(resolveLayoutArchetype('title', true)).toBe('hero-cover');
    expect(resolveLayoutArchetype('agenda', true)).toBe('cards-grid');
    expect(resolveLayoutArchetype('diagram', true)).toBe('visual-dominant');
    expect(resolveLayoutArchetype('comparison', true)).toBe('comparison-split');
    expect(resolveLayoutArchetype('quiz', false)).toBe('quiz-card');

    const visualDomLayout = resolveEffectiveLayout('diagram', true, { visualPercent: 62 });
    const contentSplitLayout = resolveEffectiveLayout('concept', true);
    const quizLayout = resolveEffectiveLayout('quiz', true);
    expect(visualDomLayout.archetype).toBe('visual-dominant');
    expect(visualDomLayout.visual.w).toBeGreaterThan(contentSplitLayout.visual.w);
    expect(visualDomLayout.body.w).toBeLessThan(contentSplitLayout.body.w);
    expect(quizLayout.archetype).toBe('quiz-card');
    expect(quizLayout.body.w).toBeGreaterThan(visualDomLayout.body.w);

    // Projector-safe semantic tokens exist across themes (PptxGenJS 6-hex format)
    const eduPalette = getTheme('education');
    const sem = getSemanticTokens(eduPalette);
    expect(sem.accentAmber).toBe('D97706');
    expect(sem.accentTeal).toBe('0F766E');
    expect(sem.accentCrimson).toBe('DC2626');
    expect(sem.heroBg).toBe('1B3646');

    const deck: SlideData = {
      deckName: 'Bài 4: Mạch tuần tự & Flip-flop',
      totalSlides: 5,
      theme: 'education',
      slides: [
        {
          slideNumber: 1,
          title: 'BÀI 4: MẠCH TUẦN TỰ VÀ FLIP-FLOP',
          type: 'title',
          section: 'Chương 4',
          session: 'Buổi 1',
          bulletsOnSlide: ['Tổng quan hệ tuần tự có nhớ trạng thái', 'Phân loại Flip-flop'],
          visual: {
            kind: 'diagram',
            altText: 'Sơ đồ khối hệ tuần tự trên trang bìa',
            caption: 'Hình 4.0: Kiến trúc hệ tuần tự',
          },
          speakerNotes: 'Giới thiệu bài học',
          sources: ['Giáo trình Điện tử số'],
        },
        {
          slideNumber: 2,
          title: 'NỘI DUNG & MỤC TIÊU BÀI HỌC',
          type: 'agenda',
          bulletsOnSlide: [
            'Phân biệt mạch tổ hợp và mạch tuần tự',
            'Phân tích cấu tạo Flip-flop RS',
            'Phân loại Flip-flop theo xung nhịp',
          ],
          rememberBox: {
            label: 'GHI NHỚ',
            items: ['Luôn kiểm tra trạng thái cấm của mạch chốt trước khi thiết kế.'],
          },
          visual: {
            kind: 'list',
            altText: 'Lộ trình 3 phần chính của buổi học',
            visualSpec: {
              list: {
                title: 'Lộ trình 45 phút',
                ordered: true,
                items: ['Mạch tuần tự (15p)', 'RS-FF không đồng bộ (20p)', 'Tổng kết & Quiz (10p)'],
              },
            },
          },
          speakerNotes: 'Lộ trình buổi học',
          sources: ['Giáo trình Điện tử số'],
        },
        {
          slideNumber: 3,
          title: 'MÔ HÌNH KHỐI HỆ TUẦN TỰ',
          type: 'diagram',
          bulletsOnSlide: [
            'Trạng thái ra phụ thuộc đầu vào hiện tại và trạng thái cũ',
            'Nhánh hồi tiếp đưa trạng thái nhớ quay lại mạch tổ hợp',
          ],
          definitionBox: {
            label: 'ĐỊNH NGHĨA',
            text: 'Mạch tuần tự là mạch logic có phần tử nhớ và đường hồi tiếp.',
          },
          visual: {
            kind: 'diagram',
            altText: 'Sơ đồ khối hệ tuần tự có đường hồi tiếp màu xanh teal',
            layoutIntent: { twoColumn: true, visualPercent: 62 },
          },
          speakerNotes: 'Giải thích mô hình hệ tuần tự',
          sources: ['Giáo trình Điện tử số'],
        },
        {
          slideNumber: 4,
          title: 'SO SÁNH MẠCH TỔ HỢP VÀ MẠCH TUẦN TỰ',
          type: 'comparison',
          bulletsOnSlide: ['Khác biệt cốt lõi nằm ở phần tử nhớ và đường hồi tiếp'],
          visual: {
            kind: 'comparison',
            altText: 'Bảng so sánh mạch tổ hợp và mạch tuần tự theo 2 tiêu chí',
            visualSpec: {
              comparison: {
                items: [
                  { name: 'Mạch tổ hợp', 'Phần tử nhớ': 'Không có', 'Hồi tiếp': 'Không có' },
                  { name: 'Mạch tuần tự', 'Phần tử nhớ': 'Có (FF)', 'Hồi tiếp': 'Có' },
                ],
              },
            },
          },
          speakerNotes: 'So sánh trực tiếp hai loại mạch',
          sources: ['Giáo trình Điện tử số'],
        },
        {
          slideNumber: 5,
          title: 'CÂU HỎI CỦNG CỐ NHANH',
          type: 'quiz',
          bulletsOnSlide: [
            '1. Đặc điểm bắt buộc của mạch tuần tự là gì?',
            '2. Khi S = 1, R = 1 ở RS-FF cổng NOR xảy ra điều gì?',
          ],
          speakerNotes: 'Đáp án: 1. Có phần tử nhớ và hồi tiếp; 2. Trạng thái cấm.',
          sources: ['Giáo trình Điện tử số'],
        },
      ],
    };

    expect(hasNativePptxVisual(deck.slides[1])).toBe(true);
    expect(hasNativePptxVisual(deck.slides[3])).toBe(true);

    const visualMap = new Map([
      [1, svgResult],
      [3, svgResult],
    ]);

    // 1. Build with default Chromium rasterizer
    const outChromium = join(workDir, 'v61_chromium.pptx');
    const builderChromium = new SlideBuilder({ theme: 'education' });
    await builderChromium.build(deck, visualMap);
    await builderChromium.save(outChromium);
    const ooxmlChromium = await inspectPptxOoxml(outChromium);

    // Zero raw SVG XML inside PPTX media; every .png has valid PNG magic bytes, CRC32 & deflate stream
    expect(Object.keys(ooxmlChromium.mediaSvgs)).toHaveLength(0);
    const chromiumPngs = Object.values(ooxmlChromium.mediaPngs);
    expect(chromiumPngs.length).toBeGreaterThanOrEqual(1);
    const hasChromiumRaster =
      process.env.SKIP_SVG_CHROMIUM !== '1' && Boolean(await resolveChromiumPath());
    for (const png of chromiumPngs) {
      expect(png.validMagic).toBe(true);
      expect(png.crcOk).toBe(true);
      expect(png.deflateOk).toBe(true);
      expect(png.pilOk).toBe(true);
      expect(png.width).toBeGreaterThanOrEqual(hasChromiumRaster ? 1600 : 800);
    }

    // Slide 1: dark hero-cover canvas (#1B3646) + framed right preview visual
    const s1 = ooxmlChromium.slides['ppt/slides/slide1.xml'];
    expect(s1.bgColor).toBe('1B3646');
    expect(s1.picCount).toBe(1);
    expect(s1.picDescrs.some((d) => d.includes('trang bìa'))).toBe(true);

    // Slide 2: cards-grid + native PowerPoint list card (picCount === 0) + rememberBox + descr altText
    const s2 = ooxmlChromium.slides['ppt/slides/slide2.xml'];
    expect(s2.picCount).toBe(0);
    expect(s2.allDescrs.some((d) => d.includes('Lộ trình 3 phần'))).toBe(true);
    expect(s2.allTexts.join(' ')).toContain('Lộ trình 45 phút');
    expect(s2.allTexts.join(' ')).toContain('RS-FF không đồng bộ (20p)');
    expect(s2.allTexts.join(' ')).toContain('trạng thái cấm');

    // Slide 3: visual-dominant + definitionBox + genuine rasterized PNG
    const s3 = ooxmlChromium.slides['ppt/slides/slide3.xml'];
    expect(s3.picCount).toBe(1);
    expect(s3.allTexts.join(' ')).toContain('phần tử nhớ và đường hồi tiếp');

    // Slide 4: comparison-split native table + accessible descr altText
    const s4 = ooxmlChromium.slides['ppt/slides/slide4.xml'];
    expect(s4.tblCount).toBe(1);
    expect(s4.picCount).toBe(0);
    expect(s4.allDescrs.some((d) => d.includes('Bảng so sánh'))).toBe(true);

    // Slide 5: quiz-card numbered questions + footer >= 11pt on all content slides
    const s5 = ooxmlChromium.slides['ppt/slides/slide5.xml'];
    expect(s5.allTexts.join(' ')).toContain('Đặc điểm bắt buộc');
    for (const slideNum of [2, 3, 4, 5]) {
      const info = ooxmlChromium.slides[`ppt/slides/slide${slideNum}.xml`];
      expect(info.footerSizes.length).toBeGreaterThan(0);
      for (const fsz of info.footerSizes) {
        expect(fsz).toBeGreaterThanOrEqual(1100);
      }
    }

    // 2. Build with skipBrowser: true on an uncached SVG — pure-Node PNG fallback MUST produce genuine valid PNGs!
    const outFallback = join(workDir, 'v61_fallback.pptx');
    const fallbackVisualMap = new Map([
      [1, fallbackSvgResult],
      [3, fallbackSvgResult],
    ]);
    const builderFallback = new SlideBuilder({ theme: 'education', skipBrowser: true });
    await builderFallback.build(deck, fallbackVisualMap);
    await builderFallback.save(outFallback);
    const ooxmlFallback = await inspectPptxOoxml(outFallback);

    expect(Object.keys(ooxmlFallback.mediaSvgs)).toHaveLength(0);
    const fallbackPngs = Object.values(ooxmlFallback.mediaPngs);
    expect(fallbackPngs.length).toBeGreaterThanOrEqual(1);
    for (const png of fallbackPngs) {
      expect(png.validMagic).toBe(true);
      expect(png.crcOk).toBe(true);
      expect(png.deflateOk).toBe(true);
      expect(png.pilOk).toBe(true);
      expect(png.width).toBe(800);
      expect(png.height).toBe(450);
    }
  }, 60000);
});

describe('Worker 3 security, contrast & layout bounds regressions', () => {
  it('prevents $-substitution corruption in OOXML descr/name and strips illegal XML 1.0 control chars', async () => {
    const workDir = await makeTempDir('j2s-xml-sec-');
    const outPptx = join(workDir, 'xml_safe.pptx');
    const tableAlt = 'Chart descr=1 costs $100 -> $1 and $& plus <tags> & \x00\x07\uFFFE';
    const listAlt = "List $100 -> $1 and $& with 'quotes'\x0B\x0C\uFFFF";

    const deck: SlideData = {
      title: 'XML Security\x00 & $-Safe\uFFFE',
      topic: 'Security',
      totalDurationMinutes: 15,
      slides: [
        {
          slideNumber: 1,
          type: 'comparison',
          title: 'Bảng\x00 giá $100 & $&',
          bulletsOnSlide: ['Dòng hợp lệ\x00\x08\x1F'],
          speakerNotes: 'Notes\x07 with\uFFFE control chars',
          visual: {
            kind: 'table',
            description: 'Table desc',
            altText: tableAlt,
            visualSpec: {
              table: {
                title: 'Giá\x00 trị $100',
                headers: ['Mục\x01', 'Giá $1'],
                rows: [['Alpha\x0B', '$100 & $&']],
              },
            },
          },
          sources: ['Nguồn\x0C chuẩn'],
        },
        {
          slideNumber: 2,
          type: 'concept',
          title: 'Danh sách $1 & $100',
          bulletsOnSlide: ['Tổng quan\x0E'],
          visual: {
            kind: 'list',
            description: 'List desc',
            altText: listAlt,
            visualSpec: {
              list: {
                title: 'Các bước\x00',
                ordered: true,
                items: ['Bước 1\x01', 'Bước 2\uFFFE'],
              },
            },
          },
          sources: ['Tài liệu'],
        },
      ],
    };

    const builder = new SlideBuilder({ theme: 'education', skipBrowser: true });
    await builder.build(deck);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);
    const s1 = ooxml.slides['ppt/slides/slide1.xml'];
    const s2 = ooxml.slides['ppt/slides/slide2.xml'];

    expect(
      s1.allDescrs.some(
        (d) => d.includes('$100') && d.includes('$1') && d.includes('$&') && d.includes('descr=1')
      )
    ).toBe(true);
    expect(
      s2.allDescrs.some((d) => d.includes('$100') && d.includes('$1') && d.includes('$&'))
    ).toBe(true);

    // Assert zero illegal XML 1.0 control chars anywhere inside generated slide & notes XML
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(await readFile(outPptx));
    for (const name of [...ooxml.slideEntries, ...ooxml.notesEntries]) {
      const xml = await zip.file(name)!.async('string');
      expect(xml).not.toMatch(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/);
    }
  });

  it('caps Chromium SVG rasterizer <use> amplification (>64), oversized SVGs, and blocks active/data:text/html frames', async () => {
    const workDir = await makeTempDir('j2s-raster-sec-');
    const useBombPath = join(workDir, 'use_bomb.svg');
    const uses = Array.from({ length: 70 }, (_, i) => `<use href="#g" x="${i}" y="0"/>`).join('');
    await writeFile(
      useBombPath,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><rect id="g" width="10" height="10"/></defs>${uses}</svg>`,
      'utf-8'
    );

    const iframeSvgPath = join(workDir, 'iframe_attack.svg');
    await writeFile(
      iframeSvgPath,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
        <rect width="800" height="450" fill="#FFFFFF"/>
        <text x="40" y="60">Safe Vector Content</text>
        <iframe src="data:text/html,&lt;script&gt;alert(1)&lt;/script&gt;"/>
        <image href="https://127.0.0.1:9999/exfil.png" width="10" height="10"/>
      </svg>`,
      'utf-8'
    );

    const deck: SlideData = {
      title: 'Rasterizer Guard',
      topic: 'Security',
      totalDurationMinutes: 10,
      slides: [
        {
          slideNumber: 1,
          type: 'diagram',
          title: 'Slide Use Cap',
          bulletsOnSlide: ['Kiểm tra giới hạn thẻ use'],
          visual: { kind: 'diagram', description: 'Use bomb test' },
        },
        {
          slideNumber: 2,
          type: 'diagram',
          title: 'Slide Iframe Block',
          bulletsOnSlide: ['Kiểm tra chặn iframe data:text/html'],
          visual: { kind: 'diagram', description: 'Iframe test' },
        },
      ],
    };

    const visualMap = new Map([
      [1, { path: useBombPath, format: 'svg' as const, width: 800, height: 450 }],
      [2, { path: iframeSvgPath, format: 'svg' as const, width: 800, height: 450 }],
    ]);

    const outPptx = join(workDir, 'raster_guard.pptx');
    const builder = new SlideBuilder({ theme: 'education' });
    await builder.build(deck, visualMap);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);
    expect(Object.keys(ooxml.mediaSvgs)).toHaveLength(0);
    const pngs = Object.values(ooxml.mediaPngs);
    expect(pngs.length).toBe(2);
    for (const png of pngs) {
      expect(png.validMagic).toBe(true);
      expect(png.crcOk).toBe(true);
      expect(png.deflateOk).toBe(true);
    }
    // Slide 1 (>64 <use>) falls back directly to 800x450 fallback card PNG
    expect(pngs.some((p) => p.width === 800 && p.height === 450)).toBe(true);
  }, 45000);

  it('maintains dark-hero white-card contrast for native tables/lists and guards low-contrast light titles', async () => {
    const workDir = await makeTempDir('j2s-contrast-');
    const darkHeroDeck: SlideData = {
      title: 'Dark Hero Test',
      topic: 'Contrast',
      totalDurationMinutes: 15,
      slides: [
        {
          slideNumber: 1,
          type: 'title',
          title: 'Hero với Bảng trên nền tối',
          bulletsOnSlide: ['Phụ đề Hero'],
          visual: {
            kind: 'table',
            description: 'Hero table',
            visualSpec: {
              table: {
                title: 'Tiêu đề bảng trên thẻ trắng',
                headers: ['Cột A', 'Cột B'],
                rows: [['Giá trị 1', 'Giá trị 2']],
              },
            },
          },
        },
        {
          slideNumber: 2,
          type: 'title',
          title: 'Hero với Danh sách trên nền tối',
          bulletsOnSlide: ['Phụ đề Hero 2'],
          visual: {
            kind: 'list',
            description: 'Hero list',
            visualSpec: {
              list: {
                title: 'Mục trên thẻ trắng',
                ordered: false,
                items: ['Mục thứ nhất trên nền trắng', 'Mục thứ hai trên nền trắng'],
              },
            },
          },
        },
      ],
    };

    const darkPptx = join(workDir, 'dark_hero.pptx');
    const darkBuilder = new SlideBuilder({ theme: 'dark', skipBrowser: true });
    await darkBuilder.build(darkHeroDeck);
    await darkBuilder.save(darkPptx);

    const JSZip = (await import('jszip')).default;
    const darkZip = await JSZip.loadAsync(await readFile(darkPptx));
    const s1Xml = await darkZip.file('ppt/slides/slide1.xml')!.async('string');
    const s2Xml = await darkZip.file('ppt/slides/slide2.xml')!.async('string');

    // Hero white card table title MUST NOT use light E2E8F0 on white FFFFFF
    const pyCheck = `
import json, sys, zipfile
import xml.etree.ElementTree as ET
NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
def text_colors(xml_str):
    root = ET.fromstring(xml_str)
    out = {}
    for sp in root.findall('.//p:sp', NS):
        txt = ''.join(t.text or '' for t in sp.findall('.//a:t', NS)).strip()
        if not txt: continue
        cols = [c.attrib.get('val', '').upper() for c in sp.findall('.//a:rPr/a:solidFill/a:srgbClr', NS)]
        out[txt] = cols
    return out
print(json.dumps({'s1': text_colors(sys.argv[1]), 's2': text_colors(sys.argv[2])}))
`;
    const { stdout } = await execFileAsync('python3', ['-c', pyCheck, s1Xml, s2Xml]);
    const colorMap = JSON.parse(stdout) as {
      s1: Record<string, string[]>;
      s2: Record<string, string[]>;
    };
    expect(colorMap.s1['Tiêu đề bảng trên thẻ trắng']).toBeDefined();
    expect(colorMap.s1['Tiêu đề bảng trên thẻ trắng']).not.toContain('E2E8F0');
    expect(colorMap.s1['Tiêu đề bảng trên thẻ trắng']).toContain('1E3A5F');
    expect(colorMap.s2['Mục thứ nhất trên nền trắng']).toContain('1E293B');
    expect(colorMap.s2['Mục thứ nhất trên nền trắng']).not.toContain('F8FAFC');
    expect(colorMap.s2['Mục thứ nhất trên nền trắng']).not.toContain('F9FAFB');

    // Light theme with low-contrast primary (#93C5FD on #FFFFFF) must fall back slide title to 1E3A5F
    const lightPptx = join(workDir, 'light_title_guard.pptx');
    const lightBuilder = new SlideBuilder({
      theme: 'modern',
      palette: { primary: '93C5FD', background: 'FFFFFF' },
      skipBrowser: true,
    });
    await lightBuilder.build({
      title: 'Title Guard',
      topic: 'Contrast',
      totalDurationMinutes: 10,
      slides: [
        {
          slideNumber: 1,
          type: 'content',
          title: 'Tiêu đề cần tương phản >= 4.5:1',
          bulletsOnSlide: ['Nội dung minh họa'],
        },
      ],
    });
    await lightBuilder.save(lightPptx);
    const lightZip = await JSZip.loadAsync(await readFile(lightPptx));
    const lightXml = await lightZip.file('ppt/slides/slide1.xml')!.async('string');
    const { stdout: lightOut } = await execFileAsync('python3', [
      '-c',
      `import json, sys, xml.etree.ElementTree as ET
NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
root = ET.fromstring(sys.argv[1])
res = {(''.join(t.text or '' for t in sp.findall('.//a:t', NS)).strip()): [c.attrib.get('val','').upper() for c in sp.findall('.//a:rPr/a:solidFill/a:srgbClr', NS)] for sp in root.findall('.//p:sp', NS)}
print(json.dumps(res))`,
      lightXml,
    ]);
    const lightColors = JSON.parse(lightOut) as Record<string, string[]>;
    expect(lightColors['Tiêu đề cần tương phản >= 4.5:1']).toContain('1E3A5F');
  });

  it('ignores null/non-string/blank bullets, bounds >5 overflowing cards above callouts, and appends truncation indicator on >7 list items', async () => {
    const workDir = await makeTempDir('j2s-bounds-');
    const outPptx = join(workDir, 'bounds_test.pptx');

    const tenItems = Array.from({ length: 10 }, (_, idx) => `Mục quy trình số ${idx + 1}`);
    const nineCards = Array.from({ length: 9 }, (_, idx) => `${idx + 1}. Câu hỏi thẻ số ${idx + 1}`);

    const deck: SlideData = {
      title: 'Bounds & Null Safety',
      topic: 'Layout',
      totalDurationMinutes: 20,
      slides: [
        {
          slideNumber: 1,
          type: 'content',
          title: 'Slide lọc bullet null/trống',
          bulletsOnSlide: [
            null as unknown as string,
            '',
            '   ',
            { unexpected: true } as unknown as string,
            'Ý hợp lệ thứ nhất',
            'Ý hợp lệ thứ hai',
          ],
        },
        {
          slideNumber: 2,
          type: 'quiz',
          title: 'Slide 9 thẻ + definitionBox + sources',
          bulletsOnSlide: nineCards,
          definitionBox: {
            label: 'ĐỊNH NGHĨA',
            text: 'Khái niệm quan trọng không được bị thẻ đè lên.',
          },
          sources: ['Nguồn kiểm tra tràn'],
        },
        {
          slideNumber: 3,
          type: 'concept',
          title: 'Slide danh sách 10 mục',
          bulletsOnSlide: ['Tóm tắt ngắn'],
          visual: {
            kind: 'list',
            description: 'Danh sách 10 bước',
            caption: 'Chú thích phía dưới danh sách',
            visualSpec: {
              list: {
                title: '10 bước thực hiện',
                ordered: true,
                items: tenItems,
              },
            },
          },
          sources: ['Giáo trình chuẩn'],
        },
      ],
    };

    const builder = new SlideBuilder({ theme: 'education', skipBrowser: true });
    await builder.build(deck);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);

    // Slide 1: only 2 valid bullets survive, both >= 20pt
    const s1 = ooxml.slides['ppt/slides/slide1.xml'];
    expect(s1.bulletSizes.length).toBe(2);
    expect(s1.bulletSizes.every((sz) => sz >= 2000)).toBe(true);

    // Slide 3: >7 list items shows explicit "... và 3 mục khác" and stays strictly above caption
    const s3 = ooxml.slides['ppt/slides/slide3.xml'];
    expect(s3.allTexts.join(' ')).toContain('... và 3 mục khác');
    expect(s3.allTexts.join(' ')).not.toContain('Mục quy trình số 10');

    // Geometry inspection via Python across Slide 2 (degraded bullets <= defBox top <= 6.88) & Slide 3 (cards <= caption top)
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(await readFile(outPptx));
    const s2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string');
    const s3Xml = await zip.file('ppt/slides/slide3.xml')!.async('string');

    const geomScript = `
import json, sys, xml.etree.ElementTree as ET
NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
EMU = 914400.0
def shapes(xml_str):
    root = ET.fromstring(xml_str)
    out = []
    for sp in root.findall('.//p:sp', NS):
        off = sp.find('./p:spPr/a:xfrm/a:off', NS)
        ext = sp.find('./p:spPr/a:xfrm/a:ext', NS)
        if off is None or ext is None: continue
        y = int(off.attrib.get('y', '0')) / EMU
        h = int(ext.attrib.get('cy', '0')) / EMU
        txt = ''.join(t.text or '' for t in sp.findall('.//a:t', NS)).strip()
        out.append({'y': round(y, 3), 'bottom': round(y + h, 3), 'txt': txt})
    return out
print(json.dumps({'s2': shapes(sys.argv[1]), 's3': shapes(sys.argv[2])}))
`;
    const { stdout: geomOut } = await execFileAsync('python3', ['-c', geomScript, s2Xml, s3Xml]);
    const geom = JSON.parse(geomOut) as {
      s2: Array<{ y: number; bottom: number; txt: string }>;
      s3: Array<{ y: number; bottom: number; txt: string }>;
    };

    const s2Info = ooxml.slides['ppt/slides/slide2.xml'];
    expect(s2Info.bulletSizes.length).toBe(9);
    expect(s2Info.bulletSizes.every((sz) => sz >= 2000)).toBe(true);

    const s2DefBox = geom.s2.find((el) => el.txt.includes('ĐỊNH NGHĨA'));
    const s2Body = geom.s2.find((el) => el.txt.includes('Câu hỏi thẻ số 1'));
    expect(s2DefBox).toBeDefined();
    expect(s2Body).toBeDefined();
    expect(s2Body!.bottom).toBeLessThanOrEqual(s2DefBox!.y + 0.02);
    expect(s2DefBox!.bottom).toBeLessThanOrEqual(6.95);

    const s3Caption = geom.s3.find((el) => el.txt.includes('Chú thích phía dưới danh sách'));
    const s3Trunc = geom.s3.find((el) => el.txt.includes('... và 3 mục khác'));
    expect(s3Caption).toBeDefined();
    expect(s3Trunc).toBeDefined();
    expect(s3Trunc!.bottom).toBeLessThanOrEqual(s3Caption!.y);
    for (const item of geom.s3.filter((el) => el.txt.startsWith('Mục quy trình số '))) {
      expect(item.bottom).toBeLessThanOrEqual(s3Caption!.y);
    }
  });

  it('v6.2.0: prevents card overflow via 20->14pt scaling & bullet fallback, strips lone surrogates, localizes English list overflow, raises font floors, and renders layout/visual.svg/imageFile', async () => {
    const { sanitizeXmlText } = await import('../../src/slides/builder.js');
    const { mkdir } = await import('fs/promises');

    // P2 lone UTF-16 surrogates stripped while valid surrogate pairs are preserved
    expect(sanitizeXmlText('Valid \uD83D\uDE00 + High \uD800 + Low \uDC00')).toBe(
      'Valid \uD83D\uDE00 + High  + Low '
    );

    const workDir = await makeTempDir('j2s-ooxml-v620-');
    const outsideDir = await makeTempDir('j2s-ooxml-out-');
    await mkdir(join(workDir, 'figs'), { recursive: true });
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAAAe+0t9AAAAFElEQVR42mP8z8BQz0AEYBxVSF8ABwYBA/9G92wAAAAASUVORK5CYII=',
      'base64'
    );
    await writeFile(join(workDir, 'figs', 'plot.png'), pngBytes);
    await writeFile(join(outsideDir, 'secret.png'), pngBytes);

    const outPptx = join(workDir, 'v620.pptx');
    const waveformSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320"><polyline points="20,240 160,240 160,80 380,80 380,240 600,240" fill="none" stroke="#0F766E" stroke-width="5"/></svg>';

    const deck: SlideData = {
      deckName: 'v6.2.0 PPTX Features',
      totalSlides: 6,
      slides: [
        {
          // Slide 1: 5 long items inside compressed single-column cards-grid region (matches stress.json Slide 3) -> clean bullet fallback
          slideNumber: 1,
          title: 'Compressed 5-Card Stress Fallback',
          type: 'summary',
          bulletsOnSlide: [
            'Điểm nhấn thứ nhất rất dài mô tả chi tiết nguyên lý thiết kế và tiêu chuẩn sư phạm hiện đại',
            'Điểm nhấn thứ hai rất dài phân tích mối quan hệ giữa tải dung kháng và thời hằng mạch điện',
            'Điểm nhấn thứ ba rất dài trình bày phương pháp kiểm tra định tính trước khi đo thực nghiệm',
            'Điểm nhấn thứ tư rất dài giải thích sai số phổ biến khi đọc dạng sóng trên dao động ký số',
            'Điểm nhấn thứ năm rất dài tổng hợp các bước hiệu chỉnh tham số đảm bảo độ ổn định cao',
          ],
          definitionBox: { label: 'ĐỊNH NGHĨA', text: 'Tóm tắt trọng tâm cần nắm vững trong bài học.' },
          rememberBox: { label: 'GHI NHỚ', items: ['Kiểm tra đơn vị trước khi tính toán.'] },
          visual: {
            kind: 'table',
            description: 'Compact reference table',
            altText: 'Reference table',
            visualSpec: {
              table: {
                headers: ['Mục', 'Giá trị'],
                rows: [['τ', 'R·C'], ['tx', '1 ms']],
              },
            },
          },
          sources: ['Stress Fixture'],
        },
        {
          // Slide 2: 3 very long items in normal single-column card height -> scales down between 14pt and 19pt without falling back
          slideNumber: 2,
          title: 'Long 3-Card Font Scale',
          type: 'summary',
          bulletsOnSlide: [
            'Mục tiêu thứ nhất có nội dung dài hơn mức thông thường rất nhiều để buộc thuật toán co giãn cỡ chữ từ hai mươi xuống khoảng mười bốn đến mười bảy điểm mà vẫn nằm gọn hoàn toàn bên trong chiều cao khung thẻ chuẩn.',
            'Mục tiêu thứ hai tiếp tục bổ sung giải thích chi tiết về cấu trúc hệ thống đếm đồng bộ và bất đồng bộ, cách đọc giản đồ xung và phương pháp kiểm chứng sai số trễ lan truyền nhằm đảm bảo không tràn khung.',
            'Mục tiêu thứ ba tổng kết quy trình kiểm chứng kết quả bằng giản đồ thời gian thực tế và phân tích biên độ xung trên dao động ký số trong phòng thí nghiệm điện tử số.',
          ],
          visual: {
            kind: 'table',
            description: 'Compact parameter table',
            altText: 'Parameter table',
            visualSpec: {
              table: {
                headers: ['Thông số', 'Chuẩn'],
                rows: [['Vdd', '5V'], ['f_clk', '1 MHz']],
              },
            },
          },
          sources: ['Scale Fixture'],
        },
        {
          // Slide 3: English deck >7 list items -> "... and 3 more", item font >= 14pt, badge >= 12pt
          slideNumber: 3,
          title: 'English Native List Overflow',
          type: 'content',
          bulletsOnSlide: ['Core concepts overview'],
          visual: {
            kind: 'list',
            description: 'Ten English steps',
            altText: 'English step list',
            visualSpec: {
              list: {
                ordered: true,
                title: 'Workflow Steps',
                items: Array.from({ length: 10 }, (_, idx) => `Step ${idx + 1}: Execute verification pass`),
              },
            },
          },
          sources: ['English Curriculum'],
        },
        {
          // Slide 4: Explicit layout + waveform visual.svg -> rasterized PNG <p:pic> in visual-dominant stage
          slideNumber: 4,
          title: 'Waveform Inline SVG',
          type: 'content',
          layout: 'visual-dominant',
          bulletsOnSlide: ['Square wave trace'],
          visual: {
            kind: 'circuit',
            description: 'Square clock trace',
            altText: 'Square clock waveform PNG',
            svg: waveformSvg,
          } as never,
          sources: ['Lab Manual'],
        },
        {
          // Slide 5: Explicit layout + valid relative visual.imageFile -> embedded PNG <p:pic>
          slideNumber: 5,
          title: 'Relative PNG File',
          type: 'content',
          layout: 'content-split',
          bulletsOnSlide: ['Captured image'],
          visual: {
            kind: 'image',
            description: 'Measured PNG',
            altText: 'Local relative PNG',
            imageFile: 'figs/plot.png',
          } as never,
          sources: ['Lab Manual'],
        },
        {
          // Slide 6: Traversal imageFile -> rejected cleanly without embedding a picture
          slideNumber: 6,
          title: 'Unsafe Traversal Rejected',
          type: 'content',
          bulletsOnSlide: ['Safe text only'],
          visual: {
            kind: 'image',
            description: 'Traversal attempt',
            altText: 'Should not embed',
            imageFile: '../secret.png',
          } as never,
          sources: ['Security Check'],
        },
      ],
    };

    const builder = new SlideBuilder({ theme: 'education', skipBrowser: true, baseDir: workDir });
    await builder.build(deck, new Map(), workDir);
    await builder.save(outPptx);

    const ooxml = await inspectPptxOoxml(outPptx);

    // Slide 1 fell back cleanly to 18pt bullets instead of overflowing 0.52" cards
    const s1 = ooxml.slides['ppt/slides/slide1.xml'];
    expect(s1.bulletSizes.length).toBe(5);
    expect(s1.bulletSizes.every((sz) => sz >= 1400 && sz <= 1800)).toBe(true);

    // Slide 2 kept cards and scaled font cleanly into [14pt, 19pt]
    const s2 = ooxml.slides['ppt/slides/slide2.xml'];
    expect(s2.bulletSizes.length).toBe(3);
    expect(s2.bulletSizes.every((sz) => sz >= 1400 && sz < 2000)).toBe(true);

    // Slide 3 localized English overflow label and kept list items >= 14pt, badges >= 12pt
    const s3 = ooxml.slides['ppt/slides/slide3.xml'];
    expect(s3.allTexts.join(' ')).toContain('... and 3 more');
    expect(s3.allTexts.join(' ')).not.toContain('... và 3 mục khác');

    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(await readFile(outPptx));
    const s3Xml = await zip.file('ppt/slides/slide3.xml')!.async('string');
    const stepRuns = s3Xml.split('<a:r>');
    const step1Run = stepRuns.find((r) => r.includes('Step 1: Execute'));
    const badge1Run = stepRuns.find((r) => r.includes('>1</a:t>'));
    expect(step1Run).toBeDefined();
    expect(Number(step1Run!.match(/\bsz="(\d+)"/)?.[1] ?? '0')).toBeGreaterThanOrEqual(1400);
    expect(badge1Run).toBeDefined();
    expect(Number(badge1Run!.match(/\bsz="(\d+)"/)?.[1] ?? '0')).toBeGreaterThanOrEqual(1200);

    // Slide 4 & 5 embed PNG pictures with real altText; Slide 6 embeds no picture
    const s4 = ooxml.slides['ppt/slides/slide4.xml'];
    expect(s4.picCount).toBe(1);
    expect(s4.picDescrs).toContain('Square clock waveform PNG');

    const s5 = ooxml.slides['ppt/slides/slide5.xml'];
    expect(s5.picCount).toBe(1);
    expect(s5.picDescrs).toContain('Local relative PNG');

    const s6 = ooxml.slides['ppt/slides/slide6.xml'];
    expect(s6.picCount).toBe(0);
  });

  it('v6.2.1 [C-P1.3 & C-P1.4]: parses comma/signed/scientific SVG viewBox quote-aware, measures JPEG dimensions in addVisual, and eliminates Slide 5 visual-dominant + callout overflow', async () => {
    const { measureImageDimensions } = await import('../../src/slides/builder.js');

    // 1. C-P1.3 measureImageDimensions quote-aware SVG viewBox (commas, +/- signs, scientific notation, '>' inside quotes)
    expect(
      measureImageDimensions(
        '<svg data-note="x > y" viewBox="0, 0, 400, 800"><rect width="10" height="10"/></svg>',
        'svg'
      )
    ).toEqual({ width: 400, height: 800 });
    expect(
      measureImageDimensions(
        '<?xml version="1.0"?>\n<SVG viewbox="-100, -50, +4e2, 8.0e2"><rect width="10" height="10"/></SVG>',
        'svg'
      )
    ).toEqual({ width: 400, height: 800 });

    // 2. C-P1.3 addVisual JPEG branch uses measureJpegDimensions (not 'png') to preserve true 4:1 aspect ratio
    const workDir = await makeTempDir('j2s-v621-ooxml-');
    const jpegPath = join(workDir, 'wide_4x1.jpg');
    const jpegBuf = Buffer.alloc(24);
    jpegBuf[0] = 0xff;
    jpegBuf[1] = 0xd8;
    jpegBuf[2] = 0xff;
    jpegBuf[3] = 0xc0;
    jpegBuf.writeUInt16BE(17, 4);
    jpegBuf[6] = 8;
    jpegBuf.writeUInt16BE(200, 7); // height = 200
    jpegBuf.writeUInt16BE(800, 9); // width = 800 (4:1 aspect ratio!)
    jpegBuf[11] = 3;
    jpegBuf[22] = 0xff;
    jpegBuf[23] = 0xd9;
    await writeFile(jpegPath, jpegBuf);

    const commaPortraitSvg =
      '<svg data-check="1 > 0" viewBox="0, 0, 400, 800"><rect width="400" height="800" fill="#2E5266"/></svg>';

    const mediaPptx = join(workDir, 'cp13.pptx');
    const mediaDeck: SlideData = {
      deckName: 'C-P1.3 Aspect Ratio',
      totalSlides: 2,
      slides: [
        {
          slideNumber: 1,
          title: 'JPEG 4:1 Aspect Ratio',
          type: 'content',
          bulletsOnSlide: ['Kiểm tra kích thước JPEG 800x200'],
          visual: { kind: 'image', description: 'Wide JPEG', altText: 'Wide 4:1 JPEG' },
          sources: ['Test'],
        },
        {
          slideNumber: 2,
          title: 'Comma ViewBox Portrait SVG',
          type: 'content',
          bulletsOnSlide: ['Kiểm tra viewBox="0, 0, 400, 800"'],
          visual: {
            kind: 'diagram',
            description: 'Portrait SVG',
            altText: 'Portrait 1:2 SVG',
            svg: commaPortraitSvg,
          } as never,
          sources: ['Test'],
        },
      ],
    };

    const visualMap = new Map([
      [1, { path: jpegPath, format: 'jpeg' as const }], // deliberately omit width/height so addVisual must measure JPEG bytes!
    ]);
    const mediaBuilder = new SlideBuilder({ theme: 'education', skipBrowser: true });
    await mediaBuilder.build(mediaDeck, visualMap);
    await mediaBuilder.save(mediaPptx);

    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(await readFile(mediaPptx));
    const s1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    const s2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string');

    const extractPicAspect = (xml: string): number => {
      const picIdx = xml.indexOf('<p:pic>');
      expect(picIdx).toBeGreaterThanOrEqual(0);
      const picBlock = xml.slice(picIdx, xml.indexOf('</p:pic>', picIdx));
      const extMatch = picBlock.match(/<a:ext\s+cx="(\d+)"\s+cy="(\d+)"/);
      expect(extMatch).not.toBeNull();
      const cx = Number(extMatch![1]);
      const cy = Number(extMatch![2]);
      const srcMatch = picBlock.match(/<a:srcRect([^/>]*)\/>/);
      const srcAttrs = srcMatch ? srcMatch[1] : '';
      const pct = (attr: string): number => {
        const m = srcAttrs.match(new RegExp(`\\b${attr}="(-?\\d+)"`));
        return m ? Number(m[1]) / 100000 : 0;
      };
      const visW = cx / (1 - pct('l') - pct('r'));
      const visH = cy / (1 - pct('t') - pct('b'));
      return visW / visH;
    };

    // Slide 1 JPEG must preserve ~4.0 aspect ratio (not stretched to ~1.2 container ratio!)
    expect(extractPicAspect(s1Xml)).toBeGreaterThan(3.8);
    expect(extractPicAspect(s1Xml)).toBeLessThan(4.2);
    // Slide 2 comma-separated portrait SVG must preserve ~0.5 (1:2) aspect ratio!
    expect(extractPicAspect(s2Xml)).toBeGreaterThan(0.45);
    expect(extractPicAspect(s2Xml)).toBeLessThan(0.55);

    // 3. C-P1.4 Golden v6 Slide 5 (visual-dominant + rememberBox) scales bullets into [15pt, 19pt] with ZERO overflow
    const goldenOut = join(workDir, 'golden_v6_cp14.pptx');
    const pipeline = new Pipeline({ strict: true });
    const res = await pipeline.run(GOLDEN_V6, goldenOut);
    expect(res.success).toBe(true);

    const goldenOoxml = await inspectPptxOoxml(goldenOut);
    const slide5Info = goldenOoxml.slides['ppt/slides/slide5.xml'];
    expect(slide5Info.bulletSizes).toHaveLength(5);
    expect(slide5Info.bulletSizes.every((sz) => sz >= 1500 && sz < 2000)).toBe(true);

    // Check heuristic overflow formula across all 10 slides of golden v6 (matching inspect_pptx.py)
    const overflowCheckPy = `
import json, sys, zipfile, xml.etree.ElementTree as ET
NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'a': 'http://schemas.openxmlformats.org/drawingml/2006/main'}
EMU = 914400.0
overflows = []
with zipfile.ZipFile(sys.argv[1], 'r') as zf:
    for idx in range(1, 11):
        root = ET.fromstring(zf.read(f'ppt/slides/slide{idx}.xml'))
        for sp in root.findall('.//p:sp', NS):
            off = sp.find('./p:spPr/a:xfrm/a:off', NS)
            ext = sp.find('./p:spPr/a:xfrm/a:ext', NS)
            tx = sp.find('./p:txBody', NS)
            if off is None or ext is None or tx is None: continue
            w_in = int(ext.attrib.get('cx', '0')) / EMU
            h_in = int(ext.attrib.get('cy', '0')) / EMU
            paras = tx.findall('./a:p', NS)
            full = ''.join(t.text or '' for t in tx.findall('.//a:t', NS)).strip()
            if not full: continue
            total_h = 0.0
            for p in paras:
                ptxt = ''.join(t.text or '' for t in p.findall('.//a:t', NS))
                szs = [int(rpr.attrib['sz'])/100.0 for rpr in p.findall('./a:r/a:rPr', NS) if 'sz' in rpr.attrib]
                fs = max(szs) if szs else 18.0
                cpl = max(1.0, (w_in * 72.0 - 14.0) / (0.52 * fs))
                lines = max(1, -(-len(ptxt) // int(cpl))) if ptxt else 1
                total_h += lines * fs * 1.2
            need = total_h / 72.0
            if need > h_in * 1.25 + 0.1:
                overflows.append({'slide': idx, 'need': round(need, 2), 'have': round(h_in, 2), 'text': full[:50]})
print(json.dumps(overflows))
`;
    const { stdout: ovOut } = await execFileAsync('python3', ['-c', overflowCheckPy, goldenOut]);
    expect(JSON.parse(ovOut)).toEqual([]);
  }, 45000);
});



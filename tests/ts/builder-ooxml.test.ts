import { describe, it, expect, afterEach } from 'vitest';
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { Pipeline } from '../../src/pipeline.js';
import { SlideBuilder } from '../../src/slides/builder.js';
import { normalizeDeck } from '../../src/normalizer.js';
import { validateAll, type SlideData } from '../../src/schema-validator.js';
import { HTMLGenerator } from '../../src/visual/html-generator.js';
import { MermaidGenerator } from '../../src/visual/mermaid-generator.js';
import { PlaceholderGenerator } from '../../src/visual/base-generator.js';
import { CircuitGenerator } from '../../src/visual/circuit-generator.js';
import { ImageGenerator } from '../../src/visual/image-generator.js';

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

describe('OOXML PPTX quality & v5.1.1 crash/corruption regressions', () => {
  it('converts ky_thuat_xung_mini.stage4a.json with 6/6 embedded visuals, real altText, >=20pt bullets, notes, callouts, and sources footers', async () => {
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

    // 2 & 3. All 6/6 slides contain <p:pic> with real altText from JSON (NEVER "preencoded.png")
    for (let i = 0; i < rawDeck.slides.length; i++) {
      const entry = `ppt/slides/slide${i + 1}.xml`;
      const slideInfo = ooxml.slides[entry];
      const expectedAlt = rawDeck.slides[i].visual?.altText;

      expect(slideInfo.picCount).toBeGreaterThanOrEqual(1);
      expect(slideInfo.picDescrs.some((d) => d === 'preencoded.png')).toBe(false);
      expect(slideInfo.picDescrs).toContain(expectedAlt);
    }

    // 4. Bullet text runs use sz >= 2000 (>= 20pt–22pt, NOT 1600)
    const contentSlides = [2, 3, 4, 5, 6];
    for (const num of contentSlides) {
      const slideInfo = ooxml.slides[`ppt/slides/slide${num}.xml`];
      expect(slideInfo.bulletSizes.length).toBeGreaterThan(0);
      for (const sz of slideInfo.bulletSizes) {
        expect(sz).toBeGreaterThanOrEqual(2000);
      }
    }

    // 5. All 6 notes slides exist with Vietnamese speaker notes
    expect(ooxml.notesEntries).toHaveLength(6);
    for (let i = 0; i < rawDeck.slides.length; i++) {
      const noteText = ooxml.notes[`ppt/notesSlides/notesSlide${i + 1}.xml`];
      expect(noteText).toBeDefined();
      expect(noteText.length).toBeGreaterThan(30);
      // Verify snippet of actual Vietnamese speaker notes from the JSON is present
      const expectedSnippet = rawDeck.slides[i].speakerNotes!.slice(0, 28);
      expect(noteText).toContain(expectedSnippet);
    }

    // 6. Sources footer text appears on all content slides (slides 2..6)
    for (const num of contentSlides) {
      const slideInfo = ooxml.slides[`ppt/slides/slide${num}.xml`];
      const joinedText = slideInfo.allTexts.join('\n');
      expect(joinedText).toContain('Nguồn:');
      expect(joinedText).toContain('K18000');
    }

    // Bonus: Callout cards (definitionBox on slide 3, rememberBox on slide 6) render distinct styled fill shapes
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
});

# GEM_OUTLINE_JSON - System Architecture

> **SSOT:** Canonical Agent Skill **v6.3.0** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (đóng gói qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) thành `lecture-slide-architect-v6.3.0.zip` cho Gemini App Skills, `chatgpt-plugin-lecture-slide-architect-v6.3.0.zip` cho ChatGPT Web Plugin với `plugin.json`, `assets/`, `skills/`, và thư mục tự chứa 6 file `dist/releases/ChatGPT-Project-Files/`; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, `defaultPrompt` ≤ 3 × 128 chars); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript — bản Python `src/*.py` maintenance/frozen); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem [`README.md`](README.md).

## 1. Tong Quan Kien Truc

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                             INPUT LAYER                                  │
├─────────────────────────────────────────────────────────────────────────┤
│  [PDF/DOCX/MD/TXT]  →  Tai lieu nguon (giao trinh, bai giang)           │
│  [User Config]      →  TotalSlides, DetailLevel, SubjectType,           │
│                        PeriodsPerSession (1 = 45p mac dinh; 2 = 90p)    │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│         PROCESSING LAYER (Agent Skill v6.3.0 / .edu.vn Gem v4.5.1)      │
├─────────────────────────────────────────────────────────────────────────┤
│  FULL PIPELINE (Recommended, Hard Stop on `full stage`):                │
│                 Stage 1 -> STOP -> 2A -> STOP -> 2B -> STOP -> 3/4A/04b │
│  FAST TRACK 45p (Optional <= 15 slides): Stage 1+2A -> 1-shot export    │
│                                                                          │
│  Canonical Skill (v6.3.0): skills/lecture-slide-architect/              │
│    (SKILL.md <= 7.5k chars + references/01..04b + assets/slide-schema   │
│     + scripts/build_pptx_mini.py [--lint-only --strict + PPTX/HTML])    │
│  Compat Track .edu.vn (v4.5.1): GEM_LECTURE_PACKAGE_V4_OPTIMIZED/       │
│    (01_MASTER_SPEC, 02_PROMPTS, 04_SLIDE_DESIGN_AND_GEM_KB, 03_BANANA)  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               VALIDATION & PLATFORM-ADAPTIVE OUTPUT LAYER               │
├─────────────────────────────────────────────────────────────────────────┤
│  [Automated Linter] →  scripts/lint-gem-output.mjs & build_pptx_mini.py │
│                        (--lint-only --strict: 22 quality gates, 45|90m) │
│  [TypeScript CLI]   →  json2slides (src/cli.ts)                         │
│                        ├── convert --format pptx|html|both              │
│                        │    ├── .pptx (addTable + pure-TS SVG + svg/PNG)│
│                        │    └── .html (zero-CDN script-src sha256 CSP)  │
│                        └── export --target ppt-master (loose handoff)   │
│  [Multi-Plugin]     →  Design-Ready Deck Brief (04b/04a §7, <=15 slides)│
│                        -> $slide-design-pro / ppt-master / Canvas / Claude│
│  [Web Zero-CLI]     →  ChatGPT: co build_pptx_mini.py -> --lint-only +  │
│                        .pptx/.html; thieu -> bao trung thuc & python-pptx│
│                        contract + LibreOffice/pdftoppm QA trung thuc;   │
│                        Gemini 2-step Canvas / 1-step HTML; Claude Web   │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Pipeline Chi Tiet

### 2.1 Stage 1: Content Analysis

```
INPUT: Tai lieu nguon
           │
           ▼
    ┌──────────────┐
    │ CONTENT MAP  │ ← Trich headings, muc luc, tieu muc
    │              │ ← Phat hien khoi: kiem tra bai cu, muc dich, noi dung
    │              │ ← Gan nhan topic type
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ KNOWLEDGE    │ ← Tao danh sach KU-01..KU-n
    │ UNITS (KU)   │ ← Moi KU: title, typeTag, sources, importance
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ GLOSSARY     │ ← 15-40 thuat ngu cot loi
    │ (Draft)      │ ← term_vi, term_en, definition_short
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ COVERAGE     │ ← Bang: KU ID | Title | Status (Planned)
    │ MATRIX       │ ← Chua map vao slide cu the
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ SLIDE SIZING │ ← Tinh FinalN (mac dinh 1 buoi = 1 tiet = 45p):
    │              │   - KU-based sizing
    │              │   - Time-based sizing (coreMinutes = 30p/buoi 45p)
    │              │   - Overhead (2 check_previous, 1 purpose, 1 conclusion)
    │              │   - Session Cap: 10-15 slides/buoi (Hard Cap <= 18)
    └──────────────┘

OUTPUT: Content Map, KU List, Glossary Draft, Coverage Draft, FinalN
```

### 2.2 Stage 2: Outline Generation & Coverage Gate

```
INPUT: Stage 1 outputs
           │
           ▼
    ┌──────────────┐
    │ SLIDE        │ ← Phan bo KU vao slides
    │ ALLOCATION   │ ← Theo Session Template 45p (hoac override 90p)
    │              │ ← Dam bao overhead per session
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ OUTLINE      │ ← Slide 01..FinalN (Fast Track 45p opt-in -> 1-shot;
    │ GENERATION   │   Full Stage 2B mac dinh: 18 fields chuan):
    │              │   - coveredKUs, objective, layoutArchetype (6 chuan)
    │              │   - Teaching Move (1 move/slide: [VD]|[NHAM]|...),
    │              │     bulletsOnSlide (2-4 visual-heavy; 3-5 text-led)
    │              │   - speakerNotes (≈60-80 tu/phut) + Anti-Slop (#14-16)
    │              │   - visual (VISUAL LOCK, visualSpec, svg/imageFile)
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ COVERAGE     │ ← Kiem tra: Pending = 0?
    │ GATE         │ ← Neu Pending > 0: tu sua outline (FIX COVERAGE GAP)
    │              │ ← Chi PASS khi Pending = 0
    └──────────────┘

OUTPUT: Verified Outline + Coverage Matrix (Pending=0)
```

### 2.3 Stage 4A Slim IR (`defaultStyle`) & Platform-Adaptive Delivery

```
INPUT: Verified Stage 2A/2B Outline (Coverage Gate PASSED)
           │
           ▼
    ┌──────────────────────────────────────────────────────────┐
    │ SLIM v6.2.1 UNIVERSAL JSON IR (src/schemas/slide-schema) │
    │ - Root: deckName, totalSlides, theme, colorPalette,      │
    │         defaultStyle { layout: { ratio: "16:9",          │
    │           marginPx: 30, signatureOverlay: {enabled:false}│
    │         }, typographyPt, colorPalette }                  │
    │ - Slides[]: layout (6 archetypes), visual.svg/imageFile, │
    │             speakerNotes (≈60-80w/m), notesElaboration   │
    └──────────────────────────┬───────────────────────────────┘
                               │
         ┌─────────────────────┼──────────────────────────────────┐
         ▼                     ▼                                  ▼
  ┌────────────────┐    ┌────────────────────────┐        ┌───────────────────┐
  │ Coding Agents  │    │ ChatGPT Web Runtime    │        │ Gemini / Claude / │
  │ json2slides TS │    │ (Honest Check First)   │        │ Legacy Compat     │
  ├────────────────┤    ├────────────────────────┤        ├───────────────────┤
  │ convert        │    │ Co build_pptx_mini.py  │        │ Gemini 2-step:    │
  │ --format both  │    │ (`scripts/`|/mnt/data/):│       │  Skill -> Canvas  │
  │ -> .pptx       │    │  -> --lint-only --strict│       │  (Slides/PDF/PPTX)│
  │  (addTable +   │    │  -> .pptx + slides.html│        │ Gemini 1-step &   │
  │  SVG/PNG/TS-SVG│    │ Thieu build_pptx_mini: │        │ Claude Web HTML:  │
  │ -> .html 0-CDN │    │  -> bao trung thuc L1  │        │  0-CDN, inline/   │
  │  (SHA-256 CSP) │    │  -> hop dong python-   │        │  zero-JS CSP      │
  │ export         │    │     pptx + LibreOffice/│        │ Design-Ready Brief│
  │ --target       │    │     pdftoppm QA; hoac  │        │ (04b/04a §7,<=15s)│
  │ ppt-master     │    │     4A JSON / Brief    │        │ -> designer ngoai │
  └────────────────┘    └────────────────────────┘        └───────────────────┘
```

## 3. Component Relationships

### 3.1 Spec & Packaging Dependencies (Canonical Skill v6.2.1 & `.edu.vn` Compat v4.5.1)

```
Canonical Skill v6.2.1 (skills/lecture-slide-architect/):
  SKILL.md (Router <= 7,500 chars + Full Stage Hard Stop + Teaching Moves + Honest Contract + 22 Gates)
    ├── Canonical 6 Archetypes (`slides[].layout`): hero-cover, visual-dominant,
    │                          content-split, comparison-split, cards-grid, quiz-card
    ├── references/01-stage1-analysis-and-sizing.md        (tu chua cho ChatGPT Projects)
    ├── references/02-stage2-pedagogy-and-outline.md         (tu chua: Teaching Moves, 25 types)
    ├── references/03-stage3-design-and-visual-prompts.md    (tu chua: §1.10 SVG/PNG figures)
    ├── references/04a-stage4a-json-pptx.md                  (tu chua: §6 Honest/python-pptx, §7 Brief)
    ├── references/04b-stage4b-banana-google-slides.md       (Gemini/Claude HTML, full Brief, Legacy 4B)
    ├── assets/slide-schema.json                (SHA-256 synced with src/schemas/slide-schema.json)
    └── scripts/build_pptx_mini.py              (--lint-only --strict 22 gates + PPTX/HTML; excluded from Gemini ZIP)

Portable Skills-Only Plugin & Packager (`scripts/pack-skill.mjs`):
  plugin.json (agent-plugins.org 1.0; OpenAI "Education & Research", shortDescription <= 30 chars,
               defaultPrompt <= 3 items & <= 128 chars/item, longDescription <= 4000 chars)
  .agents/plugins/marketplace.json  |  .claude-plugin/plugin.json
  assets/icon.png  |  assets/logo.png
  scripts/pack-skill.mjs (npm run pack:skill)
    ├── dist/releases/lecture-slide-architect-v6.2.1.zip                (Gemini App Skills)
    ├── dist/releases/chatgpt-plugin-lecture-slide-architect-v6.2.1.zip (ChatGPT Web Plugin)
    └── dist/releases/ChatGPT-Project-Files/ (6 file byte-identical: SKILL.md, 01..04a, build_pptx_mini.py)

Compat Track .edu.vn v4.5.1 (GEM_LECTURE_PACKAGE_V4_OPTIMIZED/):
  01_MASTER_SPEC.md (SSOT — upload FIRST; active visualSpec for 9 structured kinds; 13 structural checks)
    ├── 02_PROMPTS.md                    (Fast Track 45p + Stage 1 / 1.1 / 2A / 2B / 3 / 3.5 / 4A / 4B)
    ├── 04_SLIDE_DESIGN_AND_GEM_KB.md    (16:9 layout, EDU_DS_V1_MINI Stage 3.5, Gem -> Canvas tip)
    └── 03_BANANA_MAPPING.md             (Universal JSON -> Banana-ready JSON legacy compat)
```

### 3.2 TypeScript Runtime Architecture (`src/`)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       src/ (json2slides TS CLI)                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  src/cli.ts (convert | export | validate | merge | themes | info)        │
│       │                                                                  │
│       ▼                                                                  │
│  src/pipeline.ts ──► json-cleaner.ts ──► schema-validator.ts (AJV)       │
│       │                                        │                         │
│       ▼                                        ▼                         │
│  normalizer.ts (resolves root defaultStyle typographyPt/ratio + aliases) │
│       │                                                                  │
│       ├─────────────────────────┬───────────────────────────┐            │
│       ▼                         ▼                           ▼            │
│  src/slides/builder.ts    src/slides/html-builder.ts   src/slides/       │
│  (PptxGenJS 16:9)         (Zero-CDN CSP-hardened HTML) ppt-master-       │
│  - Native addTable()      - default-src 'none' CSP     exporter.ts       │
│  - Callout cards          - Inline CSS/JS & escaping   - Loose Markdown  │
│  - VisualRouter embed     - Keys: N / F / B / R          handoff for     │
│    (incl. pure-TS SVG)    - Native tables & diagrams     hugohe3/        │
│       │                         │                        ppt-master      │
│       ▼                         ▼                           │            │
│    output.pptx               output.html                    ▼            │
│                                                    *-ppt-master.md       │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Visual Router Architecture (`src/visual/`)

```
VisualRouter (src/visual/router.ts) + VisualCache (src/visual/cache.ts)
  ├── table, comparison   → Native PptxGenJS addTable (builder.ts) / HTMLGenerator (Puppeteer PNG) / Pure-TS SVG / Inline HTML <table>
  ├── diagram, flowchart,
  │   process, timeline,
  │   tree                → Author-drawn visual.svg / MermaidGenerator (mmdc CLI -> SVG) + native pure-TS vector SVG from visualSpec / Inline HTML blocks
  ├── circuit             → Author-drawn visual.svg / matplotlib PNG visual.imageFile / CircuitGenerator (Schemdraw Python -> SVG) + built-in SVG template
  ├── list                → HTMLGenerator (Puppeteer PNG) + native pure-TS vector SVG / Inline HTML list
  ├── image               → Author-drawn visual.svg / matplotlib PNG visual.imageFile / ImageGenerator (SVG)
  └── text                → Skipped (text-only slide)
```

### 3.4 Data Flow

```
┌─────────────────┐
│ Tai lieu nguon  │
└────────┬────────┘
         │ extract
         ▼
┌─────────────────┐     ┌─────────────────┐
│   Content Map   │────▶│  Knowledge      │
│   (structure)   │     │  Units (KU)     │
└────────┬────────┘     └────────┬────────┘
         │                       │
         │              ┌────────┴────────┐
         │              ▼                 ▼
         │       ┌───────────┐     ┌───────────┐
         │       │ Glossary  │     │ Coverage  │
         │       │ (terms)   │     │ Matrix    │
         │       └─────┬─────┘     └─────┬─────┘
         │             │                 │
         └─────────────┼─────────────────┘
                       │
                       ▼
              ┌─────────────────┐
              │ Slide Outline   │
              │ (Pending KU=0)  │
              └────────┬────────┘
                       │
      ┌────────────────┼────────────────┬────────────────────┐
      ▼                ▼                ▼                    ▼
┌───────────┐   ┌─────────────┐  ┌─────────────┐     ┌──────────────┐
│ Slim 4A   │   │ Zero-CDN    │  │ ppt-master  │     │ Web-Native / │
│ JSON ->   │   │ Offline     │  │ Handoff MD  │     │ Canvas /     │
│ .pptx     │   │ .html Deck  │  │ (loose)     │     │ Legacy 4B    │
└───────────┘   └─────────────┘  └─────────────┘     └──────────────┘
```

## 4. Integration Points

### 4.1 Native PPTX + Zero-CDN HTML Twin Rendering (`json2slides convert --format both`)

```
Slim Universal JSON (root defaultStyle + theme + slides[].layout + slides[])
  │
  ├──► SlideBuilder (src/slides/builder.ts, PptxGenJS LAYOUT_WIDE 16:9)
  │     ├── Inherits defaultStyle (colorPalette, typographyPt, layout.ratio, marginPx=30) with per-slide overrides
  │     ├── Renders table & comparison directly via native slide.addTable() (editable in PowerPoint)
  │     ├── Renders definitionBox / rememberBox callout cards, sources footer, and speakerNotes
  │     └── Embeds author-drawn visual.svg / PNG visual.imageFile / Mermaid/Schemdraw/HTML visuals or native pure-TS vector SVGs with real altText
  │
  └──► HtmlSlideBuilder (src/slides/html-builder.ts, zero-CDN offline 16:9)
        ├── Enforces strict deterministic CSP (`default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'sha256-...'; font-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none';`) — whereas pure-LLM Web 1-step HTML uses `script-src 'unsafe-inline'` or zero-JS CSS navigation
        ├── Escapes/sanitizes all slide strings and author SVG before DOM injection (no `<script>`/`<foreignObject>`/external href)
        ├── Renders native <table>, diagrams/flows, visual.svg/imageFile, callouts, sources footer & Presenter Notes drawer
        └── Lecture-hall shortcuts: ←/→/Space, N (notes), F (fullscreen), B (blackout), R (reveal quiz answer)
```

### 4.2 Loose Handoff to `hugohe3/ppt-master` (`json2slides export --target ppt-master`)

- **Design principle:** Zero vendoring — `GEM_OUTLINE_JSON` does NOT bundle or require installing `hugohe3/ppt-master`.
- `src/slides/ppt-master-exporter.ts` compiles a validated Stage 4A JSON deck (preserving Coverage Gate KU trace, visual lock specs, typography/color tokens, sources, and oral `speakerNotes`) into a self-contained Markdown handoff specification (`*-ppt-master-handoff.md`) ready for external `ppt-master` workflows.

### 4.3 ChatGPT Code Interpreter Zero-Internet Builder (`scripts/build_pptx_mini.py`) & `python-pptx` Contract

- Shipped inside `chatgpt-plugin-lecture-slide-architect-v6.2.1.zip` (at `scripts/build_pptx_mini.py`, excluded from Gemini Skill ZIP) and inside `dist/releases/ChatGPT-Project-Files/` (upload vào ChatGPT Projects hoặc `/mnt/data/build_pptx_mini.py`).
- **Honest Runtime Check & `--lint-only --strict`:** Trước hết kiểm tra thực tế trên disk (`os.path.exists("scripts/build_pptx_mini.py")` hoặc `os.path.exists("/mnt/data/build_pptx_mini.py")`).
  - **Nếu CÓ `build_pptx_mini.py`:** bắt buộc chạy `python3 <path> <deck.json> --lint-only --strict` (22 cổng) trước, sửa mọi lỗi nếu fail, rồi chạy offline (`python3 <path> deck.json -o deck.pptx --html slides.html`) để xuất `deck.json`, `deck.pptx` (native `add_table` + SVG/PNG + Vietnamese speaker notes) và `slides.html` (strict SHA-256 CSP `default-src 'none'`).
  - **Nếu VẮNG MẶT `build_pptx_mini.py`:** báo trung thực ở Lượt 1 rằng `build_pptx_mini.py` không có trong sandbox, sau đó chạy **Hợp đồng `python-pptx` chuẩn hóa (`04a` §6.3)** trực tiếp từ Universal JSON đã kiểm lỗi (ưu tiên 6 archetype layout, `visual.svg`/`matplotlib` PNG, tránh tràn chữ) rồi kiểm hình ảnh thực tế bằng LibreOffice (`soffice --headless --convert-to pdf`) + `pdftoppm -png` kèm **QA trung thực** (hoặc xuất Stage 4A JSON + Design-Ready Deck Brief `<= 15` slides/Brief).

### 4.4 Visual Data Flow (`visualSpec` vs `svg`/`imageFile` vs `renderDescription` vs `mermaidExport`)

```
Universal JSON slide.visual
├── visual.visualSpec        ──► Active required IR (Check #3) for native addTable, pure-TS vector SVG, MermaidGenerator, HTMLGenerator & HtmlSlideBuilder
├── visual.svg               ──► Author-drawn inline SVG (<=16 KB UTF-8, >=14pt/18pt labels, zero script/foreignObject/href, Checks #18 & #20)
├── visual.imageFile         ──► Local PNG figure generated cleanly via Python matplotlib (Checks #19 & #20)
├── visual.mermaidExport     ──► Deterministic Mermaid source code for mmdc CLI (also satisfies Check #3)
├── visual.renderDescription ──► Natural-language prompt for Gemini Canvas / ChatGPT Slides / Legacy Nano Banana
└── visual.description       ──► Concise fallback description & metadata
```

| Field | Purpose | Primary Consumer |
|-------|---------|------------------|
| `visualSpec` | Active required structured data (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`) | `json2slides` (native `addTable`, pure-TS vector SVG, `HtmlSlideBuilder`, `MermaidGenerator`), `build_pptx_mini.py`, Linter Check #3 |
| `svg` | Author-drawn technical vector SVG (`<= 16 KB`, sanitized) | `build_pptx_mini.py`, `json2slides`, Linter Checks #18 & #20 |
| `imageFile` | Local raster figure (e.g. Python `matplotlib` PNG) | `build_pptx_mini.py`, `json2slides`, Linter Checks #19 & #20 |
| `mermaidExport` | Deterministic Mermaid diagram code | `mmdc` CLI, Linter Check #3 |
| `renderDescription` | AI-friendly visual layout description | Gemini Canvas, ChatGPT Slides, Stage 3.5 / Legacy Nano Banana |
| `altText` | Accessibility description (mandatory on every visual) | PPTX image `altText`, HTML `aria-label`/`alt`, Linter Check #7 |

---

## 5. Session Template Architecture

### 5.1 Session Structure (45 phut = 1 tiet/buoi — Mac dinh)

```
┌─────────────────────────────────────────────────────────────────┐
│         BUOI #N (45 phut = 1 tiet | 10-15 slides, Cap <= 18)    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────┐  6-8 phut (~7p)                         │
│  │ CHECK PREVIOUS      │                                         │
│  │ - Essay (1-2 cau)   │  ← 1 slide (4-5p, TRUOC MCQ)            │
│  │ - MCQ (2-3 cau)     │  ← 1 slide (2-3p, SAU Essay)            │
│  └─────────────────────┘                                         │
│            │                                                     │
│            ▼                                                     │
│  ┌─────────────────────┐  2-3 phut (~3p)                         │
│  │ PURPOSE/OUTCOMES    │                                         │
│  │ - 3-6 outcomes      │  ← 1 slide                              │
│  └─────────────────────┘                                         │
│            │                                                     │
│            ▼                                                     │
│  ┌─────────────────────┐  28-32 phut (coreMinutes = 30p)         │
│  │ CORE CONTENT        │                                         │
│  │ - concept           │  ← 6-11 slides (~3.0 phut/slide)        │
│  │ - diagram/table     │                                         │
│  │ - mechanism         │                                         │
│  │ - comparison/example│                                         │
│  │ - quiz/checkpoint   │  ← >= 1 slide                           │
│  └─────────────────────┘                                         │
│            │                                                     │
│            ▼                                                     │
│  ┌─────────────────────┐  4-5 phut (~5p)                         │
│  │ CONCLUSION GUIDANCE │                                         │
│  │ - Recap             │  ← 1 slide                              │
│  │ - Huong dan tu hoc  │                                         │
│  │ - Chuan bi bai sau  │                                         │
│  └─────────────────────┘                                         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

> **Tuy chon buoi ghep 90 phut (2 tiet — Optional Override `periodsPerSession = 2`):** Target `20–30` slides/buoi (Hard Cap `<= 35`), Check-Previous `3–4` slides (`11–16` phut: `1–2` Essay → `1–2` MCQ), Purpose `1` slide (`3–5` phut), Core `55–65` phut (`coreMinutes = 60p`), Conclusion `1–3` slides (`5–10` phut).

### 5.2 Multi-Session Flow

```
BUOI 1                    BUOI 2                    BUOI N
┌──────────┐             ┌──────────┐             ┌──────────┐
│ Title    │             │ Check    │             │ Check    │
│ Outcomes │             │ Previous │◄────────────│ Previous │
│ Agenda   │             │ (2 slides│             │ (2 slides│
├──────────┤             │ Essay→MCQ│             │ Essay→MCQ│
│          │             ├──────────┤             ├──────────┤
│ Core     │             │ Purpose  │             │ Purpose  │
│ Content  │             ├──────────┤             ├──────────┤
│ (30p)    │             │ Core     │             │ Core     │
│          │             │ (30p)    │             │ (30p)    │
├──────────┤             ├──────────┤             ├──────────┤
│Conclusion│────────────▶│Conclusion│────────────▶│ Final    │
│ Guidance │             │ Guidance │             │ Summary  │
└──────────┘             └──────────┘             └──────────┘
```

## 6. Quality Gates

### 6.1 Coverage Gate

```
┌─────────────────────────────────────────┐
│           COVERAGE MATRIX                │
├─────────────────────────────────────────┤
│ KU-01 │ Title A │ Slide 1,2 │ Mapped    │
│ KU-02 │ Title B │ Slide 3   │ Mapped    │
│ KU-03 │ Title C │ -         │ PENDING   │ ← BLOCK!
│ KU-04 │ Title D │ Slide 5   │ Mapped    │
└─────────────────────────────────────────┘
                    │
                    ▼
            ┌───────────────┐
            │ Pending > 0?  │
            └───────┬───────┘
                    │
         ┌──────────┴──────────┐
         │ YES                 │ NO
         ▼                     ▼
┌─────────────────┐   ┌─────────────────┐
│ BLOCK EXPORT    │   │ PASS            │
│ Fix Outline     │   │ Proceed to      │
│ Add/Merge slides│   │ JSON/HTML/PPTX  │
└─────────────────┘   └─────────────────┘
```

### 6.2 Automated GEM Linter & CLI Validation (v6.2.1: 22 Quality Gates | Compat v4.5.1: 13 Structural Checks)

```
┌─────────────────────────────────────────────────────────────────┐
│  scripts/lint-gem-output.mjs & build_pptx_mini.py --lint-only    │
│  22 Quality Gates + assets/slide-schema.json (v6.2.1 slim IR)    │
│  (Stage 3 Markdown chỉ chạy tập con cổng phi-JSON)               │
├─────────────────────────────────────────────────────────────────┤
│  ├── Schema, Visuals & Required Metadata (Gates 1-8)             │
│  │    └── #1 slideTypes (25), #2 visualKinds (11, no icon),      │
│  │        #3 structured visualSpec / mermaidExport (9 kinds),    │
│  │        #4 visualRatio (>=40%), #5 checkPrevOrder (Essay->MCQ),│
│  │        #6 sources, #7 altText, #8 safeMargin (30px)           │
│  ├── Density, Pedagogy & Session Cap (Gates 9-13)                │
│  │    └── #9 bulletCount (2-5 visual-heavy/visual.kind;          │
│  │        3-6 text-led Core/Closing; 0-6 L1), #10 bulletWords    │
│  │        (<=20w), #11 speakerNotes (non-empty, >=60w),          │
│  │        #12 coveredKUs                                         │
│  │    └── #13 sessionSlideCap (--session-minutes 45|90):         │
│  │        - 45p default: target <=15, hard cap <= 18             │
│  │        - 90p opt-in:  target <=30, hard cap <= 35             │
│  ├── Anti-Slop Gates (Gates 14-16)                               │
│  │    └── #14 distinctRenderDescription, #15 noSlideMetaTalk     │
│  │        (slide face + speakerNotes), #16 pedagogicalRichness   │
│  │        (callouts/captions/layout diversity)                   │
│  └── v6.2.1 Layout, Figures & Pedagogy Gates (Gates 17-22)       │
│       └── #17 layoutArchetype (slides[].layout trong 6 chuan;    │
│           >=4 loai & <=2 lien tiep)                              │
│       └── #18 svgSafety (visual.svg <=16KB, 0 script/foreignObj) │
│       └── #19 imageFile (visual.imageFile safety/ton tai)        │
│       └── #20 technicalFigure (hinh ky thuat tu ve svg/imageFile)│
│       └── #21 notesPace (speakerNotes >=40 tu/phut, muc ≈60-80)  │
│       └── #22 teachingMoves (mid checkpoint + worked example)    │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Exit 0: PASS | Exit 1: FAIL (strict errors)                     │
└─────────────────────────────────────────────────────────────────┘
```

Usage:
```bash
# Lint 22 quality gates cho Stage 4A JSON (Node CLI hoac Python mini-builder trong ChatGPT/local)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict --session-minutes 45
node scripts/lint-gem-output.mjs output_90m.json --session-minutes 90 --strict --json
python3 skills/lecture-slide-architect/scripts/build_pptx_mini.py output.json --lint-only --strict

# Schema + quality gate + song sinh PPTX/HTML + loose export ppt-master
node dist/cli.js validate output.json --strict -v
node dist/cli.js convert output.json --format both --strict -o output
node dist/cli.js export output.json --target ppt-master -o output-ppt-master.md --strict
```

## 7. Error Handling

### 7.1 Common Issues & Solutions

| Issue | Detection | Resolution |
|-------|-----------|------------|
| Output cut | JSON/HTML khong day du | Dung `RESUME FROM SLIDE X` (Fast Track) hoac chia batch (`CONTINUE`) |
| Pending > 0 | Coverage Matrix | `FIX COVERAGE GAP` (them/gop slides) |
| Vuot Hard Cap | >18 slides/45p (hoac >35/90p) | Rut gon/chia buoi hoac dung `--session-minutes 90` neu la buoi ghep |
| Visual sai / rong | Thieu `visualSpec` / `visual.svg` / `imageFile` | `EXPAND VISUAL SPEC for Slide X` hoac ve hinh ky thuat `visual.svg`/`matplotlib` PNG (`03 §1.10`) |
| Tran chu | > 5 bullets (visual-heavy) / > 6 (text-led) | `REGENERATE SLIDE X` (rut gon 10-16 tu/bullet hoac tach slide) |
| Font nho | < 22pt bullets | Rut gon text, khong giam font |
| Slop / Meta-talk | Gate #14-#17 fail | Thay doi `slides[].layout` (6 chuan), distinct `renderDescription`, xoa AI/syllabus meta-talk |
| Thieu su pham / pace | Gate #16, #21, #22 fail | Bo sung `definitionBox`/`rememberBox`, can chinh `speakerNotes` (≈60-80w/m), them Teaching Move + mid checkpoint + worked example |

### 7.2 Recovery Flow

```
┌─────────────────┐
│ Error Detected  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐
│ Identify Type   │────▶│ Apply Fix       │
└─────────────────┘     └────────┬────────┘
                                 │
      ┌──────────────────────────┼──────────────────────────┐
      ▼                          ▼                          ▼
┌───────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│ RESUME FROM /     │    │ EXPAND VISUAL    │    │ CONSISTENCY      │
│ REGENERATE SLIDE X│    │ SPEC for X       │    │ CHECK            │
└───────────────────┘    └──────────────────┘    └──────────────────┘
```

## 8. Deployment Considerations

### 8.1 Distribution Channels (v6.3.0 & `.edu.vn` v4.5.1)

```text
1. Gemini App Skills (@gmail.com, v6.3.0):
   - Tai `lecture-slide-architect-v6.3.0.zip` tu Google Drive `RELEASES_FOR_LECTURERS/` (https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO) hoac build local `dist/releases/lecture-slide-architect-v6.3.0.zip` (SKILL.md at root; no Python scripts) tai Customize -> Skills
   - 2 zero-CLI output routes: (a) 2-step Skill -> fresh Gemini Canvas (free Google Slides/PDF/.pptx), (b) HTML5 qua `/interactive-slides` / 4-marker `merge.html` (`xuan2261/interactive-slides` uu tien) + 1-step offline HTML 0-CDN fallback
2. ChatGPT Web Plugin & Projects (v6.3.0):
   - ChatGPT Web Plugin (Admin / Developer Portal / @plugin-creator):
     Upload `chatgpt-plugin-lecture-slide-architect-v6.3.0.zip` (tu Drive `RELEASES_FOR_LECTURERS/` hoac `dist/releases/` — nho upload lai ZIP moi khi nang cap)
     (plugin.json + assets/ + skills/lecture-slide-architect/ + scripts/build_pptx_mini.py de giang vien tai/upload thu cong khi can;
      OpenAI category "Education & Research", shortDescription <= 30 chars, defaultPrompt <= 3 items & <= 128 chars/item, longDescription <= 4000 chars)
   - Honest Runtime & Hợp đồng `python-pptx`:
     * Neu co `build_pptx_mini.py` tren disk (`scripts/` hoac `/mnt/data/`): chay `--lint-only --strict` (22 gates) truoc khi render `deck.json + deck.pptx + slides.html` (`interactive-slides` Reveal.js 5.2 neu co tren disk, nguoc lai strict SHA-256 CSP `default-src 'none'`) `+ content.md`.
     * Neu thieu `build_pptx_mini.py`: bao trung thuc o Luot 1, sau do chay hop dong `python-pptx` chuan hoa (`04a` §6.3) + goi `$interactive-slides` neu can HTML, hoac xuat Stage 4A JSON / Design-Ready Deck Brief (`04b` / `04a §7`, <= 15 slides/Brief).
   - ChatGPT Projects (tu-chua, khong can `04b`): dung bo 6 file trong `dist/releases/ChatGPT-Project-Files/` (`SKILL.md`, `01..04a`, `build_pptx_mini.py`)
3. Gemini Workspace Education (.edu.vn — Compat v4.5.1 den >= 01/06/2027):
   - Lay 4 Knowledge files tu thu muc cong khai Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/` (hoac `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/` trong repo) theo dung thu tu:
     01_MASTER_SPEC.md -> 02_PROMPTS.md -> 04_SLIDE_DESIGN_AND_GEM_KB.md -> 03_BANANA_MAPPING.md
   - Compat Track v4.5.1 giu 13 structural gates co ban; ho tro meo 2 buoc Gem -> Canvas xuat Google Slides/PDF/.pptx mien phi
4. Coding Agents & QA Automation:
   - Cai Portable Skills-Only Plugin (plugin.json / .agents/plugins/marketplace.json / .claude-plugin/plugin.json) (+ tuy chon `xuan2261/interactive-slides`)
   - Dong goi dong thoi 2 ZIP + `dist/releases/ChatGPT-Project-Files/` qua `npm run pack:skill` (scripts/pack-skill.mjs)
   - Kiem thu 22 quality gates bang `scripts/lint-gem-output.mjs --session-minutes 45|90`, `build_pptx_mini.py --lint-only --strict`, `evals/golden/` & `.github/workflows/ci.yml`
```

### 8.2 Output Channels

| Channel | Format | Tool |
|---------|--------|------|
| PowerPoint | `.pptx` (native `addTable` + pure-TS SVG + `visual.svg`/`imageFile`) | `json2slides convert --format pptx\|both` (`src/slides/builder.ts`), ChatGPT `build_pptx_mini.py`, hoặc hợp đồng `python-pptx` (`04a` §6.3) + LibreOffice/`pdftoppm` QA |
| Interactive HTML5 / Offline Browser Deck | `.html` (Reveal.js 5.2 + KaTeX + 23 widget, hoặc zero-CDN CSP fallback) | `json2slides convert --format html\|both --html-engine auto` ([`src/slides/interactive-slides-exporter.ts`](../src/slides/interactive-slides-exporter.ts) → `xuan2261/interactive-slides`, fallback [`src/slides/html-builder.ts`](../src/slides/html-builder.ts) SHA-256 CSP) & `build_pptx_mini.py`; Web: `/interactive-slides`, `$interactive-slides`, `merge.html` |
| Loose Ecosystem Handoff | `.content.md` / `.md` spec / Design-Ready Deck Brief (`<= 15` slides/Brief) | `json2slides export --target interactive-slides\|ppt-master`, `build_pptx_mini.py --interactive-slides`, `04b`, hoặc tóm tắt `04a §7` |
| Google Slides / Cloud | Canvas Markdown / Stage 3.5 / Legacy 4B | Gemini 2-step Canvas, ChatGPT Slides, Claude Web, Stage 3.5 `EDU_DS_V1_MINI` |
| Release Bundles | Dual ZIPs + Project Folder | `scripts/pack-skill.mjs` & Drive `RELEASES_FOR_LECTURERS/` (`lecture-slide-architect-v6.3.0.zip`, `chatgpt-plugin-lecture-slide-architect-v6.3.0.zip`, `ChatGPT-Project-Files/`) |
| QA / CI | GitHub Actions + JSON / Markdown report | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) + `scripts/lint-gem-output.mjs` & `build_pptx_mini.py --lint-only --strict` (**22 quality gates**, `--session-minutes 45\|90`) |

---

*Document updated: 2026-12-07 | Synced with Canonical Skill v6.3.0 (xuan2261/interactive-slides) & `.edu.vn` Compat Package v4.5.1*

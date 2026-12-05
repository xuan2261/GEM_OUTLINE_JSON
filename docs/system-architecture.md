# GEM_OUTLINE_JSON - System Architecture

> **SSOT:** Canonical Agent Skill **v6.0.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (2 gói ZIP phát hành qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs): `lecture-slide-architect-v6.0.1.zip` cho Gemini App Skills & `chatgpt-plugin-lecture-slide-architect-v6.0.1.zip` cho ChatGPT Web Plugin với `plugin.json`, `assets/` và `scripts/build_pptx_mini.py`, OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript — bản Python `src/*.py` maintenance/frozen); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem [`README.md`](README.md).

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
│         PROCESSING LAYER (Agent Skill v6.0.1 / .edu.vn Gem v4.5.1)      │
├─────────────────────────────────────────────────────────────────────────┤
│  FAST TRACK 45p (<= 15 slides): Stage 1+2A (Pending=0) -> 1-shot export │
│  FULL PIPELINE  (>  15 slides): Stage 1 -> 2A -> 2B -> 3/3.5 -> 4A/4B   │
│                                                                          │
│  Canonical Skill (v6.0.1): skills/lecture-slide-architect/              │
│    (SKILL.md + references/01..04b + assets/slide-schema.json            │
│     + scripts/build_pptx_mini.py [Plugin ZIP / Free Projects])          │
│  Compat Track .edu.vn (v4.5.1): GEM_LECTURE_PACKAGE_V4_OPTIMIZED/       │
│    (01_MASTER_SPEC, 02_PROMPTS, 04_SLIDE_DESIGN_AND_GEM_KB, 03_BANANA)  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               VALIDATION & PLATFORM-ADAPTIVE OUTPUT LAYER               │
├─────────────────────────────────────────────────────────────────────────┤
│  [Automated Linter] →  scripts/lint-gem-output.mjs                      │
│                        (13 automated checks, defaultStyle, 45|90m)      │
│  [TypeScript CLI]   →  json2slides (src/cli.ts)                         │
│                        ├── convert --format pptx|html|both              │
│                        │    ├── .pptx (native addTable + pure-TS SVG)   │
│                        │    └── .html (zero-CDN CSP-hardened 16:9)      │
│                        └── export --target ppt-master (loose handoff)   │
│  [Web Zero-CLI]     →  ChatGPT Code Interpreter (build_pptx_mini.py,    │
│                        strict SHA-256 CSP), ChatGPT Slides, Gemini      │
│                        2-step Canvas / 1-step HTML, Claude Web          │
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
    │ OUTLINE      │ ← Slide 01..FinalN (Fast Track 45p: Skeleton gon -> 1-shot;
    │ GENERATION   │   Full Stage 2B: 18 fields chuan):
    │              │   - coveredKUs, objective
    │              │   - bulletsOnSlide (4-6 bullets Core, 10-16 tu)
    │              │   - speakerNotes (80-120 tu van noi co chuyen y)
    │              │   - visual (VISUAL LOCK + compact visualSpec) & sources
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
    │ SLIM v6.0.1 UNIVERSAL JSON IR (src/schemas/slide-schema) │
    │ - Root: deckName, totalSlides, theme, colorPalette,      │
    │         defaultStyle { layout: { ratio: "16:9",          │
    │           marginPx: 30, signatureOverlay: {enabled:false}│
    │         }, typographyPt, colorPalette }                  │
    │         (aliases typography / aspectRatio accepted)      │
    │ - Slides[]: omit repeated per-slide style & optional     │
    │             notesElaboration (~28% token savings);       │
    │             per-slide style remains valid override       │
    └──────────────────────────┬───────────────────────────────┘
                               │
         ┌─────────────────────┼───────────────────────────────┐
         ▼                     ▼                               ▼
  ┌────────────────┐    ┌─────────────────────┐        ┌───────────────────┐
  │ Coding Agents  │    │ ChatGPT Web Sandbox │        │ Gemini / Claude / │
  │ json2slides TS │    │ Code Interpreter    │        │ Legacy Compat     │
  ├────────────────┤    ├─────────────────────┤        ├───────────────────┤
  │ convert        │    │ build_pptx_mini.py  │        │ Gemini 2-step:    │
  │ --format both  │    │ (scripts/ Plugin;   │        │  Skill -> Canvas  │
  │ -> .pptx       │    │  /mnt/data/ Free)   │        │  (Slides/PDF/PPTX)│
  │  (native table │    │ -> deck.json        │        │ Gemini 1-step:    │
  │  + pure-TS SVG)│    │ -> deck.pptx        │        │  HTML 0-CDN       │
  │ -> .html 0-CDN │    │ -> slides.html      │        │ Claude Web:       │
  │ export         │    │  (SHA-256 CSP)      │        │  pptx / Artifacts │
  │ --target       │    │ Opt-in:             │        │ Legacy: 3.5 / 4B  │
  │ ppt-master     │    │  ChatGPT Slides     │        │                   │
  └────────────────┘    └─────────────────────┘        └───────────────────┘
```

## 3. Component Relationships

### 3.1 Spec & Packaging Dependencies (Canonical Skill v6.0.1 & `.edu.vn` Compat v4.5.1)

```
Canonical Skill v6.0.1 (skills/lecture-slide-architect/):
  SKILL.md (Router + Fast Track 45p + Platform-Adaptive Delivery + 12 Gates / 13 Linter Checks)
    ├── references/01-stage1-analysis-and-sizing.md
    ├── references/02-stage2-pedagogy-and-outline.md
    ├── references/03-stage3-design-and-visual-prompts.md
    ├── references/04a-stage4a-json-pptx.md
    ├── references/04b-stage4b-banana-google-slides.md
    ├── assets/slide-schema.json                (SHA-256 synced with src/schemas/slide-schema.json)
    └── scripts/build_pptx_mini.py              (Plugin ZIP: scripts/; Free Projects: /mnt/data/; excluded from Gemini ZIP)

Portable Skills-Only Plugin & Dual-ZIP Packager (v6.0.1):
  plugin.json (agent-plugins.org 1.0; OpenAI "Education & Research", shortDescription <= 30 chars)
  .agents/plugins/marketplace.json  |  .claude-plugin/plugin.json
  assets/icon.png  |  assets/logo.png
  scripts/pack-skill.mjs (npm run pack:skill)
    ├── dist/releases/lecture-slide-architect-v6.0.1.zip                (Gemini App Skills)
    └── dist/releases/chatgpt-plugin-lecture-slide-architect-v6.0.1.zip (ChatGPT Web Plugin)

Compat Track .edu.vn v4.5.1 (GEM_LECTURE_PACKAGE_V4_OPTIMIZED/):
  01_MASTER_SPEC.md (SSOT — upload FIRST; active visualSpec for 9 structured kinds; 13 checks)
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
  │   tree                → MermaidGenerator (mmdc CLI -> SVG) + native pure-TS vector SVG from visualSpec / Inline HTML blocks
  ├── circuit             → CircuitGenerator (Schemdraw Python -> SVG) + built-in SVG template
  ├── list                → HTMLGenerator (Puppeteer PNG) + native pure-TS vector SVG / Inline HTML list
  ├── image               → ImageGenerator (SVG)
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
Slim Universal JSON (root defaultStyle + theme + slides[])
  │
  ├──► SlideBuilder (src/slides/builder.ts, PptxGenJS LAYOUT_WIDE 16:9)
  │     ├── Inherits defaultStyle (colorPalette, typographyPt, layout.ratio, marginPx=30) with per-slide overrides
  │     ├── Renders table & comparison directly via native slide.addTable() (editable in PowerPoint)
  │     ├── Renders definitionBox / rememberBox callout cards, sources footer, and speakerNotes
  │     └── Embeds Mermaid/Schemdraw/HTML visuals or native pure-TS vector SVGs (even without mmdc/Puppeteer) with real altText
  │
  └──► HtmlSlideBuilder (src/slides/html-builder.ts, zero-CDN offline 16:9)
        ├── Enforces strict CSP (`default-src 'none'` + zero external network resources)
        ├── Escapes all slide strings before DOM injection (no unsanitized HTML)
        ├── Renders native <table>, diagrams/flows, callouts, sources footer & Presenter Notes drawer
        └── Lecture-hall shortcuts: ←/→/Space, N (notes), F (fullscreen), B (blackout), R (reveal quiz answer)
```

### 4.2 Loose Handoff to `hugohe3/ppt-master` (`json2slides export --target ppt-master`)

- **Design principle:** Zero vendoring — `GEM_OUTLINE_JSON` does NOT bundle or require installing `hugohe3/ppt-master`.
- `src/slides/ppt-master-exporter.ts` compiles a validated Stage 4A JSON deck (preserving Coverage Gate KU trace, visual lock specs, typography/color tokens, sources, and oral `speakerNotes`) into a self-contained Markdown handoff specification (`*-ppt-master-handoff.md`) ready for external `ppt-master` workflows.

### 4.3 ChatGPT Code Interpreter Zero-Internet Builder (`scripts/build_pptx_mini.py`)

- Shipped exclusively inside `chatgpt-plugin-lecture-slide-architect-v6.0.1.zip` (at `scripts/build_pptx_mini.py`, excluded from Gemini Skill ZIP); on **ChatGPT Free Projects** (flat file upload), the uploaded file resides at `/mnt/data/build_pptx_mini.py`.
- Runs offline inside ChatGPT's Python sandbox (`python3 scripts/build_pptx_mini.py /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html` or `python3 /mnt/data/build_pptx_mini.py ...`) to emit 3 directly downloadable files: `deck.json`, `deck.pptx` (native `add_table` + Vietnamese speaker notes), and `slides.html` (zero-CDN offline HTML with **strict SHA-256 CSP `default-src 'none'`**).

### 4.4 Visual Data Flow (`visualSpec` vs `renderDescription` vs `mermaidExport`)

```
Universal JSON slide.visual
├── visual.visualSpec        ──► Active required IR (Check #3) for native addTable, pure-TS vector SVG, MermaidGenerator, HTMLGenerator & HtmlSlideBuilder
├── visual.mermaidExport     ──► Deterministic Mermaid source code for mmdc CLI (also satisfies Check #3)
├── visual.renderDescription ──► Natural-language prompt for Gemini Canvas / ChatGPT Slides / Legacy Nano Banana
└── visual.description       ──► Concise fallback description & metadata
```

| Field | Purpose | Primary Consumer |
|-------|---------|------------------|
| `visualSpec` | Active required structured data (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`) | `json2slides` (native `addTable`, pure-TS vector SVG, `HtmlSlideBuilder`, `MermaidGenerator`), `build_pptx_mini.py`, Linter Check #3 |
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

### 6.2 Automated GEM Linter & CLI Validation (v6.0.1 / v4.5.1 — 13 Automated Checks)

```
┌─────────────────────────────────────────────────────────────────┐
│  scripts/lint-gem-output.mjs (Node 22 ESM, zero-dependency)      │
│  13 Automated Checks + assets/slide-schema.json (v6.0.1 slim IR) │
├─────────────────────────────────────────────────────────────────┤
│  ├── Schema, Visuals & Required Metadata (Checks 1-8)            │
│  │    └── #1 slideTypes (25), #2 visualKinds (11, no icon),      │
│  │        #3 structured visualSpec / mermaidExport (9 kinds),    │
│  │        #4 visualRatio (>=40%), #5 checkPrevOrder (Essay->MCQ),│
│  │        #6 sources, #7 altText, #8 safeMargin (30px)           │
│  └── Density, Pedagogy & Session Cap (Checks 9-13)               │
│       └── #9 bulletCount (4-6 Core; 0-6 L1), #10 bulletWords     │
│           (<=20w), #11 speakerNotes (>=60w; 80-120w target),     │
│           #12 coveredKUs                                         │
│       └── #13 sessionSlideCap (--session-minutes 45|90):         │
│           - 45p default: target <=15, hard cap <= 18             │
│           - 90p opt-in:  target <=30, hard cap <= 35             │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Exit 0: PASS | Exit 1: FAIL (strict errors)                     │
└─────────────────────────────────────────────────────────────────┘
```

Usage:
```bash
# Lint 13 automated checks cho Stage 4A JSON (slim defaultStyle hoac batch) hoac Stage 3 Markdown
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict --session-minutes 45
node scripts/lint-gem-output.mjs output_90m.json --session-minutes 90 --strict --json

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
| Visual sai / rong | Thieu `visualSpec` / khong khop sach | `EXPAND VISUAL SPEC for Slide X` |
| Tran chu | > 6 bullets (layout 60/40) | `REGENERATE SLIDE X` (rut gon 10-16 tu/bullet hoac tach slide) |
| Font nho | < 22pt bullets | Rut gon text, khong giam font |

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

### 8.1 Distribution Channels (v6.0.1 & `.edu.vn` v4.5.1)

```text
1. Gemini App Skills (@gmail.com, v6.0.1):
   - Upload dist/releases/lecture-slide-architect-v6.0.1.zip (SKILL.md at root; no Python scripts) tai Customize -> Skills
   - 2 zero-CLI output routes: (a) 2-step Skill -> fresh Gemini Canvas (free Google Slides/PDF/.pptx), (b) 1-step offline HTML 0-CDN
2. ChatGPT Web Plugin & Projects (v6.0.1):
   - ChatGPT Web Plugin (Admin / Developer Portal / @plugin-creator):
     Upload dist/releases/chatgpt-plugin-lecture-slide-architect-v6.0.1.zip
     (plugin.json + assets/ + skills/lecture-slide-architect/ + scripts/build_pptx_mini.py;
     OpenAI category "Education & Research", shortDescription <= 30 chars)
   - Default Code Interpreter runs scripts/build_pptx_mini.py (or /mnt/data/build_pptx_mini.py in Free Projects)
     -> downloadable deck.json + deck.pptx + slides.html (strict SHA-256 CSP default-src 'none'); opt-in ChatGPT Slides
   - ChatGPT Projects (Free / no-plugin fallback): SKILL.md + 4-5 files under Free 5-file cap
3. Gemini Workspace Education (.edu.vn — Compat v4.5.1 den >= 01/06/2027):
   - Upload 4 Knowledge files tu GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ theo dung thu tu:
     01_MASTER_SPEC.md -> 02_PROMPTS.md -> 04_SLIDE_DESIGN_AND_GEM_KB.md -> 03_BANANA_MAPPING.md
   - Ho tro meo 2 buoc Gem -> Canvas xuat Google Slides/PDF/.pptx mien phi
4. Coding Agents & QA Automation:
   - Cai Portable Skills-Only Plugin (plugin.json / .agents/plugins/marketplace.json / .claude-plugin/plugin.json)
   - Dong goi dong thoi 2 ZIP v6.0.1 qua `npm run pack:skill` (scripts/pack-skill.mjs)
   - Kiem thu 13 automated checks bang scripts/lint-gem-output.mjs --session-minutes 45|90, evals/golden/ & .github/workflows/ci.yml
```

### 8.2 Output Channels

| Channel | Format | Tool |
|---------|--------|------|
| PowerPoint | `.pptx` (native `addTable` + pure-TS vector SVG) | `json2slides convert --format pptx\|both` (`src/slides/builder.ts`) hoặc ChatGPT `build_pptx_mini.py` |
| Offline Browser Deck | `.html` (zero-CDN, strict CSP `default-src 'none'`) | `json2slides convert --format html\|both` (`src/slides/html-builder.ts`), Gemini 1-step HTML, ChatGPT `build_pptx_mini.py` (SHA-256 CSP) |
| Loose Ecosystem Handoff | `.md` spec | `json2slides export --target ppt-master` (`src/slides/ppt-master-exporter.ts`) |
| Google Slides / Cloud | Canvas Markdown / Stage 3.5 / Legacy 4B | Gemini 2-step Canvas, ChatGPT Slides, Claude Web, Stage 3.5 `EDU_DS_V1_MINI` |
| Release ZIPs | Dual deterministic ZIPs | `scripts/pack-skill.mjs` (`lecture-slide-architect-v6.0.1.zip` + `chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`) |
| QA / CI | GitHub Actions + JSON / Markdown report | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) + `scripts/lint-gem-output.mjs` (13 automated checks, `--session-minutes 45\|90`) |

---

*Document updated: 2026-12-05 | Synced with Canonical Skill v6.0.1 & `.edu.vn` Compat Package v4.5.1*

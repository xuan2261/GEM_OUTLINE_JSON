# GEM_OUTLINE_JSON - System Architecture

> **SSOT:** Canonical Agent Skill **v5.1.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (2 gói ZIP phát hành qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs): `lecture-slide-architect-v5.1.1.zip` cho Gemini App Skills & `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` cho ChatGPT Web Plugin với `plugin.json` + `assets/icon.png` + `assets/logo.png`, OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars); nhánh tương thích `.edu.vn` **v4.4.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript — bản Python maintenance/frozen). Xem [`README.md`](README.md).

## 1. Tong Quan Kien Truc

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         INPUT LAYER                                  │
├─────────────────────────────────────────────────────────────────────┤
│  [PDF/DOCX/MD/TXT]  →  Tai lieu nguon (giao trinh, bai giang)       │
│  [User Config]      →  TotalSlides, DetailLevel, SubjectType,       │
│                        PeriodsPerSession (1 = 45p mac dinh; 2 = 90p)│
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│           PROCESSING LAYER (Agent Skill v5.1.1 / Gem v4.4.1)         │
├─────────────────────────────────────────────────────────────────────┤
│  STAGE 1 → STAGE 2A (Coverage Gate) → STAGE 2B → STAGE 3/3.5 → 4A/4B│
│                                                                      │
│  Canonical Skill (v5.1.1): skills/lecture-slide-architect/           │
│    (SKILL.md + references/01..04b + assets/slide-schema.json)        │
│  Compat Track .edu.vn (v4.4.1): GEM_LECTURE_PACKAGE_V4_OPTIMIZED/    │
│    (01_MASTER_SPEC, 02_PROMPTS, 04_SLIDE_DESIGN_AND_GEM_KB, 03_BANANA)│
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                 VALIDATION & OUTPUT LAYER                            │
├─────────────────────────────────────────────────────────────────────┤
│  [Automated Linter] →  scripts/lint-gem-output.mjs                   │
│                        (12 quality gates, --session-minutes 45|90)   │
│  [Universal JSON]   →  json2slides (TS CLI: merge/validate/convert)  │
│  [Banana-ready]     →  Simplified cho Nano Banana / Google Slides    │
└─────────────────────────────────────────────────────────────────────┘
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

### 2.2 Stage 2: Outline Generation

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
    │ OUTLINE      │ ← Slide 01..FinalN (18 fields chuan)
    │ GENERATION   │ ← Moi slide:
    │              │   - coveredKUs, objective
    │              │   - bulletsOnSlide (4-6 bullets, 10-16 tu)
    │              │   - notesElaboration (20-35 tu/bullet)
    │              │   - speakerNotes (80-120 tu van noi)
    │              │   - visual (VISUAL LOCK) & sources
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ COVERAGE     │ ← Kiem tra: Pending = 0?
    │ GATE         │ ← Neu Pending > 0: tu sua outline
    │              │ ← Chi PASS khi Pending = 0
    └──────────────┘

OUTPUT: Full Outline (Markdown), Coverage Matrix (Pending=0)
```

### 2.3 Stage 3 / 3.5 & Stage 4A / 4B: Visual Prompts & JSON Output

```
INPUT: Stage 2B Outline (Coverage Gate PASSED)
           │
           ▼
    ┌──────────────────────────────────────────────────┐
    │ PHASE 3.1: EXTRACTION & VALIDATION               │
    │ - Extract 18 canonical fields from Stage 2B      │
    │ - Validate 25 slide types & 11 visual kinds      │
    └──────┬───────────────────────────────────────────┘
           │
           ▼
    ┌──────────────────────────────────────────────────┐
    │ PHASE 3.2: DESIGN SYSTEM INJECTION               │
    │ - Color palette (Education/Learning + Okabe-Ito) │
    │ - Typography (H1 40-46pt ... Bullets >=22-24pt)  │
    │ - Layout (16:9, Safe Margin 30px all 4 sides)    │
    │ - Accessibility (WCAG AA >=4.5:1, altText)       │
    └──────┬───────────────────────────────────────────┘
           │
           ├─────────────────────────────┬──────────────────────────┐
           ▼                             ▼                          ▼
    ┌──────────────┐             ┌───────────────┐          ┌──────────────┐
    │ STAGE 3/3.5  │             │ STAGE 4A      │          │ STAGE 4B     │
    │ Prompts      │             │ Universal JSON│          │ Banana-ready │
    │ (5-8/batch)  │             │ (3-5/batch)   │          │ (1 slide)    │
    │ MD / Prose   │             │ Full schema   │          │ 25 -> 4 types│
    └──────┬───────┘             └───────┬───────┘          └──────┬───────┘
           │                             │                         │
           ▼                             ▼                         ▼
    ┌──────────────┐             ┌───────────────┐          ┌──────────────┐
    │ Google Slides│             │ lint + CLI    │          │ Nano Banana  │
    │ AI / Review  │             │ json2slides   │          │ Google Slides│
    │              │             │ -> .pptx      │          └──────────────┘
    └──────────────┘             └───────────────┘
```

## 3. Component Relationships

### 3.1 Spec Dependencies (Canonical Skill v5.1.1 & `.edu.vn` Compat v4.4.1)

```
Canonical Skill v5.1.1 (skills/lecture-slide-architect/):
  SKILL.md (Router + 12 Quality Gates + Hard Constraints)
    ├── references/01-stage1-analysis-and-sizing.md
    ├── references/02-stage2-pedagogy-and-outline.md
    ├── references/03-stage3-design-and-visual-prompts.md
    ├── references/04a-stage4a-json-pptx.md
    ├── references/04b-stage4b-banana-google-slides.md
    └── assets/slide-schema.json

Portable Skills-Only Plugin & Dual-ZIP Packager (v5.1.1):
  plugin.json (agent-plugins.org 1.0; OpenAI "Education & Research", shortDescription <= 30 chars)
  .agents/plugins/marketplace.json  |  .claude-plugin/plugin.json
  assets/icon.png  |  assets/logo.png
  scripts/pack-skill.mjs (npm run pack:skill)
    ├── dist/releases/lecture-slide-architect-v5.1.1.zip                (Gemini App Skills)
    └── dist/releases/chatgpt-plugin-lecture-slide-architect-v5.1.1.zip (ChatGPT Web Plugin)

Compat Track .edu.vn v4.4.1 (GEM_LECTURE_PACKAGE_V4_OPTIMIZED/):
  01_MASTER_SPEC.md (SSOT — upload FIRST)
    ├── 02_PROMPTS.md                    (Stage 1 / 1.1 / 2A / 2B / 3 / 3.5 / 4A / 4B)
    ├── 04_SLIDE_DESIGN_AND_GEM_KB.md    (16:9 layout, EDU_DS_V1_MINI Stage 3.5, Gem KB)
    └── 03_BANANA_MAPPING.md             (Universal JSON → Banana-ready JSON)
```

### 3.2 Output Adapters Architecture (Phase 02)

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SUPPORT/adapters/                                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    BaseAdapter                               │    │
│  │  - validateInput()    - getColorHex()                       │    │
│  │  - getLayoutPreset()  - formatBullets()                     │    │
│  │  - buildSpeakerNotes() - processVisual()                    │    │
│  │  - resolveLibraryRef() ─────────────────────┐               │    │
│  └─────────────────────┬───────────────────────┼───────────────┘    │
│                        │                       │                     │
│           ┌────────────┴────────────┐          │                    │
│           ▼                         ▼          ▼                    │
│  ┌─────────────────┐       ┌─────────────────┐ ┌──────────────────┐ │
│  │ BananaAdapter   │       │ PptxGenJSAdapter│ │VisualLibrary     │ │
│  │                 │       │                 │ │  resolver.js     │ │
│  │ convert()       │       │ convert()       │ │  index.json      │ │
│  │ mapSlideType()  │       │ addSlide()      │ │  circuits/*.svg  │ │
│  │ buildViz()      │       │ addVisual()     │ │  flowcharts/*.svg│ │
│  └────────┬────────┘       └────────┬────────┘ │  diagrams/*.svg  │ │
│           │                         │          │  tables/*.json   │ │
│           ▼                         ▼          └──────────────────┘ │
│    Banana-ready JSON         .pptx file                             │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                   adapter-cli.js                             │    │
│  │  node adapter-cli.js input.json --target <banana|pptx>      │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                layout-presets.json                           │    │
│  │  Position/size presets cho 25+ slide types                   │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.3 Visual Library Architecture (Phase 03)

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SUPPORT/visual-library/                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    index.json                                │    │
│  │  - version: 1.0.0                                           │    │
│  │  - totalItems: 16                                           │    │
│  │  - categories: circuits, flowcharts, diagrams, tables       │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                          │                                           │
│                          ▼                                           │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    resolver.js                               │    │
│  │  - resolve(libraryRef)     → metadata lookup                │    │
│  │  - getContent(libraryRef)  → file content + caching         │    │
│  │  - search(keyword)         → keyword-based search           │    │
│  │  - listCategory(cat)       → list items in category         │    │
│  │  - validate(libraryRef)    → check ref validity             │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                          │                                           │
│     ┌────────────────────┼────────────────────┐                     │
│     ▼                    ▼                    ▼                     │
│  ┌────────────┐    ┌────────────┐    ┌────────────┐                 │
│  │ circuits/  │    │ flowcharts/│    │ diagrams/  │                 │
│  │ *.svg (4)  │    │ *.svg (4)  │    │ *.svg (4)  │                 │
│  │            │    │            │    │            │                 │
│  │ RC_lowpass │    │ software_  │    │ cpu_arch   │                 │
│  │ RC_highpass│    │ lifecycle  │    │ memory_    │                 │
│  │ RLC_series │    │ agile_scrum│    │ hierarchy  │                 │
│  │ opamp_inv  │    │ decision_  │    │ osi_model  │                 │
│  │            │    │ tree       │    │ client_    │                 │
│  │            │    │ data_pipe  │    │ server     │                 │
│  └────────────┘    └────────────┘    └────────────┘                 │
│                          │                                           │
│                          ▼                                           │
│                    ┌────────────┐                                    │
│                    │ tables/    │                                    │
│                    │ *.json (4) │                                    │
│                    │            │                                    │
│                    │ comparison │                                    │
│                    │ _2col/_3col│                                    │
│                    │ feature_   │                                    │
│                    │ matrix     │                                    │
│                    │ pros_cons  │                                    │
│                    └────────────┘                                    │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘

Library Reference Format: LIBRARY:{category}/{item_id}
Example: LIBRARY:circuits/RC_lowpass → circuits/RC_lowpass.svg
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
              │ (with KU refs)  │
              └────────┬────────┘
                       │
         ┌─────────────┼─────────────┐
         ▼             ▼             ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ Universal   │ │ Banana-     │ │  Metadata   │
│ JSON        │ │ ready JSON  │ │  + Quality  │
└─────────────┘ └─────────────┘ └─────────────┘
```

## 4. Integration Points

### 4.1 PptxGenJS Integration (via Adapter)

```
┌─────────────────────────────────────────┐
│           Universal JSON                 │
├─────────────────────────────────────────┤
│ slideNumber, title, type                │
│ bulletsOnSlide[], style.colorPalette    │
│ style.typographyPt, style.layout        │
│ visual.visualSpec (table/diagram)       │
└────────────────┬────────────────────────┘
                 │
                 ▼ via adapters/pptxgenjs-adapter.js
┌─────────────────────────────────────────┐
│         PptxGenJSAdapter                 │
├─────────────────────────────────────────┤
│ validateInput() → defineMaster()        │
│ addSlide() → addVisual() → addTable()   │
│ addSpeakerNotes() → write()             │
└────────────────┬────────────────────────┘
                 │
                 ▼ uses layout-presets.json
┌─────────────────────────────────────────┐
│           PptxGenJS API                  │
├─────────────────────────────────────────┤
│ pptx.addSlide()                         │
│ slide.addText()                         │
│ slide.addTable()                        │
│ slide.addShape()                        │
│ pptx.writeFile()                        │
└─────────────────────────────────────────┘
                 │
                 ▼
         ┌───────────────┐
         │   .pptx file  │
         └───────────────┘
```

### 4.2 Nano Banana Integration (via Adapter)

```
┌─────────────────────────────────────────┐
│           Universal JSON                 │
├─────────────────────────────────────────┤
│ slideNumber, title, type                │
│ bulletsOnSlide[], visual, sources       │
└────────────────┬────────────────────────┘
                 │
                 ▼ via adapters/banana-adapter.js
┌─────────────────────────────────────────┐
│          BananaAdapter                   │
├─────────────────────────────────────────┤
│ mapSlideType() → buildVisualization()   │
│ buildVisualDescription() (VISUAL LOCK)  │
│ mapTheme() → buildSpeakerNotes()        │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│         Banana-ready JSON                │
├─────────────────────────────────────────┤
│ slideNumber, type, title                │
│ mainPoints[] (from bulletsOnSlide)      │
│ visualization.type                      │
│ visualization.description (VISUAL LOCK) │
│   - WHAT: mo ta                         │
│   - SOURCE: sourceAnchor                │
│   - MODE: reproduce|reconstruct|concept │
│   - LOCK: include/exclude               │
│   - SPEC: nodes/edges or columns/rows   │
│   - ALT: altText                        │
│ speakerNotes, sources[], colors         │
└────────────────┬────────────────────────┘
                 │
                 ▼ paste into add-on
┌─────────────────────────────────────────┐
│         Nano Banana Add-on               │
├─────────────────────────────────────────┤
│ Parse JSON                              │
│ Create slides                           │
│ Apply styling                           │
│ Generate visuals                        │
└─────────────────────────────────────────┘
                 │
                 ▼
         ┌───────────────┐
         │ Google Slides │
         └───────────────┘
```

## 4.3 Visual Generation Data Flow

```
Universal JSON
├── visual.description ──────────────────────┐
├── visual.renderDescription (preferred) ────┼──> Nano Banana ──> Static Image
├── visual.visualSpec ────> Documentation    │
└── visual.mermaidExport ────> mmdc CLI ─────┴──> PNG/SVG
```

**Field Priority:**
1. If `renderDescription` exists → use for Nano Banana (optimized for AI image gen)
2. If `mermaidExport` exists + pipeline → use for precise rendering via mmdc CLI
3. Fallback to constructed description from visualSpec

**Important:** `visualSpec` (nodes/edges JSON) is **documentation-only**. Nano Banana reads natural language from `description` or `renderDescription`, not the structured JSON.

| Field | Purpose | Consumer |
|-------|---------|----------|
| `description` | Brief visual description | AI, humans |
| `renderDescription` | Optimized for AI image gen | Nano Banana |
| `visualSpec` | Structured documentation | Humans, future tools |
| `mermaidExport` | Deterministic diagram code | mmdc CLI |

**Reference:** See [`03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) and [`01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) (§11 Visual Spec).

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
│  │ - concept           │  ← 8-11 slides (~3.0 phut/slide)        │
│  │ - diagram/table     │                                         │
│  │ - mechanism         │                                         │
│  │ - example           │                                         │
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
│ BLOCK JSON      │   │ PASS            │
│ Fix Outline     │   │ Proceed to JSON │
│ Add/Merge slides│   └─────────────────┘
└─────────────────┘
```

### 6.2 Quality Checklist Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                      VALIDATION PIPELINE                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. Coverage Gate ──────────────▶ Pending = 0?                   │
│  2. Session Sizing (45p/90p) ───▶ 10-15 (Cap <=18) / 20-30 (<=35)│
│  3. Check-Previous Order ───────▶ Essay TRUOC -> MCQ SAU?        │
│  4. Visual Ratio ───────────────▶ >= 40% academic visuals?       │
│  5. Bullet Count & Length ──────▶ 4-6 (<=6), 10-16 tu on-slide?  │
│  6. Oral Speaker Notes ─────────▶ 80-120 tu van noi?             │
│  7. Font Size & Contrast ───────▶ Body >= 26pt, WCAG AA >= 4.5:1?│
│  8. Safe Margin ────────────────▶ marginPx: 30 bon canh?         │
│  9. Alt Text & Sources ─────────▶ Khong rong tren moi slide?     │
│ 10. Glossary Lock ──────────────▶ Thuat ngu nhat quan?           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼ All PASS?
┌─────────────────┐
│ Export Ready    │
└─────────────────┘
```

### 6.3 Automated GEM Linter & CLI Validation (v5.1.1 / v4.4.1 — 12 Quality Gates)

```
┌─────────────────────────────────────────────────────────────────┐
│  scripts/lint-gem-output.mjs (Node 22 ESM, zero-dependency)      │
│  12 Quality Gates + assets/slide-schema.json                     │
├─────────────────────────────────────────────────────────────────┤
│  ├── Schema, Enums & Required Metadata (Gates 1-7)               │
│  │    └── slideTypes (25), visualKinds (11, no icon),            │
│  │        visualRatio (>=40%), checkPrevOrder (Essay->MCQ),      │
│  │        sources, altText, safeMargin (marginPx: 30)            │
│  └── Density, Pedagogy & Session Cap (Gates 8-12)                │
│       └── bulletCount (4-6; <=3 L1), bulletWords (<=20w),        │
│           speakerNotes (>=60w; 80-120w target), coveredKUs       │
│       └── sessionSlideCap (--session-minutes 45|90):             │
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
# Lint 12 quality gates cho Stage 4A JSON hoac Stage 3 Markdown (mac dinh --session-minutes 45)
node scripts/lint-gem-output.mjs output.json --strict
node scripts/lint-gem-output.mjs output.json --session-minutes 45 --strict --json
node scripts/lint-gem-output.mjs output_90m.json --session-minutes 90 --strict --json

# Schema + quality gate qua TypeScript CLI json2slides
node dist/cli.js validate output.json --strict -v
```

## 7. Error Handling

### 7.1 Common Issues & Solutions

| Issue | Detection | Resolution |
|-------|-----------|------------|
| Output cut | JSON khong day du | Chia Stage, batch 3-5 slides (`CONTINUE`) |
| Pending > 0 | Coverage Matrix | `FIX COVERAGE GAP` (them/gop slides) |
| Vuot Hard Cap | >18 slides/45p (hoac >35/90p) | Rut gon/chia buoi hoac dung `--session-minutes 90` neu la buoi ghep |
| Visual sai | Khong giong giao trinh | `EXPAND VISUAL SPEC for Slide X` |
| Tran chu | > 6 bullets (layout 60/40) | `REGENERATE SLIDE X` (Bullet Two-tier hoac split) |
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
         ┌───────────────────────┼───────────────────────┐
         ▼                       ▼                       ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ REGENERATE      │     │ EXPAND VISUAL   │     │ CONSISTENCY     │
│ SLIDE X         │     │ SPEC for X      │     │ CHECK           │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## 8. Deployment Considerations

### 8.1 Distribution Channels (v5.1.1 & `.edu.vn` v4.4.1)

```text
1. Gemini App Skills (@gmail.com, v5.1.1):
   - Upload dist/releases/lecture-slide-architect-v5.1.1.zip (SKILL.md at root) tai Customize -> Skills
2. ChatGPT Web Plugin & Projects (v5.1.1):
   - ChatGPT Web Plugin (Admin / Developer Portal / @plugin-creator):
     Upload dist/releases/chatgpt-plugin-lecture-slide-architect-v5.1.1.zip
     (plugin.json + assets/icon.png + assets/logo.png + skills/lecture-slide-architect/ at root;
     OpenAI category "Education & Research", shortDescription <= 30 chars)
   - ChatGPT Projects (Free / no-plugin fallback):
     Dan skills/lecture-slide-architect/SKILL.md + upload 4 file references/ (01, 02, 03 + 04a hoac 04b)
3. Gemini Workspace Education (.edu.vn — Compat v4.4.1 den >= 01/06/2027):
   - Upload 4 Knowledge files tu GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ theo dung thu tu:
     01_MASTER_SPEC.md -> 02_PROMPTS.md -> 04_SLIDE_DESIGN_AND_GEM_KB.md -> 03_BANANA_MAPPING.md
4. Coding Agents & QA Automation:
   - Cai Portable Skills-Only Plugin (plugin.json / .agents/plugins/marketplace.json / .claude-plugin/plugin.json)
   - Dong goi dong thoi 2 ZIP v5.1.1 qua `npm run pack:skill` (scripts/pack-skill.mjs)
   - Kiem thu 12 quality gates bang scripts/lint-gem-output.mjs --session-minutes 45|90 va evals/golden/
```

### 8.2 Output Channels

| Channel | Format | Tool |
|---------|--------|------|
| PowerPoint | `.pptx` | `json2slides` TypeScript CLI (`src/cli.ts`, PptxGenJS) |
| Google Slides | Banana JSON / Stage 3.5 | Nano Banana / Google Slides AI |
| Release ZIPs | Dual deterministic ZIPs | `scripts/pack-skill.mjs` (`lecture-slide-architect-v5.1.1.zip` + `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`) |
| QA / CI | JSON / Markdown report | `scripts/lint-gem-output.mjs` (12 quality gates, `--session-minutes 45\|90`) |

---

*Document updated: 2026-12-05 | Synced with Canonical Skill v5.1.1 & `.edu.vn` Compat Package v4.4.1*

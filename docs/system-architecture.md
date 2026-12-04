# GEM_OUTLINE_JSON - System Architecture

> **SSOT:** Spec chuẩn v4.3.0 tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript — bản Python maintenance/frozen). Xem [`README.md`](README.md).

## 1. Tong Quan Kien Truc

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         INPUT LAYER                                  │
├─────────────────────────────────────────────────────────────────────┤
│  [PDF/DOCX/MD/TXT]  →  Tai lieu nguon (giao trinh, bai giang)       │
│  [User Config]      →  TotalSlides, DetailLevel, SubjectType        │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      PROCESSING LAYER (Gemini Gem)                   │
├─────────────────────────────────────────────────────────────────────┤
│  STAGE 1 → STAGE 2A (Coverage Gate) → STAGE 2B → STAGE 3/3.5 → 4A/4B│
│                                                                      │
│  Knowledge Base (v4.3.0): GEM_LECTURE_PACKAGE_V4_OPTIMIZED/          │
│  (01_MASTER_SPEC, 02_PROMPTS, 04_SLIDE_DESIGN_AND_GEM_KB, 03_BANANA) │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                 VALIDATION & OUTPUT LAYER                            │
├─────────────────────────────────────────────────────────────────────┤
│  [Automated Linter] →  scripts/lint-gem-output.mjs (MD & JSON)      │
│  [Universal JSON]   →  json2slides (TS CLI: merge/validate/convert) │
│  [Banana-ready]     →  Simplified cho Nano Banana / Google Slides   │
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
    │ SLIDE SIZING │ ← Tinh FinalN dua tren:
    │              │   - KU-based sizing
    │              │   - Time-based sizing (neu co)
    │              │   - Overhead (check_previous, purpose, conclusion)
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
    │ ALLOCATION   │ ← Theo Session Template (neu nhieu buoi)
    │              │ ← Dam bao overhead per session
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ OUTLINE      │ ← Slide 01..FinalN
    │ GENERATION   │ ← Moi slide:
    │              │   - coveredKUs, objective
    │              │   - bulletsOnSlide (10-16 tu)
    │              │   - notesElaboration (20-35 tu)
    │              │   - visual (VISUAL LOCK)
    │              │   - sources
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

### 2.3 Stage 3: Slide Generation Prompts (v5.1)

```
INPUT: Stage 2 Outline (Coverage Gate PASSED)
           │
           ▼
    ┌──────────────────────────────────────────────────┐
    │ PHASE 3.1: DATA EXTRACTION & VALIDATION          │
    │ - Extract 29 fields from Stage 2 outline         │
    │ - Validate completeness before prompt gen        │
    └──────┬───────────────────────────────────────────┘
           │
           ▼
    ┌──────────────────────────────────────────────────┐
    │ PHASE 3.2: DESIGN SYSTEM INJECTION               │
    │ - Color palette (inline hex values)              │
    │ - Typography (pt sizes per element)              │
    │ - Layout (positions, margins)                    │
    │ - Pacing (time allocation)                       │
    │ - Accessibility (contrast, alt-text)             │
    └──────┬───────────────────────────────────────────┘
           │
           ▼
    ┌──────────────────────────────────────────────────┐
    │ PHASE 3.3: PROMPT GENERATION                     │
    │ - Generate slide generation prompts              │
    │ - Self-contained (no external refs needed)       │
    └──────┬───────────────────────────────────────────┘
           │
           ├─────────────────────────────────┐
           ▼                                 ▼
    ┌──────────────┐                  ┌──────────────┐
    │ STAGE 3A     │                  │ STAGE 3B     │
    │ Universal    │                  │ Banana-ready │
    │ JSON (batch) │                  │ JSON (per)   │
    │              │                  │              │
    │ 3-5 slides   │                  │ 1 slide/lan  │
    │ Full schema  │                  │ Simplified   │
    └──────┬───────┘                  └──────┬───────┘
           │                                 │
           ▼                                 ▼
    ┌──────────────┐                  ┌──────────────┐
    │ PptxGenJS    │                  │ Nano Banana  │
    │ Integration  │                  │ Google Slides│
    └──────────────┘                  └──────────────┘
```

## 3. Component Relationships

### 3.1 Spec Dependencies (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/` v4.3.0)

```
01_MASTER_SPEC.md (SSOT — upload FIRST)
           │
           ├── 02_PROMPTS.md
           │         └── Stage 1 / 1.1 / 2A / 2B / 3 / 3.5 / 4A / 4B prompts
           │
           ├── 04_SLIDE_DESIGN_AND_GEM_KB.md
           │         └── Visual guidelines, EDU_DS_V1_MINI (Stage 3.5), Gem KB
           │
           └── 03_BANANA_MAPPING.md
                     └── Universal JSON → Banana-ready JSON mapping rules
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

### 5.1 Session Structure (90 phut)

```
┌─────────────────────────────────────────────────────────────────┐
│                         BUOI #N (90 phut)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────┐  10-15 phut                            │
│  │ CHECK PREVIOUS      │                                        │
│  │ - Essay (1-2 cau)   │  ← 1 slide (TRUOC MCQ)                 │
│  │ - MCQ (3-5 cau)     │  ← 1 slide (SAU Essay)                 │
│  └─────────────────────┘                                        │
│            │                                                     │
│            ▼                                                     │
│  ┌─────────────────────┐  3-5 phut                              │
│  │ PURPOSE/OUTCOMES    │                                        │
│  │ - 3-6 outcomes      │  ← 1 slide                            │
│  └─────────────────────┘                                        │
│            │                                                     │
│            ▼                                                     │
│  ┌─────────────────────┐  60-70 phut                            │
│  │ CORE CONTENT        │                                        │
│  │ - concept           │  ← N slides                           │
│  │ - diagram/table     │                                        │
│  │ - mechanism         │                                        │
│  │ - example           │                                        │
│  │ - quiz/checkpoint   │  ← >= 1 slide                         │
│  └─────────────────────┘                                        │
│            │                                                     │
│            ▼                                                     │
│  ┌─────────────────────┐  5-10 phut                             │
│  │ CONCLUSION GUIDANCE │                                        │
│  │ - Recap             │  ← 1-3 slides                         │
│  │ - Huong dan tu hoc  │                                        │
│  │ - Chuan bi bai sau  │                                        │
│  └─────────────────────┘                                        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 5.2 Multi-Session Flow

```
BUOI 1                    BUOI 2                    BUOI N
┌──────────┐             ┌──────────┐             ┌──────────┐
│ Title    │             │ Check    │             │ Check    │
│ Hook     │             │ Previous │◄────────────│ Previous │
│ Outcomes │             │ (Buoi 1) │             │ (Buoi N-1)│
├──────────┤             ├──────────┤             ├──────────┤
│ Purpose  │             │ Purpose  │             │ Purpose  │
├──────────┤             ├──────────┤             ├──────────┤
│          │             │          │             │          │
│ Core     │             │ Core     │             │ Core     │
│ Content  │             │ Content  │             │ Content  │
│          │             │          │             │          │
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
┌─────────────────────────────────────────┐
│           VALIDATION PIPELINE            │
├─────────────────────────────────────────┤
│                                          │
│  1. Coverage Gate ─────────────────────▶ Pending = 0?        │
│  2. Slide Structure ───────────────────▶ 1 idea/slide?       │
│  3. Visual Ratio ──────────────────────▶ >= 40% diagram?     │
│  4. Bullet Count ──────────────────────▶ <= 10/slide?        │
│  5. Bullet Length ─────────────────────▶ 10-16 tu on-slide?  │
│  6. Font Size ─────────────────────────▶ Body >= 26pt?       │
│  7. Contrast ──────────────────────────▶ WCAG AA >= 4.5:1?   │
│  8. Alt Text ──────────────────────────▶ All visuals?        │
│  9. Sources ───────────────────────────▶ All slides?         │
│ 10. Glossary ──────────────────────────▶ Terms consistent?   │
│                                          │
└─────────────────────────────────────────┘
         │
         ▼ All PASS?
┌─────────────────┐
│ Export Ready    │
└─────────────────┘
```

### 6.3 JSON Validation Tool (v4.0)

```
┌─────────────────────────────────────────┐
│         SUPPORT/validation/              │
├─────────────────────────────────────────┤
│                                          │
│  slide-schema-v4.json  ← JSON Schema    │
│         │                                │
│         ▼                                │
│  validate.js (AJV)                       │
│         │                                │
│         ├─── Schema Validation           │
│         │    └── Required fields         │
│         │    └── Enum values             │
│         │    └── Pattern matching        │
│         │                                │
│         └─── Semantic Validation         │
│              └── Coverage Gate           │
│              └── Slide count match       │
│              └── Sequential numbers      │
│              └── Session structure       │
│              └── Visual ratio            │
│                                          │
└─────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  Exit 0: PASS | Exit 1: FAIL | Exit 2: ERROR │
└─────────────────────────────────────────┘
```

Usage:
```bash
cd SUPPORT && npm install
node validation/validate.js output.json --verbose
node validation/validate.js output.json --strict --json
```

## 7. Error Handling

### 7.1 Common Issues & Solutions

| Issue | Detection | Resolution |
|-------|-----------|------------|
| Output cut | JSON khong day du | Chia Stage, batch 3-5 slides |
| Pending > 0 | Coverage Matrix | Them/gop slides |
| Visual sai | Khong giong giao trinh | EXPAND VISUAL SPEC |
| Tran chu | > 10 bullets | Bullet Two-tier hoac split |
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

### 8.1 Gemini Gem Setup (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/` v4.3.0)

```text
1. Tạo Gem mới trong Gemini / Google AI Studio
2. Upload 4 Knowledge files theo đúng thứ tự:
   - 01_MASTER_SPEC.md (bắt buộc — load FIRST)
   - 02_PROMPTS.md (bắt buộc)
   - 04_SLIDE_DESIGN_AND_GEM_KB.md (bắt buộc)
   - 03_BANANA_MAPPING.md (bắt buộc)
3. Chạy kiểm thử output bằng scripts/lint-gem-output.mjs và evals/golden/
```

### 8.2 Output Channels

| Channel | Format | Tool |
|---------|--------|------|
| PowerPoint | `.pptx` | `json2slides` TypeScript CLI (`src/cli.ts`, PptxGenJS) |
| Google Slides | Banana JSON / Stage 3.5 | Nano Banana / Google Slides AI |
| QA / CI | JSON / Markdown report | `scripts/lint-gem-output.mjs` |

---

*Document generated: 2026-01-10*

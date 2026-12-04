# GEM_OUTLINE_JSON Project Analysis Report
**Scout ID:** aea79bf | **Date:** 2026-01-10 00:48

---

## 1. Project Purpose

**GEM_OUTLINE_JSON** la he thong tao slide trinh chieu tu dong danh cho giang vien dai hoc. Du an cung cap:

- **Specification (Spec)** chi tiet de Gemini Gem/AI tao outline va JSON slide
- **Pipeline** chuyen doi: Tai lieu nguon -> Content Map -> Knowledge Units -> Outline -> JSON -> PowerPoint/Google Slides
- **Tich hop voi PptxGenJS** (thu vien JS tao file .pptx) va **Nano Banana** (Google Slides add-on)

**Muc tieu chinh:**
1. Phu tron kien thuc (Coverage) tu tai lieu nguon
2. Tao slide chuan giang duong: typography lon, visual-first, hoc thuat
3. Giam sai lech visual bang "VISUAL LOCK" constraints
4. Ho tro nhieu buoi hoc (session-based) voi cau truc co dinh

---

## 2. Core Components

### 2.1 UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md (788 LOC) - MAIN SPEC

File quan trong nhat, dinh nghia:

| Section | Noi dung |
|---------|----------|
| Role (0) | Slide Deck Designer and Instructional Architect |
| Scope (1) | Chi dung tai lieu nguon, tranh bia dat |
| Time Parsing (2) | Trich xuat so tiet/phut tu DOCX |
| Primary Goal (3) | Outline phu tron kien thuc (Coverage) |
| Slide Count (5) | Auto-sizing theo KU + Time + Pacing |
| Design System (6) | Color palette, typography, layout 16:9 |
| Pedagogy (7) | Hook + EDER framework |
| Glossary Lock (8) | Thuat ngu nhat quan |
| Session Template (9-11) | Cau truc theo buoi/cap tiet |
| Slide Types (12) | 25+ loai slide (title, concept, diagram, quiz...) |
| Visual Spec (13) | VISUAL LOCK: mode, sourceAnchor, constraints |
| Overlays (14) | Chu ky + so trang (default OFF) |
| Pipeline (15) | 7 buoc bat buoc |
| Output Format (17) | 7 phan output |

### 2.2 JSON Schema (Per-slide) - Trich

- slideNumber, title, type, session, coveredKUs
- bulletsOnSlide (10-16 tu), notesElaboration (20-35 tu)
- visual: mode, criticality, sourceAnchor, mustIncludeLabels, visualSpec
- style: colorPalette, typographyPt

### 2.3 Supporting Files

| File | Chuc nang |
|------|-----------|
| PROMPT_TEMPLATES_EDU_v3_6_2.md | Template prompt cho 3 Stage pipeline |
| UNIVERSAL_JSON_TO_BANANA_JSON.md | Mapping sang Banana-ready JSON |
| COLOR_PALETTES_v3_6_2.md | Bang mau co dinh (Education/Learning) |
| TROUBLESHOOTING.md | Xu ly loi: cat output, visual sai, tran chu |
| INTEGRATION_GUIDE.md | Workflow NotebookLM -> Gem -> Banana/Slides |

---

## 3. Architecture

### Pipeline Flow

1. [Tai lieu nguon] -> STAGE 1: Content Map + KU + Glossary + Coverage Draft + Sizing
2. STAGE 2: Outline Full (Coverage Gate: Pending=0)
3. STAGE 3A: Universal JSON (batch 3-5 slides)
4. STAGE 3B: Banana-ready JSON (per-slide)

### Output Targets
- PptxGenJS (.pptx)
- Nano Banana (Google Slides Add-on)
- Google Slides (Manual)

### Session Template (Moi buoi 90 phut)

- CHECK-PREVIOUS (10-15p): MCQ slide (3-5 cau) + Essay slide (1-2 cau)
- PURPOSE/OUTCOMES (3-5p): 3-6 learning outcomes
- CORE CONTENT (60-70p): Concept, Diagram/Table (>=40%), Example, Quiz (>=8%)
- CONCLUSION_GUIDANCE (5-10p): Recap + Huong dan tu hoc

---

## 4. Key Specifications

### 4.1 Slide Count Policy (Auto-sizing)

- KU-based: BaseSlidesKU = ceil(KU_count / KU_per_slide)
- Time-based: TotalSlidesTime theo minutesPerSlide (2.5-3.0 phut/slide)
- FinalN = max(KU-based, Time-based, User target) + overhead

### 4.2 Design System

| Element | Specification |
|---------|---------------|
| Layout | 16:9, safe margin >= 50px |
| H1 | 38-46pt Bold, Primary (#2E5266) |
| Bullets | 22-26pt, max 10/slide, 10-16 tu/bullet |
| Visual ratio | 70/30, >=40% diagram/table slides |
| Color palette | Primary #2E5266, Secondary #6E8898, Accent #9FB1BC |
| WCAG | AA minimum (>=4.5:1), AAA preferred |

### 4.3 VISUAL LOCK (v3.6.2 moi)

- mode: reproduce / reconstruct / conceptual
- sourceAnchor: ten file + hinh/bang + trang
- mustIncludeLabels: nhan bat buoc
- mustNotInclude: thanh phan cam
- visualSpec: cau truc nodes/edges hoac columns/rows

### 4.4 Bullet Two-Tier Mode

- On-slide: 10-16 tu/bullet (max 2 dong)
- Notes elaboration: 20-35 tu/bullet (hoc thuat, day du)

---

## 5. Version History

### CURRENT_v3_6_2 (Khuyen nghi)

- Full pipeline: Content Map -> KU -> Glossary -> Coverage Gate -> Outline -> JSON
- VISUAL LOCK moi: mode + sourceAnchor + constraints
- Overlays default OFF
- Session template voi CHECK-PREVIOUS (MCQ + Essay)
- Bullet two-tier mode

### LEGACY_v3 (Tham khao)

- Nhe hon, it rang buoc
- Khong co VISUAL LOCK chi tiet
- Khong co Coverage Gate bat buoc

### Changelog 2026-01-09

- Nang cap VISUAL schema: visual.mode + sourceAnchor + constraints
- Overlays default = OFF

---

## 6. Integration Points

### 6.1 PptxGenJS

File llms.txt (1265 LOC) va pptxgenjs-types.d.ts (1362 LOC) cung cap:
- Full API documentation (Text, Table, Shape, Image, Chart, Media)
- TypeScript type definitions
- Slide master templates
- 180+ shape types

### 6.2 Nano Banana (Google Slides Add-on)

UNIVERSAL_JSON_TO_BANANA_JSON.md dinh nghia mapping:
- visualization.description chua: WHAT + SOURCE + MODE + LOCK + SPEC + ALT

### 6.3 Workflow tich hop

1. NotebookLM -> tom tat/outline nhanh
2. Gemini Gem -> Stage 1/2/3 theo spec
3. Banana/Beautify -> dung slide
4. PptxGenJS -> xuat .pptx (optional)

---

## 7. Target Users

- Giang vien dai hoc (primary): tao slide bai giang chuan
- AI/LLM developers: tich hop spec vao Gemini Gem
- Presentation automation: pipeline tu dong tu tai lieu

---

## 8. File Structure Summary

```
GEM_OUTLINE_JSON/
├── llms.txt                          # PptxGenJS API docs (1265 LOC)
├── pptxgenjs-types.d.ts              # TypeScript definitions (1362 LOC)
├── ChatGPT-*.md                      # Conversation export (reference)
│
└── GEM_PRESENTATION_PACKAGE_UNIFIED/
    ├── START_HERE.md                 # Entry point
    │
    ├── CURRENT_v3_6_2/               # RECOMMENDED
    │   ├── UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md  # Main spec (788 LOC)
    │   ├── UNIVERSAL_JSON_TO_BANANA_JSON.md        # JSON mapping
    │   ├── PROMPT_TEMPLATES_EDU_v3_6_2.md          # Stage prompts
    │   ├── COLOR_PALETTES_v3_6_2.md                # Color system
    │   ├── GEM_SETUP_GUIDE_VI_v3_6_2.md            # Setup guide
    │   ├── QUICK_START_PACKAGE_v3_6_2.md           # Quick start
    │   └── CHANGELOG_v3_6_2.md                     # Version history
    │
    ├── LEGACY_v3/                    # Old version (reference)
    │
    └── SUPPORT/
        ├── TROUBLESHOOTING.md        # Error handling
        ├── EXAMPLES.md               # Sample outputs
        ├── INTEGRATION_GUIDE.md      # Workflow guides
        └── ACCESSIBILITY_GUIDE.md    # A11y guidelines
```

---

## 9. Key Takeaways

1. **Coverage-first**: Phu tron kien thuc la muc tieu so 1
2. **Visual-first**: >=40% slide la diagram/table
3. **VISUAL LOCK**: Constraints chi tiet de giam AI tu bia visual
4. **Session-based**: Cau truc theo buoi/cap tiet voi CHECK-PREVIOUS bat buoc
5. **Staged pipeline**: 3 stage de tranh cat output
6. **Dual output**: Universal JSON + Banana-ready JSON

---

## Unresolved Questions

1. Chua co file README.md o root - can tao de mo ta project?
2. ChatGPT conversation export (38K LOC) - co can phan tich chi tiet?
3. Chua co code implementation (JS/TS) - chi la spec/documentation?
4. Khong ro moi quan he voi PptxGenJS repo goc - fork hay reference only?

---

*Report generated by Scout Agent | 2026-01-10 00:48*

> [!WARNING]
> **Tài liệu Legacy (v4.0/v4.1):** Nội dung bên dưới tham chiếu cấu trúc cũ (`GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT`) và chỉ giữ để tham khảo lịch sử. Xem SSOT hiện hành (v4.3.0) tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md), [`README.md`](../README.md) và [`docs/README.md`](README.md).

# GEM_OUTLINE_JSON - Code Standards

Version: 4.1.0 | Updated: 2026-01-16

## 1. Naming Conventions

### 1.1 File Naming

| Type | Pattern | Example |
|------|---------|---------|
| Spec files | `UPPER_SNAKE_CASE_vX_Y_Z.md` | `UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md` |
| Guide files | `UPPER_SNAKE_CASE_vX_Y_Z.md` | `GEM_SETUP_GUIDE_VI_v3_6_2.md` |
| Support files | `UPPER_SNAKE_CASE.md` | `TROUBLESHOOTING.md` |
| Type definitions | `lowercase-kebab.d.ts` | `pptxgenjs-types.d.ts` |

### 1.2 JSON Field Naming

| Context | Case | Example |
|---------|------|---------|
| Slide properties | camelCase | `slideNumber`, `coveredKUs` |
| Visual properties | camelCase | `visualSpec`, `altText`, `sourceAnchor` |
| Style properties | camelCase | `colorPalette`, `typographyPt` |
| Constraint arrays | camelCase | `mustIncludeLabels`, `mustNotInclude` |

### 1.3 KU (Knowledge Unit) Naming

```
Pattern: KU-XX
Example: KU-01, KU-02, ..., KU-99
```

### 1.4 Section Naming

```
Pattern: S# or Section #
Example: S1, S2, Section 1
```

## 2. Documentation Patterns

### 2.1 Spec File Structure

```markdown
# TITLE — VERSION
Ngay cap nhat: YYYY-MM-DD

> Ghi chu tom tat

---

# 0) VAI TRO (ROLE)
# 1) PHAM VI & NGUON
# 2) TIME PARSING POLICY
...
# N) BAT DAU (FINAL COMMAND)
```

### 2.2 Guide File Structure

```markdown
# TITLE — VERSION
Ngay cap nhat: YYYY-MM-DD

## Muc tieu / Gioi thieu
## Cac buoc thuc hien
## Luu y / Troubleshooting
```

### 2.3 Changelog Format

```markdown
## YYYY-MM-DD
### Nang cap / Them moi / Sua loi
- Bullet point mo ta thay doi
```

## 3. Bullet Formatting Standards

### 3.1 On-Slide Bullets

| Rule | Value |
|------|-------|
| Word count | 10-16 tu |
| Max lines | 2 dong |
| Max bullets | 10/slide (uu tien 7-8) |
| Font size | >= 22pt |

### 3.2 Notes Elaboration

| Rule | Value |
|------|-------|
| Word count | 20-35 tu/bullet |
| Style | Hoc thuat, day du y nghia |
| Structure | Giai thich co che/y nghia |

### 3.3 Example

```json
{
  "bulletsOnSlide": [
    "Bus dia chi truyen dia chi bo nho (16-64 bit)",
    "Bus du lieu truyen noi dung doc/ghi (8-64 bit)"
  ],
  "notesElaboration": [
    "Bus dia chi la duong truyen mot chieu tu CPU den bo nho/IO, so bit quyet dinh khong gian dia chi toi da (16 bit = 64KB, 32 bit = 4GB).",
    "Bus du lieu la duong truyen hai chieu, do rong bus anh huong truc tiep den throughput truyen du lieu giua CPU va bo nho."
  ]
}
```

## 4. Visual Specification Standards

### 4.1 Visual Mode

| Mode | Khi nao dung | Mo ta |
|------|--------------|-------|
| `reproduce` | Hinh co san trong tai lieu | Chen/crop anh goc |
| `reconstruct` | Can ve lai dung cau truc | Dung nhan/topology, khong can giong pixel |
| `conceptual` | So do khai niem | AI lam duoc tot |

### 4.2 Visual Lock Fields (Bat buoc)

```json
{
  "visual": {
    "mode": "reconstruct",
    "criticality": "high",
    "sourceAnchor": "Giao trinh A - Hinh 3.2 - trang 18",
    "kind": "diagram",
    "description": "So do khoi mach dao dong RC",
    "altText": "Mo ta chinh xac noi dung visual",
    "mustIncludeLabels": ["Vin", "Vout", "R1", "C1"],
    "mustNotInclude": ["op-amp", "transistor"],
    "visualSpec": {
      "diagram": {
        "nodes": [...],
        "edges": [...],
        "layoutHint": "left-to-right"
      }
    }
  }
}
```

### 4.3 renderDescription (Nano Banana)

Optimized natural language for AI image generation. Takes priority over visualSpec.

```json
{
  "renderDescription": "DIAGRAM TYPE: flowchart. NODES: Input(left), Process(center), Output(right). CONNECTIONS: sequential left-to-right. STYLE: horizontal, rounded rectangles. LABELS: 'Vin', 'Vout'."
}
```

### 4.4 VisualSpec by Kind

> **Note:** `visualSpec._purpose` field is RECOMMENDED to clarify visualSpec is documentation-only.

**Table/Comparison:**
```json
{
  "visualSpec": {
    "_purpose": "Documentation only - not parsed by renderer",
    "table": {
      "columns": ["Tieu chi", "Loai A", "Loai B"],
      "rows": [["Toc do", "Nhanh", "Cham"]],
      "highlight": {"cellsOrColumn": "...", "reason": "..."}
    }
  }
}
```

**Diagram/Flowchart:**
```json
{
  "visualSpec": {
    "_purpose": "Documentation only - not parsed by renderer",
    "diagram": {
      "nodes": [{"id": "N1", "label": "Input"}],
      "edges": [{"from": "N1", "to": "N2", "label": "->"}],
      "layoutHint": "left-to-right|top-down",
      "legend": ["..."]
    }
  }
}
```

**Process/Timeline:**
```json
{
  "visualSpec": {
    "_purpose": "Documentation only - not parsed by renderer",
    "process": {
      "steps": ["B1: ...", "B2: ...", "B3: ..."],
      "inputs": ["..."],
      "outputs": ["..."]
    }
  }
}
```

## 5. Design System Standards

### 5.1 Color Palette (Fixed)

```json
{
  "colorPalette": {
    "name": "Education/Learning",
    "primary": "#2E5266",
    "secondary": "#6E8898",
    "accent": "#9FB1BC",
    "text": "#2C3E50",
    "background": "#FFFFFF",
    "wcagStandard": "AAA"
  }
}
```

### 5.2 Color Usage Rule (60-30-10)

| Proportion | Color | Usage |
|------------|-------|-------|
| 60% | Primary (#2E5266) | Header bar, khoi nen lon |
| 30% | Secondary (#6E8898) | Heading phu, duong ke, bang |
| 10% | Accent (#9FB1BC) | Tag, callout, highlight |

### 5.3 Typography (pt)

| Element | Size | Weight |
|---------|------|--------|
| H1 | 38-46pt | Bold 700 |
| H2 | 30-34pt | SemiBold 600 |
| H3 | 24-26pt | SemiBold 600, ALL CAPS |
| Body | >= 26pt | Regular 400 |
| Bullets | 22-26pt | Regular |
| Caption | >= 18-20pt | Regular |

### 5.4 Layout

| Property | Value |
|----------|-------|
| Ratio | 16:9 |
| Safe margin | >= 50px |
| Grid spacing | Boi 4/8 |
| Visual/Text ratio | 70/30 (hoac 60/40) |

## 6. Slide Type Standards

### 6.1 Available Types

```
title, hook, outcomes, agenda, session_divider,
check_previous_mcq, check_previous_essay, purpose,
section, concept, diagram, table, comparison, mechanism,
example, application, tool, workflow,
exercise, quiz, recap, conclusion_guidance, summary,
references, appendix
```

### 6.2 Type-Specific Rules

| Type | Requirements |
|------|--------------|
| `concept` | Density Level 2, co Definition + Remember |
| `diagram/table` | Visual la trung tam, bullet chi chu thich |
| `check_previous_mcq` | 3-5 cau hoi, dap an trong notes |
| `check_previous_essay` | 1-2 cau, rubric trong notes |
| `conclusion_guidance` | Recap + checklist tu hoc |

## 7. Quality Standards

### 7.1 Coverage Requirements

| Metric | Target |
|--------|--------|
| KU coverage | 100% (Pending = 0) |
| Diagram/Table ratio | >= 40% |
| Quiz/Checkpoint | >= 8% tong slide |

### 7.2 Accessibility (WCAG)

| Requirement | Standard |
|-------------|----------|
| Contrast ratio | >= 4.5:1 (AA), uu tien AAA |
| Alt text | Bat buoc cho moi visual |
| Font minimum | Body >= 26pt, Caption >= 18pt |

### 7.3 Session Requirements

| Element | Per Session |
|---------|-------------|
| check_previous_mcq | 1 slide |
| check_previous_essay | 1 slide |
| purpose | 1 slide |
| conclusion_guidance | 1-3 slides |
| quiz/checkpoint | >= 1 trong core content |

## 8. JSON Validation

### 8.1 Validation Tool (v4.0)

```bash
cd GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT
npm install
node validation/validate.js <input.json> [--verbose] [--strict] [--json]
```

**Schema:** `validation/slide-schema-v4.json` (JSON Schema Draft-07)

### 8.2 Required Fields Per Slide

```json
{
  "slideNumber": "number (required)",
  "title": "string (required)",
  "type": "enum (required)",
  "session": "string (required) - pattern: Buổi N",
  "coveredKUs": "array (required)",
  "visual": "object (required) - mode, kind, description, altText",
  "objective": "string (optional)",
  "bulletsOnSlide": "array (optional)",
  "notesElaboration": "array (optional)",
  "speakerNotes": "string (optional)",
  "sources": "array (optional but warned if missing)",
  "style": "object (optional)"
}
```

### 8.3 Validation Checklist

**Schema Errors (blocking):**
- [ ] JSON hop le (khong loi dau ngoac)
- [ ] Ma mau dung format `#RRGGBB`
- [ ] targetPlatform in enum: banana, pptxgenjs, both
- [ ] SlideType in valid enum list
- [ ] visual.mode in: reproduce, reconstruct, conceptual
- [ ] visual.kind in: diagram, table, flowchart, timeline, process, image, circuit, none

**Semantic Errors (blocking):**
- [ ] Coverage Gate: Pending KU = 0
- [ ] Slide count = metadata.totalSlides
- [ ] slideNumber sequential (1, 2, 3...)

**Semantic Warnings (non-blocking, strict mode = blocking):**
- [ ] Session structure: check_previous_*, purpose, conclusion_guidance
- [ ] Visual ratio >= 40%
- [ ] bulletsOnSlide.length <= 10
- [ ] visual.altText >= 5 chars
- [ ] sources array not empty
- [ ] glossary.firstSlideNumber not null

---

*Document generated: 2026-01-10*

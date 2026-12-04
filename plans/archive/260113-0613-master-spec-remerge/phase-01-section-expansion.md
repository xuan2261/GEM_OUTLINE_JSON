# Phase 1: Section Expansion

> **Parent Plan:** [plan.md](./plan.md)
> **Dependencies:** None
> **Date:** 2026-01-13 | **Priority:** P1 | **Status:** completed

---

## Overview

Expand truncated sections 14, 17, and add missing section 19 from v4.0 source file.

**Source:** `_archive/v4.0/UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md`
**Target:** `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md`

---

## Requirements

1. Section 14 (Overlays): Add full schema content (~45 lines)
2. Section 17 (Output Format): Add full PHAN B JSON schema (~135 lines)
3. Section 19 (Final Command): Add new section (~7 lines)

---

## Related Code Files

| File | Lines | Purpose |
|------|-------|---------|
| `01_MASTER_SPEC.md` | 420-428 | Current Section 14 (truncated) |
| `01_MASTER_SPEC.md` | 463-472 | Current Section 17 (truncated) |
| `01_MASTER_SPEC.md` | 481-483 | After Section 18, before `---` separator |
| `UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md` | 402-455 | Full Section 14 source |
| `UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md` | 521-657 | Full Section 17 source |
| `UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md` | 782-788 | Section 19 source |

---

## Implementation Steps

### Step 1.1: Expand Section 14 (Overlays)

**Current content (lines 420-428):**
```markdown
### 14) Overlays Policy

**Mặc định: OFF** - Không sinh overlays trong JSON.

Chỉ bật khi user yêu cầu `Overlay=ON`.

Khi bật:
- Signature: bottom-right, fontSize 12, color #5B6B7A
- Page number: bottom-left, format "Slide {X}/{Y}"
```

**Replace with (from source lines 402-455):**

Insert AFTER line 420 `### 14) Overlays Policy`, REPLACE lines 421-428 with:

```markdown
**Mặc định: OFF** - Không sinh overlays trong JSON (overlayEnabled = false).

Chỉ bật overlays khi người dùng yêu cầu rõ ràng:
- "Bật overlays", "thêm chữ ký", "thêm số trang", "thêm Slide X/Y"
- Hoặc user set biến: **Overlay=ON**

#### 14.1 Khi bật overlays (Overlay=ON)

Khi Overlay=ON, mỗi slide JSON **được phép** có mảng `overlays[]`.
- Overlays phải nằm trong safe margin và **KHÔNG che nội dung chính**
- Overlays dùng màu trung tính, font nhỏ để không gây xao nhãng

##### 14.1.1 Overlay chữ ký (bottom-right)
```json
{
  "type": "text",
  "text": "ThS. Bùi Thanh Xuân - VNA",
  "anchor": "bottom_right",
  "fontSize": 12,
  "fontWeight": "regular",
  "color": "#5B6B7A",
  "margin": { "right": 24, "bottom": 14 }
}
```

##### 14.1.2 Overlay số trang (bottom-left)
```json
{
  "type": "text",
  "text": "Slide {X}/{Y}",
  "anchor": "bottom_left",
  "fontSize": 12,
  "fontWeight": "regular",
  "color": "#5B6B7A",
  "margin": { "left": 24, "bottom": 14 }
}
```

Quy tắc điền biến:
- X = slideNumber
- Y = FinalN (tổng số slide của deck)
- Nếu engine không hỗ trợ biến: ghi số thật "Slide 1/FinalN", "Slide 2/FinalN"…

#### 14.2 Chống chồng chéo / xung đột layout

- Nếu bottom-left/bottom-right bị đè bởi nội dung sát đáy:
  - Tăng `margin.bottom` lên 18–24, hoặc tăng safe margin
  - Hoặc giảm `fontSize` xuống 10 (KHÔNG thấp hơn 10)
- Không xóa overlay trừ khi user yêu cầu

#### 14.3 Cho phép override (user)

- OverlaySignatureText / OverlaySignatureColor / OverlaySignatureFontSize / OverlaySignatureMargin
- OverlayPageTextTemplate (mặc định "Slide {X}/{Y}") / OverlayPageColor / OverlayPageFontSize / OverlayPageMargin
- OverlayPageLocale: "Slide" | "Trang" | custom prefix
```

---

### Step 1.2: Expand Section 17 (Output Format)

**Current content (lines 463-472):**
```markdown
### 17) Output Format

Xuất theo thứ tự:
1. **PHẦN 0:** Content Map
2. **PHẦN 1:** Knowledge Units (KU List)
3. **PHẦN 1.5:** Glossary (Term Lock)
4. **PHẦN 2:** Coverage Matrix
5. **PHẦN A:** Markdown Outline
6. **PHẦN B:** JSON Per-Slide (batch 3–5 slides)
7. **PHẦN C:** Metadata + Quality Report
```

**Replace with expanded content:**

KEEP lines 463-472, then INSERT AFTER line 472 the following content (from source lines 524-657, adapted to v5 style):

```markdown

#### 17.0 PHẦN 0 — Content Map

```json
{
  "lectureTitle": "(tự suy ra nếu chưa có)",
  "sourceFiles": ["..."],
  "timeInfo": {
    "totalPeriods": null,
    "periodMinutes": 45,
    "periodsPerSession": 2,
    "sessionsCount": null,
    "sessionMinutes": 90,
    "totalMinutes": null
  },
  "pacingAssumptions": {
    "subjectType": "mixed",
    "minutesPerSlideBase": 2.5,
    "typePacingOverrides": true
  },
  "sessionMap": [],
  "sections": [],
  "coveragePlan": {
    "expectedDiagramTableRatio": ">=40%",
    "quizCheckpointCount": null,
    "recapCount": null
  },
  "riskFlags": []
}
```

#### 17.1 PHẦN 1 — Knowledge Units (KU List)

Format: `KU-01…KU-n: title, typeTag, sources, (importance nếu có)`

#### 17.2 PHẦN 1.5 — Glossary (Term Lock)

Format: `term_vi | term_en (nếu có) | definition_short (1 câu) | firstSlideNumber | sources`

#### 17.3 PHẦN 2 — Coverage Matrix

Bảng: `KU ID | Title | Type | Source | Mapped Slide(s) | Status`
- Status: Planned/Mapped/Pending
- **QUY TẮC CỨNG:** Pending phải = 0 trước khi xuất JSON

#### 17.4 PHẦN A — Markdown Outline

Mỗi slide bắt buộc gồm:
- Slide XX: Title, Type, Session, Section
- Covered KUs: [KU-.., KU-..]
- Learning objective (1 câu)
- Bullets (On-slide): 7–8 bullets, 10–16 từ/bullet
- Notes elaboration per bullet: 20–35 từ/bullet
- Density level: Level 1|2|3
- Visual suggestion: mode, sourceAnchor, visualSpec, altText
- Speaker notes, Sources

#### 17.5 PHẦN B — JSON Per-Slide Schema

Chỉ xuất sau khi Coverage Gate PASS (Pending=0).
Xuất theo lô 3–5 slides: `{ "slides": [ ... ] }`

**Schema tối thiểu mỗi slide:**

```json
{
  "slideNumber": 1,
  "title": "...",
  "type": "concept|diagram|table|...",
  "session": "Buổi # (nếu có)",
  "section": "S#",
  "coveredKUs": ["KU-01", "KU-02"],
  "objective": "...",
  "bulletsOnSlide": ["... (10–16 từ)", "..."],
  "notesElaboration": ["... (20–35 từ)", "..."],
  "densityLevel": 1,
  "definitionBox": { "label": "ĐỊNH NGHĨA CHUẨN", "text": "..." } | null,
  "rememberBox": { "label": "GHI NHỚ", "items": ["..."] } | null,
  "keyTerms": ["...", "..."],
  "miniCheck": { "question": "..." } | null,
  "visual": {
    "mode": "reproduce|reconstruct|conceptual",
    "criticality": "high|medium|low",
    "sourceAnchor": "<tên file> – Hình/Bảng/Mục – trang ...",
    "kind": "diagram|table|flowchart|timeline|process|image",
    "description": "...",
    "altText": "...",
    "caption": "...",
    "layoutIntent": { "twoColumn": true, "visualPercent": 60 } | null,
    "mustIncludeLabels": [],
    "mustNotInclude": [],
    "visualSpec": {
      "table": { "columns": [], "rows": [], "highlight": {} },
      "diagram": { "nodes": [], "edges": [], "layoutHint": "left-to-right" },
      "process": { "steps": [], "inputs": [], "outputs": [] }
    }
  },
  "speakerNotes": "...",
  "sources": ["<tên file> – mục/đoạn/trang ..."],
  "pacing": { "suggestedMinutes": 2.5, "basis": "slide-type override" },
  "overlays": [] | null,
  "style": {
    "colorPalette": {
      "name": "Education/Learning",
      "primary": "#2E5266",
      "secondary": "#6E8898",
      "accent": "#9FB1BC",
      "text": "#2C3E50",
      "background": "#FFFFFF"
    },
    "typographyPt": { "h1": 44, "h2": 32, "body": 26, "bullets": 24 },
    "layout": { "ratio": "16:9", "safeMarginPx": 50, "maxBullets": 10 }
  }
}
```

#### 17.6 PHẦN C — Metadata + Quality Report

Xem chi tiết trong Execution Checklist → Stage 3 → Quality Report.
```

---

### Step 1.3: Add Section 19 (Final Command)

**Insert location:** After line 481 (end of Section 18), BEFORE the `---` separator at line 483.

**Content to insert (from source lines 782-788):**

```markdown

### 19) Final Command

Không hỏi lại.
Ưu tiên số 1: OUTLINE phủ trọn kiến thức (Coverage Gate phải đạt).
Xuất đúng thứ tự:
Content Map → KU List → Glossary → Coverage Matrix → Outline → JSON → Metadata+Quality.
Chỉ tạo JSON sau khi Coverage Gate PASS (Pending=0).
```

---

## Success Criteria

- [ ] Section 14 contains 14.1, 14.1.1, 14.1.2, 14.2, 14.3 subsections
- [ ] Section 14 has JSON schema examples for overlays
- [ ] Section 17 contains 17.0-17.6 subsections with full schemas
- [ ] Section 17 PHẦN B has complete JSON Per-Slide schema
- [ ] Section 19 exists between Section 18 and Core Rules
- [ ] No markdown syntax errors
- [ ] Headers use v5 style (### for main sections, #### for subsections)

---

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| JSON code blocks break markdown | Low | Medium | Validate markdown after edit |
| Duplicate schema content | Low | Low | Check for existing similar content |
| File too large for Gem context | Medium | Medium | Monitor token count after merge |

---

## Estimated Time

- Step 1.1 (Section 14): 20 min
- Step 1.2 (Section 17): 30 min
- Step 1.3 (Section 19): 10 min
- **Total:** 1 hour

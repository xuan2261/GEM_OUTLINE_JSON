# Phase 01: Update STAGE 3 Spec

**Parent:** [plan.md](./plan.md)
**Priority:** P1
**Status:** Complete (2026-01-17)
**Effort:** 1.5h

---

## Overview

Chuyển §16 PHẦN D (trong `04_SLIDE_DESIGN_AND_GEM_KB.md`) thành **STAGE 3 — SLIDE GENERATION PROMPTS**, đặt ngay sau STAGE 2B.

## Key Insights

1. **STAGE 3** = Slide Generation Prompts (từ PHẦN D / Stage 4)
2. **Input:** Stage 2B Content Detail trực tiếp (default recommended)
3. **Validation Gate:** Strict - bắt buộc required fields
4. **Design values:** Inline đầy đủ (self-contained)
5. **LECTURE có 16 fields** (không phải 29 như PRESENTATION)

## Requirements

### Functional
- [ ] Rename §16 PHẦN D → STAGE 3 trong 04_SLIDE_DESIGN_AND_GEM_KB.md
- [ ] STAGE 3 nhận input từ Stage 2B Content Detail
- [ ] 3 sub-phases: Extraction → Design Injection → Generation
- [ ] Strict Validation Gate trước generation

### Non-functional
- [ ] Self-contained (không reference external sections)
- [ ] Token-efficient

## Architecture

### New STAGE 3 Structure

```
┌─────────────────────────────────────────────────────────────┐
│              STAGE 3 — SLIDE GENERATION PROMPTS              │
├─────────────────────────────────────────────────────────────┤
│  INPUT: Stage 2B Content Detail (default) hoặc Stage 4A JSON │
├─────────────────────────────────────────────────────────────┤
│  PHASE 3.1: DATA EXTRACTION & VALIDATION                     │
│    → Extract required fields từ Content Detail               │
│    → Strict validation (bắt buộc required fields)            │
│    → **16 fields** (LECTURE-specific)                        │
├─────────────────────────────────────────────────────────────┤
│  PHASE 3.2: DESIGN SYSTEM INJECTION                          │
│    → Apply color palette, typography, layout (inline)        │
│    → Calculate pacing per slide type                         │
│    → Set WCAG/accessibility standards                        │
├─────────────────────────────────────────────────────────────┤
│  PHASE 3.3: PROMPT GENERATION                                │
│    → Generate rich prompts với ALL metadata                  │
│    → Batch 5-10 slides                                       │
├─────────────────────────────────────────────────────────────┤
│  OUTPUT: Complete Slide Generation Prompts                   │
└─────────────────────────────────────────────────────────────┘
```

## Related Code Files

### Files to Modify
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md`
  - §16 Master Prompt Template section → Rename to STAGE 3
  - Add Phase 3.1 extraction checklist (**16 fields**)
  - Add Phase 3.2 design system injection (inline values)
  - Rename existing prompt template to Phase 3.3

### Reference Files (read only)
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md` - Current Stage 4 structure
- `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md` - Mirror structure (29 fields → adapt to 16)

## Implementation Steps

### Step 1: Locate §16 PHẦN D in 04_SLIDE_DESIGN_AND_GEM_KB.md

Find section `## 16. Master Prompt Template` and update header.

### Step 2: Update Section Header

Change:
```markdown
## 16. Master Prompt Template
```
To:
```markdown
## 16. STAGE 3 — SLIDE GENERATION PROMPTS

> **Mục đích:** Xuất prompt sẵn sàng cho AI slide generators
> **Input:** Stage 2B Content Detail (recommended) hoặc Stage 4A JSON
> **Output:** Complete slide generation prompts (batch 5-10)
```

### Step 3: Add Phase 3.1 - Data Extraction (16 FIELDS)

```markdown
### 16.1 PHASE 3.1 — DATA EXTRACTION & VALIDATION

⚠️ INPUT: Stage 2B Content Detail (recommended)

⚠️ EXTRACTION CHECKLIST (16 FIELDS):

┌─── IDENTIFICATION (6 fields) ───────────────┐
│ 1. Title                                    │
│ 2. Slide type                               │
│ 3. Session                                  │
│ 4. Section                                  │
│ 5. Learning objective                       │
│ 6. Covered KUs                              │
└─────────────────────────────────────────────┘

┌─── CONTENT (7 fields) ──────────────────────┐
│ 7. Bullets (On-slide): 7-8 bullets, 10-16 từ │
│ 8. Notes elaboration: 20-35 từ/bullet        │
│ 9. Speaker Notes Script: 80-120 từ, văn nói  │
│ 10. Density level                            │
│ 11. Definition box                           │
│ 12. Remember box                             │
│ 13. Key terms                                │
└─────────────────────────────────────────────┘

┌─── VISUAL & META (3 fields) ────────────────┐
│ 14. Mini-check / Common mistakes             │
│ 15. Visual suggestion (mode, sourceAnchor,   │
│     altText, visualSpec...)                  │
│ 16. Sources (REQUIRED, không rỗng)           │
└─────────────────────────────────────────────┘

⚠️ STRICT VALIDATION GATE:
□ Required fields có giá trị: sources, bulletsOnSlide
□ bulletsOnSlide có 7-8 bullets, mỗi bullet 10-16 từ
□ speakerNotes là văn nói (không phải gạch đầu dòng), 80-120 từ
□ Visual có mode + altText + visualSpec

⛔ NẾU THIẾU REQUIRED → DỪNG, BỔ SUNG TRƯỚC KHI TIẾP TỤC.
```

### Step 4: Add Phase 3.2 - Design System Injection

```markdown
### 16.2 PHASE 3.2 — DESIGN SYSTEM INJECTION

⚠️ COLOR PALETTE (Education/Learning):
┌────────────────────────────────────────┐
│ primary:    #2E5266 (headers, shapes)  │
│ secondary:  #6E8898 (lines, labels)    │
│ accent:     #9FB1BC (highlights only)  │
│ text:       #2C3E50 (body text)        │
│ background: #FFFFFF                    │
│ WCAG:       AAA preferred, AA minimum  │
└────────────────────────────────────────┘

⚠️ TYPOGRAPHY (pt):
┌────────────────────────────────────────┐
│ H1 (Title):     44pt, Bold 700         │
│ H2 (Subtitle):  32pt, SemiBold 600     │
│ H3:             26pt                   │
│ Body:           26pt, Regular 400      │
│ Bullets:        24pt, Regular 400      │
│ Caption:        20pt                   │
│ Line spacing:   1.25                   │
└────────────────────────────────────────┘

⚠️ LAYOUT:
┌────────────────────────────────────────┐
│ Ratio:              16:9               │
│ Content Border:     40/60/50/50px TBLR │
│ Safe margin:        50px               │
│ Visual/Text ratio:  60/40              │
│ Preferred bullets:  7-8 (max 10)       │
└────────────────────────────────────────┘

⚠️ PACING (phút/slide theo type):
┌────────────────────────────────────────┐
│ check_previous:      1.5-4.0           │
│ purpose/outcomes:    1.5-2.0           │
│ concept:             2.0-3.0           │
│ diagram/mechanism:   2.5-4.0           │
│ table/comparison:    3.0-5.0           │
│ example/application: 2.5-4.0           │
│ recap/conclusion:    2.0-3.0           │
│ quiz:                1.5-2.5           │
└────────────────────────────────────────┘

⚠️ ACCESSIBILITY (WCAG):
┌────────────────────────────────────────┐
│ Contrast:        ≥4.5:1 (AA minimum)   │
│ Alt text:        REQUIRED              │
│ Animation:       Appear, Fade, None    │
└────────────────────────────────────────┘
```

### Step 5: Add Phase 3.3 - Prompt Generation

Rename existing prompt template section to:
```markdown
### 16.3 PHASE 3.3 — PROMPT GENERATION

[Keep existing prompt template structure]

⚠️ OUTPUT FORMAT per slide:
- METADATA section
- CONTENT section
- VISUAL section
- STYLE section (from Phase 3.2)
- SPEAKER NOTES section
- SOURCES section

⚠️ BATCH: 5-10 slides per run
```

### Step 6: Update Cross-References

Update any references from "Stage 4" to "Stage 3" within 04_SLIDE_DESIGN_AND_GEM_KB.md

## Todo List

- [x] Locate §16 in 04_SLIDE_DESIGN_AND_GEM_KB.md
- [x] Update section header → STAGE 3
- [x] Add Phase 3.1 extraction checklist (**16 fields**)
- [x] Add Phase 3.2 design injection (inline values)
- [x] Rename existing to Phase 3.3
- [x] Update cross-references within file

## Success Criteria

- [ ] §16 renamed to STAGE 3 — SLIDE GENERATION PROMPTS
- [ ] 3 sub-phases clearly documented (3.1, 3.2, 3.3)
- [ ] Extraction checklist has exactly **16 fields** (LECTURE-specific)
- [ ] Design values inline (self-contained)
- [ ] Strict Validation Gate documented
- [ ] Input = Stage 2B Content Detail (recommended)

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| Field count mismatch | Verify against 02_PROMPTS.md Stage 2B definition |
| Cross-reference errors | Search for "Stage 4" and update all |

## Next Steps

- After complete → Phase 02: Renumber Stages in 02_PROMPTS.md

---

*Phase created: 2026-01-17*

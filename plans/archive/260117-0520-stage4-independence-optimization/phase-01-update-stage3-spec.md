# Phase 01: Update STAGE 3 Spec

**Parent:** [plan.md](./plan.md)
**Priority:** P1
**Status:** Complete ✓
**Effort:** 1.5h
**Completed:** 2026-01-17

---

## Overview

Chuyển PHẦN D (§17.7) thành **STAGE 3 — SLIDE GENERATION PROMPTS**, đặt ngay sau STAGE 2 (Outline).

## Key Insights (từ validation)

1. **STAGE 3** = Slide Generation Prompts (từ PHẦN D)
2. **Input:** Stage 2 Outline trực tiếp (default recommended)
3. **Validation Gate:** Strict - bắt buộc required fields
4. **Design values:** Inline đầy đủ (self-contained)

## Requirements

### Functional
- [x] Rename PHẦN D → STAGE 3 trong §17.7 ✓
- [x] STAGE 3 nhận input từ Stage 2 Outline ✓
- [x] 3 sub-phases: Extraction → Design Injection → Generation ✓
- [x] Strict Validation Gate trước generation ✓

### Non-functional
- [x] Self-contained (không reference external §6) ✓
- [x] Token-efficient ✓

## Architecture

### New STAGE 3 Structure

```
┌─────────────────────────────────────────────────────────────┐
│              STAGE 3 — SLIDE GENERATION PROMPTS              │
├─────────────────────────────────────────────────────────────┤
│  INPUT: Stage 2 Outline (default) hoặc Stage 4A JSON        │
├─────────────────────────────────────────────────────────────┤
│  PHASE 3.1: DATA EXTRACTION & VALIDATION                     │
│    → Extract required fields từ Outline                      │
│    → Strict validation (bắt buộc required fields)            │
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
- `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md`
  - Line 715-950: §17.7 PHẦN D → §17.7 STAGE 3
  - Update header: "STAGE 3 — SLIDE GENERATION PROMPTS"
  - Add Phase 3.1 extraction checklist
  - Add Phase 3.2 design system injection (inline values)
  - Rename Phase 3.3 prompt generation

### Reference Files (read only)
- `GEM_PRESENTATION_PACKAGE_v5/03_DESIGN_SYSTEM.md` - Copy values inline
- `plans/reports/brainstorm-260117-0516-stage4-independence-optimization.md`

## Implementation Steps

### Step 1: Update Section Header (Line ~715)

Change:
```markdown
#### 17.7 PHẦN D — Slide Generation Prompts (LUÔN BẬT - ALWAYS ON)
```
To:
```markdown
#### 17.7 STAGE 3 — SLIDE GENERATION PROMPTS

> **Mục đích:** Xuất prompt sẵn sàng cho AI slide generators
> **Input:** Stage 2 Outline (recommended) hoặc Stage 4A JSON
> **Output:** Complete slide generation prompts (batch 5-10)
```

### Step 2: Add Phase 3.1 - Data Extraction

```markdown
##### 17.7.1 PHASE 3.1 — DATA EXTRACTION & VALIDATION

⚠️ INPUT: Stage 2 Outline (recommended)

⚠️ EXTRACTION CHECKLIST:

┌─── IDENTIFICATION (5 fields) ───┐
│ 1. slideNumber                  │
│ 2. title                        │
│ 3. type                         │
│ 4. session                      │
│ 5. section                      │
└─────────────────────────────────┘

┌─── CONTENT (10 fields) ─────────────────────┐
│ 6. coveredKUs                               │
│ 7. objective                                │
│ 8. bulletsOnSlide (7-8 bullets, 10-16 từ)   │
│ 9. notesElaboration (20-35 từ/bullet)       │
│ 10. keyTerms                                │
│ 11. definitionBox                           │
│ 12. rememberBox                             │
│ 13. miniCheck                               │
│ 14. commonMistakes                          │
│ 15. guidingQuestions                        │
└─────────────────────────────────────────────┘

┌─── VISUAL (10+ fields) ─────────────────────┐
│ 16. visual.mode                             │
│ 17. visual.criticality                      │
│ 18. visual.sourceAnchor                     │
│ 19. visual.kind                             │
│ 20. visual.description                      │
│ 21. visual.altText (REQUIRED)               │
│ 22. visual.mustIncludeLabels                │
│ 23. visual.mustNotInclude                   │
│ 24. visual.visualSpec                       │
│ 25. visual.caption                          │
└─────────────────────────────────────────────┘

┌─── SPEAKER (4 fields) ──────────────────────┐
│ 26. speakerNotes (80-120 từ, văn nói)       │
│ 27. sources (REQUIRED, không rỗng)          │
│ 28. selfReadingHint                         │
│ 29. selfReadingNote                         │
└─────────────────────────────────────────────┘

⚠️ STRICT VALIDATION GATE:
□ Required fields có giá trị: sources, visual.altText, bulletsOnSlide
□ bulletsOnSlide có 7-8 bullets, mỗi bullet 10-16 từ
□ speakerNotes là văn nói (không phải gạch đầu dòng)

⛔ NẾU THIẾU REQUIRED → DỪNG, BỔ SUNG TRƯỚC KHI TIẾP TỤC.
```

### Step 3: Add Phase 3.2 - Design System Injection

```markdown
##### 17.7.2 PHASE 3.2 — DESIGN SYSTEM INJECTION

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
│ H1 (Title):     38-46pt, Bold 700      │
│ H2 (Subtitle):  30-34pt, SemiBold 600  │
│ Body:           ≥26pt, Regular 400     │
│ Bullets:        22-26pt, Regular 400   │
│ Caption:        ≥18-20pt               │
│ Line spacing:   1.15-1.35              │
└────────────────────────────────────────┘

⚠️ LAYOUT:
┌────────────────────────────────────────┐
│ Ratio:              16:9               │
│ Content Border:     40/60/50/50px TBLR │
│ Safe margin:        60px               │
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

### Step 4: Rename Section 17.7.3 to Phase 3.3

Keep existing prompt template, just rename section header.

### Step 5: Update Execution Checklist

In "Stage 3" section (~line 1133), update to:
```markdown
### Stage 3 — SLIDE GENERATION PROMPTS

#### A. Phase 3.1 - Extraction
- [ ] Input source: Stage 2 Outline
- [ ] All required fields extracted
- [ ] Strict validation PASS

#### B. Phase 3.2 - Design Injection
- [ ] Color palette applied
- [ ] Typography values set
- [ ] Pacing calculated per slide type

#### C. Phase 3.3 - Prompt Generation
- [ ] Prompts generated in batch 5-10
- [ ] All 6 sections per slide complete
- [ ] Batch markers present
```

## Todo List

- [x] Update §17.7 header → STAGE 3 ✓
- [x] Add Phase 3.1 extraction checklist (29 fields) ✓
- [x] Add Phase 3.2 design injection (inline) ✓
- [x] Rename existing to Phase 3.3 ✓
- [x] Update Execution Checklist ✓
- [x] Verify field count matches Stage 2 output ✓

## Success Criteria

- [x] §17.7 renamed to STAGE 3 ✓
- [x] 3 sub-phases clearly documented ✓
- [x] Design values inline (self-contained) ✓
- [x] Strict Validation Gate documented ✓
- [x] Input = Stage 2 Outline (recommended) ✓

## Next Steps

- ~~Sau khi complete → Phase 02: Renumber Stages~~
- **DONE** - Proceed to Phase 02

---

*Phase created: 2026-01-17 (post-validation)*
*Phase completed: 2026-01-17*

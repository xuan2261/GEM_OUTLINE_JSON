# Phase 02: Renumber Stages & Update Docs

**Parent:** [plan.md](./plan.md)
**Priority:** P2
**Status:** Complete
**Effort:** 1h
**Completed:** 2026-01-17

---

## Overview

Renumber Stage 3A → Stage 4A, Stage 3B → Stage 4B trong tất cả documentation files.

## Key Changes

| Old | New | Description |
|-----|-----|-------------|
| PHẦN D | STAGE 3 | Slide Generation Prompts |
| Stage 3A | Stage 4A | Universal JSON (batch) |
| Stage 3B | Stage 4B | Banana-ready JSON (per-slide) |

## Requirements

### Functional
- [x] Rename Stage 3A → Stage 4A trong tất cả files ✓
- [x] Rename Stage 3B → Stage 4B trong tất cả files ✓
- [x] Add STAGE 3 prompts to 02_PROMPTS_TEMPLATES.md ✓
- [x] Update Quick Reference Card ✓
- [x] Update pipeline diagrams ✓

### Non-functional
- [x] Consistent naming across all docs ✓
- [x] No broken references ✓

## Related Code Files

### Files to Modify

| File | Changes |
|------|---------|
| `GEM_PRESENTATION_PACKAGE_v5/02_PROMPTS_TEMPLATES.md` | Add Stage 3, rename 3A→4A, 3B→4B |
| `GEM_PRESENTATION_PACKAGE_v5/07_QUICK_START.md` | Update pipeline steps |
| `GEM_PRESENTATION_PACKAGE_v5/README.md` | Update Quick Start |
| `docs/codebase-summary.md` | Update section 4.2 |

## Implementation Steps

### Step 1: Update 02_PROMPTS_TEMPLATES.md

#### 1.1 Add Stage 3 Section (after Stage 2, ~line 120)

```markdown
---

## Stage 3 Prompts

### Slide Generation Prompts

> **Input:** Stage 2 Outline (recommended)
> **Output:** Complete prompts cho AI slide generation

**Full Command:**
```
RUN STAGE 3 (SLIDE GENERATION PROMPTS).
Input: Stage 2 Outline.
Phase 3.1: Extract fields theo checklist.
Phase 3.2: Apply Design System defaults.
Phase 3.3: Generate prompts batch 5-10 slides.
```

**Short Command:**
```
RUN STAGE 3. Batch 5-10 slides.
```

**Continue Command:**
```
Tiếp tục STAGE 3 cho slides X-Y.
```

**Expected Output:**
- Complete slide generation prompts
- Batch markers: "--- Batch X complete. Slides Y-Z. ---"
- All sections per slide (Metadata, Content, Visual, Style, Speaker, Sources)
```

#### 1.2 Rename Stage 3A → Stage 4A

Change header:
```markdown
## Stage 4A Prompts

### Export Universal JSON (Batch 3-5 slides)
```

#### 1.3 Rename Stage 3B → Stage 4B

Change header:
```markdown
## Stage 4B Prompts

### Export Banana-Ready JSON (Per-Slide)
```

#### 1.4 Global Search & Replace

| Find | Replace |
|------|---------|
| `Stage 3A` | `Stage 4A` |
| `Stage 3B` | `Stage 4B` |
| `STAGE 3A` | `STAGE 4A` |
| `STAGE 3B` | `STAGE 4B` |
| `RUN STAGE 3A` | `RUN STAGE 4A` |
| `RUN STAGE 3B` | `RUN STAGE 4B` |

### Step 2: Update Quick Reference Card (~line 285)

```markdown
| Stage | Command | Output |
|-------|---------|--------|
| 1 | `RUN STAGE 1` | Content Map + KU + Glossary + Coverage + FinalN |
| 1.1 | `RUN VISUAL INVENTORY` | Hình/Bảng list with criticality |
| 2 | `RUN STAGE 2` | Full Outline with VISUAL LOCK |
| **3** | **`RUN STAGE 3`** | **Slide Generation Prompts (batch 5-10)** |
| 4A | `RUN STAGE 4A` | Universal JSON (batch 3-5) |
| 4B | `RUN STAGE 4B` | Banana-ready JSON (per slide) |
| Fix | `EXPAND VISUAL SPEC for Slide X` | Fixed visual spec |
| Check | `CONSISTENCY CHECK` | Error report + suggestions |
```

### Step 3: Update Table of Contents

```markdown
- [Stage 1 Prompts](#stage-1-prompts)
- [Stage 1.1 - Visual Inventory](#stage-11---visual-inventory)
- [Stage 2 Prompts](#stage-2-prompts)
- [Stage 3 Prompts](#stage-3-prompts)
- [Stage 4A Prompts](#stage-4a-prompts)
- [Stage 4B Prompts](#stage-4b-prompts)
- [Fix Commands](#fix-commands)
```

### Step 4: Update 07_QUICK_START.md

```markdown
### 2. Chạy Pipeline

```
1. Upload tài liệu nguồn (PDF/DOCX/MD)
2. RUN STAGE 1  → Content Map + KU + Coverage draft
3. RUN STAGE 2  → Outline full (Coverage Gate: Pending=0)
4. RUN STAGE 3  → Slide Generation Prompts (batch 5-10)
5. (Optional) CHỌN OUTPUT FORMAT:
   a. RUN STAGE 4A → Universal JSON (cho automation)
   b. RUN STAGE 4B → Banana-ready JSON (cho Google Slides)
6. Dán output vào công cụ tương ứng
```
```

### Step 5: Update docs/codebase-summary.md

Section 4.2:
```markdown
### 4.2 PROMPT_TEMPLATES (Workflow)

- **STAGE 1**: Content Map + KU + Glossary + Sizing
- **STAGE 1.1**: Visual Inventory (optional)
- **STAGE 2**: Outline Full + Coverage Gate
- **STAGE 3**: Slide Generation Prompts (INDEPENDENT)
- **STAGE 4A**: Universal JSON (batch)
- **STAGE 4B**: Banana-ready JSON (per-slide)
- **REGENERATE/FIX**: Sửa slide cụ thể
- **CONSISTENCY CHECK**: Kiểm tra toàn bộ
```

## Todo List

- [x] Add Stage 3 section to 02_PROMPTS_TEMPLATES.md ✓
- [x] Rename Stage 3A → Stage 4A header ✓
- [x] Rename Stage 3B → Stage 4B header ✓
- [x] Update all internal references (3A→4A, 3B→4B) ✓
- [x] Update Quick Reference Card ✓
- [x] Update Table of Contents ✓
- [x] Update 07_QUICK_START.md pipeline ✓
- [x] Update docs/codebase-summary.md ✓
- [x] Final consistency check ✓

## Success Criteria

- [x] No references to old "Stage 3A/3B" remain ✓
- [x] Stage 3 (Slide Gen) documented before Stage 4A/4B ✓
- [x] Quick Reference Card accurate ✓
- [x] Pipeline diagrams updated ✓
- [x] All files consistent ✓

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Missed references | Medium | Medium | Use Grep to find all occurrences |
| Broken links | Low | Low | Check ToC anchors |

## Next Steps

- Phase 03: Validation & Testing đã sẵn sàng

---

## Completion Summary (2026-01-17)

**Files Updated:**
1. `02_PROMPTS_TEMPLATES.md` - Added Stage 3, renamed Stage 3A→4A, Stage 3B→4B
2. `07_QUICK_START.md` - New pipeline diagram with Stage 3 + Stage 4
3. `README.md` - New pipeline order
4. `docs/codebase-summary.md` - Stage 4A/4B references
5. `gem-wizard.js` - Added Stage 3 config, renamed stage3a/3b→stage4a/stage4b
6. `prompts-config.yaml` - Version 1.1, added Stage 3
7. Template files renamed: stage3a→stage4a, stage3b→stage4b
8. Created `stage3-slide-prompts.txt` template

---

*Phase updated: 2026-01-17 (post-validation)*
*Phase completed: 2026-01-17*

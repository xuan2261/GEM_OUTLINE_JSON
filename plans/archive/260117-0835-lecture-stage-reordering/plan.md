---
title: "LECTURE Stage Reordering"
description: "Reorder LECTURE pipeline: Stage 4 (Slide Gen Prompts) → Stage 3, Stage 3A/3B → Stage 4A/4B"
status: completed
priority: P1
effort: 3h
branch: master
tags: [refactor, prompts, pipeline, lecture]
created: 2026-01-17
---

# LECTURE Stage Reordering

## Overview

Tái cấu trúc LECTURE pipeline tương tự PRESENTATION package: Đưa Slide Generation Prompts lên thành **STAGE 3**, đẩy JSON stages xuống **STAGE 4A/4B**.

**Mirror plan:** `260117-0520-stage4-independence-optimization` (PRESENTATION - COMPLETE)

## Current State

```
STAGE 1   → Content Analysis (5 outputs)
STAGE 1.1 → Visual Inventory (Optional)
STAGE 2A  → Skeleton & Coverage
STAGE 2B  → Content Detail (16 fields)
STAGE 3A  → Universal JSON (batch)
STAGE 3B  → Banana-ready JSON
STAGE 4   → Slide Gen Prompts (§16 PHẦN D)
```

## Target State

```
STAGE 1   → Content Analysis (5 outputs)
STAGE 1.1 → Visual Inventory (Optional)
STAGE 2A  → Skeleton & Coverage
STAGE 2B  → Content Detail (16 fields)
STAGE 3   → Slide Gen Prompts (INDEPENDENT) ← MOVED UP
STAGE 4A  → Universal JSON (batch) ← WAS 3A
STAGE 4B  → Banana-ready JSON ← WAS 3B
```

## Key Differences from PRESENTATION

| Aspect | PRESENTATION | LECTURE |
|--------|--------------|---------|
| Stage 2 structure | Single Stage 2 | Split 2A/2B |
| Content Detail fields | 29 fields | **16 fields** |
| Slide Gen location | §17.7 PHẦN D | §16 PHẦN D (04_SLIDE_DESIGN_AND_GEM_KB.md) |

## Phases

| # | Phase | Status | Effort | Link |
|---|-------|--------|--------|------|
| 1 | Update STAGE 3 Spec | Complete | 1.5h | [phase-01](./phase-01-update-stage3-spec.md) |
| 2 | Renumber Stages & Update Docs | Complete | 1h | [phase-02-renumber-stages.md](./phase-02-renumber-stages.md) |
| 3 | Validation & Testing | Complete | 0.5h | [phase-03-validation-testing.md](./phase-03-validation-testing.md) |

## Files to Modify

| File | Changes |
|------|---------|
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` | Update Stage references if any |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md` | Renumber: Stage 3A→4A, 3B→4B, 4→3 |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md` | Update stage references |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md` | §16 PHẦN D → STAGE 3, add Phase 3.1/3.2/3.3 |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md` | Update pipeline diagram |

## Key Dependencies

- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md` - Stage prompts (renumber)
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md` - §16 PHẦN D → STAGE 3
- Reference: `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md` - Mirror structure

## Success Criteria

- [x] STAGE 3 (Slide Gen Prompts) có thể nhận input từ STAGE 2B Outline
- [x] Phase 3.1 extraction checklist với exact field count (**16 fields**)
- [x] Phase 3.2 inject đầy đủ Design System values inline
- [x] Validation Gate strict trước prompt generation
- [x] Stage 3A/3B → Stage 4A/4B renumbered throughout
- [x] All docs updated với new pipeline order
- [x] README pipeline diagram updated

## References

- [PRESENTATION Plan (Complete)](../260117-0520-stage4-independence-optimization/plan.md)
- [Brainstorm Report](../reports/brainstorm-260117-0831-lecture-package-stage-reordering.md)
- [02_PROMPTS.md](../../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md)

---

## Validation Summary

**Validated:** 2026-01-17
**Questions asked:** 7

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Field count | **16 fields** (as specified in brainstorm report) |
| Stage 4A status | **Keep** (không deprecate) |
| Design System values | **Inline đầy đủ** (self-contained) |
| Validation Gate | **Strict** - block if required fields missing |
| Default input source | **Stage 2B** Content Detail (recommended) |
| Safe margin | **50px** (giữ nguyên LECTURE value) |
| Content Border Zone | **Add** (40/60/50/50px TBLR như PRESENTATION) |

### Action Items (Plan Revisions Needed)

- [x] Phase 01: Use 16 fields in extraction checklist ✓ (already in plan)
- [x] Phase 01: Inline design values in Phase 3.2 ✓ (already in plan)
- [x] Phase 01: Add Content Border Zone (40/60/50/50px) to Phase 3.2 LAYOUT
- [x] Phase 01: Keep safe margin at 50px ✓ (already in plan)
- [x] Phase 02: Keep Stage 4A available ✓ (already in plan)

---

*Plan created: 2026-01-17*
*Validated: 2026-01-17*

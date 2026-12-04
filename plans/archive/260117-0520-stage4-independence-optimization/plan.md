---
title: "STAGE 4 Independence Optimization"
description: "Độc lập hóa STAGE 4 (Slide Generation Prompts) khỏi STAGE 3A, cho phép chạy trực tiếp từ STAGE 2B"
status: complete
priority: P1
effort: 3h
branch: master
tags: [refactor, prompts, pipeline, spec]
created: 2026-01-17
updated: 2026-01-17
---

# STAGE 3 Independence & Reordering

## Overview

Tái cấu trúc pipeline: Đưa Slide Generation Prompts (PHẦN D) thành **STAGE 3**, đặt trước JSON output stages.

**Approach:** Option B - Mini-extraction (từ brainstorm report)

## Current State

```
STAGE 1   → Content Map + KU + Coverage
STAGE 2   → Outline Full (Coverage Gate)
STAGE 3A  → Universal JSON (batch)
STAGE 3B  → Banana-ready JSON (per-slide)
PHẦN D    → Slide Generation Prompts (phụ thuộc 3A)
```

## Target State

```
STAGE 1   → Content Map + KU + Coverage
STAGE 2   → Outline Full (Coverage Gate)
STAGE 3   → Slide Generation Prompts (INDEPENDENT) ← NEW
STAGE 4A  → Universal JSON (batch) ← WAS 3A
STAGE 4B  → Banana-ready JSON (per-slide) ← WAS 3B
```

## Phases

| # | Phase | Status | Effort | Link |
|---|-------|--------|--------|------|
| 1 | Update STAGE 3 Spec | **Complete** | 1.5h | [phase-01](./phase-01-update-stage3-spec.md) |
| 2 | Renumber Stages & Update Docs | **Complete** | 1h | [phase-02](./phase-02-renumber-stages-update-docs.md) |
| 3 | Validation & Testing | **Complete** | 0.5h | [phase-03](./phase-03-validation-testing.md) |

## Key Dependencies

- `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md` - PHẦN D section (§17.7) → thành STAGE 3
- `GEM_PRESENTATION_PACKAGE_v5/02_PROMPTS_TEMPLATES.md` - Stage prompts (renumber)
- `GEM_PRESENTATION_PACKAGE_v5/03_DESIGN_SYSTEM.md` - Color/Typography/Layout defaults

## Success Criteria

- [x] STAGE 3 (Slide Gen Prompts) có thể nhận input từ STAGE 2 Outline ✓
- [x] Phase 1 extraction checklist với exact field count (29 fields) ✓
- [x] Phase 2 inject đầy đủ Design System values inline ✓
- [x] Validation Gate strict trước prompt generation ✓
- [x] Stage 3A/3B → Stage 4A/4B renumbered throughout ✓
- [x] All docs updated với new pipeline order ✓

## References

- [Brainstorm Report](../reports/brainstorm-260117-0516-stage4-independence-optimization.md)
- [01_MASTER_SPEC.md](../../GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md)

---

## Validation Summary

**Validated:** 2026-01-17
**Questions asked:** 6

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Stage 3A status | **Giữ lại** (không deprecate) |
| Design System values | **Inline đầy đủ** vào spec (self-contained) |
| Fields count | **Đếm lại chính xác** từ Stage 2B output |
| Validation Gate | **Strict** - bắt buộc tất cả required fields |
| Default input source | **Stage 2B** (recommended cho user) |
| Naming convention | **Gộp + Reorder** stages |

### ⚠️ MAJOR CHANGE: Stage Reordering

User yêu cầu **đưa Slide Generation Prompts lên trước Stage 3A/3B**:

**NEW Pipeline Order:**
```
STAGE 1  → Content Map + KU + Coverage
STAGE 2  → Outline Full (Coverage Gate)
STAGE 3  → Slide Generation Prompts (NEW - từ PHẦN D) ← MOVED UP
STAGE 4A → Universal JSON (batch) ← WAS Stage 3A
STAGE 4B → Banana-ready JSON (per-slide) ← WAS Stage 3B
```

### Action Items (Plan Revisions Needed)

- [x] **Phase 01**: Update naming từ "STAGE 4" → "STAGE 3" ✓
- [x] **Phase 01**: Update §17.7 header → "STAGE 3 — SLIDE GENERATION PROMPTS" ✓
- [x] **Phase 02**: Renumber Stage 3A → Stage 4A, Stage 3B → Stage 4B ✓
- [x] **Phase 02**: Update Quick Reference Card với new order ✓
- [x] **Phase 03**: Verify field count từ actual Stage 2B output ✓
- [x] **All phases**: Update all references to old stage numbers ✓

### Phase 01 Review Notes (2026-01-17)

**Score: 8.5/10** - See [code-reviewer-260117-0622-phase01-stage3-spec-update.md](../reports/code-reviewer-260117-0622-phase01-stage3-spec-update.md)

**Minor Issues Found & Fixed:**
1. ~~Version date: "2026-01-13" should be "2026-01-17"~~ ✓ Fixed
2. ~~Bullet count inconsistency: "7-10" vs "7-8"~~ ✓ Fixed
3. ~~Speaker notes range: "50-100" vs "80-120"~~ ✓ Fixed
4. ~~Safe margin: "50px" vs "60px"~~ ✓ Fixed

### Phase 01 Completion Summary (2026-01-17)

**Changes Made:**
- §17.7 renamed: "PHẦN D" → "STAGE 3 — SLIDE GENERATION PROMPTS"
- Added Phase 3.1: DATA EXTRACTION & VALIDATION (29 fields)
- Added Phase 3.2: DESIGN SYSTEM INJECTION (inline values)
- Renamed Phase 3.3: PROMPT GENERATION
- Updated all references throughout 01_MASTER_SPEC.md
- Fixed version date and value consistency issues

---

*Plan created: 2026-01-17*
*Validated: 2026-01-17*
*Phase 01 completed: 2026-01-17*
*Phase 02 completed: 2026-01-17*
*Phase 03 completed: 2026-01-17*
*Plan COMPLETE: 2026-01-17*

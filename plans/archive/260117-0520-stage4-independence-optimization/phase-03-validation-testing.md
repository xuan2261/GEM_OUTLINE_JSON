# Phase 03: Validation & Testing

**Parent:** [plan.md](./plan.md)
**Priority:** P2
**Status:** Complete
**Effort:** 0.5h

---

## Overview

Validate changes và test new pipeline order với sample data.

## Requirements

### Functional
- [x] Test STAGE 3 với Stage 2 Outline input ✓
- [x] Verify extraction checklist completeness ✓
- [x] Verify design system values accuracy ✓
- [x] Verify Stage 4A/4B renumbering complete ✓

### Non-functional
- [x] No breaking changes to existing flows ✓
- [x] Documentation consistency across all files ✓

## Implementation Steps

### Step 1: Verify Renumbering Complete

Use Grep to find any remaining old references:

```bash
# Should return NO results after Phase 02 complete
grep -r "Stage 3A" GEM_PRESENTATION_PACKAGE_v5/
grep -r "Stage 3B" GEM_PRESENTATION_PACKAGE_v5/
grep -r "PHẦN D" GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md
```

### Step 2: Test Checklist

```markdown
## STAGE 3 Test Checklist

### Test 1: Input from Stage 2 Outline
- [ ] Extract required fields correctly
- [ ] Strict Validation Gate catches missing fields
- [ ] Design System values injected inline
- [ ] Prompt output complete with all sections

### Test 2: Pipeline Order
- [ ] STAGE 3 runs after STAGE 2
- [ ] STAGE 4A/4B are optional after STAGE 3
- [ ] No dependency on STAGE 4A for STAGE 3

### Test 3: Backward Compatibility
- [ ] Stage 4A (was 3A) still works
- [ ] Stage 4B (was 3B) still works
- [ ] No changes to Stage 1, 2
```

### Step 3: Verify Documentation Consistency

| File | Check |
|------|-------|
| 01_MASTER_SPEC.md | §17.7 = STAGE 3, has 3 sub-phases |
| 02_PROMPTS_TEMPLATES.md | Stage 3 section before Stage 4A/4B |
| 07_QUICK_START.md | Pipeline: 1→2→3→4A/4B |
| docs/codebase-summary.md | Section 4.2 updated |

### Step 4: Cross-Reference Validation

```
□ §17.7.1 extraction fields match Stage 2 Outline fields
□ §17.7.2 design values match §6 design system
□ Quick Reference Card matches actual commands
□ ToC anchors work correctly
```

### Step 5: Final Consistency Check

Verify new pipeline order appears correctly:
```
STAGE 1   → Content Map + KU + Coverage
STAGE 2   → Outline Full (Coverage Gate)
STAGE 3   → Slide Generation Prompts ← NEW POSITION
STAGE 4A  → Universal JSON (batch)
STAGE 4B  → Banana-ready JSON (per-slide)
```

## Todo List

- [x] Run grep to verify no old references remain ✓
- [x] Run through test checklist ✓
- [x] Verify documentation consistency ✓
- [x] Cross-reference validation ✓
- [x] Final review ✓

## Success Criteria

- [x] No "Stage 3A", "Stage 3B", "PHẦN D" references remain ✓
- [x] STAGE 3 documented with 3 sub-phases ✓
- [x] Pipeline order correct in all files ✓
- [x] All ToC links work ✓

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Missed references | Medium | Low | Systematic grep check |
| Broken ToC links | Low | Low | Manual click-through test |

## Next Steps

- Plan complete after this phase ✓
- Ready for implementation ✓

---

## Completion Summary

**Phase 03 completed:** 2026-01-17

**Validation Results:**
- All old references (Stage 3A, Stage 3B, PHẦN D) removed
- New pipeline order verified in all docs
- STAGE 3 spec has 3 sub-phases (3.1, 3.2, 3.3)
- Documentation consistency confirmed

---

*Phase updated: 2026-01-17 (post-validation)*
*Phase COMPLETE: 2026-01-17*

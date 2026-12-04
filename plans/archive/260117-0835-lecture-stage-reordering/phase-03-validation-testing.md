# Phase 03: Validation & Testing

**Parent:** [plan.md](./plan.md)
**Priority:** P1
**Status:** Complete (2026-01-17)
**Effort:** 0.5h

---

## Overview

Kiểm tra tính nhất quán và đầy đủ sau khi reorder LECTURE pipeline stages.

## Validation Scope

### 1. Stage Numbering Consistency

Verify across all 4 files:

| File | Check |
|------|-------|
| `01_MASTER_SPEC.md` | Stage references match new order |
| `02_PROMPTS.md` | All Stage headers correct, section order correct |
| `03_BANANA_MAPPING.md` | Stage 4A/4B references (not 3A/3B) |
| `04_SLIDE_DESIGN_AND_GEM_KB.md` | §16 = STAGE 3, cross-refs updated |
| `README.md` | Pipeline diagram, summary table, commands |

### 2. Field Count Verification

Confirm LECTURE Stage 2B has exactly **16 fields**:

```
1. Title
2. Slide type
3. Session
4. Section
5. Learning objective
6. Covered KUs
7. Bullets (On-slide)
8. Notes elaboration
9. Speaker Notes Script
10. Density level
11. Definition box
12. Remember box
13. Key terms
14. Mini-check / Common mistakes
15. Visual suggestion
16. Sources
```

### 3. Pipeline Flow Verification

```
STAGE 1   → STAGE 1.1 → STAGE 2A → STAGE 2B → STAGE 3 → STAGE 4A/4B
   ↓           ↓           ↓          ↓          ↓          ↓
Content    Visual     Skeleton   Content   Slide Gen    JSON
Analysis  Inventory   Coverage   Detail    Prompts    Output
```

### 4. Cross-Reference Check

Search patterns to verify:
- `Stage 3A` → Should NOT exist (now 4A)
- `Stage 3B` → Should NOT exist (now 4B)
- `STAGE 3A` → Should NOT exist
- `STAGE 3B` → Should NOT exist
- Old `Stage 4` references → Should be Stage 3 or 4A/4B

## Validation Commands

```bash
# Check for old Stage 3A/3B references
grep -r "Stage 3A" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
grep -r "Stage 3B" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
grep -r "STAGE 3A" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
grep -r "STAGE 3B" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/

# Check Stage 4 context (should be 4A/4B only)
grep -r "Stage 4[^AB]" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
```

## Todo List

- [x] Run consistency check across all files
- [x] Verify 16-field count in Phase 3.1 matches Stage 2B
- [x] Verify pipeline flow in README diagram
- [x] Search for stale Stage references
- [x] Fix any inconsistencies found
- [x] Final review

## Validation Checklist

### Numbering
- [x] No "Stage 3A" in any file
- [x] No "Stage 3B" in any file
- [x] "Stage 3" = Slide Generation Prompts
- [x] "Stage 4A" = Universal JSON
- [x] "Stage 4B" = Banana-ready JSON

### Content
- [x] Phase 3.1 has exactly 16 fields
- [x] Field names match 02_PROMPTS.md Stage 2B
- [x] Design values in Phase 3.2 are complete

### Documentation
- [x] README pipeline diagram correct
- [x] README summary table correct
- [x] README Quick Start commands correct
- [x] All internal links work

## Success Criteria

- [x] Zero stale Stage references found
- [x] Pipeline order verified: 1 → 1.1 → 2A → 2B → 3 → 4A/4B
- [x] 16 fields confirmed in Phase 3.1
- [x] All documentation consistent

## Known Differences from PRESENTATION

| Aspect | PRESENTATION | LECTURE | Verified |
|--------|--------------|---------|----------|
| Stage 2 structure | Single Stage 2 | Split 2A/2B | [x] |
| Field count | 29 fields | 16 fields | [x] |
| Spec location | §17.7 in MASTER_SPEC | §16 in 04_SLIDE_DESIGN | [x] |

## Validation Summary

**Date:** 2026-01-17
**Status:** PASS

### Checks Performed
- [x] Stage numbering consistency
- [x] Field count (16 fields)
- [x] Pipeline flow
- [x] Cross-references

### Issues Found
- README.md: 3 stale references (STAGE 3A, STAGE 3B, old STAGE 4) - FIXED
- 02_PROMPTS.md: 1 stale reference (STAGE 3A JSON) - FIXED

### Fixes Applied
- Updated all Stage 3A → 4A references
- Updated all Stage 3B → 4B references
- Reordered Stage 4 → Stage 3 (Slide Gen Prompts)
- Updated pipeline diagrams and summary tables

### Final Status
COMPLETE

## Report Template

After validation, document:

```markdown
## Validation Summary

**Date:** 2026-01-17
**Status:** [PASS/FAIL]

### Checks Performed
- [ ] Stage numbering consistency
- [ ] Field count (16 fields)
- [ ] Pipeline flow
- [ ] Cross-references

### Issues Found
[List any issues]

### Fixes Applied
[List fixes if any]

### Final Status
[COMPLETE/NEEDS REVIEW]
```

---

*Phase created: 2026-01-17*

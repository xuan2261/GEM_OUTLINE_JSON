# Phase 4: Validation & Testing

**Priority:** P1 | **Status:** pending | **Effort:** 0.5h

## Overview

Test optimized package in Google AI Studio with Gemini Gem. Compare output quality before/after optimization.

## Key Insights

- Must validate Gem still follows all rules
- Coverage-First compliance is critical
- VISUAL LOCK behavior must be preserved
- JSON output format must match schema

## Requirements

### Functional
- Gem produces correct output for all stages
- No regression in output quality
- All cross-references accessible

### Non-Functional
- Response time acceptable
- Token usage reasonable

## Test Plan

### Pre-Test Setup

1. **Backup comparison baseline:**
   - Run Stage 1 with ORIGINAL package
   - Save output as `baseline_stage1.md`
   - Run Stage 2A with ORIGINAL package
   - Save output as `baseline_stage2a.md`

2. **Prepare test document:**
   - Use existing test document from previous runs
   - Or use: simple 10-page lecture PDF

### Test Cases

| ID | Test | Expected Result | Status |
|----|------|-----------------|--------|
| T1 | Upload optimized package to Gem | All files accepted | [ ] |
| T2 | RUN STAGE 1 | 5 outputs: Content Map, KU List, Glossary, Coverage Matrix, FinalN | [ ] |
| T3 | RUN STAGE 2A | Skeleton Outline with KU mapping | [ ] |
| T4 | RUN STAGE 2B | Content expansion with speaker notes | [ ] |
| T5 | RUN STAGE 3A | Valid Universal JSON | [ ] |
| T6 | Check VISUAL LOCK | visualSpec fields present, mode correct | [ ] |
| T7 | Check Coverage Gate | Pending KU = 0 | [ ] |
| T8 | Cross-reference access | Gem mentions MASTER_SPEC sections correctly | [ ] |

### Comparison Checklist

| Aspect | Baseline | Optimized | Pass? |
|--------|----------|-----------|-------|
| KU count matches | | | [ ] |
| Slide count reasonable | | | [ ] |
| VISUAL LOCK applied | | | [ ] |
| JSON schema valid | | | [ ] |
| Speaker notes present | | | [ ] |
| Coverage = 100% | | | [ ] |

## Implementation Steps

### Step 1: Create Baseline (Before Optimization)

```
1. Open Google AI Studio
2. Create new Gem "Lecture Hall EDU - Baseline"
3. Upload ORIGINAL package files
4. Run: "RUN STAGE 1" with test document
5. Save output
6. Run: "RUN STAGE 2A"
7. Save output
```

### Step 2: Test Optimized Package

```
1. Create new Gem "Lecture Hall EDU - v4.2.0"
2. Upload OPTIMIZED package files (in order):
   - 01_MASTER_SPEC.md
   - 02_PROMPTS.md
   - 04_SLIDE_KNOWLEDGE_BASE.md (or 04 + 04a)
   - 03_BANANA_MAPPING.md
3. Run same tests as baseline
4. Compare outputs
```

### Step 3: Validate Cross-References

Test prompt:
```
What does Section 11 (VISUAL LOCK) say about reproduce mode?
```

Expected: Gem correctly describes reproduce mode from MASTER_SPEC.

### Step 4: Document Results

Create test report:
```markdown
# Optimization Test Report

Date: 2026-01-17
Package Version: 4.2.0

## Summary
- Tests passed: X/8
- Regressions: [list any]

## Comparison
[paste comparison table]

## Issues Found
[list any issues]

## Recommendation
[ ] Ready for production
[ ] Needs fixes (see issues)
```

## Rollback Procedure

If optimization causes issues:

```bash
# Restore from backup
rm -rf GEM_LECTURE_PACKAGE_V4_OPTIMIZED
cp -r GEM_LECTURE_PACKAGE_V4_BACKUP GEM_LECTURE_PACKAGE_V4_OPTIMIZED

# Or restore from git
git checkout HEAD -- GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
```

## Todo List

- [ ] Create baseline outputs with original package
- [ ] Upload optimized package to new Gem
- [ ] Run T1: Upload test
- [ ] Run T2: Stage 1 test
- [ ] Run T3: Stage 2A test
- [ ] Run T4: Stage 2B test
- [ ] Run T5: Stage 3A test
- [ ] Run T6: VISUAL LOCK test
- [ ] Run T7: Coverage Gate test
- [ ] Run T8: Cross-reference test
- [ ] Complete comparison checklist
- [ ] Document test report
- [ ] Decision: ship or rollback

## Success Criteria

- [ ] All 8 tests pass
- [ ] No regressions vs baseline
- [ ] Output quality maintained or improved
- [ ] Token usage not significantly increased

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Test document unavailable | Medium | Use any lecture PDF |
| AI Studio down | Low | Wait and retry |
| Subtle regression | High | Careful output comparison |

## Next Steps

If all tests pass:
1. Delete backup folder
2. Commit optimized package
3. Update changelog
4. Notify stakeholders

If tests fail:
1. Identify failing component
2. Rollback or fix
3. Re-run tests

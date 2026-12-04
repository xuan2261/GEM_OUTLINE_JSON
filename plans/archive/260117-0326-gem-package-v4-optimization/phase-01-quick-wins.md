# Phase 1: Quick Wins (Low Risk)

**Priority:** P1 | **Status:** ✅ DONE | **Effort:** 1h | **Completed:** 2026-01-17

## Context Links
- Parent: [plan.md](./plan.md)
- Next: [phase-02-cross-references.md](./phase-02-cross-references.md)

## Overview

Remove obvious duplicates and sync version numbers. Low-risk changes with immediate impact.

**Validated decisions:**
- Version: **v4.2.0**
- README: **Summary table only** (not full commands)
- Backup: **Git commit** before changes

## Key Insights

- README contains duplicate "LỆNH COPY-PASTE" section (~200 lines) → keep summary table only
- 02_PROMPTS has duplicate "RÚT GỌN" section (~170 lines) → remove
- Version inconsistency → sync all to v4.2.0
- No file summaries → add 1-sentence summary headers

## Related Code Files

| Action | File |
|--------|------|
| Modify | `README.md` - remove duplicate commands, keep summary table |
| Modify | `02_PROMPTS.md` - remove RÚT GỌN section |
| Modify | All files - sync version to v4.2.0 |

## Implementation Steps

### Step 0: Git Backup
```bash
cd d:/NCKH_2025/GEM_OUTLINE_JSON
git add -A && git commit -m "backup: before GEM package optimization v4.2.0"
```

### Step 1: Update README.md
1. Remove "LỆNH COPY-PASTE CHO TỪNG BƯỚC" section (line ~270-475)
2. Keep SUMMARY TABLE (line ~95-107)
3. Replace with summary table + link:
```markdown
## LỆNH CHI TIẾT
> 📝 Xem đầy đủ các lệnh copy-paste tại: `02_PROMPTS.md`

| Stage | Command | Ref |
|-------|---------|-----|
| 1 | `RUN STAGE 1` | 02_PROMPTS.md |
| 2A | `RUN STAGE 2A` | 02_PROMPTS.md |
| 2B | `RUN STAGE 2B` | 02_PROMPTS.md |
| 3A | `RUN STAGE 3A` | 02_PROMPTS.md |
| 3B | `RUN STAGE 3B for Slide X` | 02_PROMPTS.md |
```

### Step 2: Remove Duplicate from 02_PROMPTS.md
1. Locate "RUT GON" section (if exists)
2. Remove if duplicates content from 01_MASTER_SPEC

### Step 4: Sync Version Numbers
Update all files to consistent version:
```
Version: 4.2.0 | Updated: 2026-01-17
```

Files to update:
- `README.md`: v4.1.0 -> v4.2.0
- `01_MASTER_SPEC.md`: add version header
- `04_SLIDE_GEN_KB.md`: v4.0.2 -> v4.2.0
- `04a_SLIDE_DESIGN_GENERIC.md`: v4.0.1 -> v4.2.0
- `03_BANANA_MAPPING.md`: verify/update version

### Step 5: Add File Summary Headers
Add after title in each file:

**01_MASTER_SPEC.md:**
```markdown
> **Summary:** Core specification - SSOT for all rules, pipeline, JSON schema, design system.
```

**02_PROMPTS.md:**
```markdown
> **Summary:** Copy-paste prompts for Stage 1/1.1/2A/2B/3A/3B/4. Reference: 01_MASTER_SPEC.md
```

**03_BANANA_MAPPING.md:**
```markdown
> **Summary:** Universal JSON to Banana JSON conversion rules and field mapping.
```

**04_SLIDE_GEN_KB.md:**
```markdown
> **Summary:** Gem-specific integration (sections 16-17). Prerequisites: 04a for generic design.
```

**04a_SLIDE_DESIGN_GENERIC.md:**
```markdown
> **Summary:** Universal slide design principles (sections 1-15). Platform-agnostic.
```

## Todo List

- [ ] Create backup of original package
- [ ] Remove duplicate copy-paste section from README (~200 lines)
- [ ] Remove duplicate RUT GON section from 02_PROMPTS if present
- [ ] Update README.md version to v4.2.0
- [ ] Update 01_MASTER_SPEC.md version header
- [ ] Update 04_SLIDE_GEN_KB.md version to v4.2.0
- [ ] Update 04a_SLIDE_DESIGN_GENERIC.md version to v4.2.0
- [ ] Update 03_BANANA_MAPPING.md version
- [ ] Add summary header to all 5 uploadable files
- [ ] Verify no content lost

## Success Criteria

- [ ] ~370 lines removed (200 README + 170 PROMPTS duplicates)
- [ ] All files show v4.2.0
- [ ] Each file has summary header
- [ ] All original unique content preserved

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Remove wrong content | High | Backup first, diff after |
| Break Gem references | Medium | Test in AI Studio |

## Next Steps

Proceed to Phase 2: Cross-Reference Optimization

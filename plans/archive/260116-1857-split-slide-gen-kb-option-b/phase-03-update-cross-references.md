---
phase: 3
title: "Update Cross-References"
status: completed
priority: P1
effort: 45m
reviewed: 2026-01-16
review_score: 9/10
---

# Phase 03: Update Cross-References

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Dependencies:** [Phase 01](./phase-01-extract-generic-content.md), [Phase 02](./phase-02-trim-gem-specific.md) must complete first
- **Affected Files:** README.md, 01_MASTER_SPEC.md, 02_PROMPTS.md

## Overview

Update all references to `04_SLIDE_GEN_KB.md` in package files. Add `04a_SLIDE_DESIGN_GENERIC.md` to file structure documentation.

## Key Insights

From dependency analysis:
- **README.md:** 5 references to `04_SLIDE_GEN_KB.md`
- **01_MASTER_SPEC.md:** 1 reference (line 993-994)
- **02_PROMPTS.md:** 1 reference (line 255)
- Risk: LOW — straightforward text replacements

## Requirements

### Functional
- Update README file structure table (4 files → 5 files)
- Update README upload instructions
- Clarify which file to use for what purpose
- Update MASTER_SPEC reference to mention both files
- Update PROMPTS reference

### Non-Functional
- Maintain consistent formatting
- Keep Vietnamese language in README

## Related Code Files

| Action | File Path |
|--------|-----------|
| MODIFY | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md` |
| MODIFY | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` |
| MODIFY | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md` |

## Implementation Steps

### Step 1: Update README.md — File Structure Table (line 9-17)

**Current (lines 9-17):**
```markdown
## CẤU TRÚC (4 FILES)

| # | File | Nội dung | Upload Gem |
|---|------|----------|:----------:|
| 1 | `01_MASTER_SPEC.md` | Spec chính (**Stage 2A/2B**, **Oral Scripts**, Full Style JSON) | ✅ |
| 2 | `02_PROMPTS.md` | Stage prompts (1, 2, 3A, 3B) | ✅ |
| 3 | `03_BANANA_MAPPING.md` | Universal JSON → Banana JSON | ✅ |
| 4 | `04_SLIDE_GEN_KB.md` | KB for Slide Generation Prompts | ✅ |
| - | `README.md` | Hướng dẫn này | ❌ |
```

**Replace with:**
```markdown
## CẤU TRÚC (5 FILES)

| # | File | Nội dung | Upload Gem |
|---|------|----------|:----------:|
| 1 | `01_MASTER_SPEC.md` | Spec chính (**Stage 2A/2B**, **Oral Scripts**, Full Style JSON) | ✅ |
| 2 | `02_PROMPTS.md` | Stage prompts (1, 2, 3A, 3B) | ✅ |
| 3 | `03_BANANA_MAPPING.md` | Universal JSON → Banana JSON | ✅ |
| 4 | `04_SLIDE_GEN_KB.md` | KB Gem Integration (§16-17) | ✅ |
| 4a | `04a_SLIDE_DESIGN_GENERIC.md` | KB Generic Slide Design (§1-15) | ⚪ Optional |
| - | `README.md` | Hướng dẫn này | ❌ |

> **Note:** File 04a chứa nguyên tắc thiết kế slide chung, có thể upload nếu cần tham khảo thêm.
```

### Step 2: Update README.md — Upload Instructions (lines 227-237)

**Current (lines 229-237):**
```markdown
| # | File | Mục đích |
|---|------|----------|
| 1 | `01_MASTER_SPEC.md` | Spec chính (pipeline, rules, JSON schema, Design System) |
| 2 | `02_PROMPTS.md` | Stage prompts và commands |
| 3 | `03_BANANA_MAPPING.md` | Chuyển đổi Universal JSON → Banana JSON |
| 4 | `04_SLIDE_GEN_KB.md` | Knowledge Base cho Slide Generation Prompts |
```

**Replace with:**
```markdown
| # | File | Mục đích |
|---|------|----------|
| 1 | `01_MASTER_SPEC.md` | Spec chính (pipeline, rules, JSON schema, Design System) |
| 2 | `02_PROMPTS.md` | Stage prompts và commands |
| 3 | `03_BANANA_MAPPING.md` | Chuyển đổi Universal JSON → Banana JSON |
| 4 | `04_SLIDE_GEN_KB.md` | Gem Integration (Master Template §16, Gem Ecosystem §17) |
| 4a | `04a_SLIDE_DESIGN_GENERIC.md` | (Optional) Generic Slide Design KB (§1-15) |
```

### Step 3: Update README.md — Pipeline Reference (line 88)

**Current (line 88):**
```markdown
║  Reference: 04_SLIDE_GEN_KB.md (Master Template §16, Gem Integration §17)║
```

**No change needed** — already references §16 and §17 correctly.

### Step 4: Update 01_MASTER_SPEC.md (find reference around line 993-994)

Search for reference to `04_SLIDE_GEN_KB.md` and update context if needed.

Likely change:
```markdown
# Before
Reference: 04_SLIDE_GEN_KB.md

# After
Reference: 04_SLIDE_GEN_KB.md (§16-17 Gem Integration)
For generic slide design: see 04a_SLIDE_DESIGN_GENERIC.md (§1-15)
```

### Step 5: Update 02_PROMPTS.md (find reference around line 255)

Search for reference and add clarification if needed.

### Step 6: Update CHANGELOG in README.md

Add new entry at top of CHANGELOG section:

```markdown
### v4.2.1 (2026-01-16)
- **REFACTORED:** Split `04_SLIDE_GEN_KB.md` into two files:
  - `04a_SLIDE_DESIGN_GENERIC.md` — Generic slide design KB (§1-15)
  - `04_SLIDE_GEN_KB.md` — Gem-specific integration (§16-17)
- **OPTIMIZED:** Reduced Gem context size by ~45% (remove generic content)
```

## Todo List

- [ ] Update README file structure table (4 → 5 files)
- [ ] Add note explaining 04a is optional
- [ ] Update README upload instructions table
- [ ] Update README CHANGELOG
- [ ] Find and update 01_MASTER_SPEC.md reference
- [ ] Find and update 02_PROMPTS.md reference
- [ ] Verify no broken links with grep check
- [ ] Test markdown rendering

## Success Criteria

- [ ] README shows 5 files in structure
- [ ] 04a marked as optional in upload table
- [ ] CHANGELOG updated with v4.2.1 entry
- [ ] All references to 04_SLIDE_GEN_KB.md clarified
- [ ] No broken cross-references

## Risk Assessment

| Risk | Level | Mitigation |
|------|-------|------------|
| Missing reference | LOW | Grep all *.md files for "04_SLIDE" |
| Incorrect line numbers | MEDIUM | Re-read files before editing |
| Breaking existing workflows | LOW | 04 file still exists, just trimmed |

## Verification Commands

After implementation, run:
```bash
# Check all references to 04_SLIDE
grep -r "04_SLIDE" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/

# Check all references to 04a
grep -r "04a_SLIDE" GEM_LECTURE_PACKAGE_V4_OPTIMIZED/

# Verify file exists
ls -la GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04*.md
```

## Next Steps

After completion:
1. Run verification commands
2. Test Gem upload with new file structure
3. Mark plan as completed

---

*Phase 03 | Created: 2026-01-16*

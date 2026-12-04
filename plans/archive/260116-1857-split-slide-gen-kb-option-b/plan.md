---
title: "Split 04_SLIDE_GEN_KB.md - Option B"
description: "Extract generic slide design KB to separate file, keep Gem-specific content"
status: completed
priority: P1
effort: 2h
branch: master
tags: [refactor, optimization, gem-package, documentation]
created: 2026-01-16
---

# Split 04_SLIDE_GEN_KB.md - Option B

## Overview

**Problem:** `04_SLIDE_GEN_KB.md` is 1252 lines, ~45% generic content (sections 1-15) not Gem-specific. This bloats Gem context and duplicates info.

**Solution:** Split into two files:
- `04a_SLIDE_DESIGN_GENERIC.md` — Generic slide design KB (sections 1-15, lines 1-569)
- `04_SLIDE_GEN_KB.md` — Gem-specific content only (sections 16-17, lines 571-1252)

## Target Package

`d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`

## Phases

| # | Phase | Status | Effort | Description |
|---|-------|--------|--------|-------------|
| 1 | [Extract Generic Content](./phase-01-extract-generic-content.md) | completed | 45m | Extract sections 1-15 to 04a_SLIDE_DESIGN_GENERIC.md |
| 2 | [Trim Gem-Specific](./phase-02-trim-gem-specific.md) | ✅ completed | 30m | Update 04_SLIDE_GEN_KB.md header/footer, keep sections 16-17 |
| 3 | [Update Cross-References](./phase-03-update-cross-references.md) | ✅ completed | 45m | Update README, MASTER_SPEC, PROMPTS references |

## Key Decisions

1. **Section numbering:** Keep section 16/17 numbering for backward compatibility
2. **Quick Reference Card (lines 1227-1252):** Keep with Gem file (Gem-specific)
3. **Master Prompt Template (section 16):** Keep with Gem file (integration template)
4. **File naming:** `04a_SLIDE_DESIGN_GENERIC.md` for generic, keep `04_SLIDE_GEN_KB.md` for Gem
5. **README upload:** Update to show 5 files (add 04a as optional reference)

## File Structure After Split

```
GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
├── 01_MASTER_SPEC.md          (unchanged)
├── 02_PROMPTS.md              (unchanged)
├── 03_BANANA_MAPPING.md       (unchanged)
├── 04_SLIDE_GEN_KB.md         (trimmed: sections 16-17 only, ~680 lines)
├── 04a_SLIDE_DESIGN_GENERIC.md (NEW: sections 1-15, ~570 lines)
└── README.md                  (updated references)
```

## Success Criteria

- [ ] 04a file contains sections 1-15 with proper header/footer
- [ ] 04 file contains sections 16-17 with updated header referencing 04a
- [ ] All cross-references in README, MASTER_SPEC, PROMPTS updated
- [ ] No broken internal links
- [ ] Total line count preserved (~1252 lines across both files)

## Risk Assessment

| Risk | Level | Mitigation |
|------|-------|------------|
| Broken cross-refs | LOW | Grep all references before/after |
| Missing content | LOW | Verify line counts match original |
| Section numbering confusion | LOW | Keep original section numbers |

---

## Validation Summary

**Validated:** 2026-01-16
**Questions asked:** 4

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Section numbering | Keep §16/§17 (backward compatible) |
| Upload structure | 5 files (04a as optional) |
| Version bump | Yes — 04_SLIDE_GEN_KB → v4.0.2, package → v4.2.1 |
| Scope | **Expanded** — Split + update §17 with new fields |

### Action Items (Based on Validation)

- [ ] **NEW:** Update §17 with missing fields from v4.2.0:
  - `contentBorderZone` in §17.9 (Design System Enforcement)
  - `signatureZone` in §17.9
  - `guidingQuestions` mapping (new subsection §17.X)
  - `selfReadingHint` mapping (new subsection §17.X)

### Updated Effort Estimate

| Phase | Original | Updated |
|-------|----------|---------|
| Phase 01: Extract Generic | 45m | 45m |
| Phase 02: Trim + **Update §17** | 30m | **60m** |
| Phase 03: Cross-References | 45m | 45m |
| **Total** | 2h | **2.5h** |

---

*Plan created: 2026-01-16*
*Validated: 2026-01-16*

---
title: "GEM_PRESENTATION_PACKAGE Restructure v5"
description: "Consolidate 32+ markdown files into 7 flat modular files with Stage 2 emphasis"
status: completed
priority: P2
effort: 4h
branch: main
tags: [restructure, documentation, gem-package, consolidation]
created: 2026-01-12
completed: 2026-01-12
---

# GEM_PRESENTATION_PACKAGE Restructure Plan

## Overview

Restructure GEM_PRESENTATION_PACKAGE from 32+ scattered markdown files across 4 directories into 7 flat modular files. Key goals:
- Reduce Gem Knowledge uploads from 7+ to 4 required files
- Eliminate 80% content duplication
- Emphasize Stage 2 Coverage Gate with ⭐⭐⭐ symbols
- Archive v3.6.2 and LEGACY_v3 separately

## Current State

```
GEM_PRESENTATION_PACKAGE_UNIFIED/
├── CURRENT_v4_0/         # 12 files, ~2048 lines
├── CURRENT_v3_6_2/       # Duplicate of v4.0 (80% overlap)
├── LEGACY_v3/            # Outdated, no longer needed
├── SUPPORT/              # Tools + 5 docs
├── HUONG_DAN_SU_DUNG_CHI_TIET.md
└── START_HERE.md
```

## Target State

```
GEM_PRESENTATION_PACKAGE_v5/
├── 01_MASTER_SPEC.md       (~1000 lines) - SPEC + CORE_RULES + CHECKLIST
├── 02_PROMPTS_TEMPLATES.md (~300 lines)  - All stage prompts
├── 03_DESIGN_SYSTEM.md     (~400 lines)  - Color + Layout + Accessibility
├── 04_BANANA_MAPPING.md    (~200 lines)  - JSON conversion
├── 05_TROUBLESHOOTING.md   (~250 lines)  - Errors + fixes
├── 06_EXAMPLES.md          (~300 lines)  - Slide examples
├── 07_QUICK_START.md       (~100 lines)  - Entry point
├── tools/                  - CLI tools (kept as-is)
└── _archive/               - v3.6.2 + legacy
```

## Gem Knowledge Upload List

| # | File | Required |
|---|------|----------|
| 1 | 01_MASTER_SPEC.md | ✅ Yes |
| 2 | 02_PROMPTS_TEMPLATES.md | ✅ Yes |
| 3 | 03_DESIGN_SYSTEM.md | ✅ Yes |
| 4 | 04_BANANA_MAPPING.md | ✅ Yes |
| 5 | 06_EXAMPLES.md | Optional |

**Total: 4 required files** (down from 7+)

---

## Implementation Phases

| Phase | Description | Status | Progress | File |
|-------|-------------|--------|----------|------|
| 1 | Preparation & Archive | completed | 100% | [phase-01-preparation-archive.md](./phase-01-preparation-archive.md) |
| 2 | File Merge & Creation | completed | 100% | [phase-02-file-merge.md](./phase-02-file-merge.md) |
| 3 | Enhancement & Validation | completed | 100% | [phase-03-enhancement-validation.md](./phase-03-enhancement-validation.md) |
| 4 | Testing & Cleanup | completed | 100% | [phase-04-testing-cleanup.md](./phase-04-testing-cleanup.md) |

---

## File Mapping Summary

| Source File | Target |
|-------------|--------|
| UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md | 01_MASTER_SPEC.md |
| CORE_RULES_v4_0.md | 01_MASTER_SPEC.md |
| EXECUTION_CHECKLIST_v4_0.md | 01_MASTER_SPEC.md |
| LAYOUT_FORMULAS_v4_0.md | 03_DESIGN_SYSTEM.md |
| COLOR_PALETTES_v4_0.md | 03_DESIGN_SYSTEM.md |
| COLOR_SLIDES_GUIDE_v4_0.md | 03_DESIGN_SYSTEM.md |
| ACCESSIBILITY_GUIDE.md | 03_DESIGN_SYSTEM.md |
| PROMPT_TEMPLATES_EDU_v4_0.md | 02_PROMPTS_TEMPLATES.md |
| prompt_templates_v4_0.txt | 02_PROMPTS_TEMPLATES.md |
| UNIVERSAL_JSON_TO_BANANA_JSON.md | 04_BANANA_MAPPING.md |
| TROUBLESHOOTING.md | 05_TROUBLESHOOTING.md |
| EXAMPLES.md | 06_EXAMPLES.md |
| GEM_SETUP_GUIDE_VI_v4_0.md | 07_QUICK_START.md |
| QUICK_START_PACKAGE_v4_0.md | 07_QUICK_START.md |

---

## References

- [Brainstorm Report](../reports/brainstorm-260112-0657-gem-package-restructure.md)
- [Research: Merge Strategies](./research/researcher-01-merge-strategies.md)
- [Research: Stage Emphasis](./research/researcher-02-stage-emphasis.md)

---

## Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Files to upload to Gem | 7+ | 4 |
| Total markdown files | 32+ | 7 + archive |
| Duplicate content | 80% | 0% |
| Stage 2 emphasis | Low | High (⭐⭐⭐) |

---

## Validation Summary

**Validated:** 2026-01-12
**Questions asked:** 6

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Version numbering | **v5.0.0** - New major version |
| Old folder handling | **Keep as _deprecated** - Rename, không xóa |
| 01_MASTER_SPEC.md size | **Keep as-is** (~1000 lines) - Monitor khi sử dụng |
| Documentation language | **Vietnamese** - Giữ nguyên tiếng Việt |
| CLI testing | **Full test suite** - Tạo test với Jest/Mocha |
| START_HERE.md | **Remove** - 07_QUICK_START.md làm entry point |

### Action Items

- [x] Update package.json version to 5.0.0 in Phase 4
- [x] Rename old folder to `GEM_PRESENTATION_PACKAGE_UNIFIED_deprecated` instead of delete
- [x] Create full test suite for CLI tools (Phase 4 extended)
- [x] Delete START_HERE.md (not archive)

---

## Completion Summary

**Completed:** 2026-01-12
**Final Score:** 9.5/10 (Code Review)
**Tests:** 24/24 passed (100%)

### Deliverables

| File | Lines | Purpose |
|------|-------|---------|
| 01_MASTER_SPEC.md | 686 | SPEC + CORE_RULES + CHECKLIST |
| 02_PROMPTS_TEMPLATES.md | 316 | All stage prompts |
| 03_DESIGN_SYSTEM.md | 466 | Color + Layout + Accessibility |
| 04_BANANA_MAPPING.md | 191 | JSON conversion |
| 05_TROUBLESHOOTING.md | 221 | Errors + fixes |
| 06_EXAMPLES.md | 348 | Slide examples |
| 07_QUICK_START.md | 282 | Entry point |
| README.md | 82 | Package overview |

### Key Achievements

- Reduced upload files: 7+ → 4 required
- Eliminated 80% content duplication
- Added Stage 2 ⭐⭐⭐ emphasis in 3+ files
- CLI tools preserved in `tools/`
- Legacy archived in `_archive/`

---
title: "GEM Package V4 Optimization"
description: "Reduce redundancy ~15-20%, sync versions, improve maintainability"
status: "in-progress — Phases 1–3 done; automated linter + golden set added; live Gem run pending"
priority: P2
effort: 4h
branch: master
tags: [documentation, optimization, dry, gemini-gem]
created: 2026-01-17
validated: 2026-01-17
---

# GEM Package V4 Optimization Plan

## Overview

Optimize GEM_LECTURE_PACKAGE_V4_OPTIMIZED to reduce ~600-700 lines of redundancy while maintaining Gemini Gem compatibility.

**Current State:** 6 files, ~4,300 lines, 151KB (~38K tokens)
**Target:** ~3,600 lines (-16%), consistent versioning, better cross-references

## Validated Decisions

| Decision | Value |
|----------|-------|
| Target Version | **v4.2.0** |
| File Merge | 04 + 04a → `04_SLIDE_DESIGN_AND_GEM_KB.md` |
| README Commands | Summary table only |
| CHANGELOG | Keep in README |
| Gem Priority | Add priority block |
| Anchor IDs | All 18 sections |
| Backup | Git commit before changes |
| Testing | Full Gem test in AI Studio |

## Package Files (After Optimization)

| File | Est. Lines | Role |
|------|------------|------|
| `01_MASTER_SPEC.md` | ~1,450 | Core spec (SSOT) + Gem Priority + Anchor IDs |
| `02_PROMPTS.md` | ~530 | Stage prompts |
| `03_BANANA_MAPPING.md` | ~180 | JSON conversion |
| `04_SLIDE_DESIGN_AND_GEM_KB.md` | ~450 | Merged: Design (§1-15) + Gem (§16-18) |
| `README.md` | ~380 | User guide (updated) |
| **TOTAL** | **~2,990** | **-30% from 4,300** |

## Phases

| Phase | Description | Effort | Status |
|-------|-------------|--------|--------|
| [Phase 1](./phase-01-quick-wins.md) | Quick wins: remove duplicates, sync v4.2.0 | 1h | ✅ DONE |
| [Phase 2](./phase-02-cross-references.md) | Add all anchor IDs, cross-references | 1.5h | ✅ DONE |
| [Phase 3](./phase-03-structural-improvements.md) | Merge 04+04a, add Gem Priority block | 1h | ✅ DONE |
| [Phase 4](./phase-04-validation-testing.md) | Full Gem test in AI Studio | 0.5h | ⏳ USER ACTION |

## Key Dependencies

- Git commit before changes (backup strategy)
- Gemini may not follow markdown links - keep critical rules inline
- Must preserve all spec content for Gem functionality

## Success Criteria

- [ ] Total lines reduced by 20-25%
- [ ] Version consistent v4.2.0 across all files
- [ ] No duplicate copy-paste command blocks
- [ ] All 18 sections have anchor IDs
- [ ] Files merged: 04 + 04a → 04_SLIDE_DESIGN_AND_GEM_KB.md
- [ ] Gem Priority block added
- [ ] Gem output quality unchanged (validated in AI Studio)

## Risk Mitigation

- Git commit before any changes
- Test after each phase
- Keep strategic duplication for Gem-critical content
- Full rollback available via git

## Research Reports

- [DRY Optimization](./research/researcher-01-dry-optimization.md)
- [Gemini Gem Constraints](./research/researcher-02-gemini-gem-constraints.md)

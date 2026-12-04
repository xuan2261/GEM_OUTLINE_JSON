---
title: "visualSpec Risk Mitigation"
description: "Clarify visualSpec purpose, add renderDescription, optional Mermaid export"
status: completed
priority: P1
effort: 3h
branch: master
tags: [spec, visual, mermaid, documentation]
created: 2026-01-16
---

# visualSpec Risk Mitigation Plan

## Problem Statement

Current GEM spec uses `visualSpec` with JSON nodes/edges for diagrams. However:
1. **Nano Banana Pro (2025)** outputs static images, NOT native Google Slides objects
2. **visualSpec JSON** is NOT parsed directly by Nano Banana - only reads `description` text
3. AI effort generating nodes/edges currently has **documentation value only**

## Solution: Option D (Hybrid Approach)

Keep both description + visualSpec + optional mermaid:
- Clarify visualSpec = documentation only
- Add `renderDescription` field for Nano Banana
- Add optional `mermaidExport` for precise rendering

## Phases

| Phase | Title | Effort | Status |
|-------|-------|--------|--------|
| 1 | [Spec Clarification](./phase-01-spec-clarification.md) | 1h | **DONE** (2026-01-16 22:00) |
| 2 | [Banana Mapping Update](./phase-02-banana-mapping-update.md) | 45m | **DONE** (2026-01-16 22:23) |
| 3 | [Optional Mermaid Export](./phase-03-mermaid-export.md) | 45m | **DONE** (2026-01-17 02:50) |
| 4 | [Documentation Update](./phase-04-documentation-update.md) | 30m | **DONE** (2026-01-17 03:05) |

## Files to Modify

- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` (§11 visualSpec)
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`
- `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md` (§13 Structured Visual Spec)
- `GEM_PRESENTATION_PACKAGE_v5/04_BANANA_MAPPING.md`

## Success Criteria

- [x] visualSpec purpose clearly documented as "documentation only"
- [x] `_purpose` field added to visualSpec schema
- [x] `renderDescription` field added for Nano Banana
- [x] Optional `mermaidExport` field documented
- [x] Backward compatibility maintained
- [x] Banana Mapping updated with new field templates

## Research References

- `research/researcher-01-mermaid-integration.md`
- `research/researcher-02-text-to-diagram-tools.md`
- `plans/reports/brainstorm-260116-2029-visualspec-risk-analysis.md`

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Breaking existing JSON | Low | High | Additive changes only |
| Confusion about purpose | Medium | Medium | Clear documentation |
| Token cost increase | Low | Low | Optional fields |

---

## Validation Summary

**Validated:** 2026-01-16 21:35
**Questions asked:** 6

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Package scope | **V4_OPTIMIZED only** (not v5) |
| Mermaid integration | **Local pipeline** with npm script |
| renderDescription format | **Structured template** (DIAGRAM TYPE + NODES + CONNECTIONS + STYLE) |
| Backward compatibility | **Fully compatible** - all new fields optional |
| Testing approach | **Manual testing** with 2-3 sample JSON files |

### Action Items (Plan Changes Needed)

- [x] Reduce scope: Remove v5 package from Files to Modify
- [ ] Phase 3: Change from "optional mermaidExport" to "mermaidExport + npm script workflow"
- [ ] Add npm script `mermaid:render` to package.json
- [ ] Update Phase 3 to include pipeline implementation steps

### Scope Adjustment

Files to Modify (UPDATED):
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` (§11 visualSpec)
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`

Files REMOVED from scope:
- ~~`GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md`~~
- ~~`GEM_PRESENTATION_PACKAGE_v5/04_BANANA_MAPPING.md`~~

---

*Created: 2026-01-16 | Plan ID: 260116-2127-visualspec-risk-mitigation*

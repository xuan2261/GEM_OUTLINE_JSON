---
title: "visualSpec Risk Mitigation"
description: "Clarify visualSpec purpose, add Mermaid export option, create validation script"
status: "superseded — replaced by 260116-2127-visualspec-risk-mitigation (completed)"
priority: P2
effort: 4h
branch: master
tags: [gem-lecture-package, visualspec, mermaid, documentation]
created: 2026-01-16
---

# visualSpec Risk Mitigation Plan

## Problem Statement

visualSpec in GEM_LECTURE_PACKAGE_V4_OPTIMIZED uses JSON nodes/edges structure, but Nano Banana (Google Slides renderer) **cannot parse this** - only reads natural language `description`. AI effort generating structured nodes/edges is wasted for Banana output.

## Solution: Hybrid Approach (Option D from Brainstorm)

```json
{
  "visual": {
    "description": "...",           // Nano Banana uses THIS
    "renderHints": {
      "mermaid": "graph LR...",     // Export option
      "visualSpec": { ... }          // Documentation only
    }
  }
}
```

---

## Phase Overview

| # | Phase | Effort | Status | Description |
|---|-------|--------|--------|-------------|
| 1 | [Spec Clarification](./phase-01-spec-clarification.md) | 1h | pending | Update Section 11 to clarify visualSpec is documentation only |
| 2 | [Mermaid Integration](./phase-02-mermaid-integration.md) | 2h | pending | Add optional mermaid field and converter utility |
| 3 | [Validation & Testing](./phase-03-validation-testing.md) | 1h | pending | Create validation script, test with samples |

---

## Key Files to Modify

| File | Changes |
|------|---------|
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` | Section 11 clarification, schema update |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md` | Add Banana limitation warning |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md` | Add disclaimer about visualSpec |

## New Files to Create

| File | Purpose |
|------|---------|
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/utils/visualspec-to-mermaid.js` | JSON to Mermaid converter |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/utils/validate-visual-consistency.js` | Validation script |

---

## Dependencies

- Node.js runtime for utility scripts
- Mermaid CLI (optional): `npm install -g @mermaid-js/mermaid-cli`

## Success Criteria

- [ ] Section 11 clearly states visualSpec is documentation only
- [ ] Banana mapping warns about JSON limitation
- [ ] Optional mermaid field documented in schema
- [ ] Converter utility works for flowchart/sequence/ER diagrams
- [ ] Validation script checks visualSpec <-> description consistency

---

## Research References

- [Brainstorm Report](../reports/brainstorm-260116-2029-visualspec-risk-analysis.md)
- [Mermaid Integration Research](./research/researcher-01-mermaid-integration.md)
- [Spec Analysis](./research/researcher-02-spec-analysis.md)

---

## Validation Summary

**Validated:** 2026-01-16 21:20
**Questions asked:** 6

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Implementation scope | **All 3 phases** |
| Utilities location | `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/utils/` |
| visualSpec handling | Giữ + Clarify purpose (no breaking changes) |
| Mermaid types | flowchart, sequence, erDiagram, stateDiagram (all 4) |
| Validation mode | Integrate with pipeline |
| Documentation language | Tiếng Việt |

### Action Items (Plan Updates Required)

- [ ] **Phase 2:** Expand Mermaid support từ 3 types lên 4 types (thêm stateDiagram)
- [ ] **Phase 3:** Thêm pipeline integration cho validation script (thay vì manual only)
- [ ] Tất cả documentation updates viết bằng tiếng Việt

### Recommendation

✅ **Proceed to implementation** - Plan đã được validated, không cần revise major changes.

---

*Plan created: 2026-01-16 21:15*
*Validated: 2026-01-16 21:20*

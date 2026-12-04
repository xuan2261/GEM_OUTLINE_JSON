---
title: "Re-merge 01_MASTER_SPEC.md with Full Content"
description: "Restore ~40% missing content from v4.0 source files"
status: completed
priority: P1
effort: 2h
branch: main
tags: [documentation, spec, merge]
created: 2026-01-13
---

# Plan: Re-merge 01_MASTER_SPEC.md

## Overview

Restore truncated/missing content from v4.0 source files into current 01_MASTER_SPEC.md (v5).

**Current:** 687 lines | **Target:** ~850-900 lines | **Gap:** ~160-200 lines

## Gap Summary

| Section | Issue | Source Lines | Priority |
|---------|-------|--------------|----------|
| 14 (Overlays) | Truncated - missing schemas | 402-455 | HIGH |
| 17 (Output Format) | Truncated - missing PHAN B JSON | 521-657 | HIGH |
| 19 (Final Command) | Missing entirely | 782-788 | HIGH |
| 11.1 | Missing Session 1 MCQ exception | N/A | MEDIUM |
| Core Rules #7 | Missing Gemini cite_start warning | N/A | MEDIUM |
| Stage 3 | Missing Batch Output Rules | N/A | MEDIUM |
| Execution Checklist | Missing Final Step procedure | N/A | MEDIUM |

## Phases

### Phase 1: Section Expansion (1h)
Expand truncated sections 14, 17, 19 with full content from source.

**File:** [phase-01-section-expansion.md](./phase-01-section-expansion.md)

### Phase 2: Rules Integration (1h)
Integrate missing rules: Batch Output, Citation warning, Session 1 exception, Final Step.

**File:** [phase-02-rules-integration.md](./phase-02-rules-integration.md)

## Success Criteria

- [x] Section 14 has full overlay schemas (14.1.1, 14.1.2, 14.2, 14.3)
- [x] Section 17 has full PHAN B JSON schema
- [x] Section 19 (Final Command) present
- [x] Batch Output Rules integrated
- [x] Gemini citation warning added
- [x] Session 1 MCQ exception documented
- [x] Final Step procedure in checklist
- [x] No duplicate content
- [x] File validates (no broken markdown)

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Token limit for Gem | Medium | Keep sections modular |
| Duplicate content | Low | Check before insert |
| Format inconsistency | Low | Match v5 header style |

## References

- Research: `research/researcher-01-source-structure.md`
- Research: `research/researcher-02-rules-checklist.md`
- Brainstorm: `../reports/brainstorm-260113-0613-master-spec-remerge-strategy.md`

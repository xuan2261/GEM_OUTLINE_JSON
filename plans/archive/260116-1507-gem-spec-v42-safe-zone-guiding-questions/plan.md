---
title: "GEM Spec v4.2.0 - Safe Zone & Guiding Questions Update"
description: "Cập nhật Master Spec với Content Border Zone và tăng cường Guiding Questions"
status: completed
priority: P1
effort: 2h
branch: master
tags: [gem-spec, layout, guiding-questions, safe-zone]
created: 2026-01-16
completed: 2026-01-16
---

# GEM LECTURE PACKAGE v4.2.0 Implementation Plan

## Overview

Cập nhật Master Spec (01_MASTER_SPEC.md) và các file liên quan theo yêu cầu:
1. **Content Border Zone** - Bo xung quanh slide để dành chỗ overlay chữ ký
2. **Guiding Questions** - Tăng từ 30% → 50% và thêm loại câu hỏi mới
3. **JSON Schema & Quality Report** - Cập nhật theo thay đổi mới

## Target Files

| File | Thay đổi |
|------|----------|
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` | §15.5, §13.4, §16.1, §16.2 |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md` | CONSISTENCY CHECK update |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md` | Changelog v4.2.0 |

## Implementation Phases

| Phase | Description | Status | Effort |
|-------|-------------|--------|--------|
| [Phase 01](./phase-01-update-safe-zone-layout.md) | Content Border Zone & Signature Overlay | ✅ Done | 45m |
| [Phase 02](./phase-02-update-guiding-questions.md) | Guiding Questions Policy Enhancement | ✅ Done | 30m |
| [Phase 03](./phase-03-update-json-schema-quality-report.md) | JSON Schema & Quality Report | ✅ Done | 45m |

## Key Changes Summary

### 1. Safe Zone / Content Border Zone (§15.5)
- **Before:** Safe margin 60px, signature zone bottom-right only
- **After:** Content Border Zone (40/60/50/50px T/B/L/R) + Signature Overlay Zone bottom-right (enhanced)

### 2. Guiding Questions (§13.4)
- **Before:** ≥30% slides có guiding questions
- **After:** Giữ ≥30% + thêm 3 loại câu hỏi mới (connection, curiosity, deeper)

### 3. JSON Schema (§16.1)
- Add `contentBorderZone` object
- Update `signatureOverlayZone` position options

### 4. Quality Report (§16.2)
- Add 2 checklist items cho Content Border Zone
- Update Guiding Questions ratio to 50%

## Dependencies

- Không có dependencies bên ngoài
- Chỉ cập nhật markdown files

## Success Criteria

- [x] All 3 target files updated
- [x] Version bumped to v4.2.0
- [x] Changelog updated
- [x] No broken cross-references

---

*Created: 2026-01-16 15:07*
*Completed: 2026-01-16*

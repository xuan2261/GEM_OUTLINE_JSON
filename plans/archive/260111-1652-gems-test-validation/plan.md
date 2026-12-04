---
title: "Gems Instructions Enhancement - Test & Validation"
description: "Test Gemini Gem với enhanced instructions và validate rule compliance"
status: "archived-v4.0 — superseded by GEM_LECTURE_PACKAGE_V4_OPTIMIZED v4.3.0, scripts/lint-gem-output.mjs & evals/golden/"
priority: P1
effort: 3h
branch: main
tags: [gems, testing, validation, edu-lecturehall]
created: 2026-01-11
completed: 2026-01-11
---

# Gems Instructions Enhancement - Test & Validation Plan

## Context

Đã implement giải pháp Hybrid A+C để fix vấn đề Gem bỏ qua rules:
- Created: `CORE_RULES_v4_0.md` - tất cả rules MANDATORY
- Created: `EXECUTION_CHECKLIST_v4_0.md` - step-by-step verification
- Updated: Instructions trong `HUONG_DAN_SU_DUNG_CHI_TIET.md` (5 → 70 dòng)

**Related files:**
- [Brainstorm Report](../reports/brainstorm-260111-1652-gems-instructions-enhancement.md)
- [Validation Report](../reports/brainstorm-260111-1847-gems-test-validation.md)
- [Phase 04 Report](../reports/phase04-260111-1855-gems-enhancements-applied.md)
- [CORE_RULES_v4_0.md](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v4_0/CORE_RULES_v4_0.md)
- [EXECUTION_CHECKLIST_v4_0.md](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v4_0/EXECUTION_CHECKLIST_v4_0.md)

---

## Implementation Phases

| Phase | Description | Effort | Status |
|-------|-------------|--------|--------|
| [Phase 01](phase-01-gem-setup.md) | Setup Gem mới với 7 Knowledge files | 30m | ✅ Completed |
| [Phase 02](phase-02-test-execution.md) | Test với tài liệu nguồn thực tế | 1h | ✅ Completed |
| [Phase 03](phase-03-validation.md) | Validate JSON output theo checklist | 1h | ✅ Completed |
| [Phase 04](phase-04-iteration.md) | Iterate và fix nếu cần | 30m | ✅ Completed |

---

## Success Criteria

- [ ] Gem xuất JSON chỉ khi Pending KU = 0
- [ ] Mỗi slide có `bulletsOnSlide` (10-16 từ) + `notesElaboration` (20-35 từ)
- [ ] Mỗi buổi có MCQ + Essay + Purpose + Conclusion
- [ ] Mỗi visual có `mode` + `visualSpec` + `altText`
- [ ] Quality Report đầy đủ các checkpoints
- [ ] Design System colors đúng palette cố định

---

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Gem vẫn bỏ qua rules | High | Add more explicit references in Instructions |
| Knowledge files quá lớn | Medium | Condense CORE_RULES nếu cần |
| Output bị cắt giữa chừng | Medium | Test với tài liệu ngắn trước |

---

## Notes

- Test với tài liệu nguồn ~10-20 slides trước
- Verify từng rule một trong Phase 03
- Document mọi issues để iterate

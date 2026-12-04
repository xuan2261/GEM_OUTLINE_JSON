# Master Spec Remerge: Khoi phuc 40% noi dung bi mat

**Date**: 2026-01-13 14:54
**Severity**: Medium
**Component**: 01_MASTER_SPEC.md (v5)
**Status**: Resolved

## What Happened

Phat hien 01_MASTER_SPEC.md v5 bi thieu ~160-200 dong so voi source v4.0 goc. File hien tai 687 dong, target 850-900 dong. Nhieu section quan trong bi truncate hoac mat hoan toan.

## The Brutal Truth

Day la ket qua cua viec merge nhanh khong kiem tra ky. Khi tao v5 tu v4.0, mot so section bi cat ngang giua chung - dac biet Section 14 (Overlays) va Section 17 (Output Format) bi mat phan schema quan trong nhat. Section 19 (Final Command) bien mat hoan toan. Loi nay gay confuse cho Gem khi xu ly slides vi thieu schema definition.

## Technical Details

**Missing Content Identified:**

| Section | Issue | Priority |
|---------|-------|----------|
| 14 (Overlays) | Truncated - missing schemas 14.1.1, 14.1.2, 14.2, 14.3 | HIGH |
| 17 (Output Format) | Truncated - missing PHAN B JSON schema | HIGH |
| 19 (Final Command) | Missing entirely | HIGH |
| 11.1 | Missing Session 1 MCQ exception | MEDIUM |
| Core Rules #7 | Missing Gemini cite_start warning | MEDIUM |
| Stage 3 | Missing Batch Output Rules | MEDIUM |
| Execution Checklist | Missing Final Step procedure | MEDIUM |

## What We Tried

1. **Phase 1 - Section Expansion (1h):** Expand truncated sections 14, 17, 19 tu source v4.0
2. **Phase 2 - Rules Integration (1h):** Integrate missing rules: Batch Output, Citation warning, Session 1 exception, Final Step

User validation confirmed:
- Batch Indicator: Optional/Recommended (khong bat buoc)
- Session 1 MCQ exception: Ap dung cho tat ca courses
- JSON Schema: Giu inline trong file
- Citation spot-check: Moi batch

## Root Cause Analysis

Nguyen nhan chinh: **Copy-paste truncation** khi merge v4.0 vao v5 structure. Nguoi merge co the gap token limit hoac timeout, dan den nhieu section bi cat giua chung ma khong co warning. Khong co validation step de kiem tra completeness sau khi merge.

## Lessons Learned

1. **Always diff after merge** - So sanh line count truoc/sau
2. **Schema sections are critical** - Can kiem tra ky cac section chua JSON schema
3. **Final sections often get cut** - Sections cuoi file (nhu Section 19) de bi mat nhat
4. **Validation checklist required** - Can checklist cu the cho moi section quan trong

## Next Steps

- [x] Phase 1: Section Expansion completed
- [x] Phase 2: Rules Integration completed
- [x] All success criteria verified
- [ ] Consider adding pre-commit hook to check spec completeness

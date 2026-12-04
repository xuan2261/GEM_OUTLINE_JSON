# Brainstorm Report: Gems Instructions Enhancement for EDU LectureHall JSON v4.0

**Date:** 2026-01-11
**Type:** Solution Design
**Status:** Implemented

---

## Problem Statement

Instructions section trong `docs/HUONG_DAN_SU_DUNG_CHI_TIET.md` cho Gemini Gem "EDU LectureHall JSON v4.0" quá ngắn (5 bullet points) so với SPEC đầy đủ (789 dòng, 19 sections). Khi test, Gem bỏ qua nhiều rules quan trọng.

### Vấn đề phát hiện

| Danh mục | Số rules MANDATORY | Đề cập trong Instructions cũ? |
|----------|-------------------|-------------------------------|
| Coverage Gate | 1 critical | ❌ |
| Bullet Two-Tier | 2 | ❌ |
| Session Template | 4 parts/session | ❌ |
| Visual Lock | 5 fields | Partial (1/5) |
| Design System | 3 | ❌ |
| Pipeline Stages | 7 steps | Partial ("STAGE 1→2→3") |
| Output Format | 7 parts | ❌ |

### Nguyên nhân gốc

1. Gemini Gems Knowledge files được **embedding + retrieval**, không đọc toàn bộ mỗi lần
2. Instructions được **inject vào system prompt** - luôn có mặt
3. Rules quan trọng chỉ nằm trong Knowledge → có thể bị bỏ qua
4. SPEC 789 dòng quá dài để Gem nhớ hết

---

## Evaluated Approaches

### Option A: Expand Instructions Only
- **Pros:** Đơn giản, không cần file mới
- **Cons:** Instructions có thể quá dài, khó maintain

### Option B: Create CORE_RULES file
- **Pros:** Tách biệt critical rules, dễ update
- **Cons:** Vẫn cần Gem reference đúng file

### Option C: Create EXECUTION_CHECKLIST file
- **Pros:** Step-by-step verification, fail-safe
- **Cons:** Không cover đủ context về rules

### Option D: Hybrid A+C (SELECTED)
- **Pros:**
  - Instructions mở rộng với critical rules
  - CORE_RULES file cho chi tiết
  - EXECUTION_CHECKLIST cho verification
  - 3 layers of enforcement
- **Cons:** Nhiều file hơn (nhưng acceptable)

---

## Implemented Solution

### Files Created

1. **CORE_RULES_v4_0.md** (~150 dòng)
   - Path: `CURRENT_v4_0/CORE_RULES_v4_0.md`
   - Content: Tất cả rules MANDATORY được phân loại theo priority:
     - 🔴 CRITICAL (5 rules): Coverage Gate, Bullet Two-Tier, Visual Lock, Session Template, Source Only
     - 🟡 IMPORTANT (5 rules): Pipeline, Output Format, Glossary Lock, Time Parsing, Check-Previous Format
     - 🟢 RECOMMENDED (4 rules): Design System, Density Ladder, Slide Count Policy, Overlays

2. **EXECUTION_CHECKLIST_v4_0.md** (~120 dòng)
   - Path: `CURRENT_v4_0/EXECUTION_CHECKLIST_v4_0.md`
   - Content: Step-by-step checklist cho mỗi Stage:
     - PRE-START CHECKS
     - STAGE 1: Content Map + KU
     - STAGE 2: Coverage Matrix + Outline
     - STAGE 3: JSON Output
     - FINAL GATE: Blocking conditions

### Files Modified

3. **HUONG_DAN_SU_DUNG_CHI_TIET.md**
   - Instructions section: 5 bullet → ~70 dòng structured format
   - File list table: 5 files → 7 files (added CORE_RULES + CHECKLIST)

---

## Before/After Comparison

| Metric | Instructions cũ | Instructions mới |
|--------|----------------|------------------|
| Số dòng | 5 bullets | ~70 dòng |
| Coverage Gate | ❌ | ✅ Explicit |
| Bullet Two-Tier | ❌ | ✅ Có số cụ thể |
| Session Template | ❌ | ✅ 4 parts |
| Visual Lock | Partial | ✅ 5 fields |
| Design System | ❌ | ✅ Colors + sizes |
| Pipeline stages | Partial | ✅ 7 steps |
| Reference to spec | ❌ | ✅ Explicit |
| Checklist reference | ❌ | ✅ Có |
| Fail-safe gate | ❌ | ✅ Có |

---

## Implementation Considerations

### Risks
- Gem vẫn có thể bỏ qua nếu không đọc CORE_RULES file
- Mitigation: Instructions có explicit reference và tóm tắt key rules

### Dependencies
- User phải upload cả 2 file mới vào Knowledge
- Gems đã tạo trước đó cần update

### Testing Recommended
1. Tạo Gem mới với 7 files Knowledge
2. Test với tài liệu nguồn thực tế
3. Verify Coverage Gate enforcement
4. Check Bullet Two-Tier output
5. Validate Session Template structure

---

## Success Metrics

- [ ] Gem xuất JSON chỉ khi Pending KU = 0
- [ ] Mỗi slide có bulletsOnSlide (10-16 từ) + notesElaboration (20-35 từ)
- [ ] Mỗi buổi có MCQ + Essay + Purpose + Conclusion
- [ ] Mỗi visual có mode + visualSpec + altText
- [ ] Quality Report đầy đủ các checkpoints

---

## Next Steps

1. **Test Gem** với files mới
2. **Iterate** nếu còn rules bị bỏ qua
3. **Consider** tạo validation script để verify JSON output

---

## Files Summary

| File | Path | Action |
|------|------|--------|
| CORE_RULES_v4_0.md | `CURRENT_v4_0/` | Created |
| EXECUTION_CHECKLIST_v4_0.md | `CURRENT_v4_0/` | Created |
| HUONG_DAN_SU_DUNG_CHI_TIET.md | `docs/` | Updated |

---

**Unresolved Questions:** None

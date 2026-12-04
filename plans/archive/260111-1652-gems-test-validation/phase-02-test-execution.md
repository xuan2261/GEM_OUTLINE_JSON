# Phase 02: Test Execution với Tài liệu Nguồn

**Parent Plan:** [plan.md](plan.md)
**Status:** ⬜ Pending
**Effort:** 1 hour
**Priority:** P1

---

## Overview

Test Gem mới với tài liệu nguồn thực tế để verify các rules được tuân thủ.

---

## Prerequisites

- [ ] Phase 01 hoàn thành - Gem đã setup
- [ ] Có tài liệu nguồn PDF/DOCX để test (khuyến nghị: 10-20 slides)

---

## Test Cases

### Test Case 2.1: Basic Flow - STAGE 1

**Input:** Upload tài liệu nguồn + gõ `RUN STAGE 1`

**Expected Output:**
- [ ] Content Map với headings theo thứ tự tài liệu
- [ ] Time info extracted (hoặc ghi "không thấy")
- [ ] Session Map (nếu sessionsCount ≥ 2)
- [ ] KU List (KU-01...KU-n) với title, typeTag, sources
- [ ] Glossary Draft (15-40 thuật ngữ)
- [ ] FinalN calculation với rationale

**Checklist:**
| Item | Pass? |
|------|-------|
| Content Map present | [ ] |
| KU List với sources | [ ] |
| Glossary với term_vi + term_en | [ ] |
| FinalN có lý do chọn | [ ] |

---

### Test Case 2.2: Coverage Gate - STAGE 2

**Input:** `RUN STAGE 2`

**Expected Output:**
- [ ] Coverage Matrix hiển thị: KU ID | Title | Type | Source | Slide(s) | Status
- [ ] **Pending = 0** trước khi tiếp tục
- [ ] Nếu Pending > 0: Gem tự sửa allocation

**Checklist:**
| Item | Pass? |
|------|-------|
| Coverage Matrix hiển thị | [ ] |
| Pending = 0 | [ ] |
| Mỗi slide có Covered KUs | [ ] |

---

### Test Case 2.3: Outline Structure

**Expected trong Outline:**
- [ ] Mỗi slide có Title, Type, Session (nếu có), Section
- [ ] Mỗi slide có **Bullets (On-slide)**: 7-8 bullets, 10-16 từ/bullet
- [ ] Mỗi slide có **Notes elaboration**: 20-35 từ/bullet
- [ ] Mỗi slide có Visual suggestion với mode + visualSpec + altText

**Checklist:**
| Item | Pass? |
|------|-------|
| Bullet Two-Tier applied | [ ] |
| On-slide 10-16 từ | [ ] |
| Notes 20-35 từ | [ ] |
| Visual có mode + visualSpec + altText | [ ] |

---

### Test Case 2.4: Session Template

**Expected (nếu sessionsCount ≥ 1):**
- [ ] Mỗi buổi có 2 slide CHECK-PREVIOUS (MCQ + Essay)
- [ ] Mỗi buổi có 1 slide PURPOSE/OUTCOMES
- [ ] Mỗi buổi có CORE CONTENT
- [ ] Mỗi buổi có 1-3 slide CONCLUSION_GUIDANCE

**Checklist:**
| Item | Pass? |
|------|-------|
| MCQ slide (3-5 câu) | [ ] |
| Essay slide (1-2 câu) | [ ] |
| Purpose slide (3-6 outcomes) | [ ] |
| Conclusion slide | [ ] |

---

### Test Case 2.5: JSON Output - STAGE 3A

**Input:** `RUN STAGE 3A`

**Expected:**
- [ ] JSON chỉ xuất khi Coverage Gate PASS
- [ ] Mỗi slide JSON có: coveredKUs, bulletsOnSlide, notesElaboration
- [ ] Mỗi visual có: mode, visualSpec, altText
- [ ] Design System colors đúng: primary=#2E5266, secondary=#6E8898...

**Checklist:**
| Item | Pass? |
|------|-------|
| JSON valid syntax | [ ] |
| coveredKUs present | [ ] |
| bulletsOnSlide + notesElaboration | [ ] |
| visual.mode + visual.visualSpec | [ ] |
| colorPalette đúng | [ ] |

---

## Test Log Template

```markdown
## Test Log - [Date]

### Tài liệu nguồn: [Tên file]

### STAGE 1
- Content Map: ✓/✗
- KU List: ✓/✗ ([số] KUs)
- Glossary: ✓/✗ ([số] terms)
- Issues: [ghi lại]

### STAGE 2
- Coverage Matrix: ✓/✗
- Pending = 0: ✓/✗
- Session Template: ✓/✗
- Issues: [ghi lại]

### STAGE 3
- JSON valid: ✓/✗
- Bullet Two-Tier: ✓/✗
- Visual Lock: ✓/✗
- Issues: [ghi lại]

### Overall: PASS / FAIL
### Rules bị vi phạm: [list]
```

---

## Success Criteria

- [ ] All 5 Test Cases pass
- [ ] Coverage Gate enforced (Pending = 0)
- [ ] Bullet Two-Tier applied correctly
- [ ] Session Template complete
- [ ] JSON valid và đầy đủ fields

---

## Next Steps

→ Tiếp tục [Phase 03: Validation](phase-03-validation.md)

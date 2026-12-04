# Phase 03: Validation - Chi tiết JSON Output

**Parent Plan:** [plan.md](plan.md)
**Status:** ⬜ Pending
**Effort:** 1 hour
**Priority:** P1

---

## Overview

Validate JSON output từ Gem theo EXECUTION_CHECKLIST để đảm bảo tất cả rules được tuân thủ.

---

## Prerequisites

- [ ] Phase 02 hoàn thành - có JSON output từ Gem
- [ ] JSON đã copy vào file `test-output.json`

---

## Validation Checklist

### 3.1 Coverage Gate Validation

```bash
# Đếm số KU trong JSON
# Verify mọi KU đều có mapped slide
```

| Check | Command/Method | Expected | Actual | Pass? |
|-------|---------------|----------|--------|-------|
| coveredKUs present trên mọi slide | Manual check | Array không empty | | [ ] |
| Không có KU nào Pending | Check Coverage Matrix | Pending = 0 | | [ ] |

---

### 3.2 Bullet Two-Tier Validation

| Check | Expected | Actual | Pass? |
|-------|----------|--------|-------|
| bulletsOnSlide present | Array | | [ ] |
| notesElaboration present | Array, same length as bullets | | [ ] |
| On-slide words/bullet | 10-16 từ | | [ ] |
| Notes words/bullet | 20-35 từ | | [ ] |

**Sample check (manual):**
```json
// Pick 3 random slides, count words in each bullet
Slide X:
- bulletsOnSlide[0]: "[text]" → [count] words ✓/✗
- notesElaboration[0]: "[text]" → [count] words ✓/✗
```

---

### 3.3 Visual Lock Validation

| Field | Required | Sample Value | Pass? |
|-------|----------|--------------|-------|
| visual.mode | ✓ | reproduce/reconstruct/conceptual | [ ] |
| visual.kind | ✓ | diagram/table/flowchart/... | [ ] |
| visual.description | ✓ | 1 câu mô tả | [ ] |
| visual.altText | ✓ | Mô tả cho accessibility | [ ] |
| visual.visualSpec | ✓ | table{}/diagram{}/process{} | [ ] |
| visual.sourceAnchor | When reproduce/reconstruct | "File – Hình X – trang Y" | [ ] |
| visual.mustIncludeLabels | Recommended | Array of labels | [ ] |

---

### 3.4 Session Template Validation

| Slide Type | Required per Session | Found? | Pass? |
|------------|---------------------|--------|-------|
| check_previous_mcq | 1 | | [ ] |
| check_previous_essay | 1 | | [ ] |
| purpose OR outcomes | 1 | | [ ] |
| conclusion_guidance | 1-3 | | [ ] |

**MCQ Format Check:**
- [ ] 3-5 câu MCQ
- [ ] Mỗi câu có 4 lựa chọn A/B/C/D
- [ ] Đáp án trong speakerNotes (không trên slide)

**Essay Format Check:**
- [ ] 1-2 câu tự luận
- [ ] Có gợi ý/scaffold
- [ ] Dàn ý đáp án trong speakerNotes

---

### 3.5 Design System Validation

| Property | Expected Value | Actual | Pass? |
|----------|---------------|--------|-------|
| colorPalette.primary | #2E5266 | | [ ] |
| colorPalette.secondary | #6E8898 | | [ ] |
| colorPalette.accent | #9FB1BC | | [ ] |
| colorPalette.text | #2C3E50 | | [ ] |
| colorPalette.background | #FFFFFF | | [ ] |
| typographyPt.h1 | 38-46 | | [ ] |
| typographyPt.body | ≥26 | | [ ] |
| typographyPt.bullets | 22-26 | | [ ] |
| layout.ratio | 16:9 | | [ ] |
| layout.safeMarginPx | 50 | | [ ] |

---

### 3.6 Sources Validation

| Check | Expected | Pass? |
|-------|----------|-------|
| sources present trên mọi slide | Array không empty | [ ] |
| sources format | "Tên file – mục/đoạn/trang" | [ ] |
| Không có slide thiếu sources | 0 slides missing | [ ] |

---

### 3.7 Quality Report Validation

| Check | Present? | Pass? |
|-------|----------|-------|
| Time extraction | ✓/✗ | [ ] |
| Pacing assumptions | ✓/✗ | [ ] |
| Session template complete | ✓/✗ | [ ] |
| Coverage Gate: Pending=0 | ✓/✗ | [ ] |
| 1 idea/slide | ✓/✗ | [ ] |
| Diagram/Table ratio ≥40% | ✓/✗ | [ ] |
| Bullets/slide ≤10 | ✓/✗ | [ ] |
| Bullet Two-tier applied | ✓/✗ | [ ] |
| AltText present | ✓/✗ | [ ] |
| Sources present | ✓/✗ | [ ] |
| Glossary lock consistent | ✓/✗ | [ ] |

---

## Validation Summary Template

```markdown
## Validation Summary - [Date]

### Overall Score: [X]/[Total] checks passed

### Critical Rules (5):
1. Coverage Gate: ✓/✗
2. Bullet Two-Tier: ✓/✗
3. Visual Lock: ✓/✗
4. Session Template: ✓/✗
5. Source Only: ✓/✗

### Issues Found:
1. [Issue description] → [Which rule violated]
2. ...

### Recommendations:
1. [What to fix in Instructions/CORE_RULES]
2. ...
```

---

## Success Criteria

- [ ] All 5 Critical Rules validated as PASS
- [ ] Design System colors match exactly
- [ ] No slides missing required fields
- [ ] Quality Report complete

---

## Next Steps

→ Nếu PASS: Document results
→ Nếu FAIL: Tiếp tục [Phase 04: Iteration](phase-04-iteration.md)

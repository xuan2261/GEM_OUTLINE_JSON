# Phase 2: Rules Integration

> **Parent Plan:** [plan.md](./plan.md)
> **Dependencies:** Phase 1 (Section Expansion)
> **Date:** 2026-01-13 | **Priority:** P1 | **Status:** completed

---

## Overview

Integrate missing rules from CORE_RULES_v4_0.md and EXECUTION_CHECKLIST_v4_0.md into 01_MASTER_SPEC.md.

**Sources:**
- `_archive/v4.0/CORE_RULES_v4_0.md`
- `_archive/v4.0/EXECUTION_CHECKLIST_v4_0.md`

**Target:** `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md`

---

## Requirements

1. Add Batch Output Rules to Section 17 or Stage 3
2. Add Gemini citation warning to Core Rules #7
3. Add Session 1 MCQ exception to Section 11.1
4. Add Final Step procedure to Execution Checklist

---

## Related Code Files

| File | Lines | Purpose |
|------|-------|---------|
| `01_MASTER_SPEC.md` | 325-329 | Section 11.1 Check-Previous structure |
| `01_MASTER_SPEC.md` | 533-537 | Core Rules #7 Citation Format |
| `01_MASTER_SPEC.md` | 639-648 | Stage 3 JSON Output section |
| `01_MASTER_SPEC.md` | 665-674 | Final Gate section |

---

## Implementation Steps

### Step 2.1: Add Session 1 MCQ Exception

**Location:** Section 11.1 (line ~329), after current content

**Current content (lines 325-329):**
```markdown
#### 11.1 Cấu trúc bắt buộc (mỗi buổi)
- CHECK-PREVIOUS gồm 2 slide liên tiếp:
  - A) "Kiểm tra bài cũ – Trắc nghiệm" (type=check_previous_mcq)
  - B) "Kiểm tra bài cũ – Tự luận" (type=check_previous_essay)
```

**Insert AFTER line 329:**

```markdown

**NGOẠI LỆ BUỔI 1:** Nếu là buổi đầu tiên của khóa học:
- Có thể thay CHECK-PREVIOUS bằng "Kiến thức bổ trợ" hoặc "Khởi động"
- Nhưng VẪN PHẢI có ít nhất 1 slide MCQ (warm-up) để kích hoạt tư duy
```

---

### Step 2.2: Add Gemini Citation Warning

**Location:** Core Rules #7 (line ~537), after current citation format

**Current content (lines 533-537):**
```markdown
#### 7. Citation Format
```
ĐÚNG: "Nội dung văn bản [cite: số_trang]."
SAI: [cite_start]"Nội dung [cite: xxx]."
```
```

**Insert AFTER line 537:**

```markdown

**⚠️ CẢNH BÁO:** Gemini có thể tự động thêm `[cite_start]` và `[cite_end]` tags.
- BẮT BUỘC phải loại bỏ các tags này
- Chỉ giữ lại format `[cite: xxx]` ở cuối câu
- Spot-check 2-3 bullets mỗi batch để đảm bảo format đúng
```

---

### Step 2.3: Add Batch Output Rules

**Location:** Stage 3 (after line 648), before Quality Report section

**Current content (lines 639-648):**
```markdown
### Stage 3 — JSON Output

#### H. JSON Per-Slide (Batch 3–5 slides)
Mỗi slide JSON PHẢI có:
- [ ] slideNumber, title, type
- [ ] coveredKUs, objective
...
```

**Insert AFTER the existing H. JSON Per-Slide checklist items (after line 649):**

```markdown

#### H.1 Batch Output Rules
- [ ] Style block (`colorPalette` + `typographyPt`) trên slide ĐẦU TIÊN mỗi batch
- [ ] Kết thúc mỗi batch với: `"Batch X complete. Slides Y-Z exported."`
- [ ] Word count validated: On-slide 10-16 từ / Notes 20-35 từ

#### H.2 Citation Format Checkpoint
- [ ] KHÔNG có `[cite_start]` hoặc `[cite_end]`
- [ ] CHỈ dùng format: `"Nội dung [cite: số_trang]."`
- [ ] Spot-check 2-3 bullets mỗi batch
```

---

### Step 2.4: Add Final Step Procedure

**Location:** After Final Gate section (after line 674)

**Current content (lines 665-674):**
```markdown
### Final Gate

Không xuất JSON nếu:
1. Pending KU > 0
2. Thiếu bulletsOnSlide hoặc notesElaboration
...
7. Quality Report chưa hoàn thành
```

**Insert AFTER line 674:**

```markdown

### Final Step — BẮT BUỘC (Sau Batch Cuối)

Sau khi xuất batch cuối cùng, PHẢI thực hiện:

1. [ ] Tạo Quality Report (JSON hoặc Table)
2. [ ] Tính Diagram/Table ratio (%)
3. [ ] Spot-check word count 3-5 slides ngẫu nhiên
4. [ ] Xác nhận tất cả checkbox PASS
5. [ ] Thông báo: **"EXPORT COMPLETE - Coverage Gate PASS - X slides exported"**

**KHÔNG chờ user hỏi** — TỰ ĐỘNG xuất Quality Report sau batch cuối.
```

---

## Success Criteria

- [ ] Section 11.1 has Session 1 exception note
- [ ] Core Rules #7 has Gemini warning with visual indicator (⚠️)
- [ ] Stage 3 has H.1 Batch Output Rules with checkboxes
- [ ] Stage 3 has H.2 Citation Format Checkpoint
- [ ] Final Step section exists after Final Gate
- [ ] All new content uses consistent formatting (checkboxes, bold, etc.)
- [ ] No duplicate rules across sections

---

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Duplicate with existing content | Medium | Low | Search before insert |
| Inconsistent formatting | Low | Low | Match existing style |
| Too many checkboxes | Low | Low | Keep essential items only |

---

## Validation Checklist

After implementation, verify:

1. **Session 1 Exception:** Search "NGOẠI LỆ BUỔI 1" exists in Section 11
2. **Gemini Warning:** Search "cite_start" appears in Core Rules with warning
3. **Batch Rules:** Search "Batch X complete" exists in Stage 3
4. **Final Step:** Search "EXPORT COMPLETE" exists after Final Gate
5. **No Duplicates:** No repeated content between sections

---

## Estimated Time

- Step 2.1 (Session 1 Exception): 10 min
- Step 2.2 (Gemini Warning): 10 min
- Step 2.3 (Batch Output Rules): 15 min
- Step 2.4 (Final Step): 15 min
- Validation: 10 min
- **Total:** 1 hour

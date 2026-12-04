# Phase 01: Setup Gem mới với 7 Knowledge Files

**Parent Plan:** [plan.md](plan.md)
**Status:** ⬜ Pending
**Effort:** 30 minutes
**Priority:** P1

---

## Overview

Setup Gemini Gem mới "EDU LectureHall JSON v4.0" với 7 Knowledge files bắt buộc + Instructions đã mở rộng.

---

## Prerequisites

- Tài khoản Google với quyền truy cập Google AI Studio
- 7 files Knowledge đã chuẩn bị trong `CURRENT_v4_0/`

---

## Implementation Steps

### Step 1.1: Truy cập Google AI Studio
- [ ] Mở https://aistudio.google.com/
- [ ] Đăng nhập tài khoản Google
- [ ] Vào menu **Gems** → **Create Gem**

### Step 1.2: Điền thông tin Gem
- [ ] **Name:** `EDU LectureHall JSON v4.0`
- [ ] **Description:**
  ```
  Tạo outline + JSON per-slide cho bài giảng đại học theo chuẩn học thuật: KU + coverage gate, bullet two-tier, visual-first (diagram/table), traceable sources; xuất Universal JSON để xử lý qua CLI tools.
  ```

### Step 1.3: Paste Instructions
- [ ] Copy toàn bộ nội dung từ `docs/HUONG_DAN_SU_DUNG_CHI_TIET.md` section **Instructions (Hướng dẫn)**
- [ ] Paste vào field Instructions của Gem
- [ ] Verify: ~70 dòng, có 5 Critical Rules, có Design System, có Checklist reference

### Step 1.4: Upload Knowledge Files (7 files bắt buộc)

| # | File | Path | Uploaded? |
|---|------|------|-----------|
| 1 | Spec gốc | `CURRENT_v4_0/UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md` | [ ] |
| 2 | Core Rules | `CURRENT_v4_0/CORE_RULES_v4_0.md` | [ ] |
| 3 | Execution Checklist | `CURRENT_v4_0/EXECUTION_CHECKLIST_v4_0.md` | [ ] |
| 4 | Prompt templates | `CURRENT_v4_0/PROMPT_TEMPLATES_EDU_v4_0.md` | [ ] |
| 5 | Bảng màu | `CURRENT_v4_0/COLOR_PALETTES_v4_0.md` | [ ] |
| 6 | Hướng dẫn màu | `CURRENT_v4_0/COLOR_SLIDES_GUIDE_v4_0.md` | [ ] |
| 7 | Mapping Banana | `CURRENT_v4_0/UNIVERSAL_JSON_TO_BANANA_JSON.md` | [ ] |

### Step 1.5: Save Gem
- [ ] Click **Save** / **Lưu**
- [ ] Verify Gem xuất hiện trong danh sách

---

## Success Criteria

- [ ] Gem created với đúng name và description
- [ ] Instructions ~70 dòng với 5 Critical Rules
- [ ] 7 Knowledge files uploaded thành công
- [ ] Gem sẵn sàng để test

---

## Next Steps

→ Tiếp tục [Phase 02: Test Execution](phase-02-test-execution.md)

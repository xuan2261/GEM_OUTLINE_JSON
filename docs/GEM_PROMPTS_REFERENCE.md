> [!WARNING]
> **Tài liệu Legacy (v4.0):** Prompt templates chuẩn hiện hành (v4.3.0, Stage 1 → 2A → 2B → 3/3.5 → 4A/4B) nằm tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md). Xem [`docs/README.md`](README.md).

# GEM PROMPTS REFERENCE — EDU LectureHall JSON v4.0

> **Phiên bản:** v4.0 | **Cập nhật:** 2026-01-12
> Tổng hợp tất cả prompts để chạy Gem theo workflow chuẩn.

---

## MỤC LỤC

1. [Workflow cơ bản](#1-workflow-cơ-bản)
2. [Stage 1 — Content Analysis](#2-stage-1--content-analysis)
3. [Stage 2 — Outline Generation](#3-stage-2--outline-generation)
4. [Stage 3A — Universal JSON](#4-stage-3a--universal-json)
5. [Stage 3B — Banana JSON](#5-stage-3b--banana-json)
6. [Utility Prompts](#6-utility-prompts)
7. [Error Recovery](#7-error-recovery)
8. [Checklist sau khi test](#8-checklist-sau-khi-test)

---

## 1. WORKFLOW CƠ BẢN

```
Upload tài liệu → STAGE 1 → STAGE 2 → STAGE 3A → Validate → Convert
```

**Thứ tự bắt buộc:**
1. Upload tài liệu nguồn (PDF/DOCX)
2. Chạy STAGE 1
3. Chạy STAGE 2 (sau khi STAGE 1 hoàn thành)
4. Chạy STAGE 3A (sau khi Pending = 0)
5. Export conversation → Validate JSON

---

## 2. STAGE 1 — Content Analysis

### 2.1 Prompt chính

```
RUN STAGE 1. Xuất Content Map → KU → Glossary draft → Coverage draft → FinalN.
```

### 2.2 Output mong đợi

- PHẦN 0: Content Map (danh sách sections/headings)
- PHẦN 1: Knowledge Units (KU-01, KU-02, ..., KU-n)
- PHẦN 1.5: Glossary (15-40 thuật ngữ cốt lõi)
- FinalN calculation với lý do chọn số slides

### 2.3 Prompts bổ sung cho STAGE 1

**Yêu cầu chi tiết hơn:**
```
RUN STAGE 1. Chi tiết:
- Content Map: trích headings theo thứ tự, gắn nhãn topic type
- KU: tạo danh sách KU-01..KU-n với typeTag và importance
- Glossary: 15-40 thuật ngữ với term_vi, term_en, definition_short
- FinalN: tính dựa trên KU count và time info
```

**Chỉ định số slides:**
```
RUN STAGE 1 với TotalSlides=30. Xuất Content Map → KU → Glossary → FinalN.
```

**Chỉ định mức độ chi tiết:**
```
RUN STAGE 1 với DetailLevel=high. Ưu tiên coverage đầy đủ hơn số slides.
```

---

## 3. STAGE 2 — Outline Generation

### 3.1 Prompt chính

```
RUN STAGE 2. Sinh Outline Slide 01..FinalN. Mỗi slide có VISUAL LOCK.
```

### 3.2 Output mong đợi

- PHẦN 2: Coverage Matrix (KU → Slide mapping)
- PHẦN A: Markdown Outline (Slide 01...FinalN)
- **Coverage Gate: Pending = 0** ← CRITICAL

### 3.3 Prompts bổ sung cho STAGE 2

**Yêu cầu Visual Lock đầy đủ:**
```
RUN STAGE 2. Mỗi slide PHẢI có:
- Visual với mode (reproduce/reconstruct/conceptual)
- visualSpec chi tiết
- mustIncludeLabels + mustNotInclude
- altText mô tả chính xác
```

**Nếu Pending > 0:**
```
Thêm slide để cover các KU pending: [KU-xx, KU-yy]. Cập nhật Coverage Matrix.
```

**Tách slide nếu quá dài:**
```
SPLIT Slide X thành 2 slides. Slide X.a chứa [nội dung 1], Slide X.b chứa [nội dung 2].
```

**Gộp slides nếu quá ngắn:**
```
MERGE Slides X và Y thành 1 slide. Giữ nguyên coverage của cả 2 KUs.
```

---

## 4. STAGE 3A — Universal JSON

### 4.1 Xuất toàn bộ (tài liệu ngắn < 20 slides)

```
RUN STAGE 3A. Xuất Universal JSON cho slides 1-N.
```

### 4.2 Xuất theo batch (tài liệu dài > 20 slides)

**Batch 1:**
```
RUN STAGE 3A. Xuất JSON Batch 1 (Slides 1-5).
```

**Các batch tiếp theo:**
```
có
```

hoặc chi tiết hơn:

```
Tiếp tục Batch 2 (Slides 6-10).
```

```
Tiếp tục Batch 3 (Slides 11-15).
```

```
Tiếp tục Batch 4 (Slides 16-20).
```

### 4.3 Tiếp tục từ slide cụ thể

**Nếu output bị cắt giữa chừng:**
```
Tiếp tục từ Slide X. Không lặp lại các slide trước.
```

**Nếu cần xuất lại từ slide cụ thể:**
```
Xuất lại JSON từ Slide X đến Slide Y.
```

### 4.4 Yêu cầu Quality Report

```
Xuất Quality Report sau batch cuối. Tính Diagram/Table ratio.
```

---

## 5. STAGE 3B — Banana JSON

### 5.1 Xuất từng slide

```
RUN STAGE 3B for Slide X. Xuất Banana-ready JSON.
```

### 5.2 Xuất batch Banana

```
RUN STAGE 3B. Xuất Banana JSON cho Slides 1-5.
```

---

## 6. UTILITY PROMPTS

### 6.1 Mở rộng Visual Spec

```
EXPAND VISUAL SPEC for Slide X. Thêm chi tiết:
- visualSpec với nodes/edges hoặc columns/rows
- mustIncludeLabels: [danh sách nhãn bắt buộc]
- mustNotInclude: [danh sách thành phần cấm]
```

### 6.2 Tái tạo slide

```
REGENERATE SLIDE X với yêu cầu: [mô tả yêu cầu mới]
```

```
REGENERATE SLIDE X. Thêm diagram thay vì bullet list.
```

### 6.3 Kiểm tra tổng thể

```
CONSISTENCY CHECK. Kiểm tra:
- Coverage: tất cả KU đã được cover?
- Glossary lock: thuật ngữ nhất quán?
- Visual Lock: mỗi visual có đủ mode + visualSpec + altText?
```

### 6.4 Overlays

**Bật overlays:**
```
Overlay=ON. Thêm signature bottom-right và page number bottom-left.
```

**Tắt overlays:**
```
Overlay=OFF
```

### 6.5 Thay đổi Design System

```
Thay đổi colorPalette sang: primary=#1E3A5F, secondary=#4A6FA5, accent=#7B9EC7
```

```
Dùng color palette "Corporate" từ COLOR_PALETTES_v4_0.md
```

### 6.6 Điều chỉnh Session Template

```
Chia bài giảng thành 4 buổi, mỗi buổi 90 phút. Cập nhật session assignment cho tất cả slides.
```

### 6.7 Xuất Metadata

```
Xuất Course Metadata JSON với:
- lectureTitle, courseName, academicLevel
- totalSlides, sessionsCount, version
- colorPalette, typography
```

---

## 7. ERROR RECOVERY

### 7.1 Output bị cắt giữa chừng

```
Tiếp tục từ Slide X. Chỉ xuất phần còn lại, không lặp lại.
```

### 7.2 JSON không đầy đủ

```
Hoàn thành JSON cho Slide X. Thiếu các trường: [liệt kê trường thiếu].
```

### 7.3 Coverage Matrix có lỗi

```
Sửa Coverage Matrix. KU-xx chưa được map vào slide nào.
```

### 7.4 Visual bị sai

```
Sửa Visual cho Slide X. Yêu cầu:
- mode: reproduce (không phải conceptual)
- sourceAnchor: chỉ rõ tên file và số trang
- visualSpec: mô tả chi tiết cấu trúc diagram/table
```

### 7.5 Word count không đạt

```
Điều chỉnh Slide X:
- bulletsOnSlide: rút ngắn còn 10-16 từ/bullet
- notesElaboration: mở rộng lên 20-35 từ/bullet
```

### 7.6 Thiếu MCQ/Essay

```
Thêm slide check_previous_mcq cho Buổi X. 3-5 câu MCQ với đáp án trong notes.
```

```
Thêm slide check_previous_essay cho Buổi X. 1-2 câu tự luận với rubric trong notes.
```

### 7.7 Thiếu Purpose slide

```
Thêm slide purpose cho Buổi X. 3-6 outcomes cụ thể cho buổi đó.
```

---

## 8. CHECKLIST SAU KHI TEST

### 8.1 Verification Points

| # | Checkpoint | Cách verify | Expected |
|---|------------|-------------|----------|
| 1 | Citation Format | Tìm `[cite_start]` trong output | = 0 |
| 2 | Coverage Gate | Xem Coverage Matrix | Pending = 0 |
| 3 | Purpose per Session | Đếm slide type="purpose" | = số buổi |
| 4 | MCQ ở mỗi buổi | Đếm slide type="check_previous_mcq" | ≥ 1/buổi |
| 5 | Essay ở mỗi buổi | Đếm slide type="check_previous_essay" | ≥ 1/buổi |
| 6 | Quality Report | Kiểm tra cuối output | Có |
| 7 | Diagram/Table ratio | Xem Quality Report | ≥ 40% |
| 8 | Word Count | Spot-check 3-5 slides | 10-16 / 20-35 |
| 9 | Visual Lock | Kiểm tra random slides | Có mode + visualSpec + altText |
| 10 | Glossary size | Đếm terms | 15-40 |

### 8.2 Prompt kiểm tra nhanh

```
FINAL CHECK. Xác nhận:
1. Pending KU = 0?
2. Mỗi buổi có MCQ + Essay + Purpose + Conclusion?
3. Mỗi slide có bulletsOnSlide + notesElaboration?
4. Mỗi visual có mode + visualSpec + altText?
5. Citation format đúng [cite: xxx]?
6. Diagram/Table ratio ≥ 40%?
```

---

## PHỤ LỤC: QUICK COPY-PASTE WORKFLOW

### A. Workflow hoàn chỉnh (copy từng bước)

**Bước 1:** Upload tài liệu nguồn

**Bước 2:**
```
RUN STAGE 1. Xuất Content Map → KU → Glossary draft → Coverage draft → FinalN.
```

**Bước 3:**
```
RUN STAGE 2. Sinh Outline Slide 01..FinalN. Mỗi slide có VISUAL LOCK.
```

**Bước 4:**
```
RUN STAGE 3A. Xuất JSON Batch 1 (Slides 1-5).
```

**Bước 5:** (lặp lại cho đến hết)
```
có
```

**Bước 6:** Gem tự động xuất Quality Report

### B. One-liner cho tài liệu ngắn

```
RUN ALL STAGES. Upload đã sẵn sàng. Xuất Stage 1 → Stage 2 → Stage 3A (full JSON) → Quality Report.
```

---

**Tham khảo:** CORE_RULES_v4_0.md | EXECUTION_CHECKLIST_v4_0.md | HUONG_DAN_SU_DUNG_CHI_TIET.md

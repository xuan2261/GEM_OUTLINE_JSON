# Documentation Index (`docs/`)

Điều hướng nhanh giữa tài liệu chuẩn hiện hành (**SSOT v4.3.0**) và tài liệu cũ (v4.0) giữ lại để tham khảo lịch sử.

## 1. Single Source of Truth (Dùng tài liệu này trước)

| Mục đích | Tài liệu |
|----------|----------|
| Hướng dẫn sử dụng tổng quát & CLI `json2slides` | [`../README.md`](../README.md) |
| Spec chuẩn Gemini Gem (v4.3.0, 25 slide types, 11 visual kinds, Safe Zone 30px) | [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) |
| Prompt templates từng stage (Stage 1 → 2A → 2B → 3/3.5 → 4A/4B) | [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) |
| Chuyển đổi Universal JSON → Banana-ready JSON | [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) |
| Thiết kế trực quan, Stage 3 / 3.5 (`EDU_DS_V1_MINI`) & Gem KB | [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) |
| Setup Gemini Gem từng bước | [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) |
| Bộ kiểm thử Golden Eval Set & lệnh chạy Linter / CLI | [`../evals/README.md`](../evals/README.md) |

## 2. Tài liệu kiến trúc & kỹ thuật (đã đồng bộ SSOT)

| File | Nội dung |
|------|----------|
| [`project-overview-pdr.md`](project-overview-pdr.md) | Tổng quan sản phẩm, yêu cầu chức năng/phi chức năng |
| [`codebase-summary.md`](codebase-summary.md) | Cấu trúc mã nguồn, package v4.3.0 và TypeScript CLI `json2slides` |
| [`system-architecture.md`](system-architecture.md) | Kiến trúc pipeline, Visual Router & luồng dữ liệu |
| [`examples/educational-slide-example-mach-han-bien.md`](examples/educational-slide-example-mach-han-bien.md) | Ví dụ minh họa bài giảng mạch hạn biên |

## 3. Tài liệu Legacy (v3.0–v4.0 — chỉ tham khảo lịch sử)

Các file sau được viết cho cấu trúc cũ (`CURRENT_v4_0/`, `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và **đã được thay thế** bởi [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md):

- [`HUONG_DAN_SU_DUNG_CHI_TIET.md`](HUONG_DAN_SU_DUNG_CHI_TIET.md)
- [`QUICK_START_VISUAL.md`](QUICK_START_VISUAL.md)
- [`FAQ.md`](FAQ.md)
- [`CHEAT_SHEET.md`](CHEAT_SHEET.md)
- [`VIDEO_TUTORIAL_SCRIPT.md`](VIDEO_TUTORIAL_SCRIPT.md)
- [`GEM_PROMPTS_REFERENCE.md`](GEM_PROMPTS_REFERENCE.md)
- [`code-standards.md`](code-standards.md)
- [`slide-generation-prompt-knowledge-base.md`](slide-generation-prompt-knowledge-base.md)

## 4. Nhật ký kỹ thuật (Historical)

- [`journals/`](journals/) — Nhật ký làm việc theo mốc thời gian (chỉ mang tính lịch sử, không thay thế SSOT).

# Documentation Index (`docs/`)

Điều hướng nhanh giữa **hướng dẫn triển khai v5.1.1** (chuẩn **1 buổi = 1 tiết = 45 phút**), **nguồn sự thật chuẩn (SSOT)**, nhánh tương thích **v4.4.1 cho `.edu.vn`**, và tài liệu lịch sử.

## 1. Hướng dẫn Giảng viên & Power Users (v5.1.1 — Bắt đầu tại đây)

| Hướng dẫn | Đối tượng áp dụng | Ghi chú chính |
|-----------|-------------------|---------------|
| [`guides/01-GEMINI-APP-SKILLS.md`](guides/01-GEMINI-APP-SKILLS.md) | Giảng viên dùng **Gemini cá nhân (`@gmail.com`, 18+)** | Upload `lecture-slide-architect-v5.1.1.zip` (`SKILL.md` ở gốc) thay Personal Gems (xóa 16–17/12/2026) |
| [`guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) | Giảng viên dùng **ChatGPT Web (Free/Plus/Pro)** & **Edu/Business** | Upload `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` (Plugin / `@plugin-creator`) hoặc ChatGPT Projects (`SKILL.md` + 4 file `references/`) thay Custom GPTs (ngừng 11/12/2026) |
| [`guides/03-GEMINI-EDU-AND-POWER-USERS.md`](guides/03-GEMINI-EDU-AND-POWER-USERS.md) | Tài khoản trường **`.edu.vn`** & **Coding Agents** | `.edu.vn` giữ **v4.4.1** đến ≥ 01/06/2027; Coding Agents cài plugin, đóng gói 2 ZIP & chạy linter **12 quality gates** (`--session-minutes 45\|90`) |

## 2. Single Source of Truth (v5.1.1 Canonical Skill, Plugin & CLI)

| Mục đích | Đường dẫn |
|----------|-----------|
| Tổng quan dự án, bảng chọn nhanh & CLI `json2slides` | [`../README.md`](../README.md) |
| **Skill chính (v5.1.1)** — điều phối toàn bộ Pipeline Stage 1–4B (chuẩn 1 buổi = 1 tiết = 45p) | [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) |
| Tham chiếu Stage 1 — Phân tích nội dung, KU, buổi chuẩn 45p (`10–15` slides, hard cap `18`) & Sizing (`FinalN`) | [`../skills/lecture-slide-architect/references/01-stage1-analysis-and-sizing.md`](../skills/lecture-slide-architect/references/01-stage1-analysis-and-sizing.md) |
| Tham chiếu Stage 2A/2B — Sư phạm, 25 loại slide, 18 trường & Oral Notes | [`../skills/lecture-slide-architect/references/02-stage2-pedagogy-and-outline.md`](../skills/lecture-slide-architect/references/02-stage2-pedagogy-and-outline.md) |
| Tham chiếu Stage 3 / 3.5 — Thiết kế 16:9, Visual Prompts & `EDU_DS_V1_MINI` | [`../skills/lecture-slide-architect/references/03-stage3-design-and-visual-prompts.md`](../skills/lecture-slide-architect/references/03-stage3-design-and-visual-prompts.md) |
| Tham chiếu Stage 4A — Universal JSON Schema & xuất `.pptx` (`json2slides`) | [`../skills/lecture-slide-architect/references/04a-stage4a-json-pptx.md`](../skills/lecture-slide-architect/references/04a-stage4a-json-pptx.md) |
| Tham chiếu Stage 4B — Ánh xạ 25 → 4 Banana types / Google Slides | [`../skills/lecture-slide-architect/references/04b-stage4b-banana-google-slides.md`](../skills/lecture-slide-architect/references/04b-stage4b-banana-google-slides.md) |
| JSON Schema máy kiểm chứng | [`../skills/lecture-slide-architect/assets/slide-schema.json`](../skills/lecture-slide-architect/assets/slide-schema.json) |
| Portable Skills-Only Plugin manifests, OpenAI `"Education & Research"` (`shortDescription` ≤ 30 chars) & assets (MCP hoãn sang 2027) | [`../plugin.json`](../plugin.json), [`../.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`../.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), [`../assets/icon.png`](../assets/icon.png), [`../assets/logo.png`](../assets/logo.png) |
| Release Packager — xuất đồng thời `lecture-slide-architect-v5.1.1.zip` & `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` | [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) (`npm run pack:skill`) |
| Bộ kiểm thử Golden Eval Set & lệnh chạy Linter (**12 quality gates**, `--session-minutes 45\|90`) / CLI | [`../evals/README.md`](../evals/README.md) |

## 3. Nhánh tương thích `.edu.vn` (v4.4.1 — hoạt động đến ≥ 01/06/2027)

Dành riêng cho tài khoản **Google Workspace for Education (`.edu.vn`)** chưa bật Gemini App Skills:

| File | Nội dung |
|------|----------|
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Hướng dẫn setup Gemini Gem 4 file |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) | Spec tổng hợp v4.4.1 (buổi chuẩn 45p = 1 tiết, `10–15` slides / hard cap `18`, 2 slides Essay→MCQ, 25 slide types, Safe Zone 30px) |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) | Prompt templates từng stage (Stage 1 → 4B) |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) | Bố cục 16:9, Stage 3 / 3.5 (`EDU_DS_V1_MINI`) & Gem KB |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) | Ánh xạ Universal JSON → Banana-ready JSON |

## 4. Tài liệu kiến trúc & kỹ thuật

| File | Nội dung |
|------|----------|
| [`project-overview-pdr.md`](project-overview-pdr.md) | Tổng quan sản phẩm, yêu cầu chức năng/phi chức năng |
| [`codebase-summary.md`](codebase-summary.md) | Cấu trúc mã nguồn và TypeScript CLI `json2slides` |
| [`system-architecture.md`](system-architecture.md) | Kiến trúc pipeline, Visual Router & luồng dữ liệu |
| [`examples/educational-slide-example-mach-han-bien.md`](examples/educational-slide-example-mach-han-bien.md) | Ví dụ minh họa bài giảng mạch hạn biên |

## 5. Tài liệu Legacy (v3.0–v4.0 — chỉ tham khảo lịch sử)

Các file sau được viết cho cấu trúc cũ (`CURRENT_v4_0/`, `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và **đã được thay thế** bởi [`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md) (v5.1.1) và [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) (v4.4.1):

- [`HUONG_DAN_SU_DUNG_CHI_TIET.md`](HUONG_DAN_SU_DUNG_CHI_TIET.md)
- [`QUICK_START_VISUAL.md`](QUICK_START_VISUAL.md)
- [`FAQ.md`](FAQ.md)
- [`CHEAT_SHEET.md`](CHEAT_SHEET.md)
- [`VIDEO_TUTORIAL_SCRIPT.md`](VIDEO_TUTORIAL_SCRIPT.md)
- [`GEM_PROMPTS_REFERENCE.md`](GEM_PROMPTS_REFERENCE.md)
- [`code-standards.md`](code-standards.md)
- [`slide-generation-prompt-knowledge-base.md`](slide-generation-prompt-knowledge-base.md)

## 6. Nhật ký kỹ thuật (Historical)

- [`journals/`](journals/) — Nhật ký làm việc theo mốc thời gian (chỉ mang tính lịch sử, không thay thế SSOT).

# Documentation Index (`docs/`)

Điều hướng nhanh giữa **hướng dẫn triển khai v6.0.0** (chuẩn **1 buổi = 1 tiết = 45 phút**, **Fast Track 45p**, **slim `defaultStyle` IR**, xuất song sinh `.pptx` + `.html` offline 0-CDN), **nguồn sự thật chuẩn (SSOT)**, nhánh tương thích **v4.5.0 cho `.edu.vn`**, và tài liệu lịch sử.

## 1. Hướng dẫn Giảng viên & Power Users (v6.0.0 — Bắt đầu tại đây)

| Hướng dẫn | Đối tượng áp dụng | Ghi chú chính |
|-----------|-------------------|---------------|
| [`guides/01-GEMINI-APP-SKILLS.md`](guides/01-GEMINI-APP-SKILLS.md) | Giảng viên dùng **Gemini cá nhân (`@gmail.com`, 18+)** | Upload `lecture-slide-architect-v6.0.0.zip`, Fast Track 45p (2 bước), 2 lối ra 0-CLI (**Skill → Canvas** 1-click Google Slides/PDF/`.pptx` & **1 bước HTML Offline 0-CDN**) |
| [`guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) | Giảng viên dùng **ChatGPT Web (Free/Plus/Pro)** & **Edu/Business** | Upload `chatgpt-plugin-lecture-slide-architect-v6.0.0.zip` (`@plugin-creator`), mặc định **Code Interpreter** chạy `scripts/build_pptx_mini.py` trả `deck.json` + `deck.pptx` + `slides.html`, tùy chọn **ChatGPT Slides**, và **Projects (Free, 4–5 file)** |
| [`guides/03-GEMINI-EDU-AND-POWER-USERS.md`](guides/03-GEMINI-EDU-AND-POWER-USERS.md) | Tài khoản trường **`.edu.vn`** & **Coding Agents** | `.edu.vn` dùng **v4.5.0** đến ≥ 01/06/2027 (+ mẹo 2 bước Gem → Canvas); Coding Agents chạy `convert --format both --strict` & `export --target ppt-master` |

## 2. Single Source of Truth (v6.0.0 Canonical Skill, Plugin & CLI)

| Mục đích | Đường dẫn |
|----------|-----------|
| Tổng quan dự án, bảng chọn nhanh & CLI `json2slides` | [`../README.md`](../README.md) |
| **Skill chính (v6.0.0)** — Fast Track 45p, Platform-Adaptive Delivery & 12 Quality Gates | [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) |
| Tham chiếu Stage 1 — Phân tích nội dung, KU, Fast Track 45p (`10–15` slides, hard cap `18`) & Sizing (`FinalN`) | [`../skills/lecture-slide-architect/references/01-stage1-analysis-and-sizing.md`](../skills/lecture-slide-architect/references/01-stage1-analysis-and-sizing.md) |
| Tham chiếu Stage 2A/2B — Sư phạm, 25 loại slide, 18 trường, `visualSpec` & Oral Notes | [`../skills/lecture-slide-architect/references/02-stage2-pedagogy-and-outline.md`](../skills/lecture-slide-architect/references/02-stage2-pedagogy-and-outline.md) |
| Tham chiếu Stage 3 / 3.5 — Thiết kế 16:9, Zero-CDN HTML tokens, Visual Prompts & `EDU_DS_V1_MINI` | [`../skills/lecture-slide-architect/references/03-stage3-design-and-visual-prompts.md`](../skills/lecture-slide-architect/references/03-stage3-design-and-visual-prompts.md) |
| Tham chiếu Stage 4A — Slim Universal JSON (`defaultStyle`), `json2slides` PPTX/HTML & `export --target ppt-master` | [`../skills/lecture-slide-architect/references/04a-stage4a-json-pptx.md`](../skills/lecture-slide-architect/references/04a-stage4a-json-pptx.md) |
| Tham chiếu Branch B — ChatGPT Code Interpreter (`build_pptx_mini.py`), Gemini Web (Canvas/HTML), Claude Web & Legacy Banana JSON | [`../skills/lecture-slide-architect/references/04b-stage4b-banana-google-slides.md`](../skills/lecture-slide-architect/references/04b-stage4b-banana-google-slides.md) |
| JSON Schema máy kiểm chứng (hỗ trợ `theme` + root `defaultStyle`) | [`../skills/lecture-slide-architect/assets/slide-schema.json`](../skills/lecture-slide-architect/assets/slide-schema.json) |
| Portable Skills-Only Plugin manifests, OpenAI `"Education & Research"` (`shortDescription` ≤ 30 chars) & assets (MCP hoãn sang 2027) | [`../plugin.json`](../plugin.json), [`../.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`../.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), [`../assets/icon.png`](../assets/icon.png), [`../assets/logo.png`](../assets/logo.png) |
| Release Packager — xuất đồng thời `lecture-slide-architect-v6.0.0.zip` & `chatgpt-plugin-lecture-slide-architect-v6.0.0.zip` | [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) (`npm run pack:skill`) |
| Bộ kiểm thử Golden Eval Set (gồm slim fixture `he_thong_so_dem_45m_v6.stage4a.json`) & Linter 12 gates | [`../evals/README.md`](../evals/README.md) |

## 3. Nhánh tương thích `.edu.vn` (v4.5.0 — hoạt động đến ≥ 01/06/2027)

Dành riêng cho tài khoản **Google Workspace for Education (`.edu.vn`)** chưa bật Gemini App Skills:

| File | Nội dung |
|------|----------|
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Hướng dẫn setup Gemini Gem 4 file + mẹo 2 bước Gem → Canvas |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) | Spec tổng hợp v4.5.0 (buổi chuẩn 45p = 1 tiết, `10–15` slides / hard cap `18`, 2 slides Essay→MCQ, `6–11` Core, slim `defaultStyle`, Safe Zone 30px) |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) | Prompt templates từng stage (Fast Track 45p + Stage 1 → 4B) |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) | Bố cục 16:9, Stage 3 / 3.5 (`EDU_DS_V1_MINI`) & Gem KB |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) | Ánh xạ Universal JSON → Banana-ready JSON (legacy compat) |

## 4. Tài liệu kiến trúc & kỹ thuật

| File | Nội dung |
|------|----------|
| [`project-overview-pdr.md`](project-overview-pdr.md) | Tổng quan sản phẩm v6.0.0, yêu cầu chức năng/phi chức năng |
| [`codebase-summary.md`](codebase-summary.md) | Cấu trúc mã nguồn, TypeScript CLI `json2slides`, HTML builder & `ppt-master` exporter |
| [`system-architecture.md`](system-architecture.md) | Kiến trúc pipeline, slim `defaultStyle` IR, Session 45p/90p & 12 Quality Gates |
| [`examples/educational-slide-example-mach-han-bien.md`](examples/educational-slide-example-mach-han-bien.md) | Ví dụ minh họa bài giảng mạch hạn biên |

## 5. Tài liệu Legacy (v3.0–v4.0 — chỉ tham khảo lịch sử)

Các file sau được viết cho cấu trúc cũ (`CURRENT_v4_0/`, `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và **đã được thay thế** bởi [`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md) (v6.0.0) và [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) (v4.5.0):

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

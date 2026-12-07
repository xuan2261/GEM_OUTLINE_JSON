# Documentation Index (`docs/`)

Điều hướng nhanh giữa **hướng dẫn triển khai v6.3.0** (chuẩn **1 buổi = 1 tiết = 45 phút**, **Full Stage hoặc Fast Track 45p**, **Teaching Moves**, **5 Luật Anti-Slop**, **22 cổng kiểm định**, `slides[].layout`, `visual.svg`/`imageFile`, **Design-Ready Deck Brief** đa plugin, tích hợp lỏng **`xuan2261/interactive-slides`** cho HTML5 Reveal.js 5.2 + KaTeX + widget tương tác, xuất song sinh `.pptx` + `.html` offline), **nguồn sự thật chuẩn (SSOT)**, nhánh tương thích **v4.5.1 cho `.edu.vn`**, và tài liệu lịch sử.

## 1. Hướng dẫn Giảng viên & Power Users (v6.3.0 — Bắt đầu tại đây)

| Hướng dẫn | Đối tượng áp dụng | Ghi chú chính |
|-----------|-------------------|---------------|
| [`guides/01-GEMINI-APP-SKILLS.md`](guides/01-GEMINI-APP-SKILLS.md) | Giảng viên dùng **Gemini cá nhân (`@gmail.com`, 18+)** | Upload Skill ZIP từ Drive `RELEASES_FOR_LECTURERS/`, Full Stage / Fast Track 45p, Teaching Moves, `slides[].layout`, `visual.svg`, QA trung thực & 2 lối ra 0-CLI (**Skill → Canvas** & **HTML5 `interactive-slides` / 1 bước Zero-CDN fallback**) |
| [`guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) | Giảng viên dùng **ChatGPT Web (Free/Plus/Pro)** & **Edu/Business** | Upload Plugin ZIP (`@plugin-creator`, có sẵn `build_pptx_mini.py` để upload thủ công khi cần); **Honest Runtime + Hợp đồng `python-pptx`**: có script → `--lint-only --strict` (22 cổng) rồi build `.pptx`+`.html` (`interactive-slides` / SHA-256 CSP)+`content.md`; thiếu script → nói rõ Lượt 1 & dựng `python-pptx` theo hợp đồng hoặc bàn giao **`$interactive-slides`** / **Design-Ready Deck Brief**; bộ **ChatGPT-Project-Files** 6 file tự chứa (không cần `04b`) |
| [`guides/03-GEMINI-EDU-AND-POWER-USERS.md`](guides/03-GEMINI-EDU-AND-POWER-USERS.md) | Tài khoản trường **`.edu.vn`** & **Coding Agents** | `.edu.vn` dùng **v4.5.1** qua thư mục công khai Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/` đến ≥ 01/06/2027 (+ mẹo Gem → Canvas); Coding Agents chạy lint **22 cổng**, `convert --format both --html-engine auto --strict` (`xuan2261/interactive-slides` + zero-CDN fallback) & `export --target interactive-slides\|ppt-master` |

## 2. Single Source of Truth (Canonical Skill, Plugin & CLI)

| Mục đích | Đường dẫn |
|----------|-----------|
| Tổng quan dự án, bảng chọn nhanh & CLI `json2slides` | [`../README.md`](../README.md) |
| **Skill chính** — `<= 7.500` chars, Full Stage Hard Stop / Fast Track 45p, Teaching Moves, 5 Anti-Slop Rules, 6 Canonical Archetypes (`slides[].layout`), `visual.svg`/`imageFile`, tích hợp `$interactive-slides`, Honest Runtime & Render Contract, QA trung thực & 22 cổng | [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) |
| Tham chiếu Stage 1 — Phân tích nội dung, KU, Hard Stop, Fast Track 45p (`10–15` slides, hard cap `18`) & Sizing (`FinalN`) | [`../skills/lecture-slide-architect/references/01-stage1-analysis-and-sizing.md`](../skills/lecture-slide-architect/references/01-stage1-analysis-and-sizing.md) |
| Tham chiếu Stage 2A/2B — Sư phạm, Teaching Moves (§4.0), 25 loại slide, Right-Sized Bullets (§2.1), `definitionBox`/`rememberBox`, 18 trường, `visualSpec`, `renderDescription` & Oral Notes | [`../skills/lecture-slide-architect/references/02-stage2-pedagogy-and-outline.md`](../skills/lecture-slide-architect/references/02-stage2-pedagogy-and-outline.md) |
| Tham chiếu Stage 3 / 3.5 — Thiết kế 16:9, Contrast `>= 3:1` + 3 Semantic Accents, `interactive-slides` HTML5 + Zero-CDN fallback CSP, **§1.10 Technical Figures (`visual.svg` / `matplotlib` PNG)**, Visual Prompts & `EDU_DS_V1_MINI` | [`../skills/lecture-slide-architect/references/03-stage3-design-and-visual-prompts.md`](../skills/lecture-slide-architect/references/03-stage3-design-and-visual-prompts.md) |
| Tham chiếu Stage 4A — Universal JSON (`layout`, `visual.svg`/`imageFile`, `defaultStyle`), `json2slides` (`--html-engine`, `export --target interactive-slides`), Honest Runtime & `python-pptx` Contract (§6), `--lint-only --strict` (22 cổng), QA trung thực (§3.2) & Brief tóm tắt (§7) — **tự chứa cho ChatGPT Projects** | [`../skills/lecture-slide-architect/references/04a-stage4a-json-pptx.md`](../skills/lecture-slide-architect/references/04a-stage4a-json-pptx.md) |
| Tham chiếu Branch B — Design-Ready Deck Brief, **Interactive HTML5 Handoff (`xuan2261/interactive-slides`, §2.4)**, Gemini Web (Canvas/HTML), Claude Web & Legacy Banana JSON | [`../skills/lecture-slide-architect/references/04b-stage4b-banana-google-slides.md`](../skills/lecture-slide-architect/references/04b-stage4b-banana-google-slides.md) |
| JSON Schema máy kiểm chứng (`layout`, `visual.svg`, `imageFile`, `theme` + root `defaultStyle`) | [`../skills/lecture-slide-architect/assets/slide-schema.json`](../skills/lecture-slide-architect/assets/slide-schema.json) |
| Portable Skills-Only Plugin manifests, OpenAI `"Education & Research"` (`shortDescription` ≤ 30 chars, `defaultPrompt` ≤ 128 chars) & assets (MCP hoãn sang 2027) | [`../plugin.json`](../plugin.json), [`../.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`../.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), [`../assets/icon.png`](../assets/icon.png), [`../assets/logo.png`](../assets/logo.png) |
| Release Packager — xuất đồng thời 2 ZIP (Gemini & ChatGPT Plugin) + thư mục tự chứa `dist/releases/ChatGPT-Project-Files/` (6 file) | [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) (`npm run pack:skill`) |
| GitHub Actions CI — Node 22 (`typecheck`, `build`, `vitest`, `pack-skill --check-only`, 22-gate golden lint) & Python 3.12 (`pytest`, `ruff`) | [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml) |
| Bộ kiểm thử Golden Eval Set (gồm fixture 45m `he_thong_so_dem_45m_v6.stage4a.json`) & Linter 22 cổng | [`../evals/README.md`](../evals/README.md) |

## 3. Nhánh tương thích `.edu.vn` (v4.5.1 — hoạt động đến ≥ 01/06/2027)

Dành riêng cho tài khoản **Google Workspace for Education (`.edu.vn`)** chưa bật Gemini App Skills (bản công khai cho giảng viên nằm tại Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/`):

| File | Nội dung |
|------|----------|
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Hướng dẫn setup Gemini Gem 4 file + mẹo 2 bước Gem → Canvas *(giữ 13 cổng cấu trúc tương thích)* |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) | Spec tổng hợp v4.5.1 (buổi chuẩn 45p = 1 tiết, `10–15` slides / hard cap `18`, 2 slides Essay→MCQ, `6–11` Core, `visualSpec` bắt buộc cho 9 structured kinds, slim `defaultStyle`, Safe Zone 30px) |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) | Prompt templates từng stage (Fast Track 45p + Stage 1 → 4B, 13 cổng kiểm định) |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) | Bố cục 16:9, Stage 3 / 3.5 (`EDU_DS_V1_MINI`) & Gem KB |
| [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) | Ánh xạ Universal JSON → Banana-ready JSON (legacy compat) |

## 4. Tài liệu kiến trúc & kỹ thuật

| File | Nội dung |
|------|----------|
| [`project-overview-pdr.md`](project-overview-pdr.md) | Tổng quan sản phẩm, yêu cầu chức năng/phi chức năng |
| [`codebase-summary.md`](codebase-summary.md) | Cấu trúc mã nguồn, TypeScript CLI `json2slides`, pure-TS vector SVG, HTML builder, CI & `ppt-master` exporter |
| [`system-architecture.md`](system-architecture.md) | Kiến trúc pipeline, `defaultStyle` IR, Session 45p/90p, Honest Runtime & 22 Automated Linter Gates |
| [`examples/educational-slide-example-mach-han-bien.md`](examples/educational-slide-example-mach-han-bien.md) | Ví dụ minh họa bài giảng mạch hạn biên |

## 5. Tài liệu Legacy (v3.0–v4.0 — chỉ tham khảo lịch sử)

Các file sau được viết cho cấu trúc cũ (`CURRENT_v4_0/`, `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và **đã được thay thế** bởi [`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md) và [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) (v4.5.1):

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

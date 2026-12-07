# GEM_OUTLINE_JSON - Project Overview & PDR

> **SSOT:** Canonical Agent Skill **v6.3.0** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (đóng gói qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) thành `lecture-slide-architect-v6.3.0.zip` cho Gemini App Skills, `chatgpt-plugin-lecture-slide-architect-v6.3.0.zip` cho ChatGPT Web Plugin với `plugin.json`, `assets/`, `skills/`, và thư mục tự chứa 6 file `dist/releases/ChatGPT-Project-Files/`; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, `defaultPrompt` ≤ 3 × 128 chars); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan Dự Án

**GEM_OUTLINE_JSON** là hệ thống tạo bài giảng trình chiếu tự động cho giảng viên đại học, kết hợp **Canonical Agent Skill (`v6.3.0`)** / **Gemini Gem Package cho `.edu.vn` (`v4.5.1`)** để sinh outline/Universal JSON học thuật theo chuẩn **1 buổi = 1 tiết = 45 phút**, **Teaching Moves**, **5 Luật Anti-Slop**, **22 cổng kiểm định** và **Full Stage từng bước (khuyên dùng)** (hoặc **Fast Track 45p** tùy chọn), cùng **Design-Ready Deck Brief** bàn giao cho plugin thiết kế ngoài (`$interactive-slides`, `$slide-design-pro`, `ppt-master`, Gemini Canvas, Claude) và TypeScript CLI **`json2slides`** xuất song sinh PowerPoint (`.pptx`) + trình chiếu **HTML5 (`xuan2261/interactive-slides` Reveal.js 5.2 + KaTeX + widget tương tác, fallback zero-CDN)**.

### 1.1 Mục Tiêu Chính

| Mục tiêu | Quy chuẩn v6.3.0 / v4.5.1 |
|----------|---------------------------|
| Coverage-first | Phủ trọn kiến thức tài liệu nguồn (`Pending KU = 0` tại Coverage Gate) |
| Visual-first | ≥40% slide dùng visual học thuật (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`, `list`, `image`) kèm `visualSpec` gọn **bắt buộc** cho 9 structured kinds (cổng #3) hoặc hình kỹ thuật tự vẽ `visual.svg` / `matplotlib` PNG `visual.imageFile` (#18–20), và `renderDescription` khác biệt hoàn toàn `description`/`altText` (cổng #14) |
| Session-based | Buổi chuẩn **1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`), Buổi 2+ có **2 slides** Check-Previous (`1` `check_previous_essay` 4–5p → `1` `check_previous_mcq` 2–3p), `1` `purpose` (2–3p), **`6–11` Core** (28–32p), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)* |
| Zero-CLI Delivery | **Gemini** (2 bước Skill → Canvas hoặc HTML5 qua `/interactive-slides` / `merge.html` 4-marker + 1 bước Zero-CDN fallback); **ChatGPT** (kiểm tra `build_pptx_mini.py` trên disk: nếu có → chạy `--lint-only --strict` rồi xuất `.pptx`+`.html` [`interactive-slides`/SHA-256]+`content.md`; nếu vắng mặt → báo trung thực Lượt 1 & chạy **Hợp đồng `python-pptx`**, gọi **`$interactive-slides`** cho HTML, hoặc xuất **Design-Ready Deck Brief**); **Claude Web** (`pptx` / `interactive-slides` / Artifacts HTML) |
| Anti-Slop & Teaching Moves | 5 Luật Anti-Slop + v6.3.0: xoay vòng `>= 4` trong 6 canonical archetypes (`slides[].layout` bắt buộc ở Stage 4A, #16 & #17), 0 AI meta-talk trên slide/speakerNotes (#15), Right-Sized Bullets (`2–4` visual-heavy / `3–5` text-led), `>= 25%` Core/Closing có callouts [min 2 trên full deck `>= 6`] + `>= 50%` visual có `caption` (#16), **1 Teaching Move/slide** (`[VD]`, `[NHẦM]`, `[ĐỐI CHIẾU]`, `[HỎI]`, `[BÀI TẬP]`, kèm mid-session checkpoint & worked example, #22), tương phản khung `>= 3:1` + 3 màu nhấn ngữ nghĩa |

### 1.2 Đối Tượng Sử Dụng

- **Giảng viên đại học** (primary) — soạn bài giảng chuẩn học thuật từ giáo trình (Gemini App Skills, ChatGPT Plugins/Multi-Plugin/Projects, Claude Web, hoặc `.edu.vn` Gems)
- **AI/LLM developers & Coding Agents** — tích hợp pipeline tự động hoá (linter **22 quality gates**, `build_pptx_mini.py --lint-only --strict`, `convert --format both --html-engine auto`, `export --target interactive-slides|ppt-master`, Golden Evals, CI `.github/workflows/ci.yml`)
- **Presentation automation** — xuất PowerPoint (`.pptx` bảng native + pure-TS vector SVG + `visual.svg`/`imageFile`), HTML5 tương tác (`xuan2261/interactive-slides` Reveal.js 5.2 + KaTeX hoặc fallback zero-CDN), Google Slides (Canvas / Stage 3.5), hoặc handoff `$interactive-slides` / `ppt-master` / `$slide-design-pro`

## 2. Tính Năng Chính

### 2.1 Full Staged Pipeline (Khuyên dùng) & Optional Fast Track 45p (`v6.3.0`)

```text
FULL STAGED PIPELINE (Khuyên dùng — HARD STOP chờ duyệt cuối mỗi Stage khi gọi `full stage`):
  STAGE 1 / 1.1 : Content Map + KU List + Glossary Draft + Coverage Matrix + FinalN ─⛔ STOP
  STAGE 2A      : Skeleton Outline (6 Canonical Archetypes) + Coverage Gate (Pending = 0) ─⛔ STOP
  STAGE 2B      : Content Detail (18 fields, Teaching Moves, Callouts, Visual Blueprints, Oral Notes ≈ 60–80 từ/phút) ─⛔ STOP
  HANDOFF / EXPORT:
    ├── External Slide Designer Handoff: 4-marker content.md -> $interactive-slides / merge.html | Design-Ready Deck Brief (`04b` / tóm tắt `04a §7`, <=15 slides/Brief) → $slide-design-pro | ppt-master | Gemini Canvas | ChatGPT Slides | Claude pptx
    ├── STAGE 3 / 3.5 : Slide Generation Prompts (Markdown tập con cổng phi-JSON, §1.10 SVG/PNG hoặc EDU_DS_V1_MINI prose)
    ├── STAGE 4A      : Universal JSON (`slides[].layout`, `visual.svg`/`imageFile`, `defaultStyle`, `theme`, 22 quality gates)
    │     ├── Coding Agents:  lint (22 gates) → json2slides convert --format pptx|html|both --html-engine auto
    │     ├── Loose Handoff:  json2slides export --target interactive-slides | ppt-master
    │     └── ChatGPT CI:     có `build_pptx_mini.py` trên disk (`scripts/` hoặc `/mnt/data/`) → `--lint-only --strict` rồi build `.pptx`+`.html`+`content.md`; nếu vắng mặt → báo trung thực Lượt 1 & chạy hợp đồng `python-pptx`, gọi `$interactive-slides` cho HTML, hoặc xuất JSON / Brief
    └── STAGE 4B      : Archived Legacy Banana JSON (per-slide)

FAST TRACK 45p (Tùy chọn cho 1 buổi <= 15 slides — vẫn giữ đủ Teaching Moves, 5 Luật Anti-Slop & Callout boxes!):
  Step 1 : Stage 1 + 2A (Content Map, KU List, Coverage Gate Pending = 0, Skeleton gọn)
  Step 2 : Xuất trọn 1 buổi (Stage 4A JSON có `layout` & root `defaultStyle`, 4-marker `content.md` / HTML, hoặc Design-Ready Deck Brief; `RESUME FROM SLIDE X` nếu bị cắt)
```

### 2.2 Slim v6.3.0 IR, `slides[].layout` & VISUAL LOCK

- **Root `defaultStyle` IR & `slides[].layout`:** Khai báo `theme`, `colorPalette` và `defaultStyle` (`layout: { ratio: "16:9", marginPx: 30, signatureOverlay: { enabled: false } }`, `typographyPt`, `colorPalette` — alias `typography`/`aspectRatio` vẫn được chấp nhận) ở cấp root, kết hợp trường **`slides[].layout`** bắt buộc chọn 1 trong 6 canonical archetypes ở Stage 4A JSON.
- **VISUAL LOCK & Hình kỹ thuật (`visual.svg` / `imageFile`):** Giảm ảo giác visual bằng ràng buộc `visual.mode` (`reproduce` | `reconstruct` | `conceptual`), `visual.sourceAnchor`, `visual.mustIncludeLabels`, `visual.mustNotInclude`, `visual.altText` (bắt buộc không rỗng), `visual.renderDescription` khác biệt `description`/`altText`, `visual.visualSpec` gọn **bắt buộc** cho 9 structured kinds, cùng hỗ trợ hình kỹ thuật tự vẽ bằng vector SVG (`visual.svg`, `<= 16 KB`) hoặc PNG tạo từ `matplotlib` (`visual.imageFile`).

### 2.3 Density, Right-Sized Bullets, Teaching Moves & Speaker Notes

| Thành phần | Quy chuẩn |
|------------|-----------|
| `bulletsOnSlide` | **Right-Sized Bullets:** Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) hoặc core slide mang academic `visual.kind` dùng **`2–4` bullets** (lint `2–5`); text-led Core/Closing dùng **`3–5` bullets** (lint `3–6`); 13 `LEVEL_1_TYPES` dùng **`0–6`** (`0–3` pref. mở đầu/phân cách/tham khảo/phụ lục); `10–16` từ/bullet (`<= 20` max); 0 AI meta-talk |
| Teaching Moves | Mỗi slide nội dung gắn đúng **1 move** (`[VD]`, `[NHẦM]`, `[ĐỐI CHIẾU]`, `[HỎI]`, `[BÀI TẬP]`, cổng #22) ở Stage 2A/2B/4A |
| `notesElaboration` | Tùy chọn ở Stage 4A JSON (20–35 từ/bullet khi xuất Stage 2B Markdown đầy đủ); nơi chứa lưu ý phạm vi giáo án |
| `speakerNotes` | Kịch bản văn nói trực tiếp **≈ 60–80 từ/phút** — tự nhiên như lời giảng trên lớp, không nhét nhãn phạm vi |
| `sources` | Bắt buộc không rỗng trên mọi slide trừ `title` và `session_divider` |

### 2.4 Design System & 6 Canonical Layout Archetypes

- **Palette mặc định:** `education` (`#2E5266`, `#6E8898`, `#9FB1BC`, `#2C3E50`, `#FFFFFF`) + 6 theme khác trong [`../src/slides/themes.ts`](../src/slides/themes.ts)
- **3 Semantic Accents & Contrast `>= 3:1`:** **Signal Amber `#D97706`** (highlight/`rememberBox`), **Feedback Teal `#0F766E`** (positive/`definitionBox`), **Alert Crimson `#DC2626`** (warning/`commonMistakes`); viền/khung đạt tương phản `>= 3:1`
- **6 Canonical Archetypes (`slides[].layout`):** Xoay vòng `>= 4` archetypes (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`; max `2` liên tiếp; cấm lặp `"KIẾN THỨC TRỌNG TÂM"`)
- **Typography & Layout:** `16:9`, `marginPx: 30` bốn cạnh, H1 `40–46pt`, H2 `30–34pt`, Body `>= 26pt`, Bullets `>= 22–24pt`, Caption `>= 18–20pt`, WCAG AA `>= 4.5:1` (AAA pref.), `signatureOverlay.enabled: false` mặc định

## 3. Product Development Requirements (PDR)

### 3.1 Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | Trích xuất Content Map & Knowledge Units (KU) có truy xuất nguồn (`sources`) từ tài liệu nguồn (PDF/DOCX/MD) | High |
| FR-02 | Coverage Gate đảm bảo `Pending = 0` trước khi xuất nội dung chi tiết hoặc JSON | High |
| FR-03 | Hỗ trợ **Full Staged Pipeline** (kèm Hard `full stage` Stop Rule) và **Fast Track 45p** tùy chọn cho buổi đơn `<= 15` slides | High |
| FR-04 | Xuất Universal JSON Stage 4A (`slides[].layout`, `visual.svg`/`imageFile`, `defaultStyle`) và chuyển đổi `.pptx` + HTML5 (`xuan2261/interactive-slides` Reveal.js 5.2 ưu tiên, fallback zero-CDN SHA-256 CSP) qua `json2slides convert --format pptx\|html\|both` | High |
| FR-05 | Hỗ trợ **Multi-Plugin Handoff** (**Design-Ready Deck Brief**, `04b` §2.4 4-marker `interactive-slides` `content.md` cho `$interactive-slides`/`merge.html`, `$slide-design-pro`, Gemini Canvas, Claude `pptx` & loose export `json2slides export --target interactive-slides\|ppt-master`) | High |
| FR-06 | Tuân thủ **Honest Runtime + Hợp đồng `python-pptx` (v6.3.0)**: kiểm tra `build_pptx_mini.py` trên disk (`scripts/` hoặc `/mnt/data/`) — nếu có thì chạy `--lint-only --strict` rồi build `.pptx`+`.html` (`interactive-slides`/SHA-256)+`content.md`; nếu vắng mặt thì báo trung thực Lượt 1 & dùng `python-pptx` dựng PPTX theo hợp đồng, gọi `$interactive-slides` cho HTML, hoặc xuất JSON/Brief; hỗ trợ Gemini Canvas / `/interactive-slides`, Claude Web | High |
| FR-07 | Hỗ trợ Session Template chuẩn 45 phút (2 slides `check_previous_essay` → `check_previous_mcq`, `1` `purpose`, `6–11` Core, `1` `conclusion_guidance`, `10–15` slides, hard cap `18`; tùy chọn 90 phút) | High |
| FR-08 | Kiểm chuẩn **22 quality gates** ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) & `build_pptx_mini.py --lint-only --strict`, `--session-minutes 45\|90`), Golden Eval Set ([`../evals/README.md`](../evals/README.md)), GitHub Actions CI ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)) & đóng gói xác định 2 ZIP + thư mục `dist/releases/ChatGPT-Project-Files/` (6 file) + kiểm định limit OpenAI qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) | High |

### 3.2 Non-Functional Requirements

| ID | Requirement | Metric |
|----|-------------|--------|
| NFR-01 | Font đọc rõ từ xa | Body ≥ 26pt, Bullets ≥ 22pt |
| NFR-02 | Contrast WCAG & Projector | Text AA ≥ 4.5:1 (AAA pref.); card/border contrast ≥ 3:1 + 3 Semantic Accents |
| NFR-03 | Right-Sized Slide Density | `2–4` (lint `2–5`) visual-heavy; `3–5` (lint `3–6`) text-led Core/Closing; `0–6` (`0–3` pref.) L1; `< 80%` identical layout pair |
| NFR-04 | Visuals, Callouts, Teaching Moves & Anti-Slop | ≥ 40% academic visuals + `visualSpec` hoặc `visual.svg`/`imageFile` (#18–20); distinct `renderDescription` & `slides[].layout` (#14, #17); 0 slide meta-talk (#15); callouts & captions (#16); nhịp lời thoại `notesPace` (#21); 1 Teaching Move/slide (#22) |
| NFR-05 | Safe Zone & CSP bảo mật | `marginPx: 30` bốn cạnh; deterministic builders (`json2slides`, `build_pptx_mini.py`) dùng `script-src 'sha256-...'`; pure-LLM Web HTML dùng `script-src 'unsafe-inline'` (`default-src 'none'`) hoặc zero-JS CSS |
| NFR-06 | Trần slide mỗi buổi học & Skill Cap | `10–15` slides / buổi 45p (Hard Cap `<= 18`); tùy chọn 90p `20–30` (Hard Cap `<= 35`); `SKILL.md <= 7.500` chars |

## 4. Cấu Trúc Thư Mục & Workflow

Xem cấu trúc thư mục hiện hành và hướng dẫn Quick Start tại [`../README.md`](../README.md) và [`codebase-summary.md`](codebase-summary.md).

## 5. Constraints & Runtime Policy

- **Nguồn dữ liệu**: Chỉ dùng thông tin từ tài liệu nguồn; kiến thức bổ sung phải đánh dấu rõ `(BỔ SUNG – KIẾN THỨC NỀN)`.
- **Canonical Runtime**: TypeScript CLI (`src/cli.ts`). Bản Python (`src/*.py`, `pyproject.toml`) ở chế độ maintenance/frozen; riêng `scripts/build_pptx_mini.py` chạy `--lint-only --strict` & render PPTX/HTML khi xác minh có trên disk (ChatGPT Projects/chat upload/local).
- **Validation**: Mọi output Stage 4A cần chạy qua [`../scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) hoặc `build_pptx_mini.py --lint-only --strict` (**22 quality gates**, `--session-minutes 45|90`, mặc định `45`; Stage 3 Markdown chạy tập con cổng phi-JSON) và `json2slides validate --strict`.

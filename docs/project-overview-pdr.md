# GEM_OUTLINE_JSON - Project Overview & PDR

> **SSOT:** Canonical Agent Skill **v6.1.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (2 gói ZIP phát hành qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs): `lecture-slide-architect-v6.1.1.zip` cho Gemini App Skills & `chatgpt-plugin-lecture-slide-architect-v6.1.1.zip` cho ChatGPT Web Plugin với `plugin.json`, `assets/`, và `skills/`; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, `defaultPrompt` ≤ 3 × 128 chars); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan Dự Án

**GEM_OUTLINE_JSON** là hệ thống tạo bài giảng trình chiếu tự động cho giảng viên đại học, kết hợp **Canonical Agent Skill (`v6.1.1`)** / **Gemini Gem Package cho `.edu.vn` (`v4.5.1`)** để sinh outline/Universal JSON học thuật theo chuẩn **1 buổi = 1 tiết = 45 phút**, **5 Luật Anti-Slop** và **Full Stage từng bước (khuyên dùng)** (hoặc **Fast Track 45p** tùy chọn), cùng **Design-Ready Deck Brief** bàn giao cho plugin thiết kế ngoài (`$slide-design-pro`, `ppt-master`, Gemini Canvas, Claude) và TypeScript CLI **`json2slides`** xuất song sinh PowerPoint (`.pptx`) + trình chiếu **HTML offline 0-CDN**.

### 1.1 Mục Tiêu Chính

| Mục tiêu | Quy chuẩn v6.1.1 / v4.5.1 |
|----------|---------------------------|
| Coverage-first | Phủ trọn kiến thức tài liệu nguồn (`Pending KU = 0` tại Coverage Gate) |
| Visual-first | ≥40% slide dùng visual học thuật (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) kèm `visualSpec` gọn **bắt buộc** cho 9 structured kinds (cổng #3) và `renderDescription` khác biệt hoàn toàn `description`/`altText` (cổng #14) |
| Session-based | Buổi chuẩn **1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`), Buổi 2+ có **2 slides** Check-Previous (`1` `check_previous_essay` 4–5p → `1` `check_previous_mcq` 2–3p), `1` `purpose` (2–3p), **`6–11` Core** (28–32p), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)* |
| Zero-CLI Delivery | **Gemini** (2 bước Skill → Canvas hoặc 1 bước HTML offline 0-CDN dùng `script-src 'unsafe-inline'` / zero-JS CSS); **ChatGPT** (Skills-only Plugin kiểm tra `os.path.exists("build_pptx_mini.py")` — chỉ chạy Code Interpreter khi script có trên disk tại Projects/đính kèm, tuyệt đối không viết script ad-hoc khi vắng mặt; hoặc bàn giao **Design-Ready Deck Brief** sang `$slide-design-pro` / ChatGPT Slides); **Claude Web** (`pptx` / Artifacts) |
| Anti-Slop & Academic | 5 Luật Anti-Slop: xoay vòng `>= 4` trong 6 canonical archetypes, 0 AI meta-talk trên slide (#15), Right-Sized Bullets (`2–4` visual-heavy / `3–5` text-led), `>= 25%` Core/Closing có callouts [min 2 trên full deck `>= 6`] + `>= 50%` visual có `caption` (#16), tương phản khung `>= 3:1` + 3 màu nhấn ngữ nghĩa |

### 1.2 Đối Tượng Sử Dụng

- **Giảng viên đại học** (primary) — soạn bài giảng chuẩn học thuật từ giáo trình (Gemini App Skills, ChatGPT Plugins/Multi-Plugin/Projects, Claude Web, hoặc `.edu.vn` Gems)
- **AI/LLM developers & Coding Agents** — tích hợp pipeline tự động hoá (linter **16 checks**, `convert --format both`, `export --target ppt-master`, Golden Evals, CI `.github/workflows/ci.yml`)
- **Presentation automation** — xuất PowerPoint (`.pptx` bảng native + pure-TS vector SVG), HTML trình chiếu offline 0-CDN, Google Slides (Canvas / Stage 3.5), hoặc handoff `ppt-master` / `$slide-design-pro`

## 2. Tính Năng Chính

### 2.1 Full Staged Pipeline (Khuyên dùng) & Optional Fast Track 45p (`v6.1.1`)

```text
FULL STAGED PIPELINE (Khuyên dùng — HARD STOP chờ duyệt cuối mỗi Stage khi gọi `full stage`):
  STAGE 1 / 1.1 : Content Map + KU List + Glossary Draft + Coverage Matrix + FinalN ─⛔ STOP
  STAGE 2A      : Skeleton Outline (6 Canonical Archetypes) + Coverage Gate (Pending = 0) ─⛔ STOP
  STAGE 2B      : Content Detail (18 fields, Callouts, Visual Blueprints, Oral Notes 80–120w) ─⛔ STOP
  HANDOFF / EXPORT:
    ├── External Slide Designer Handoff: Design-Ready Deck Brief (`04b`, <=15 slides/Brief) → $slide-design-pro | ppt-master | Gemini Canvas | ChatGPT Slides | Claude pptx
    ├── STAGE 3 / 3.5 : Slide Generation Prompts (Markdown 14/16 linter checks hoặc EDU_DS_V1_MINI prose)
    ├── STAGE 4A      : Universal JSON (`defaultStyle`, `theme`, 16 linter checks)
    │     ├── Coding Agents:  lint (16 checks) → json2slides convert --format pptx|html|both
    │     ├── Loose Handoff:  json2slides export --target ppt-master
    │     └── ChatGPT CI:     CHỈ chạy `build_pptx_mini.py` khi `os.path.exists(...)` xác nhận có trên disk (Projects/upload/local); nếu vắng mặt → KHÔNG viết script ad-hoc, xuất `Universal.json` hoặc Design-Ready Deck Brief
    └── STAGE 4B      : Archived Legacy Banana JSON (per-slide)

FAST TRACK 45p (Tùy chọn cho 1 buổi <= 15 slides — vẫn giữ đủ 5 Luật Anti-Slop & Callout boxes!):
  Step 1 : Stage 1 + 2A (Content Map, KU List, Coverage Gate Pending = 0, Skeleton gọn)
  Step 2 : Xuất trọn 1 buổi (Stage 4A JSON root `defaultStyle`, Design-Ready Deck Brief, hoặc HTML offline 0-CDN; `RESUME FROM SLIDE X` nếu bị cắt)
```

### 2.2 Slim v6.1.1 IR & VISUAL LOCK

- **Root `defaultStyle` IR:** Khai báo `theme`, `colorPalette` và `defaultStyle` (`layout: { ratio: "16:9", marginPx: 30, signatureOverlay: { enabled: false } }`, `typographyPt`, `colorPalette` — alias `typography`/`aspectRatio` vẫn được chấp nhận) ở cấp root — tiết kiệm ~28% token bằng cách loại bỏ lặp `style` mỗi slide (KHÔNG BAO GIỜ cắt bỏ `definitionBox`/`rememberBox`, `visual.caption`, hay copy-paste `renderDescription`).
- **VISUAL LOCK:** Giảm ảo giác visual bằng ràng buộc `visual.mode` (`reproduce` | `reconstruct` | `conceptual`), `visual.sourceAnchor`, `visual.mustIncludeLabels`, `visual.mustNotInclude`, `visual.altText` (bắt buộc không rỗng), `visual.renderDescription` khác biệt `description`/`altText`, và `visual.visualSpec` gọn **bắt buộc** cho 9 structured kinds để dựng bảng native / pure-TS vector SVG / HTML thật ngay cả khi không cài `mmdc`/Puppeteer.

### 2.3 Density, Right-Sized Bullets & Speaker Notes

| Thành phần | Quy chuẩn |
|------------|-----------|
| `bulletsOnSlide` | **Right-Sized Bullets:** Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) hoặc core slide mang academic `visual.kind` dùng **`2–4` bullets** (lint `2–5`); text-led Core/Closing dùng **`3–5` bullets** (lint `3–6`); 13 `LEVEL_1_TYPES` dùng **`0–6`** (`0–3` pref. mở đầu/phân cách/tham khảo/phụ lục); `10–16` từ/bullet (`<= 20` max); 0 AI meta-talk |
| `notesElaboration` | Tùy chọn ở Stage 4A JSON v6.1.1 (20–35 từ/bullet khi xuất Stage 2B Markdown đầy đủ) |
| `speakerNotes` | Kịch bản văn nói 80–120 từ (lỗi nếu rỗng, cảnh báo nếu <60 từ) — nơi duy nhất chứa lưu ý phạm vi giáo án |
| `sources` | Bắt buộc không rỗng trên mọi slide trừ `title` và `session_divider` |

### 2.4 Design System & 6 Canonical Layout Archetypes

- **Palette mặc định:** `education` (`#2E5266`, `#6E8898`, `#9FB1BC`, `#2C3E50`, `#FFFFFF`) + 6 theme khác trong [`../src/slides/themes.ts`](../src/slides/themes.ts)
- **3 Semantic Accents & Contrast `>= 3:1`:** **Signal Amber `#D97706`** (highlight/`rememberBox`), **Feedback Teal `#0F766E`** (positive/`definitionBox`), **Alert Crimson `#DC2626`** (warning/`commonMistakes`); viền/khung đạt tương phản `>= 3:1`
- **6 Canonical Archetypes:** Xoay vòng `>= 4` archetypes (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`; max `2` liên tiếp; cấm lặp `"KIẾN THỨC TRỌNG TÂM"`)
- **Typography & Layout:** `16:9`, `marginPx: 30` bốn cạnh, H1 `40–46pt`, H2 `30–34pt`, Body `>= 26pt`, Bullets `>= 22–24pt`, Caption `>= 18–20pt`, WCAG AA `>= 4.5:1` (AAA pref.), `signatureOverlay.enabled: false` mặc định

## 3. Product Development Requirements (PDR)

### 3.1 Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | Trích xuất Content Map & Knowledge Units (KU) có truy xuất nguồn (`sources`) từ tài liệu nguồn (PDF/DOCX/MD) | High |
| FR-02 | Coverage Gate đảm bảo `Pending = 0` trước khi xuất nội dung chi tiết hoặc JSON | High |
| FR-03 | Hỗ trợ **Full Staged Pipeline** (kèm Hard `full stage` Stop Rule) và **Fast Track 45p** tùy chọn cho buổi đơn `<= 15` slides | High |
| FR-04 | Xuất Universal JSON Stage 4A (`defaultStyle` chuẩn `typographyPt`/`ratio`) và chuyển đổi **song sinh `.pptx` + `.html` offline 0-CDN (SHA-256 CSP)** qua `json2slides convert --format pptx\|html\|both` | High |
| FR-05 | Hỗ trợ **Multi-Plugin Handoff** (**Design-Ready Deck Brief**, `<= 15` slides/Brief) cho `$slide-design-pro`, Gemini Canvas, Claude `pptx` & loose export `json2slides export --target ppt-master` | High |
| FR-06 | Tuân thủ **Honest ChatGPT Runtime Rule**: kiểm tra `os.path.exists(...)` trước khi chạy `build_pptx_mini.py` (Projects Free/upload/local), tuyệt đối không viết script ad-hoc khi vắng mặt; hỗ trợ Gemini 2-step Canvas & 1-step HTML offline (`script-src 'unsafe-inline'` / zero-JS CSS), Claude Web | High |
| FR-07 | Hỗ trợ Session Template chuẩn 45 phút (2 slides `check_previous_essay` → `check_previous_mcq`, `1` `purpose`, `6–11` Core, `1` `conclusion_guidance`, `10–15` slides, hard cap `18`; tùy chọn 90 phút) | High |
| FR-08 | Kiểm chuẩn **16 automated checks** ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs), `--session-minutes 45\|90`), Golden Eval Set ([`../evals/README.md`](../evals/README.md)), GitHub Actions CI ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)) & đóng gói xác định 2 ZIP v6.1.1 + kiểm định limit OpenAI qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) | High |

### 3.2 Non-Functional Requirements

| ID | Requirement | Metric |
|----|-------------|--------|
| NFR-01 | Font đọc rõ từ xa | Body ≥ 26pt, Bullets ≥ 22pt |
| NFR-02 | Contrast WCAG & Projector | Text AA ≥ 4.5:1 (AAA pref.); card/border contrast ≥ 3:1 + 3 Semantic Accents |
| NFR-03 | Right-Sized Slide Density | `2–4` (lint `2–5`) visual-heavy; `3–5` (lint `3–6`) text-led Core/Closing; `0–6` (`0–3` pref.) L1; `< 80%` identical layout pair |
| NFR-04 | Visuals, Callouts & Anti-Slop | ≥ 40% academic visuals + `visualSpec`; distinct `renderDescription` (#14); 0 slide meta-talk (#15); `>= 25%` Core/Closing callouts (min 2 trên full deck `>= 6`) & `>= 50%` captions (#16) |
| NFR-05 | Safe Zone & CSP bảo mật | `marginPx: 30` bốn cạnh; deterministic builders (`json2slides`, `build_pptx_mini.py`) dùng `script-src 'sha256-...'`; pure-LLM Web HTML dùng `script-src 'unsafe-inline'` (`default-src 'none'`) hoặc zero-JS CSS |
| NFR-06 | Trần slide mỗi buổi học & Skill Cap | `10–15` slides / buổi 45p (Hard Cap `<= 18`); tùy chọn 90p `20–30` (Hard Cap `<= 35`); `SKILL.md <= 7.500` chars |

## 4. Cấu Trúc Thư Mục & Workflow

Xem cấu trúc thư mục hiện hành và hướng dẫn Quick Start tại [`../README.md`](../README.md) và [`codebase-summary.md`](codebase-summary.md).

## 5. Constraints & Runtime Policy

- **Nguồn dữ liệu**: Chỉ dùng thông tin từ tài liệu nguồn; kiến thức bổ sung phải đánh dấu rõ `(BỔ SUNG – KIẾN THỨC NỀN)`.
- **Canonical Runtime**: TypeScript CLI (`src/cli.ts`). Bản Python (`src/*.py`, `pyproject.toml`) ở chế độ maintenance/frozen; riêng `scripts/build_pptx_mini.py` chạy khi xác minh có trên disk (ChatGPT Projects/chat upload/local).
- **Validation**: Mọi output Stage 4A cần chạy qua [`../scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) (**16 automated checks**, `--session-minutes 45|90`, mặc định `45`; Stage 3 Markdown chạy `14/16` checks) và `json2slides validate --strict`.

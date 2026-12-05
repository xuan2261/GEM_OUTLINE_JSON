# GEM_OUTLINE_JSON - Project Overview & PDR

> **SSOT:** Canonical Agent Skill **v6.0.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (2 gói ZIP phát hành qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs): `lecture-slide-architect-v6.0.1.zip` cho Gemini App Skills & `chatgpt-plugin-lecture-slide-architect-v6.0.1.zip` cho ChatGPT Web Plugin với `plugin.json`, `assets/`, và `scripts/build_pptx_mini.py`, OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan Dự Án

**GEM_OUTLINE_JSON** là hệ thống tạo bài giảng trình chiếu tự động cho giảng viên đại học, kết hợp **Canonical Agent Skill (`v6.0.1`)** / **Gemini Gem Package cho `.edu.vn` (`v4.5.1`)** để sinh outline/slim JSON học thuật theo chuẩn **1 buổi = 1 tiết = 45 phút** (kèm **Fast Track 45p 2 bước**), cùng TypeScript CLI **`json2slides`** xuất song sinh PowerPoint (`.pptx` bảng native + pure-TS vector SVG) + trình chiếu **HTML offline 0-CDN (CSP-hardened)** và chuyển giao lỏng sang `hugohe3/ppt-master`.

### 1.1 Mục Tiêu Chính

| Mục tiêu | Quy chuẩn v6.0.1 / v4.5.1 |
|----------|---------------------------|
| Coverage-first | Phủ trọn kiến thức tài liệu nguồn (`Pending KU = 0` tại Coverage Gate) |
| Visual-first | ≥40% slide dùng visual học thuật (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) kèm `visualSpec` gọn **bắt buộc** cho 9 structured kinds (cổng #3) |
| Session-based | Buổi chuẩn **1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`), Buổi 2+ có **2 slides** Check-Previous (`1` `check_previous_essay` 4–5p → `1` `check_previous_mcq` 2–3p), `1` `purpose` (2–3p), **`6–11` Core** (28–32p), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)* |
| Zero-CLI Delivery | Giảng viên xuất được slide ngay trên Web: **Gemini** (2 bước Skill → Canvas hoặc 1 bước HTML offline 0-CDN), **ChatGPT** (Code Interpreter `build_pptx_mini.py` ở `scripts/` hoặc `/mnt/data/` trên Projects Free → `deck.json` + `deck.pptx` + `slides.html` strict SHA-256 CSP, hoặc ChatGPT Slides), **Claude Web** (`pptx` / Artifacts) |
| Academic-serious | Phong cách học thuật, không dùng icon trang trí vui nhộn, mọi `visual` có `altText` |

### 1.2 Đối Tượng Sử Dụng

- **Giảng viên đại học** (primary) — soạn bài giảng chuẩn học thuật từ giáo trình (Gemini App Skills, ChatGPT Plugins/Code Interpreter/Projects, Claude Web, hoặc `.edu.vn` Gems)
- **AI/LLM developers & Coding Agents** — tích hợp pipeline tự động hoá (linter 13 checks, `convert --format both`, `export --target ppt-master`, Golden Evals, CI `.github/workflows/ci.yml`)
- **Presentation automation** — xuất PowerPoint (`.pptx` bảng native + pure-TS vector SVG), HTML trình chiếu offline 0-CDN, Google Slides (Canvas / Stage 3.5), hoặc handoff `ppt-master`

## 2. Tính Năng Chính

### 2.1 Fast Track 45p & Staged Pipeline (v6.0.1 / v4.5.1)

```text
FAST TRACK 45p (Mặc định cho 1 buổi <= 15 slides):
  Step 1 : Stage 1 + 2A (Content Map, KU List, Coverage Gate Pending = 0, Skeleton gọn)
  Step 2 : Xuất trọn 1 buổi (Slim Stage 4A JSON `defaultStyle`, Canvas Markdown, hoặc HTML offline 0-CDN)

FULL STAGED PIPELINE (Học phần nhiều buổi > 15 slides / 90m):
  STAGE 1 / 1.1 : Content Map + KU List + Glossary Draft + Coverage Matrix + FinalN
  STAGE 2A      : Skeleton Outline + Coverage Gate (Pending = 0)
  STAGE 2B      : Content Detail + Oral Speaker Notes (80–120 từ)
  STAGE 3 / 3.5 : Slide Generation Prompts (Markdown hoặc EDU_DS_V1_MINI prose)
  STAGE 4A      : Slim Universal JSON (`defaultStyle`, `theme`)
                  ├── Coding Agents: lint (13 checks) → json2slides convert --format pptx|html|both
                  ├── Loose Handoff: json2slides export --target ppt-master
                  └── ChatGPT Web:   Code Interpreter (`build_pptx_mini.py`) → deck.pptx + slides.html (SHA-256 CSP)
  STAGE 4B      : Archived Legacy Banana JSON (per-slide)
```

### 2.2 Slim v6.0.1 IR & VISUAL LOCK

- **Slim `defaultStyle` IR:** Khai báo `theme`, `colorPalette` và `defaultStyle` (`layout: { ratio: "16:9", marginPx: 30, signatureOverlay: { enabled: false } }`, `typographyPt`, `colorPalette` — alias `typography`/`aspectRatio` vẫn được chấp nhận) ở cấp root — loại bỏ lặp `style` mỗi slide và `notesElaboration` bắt buộc trong JSON (tiết kiệm ~28% token, vẫn tương thích ngược với deck v4/v5).
- **VISUAL LOCK:** Giảm ảo giác visual bằng ràng buộc `visual.mode` (`reproduce` | `reconstruct` | `conceptual`), `visual.sourceAnchor`, `visual.mustIncludeLabels`, `visual.mustNotInclude`, `visual.altText` (bắt buộc không rỗng), và `visual.visualSpec` gọn **bắt buộc** cho 9 structured kinds để dựng bảng native / pure-TS vector SVG / HTML thật ngay cả khi không cài `mmdc`/Puppeteer.

### 2.3 Density & Speaker Notes

| Thành phần | Quy chuẩn |
|------------|-----------|
| `bulletsOnSlide` | Mục tiêu 4–6 bullets/slide (`0–6`, ưu tiên `0–3` cho 13 Level 1 types; cảnh báo >6, lỗi >10), 10–16 từ/bullet (cảnh báo >20) |
| `notesElaboration` | Tùy chọn ở Stage 4A JSON v6.0.1 (20–35 từ/bullet khi xuất Stage 2B Markdown đầy đủ) |
| `speakerNotes` | Kịch bản văn nói 80–120 từ (lỗi nếu rỗng, cảnh báo nếu <60 từ) |
| `sources` | Bắt buộc không rỗng trên mọi slide trừ `title` và `session_divider` |

### 2.4 Design System

- **Palette mặc định**: `education` (`#2E5266`, `#6E8898`, `#9FB1BC`, `#2C3E50`, `#FFFFFF`) + 6 theme khác trong [`../src/slides/themes.ts`](../src/slides/themes.ts)
- **Typography**: 22–46pt (đọc rõ giảng đường)
- **WCAG**: tối thiểu AA (≥4.5:1), ưu tiên AAA
- **Layout**: 16:9 (`layout.ratio: "16:9"`), safe margin đồng đều **`30px`** (`defaultStyle.layout.marginPx: 30`), `signatureOverlay.enabled: false` mặc định

## 3. Product Development Requirements (PDR)

### 3.1 Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | Trích xuất Content Map & Knowledge Units (KU) có truy xuất nguồn (`sources`) từ tài liệu nguồn (PDF/DOCX/MD) | High |
| FR-02 | Coverage Gate đảm bảo `Pending = 0` trước khi xuất nội dung chi tiết hoặc JSON | High |
| FR-03 | Hỗ trợ **Fast Track 45p (2 bước)** cho buổi đơn `<= 15` slides và Full Staged Pipeline cho học phần nhiều buổi | High |
| FR-04 | Xuất Slim Universal JSON Stage 4A (`defaultStyle` chuẩn `typographyPt`/`ratio`) và chuyển đổi **song sinh `.pptx` (bảng native + pure-TS vector SVG) + `.html` offline 0-CDN (CSP-hardened)** qua `json2slides convert --format pptx\|html\|both` | High |
| FR-05 | Hỗ trợ chuyển giao lỏng `json2slides export --target ppt-master` cho `hugohe3/ppt-master` (không vendoring) | High |
| FR-06 | Hỗ trợ giao hàng 0-CLI trên Web: ChatGPT Code Interpreter (`build_pptx_mini.py` strict SHA-256 CSP), ChatGPT Slides, ChatGPT Projects (Free), Gemini 2-step Canvas & 1-step HTML offline, Claude Web | High |
| FR-07 | Hỗ trợ Session Template chuẩn 45 phút (2 slides `check_previous_essay` → `check_previous_mcq`, `1` `purpose`, `6–11` Core, `1` `conclusion_guidance`, `10–15` slides, hard cap `18`; tùy chọn 90 phút) | High |
| FR-08 | Kiểm chuẩn **13 automated checks** ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs), `--session-minutes 45\|90`), Golden Eval Set ([`../evals/README.md`](../evals/README.md)), GitHub Actions CI ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)) & đóng gói xác định 2 ZIP v6.0.1 qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) | High |

### 3.2 Non-Functional Requirements

| ID | Requirement | Metric |
|----|-------------|--------|
| NFR-01 | Font đọc rõ từ xa | Body ≥ 26pt, Bullets ≥ 22pt |
| NFR-02 | Contrast WCAG | AA ≥ 4.5:1, ưu tiên AAA |
| NFR-03 | Giới hạn mật độ slide | Mục tiêu 4–6 bullets (0–6 cho Level 1), tối đa 6 cho layout 60/40 |
| NFR-04 | Tỉ lệ visual học thuật | ≥ 40% tổng slide (deck ≥ 5 slides) + populated `visualSpec` cho 9 structured kinds |
| NFR-05 | Safe Zone & CSP bảo mật | `marginPx: 30` bốn cạnh; HTML offline 0-CDN với strict CSP `default-src 'none'` (SHA-256 hash-pinned trong `build_pptx_mini.py`) và escape DOM đầy đủ |
| NFR-06 | Trần slide mỗi buổi học | `10–15` slides / buổi 45p (Hard Cap `<= 18`); tùy chọn 90p `20–30` (Hard Cap `<= 35`) |

## 4. Cấu Trúc Thư Mục & Workflow

Xem cấu trúc thư mục hiện hành và hướng dẫn Quick Start tại [`../README.md`](../README.md) và [`codebase-summary.md`](codebase-summary.md).

## 5. Constraints & Runtime Policy

- **Nguồn dữ liệu**: Chỉ dùng thông tin từ tài liệu nguồn; kiến thức bổ sung phải đánh dấu rõ `(BỔ SUNG – KIẾN THỨC NỀN)`.
- **Canonical Runtime**: TypeScript CLI (`src/cli.ts`). Bản Python (`src/*.py`, `pyproject.toml`) ở chế độ maintenance/frozen; riêng `scripts/build_pptx_mini.py` được duy trì độc lập cho ChatGPT Code Interpreter sandbox.
- **Validation**: Mọi output Stage 3 / Stage 4A cần chạy qua [`../scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) (**13 automated checks**, `--session-minutes 45|90`, mặc định `45`) và `json2slides validate --strict`.

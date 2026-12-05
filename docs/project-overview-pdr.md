# GEM_OUTLINE_JSON - Project Overview & PDR

> **SSOT:** Canonical Agent Skill **v5.1.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md) (2 gói ZIP phát hành qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs): `lecture-slide-architect-v5.1.1.zip` cho Gemini App Skills & `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` cho ChatGPT Web Plugin với `plugin.json` + `assets/icon.png` + `assets/logo.png`, OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars); nhánh tương thích `.edu.vn` **v4.4.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan Dự Án

**GEM_OUTLINE_JSON** là hệ thống tạo bài giảng trình chiếu tự động cho giảng viên đại học, kết hợp **Canonical Agent Skill (`v5.1.1`)** / **Gemini Gem Package cho `.edu.vn` (`v4.4.1`)** để sinh outline/JSON học thuật theo chuẩn **1 buổi = 1 tiết = 45 phút**, cùng TypeScript CLI **`json2slides`** để kiểm định và xuất PowerPoint (`.pptx`).

### 1.1 Mục Tiêu Chính

| Mục tiêu | Quy chuẩn v5.1.1 / v4.4.1 |
|----------|---------------------------|
| Coverage-first | Phủ trọn kiến thức tài liệu nguồn (`Pending KU = 0` tại Coverage Gate) |
| Visual-first | ≥40% slide dùng visual học thuật (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) |
| Session-based | Buổi chuẩn **1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`), Buổi 2+ có **2 slides** Check-Previous theo thứ tự `1` `check_previous_essay` (4–5p) → `1` `check_previous_mcq` (2–3p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)* |
| Academic-serious | Phong cách học thuật, không dùng icon trang trí vui nhộn, mọi `visual` có `altText` |

### 1.2 Đối Tượng Sử Dụng

- **Giảng viên đại học** (primary) — soạn bài giảng chuẩn học thuật từ giáo trình (Gemini App Skills, ChatGPT Plugins/Projects, hoặc `.edu.vn` Gems)
- **AI/LLM developers** — tích hợp pipeline tự động hoá và kiểm thử chất lượng (linter 12 gates + evals)
- **Presentation automation** — xuất PowerPoint (`.pptx`) hoặc Google Slides (Nano Banana / Stage 3.5)

## 2. Tính Năng Chính

### 2.1 Staged Pipeline (v5.1.1 / v4.4.1)

```text
STAGE 1   : Content Map + KU List + Glossary Draft + Coverage Draft + FinalN (45p/buổi mặc định)
STAGE 1.1 : Visual Inventory + Criticality (tùy chọn)
STAGE 2A  : Skeleton Outline + Coverage Gate (Pending = 0)
STAGE 2B  : Content Detail + Oral Speaker Notes (80–120 từ)
STAGE 3/3.5: Slide Generation Prompts (Markdown hoặc EDU_DS_V1_MINI prose)
STAGE 4A  : Universal JSON theo batch 3–5 slides → lint (12 gates, --session-minutes 45|90) → json2slides merge/validate/convert (.pptx)
STAGE 4B  : Banana-ready JSON (per-slide) → Nano Banana / Google Slides
```

### 2.2 VISUAL LOCK

Giảm ảo giác visual bằng ràng buộc trong đối tượng `visual`:
- `visual.mode`: `reproduce` | `reconstruct` | `conceptual`
- `visual.sourceAnchor`: tham chiếu hình/bảng/trang trong tài liệu nguồn
- `visual.mustIncludeLabels`, `visual.mustNotInclude`, `visual.altText` (bắt buộc không rỗng)

### 2.3 Density & Speaker Notes

| Thành phần | Quy chuẩn |
|------------|-----------|
| `bulletsOnSlide` | Mục tiêu 4–6 bullets/slide (≤3 cho Level 1; cảnh báo >6, lỗi >10), 10–16 từ/bullet (cảnh báo >20) |
| `notesElaboration` | 20–35 từ/bullet |
| `speakerNotes` | Kịch bản văn nói 80–120 từ (lỗi nếu rỗng, cảnh báo nếu <60 từ) |
| `sources` | Bắt buộc không rỗng trên mọi slide trừ `title` và `session_divider` |

### 2.4 Design System

- **Palette mặc định**: `education` (`#2E5266`, `#6E8898`, `#9FB1BC`, `#2C3E50`, `#FFFFFF`) + 6 theme khác trong [`../src/slides/themes.ts`](../src/slides/themes.ts)
- **Typography**: 22–46pt (đọc rõ giảng đường)
- **WCAG**: tối thiểu AA (≥4.5:1), ưu tiên AAA
- **Layout**: 16:9, safe margin đồng đều **`30px`** (`style.layout.marginPx: 30`), `signatureOverlay.enabled: false` mặc định

## 3. Product Development Requirements (PDR)

### 3.1 Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | Trích xuất Content Map từ tài liệu nguồn (PDF/DOCX/MD) | High |
| FR-02 | Tạo Knowledge Units (KU) với truy xuất nguồn (`sources`) | High |
| FR-03 | Coverage Gate đảm bảo `Pending = 0` trước khi xuất nội dung chi tiết/JSON | High |
| FR-04 | Xuất Universal JSON Stage 4A và chuyển đổi `.pptx` qua TypeScript CLI `json2slides` | High |
| FR-05 | Xuất Banana-ready JSON Stage 4B hoặc prompt Stage 3.5 cho Google Slides | High |
| FR-06 | Hỗ trợ Session Template chuẩn 45 phút (2 slides `check_previous_essay` → `check_previous_mcq`, `10–15` slides, hard cap `18`; tùy chọn buổi ghép 90 phút) | High |
| FR-07 | Tự động gộp batch (`json2slides merge`) và kiểm chuẩn **12 quality gates** ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs), `--session-minutes 45\|90`) | High |
| FR-08 | Bộ kiểm thử Golden Eval Set ([`../evals/README.md`](../evals/README.md)) & đóng gói xác định 2 ZIP v5.1.1 (`lecture-slide-architect-v5.1.1.zip` + `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`) qua [`../scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) | Medium |

### 3.2 Non-Functional Requirements

| ID | Requirement | Metric |
|----|-------------|--------|
| NFR-01 | Font đọc rõ từ xa | Body ≥ 26pt, Bullets ≥ 22pt |
| NFR-02 | Contrast WCAG | AA ≥ 4.5:1, ưu tiên AAA |
| NFR-03 | Giới hạn mật độ slide | Mục tiêu 4–6 bullets (≤3 cho Level 1), tối đa 6 cho layout 60/40 |
| NFR-04 | Tỉ lệ visual học thuật | ≥ 40% tổng slide (deck ≥ 5 slides) |
| NFR-05 | Safe Zone nhất quán | `marginPx: 30` bốn cạnh |
| NFR-06 | Trần slide mỗi buổi học | `10–15` slides / buổi 45p (Hard Cap `<= 18`); tùy chọn 90p `20–30` (Hard Cap `<= 35`) |

## 4. Cấu Trúc Thư Mục & Workflow

Xem cấu trúc thư mục hiện hành và hướng dẫn Quick Start tại [`../README.md`](../README.md) và [`codebase-summary.md`](codebase-summary.md).

## 5. Constraints & Runtime Policy

- **Nguồn dữ liệu**: Chỉ dùng thông tin từ tài liệu nguồn; kiến thức bổ sung phải đánh dấu rõ.
- **Canonical Runtime**: TypeScript CLI (`src/cli.ts`). Bản Python (`src/*.py`, `pyproject.toml`) ở chế độ maintenance/frozen.
- **Validation**: Mọi output Stage 3 / Stage 4A cần chạy qua [`../scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) (**12 quality gates**, `--session-minutes 45|90`, mặc định `45`) và `json2slides validate --strict`.

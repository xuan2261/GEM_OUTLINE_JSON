# GEM_OUTLINE_JSON

Hệ thống tạo bài giảng trình chiếu tự động cho giảng viên đại học theo chuẩn học thuật (Coverage-first, Visual-first, Session-based), kết hợp **Gemini Gem Prompt Package (v4.3.0)** và công cụ **TypeScript CLI `json2slides`** xuất PowerPoint (`.pptx`).

## Single Source of Truth (SSOT)

| Thành phần | Đường dẫn chuẩn | Trạng thái |
|------------|-----------------|------------|
| **Gem Prompt Package (v4.3.0)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Canonical (4 file upload) |
| **`json2slides` Runtime (TS)** | [`src/cli.ts`](src/cli.ts), [`src/index.ts`](src/index.ts) | Canonical runtime |
| **GEM Output Linter** | [`scripts/lint-gem-output.mjs`](scripts/lint-gem-output.mjs) | Automated QA (Node 22 ESM) |
| **Golden Eval Set** | [`evals/README.md`](evals/README.md) (`evals/golden/`) | 3 valid + 1 negative fixture |
| **Docs Index** | [`docs/README.md`](docs/README.md) | Architecture & legacy routing |
| **Python Implementation** | [`pyproject.toml`](pyproject.toml), `src/*.py` | Maintenance / frozen |

## Pipeline (v4.3.0)

```text
Tài liệu nguồn (PDF/DOCX/MD)
  → STAGE 1   (Content Map, KU List, Glossary Draft, Coverage Matrix, FinalN)
  → STAGE 1.1 (Optional: Visual Inventory + Criticality)
  → STAGE 2A  (Skeleton Outline + Coverage Gate: Pending = 0)
  → STAGE 2B  (Full Content Detail + 80–120w Oral Speaker Notes)
  → STAGE 3 / 3.5 (Optional: Slide Prompts Markdown / EDU_DS_V1_MINI prose cho Google Slides AI)
  → STAGE 4A  (Universal JSON theo batch 3–5 slides) ──► lint → json2slides merge/validate/convert → .pptx
  → STAGE 4B  (Banana-ready JSON per slide)          ──► Nano Banana / Google Slides
```

### Quy chuẩn cốt lõi (v4.3.0)

- **Coverage Gate**: `Pending KU = 0` trước khi xuất nội dung chi tiết hoặc JSON.
- **Session Order**: Mỗi buổi học đặt `check_previous_essay` **trước** `check_previous_mcq`.
- **Slide Types (§9)**: 25 loại chuẩn (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `exercise`, `quiz`, `recap`, `conclusion_guidance`, `summary`, `references`, `appendix`).
- **Visual-First**: 11 `visual.kind` chuẩn (`diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text`); tối thiểu **≥40%** visual học thuật cho deck ≥5 slides; mọi `visual` bắt buộc có `altText`.
- **Slide Density & Layout**: 4–6 bullets/slide (10–16 từ/bullet; ≤3 cho Level 1), `speakerNotes` 80–120 từ, safe margin `30px` (`marginPx: 30`), `sources` không rỗng (trừ `title` và `session_divider`).

Chi tiết đầy đủ xem tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md).

## Quick Start

### 1. Thiết lập Gemini Gem (4 file upload)

Upload 4 file từ `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/` theo đúng thứ tự:

1. [`01_MASTER_SPEC.md`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) — Spec chính (load **đầu tiên**)
2. [`02_PROMPTS.md`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) — Lệnh chạy từng stage (`RUN STAGE 1` … `4B`)
3. [`04_SLIDE_DESIGN_AND_GEM_KB.md`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) — Quy chuẩn trình bày, Stage 3 / 3.5 & tích hợp Gem
4. [`03_BANANA_MAPPING.md`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) — Chuyển đổi Universal JSON → Banana-ready JSON

Xem hướng dẫn setup chi tiết trong [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md).

### 2. Kiểm tra output bằng Automated GEM Linter

Zero-dependency Node 22 ESM, tự động nhận diện Stage 4A JSON (batch hoặc full deck) và Stage 3 Markdown prompts:

```bash
# Kiểm tra file JSON hoặc Markdown
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict

# Xuất báo cáo JSON cho CI/automation
node scripts/lint-gem-output.mjs Test1/SLIDE_GENERATION_PROMPTS_1.md --json
```

Xem bộ mẫu chuẩn và lệnh chạy đầy đủ tại [`evals/README.md`](evals/README.md).

### 3. Cài đặt & chạy `json2slides` (TypeScript CLI)

```bash
npm install
npm run build
```

Các lệnh chính (chạy qua `npx json2slides` sau khi build hoặc `npx tsx src/cli.ts` trực tiếp):

```bash
# Gộp các batch Stage 4A JSON thành một deck hoàn chỉnh
npx json2slides merge evals/golden/batch1_he_thong_so_dem.stage4a.json \
  evals/golden/batch2_he_thong_so_dem.stage4a.json \
  -o merged.json --name "Chương 1: Hệ thống số đếm" --strict

# Kiểm tra schema + cổng chất lượng Stage 4A
npx json2slides validate merged.json --strict -v

# Chuyển đổi JSON sang PowerPoint (.pptx)
npx json2slides convert merged.json -o output.pptx --theme education --strict -v
npx json2slides convert merged.json -o output.pptx --skip-visuals
npx json2slides convert merged.json -o output.pptx --cache ./visual-cache --lenient

# Xem danh sách theme hoặc thống kê deck
npx json2slides themes
npx json2slides info merged.json
```

> **Lưu ý runtime:** Bản Python (`src/*.py`, [`pyproject.toml`](pyproject.toml)) đang ở chế độ **maintenance/frozen**; mọi phát triển mới và hợp đồng v4.3.0 chỉ bảo trì trên bản TypeScript (`src/*.ts`).

### Visual Generators (`src/visual/router.ts`)

| `visual.kind` | Generator | Output | Fallback |
|---------------|-----------|--------|----------|
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | Mermaid CLI (`mmdc`) | SVG | Placeholder SVG |
| `circuit` | Schemdraw (Python subprocess) | SVG | Built-in SVG template |
| `table`, `comparison`, `list` | HTML + Puppeteer | PNG | Placeholder SVG |
| `image` | ImageGenerator | SVG | Placeholder SVG |
| `text` | Bỏ qua (text-only) | — | — |

### 7 Themes (`src/slides/themes.ts`)

| Theme | Primary | Secondary | Accent | Text | Background |
|-------|---------|-----------|--------|------|------------|
| `education` (mặc định) | `#2E5266` | `#6E8898` | `#9FB1BC` | `#2C3E50` | `#FFFFFF` |
| `corporate` | `#1A365D` | `#2D4A6F` | `#4299E1` | `#1A202C` | `#FFFFFF` |
| `modern` | `#6366F1` | `#8B5CF6` | `#EC4899` | `#1F2937` | `#FFFFFF` |
| `nature` | `#059669` | `#10B981` | `#34D399` | `#064E3B` | `#FFFFFF` |
| `dark` | `#3B82F6` | `#6366F1` | `#8B5CF6` | `#F9FAFB` | `#1F2937` |
| `minimal` | `#374151` | `#6B7280` | `#9CA3AF` | `#111827` | `#FFFFFF` |
| `engineering` | `#2563EB` | `#3B82F6` | `#F59E0B` | `#1E3A8A` | `#FFFFFF` |

### Library API (TypeScript)

```typescript
import { convert, Pipeline, validateAll } from './src/index.js';

const result = await convert('input.json', 'output.pptx', {
  theme: 'education',
  strict: true,
  verbose: true,
});

const pipeline = new Pipeline({
  theme: 'engineering',
  skipVisuals: false,
  cacheDir: './cache',
});
await pipeline.run('input.json', 'output.pptx');
```

## Cấu trúc thư mục

```text
GEM_OUTLINE_JSON/
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ # Canonical Gem Prompt Package (v4.3.0, 4 upload files)
├── src/                              # TypeScript json2slides CLI & library (Python *.py frozen)
├── tests/                            # Vitest & pytest suites
├── scripts/
│   ├── lint-gem-output.mjs           # Automated GEM Output Linter (Stage 3 MD & Stage 4A JSON)
│   └── html_to_png.js                # Helper script
├── evals/
│   ├── README.md                     # Hướng dẫn chạy eval (lint, merge, validate, convert)
│   └── golden/                       # 3 valid v4.3.0 fixtures + 1 negative test fixture
├── docs/                             # Index (docs/README.md), architecture & archived v4.0 tutorials
├── plans/                            # Historical plans & brainstorm reports
├── llms.txt                          # PptxGenJS reference
└── pptxgenjs-types.d.ts              # TypeScript definitions
```

## Tài liệu

- [`docs/README.md`](docs/README.md) — Mục lục tài liệu (SSOT vs tài liệu legacy)
- [`docs/project-overview-pdr.md`](docs/project-overview-pdr.md) — Tổng quan sản phẩm & yêu cầu
- [`docs/codebase-summary.md`](docs/codebase-summary.md) — Tóm tắt cấu trúc mã nguồn
- [`docs/system-architecture.md`](docs/system-architecture.md) — Kiến trúc pipeline & luồng dữ liệu
- [`evals/README.md`](evals/README.md) — Bộ kiểm thử chuẩn Golden Eval Set

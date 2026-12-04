# GEM_OUTLINE_JSON - Codebase Summary

> **SSOT:** Prompt package v4.3.0 tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan

| Thuộc tính | Giá trị hiện hành |
|------------|-------------------|
| Canonical Prompt Package | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) (v4.3.0 — 4 file upload) |
| Canonical CLI Runtime | TypeScript `json2slides` ([`src/cli.ts`](../src/cli.ts), Node 22 / ESM) |
| Automated Output Linter | [`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) (zero-dep Node 22 ESM) |
| Golden Eval Set | [`evals/README.md`](../evals/README.md) (`evals/golden/`, 3 valid + 1 negative) |
| Python Implementation | `src/*.py`, [`pyproject.toml`](../pyproject.toml) (**maintenance / frozen**) |

## 2. Cấu Trúc Thư Mục

```text
GEM_OUTLINE_JSON/
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ # Canonical Gem Prompt Package (v4.3.0)
│   ├── 01_MASTER_SPEC.md             # SSOT spec (25 slide types, 11 visual kinds, Safe Zone 30px)
│   ├── 02_PROMPTS.md                 # Stage prompts (1, 1.1, 2A, 2B, 3, 3.5, 4A, 4B)
│   ├── 03_BANANA_MAPPING.md          # Universal JSON → Banana-ready JSON mapping
│   ├── 04_SLIDE_DESIGN_AND_GEM_KB.md # Visual design, EDU_DS_V1_MINI (Stage 3.5), Gem KB
│   └── README.md                     # Gem setup & quick start
│
├── src/                              # json2slides runtime (TypeScript canonical; *.py frozen)
│   ├── cli.ts                        # CLI: convert, validate, merge, themes, info
│   ├── index.ts                      # Library exports
│   ├── pipeline.ts                   # End-to-end orchestration
│   ├── json-cleaner.ts               # JSON sanitization & parsing
│   ├── schema-validator.ts           # AJV schema + strict quality gates
│   ├── normalizer.ts                 # visualSpec normalization
│   ├── schemas/slide-schema.json     # Canonical JSON Schema
│   ├── slides/                       # PptxGenJS builder, layouts, 7 themes (themes.ts)
│   └── visual/                       # Router + Mermaid / Circuit / HTML / Image generators
│
├── scripts/
│   ├── lint-gem-output.mjs           # Automated GEM Output Linter (Stage 3 MD & Stage 4A JSON)
│   └── html_to_png.js                # HTML-to-PNG helper
│
├── evals/
│   ├── README.md                     # Commands for lint, merge, validate, convert
│   └── golden/                       # Golden Stage 4A fixtures (3 valid + 1 negative)
│
├── tests/                            # Vitest (TS) & pytest (Python legacy)
├── docs/                             # Index (docs/README.md), architecture & archived v4.0 tutorials
├── plans/                            # Historical plans & brainstorm reports
├── llms.txt                          # PptxGenJS API reference
├── pptxgenjs-types.d.ts              # TypeScript definitions
└── README.md                         # Root entry point
```

## 3. Core Components

### 3.1 Gem Prompt Package (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`)

4 file bắt buộc upload vào Gemini Gem Knowledge theo thứ tự:

| Thứ tự | File | Vai trò |
|:------:|------|---------|
| 1 | [`01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) | Spec gốc (load FIRST): pipeline, Coverage Gate, 25 slide types (§9), 11 `visual.kind`, Safe Zone 30px |
| 2 | [`02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) | Prompt chạy Stage 1, 1.1, 2A, 2B, 3, 3.5, 4A, 4B và fix commands |
| 3 | [`04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) | Quy chuẩn bố cục trực quan, `EDU_DS_V1_MINI` (Stage 3.5) & tích hợp Gem |
| 4 | [`03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md) | Quy tắc chuyển đổi Universal JSON sang Banana-ready JSON |

### 3.2 `json2slides` TypeScript CLI (`src/cli.ts`)

| Lệnh | Mục đích | Flags chính |
|------|----------|-------------|
| `convert <input>` | Chuyển file hoặc thư mục JSON sang `.pptx` | `-o`, `-t/--theme`, `--skip-visuals`, `--cache`, `--strict`, `--lenient`, `-v` |
| `validate <input>` | Kiểm tra JSON schema + cổng chất lượng | `--strict`, `-v` |
| `merge <files...>` | Gộp nhiều batch Stage 4A JSON thành 1 deck | `-o` (bắt buộc), `--name`, `--strict`, `--lenient` |
| `themes` | Liệt kê 7 theme từ `src/slides/themes.ts` | — |
| `info <input>` | Thống kê số slide, slide types, visual kinds | — |

### 3.3 Visual Generators (`src/visual/router.ts`)

| `visual.kind` | Generator | Output | Fallback |
|---------------|-----------|--------|----------|
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | `MermaidGenerator` (`mmdc`) | SVG | Placeholder SVG |
| `circuit` | `CircuitGenerator` (Schemdraw Python) | SVG | Built-in SVG template |
| `table`, `comparison`, `list` | `HTMLGenerator` (Puppeteer) | PNG | Placeholder SVG |
| `image` | `ImageGenerator` | SVG | Placeholder SVG |
| `text` | Bỏ qua | — | — |

### 3.4 Automated Linter & Golden Evals

- [`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs): Kiểm tra hợp đồng v4.3.0 trên cả Stage 3 Markdown prompts và Stage 4A JSON (`--strict`, `--json`).
- [`evals/golden/`](../evals/README.md): Bộ 4 fixture kiểm thử thực tế (Điện tử số + Kỹ thuật xung + mẫu lỗi âm tính).

## 4. Pipeline Flow

```text
Gemini Gem (Stage 1 → 2A → 2B → 3/3.5 → 4A/4B)
  ├── Stage 4A JSON (batches) → lint-gem-output.mjs → json2slides merge/validate/convert → .pptx
  ├── Stage 4B Banana JSON    → Nano Banana / Google Slides
  └── Stage 3 / 3.5 Prompts   → Google Slides AI / công cụ tạo slide bằng prompt
```

## 5. Entry Points

- **Giảng viên / người dùng Gem:** Đọc [`../README.md`](../README.md) và [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md).
- **Developer:** Đọc [`system-architecture.md`](system-architecture.md), kiểm tra [`../src/cli.ts`](../src/cli.ts), chạy `npm test` và lệnh eval trong [`../evals/README.md`](../evals/README.md).

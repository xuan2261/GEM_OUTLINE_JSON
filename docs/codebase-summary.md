# GEM_OUTLINE_JSON - Codebase Summary

> **SSOT:** Canonical Agent Skill **v5.1.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md); 3 Portable Skills-Only Plugin manifests ([`../plugin.json`](../plugin.json), [`../.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`../.claude-plugin/plugin.json`](../.claude-plugin/plugin.json)); nhánh tương thích `.edu.vn` **v4.4.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan (v5.1.1 / v4.4.1)

| Thành phần | Đường dẫn chuẩn | Vai trò & Trạng thái |
|------------|-----------------|----------------------|
| **Canonical Agent Skill (v5.1.1)** | [`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md) | `SKILL.md` + 5 `references/01..04b` + `assets/slide-schema.json` (chuẩn buổi **45 phút = 1 tiết**) |
| **Plugin Manifests & Assets** | [`plugin.json`](../plugin.json), [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), `assets/` | Portable Skills-Only Plugin (`agent-plugins.org` 1.0; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, `assets/icon.png` & `assets/logo.png`; MCP hoãn sang 2027) |
| **Release Packager** | [`scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) (`npm run pack:skill`) | Kiểm chứng skill/manifests/SHA-256 schema & đóng gói **2 ZIP v5.1.1** (Gemini App Skills + ChatGPT Web Plugin) |
| **Automated Output Linter** | [`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) | Zero-dep Node 22 ESM, **12 quality gates**, `--session-minutes 45\|90`, `--strict`, `--json` (Stage 3 MD & Stage 4A JSON) |
| **Canonical CLI Runtime (TS)** | [`src/cli.ts`](../src/cli.ts), [`src/index.ts`](../src/index.ts) | TypeScript `json2slides` (Node ≥ 22.12, ESM): `convert`, `validate`, `merge`, `themes`, `info` |
| **Test Suites** | `tests/ts/` (Vitest) & `tests/` (pytest) | Unit/CLI/packager/linter/security tests (TS active; Python legacy) |
| **Golden Eval Set** | [`evals/README.md`](../evals/README.md) (`evals/golden/`) | 3 valid Stage 4A fixtures + 1 negative fixture |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01`](guides/01-GEMINI-APP-SKILLS.md), [`02`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn 1 trang (< 2 phút, ≤ 100 dòng) |
| **Compat Track `.edu.vn` (v4.4.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | 4 file Gem Knowledge cho Workspace Education đến ≥ 01/06/2027 |
| **Python Implementation** | `src/*.py`, [`pyproject.toml`](../pyproject.toml) | **Maintenance / frozen** |

## 2. Cấu Trúc Thư Mục

```text
GEM_OUTLINE_JSON/
├── skills/lecture-slide-architect/      # Canonical v5.1.1 Agent Skill (Progressive Disclosure)
│   ├── SKILL.md                         # Router + 12 Quality Gates + Batching Discipline
│   ├── references/                      # Đúng 5 file .md (01, 02, 03, 04a, 04b)
│   └── assets/slide-schema.json         # Đồng bộ SHA-256 với src/schemas/slide-schema.json
├── plugin.json                          # Portable Agent Plugins 1.0 (OpenAI "Education & Research")
├── .agents/plugins/marketplace.json     # Codex CLI / ChatGPT Desktop marketplace manifest
├── .claude-plugin/plugin.json           # Claude Code plugin manifest (trỏ về ./skills/)
├── assets/                              # Plugin icon & logo (icon.png, logo.png)
├── scripts/
│   ├── pack-skill.mjs                   # Validator + deterministic packager (xuất 2 gói ZIP v5.1.1)
│   ├── lint-gem-output.mjs              # Automated GEM Output Linter (12 quality gates, 45|90m)
│   └── html_to_png.js                   # Helper render HTML sang PNG
├── src/                                 # json2slides runtime (TypeScript canonical; *.py frozen)
│   ├── cli.ts                           # CLI: convert, validate, merge, themes, info
│   ├── index.ts                         # Library API exports
│   ├── pipeline.ts                      # End-to-end orchestration
│   ├── merger.ts                        # Stage 4A batch merger
│   ├── json-cleaner.ts                  # JSON sanitization & parsing
│   ├── schema-validator.ts              # AJV schema + strict academic quality gates
│   ├── normalizer.ts                    # visualSpec & deck normalization
│   ├── schemas/slide-schema.json        # Canonical JSON Schema SSOT
│   ├── slides/                          # PptxGenJS builder, layouts, 7 themes (themes.ts)
│   └── visual/                          # Router + Cache + Mermaid / Circuit / HTML / Image generators
├── tests/
│   ├── ts/                              # Vitest suites (cache, json-cleaner, lint, pack-skill, cli, schema, security)
│   └── test_*.py                        # Pytest legacy suites (frozen)
├── evals/
│   ├── README.md                        # Hướng dẫn chạy eval (12 gates lint, merge, validate, convert)
│   └── golden/                          # 3 valid fixtures + 1 negative fixture
├── docs/
│   ├── README.md                        # Mục lục tài liệu (SSOT, Guides, Architecture, Legacy)
│   ├── guides/                          # 01-GEMINI-APP-SKILLS, 02-CHATGPT-PROJECTS-AND-PLUGINS, 03-GEMINI-EDU-AND-POWER-USERS
│   ├── codebase-summary.md              # Tài liệu này
│   ├── project-overview-pdr.md          # Tổng quan sản phẩm & PDR
│   └── system-architecture.md           # Kiến trúc pipeline, Session 45p/90p & Quality Gates
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/    # Compat track v4.4.1 cho .edu.vn (4 Knowledge files)
├── package.json                         # Node >=22.12 scripts (build, test, typecheck, pack:skill)
└── README.md                            # Root entry point
```

## 3. Core Components

### 3.1 Canonical Skill, Plugin Manifests & Dual-ZIP Packager (`v5.1.1`)

- **Skill Directory ([`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md)):** Gồm `SKILL.md`, 5 file [`references/`](../skills/lecture-slide-architect/references/) (`01-stage1-analysis-and-sizing.md`, `02-stage2-pedagogy-and-outline.md`, `03-stage3-design-and-visual-prompts.md`, `04a-stage4a-json-pptx.md`, `04b-stage4b-banana-google-slides.md`) và [`assets/slide-schema.json`](../skills/lecture-slide-architect/assets/slide-schema.json).
- **3 Manifests + Assets:** [`plugin.json`](../plugin.json), [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), kèm [`assets/icon.png`](../assets/icon.png) và [`assets/logo.png`](../assets/logo.png).
- **Deterministic Packager ([`scripts/pack-skill.mjs`](../scripts/pack-skill.mjs)):** Chạy `npm run pack:skill` (hoặc `--check-only` trong CI) để đồng bộ SHA-256 schema, kiểm định 3 manifests + quy tắc cấm file ẩn/nhị phân, và xuất **2 gói ZIP v5.1.1**:
  - `dist/releases/lecture-slide-architect-v5.1.1.zip` — `SKILL.md` ở gốc (Gemini App Skills).
  - `dist/releases/chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` — `plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/` ở gốc (ChatGPT Web Plugin / Developer Portal).

### 3.2 `json2slides` TypeScript CLI (`src/cli.ts`)

| Lệnh | Mục đích | Flags chính |
|------|----------|-------------|
| `convert <input>` | Chuyển file hoặc thư mục JSON sang `.pptx` | `-o`, `-t/--theme`, `--skip-visuals`, `--cache`, `--strict`, `--lenient`, `-v` |
| `validate <input>` | Kiểm tra JSON schema + cổng chất lượng học thuật | `--strict`, `-v` |
| `merge <files...>` | Gộp nhiều batch Stage 4A JSON thành 1 deck | `-o` (bắt buộc), `--name`, `--strict`, `--lenient` |
| `themes` | Liệt kê 7 theme từ [`src/slides/themes.ts`](../src/slides/themes.ts) | — |
| `info <input>` | Thống kê số slide, slide types, visual kinds | — |

### 3.3 Visual Generators (`src/visual/router.ts`)

| `visual.kind` | Generator | Output | Fallback |
|---------------|-----------|--------|----------|
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | `MermaidGenerator` (`mmdc`) | SVG | Placeholder SVG |
| `circuit` | `CircuitGenerator` (Schemdraw Python) | SVG | Built-in SVG template |
| `table`, `comparison`, `list` | `HTMLGenerator` (Puppeteer) | PNG | Placeholder SVG |
| `image` | `ImageGenerator` | SVG | Placeholder SVG |
| `text` | Bỏ qua (text-only) | — | — |

### 3.4 Automated Linter, Tests & Golden Evals

- **Linter ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs)):** Kiểm tra **12 quality gates** (gồm `sessionSlideCap` cho buổi 45 phút mặc định `≤15`/hard cap `≤18` hoặc `--session-minutes 90` `≤30`/hard cap `≤35`) trên cả Stage 3 Markdown và Stage 4A JSON (`--strict`, `--json`).
- **Vitest (`tests/ts/`):** 7 bộ test tự động (`npm test`) bao phủ linter, packager, CLI pipeline, schema validator, JSON cleaner, cache và bảo mật visual.
- **Golden Eval Set ([`evals/README.md`](../evals/README.md)):** 3 fixture hợp lệ (Điện tử số batch 1+2, Kỹ thuật xung mini-deck) + 1 fixture lỗi âm tính.

### 3.5 Nhánh tương thích `.edu.vn` (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`, v4.4.1)

4 file Knowledge upload đúng thứ tự cho Gemini Workspace Education (đến ≥ 01/06/2027), giữ nguyên chuẩn buổi 45 phút và Stage 4A JSON schema: [`01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) → [`02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) → [`04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) → [`03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md).

## 4. Pipeline & Entry Points

```text
Agent Skill v5.1.1 / .edu.vn Gem v4.4.1 (Stage 1 → 2A → 2B → 3/3.5 → 4A/4B)
  ├── Stage 4A JSON (batches) → lint-gem-output.mjs (12 gates) → json2slides merge/validate/convert → .pptx
  ├── Stage 4B Banana JSON    → Nano Banana / Google Slides
  └── Stage 3 / 3.5 Prompts   → Google Slides AI (EDU_DS_V1_MINI)
```

- **Giảng viên (0-code):** Bắt đầu tại [`../README.md`](../README.md) và 3 hướng dẫn [`guides/01`](guides/01-GEMINI-APP-SKILLS.md), [`02`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](guides/03-GEMINI-EDU-AND-POWER-USERS.md).
- **Developer / Coding Agents:** Đọc [`system-architecture.md`](system-architecture.md), chạy `npm ci && npm run build && npm test`, kiểm tra đóng gói bằng `node scripts/pack-skill.mjs --check-only` và chạy bộ eval trong [`../evals/README.md`](../evals/README.md).

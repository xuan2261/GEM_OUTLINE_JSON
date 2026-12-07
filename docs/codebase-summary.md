# GEM_OUTLINE_JSON - Codebase Summary

> **SSOT:** Canonical Agent Skill **v6.3.0** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md); 3 Portable Skills-Only Plugin manifests ([`../plugin.json`](../plugin.json), [`../.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`../.claude-plugin/plugin.json`](../.claude-plugin/plugin.json)); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan (v6.3.0 / v4.5.1)

| Thành phần | Đường dẫn chuẩn | Vai trò & Trạng thái |
|------------|-----------------|----------------------|
| **Canonical Agent Skill (v6.3.0)** | [`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md) | `SKILL.md` (`<= 7.500` chars) + 5 `references/01..04b` + `assets/slide-schema.json` + `scripts/build_pptx_mini.py` (Full Stage Hard Stop / Fast Track 45p, Teaching Moves, 5 Anti-Slop Rules, 6 Canonical Archetypes `slides[].layout`, `visual.svg`/`imageFile`, tích hợp `$interactive-slides`, Honest Runtime & Render Contract, QA trung thực, `--lint-only --strict`, `--interactive-slides`) |
| **Plugin Manifests & Assets** | [`plugin.json`](../plugin.json), [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), `assets/` | Portable Skills-Only Plugin (`agent-plugins.org` 1.0; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, `defaultPrompt` ≤ 3 × 128 chars, `longDescription` ≤ 4000 chars, `assets/icon.png` & `assets/logo.png`; MCP hoãn sang 2027) |
| **Release Packager** | [`scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) (`npm run pack:skill`) | Kiểm chứng skill/manifests/OpenAI limits/SHA-256 schema & đóng gói **2 ZIP** (Gemini App Skills không kèm script + ChatGPT Web Plugin có `scripts/build_pptx_mini.py`) cùng thư mục **tự chứa `dist/releases/ChatGPT-Project-Files/`** (6 file khớp byte-đối-byte nguồn) |
| **Automated Output Linter** | [`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) | Zero-dep Node 22 ESM, **22 quality gates** (13 core + Anti-Slop #14–16 + `layoutArchetype`, `svgSafety`, `imageFile`, `technicalFigure`, `notesPace`, `teachingMoves`), hỗ trợ `defaultStyle`, `--session-minutes 45\|90`, `--strict`, `--json` |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Job `typescript-and-skill` (Node 22: `typecheck`, `build`, `vitest`, `pack-skill --check-only`, golden 22-gate lint) & job `python-and-mini-builder` (Python 3.12: `pytest`, `ruff`) |
| **Canonical CLI Runtime (TS)** | [`src/cli.ts`](../src/cli.ts), [`src/index.ts`](../src/index.ts) | TypeScript `json2slides` (Node ≥ 22.12, ESM): `convert` (`--format pptx\|html\|both`, `--html-engine auto\|interactive-slides\|builtin`), `export` (`--target interactive-slides\|ppt-master`), `validate`, `merge`, `themes`, `info` |
| **Offline HTML & Handoff Exporters** | [`src/slides/interactive-slides-exporter.ts`](../src/slides/interactive-slides-exporter.ts), [`src/slides/html-builder.ts`](../src/slides/html-builder.ts), [`src/slides/ppt-master-exporter.ts`](../src/slides/ppt-master-exporter.ts) | Kết nối lỏng lẻo `xuan2261/interactive-slides` (Reveal.js 5.2 + KaTeX + 23 widget, `--build-html`, `validate.mjs --strict`), xuất trình chiếu **zero-CDN CSP fallback** (`script-src 'sha256-...'`, `N`/`F`/`B`/`R`, 6 archetypes, `visual.svg`/`imageFile`), và Markdown chuyển giao cho `hugohe3/ppt-master` |
| **Test Suites** | `tests/ts/` (Vitest) & `tests/` (pytest) | Unit/CLI/HTML/interactive-slides/exporter/packager/linter/security/mini-builder tests |
| **Golden Eval Set** | [`evals/README.md`](../evals/README.md) (`evals/golden/`) | 4 valid Stage 4A fixtures (gồm slim 10-slide 45m `he_thong_so_dem_45m_v6.stage4a.json` PASS **22/22** gates) + negative fixtures |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01`](guides/01-GEMINI-APP-SKILLS.md), [`02`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn v6.3.0 cho Gemini `@gmail.com`, ChatGPT Web/Projects, `.edu.vn` & Coding Agents |
| **Compat Track `.edu.vn` (v4.5.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | 4 file Gem Knowledge cho Workspace Education đến ≥ 01/06/2027 (bản công khai tại Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/` + mẹo 2 bước Gem → Canvas) |
| **Python Implementation** | `src/*.py`, [`pyproject.toml`](../pyproject.toml) | **Maintenance / frozen** (trừ helper độc lập `scripts/build_pptx_mini.py` với `--lint-only --strict`, `--interactive-slides`, `--html-engine` & render PPTX/HTML khi có trên disk) |

## 2. Cấu Trúc Thư Mục

```text
GEM_OUTLINE_JSON/
├── .github/workflows/ci.yml             # GitHub Actions CI (Node 22 TS/skill/eval + Python 3.12 pytest/ruff)
├── skills/lecture-slide-architect/      # Canonical v6.3.0 Agent Skill (Progressive Disclosure)
│   ├── SKILL.md                         # <= 7.500 chars: Router + Full Stage Hard Stop + Teaching Moves + Honest Runtime/Contract + 22 Gates
│   ├── references/                      # Đúng 5 file .md (01, 02, 03, 04a, 04b) — 01..04a tự chứa cho ChatGPT Projects
│   ├── assets/slide-schema.json         # Đồng bộ SHA-256 với src/schemas/slide-schema.json (layout, visual.svg/imageFile, defaultStyle)
│   └── scripts/build_pptx_mini.py       # Zero-internet Python PPTX+HTML builder + `--interactive-slides` + `--lint-only --strict` (22 gates)
├── plugin.json                          # Portable Agent Plugins 1.0 (OpenAI "Education & Research", 3 defaultPrompt <= 128 chars)
├── .agents/plugins/marketplace.json     # Codex CLI / ChatGPT Desktop marketplace manifest
├── .claude-plugin/plugin.json           # Claude Code plugin manifest (trỏ về ./skills/)
├── assets/                              # Plugin icon & logo (icon.png, logo.png)
├── scripts/
│   ├── pack-skill.mjs                   # Validator + deterministic packager (2 ZIP + dist/releases/ChatGPT-Project-Files/)
│   ├── lint-gem-output.mjs              # Automated GEM Output Linter (22 quality gates, layout, visual.svg/imageFile, 45|90m)
│   └── html_to_png.js                   # Helper render HTML sang PNG
├── src/                                 # json2slides runtime (TypeScript canonical; *.py frozen)
│   ├── cli.ts                           # CLI: convert (--format pptx|html|both, --html-engine), export (--target interactive-slides|ppt-master), validate, merge, themes, info
│   ├── index.ts                         # Library API exports
│   ├── pipeline.ts                      # End-to-end orchestration (PPTX + interactive-slides / builtin HTML twin output)
│   ├── merger.ts                        # Stage 4A batch merger (bảo toàn root defaultStyle/theme)
│   ├── json-cleaner.ts                  # JSON sanitization & parsing
│   ├── schema-validator.ts              # AJV schema + strict academic quality gates
│   ├── normalizer.ts                    # visualSpec, defaultStyle (typographyPt/ratio + aliases) & deck normalization
│   ├── schemas/slide-schema.json        # Canonical JSON Schema SSOT (slides[].layout, visual.svg/imageFile, defaultStyle)
│   ├── slides/                          # builder.ts (PptxGenJS + native addTable + SVG/PNG), interactive-slides-exporter.ts, html-builder.ts (SHA-256 CSP), ppt-master-exporter.ts, layouts.ts, themes.ts
│   └── visual/                          # Router + Cache + Mermaid / Circuit / HTML / Image + pure-TS vector SVG generators
├── tests/
│   ├── ts/                              # Vitest suites (cache, json-cleaner, lint, pack-skill, cli, html-builder, interactive-slides-exporter, ppt-master-exporter, schema, security)
│   └── test_*.py                        # Pytest suites (build_pptx_mini + Python legacy)
├── evals/
│   ├── README.md                        # Hướng dẫn chạy eval (22 gates lint, merge, validate, convert --format both, export)
│   └── golden/                          # 4 valid fixtures (gồm he_thong_so_dem_45m_v6.stage4a.json) + negative fixtures
├── docs/
│   ├── README.md                        # Mục lục tài liệu (SSOT, Guides, Architecture, Legacy)
│   ├── guides/                          # 01-GEMINI-APP-SKILLS, 02-CHATGPT-PROJECTS-AND-PLUGINS, 03-GEMINI-EDU-AND-POWER-USERS
│   ├── codebase-summary.md              # Tài liệu này
│   ├── project-overview-pdr.md          # Tổng quan sản phẩm & PDR
│   └── system-architecture.md           # Kiến trúc pipeline, defaultStyle IR, Session 45p/90p, Honest Runtime & 22 Linter Gates
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/    # Compat track v4.5.1 cho .edu.vn (4 Knowledge files)
├── package.json                         # Node >=22.12 scripts (build, test, typecheck, pack:skill)
└── README.md                            # Root entry point
```

## 3. Core Components

### 3.1 Canonical Skill, Plugin Manifests & Dual-ZIP Packager (`v6.3.0`)

- **Skill Directory ([`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md)):** Gồm `SKILL.md` (`<= 7.500` chars), 5 file [`references/`](../skills/lecture-slide-architect/references/) (`01-stage1-analysis-and-sizing.md`, `02-stage2-pedagogy-and-outline.md`, `03-stage3-design-and-visual-prompts.md`, `04a-stage4a-json-pptx.md`, `04b-stage4b-banana-google-slides.md` — trong đó `SKILL.md` + `01..04a` + `build_pptx_mini.py` tự chứa hoàn chỉnh cho ChatGPT Projects), [`assets/slide-schema.json`](../skills/lecture-slide-architect/assets/slide-schema.json), và `scripts/build_pptx_mini.py` (hỗ trợ `--lint-only --strict` kiểm tra 22 cổng, `--interactive-slides` / `--html-engine`, và Python builder không cần internet với strict SHA-256 CSP fallback `default-src 'none'`).
- **3 Manifests + Assets:** [`plugin.json`](../plugin.json), [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), kèm [`assets/icon.png`](../assets/icon.png) và [`assets/logo.png`](../assets/logo.png).
- **Deterministic Packager ([`scripts/pack-skill.mjs`](../scripts/pack-skill.mjs)):** Chạy `npm run pack:skill` (hoặc `--check-only` trong CI) để đồng bộ SHA-256 schema, kiểm định 3 manifests + giới hạn OpenAI (`displayName`/`shortDescription` ≤ 30, `defaultPrompt` ≤ 3 × 128, `longDescription` ≤ 4000) + trần `SKILL.md <= 7500` chars + quy tắc cấm file ẩn/nhị phân, và xuất **2 gói ZIP** cùng bộ file Project tự chứa:
  - `dist/releases/lecture-slide-architect-v6.3.0.zip` — `SKILL.md` ở gốc (Gemini App Skills, không kèm script Python).
  - `dist/releases/chatgpt-plugin-lecture-slide-architect-v6.3.0.zip` — `plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/` ở gốc (ChatGPT Web Plugin / Developer Portal).
  - `dist/releases/ChatGPT-Project-Files/` — bộ **6 file phẳng khớp byte-đối-byte nguồn** (`SKILL.md`, `01..04a`, `build_pptx_mini.py`) sẵn sàng kéo-thả vào ChatGPT Projects Free/Plus.

### 3.2 `json2slides` TypeScript CLI (`src/cli.ts`)

| Lệnh | Mục đích | Flags chính |
|------|----------|-------------|
| `convert <input>` | Chuyển file hoặc thư mục JSON sang `.pptx` và/hoặc HTML5 (`interactive-slides` Reveal.js 5.2 hoặc zero-CDN fallback) | `-o`, `-t/--theme`, **`-f/--format <pptx\|html\|both>`**, **`--html-engine <auto\|interactive-slides\|builtin>`**, `--interactive-slides-dir`, `--profile`, `--lang`, `--skip-visuals`, `--cache`, `--strict`, `--lenient`, `-v` |
| `export <input>` | Xuất chuyển giao lỏng sang `xuan2261/interactive-slides` (4-marker `content.md`, tùy chọn `--build-html`) hoặc `hugohe3/ppt-master` | **`--target <interactive-slides\|ppt-master>`**, `-o`, `--profile`, `--lang`, `--theme`, `--interactive-slides-dir`, `--build-html`, `--strict`, `--lenient`, `-v` |
| `validate <input>` | Kiểm tra JSON schema (root `defaultStyle`, `slides[].layout`, `visual.svg`/`imageFile` & legacy) + cổng chất lượng học thuật | `--strict`, `-v` |
| `merge <files...>` | Gộp nhiều batch Stage 4A JSON thành 1 deck (bảo toàn `defaultStyle`/`theme`) | `-o` (bắt buộc), `--name`, `--strict`, `--lenient` |
| `themes` | Liệt kê 7 theme từ [`src/slides/themes.ts`](../src/slides/themes.ts) | — |
| `info <input>` | Thống kê số slide, slide types, visual kinds | — |

### 3.3 Renderers & Visual Generators (`src/slides/` & `src/visual/`)

| Thành phần / `visual.kind` | Generator / Builder | Output | Native Fallback (0 `mmdc`/Puppeteer) |
|----------------------------|---------------------|--------|--------------------------------------|
| **PPTX Builder** ([`src/slides/builder.ts`](../src/slides/builder.ts)) | PptxGenJS (`addTable` native cho `table`/`comparison`, 6 canonical archetypes trong `layouts.ts`, `visual.svg`/`imageFile`, callout boxes, speaker notes) | `.pptx` 16:9 | Pure-TS vector SVG / Inline fallback card |
| **Interactive-Slides Bridge** ([`src/slides/interactive-slides-exporter.ts`](../src/slides/interactive-slides-exporter.ts)) | Zero-vendoring adapter xuất 4-marker `content.md` + gọi `build.mjs`/`build_web.py` + `validate.mjs --strict` + `check_logic.mjs` | Reveal.js 5.2 `.html` / `content.md` | [`html-builder.ts`](../src/slides/html-builder.ts) SHA-256 CSP |
| **Offline HTML Builder** ([`src/slides/html-builder.ts`](../src/slides/html-builder.ts)) | Zero-CDN strict `script-src 'sha256-...'` CSP fallback renderer (`N`/`F`/`B`/`R`, inline CSS/JS, HTML-escaped, 6 archetypes, `visual.svg`/`imageFile`) | `.html` 16:9 tự chứa | — |
| **Handoff Exporter** ([`src/slides/ppt-master-exporter.ts`](../src/slides/ppt-master-exporter.ts)) | Loose composition exporter (`--target ppt-master`) | `.md` handoff spec | — |
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | `MermaidGenerator` (`mmdc`) + pure-TS vector SVG / author-drawn `visual.svg` + inline HTML renderer | SVG / Offline HTML | Pure-TS vector SVG dựng trực tiếp từ `visualSpec` |
| `circuit` | `CircuitGenerator` (Schemdraw Python) + author-drawn `visual.svg` / `matplotlib` PNG `visual.imageFile` | SVG / PNG | Built-in SVG template |
| `table`, `comparison`, `list` | Native PptxGenJS `addTable` + `HTMLGenerator` (Puppeteer) + pure-TS vector SVG | Native Table / PNG / SVG / Offline HTML | Native table / Pure-TS vector SVG |
| `image` | `ImageGenerator` / `visual.svg` / `visual.imageFile` | SVG / PNG | Built-in vector SVG |
| `text` | Bỏ qua (text-only) | — | — |

### 3.4 Automated Linter, Tests, CI & Golden Evals

- **Linter ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) & `build_pptx_mini.py --lint-only --strict`):** Kiểm tra **22 quality gates** (13 core + Anti-Slop #14–16 + v6.2.1: #17 `layoutArchetype`, #18 `svgSafety`, #19 `imageFile`, #20 `technicalFigure`, #21 `notesPace`, #22 `teachingMoves`; hỗ trợ root `defaultStyle.layout.marginPx`, `sessionSlideCap` 45p mặc định `≤15`/hard cap `≤18` hoặc `--session-minutes 90` `≤30`/hard cap `≤35`) trên Stage 4A JSON (`22/22`) và tập con phi-JSON trên Stage 3 Markdown (`--strict`, `--json`).
- **Vitest (`tests/ts/`) & Pytest (`tests/`):** Bộ test tự động (`npm test` & `pytest`) bao phủ linter, packager (gồm OpenAI limits & `ChatGPT-Project-Files/`), CLI pipeline, `html-builder`, pure-TS vector SVG, `ppt-master-exporter`, schema validator, JSON cleaner, cache, bảo mật visual và `build_pptx_mini.py`.
- **GitHub Actions CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):** Chạy tự động trên `push`/`pull_request` tới `main` với 2 job độc lập: `typescript-and-skill` (Node 22) và `python-and-mini-builder` (Python 3.12 + `ruff`).
- **Golden Eval Set ([`evals/README.md`](../evals/README.md)):** 4 fixture hợp lệ (slim 10-slide 45m Điện tử số Buổi 2 chuẩn `typographyPt`/`ratio`/`layout`/Teaching Moves đạt **22/22**, Điện tử số batch 1+2, Kỹ thuật xung mini-deck) + negative fixtures.

### 3.5 Nhánh tương thích `.edu.vn` (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`, v4.5.1)

4 file Knowledge upload đúng thứ tự cho Gemini Workspace Education (đến ≥ 01/06/2027 — bản công khai cho giảng viên nằm tại Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/`), đồng bộ chuẩn buổi 45 phút (`6–11` Core), Fast Track 45p, `visualSpec` bắt buộc cho 9 structured kinds, slim `defaultStyle`, 13 cổng cấu trúc và mẹo 2 bước Gem → Canvas: [`01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) → [`02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) → [`04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) → [`03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md).

## 4. Pipeline & Entry Points

```text
Agent Skill v6.2.1 / .edu.vn Gem v4.5.1 (Full Stage Hard Stop khuyên dùng hoặc Fast Track 45p)
  ├── Multi-Plugin Designer Handoff: Design-Ready Deck Brief (`04b` / `04a §7`, <=15 slides/Brief) → $slide-design-pro / ppt-master / Canvas / Claude pptx
  ├── Stage 4A Universal JSON (`slides[].layout`, `visual.svg`/`imageFile`, `defaultStyle`: typographyPt + layout.ratio)
  │     ├── lint-gem-output.mjs (22 gates) → json2slides convert --format pptx|html|both → .pptx + .html (SHA-256 CSP)
  │     ├── json2slides export --target ppt-master → Markdown handoff cho hugohe3/ppt-master
  │     └── ChatGPT CI:
  │           ├── Có `build_pptx_mini.py` trên disk (`scripts/` hoặc `/mnt/data/`) → `--lint-only --strict` rồi build `.pptx` + `.html` (SHA-256 CSP)
  │           └── Thiếu `build_pptx_mini.py` → báo trung thực Lượt 1 & chạy hợp đồng `python-pptx` (kèm LibreOffice + `pdftoppm` và QA trung thực) hoặc xuất JSON / Design-Ready Deck Brief
  ├── Web-Native HTML 1-step (Gemini / Claude Artifacts: `script-src 'unsafe-inline'` hoặc zero-JS CSS)
  └── Legacy Compat: Stage 3 (MD lint phi-JSON, §1.10 SVG/PNG) / Stage 3.5 (`EDU_DS_V1_MINI`) hoặc Stage 4B Banana JSON
```

- **Giảng viên (0-code):** Bắt đầu tại [`../README.md`](../README.md) và 3 hướng dẫn [`guides/01`](guides/01-GEMINI-APP-SKILLS.md), [`02`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](guides/03-GEMINI-EDU-AND-POWER-USERS.md).
- **Developer / Coding Agents:** Đọc [`system-architecture.md`](system-architecture.md), chạy `npm ci && npm run build && npm test`, kiểm tra đóng gói bằng `node scripts/pack-skill.mjs --check-only` và chạy bộ eval trong [`../evals/README.md`](../evals/README.md).

# GEM_OUTLINE_JSON - Codebase Summary

> **SSOT:** Canonical Agent Skill **v6.1.1** tại [`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md); 3 Portable Skills-Only Plugin manifests ([`../plugin.json`](../plugin.json), [`../.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`../.claude-plugin/plugin.json`](../.claude-plugin/plugin.json)); nhánh tương thích `.edu.vn` **v4.5.1** tại [`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md); runtime chuẩn tại [`../src/cli.ts`](../src/cli.ts) (TypeScript); CI tự động tại [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml). Xem mục lục tài liệu tại [`README.md`](README.md).

## 1. Tổng Quan (v6.1.1 / v4.5.1)

| Thành phần | Đường dẫn chuẩn | Vai trò & Trạng thái |
|------------|-----------------|----------------------|
| **Canonical Agent Skill (v6.1.1)** | [`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md) | `SKILL.md` (`<= 7.500` chars) + 5 `references/01..04b` + `assets/slide-schema.json` + `scripts/build_pptx_mini.py` (Full Stage Hard Stop / Fast Track 45p, 5 Anti-Slop Rules, 6 Canonical Archetypes, Multi-Plugin Handoff, Honest Runtime Rule) |
| **Plugin Manifests & Assets** | [`plugin.json`](../plugin.json), [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), `assets/` | Portable Skills-Only Plugin (`agent-plugins.org` 1.0; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, `defaultPrompt` ≤ 3 × 128 chars, `longDescription` ≤ 4000 chars, `assets/icon.png` & `assets/logo.png`; MCP hoãn sang 2027) |
| **Release Packager** | [`scripts/pack-skill.mjs`](../scripts/pack-skill.mjs) (`npm run pack:skill`) | Kiểm chứng skill/manifests/OpenAI limits/SHA-256 schema & đóng gói **2 ZIP v6.1.1** (Gemini App Skills không kèm Python script + ChatGPT Web Plugin có `scripts/build_pptx_mini.py` trong ZIP) |
| **Automated Output Linter** | [`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) | Zero-dep Node 22 ESM, **16 automated checks** (13 core gates + Gates #14–16 Anti-Slop), hỗ trợ root `defaultStyle`, `--session-minutes 45\|90`, `--strict`, `--json` (Stage 4A JSON 16/16 & Stage 3 MD 14/16) |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Job `typescript-and-skill` (Node 22: `typecheck`, `build`, `vitest`, `pack-skill --check-only`, golden 16-check lint) & job `python-and-mini-builder` (Python 3.12: `pytest`, `ruff`) |
| **Canonical CLI Runtime (TS)** | [`src/cli.ts`](../src/cli.ts), [`src/index.ts`](../src/index.ts) | TypeScript `json2slides` (Node ≥ 22.12, ESM): `convert` (`--format pptx\|html\|both`), `export` (`--target ppt-master`), `validate`, `merge`, `themes`, `info` |
| **Offline HTML & Handoff Exporters** | [`src/slides/html-builder.ts`](../src/slides/html-builder.ts), [`src/slides/ppt-master-exporter.ts`](../src/slides/ppt-master-exporter.ts) | Xuất trình chiếu **zero-CDN CSP-hardened 16:9 HTML** (`script-src 'sha256-...'`, `N`/`F`/`B`/`R`, 6 archetypes) và Markdown chuyển giao lỏng cho `hugohe3/ppt-master` |
| **Test Suites** | `tests/ts/` (Vitest) & `tests/` (pytest) | Unit/CLI/HTML/exporter/packager/linter/security/mini-builder tests |
| **Golden Eval Set** | [`evals/README.md`](../evals/README.md) (`evals/golden/`) | 4 valid Stage 4A fixtures (gồm slim v6.1.1 10-slide 45m `he_thong_so_dem_45m_v6.stage4a.json` PASS 16/16) + 1 negative fixture |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01`](guides/01-GEMINI-APP-SKILLS.md), [`02`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn 1 trang (< 2 phút, ≤ 100 dòng) |
| **Compat Track `.edu.vn` (v4.5.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | 4 file Gem Knowledge cho Workspace Education đến ≥ 01/06/2027 (+ mẹo 2 bước Gem → Canvas) |
| **Python Implementation** | `src/*.py`, [`pyproject.toml`](../pyproject.toml) | **Maintenance / frozen** (trừ helper độc lập `scripts/build_pptx_mini.py` chạy khi có trên disk trong ChatGPT Projects/chat/local) |

## 2. Cấu Trúc Thư Mục

```text
GEM_OUTLINE_JSON/
├── .github/workflows/ci.yml             # GitHub Actions CI (Node 22 TS/skill/eval + Python 3.12 pytest/ruff)
├── skills/lecture-slide-architect/      # Canonical v6.1.1 Agent Skill (Progressive Disclosure)
│   ├── SKILL.md                         # <= 7.500 chars: Router + Full Stage Hard Stop + 5 Anti-Slop Rules + Multi-Plugin Handoff + Honest Runtime + 16 Checks
│   ├── references/                      # Đúng 5 file .md (01, 02, 03, 04a, 04b)
│   ├── assets/slide-schema.json         # Đồng bộ SHA-256 với src/schemas/slide-schema.json (hỗ trợ theme + defaultStyle)
│   └── scripts/build_pptx_mini.py       # Zero-internet Python PPTX+HTML (strict SHA-256 CSP) builder (chỉ chạy khi xác minh có trên disk)
├── plugin.json                          # Portable Agent Plugins 1.0 (OpenAI "Education & Research", 3 defaultPrompt <= 128 chars)
├── .agents/plugins/marketplace.json     # Codex CLI / ChatGPT Desktop marketplace manifest
├── .claude-plugin/plugin.json           # Claude Code plugin manifest (trỏ về ./skills/)
├── assets/                              # Plugin icon & logo (icon.png, logo.png)
├── scripts/
│   ├── pack-skill.mjs                   # Validator + deterministic packager (xuất 2 gói ZIP v6.1.1)
│   ├── lint-gem-output.mjs              # Automated GEM Output Linter (16 automated checks, slim defaultStyle, 45|90m)
│   └── html_to_png.js                   # Helper render HTML sang PNG
├── src/                                 # json2slides runtime (TypeScript canonical; *.py frozen)
│   ├── cli.ts                           # CLI: convert (--format pptx|html|both), export (--target ppt-master), validate, merge, themes, info
│   ├── index.ts                         # Library API exports
│   ├── pipeline.ts                      # End-to-end orchestration (PPTX + HTML twin output)
│   ├── merger.ts                        # Stage 4A batch merger (bảo toàn root defaultStyle/theme)
│   ├── json-cleaner.ts                  # JSON sanitization & parsing
│   ├── schema-validator.ts              # AJV schema + strict academic quality gates
│   ├── normalizer.ts                    # visualSpec, defaultStyle (typographyPt/ratio + aliases) & deck normalization
│   ├── schemas/slide-schema.json        # Canonical JSON Schema SSOT (v6.1.1 defaultStyle + backwards compat)
│   ├── slides/                          # builder.ts (PptxGenJS + native addTable), html-builder.ts (zero-CDN SHA-256 CSP HTML), ppt-master-exporter.ts, layouts.ts (6 canonical archetypes), themes.ts
│   └── visual/                          # Router + Cache + Mermaid / Circuit / HTML / Image + pure-TS vector SVG generators
├── tests/
│   ├── ts/                              # Vitest suites (cache, json-cleaner, lint, pack-skill, cli, html-builder, ppt-master-exporter, schema, security)
│   └── test_*.py                        # Pytest suites (build_pptx_mini + Python legacy)
├── evals/
│   ├── README.md                        # Hướng dẫn chạy eval (16 checks lint, merge, validate, convert --format both, export)
│   └── golden/                          # 4 valid fixtures (gồm he_thong_so_dem_45m_v6.stage4a.json) + 1 negative fixture
├── docs/
│   ├── README.md                        # Mục lục tài liệu (SSOT, Guides, Architecture, Legacy)
│   ├── guides/                          # 01-GEMINI-APP-SKILLS, 02-CHATGPT-PROJECTS-AND-PLUGINS, 03-GEMINI-EDU-AND-POWER-USERS
│   ├── codebase-summary.md              # Tài liệu này
│   ├── project-overview-pdr.md          # Tổng quan sản phẩm & PDR
│   └── system-architecture.md           # Kiến trúc pipeline, defaultStyle IR, Session 45p/90p, Honest Runtime & 16 Linter Checks
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/    # Compat track v4.5.1 cho .edu.vn (4 Knowledge files)
├── package.json                         # Node >=22.12 scripts (build, test, typecheck, pack:skill)
└── README.md                            # Root entry point
```

## 3. Core Components

### 3.1 Canonical Skill, Plugin Manifests & Dual-ZIP Packager (`v6.1.1`)

- **Skill Directory ([`skills/lecture-slide-architect/`](../skills/lecture-slide-architect/SKILL.md)):** Gồm `SKILL.md` (`<= 7.500` chars), 5 file [`references/`](../skills/lecture-slide-architect/references/) (`01-stage1-analysis-and-sizing.md`, `02-stage2-pedagogy-and-outline.md`, `03-stage3-design-and-visual-prompts.md`, `04a-stage4a-json-pptx.md`, `04b-stage4b-banana-google-slides.md`), [`assets/slide-schema.json`](../skills/lecture-slide-architect/assets/slide-schema.json), và `scripts/build_pptx_mini.py` (Python builder không cần internet với strict SHA-256 CSP `default-src 'none'`; chạy khi xác minh có trên disk ở ChatGPT Projects / chat đính kèm / local).
- **3 Manifests + Assets:** [`plugin.json`](../plugin.json), [`.agents/plugins/marketplace.json`](../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../.claude-plugin/plugin.json), kèm [`assets/icon.png`](../assets/icon.png) và [`assets/logo.png`](../assets/logo.png).
- **Deterministic Packager ([`scripts/pack-skill.mjs`](../scripts/pack-skill.mjs)):** Chạy `npm run pack:skill` (hoặc `--check-only` trong CI) để đồng bộ SHA-256 schema, kiểm định 3 manifests + giới hạn OpenAI (`displayName`/`shortDescription` ≤ 30, `defaultPrompt` ≤ 3 × 128, `longDescription` ≤ 4000) + quy tắc cấm file ẩn/nhị phân, và xuất **2 gói ZIP v6.1.1**:
  - `dist/releases/lecture-slide-architect-v6.1.1.zip` — `SKILL.md` ở gốc (Gemini App Skills, không kèm script Python).
  - `dist/releases/chatgpt-plugin-lecture-slide-architect-v6.1.1.zip` — `plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/` ở gốc (ChatGPT Web Plugin / Developer Portal).

### 3.2 `json2slides` TypeScript CLI (`src/cli.ts`)

| Lệnh | Mục đích | Flags chính |
|------|----------|-------------|
| `convert <input>` | Chuyển file hoặc thư mục JSON sang `.pptx` và/hoặc `.html` offline 0-CDN | `-o`, `-t/--theme`, **`-f/--format <pptx\|html\|both>`**, `--skip-visuals`, `--cache`, `--strict`, `--lenient`, `-v` |
| `export <input>` | Xuất Markdown chuyển giao lỏng cho hệ sinh thái ngoài (`hugohe3/ppt-master`) | **`--target ppt-master`**, `-o`, `--strict`, `--lenient`, `-v` |
| `validate <input>` | Kiểm tra JSON schema (root `defaultStyle` & legacy) + cổng chất lượng học thuật | `--strict`, `-v` |
| `merge <files...>` | Gộp nhiều batch Stage 4A JSON thành 1 deck (bảo toàn `defaultStyle`/`theme`) | `-o` (bắt buộc), `--name`, `--strict`, `--lenient` |
| `themes` | Liệt kê 7 theme từ [`src/slides/themes.ts`](../src/slides/themes.ts) | — |
| `info <input>` | Thống kê số slide, slide types, visual kinds | — |

### 3.3 Renderers & Visual Generators (`src/slides/` & `src/visual/`)

| Thành phần / `visual.kind` | Generator / Builder | Output | Native Fallback (0 `mmdc`/Puppeteer) |
|----------------------------|---------------------|--------|--------------------------------------|
| **PPTX Builder** ([`src/slides/builder.ts`](../src/slides/builder.ts)) | PptxGenJS (`addTable` native cho `table`/`comparison`, 6 canonical archetypes trong `layouts.ts`, callout boxes, speaker notes) | `.pptx` 16:9 | Pure-TS vector SVG / Inline fallback card |
| **Offline HTML Builder** ([`src/slides/html-builder.ts`](../src/slides/html-builder.ts)) | Zero-CDN strict `script-src 'sha256-...'` CSP renderer (`N`/`F`/`B`/`R`, inline CSS/JS, HTML-escaped, 6 archetypes) | `.html` 16:9 tự chứa | — |
| **Handoff Exporter** ([`src/slides/ppt-master-exporter.ts`](../src/slides/ppt-master-exporter.ts)) | Loose composition exporter (`--target ppt-master`) | `.md` handoff spec | — |
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | `MermaidGenerator` (`mmdc`) + pure-TS vector SVG + inline HTML renderer | SVG / Offline HTML | Pure-TS vector SVG dựng trực tiếp từ `visualSpec` |
| `circuit` | `CircuitGenerator` (Schemdraw Python) | SVG | Built-in SVG template |
| `table`, `comparison`, `list` | Native PptxGenJS `addTable` + `HTMLGenerator` (Puppeteer) + pure-TS vector SVG | Native Table / PNG / SVG / Offline HTML | Native table / Pure-TS vector SVG |
| `image` | `ImageGenerator` | SVG | Built-in vector SVG |
| `text` | Bỏ qua (text-only) | — | — |

### 3.4 Automated Linter, Tests, CI & Golden Evals

- **Linter ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs)):** Kiểm tra **16 automated checks** (13 core gates + #14 `distinctRenderDescription`, #15 `noSlideMetaTalk`, #16 `pedagogicalRichness`; hỗ trợ root `defaultStyle.layout.marginPx`, `sessionSlideCap` 45p mặc định `≤15`/hard cap `≤18` hoặc `--session-minutes 90` `≤30`/hard cap `≤35`) trên Stage 4A JSON (`16/16`) và Stage 3 Markdown (`14/16`, #3 & #16 JSON-only) (`--strict`, `--json`).
- **Vitest (`tests/ts/`) & Pytest (`tests/`):** Bộ test tự động (`npm test` & `pytest`) bao phủ linter, packager (gồm OpenAI limits), CLI pipeline, `html-builder`, pure-TS vector SVG, `ppt-master-exporter`, schema validator, JSON cleaner, cache, bảo mật visual và `build_pptx_mini.py`.
- **GitHub Actions CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):** Chạy tự động trên `push`/`pull_request` tới `main` với 2 job độc lập: `typescript-and-skill` (Node 22) và `python-and-mini-builder` (Python 3.12 + `ruff`).
- **Golden Eval Set ([`evals/README.md`](../evals/README.md)):** 4 fixture hợp lệ (slim 10-slide 45m Điện tử số Buổi 2 chuẩn `typographyPt`/`ratio` đạt 16/16, Điện tử số batch 1+2, Kỹ thuật xung mini-deck) + 1 fixture lỗi âm tính.

### 3.5 Nhánh tương thích `.edu.vn` (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`, v4.5.1)

4 file Knowledge upload đúng thứ tự cho Gemini Workspace Education (đến ≥ 01/06/2027), đồng bộ chuẩn buổi 45 phút (`6–11` Core), Fast Track 45p, `visualSpec` bắt buộc cho 9 structured kinds, slim `defaultStyle`, 13 cổng cấu trúc và mẹo 2 bước Gem → Canvas: [`01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md) → [`02_PROMPTS.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/02_PROMPTS.md) → [`04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) → [`03_BANANA_MAPPING.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md).

## 4. Pipeline & Entry Points

```text
Agent Skill v6.1.1 / .edu.vn Gem v4.5.1 (Full Stage Hard Stop khuyên dùng hoặc Fast Track 45p)
  ├── Multi-Plugin Designer Handoff: Design-Ready Deck Brief (`04b`, <=15 slides/Brief) → $slide-design-pro / ppt-master / Canvas / Claude pptx
  ├── Stage 4A Universal JSON (`defaultStyle`: typographyPt + layout.ratio)
  │     ├── lint-gem-output.mjs (16 checks) → json2slides convert --format pptx|html|both → .pptx + .html (SHA-256 CSP)
  │     ├── json2slides export --target ppt-master → Markdown handoff cho hugohe3/ppt-master
  │     └── Code Interpreter (`build_pptx_mini.py`) → CHỈ chạy khi xác minh có trên disk (`os.path.exists`), TUYỆT ĐỐI KHÔNG tự chế script ad-hoc nếu vắng mặt!
  ├── Web-Native HTML 1-step (Gemini / Claude Artifacts: `script-src 'unsafe-inline'` hoặc zero-JS CSS)
  └── Legacy Compat: Stage 3 (`14/16` MD lint) / Stage 3.5 (`EDU_DS_V1_MINI`) hoặc Stage 4B Banana JSON
```

- **Giảng viên (0-code):** Bắt đầu tại [`../README.md`](../README.md) và 3 hướng dẫn [`guides/01`](guides/01-GEMINI-APP-SKILLS.md), [`02`](guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](guides/03-GEMINI-EDU-AND-POWER-USERS.md).
- **Developer / Coding Agents:** Đọc [`system-architecture.md`](system-architecture.md), chạy `npm ci && npm run build && npm test`, kiểm tra đóng gói bằng `node scripts/pack-skill.mjs --check-only` và chạy bộ eval trong [`../evals/README.md`](../evals/README.md).

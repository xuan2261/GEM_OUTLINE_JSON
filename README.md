# GEM_OUTLINE_JSON (v6.0.1)

Hệ thống thiết kế bài giảng trình chiếu đại học theo chuẩn học thuật (**Coverage-first**, **Visual-first**, **Session-based — chuẩn 1 buổi = 1 tiết = 45 phút**, **Fast Track 45p 2 bước**), đóng gói chuẩn **Agent Skills** ([`skills/lecture-slide-architect/`](skills/lecture-slide-architect/SKILL.md)) + **Portable Skills-Only Plugin** cho đa nền tảng, đi kèm **TypeScript CLI `json2slides`** xuất song sinh PowerPoint (`.pptx` bảng native + pure-TS vector SVG) + trình chiếu **HTML offline 0-CDN** và chuyển giao lỏng sang `ppt-master`.

## Chọn nhanh theo tài khoản của bạn

| Tài khoản / Công cụ | Mốc nền tảng (12/2026) | Lộ trình khuyến nghị (v6.0.1) | Hướng dẫn (< 2 phút) |
|---------------------|------------------------|-------------------------------|----------------------|
| **Gemini cá nhân (`@gmail.com`, 18+)** | Personal Gems chỉ đọc từ **17/11/2026**, xóa **16–17/12/2026** | Upload `lecture-slide-architect-v6.0.1.zip` vào **Gemini App Skills** → **2 bước Skill → Canvas** (1-click Google Slides/PDF/`.pptx`) hoặc **1 bước HTML Offline 0-CDN** | [01-GEMINI-APP-SKILLS.md](docs/guides/01-GEMINI-APP-SKILLS.md) |
| **ChatGPT Web (Plus / Pro / Edu / Business)** | Custom GPTs ngừng **11/12/2026** | Upload **`chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`** (hoặc `@plugin-creator`) → mặc định **Code Interpreter** chạy `scripts/build_pptx_mini.py` trả thẳng `deck.json` + `deck.pptx` + `slides.html` *(strict SHA-256 CSP; hoặc ChatGPT Slides)* | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **ChatGPT Web (Free / không bật Plugin)** | Custom GPTs ngừng **11/12/2026** | **ChatGPT Projects**: dán `SKILL.md` + upload 4–5 file `references/` (+ tùy chọn `build_pptx_mini.py` ở `/mnt/data/build_pptx_mini.py` trong giới hạn 5 file bản Free) | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **Gemini Workspace Education (`.edu.vn`)** | Gems hoạt động đến **≥ 01/06/2027** (chưa bật App Skills) | Dùng nhánh tương thích **v4.5.1** (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`, 4 file Knowledge) + mẹo **2 bước Gem → Canvas** | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |
| **Coding Agents** (Claude Code, Codex CLI/Desktop, Antigravity, Gemini CLI, Cursor) | Sẵn sàng ngay | Cài **Portable Skills-Only Plugin** từ `xuan2261/GEM_OUTLINE_JSON` → lint 13 checks → `json2slides convert --format both` & `export --target ppt-master` | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |

> **2 gói ZIP v6.0.1 cho giảng viên (0-code)** tại thư mục Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/` (hoặc build bằng `npm run pack:skill`):
> - **`lecture-slide-architect-v6.0.1.zip`** → dành cho **Gemini App Skills** (`SKILL.md` + 5 `references/` + `assets/slide-schema.json` ở gốc ZIP; không kèm script Python).
> - **`chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal** (`plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/` kèm `scripts/build_pptx_mini.py`; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars).

## Single Source of Truth (SSOT)

| Thành phần | Đường dẫn chuẩn | Trạng thái |
|------------|-----------------|------------|
| **Canonical Agent Skill (v6.0.1)** | [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) (`references/01..04b`, `assets/slide-schema.json`, `scripts/build_pptx_mini.py`) | Canonical (Fast Track 45p + Platform-Adaptive Delivery) |
| **Portable Skills-Only Plugin** | [`plugin.json`](plugin.json) (`agent-plugins.org` 1.0, OpenAI `"Education & Research"`), [`.agents/plugins/marketplace.json`](.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json), [`assets/icon.png`](assets/icon.png), [`assets/logo.png`](assets/logo.png) | Canonical (MCP hoãn sang 2027) |
| **Dual-ZIP Release Packager** | [`scripts/pack-skill.mjs`](scripts/pack-skill.mjs) (`npm run pack:skill`) | Xuất đồng thời 2 gói ZIP v6.0.1 (Gemini + ChatGPT Plugin) |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md), [`02`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn 1 trang (< 2 phút, ≤ 100 dòng) |
| **Gem Package (v4.5.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Compatibility track cho `.edu.vn` đến ≥ 01/06/2027 |
| **`json2slides` Runtime (TS)** | [`src/cli.ts`](src/cli.ts), [`src/index.ts`](src/index.ts), [`src/slides/html-builder.ts`](src/slides/html-builder.ts), [`src/slides/ppt-master-exporter.ts`](src/slides/ppt-master-exporter.ts) | Canonical runtime (Node ≥ 22.12): `.pptx` (bảng native + pure-TS vector SVG) + offline `.html` + `export --target ppt-master` |
| **GEM Output Linter** | [`scripts/lint-gem-output.mjs`](scripts/lint-gem-output.mjs) | Automated QA (**13 automated checks**, Node 22 ESM, zero-dep, `--session-minutes 45\|90`) |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Tự động chạy Node 22 (`typecheck`, `build`, `vitest`, `pack-skill --check-only`, golden 13-check lint) & Python 3.12 (`pytest`, `ruff`) |
| **Golden Eval Set** | [`evals/README.md`](evals/README.md) (`evals/golden/`) | 4 valid (gồm slim v6.0.1 45m 10-slide chuẩn `typographyPt`/`ratio`) + 1 negative fixture |
| **Docs Index** | [`docs/README.md`](docs/README.md) | Guides, architecture & legacy routing |
| **Python Implementation** | [`pyproject.toml`](pyproject.toml), `src/*.py` | Maintenance / frozen |

## Pipeline & Quy chuẩn học thuật (v6.0.1)

```text
Tài liệu nguồn (PDF/DOCX/MD)
  ├─► FAST TRACK 45p (1 buổi ≤ 15 slides — mặc định):
  │     Bước 1: Stage 1 + 2A (KU List, Coverage Gate Pending = 0, Skeleton gọn)
  │     Bước 2: Xuất trọn 1 buổi (slim JSON root `defaultStyle` hoặc Canvas Markdown / HTML offline 0-CDN)
  └─► FULL STAGED PIPELINE (học phần nhiều buổi > 15 slides):
        STAGE 1 / 1.1 → STAGE 2A (Pending KU = 0) → STAGE 2B (18 fields + Oral Notes)
        ├─► STAGE 4A (Slim Universal JSON `defaultStyle`)
        │     ├── Coding Agents / CLI: lint (13 checks) → json2slides convert --format pptx|html|both
        │     ├── Loose Handoff:       json2slides export --target ppt-master (cho hugohe3/ppt-master)
        │     └── ChatGPT Web Sandbox: Code Interpreter chạy `build_pptx_mini.py` → deck.pptx + slides.html (SHA-256 CSP)
        ├─► Web-Native: Gemini 2-step Canvas (Google Slides/PDF/.pptx) | 1-step HTML offline | ChatGPT Slides | Claude Web
        └─► Legacy Compat: STAGE 3 / 3.5 (`EDU_DS_V1_MINI`) hoặc STAGE 4B (Banana JSON)
```

- **Slim v6.0.1 IR (`defaultStyle` ở root):** Khai báo `theme`, `colorPalette` và `defaultStyle` (`layout: { ratio: "16:9", marginPx: 30, signatureOverlay: { enabled: false } }`, `typographyPt`, `colorPalette` — alias `typography`/`aspectRatio` vẫn được chấp nhận) một lần ở cấp deck — bỏ lặp `style` từng slide và không bắt buộc `notesElaboration` trong JSON (tiết kiệm ~28% token, vẫn tương thích ngược hoàn toàn với deck v4/v5 có per-slide `style`).
- **Coverage Gate:** `Pending KU = 0` bắt buộc trước khi xuất nội dung chi tiết hoặc JSON.
- **Session Standard (Mặc định 45 phút):** **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`); Buổi 2+ có **2 slides** Check-Previous theo đúng thứ tự `1` `check_previous_essay` **trước** (4–5p) → `1` `check_previous_mcq` **sau** (2–3p), `1` `purpose` (2–3p), **`6–11` Core** (`28–32p`, `coreMinutes = 30p`), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)*
- **Slide Types (25 chuẩn):** `title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `exercise`, `quiz`, `recap`, `conclusion_guidance`, `summary`, `references`, `appendix`.
- **Visual-First:** 11 `visual.kind` chuẩn (`diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text`); tối thiểu **≥40%** visual học thuật cho deck ≥5 slides; mọi `visual` bắt buộc có `altText` và compact `visualSpec` (hoặc `mermaidExport.code`) cho 9 structured kinds (cổng #3).
- **Density & Safe Zone:** 4–6 bullets/slide (10–16 từ/bullet; 0–6 [ưu tiên 0–3] cho 13 Level 1 types), `speakerNotes` 80–120 từ, `marginPx: 30`, `sources` không rỗng (trừ `title` và `session_divider`).

Chi tiết phân tách theo giai đoạn nằm trong [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) và 5 file [`references/`](skills/lecture-slide-architect/references/) (đồng bộ 100% chuẩn 45 phút, `visualSpec` bắt buộc & 13 linter checks với `.edu.vn` v4.5.1).

## Quick Start cho Developer & Automation

### 1. Đóng gói 2 Release ZIP v6.0.1 cho giảng viên

```bash
npm run pack:skill
# Xuất đồng thời 2 gói ZIP v6.0.1:
#   - dist/releases/lecture-slide-architect-v6.0.1.zip                (Gemini App Skills — SKILL.md ở gốc, không kèm Python script)
#   - dist/releases/chatgpt-plugin-lecture-slide-architect-v6.0.1.zip (ChatGPT Web Plugin — plugin.json + assets/ + skills/ + scripts/build_pptx_mini.py)
```

### 2. Kiểm tra output bằng Automated GEM Linter (13 Automated Checks)

Zero-dependency Node 22 ESM với **13 automated checks** (12 core gates + #3 structured `visualSpec` / `mermaidExport`), hỗ trợ Stage 4A JSON (slim v6.0.1 `defaultStyle` hoặc batch legacy) và Stage 3 Markdown prompts, với tùy chọn `--session-minutes 45|90` (mặc định `45`):

```bash
# Kiểm tra nghiêm ngặt slim fixture 45 phút v6.0.1 (13/13 PASS, exit 0 = PASS, exit 1 = FAIL)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict --session-minutes 45

# Báo cáo máy đọc (JSON) cho CI / Coding Agents (45m mặc định hoặc 90m override)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --session-minutes 45 --strict --json
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --session-minutes 90 --strict --json
```

Xem bộ kiểm thử đầy đủ tại [`evals/README.md`](evals/README.md) và quy trình CI tại [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### 3. Cài đặt & chạy `json2slides` (TypeScript CLI)

```bash
npm ci
npm run build
```

Shell agents và CLI gọi trực tiếp `node dist/cli.js` (hoặc `npx json2slides` sau khi build / `npx tsx src/cli.ts`); MCP server chủ đích hoãn sang 2027 để giữ plugin gọn nhẹ:

```bash
# Gộp các batch Stage 4A JSON thành một deck hoàn chỉnh
node dist/cli.js merge evals/golden/batch1_he_thong_so_dem.stage4a.json \
  evals/golden/batch2_he_thong_so_dem.stage4a.json \
  -o merged.json --name "Chương 1: Hệ thống số đếm" --strict

# Kiểm tra schema + cổng chất lượng học thuật Stage 4A
node dist/cli.js validate evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict -v

# Xuất song sinh PowerPoint (.pptx bảng native + pure-TS vector SVG) + HTML trình chiếu offline 0-CDN (CSP-hardened)
node dist/cli.js convert evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --format both -o output --theme education --strict -v

# Xuất riêng từng định dạng (--format pptx | html | both)
node dist/cli.js convert deck.json --format html -o slides.html --strict
node dist/cli.js convert deck.json --format pptx -o output.pptx --skip-visuals

# Chuyển giao lỏng (loose handoff) sang hugohe3/ppt-master (không cài/gộp vào repo)
node dist/cli.js export evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --target ppt-master -o ppt-master-handoff.md --strict

# Xem danh sách theme hoặc thống kê deck
node dist/cli.js themes
node dist/cli.js info evals/golden/he_thong_so_dem_45m_v6.stage4a.json
```

> **Lưu ý runtime:** Bản Python (`src/*.py`, [`pyproject.toml`](pyproject.toml)) ở chế độ **maintenance/frozen**; mọi phát triển mới chỉ bảo trì trên bản TypeScript (`src/*.ts`) và helper sandbox ChatGPT (`scripts/build_pptx_mini.py`).

### Visual Generators (`src/visual/router.ts` & Native Rendering)

| `visual.kind` | Renderer / Generator | Output | Native Pure-TS Fallback (0 `mmdc`/Puppeteer) |
|---------------|----------------------|--------|----------------------------------------------|
| `table`, `comparison` | Native PptxGenJS `addTable` + HTML/Puppeteer | Native editable table / PNG / Offline HTML `<table>` | Native table / Pure-TS vector SVG |
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | Mermaid CLI (`mmdc`) + pure-TS vector SVG + inline HTML | SVG / Offline HTML | Pure-TS vector SVG dựng trực tiếp từ `visualSpec` |
| `circuit` | Schemdraw (Python subprocess) | SVG | Built-in SVG template |
| `list` | HTML + Puppeteer / Pure-TS vector SVG / Native cards | PNG / SVG / Offline HTML | Pure-TS vector SVG dựng trực tiếp từ `visualSpec` |
| `image` | ImageGenerator | SVG | Built-in vector SVG |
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

const result = await convert('input.json', 'output', {
  theme: 'education',
  format: 'both', // 'pptx' | 'html' | 'both'
  strict: true,
  verbose: true,
});

const pipeline = new Pipeline({
  theme: 'engineering',
  format: 'both',
  skipVisuals: false,
  cacheDir: './cache',
});
await pipeline.run('input.json', 'output');
```

## Cấu trúc thư mục

```text
GEM_OUTLINE_JSON/
├── .github/workflows/ci.yml          # GitHub Actions CI (Node 22 TS/skill/eval + Python 3.12 pytest/ruff)
├── skills/lecture-slide-architect/   # Canonical v6.0.1 Agent Skill (SKILL.md + 5 references/ + assets/slide-schema.json + scripts/build_pptx_mini.py)
├── plugin.json                       # Portable Skills-Only Plugin manifest (agent-plugins.org 1.0, OpenAI "Education & Research")
├── .agents/plugins/marketplace.json  # Codex CLI / ChatGPT Desktop plugin marketplace manifest
├── .claude-plugin/plugin.json        # Claude Code plugin manifest
├── assets/                           # Plugin branding assets (icon.png, logo.png) cho ChatGPT Web Plugin ZIP
├── docs/
│   ├── README.md                     # Mục lục tài liệu (SSOT, Guides, Architecture, Legacy)
│   └── guides/                       # 3 hướng dẫn tiếng Việt 1 trang cho giảng viên & Power Users (≤ 100 dòng)
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ # Compatibility track v4.5.1 cho Gemini Workspace Education (.edu.vn) đến ≥ 01/06/2027
├── src/                              # TypeScript json2slides CLI & library (builder, html-builder, pure-TS vector SVG, ppt-master-exporter; Python *.py frozen)
├── tests/                            # Vitest & pytest suites
├── scripts/
│   ├── pack-skill.mjs                # Validator + deterministic packager (xuất 2 ZIP v6.0.1: Gemini + ChatGPT Plugin)
│   ├── lint-gem-output.mjs           # Automated GEM Output Linter (13 automated checks, slim defaultStyle, --session-minutes 45|90)
│   └── html_to_png.js                # Helper script
├── evals/
│   ├── README.md                     # Hướng dẫn chạy eval (13 checks lint, merge, validate, convert --format both, export --target ppt-master)
│   └── golden/                       # 4 valid fixtures (gồm slim v6.0.1 45m) + 1 negative test fixture
└── plans/                            # Historical plans & brainstorm reports
```

## Tài liệu

- [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md) — Gemini App Skills (`@gmail.com`, Fast Track 45p, 2 lối ra 0-CLI)
- [`docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) — ChatGPT Plugins (`build_pptx_mini.py` Code Interpreter, strict SHA-256 CSP, ChatGPT Slides) & Projects Free
- [`docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) — `.edu.vn` (v4.5.1 + mẹo Canvas) & Coding Agents (`--format both`, `export --target ppt-master`)
- [`docs/README.md`](docs/README.md) — Mục lục tài liệu đầy đủ (SSOT, kiến trúc & tài liệu legacy)
- [`evals/README.md`](evals/README.md) — Bộ kiểm thử chuẩn Golden Eval Set (13 automated checks)

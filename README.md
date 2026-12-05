# GEM_OUTLINE_JSON (v5.1.1)

Hệ thống tạo bài giảng trình chiếu đại học theo chuẩn học thuật (**Coverage-first**, **Visual-first**, **Session-based — chuẩn 1 buổi = 1 tiết = 45 phút**), đóng gói chuẩn **Agent Skills** ([`skills/lecture-slide-architect/`](skills/lecture-slide-architect/SKILL.md)) + **Portable Skills-Only Plugin** cho đa nền tảng, đi kèm công cụ **TypeScript CLI `json2slides`** xuất PowerPoint (`.pptx`).

## Chọn nhanh theo tài khoản của bạn

| Tài khoản / Công cụ | Mốc nền tảng (12/2026) | Lộ trình khuyến nghị | Hướng dẫn (< 2 phút) |
|---------------------|------------------------|----------------------|----------------------|
| **Gemini cá nhân (`@gmail.com`, 18+)** | Personal Gems chỉ đọc từ **17/11/2026**, xóa **16–17/12/2026** | Upload `lecture-slide-architect-v5.1.1.zip` vào **Gemini App Skills** (`Customize → Skills`) | [01-GEMINI-APP-SKILLS.md](docs/guides/01-GEMINI-APP-SKILLS.md) |
| **ChatGPT Web (Plus / Pro / Edu / Business)** | Custom GPTs ngừng **11/12/2026** | Upload **`chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`** (Admin / Developer Portal) hoặc tạo Personal Plugin bằng **`@plugin-creator`** | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **ChatGPT Web (Free / không bật Plugin)** | Custom GPTs ngừng **11/12/2026** | **ChatGPT Projects**: dán `SKILL.md` + upload 4 file `references/` (gọn trong giới hạn 5 file bản Free) | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **Gemini Workspace Education (`.edu.vn`)** | Gems hoạt động đến **≥ 01/06/2027** (chưa bật App Skills) | Giữ nguyên nhánh tương thích **v4.4.1** (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`, 4 file Knowledge) | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |
| **Coding Agents** (Claude Code, Codex CLI/Desktop, Antigravity, Gemini CLI, Cursor) | Sẵn sàng ngay | Cài **Portable Skills-Only Plugin** từ `xuan2261/GEM_OUTLINE_JSON` + chạy linter **12 gates** / CLI tự động end-to-end | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |

> **2 gói ZIP v5.1.1 cho giảng viên (0-code)** tại thư mục Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/` (hoặc build bằng `npm run pack:skill`):
> - **`lecture-slide-architect-v5.1.1.zip`** → dành cho **Gemini App Skills** (`SKILL.md` ở gốc ZIP).
> - **`chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal** (`plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/` ở gốc ZIP; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars).

## Single Source of Truth (SSOT)

| Thành phần | Đường dẫn chuẩn | Trạng thái |
|------------|-----------------|------------|
| **Canonical Agent Skill (v5.1.1)** | [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) (`references/01..04b` + `assets/slide-schema.json`) | Canonical (Progressive Disclosure) |
| **Portable Skills-Only Plugin** | [`plugin.json`](plugin.json) (`agent-plugins.org` 1.0, OpenAI `"Education & Research"`), [`.agents/plugins/marketplace.json`](.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json), [`assets/icon.png`](assets/icon.png), [`assets/logo.png`](assets/logo.png) | Canonical (MCP hoãn sang 2027) |
| **Dual-ZIP Release Packager** | [`scripts/pack-skill.mjs`](scripts/pack-skill.mjs) (`npm run pack:skill`) | Xuất đồng thời 2 gói ZIP v5.1.1 (Gemini + ChatGPT Plugin) |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md), [`02`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn 1 trang (< 2 phút) |
| **Gem Package (v4.4.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Compatibility track cho `.edu.vn` đến 06/2027 |
| **`json2slides` Runtime (TS)** | [`src/cli.ts`](src/cli.ts), [`src/index.ts`](src/index.ts) | Canonical runtime (Node ≥ 22.12) |
| **GEM Output Linter** | [`scripts/lint-gem-output.mjs`](scripts/lint-gem-output.mjs) | Automated QA (**12 quality gates**, Node 22 ESM, zero-dep, `--session-minutes 45\|90`) |
| **Golden Eval Set** | [`evals/README.md`](evals/README.md) (`evals/golden/`) | 3 valid + 1 negative fixture |
| **Docs Index** | [`docs/README.md`](docs/README.md) | Guides, architecture & legacy routing |
| **Python Implementation** | [`pyproject.toml`](pyproject.toml), `src/*.py` | Maintenance / frozen |

## Pipeline & Quy chuẩn học thuật (v5.1.1)

```text
Tài liệu nguồn (PDF/DOCX/MD)
  → STAGE 1   (Content Map, KU List, Glossary Draft, Coverage Matrix, FinalN)
  → STAGE 1.1 (Optional: Visual Inventory + Criticality)
  → STAGE 2A  (Skeleton Outline + Coverage Gate: Pending KU = 0)
  → STAGE 2B  (Full Content Detail 18 fields + 80–120w Oral Speaker Notes)
  → STAGE 3 / 3.5 (Optional: Markdown Spec / EDU_DS_V1_MINI prose cho Google Slides AI)
  → STAGE 4A  (Universal JSON theo batch 3–5 slides) ──► lint (12 gates) → json2slides merge/validate/convert → .pptx
  → STAGE 4B  (Banana-ready JSON per slide)          ──► Nano Banana / Google Slides
```

- **Coverage Gate:** `Pending KU = 0` bắt buộc trước khi xuất nội dung chi tiết hoặc JSON.
- **Session Standard (Mặc định 45 phút):** **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`); Buổi 2+ có **2 slides** Check-Previous theo đúng thứ tự `1` `check_previous_essay` **trước** (4–5p) → `1` `check_previous_mcq` **sau** (2–3p), `1` `purpose` (2–3p), `8–11` Core (`30p`), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)*
- **Slide Types (25 chuẩn):** `title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `exercise`, `quiz`, `recap`, `conclusion_guidance`, `summary`, `references`, `appendix`.
- **Visual-First:** 11 `visual.kind` chuẩn (`diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text`); tối thiểu **≥40%** visual học thuật cho deck ≥5 slides; mọi `visual` bắt buộc có `altText`.
- **Density & Safe Zone:** 4–6 bullets/slide (10–16 từ/bullet; ≤3 cho Level 1), `speakerNotes` 80–120 từ, `marginPx: 30`, `sources` không rỗng (trừ `title` và `session_divider`).

Chi tiết phân tách theo giai đoạn nằm trong [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) và 5 file [`references/`](skills/lecture-slide-architect/references/) (đồng bộ 100% chuẩn 45 phút & schema với v4.4.1).

## Quick Start cho Developer & Automation

### 1. Đóng gói 2 Release ZIP v5.1.1 cho giảng viên

```bash
npm run pack:skill
# Xuất đồng thời 2 gói ZIP v5.1.1:
#   - dist/releases/lecture-slide-architect-v5.1.1.zip                (Gemini App Skills — SKILL.md ở gốc)
#   - dist/releases/chatgpt-plugin-lecture-slide-architect-v5.1.1.zip (ChatGPT Web Plugin — plugin.json + assets/ + skills/ ở gốc)
```

### 2. Kiểm tra output bằng Automated GEM Linter (12 Quality Gates)

Zero-dependency Node 22 ESM với **12 quality gates**, hỗ trợ Stage 4A JSON (batch hoặc full deck) và Stage 3 Markdown prompts, với tùy chọn `--session-minutes 45|90` (mặc định `45`):

```bash
# Kiểm tra nghiêm ngặt theo chuẩn buổi 45 phút (exit 0 = PASS, exit 1 = FAIL)
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict

# Chỉ định rõ chế độ buổi học (45 hoặc 90 phút) + báo cáo máy đọc (JSON) cho CI / Coding Agents
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --session-minutes 45 --strict --json
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --session-minutes 90 --strict --json
```

Xem bộ kiểm thử đầy đủ tại [`evals/README.md`](evals/README.md).

### 3. Cài đặt & chạy `json2slides` (TypeScript CLI)

```bash
npm ci
npm run build
```

Shell agents và CLI gọi trực tiếp `node dist/cli.js` (hoặc `npx json2slides` sau khi build / `npx tsx src/cli.ts`); MCP server chủ đích hoãn sang 2027 để giữ plugin gọn nhẹ, không cần tiến trình nền:

```bash
# Gộp các batch Stage 4A JSON thành một deck hoàn chỉnh
node dist/cli.js merge evals/golden/batch1_he_thong_so_dem.stage4a.json \
  evals/golden/batch2_he_thong_so_dem.stage4a.json \
  -o merged.json --name "Chương 1: Hệ thống số đếm" --strict

# Kiểm tra schema + cổng chất lượng học thuật Stage 4A
node dist/cli.js validate merged.json --strict -v

# Chuyển đổi JSON sang PowerPoint (.pptx)
node dist/cli.js convert merged.json -o output.pptx --theme education --strict -v
node dist/cli.js convert merged.json -o output.pptx --skip-visuals
node dist/cli.js convert merged.json -o output.pptx --cache ./visual-cache --lenient

# Xem danh sách theme hoặc thống kê deck
node dist/cli.js themes
node dist/cli.js info merged.json
```

> **Lưu ý runtime:** Bản Python (`src/*.py`, [`pyproject.toml`](pyproject.toml)) ở chế độ **maintenance/frozen**; mọi phát triển mới chỉ bảo trì trên bản TypeScript (`src/*.ts`).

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
├── skills/lecture-slide-architect/   # Canonical v5.1.1 Agent Skill (SKILL.md + 5 references/ + assets/slide-schema.json)
├── plugin.json                       # Portable Skills-Only Plugin manifest (agent-plugins.org 1.0, OpenAI "Education & Research")
├── .agents/plugins/marketplace.json  # Codex CLI / ChatGPT Desktop plugin marketplace manifest
├── .claude-plugin/plugin.json        # Claude Code plugin manifest
├── assets/                           # Plugin branding assets (icon.png, logo.png) cho ChatGPT Web Plugin ZIP
├── docs/
│   ├── README.md                     # Mục lục tài liệu (SSOT, Guides, Architecture, Legacy)
│   └── guides/                       # 3 hướng dẫn tiếng Việt 1 trang cho giảng viên & Power Users
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ # Compatibility track v4.4.1 cho Gemini Workspace Education (.edu.vn) đến 06/2027
├── src/                              # TypeScript json2slides CLI & library (Python *.py frozen)
├── tests/                            # Vitest & pytest suites
├── scripts/
│   ├── pack-skill.mjs                # Validator + deterministic packager (xuất 2 ZIP v5.1.1: Gemini + ChatGPT Plugin)
│   ├── lint-gem-output.mjs           # Automated GEM Output Linter (12 quality gates, Stage 3 MD & Stage 4A JSON, --session-minutes 45|90)
│   └── html_to_png.js                # Helper script
├── evals/
│   ├── README.md                     # Hướng dẫn chạy eval (12 gates lint, merge, validate, convert)
│   └── golden/                       # 3 valid fixtures + 1 negative test fixture
└── plans/                            # Historical plans & brainstorm reports
```

## Tài liệu

- [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md) — Cài đặt Gemini App Skills (`@gmail.com`)
- [`docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) — Cài đặt ChatGPT Plugins & Projects
- [`docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) — Lộ trình `.edu.vn` (v4.4.1) & Coding Agents
- [`docs/README.md`](docs/README.md) — Mục lục tài liệu đầy đủ (SSOT, kiến trúc & tài liệu legacy)
- [`evals/README.md`](evals/README.md) — Bộ kiểm thử chuẩn Golden Eval Set (12 quality gates)

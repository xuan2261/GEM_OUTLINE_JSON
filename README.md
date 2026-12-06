# GEM_OUTLINE_JSON (v6.1.1)

Hệ thống thiết kế bài giảng trình chiếu đại học theo chuẩn học thuật (**Coverage-first**, **Visual-first**, **5 Luật Anti-Slop**, **Session-based — chuẩn 1 buổi = 1 tiết = 45 phút**, **Full Stage từng bước hoặc Fast Track 45p**), đóng gói chuẩn **Agent Skills** ([`skills/lecture-slide-architect/`](skills/lecture-slide-architect/SKILL.md)) + **Portable Skills-Only Plugin** cho đa nền tảng, hỗ trợ **Multi-Plugin Composition** (bàn giao **Design-Ready Deck Brief** sang `$slide-design-pro`, `ppt-master`, Gemini Canvas, Claude) song song với **TypeScript CLI `json2slides`** xuất song sinh PowerPoint (`.pptx`) + trình chiếu **HTML offline 0-CDN** khóa SHA-256 CSP.

## Chọn nhanh theo tài khoản của bạn

| Tài khoản / Công cụ | Mốc nền tảng (12/2026) | Lộ trình khuyến nghị (v6.1.1) | Hướng dẫn (< 2 phút) |
|---------------------|------------------------|-------------------------------|----------------------|
| **Gemini cá nhân (`@gmail.com`, 18+)** | Personal Gems chỉ đọc từ **17/11/2026**, xóa **16–17/12/2026** | Upload `lecture-slide-architect-v6.1.1.zip` vào **Gemini App Skills** → **2 bước Skill → Canvas** (Design-Ready Deck Brief → 1-click Google Slides/PDF/`.pptx`) hoặc **1 bước HTML Offline 0-CDN** | [01-GEMINI-APP-SKILLS.md](docs/guides/01-GEMINI-APP-SKILLS.md) |
| **ChatGPT Web (Plus / Pro / Edu / Business)** | Custom GPTs ngừng **11/12/2026** | Cài **`chatgpt-plugin-lecture-slide-architect-v6.1.1.zip`** *(Skills-only `Read` — KHÔNG tự mount `.py` vào `/mnt/data/`)* → **(a)** chạy Full Stage + bàn giao **Design-Ready Deck Brief** sang `$slide-design-pro` / ChatGPT Slides, HOẶC **(b)** upload kèm `build_pptx_mini.py` / tải `deck.json` chạy cục bộ `json2slides` | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **ChatGPT Web (Free / không bật Plugin)** | Custom GPTs ngừng **11/12/2026** | **ChatGPT Projects**: dán `SKILL.md` (`<= 7.500` ký tự) + upload `01`, `02`, `03`, `04a` + **`build_pptx_mini.py`** (`/mnt/data/build_pptx_mini.py`, vừa khít giới hạn 5 file bản Free) để Code Interpreter xuất thẳng `deck.pptx` + `slides.html` | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **Gemini Workspace Education (`.edu.vn`)** | Gems hoạt động đến **≥ 01/06/2027** (chưa bật App Skills) | Dùng nhánh tương thích **v4.5.1** (`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`, 4 file Knowledge) + mẹo **2 bước Gem → Canvas** | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |
| **Coding Agents** (Claude Code, Codex CLI/Desktop, Antigravity, Gemini CLI, Cursor) | Sẵn sàng ngay | Cài **Portable Skills-Only Plugin** từ `xuan2261/GEM_OUTLINE_JSON` → lint **16 checks** → `json2slides convert --format both` & `export --target ppt-master` | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |

> **2 gói ZIP v6.1.1 cho giảng viên (0-code)** tại thư mục công khai [Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO) (hoặc build bằng `npm run pack:skill`):
> - **`lecture-slide-architect-v6.1.1.zip`** → dành cho **Gemini App Skills** (`SKILL.md` + 5 `references/` + `assets/slide-schema.json` ở gốc ZIP; không kèm script Python).
> - **`chatgpt-plugin-lecture-slide-architect-v6.1.1.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal** (`plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/`; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, 3 `defaultPrompt` ≤ 128 chars). *(Lưu ý: Skills-only Plugin chỉ cấp quyền `Read`; muốn Code Interpreter chạy `build_pptx_mini.py`, hãy upload tệp rời đó vào Project/chat — xem [Hướng dẫn 02](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md).)*

## Single Source of Truth (SSOT)

| Thành phần | Đường dẫn chuẩn | Trạng thái |
|------------|-----------------|------------|
| **Canonical Agent Skill (v6.1.1)** | [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) (`references/01..04b`, `assets/slide-schema.json`, `scripts/build_pptx_mini.py`) | Canonical (`<= 7.500` chars, Full Stage + 5 Anti-Slop Rules + Multi-Plugin Handoff + Honest Runtime Rule) |
| **Portable Skills-Only Plugin** | [`plugin.json`](plugin.json) (`agent-plugins.org` 1.0, OpenAI `"Education & Research"`), [`.agents/plugins/marketplace.json`](.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json), [`assets/icon.png`](assets/icon.png), [`assets/logo.png`](assets/logo.png) | Canonical (MCP hoãn sang 2027) |
| **Dual-ZIP Release Packager** | [`scripts/pack-skill.mjs`](scripts/pack-skill.mjs) (`npm run pack:skill`) | Xuất đồng thời 2 gói ZIP v6.1.1 (Gemini + ChatGPT Plugin) & kiểm định limit OpenAI |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md), [`02`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn 1 trang (< 2 phút, ≤ 100 dòng) |
| **Gem Package (v4.5.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Compatibility track cho `.edu.vn` đến ≥ 01/06/2027 |
| **`json2slides` Runtime (TS)** | [`src/cli.ts`](src/cli.ts), [`src/index.ts`](src/index.ts), [`src/slides/html-builder.ts`](src/slides/html-builder.ts), [`src/slides/ppt-master-exporter.ts`](src/slides/ppt-master-exporter.ts) | Canonical runtime (Node ≥ 22.12): `.pptx` + offline `.html` (SHA-256 CSP) + `export --target ppt-master` |
| **GEM Output Linter** | [`scripts/lint-gem-output.mjs`](scripts/lint-gem-output.mjs) | Automated QA (**16 automated checks** = 13 cổng cấu trúc + 3 cổng Anti-Slop v6.1.1, Node 22 ESM, `--session-minutes 45\|90`) |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Tự động chạy Node 22 (`typecheck`, `build`, `vitest`, `pack-skill --check-only`, golden 16-check lint) & Python 3.12 (`pytest`, `ruff`) |
| **Golden Eval Set** | [`evals/README.md`](evals/README.md) (`evals/golden/`) | 4 valid fixtures + 1 negative fixture |
| **Docs Index** | [`docs/README.md`](docs/README.md) | Guides, architecture & legacy routing |
| **Python Implementation** | [`pyproject.toml`](pyproject.toml), `src/*.py` | Maintenance / frozen |

## Pipeline, 5 Luật Anti-Slop & Multi-Plugin Composition (v6.1.1)

```text
Tài liệu nguồn (PDF/DOCX/MD)
  ├─► FULL STAGED PIPELINE (Khuyên dùng — HARD STOP chờ duyệt cuối mỗi Stage khi gọi `full stage`):
  │     STAGE 1 (5 phần + Auto-Sizing) ─⛔─► STAGE 2A (Skeleton + Pending KU = 0) ─⛔─► STAGE 2B (Callouts, Blueprints, Oral Notes)
  │     ├─► External Slide Designer Handoff: Design-Ready Deck Brief (`04b`, <=15 slides/Brief) ─► $slide-design-pro | ppt-master | Gemini Canvas | ChatGPT Slides | Claude pptx
  │     ├─► STAGE 4A (Universal JSON `defaultStyle` + 16 checks):
  │     │     ├── Coding Agents / CLI:  lint (16 checks) → json2slides convert --format pptx|html|both
  │     │     ├── Loose Handoff:        json2slides export --target ppt-master
  │     │     └── Code Interpreter:     kiểm tra `os.path.exists("build_pptx_mini.py")` — CHỈ chạy khi có trên disk (Project/upload/local), TUYỆT ĐỐI KHÔNG tự viết script ad-hoc khi vắng mặt!
  │     └─► Legacy Compat: STAGE 3 / 3.5 (`EDU_DS_V1_MINI`) hoặc STAGE 4B (Banana JSON)
  └─► FAST TRACK 45p (Tùy chọn cho 1 buổi ≤ 15 slides — vẫn giữ đủ 5 Luật Anti-Slop & Callout boxes!)
```

- **5 Luật Anti-Slop (v6.1.1 — Chống slide rỗng ruột & đơn điệu):**
  1. **Anti-Monotony Layout Rotation:** Xoay vòng `>= 4` layout archetypes (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`), tối đa `2` slide liên tiếp cùng bố cục; **cấm** lặp tiêu đề phụ `"KIẾN THỨC TRỌNG TÂM"`.
  2. **Zero AI Meta-Talk trên mặt slide (#15):** **CẤM** `"theo giáo án"`, `"nêu trong giáo án"`, `"trình bày trong giáo án"`, `"tái dựng theo hình nguồn"`, `"không phải giới hạn chung"` trên `title`/`subtitle`/`bullets`/`caption` — chỉ đặt lưu ý phạm vi trong `speakerNotes`.
  3. **Right-Sized Bullets:** Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) HOẶC bất kỳ canonical core slide nào mang academic `visual.kind` (`diagram`, `flowchart`, `circuit`, `chart`, `timeline`, `tree`, `table`, `comparison`, `process`, `equation`) dùng **`2–4` bullets** *(lint `2–5`)* để chấm dứt nhồi bullet độn; **`3–5` bullets** *(lint `3–6`)* trên Core/Closing thiên chữ; `0–6` (`0–3` pref.) trên 13 `LEVEL_1_TYPES`.
  4. **Mandatory Pedagogical Depth (#14 & #16):** Root `defaultStyle` tiết kiệm token schema — **KHÔNG BAO GIỜ** cắt bỏ callout/caption! Bắt buộc `>= 25%` Core/Closing (min `2` trên full deck `>= 6`) có `definitionBox`/`rememberBox`; `>= 50%` visual có `caption` thực chất; `visual.renderDescription` PHẢI khác biệt `description` và `altText`.
  5. **Projector-Safe Contrast + 3 Semantic Accents:** Tương phản khung/viền **`>= 3:1`** (cấm thẻ trắng nhợt mờ viền) + 3 màu nhấn ngữ nghĩa: **Signal Amber `#D97706`** (highlight/callout `GHI NHỚ`), **Feedback Teal `#0F766E`** (tích cực/hồi tiếp/callout `ĐỊNH NGHĨA CHUẨN`), **Alert Crimson `#DC2626`** (cảnh báo/lỗi thường gặp).
- **Coverage Gate & Session Standard (Mặc định 45 phút):** `Pending KU = 0` bắt buộc; **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`); Buổi 2+ có `1` `check_previous_essay` **trước** (4–5p) → `1` `check_previous_mcq` **sau** (2–3p), `1` `purpose` (2–3p), `6–11` Core (`28–32p`), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)*
- **Slide Types (25 chuẩn) & Visual-First (11 `visual.kind`):** 25 canonical types (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `exercise`, `quiz`, `recap`, `conclusion_guidance`, `summary`, `references`, `appendix`); `>= 40%` visual học thuật (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`); `speakerNotes` `80–120` từ, `marginPx: 30`, `sources` không rỗng (trừ `title`, `session_divider`).

Chi tiết phân tách theo giai đoạn nằm trong [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) và 5 file [`references/`](skills/lecture-slide-architect/references/).

## Quick Start cho Developer & Automation

### 1. Đóng gói 2 Release ZIP v6.1.1 cho giảng viên

```bash
npm run pack:skill
# Xuất đồng thời 2 gói ZIP v6.1.1:
#   - dist/releases/lecture-slide-architect-v6.1.1.zip                (Gemini App Skills — SKILL.md ở gốc, không kèm Python script)
#   - dist/releases/chatgpt-plugin-lecture-slide-architect-v6.1.1.zip (ChatGPT Web Plugin — plugin.json + assets/ + skills/)
```

### 2. Kiểm tra output bằng Automated GEM Linter (16 Automated Checks)

Zero-dependency Node 22 ESM với **16 automated checks** (13 cổng cấu trúc cốt lõi + 3 cổng chất lượng Anti-Slop v6.1.1: `#14 Anti-CopyPaste Visual`, `#15 Anti-Meta-Filler`, `#16 Pedagogical & Layout Richness`), hỗ trợ Stage 4A JSON và Stage 3 Markdown prompts (`14/16` checks), với tùy chọn `--session-minutes 45|90` (mặc định `45`):

```bash
# Kiểm tra nghiêm ngặt slim fixture 45 phút (16/16 PASS, exit 0 = PASS, exit 1 = FAIL)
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

# Xuất song sinh PowerPoint (.pptx bảng native + xoay vòng >=4 bố cục) + HTML trình chiếu offline 0-CDN (SHA-256 CSP)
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

> **Lưu ý runtime:** Bản Python (`src/*.py`, [`pyproject.toml`](pyproject.toml)) ở chế độ **maintenance/frozen**; mọi phát triển mới chỉ bảo trì trên bản TypeScript (`src/*.ts`) và helper sandbox (`scripts/build_pptx_mini.py`, chạy khi script có mặt trên disk).

### Visual Generators (`src/visual/router.ts` & Native Rendering)

| `visual.kind` | Renderer / Generator | Output | Native Pure-TS Fallback (0 `mmdc`/Puppeteer) |
|---------------|----------------------|--------|----------------------------------------------|
| `table`, `comparison` | Native PptxGenJS `addTable` + HTML/Puppeteer | Native editable table / PNG / Offline HTML `<table>` | Native table / Pure-TS vector SVG |
| `diagram`, `flowchart`, `process`, `timeline`, `tree` | Mermaid CLI (`mmdc`) + pure-TS vector SVG + inline HTML | Rasterized PNG (PPTX) / Inline SVG (HTML) | Pure-TS vector SVG dựng trực tiếp từ `visualSpec` |
| `circuit` | Schemdraw (Python subprocess) | Rasterized PNG / SVG | Built-in SVG template |
| `list` | Native PowerPoint bullets/cards + Offline HTML | Native editable text / Offline HTML | Native text/cards |
| `image` | ImageGenerator | PNG / SVG | Built-in vector SVG |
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

*(Kết hợp 3 màu nhấn ngữ nghĩa chuẩn máy chiếu: Signal Amber `#D97706`, Feedback Teal `#0F766E`, Alert Crimson `#DC2626`.)*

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
├── skills/lecture-slide-architect/   # Canonical v6.1.1 Agent Skill (SKILL.md <= 7.5k chars + 5 references/ + assets/slide-schema.json + scripts/build_pptx_mini.py)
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
│   ├── pack-skill.mjs                # Validator + deterministic packager (xuất 2 ZIP v6.1.1: Gemini + ChatGPT Plugin)
│   ├── lint-gem-output.mjs           # Automated GEM Output Linter (16 automated checks, slim defaultStyle, --session-minutes 45|90)
│   └── html_to_png.js                # Helper script
├── evals/
│   ├── README.md                     # Hướng dẫn chạy eval (16 checks lint, merge, validate, convert --format both, export --target ppt-master)
│   └── golden/                       # 4 valid fixtures + 1 negative test fixture
└── plans/                            # Historical plans & brainstorm reports
```

## Tài liệu

- [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md) — Gemini App Skills (`@gmail.com`, Full Stage / Fast Track 45p, 2 lối ra 0-CLI)
- [`docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) — ChatGPT Plugins (Honest Runtime Rule, Multi-Plugin Handoff) & Projects Free (`build_pptx_mini.py`)
- [`docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) — `.edu.vn` (v4.5.1 + mẹo Canvas) & Coding Agents (16 checks, `--format both`, `export --target ppt-master`)
- [`docs/README.md`](docs/README.md) — Mục lục tài liệu đầy đủ (SSOT, kiến trúc & tài liệu legacy)
- [`evals/README.md`](evals/README.md) — Bộ kiểm thử chuẩn Golden Eval Set (16 automated checks)

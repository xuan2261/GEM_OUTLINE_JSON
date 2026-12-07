# GEM_OUTLINE_JSON (v6.3.0)

Hệ thống thiết kế bài giảng trình chiếu đại học theo chuẩn học thuật (**Coverage-first**, **Visual-first**, **Teaching Moves**, **5 Luật Anti-Slop**, **22 cổng kiểm định**, **Session-based — chuẩn 1 buổi = 1 tiết = 45 phút**, **Full Stage từng bước hoặc Fast Track 45p**), đóng gói chuẩn **Agent Skills** ([`skills/lecture-slide-architect/`](skills/lecture-slide-architect/SKILL.md)) + **Portable Skills-Only Plugin** cho đa nền tảng, hỗ trợ **Multi-Plugin Composition** (bàn giao 4-marker `content.md` sang [**`xuan2261/interactive-slides`**](https://github.com/xuan2261/interactive-slides) cho slide HTML5 Reveal.js 5.2 + KaTeX + widget tương tác, hoặc **Design-Ready Deck Brief** sang `$slide-design-pro`, `ppt-master`, Gemini Canvas, Claude) song song với **TypeScript CLI `json2slides`** xuất song sinh PowerPoint (`.pptx`) + HTML5 (`interactive-slides` ưu tiên, fallback zero-CDN khóa SHA-256 CSP).

## Chọn nhanh theo tài khoản của bạn

| Tài khoản / Công cụ | Mốc nền tảng (12/2026) | Lộ trình khuyến nghị | Hướng dẫn (< 2 phút) |
|---------------------|------------------------|----------------------|----------------------|
| **Gemini cá nhân (`@gmail.com`, 18+)** | Personal Gems chỉ đọc từ **17/11/2026**, xóa **16–17/12/2026** | Upload `lecture-slide-architect-v6.3.0.zip` vào **Gemini App Skills** → **2 bước Skill → Canvas** hoặc **HTML5 `/interactive-slides` (`merge.html` 4-marker + 1 bước Zero-CDN fallback)** | [01-GEMINI-APP-SKILLS.md](docs/guides/01-GEMINI-APP-SKILLS.md) |
| **ChatGPT Web (Plus / Pro / Edu / Business)** | Custom GPTs ngừng **11/12/2026** | Cài **`chatgpt-plugin-lecture-slide-architect-v6.3.0.zip`** *(Skills-only `Read` — KHÔNG tự mount `.py`; `.py` có sẵn trong ZIP)* → **(a)** upload `build_pptx_mini.py` chạy `--lint-only --strict` + build `.pptx`+`.html`+`content.md`, **(b)** dựng `deck.pptx` theo hợp đồng & gọi **`$interactive-slides`** cho HTML, hoặc **(c)** xuất **Design-Ready Deck Brief** | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **ChatGPT Web (Free / không bật Plugin)** | Custom GPTs ngừng **11/12/2026** | **ChatGPT Projects (tự chứa 100%, không cần `04b`)**: dán `SKILL.md` (`<= 7.500` ký tự) vào Instructions + upload đúng 5 tệp từ `ChatGPT-Project-Files/` (`01`, `02`, `03`, `04a`, `build_pptx_mini.py`) để `--lint-only --strict` & xuất thẳng `deck.pptx` + `slides.html` + `content.md` | [02-CHATGPT-PROJECTS-AND-PLUGINS.md](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) |
| **Gemini Workspace Education (`.edu.vn`)** | Gems hoạt động đến **≥ 01/06/2027** (chưa bật App Skills) | Dùng nhánh tương thích **v4.5.1** qua thư mục công khai Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/` (4 file Knowledge) + mẹo **2 bước Gem → Canvas** | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |
| **Coding Agents** (Claude Code, Codex CLI/Desktop, Antigravity, Gemini CLI, Cursor) | Sẵn sàng ngay | Cài **Portable Skills-Only Plugin** `xuan2261/GEM_OUTLINE_JSON` (+ tùy chọn `xuan2261/interactive-slides`) → lint **22 gates** → `json2slides convert --format both --html-engine auto` & `export --target interactive-slides\|ppt-master` | [03-GEMINI-EDU-AND-POWER-USERS.md](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) |

> **Gói phát hành cho giảng viên (0-code)** tại thư mục công khai [Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO) (hoặc build bằng `npm run pack:skill`):
> - **`lecture-slide-architect-v6.3.0.zip`** → dành cho **Gemini App Skills** (`SKILL.md` + 5 `references/` + `assets/slide-schema.json` ở gốc ZIP; không kèm script Python).
> - **`chatgpt-plugin-lecture-slide-architect-v6.3.0.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal** (`plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/`; OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, 3 `defaultPrompt` ≤ 128 chars; kèm `scripts/build_pptx_mini.py` để upload thủ công vào chat khi cần).
> - **`ChatGPT-Project-Files/`** → bộ **tự chứa 6 tệp khớp byte với nguồn** (`SKILL.md`, `01..04a`, `build_pptx_mini.py`) cho **ChatGPT Projects** (vừa khít trần 5 file upload bản Free).

## Single Source of Truth (SSOT)

| Thành phần | Đường dẫn chuẩn | Trạng thái |
|------------|-----------------|------------|
| **Canonical Agent Skill** | [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) (`references/01..04b`, `assets/slide-schema.json`, `scripts/build_pptx_mini.py`) | Canonical (`<= 7.500` chars, Teaching Moves, 5 Anti-Slop Rules, `slides[].layout`, `visual.svg`/`imageFile`, `$interactive-slides`, `--lint-only`, QA trung thực & Honest Runtime Contract) |
| **Portable Skills-Only Plugin** | [`plugin.json`](plugin.json) (`agent-plugins.org` 1.0, OpenAI `"Education & Research"`), [`.agents/plugins/marketplace.json`](.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json), [`assets/icon.png`](assets/icon.png), [`assets/logo.png`](assets/logo.png) | Canonical (MCP hoãn sang 2027) |
| **Deterministic Release Packager** | [`scripts/pack-skill.mjs`](scripts/pack-skill.mjs) (`npm run pack:skill`) | Xuất đồng thời 2 gói ZIP (Gemini + ChatGPT Plugin) + thư mục `dist/releases/ChatGPT-Project-Files/` (6 file) & kiểm định limit OpenAI |
| **Hướng dẫn Giảng viên (VI)** | [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md), [`02`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md), [`03`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) | 3 hướng dẫn 1 trang (< 2 phút, ≤ 100 dòng) |
| **Gem Package (v4.5.1)** | [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md) | Compatibility track cho `.edu.vn` đến ≥ 01/06/2027 (mirror công khai tại Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/`) |
| **`json2slides` Runtime (TS)** | [`src/cli.ts`](src/cli.ts), [`src/index.ts`](src/index.ts), [`src/slides/interactive-slides-exporter.ts`](src/slides/interactive-slides-exporter.ts), [`src/slides/html-builder.ts`](src/slides/html-builder.ts), [`src/slides/ppt-master-exporter.ts`](src/slides/ppt-master-exporter.ts) | Canonical runtime (Node ≥ 22.12): `.pptx` + `interactive-slides` Reveal.js 5.2 / zero-CDN `.html` fallback + `export --target interactive-slides\|ppt-master` |
| **GEM Output Linter** | [`scripts/lint-gem-output.mjs`](scripts/lint-gem-output.mjs) | Automated QA (**22 quality gates** = 13 cổng cấu trúc + 3 Anti-Slop + `layout`, `visual.svg`, `imageFile`, `technicalFigure`, `notesPace`, `teachingMoves`; mirrored bởi `build_pptx_mini.py --lint-only`) |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Tự động chạy Node 22 (`typecheck`, `build`, `vitest`, `pack-skill --check-only`, golden 22-gate lint) & Python 3.12 (`pytest`, `ruff`) |
| **Golden Eval Set** | [`evals/README.md`](evals/README.md) (`evals/golden/`) | 4 valid fixtures + 1 negative fixture |
| **Docs Index** | [`docs/README.md`](docs/README.md) | Guides, architecture & legacy routing |
| **Python Implementation** | [`pyproject.toml`](pyproject.toml), `src/*.py` | Maintenance / frozen |

## Pipeline, Teaching Moves, 5 Luật Anti-Slop & Multi-Plugin Composition

```text
Tài liệu nguồn (PDF/DOCX/MD)
  ├─► FULL STAGED PIPELINE (Khuyên dùng — HARD STOP chờ duyệt cuối mỗi Stage khi gọi `full stage`):
  │     STAGE 1 (5 phần + Auto-Sizing) ─⛔─► STAGE 2A (Skeleton + Layout Archetype + Pending KU = 0) ─⛔─► STAGE 2B (Teaching Moves, Callouts, Blueprints, Oral Notes)
  │     ├─► Interactive HTML5 Handoff: 4-marker content.md (`04b` §2.4) ─► $interactive-slides (Reveal.js 5.2 + KaTeX + widgets) | merge.html
  │     ├─► External Slide Designer Handoff: Design-Ready Deck Brief (`04a` §7 / `04b` §2.3, <=15 slides/Brief) ─► $slide-design-pro | ppt-master | Gemini Canvas | ChatGPT Slides | Claude pptx
  │     ├─► STAGE 4A (Universal JSON `defaultStyle` + `layout` + `visual.svg`/`imageFile` + 22 gates):
  │     │     ├── Coding Agents / CLI:  lint (22 gates) → json2slides convert --format pptx|html|both --html-engine auto
  │     │     ├── Loose Handoff:        json2slides export --target interactive-slides | ppt-master
  │     │     └── Code Interpreter:     kiểm tra `os.path.exists("build_pptx_mini.py")` → có: `--lint-only --strict` rồi build `.pptx`+`.html`+`content.md`; thiếu: báo rõ Lượt 1 & dựng `python-pptx` theo hợp đồng `04a` §6.3 + gọi `$interactive-slides` nếu cần HTML
  │     └─► Legacy Compat: STAGE 3 / 3.5 (`EDU_DS_V1_MINI`) hoặc STAGE 4B (Banana JSON)
  └─► FAST TRACK 45p (Tùy chọn cho 1 buổi ≤ 15 slides — vẫn giữ đủ Teaching Moves, 5 Luật Anti-Slop & Callout boxes!)
```

- **Teaching Moves (per 45′):** CĐR dùng động từ **Bloom-VN** (`>= 1` bậc Vận dụng+); **hook xung đột nhận thức** trong 5′ đầu; `>= 1` **ví dụ mẫu** (*worked example*) mỗi cụm core (ví dụ nền gắn `BỔ SUNG – KIẾN THỨC NỀN` trong `sources`, không ghi lên mặt slide); **checkpoint** giữa phút 18–28 + exit question; `speakerNotes` là **lời nói trực tiếp** (`≈ 60–80` từ/phút nói), lưu ý phạm vi đưa vào `notesElaboration`; **QA trung thực** (PASS/FAIL chỉ khi dán output linter thật).
- **5 Luật Anti-Slop (Chống slide rỗng ruột & đơn điệu):**
  1. **Anti-Monotony Layout Rotation (`slides[].layout`):** Chốt ở Stage 2A và lưu thành `slides[].layout`, xoay vòng `>= 4` archetypes (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`), tối đa `2` slide liên tiếp cùng bố cục; **cấm** lặp tiêu đề phụ `"KIẾN THỨC TRỌNG TÂM"`.
  2. **Zero AI Meta-Talk (#15):** **CẤM** `"theo/trong/dẫn theo giáo án|giáo trình|tài liệu"`, `"giáo án/tài liệu nêu|ghi"`, `"nguồn cho biết"`, `"tái dựng theo hình nguồn"`, `"minh họa khái niệm"`, `"slide này trình bày"` trên mặt slide **và trong `speakerNotes`** — đặt lưu ý phạm vi vào `notesElaboration`.
  3. **Right-Sized Bullets:** Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) HOẶC bất kỳ canonical core slide nào mang academic `visual.kind` (`diagram`, `flowchart`, `circuit`, `timeline`, `tree`, `table`, `comparison`, `process`) dùng **`2–4` bullets** *(lint `2–5`)*; **`3–5` bullets** *(lint `3–6`)* trên Core/Closing thiên chữ; `0–6` (`0–3` pref.) trên 13 `LEVEL_1_TYPES`.
  4. **Technical Figures (`visual.svg`/`imageFile`) & Pedagogical Depth (#14, #16):** Hình kỹ thuật (sóng clock, giản đồ thời gian, mạch cổng, Flip-Flop/IC) dùng `visual.svg` hoặc PNG `matplotlib` qua `visual.imageFile` (ưu tiên render: `svg` → `imageFile` → `visualSpec`). Giữ `>= 25%` Core/Closing (min `2` trên full deck `>= 6`) có `definitionBox`/`rememberBox`; `>= 50%` visual có `caption`; `visual.renderDescription` khác biệt `description`/`altText` (Jaccard `< 0.6`).
  5. **Projector-Safe Contrast + 3 Semantic Accents:** Tương phản khung/viền **`>= 3:1`** + 3 màu nhấn ngữ nghĩa: **Signal Amber `#D97706`** (`GHI NHỚ`/sườn xung), **Feedback Teal `#0F766E`** (`ĐỊNH NGHĨA CHUẨN`/hồi tiếp), **Alert Crimson `#DC2626`** (cảnh báo/`commonMistakes`/chân tích cực thấp).
- **Coverage Gate & Session Standard (Mặc định 45 phút):** `Pending KU = 0` bắt buộc; **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `<= 18`); Buổi 2+ có `1` `check_previous_essay` **trước** (4–5p) → `1` `check_previous_mcq` **sau** (2–3p), `1` `purpose` (2–3p), `6–11` Core (`28–32p`), `1` `conclusion_guidance` (4–5p). *(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides.)*
- **Slide Types (25 chuẩn) & Visual-First (11 `visual.kind`):** 25 canonical types (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `exercise`, `quiz`, `recap`, `conclusion_guidance`, `summary`, `references`, `appendix`); `>= 40%` visual học thuật (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`); `marginPx: 30`, `sources` không rỗng (trừ `title`, `session_divider`).

Chi tiết phân tách theo giai đoạn nằm trong [`skills/lecture-slide-architect/SKILL.md`](skills/lecture-slide-architect/SKILL.md) và 5 file [`references/`](skills/lecture-slide-architect/references/).

## Quick Start cho Developer & Automation

### 1. Đóng gói Release Artifacts cho giảng viên

```bash
npm run pack:skill
# Xuất đồng thời:
#   - dist/releases/lecture-slide-architect-v6.3.0.zip                (Gemini App Skills — SKILL.md ở gốc, không kèm Python script)
#   - dist/releases/chatgpt-plugin-lecture-slide-architect-v6.3.0.zip (ChatGPT Web Plugin — plugin.json + assets/ + skills/)
#   - dist/releases/ChatGPT-Project-Files/                            (6 tệp tự chứa cho ChatGPT Projects: SKILL.md, 01..04a, build_pptx_mini.py)
```

### 2. Kiểm tra output bằng Automated GEM Linter (22 Quality Gates)

Zero-dependency Node 22 ESM với **22 quality gates** (13 cổng cấu trúc + 3 Anti-Slop `#14–16` + `layout`, `visual.svg`, `imageFile`, `technicalFigure`, `notesPace`, `teachingMoves`), hỗ trợ Stage 4A JSON (cùng `python3 skills/lecture-slide-architect/scripts/build_pptx_mini.py <file.json> --lint-only --strict`) và Stage 3 Markdown prompts, với tùy chọn `--session-minutes 45|90` (mặc định `45`):

```bash
# Kiểm tra nghiêm ngặt slim fixture 45 phút (22 gates PASS, exit 0 = PASS, exit 1 = FAIL)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict --session-minutes 45

# Báo cáo máy đọc (JSON) cho CI / Coding Agents (45m mặc định hoặc 90m override)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --session-minutes 45 --strict --json
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --session-minutes 90 --strict --json

# Python stdlib linter (không cần Node / python-pptx)
python3 skills/lecture-slide-architect/scripts/build_pptx_mini.py evals/golden/he_thong_so_dem_45m_v6.stage4a.json --lint-only --strict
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

# Xuất song sinh PowerPoint (.pptx) + HTML5 (tự tìm xuan2261/interactive-slides -> Reveal.js 5.2 + validate.mjs; fallback zero-CDN SHA-256 CSP)
node dist/cli.js convert evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --format both --html-engine auto -o output --theme education --strict -v

# Xuất riêng từng định dạng hoặc ép HTML engine (--html-engine auto | interactive-slides | builtin)
node dist/cli.js convert deck.json --format html --html-engine interactive-slides --interactive-slides-dir ../interactive-slides -o slides.html --strict
node dist/cli.js convert deck.json --format pptx -o output.pptx --skip-visuals

# Chuyển giao lỏng (loose handoff, 0 vendoring) sang xuan2261/interactive-slides hoặc hugohe3/ppt-master
node dist/cli.js export evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --target interactive-slides -o deck.content.md [--build-html slides.html]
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
├── skills/lecture-slide-architect/   # Canonical v6.3.0 Agent Skill (SKILL.md <= 7.5k chars + 5 references/ + assets/slide-schema.json + scripts/build_pptx_mini.py)
├── plugin.json                       # Portable Skills-Only Plugin manifest (agent-plugins.org 1.0, OpenAI "Education & Research")
├── .agents/plugins/marketplace.json  # Codex CLI / ChatGPT Desktop plugin marketplace manifest
├── .claude-plugin/plugin.json        # Claude Code plugin manifest
├── assets/                           # Plugin branding assets (icon.png, logo.png) cho ChatGPT Web Plugin ZIP
├── docs/
│   ├── README.md                     # Mục lục tài liệu (SSOT, Guides, Architecture, Legacy)
│   └── guides/                       # 3 hướng dẫn tiếng Việt 1 trang cho giảng viên & Power Users (≤ 100 dòng)
├── GEM_LECTURE_PACKAGE_V4_OPTIMIZED/ # Compatibility track v4.5.1 cho Gemini Workspace Education (.edu.vn) đến ≥ 01/06/2027
├── src/                              # TypeScript json2slides CLI & library (builder, interactive-slides-exporter, html-builder, pure-TS SVG, ppt-master-exporter; Python *.py frozen)
├── tests/                            # Vitest & pytest suites
├── scripts/
│   ├── pack-skill.mjs                # Validator + deterministic packager (xuất 2 ZIP + dist/releases/ChatGPT-Project-Files/)
│   ├── lint-gem-output.mjs           # Automated GEM Output Linter (22 quality gates, slim defaultStyle, --session-minutes 45|90)
│   └── html_to_png.js                # Helper script
├── evals/
│   ├── README.md                     # Hướng dẫn chạy eval (22 gates lint, merge, validate, convert --format both, export --target ppt-master)
│   └── golden/                       # 4 valid fixtures + 1 negative test fixture
└── plans/                            # Historical plans & brainstorm reports
```

## Tài liệu

- [`docs/guides/01-GEMINI-APP-SKILLS.md`](docs/guides/01-GEMINI-APP-SKILLS.md) — Gemini App Skills (`@gmail.com`, Full Stage / Fast Track 45p, Teaching Moves, 2 lối ra 0-CLI)
- [`docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md`](docs/guides/02-CHATGPT-PROJECTS-AND-PLUGINS.md) — ChatGPT Plugins (Honest Runtime + Hợp đồng `python-pptx`, Multi-Plugin Handoff) & Projects tự chứa (`build_pptx_mini.py`)
- [`docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md`](docs/guides/03-GEMINI-EDU-AND-POWER-USERS.md) — `.edu.vn` (Drive `GEM_EDU_KNOWLEDGE/` + mẹo Canvas) & Coding Agents (22 gates, `--lint-only`, `--format both`, `export --target ppt-master`)
- [`docs/README.md`](docs/README.md) — Mục lục tài liệu đầy đủ (SSOT, kiến trúc & tài liệu legacy)
- [`evals/README.md`](evals/README.md) — Bộ kiểm thử chuẩn Golden Eval Set (22 quality gates)

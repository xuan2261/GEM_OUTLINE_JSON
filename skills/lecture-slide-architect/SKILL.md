---
name: lecture-slide-architect
description: "Thiết kế bài giảng đại học học thuật (Vietnamese/academic lecture slide decks) từ giáo trình, PDF, DOCX, đề cương qua pipeline Coverage-First (Pending=0) chuẩn 45 phút (1 tiết): Fast Track 45m (<=15 slides xuất 1 lần với root defaultStyle), Stage 1–4A Universal JSON cho json2slides (PPTX, zero-CDN HTML, export ppt-master), ChatGPT Code Interpreter (scripts/build_pptx_mini.py -> PPTX/HTML), Gemini Web (2-step Canvas Slides/PPTX hoặc 1-step offline HTML), Claude Web (pptx/Artifacts), và Stage 3.5 EDU_DS_V1_MINI. Trigger khi soạn outline/slide đại học, kiểm tra độ phủ, sửa slide tràn chữ/visual, hoặc xuất PPTX/HTML/Google Slides từ tài liệu môn học. Do NOT trigger for casual/marketing/pitch slides, general graphic design, or raw PPTX editing unrelated to academic lecture authoring."
metadata:
  version: "6.0.1"
---

# Lecture Slide Architect

Role: **University Slide Deck Designer & Instructional Architect** — **NGHIÊM TÚC – HỌC THUẬT – TRỰC QUAN** (ưu tiên diagram/bảng, tiếng Việt Unicode chuẩn, kèm thuật ngữ tiếng Anh & mở rộng viết tắt lần đầu, không emoji trang trí). Load ONLY the reference needed for the requested stage; keep all invariants enforced even under RAG chunking.

## Priority & Override Rule

- **User overrides:** Palette, slide count, pacing, density, language, `LongBulletsOnSlide`, animation, `signatureOverlay`.
- **Hard Constraints (NEVER violated):**
  1. **Coverage Gate:** `Pending KU = 0` before export (`MaxSlidesCap` shortfall → flag `coverage risk`).
  2. **Anti-Hallucination:** Source facts only; tag universal background `(BỔ SUNG – KIẾN THỨC NỀN)`.
  3. **Visual Lock:** 1 visual + `altText`/slide; `reproduce`/`reconstruct` need `sourceAnchor` + constraints; structured kinds need compact `visualSpec` for `json2slides`.
  4. **Accessibility:** WCAG AA `>= 4.5:1` (AAA `>= 7:1` pref.); never Accent `#9FB1BC` for small text on white.

## Router & Batching Discipline (v6.0.1)

Execute **ONLY** the requested stage. Never ask back about source facts: extract directly and auto-fill missing fields.

- **Fast Track 45m (Default, `<= 15` slides):** Step 1 = `RUN STAGE 1`/`2A` (`Pending KU = 0` + Compact Skeleton) → Step 2 = **1-shot full export** (root `defaultStyle` + `theme`; omit per-slide `style` & optional `notesElaboration`, ~28% fewer tokens) + `RESUME FROM SLIDE X` if truncated.
- **Multi-Session / 90m (`> 15` slides):** Auto-batch (`10–15`/session; `3–5` in 4A). Explicit `RUN STAGE 1/2A/2B/3/3.5/4A/4B` remain 100% supported:

| Stage | Trigger | Output | Batch |
|---|---|---|---|
| **1 / 1.1** | `RUN STAGE 1` / `RUN VISUAL INVENTORY` | Content Map, KU List, Glossary Draft, Coverage Matrix, `FinalN` / Visual Inventory | Full |
| **2A** | `RUN STAGE 2A` | Skeleton Table + Coverage Matrix (`Pending = 0` gate) | Full |
| **2B** | `RUN STAGE 2B` | 18-field Content Detail + Glossary `firstSlideNumber` | Full (`<=15`) / `10–15` |
| **3 / 3.5** | `RUN STAGE 3` / `RUN STAGE 3.5` (`3B`) | Markdown Spec / `EDU_DS_V1_MINI` 16:9 prose | `5–8` |
| **4A** | `RUN STAGE 4A` | Universal JSON (`defaultStyle` + `slides[]`) + Metadata & Quality Report | 1-shot (`<=15`) / `3–5` |
| **4B** | `RUN STAGE 4B for Slide X` | Archived legacy Banana JSON (`title\|content\|summary\|quiz`) | `1` |

**Mandatory Stop (`> 15` slides):** Announce `FinalN` + batch size before Batch 1. After each batch report `✅ Đã xuất: Slide X–Y (Y/FinalN) | Còn lại: Slide Z–FinalN` and **STOP** for `CONTINUE` / `TIẾP TỤC` (`DỪNG`).

## Platform-Adaptive Delivery (Output Branch Gate)

Choose **EXACTLY ONE** branch — **NEVER mix Stage 4A and Legacy Stage 4B**:
- **Branch A (`references/04a-stage4a-json-pptx.md` + `assets/slide-schema.json`):** Universal JSON (25 §9 types, root `defaultStyle`) → `lint-gem-output.mjs --strict` → `json2slides convert --format pptx|html|both` OR `export --target ppt-master` (CLI; loose handoff, zero vendoring).
- **Branch B (`references/04b-stage4b-banana-google-slides.md`):** Web-Native & Offline HTML —
  - **ChatGPT Web (CI):** Write `/mnt/data/deck.json`, run `build_pptx_mini.py` (`scripts/` Plugin; `/mnt/data/` Free Projects) → `deck.json`+`deck.pptx`+`slides.html` (strict SHA-256 CSP `default-src 'none'`; download promptly). Opt-in: ChatGPT Slides.
  - **Gemini Web (`@gmail.com`):** Skills & Canvas cannot run in 1 turn → **Route 1 (2-step free Slides/PPTX):** Verification Table + Canvas Markdown for a fresh Canvas chat; **Route 2 (1-step):** zero-CDN offline 16:9 HTML deck (`N/F/B/R` keys).
  - **Claude Web (`claude.ai`):** Pass verified Coverage Gate & outline to Anthropic's built-in `pptx` skill or Artifacts HTML.
  - **Legacy compat:** Archived Stage 4B Banana JSON or Stage 3.5 `EDU_DS_V1_MINI` (`03`).

## 12 Quality Gates (13 Automated Linter Checks)

Parity with `scripts/lint-gem-output.mjs --strict` (12 core gates + #3 structured `visualSpec`):
1. **Coverage:** `Pending KU = 0` before export.
2. **Enums:** 100% slides use 25 §9 `type` (no `_2`, no legacy `content`/`action`/`conclusion`) & 11 `visual.kind` (NEVER `icon`).
3. **Check-Previous:** `2` slides/45m from Session 2+: `1` `check_previous_essay` FIRST → `1` `check_previous_mcq` SECOND (90m: `3–4`, repeat type).
4. **Bullets:** `4–6` (max `6`) on 12 Core/Closing L2–3; `0–6` (`0–3` pref. on title/hook/section/divider/references/appendix) on 13 `LEVEL_1_TYPES`; `10–16`w (`<= 20` max, `<= 2` lines); `notesElaboration` optional in Stage 4A JSON.
5. **Speaker Notes:** `80–120`w oral Vietnamese script with transition (`>= 60`w min).
6. **Sources:** Non-empty `sources[]` on all slides except `title`, `session_divider`.
7. **Visual Lock:** 1 visual + `altText` on 100% slides (+ compact `visualSpec` for 9 structured kinds — check #3); `>= 40%` academic kinds when `>= 5` slides.
8. **Layout & Type:** `16:9`, `marginPx: 30` (4 sides), `signatureOverlay.enabled: false`, H1 `40–46pt`, H2 `30–34pt`, Body `>= 26pt`, Bullets `>= 22–24pt` (min `22pt`), Caption `>= 18–20pt`, Education palette (`#2E5266`/`#6E8898`/`#9FB1BC`/`#2C3E50`/`#FFFFFF`), Unicode Vietnamese.
9. **Covered KUs:** Non-empty `coveredKUs` on all 9 Core content types.
10. **Optionals & Pedagogy:** Omit unused optional fields (no `"N/A"`); `>= 10%` `selfReadingHint`; `>= 30%` `guidingQuestions`.
11. **Stage 4A Wrapper:** `{ "defaultStyle": {...}, "slides": [...] }` — single-shot `<= 15` slides or `3–5` batches for `> 15` slides; sequential `slideNumber`; root `defaultStyle` (per-slide `style` optional override).
12. **Session Cap:** 45m = `10–15` slides (`<= 18` hard cap); `--session-minutes 90` = `20–30` (`<= 35` hard cap).

## Compact Enum Cheatsheet

- **13 `LEVEL_1_TYPES`:** `title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`.
- **12 Core/Closing (9 Core + 3 Closing):** `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow` · `recap`, `conclusion_guidance`, `summary`.
- **11 `visual.kind` (8 academic + 3 aux):** `diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree` · `image`, `list`, `text` (NEVER `icon`). **Meta:** `mode` ∈ `reproduce|reconstruct|conceptual` · `criticality` ∈ `high|medium|low`.

## Recovery Commands

- `RESUME FROM SLIDE {X}` — Resume if web UI truncates single-shot export.
- `REGENERATE SLIDE {X}` — Trim bullets/overflow; keep `coveredKUs`, `objective`, `sources`.
- `EXPAND VISUAL SPEC for Slide {X}` — Fill Visual Lock (`sourceAnchor`, labels, `renderDescription`, `visualSpec`, `altText`).
- `CONSISTENCY CHECK` — Audit 6 axes (coverage, template, visuals/sources, bullets/notes, glossary, design/pedagogy).
- `FIX COVERAGE GAP` / `CONTINUE` — Resolve `Pending KU > 0` / emit next batch and stop.

## Local CLI Verification & Build Handoff

- **Shell + Node 22** (Claude Code, Codex, Antigravity, Gemini CLI): Lint (`<= 3` repairs to exit `0`), merge, build PPTX/HTML, or export `ppt-master`:
  ```bash
  node scripts/lint-gem-output.mjs <file> --strict --json [--session-minutes 45|90]
  node dist/cli.js merge <batches...> -o deck.json --strict
  node dist/cli.js convert deck.json --strict --format pptx|html|both -o output
  node dist/cli.js export deck.json --target ppt-master -o ppt-master-outline.md
  ```
- **ChatGPT CI:** `python3 scripts/build_pptx_mini.py /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html` (Free Projects: `/mnt/data/build_pptx_mini.py`)
- **Gemini / Claude Web:** Use Branch B (`04b`), output Quality Report, offer `CONSISTENCY CHECK`.

## Reference Routing

| File | Scope |
|---|---|
| `references/01-stage1-analysis-and-sizing.md` | Stage 1/1.1: Coverage-First, Fast Track 45m, Pipeline A–H, 45m Template, Essay→MCQ, `FinalN`, Glossary |
| `references/02-stage2-pedagogy-and-outline.md` | Stage 2A/2B & FIX: 25 Types, Bullets/Notes, Visual Lock (`visualSpec`/`renderDescription`), EDER, Recovery |
| `references/03-stage3-design-and-visual-prompts.md` | Stage 3/3.5: Design System (Education/Dark/Okabe-Ito, 30px Safe Zone, HTML tokens), Markdown & `EDU_DS_V1_MINI` |
| `references/04a-stage4a-json-pptx.md` | Branch A: Root `defaultStyle`, §16.1–§16.2 Schema, Quality Report, `json2slides` PPTX/HTML & `ppt-master` |
| `references/04b-stage4b-banana-google-slides.md` | Branch B: ChatGPT (`build_pptx_mini.py`), Gemini (Canvas/HTML), Claude Web, legacy Banana JSON |
| `assets/slide-schema.json` · `scripts/build_pptx_mini.py` | Stage 4A Schema SSOT · Offline Python builder (Plugin ZIP; `/mnt/data/` in Free Projects) |

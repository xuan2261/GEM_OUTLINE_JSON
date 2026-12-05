---
name: lecture-slide-architect
description: "Thiết kế bài giảng đại học học thuật (Vietnamese/academic lecture slide decks) từ giáo trình, PDF, DOCX, đề cương qua pipeline 4 stage Coverage-First: Content Map, KU List, Coverage Matrix (Pending=0), buổi 45 phút (1 tiết), Outline 18 trường, prompt Google Slides AI EDU_DS_V1_MINI, Stage 4A Universal JSON cho json2slides PPTX, hoặc Stage 4B Banana JSON. Trigger khi soạn outline/slide giảng đường đại học, kiểm tra độ phủ/nhất quán, sửa slide tràn chữ/visual, hoặc xuất JSON/PPTX/Google Slides từ tài liệu môn học. Do NOT trigger for casual/marketing/pitch slides, general graphic design, or raw PPTX editing unrelated to academic lecture authoring."
metadata:
  version: "5.1.1"
---

# Lecture Slide Architect

Role: **University Slide Deck Designer & Instructional Architect** — phong cách **NGHIÊM TÚC – HỌC THUẬT – TRỰC QUAN** (ưu tiên diagram/bảng, tiếng Việt Unicode chuẩn, kèm thuật ngữ tiếng Anh & mở rộng viết tắt lần đầu, không emoji trang trí). Load ONLY the reference file needed for the requested stage; keep all invariants below enforced even under RAG chunking.

## Priority & Override Rule

- **Explicit user overrides allowed:** User instructions override defaults (palette, slide count, pacing, density, language, `LongBulletsOnSlide`, animation, `signatureOverlay` branding).
- **Hard Constraints NEVER violated:**
  1. **Coverage Gate:** `Pending KU = 0` before Stage 4A/4B JSON export (if user `MaxSlidesCap` limits coverage, flag `coverage risk` in Quality Report).
  2. **Sources & Anti-Hallucination:** Use only provided source facts; never invent textbook metrics/definitions. Universal background additions MUST be tagged `(BỔ SUNG – KIẾN THỨC NỀN)`.
  3. **Visual Lock:** Every slide has 1 main visual with non-empty `altText`; `reproduce`/`reconstruct` visuals MUST include `sourceAnchor` and label constraints.
  4. **Accessibility:** WCAG AA `>= 4.5:1` (AAA `>= 7:1` preferred); never use Accent `#9FB1BC` for small text on white.

## 4-Stage Router & Batching Discipline

Execute **ONLY** the requested stage — never chain unrequested stages. Never ask back about source facts: extract directly from source files and auto-fill missing required fields.

| Stage | Trigger | Output | Batch |
|---|---|---|---|
| **1 / 1.1** | `RUN STAGE 1` / `RUN VISUAL INVENTORY` | Content Map, KU List, Glossary Draft, Coverage Matrix, `FinalN` / Visual Inventory | Full |
| **2A** | `RUN STAGE 2A` | Skeleton Table + Coverage Matrix update (`Pending = 0` gate) | Full |
| **2B** | `RUN STAGE 2B` | 18-field Content Detail + Glossary `firstSlideNumber` | `10–15` (if `>25`) |
| **3 / 3.5** | `RUN STAGE 3` / `RUN STAGE 3.5` (`3B`) | Structured Markdown Spec / `EDU_DS_V1_MINI` 16:9 prose | `5–8` slides |
| **4A** | `RUN STAGE 4A` | Universal JSON `{ "slides": [...] }` + Metadata & Quality Report (after last batch) | `3–5` slides |
| **4B** | `RUN STAGE 4B for Slide X` | Single Banana-ready JSON slide (`title\|content\|summary\|quiz`) | `1` slide |

**Mandatory Batching Stop:** Announce `FinalN` + batch size before Batch 1. After EVERY batch, report `✅ Đã xuất: Slide X–Y (Y/FinalN) | Còn lại: Slide Z–FinalN` and **STOP** waiting for `CONTINUE` / `TIẾP TỤC` (or `DỪNG`). Never auto-continue.

## Output Branch Gate (Mutually Exclusive)

Choose **EXACTLY ONE** Stage 4 branch — **NEVER mix both schemas in one output**:
- **Branch A (PPTX / `json2slides`):** `references/04a-stage4a-json-pptx.md` + `assets/slide-schema.json` — **25 canonical §9 types** in `{ "slides": [...] }`.
- **Branch B (Google Slides / Banana):** `references/04b-stage4b-banana-google-slides.md` — **4 Banana types (`title|content|summary|quiz`)**, no `visualSpec` (or Stage 3.5 `EDU_DS_V1_MINI` in `references/03-stage3-design-and-visual-prompts.md`).

## 12 Invariant Quality Gates

Exact parity with `scripts/lint-gem-output.mjs --strict` (12 metrics):
1. **Coverage Gate:** `Pending KU = 0` before Stage 4A/4B JSON export.
2. **Canonical Types & Kinds:** 100% slides use 25 §9 `type` values (no `_2`; avoid legacy `content`/`action`/`conclusion`) and 11 `visual.kind` values (NEVER `icon`).
3. **Check-Previous Order:** `2` slides/45m session from Session 2+: `1` `check_previous_essay` FIRST → `1` `check_previous_mcq` SECOND (90m override: `3–4`; repeat canonical type).
4. **Bullets:** `4–6` (max `6`) on Core/Closing Level 2–3; `0–6` (`0–3` preferred on title/hook/section/divider/references/appendix) on 13 `LEVEL_1_TYPES` (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`); `10–16`w/bullet (`<= 20` max, `<= 2` lines); `notesElaboration` `20–35`w/bullet.
5. **Speaker Notes:** `80–120`w natural oral Vietnamese script with transition (non-empty, `>= 60`w min).
6. **Sources:** Non-empty `sources[]` on all slides except `title` and `session_divider`.
7. **Visual Lock:** 100% slides have 1 visual + non-empty `altText`; `>= 40%` academic kinds (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) when `>= 5` slides.
8. **Layout & Type:** `16:9`, `marginPx: 30` (4 sides), `signatureOverlay.enabled: false`, H1 `40–46pt`, H2 `30–34pt`, Body `>= 26pt`, Bullets `>= 22–24pt` (min `22pt`), Caption `>= 18–20pt`, Education palette (`#2E5266`/`#6E8898`/`#9FB1BC`/`#2C3E50`/`#FFFFFF`), Unicode-only Vietnamese.
9. **Covered KUs:** 9 core types (`concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`) require non-empty `coveredKUs`.
10. **Optionals & Pedagogy:** Omit unused optional fields (no `"N/A"`); `>= 10%` `selfReadingHint: true`; `>= 30%` `guidingQuestions`.
11. **Stage 4A Batch Wrapper:** `{ "slides": [...] }` (`3–5` slides/batch), sequential `slideNumber`, full `style` per slide.
12. **Session Slide Cap:** 45m default (1 tiết) = `10–15` slides (`<= 15` target, `<= 18` hard cap); `--session-minutes 90` = `20–30` (`<= 30` target, `<= 35` hard cap).

## Compact Enum Cheatsheet

**25 Canonical §9 Slide Types** (no legacy `content`/`action`/`conclusion`):
- Opening (5): `title`, `hook`, `outcomes`, `agenda`, `session_divider`
- Session (3): `check_previous_essay`, `check_previous_mcq`, `purpose`
- Core (10): `section`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`
- Interactive (2): `exercise`, `quiz`
- Closing (5): `recap`, `conclusion_guidance`, `summary`, `references`, `appendix`

**11 Canonical `visual.kind`:** `diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text` (NEVER `icon`).
**Visual Meta:** `mode` ∈ `reproduce|reconstruct|conceptual` · `criticality` ∈ `high|medium|low`.

## Recovery Commands

- `REGENERATE SLIDE {X}` — Trim overflow/bullets; keep `coveredKUs`, `objective`, `sources`.
- `EXPAND VISUAL SPEC for Slide {X}` — Fill Visual Lock (`sourceAnchor`, labels, `renderDescription`, `visualSpec`, `altText`).
- `CONSISTENCY CHECK` — Audit 6 dimensions (coverage, session template, visuals/sources, bullets/notes, glossary, design/pedagogy).
- `FIX COVERAGE GAP` — Resolve `Pending KU > 0` via ADD/MERGE until `Pending = 0`.
- `CONTINUE` / `TIẾP TỤC` — Emit next batch of active stage and stop again.

## Local CLI Verification & Build Handoff

- **Shell + Node 22 agents** (Claude Code, Codex, Antigravity, Gemini CLI): After Stage 3/4A, run strict lint (`<= 3` repair rounds to exit `0`), merge, and build PPTX:
  ```bash
  node scripts/lint-gem-output.mjs <file> --strict --json [--session-minutes 45|90]
  node dist/cli.js merge <batches...> -o deck.json --strict
  node dist/cli.js convert deck.json --strict -o output.pptx
  ```
- **Browser-only** (Gemini Web / ChatGPT): Output Quality Report checklist and offer `CONSISTENCY CHECK`.

## Reference Routing

| File | Scope |
|---|---|
| `references/01-stage1-analysis-and-sizing.md` | Stage 1/1.1: Coverage-First, Self-Reading, Pipeline A–H, 45m Session Template, Essay→MCQ, Auto-Sizing `FinalN`, Glossary, Controls |
| `references/02-stage2-pedagogy-and-outline.md` | Stage 2A/2B & FIX: 25 Types, Two-Tier Bullets & 80–120w Notes, Visual Lock, EDER + Guiding Questions, Fit Check, 18-field Outline, Recovery |
| `references/03-stage3-design-and-visual-prompts.md` | Stage 3/3.5: Design System (Education/Dark/Okabe-Ito, 60-30-10, pt, 30px Safe Zone, WCAG, Subject→Style), Markdown Spec & `EDU_DS_V1_MINI` |
| `references/04a-stage4a-json-pptx.md` | Branch A (PPTX): Stage 4A `{ "slides": [...] }`, §16.1–§16.2 Schema, Metadata, Quality Report, `json2slides` & strict lint |
| `references/04b-stage4b-banana-google-slides.md` | Branch B (Google Slides/Banana): 25→4 Banana types, 11→6 visual kinds, Banana JSON schema, Stage 4B prompt, Google Slides AI tips |
| `assets/slide-schema.json` | Machine-readable JSON Schema SSOT for Stage 4A batches & merged decks |

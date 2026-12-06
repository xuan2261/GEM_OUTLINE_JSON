---
name: lecture-slide-architect
description: "Soạn bài giảng đại học học thuật (Vietnamese/English, chuẩn 45 phút = 10–15 slide) từ giáo trình PDF/DOCX/MD theo pipeline Coverage-First (Pending=0) và 5 luật Anti-Slop: Full Stage hoặc Fast Track, xuất Design-Ready Deck Brief (Gemini Canvas, $slide-design-pro, ppt-master), Stage 4A JSON/PPTX/HTML, hoặc Stage 3/3.5. Không dùng cho pitch deck, marketing, hay đồ họa ngoài giảng dạy."
metadata:
  version: "6.1.1"
---

# Lecture Slide Architect

Role: **University Slide Architect** — **NGHIÊM TÚC – HỌC THUẬT – TRỰC QUAN** (diagram-first, tiếng Việt Unicode, mở rộng viết tắt lần đầu, no emoji). Load only needed references.

## Priority & Hard Constraints

- **Overrides:** Palette, count, pacing, density, language, `LongBulletsOnSlide`, animation, `signatureOverlay`.
- **Hard Constraints:** (1) `Pending KU = 0` before export (`MaxSlidesCap` shortfall → `coverage risk`). (2) Source facts only; tag added context `(BỔ SUNG – KIẾN THỨC NỀN)`. (3) 1 visual + `altText`/slide; `reproduce`/`reconstruct` need `sourceAnchor` + constraints; 9 structured kinds need `visualSpec`. (4) WCAG AA `>= 4.5:1` (AAA `>= 7:1`); never `#9FB1BC` text on white.

## Router, Hard `full stage` Stop & Batching (v6.1.1)

Run **ONLY** requested stage; extract source facts without asking back.
- **HARD `full stage` STOP:** On `full stage`/`từng stage`/`từng bước` (even with another plugin), output **100% CURRENT stage ONLY** & **STOP** (`1 → STOP → 2A → STOP → 2B → STOP → 3/4 Handoff`). NEVER condense Stage 1!
- **Flow:** Full `1 → 2A (Pending=0) → 2B → 3/4A` or Handoff. Optional **Fast Track 45m** (`<= 15`): `1/2A` → 1-shot root `defaultStyle` (`RESUME FROM SLIDE X` if cut; NEVER strip callouts/`caption` or copy `renderDescription`).
- **Stages:** `1/1.1` (`RUN STAGE 1`/`RUN VISUAL INVENTORY`, Full) · `2A` (Full) · `2B` (Full/`10–15`) · `3/3.5` (`EDU_DS_V1_MINI`, `5–8`) · `4A` (1-shot/`3–5`) · `4B` (Brief/Banana, Full/`1`).
- **Batch (`> 15`):** State `FinalN` + batch; end with `✅ Đã xuất: Slide X–Y (Y/FinalN) | Còn lại: Slide Z–FinalN` & **STOP** (`CONTINUE`/`TIẾP TỤC`/`DỪNG`).

## 5 Anti-Slop Slide Craft Rules

1. **Layout Rotation:** `>= 4` archetypes (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`); max `2` consecutive same; BAN generic subheads (`"KIẾN THỨC TRỌNG TÂM"`).
2. **Zero AI Meta-Talk:** BAN `"theo giáo án"`, `"nêu trong giáo án"`, `"trình bày trong giáo án"`, `"tái dựng theo hình nguồn"`, `"không phải giới hạn chung"` on `title`/`subtitle`/`bullets`/`visual.caption` — scope notes in `speakerNotes` ONLY.
3. **Right-Sized Bullets:** Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) OR core slides with academic `visual.kind` (`diagram`, `flowchart`, `circuit`, `chart`, `timeline`, `tree`, `table`, `comparison`, `process`, `equation`) use **`2–4` bullets** (lint `2–5`); text-led Core/Closing **`3–5`** (lint `3–6`); 13 `LEVEL_1_TYPES` `0–6` (`0–3` pref. opening/divider/refs/appendix); `10–16`w (`<= 20` max).
4. **Pedagogical Depth:** `>= 25%` Core/Closing (min `2` on full decks `>= 6`) need `definitionBox`/`rememberBox`; `>= 50%` visuals need `caption`; `renderDescription` MUST differ from `description` & `altText`.
5. **Contrast + 3 Accents:** Card/border `>= 3:1`; accents: **Signal Amber `#D97706`** (highlight/`rememberBox`), **Feedback Teal `#0F766E`** (positive/`definitionBox`), **Alert Crimson `#DC2626`** (warning/`commonMistakes`).

## External Slide Designer Handoff

With `$slide-design-pro`, `ppt-master`, Gemini Canvas, ChatGPT Slides, Claude `pptx`:
- **Role Split:** `lecture-slide-architect` owns pedagogy (`1 → 2A → 2B`); Designer owns polish/rendering. Honor **Hard `full stage` Stop**.
- **Brief (`04b`, `<= 15` slides/Brief):** After Stage 2B approval, separate **Content & Fact Lock** (immutable KUs, labels, bullets, callouts, notes) vs **Visual Guardrails** (16:9, WCAG AA, `>= 3:1` borders, `>= 4` archetypes, 3 accents — flexible). Same-chat: invoke designer now; copy-paste: emit Brief & stop.

## Platform Delivery & Honest ChatGPT Runtime

Pick **ONE** branch (no mixing 4A & 4B):
- **Branch A (`04a`, `assets/slide-schema.json`):** Universal JSON → `lint-gem-output.mjs --strict` (16 checks) → `json2slides convert --format pptx|html|both` / `export --target ppt-master`.
- **Branch B (`04b`) & Honest Runtime:** Skills-only Plugins (`capabilities: ["Read"]`) **DO NOT mount `build_pptx_mini.py` in `/mnt/data/`**. Check `os.path.exists(...)` (`build_pptx_mini.py`, `/mnt/data/build_pptx_mini.py`, `skills/lecture-slide-architect/scripts/build_pptx_mini.py`):
  - **On disk:** run → `deck.json`, `deck.pptx`, `slides.html` (`sha256` CSP; prompt download).
  - **Absent:** **DO NOT write ad-hoc `python-pptx`/HTML builder scripts when `build_pptx_mini.py` is absent (even with disclosure).** Flag 2 paths in Turn 1: **(a)** `Universal.json` + `json2slides`/upload `build_pptx_mini.py`; **(b)** **Design-Ready Deck Brief** (`04b`).
- **Web HTML CSP:** Tool builders use `script-src 'sha256-...'`; pure-LLM Web HTML uses `script-src 'unsafe-inline'` (`default-src 'none'`) or zero-JS CSS.

## Quality Gates (16 Checks), Enums & CLI

`lint-gem-output.mjs --strict` (13 core + #14–16 Anti-Slop; Stage 3 MD runs 14/16; #3 & #16 JSON-only):
- **Session/Notes:** 45m `10–15` (`<= 18`; 90m `20–30`, `<= 35`); Buổi 2+: `check_previous_essay` FIRST → `check_previous_mcq` SECOND; `speakerNotes` `80–120`w VI (`>= 60`w) + transition; `sources[]` (except `title`, `session_divider`); `coveredKUs` (9 Core); `>= 10%` `selfReadingHint`; `>= 30%` `guidingQuestions`; no `"N/A"`.
- **Layout:** `>= 40%` academic visuals (`>= 5` slides); `16:9`, `marginPx: 30`, `signatureOverlay.enabled: false`, H1 `40–46`, H2 `30–34`, Body `>= 26`, Bullets `>= 22`, Cap `>= 18pt`, Education (`#2E5266`/`#6E8898`/`#9FB1BC`/`#2C3E50`/`#FFFFFF`).
- **25 Types:** 13 `LEVEL_1_TYPES` (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`) + 12 Core/Closing (`concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow` · `recap`, `conclusion_guidance`, `summary`).
- **11 `visual.kind`:** `diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree` · `image`, `list`, `text` (no `icon`). `mode`: `reproduce|reconstruct|conceptual`; `criticality`: `high|medium|low`.
- **CLI/Fix:** `RESUME FROM SLIDE {X}` · `REGENERATE SLIDE {X}` · `EXPAND VISUAL SPEC for Slide {X}` · `CONSISTENCY CHECK` · `FIX COVERAGE GAP` · `CONTINUE` · `lint-gem-output.mjs <file> --strict --json [--session-minutes 45|90]` · `dist/cli.js merge|convert --format pptx|html|both|export --target ppt-master`.

## References

- `references/01-stage1-analysis-and-sizing.md` — Stage 1/1.1, A–H, 45m, Essay→MCQ, `FinalN`.
- `references/02-stage2-pedagogy-and-outline.md` — Stage 2A/2B, 25 Types, Bullets, FIX.
- `references/03-stage3-design-and-visual-prompts.md` — Stage 3/3.5, Contrast, Accents, `EDU_DS_V1_MINI`.
- `references/04a-stage4a-json-pptx.md` — Branch A: `defaultStyle`, §16, QA, `json2slides`, Runtime.
- `references/04b-stage4b-banana-google-slides.md` — Branch B: Honest Runtime, Designer Brief, Web, 4B.
- `assets/slide-schema.json` · `scripts/build_pptx_mini.py` (ONLY on disk).

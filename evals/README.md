# Golden Eval Set (`evals/golden/`)

Canonical Stage 4A Universal JSON fixtures aligned with Canonical Agent Skill **v6.1.0** ([`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md)), Automated GEM Output Linter **v6.1.1** ([`../scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs)), `.edu.vn` Compat Package **v4.5.1** ([`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md)), the `json2slides` TypeScript CLI ([`../src/cli.ts`](../src/cli.ts)), and automated GitHub Actions CI ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

Default session curriculum: **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `≤ 18`, 2 slides Check-Previous `check_previous_essay` → `check_previous_mcq`, `1` `purpose`, `6–11` Core, `1` `conclusion_guidance`; optional 90-min double-period override via `--session-minutes 90`: `20–30` slides, hard cap `≤ 35`).

## Fixtures

| File | Format | Slides | Expected Lint | Purpose |
|------|--------|-------:|---------------|---------|
| [`golden/he_thong_so_dem_45m_v6.stage4a.json`](golden/he_thong_so_dem_45m_v6.stage4a.json) | **Slim v6.1.0+ Full Deck** (canonical `defaultStyle.typographyPt` & `layout.ratio`, `theme`, varied `layoutIntent.visualPercent` 45–65%, `slides[]`, no per-slide `style`, no `notesElaboration`) | 10 (`#1–10`) | `PASS` (16/16 checks, 0 errors, 0 warnings) | Complete 45-min *Điện tử số — Chương 1, Buổi 2 (Số nhị phân có dấu & Bù 2)*: Essay → MCQ → Purpose → 6 Core (`diagram`, `flowchart`, `comparison`, `table`, `process`, `quiz`) → Conclusion (`80%` academic visuals, `100%` populated `visualSpec`, `100%` distinct `renderDescription`, `100%` `visual.caption`, `4/6` core/closing `definitionBox`/`rememberBox`, varied `3–5` bullets, `0` meta-talk) |
| [`golden/batch1_he_thong_so_dem.stage4a.json`](golden/batch1_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` (v4/v5 compat) | 5 (`#1–5`) | `PASS` (0 errors, 0 warnings) | Authentic *Điện tử số — Chương 1, Buổi 1* batch 1 (`title`, `check_previous_essay` → `check_previous_mcq`, `concept`, `diagram`) |
| [`golden/batch2_he_thong_so_dem.stage4a.json`](golden/batch2_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` (v4/v5 compat) | 4 (`#6–9`) | `PASS` (0 errors, 0 warnings) | Continuation batch 2 (`mechanism`/`flowchart`, `table`, `exercise`, `conclusion_guidance`); pairs with batch 1 for `merge` (9 slides ≤ 15 target for 45-min session) |
| [`golden/ky_thuat_xung_mini.stage4a.json`](golden/ky_thuat_xung_mini.stage4a.json) | Full deck (`deckName`, `totalSlides`, `slides`, v4/v5 compat) | 6 (`#1–6`) | `PASS` (0 errors, 0 warnings) | Authentic *Kỹ thuật xung (K18000)* mini-deck testing `circuit` (`rc_lowpass`) + `table` visuals |
| [`golden/invalid_sample.stage4a.json`](golden/invalid_sample.stage4a.json) | Full deck (negative test) | 5 (`#1–5`) | `FAIL` (exit 1) | Deliberate violations: MCQ before Essay, invalid type `check_previous_essay_2`, invalid kind `icon`, empty `sources`, missing `altText`, `marginPx: 50`, short/empty `speakerNotes` |

## 16 Automated Linter Gates ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) — v6.1.1)

Zero-dependency Node 22 ESM linter supporting **Stage 4A JSON** (**16/16** gates on slim `defaultStyle` full decks or legacy batch wrappers) and **Stage 3 Markdown prompts** (**14/16** applicable gates — Gates #3 `visualSpec` and #16 `pedagogicalRichness` apply to JSON only and report `N/A` on Markdown) across **16 automated gates** (13 structural/pedagogy gates + 3 v6.1.1 semantic quality gates engineered to eliminate "Hollow PASS" decks):

1. **`slideTypes`** — 25 canonical §9 slide types (flags legacy/unknown types and `_2` suffixes).
2. **`visualKinds`** — 11 canonical `visual.kind` values (never `icon`).
3. **`visualSpec`** — **Structured `visualSpec` / `mermaidExport`** *(JSON only — 16/16 JSON vs 14/16 Markdown)*: populated `visualSpec` data (tree traversal bounded to `maxDepth = 8`, `nodeBudget = 64`) or `mermaidExport.code` on the 9 structured visual kinds (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`).
4. **`visualRatio`** — `≥ 40%` academic visual kinds (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) for decks `≥ 5` slides.
5. **`checkPrevOrder`** — Per-session `check_previous_essay` MUST precede `check_previous_mcq`.
6. **`sources`** — Non-empty `sources[]` on every slide except `title` and `session_divider`.
7. **`altText`** — Non-empty `visual.altText` whenever `visual` is present.
8. **`safeMargin`** — `defaultStyle.layout.marginPx === 30` (or per-slide `style.layout.marginPx === 30` override) on all 4 sides.
9. **`bulletCount`** — **`2–5` bullets** on canonical visual-heavy core types (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) OR any core/closing slide carrying an academic `visual.kind` (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`); **`3–6` bullets** on text-led core/closing types (`concept`, `example`, `application`, `tool`, `recap`, `conclusion_guidance`, `summary`, etc. without an academic visual); **`0–6` bullets** on 13 Level 1 types (takes precedence over visual-heavy; warn outside target, hard error `> 10`).
10. **`bulletWords`** — `10–16` words/bullet target (warn `> 20` words).
11. **`speakerNotes`** — Non-empty oral Vietnamese script (`80–120` words target; warn `< 60` words).
12. **`coveredKUs`** — Non-empty `coveredKUs` on core content slides.
13. **`sessionSlideCap`** — Session slide cap driven by `--session-minutes`:
    - **`45` (default — 1 tiết):** target `≤ 15` (warn `16–18`), hard cap `≤ 18` (error `> 18`).
    - **`90` (optional override — 2 tiết):** target `≤ 30` (warn `31–35`), hard cap `≤ 35` (error `> 35`).
14. **`distinctRenderDescription`** *(v6.1.1 Anti-CopyPaste)* — Rejects verbatim copy-pasting where normalized `visual.renderDescription` equals `visual.description` or `visual.altText` (or `description === altText` when `renderDescription` is omitted), **exempting non-visual slides (`visual.kind === "text"` or `"none"`)**. Warning on an isolated single slide in default mode; hard error whenever `≥ 2` slides copy-paste OR under `--strict`.
15. **`noSlideMetaTalk`** *(v6.1.1 Anti-Meta-Filler)* — Hard error when AI/pipeline meta-talk (e.g., `"được dẫn theo giáo án"`, `"Giáo án nêu..."`, `"không phải giới hạn chung"`, `"tái dựng theo hình nguồn"`, `"as stated in the lesson plan"`) leaks onto student-facing fields (`title`, `subtitle`, `bulletsOnSlide`, `visual.caption`, `definitionBox`, `rememberBox` — including Stage 3 Markdown `Definition box:` / `Remember box:` blocks). Never flags `speakerNotes`, where source disclaimers belong.
16. **`pedagogicalRichness`** *(v6.1.1 Callouts, Captions & Anti-Monotony — JSON only)* — Applies to multi-slide JSON decks (`≥ 6` slides; warning in default mode, hard error under `--strict`; `N/A` on Stage 3 Markdown prompts so Markdown evaluates **14/16** gates vs JSON **16/16**):
    - **Callout boxes (16a):** Applies only when `isFullDeck && slides.length >= 6` OR when a batch contains `≥ 4` Core/Closing slides (framing-only Batch 1 exempt); requires `calloutCount >= max(2, ceil(coreClosingCount * 0.25))` non-empty `definitionBox` or `rememberBox` slides.
    - **Visual captions (16b):** Require `≥ 50%` of visual slides (**excluding non-visual `visual.kind === "text"` / `"none"`**) to include a non-empty `visual.caption` (legacy v4/v5 compat fixtures carrying `visualSpec._purpose: "documentation-only"` without `defaultStyle` remain exempt).
    - **Layout variety (16c):** On full decks (`≥ 8` slides), flag layout monotony when `≥ 80%` of content slides repeat the identical `(visualPercent, bulletCount)` combination (omitted `visualPercent` buckets as `'default'`).

## v6.1.1 Benchmark Expectations

- **Golden benchmark (`he_thong_so_dem_45m_v6.stage4a.json`):** MUST pass **16/16** metrics under `--strict --session-minutes 45` with **`0 errors, 0 warnings`**, demonstrating distinct `renderDescription` specs, 100% `visual.caption`, `4/6` (`≥ max(2, ceil(6 × 0.25)) = 2`) core/closing slides with callout boxes (`definitionBox`/`rememberBox`), varied `layoutIntent.visualPercent` (`45–65%`) and bullet counts (`3–5`, including a 3-bullet visual-heavy `comparison` slide), and zero student-facing meta-talk.
- **Hollow-compliance regression decks:** Any deck that copy-pastes `renderDescription === description === altText`, prints syllabus/lesson-plan meta-talk onto student bullets or callouts, omits callouts/captions below threshold, or stamps identical `visualPercent` (including omitted `'default'`) + bullet count onto `≥ 80%` of content slides MUST fail loudly on Gates 14–16 under `--strict`.

## Commands

Run from repository root (also executed automatically in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):

### 1. Lint with Automated GEM Output Linter (16 Gates JSON / 14 Gates Markdown)

```bash
# Lint v6.1.0+ slim 45-min full-session fixture (strict mode, expects 16/16 PASS & exit 0)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict --session-minutes 45

# Lint legacy v4/v5 compat fixtures (strict mode, expects exit 0)
node scripts/lint-gem-output.mjs evals/golden/batch1_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/batch2_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict

# Machine-readable JSON report (45-min default or 90-min double-period override)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --session-minutes 45 --strict --json
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --session-minutes 90 --strict --json

# Lint negative fixture (expects exit 1)
node scripts/lint-gem-output.mjs evals/golden/invalid_sample.stage4a.json
```

### 2. Merge Stage 4A Batches

```bash
# Merge batch 1 + batch 2 into a single 9-slide deck with strict validation
npx tsx src/cli.ts merge \
  evals/golden/batch1_he_thong_so_dem.stage4a.json \
  evals/golden/batch2_he_thong_so_dem.stage4a.json \
  -o /tmp/he_thong_so_dem_merged.json \
  --name "Chương 1: Hệ thống số đếm" \
  --strict

# Verify merged deck against all 16 gates (45-min default)
node scripts/lint-gem-output.mjs /tmp/he_thong_so_dem_merged.json --session-minutes 45 --strict
```

### 3. Validate with `json2slides`

```bash
npx tsx src/cli.ts validate evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict -v
npx tsx src/cli.ts validate evals/golden/ky_thuat_xung_mini.stage4a.json --strict -v
npx tsx src/cli.ts validate /tmp/he_thong_so_dem_merged.json --strict -v
```

### 4. Convert to PowerPoint (`.pptx`) & Offline HTML (`.html`) and Export (`ppt-master`)

```bash
# Twin output: native-table .pptx (with native pure-TS vector SVGs) + zero-CDN CSP-hardened offline .html
npx tsx src/cli.ts convert evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --format both -o /tmp/he_thong_so_dem_buoi2 --strict -v

# HTML-only or fast PPTX-only conversion without external visual tools
npx tsx src/cli.ts convert evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --format html -o /tmp/he_thong_so_dem_buoi2.html --strict -v
npx tsx src/cli.ts convert evals/golden/ky_thuat_xung_mini.stage4a.json \
  --format pptx -o /tmp/ky_thuat_xung_mini.pptx --skip-visuals --strict -v

# Loose handoff Markdown export for hugohe3/ppt-master
npx tsx src/cli.ts export evals/golden/he_thong_so_dem_45m_v6.stage4a.json \
  --target ppt-master -o /tmp/he_thong_so_dem_buoi2-ppt-master.md --strict -v
```

### 5. Automated Test Suite & Dual-ZIP Skill Packaging Check

```bash
# Run full Vitest suite (linter 16 gates, packager, CLI, HTML builder, pure-TS SVGs, ppt-master export, schema, security)
npm test

# Verify v6.1.0 skill, manifests, SHA-256 schema sync & dual-ZIP contract without writing ZIPs
node scripts/pack-skill.mjs --check-only
```

> After `npm run build`, replace `npx tsx src/cli.ts` with `npx json2slides` (or `node dist/cli.js`). See [`../README.md`](../README.md) and [`../docs/README.md`](../docs/README.md) for full documentation.

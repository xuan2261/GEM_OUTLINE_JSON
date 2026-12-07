# Golden Eval Set (`evals/golden/`)

Canonical Stage 4A Universal JSON fixtures aligned with Canonical Agent Skill **v6.3.0** ([`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md)), Automated GEM Output Linter **22-gate contract** ([`../scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs)), Python mini-builder `--lint-only` mirror ([`../skills/lecture-slide-architect/scripts/build_pptx_mini.py`](../skills/lecture-slide-architect/scripts/build_pptx_mini.py)), the `json2slides` TypeScript CLI ([`../src/cli.ts`](../src/cli.ts)), and automated GitHub Actions CI ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

Default session curriculum: **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `≤ 18`, 2 slides Check-Previous `check_previous_essay` → `check_previous_mcq`, `1` `purpose`, `6–11` Core, `1` `conclusion_guidance`; optional 90-min double-period override via `--session-minutes 90`: `20–30` slides, hard cap `≤ 35`).

## Fixtures

| File | Format | Slides | Expected Lint (`--strict`) | Purpose |
|------|--------|-------:|----------------------------|---------|
| [`golden/he_thong_so_dem_45m_v6.stage4a.json`](golden/he_thong_so_dem_45m_v6.stage4a.json) | **Slim v6.2/v6.3 Full Deck** (`defaultStyle`, `theme`, explicit `slides[].layout` across 5 archetypes, `layoutIntent.visualPercent` 45–65%, direct-speech `speakerNotes` ≥40 w/min) | 10 (`#1–10`) | `PASS` (0 errors, 0 warnings) | Complete 45-min *Điện tử số — Chương 1, Buổi 2 (Số nhị phân có dấu & Bù 2)*: Essay → MCQ → Purpose → 6 Core (`diagram`, `flowchart`, `comparison`, `table`, `process`, `quiz`) → Conclusion (`80%` academic visuals, `100%` populated `visualSpec`, `100%` distinct `renderDescription`, `100%` `visual.caption`, `4/6` callout boxes, `10/10` `notesPace`, `2/2` `teachingMoves`, `0` meta-talk) |
| [`golden/ky_thuat_xung_mini.stage4a.json`](golden/ky_thuat_xung_mini.stage4a.json) | Full deck (`deckName`, `totalSlides`, 6 explicit `layout` archetypes, 3 authored `visual.svg` technical figures, v4/v5 compat) | 6 (`#1–6`) | `PASS` (0 errors, 0 warnings) | Authentic *Kỹ thuật xung (K18000)* mini-deck testing `layout` variety (6/6), sanitizer-clean `visual.svg` (`3/3` `svgSafety` & `technicalFigure`: square pulse parameters, RC integrator circuit + waveforms, RC integrator vs differentiator branch diagram), `table` visuals, and `notesPace` (`6/6`) |
| [`golden/batch1_he_thong_so_dem.stage4a.json`](golden/batch1_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` (v4/v5 compat + `visual.svg` cover) | 5 (`#1–5`) | `PASS` (0 errors, 0 warnings) | Authentic *Điện tử số — Chương 1, Buổi 1* batch 1 (`title`, `check_previous_essay` → `check_previous_mcq`, `concept`, `diagram`) with `visual.svg` pulse waveform cover and ≥40 w/min `speakerNotes` |
| [`golden/batch2_he_thong_so_dem.stage4a.json`](golden/batch2_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` (v4/v5 compat) | 4 (`#6–9`) | `PASS` (0 errors, 0 warnings) | Continuation batch 2 (`mechanism`/`flowchart`, `table`, `exercise`, `conclusion_guidance`); pairs with batch 1 for `merge` (9 slides, `0 errors, 0 warnings` under `--strict`) |
| [`golden/invalid_sample.stage4a.json`](golden/invalid_sample.stage4a.json) | Full deck (negative test) | 5 (`#1–5`) | `FAIL` (exit 1) | Deliberate violations: MCQ before Essay, invalid type `check_previous_essay_2`, invalid kind `icon`, empty `sources`, missing `altText`, `marginPx: 50`, short/empty `speakerNotes` |

## 22 Automated Linter Gates ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs) — v6.3.0)

Zero-dependency Node 22 ESM linter (and stdlib-only Python mirror `build_pptx_mini.py --lint-only`) supporting **Stage 4A JSON** (**22 gates**, with `visualSpec` and `pedagogicalRichness` JSON-only) and **Stage 3 Markdown prompts** across structural, visual, safety, and pedagogical quality gates:

### Core Structural & Content Gates (1–16)
1. **`slideTypes`** — 25 canonical §9 slide types (exact check; flags legacy/unknown types and `_2` suffixes).
2. **`visualKinds`** — 11 canonical `visual.kind` values (never `icon`). Set checks (`ACADEMIC_VISUAL_KINDS`, `STRUCTURED_VISUAL_KINDS`, `CORE_CONTENT_SLIDE_TYPES`, etc.) are case-insensitive.
3. **`visualSpec`** *(JSON only)* — Populated `visualSpec` (tree traversal bounded to `maxDepth = 8`, `nodeBudget = 64`), `mermaidExport.code`, or authored `visual.svg` / `visual.imageFile` on the 9 structured visual kinds (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`).
4. **`visualRatio`** — `≥ 40%` academic visual kinds (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) for decks `≥ 5` slides.
5. **`checkPrevOrder`** — Per-session `check_previous_essay` MUST precede `check_previous_mcq`.
6. **`sources`** — Non-empty `sources[]` on every slide except `title` and `session_divider`.
7. **`altText`** — Non-empty `visual.altText` whenever `visual` is present.
8. **`safeMargin`** — `defaultStyle.layout.marginPx === 30` (or per-slide `style.layout.marginPx === 30` override) on all 4 sides.
9. **`bulletCount`** — **`2–5` bullets** on visual-heavy core types or core/closing slides with academic `visual.kind`; **`3–6` bullets** on text-led core/closing slides; **`0–6` bullets** on 13 Level 1 types (warn outside target, hard error `> 10`).
10. **`bulletWords`** — `10–16` words/bullet target (warn `> 20` words).
11. **`speakerNotes`** — Non-empty oral Vietnamese script (`≥ 60` words; error if empty, warn `< 60`).
12. **`coveredKUs`** — Non-empty `coveredKUs` on core content slides.
13. **`sessionSlideCap`** — Session slide cap driven by `--session-minutes` (`45` default: target `≤ 15`, hard cap `≤ 18`; `90`: target `≤ 30`, hard cap `≤ 35`).
14. **`distinctRenderDescription`** *(v6.2.1 Jaccard ≥ 0.6 upgrade)* — Exempts `text`/`none`. Flags `visual.renderDescription` with token-set Jaccard similarity `≥ 0.6` against `visual.description` or `visual.altText` (or `description` vs `altText` when `renderDescription` is omitted in JSON). Warning on isolated single slide in default mode; hard error whenever `≥ 2` slides offend OR under `--strict`.
15. **`noSlideMetaTalk`** *(v6.2.1 widened + `speakerNotes` direct speech)* — Hard error when AI/pipeline or source meta-talk (e.g., `"theo giáo án"`, `"tài liệu nêu"`, `"nguồn ghi"`, `"minh họa khái niệm"`, `"slide này trình bày"`, `"as stated in the lesson plan"`) appears on student-facing slide fields (`slide-meta-talk`) OR inside `speakerNotes` (`notes-meta-talk`). Speakers must address learners directly and place source caveats in `notesElaboration`.
16. **`pedagogicalRichness`** *(JSON only, decks `≥ 6` slides; strict-escalating)* —
    - **16a (`pedagogical-callouts`):** Requires `≥ max(2, ceil(coreClosingCount × 0.25))` slides with non-empty `definitionBox` or `rememberBox` (exempts framing-only batches `< 4` core/closing slides).
    - **16b (`visual-captions`):** Requires `≥ 50%` of non-`text`/`none` visual slides to include `visual.caption` (exempts legacy v4/v5 `documentation-only` fixtures without `defaultStyle`).
    - **16c (`layout-monotony`):** On full decks (`≥ 8` slides), flags when `≥ 80%` of content slides repeat the same `(visualPercent, bulletCount)` pair.

### v6.2.1 Layout, Author-Drawn Technical Figure, Pace & Teaching Gates (17–22)
17. **`layoutArchetype`** (`layout-invalid`, `layout-variety`, `layout-consecutive`) — Validates `slides[].layout` against the 6 canonical archetypes (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`; invalid → error). Whenever `≥ 50%` of content slides declare a valid `layout`, enforces `≥ 4` distinct archetypes on decks `≥ 6` slides and `≤ 2` consecutive identical layouts (strict-escalating).
18. **`svgSafety`** (`svg-unsafe`, `svg-text-size`) — Validates author-drawn `visual.svg`: must be string starting with `<svg`, declare `viewBox`, UTF-8 size `≤ 16384` bytes, zero `<script>`, `<foreignObject>`, `<image>`, `<!DOCTYPE>`, `<!ENTITY>`, `on*=` handlers, non-`#` `href`/`xlink:href`, `<use>` with external href, non-`#` CSS `url(...)`, `@import`, `image-set(`, or `javascript:` (error). Warns if any `<text>` `font-size < 14` viewBox units (`svg-text-size`; authors should target `≥ 18`).
19. **`imageFile`** (`image-file-unsafe`, `image-file-missing`) — Validates `visual.imageFile`: relative `.png`/`.jpg`/`.jpeg` path only (no leading `/` or `\`, drive letter, URI scheme, `..` segment, or NUL; file size `≤ 5 MiB` and PNG/JPEG magic bytes verified when resolved against JSON directory → error). Missing file relative to JSON emits `image-file-missing` warning + builder fallback.
20. **`technicalFigure`** (`technical-figure`, warning) — Non-exempt visuals (`kind` not in `text`, `none`, `table`, `list`, `process`, `flowchart`, `timeline`, `tree`, `comparison`) whose `kind`, `title`, `description`, or `renderDescription` describes a technical figure (`xung`, `clock`, `dạng sóng`, `giản đồ thời gian`, `timing`, `waveform`, `cổng logic`, `mạch`, `flip-flop`, `FF`, `trigger`, `latch`, `chốt`, `IC`, `ký hiệu`, `symbol`, `circuit`) MUST supply an author-drawn `visual.svg` or `visual.imageFile`.
21. **`notesPace`** (`notes-pace`, warning) — Whenever `pacing.suggestedMinutes` (or `suggestedMinutes`) `> 0` and `speakerNotes` is non-empty, warns if `words / minutes < 40` (target `~60–80` spoken words per minute).
22. **`teachingMoves`** (`teaching-checkpoint`, `teaching-worked-example`, warning) — On full decks with total duration `≥ 30` minutes, warns if no checkpoint slide (`quiz`, `exercise`, non-empty `miniCheck`, or checkpoint title) falls in the middle third of the deck, or if no slide title/type matches a worked example (`ví dụ`, `bài tập mẫu`, `worked`, `example`, `minh họa tính`).

## Commands

Run from repository root (also executed automatically in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):

### 1. Lint with Automated GEM Output Linter (TS & Python `--lint-only`)

```bash
# Lint v6.3.0 45-min full-session & mini golden fixtures (strict mode, expects PASS & exit 0)
node scripts/lint-gem-output.mjs evals/golden/he_thong_so_dem_45m_v6.stage4a.json --strict --session-minutes 45
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict --session-minutes 45

# Lint legacy v4/v5 compat batch fixtures (strict mode, expects exit 0)
node scripts/lint-gem-output.mjs evals/golden/batch1_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/batch2_he_thong_so_dem.stage4a.json --strict

# Python stdlib-only --lint-only mirror
python3 skills/lecture-slide-architect/scripts/build_pptx_mini.py evals/golden/he_thong_so_dem_45m_v6.stage4a.json --lint-only --strict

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

# Verify merged deck against all 22 gates (45-min default)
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
# Twin output: native-table .pptx (with rasterized SVGs) + zero-CDN CSP-hardened offline .html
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
# Run full Vitest suite (linter 22 gates, packager, CLI, HTML builder, pure-TS SVGs, ppt-master export, schema, security)
npm test

# Verify skill, manifests, SHA-256 schema sync & dual-ZIP contract without writing ZIPs
node scripts/pack-skill.mjs --check-only
```

> After `npm run build`, replace `npx tsx src/cli.ts` with `npx json2slides` (or `node dist/cli.js`). See [`../README.md`](../README.md) and [`../docs/README.md`](../docs/README.md) for full documentation.

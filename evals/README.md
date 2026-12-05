# Golden Eval Set (`evals/golden/`)

Canonical Stage 4A Universal JSON fixtures aligned with Canonical Agent Skill **v5.1.1** ([`../skills/lecture-slide-architect/SKILL.md`](../skills/lecture-slide-architect/SKILL.md)), `.edu.vn` Compat Package **v4.4.1** ([`../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md)), and the `json2slides` TypeScript CLI ([`../src/cli.ts`](../src/cli.ts)).

Default session curriculum: **1 buổi = 1 tiết = 45 phút** (`10–15` slides/buổi, hard cap `≤ 18`, 2 slides Check-Previous `check_previous_essay` → `check_previous_mcq`; optional 90-min double-period override via `--session-minutes 90`: `20–30` slides, hard cap `≤ 35`).

## Fixtures

| File | Format | Slides | Expected Lint | Purpose |
|------|--------|-------:|---------------|---------|
| [`golden/batch1_he_thong_so_dem.stage4a.json`](golden/batch1_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` | 5 (`#1–5`) | `PASS` (0 errors, 0 warnings) | Authentic *Điện tử số — Chương 1* batch 1 (`title`, `check_previous_essay` → `check_previous_mcq`, `concept`, `diagram`) |
| [`golden/batch2_he_thong_so_dem.stage4a.json`](golden/batch2_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` | 4 (`#6–9`) | `PASS` (0 errors, 0 warnings) | Continuation batch 2 (`mechanism`/`flowchart`, `table`, `exercise`, `conclusion_guidance`); pairs with batch 1 for `merge` (9 slides ≤ 15 target for 45-min session) |
| [`golden/ky_thuat_xung_mini.stage4a.json`](golden/ky_thuat_xung_mini.stage4a.json) | Full deck (`deckName`, `totalSlides`, `slides`) | 6 (`#1–6`) | `PASS` (0 errors, 0 warnings) | Authentic *Kỹ thuật xung (K18000)* mini-deck testing `circuit` (`rc_lowpass`) + `table` visuals |
| [`golden/invalid_sample.stage4a.json`](golden/invalid_sample.stage4a.json) | Full deck (negative test) | 5 (`#1–5`) | `FAIL` (exit 1) | Deliberate violations: MCQ before Essay, invalid type `check_previous_essay_2`, invalid kind `icon`, empty `sources`, missing `altText`, `marginPx: 50`, short/empty `speakerNotes` |

## 12 Quality Gates ([`scripts/lint-gem-output.mjs`](../scripts/lint-gem-output.mjs))

Zero-dependency Node 22 ESM linter supporting Stage 4A JSON (batch or full deck) and Stage 3 Markdown prompts across **12 automated quality gates**:

1. **`slideTypes`** — 25 canonical §9 slide types (flags legacy/unknown types and `_2` suffixes).
2. **`visualKinds`** — 11 canonical `visual.kind` values (never `icon`).
3. **`visualRatio`** — `≥ 40%` academic visual kinds (`diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`) for decks `≥ 5` slides.
4. **`checkPrevOrder`** — Per-session `check_previous_essay` MUST precede `check_previous_mcq`.
5. **`sources`** — Non-empty `sources[]` on every slide except `title` and `session_divider`.
6. **`altText`** — Non-empty `visual.altText` whenever `visual` is present.
7. **`safeMargin`** — `style.layout.marginPx === 30` (all 4 sides).
8. **`bulletCount`** — `4–6` bullets on content slides (`≤ 3` on Level 1; warn `> 6`, error `> 10`).
9. **`bulletWords`** — `10–16` words/bullet target (warn `> 20` words).
10. **`speakerNotes`** — Non-empty oral Vietnamese script (`80–120` words target; warn `< 60` words).
11. **`coveredKUs`** — Non-empty `coveredKUs` on core content slides.
12. **`sessionSlideCap`** — Session slide cap driven by `--session-minutes`:
    - **`45` (default — 1 tiết):** target `≤ 15` (warn `16–18`), hard cap `≤ 18` (error `> 18`).
    - **`90` (optional override — 2 tiết):** target `≤ 30` (warn `31–35`), hard cap `≤ 35` (error `> 35`).

## Commands

Run from repository root:

### 1. Lint with Automated GEM Output Linter (12 Quality Gates)

```bash
# Lint valid fixtures under default 45-min single-period standard (strict mode, expects exit 0)
node scripts/lint-gem-output.mjs evals/golden/batch1_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/batch2_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict

# Explicit 45-min single-period check with machine-readable JSON report
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --session-minutes 45 --strict --json

# Optional 90-min double-period override (target ≤30, hard cap ≤35)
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

# Verify merged deck against all 12 gates (45-min default)
node scripts/lint-gem-output.mjs /tmp/he_thong_so_dem_merged.json --session-minutes 45 --strict
```

### 3. Validate with `json2slides`

```bash
npx tsx src/cli.ts validate evals/golden/ky_thuat_xung_mini.stage4a.json --strict -v
npx tsx src/cli.ts validate /tmp/he_thong_so_dem_merged.json --strict -v
```

### 4. Convert to PowerPoint (`.pptx`)

```bash
# Fast conversion without external visual tools
npx tsx src/cli.ts convert evals/golden/ky_thuat_xung_mini.stage4a.json \
  -o /tmp/ky_thuat_xung_mini.pptx --skip-visuals --strict -v

# Full conversion with visual generation + cache
npx tsx src/cli.ts convert evals/golden/ky_thuat_xung_mini.stage4a.json \
  -o /tmp/ky_thuat_xung_mini.pptx --cache /tmp/visual-cache --strict -v
```

### 5. Automated Test Suite & Dual-ZIP Skill Packaging Check

```bash
# Run full Vitest suite (linter 12 gates, packager, CLI, schema, security)
npm test

# Verify v5.1.1 skill, manifests, SHA-256 schema sync & dual-ZIP contract without writing ZIPs
node scripts/pack-skill.mjs --check-only
```

> After `npm run build`, replace `npx tsx src/cli.ts` with `npx json2slides` (or `node dist/cli.js`). See [`../README.md`](../README.md) and [`../docs/README.md`](../docs/README.md) for full documentation.

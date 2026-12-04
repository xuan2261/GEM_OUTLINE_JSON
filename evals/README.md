# Golden Eval Set (`evals/golden/`)

Canonical Stage 4A Universal JSON fixtures aligned with `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/` (v4.3.0) and the `json2slides` TypeScript CLI.

## Fixtures

| File | Format | Slides | Expected Lint | Purpose |
|------|--------|-------:|---------------|---------|
| [`golden/batch1_he_thong_so_dem.stage4a.json`](golden/batch1_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` | 5 (`#1–5`) | `PASS` (0 errors, 0 warnings) | Authentic *Điện tử số — Chương 1* batch 1 (`title`, `check_previous_essay` → `check_previous_mcq`, `concept`, `diagram`) |
| [`golden/batch2_he_thong_so_dem.stage4a.json`](golden/batch2_he_thong_so_dem.stage4a.json) | Stage 4A batch `{ "slides": [...] }` | 4 (`#6–9`) | `PASS` (0 errors, 0 warnings) | Continuation batch 2 (`mechanism`/`flowchart`, `table`, `exercise`, `conclusion_guidance`); pairs with batch 1 for `merge` |
| [`golden/ky_thuat_xung_mini.stage4a.json`](golden/ky_thuat_xung_mini.stage4a.json) | Full deck (`deckName`, `totalSlides`, `slides`) | 6 (`#1–6`) | `PASS` (0 errors, 0 warnings) | Authentic *Kỹ thuật xung (K18000)* mini-deck testing `circuit` (`rc_lowpass`) + `table` visuals |
| [`golden/invalid_sample.stage4a.json`](golden/invalid_sample.stage4a.json) | Full deck (negative test) | 5 (`#1–5`) | `FAIL` (exit 1) | Deliberate violations: MCQ before Essay, invalid type `check_previous_essay_2`, invalid kind `icon`, empty `sources`, missing `altText`, `marginPx: 50`, short/empty `speakerNotes` |

## Commands

Run from repository root:

### 1. Lint with Automated GEM Output Linter

```bash
# Lint valid fixtures (strict mode, expects exit 0)
node scripts/lint-gem-output.mjs evals/golden/batch1_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/batch2_he_thong_so_dem.stage4a.json --strict
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict

# Lint negative fixture (expects exit 1)
node scripts/lint-gem-output.mjs evals/golden/invalid_sample.stage4a.json

# Machine-readable JSON report
node scripts/lint-gem-output.mjs evals/golden/ky_thuat_xung_mini.stage4a.json --strict --json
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

# Verify merged deck with linter
node scripts/lint-gem-output.mjs /tmp/he_thong_so_dem_merged.json --strict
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

> After `npm run build`, replace `npx tsx src/cli.ts` with `npx json2slides` (or `node dist/cli.js`).

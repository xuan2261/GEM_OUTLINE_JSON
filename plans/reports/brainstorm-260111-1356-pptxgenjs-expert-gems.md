# Brainstorm Report: PptxGenJS Expert Gems

**Date:** 2026-01-11
**Type:** POC Architecture Design
**Status:** Ready for Implementation Planning

---

## Problem Statement

Current pipeline (Gems EDU LectureHall JSON v4.0 → json2slides → PPTX) has multiple issues:
- Layout overflow (text overflows, overlaps, cuts)
- Invalid JSON output (can't run with json2slides)
- Poor element positioning
- Missing PptxGenJS features

**Goal:** Create a new Gems specialized in PptxGenJS that can:
- Receive valid Outline JSON
- Calculate precise layouts
- Generate executable PptxGenJS code
- Output editable .pptx files

---

## Evaluated Approaches

### Option A: Pure AI Layout
- AI outputs JSON with exact x/y/w/h positions
- **Pros:** Direct, single step
- **Cons:** LLMs are not calculators, high error rate

### Option B: Hybrid (AI + Engine)
- AI outputs semantic layout, json2slides calculates positions
- **Pros:** Stable, separation of concerns
- **Cons:** Less flexibility, need to enhance engine

### Option C: AI + Validation Loop ✅ (Selected base)
- AI outputs code → validate → if error, retry with error message
- **Pros:** Self-correcting, learns from errors
- **Cons:** Multiple roundtrips, may not converge

### Option D: Template-based
- Pre-define layout templates, AI fills content into slots
- **Pros:** Always valid, fast
- **Cons:** Limited flexibility, rigid

**Selected Approach:** Modified Option C - Two Gems in sequence with validation loops, outputting full PptxGenJS code.

---

## Final Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           PIPELINE V2.0                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Gems EDU LectureHall v4.0 (Content)                                    │
│           │                                                              │
│           ▼                                                              │
│  Outline JSON                                                            │
│           │                                                              │
│           ▼                                                              │
│  Local Validator ◄──► Gems EDU (error fix loop)                         │
│           │ ✓ Valid                                                      │
│           ▼                                                              │
│  NEW: PptxGenJS Expert Gems                                             │
│  (Layout calculation + Code generation)                                 │
│           │                                                              │
│           ▼                                                              │
│  PptxGenJS Code (.js)                                                   │
│           │                                                              │
│           ▼                                                              │
│  Local Runner ◄──► PptxGenJS Gems (error fix loop)                      │
│           │                                                              │
│           ▼                                                              │
│  Editable .PPTX                                                         │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Knowledge Package Design

### Structure
```
PptxGenJS_Expert_Knowledge/
├── 01-API-REFERENCE.md          # Curated from llms.txt
├── 02-TYPE-DEFINITIONS.md       # From pptxgenjs-types.d.ts
├── 03-LAYOUT-FORMULAS.md        # Position/size calculations
├── 04-EXAMPLES-BASIC.md         # Text, shapes, images
├── 05-EXAMPLES-ADVANCED.md      # Tables, charts, masters
├── 06-PATTERN-LIBRARY.md        # Common layout patterns
└── 07-SYSTEM-INSTRUCTIONS.md    # Prompt engineering
```

### Critical: Layout Formulas Document

```markdown
## Slide Dimensions (16:9)
- Width: 10 inches
- Height: 5.625 inches
- Safe margin: 0.5 inches

## Title Calculation
- Position: x=0.5, y=0.3
- Width: 9.0 inches (10 - 2*margin)
- Font: 36-46pt → Height: ~0.6 inches

## Body Text Area (after title)
- y = title_y + title_height + 0.2 (gap)
- y ≈ 0.3 + 0.6 + 0.2 = 1.1 inches
- Available height: 5.625 - 1.1 - 0.5 = 4.025 inches

## Text Estimation Formula
- Approximate width per character (Arial 22pt): 0.12 inches
- Max chars per line ≈ 9.0 / 0.12 ≈ 75 chars
- Line height (22pt): ~0.4 inches
```

---

## Technical Challenges & Mitigations

| Challenge | Risk Level | Mitigation Strategy |
|-----------|------------|---------------------|
| AI miscalculates positions | 🔴 High | Inject helper functions / conservative estimates |
| Code syntax errors | 🟡 Medium | ESLint pre-check + try/catch wrapper |
| Font metrics unknown to AI | 🔴 High | Character-width lookup tables + autoFit |
| API usage errors | 🟡 Medium | Type hints + comprehensive examples |
| Full presentation complexity | 🔴 High | A/B/C testing approaches |

### A/B/C Testing Plan
- **A: Inject helper functions** - AI code includes `calculate()` helpers
- **B: Runtime helpers** - Local runner provides helpers, AI just calls them
- **C: Pure AI + retry** - AI calculates everything, retry on errors

---

## Implementation Roadmap

| Phase | Task | Deliverable |
|-------|------|-------------|
| Phase 1 | Curate PptxGenJS knowledge package | 7 curated .md files |
| Phase 2 | Create PptxGenJS Expert Gems | Working Gems with system prompt |
| Phase 3 | Build local runner with validation | Node.js script with ESLint + sandbox |
| Phase 4 | Test with simple presentation | Title + 3 bullet slides |
| Phase 5 | A/B/C test helper approaches | Compare all 3 approaches |
| Phase 6 | Full presentation test | 10-15 slide deck |

---

## Success Criteria

1. ✅ Gems outputs syntactically correct PptxGenJS code
2. ✅ Code runs without runtime errors
3. ✅ Generated .pptx opens in PowerPoint/LibreOffice
4. ✅ No text overflow on any slide
5. ✅ All elements positioned within safe margins
6. ✅ 95%+ accuracy (less than 5% slides need manual adjustment)

---

## Key Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Output format | Full standalone .js script | Most expressive, directly executable |
| Gems relationship | Supplementary (2 Gems in sequence) | Separation of concerns |
| Layout approach | A/B/C testing | Need data to choose best approach |
| Granularity | Whole presentation | User preference for POC |
| Accuracy requirement | 95%+ | High quality target |

---

## Risks & Considerations

### High Risk Items
1. **Font metrics problem** - AI cannot know exact text width without rendering
2. **Calculation accuracy** - LLMs are notoriously bad at math
3. **Complex slides** - More elements = more positioning errors

### Mitigation Recommendations
1. Provide conservative layout rules (more space than needed)
2. Use autoFit/shrinkText as safety net
3. Include validation in runner to catch obvious errors
4. Build retry loop for self-correction

---

## Open Questions

1. **Security:** How to safely sandbox untrusted generated code?
2. **Caching:** Should generated code be cached for similar inputs?
3. **Versioning:** How to handle PptxGenJS version updates?
4. **Error taxonomy:** What error categories need different handling?

---

## Layout Calculation Strategy (Deep Dive)

### Selected: Hybrid 3-Layer Approach

| Layer | Purpose | Implementation |
|-------|---------|----------------|
| **1. Template Selection** | Quick match content to layout | 7 pre-defined templates (TITLE_ONLY, TITLE_BULLETS, TITLE_IMAGE_LEFT/RIGHT, TITLE_TABLE, TWO_COLUMN, TITLE_DIAGRAM) |
| **2. Size Estimation** | Verify content fits | Char-Width lookup table + Vietnamese factor (1.05) + 20% buffer |
| **3. Safety Net** | Prevent overflow | autoFit: true + shrinkText: true on ALL text elements |

### Character Width Reference (Arial)

| Font Size | Char Width | Line Height | Max Chars (9" width) |
|-----------|------------|-------------|----------------------|
| 18pt | 0.09" | 0.30" | 100 |
| 22pt | 0.11" | 0.37" | 81 |
| 28pt | 0.14" | 0.47" | 64 |
| 36pt | 0.18" | 0.60" | 50 |
| 46pt | 0.23" | 0.77" | 39 |

### Key Formulas

```javascript
// Minimum width for single-line text
min_width = char_count × char_width × 1.05 × 1.2  // Vietnamese + buffer

// Height for multi-line text
chars_per_line = floor(box_width / char_width)
lines_needed = ceil(char_count / chars_per_line)
height = lines_needed × line_height × 1.15  // 15% buffer

// Available body space after title (16:9)
body_y = title_y + title_height + 0.2  // gap
body_height = 5.625 - body_y - 0.5  // bottom margin
```

### Decision: AutoFit as Default

- **autoFit: true** enabled on all text elements
- Acceptable trade-off: font may shrink slightly if estimation was wrong
- Better than text overflow or truncation

### Created Artifact

**File:** `GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v4_0/LAYOUT_FORMULAS_v4_0.md`

Contents:
- 7 template definitions with exact positions
- Character width lookup table (14-46pt)
- Calculation formulas with JavaScript examples
- Default options (SAFE_TEXT_OPTIONS, TITLE_DEFAULTS, BODY_DEFAULTS)
- Common code patterns (bullets, two-level, image+caption)
- Constraints checklist

---

## Recommendation

**Proceed with POC.** The architecture is sound but requires careful implementation of:
1. Comprehensive knowledge package with layout formulas
2. Robust local runner with validation and error feedback
3. A/B/C testing to find optimal helper approach

The 95% accuracy target is ambitious but achievable with proper knowledge engineering and iterative refinement.

---

*Generated: 2026-01-11 | Brainstormer Agent*

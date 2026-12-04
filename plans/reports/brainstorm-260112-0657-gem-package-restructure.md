# Brainstorm Report: GEM_PRESENTATION_PACKAGE Restructure

> **Date:** 2026-01-12 | **Status:** Proposal Ready

---

## 1. Problem Statement

### Current State Analysis
- **32+ markdown files** across 4 directories (CURRENT_v4_0, CURRENT_v3_6_2, LEGACY_v3, SUPPORT)
- **80% duplication** between v3.6.2 and v4.0 (e.g., UNIVERSAL_JSON_TO_BANANA_JSON.md = 100% identical)
- **7+ files required** for Gem Knowledge upload → error-prone
- **Stage 2 (Outline/Coverage Gate)** not emphasized enough → users skip critical validation
- **LEGACY_v3** outdated, no longer needed

### Key Pain Points
1. Too many files to track and upload
2. Duplicate content causes confusion
3. Coverage Gate often bypassed before Stage 3
4. CLI tools in SUPPORT/ not thoroughly tested
5. HUONG_DAN_SU_DUNG_CHI_TIET.md duplicates info from other files

---

## 2. Requirements

### Must Have
- [ ] Consolidate ALL spec content (no content removal)
- [ ] 5-9 files maximum (user requirement)
- [ ] Flat modular structure (no deep nesting)
- [ ] Stage 2 Outline/Coverage Gate emphasized
- [ ] Archive v3.6.2 separately
- [ ] Clear Gem Knowledge upload list

### Nice to Have
- [ ] CLI tools remain functional
- [ ] Quick reference for prompts (copy-paste ready)
- [ ] Test workflow documented

---

## 3. Evaluated Approaches

### Option A: Minimal (1-2 files)
- **Description:** Single mega-file with everything
- **Pros:** Simplest, no missing files
- **Cons:** ~2000+ lines, hard to navigate
- **Verdict:** Rejected (too unwieldy)

### Option B: Core + Extensions (3+N)
- **Description:** 3 core files + optional extensions
- **Pros:** Minimal Gem upload
- **Cons:** Still requires understanding what's "core"
- **Verdict:** Considered

### Option C: Outline-First Pipeline (Stage-based)
- **Description:** Files organized by workflow stage
- **Pros:** Clear stage progression, Stage 2 emphasized
- **Cons:** Must switch files during workflow
- **Verdict:** Considered

### Option D: Flat Modular Complete (7 files) ⭐ SELECTED
- **Description:** 7 flat files covering all content
- **Pros:** Complete, organized, 4-5 Gem uploads, Stage 2 can be highlighted
- **Cons:** Requires merge work
- **Verdict:** **Selected by user**

---

## 4. Recommended Solution

### New Structure: Flat Modular Complete (7 files)

```
GEM_PRESENTATION_PACKAGE_v5/
│
├── 01_MASTER_SPEC.md              # ~1000 lines
│   ├── Universal Academic Spec (complete)
│   ├── Core Rules (critical + important + recommended)
│   ├── Execution Checklist
│   └── JSON Schema Reference
│
├── 02_PROMPTS_TEMPLATES.md        # ~300 lines
│   ├── Stage 1 Prompts (Content Map, KU, Glossary)
│   ├── Stage 2 Prompts (Coverage Matrix, Outline)
│   ├── Stage 3A Prompts (Universal JSON)
│   ├── Stage 3B Prompts (Banana-ready per-slide)
│   └── Fix/Regenerate commands
│
├── 03_DESIGN_SYSTEM.md            # ~400 lines
│   ├── Color Palettes (6 palettes)
│   ├── Typography Specifications
│   ├── Layout Formulas (positions, margins, ratios)
│   ├── WCAG Compliance
│   └── Accessibility Guide
│
├── 04_BANANA_MAPPING.md           # ~200 lines
│   └── Universal JSON → Banana JSON transformation
│
├── 05_TROUBLESHOOTING.md          # ~250 lines
│   ├── Common errors + fixes
│   ├── Coverage Gate failures
│   ├── Visual issues
│   ├── JSON validation errors
│   └── Gem output truncation
│
├── 06_EXAMPLES.md                 # ~300 lines
│   ├── Complete slide JSON examples (3-5 types)
│   ├── Visual specs examples (table, diagram, process)
│   └── Session template example
│
├── 07_QUICK_START.md              # ~100 lines (Entry point)
│   ├── Gem setup (3 steps)
│   ├── Workflow overview
│   ├── Files to upload to Gem Knowledge
│   └── CLI commands cheat sheet
│
├── tools/                         # CLI tools (kept as-is)
│   ├── package.json
│   ├── validate.js
│   ├── pipeline.js
│   ├── visual-library/
│   └── ...
│
└── _archive/                      # Old versions
    ├── v3.6.2/
    └── legacy/
```

### File Mapping Table

| Current File | New Location |
|--------------|--------------|
| UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md | 01_MASTER_SPEC.md |
| CORE_RULES_v4_0.md | 01_MASTER_SPEC.md |
| EXECUTION_CHECKLIST_v4_0.md | 01_MASTER_SPEC.md |
| LAYOUT_FORMULAS_v4_0.md | 03_DESIGN_SYSTEM.md |
| PROMPT_TEMPLATES_EDU_v4_0.md | 02_PROMPTS_TEMPLATES.md |
| prompt_templates_v4_0.txt | 02_PROMPTS_TEMPLATES.md |
| COLOR_PALETTES_v4_0.md | 03_DESIGN_SYSTEM.md |
| COLOR_SLIDES_GUIDE_v4_0.md | 03_DESIGN_SYSTEM.md |
| UNIVERSAL_JSON_TO_BANANA_JSON.md | 04_BANANA_MAPPING.md |
| GEM_SETUP_GUIDE_VI_v4_0.md | 07_QUICK_START.md |
| QUICK_START_PACKAGE_v4_0.md | 07_QUICK_START.md |
| TROUBLESHOOTING.md | 05_TROUBLESHOOTING.md |
| EXAMPLES.md | 06_EXAMPLES.md |
| ACCESSIBILITY_GUIDE.md | 03_DESIGN_SYSTEM.md (WCAG section) |
| HUONG_DAN_SU_DUNG_CHI_TIET.md | Distributed across files |
| CURRENT_v3_6_2/* | _archive/v3.6.2/ |
| LEGACY_v3/* | _archive/legacy/ |

---

## 5. Gem Knowledge Upload List

| # | File | Purpose | Required |
|---|------|---------|----------|
| 1 | 01_MASTER_SPEC.md | Core spec + rules + checklist | ✅ Yes |
| 2 | 02_PROMPTS_TEMPLATES.md | All stage prompts | ✅ Yes |
| 3 | 03_DESIGN_SYSTEM.md | Colors + Layout | ✅ Yes |
| 4 | 04_BANANA_MAPPING.md | JSON conversion | ✅ Yes |
| 5 | 06_EXAMPLES.md | Reference examples | Optional |

**Total: 4 required files** (down from 7+)

---

## 6. Workflow: Stage 2 Outline First

### Critical Emphasis: Coverage Gate

```
┌─────────────────────────────────────────────────────────────────┐
│                    GEM SLIDE WORKFLOW v5                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  STAGE 1: Content Map                                           │
│  ─────────────────────                                          │
│  Prompt: "RUN STAGE 1"                                          │
│  Output: Content Map + KU List + Glossary + FinalN              │
│  Validate: KU_count > 0, Glossary 15-40 terms                   │
│                                                                 │
│                           ↓                                     │
│                                                                 │
│  ⭐⭐⭐ STAGE 2: Outline (CRITICAL) ⭐⭐⭐                          │
│  ──────────────────────────────────                             │
│  Prompt: "RUN STAGE 2"                                          │
│  Output: Coverage Matrix + Full Outline                         │
│                                                                 │
│  ⚠️ HARD STOP IF: Pending KU > 0                                │
│                                                                 │
│  Validation Checklist:                                          │
│    □ Coverage Matrix Pending = 0                                │
│    □ Every slide has coveredKUs                                 │
│    □ Each session: MCQ + Essay + Purpose + Conclusion           │
│    □ Visual suggestions: mode + sourceAnchor                    │
│    □ Diagram/Table ratio ≥ 40%                                  │
│                                                                 │
│  Fix commands:                                                  │
│    "Add slide to cover KU-xx"                                   │
│    "Split Slide Y into 2 slides"                                │
│    "Move KU-xx from Slide A to Slide B"                         │
│                                                                 │
│  ⛔ DO NOT PROCEED TO STAGE 3 UNTIL ALL CHECKS PASS             │
│                                                                 │
│                           ↓                                     │
│                                                                 │
│  STAGE 3A: Universal JSON                                       │
│  ─────────────────────────                                      │
│  Prompt: "RUN STAGE 3A"                                         │
│  Output: JSON per-slide (batch 3-5)                             │
│  Validate: npx gem-validate slides.json                         │
│            Word count: 10-16 on-slide, 20-35 notes              │
│                                                                 │
│                           ↓                                     │
│                                                                 │
│  CONVERT: JSON → PowerPoint / Banana                            │
│  ─────────────────────────────────                              │
│  npx gem-pipeline slides.json --target both                     │
│  OR: Manual paste → Nano Banana                                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 7. Test Workflow

| ID | Test Case | Command/Action | Expected Result |
|----|-----------|----------------|-----------------|
| T1 | Stage 1 Output | "RUN STAGE 1" | KU List ≥ 10, Glossary 15-40 terms |
| T2 | Coverage Gate | Check Coverage Matrix | Pending = 0 |
| T3 | Session Template | Check outline | MCQ + Essay + Purpose + Conclusion per session |
| T4 | JSON Validation | `npx gem-validate slides.json` | PASS |
| T5 | Word Count | Random sample 5 slides | 10-16 / 20-35 words |
| T6 | Banana Conversion | `npx gem-pipeline --target banana` | Valid banana JSON |
| T7 | Visual Ratio | Quality Report | Diagram/Table ≥ 40% |

### CLI Test Commands

```bash
# Test 1: Validate JSON schema
npx gem-validate test-slides.json --verbose

# Test 2: Convert to Banana JSON
npx gem-convert test-slides.json --target banana -v

# Test 3: Full pipeline
npx gem-pipeline test-slides.json --target both

# Test 4: Visual library check
npx gem-visual categories
```

---

## 8. Implementation Considerations

### Phase 1: Merge Files
1. Create 01_MASTER_SPEC.md by merging SPEC + CORE_RULES + CHECKLIST
2. Create 03_DESIGN_SYSTEM.md by merging COLOR + LAYOUT + ACCESSIBILITY
3. Create 07_QUICK_START.md by merging setup guides
4. Copy remaining files with new names

### Phase 2: Archive Old Files
1. Create _archive/v3.6.2/ and move CURRENT_v3_6_2/*
2. Create _archive/legacy/ and move LEGACY_v3/*
3. Delete HUONG_DAN_SU_DUNG_CHI_TIET.md (distributed into new files)

### Phase 3: Test CLI Tools
1. Run npm install in tools/
2. Test gem-validate with sample JSON
3. Test gem-pipeline with sample JSON
4. Document any issues

### Phase 4: Update README
1. Update root README.md to reflect new structure
2. Update docs/ if needed

---

## 9. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Content lost during merge | High | Careful diff before/after merge |
| CLI tools break | Medium | Test before deleting old files |
| Users confused by new structure | Low | Clear QUICK_START.md entry point |
| Gem context limit exceeded | Medium | Monitor file sizes, split if needed |

---

## 10. Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Files to upload to Gem | 7+ | 4 |
| Total markdown files | 32+ | 7 + archive |
| Duplicate content | 80% | 0% |
| Stage 2 bypass rate | High | Low (with checklist enforcement) |

---

## 11. Unresolved Questions

1. **CLI Tools Testing:** Should we do a full test suite for CLI tools before restructure?
2. **Version Numbering:** Should new package be v5.0 or continue v4.x?
3. **Nano Banana Integration:** Need to verify banana JSON still works after merge
4. **Gem Context Limit:** Is 01_MASTER_SPEC.md (~1000 lines) too large for Gem Knowledge?

---

## 12. Next Steps

- [ ] User approval of this proposal
- [ ] Create implementation plan with `/plan:fast` or `/plan:hard`
- [ ] Execute file merge and restructure
- [ ] Test CLI tools
- [ ] Update documentation

---

*Report generated: 2026-01-12 06:57 | By: Solution Brainstormer Agent*

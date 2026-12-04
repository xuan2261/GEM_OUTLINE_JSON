# Phase 2: File Merge & Creation

## Context Links
- [Main Plan](./plan.md)
- [Phase 1: Preparation](./phase-01-preparation-archive.md)
- [Research: Merge Strategies](./research/researcher-01-merge-strategies.md)

---

## Overview

Merge source files into 7 target files following the mapping table. Apply merge workflow: concatenate → dedupe → normalize headings → add cross-references.

**Estimated effort:** 2 hours

---

## Key Insights

1. Use manual concatenation for controlled merge (no tools)
2. Normalize heading levels: Single H1 per file, H2 for major sections
3. Keep code blocks exactly as-is (no reformatting)
4. Add section separators (---) between merged content

---

## Requirements

- [ ] All content preserved (no loss)
- [ ] Heading levels normalized
- [ ] Duplicate content removed
- [ ] Internal cross-references added
- [ ] TOC at top of each file

---

## File Merge Matrix

| Target File | Source Files | Est. Lines |
|-------------|--------------|------------|
| 01_MASTER_SPEC.md | UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md + CORE_RULES_v4_0.md + EXECUTION_CHECKLIST_v4_0.md | ~1000 |
| 02_PROMPTS_TEMPLATES.md | PROMPT_TEMPLATES_EDU_v4_0.md + prompt_templates_v4_0.txt | ~300 |
| 03_DESIGN_SYSTEM.md | LAYOUT_FORMULAS_v4_0.md + COLOR_PALETTES_v4_0.md + COLOR_SLIDES_GUIDE_v4_0.md + ACCESSIBILITY_GUIDE.md | ~400 |
| 04_BANANA_MAPPING.md | UNIVERSAL_JSON_TO_BANANA_JSON.md | ~200 |
| 05_TROUBLESHOOTING.md | TROUBLESHOOTING.md (expand with common errors) | ~250 |
| 06_EXAMPLES.md | EXAMPLES.md (expand with more samples) | ~300 |
| 07_QUICK_START.md | QUICK_START_PACKAGE_v4_0.md + GEM_SETUP_GUIDE_VI_v4_0.md | ~100 |

---

## Implementation Steps

### Step 2.1: Create 01_MASTER_SPEC.md

**Structure:**
```markdown
# GEM Presentation Spec v5 - Master Specification

## Table of Contents
- [Universal Academic Spec](#universal-academic-spec)
- [Core Rules](#core-rules)
- [Execution Checklist](#execution-checklist)

---

## Universal Academic Spec
[Content from UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md]
- Adjust H1 → H2, H2 → H3

---

## Core Rules
[Content from CORE_RULES_v4_0.md]
- Section: Critical Rules
- Section: Important Rules
- Section: Recommended Rules

---

## Execution Checklist
[Content from EXECUTION_CHECKLIST_v4_0.md]
- Stage-by-stage validation steps
```

### Step 2.2: Create 02_PROMPTS_TEMPLATES.md

**Structure:**
```markdown
# Prompt Templates

## Table of Contents
- [Stage 1 Prompts](#stage-1-prompts)
- [Stage 2 Prompts](#stage-2-prompts)
- [Stage 3A Prompts](#stage-3a-prompts)
- [Stage 3B Prompts](#stage-3b-prompts)
- [Fix Commands](#fix-commands)

---

## Stage 1 Prompts
- Content Map prompt
- KU List prompt
- Glossary prompt

---

## Stage 2 Prompts
- Coverage Matrix prompt
- Outline Generation prompt

---

## Stage 3A Prompts
- Universal JSON generation

---

## Stage 3B Prompts
- Banana-ready per-slide

---

## Fix Commands
- Add slide for KU
- Split slide
- Move KU between slides
```

### Step 2.3: Create 03_DESIGN_SYSTEM.md

**Structure:**
```markdown
# Design System

## Table of Contents
- [Color Palettes](#color-palettes)
- [Color Slides Guide](#color-slides-guide)
- [Layout Formulas](#layout-formulas)
- [Accessibility](#accessibility)

---

## Color Palettes
[Content from COLOR_PALETTES_v4_0.md]
- 6 palette definitions

---

## Color Slides Guide
[Content from COLOR_SLIDES_GUIDE_v4_0.md]

---

## Layout Formulas
[Content from LAYOUT_FORMULAS_v4_0.md]
- Position calculations
- Margin rules
- Ratio specifications

---

## Accessibility
[Content from ACCESSIBILITY_GUIDE.md]
- WCAG compliance
- Contrast requirements
```

### Step 2.4: Create 04_BANANA_MAPPING.md

**Structure:**
```markdown
# Universal JSON to Banana JSON Mapping

## Table of Contents
- [Overview](#overview)
- [Field Mapping](#field-mapping)
- [Transformation Rules](#transformation-rules)
- [Examples](#examples)

[Content from UNIVERSAL_JSON_TO_BANANA_JSON.md]
```

### Step 2.5: Create 05_TROUBLESHOOTING.md

**Structure:**
```markdown
# Troubleshooting Guide

## Table of Contents
- [Coverage Gate Failures](#coverage-gate-failures)
- [JSON Validation Errors](#json-validation-errors)
- [Visual Issues](#visual-issues)
- [Gem Output Truncation](#gem-output-truncation)

[Content from TROUBLESHOOTING.md]
[Add common errors from HUONG_DAN_SU_DUNG_CHI_TIET.md]
```

### Step 2.6: Create 06_EXAMPLES.md

**Structure:**
```markdown
# Slide Examples

## Table of Contents
- [Complete Slide JSON](#complete-slide-json)
- [Visual Specs Examples](#visual-specs-examples)
- [Session Template](#session-template)

[Content from EXAMPLES.md]
[Add 3-5 slide type examples]
```

### Step 2.7: Create 07_QUICK_START.md

**Structure:**
```markdown
# Quick Start Guide

## Table of Contents
- [Gem Setup](#gem-setup)
- [Workflow Overview](#workflow-overview)
- [Files to Upload](#files-to-upload)
- [CLI Commands](#cli-commands)

---

## Gem Setup
[Content from GEM_SETUP_GUIDE_VI_v4_0.md - 3 steps]

---

## Workflow Overview
[Diagram from brainstorm report]

---

## Files to Upload
| File | Required |
|------|----------|
| 01_MASTER_SPEC.md | ✅ |
| 02_PROMPTS_TEMPLATES.md | ✅ |
| 03_DESIGN_SYSTEM.md | ✅ |
| 04_BANANA_MAPPING.md | ✅ |

---

## CLI Commands
[Cheat sheet from QUICK_START_PACKAGE_v4_0.md]
```

---

## Todo List

- [ ] Create 01_MASTER_SPEC.md (merge 3 files)
- [ ] Create 02_PROMPTS_TEMPLATES.md (merge 2 files)
- [ ] Create 03_DESIGN_SYSTEM.md (merge 4 files)
- [ ] Create 04_BANANA_MAPPING.md (copy + format)
- [ ] Create 05_TROUBLESHOOTING.md (expand)
- [ ] Create 06_EXAMPLES.md (expand)
- [ ] Create 07_QUICK_START.md (merge 2 files)
- [ ] Verify all content preserved
- [ ] Run markdown linter

---

## Success Criteria

| Criteria | Validation |
|----------|------------|
| 7 files created | `ls GEM_PRESENTATION_PACKAGE_v5/*.md` |
| Line count ≥ source | Compare total lines |
| No broken links | Check all internal anchors |
| TOC in each file | Visual inspection |
| Heading hierarchy | Single H1, proper H2-H4 |

---

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Content lost during merge | High | Diff before/after, line count check |
| Broken internal links | Medium | Test all anchor links |
| Heading level chaos | Low | Normalize during merge |
| File too large for Gem | Medium | Monitor 01_MASTER_SPEC.md size |

---

## Next Phase

After completion, proceed to [Phase 3: Enhancement & Validation](./phase-03-enhancement-validation.md)

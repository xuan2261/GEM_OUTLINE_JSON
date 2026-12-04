---
phase: 1
title: "Extract Generic Content to 04a_SLIDE_DESIGN_GENERIC.md"
status: completed
priority: P1
effort: 45m
---

# Phase 01: Extract Generic Content

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Dependencies:** None (first phase)
- **Source File:** `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_GEN_KB.md`

## Overview

Extract sections 1-15 (lines 1-569) from `04_SLIDE_GEN_KB.md` to new file `04a_SLIDE_DESIGN_GENERIC.md`.

## Key Insights

- Part A (Generic): Lines 1-569 (~540 lines, 43% of original)
- NO cross-references from sections 1-15 to sections 16-17
- Sections 1-15 are standalone, reusable for non-Gem projects
- Current header version: "v4.0.1"

## Requirements

### Functional
- Extract lines 1-569 verbatim (no content changes)
- Update header to reflect generic purpose
- Add footer with version info

### Non-Functional
- Maintain markdown formatting
- Keep all YAML code blocks intact
- Preserve table structures

## Related Code Files

| Action | File Path |
|--------|-----------|
| READ | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_GEN_KB.md` |
| CREATE | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04a_SLIDE_DESIGN_GENERIC.md` |

## Implementation Steps

### Step 1: Create new file with updated header

Replace original header (lines 1-6):
```markdown
# Slide Generation Prompt Knowledge Base v4.0.1

> Complete reference for crafting effective prompts for AI-powered slide generation (Google Slides Gemini, etc.)

---
```

With generic header:
```markdown
# Slide Design Knowledge Base v4.0.1 (Generic)

> Complete reference for crafting effective prompts for AI-powered slide generation.
> This file contains universal slide design principles (sections 1-15).
> For Gem-specific integration, see `04_SLIDE_GEN_KB.md` (sections 16-17).

---
```

### Step 2: Copy Table of Contents (lines 7-27)

Update TOC to only include sections 1-15:
```markdown
## Table of Contents

1. [Slide Types](#1-slide-types)
2. [Content Elements](#2-content-elements)
3. [Purpose & Audience](#3-purpose--audience)
4. [Visual Design](#4-visual-design)
5. [Tone & Voice](#5-tone--voice)
6. [Technical Specifications](#6-technical-specifications)
7. [Hierarchy & Spacing](#7-hierarchy--spacing)
8. [Animation & Transitions](#8-animation--transitions)
9. [Data Visualization](#9-data-visualization)
10. [Media & Imagery](#10-media--imagery)
11. [Accessibility](#11-accessibility)
12. [Branding](#12-branding)
13. [Presentation Context](#13-presentation-context)
14. [Speaker Support](#14-speaker-support)
15. [Localization](#15-localization)

---
```

### Step 3: Copy sections 1-15 content (lines 29-569)

Copy verbatim from line 29 (## 1. Slide Types) through line 569 (end of section 15).

### Step 4: Add footer

```markdown
---

*Slide Design Knowledge Base v4.0.1 (Generic)*
*For Gem-specific integration: see 04_SLIDE_GEN_KB.md*
*Last Updated: January 2026*
```

## Todo List

- [x] Read original file content (lines 1-569)
- [x] Create 04a_SLIDE_DESIGN_GENERIC.md with updated header
- [x] Copy sections 1-15 content verbatim
- [x] Update TOC (remove sections 16-17)
- [x] Add footer with cross-reference to Gem file
- [x] Verify line count (~570 lines) → 574 lines
- [x] Verify markdown formatting intact

## Success Criteria

- [x] New file exists at correct path
- [x] Header clearly states "Generic" purpose
- [x] Contains sections 1-15 only
- [x] TOC matches actual content
- [x] Footer references 04_SLIDE_GEN_KB.md
- [x] ~570 lines total → 574 lines (PASS)

## Risk Assessment

| Risk | Level | Mitigation |
|------|-------|------------|
| Content loss during copy | LOW | Verify line count before/after |
| Broken markdown tables | LOW | Visual inspection of tables |
| Missing code blocks | LOW | Grep for ``` before/after |

## Next Steps

After completion, proceed to [Phase 02: Trim Gem-Specific](./phase-02-trim-gem-specific.md)

---

*Phase 01 | Created: 2026-01-16*

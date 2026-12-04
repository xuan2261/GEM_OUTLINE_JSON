# Phase 2: Cross-Reference Optimization (Medium Risk)

**Priority:** P2 | **Status:** pending | **Effort:** 1.5h

## Overview

Add anchor IDs to MASTER_SPEC sections and replace duplicate content with markdown links. Reduces redundancy while maintaining navigability.

## Key Insights

- Duplicate VISUAL LOCK details in 01_MASTER + 04_SLIDE_GEN (~150 lines)
- Duplicate Design System in 01_MASTER + 04_GEN + 04a (~100 lines)
- Duplicate JSON schema in README + 01_MASTER + 02_PROMPTS (~100 lines)
- Gemini may not follow links between files - use strategic approach

## Requirements

### Functional
- Add HTML anchor IDs to major sections in MASTER_SPEC
- Replace duplicates with short summary + link
- Keep critical rules inline (Gem may not follow links)

### Non-Functional
- Links must be valid markdown
- Keep self-contained where Gem needs context

## Architecture

### Cross-Reference Strategy

```
MASTER_SPEC (Hub)
    |-- Section anchors: #section-1-coverage, #section-11-visual-lock, etc.
    |
    +-- 02_PROMPTS
    |   References: "See 01_MASTER_SPEC.md#section-X"
    |
    +-- 04_SLIDE_GEN_KB
    |   Section 17.5 VISUAL LOCK -> short summary + link
    |   Section 17.9 Design System -> short summary + link
    |
    +-- 04a_SLIDE_DESIGN_GENERIC
        Standalone (no changes needed)
```

### Hybrid Approach

| Content Type | Strategy |
|--------------|----------|
| Critical Gem rules | Keep inline (strategic duplication) |
| Reference details | Replace with link |
| Examples | Keep inline |
| Full schemas | Link to MASTER_SPEC |

## Related Code Files

| Action | File |
|--------|------|
| Modify | `01_MASTER_SPEC.md` - Add anchor IDs |
| Modify | `04_SLIDE_GEN_KB.md` - Reduce 17.5, 17.9 |
| Modify | `02_PROMPTS.md` - Add spec references |

## Implementation Steps

### Step 1: Add Anchor IDs to MASTER_SPEC

Add HTML anchors to major sections:

```markdown
# 1) MUC TIEU CHINH {#section-1-coverage}

# 11) VISUAL LOCK {#section-11-visual-lock}

# 15) DESIGN SYSTEM {#section-15-design-system}

# 16) OUTPUT FORMAT {#section-16-output-format}
```

Key anchors to add:
- `#section-1-coverage` - Coverage-First Philosophy
- `#section-4-pipeline` - Pipeline Steps
- `#section-6-check-previous` - Check-Previous MCQ
- `#section-8-slide-count` - Slide Count Policy
- `#section-11-visual-lock` - VISUAL LOCK
- `#section-13-guiding-questions` - Guiding Questions
- `#section-15-design-system` - Design System
- `#section-16-output-format` - JSON Schema

### Step 2: Reduce 04_SLIDE_GEN_KB Section 17.5

**Current:** Full VISUAL LOCK details (~80 lines)
**Target:** Short summary + link (~15 lines)

Replace with:
```markdown
### 17.5 VISUAL LOCK Integration

> Full spec: `01_MASTER_SPEC.md#section-11-visual-lock`

**Quick Reference:**
- Mode: `reproduce | reconstruct | conceptual`
- Fields: `visualSpec.mode`, `visualSpec.description`, `visualSpec.sourceRef`
- Rule: NEVER replace source visuals with generic icons

**Prompt snippet:**
```
visualSpec:
  mode: "[mode]"
  description: "[detailed description]"
  sourceRef: "[Figure X.Y]"
```
```

### Step 3: Reduce 04_SLIDE_GEN_KB Section 17.9

**Current:** Full Design System details (~60 lines)
**Target:** Short summary + link (~10 lines)

Replace with:
```markdown
### 17.9 Design System Enforcement

> Full spec: `01_MASTER_SPEC.md#section-15-design-system`

**Key Rules:**
- FONT: Sans-serif only, Vietnamese diacritics support
- COLOR: 4-color system (primary/secondary/accent/background)
- SAFE ZONE: 5% margin all sides, Content Border Zone 7.5% sides
- CONTRAST: Minimum 4.5:1 ratio
```

### Step 4: Add Spec References to 02_PROMPTS

Ensure each Stage prompt has reference line:
```markdown
> Ref: 01_MASTER_SPEC.md §X
```

Already present in current file - verify completeness.

## Todo List

- [ ] Add anchor ID to Section 1 (Coverage-First)
- [ ] Add anchor ID to Section 4 (Pipeline)
- [ ] Add anchor ID to Section 6 (Check-Previous)
- [ ] Add anchor ID to Section 8 (Slide Count)
- [ ] Add anchor ID to Section 11 (VISUAL LOCK)
- [ ] Add anchor ID to Section 13 (Guiding Questions)
- [ ] Add anchor ID to Section 15 (Design System)
- [ ] Add anchor ID to Section 16 (Output Format)
- [ ] Reduce 04_SLIDE_GEN_KB 17.5 to summary + link
- [ ] Reduce 04_SLIDE_GEN_KB 17.9 to summary + link
- [ ] Verify 02_PROMPTS has all spec references
- [ ] Test anchor links work in markdown preview

## Success Criteria

- [ ] All major MASTER_SPEC sections have anchor IDs
- [ ] 17.5 reduced from ~80 to ~15 lines
- [ ] 17.9 reduced from ~60 to ~10 lines
- [ ] Total reduction: ~115 lines
- [ ] Links valid in markdown preview

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Gem ignores links | Medium | Keep critical rules inline |
| Broken anchors | Low | Test in preview |
| Lost context | Medium | Keep quick reference summaries |

## Next Steps

Proceed to Phase 3: Structural Improvements

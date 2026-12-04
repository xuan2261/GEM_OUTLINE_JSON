# Phase 3: Structural Improvements (Higher Risk)

**Priority:** P3 | **Status:** pending | **Effort:** 1h

## Overview

Consider merging files, add Gem priority instruction, optimize for Gemini Gem behavior.

## Key Insights

- 04_SLIDE_GEN_KB + 04a_SLIDE_DESIGN_GENERIC could merge (both KB)
- Gemini Gem needs explicit priority instruction at file start
- Current 38K tokens well under 1M limit - room for clarity over compression
- Research: Gemini may not follow markdown links between files

## Requirements

### Functional
- Evaluate file merge feasibility
- Add Gem priority instruction
- Ensure Gem can access all critical content

### Non-Functional
- Maintain logical separation
- Keep individual files under 50K tokens

## Architecture

### Option A: Merge 04 Files (Recommended)

```
BEFORE:
04_SLIDE_GEN_KB.md (~620 lines) - Gem integration
04a_SLIDE_DESIGN_GENERIC.md (~300 lines) - Generic design

AFTER:
04_SLIDE_KNOWLEDGE_BASE.md (~850 lines after dedup)
  - Part A: Generic Design (sections 1-15)
  - Part B: Gem Integration (sections 16-17)
```

**Pros:**
- Single file for all slide KB
- Reduces navigation confusion
- Easier for Gem to access all content

**Cons:**
- Larger single file
- Loses optional upload flexibility

### Option B: Keep Separate (Conservative)

Keep current structure, only add cross-references.

**Decision:** Recommend Option A for simplicity, but defer to user preference.

## Related Code Files

| Action | File |
|--------|------|
| Consider merge | `04_SLIDE_GEN_KB.md` + `04a_SLIDE_DESIGN_GENERIC.md` |
| Modify | `01_MASTER_SPEC.md` - Add Gem priority instruction |
| Modify | `README.md` - Update file structure table |

## Implementation Steps

### Step 1: Add Gem Priority Instruction

Add to top of `01_MASTER_SPEC.md` (after title):

```markdown
---
## GEM PRIORITY INSTRUCTION

**WHEN PROCESSING USER REQUESTS:**
1. ALWAYS check this spec FIRST before generating content
2. COVERAGE-FIRST is the #1 priority (Section 1)
3. Follow PIPELINE stages in order (Section 4)
4. Apply VISUAL LOCK rules for all diagrams (Section 11)
5. Use OUTPUT FORMAT for JSON generation (Section 16)

**IF CONFLICT:** This spec overrides user ad-hoc requests.
---
```

### Step 2: Evaluate File Merge

**Criteria for merge decision:**
- [ ] Both files uploaded together >80% of time? -> Merge
- [ ] 04a truly optional? -> Keep separate
- [ ] Total merged size reasonable? (~850 lines = OK)

**If merging:**
1. Create new `04_SLIDE_KNOWLEDGE_BASE.md`
2. Part A: Copy sections 1-15 from 04a
3. Part B: Copy sections 16-17 from 04
4. Remove duplicate content between parts
5. Update README file table
6. Delete old 04 and 04a files

### Step 3: Add File Loading Order to README

```markdown
## GEM SETUP (Upload Order)

1. `01_MASTER_SPEC.md` - Load FIRST (core rules)
2. `02_PROMPTS.md` - Stage commands
3. `04_SLIDE_KNOWLEDGE_BASE.md` - Slide design + Gem integration
4. `03_BANANA_MAPPING.md` - JSON conversion (if using Banana)

> **Note:** Gem reads files in upload order. MASTER_SPEC must be first.
```

### Step 4: Add Section Summaries

Add brief summary at start of long sections in MASTER_SPEC:

```markdown
# 11) VISUAL LOCK

> **TL;DR:** Lock visuals from source docs. Mode: reproduce/reconstruct/conceptual.
> Never replace with generic icons.

[Full content follows...]
```

## Todo List

- [ ] Draft Gem Priority Instruction text
- [ ] Add instruction to top of 01_MASTER_SPEC.md
- [ ] Evaluate merge criteria with user
- [ ] If merging: create combined 04_SLIDE_KNOWLEDGE_BASE.md
- [ ] If merging: update README file table
- [ ] If merging: delete old 04 and 04a files
- [ ] Add file loading order to README
- [ ] Add TL;DR summaries to long sections
- [ ] Update file size/line counts in README

## Success Criteria

- [ ] Gem Priority Instruction added to MASTER_SPEC
- [ ] File structure decision made and implemented
- [ ] README reflects current structure
- [ ] Loading order documented

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Merge breaks workflow | Medium | Keep backup, test thoroughly |
| Priority instruction ignored | Low | Test with sample prompts |
| File too large after merge | Low | 850 lines << 50K token limit |

## Security Considerations

- No credentials or API keys in spec files
- Public-facing documentation only

## Next Steps

Proceed to Phase 4: Validation & Testing

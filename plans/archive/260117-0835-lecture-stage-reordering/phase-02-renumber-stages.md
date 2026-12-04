# Phase 02: Renumber Stages & Update Docs

**Parent:** [plan.md](./plan.md)
**Priority:** P1
**Status:** Complete (2026-01-17)
**Effort:** 1h

---

## Overview

Renumber tất cả Stage references trong LECTURE package:
- Stage 3A → Stage 4A
- Stage 3B → Stage 4B
- Stage 4 → Stage 3 (đã xử lý trong Phase 01)

## Requirements

### Functional
- [ ] Rename Stage 3A → Stage 4A throughout all docs
- [ ] Rename Stage 3B → Stage 4B throughout all docs
- [ ] Update pipeline diagrams
- [ ] Update summary tables
- [ ] Update cross-references

### Non-functional
- [ ] Maintain consistency across all 4 files
- [ ] No broken references

## Files to Modify

### 1. `02_PROMPTS.md` (Primary)

**Changes:**
- Line ~156: `## STAGE 3A` → `## STAGE 4A`
- Line ~236: `## STAGE 3B` → `## STAGE 4B`
- Line ~256: `## STAGE 4` → `## STAGE 3` (move section up)
- Update all `RUN STAGE 3A` → `RUN STAGE 4A`
- Update all `RUN STAGE 3B` → `RUN STAGE 4B`
- Update Quick Reference section

### 2. `README.md`

**Changes:**
- Pipeline diagram: Reorder Stage 3/4 boxes
- Summary table: Update stage numbers
- Quick Start: Update command references

### 3. `03_BANANA_MAPPING.md`

**Changes:**
- Update any references to Stage 3A/3B → 4A/4B

### 4. `01_MASTER_SPEC.md`

**Changes:**
- Update pipeline references if any
- Update stage numbering in any lists

## Implementation Steps

### Step 1: Update 02_PROMPTS.md

```markdown
# Before:
## STAGE 3A — UNIVERSAL JSON (BATCH 3-5 SLIDES)

# After:
## STAGE 4A — UNIVERSAL JSON (BATCH 3-5 SLIDES)
```

```markdown
# Before:
## STAGE 3B — BANANA-READY JSON (1 SLIDE)

# After:
## STAGE 4B — BANANA-READY JSON (1 SLIDE)
```

```markdown
# Before:
## STAGE 4 — SLIDE GENERATION PROMPTS (Optional)

# After:
## STAGE 3 — SLIDE GENERATION PROMPTS
```

### Step 2: Reorder Sections in 02_PROMPTS.md

New order:
1. STAGE 1 — CONTENT ANALYSIS
2. STAGE 1.1 — VISUAL INVENTORY
3. STAGE 2A — SKELETON & COVERAGE
4. STAGE 2B — CONTENT DETAIL
5. **STAGE 3 — SLIDE GENERATION PROMPTS** ← MOVED UP
6. **STAGE 4A — UNIVERSAL JSON** ← WAS 3A
7. **STAGE 4B — BANANA-READY JSON** ← WAS 3B

### Step 3: Update README.md Pipeline Diagram

```
Before:
╔═══════════════════════════════╗   ╔═══════════════════════════════════╗
║  STAGE 3A — UNIVERSAL JSON    ║   ║  STAGE 3B — BANANA-READY JSON    ║
...
╔════════════════════════════════════════════════════════════════════════╗
║  STAGE 4 — SLIDE GENERATION PROMPTS (Optional)                         ║

After:
╔════════════════════════════════════════════════════════════════════════╗
║  STAGE 3 — SLIDE GENERATION PROMPTS                                    ║
...
╔═══════════════════════════════╗   ╔═══════════════════════════════════╗
║  STAGE 4A — UNIVERSAL JSON    ║   ║  STAGE 4B — BANANA-READY JSON    ║
```

### Step 4: Update README.md Summary Table

```markdown
| Stage | Command | Spec Reference | Output | Gate |
|-------|---------|----------------|--------|------|
| **1** | `RUN STAGE 1` | §4 STEP A-E | Content Map, KU, Glossary, Coverage, FinalN | - |
| **1.1** | `RUN VISUAL INVENTORY` | §11.6 | Hình/Bảng + criticality | Optional |
| **2A** | `RUN STAGE 2A` | §4 STEP F | Skeleton + Coverage Update | **Pending = 0** |
| **2B** | `RUN STAGE 2B` | §4 STEP G | Full Content + Oral Notes | - |
| **3** | `RUN STAGE 3` | §16 (04_SLIDE_DESIGN) | Slide Prompts | GeneratePrompts=ON |
| **4A** | `RUN STAGE 4A` | §16.1 | Universal JSON (batch) | - |
| **4B** | `RUN STAGE 4B` | 03_BANANA_MAPPING | Banana-ready JSON | - |
```

### Step 5: Update 03_BANANA_MAPPING.md

Search and replace:
- "Stage 3A" → "Stage 4A"
- "Stage 3B" → "Stage 4B"
- "STAGE 3A" → "STAGE 4A"
- "STAGE 3B" → "STAGE 4B"

### Step 6: Update 01_MASTER_SPEC.md (if applicable)

Check for any Stage references and update accordingly.

## Todo List

- [x] 02_PROMPTS.md: Rename Stage 3A → 4A header
- [x] 02_PROMPTS.md: Rename Stage 3B → 4B header
- [x] 02_PROMPTS.md: Move Stage 4 → Stage 3 (reorder)
- [x] 02_PROMPTS.md: Update all command references
- [x] 02_PROMPTS.md: Update Quick Reference section
- [x] README.md: Update pipeline diagram
- [x] README.md: Update summary table
- [x] README.md: Update Quick Start commands
- [x] 03_BANANA_MAPPING.md: Update stage references
- [x] 01_MASTER_SPEC.md: Check and update if needed

## Validation Checklist

After renumbering, verify:
- [x] No remaining "Stage 3A" references (should be 4A)
- [x] No remaining "Stage 3B" references (should be 4B)
- [x] "Stage 4" only refers to 4A/4B (not old Stage 4)
- [x] Pipeline order correct: 1 → 1.1 → 2A → 2B → 3 → 4A/4B
- [x] All `RUN STAGE` commands match new numbering

## Success Criteria

- [x] All Stage 3A → 4A renumbered
- [x] All Stage 3B → 4B renumbered
- [x] Stage 4 (Slide Gen) → Stage 3 renumbered
- [x] Pipeline diagrams updated
- [x] Summary tables updated
- [x] No broken cross-references

## Next Steps

- After complete → Phase 03: Validation & Testing

---

*Phase created: 2026-01-17*

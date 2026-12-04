# Phase 3: Enhancement & Validation

## Context Links
- [Main Plan](./plan.md)
- [Phase 2: File Merge](./phase-02-file-merge.md)
- [Research: Stage Emphasis](./research/researcher-02-stage-emphasis.md)

---

## Overview

Add Stage 2 Coverage Gate emphasis with visual cues (⭐⭐⭐), create cross-references between files, verify all internal links work.

**Estimated effort:** 1 hour

---

## Key Insights

1. Stage 2 often skipped by users → need strong visual emphasis
2. Use ⭐⭐⭐ prefix + ⛔ symbol for Coverage Gate
3. Add callout boxes for critical checkpoints
4. Cross-reference between files for navigation

---

## Requirements

- [ ] Stage 2 Coverage Gate emphasized in 3+ files
- [ ] ⭐⭐⭐ symbols visible in TOC
- [ ] Callout boxes for hard stops
- [ ] Cross-file links working
- [ ] All internal anchors valid

---

## Implementation Steps

### Step 3.1: Add Stage 2 Emphasis to 01_MASTER_SPEC.md

Add to Execution Checklist section:

```markdown
## ⭐⭐⭐ Stage 2: Coverage Gate (CRITICAL) ⭐⭐⭐

> ⚠️ **HARD STOP** ⛔
> DO NOT proceed to Stage 3 until all checks pass!

### Coverage Gate Checklist
- [ ] Coverage Matrix shows Pending = 0
- [ ] Every slide has `coveredKUs` array
- [ ] Each session has MCQ + Essay + Purpose + Conclusion
- [ ] Visual suggestions include `mode` + `sourceAnchor`
- [ ] Diagram/Table ratio ≥ 40%

### Fix Commands
| Issue | Command |
|-------|---------|
| Missing KU coverage | "Add slide to cover KU-xx" |
| Slide too dense | "Split Slide Y into 2 slides" |
| Wrong KU assignment | "Move KU-xx from Slide A to Slide B" |

⛔ **ALL boxes must be checked before Stage 3**
```

### Step 3.2: Add Stage 2 Emphasis to 02_PROMPTS_TEMPLATES.md

Add after Stage 2 Prompts section:

```markdown
### ⛔ Coverage Gate Validation

After running Stage 2 prompts, verify:

```
IF Pending > 0:
   ❌ STOP - Run fix commands

IF Pending = 0:
   ✅ PROCEED to Stage 3
```

See [Coverage Gate Checklist](./01_MASTER_SPEC.md#coverage-gate-checklist) for full validation.
```

### Step 3.3: Add Stage 2 Emphasis to 07_QUICK_START.md

Add workflow diagram with visual emphasis:

```markdown
## Workflow Overview

```
┌─────────────────────────────────────────────┐
│           GEM SLIDE WORKFLOW v5             │
├─────────────────────────────────────────────┤
│                                             │
│  STAGE 1: Content Map                       │
│  → "RUN STAGE 1"                            │
│                                             │
│                    ↓                        │
│                                             │
│  ⭐⭐⭐ STAGE 2: Coverage Gate ⭐⭐⭐          │
│  → "RUN STAGE 2"                            │
│  ⛔ HARD STOP if Pending > 0                │
│                                             │
│                    ↓                        │
│                                             │
│  STAGE 3: JSON Generation                   │
│  → "RUN STAGE 3A" then "RUN STAGE 3B"       │
│                                             │
└─────────────────────────────────────────────┘
```

**⚠️ DO NOT skip Coverage Gate!**
See [full checklist](./01_MASTER_SPEC.md#coverage-gate-checklist).
```

### Step 3.4: Add Cross-File References

| In File | Add Reference To |
|---------|------------------|
| 01_MASTER_SPEC.md | → 02_PROMPTS_TEMPLATES.md for prompts |
| 01_MASTER_SPEC.md | → 03_DESIGN_SYSTEM.md for layout |
| 02_PROMPTS_TEMPLATES.md | → 01_MASTER_SPEC.md for rules |
| 03_DESIGN_SYSTEM.md | → 01_MASTER_SPEC.md for JSON schema |
| 05_TROUBLESHOOTING.md | → All files for solutions |
| 07_QUICK_START.md | → All 4 required files |

### Step 3.5: Verify All Internal Links

Run link check:
```bash
# Manual check: search for all [text](#anchor) patterns
grep -E '\[.*\]\(#.*\)' GEM_PRESENTATION_PACKAGE_v5/*.md

# Verify each anchor exists in target file
```

### Step 3.6: Add Navigation Footer to Each File

Add to bottom of each file:
```markdown
---

## Navigation

| Prev | Home | Next |
|------|------|------|
| [Previous File](./XX.md) | [Quick Start](./07_QUICK_START.md) | [Next File](./XX.md) |
```

---

## Todo List

- [ ] Add ⭐⭐⭐ Stage 2 section to 01_MASTER_SPEC.md
- [ ] Add Coverage Gate callout to 02_PROMPTS_TEMPLATES.md
- [ ] Add workflow diagram with ⛔ to 07_QUICK_START.md
- [ ] Add cross-file references (6 files)
- [ ] Verify all internal anchor links
- [ ] Add navigation footer to all 7 files
- [ ] Visual review of emphasis elements

---

## Success Criteria

| Criteria | Validation |
|----------|------------|
| Stage 2 emphasized | ⭐⭐⭐ visible in 3+ files |
| Callout boxes present | ⛔/⚠️ symbols in Stage 2 sections |
| Cross-references work | Click test all links |
| Navigation consistent | Footer in all 7 files |
| No broken anchors | grep + manual verification |

---

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Over-emphasis clutter | Low | Balance with readability |
| Broken cross-file links | Medium | Test after creation |
| Inconsistent anchor format | Low | Use kebab-case consistently |

---

## Next Phase

After completion, proceed to [Phase 4: Testing & Cleanup](./phase-04-testing-cleanup.md)

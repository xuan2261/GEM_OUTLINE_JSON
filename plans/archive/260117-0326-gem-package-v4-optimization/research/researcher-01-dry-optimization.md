# Research Report: DRY Optimization for GEM_LECTURE_PACKAGE_V4

**Date:** 2026-01-17 | **ID:** researcher-260117-0326

---

## Context Analysis

**Current State:**
- 6 files, ~4,300 lines total (~151KB)
- Identified redundancies:
  - `RUN STAGE` commands: 49 occurrences (36 in README, 13 in PROMPTS)
  - `Coverage Gate/Pending=0`: 30 occurrences across 3 files
  - `visualSpec/VISUAL LOCK`: 59 occurrences across 5 files
  - JSON schema fragments duplicated in MASTER_SPEC, README, PROMPTS

---

## 1. DRY Documentation Best Practices

### Key Findings
- **SSOT > DRY**: Single Source of Truth more meaningful than literal DRY
- Content reuse = create once, assemble for multiple outputs
- Modular content functions as central hub, eliminates duplicate work

### Recommended for GEM Package
| Content Type | SSOT Location | Reference Method |
|--------------|---------------|------------------|
| JSON Schema | `01_MASTER_SPEC.md §16` | Link to section |
| Stage Commands | `02_PROMPTS.md` | README links only |
| VISUAL LOCK spec | `01_MASTER_SPEC.md §11` | Other files reference |
| Design System | `01_MASTER_SPEC.md §15` | Remove from README |

---

## 2. Markdown Cross-Referencing Strategies

### Options Available
1. **Standard Links**: `[text](#section-anchor)` - works everywhere
2. **Transclusion** (MultiMarkdown): `{{file.md}}` - requires tooling
3. **MyST shorthand**: `@target` syntax - requires processor
4. **Bookdown**: `\@ref(type:label)` - R ecosystem only

### Recommendation for AI Gem Context
**Use standard markdown links** - Gemini Gems read raw markdown, no preprocessing.

```markdown
<!-- Instead of copy-pasting JSON schema -->
> Xem chi tiết JSON Schema tại [§16.1 Universal JSON](./01_MASTER_SPEC.md#161-universal-json-schema)
```

**Tradeoff**: Gemini may not follow links in Knowledge files → keep critical specs in MASTER_SPEC Instructions.

---

## 3. SSOT Patterns for Specs

### Pattern: Hub-and-Spoke
```
01_MASTER_SPEC.md (HUB)
├── All schemas defined here
├── All rules/constraints here
└── Version number here

02_PROMPTS.md ──────► references §4, §8, §11
03_BANANA_MAPPING.md ► references §16.1
04_SLIDE_GEN_KB.md ──► references §15
README.md ───────────► references all, no content duplication
```

### Practical Application
- **Define once in MASTER_SPEC**: Coverage Gate rule, Bullet Two-Tier, Visual Lock
- **Reference elsewhere**: "Theo §11.5 VISUAL LOCK trong 01_MASTER_SPEC.md"
- **Exception**: README may repeat critical commands for usability (copy-paste convenience)

---

## 4. Documentation Modularization Techniques

### Current Structure (Good)
```
01_MASTER_SPEC.md    → Core rules + JSON schema
02_PROMPTS.md        → Stage commands only
03_BANANA_MAPPING.md → Conversion logic only
04_SLIDE_GEN_KB.md   → Gem integration (§16-17)
04a_SLIDE_DESIGN.md  → Generic design (§1-15, optional)
README.md            → Quick start + index
```

### Optimization Actions
1. **README**: Remove inline JSON examples → link to MASTER_SPEC
2. **README**: Remove full command bodies → keep only "copy here" + link
3. **PROMPTS**: Already modular, minimal changes needed
4. **BANANA_MAPPING**: Keep self-contained (used independently)

### Estimated Reduction
| File | Current Lines | After Optimization | Reduction |
|------|---------------|-------------------|-----------|
| README.md | ~585 | ~350 | ~40% |
| 01_MASTER_SPEC.md | ~1,400 | ~1,400 | 0% (hub) |
| 02_PROMPTS.md | ~450 | ~400 | ~11% |
| Total | ~4,300 | ~3,600 | ~16% |

---

## 5. Version Consistency Management

### Problem
Version number appears in multiple places → drift risk.

### Solutions
1. **Single version declaration**: Only in `01_MASTER_SPEC.md` line 1
2. **Other files**: Reference "See MASTER_SPEC for current version"
3. **CHANGELOG**: Keep only in README.md (or separate CHANGELOG.md)

### Implementation
```markdown
<!-- README.md header -->
# GEM LECTURE PACKAGE
> Version: See [01_MASTER_SPEC.md](./01_MASTER_SPEC.md) | Updated: 2026-01-17
```

---

## Recommended Implementation Strategy

### Phase 1: Low-Risk Quick Wins
1. Remove duplicate JSON schema examples from README
2. Replace inline commands in README with links to PROMPTS
3. Consolidate version number to MASTER_SPEC only

### Phase 2: Structural Changes
1. Add anchor IDs to MASTER_SPEC sections for precise linking
2. Update cross-references in all files
3. Validate Gemini Gem still reads correctly (may need Instructions duplication)

### Phase 3: Validation
1. Test Gem with optimized package
2. Compare output quality before/after
3. Adjust if Gemini fails to follow references

---

## Key Tradeoffs

| Approach | Pros | Cons |
|----------|------|------|
| Full SSOT (links only) | Minimal redundancy, easy maintenance | Gemini may miss linked content |
| Strategic duplication | Gem reads everything | ~15-20% redundancy remains |
| Hybrid (current) | Balance | Requires discipline to sync |

**Recommendation**: Hybrid approach - SSOT for schema/rules, strategic duplication for critical commands in Gem Instructions.

---

## Unresolved Questions

1. Does Gemini Gem follow markdown links between Knowledge files?
2. Optimal Instructions vs Knowledge split for Gem compliance?
3. Should CHANGELOG stay in README or move to separate file?

---

## Sources

- [Documind - Technical Writing Best Practices](https://documind.chat)
- [42CoffeeCups - API Documentation](https://42coffeecups.com)
- [MyST Markdown Cross-References](https://mystmd.org)
- [Bookdown Cross-Referencing](https://bookdown.org)
- [W3Schools - JavaScript Modules](https://w3schools.com)
- [Android Developer Guide - Modularization](https://android.com)

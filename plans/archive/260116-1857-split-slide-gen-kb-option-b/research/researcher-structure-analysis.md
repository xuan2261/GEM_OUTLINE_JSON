# Structure Analysis: 04_SLIDE_GEN_KB.md

**File:** `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_GEN_KB.md`
**Total Lines:** 1252
**Version:** 4.0.1

---

## 1. Section Boundaries

### Part A: Generic Slide Design (§1-15)
| Boundary | Line | Content |
|----------|------|---------|
| **START** | 1 | `# Slide Generation Prompt Knowledge Base v4.0.1` |
| **END** | 569 | End of §15 (closing `---` after Localization) |

### Part B: Gem-Specific Integration (§16-17)
| Boundary | Line | Content |
|----------|------|---------|
| **START** | 571 | `## 16. Master Prompt Template` |
| **END** | 1252 | `*Version: 4.0.1...*` |

---

## 2. Section Headers with Line Numbers

### Generic Content (§1-15)
| § | Line | Title | Lines |
|---|------|-------|-------|
| 1 | 29 | Slide Types | 29-88 |
| 2 | 90 | Content Elements | 90-127 |
| 3 | 129 | Purpose & Audience | 129-171 |
| 4 | 173 | Visual Design | 173-211 |
| 5 | 213 | Tone & Voice | 213-243 |
| 6 | 245 | Technical Specifications | 245-299 |
| 7 | 301 | Hierarchy & Spacing | 301-336 |
| 8 | 338 | Animation & Transitions | 338-365 |
| 9 | 367 | Data Visualization | 367-395 |
| 10 | 397 | Media & Imagery | 397-434 |
| 11 | 436 | Accessibility | 436-470 |
| 12 | 472 | Branding | 472-489 |
| 13 | 491 | Presentation Context | 491-521 |
| 14 | 523 | Speaker Support | 523-549 |
| 15 | 551 | Localization | 551-569 |

### Gem-Specific Content (§16-17)
| § | Line | Title | Lines |
|---|------|-------|-------|
| 16 | 571 | Master Prompt Template | 571-637 |
| 17 | 639 | Gem Ecosystem Integration | 639-1225 |
| - | 1227 | Quick Reference Card | 1227-1252 |

---

## 3. Line Count Summary

| Part | Lines | Percentage |
|------|-------|------------|
| Header + TOC | 1-27 | 2% |
| §1-15 (Generic) | 29-569 | 43% (~540 lines) |
| §16-17 (Gem-specific) | 571-1252 | 55% (~680 lines) |

---

## 4. Cross-References Analysis

### References FROM §16-17 TO §1-15
| Location | Reference | Target |
|----------|-----------|--------|
| Line 651 | "See §17.4 for detailed mapping" | Internal to §17 |
| Line 655 | "(see §17.2)" | Internal to §17 |
| Line 659 | "See §17.5 for VISUAL LOCK" | Internal to §17 |
| Line 750 | "Reference: 01_MASTER_SPEC.md §15.8" | External file |

### References FROM §1-15 TO §16-17
**NONE FOUND** - §1-15 is self-contained, no forward references to §16-17.

### External References in §17
| Line | Reference |
|------|-----------|
| 643 | `01_MASTER_SPEC.md` (§4 Pipeline, §11 VISUAL LOCK, §15 Design System) |
| 750 | `01_MASTER_SPEC.md §15.8` |

---

## 5. Dependencies for Split

### Part A (Generic KB) - Independent
- No dependencies on §16-17
- TOC update needed: Remove lines 24-25 (§16-17 entries)
- Title update: Remove "v4.0.1" if making generic

### Part B (Gem Integration) - Depends on Part A
- Relies on prompt template concepts from §1-15
- References use "See §X" format (internal only)
- Need to add import reference to Part A

### Updates Required After Split

**File A: SLIDE_GEN_KNOWLEDGE_BASE.md**
1. Update TOC (lines 7-25): Remove §16-17 entries
2. Update footer version note
3. Keep lines 1-569

**File B: 04_SLIDE_GEN_KB.md (Gem-specific)**
1. Add header with reference to generic KB
2. Renumber §16 → §1, §17 → §2
3. Update internal cross-refs (§17.2, §17.4, §17.5 → §2.2, §2.4, §2.5)
4. Keep lines 571-1252

---

## 6. Recommended Split Points

```
Part A: Lines 1-569 → SLIDE_GEN_KNOWLEDGE_BASE.md
  - Generic slide design knowledge
  - Reusable across projects
  - No Gem-specific content

Part B: Lines 571-1252 → 04_SLIDE_GEN_KB.md
  - Master Prompt Template (§16)
  - Gem Ecosystem Integration (§17)
  - Quick Reference Card
```

---

## 7. Unresolved Questions

1. Should Quick Reference Card (lines 1227-1252) stay with Gem file or move to generic?
2. Master Prompt Template (§16) is semi-generic - confirm it should stay with Gem part?
3. Should renumbering happen (§16→§1) or keep original numbers for traceability?

---

*Generated: 2026-01-16 18:58*

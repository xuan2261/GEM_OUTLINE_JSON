# Research Report: Source Structure Analysis for 01_MASTER_SPEC.md Re-merge

**ID:** researcher-260113-0632-source-structure
**Date:** 2026-01-13

---

## 1. Executive Summary

| Metric | Current (01_MASTER_SPEC.md) | Source (v4.0_FULL.md) | Delta |
|--------|----------------------------|----------------------|-------|
| Total Lines | 687 | 789 | -102 |
| Sections | 18 + Core Rules + Checklist | 19 | Missing: Section 19 content |

**Key Finding:** Current file missing ~100 lines primarily from:
- Section 14 (Overlays) partial content
- Section 17 (Output Format) PHAN B JSON schema details
- Section 19 (Final Command) completely missing

---

## 2. Section-by-Section Comparison

### Current 01_MASTER_SPEC.md Structure

| Section | Title | Lines | Status |
|---------|-------|-------|--------|
| 0 | Role | 37-41 | Complete |
| 1 | Scope & Sources | 43-64 | Complete |
| 2 | Time Parsing Policy | 66-82 | Complete |
| 3 | Primary Goal - Coverage | 84-89 | Complete |
| 4 | Secondary Goals (4.1-4.6) | 91-146 | Complete |
| 5 | Slide Count Policy (5.1-5.7) | 148-213 | Complete |
| 6 | Design System (6.1-6.5) | 215-262 | Complete |
| 7 | Pedagogical Framework | 264-274 | Complete |
| 8 | Glossary & Term Consistency | 276-285 | Complete |
| 9 | Session Template Policy | 287-307 | Complete |
| 10 | Session Time Budget | 309-321 | Complete |
| 11 | Check-Previous Policy | 323-350 | Complete |
| 12 | Slide Types Library | 352-359 | Complete |
| 13 | Structured Visual Spec | 361-418 | Complete |
| 14 | Overlays Policy | 420-428 | **TRUNCATED** |
| 15 | Pipeline | 430-454 | Complete |
| 16 | Fit Check | 456-461 | Complete |
| 17 | Output Format | 463-472 | **TRUNCATED** |
| 18 | Advanced Controls | 474-481 | Complete |
| Core Rules | - | 485-559 | Complete |
| Execution Checklist | - | 563-673 | Complete |

### Source v4.0_FULL.md Structure

| Section | Title | Lines | Notes |
|---------|-------|-------|-------|
| 0 | VAI TRO (ROLE) | 12-15 | Same content |
| 1 | PHAM VI & NGUON | 17-37 | Same |
| 2 | TIME PARSING POLICY | 39-51 | Same |
| 3 | MUC TIEU SO 1 | 53-57 | Same |
| 4 | MUC TIEU PHU (4.1-4.4 + Bullet Two-tier + Density) | 59-104 | Same |
| 5 | SLIDE COUNT POLICY | 106-178 | Same |
| 6 | DESIGN SYSTEM | 180-224 | Same |
| 7 | FRAMEWORK SU PHAM | 226-235 | Same |
| 8 | GLOSSARY & TERM CONSISTENCY | 237-243 | Same |
| 9 | SESSION TEMPLATE POLICY | 245-265 | Same |
| 10 | SESSION TIME BUDGET | 267-278 | Same |
| 11 | CHECK-PREVIOUS POLICY | 280-321 | Same |
| 12 | THU VIEN KIEU SLIDE | 323-336 | Same |
| 13 | STRUCTURED VISUAL SPEC | 338-400 | Same |
| 14 | OVERLAYS (SIGNATURE + PAGE) | 402-455 | **FULL VERSION** |
| 15 | PIPELINE BAT BUOC | 457-507 | Same |
| 16 | FIT CHECK | 509-519 | Same |
| 17 | OUTPUT FORMAT | 521-657 | **FULL VERSION** |
| 18 | ADVANCED CONTROLS | 767-780 | Same |
| 19 | BAT DAU (FINAL COMMAND) | 782-788 | **MISSING IN CURRENT** |

---

## 3. Missing Content Detail

### 3.1 Section 14: Overlays (Lines 402-455 in source)

**Current (lines 420-428):** Only 9 lines, minimal policy
**Source has additional:**
- 14.1 Overlay khi bat (ON) - lines 410-436
- 14.1.1 Overlay chu ky schema
- 14.1.2 Overlay so trang schema
- 14.2 Chong chong cheo - lines 445-449
- 14.3 Override user - lines 451-455

**Missing lines:** ~45 lines (JSON schemas + collision rules)

### 3.2 Section 17: Output Format (Lines 521-657 in source)

**Current (lines 463-472):** Only lists 7 parts briefly
**Source has full:**
- PHAN 0: Content Map schema - lines 524-547
- PHAN 1: KU List format - lines 549-550
- PHAN 1.5: Glossary format - lines 552-553
- PHAN 2: Coverage Matrix - lines 555-557
- PHAN A: Markdown Outline full schema - lines 559-592
- PHAN B: JSON Per-Slide full schema - lines 594-657
- PHAN C: Metadata + Quality Report - lines 659-765

**Missing:** ~185 lines (full JSON schemas, field definitions)

### 3.3 Section 19: Final Command (Lines 782-788 in source)

**Completely missing in current file**

Content:
```
# 19) BAT DAU (FINAL COMMAND)
Khong hoi lai.
Uu tien so 1: OUTLINE phu tron kien thuc (Coverage Gate phai dat).
Xuat dung thu tu:
Content Map -> KU List -> Glossary -> Coverage Matrix -> Outline -> JSON -> Metadata+Quality.
Chi tao JSON sau khi Coverage Gate PASS (Pending=0).
```

---

## 4. Merge Point Recommendations

| Priority | Section | Action | Source Lines |
|----------|---------|--------|--------------|
| HIGH | 14 | Replace lines 420-428 with full overlay content | 402-455 |
| HIGH | 17 | Expand with full output format schemas | 521-657 |
| HIGH | 19 | Add new section before Core Rules | 782-788 |
| LOW | Core Rules | Keep as-is (v5 consolidation) | N/A |
| LOW | Checklist | Keep as-is (v5 consolidation) | N/A |

---

## 5. Recommended Merge Strategy

1. **Section 14 (Overlays):** Insert full content from source lines 402-455, adapting format to v5 style (### headers instead of ##)

2. **Section 17 (Output Format):** Insert full schemas from source lines 524-657, already partially present but truncated

3. **Section 19 (Final Command):** Insert between Section 18 and "---" separator before Core Rules

4. **Keep v5 additions:** Core Rules and Execution Checklist sections unique to v5 should remain

---

## Unresolved Questions

1. Was Section 14/17 truncation intentional (reduce redundancy) or accidental?
2. Should PHAN B JSON schema be kept inline or moved to separate reference doc?
3. Core Rules section duplicates some spec content - consolidate or keep both?

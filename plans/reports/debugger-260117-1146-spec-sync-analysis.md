# Spec Synchronization Analysis Report

**Report ID:** debugger-260117-1146-spec-sync-analysis
**Date:** 2026-01-17
**Analyzed Files:**
- `01_MASTER_SPEC.md` (SSOT - Source of Truth)
- `02_PROMPTS.md`
- `README.md`

---

## Executive Summary

| Category | Count |
|----------|-------|
| CRITICAL | 2 |
| WARNING | 4 |
| MINOR | 3 |

**Root Cause:** Field count claims and abbreviated summaries in 02_PROMPTS.md and README.md are not fully synced with MASTER_SPEC v4.2.1 after the addition of Self-reading and Guiding Questions policies.

---

## 1. VISUAL LOCK Fields (§11) Comparison

### Required Fields per MASTER_SPEC:

| # | Field | MASTER_SPEC | 02_PROMPTS | README | Status |
|---|-------|-------------|------------|--------|--------|
| 1 | mode | ✓ §11.1 | ✓ STAGE 4A | ✓ | OK |
| 2 | criticality | ✓ §11.6 | ✓ STAGE 4A | ✗ Missing | WARNING |
| 3 | sourceAnchor | ✓ §11.2 | ✓ STAGE 4A | ✓ | OK |
| 4 | kind | ✓ §11.7 | ✓ STAGE 4A | ✗ Missing | WARNING |
| 5 | description | ✓ §11.7 | ✓ STAGE 4A | ✗ Missing | WARNING |
| 6 | **renderDescription** | ✓ §11.6.1 (NEW) | ✓ STAGE 4A | ✓ validation | OK |
| 7 | altText | ✓ §11.8 | ✓ STAGE 4A | ✓ | OK |
| 8 | caption | ✓ §11.4 | ✓ STAGE 4A | ✗ Missing | MINOR |
| 9 | layoutIntent | ✓ §11.4 | ✓ STAGE 4A | ✗ Missing | MINOR |
| 10 | mustIncludeLabels | ✓ §11.3 | ✓ STAGE 4A | ✗ Missing | WARNING |
| 11 | mustNotInclude | ✓ §11.3 | ✓ STAGE 4A | ✗ Missing | WARNING |
| 12 | allowedSymbols | ✓ §11.3 | ✓ STAGE 4A | ✗ Missing | MINOR |
| 13 | assumptions | ✓ §11.3 | ✓ STAGE 4A | ✗ Missing | MINOR |
| 14 | validationChecklist | ✓ §11.5 | ✓ STAGE 4A | ✗ Missing | MINOR |
| 15 | **visualSpec._purpose** | ✓ §11.7 (NEW) | ✓ STAGE 4A | ✗ Missing | MINOR |
| 16 | **mermaidExport** | ✓ §11.9 (NEW, Optional) | ✓ STAGE 4A | ✗ Missing | MINOR |

### Analysis:
- **02_PROMPTS.md STAGE 4A**: Complete - all 16 fields present
- **02_PROMPTS.md EXPAND VISUAL SPEC**: Complete - lists 14 items explicitly
- **README.md**: Abbreviated summaries missing many fields

---

## 2. STYLE Fields (§15, §16.1) Comparison

### colorPalette Object:

| Field | MASTER_SPEC | 02_PROMPTS | README | Status |
|-------|-------------|------------|--------|--------|
| name | ✓ | ✓ | ✗ | MINOR |
| primary | #2E5266 | #2E5266 | ✗ | MINOR |
| secondary | #6E8898 | #6E8898 | ✗ | MINOR |
| accent | #9FB1BC | #9FB1BC | ✗ | MINOR |
| text | #2C3E50 | #2C3E50 | ✗ | MINOR |
| background | #FFFFFF | #FFFFFF | ✗ | MINOR |
| wcagStandard | AAA | AAA | ✗ | MINOR |

### typographyPt Object:

| Field | MASTER_SPEC | 02_PROMPTS | README | Status |
|-------|-------------|------------|--------|--------|
| h1 | 44 | 44 | ✗ | OK (not required) |
| h2 | 32 | 32 | ✗ | OK |
| h3 | 26 | 26 | ✗ | OK |
| body | 26 | 26 | ✗ | OK |
| bullets | 24 | 24 | ✗ | OK |
| caption | 20 | 20 | ✗ | OK |
| lineSpacing | 1.25 | 1.25 | ✗ | OK |

### layout Object:

| Field | MASTER_SPEC | 02_PROMPTS | README | Status |
|-------|-------------|------------|--------|--------|
| ratio | 16:9 | 16:9 | ✗ | OK |
| **marginPx** | **30** | **30** | ✓ CHANGELOG | **OK (SYNCED)** |
| maxBullets | 10 | 10 | ✗ | OK |
| preferredBullets | 7-8 | 7-8 | ✗ | OK |
| visualTextRatio | 60/40 | 60/40 | ✗ | OK |
| **signatureOverlay** | ✓ (NEW) | ✓ | ✓ CHANGELOG | **OK (SYNCED)** |

**Conclusion:** STYLE fields are properly synced in 02_PROMPTS.md. README only references via CHANGELOG.

---

## 3. marginPx Consistency Check

| Location | Value | Status |
|----------|-------|--------|
| MASTER_SPEC §15.5.0 | 30px uniform all sides | SSOT |
| 02_PROMPTS.md STAGE 3 | 30 (uniform all sides) | ✓ SYNCED |
| 02_PROMPTS.md STAGE 4A | marginPx: 30 | ✓ SYNCED |
| 02_PROMPTS.md CONSISTENCY CHECK | marginPx: 30 uniform all sides | ✓ SYNCED |
| README.md CHANGELOG v4.2.1 | "marginPx: 30 uniform all sides" | ✓ SYNCED |

**Conclusion:** marginPx is correctly synced across all files as 30px uniform.

---

## 4. STAGE 2B Field Count Analysis

### CRITICAL DISCREPANCY

**MASTER_SPEC §16 PHẦN A defines 18 fields:**

| # | Field | In MASTER_SPEC | In 02_PROMPTS | In README |
|---|-------|----------------|---------------|-----------|
| 1 | Title | ✓ | ✓ | ✓ |
| 2 | Slide type | ✓ | ✓ | ✓ |
| 3 | Session | ✓ | ✓ (combined) | ✓ (combined) |
| 4 | Section | ✓ | ✓ (combined) | ✓ (combined) |
| 5 | Covered KUs | ✓ | ✓ | ✓ |
| 6 | Learning objective | ✓ | ✓ | ✓ |
| 7 | **Self-reading hint** | ✓ | **✗ MISSING** | **✗ MISSING** |
| 8 | Bullets (On-slide) | ✓ | ✓ | ✓ |
| 9 | Notes elaboration | ✓ | ✓ | ✓ |
| 10 | **Guiding questions** | ✓ | **✗ MISSING** | **✗ MISSING** |
| 11 | Density level | ✓ | ✓ | ✓ |
| 12 | Definition box | ✓ | ✓ | ✓ (combined) |
| 13 | Remember box | ✓ | ✓ | ✓ (combined) |
| 14 | Key terms | ✓ | ✓ | ✓ (combined) |
| 15 | Mini-check/Common mistakes | ✓ | ✓ | ✓ |
| 16 | Visual suggestion | ✓ | ✓ | ✓ |
| 17 | Speaker notes | ✓ | ✓ | ✓ |
| 18 | Sources | ✓ | ✓ | ✓ |

### Issues Found:

| File | Claim | Actual Listed | Missing Fields |
|------|-------|---------------|----------------|
| 02_PROMPTS.md | "16 FIELDS" | 16 items | Self-reading hint, Guiding questions |
| README.md | "16 FIELDS" | 13 items | Self-reading hint, Guiding questions + others |

---

## 5. New v4.2.1 Fields Check

| Field | MASTER_SPEC | 02_PROMPTS | README | Status |
|-------|-------------|------------|--------|--------|
| renderDescription | ✓ §11.6.1 | ✓ STAGE 4A, EXPAND VISUAL | ✓ Validation | OK |
| signatureOverlay | ✓ §15.5.1 | ✓ STAGE 3, 4A | ✓ CHANGELOG | OK |
| visualSpec._purpose | ✓ §11.7 | ✓ STAGE 4A, EXPAND VISUAL | ✗ | MINOR |
| mermaidExport | ✓ §11.9 | ✓ STAGE 4A, EXPAND VISUAL | ✗ | MINOR |

---

## Discrepancy Summary

### CRITICAL (Must Fix)

| ID | Location | Issue | Fix Required |
|----|----------|-------|--------------|
| C1 | 02_PROMPTS.md STAGE 2B (line 128) | Claims "16 FIELDS" but missing Self-reading hint & Guiding questions | Update to "18 FIELDS" and add missing fields |
| C2 | README.md STAGE 2B (line 165) | Claims "16 FIELDS" but only lists 13 items | Update to "18 FIELDS" and add missing fields |

### WARNING (Should Fix)

| ID | Location | Issue | Recommendation |
|----|----------|-------|----------------|
| W1 | 02_PROMPTS.md STAGE 2B | Missing `selfReadingHint` field in numbered list | Add as field #7 |
| W2 | 02_PROMPTS.md STAGE 2B | Missing `guidingQuestions` field in numbered list | Add as field #10 |
| W3 | README.md QUY TẮC CỨNG #5 (line 207) | VISUAL LOCK summary too abbreviated | Add criticality, kind, mermaidExport |
| W4 | README.md validation checklist (line 219) | Missing mermaidExport mention | Add "(+ mermaidExport optional)" |

### MINOR (Nice to Fix)

| ID | Location | Issue | Note |
|----|----------|-------|------|
| M1 | README.md line 1 | Version shows "v4.2.0" | Should be "v4.2.1" |
| M2 | README.md VISUAL LOCK feature table | Very abbreviated | Acceptable for quick reference |
| M3 | README.md | Missing detailed STYLE color values | OK - references MASTER_SPEC |

---

## Recommended Fixes

### Fix for 02_PROMPTS.md STAGE 2B:

```markdown
## STAGE 2B — CONTENT DETAIL (SẢN PHẨM CHÍNH)

...

⚠️ MỖI SLIDE PHẢI CÓ ĐẦY ĐỦ 18 FIELDS:

1. Title
2. Slide type
3. Session
4. Section
5. Learning objective
6. Covered KUs
7. **Self-reading hint: true/false** (nếu true, ghi selfReadingNote)
8. Bullets (On-slide): 7-8 bullets, 10-16 từ/bullet
9. Notes elaboration: 20-35 từ/bullet
10. **Guiding questions: 1-2 câu hỏi gợi mở** (rhetorical/prediction/reflection...)
11. **Speaker Notes Script:** 80-120 từ, văn nói, có câu chuyển ý.
12. Density level
13. Definition box
14. Remember box
15. Key terms
16. Mini-check / Common mistakes
17. Visual suggestion (mode, criticality, sourceAnchor, kind, description, renderDescription, altText, visualSpec, mermaidExport optional)
18. Sources
```

### Fix for README.md STAGE 2B:

```markdown
### STAGE 2B — CONTENT DETAIL
**MỖI SLIDE PHẢI CÓ ĐẦY ĐỦ 18 FIELDS:**
1. Title
2. Slide type
3. Session
4. Section
5. Learning objective
6. Covered KUs
7. **Self-reading hint** (+ selfReadingNote nếu true)
8. Bullets (On-slide): 7-8 bullets
9. Notes elaboration: 20-35 từ/bullet
10. **Guiding questions** (1-2 câu)
11. **Speaker Notes Script:** 80-120 từ, văn nói.
12. Density level
13. Definition box
14. Remember box
15. Key terms
16. Mini-check / Common mistakes
17. Visual suggestion (mode, criticality, sourceAnchor, kind, description, renderDescription, altText, visualSpec)
18. Sources
```

---

## Verification Checklist

After fixes, verify:
- [ ] 02_PROMPTS.md STAGE 2B shows "18 FIELDS"
- [ ] 02_PROMPTS.md includes selfReadingHint field
- [ ] 02_PROMPTS.md includes guidingQuestions field
- [ ] README.md STAGE 2B shows "18 FIELDS"
- [ ] README.md version updated to v4.2.1
- [ ] All marginPx values remain 30px uniform

---

## Unresolved Questions

1. Should README.md contain detailed STYLE values or just reference MASTER_SPEC?
2. Is mermaidExport optional field required in README validation checklist?
3. Should 02_PROMPTS.md STAGE 3 include mermaidExport in visual template?

---

*Report generated by debugger agent | 2026-01-17 11:46*

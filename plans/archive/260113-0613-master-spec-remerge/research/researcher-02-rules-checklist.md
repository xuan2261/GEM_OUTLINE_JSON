# Research: CORE_RULES & EXECUTION_CHECKLIST Analysis

> **ID:** researcher-02 | **Date:** 2026-01-13 06:32

---

## 1. Summary

Analyzed v4.0 archive files against current 01_MASTER_SPEC.md (v5.0).
**Finding:** Most content already integrated. Only minor gaps remain.

---

## 2. CORE_RULES v4.0 - Key Content

### 2.1 Already in MASTER_SPEC
| Rule | Location in v5 |
|------|----------------|
| Coverage Gate | Section 3, Core Rules #1 |
| Bullet Two-Tier | Section 4.5, Core Rules #2 |
| Visual Lock | Section 13.0, Core Rules #3 |
| Session Template | Section 9, Core Rules #4 |
| Source Constraints | Section 1, Core Rules #5 |
| Pipeline 7 Steps | Section 15 |
| Glossary Lock | Section 8 |
| Design System | Section 6 |
| Density Ladder | Section 4.6 |

### 2.2 MISSING/INCOMPLETE in MASTER_SPEC

#### A. BATCH OUTPUT RULES (7.1) - PARTIALLY MISSING
v4.0 has explicit batch rules:
```
- Style Block on FIRST slide of each batch
- Batch Indicator: "Batch X complete. Slides Y-Z exported."
- Ratio Report: "Diagram/Table ratio: X% (target >=40%)"
```
**Status in v5:** Only mentions "batch 3-5 slides" but NO batch indicator format.

#### B. CITATION FORMAT (7.2) - INCOMPLETE
v4.0 explicit format:
```
CORRECT: "Content [cite: page_number]."
WRONG: [cite_start]...[cite_end]
WARNING: Gemini may auto-add [cite_start] - MUST REMOVE
```
**Status in v5:** Line 533-537 has basic format but MISSING the Gemini warning.

#### C. WORD COUNT VALIDATION WARNING
v4.0 Line 21: "WORD COUNT VALIDATION: Count words per bullet before JSON export"
**Status in v5:** Mentioned in Bullet Two-Tier but not as explicit checkpoint.

#### D. BUOI 1 EXCEPTION for CHECK-PREVIOUS
v4.0 Line 38: Session 1 can replace with "Kien thuc bo tro" but MUST have 1 MCQ warm-up.
**Status in v5:** NOT mentioned.

---

## 3. EXECUTION_CHECKLIST v4.0 - Key Content

### 3.1 Already in MASTER_SPEC
- Pre-Start Checks (line 591-594)
- Stage 1 Content Map/KU (line 596-617)
- Stage 2 Coverage Matrix (line 619-637)
- Stage 3 JSON Output (line 639-663)
- Final Gate conditions (line 665-674)

### 3.2 MISSING in MASTER_SPEC

#### A. BATCH OUTPUT RULES (H.1) - Line 100-103
```
- [ ] Style block on first slide of batch
- [ ] End batch with "Batch X complete. Slides Y-Z exported."
- [ ] Word count validated: 10-16 / 20-35
```

#### B. CITATION FORMAT CHECKPOINT (H.2) - Line 105-108
```
- [ ] NO [cite_start] or [cite_end]
- [ ] ONLY use format: "Content [cite: page]."
- [ ] Spot-check 2-3 bullets per batch
```

#### C. FINAL STEP MANDATORY (Line 154-163)
After last batch, MUST:
1. Create Quality Report
2. Calculate Diagram/Table ratio
3. Spot-check word count 3-5 random slides
4. Confirm all checkboxes PASS
5. Announce: "EXPORT COMPLETE - Coverage Gate PASS - X slides exported"

**Status in v5:** Quality Report table exists but NO mandatory final step procedure.

---

## 4. Integration Recommendations

### 4.1 Content to ADD

| Item | Add to Section | Priority |
|------|----------------|----------|
| Batch Indicator format | Core Rules #7 or Output Format | HIGH |
| Gemini citation warning | Core Rules #7 (Citation) | HIGH |
| Session 1 MCQ exception | Check-Previous Policy | MEDIUM |
| Final Step procedure | Execution Checklist end | HIGH |
| Citation spot-check | Execution Checklist H.2 | MEDIUM |

### 4.2 Where to Integrate

**Option A: Inline Integration (Recommended)**
- Add Batch Rules to Section 17 (Output Format) after line 471
- Add Gemini warning to Core Rules Section 7 (Citation) after line 537
- Add Session 1 exception to Section 11.1 after line 328
- Add Final Step to Execution Checklist after line 674

**Option B: Separate Section**
- Create new "## Batch & Export Protocol" section
- NOT recommended - increases fragmentation

### 4.3 Deduplication Notes

| Duplicate Area | Action |
|----------------|--------|
| FAIL-SAFES checklist (v4 line 177-188) | Already in Final Gate - SKIP |
| 7 checkbox items | Identical to v5 line 665-674 - SKIP |
| Quality Report table | v5 has expanded version - KEEP v5 |

---

## 5. Specific Text to Add

### 5.1 Add to Section 17 (after "batch 3-5 slides"):
```markdown
#### 17.1 Batch Output Rules
- Include `colorPalette` + `typographyPt` on FIRST slide of each batch
- End each batch: `"Batch X complete. Slides Y-Z exported."`
- Quality Report MUST include: `"Diagram/Table ratio: X% (target >=40%)"`
```

### 5.2 Add to Core Rules #7 (Citation):
```markdown
**WARNING:** Gemini may auto-add `[cite_start]` tags - YOU MUST REMOVE THEM.
Only keep `[cite: xxx]` format at end of sentence.
```

### 5.3 Add to Section 11.1 (Check-Previous):
```markdown
**SESSION 1 EXCEPTION:** If first session of course, may replace with "Kien thuc bo tro"
but MUST still have at least 1 MCQ slide for warm-up.
```

### 5.4 Add to Execution Checklist (after Final Gate):
```markdown
### Final Step - MANDATORY (After Last Batch)
1. [ ] Create Quality Report (JSON or Table)
2. [ ] Calculate Diagram/Table ratio (%)
3. [ ] Spot-check word count 3-5 random slides
4. [ ] Confirm all checkboxes PASS
5. [ ] Announce: **"EXPORT COMPLETE - Coverage Gate PASS - X slides exported"**

DO NOT wait for user to ask - AUTO-OUTPUT Quality Report after last batch.
```

---

## 6. Summary Table

| Source File | Total Items | Already in v5 | To Add |
|-------------|-------------|---------------|--------|
| CORE_RULES_v4_0.md | 14 rules | 11 | 3 |
| EXECUTION_CHECKLIST_v4_0.md | 50+ checks | 45+ | 5 |

**Net addition:** ~20-30 lines of content.

---

## Unresolved Questions

1. Should Batch Indicator be mandatory or optional?
2. Citation spot-check frequency: every batch or random?
3. Session 1 exception - apply to ALL courses or only multi-session?

---

*Report complete. Ready for merge implementation.*

# Brainstorm Report: 01_MASTER_SPEC.md Re-merge Strategy

> **Date:** 2026-01-13 | **Type:** Content Gap Analysis & Re-merge Plan

---

## Problem Statement

`01_MASTER_SPEC.md` (v5) thiếu ~40% critical content từ source files gốc:
- UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md (788 lines)
- CORE_RULES_v4_0.md (193 lines)
- EXECUTION_CHECKLIST_v4_0.md (168 lines)

Current merged file: 686 lines - thiếu nhiều rules quan trọng cho Gem operation.

---

## Content Gap Analysis

| Content | Source | Current | Priority |
|---------|--------|---------|----------|
| Time-based sizing formulas | ✅ Full | ❌ Missing | CRITICAL |
| SlidePerSessionTime calculation | ✅ | ❌ | CRITICAL |
| Full JSON Schema (pacing, overlays) | ✅ 789 lines | Condensed | CRITICAL |
| BATCH OUTPUT RULES | ✅ | ❌ | IMPORTANT |
| CITATION FORMAT (correct examples) | ✅ | ⚠️ Partial | IMPORTANT |
| Visual Lock subsections | ✅ | ❌ | MEDIUM |
| Slide Types detailed rules | ✅ | ❌ | MEDIUM |
| Overlays override options | ✅ | ❌ | LOW |

### Missing Content Details

#### 1. Time-based Sizing (CRITICAL)
From Section 5.4 in source:
```
- SlidePerSessionTime = ceil(sessionMinutes / avgMinutesPerSlideWeighted)
- clamp an toàn: min 20, max 45 slide/buổi
- TotalSlidesTime = tổng SlidePerSessionTime của tất cả buổi
```
Current file has basic formulas but missing weighted average + clamp rules.

#### 2. BATCH OUTPUT RULES (IMPORTANT)
From CORE_RULES 7.1:
```
- Style Block: colorPalette + typographyPt on FIRST slide of each batch
- Batch Indicator: "Batch X complete. Slides Y-Z exported."
- Ratio Report: "Diagram/Table ratio: X% (target ≥40%)"
```

#### 3. CITATION FORMAT (IMPORTANT)
From CORE_RULES 7.2:
```
✅ ĐÚNG: "Nội dung văn bản [cite: số_trang]."
✅ ĐÚNG: "Độ tin cậy cao, chống nhiễu tốt [cite: 166, 207]."
❌ SAI: [cite_start]"Nội dung [cite: xxx]."
LƯU Ý: Gemini có thể tự thêm [cite_start] - PHẢI LOẠI BỎ
```

#### 4. Visual Lock Subsections (MEDIUM)
From Section 13.0:
- 13.0.4 layoutIntent & caption
- 13.0.5 validationChecklist (3-6 items)
- 13.0.6 criticality (high|medium|low)

#### 5. Full JSON Schema (CRITICAL)
Missing fields per slide (lines 600-657 in source):
```json
{
  "pacing": { "suggestedMinutes": 2.5, "basis": "..." },
  "overlays": [] | null,
  "visual": {
    "criticality": "high|medium|low",
    "caption": "...",
    "layoutIntent": { "twoColumn": true, "visualPercent": 60, "captionPosition": "below_visual" },
    "validationChecklist": [...]
  }
}
```

---

## Recommended Approach: Structured Re-merge

### Strategy: Section-by-Section Merge

**Phase 1: Identify Merge Points**
1. Map current sections to source sections
2. Mark insertion points for missing content
3. Preserve existing structure

**Phase 2: Content Integration**
| Section | Action |
|---------|--------|
| 5.4 Time-based sizing | ADD weighted avg + clamp formulas |
| 13.0 Visual Lock | ADD subsections 13.0.4-13.0.6 |
| 17 Output Format | ADD BATCH OUTPUT RULES |
| 17 Output Format | ADD CITATION FORMAT details |
| 17 Output Format | EXPAND JSON Schema |
| 12 Slide Types | ADD per-type detailed rules |
| 14 Overlays | ADD override options |

**Phase 3: Validation**
- Verify all CRITICAL content included
- Check no duplicate sections
- Validate JSON schema completeness

### File Structure After Merge

```
01_MASTER_SPEC.md (~850-900 lines estimated)
├── 0-4: Role, Scope, Time Parsing, Goals
├── 5: Slide Count Policy (EXPANDED: time formulas)
├── 6: Design System
├── 7: Pedagogical Framework
├── 8: Glossary Lock
├── 9-11: Session Template, Time Budget, Check-Previous
├── 12: Slide Types Library (EXPANDED: per-type rules)
├── 13: Structured Visual Spec (EXPANDED: lock subsections)
├── 14: Overlays Policy (EXPANDED: override options)
├── 15-16: Pipeline, Fit Check
├── 17: Output Format (EXPANDED: batch rules, citation, full schema)
├── 18: Advanced Controls
├── Core Rules (consolidated)
└── Execution Checklist (consolidated)
```

---

## Implementation Considerations

### Risks
1. **Token limit**: Merged file may exceed optimal size for Gem context
   - Mitigation: Keep sections modular, use cross-references
2. **Redundancy**: Some content in Core Rules duplicates main spec
   - Mitigation: Consolidate, remove duplicates, keep authoritative version

### Success Metrics
- [ ] All CRITICAL content from gap analysis included
- [ ] JSON Schema complete with all fields
- [ ] BATCH OUTPUT RULES present
- [ ] CITATION FORMAT with correct/incorrect examples
- [ ] Visual Lock with all subsections
- [ ] File passes Gem validation (no missing field errors)

---

## Source Files Reference

| File | Path | Lines |
|------|------|-------|
| Current | GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md | 686 |
| Source Spec | _archive/v4.0/UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md | 788 |
| Core Rules | _archive/v4.0/CORE_RULES_v4_0.md | 193 |
| Checklist | _archive/v4.0/EXECUTION_CHECKLIST_v4_0.md | 168 |

---

## Next Steps

1. **Create implementation plan** - detailed merge instructions
2. **Execute re-merge** - section by section
3. **Validate** - check all gaps filled
4. **Test** - verify Gem accepts complete spec

---

## Unresolved Questions

1. Should Core Rules + Execution Checklist remain separate sections or fully integrate into main spec sections?
2. Is there a token limit concern for Gem Knowledge upload?

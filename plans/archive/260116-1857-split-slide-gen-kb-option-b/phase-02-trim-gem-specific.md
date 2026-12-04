---
phase: 2
title: "Trim Gem-Specific Content + Update §17 with v4.2.0 Fields"
status: completed
priority: P1
effort: 60m
---

# Phase 02: Trim Gem-Specific Content + Update §17

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Dependencies:** [Phase 01](./phase-01-extract-generic-content.md) must complete first
- **Target File:** `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_GEN_KB.md`
- **Validation:** Scope expanded to include §17 updates (2026-01-16)

## Overview

Update `04_SLIDE_GEN_KB.md` to:
1. Contain only Gem-specific content (sections 16-17)
2. **NEW:** Add missing fields from v4.2.0 to §17 (contentBorderZone, signatureZone, guidingQuestions, selfReadingHint)

## Key Insights

- Part B (Gem-specific): Lines 571-1252 (~680 lines, 55% of original)
- Section 16: Master Prompt Template (lines 571-636)
- Section 17: Gem Ecosystem Integration (lines 639-1224)
- Quick Reference Card (lines 1227-1252): Gem-specific, keep here
- Internal refs within section 17 (17.2, 17.4, 17.5): all self-contained

## Requirements

### Functional
- Remove sections 1-15 (lines 1-569)
- Keep sections 16-17 + Quick Reference Card
- Update header to reference 04a for generic content
- Update version to v4.0.2 (reflects structural change)

### Non-Functional
- Maintain section numbering (16, 17) for backward compatibility
- Keep all internal cross-references intact

## Related Code Files

| Action | File Path |
|--------|-----------|
| MODIFY | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_GEN_KB.md` |
| REFERENCE | `d:/NCKH_2025/GEM_OUTLINE_JSON/GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04a_SLIDE_DESIGN_GENERIC.md` |

## Implementation Steps

### Step 1: Create new header (replace lines 1-27)

New header content:
```markdown
# Slide Generation KB — Gem Integration v4.0.2

> Gem-specific integration for AI-powered slide generation.
> **Prerequisites:** For generic slide design principles (sections 1-15), see `04a_SLIDE_DESIGN_GENERIC.md`.

---

## Table of Contents

16. [Master Prompt Template](#16-master-prompt-template)
17. [Gem Ecosystem Integration](#17-gem-ecosystem-integration)
    - 17.1 Core Concept Mapping
    - 17.2 Slide Type Mapping
    - 17.3 Bullet Two-Tier Integration
    - 17.4 SubjectType Mapping
    - 17.5 VISUAL LOCK Integration
    - 17.6 Session Template Integration
    - 17.7 Density Level Integration
    - 17.8 Coverage & KU Tracking
    - 17.9 Design System Enforcement
    - 17.10 Complete Prompt Example
    - 17.11 Batch Processing Guidelines
    - 17.12 Troubleshooting
    - 17.13 Quick Reference Checklist
18. [Quick Reference Card](#quick-reference-card)

---
```

### Step 2: Keep sections 16-17 content (lines 571-1224)

Keep verbatim from line 571 (## 16. Master Prompt Template) through line 1224 (end of section 17.13).

### Step 3: Keep Quick Reference Card (lines 1227-1252)

Keep verbatim. This section is Gem-specific (references Essential Fields for Gem pipeline).

### Step 4: Update footer (lines 1250-1252)

Update to:
```markdown
---

*Last Updated: January 2026*
*Version: 4.0.2 — Split from generic content (see 04a_SLIDE_DESIGN_GENERIC.md)*
```

## Todo List

- [ ] Backup original file content
- [ ] Create new header with prerequisite reference
- [ ] Update TOC to show sections 16-18 only
- [ ] Remove sections 1-15 (lines 29-569)
- [ ] Keep sections 16-17 verbatim
- [ ] Keep Quick Reference Card
- [ ] **NEW:** Update §17.9 with contentBorderZone + signatureZone
- [ ] **NEW:** Add §17.14 Guiding Questions Mapping
- [ ] **NEW:** Add §17.15 Self-Reading Slides Mapping
- [ ] Update footer with version bump
- [ ] Verify line count (~750 lines after additions)
- [ ] Verify internal refs (17.2, 17.4, 17.5) still work

## NEW: §17 Updates (v4.2.0 Fields)

### §17.9 Design System Enforcement — Add to existing section

Add after current layout specs:
```markdown
### Layout Extensions (v4.2.0)

**Content Border Zone:**
```yaml
contentBorderZone:
  topPx: 40      # Header zone
  bottomPx: 60   # Signature/footer overlay
  leftPx: 50     # Print/projection safe
  rightPx: 50    # Print/projection safe
```

**Signature Reserved Zone:**
```yaml
signatureZone:
  enabled: true
  position: bottom-right
  widthPx: 200
  heightPx: 60
  reserved: true  # No important content here
```
```

### §17.14 Guiding Questions Mapping (NEW subsection)

Add after §17.13:
```markdown
### 17.14 Guiding Questions Mapping

Map Gem `guidingQuestions` to prompt sections:

| Gem Field | Prompt Section | Format |
|-----------|----------------|--------|
| `guidingQuestions[].type` | Question category | rhetorical/prediction/reflection/comparison/application/critical/connection/curiosity/deeper |
| `guidingQuestions[].question` | Question text | Vietnamese |
| `guidingQuestions[].purpose` | Why ask | Dẫn dắt/Kích thích/Liên kết |
| `guidingQuestions[].timing` | When to ask | before_explain/after_diagram/before_recap |

**Prompt Integration:**
```
📝 CONTENT
• Guiding Questions:
  - (rhetorical, before_explain): "Tại sao cache lại nhanh hơn RAM?"
  - (prediction, after_diagram): "Nếu L1 cache miss, điều gì xảy ra?"

🎤 SPEAKER NOTES
• Guiding Question Timing:
  - [Đặt câu hỏi] → [Dừng 5-10s] → [Gọi 1-2 SV] → [Kết nối với slide]
```

**Minimum Requirement:** ≥30% slides có guidingQuestions
```

### §17.15 Self-Reading Slides Mapping (NEW subsection)

Add after §17.14:
```markdown
### 17.15 Self-Reading Slides Mapping

Map Gem `selfReadingHint` to prompt sections:

| Gem Field | Prompt Section | Format |
|-----------|----------------|--------|
| `selfReadingHint` | Slide metadata | true/false |
| `selfReadingNote` | Speaker Notes | Special format |

**When `selfReadingHint: true`:**
```
📌 IDENTIFICATION
• Self-Reading: YES (Sinh viên tự đọc tại nhà)

🎤 SPEAKER NOTES
📚 TỰ HỌC:
- Đọc kỹ diagram/bảng...
- So sánh với slide X...
- Chuẩn bị câu hỏi cho buổi sau...
- Tham khảo thêm: [nguồn]
```

**Minimum Requirement:** ≥10% slides có selfReadingHint=true
```

## Success Criteria

- [ ] File contains sections 16-17 + Quick Reference only
- [ ] Header references 04a_SLIDE_DESIGN_GENERIC.md
- [ ] TOC accurate (3 main entries)
- [ ] Internal section refs intact
- [ ] Version updated to 4.0.2
- [ ] ~700 lines total (down from 1252)

## Risk Assessment

| Risk | Level | Mitigation |
|------|-------|------------|
| Breaking internal refs | LOW | Section numbers preserved |
| Loss of Quick Reference | LOW | Explicitly included in plan |
| External refs broken | MEDIUM | Phase 03 handles this |

## Next Steps

After completion, proceed to [Phase 03: Update Cross-References](./phase-03-update-cross-references.md)

---

*Phase 02 | Created: 2026-01-16*

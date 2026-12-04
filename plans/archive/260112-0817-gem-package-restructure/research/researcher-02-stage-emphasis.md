# Stage 2 Emphasis Patterns Research

## Executive Summary

Research on documentation patterns for emphasizing critical workflow gates/checkpoints to prevent users from skipping Stage 2 Coverage Gate.

---

## 1. Visual Cue Patterns

### 1.1 Callout Boxes
```markdown
> ⚠️ **CRITICAL CHECKPOINT** ⛔
> DO NOT proceed to Stage 3 until Coverage Gate passes!
> - Pending KU = 0
> - All slides have coveredKUs
```

### 1.2 Emoji-Based Emphasis
| Symbol | Meaning |
|--------|---------|
| ⛔ | Hard stop/block |
| ⚠️ | Warning |
| ✅ | Passed/OK |
| ❌ | Failed/Error |
| ⭐ | Important/Highlight |

### 1.3 ASCII Box Borders
```
╔══════════════════════════════════════╗
║  ⛔ COVERAGE GATE - HARD STOP        ║
║  Pending KU > 0 = BLOCKED            ║
╚══════════════════════════════════════╝
```

---

## 2. Structural Emphasis

### 2.1 Placement Strategies
1. **Top of document** - Gate summary in TOC
2. **Before critical section** - Warning block
3. **After critical section** - Validation checklist
4. **Repeated in multiple files** - Cross-file consistency

### 2.2 Section Naming
- Use action verbs: "STOP", "VERIFY", "VALIDATE"
- Add severity prefix: "⭐⭐⭐ STAGE 2 (CRITICAL)"
- Number with emphasis: "Stage 2 ⛔ HARD GATE"

---

## 3. Checklist Patterns

### 3.1 Interactive Checklist
```markdown
### Coverage Gate Checklist
- [ ] Coverage Matrix shows Pending = 0
- [ ] Every slide has coveredKUs array
- [ ] Each session has MCQ + Essay + Purpose + Conclusion
- [ ] Visual suggestions include mode + sourceAnchor
- [ ] Diagram/Table ratio ≥ 40%

⛔ **ALL boxes must be checked before Stage 3**
```

### 3.2 Validation Flow
```
IF Pending > 0:
   ❌ STOP - Add slides to cover remaining KUs
   Run: "Add slide to cover KU-xx"

IF Pending = 0:
   ✅ PROCEED to Stage 3
```

---

## 4. UX Writing for Critical Warnings

### 4.1 Warning Message Structure
1. **State the consequence** - "Skipping will cause incomplete coverage"
2. **State the requirement** - "Pending must equal 0"
3. **Provide action** - "Run fix command: ..."

### 4.2 Tone Guidelines
- Direct, not apologetic
- Imperative verbs: "Stop", "Verify", "Do not proceed"
- Avoid hedging: "should" → "must"

---

## 5. Recommendations for GEM Package

### 5.1 In 01_MASTER_SPEC.md
- Add "Critical Gates" summary at top
- Use ⭐⭐⭐ prefix for Stage 2 section
- Include validation checklist inline

### 5.2 In 02_PROMPTS_TEMPLATES.md
- Add gate check prompt after Stage 2
- Include fix commands with examples

### 5.3 In 07_QUICK_START.md
- Workflow diagram with ⛔ symbol at Stage 2
- Bold text: "**DO NOT skip Coverage Gate**"

---

## 6. Implementation Checklist

- [ ] Add visual callout boxes to Stage 2 section
- [ ] Include checklist in Outline section
- [ ] Add fix commands with examples
- [ ] Use consistent ⛔/⚠️/✅ symbols
- [ ] Cross-reference gate in multiple files

---

## Unresolved Questions

1. Should gate validation be automated via CLI tool?
2. Balance between emphasis and visual clutter
3. Localization of warning text (Vietnamese vs English)

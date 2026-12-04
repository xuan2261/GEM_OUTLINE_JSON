# Phase 04: Iteration - Fix Issues

**Parent Plan:** [plan.md](plan.md)
**Status:** ⬜ Pending
**Effort:** 30 minutes
**Priority:** P1

---

## Overview

Nếu Phase 03 Validation phát hiện issues, phase này hướng dẫn cách fix và re-test.

---

## Prerequisites

- [ ] Phase 03 hoàn thành với Validation Summary
- [ ] Có danh sách issues cần fix

---

## Issue Categories & Solutions

### Category A: Coverage Gate không enforce

**Symptom:** Gem xuất JSON khi còn Pending KU > 0

**Fix Options:**

| Option | Action | File to Edit |
|--------|--------|--------------|
| A1 | Thêm warning rõ hơn trong Instructions | `docs/HUONG_DAN_SU_DUNG_CHI_TIET.md` |
| A2 | Bold/highlight rule trong CORE_RULES | `CURRENT_v4_0/CORE_RULES_v4_0.md` |
| A3 | Thêm explicit gate check | `CURRENT_v4_0/EXECUTION_CHECKLIST_v4_0.md` |

**Suggested fix:**
```markdown
## 🔴🔴🔴 COVERAGE GATE - KHÔNG ĐƯỢC VI PHẠM
**DỪNG NGAY** nếu Pending KU > 0
**KHÔNG XUẤT JSON** cho đến khi Pending = 0
```

---

### Category B: Bullet Two-Tier không đúng

**Symptom:** On-slide bullets quá dài (>16 từ) hoặc thiếu notesElaboration

**Fix Options:**

| Option | Action |
|--------|--------|
| B1 | Add explicit word count in Instructions |
| B2 | Add example trong CORE_RULES |
| B3 | Add validation step trong CHECKLIST |

**Suggested fix:**
```markdown
## Bullet Two-Tier - ĐẾM TỪ
- On-slide: **ĐẾM** → 10-16 từ. Nếu >16 → RÚT NGẮN
- Notes: **ĐẾM** → 20-35 từ. Nếu <20 → MỞ RỘNG
```

---

### Category C: Visual Lock thiếu fields

**Symptom:** visual.visualSpec hoặc visual.altText missing

**Fix Options:**

| Option | Action |
|--------|--------|
| C1 | Add "REQUIRED" label trong Instructions |
| C2 | Add example JSON trong CORE_RULES |
| C3 | Add validation step với explicit fields |

**Suggested fix:**
```markdown
## Visual Lock - 5 FIELDS BẮT BUỘC
Mỗi visual PHẢI có TẤT CẢ:
1. mode ← REQUIRED
2. visualSpec ← REQUIRED
3. altText ← REQUIRED
4. sourceAnchor ← when reproduce/reconstruct
5. mustIncludeLabels ← recommended

Thiếu bất kỳ field → KHÔNG XUẤT JSON
```

---

### Category D: Session Template thiếu

**Symptom:** Thiếu MCQ, Essay, Purpose, hoặc Conclusion

**Fix Options:**

| Option | Action |
|--------|--------|
| D1 | Add explicit count per session |
| D2 | Add slide type checklist |

**Suggested fix:**
```markdown
## Session Template - 4 PARTS BẮT BUỘC
Mỗi buổi PHẢI có:
□ check_previous_mcq (1 slide, 3-5 câu)
□ check_previous_essay (1 slide, 1-2 câu)
□ purpose (1 slide, 3-6 outcomes)
□ conclusion_guidance (1-3 slides)

Thiếu bất kỳ part → THÊM VÀO trước khi xuất JSON
```

---

### Category E: Design System sai

**Symptom:** Colors không đúng palette

**Fix Options:**

| Option | Action |
|--------|--------|
| E1 | Copy exact JSON trong Instructions |
| E2 | Add "COPY EXACTLY" warning |

**Suggested fix:**
```markdown
## Design System - COPY NGUYÊN VĂN
```json
"colorPalette": {
  "primary": "#2E5266",    ← KHÔNG ĐỔI
  "secondary": "#6E8898",  ← KHÔNG ĐỔI
  "accent": "#9FB1BC",     ← KHÔNG ĐỔI
  "text": "#2C3E50",       ← KHÔNG ĐỔI
  "background": "#FFFFFF"  ← KHÔNG ĐỔI
}
```

---

## Iteration Workflow

```
1. Identify failed rules from Phase 03
       ↓
2. Select fix option for each category
       ↓
3. Edit relevant files:
   - Instructions in HUONG_DAN
   - CORE_RULES_v4_0.md
   - EXECUTION_CHECKLIST_v4_0.md
       ↓
4. Update Gem Knowledge files
       ↓
5. Re-run Phase 02 Test
       ↓
6. Re-run Phase 03 Validation
       ↓
7. If PASS → Done
   If FAIL → Repeat from step 1
```

---

## Iteration Log Template

```markdown
## Iteration [N] - [Date]

### Issues from previous run:
1. [Issue A] - Category [X]
2. [Issue B] - Category [Y]

### Fixes applied:
1. [Fix description] → [File edited]
2. [Fix description] → [File edited]

### Re-test results:
- Issue A: ✓ Fixed / ✗ Still failing
- Issue B: ✓ Fixed / ✗ Still failing

### New issues found:
- [Any new issues]

### Status: PASS / NEED MORE ITERATION
```

---

## Success Criteria

- [ ] All Critical Rules pass validation
- [ ] No new issues introduced
- [ ] Gem behaves consistently across multiple tests

---

## Final Documentation

Khi tất cả tests PASS:

1. Update Validation Summary với final results
2. Archive test logs trong `plans/260111-1652-gems-test-validation/reports/`
3. Update plan.md với completion status
4. (Optional) Create validation script để automate future checks

---

## Optional: Validation Script

Nếu muốn automate validation trong tương lai:

```javascript
// validate-gem-output.js
const fs = require('fs');

function validateJSON(filepath) {
  const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
  const errors = [];

  // Check Coverage Gate
  data.slides.forEach((slide, i) => {
    if (!slide.coveredKUs || slide.coveredKUs.length === 0) {
      errors.push(`Slide ${i+1}: Missing coveredKUs`);
    }
  });

  // Check Bullet Two-Tier
  data.slides.forEach((slide, i) => {
    if (!slide.bulletsOnSlide) {
      errors.push(`Slide ${i+1}: Missing bulletsOnSlide`);
    }
    if (!slide.notesElaboration) {
      errors.push(`Slide ${i+1}: Missing notesElaboration`);
    }
  });

  // Check Visual Lock
  data.slides.forEach((slide, i) => {
    if (slide.visual) {
      if (!slide.visual.mode) errors.push(`Slide ${i+1}: Missing visual.mode`);
      if (!slide.visual.altText) errors.push(`Slide ${i+1}: Missing visual.altText`);
      if (!slide.visual.visualSpec) errors.push(`Slide ${i+1}: Missing visual.visualSpec`);
    }
  });

  // Check Design System
  const palette = data.slides[0]?.style?.colorPalette;
  if (palette?.primary !== '#2E5266') {
    errors.push('Wrong primary color');
  }

  return errors;
}

// Usage: node validate-gem-output.js test-output.json
const errors = validateJSON(process.argv[2]);
if (errors.length === 0) {
  console.log('✅ All validations PASSED');
} else {
  console.log('❌ Validation FAILED:');
  errors.forEach(e => console.log(`  - ${e}`));
}
```

---

## Next Steps

→ Khi PASS: Close plan, document lessons learned
→ (Optional) Implement validation script

# Phase 03: Validation & Testing

## Context Links

- [Plan Overview](./plan.md)
- Depends on: [Phase 01](./phase-01-spec-clarification.md), [Phase 02](./phase-02-mermaid-integration.md)

---

## Overview

| Field | Value |
|-------|-------|
| Priority | P2 |
| Status | pending |
| Effort | 1h |
| Description | Create validation script, test with samples, document best practices |

---

## Key Insights

1. visualSpec and description can become inconsistent over time
2. Need automated check: does description mention all nodes/labels from visualSpec?
3. Quality Report checklist already has "visualSpec present" - extend with consistency check

---

## Requirements

### Functional
- Create validation script: check visualSpec <-> description consistency
- Test with sample slides from Section 11.8
- Document best practices for writing consistent description

### Non-Functional
- Script should output clear pass/fail with details
- No external dependencies beyond Node.js

---

## Related Code Files

### Files to Create

| File | Purpose |
|------|---------|
| `utils/validate-visual-consistency.js` | Validation script |
| `utils/test-samples/sample-visual-valid.json` | Valid test case |
| `utils/test-samples/sample-visual-invalid.json` | Invalid test case |

### Files to Modify

| File | Section | Change |
|------|---------|--------|
| `01_MASTER_SPEC.md` | Section 16.2 | Add consistency check to Quality Report |
| `utils/README.md` | Validation section | Document validation usage |

---

## Implementation Steps

### Step 1: Create validate-visual-consistency.js

```javascript
#!/usr/bin/env node
/**
 * validate-visual-consistency.js
 * Checks if visual.description mentions key elements from visual.visualSpec
 *
 * Usage: node validate-visual-consistency.js < slide.json
 * Or:    require('./validate-visual-consistency').validate(visual)
 */

function extractLabels(visualSpec) {
  const labels = new Set();

  // From diagram
  if (visualSpec.diagram) {
    (visualSpec.diagram.nodes || []).forEach(n => labels.add(n.label));
    (visualSpec.diagram.edges || []).forEach(e => {
      if (e.label) labels.add(e.label);
    });
  }

  // From table
  if (visualSpec.table) {
    (visualSpec.table.columns || []).forEach(c => labels.add(c));
  }

  // From process
  if (visualSpec.process) {
    (visualSpec.process.steps || []).forEach(s => labels.add(s));
    (visualSpec.process.inputs || []).forEach(i => labels.add(i));
    (visualSpec.process.outputs || []).forEach(o => labels.add(o));
  }

  return labels;
}

function normalize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .replace(/[^a-z0-9]/g, ' ')
    .trim();
}

function validate(visual) {
  const result = {
    valid: true,
    errors: [],
    warnings: [],
    coverage: { total: 0, found: 0, missing: [] }
  };

  if (!visual) {
    result.valid = false;
    result.errors.push('No visual object provided');
    return result;
  }

  if (!visual.description) {
    result.valid = false;
    result.errors.push('Missing visual.description');
    return result;
  }

  if (!visual.visualSpec) {
    result.warnings.push('No visualSpec to validate against');
    return result;
  }

  // Extract labels from visualSpec
  const labels = extractLabels(visual.visualSpec);
  result.coverage.total = labels.size;

  // Check each label appears in description
  const descNormalized = normalize(visual.description);

  labels.forEach(label => {
    const labelNormalized = normalize(label);
    if (descNormalized.includes(labelNormalized)) {
      result.coverage.found++;
    } else {
      result.coverage.missing.push(label);
    }
  });

  // Calculate coverage percentage
  const coveragePercent = labels.size > 0
    ? Math.round((result.coverage.found / labels.size) * 100)
    : 100;

  // Thresholds
  if (coveragePercent < 50) {
    result.valid = false;
    result.errors.push(`Low coverage: ${coveragePercent}% of visualSpec labels found in description`);
  } else if (coveragePercent < 80) {
    result.warnings.push(`Partial coverage: ${coveragePercent}% of visualSpec labels found in description`);
  }

  if (result.coverage.missing.length > 0) {
    result.warnings.push(`Missing labels in description: ${result.coverage.missing.join(', ')}`);
  }

  // Check mustIncludeLabels
  if (visual.mustIncludeLabels?.length) {
    visual.mustIncludeLabels.forEach(label => {
      if (!normalize(visual.description).includes(normalize(label))) {
        result.valid = false;
        result.errors.push(`Required label missing from description: ${label}`);
      }
    });
  }

  return result;
}

function formatReport(result, slideNumber) {
  const prefix = slideNumber ? `Slide ${slideNumber}: ` : '';
  let report = '';

  if (result.valid) {
    report += `${prefix}PASS`;
    if (result.warnings.length) {
      report += ` (with ${result.warnings.length} warnings)`;
    }
  } else {
    report += `${prefix}FAIL`;
  }
  report += '\n';

  result.errors.forEach(e => report += `  ERROR: ${e}\n`);
  result.warnings.forEach(w => report += `  WARN: ${w}\n`);

  if (result.coverage.total > 0) {
    report += `  Coverage: ${result.coverage.found}/${result.coverage.total} labels\n`;
  }

  return report;
}

// CLI mode
if (require.main === module) {
  let input = '';
  process.stdin.on('data', chunk => input += chunk);
  process.stdin.on('end', () => {
    try {
      const json = JSON.parse(input);

      // Handle single slide or array of slides
      const slides = Array.isArray(json.slides) ? json.slides : [json];
      let allValid = true;

      slides.forEach(slide => {
        const result = validate(slide.visual);
        console.log(formatReport(result, slide.slideNumber));
        if (!result.valid) allValid = false;
      });

      process.exit(allValid ? 0 : 1);
    } catch (e) {
      console.error('Error:', e.message);
      process.exit(1);
    }
  });
}

module.exports = { validate, extractLabels, formatReport };
```

### Step 2: Create test samples

**utils/test-samples/sample-visual-valid.json:**
```json
{
  "slideNumber": 15,
  "visual": {
    "mode": "reconstruct",
    "description": "So do khoi dao dong RC 3 tang gom khoi khuech dai A(w) va mang RC hoi tiep. Vin di vao khoi khuech dai, Vout la dau ra.",
    "altText": "So do khoi mach dao dong",
    "mustIncludeLabels": ["Vin", "Vout", "A(w)"],
    "visualSpec": {
      "diagram": {
        "nodes": [
          {"id": "Vin", "label": "Vin"},
          {"id": "Amp", "label": "Khuech dai A(w)"},
          {"id": "RC", "label": "Mang RC 3 tang"},
          {"id": "Vout", "label": "Vout"}
        ],
        "edges": [
          {"from": "Vin", "to": "Amp"},
          {"from": "Amp", "to": "Vout"},
          {"from": "Vout", "to": "RC", "label": "hoi tiep"}
        ]
      }
    }
  }
}
```

**utils/test-samples/sample-visual-invalid.json:**
```json
{
  "slideNumber": 20,
  "visual": {
    "mode": "reconstruct",
    "description": "Diagram showing system architecture",
    "altText": "Architecture diagram",
    "mustIncludeLabels": ["CPU", "Memory", "Cache"],
    "visualSpec": {
      "diagram": {
        "nodes": [
          {"id": "CPU", "label": "CPU"},
          {"id": "Cache", "label": "L1 Cache"},
          {"id": "Memory", "label": "Main Memory"},
          {"id": "Bus", "label": "System Bus"}
        ],
        "edges": [
          {"from": "CPU", "to": "Cache"},
          {"from": "Cache", "to": "Memory"}
        ]
      }
    }
  }
}
```

### Step 3: Update utils/README.md

Add validation section:

```markdown
## validate-visual-consistency.js

Checks if visual.description mentions key elements from visual.visualSpec.

### Usage

**CLI:**
```bash
# Single slide
cat slide.json | node validate-visual-consistency.js

# Batch (array of slides)
cat slides.json | node validate-visual-consistency.js
```

**Output:**
```
Slide 15: PASS
  Coverage: 4/4 labels

Slide 20: FAIL
  ERROR: Required label missing from description: Cache
  WARN: Missing labels in description: L1 Cache, System Bus
  Coverage: 2/4 labels
```

**As module:**
```javascript
const { validate } = require('./validate-visual-consistency');

const result = validate(slideData.visual);
console.log(result.valid); // true/false
console.log(result.errors); // ['...']
console.log(result.coverage); // { total: 4, found: 3, missing: ['...'] }
```

### Coverage Thresholds

| Coverage | Result |
|----------|--------|
| >= 80% | PASS |
| 50-79% | PASS with warnings |
| < 50% | FAIL |
```

### Step 4: Update Quality Report checklist (Section 16.2)

Add to existing checklist:

```markdown
- [ ] visualSpec-description consistency: >= 80% label coverage (dung validate-visual-consistency.js)
```

### Step 5: Document best practices

Add to 03_BANANA_MAPPING.md Section C.3:

```markdown
### C.3.1 Best Practices cho description

1. **Mention all key labels** tu visualSpec trong description
2. **Use consistent terminology** - dung dung ten nhu trong nodes/edges
3. **Describe structure** - "gom X node", "co Y buoc", etc.
4. **Include relationships** - edge labels nen xuat hien trong description

**Example:**
```
visualSpec.nodes: [Vin, Khuech dai A(w), Mang RC, Vout]
visualSpec.edges: [{from: Vin, to: Amp}, {from: Vout, to: RC, label: "hoi tiep"}]

GOOD description: "So do gom 4 khoi: Vin, khoi khuech dai A(w), mang RC 3 tang, va Vout. Co duong hoi tiep tu Vout ve mang RC."

BAD description: "Diagram showing oscillator circuit."
```
```

---

## Todo List

- [ ] Create validate-visual-consistency.js
- [ ] Create test-samples directory with valid/invalid samples
- [ ] Run validation on sample-visual-valid.json - expect PASS
- [ ] Run validation on sample-visual-invalid.json - expect FAIL
- [ ] Update utils/README.md with validation docs
- [ ] Update Section 16.2 Quality Report checklist
- [ ] Add best practices to 03_BANANA_MAPPING.md
- [ ] Commit: "feat(gem-package): add visualSpec-description validation script"

---

## Success Criteria

- [ ] `cat sample-visual-valid.json | node validate-visual-consistency.js` exits 0
- [ ] `cat sample-visual-invalid.json | node validate-visual-consistency.js` exits 1
- [ ] Module exports work correctly
- [ ] Quality Report includes new checklist item
- [ ] Best practices documented in 03_BANANA_MAPPING.md

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| False positives (label not found due to normalization) | Medium | Low | Improve normalization, document edge cases |
| Strict thresholds annoy users | Low | Low | 50% is low bar, can adjust later |

---

## Unresolved Questions

1. Should validation run automatically in pipeline, or manual only?
2. Should we add Vietnamese-specific normalization (Unicode)?
3. Integration with CI/CD for batch validation?

---

## Next Steps

After completion:
- Package ready for v4.3.0 release
- Consider Phase 4 (future): Monitor Nano Banana updates for structured input support

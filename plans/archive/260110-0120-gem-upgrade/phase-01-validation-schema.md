# Phase 01: Foundation - Validation Schema

## Context Links
- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)
- [v3.6.2 Spec](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md)

## Overview
- **Priority**: P1 (Critical Path)
- **Status**: Done
- **Completed**: 2026-01-10 04:51 UTC
- **Effort**: 8h
- **Description**: Tạo JSON Schema hoàn chỉnh và validation script cho GEM slide output

## Key Insights
- Hiện tại không có validation → lỗi khi import vào Banana/PptxGenJS
- Schema cần cover: metadata, slides, visual, glossary, coverage matrix
- Cần cả syntactic validation (schema) và semantic validation (Coverage Gate, session structure)

## Requirements

### Functional
- [x] JSON Schema draft-07 hoàn chỉnh
- [x] Validation script với error reporting chi tiết
- [x] Semantic checks: Coverage Gate, session structure, visual ratio

### Non-Functional
- [x] CLI support: `node validate.js <input.json>`
- [x] Exit code: 0 = pass, 1 = fail
- [x] Warnings cho non-blocking issues

## Architecture

```
SUPPORT/validation/
├── slide-schema-v4.json    # JSON Schema
└── validate.js             # Validation script
```

**Schema Structure:**
```
Root
├── metadata (required)
│   ├── lectureTitle, totalSlides, colorPalette, targetPlatform
│   └── sessionsCount, totalMinutes, version
├── glossary (optional)
├── coverageMatrix (optional)
└── slides[] (required)
    ├── slideNumber, type, title, session, coveredKUs
    ├── bulletsOnSlide[], notesElaboration[]
    ├── visual (required)
    │   ├── mode, kind, description, altText
    │   ├── libraryRef (optional - for visual library)
    │   ├── constraints
    │   └── visualSpec (table|diagram|process)
    └── overlays[] (optional)
```

## Related Code Files

### Create
| File | Description |
|------|-------------|
| `SUPPORT/validation/slide-schema-v4.json` | Full JSON Schema |
| `SUPPORT/validation/validate.js` | Validation script |

### Modify
| File | Description |
|------|-------------|
| `SUPPORT/package.json` | Add ajv dependency |

## Implementation Steps

### Step 1: Create directory structure
```bash
mkdir -p GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/validation
```

### Step 2: Create slide-schema-v4.json

Key schema definitions:

**2.1 Metadata Schema**
```json
{
  "Metadata": {
    "type": "object",
    "required": ["lectureTitle", "totalSlides", "colorPalette", "targetPlatform"],
    "properties": {
      "lectureTitle": { "type": "string", "minLength": 3 },
      "totalSlides": { "type": "integer", "minimum": 1, "maximum": 200 },
      "targetPlatform": { "enum": ["banana", "pptxgenjs", "both"] },
      "colorPalette": { "$ref": "#/$defs/ColorPalette" }
    }
  }
}
```

**2.2 Slide Schema**
```json
{
  "Slide": {
    "type": "object",
    "required": ["slideNumber", "type", "title", "visual", "coveredKUs", "session"],
    "properties": {
      "slideNumber": { "type": "integer", "minimum": 1 },
      "type": { "enum": ["title", "concept", "diagram", ...] },
      "bulletsOnSlide": { "type": "array", "maxItems": 10 },
      "visual": { "$ref": "#/$defs/Visual" }
    }
  }
}
```

**2.3 Visual Schema**
```json
{
  "Visual": {
    "type": "object",
    "required": ["mode", "kind", "description", "altText"],
    "properties": {
      "mode": { "enum": ["reproduce", "reconstruct", "conceptual"] },
      "kind": { "enum": ["diagram", "table", "flowchart", "none", ...] },
      "libraryRef": { "pattern": "^LIBRARY:[a-z_]+/[a-z0-9_]+$" },
      "constraints": { "$ref": "#/$defs/VisualConstraints" }
    }
  }
}
```

### Step 3: Create validate.js

**3.1 Basic structure**
```javascript
const Ajv = require('ajv');
const fs = require('fs');

function validateSlideJSON(jsonPath) {
  // 1. Load schema and data
  // 2. Run AJV validation
  // 3. Run semantic checks
  // 4. Return result
}

function semanticChecks(data) {
  const warnings = [];
  // Coverage Gate check
  // Session structure check
  // Visual ratio check
  return warnings;
}
```

**3.2 Semantic checks to implement:**
1. Coverage Gate: `coverageMatrix.filter(ku => ku.status === 'Pending').length === 0`
2. Session structure: mỗi session có check_previous_mcq, check_previous_essay, purpose, conclusion_guidance
3. Visual ratio: >= 40% slides là visual types
4. Slide count match: `slides.length === metadata.totalSlides`

### Step 4: Add to package.json
```json
{
  "dependencies": {
    "ajv": "^8.12.0"
  },
  "bin": {
    "gem-validate": "./validation/validate.js"
  }
}
```

### Step 5: Test with sample data
- Create test fixture: valid JSON
- Create test fixture: invalid JSON (missing required fields)
- Verify error messages are clear

## Todo List

- [x] Create SUPPORT/validation directory
- [x] Write slide-schema-v4.json with all definitions
- [x] Write validate.js with AJV integration
- [x] Implement semanticChecks function
- [x] Add CLI interface with proper exit codes
- [x] Create test fixtures
- [x] Test validation with v3.6.2 sample output
- [ ] Document usage in README

## Success Criteria

1. Schema covers 100% of fields from v3.6.2 spec
2. Validation correctly rejects invalid JSON
3. Semantic checks catch Coverage Gate failures
4. CLI works with `node validate.js <file>`
5. Error messages are actionable

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Schema too strict | Medium | High | Use optional fields generously |
| AJV version issues | Low | Low | Pin version in package.json |
| Missing edge cases | Medium | Medium | Test with real v3.6.2 outputs |

## Security Considerations
- File path sanitization trong CLI
- No eval() or unsafe operations
- Validate JSON parse errors gracefully

## Next Steps
- After completion: Proceed to Phase 02 (Output Adapters)
- Adapters will use this schema for validation before export

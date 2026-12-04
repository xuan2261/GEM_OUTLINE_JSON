# Phase 1: Spec Clarification

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Research:** [researcher-01-mermaid-integration.md](./research/researcher-01-mermaid-integration.md)
- **Brainstorm:** [brainstorm-260116-2029-visualspec-risk-analysis.md](../reports/brainstorm-260116-2029-visualspec-risk-analysis.md)

## Overview

| Field | Value |
|-------|-------|
| Priority | P1 |
| Status | **completed** |
| Effort | 1h |
| Dependencies | None |

**Goal:** Update 01_MASTER_SPEC.md in both packages to clarify visualSpec = documentation only, NOT render input.

## Key Insights from Research

1. Nano Banana accepts natural language `description` only
2. visualSpec JSON (nodes/edges) is NOT parsed by renderer
3. visualSpec still valuable for: manual reconstruction, validation checklist, future-proofing

## Requirements

### Functional
- Add `_purpose` field to visualSpec schema explaining its role
- Add `renderDescription` field optimized for Nano Banana
- Keep existing `visualSpec.diagram/table/process` structure unchanged
- Ensure backward compatibility

### Non-Functional
- Clear, unambiguous documentation
- Examples updated to show new fields

## Related Code Files

### To Modify
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` (§11.7 visualSpec)
- `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md` (§13 Structured Visual Spec)

## Implementation Steps

### Step 1: Update GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md

1. Locate §11 VISUAL SPEC section (~line 523-655)
2. Add clarification note at start of §11:
   ```markdown
   > **IMPORTANT:** visualSpec is for DOCUMENTATION purposes only.
   > Nano Banana/renderer reads `description` field, NOT visualSpec JSON structure.
   > Use visualSpec for: manual reconstruction reference, validation checklists, future tooling.
   ```
3. Add `_purpose` field to visualSpec schema (§11.7):
   ```json
   "visualSpec": {
     "_purpose": "Documentation only - not used for direct rendering by Nano Banana",
     "diagram": { ... }
   }
   ```
4. Add `renderDescription` field to visual object:
   ```json
   "visual": {
     "renderDescription": "Natural language description optimized for AI image generation",
     ...
   }
   ```

### Step 2: Update GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md

1. Locate §13 Structured Visual Spec section
2. Add same clarification note
3. Add `_purpose` field to visualSpec examples
4. Add `renderDescription` field to visual schema

### Step 3: Update JSON Schema Examples

Update example JSON in both specs to include:
```json
{
  "visual": {
    "mode": "reconstruct",
    "kind": "diagram",
    "description": "...",
    "renderDescription": "DIAGRAM TYPE: flowchart. NODES: A(Start), B(Process), C(End). FLOW: A->B->C. STYLE: horizontal, rounded boxes, blue theme.",
    "altText": "...",
    "visualSpec": {
      "_purpose": "Documentation only - not parsed by renderer",
      "diagram": {
        "nodes": [...],
        "edges": [...]
      }
    }
  }
}
```

## Todo List

- [x] Add clarification note to §11 in V4_OPTIMIZED spec
- [x] Add `_purpose` field to visualSpec schema
- [x] Add `renderDescription` field to visual object
- [x] Update JSON examples with new fields
- [x] ~~Mirror changes to v5 spec (§13)~~ (REMOVED per validation - V4_OPTIMIZED only)
- [x] Verify backward compatibility (existing JSON still valid)

## Success Criteria

- [x] visualSpec purpose explicitly documented
- [x] `_purpose` field present in schema
- [x] `renderDescription` field documented with template
- [x] Examples show both old and new fields
- [x] No breaking changes to existing schema

## Review Report

- **Report:** [code-reviewer-260116-2159-phase01-visualspec-clarification.md](../reports/code-reviewer-260116-2159-phase01-visualspec-clarification.md)
- **Score:** 8.5/10
- **Critical Issues:** None
- **High Priority:** v5 spec has unrelated changes (verify if from different task)
- **Backward Compatibility:** PASS - all new fields optional

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| Confusion about which field to use | Clear naming: `description` (legacy), `renderDescription` (optimized) |
| Breaking existing JSON | All new fields are optional, additive only |

## Next Steps

After completion, proceed to [Phase 2: Banana Mapping Update](./phase-02-banana-mapping-update.md)

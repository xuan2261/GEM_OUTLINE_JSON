# Phase 2: Banana Mapping Update

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Depends On:** [Phase 1](./phase-01-spec-clarification.md)
- **Research:** [researcher-02-text-to-diagram-tools.md](./research/researcher-02-text-to-diagram-tools.md)

## Overview

| Field | Value |
|-------|-------|
| Priority | P1 |
| Status | pending |
| Effort | 45m |
| Dependencies | Phase 1 completed |

**Goal:** Update Banana Mapping docs to use `renderDescription` field and enhance `visualization.description` template.

## Key Insights from Research

1. Banana Mapping already "flattens" visualSpec into description text
2. Current template: `WHAT + SOURCE + MODE + LOCK + SPEC + ALT`
3. Enhancement: Use `renderDescription` if available, fallback to constructed description

## Requirements

### Functional
- Update mapping to prefer `renderDescription` over constructed description
- Enhance description template for better Nano Banana interpretation
- Add conversion examples for new fields

### Non-Functional
- Maintain backward compatibility with existing Universal JSON
- Clear fallback logic documented

## Related Code Files

### To Modify
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md`
- `GEM_PRESENTATION_PACKAGE_v5/04_BANANA_MAPPING.md`

## Implementation Steps

### Step 1: Update V4_OPTIMIZED/03_BANANA_MAPPING.md

1. Add new section after C.3 explaining `renderDescription` priority:
   ```markdown
   ### C.3.1 renderDescription Priority

   If Universal JSON has `visual.renderDescription`:
   - USE IT DIRECTLY for `visualization.description`
   - Append LOCK info if not already included

   If `renderDescription` is absent:
   - CONSTRUCT using existing WHAT+SOURCE+MODE+LOCK+SPEC+ALT template
   ```

2. Update C.3 template to show enhanced structure:
   ```markdown
   ## Enhanced Description Template

   DIAGRAM TYPE: [flowchart|sequence|block|process]
   NODES: [list with spatial hints - left/center/right/top/bottom]
   CONNECTIONS: [describe flow direction explicitly]
   STYLE: [layout direction, box style, color theme]
   LABELS: [must-include text labels]

   Example:
   "DIAGRAM TYPE: flowchart
   NODES: Input(left), Process(center), Output(right)
   CONNECTIONS: Input -> Process -> Output, sequential left-to-right
   STYLE: horizontal flow, rounded rectangles, blue professional theme
   LABELS: Must show 'Vin', 'A(ω)', 'Vout'"
   ```

3. Add mapping priority logic:
   ```markdown
   ## Mapping Priority

   1. `visual.renderDescription` (if present) → use directly
   2. Construct from template using:
      - `visual.description` as WHAT
      - `visual.sourceAnchor` as SOURCE
      - `visual.mode` as MODE
      - `visual.mustIncludeLabels/mustNotInclude` as LOCK
      - `visual.visualSpec` summarized as SPEC
      - `visual.altText` as ALT
   ```

### Step 2: Update v5/04_BANANA_MAPPING.md

Mirror same changes:
1. Add renderDescription priority section
2. Update description template
3. Add conversion examples

### Step 3: Add Conversion Examples

Add examples showing both paths:

**With renderDescription:**
```json
// Universal JSON
{
  "visual": {
    "renderDescription": "DIAGRAM TYPE: block diagram. NODES: CPU(left), Cache(center), RAM(right). CONNECTIONS: CPU <-> Cache <-> RAM. STYLE: horizontal, rectangular, blue theme.",
    "visualSpec": { ... }
  }
}

// Banana JSON
{
  "visualization": {
    "type": "diagram",
    "description": "DIAGRAM TYPE: block diagram. NODES: CPU(left), Cache(center), RAM(right). CONNECTIONS: CPU <-> Cache <-> RAM. STYLE: horizontal, rectangular, blue theme."
  }
}
```

**Without renderDescription (fallback):**
```json
// Universal JSON (legacy)
{
  "visual": {
    "description": "Sơ đồ kiến trúc bộ nhớ",
    "sourceAnchor": "Giáo trình – Hình 2.1 – trang 15",
    "mode": "reconstruct",
    "mustIncludeLabels": ["CPU", "Cache", "RAM"],
    "visualSpec": {
      "diagram": {
        "nodes": [{"id": "N1", "label": "CPU"}, ...],
        "edges": [...]
      }
    }
  }
}

// Banana JSON (constructed)
{
  "visualization": {
    "type": "diagram",
    "description": "WHAT: Sơ đồ kiến trúc bộ nhớ.\nSOURCE: Giáo trình – Hình 2.1 – trang 15.\nMODE: reconstruct.\nLOCK: include=CPU,Cache,RAM.\nSPEC: nodes=[CPU,Cache,RAM]; edges=[CPU→Cache→RAM].\nALT: ..."
  }
}
```

## Todo List

- [ ] Add renderDescription priority section to V4 mapping
- [ ] Update description template with enhanced structure
- [ ] Add conversion examples (with/without renderDescription)
- [ ] Mirror changes to v5 mapping
- [ ] Update prompt template in section D

## Success Criteria

- [ ] Mapping docs show clear priority: renderDescription > constructed
- [ ] Enhanced template improves Nano Banana output quality
- [ ] Examples cover both legacy and new JSON formats
- [ ] Backward compatible with existing pipelines

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| Legacy JSON breaks | Fallback logic ensures old format still works |
| Template too verbose | Keep template concise, test with Nano Banana |

## Next Steps

After completion, proceed to [Phase 3: Optional Mermaid Export](./phase-03-mermaid-export.md)

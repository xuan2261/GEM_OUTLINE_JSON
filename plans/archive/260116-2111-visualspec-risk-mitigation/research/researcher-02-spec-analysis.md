# Research Report: visualSpec Structure Analysis

**Date:** 2026-01-16 21:12
**Researcher:** researcher-02
**Task:** Analyze current visualSpec in GEM_LECTURE_PACKAGE_V4_OPTIMIZED

---

## 1. Current visualSpec Structure (01_MASTER_SPEC.md, Section 11)

### 1.1 Visual Lock System
- `visual.mode`: reproduce | reconstruct | conceptual
- `visual.criticality`: high | medium | low
- `visual.sourceAnchor`: "File - Figure/Table - page X"

### 1.2 Constraints Fields
| Field | Purpose |
|-------|---------|
| `mustIncludeLabels` | Labels REQUIRED in visual |
| `mustNotInclude` | Elements FORBIDDEN |
| `allowedSymbols` | Permitted symbols (omega, phi, etc.) |
| `assumptions` | Min assumptions if source lacks data |
| `validationChecklist` | 3-6 self-check items |

### 1.3 visualSpec JSON Variants (Section 11.7)

**Table/Comparison:**
```json
{ "table": { "columns": [...], "rows": [[...]], "highlight": {...} } }
```

**Diagram/Mechanism/Flowchart:**
```json
{ "diagram": { "nodes": [{id, label}], "edges": [{from, to, label}], "layoutHint": "...", "legend": [...] } }
```

**Timeline/Process:**
```json
{ "process": { "steps": [...], "inputs": [...], "outputs": [...] } }
```

---

## 2. Banana Mapping (03_BANANA_MAPPING.md)

### 2.1 Core Problem Identified
> "Nhiều add-on chỉ parse đúng các key quen thuộc (`visualization.type`, `visualization.description`)"

Banana/Nano Banana **cannot parse structured JSON** like nodes/edges - only reads **natural language description**.

### 2.2 Current Flattening Solution
All visualSpec data flattened into `visualization.description` as text:

```
WHAT: [description]
SOURCE: [sourceAnchor]
MODE: [reproduce|reconstruct|conceptual]
LOCK: include=[labels]; exclude=[forbidden]
SPEC: nodes=[...]; edges=[...]
ALT: [altText]
```

### 2.3 Banana Schema (Output)
```json
{
  "visualization": {
    "type": "diagram|table|flow|timeline|process|image",
    "description": "WHAT: ...\nSOURCE: ...\nMODE: ...\nLOCK: ...\nSPEC: ...\nALT: ..."
  }
}
```

---

## 3. Impact Areas

### 3.1 Fields That Reference visualSpec
| Location | Usage |
|----------|-------|
| Section 11.7-11.8 | Full JSON examples with nodes/edges |
| Section 16.1 | Per-slide JSON schema includes `visual.visualSpec` |
| Section 16.2 | Quality Report checklist: "visualSpec present" |
| 03_BANANA_MAPPING | Flattening logic for description field |

### 3.2 Downstream Dependencies
- Stage 2B (STEP G): generates visualSpec during content detail
- Stage 3 (JSON output): includes visualSpec in per-slide JSON
- Banana conversion: flattens to description text

---

## 4. Key Findings

### 4.1 Dual-Format Already Exists
- **Universal JSON**: structured nodes/edges (for tooling/validation)
- **Banana JSON**: flattened text description (for Google Slides renderer)

### 4.2 Current Risk
Spec doesn't clarify that visualSpec JSON is **NOT for Banana** - confuses Gem when generating.

### 4.3 Missing Clarity
- No explicit statement: "Banana cannot parse visualSpec JSON"
- No guidance on when to use which format
- altText vs description overlap unclear

---

## 5. Recommendations

1. **Add clarification note** in Section 11: visualSpec JSON is for Universal format only
2. **Add Banana warning** in Section 11.7: "For Banana output, flatten to description text"
3. **Consider dual output**: keep both structured + flattened in Universal JSON
4. **Update Section 16.1** schema: mark visualSpec as "Universal-only, flatten for Banana"

---

## Unresolved Questions

1. Should visualSpec JSON be removed entirely from Banana output, or kept as metadata?
2. Does Nano Banana parse ANY JSON structure, or strictly natural language only?
3. Should we add a `descriptionText` field parallel to `visualSpec` in Universal JSON?

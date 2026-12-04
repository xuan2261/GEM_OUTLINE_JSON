# Research Report: Text-to-Diagram Tools & Nano Banana Workarounds

**Date:** 2026-01-16 21:29 | **ID:** researcher-02

---

## Executive Summary

Nano Banana Pro (Gemini 3 Pro Image, Nov 2025) accepts **natural language only**, outputs **static images**. Structured JSON (nodes/edges) cannot be directly rendered. Workarounds exist via text flattening or alternative tools.

---

## 1. Text-to-Diagram Tools Comparison (2025-2026)

| Tool | Syntax | Layout Engine | Output | Best For | Limitations |
|------|--------|---------------|--------|----------|-------------|
| **Mermaid** | Markdown-like | Built-in hierarchical | SVG/PNG | Quick diagrams, GitHub/docs | Limited customization |
| **D2** | Custom DSL | TALA (advanced) | SVG/PNG/PDF | Complex architecture | Newer, smaller ecosystem |
| **PlantUML** | UML text | Internal Java | SVG/PNG | UML diagrams | Steep learning curve |
| **Graphviz** | DOT language | dagre/cola | Multiple | Graph theory, networks | Verbose syntax |
| **Nano Banana** | Natural lang | AI-based | Static image | Presentations | Unpredictable layout |

### Recommendation by Use Case

| Diagram Type | Recommended Tool | Reason |
|--------------|------------------|--------|
| Flowchart | Mermaid | Simple syntax, wide support |
| Sequence diagram | Mermaid/PlantUML | Native support |
| Architecture | D2 | TALA engine handles complexity |
| ER diagram | Mermaid | Built-in ERD support |
| Circuit/technical | Graphviz | Precise node positioning |
| Conceptual/artistic | Nano Banana | Natural language flexibility |

---

## 2. D2 vs Mermaid vs Others for Academic Diagrams

### D2 Advantages
- Modern (2022), Go-based, MPL 2.0 license
- TALA layout engine = better automatic positioning
- Native LaTeX, code snippets support
- Themes, responsive dark mode
- Good for: complex multi-layer diagrams

### Mermaid Advantages
- Widest adoption (GitHub native, Obsidian, Notion)
- Simpler syntax, faster learning curve
- Active community, extensive docs
- Good for: quick documentation, simple flows

### PlantUML Advantages
- Most diagram types (UML complete)
- Mature (since 2009), stable
- Good for: formal UML, enterprise docs

### For Academic Context
**Winner: Mermaid** - balance of simplicity + capability. D2 for advanced cases.

---

## 3. Nano Banana Pro Limitations & Workarounds

### Confirmed Limitations
1. **Input:** Natural language description ONLY
2. **Output:** Static raster image (not editable shapes)
3. **No JSON parsing:** Cannot interpret nodes/edges structure
4. **Layout:** AI-determined, not controllable

### Workaround Strategies

#### Strategy A: Rich Text Description (Current)
```
description: "Flowchart with 4 boxes: [Input] -> [Process A] -> [Process B] -> [Output].
Arrows connect sequentially. Use blue boxes, black arrows."
```
**Pros:** Works now, no tooling change
**Cons:** Layout unpredictable, no guarantee

#### Strategy B: Mermaid Pre-render + Import
```
1. AI generates Mermaid syntax
2. Render to SVG via mermaid-cli
3. Import SVG as image to Slides
```
**Pros:** Deterministic layout
**Cons:** Extra pipeline step, still static

#### Strategy C: Description Template
```json
{
  "description": "DIAGRAM TYPE: flowchart\nNODES: A(Start), B(Process), C(End)\nFLOW: A->B->C\nSTYLE: horizontal, rounded boxes, blue theme"
}
```
**Pros:** Structured yet natural language
**Cons:** Nano Banana interpretation varies

#### Strategy D: Dual Output
```json
{
  "bananaDescription": "...",  // For Nano Banana
  "mermaidCode": "graph LR...", // For precise rendering
  "visualSpec": {...}           // For documentation
}
```
**Pros:** Maximum flexibility
**Cons:** Token cost, maintenance burden

---

## 4. JSON to Natural Language Conversion

### Feasibility: HIGH

Structured JSON can be converted to natural language effectively:

```json
// Input JSON
{
  "nodes": [
    {"id": "A", "label": "Input"},
    {"id": "B", "label": "Process"},
    {"id": "C", "label": "Output"}
  ],
  "edges": [
    {"from": "A", "to": "B"},
    {"from": "B", "to": "C"}
  ]
}
```

```
// Output Natural Language
"A flowchart diagram with 3 nodes arranged horizontally:
1. 'Input' box on the left
2. 'Process' box in the center
3. 'Output' box on the right
Arrows: Input connects to Process, Process connects to Output.
Style: professional, clean lines, readable labels."
```

### Conversion Template
```
WHAT: [diagram type] with [N] nodes
NODES: [list with positions/roles]
CONNECTIONS: [describe flow direction]
STYLE: [visual preferences]
LABELS: [must-include text]
```

---

## 5. Practical Recommendations for Spec

### Immediate Actions
1. **Clarify visualSpec purpose** in spec: "Documentation reference, not render input"
2. **Add `renderDescription` field**: Natural language optimized for Nano Banana
3. **Template the description**: Consistent structure improves AI output

### Spec Field Design
```json
{
  "visual": {
    "kind": "diagram",
    "renderDescription": "...",      // Nano Banana input
    "visualSpec": {...},             // Documentation (optional)
    "mermaidCode": "..."             // Export option (optional)
  }
}
```

### Description Best Practices
- Start with diagram type
- List nodes with spatial hints (left/right/top/bottom)
- Describe connections explicitly
- Specify style preferences
- Include must-have labels

---

## Tool Ecosystem Summary

| Criteria | Mermaid | D2 | PlantUML | Nano Banana |
|----------|---------|----|---------:|-------------|
| Learning curve | Low | Medium | High | None |
| Layout control | Medium | High | Medium | None |
| Output quality | Good | Excellent | Good | Variable |
| Integration | Excellent | Good | Good | Native Slides |
| Academic fit | High | High | Medium | Medium |

---

## Unresolved Questions

1. Nano Banana roadmap for structured input support?
2. Performance of Mermaid-cli in batch processing?
3. D2 adoption in academic toolchains?
4. Token cost comparison: visualSpec vs description-only?

---

## Sources

- [Mermaid Chart](https://mermaidchart.com) - Text-to-diagram comparison
- [Text-to-Diagram.com](https://text-to-diagram.com) - Tool feature matrix
- [Gleek.io](https://gleek.io) - Diagram tool analysis
- [Google Blog](https://googleblog.com) - Nano Banana Pro announcement
- [OpenRouter](https://openrouter.ai) - Nano Banana API access
- [AIFreeAPI](https://aifreeapi.com) - Gemini 3 Pro Image documentation

---

*Research report by researcher agent | 2026-01-16*

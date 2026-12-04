# Mermaid.js Integration Research

## 1. Supported Diagram Types

| Type | Use Case | Syntax Prefix |
|------|----------|---------------|
| Flowchart | Process/workflow visualization | `flowchart TD` or `graph LR` |
| Sequence | Interaction order between components | `sequenceDiagram` |
| Class | OOP structure (classes, methods, relations) | `classDiagram` |
| State | Object states and transitions | `stateDiagram-v2` |
| ER Diagram | Entity relationships (crow's foot notation) | `erDiagram` |
| Gantt | Project timelines | `gantt` |
| Pie | Proportional data | `pie` |
| Mindmap | Hierarchical ideas | `mindmap` |

## 2. JSON to Mermaid Conversion Patterns

### Node/Edge Mapping Strategy
```javascript
// JSON structure
{
  "nodes": [
    { "id": "A", "label": "Start", "shape": "circle" },
    { "id": "B", "label": "Process", "shape": "rect" }
  ],
  "edges": [
    { "from": "A", "to": "B", "label": "next" }
  ]
}

// Converted Mermaid syntax
flowchart TD
    A((Start))
    B[Process]
    A -->|next| B
```

### Shape Mapping
| JSON Shape | Mermaid Syntax |
|------------|----------------|
| rect | `[label]` |
| rounded | `(label)` |
| circle | `((label))` |
| diamond | `{label}` |
| hexagon | `{{label}}` |

### Conversion Function (pseudocode)
```javascript
function jsonToMermaid(json) {
  let output = `flowchart ${json.direction || 'TD'}\n`;
  json.nodes.forEach(n => output += `    ${n.id}${shapeWrap(n)}\n`);
  json.edges.forEach(e => output += `    ${e.from} -->|${e.label}| ${e.to}\n`);
  return output;
}
```

## 3. Rendering Options

### CLI Tool (mmdc)
```bash
# Install
npm install -g @mermaid-js/mermaid-cli

# Basic export
mmdc -i input.mmd -o output.svg
mmdc -i input.mmd -o output.png

# With theme and transparent bg
mmdc -i input.mmd -o output.png -t dark -b transparent

# Process markdown with embedded diagrams
mmdc -i readme.template.md -o readme.md
```

### Browser Rendering
```html
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs';
  mermaid.initialize({ startOnLoad: true });
</script>
<pre class="mermaid">flowchart LR
    A --> B
</pre>
```

### Export Formats
- **SVG**: Vector, scalable, CSS customizable
- **PNG**: Raster, configurable width/height
- **PDF**: Via CLI with puppeteer backend

## 4. Integration Patterns for JSON Schema

### Pattern A: Inline Mermaid String
```json
{
  "visual": {
    "type": "mermaid",
    "syntax": "flowchart TD\n    A[Start] --> B[End]"
  }
}
```

### Pattern B: Structured JSON with Converter
```json
{
  "visual": {
    "type": "diagram",
    "diagramType": "flowchart",
    "direction": "TD",
    "nodes": [...],
    "edges": [...]
  }
}
```
*Requires converter function to generate Mermaid syntax at render time.*

### Pattern C: Hybrid (Recommended for GEM)
```json
{
  "visual": {
    "type": "mermaid",
    "diagramType": "flowchart",
    "source": "flowchart TD\n    A --> B",
    "fallback": { "nodes": [...], "edges": [...] }
  }
}
```
*Primary: Mermaid string. Fallback: structured data for editing.*

## 5. Recommendations for GEM Integration

1. **Use Pattern C** - store both Mermaid source and structured fallback
2. **Limit to 3 types initially**: flowchart, sequence, erDiagram
3. **CLI pipeline**: JSON → converter → .mmd file → mmdc → SVG/PNG
4. **Validation**: regex check for valid diagram prefix before render

## Sources
- [Mermaid.js Official](https://mermaid.js.org)
- [Mermaid CLI GitHub](https://github.com/mermaid-js/mermaid-cli)
- [Mermaid VS Code Extension](https://marketplace.visualstudio.com/items?itemName=tomoyukim.vscode-mermaid-editor)

---
*Report generated: 2026-01-16 | Researcher subagent*

# Research Report: Mermaid.js Integration for Academic Slide Generation

**Date:** 2026-01-16 | **Researcher ID:** a7e0095

## Executive Summary

Mermaid.js là giải pháp text-based diagramming phù hợp cho pipeline AI slide generation. LLM có thể sinh Mermaid syntax dễ dàng hơn JSON nodes/edges, và có CLI tool chuyển đổi sang PNG/SVG để nhúng vào PowerPoint.

---

## 1. Current Problem Analysis

**Hiện trạng trong GEM_PRESENTATION_PACKAGE_v5:**
- `visualSpec.diagram` dùng JSON structure: `nodes[]`, `edges[]`, `layoutHint`
- Renderer (Nano Banana) không parse được JSON này trực tiếp
- Chỉ accept natural language → sinh static image

**Vấn đề:**
- JSON nodes/edges phức tạp, dễ lỗi khi LLM generate
- Không có pipeline convert JSON → image

---

## 2. Mermaid.js Solution

### 2.1 Diagram Types Relevant for Academic Lectures

| Type | Syntax | Use Case |
|------|--------|----------|
| Flowchart | `graph TD/LR` | Processes, algorithms, decision trees |
| Sequence | `sequenceDiagram` | Protocol flows, API interactions |
| Class | `classDiagram` | OOP structures, system components |
| State | `stateDiagram-v2` | FSM, state machines |
| ER | `erDiagram` | Database schemas |
| Gantt | `gantt` | Project timelines |
| Mindmap | `mindmap` | Concept hierarchies |
| Block | `block-beta` | Architecture diagrams |

### 2.2 LLM Generation Best Practices

```markdown
## Prompt Template for LLM

Generate ONLY Mermaid code block. Rules:
1. Output ONLY ```mermaid ... ``` block
2. Use graph TD (top-down) or LR (left-right)
3. NO parentheses () in node labels - use brackets []
4. NO special chars: commas, quotes inside labels
5. Keep labels SHORT (max 20 chars)
6. Use meaningful node IDs: A, B, C or N1, N2, N3
```

**Example valid output:**
```mermaid
graph LR
    A[Input Data] --> B[Process]
    B --> C[Output]
    B --> D[Error Handler]
```

### 2.3 Validation & Error Correction Loop

```
LLM Generate → Mermaid Parse →
  IF error: Send error + code back to LLM → Re-generate
  IF valid: Render to PNG/SVG
```

---

## 3. Conversion Pipeline

### 3.1 Mermaid CLI (mmdc)

```bash
# Install
npm install -g @mermaid-js/mermaid-cli

# Convert to PNG
mmdc -i diagram.mmd -o diagram.png -b transparent

# Convert to SVG (recommended for quality)
mmdc -i diagram.mmd -o diagram.svg

# With custom theme
mmdc -i diagram.mmd -o diagram.png -t neutral
```

### 3.2 Integration with PowerPoint

**Option A: PNG/SVG embedding**
- Generate PNG/SVG via mmdc
- Insert as image in slide JSON
- Works với mọi renderer

**Option B: Direct SVG in HTML-based renderers**
- Inline SVG trong slide content
- Chỉ works với web-based presentation tools

### 3.3 Proposed visualSpec Schema Change

```json
{
  "visualSpec": {
    "type": "mermaid",
    "code": "graph LR\n    A[Start] --> B[End]",
    "theme": "neutral",
    "renderFormat": "png"
  }
}
```

**Fallback for legacy:**
```json
{
  "visualSpec": {
    "type": "description",
    "text": "Flowchart showing Start connected to End"
  }
}
```

---

## 4. Pros/Cons Analysis

### Pros
- **LLM-friendly**: Text-based, easy to generate/validate
- **Standardized**: Well-documented syntax, wide adoption
- **CLI tool available**: `mmdc` converts to PNG/SVG/PDF
- **Error detection**: Parser gives clear error messages
- **Version control friendly**: Diff-able text format
- **Academic-relevant types**: Flowchart, sequence, class, ER diagrams

### Cons
- **Requires Node.js runtime**: mmdc needs Puppeteer/Chromium
- **No direct PowerPoint export**: Must go through image format
- **Limited styling**: Less flexible than custom SVG
- **Complex diagrams**: Very large diagrams may be hard to layout
- **Learning curve**: Team needs to learn Mermaid syntax rules

---

## 5. Implementation Recommendations

### Phase 1: Schema Update
- Add `visualSpec.type: "mermaid" | "description" | "diagram"`
- Keep backward compatibility với existing `diagram.nodes/edges`

### Phase 2: Build Conversion Pipeline
```
Gemini Output (Mermaid code)
    → Validate syntax (mermaid.parse)
    → If error: retry với error feedback
    → Convert via mmdc → PNG/SVG
    → Insert vào slide JSON as image
```

### Phase 3: Prompt Engineering
- Update system prompt với Mermaid syntax rules
- Add few-shot examples cho từng diagram type
- Implement validation feedback loop

---

## 6. Code Example: Full Pipeline

```javascript
// pipeline.js
const { exec } = require('child_process');
const fs = require('fs');

async function convertMermaidToImage(mermaidCode, outputPath) {
  const tempFile = '/tmp/diagram.mmd';
  fs.writeFileSync(tempFile, mermaidCode);

  return new Promise((resolve, reject) => {
    exec(`mmdc -i ${tempFile} -o ${outputPath} -b transparent`,
      (error, stdout, stderr) => {
        if (error) reject(stderr);
        else resolve(outputPath);
      });
  });
}

// Usage in slide generation
const slide = {
  visualSpec: {
    type: "mermaid",
    code: "graph TD\n    A[CPU] --> B[Memory]\n    A --> C[I/O]"
  }
};

const imagePath = await convertMermaidToImage(
  slide.visualSpec.code,
  './output/slide-5-diagram.png'
);
```

---

## Sources

- [Mermaid CLI - GitHub](https://github.com/mermaid-js/mermaid-cli)
- [Mermaid Online Converter](https://mermaidonline.live)
- [x-cmd Mermaid Documentation](https://x-cmd.com)
- [AI Mermaid Generation Best Practices - Medium](https://medium.com)
- [Cursor AI + Mermaid Integration](https://cursorintro.com)

---

## Unresolved Questions

1. **Chromium dependency**: mmdc requires Puppeteer - acceptable for server-side pipeline?
2. **Diagram complexity limit**: What's max nodes before layout breaks?
3. **Theme customization**: How to match Mermaid output với slide color palette?
4. **Error rate**: Need to measure LLM Mermaid generation accuracy in practice

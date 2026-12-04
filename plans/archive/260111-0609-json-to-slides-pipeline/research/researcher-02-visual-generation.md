# Visual Generation Tools Research

## Executive Summary
Mapping visualSpec JSON to actual visuals requires different tools per visual kind. Recommended stack: **Schemdraw** (circuits), **Mermaid.js** (diagrams/flows), **DALL-E 3 API** (conceptual images), **SVG.js** (programmatic SVG).

---

## Tool Recommendations by Visual Kind

| Visual Kind | Primary Tool | Fallback | Output Format |
|-------------|--------------|----------|---------------|
| `circuit` | Schemdraw (Python) | CircuiTikZ | SVG/PNG |
| `diagram` | Mermaid.js | D3.js | SVG |
| `process` | Mermaid.js flowchart | D3.js | SVG |
| `timeline` | Mermaid.js timeline | vis-timeline | SVG |
| `table` | HTML/CSS | Markdown→HTML | HTML/PNG |
| `comparison` | Mermaid.js/HTML table | Chart.js | SVG/HTML |
| `tree` | Mermaid.js mindmap | D3.js tree | SVG |
| `image` | DALL-E 3 API | Stable Diffusion | PNG/JPEG |
| `list` | HTML/CSS | SVG text | HTML/SVG |

---

## 1. Circuit Diagrams - Schemdraw

**Library**: `schemdraw` v0.22+ (Python)
**Install**: `pip install schemdraw`

```python
import schemdraw
from schemdraw import elements as elm

with schemdraw.Drawing() as d:
    d += elm.Resistor().label('R1\n100Ω')
    d += elm.Capacitor().label('C1\n10μF')
    d += elm.Ground()
    d.save('circuit.svg')
```

**JSON→Circuit mapping**:
```json
{
  "kind": "circuit",
  "elements": [
    {"type": "resistor", "label": "R1", "value": "100Ω"},
    {"type": "capacitor", "label": "C1", "value": "10μF"}
  ]
}
```

**Complexity**: Medium - requires element type mapping dictionary

---

## 2. Diagrams/Process/Timeline - Mermaid.js

**Library**: `mermaid` (Node.js) or `@mermaid-js/mermaid-cli`
**Install**: `npm install @mermaid-js/mermaid-cli`

```javascript
// Programmatic API
import mermaid from 'mermaid';
mermaid.initialize({ startOnLoad: false });
const { svg } = await mermaid.render('id', `
  flowchart LR
    A[Start] --> B[Process]
    B --> C[End]
`);
```

**CLI rendering**:
```bash
mmdc -i diagram.mmd -o output.svg -t dark
```

**Supported diagram types**:
- `flowchart` → process, diagram
- `timeline` → timeline
- `mindmap` → tree
- `classDiagram` → comparison (structured)

**Complexity**: Low - text-based DSL, easy JSON→text conversion

---

## 3. AI Image Generation - DALL-E 3

**API Endpoint**: `POST /v1/images/generations`

```javascript
const response = await openai.images.generate({
  model: "dall-e-3",
  prompt: "Educational diagram showing...",
  size: "1024x1024",
  quality: "standard",
  style: "natural"
});
const imageUrl = response.data[0].url;
```

**JSON→Prompt mapping**:
```json
{
  "kind": "image",
  "subject": "transistor amplifier concept",
  "style": "technical illustration",
  "elements": ["transistor", "signal flow", "amplification"]
}
```

**Prompt template**: `"Educational {style} of {subject}, showing {elements.join(', ')}, clean white background, suitable for presentation slide"`

**Complexity**: Low - simple API call, prompt engineering needed

**Alternatives**:
- GPT-4o image gen (multimodal, newer)
- Google Imagen 3 (via Vertex AI)
- Stable Diffusion (self-hosted, free)

---

## 4. Programmatic SVG - SVG.js

**Library**: `@svgdotjs/svg.js`
**Install**: `npm install @svgdotjs/svg.js`

```javascript
import { SVG } from '@svgdotjs/svg.js';

const draw = SVG().size(800, 600);
draw.rect(100, 100).fill('#f06').move(50, 50);
draw.text('Label').font({ size: 16 }).move(60, 160);
const svgString = draw.svg();
```

**Use cases**: Custom shapes, lists, tables when HTML not suitable

**Complexity**: Medium - requires layout logic

---

## 5. Tables & Lists - HTML/CSS

**Approach**: Generate HTML, convert to image via Puppeteer

```javascript
import puppeteer from 'puppeteer';

const html = `<table class="styled-table">...</table>`;
const browser = await puppeteer.launch();
const page = await browser.newPage();
await page.setContent(html);
await page.screenshot({ path: 'table.png', fullPage: true });
```

**Complexity**: Low - straightforward HTML generation

---

## Integration Architecture

```
visualSpec JSON
      │
      ▼
┌─────────────────┐
│  Router/Switch  │ ← routes by "kind" field
└─────────────────┘
      │
      ├── circuit → Schemdraw (Python subprocess)
      ├── diagram/process/timeline/tree → Mermaid.js
      ├── image → DALL-E 3 API
      ├── table/list/comparison → HTML→Puppeteer
      └── custom → SVG.js
      │
      ▼
   SVG/PNG output → Embed in slide
```

**Recommended pipeline**:
1. Parse visualSpec JSON
2. Route to appropriate generator by `kind`
3. Generate visual (SVG preferred, PNG for images)
4. Return base64 or file path for slide embedding

---

## Complexity Estimates

| Component | Effort | Notes |
|-----------|--------|-------|
| Mermaid integration | 4h | Text DSL, straightforward |
| Schemdraw integration | 8h | Python subprocess, element mapping |
| DALL-E integration | 2h | Simple API, needs prompt templates |
| HTML table/list | 4h | Template engine + Puppeteer |
| SVG.js fallback | 6h | Layout logic needed |
| Router/orchestrator | 4h | Switch logic + error handling |
| **Total** | **~28h** | For full implementation |

---

## Recommendations

1. **Start with Mermaid.js** - covers diagram/process/timeline/tree (4 kinds)
2. **Add DALL-E 3** - quick win for conceptual images
3. **HTML+Puppeteer** - tables and lists
4. **Schemdraw last** - circuit-specific, can defer if not priority

---

## Unresolved Questions

1. Circuit complexity: How detailed are expected circuit diagrams? Simple RC or full IC schematics?
2. Image caching: Should AI-generated images be cached to avoid regeneration costs?
3. Offline mode: Need Stable Diffusion fallback for offline/cost-free operation?
4. SVG vs PNG: Prefer vector (SVG) for all except AI images? PowerPoint SVG support varies.

---

## Sources

- [Schemdraw PyPI](https://pypi.org/project/schemdraw/)
- [Mermaid.js GitHub](https://github.com/mermaid-js/mermaid)
- [OpenAI DALL-E API](https://openai.com/api/)
- [DataCamp DALL-E Tutorial](https://datacamp.com)

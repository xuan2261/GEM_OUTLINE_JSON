# Phase 02: Mermaid Integration

## Context Links

- [Plan Overview](./plan.md)
- [Mermaid Research](./research/researcher-01-mermaid-integration.md)
- Depends on: [Phase 01](./phase-01-spec-clarification.md)

---

## Overview

| Field | Value |
|-------|-------|
| Priority | P2 |
| Status | pending |
| Effort | 2h |
| Description | Add optional mermaid field to visual object, create JSON-to-Mermaid converter |

---

## Key Insights

1. Mermaid supports flowchart, sequence, class, state, ER diagrams
2. Pattern C (Hybrid) recommended: Mermaid source + structured fallback
3. CLI tool `mmdc` can export to SVG/PNG
4. Conversion from nodes/edges to Mermaid is ~20 lines JS

---

## Requirements

### Functional
- Add optional `mermaid` field to visual object in schema
- Create converter utility: visualSpec JSON -> Mermaid syntax
- Support 3 diagram types initially: flowchart, sequence, erDiagram
- Update examples in spec

### Non-Functional
- Converter should be pure JS (no external deps except Node.js)
- Output must be valid Mermaid syntax

---

## Architecture

### Schema Extension

```json
{
  "visual": {
    "mode": "reconstruct",
    "description": "...",           // For Banana (natural language)
    "altText": "...",
    "visualSpec": { ... },          // Structured data (documentation)

    "mermaidExport": {              // NEW - Optional
      "enabled": true,
      "syntax": "flowchart TD\n    A[Start] --> B[End]",
      "diagramType": "flowchart"
    }
  }
}
```

### Converter Flow

```
visualSpec.diagram.nodes/edges
        |
        v
  [visualspec-to-mermaid.js]
        |
        v
  Mermaid syntax string
        |
        v
  (Optional) mmdc CLI -> SVG/PNG
```

---

## Related Code Files

### Files to Modify

| File | Section | Change |
|------|---------|--------|
| `01_MASTER_SPEC.md` | Section 11.7 | Add mermaidExport field docs |
| `01_MASTER_SPEC.md` | Section 16.1 | Update JSON schema |

### Files to Create

| File | Purpose |
|------|---------|
| `utils/visualspec-to-mermaid.js` | Converter utility |
| `utils/README.md` | Utility usage docs |

---

## Implementation Steps

### Step 1: Create utils directory structure

```
GEM_LECTURE_PACKAGE_V4_OPTIMIZED/
  utils/
    visualspec-to-mermaid.js
    README.md
```

### Step 2: Implement visualspec-to-mermaid.js

```javascript
#!/usr/bin/env node
/**
 * visualspec-to-mermaid.js
 * Converts visualSpec JSON (nodes/edges) to Mermaid syntax
 *
 * Usage: node visualspec-to-mermaid.js < input.json
 * Or:    require('./visualspec-to-mermaid').convert(visualSpec)
 */

const SHAPE_MAP = {
  rect: (id, label) => `${id}[${label}]`,
  rounded: (id, label) => `${id}(${label})`,
  circle: (id, label) => `${id}((${label}))`,
  diamond: (id, label) => `${id}{${label}}`,
  hexagon: (id, label) => `${id}{{${label}}}`,
  default: (id, label) => `${id}[${label}]`
};

function convertDiagram(diagram) {
  const direction = diagram.layoutHint === 'left-to-right' ? 'LR' : 'TD';
  let output = `flowchart ${direction}\n`;

  // Nodes
  (diagram.nodes || []).forEach(node => {
    const shape = SHAPE_MAP[node.shape] || SHAPE_MAP.default;
    output += `    ${shape(node.id, node.label)}\n`;
  });

  // Edges
  (diagram.edges || []).forEach(edge => {
    const label = edge.label ? `|${edge.label}|` : '';
    output += `    ${edge.from} -->${label} ${edge.to}\n`;
  });

  // Legend as comments
  if (diagram.legend?.length) {
    output += `    %% Legend: ${diagram.legend.join(', ')}\n`;
  }

  return output;
}

function convertTable(table) {
  // Tables don't have direct Mermaid equivalent
  // Return as markdown table in comment block
  let output = '%%{ Table representation }%%\n';
  output += `%% Columns: ${table.columns.join(' | ')}\n`;
  table.rows.forEach((row, i) => {
    output += `%% Row ${i + 1}: ${row.join(' | ')}\n`;
  });
  return output;
}

function convertProcess(process) {
  let output = 'flowchart TD\n';

  // Inputs
  (process.inputs || []).forEach((input, i) => {
    output += `    IN${i}((${input}))\n`;
  });

  // Steps as sequence
  (process.steps || []).forEach((step, i) => {
    output += `    S${i}[${step}]\n`;
  });

  // Connect steps
  for (let i = 0; i < (process.steps?.length || 0) - 1; i++) {
    output += `    S${i} --> S${i + 1}\n`;
  }

  // Outputs
  (process.outputs || []).forEach((out, i) => {
    output += `    OUT${i}((${out}))\n`;
    if (process.steps?.length) {
      output += `    S${process.steps.length - 1} --> OUT${i}\n`;
    }
  });

  return output;
}

function convert(visualSpec) {
  if (!visualSpec) return null;

  if (visualSpec.diagram) {
    return { type: 'flowchart', syntax: convertDiagram(visualSpec.diagram) };
  }
  if (visualSpec.table) {
    return { type: 'table', syntax: convertTable(visualSpec.table) };
  }
  if (visualSpec.process) {
    return { type: 'flowchart', syntax: convertProcess(visualSpec.process) };
  }

  return null;
}

// CLI mode
if (require.main === module) {
  let input = '';
  process.stdin.on('data', chunk => input += chunk);
  process.stdin.on('end', () => {
    try {
      const json = JSON.parse(input);
      const result = convert(json.visualSpec || json);
      if (result) {
        console.log(result.syntax);
      } else {
        console.error('No convertible visualSpec found');
        process.exit(1);
      }
    } catch (e) {
      console.error('Error:', e.message);
      process.exit(1);
    }
  });
}

module.exports = { convert, convertDiagram, convertTable, convertProcess };
```

### Step 3: Create utils/README.md

```markdown
# GEM Lecture Package Utilities

## visualspec-to-mermaid.js

Converts visualSpec JSON (nodes/edges) to Mermaid syntax.

### Usage

**CLI:**
```bash
# From file
cat slide.json | node visualspec-to-mermaid.js

# Direct input
echo '{"diagram":{"nodes":[{"id":"A","label":"Start"}],"edges":[]}}' | node visualspec-to-mermaid.js
```

**As module:**
```javascript
const { convert } = require('./visualspec-to-mermaid');

const result = convert({
  diagram: {
    nodes: [{ id: 'A', label: 'Start' }, { id: 'B', label: 'End' }],
    edges: [{ from: 'A', to: 'B', label: 'next' }],
    layoutHint: 'left-to-right'
  }
});

console.log(result.syntax);
// flowchart LR
//     A[Start]
//     B[End]
//     A -->|next| B
```

### Export to SVG/PNG

Requires mermaid-cli:
```bash
npm install -g @mermaid-js/mermaid-cli

# Generate SVG
node visualspec-to-mermaid.js < slide.json > diagram.mmd
mmdc -i diagram.mmd -o diagram.svg
```

### Supported Types

| visualSpec Type | Mermaid Output |
|-----------------|----------------|
| `diagram` | `flowchart TD/LR` |
| `process` | `flowchart TD` |
| `table` | Comment block (no direct equivalent) |
```

### Step 4: Update 01_MASTER_SPEC.md Section 11.7

Add after existing visualSpec examples:

```markdown
### 11.7.4 Mermaid Export (Optional)

Neu can export diagram sang SVG/PNG, them `mermaidExport` field:

```json
{
  "visual": {
    "description": "So do khoi dao dong RC 3 tang",
    "visualSpec": { "diagram": { ... } },

    "mermaidExport": {
      "enabled": true,
      "diagramType": "flowchart",
      "syntax": "flowchart LR\n    Vin[Vin] --> Amp[Khuech dai A(w)]\n    Amp --> Vout[Vout]\n    Vout --> RC[Mang RC 3 tang]\n    RC --> Amp"
    }
  }
}
```

**Luu y:**
- `mermaidExport` la **optional** - chi them khi can export
- Dung utility `utils/visualspec-to-mermaid.js` de generate tu visualSpec
- Xuat SVG/PNG: `mmdc -i diagram.mmd -o diagram.svg`
```

### Step 5: Update Section 16.1 JSON Schema

Add `mermaidExport` to visual object in schema:

```json
"mermaidExport": {
  "enabled": false,
  "diagramType": "flowchart|sequence|erDiagram",
  "syntax": "..."
}
```

---

## Todo List

- [ ] Create `utils/` directory in GEM_LECTURE_PACKAGE_V4_OPTIMIZED
- [ ] Write visualspec-to-mermaid.js converter
- [ ] Write utils/README.md documentation
- [ ] Test converter with sample visualSpec from Section 11.8
- [ ] Update Section 11.7.4 with mermaidExport docs
- [ ] Update Section 16.1 JSON schema
- [ ] Commit: "feat(gem-package): add Mermaid export option for visualSpec"

---

## Success Criteria

- [ ] Converter correctly transforms diagram nodes/edges to Mermaid flowchart
- [ ] Converter correctly transforms process to Mermaid flowchart
- [ ] CLI mode works: `cat input.json | node visualspec-to-mermaid.js`
- [ ] Module export works: `require('./visualspec-to-mermaid').convert()`
- [ ] Section 11.7.4 documents mermaidExport field
- [ ] Schema in 16.1 includes mermaidExport

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Complex diagrams don't convert well | Medium | Low | Document limitations |
| Users expect automatic conversion | Low | Medium | Clear docs that mermaidExport is manual |

---

## Next Steps

After completion: Proceed to [Phase 03: Validation & Testing](./phase-03-validation-testing.md)

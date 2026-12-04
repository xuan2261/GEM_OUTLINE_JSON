# Phase 3: Optional Mermaid Export

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Depends On:** [Phase 1](./phase-01-spec-clarification.md), [Phase 2](./phase-02-banana-mapping-update.md)
- **Research:** [researcher-01-mermaid-integration.md](./research/researcher-01-mermaid-integration.md)

## Overview

| Field | Value |
|-------|-------|
| Priority | P2 |
| Status | **COMPLETED** |
| Effort | 45m |
| Dependencies | Phase 1, Phase 2 completed |

**Goal:** Add optional `mermaidExport` field to visualSpec for precise diagram rendering via Mermaid CLI.

## Key Insights from Research

1. Mermaid.js is LLM-friendly: text-based, easy to generate/validate
2. CLI tool `mmdc` converts Mermaid → PNG/SVG
3. Deterministic layout vs AI-interpreted description
4. Supported types: flowchart, sequence, class, state, ER, Gantt, mindmap

## Requirements

### Functional
- Add optional `mermaidExport` field to visualSpec
- Document supported Mermaid diagram types for academic use
- Provide syntax examples for common diagram types
- Keep field optional (not required)

### Non-Functional
- Zero impact on existing workflows if not used
- Clear documentation for when to use Mermaid vs description

## Related Code Files

### To Modify
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` (§11 visualSpec)
- `GEM_PRESENTATION_PACKAGE_v5/01_MASTER_SPEC.md` (§13 Structured Visual Spec)

## Implementation Steps

### Step 1: Define mermaidExport Schema

Add to visualSpec section in both specs:

```markdown
### 11.9 Optional Mermaid Export (for precise rendering)

> **Use Case:** When deterministic layout is required and Nano Banana interpretation is insufficient.

`visual.mermaidExport` (optional):
- **type**: Mermaid diagram type
- **code**: Valid Mermaid syntax
- **theme**: neutral | default | forest | dark (optional)
- **renderFormat**: png | svg (default: png)

**Schema:**
```json
{
  "mermaidExport": {
    "type": "flowchart|sequence|class|state|er|gantt|mindmap",
    "code": "graph LR\n    A[Start] --> B[End]",
    "theme": "neutral",
    "renderFormat": "png"
  }
}
```
```

### Step 2: Document Supported Diagram Types

Add table of supported types for academic context:

```markdown
### Mermaid Diagram Types for Academic Use

| Type | Syntax | Best For |
|------|--------|----------|
| Flowchart | `graph TD/LR` | Algorithms, processes, decision trees |
| Sequence | `sequenceDiagram` | Protocol flows, API interactions |
| Class | `classDiagram` | OOP structures, system components |
| State | `stateDiagram-v2` | FSM, state machines |
| ER | `erDiagram` | Database schemas |
| Gantt | `gantt` | Project timelines |
| Mindmap | `mindmap` | Concept hierarchies |
```

### Step 3: Add Syntax Examples

```markdown
### Mermaid Examples

**Flowchart (most common):**
```json
{
  "mermaidExport": {
    "type": "flowchart",
    "code": "graph LR\n    Vin[Vin] --> Amp[Khuếch đại A]\n    Amp --> Vout[Vout]\n    Vout --> RC[Mạng RC]\n    RC --> Amp"
  }
}
```

**Sequence Diagram:**
```json
{
  "mermaidExport": {
    "type": "sequence",
    "code": "sequenceDiagram\n    Client->>Server: Request\n    Server-->>Client: Response"
  }
}
```

**State Diagram:**
```json
{
  "mermaidExport": {
    "type": "state",
    "code": "stateDiagram-v2\n    [*] --> Idle\n    Idle --> Running: Start\n    Running --> Idle: Stop"
  }
}
```
```

### Step 4: Document When to Use

```markdown
### When to Use mermaidExport

| Scenario | Use mermaidExport? | Reason |
|----------|-------------------|--------|
| Simple conceptual diagram | No | description sufficient |
| Complex flowchart with exact connections | Yes | Deterministic layout |
| Comparison table | No | Use table visualSpec |
| State machine / FSM | Yes | Precise transitions |
| Academic technical diagram | Optional | Depends on precision needs |

**Workflow with Mermaid:**
1. AI generates Mermaid code in `mermaidExport`
2. Pipeline validates syntax (mermaid.parse)
3. If error: retry with error feedback
4. Convert via mmdc → PNG/SVG
5. Insert image into slide
```

### Step 5: Update Complete Example

Update the complete visualSpec example to include mermaidExport:

```json
{
  "visual": {
    "mode": "reconstruct",
    "kind": "diagram",
    "description": "Sơ đồ khối dao động RC 3 tầng",
    "renderDescription": "DIAGRAM TYPE: block diagram. NODES: Vin(left), Amplifier(center), RC Network(right), Vout(far-right). CONNECTIONS: sequential with feedback loop. STYLE: horizontal, rounded boxes.",
    "altText": "Sơ đồ khối mạch dao động RC",
    "visualSpec": {
      "_purpose": "Documentation only",
      "diagram": {
        "nodes": [...],
        "edges": [...]
      }
    },
    "mermaidExport": {
      "type": "flowchart",
      "code": "graph LR\n    Vin[Vin] --> Amp[A ω]\n    Amp --> Vout[Vout]\n    Vout --> RC[RC 3 tầng]\n    RC --> Amp",
      "theme": "neutral"
    }
  }
}
```

## Todo List

- [x] Add mermaidExport schema definition to V4 spec
- [x] Add supported diagram types table
- [x] Add syntax examples for common types
- [x] Document when to use mermaidExport
- [x] Update complete visualSpec example
- [x] Update JSON schema (16.1) with mermaidExport field
- [ ] ~~Mirror changes to v5 spec~~ (out of scope per validation)

## Success Criteria

- [x] mermaidExport field documented with clear schema
- [x] Supported diagram types listed with use cases
- [x] Examples provided for top 3 diagram types (flowchart, sequence, state)
- [x] Decision guidance for when to use Mermaid
- [x] Field remains optional (no breaking changes)

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| LLM generates invalid Mermaid | Document validation + retry loop |
| mmdc dependency concern | Document as optional, server-side only |
| Complexity increase | Keep field optional, clear docs |

## Next Steps

After completion, proceed to [Phase 4: Documentation Update](./phase-04-documentation-update.md)

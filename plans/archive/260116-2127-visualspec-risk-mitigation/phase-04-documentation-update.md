# Phase 4: Documentation Update

## Context Links

- **Parent Plan:** [plan.md](./plan.md)
- **Depends On:** [Phase 1](./phase-01-spec-clarification.md), [Phase 2](./phase-02-banana-mapping-update.md), [Phase 3](./phase-03-mermaid-export.md)

## Overview

| Field | Value |
|-------|-------|
| Priority | P2 |
| Status | done |
| Effort | 30m |
| Dependencies | Phase 1-3 completed |

**Goal:** Update project documentation (README, system-architecture) with visualSpec limitations and new fields.

## Key Insights

1. Users need to understand visualSpec limitations upfront
2. FAQ entry prevents repeated confusion
3. System architecture should reflect actual data flow

## Requirements

### Functional
- Add FAQ entry about visualSpec limitations
- Update system architecture diagram if exists
- Add troubleshooting entry for diagram rendering issues

### Non-Functional
- Clear, accessible documentation
- Searchable FAQ entries

## Related Code Files

### To Modify (if exist)
- `docs/system-architecture.md`
- `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md` (if exists)
- `GEM_PRESENTATION_PACKAGE_v5/05_TROUBLESHOOTING.md`

### To Check
- `README.md` (root project)

## Implementation Steps

### Step 1: Add FAQ Entry to Troubleshooting

Add to `GEM_PRESENTATION_PACKAGE_v5/05_TROUBLESHOOTING.md`:

```markdown
## FAQ: visualSpec and Diagram Rendering

### Q: Why doesn't my visualSpec diagram render correctly?

**A:** `visualSpec` (nodes/edges JSON) is for **documentation purposes only**. Nano Banana/renderer reads the `description` or `renderDescription` field as natural language, not the structured JSON.

**Why visualSpec exists:**
- Manual reconstruction reference for designers
- Validation checklist generation
- Future-proofing for advanced renderers
- Documentation of exact diagram structure

**What to do:**
1. Use `renderDescription` field with structured natural language
2. Use `mermaidExport` field for deterministic rendering (optional)
3. Ensure `description` is detailed and includes spatial hints

### Q: What's the difference between description, renderDescription, and visualSpec?

| Field | Purpose | Who reads it |
|-------|---------|--------------|
| `description` | Brief visual description | AI, humans |
| `renderDescription` | Optimized for AI image gen | Nano Banana |
| `visualSpec` | Structured documentation | Humans, future tools |
| `mermaidExport` | Deterministic diagram code | mmdc CLI |

### Q: When should I use mermaidExport?

Use `mermaidExport` when:
- You need deterministic, reproducible layout
- Nano Banana interpretation is insufficient
- The diagram has complex connections/flows
- You have a Mermaid→image pipeline set up

Don't use if:
- Simple conceptual diagram (description is enough)
- You don't have mmdc CLI in your workflow
- The diagram is primarily tabular data
```

### Step 2: Update System Architecture (if exists)

Check and update `docs/system-architecture.md` to show data flow:

```markdown
## Visual Generation Data Flow

```
Universal JSON
├── visual.description ──────────────────────┐
├── visual.renderDescription (preferred) ────┼──> Nano Banana ──> Static Image
├── visual.visualSpec ────> Documentation    │
└── visual.mermaidExport ────> mmdc CLI ─────┴──> PNG/SVG
```

**Priority:**
1. If `renderDescription` exists → use for Nano Banana
2. If `mermaidExport` exists + pipeline → use for precise rendering
3. Fallback to constructed description from visualSpec
```

### Step 3: Add Note to Root README (if applicable)

If root `README.md` mentions visualSpec:

```markdown
> **Note:** As of v4.2+, `visualSpec` is documentation-only.
> Use `renderDescription` for Nano Banana, `mermaidExport` for deterministic rendering.
> See [visualSpec FAQ](./GEM_PRESENTATION_PACKAGE_v5/05_TROUBLESHOOTING.md#faq-visualspec-and-diagram-rendering)
```

### Step 4: Create Quick Reference Card

Add to spec packages:

```markdown
## visualSpec Quick Reference

| Field | Required | Renderer | Purpose |
|-------|----------|----------|---------|
| `description` | Yes | AI reads | Brief description |
| `renderDescription` | Recommended | Nano Banana | Optimized for AI image gen |
| `visualSpec._purpose` | Recommended | None | Documents field purpose |
| `visualSpec.diagram/table` | Optional | None | Structured documentation |
| `mermaidExport` | Optional | mmdc CLI | Deterministic rendering |
| `altText` | Yes | Accessibility | Screen reader text |

**Best Practice:**
```json
{
  "visual": {
    "description": "Brief description",
    "renderDescription": "Structured: DIAGRAM TYPE... NODES... FLOW...",
    "visualSpec": {
      "_purpose": "Documentation only",
      "diagram": { ... }
    }
  }
}
```
```

## Todo List

- [ ] Add FAQ entry to 05_TROUBLESHOOTING.md
- [ ] Check/update docs/system-architecture.md
- [ ] Add note to root README if applicable
- [ ] Create quick reference card
- [ ] Cross-link from spec sections to FAQ

## Success Criteria

- [ ] FAQ answers common visualSpec questions
- [ ] Data flow documented in architecture
- [ ] Quick reference available for field usage
- [ ] All new fields documented with purpose

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| Documentation drift | Cross-link to single source of truth |
| Users miss FAQ | Add inline notes in spec pointing to FAQ |

## Completion Checklist

After all phases complete:
- [ ] Run validation on existing JSON samples (no breaking changes)
- [ ] Review all modified files for consistency
- [ ] Update CHANGELOG if exists
- [ ] Commit with message: "docs(visualSpec): clarify purpose, add renderDescription, optional mermaid"

---

*Phase 4 completes the visualSpec Risk Mitigation plan.*

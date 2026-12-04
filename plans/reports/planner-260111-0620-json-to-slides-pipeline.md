# Planner Report: JSON-to-Slides Pipeline

**Report ID:** planner-260111-0620-json-to-slides-pipeline
**Date:** 2026-01-11
**Status:** Complete

---

## Summary

Đã tạo implementation plan cho JSON-to-Slides Pipeline gồm 4 phases, tổng effort 44h.

## Files Created

| File | Path | Lines |
|------|------|-------|
| Main Plan | `plans/260111-0609-json-to-slides-pipeline/plan.md` | 83 |
| Phase 1 | `plans/260111-0609-json-to-slides-pipeline/phase-01-json-validation.md` | 118 |
| Phase 2 | `plans/260111-0609-json-to-slides-pipeline/phase-02-visual-generation.md` | 178 |
| Phase 3 | `plans/260111-0609-json-to-slides-pipeline/phase-03-slide-rendering.md` | 148 |
| Phase 4 | `plans/260111-0609-json-to-slides-pipeline/phase-04-cli-orchestration.md` | 173 |

## Phase Summary

| Phase | Description | Effort | Priority |
|-------|-------------|--------|----------|
| 1 | JSON validation, citation cleanup, schema | 4h | P1 |
| 2 | Visual generators (Mermaid, Schemdraw, DALL-E, HTML) | 28h | P1 |
| 3 | Slide rendering với python-pptx | 8h | P1 |
| 4 | CLI interface, batch processing | 4h | P2 |

## Tech Stack Decisions

- **python-pptx**: Primary slide generation (mature, offline, full control)
- **Schemdraw**: Circuit diagrams (~20 slides)
- **Mermaid.js**: diagram/process/timeline/tree (~22 slides)
- **DALL-E 3**: Conceptual images (~3 slides)
- **HTML+Puppeteer**: Tables, lists (~12 slides)

## Key Architecture

```
JSON → Validate → Route by visual.kind → Generate SVG/PNG → Embed in PPTX
```

## Execution Order Recommendation

1. **Phase 1 first** - Clean JSON is prerequisite
2. **Phase 3 parallel with Phase 2** - Slide structure independent of visuals
3. **Phase 2** - Most effort, can be incremental (Mermaid first, then others)
4. **Phase 4 last** - Integration after core modules work

## Risks Identified

| Risk | Mitigation |
|------|------------|
| Complex circuits exceed Schemdraw | Fallback to placeholder image |
| DALL-E API costs | Cache generated images |
| Mermaid syntax edge cases | Try/catch + manual fallback |
| SVG embedding in PPTX | Convert SVG→PNG before embed |

## Unresolved Questions

1. Circuit detail level - Simple RC hay full IC schematics?
2. Image caching strategy - Local cache hay cloud storage?
3. Template PPTX - Cần master template hay generate from scratch?
4. Vietnamese font support - Arial có đủ hay cần embed font?

---

## Next Steps

1. Review plan với stakeholder
2. Setup project structure (`src/`, `config/`, `tests/`)
3. Install dependencies: `pip install python-pptx schemdraw Pillow jsonschema`
4. Install Node.js tools: `npm install -g @mermaid-js/mermaid-cli puppeteer`
5. Begin Phase 1 implementation

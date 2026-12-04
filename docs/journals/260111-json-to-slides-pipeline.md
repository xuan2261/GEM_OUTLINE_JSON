# JSON-to-Slides Pipeline - Plan Validated

**Date**: 2026-01-11 06:09
**Severity**: Low
**Component**: Pipeline Architecture
**Status**: Validated (Pending Implementation)

## What Happened

Completed validation of the JSON-to-Slides pipeline plan. 6 critical architecture decisions confirmed with stakeholder. Plan ready for 48h implementation effort.

## The Brutal Truth

This validation phase was necessary but exhausting. We had to pivot from the original Python-centric approach (python-pptx) to Node.js (PptxGenJS) mid-planning because of SVG support issues. The DALL-E integration got axed entirely - honestly a relief given API costs and rate limiting headaches we'd inevitably face.

The frustrating part: we're now maintaining a hybrid Python+Node stack. Schemdraw is Python-only, PptxGenJS is Node-only. Subprocess communication between them is going to be a pain point.

## Technical Details

**Input**: Universal JSON from Gems (55 slides, 10 visual kinds)
**Output**: `.pptx` with embedded SVG/PNG visuals

**Architecture (Post-Validation)**:
```
JSON Input → Validation → Visual Router → Generators → PptxGenJS → PPTX
                              ↓
            ┌─────────────────┼─────────────────┐
            ↓                 ↓                 ↓
      Mermaid.js        Schemdraw          HTML+Puppeteer
    (diagram/tree)    (advanced circuits)    (tables)
            ↓                 ↓                 ↓
          SVG               SVG               PNG
```

**Visual Kind Distribution**:
- Circuit: ~20 slides (Schemdraw - advanced IC/Op-Amp support)
- Diagram/Process/Timeline/Tree: ~22 slides (Mermaid.js)
- Table/Comparison/List: ~12 slides (HTML+Puppeteer)
- Image: 3 slides (Placeholder only - no DALL-E)

## Validated Decisions

| Decision | Choice | Impact |
|----------|--------|--------|
| Circuit complexity | Advanced (IC, Op-Amp) | +6-8h effort |
| AI Image generation | Skip DALL-E | -$$ cost, +placeholders |
| Output format | .pptx only | No Google Slides API |
| Template approach | Generate from scratch | No master template deps |
| Slide library | PptxGenJS (Node.js) | Rewrite Phase 3 |
| Visual stack | Full stack | Mermaid + Schemdraw + HTML |

## Phase Breakdown

| Phase | Effort | Description |
|-------|--------|-------------|
| 1 | 4h | JSON cleanup, schema validation |
| 2 | 28h | Visual generators (Mermaid, Schemdraw, HTML) |
| 3 | 8h | PptxGenJS slide creation |
| 4 | 4h | CLI interface, batch processing |
| **Total** | **48h** | |

## Risks Identified

1. **Circuit complexity** - Advanced schematics may exceed Schemdraw capability
2. **Python↔Node subprocess** - Communication overhead and error handling
3. **Mermaid syntax conversion** - Edge cases in visualSpec→Mermaid DSL
4. **Puppeteer headless** - Platform-specific rendering issues

## Lessons Learned

1. **Validate library capabilities early** - The python-pptx→PptxGenJS pivot could have been avoided with upfront SVG support research
2. **Cost-benefit on AI features** - Dropping DALL-E was the right call. Placeholder images are good enough for educational slides
3. **Hybrid stacks are technical debt** - We accepted Python+Node complexity for Schemdraw's circuit quality. Worth it, but document the pain

## Next Steps

1. [ ] Phase 1: Implement JSON validation against schema
2. [ ] Phase 2: Build visual generators (28h - largest effort)
3. [ ] Phase 3: PptxGenJS integration with SVG embedding
4. [ ] Phase 4: CLI with batch processing support

---

**Status**: Ready for implementation. No blockers.

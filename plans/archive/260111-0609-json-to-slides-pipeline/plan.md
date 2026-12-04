---
title: "JSON-to-Slides Pipeline"
description: "Convert Universal JSON from Gems to PowerPoint presentations with auto-generated visuals"
status: "implemented — TypeScript json2slides CLI canonical (src/cli.ts); Python src/*.py maintenance/frozen"
priority: P1
effort: 48h
branch: main
tags: [pipeline, pptxgenjs, visual-generation, automation, nodejs]
created: 2026-01-11
validated: 2026-01-11
---

# JSON-to-Slides Pipeline

## Overview

Pipeline chuyển đổi Universal JSON output từ Gems thành PowerPoint presentations với hình ảnh tự động.

**Input:** `Bai_Giang_1_Full.json` (55 slides, 10 visual kinds)
**Output:** `.pptx` file với embedded visuals (SVG/PNG)

## Architecture

```
JSON Input → Validation → Visual Router → Generators → Slide Renderer → PPTX Output
                              ↓
            ┌─────────────────┼─────────────────┐
            ↓                 ↓                 ↓
      Mermaid.js        Schemdraw         DALL-E 3
    (diagram/tree)      (circuit)          (image)
            ↓                 ↓                 ↓
          SVG               SVG               PNG
            └─────────────────┼─────────────────┘
                              ↓
                      python-pptx → .pptx
```

## Phases

| Phase | File | Effort | Description |
|-------|------|--------|-------------|
| 1 | [phase-01-json-validation.md](./phase-01-json-validation.md) | 4h | JSON cleanup, schema validation |
| 2 | [phase-02-visual-generation.md](./phase-02-visual-generation.md) | 28h | Visual generators by kind |
| 3 | [phase-03-slide-rendering.md](./phase-03-slide-rendering.md) | 8h | python-pptx slide creation |
| 4 | [phase-04-cli-orchestration.md](./phase-04-cli-orchestration.md) | 4h | CLI interface, batch processing |

## Tech Stack

- **Node.js 18+**: Core pipeline (PptxGenJS)
- **PptxGenJS**: PowerPoint generation (supports SVG natively)
- **schemdraw (Python)**: Advanced circuit diagrams (subprocess call)
- **Mermaid CLI**: Diagrams, trees, timelines
- **Puppeteer**: HTML→PNG (tables)
- ~~OpenAI API~~: Skipped per validation

## Visual Kind Routing

| Kind | Count | Generator | Output |
|------|-------|-----------|--------|
| circuit | ~20 | Schemdraw (advanced) | SVG |
| diagram | ~15 | Mermaid | SVG |
| process | 3 | Mermaid flowchart | SVG |
| timeline | 2 | Mermaid timeline | SVG |
| table | 5 | HTML+Puppeteer | PNG |
| comparison | 4 | HTML table | PNG |
| tree | 2 | Mermaid mindmap | SVG |
| image | 3 | Placeholder/Skip | - |
| list | 3 | HTML+Puppeteer | PNG |
| text | 2 | Skip (text only) | - |

## Success Criteria

1. Valid .pptx opens in PowerPoint/LibreOffice
2. All 55 slides rendered with correct content
3. 90%+ visuals generated successfully
4. CLI supports single file + batch mode
5. Error logging for failed visuals

## Risks

- Circuit complexity may exceed Schemdraw capability
- ~~DALL-E 3 API costs~~ (removed - not using)
- Mermaid syntax conversion edge cases
- Python↔Node.js subprocess communication

---

## Validation Summary

**Validated:** 2026-01-11
**Questions asked:** 6

### Confirmed Decisions

| Decision | User Choice |
|----------|-------------|
| Circuit complexity | Advanced schematics (IC, Op-Amp) - adds 6-8h |
| AI Image generation | Skip DALL-E - use placeholders instead |
| Output format | .pptx only (no Google Slides) |
| Template approach | Generate from scratch (no master template) |
| Slide library | **PptxGenJS (Node.js)** instead of python-pptx |
| Visual stack | Full stack (Mermaid + Schemdraw + HTML tables) |

### Architecture Changes Required

```
JSON Input → Validation → Visual Router → Generators → PptxGenJS → PPTX
                              ↓
            ┌─────────────────┼─────────────────┐
            ↓                 ↓                 ↓
      Mermaid.js        Schemdraw          HTML+Puppeteer
    (diagram/tree)    (advanced circuits)    (tables)
            ↓                 ↓                 ↓
          SVG               SVG               PNG
            └─────────────────┼─────────────────┘
                              ↓
                      PptxGenJS (Node.js) → .pptx
```

### Action Items

- [ ] **Phase 2**: Add advanced circuit support (IC, Op-Amp, transistor configs)
- [ ] **Phase 3**: Rewrite from python-pptx to PptxGenJS (Node.js)
- [ ] **Phase 2**: Remove DALL-E integration, add placeholder handling
- [ ] **Phase 4**: Update CLI to Node.js (or hybrid Python+Node)
- [ ] Update effort estimate: 44h → 48h (+4h for advanced circuits)

### Recommendation

**Proceed to implementation** with noted changes. Key modification: Switch to Node.js/PptxGenJS for native SVG support.

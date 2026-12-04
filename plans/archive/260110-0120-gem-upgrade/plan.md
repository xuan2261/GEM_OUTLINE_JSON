---
title: "GEM_OUTLINE_JSON v4.0 Upgrade"
description: "Nâng cấp hệ thống tạo slide tự động với validation, dual output, visual library, session generator và prompt wizard"
status: completed
priority: P1
effort: 40h
issue: null
branch: null
tags: [feature, backend, automation, ai-tools]
created: 2026-01-10
completed: 2026-01-10
---

# GEM_OUTLINE_JSON v4.0 Upgrade

## Overview

Nâng cấp hệ thống GEM_OUTLINE_JSON từ v3.6.2 lên v4.0 với 5 proposals từ brainstorm analysis:
- **Proposal A**: Multi-Pipeline Integration (Banana + PptxGenJS)
- **Proposal B**: Visual Library Enhancement
- **Proposal C**: Automated Validation Pipeline
- **Proposal D**: Session-Aware Template Generator
- **Proposal E**: Interactive Prompt Wizard CLI

**Target**: Dual output support cho Nano Banana (Google Slides) và PptxGenJS (PowerPoint).

## Phases

| # | Phase | Status | Effort | Description |
|---|-------|--------|--------|-------------|
| 1 | Foundation - Validation Schema | Done | 8h | [phase-01](./phase-01-validation-schema.md) |
| 2 | Output Adapters | Done | 10h | [phase-02](./phase-02-output-adapters.md) |
| 3 | Visual Library | Done | 8h | [phase-03](./phase-03-visual-library.md) |
| 4 | Session Template Generator | Done | 6h | [phase-04](./phase-04-session-generator.md) |
| 5 | Prompt Wizard CLI | Done | 4h | [phase-05](./phase-05-prompt-wizard.md) |
| 6 | Integration & Testing | Done | 4h | [phase-06](./phase-06-integration.md) |

## Dependencies

- Node.js >= 18.0.0
- NPM packages: ajv, pptxgenjs, js-yaml, clipboardy
- Existing v3.6.2 spec files (for reference)

## File Structure (After Implementation)

```
GEM_PRESENTATION_PACKAGE_UNIFIED/
├── CURRENT_v4_0/
│   ├── UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md
│   ├── PROMPT_TEMPLATES_EDU_v4_0.md
│   └── ...
├── SUPPORT/
│   ├── validation/
│   │   ├── slide-schema-v4.json
│   │   └── validate.js
│   ├── adapters/
│   │   ├── banana-adapter.js
│   │   └── pptxgenjs-adapter.js
│   ├── visual-library/
│   │   ├── index.json
│   │   ├── resolver.js
│   │   └── {category}/
│   ├── session-templates/
│   │   ├── session-config.yaml
│   │   └── generate-session.js
│   ├── wizard/
│   │   └── gem-wizard.js
│   ├── pipeline/
│   │   └── run-pipeline.js
│   └── package.json
└── LEGACY_v3/
```

## Success Criteria

1. JSON validation passes 100% of schema fields
2. Both Banana and PptxGenJS adapters work
3. Visual library has >= 16 items
4. Session generator produces valid outlines
5. Wizard generates prompts in < 2 minutes
6. Pipeline success rate >= 95%

## Related Reports

- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)

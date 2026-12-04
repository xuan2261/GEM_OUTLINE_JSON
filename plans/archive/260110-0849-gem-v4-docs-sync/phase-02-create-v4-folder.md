# Phase 02: Create CURRENT_v4_0 Folder

## Overview
- **Priority**: P2
- **Status**: Pending
- **Effort**: 45m
- **Description**: Create CURRENT_v4_0 folder mirroring v3.6.2 structure with updated specs

## Context

Plan expected CURRENT_v4_0 folder but only CURRENT_v3_6_2 exists.
Need to create v4.0 folder with updated specification files.

## Folder Structure

```
GEM_PRESENTATION_PACKAGE_UNIFIED/
├── CURRENT_v3_6_2/          # Keep as reference
├── CURRENT_v4_0/            # NEW - Create this
│   ├── UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md
│   ├── PROMPT_TEMPLATES_EDU_v4_0.md
│   ├── UNIVERSAL_JSON_TO_BANANA_JSON.md
│   ├── COLOR_PALETTES_v4_0.md
│   ├── COLOR_SLIDES_GUIDE_v4_0.md
│   ├── GEM_SETUP_GUIDE_VI_v4_0.md
│   ├── QUICK_START_PACKAGE_v4_0.md
│   └── CHANGELOG_v4_0.md
└── SUPPORT/                 # Already has v4.0 tools
```

## Tasks

### 1. Create Directory
- [ ] Create `CURRENT_v4_0/` folder

### 2. Copy and Update Spec Files
Base on v3.6.2, update version numbers and add v4.0 features:

| Source (v3.6.2) | Target (v4.0) | Changes |
|-----------------|---------------|---------|
| UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md | UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md | Version, SUPPORT tools refs |
| PROMPT_TEMPLATES_EDU_v3_6_2.md | PROMPT_TEMPLATES_EDU_v4_0.md | Version, pipeline cmds |
| COLOR_PALETTES_v3_6_2.md | COLOR_PALETTES_v4_0.md | Version only |
| COLOR_SLIDES_GUIDE_v3_6_2.md | COLOR_SLIDES_GUIDE_v4_0.md | Version only |
| GEM_SETUP_GUIDE_VI_v3_6_2.md | GEM_SETUP_GUIDE_VI_v4_0.md | Version, tool cmds |
| QUICK_START_PACKAGE_v3_6_2.md | QUICK_START_PACKAGE_v4_0.md | Version, CLI refs |

### 3. Create CHANGELOG_v4_0.md
Document v4.0 changes:
- Validation system with JSON Schema
- Output adapters (Banana, PptxGenJS)
- Visual library (16 items)
- Session template generator
- Prompt wizard CLI
- Unified pipeline

### 4. Update START_HERE.md
- [ ] Add CURRENT_v4_0 as recommended version
- [ ] Keep CURRENT_v3_6_2 as legacy reference

## Key v4.0 Additions to Document

```markdown
## New in v4.0

### SUPPORT Tools
- `gem-validate` - JSON schema validation
- `gem-convert` - Output adapters (Banana/PPTX)
- `gem-session` - Session template generator
- `gem-wizard` - Interactive prompt wizard
- `gem-pipeline` - Full automated pipeline
- `gem-visual` - Visual library resolver

### Visual Library
16 pre-built visuals in 4 categories:
- circuits/ (4 SVGs)
- flowcharts/ (4 SVGs)
- diagrams/ (4 SVGs)
- tables/ (4 JSON templates)

### Pipeline Commands
```bash
# Full pipeline
node SUPPORT/pipeline/run-pipeline.js input.json --target both

# Individual tools
node SUPPORT/validation/validate.js input.json
node SUPPORT/adapters/adapter-cli.js input.json --target pptx
```
```

## Success Criteria

1. CURRENT_v4_0 folder exists with all spec files
2. All files have v4.0 version numbers
3. CHANGELOG_v4_0.md documents all new features
4. START_HERE.md points to v4.0 as recommended
5. v3.6.2 preserved for reference

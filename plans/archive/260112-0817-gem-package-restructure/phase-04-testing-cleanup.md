# Phase 4: Testing & Cleanup

## Context Links
- [Main Plan](./plan.md)
- [Phase 3: Enhancement](./phase-03-enhancement-validation.md)
- [Brainstorm Report](../reports/brainstorm-260112-0657-gem-package-restructure.md)

---

## Overview

Test CLI tools with new structure, update documentation, clean up temporary files, final verification of restructure success.

**Estimated effort:** 30 minutes

---

## Key Insights

1. CLI tools must work with new file paths
2. README.md needs update to reflect v5 structure
3. Test with sample JSON to verify pipeline
4. Document any breaking changes

---

## Requirements

- [ ] CLI tools functional with new structure
- [ ] README.md updated
- [ ] Sample JSON validates successfully
- [ ] No orphaned files
- [ ] Backup can be removed after verification

---

## Implementation Steps

### Step 4.1: Test CLI Tools

```bash
cd GEM_PRESENTATION_PACKAGE_v5/tools

# Install dependencies
npm install

# Test 1: Validate JSON schema
npx gem-validate ../test-slides.json --verbose

# Test 2: Convert to Banana JSON
npx gem-convert ../test-slides.json --target banana -v

# Test 3: Full pipeline
npx gem-pipeline ../test-slides.json --target both

# Test 4: Visual library check
npx gem-visual categories
```

Expected results:
| Test | Expected |
|------|----------|
| gem-validate | PASS - no schema errors |
| gem-convert | PASS - valid banana JSON output |
| gem-pipeline | PASS - both outputs generated |
| gem-visual | Categories list displayed |

### Step 4.2: Update tools/package.json

If paths changed, update:
```json
{
  "name": "gem-presentation-tools",
  "version": "5.0.0",
  "description": "CLI tools for GEM Presentation Package v5"
}
```

### Step 4.3: Update Root README.md

Update project README to reflect new structure:

```markdown
## GEM Presentation Package v5

### Quick Start
See [07_QUICK_START.md](./GEM_PRESENTATION_PACKAGE_v5/07_QUICK_START.md)

### Structure
- `01_MASTER_SPEC.md` - Core specification + rules
- `02_PROMPTS_TEMPLATES.md` - All stage prompts
- `03_DESIGN_SYSTEM.md` - Colors + layout
- `04_BANANA_MAPPING.md` - JSON conversion
- `05_TROUBLESHOOTING.md` - Error fixes
- `06_EXAMPLES.md` - Sample slides
- `07_QUICK_START.md` - Entry point

### Gem Knowledge Upload
Upload these 4 files:
1. 01_MASTER_SPEC.md
2. 02_PROMPTS_TEMPLATES.md
3. 03_DESIGN_SYSTEM.md
4. 04_BANANA_MAPPING.md
```

### Step 4.4: Update docs/codebase-summary.md

Add section for v5 structure changes.

### Step 4.5: Final Line Count Verification

```bash
# Count lines in new files
wc -l GEM_PRESENTATION_PACKAGE_v5/*.md

# Compare with source total (~2048 lines)
# Target: ≥ 2000 lines (no content loss)
```

### Step 4.6: Cleanup

```bash
# Remove backup after verification (optional)
# rm -rf GEM_PRESENTATION_PACKAGE_UNIFIED_backup_*

# Remove old unified directory (after full verification)
# rm -rf GEM_PRESENTATION_PACKAGE_UNIFIED
```

**WARNING**: Only remove backups after thorough verification!

### Step 4.7: Create CHANGELOG Entry

Add to 01_MASTER_SPEC.md or separate CHANGELOG.md:

```markdown
## v5.0.0 (2026-01-12)

### Changed
- Restructured from 32+ files to 7 flat modular files
- Consolidated duplicate content from v3.6.2/v4.0
- Emphasized Stage 2 Coverage Gate with ⭐⭐⭐ symbols

### Added
- Cross-file navigation
- Unified TOC in each file
- Visual callout boxes for critical checkpoints

### Archived
- CURRENT_v3_6_2 → _archive/v3.6.2/
- LEGACY_v3 → _archive/legacy/
- HUONG_DAN_SU_DUNG_CHI_TIET.md → _archive/

### Removed
- Duplicate content (80% reduction)
```

---

## Todo List

- [ ] Run npm install in tools/
- [ ] Test gem-validate with sample JSON
- [ ] Test gem-convert with sample JSON
- [ ] Test gem-pipeline with sample JSON
- [ ] Update tools/package.json version
- [ ] Update root README.md
- [ ] Update docs/codebase-summary.md
- [ ] Verify final line count
- [ ] Add CHANGELOG entry
- [ ] Optional: Remove backup after verification

---

## Success Criteria

| Criteria | Validation |
|----------|------------|
| CLI tools work | All 4 tests pass |
| README updated | New structure documented |
| Line count preserved | ≥ 2000 lines total |
| No orphaned files | All files in new structure |
| CHANGELOG added | v5.0.0 entry exists |

---

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| CLI tools break | High | Keep backup until verified |
| Missing documentation | Low | Review all docs/ files |
| Premature cleanup | High | Only remove after full test |

---

## Post-Completion Checklist

After all phases complete:

- [ ] All 7 files created in GEM_PRESENTATION_PACKAGE_v5/
- [ ] _archive/ contains v3.6.2 + legacy
- [ ] tools/ directory functional
- [ ] Stage 2 ⭐⭐⭐ visible in 3+ files
- [ ] Cross-references working
- [ ] CLI tests passing
- [ ] README updated
- [ ] CHANGELOG added
- [ ] Backup verified and can be removed

---

## Final Metrics

| Metric | Before | After | Status |
|--------|--------|-------|--------|
| Files to upload to Gem | 7+ | 4 | ✅ |
| Total markdown files | 32+ | 7 + archive | ✅ |
| Duplicate content | 80% | 0% | ✅ |
| Stage 2 emphasis | Low | High (⭐⭐⭐) | ✅ |

---

## Completion

Mark plan as `completed` in [plan.md](./plan.md) after all phases done.

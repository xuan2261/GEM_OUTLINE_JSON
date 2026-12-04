# Phase 1: Preparation & Archive

## Context Links
- [Main Plan](./plan.md)
- [Brainstorm Report](../reports/brainstorm-260112-0657-gem-package-restructure.md)

---

## Overview

Backup existing files, create new directory structure, archive old versions (v3.6.2, LEGACY_v3). This phase ensures no content loss before merge operations.

**Estimated effort:** 30 minutes

---

## Key Insights

1. CURRENT_v3_6_2 has 80% overlap with v4.0 - archive entirely
2. LEGACY_v3 outdated - archive without merge
3. HUONG_DAN_SU_DUNG_CHI_TIET.md content distributed to new files - can be archived
4. CLI tools in SUPPORT/ must remain functional

---

## Requirements

- [ ] Full backup before any changes
- [ ] Create manifest of all source files with line counts
- [ ] New v5 directory structure ready
- [ ] Old versions archived, not deleted

---

## Implementation Steps

### Step 1.1: Create Backup
```bash
# Create timestamped backup
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED GEM_PRESENTATION_PACKAGE_UNIFIED_backup_20260112
```

### Step 1.2: Generate File Manifest
```bash
# Count lines in all source files
wc -l GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v4_0/*.md
wc -l GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/*.md
```

Expected manifest:
| File | Lines |
|------|-------|
| UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md | ~788 |
| CORE_RULES_v4_0.md | ~192 |
| EXECUTION_CHECKLIST_v4_0.md | ~167 |
| LAYOUT_FORMULAS_v4_0.md | ~285 |
| COLOR_PALETTES_v4_0.md | ~86 |
| COLOR_SLIDES_GUIDE_v4_0.md | ~45 |
| PROMPT_TEMPLATES_EDU_v4_0.md | ~121 |
| QUICK_START_PACKAGE_v4_0.md | ~101 |
| GEM_SETUP_GUIDE_VI_v4_0.md | ~102 |
| UNIVERSAL_JSON_TO_BANANA_JSON.md | ~108 |
| CHANGELOG_v4_0.md | ~53 |
| **Total v4.0** | **~2048** |

### Step 1.3: Create New Directory Structure
```bash
mkdir -p GEM_PRESENTATION_PACKAGE_v5
mkdir -p GEM_PRESENTATION_PACKAGE_v5/tools
mkdir -p GEM_PRESENTATION_PACKAGE_v5/_archive/v3.6.2
mkdir -p GEM_PRESENTATION_PACKAGE_v5/_archive/legacy
```

### Step 1.4: Archive Old Versions
```bash
# Archive v3.6.2
mv GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/* GEM_PRESENTATION_PACKAGE_v5/_archive/v3.6.2/

# Archive LEGACY_v3
mv GEM_PRESENTATION_PACKAGE_UNIFIED/LEGACY_v3/* GEM_PRESENTATION_PACKAGE_v5/_archive/legacy/

# Archive detailed guide (content distributed)
mv GEM_PRESENTATION_PACKAGE_UNIFIED/HUONG_DAN_SU_DUNG_CHI_TIET.md GEM_PRESENTATION_PACKAGE_v5/_archive/
```

### Step 1.5: Copy Tools Directory
```bash
# Copy tools with all subdirectories
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/validation GEM_PRESENTATION_PACKAGE_v5/tools/
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/adapters GEM_PRESENTATION_PACKAGE_v5/tools/
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/visual-library GEM_PRESENTATION_PACKAGE_v5/tools/
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/pipeline GEM_PRESENTATION_PACKAGE_v5/tools/
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/wizard GEM_PRESENTATION_PACKAGE_v5/tools/
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/session-templates GEM_PRESENTATION_PACKAGE_v5/tools/
cp -r GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/lib GEM_PRESENTATION_PACKAGE_v5/tools/
cp GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT/package.json GEM_PRESENTATION_PACKAGE_v5/tools/
```

---

## Todo List

- [ ] Create backup of GEM_PRESENTATION_PACKAGE_UNIFIED
- [ ] Generate file manifest with line counts
- [ ] Create GEM_PRESENTATION_PACKAGE_v5 directory
- [ ] Create _archive subdirectories
- [ ] Move CURRENT_v3_6_2 to _archive/v3.6.2
- [ ] Move LEGACY_v3 to _archive/legacy
- [ ] Move HUONG_DAN_SU_DUNG_CHI_TIET.md to _archive
- [ ] Copy tools directory structure
- [ ] Verify backup integrity

---

## Success Criteria

| Criteria | Validation |
|----------|------------|
| Backup exists | `ls GEM_PRESENTATION_PACKAGE_UNIFIED_backup_*` |
| v5 structure created | All 7 target file placeholders exist |
| Archive complete | v3.6.2 + legacy moved |
| Tools copied | `ls GEM_PRESENTATION_PACKAGE_v5/tools/` |
| No data loss | Compare line counts before/after |

---

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Accidental deletion | High | Create backup first |
| Broken tool paths | Medium | Update package.json paths after copy |
| Missing files | Medium | Verify manifest before/after |

---

## Next Phase

After completion, proceed to [Phase 2: File Merge & Creation](./phase-02-file-merge.md)

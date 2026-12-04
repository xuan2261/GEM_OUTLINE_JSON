# Phase 01: Spec Clarification

## Context Links

- [Plan Overview](./plan.md)
- [Brainstorm Report](../reports/brainstorm-260116-2029-visualspec-risk-analysis.md)
- [Spec Analysis](./research/researcher-02-spec-analysis.md)

---

## Overview

| Field | Value |
|-------|-------|
| Priority | P1 |
| Status | pending |
| Effort | 1h |
| Description | Update spec to clarify visualSpec is documentation only, add Banana limitation warning |

---

## Key Insights

1. Nano Banana only reads `visualization.description` (natural language)
2. visualSpec JSON (nodes/edges) is NOT parsed by Banana
3. Current spec lacks explicit clarification about this limitation
4. 03_BANANA_MAPPING already flattens visualSpec to text, but reason unclear

---

## Requirements

### Functional
- Add clarification note in Section 11 about visualSpec purpose
- Add warning box about Nano Banana limitation
- Update README with disclaimer

### Non-Functional
- Keep backward compatibility with existing JSON schema
- No breaking changes to pipeline

---

## Related Code Files

### Files to Modify

| File | Section | Change |
|------|---------|--------|
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` | Section 11.7-11.8 | Add clarification block |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/03_BANANA_MAPPING.md` | Section A/C | Add "Why flatten" explanation |
| `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md` | After "PIPELINE OVERVIEW" | Add disclaimer section |

---

## Implementation Steps

### Step 1: Update 01_MASTER_SPEC.md Section 11

Insert after Section 11.6 (before 11.7):

```markdown
## 11.6.1 visualSpec Purpose Clarification

> **QUAN TRONG:** visualSpec JSON (nodes/edges/columns/rows) la **TAI LIEU** (documentation), KHONG phai cho rendering truc tiep.

| Format | Muc dich | Renderer doc |
|--------|----------|--------------|
| `description` | Natural language cho Nano Banana | **CO** |
| `visualSpec` | Structured data cho validation/manual edit | KHONG |

**Nano Banana Limitation:**
- Chi doc `visualization.description` (text)
- KHONG parse JSON structure (nodes/edges)
- Tat ca visualSpec data phai flatten thanh text trong Banana output

**Use Cases cho visualSpec:**
1. Documentation cho developer/designer
2. Manual reconstruction reference
3. Validation checklist generation
4. Future-proofing (neu co renderer tot hon)
```

### Step 2: Update 03_BANANA_MAPPING.md

Insert after Section A, before Section B:

```markdown
## A.1 Tai sao can flatten visualSpec?

> **CANH BAO:** Nano Banana PRO (2025) **KHONG** parse JSON structure.

| Input | Nano Banana Behavior |
|-------|---------------------|
| `visualSpec.diagram.nodes` | **BO QUA** |
| `visualSpec.diagram.edges` | **BO QUA** |
| `visualization.description` | **DOC VA RENDER** |

Do do, tat ca thong tin tu `visualSpec` phai duoc flatten thanh text trong `visualization.description` de Banana hieu.

**Ket luan:** visualSpec trong Universal JSON la **documentation only** - khong anh huong den Banana output.
```

### Step 3: Update README.md

Insert new section after "PIPELINE OVERVIEW":

```markdown
---

## LUU Y QUAN TRONG

### visualSpec Limitation

> **visualSpec JSON (nodes/edges)** la tai lieu (documentation), **KHONG** duoc Nano Banana render truc tiep.

- **Nano Banana chi doc:** `visualization.description` (natural language)
- **visualSpec dung cho:** validation, manual editing, future renderers
- **Khi xuat Banana JSON:** tat ca visualSpec flatten thanh description text

Xem chi tiet: `03_BANANA_MAPPING.md` Section A.1
```

---

## Todo List

- [ ] Read current Section 11 structure in 01_MASTER_SPEC.md
- [ ] Insert Section 11.6.1 clarification block
- [ ] Read current 03_BANANA_MAPPING.md structure
- [ ] Insert Section A.1 explanation
- [ ] Read current README.md structure
- [ ] Insert disclaimer section after PIPELINE OVERVIEW
- [ ] Verify no broken markdown formatting
- [ ] Commit changes with message: "docs(gem-package): clarify visualSpec is documentation only"

---

## Success Criteria

- [ ] Section 11.6.1 exists with clear table explaining visualSpec vs description
- [ ] 03_BANANA_MAPPING has "Tai sao can flatten" section
- [ ] README has disclaimer visible before Quick Start
- [ ] No syntax errors in markdown files
- [ ] Existing JSON schema unchanged

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Confusing wording | Low | Medium | Use table format for clarity |
| Breaking existing docs links | Low | Low | Only add new sections, don't move |

---

## Next Steps

After completion: Proceed to [Phase 02: Mermaid Integration](./phase-02-mermaid-integration.md)

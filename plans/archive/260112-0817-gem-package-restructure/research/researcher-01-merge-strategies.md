# Markdown Documentation Merge Strategies

## Executive Summary

Research on best practices for merging multiple markdown files into consolidated documentation while preserving content integrity, maintaining organization, handling duplicates, and creating cross-references.

---

## 1. Core Merge Techniques

### 1.1 Tool-Based Approaches

| Tool | Use Case | Pros | Cons |
|------|----------|------|------|
| `@knennigtri/merge-markdown` | CLI merge with TOC | Auto TOC, link resolution, regex find/replace | Requires Node.js |
| `cat *.md > merged.md` | Simple concatenation | Fast, no deps | No dedup, no structure |
| Pandoc | Convert + merge | Multi-format output | Complex for simple tasks |
| Python scripts | Custom logic | Full control | Requires development |

### 1.2 Recommended Workflow

```
1. INVENTORY  → List all source files, identify sections
2. ANALYZE    → Map content overlap, find duplicates
3. STRUCTURE  → Define target hierarchy (H1/H2/H3)
4. MERGE      → Concatenate with section separators
5. DEDUPE     → Remove redundant content
6. CROSSREF   → Add internal links
7. VALIDATE   → Check all links work
```

---

## 2. Preserving Content Without Loss

### 2.1 Pre-Merge Checklist
- [ ] Backup all source files
- [ ] Create manifest listing all files + line counts
- [ ] Hash each file for integrity verification
- [ ] Document source file order

### 2.2 Content Preservation Rules
- Keep original section headers (adjust level if needed)
- Preserve code blocks exactly (no reformatting)
- Maintain image/asset references
- Retain metadata/front matter in designated section

---

## 3. Section Organization

### 3.1 Hierarchy Best Practices
- Single H1 per merged document (title only)
- Use H2 for major sections (formerly separate files)
- Use H3-H4 for subsections
- Max 4 heading levels for readability

### 3.2 Topic Types Structure
```markdown
# Document Title (H1)
## Overview (H2) - Concept type
## Getting Started (H2) - Task type
## API Reference (H2) - Reference type
## Troubleshooting (H2) - Problem/solution type
## Appendix (H2) - Supplementary
```

### 3.3 Section Separators
Use horizontal rules between major sections:
```markdown
---
## New Section
```

---

## 4. Duplicate Content Removal

### 4.1 Detection Strategies
1. **Exact duplicates**: Hash-based comparison (MD5/SHA)
2. **Near duplicates**: Similarity algorithms (Levenshtein, Jaccard)
3. **Semantic duplicates**: Manual review for same concept, different words

### 4.2 Deduplication Workflow
```
1. Run DupeRemover or similar tool for exact matches
2. Use diff tools to find similar paragraphs
3. Keep most complete/updated version
4. Document what was removed and why
```

### 4.3 Common Duplicate Patterns
- Repeated installation instructions
- Duplicate configuration examples
- Redundant introductory paragraphs
- Copy-pasted prerequisite lists

**Rule**: When duplicate found, keep version with:
1. More detail
2. More recent date
3. Better context

---

## 5. Cross-References

### 5.1 Anchor Link Syntax

**Method 1: Auto-generated IDs (GFM compatible)**
```markdown
## My Section Title
...
See [My Section Title](#my-section-title)
```

**Method 2: Explicit anchors (more control)**
```markdown
<a id="custom-anchor"></a>
## My Section Title
...
See [this section](#custom-anchor)
```

**Method 3: Markdown Extra syntax**
```markdown
## My Section Title {#custom-id}
...
See [section](#custom-id)
```

### 5.2 Cross-Reference Best Practices
- Use kebab-case for anchor IDs (lowercase, hyphen-separated)
- Keep anchor names short but descriptive
- Test all links after merge
- Create TOC at document start with all major section links

### 5.3 TOC Template
```markdown
## Table of Contents
- [Overview](#overview)
- [Installation](#installation)
- [Configuration](#configuration)
- [API Reference](#api-reference)
- [Troubleshooting](#troubleshooting)
```

---

## 6. Common Pitfalls

| Pitfall | Prevention |
|---------|------------|
| Lost content during merge | Pre/post line count verification |
| Broken relative links | Update all paths to new location |
| Heading level chaos | Normalize levels before merge |
| Duplicate anchors | Prefix with source file name |
| Orphaned images | Move assets to consolidated folder |
| Inconsistent formatting | Apply linter post-merge |

---

## 7. Recommended Toolchain

```
For this project:
1. Manual concatenation (controlled merge)
2. VS Code + Markdown All in One (TOC generation)
3. markdownlint (formatting validation)
4. Custom script for link verification
```

---

## 8. Quick Reference Checklist

- [ ] All source files backed up
- [ ] Content inventory created
- [ ] Target structure defined
- [ ] Heading levels normalized
- [ ] Duplicates identified and resolved
- [ ] Cross-references added
- [ ] TOC generated
- [ ] All internal links tested
- [ ] Images/assets consolidated
- [ ] Final line count matches expected

---

## Sources

- [IBM Documentation Best Practices](https://ibm.com)
- [merge-markdown CLI Tool](https://github.com/knennigtri/merge-markdown)
- [DupeRemover Tool](https://github.com/topics/duperemover)
- [Stack Overflow - Markdown Anchors](https://stackoverflow.com)
- [MyST Markdown Cross-References](https://mystmd.org)
- [Docsie - Documentation Structure](https://docsie.io)
- [K15t - Documentation Organization](https://k15t.com)

---

## Unresolved Questions

1. Specific file merge order for GEM_PRESENTATION_PACKAGE not yet determined
2. Whether to use auto-generated or explicit anchor IDs depends on target renderer
3. Asset consolidation path needs to be defined based on package structure

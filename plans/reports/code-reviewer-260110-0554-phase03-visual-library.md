# Code Review: Phase 03 Visual Library Implementation

**Date:** 2026-01-10 05:54
**Reviewer:** code-reviewer (d56ed307)
**Score:** 8.5/10

---

## Scope

- Files reviewed: 9 core files + 16 visual assets (12 SVG, 4 JSON templates)
- Lines analyzed: ~850 LOC
- Focus: Security, performance, architecture, integration

---

## Overall Assessment

Implementation is solid with good separation of concerns. Visual library design follows KISS/DRY principles. Minor issues in security validation and error handling need attention.

---

## Critical Issues (0)

None found.

---

## High Priority (2)

### H1. Path Traversal Vulnerability in resolver.js

**File:** `visual-library/resolver.js` (line 52)

```javascript
fullPath: path.join(this.libraryPath, item.file)
```

**Risk:** If `item.file` in index.json is tampered (e.g., `"../../secrets.json"`), path.join does NOT prevent directory traversal.

**Fix:** Add path validation:
```javascript
const fullPath = path.join(this.libraryPath, item.file);
if (!fullPath.startsWith(path.resolve(this.libraryPath))) {
  return { error: 'Invalid path: directory traversal detected' };
}
```

### H2. Missing Null Safety in banana-adapter.js

**File:** `adapters/banana-adapter.js` (line 166, 195)

```javascript
parts.push(`WHAT: ${visual.description}`);  // Can be undefined
parts.push(`ALT: ${visual.altText}`);        // Can be undefined
```

**Fix:** Add null checks:
```javascript
parts.push(`WHAT: ${visual.description || 'No description'}`);
parts.push(`ALT: ${visual.altText || visual.description || 'Visual element'}`);
```

---

## Medium Priority (4)

### M1. Synchronous File I/O in Resolver

**File:** `resolver.js` (lines 19, 69)

`fs.readFileSync` blocks event loop. Consider async versions for production use.

### M2. No Cache Invalidation Strategy

**File:** `resolver.js`

Index is cached at line 17-21, but no mechanism to detect if files changed. Acceptable for static assets but document limitation.

### M3. Duplicate buildSpeakerNotes in BananaAdapter

**File:** `banana-adapter.js` (lines 232-260)

Method duplicates BaseAdapter's `buildSpeakerNotes` (lines 207-233) with only minor label difference ("Elaboration" vs "Chi tiết"). Violates DRY.

**Fix:** Use BaseAdapter's method or make label configurable.

### M4. Feature Matrix Template Structure Mismatch

**File:** `tables/feature_matrix.json`

Template structure differs from `comparison_2col.json`:
- feature_matrix uses `{ feature, values }` row format
- comparison templates use `[cell, cell]` array format

PptxGenJSAdapter's `addTable` (line 329) expects `rows: [[cell]]` format. Feature matrix won't render correctly.

---

## Low Priority (3)

### L1. Hardcoded Colors in SVG

**File:** All SVG files (e.g., `RC_lowpass.svg` line 3)

Colors hardcoded (`#2E5266`). Consider using CSS variables for theme support.

### L2. Missing JSDoc on Some Methods

**Files:** `pptxgenjs-adapter.js` - Several methods lack @param/@returns

### L3. Console Emoji in CLI

**File:** `resolver.js` (lines 224-225)

```javascript
console.log(isValid ? '✓ Valid' : '✗ Invalid');
```

May display incorrectly on some Windows terminals. Use ASCII fallback.

---

## Positive Observations

1. **Clean Architecture:** BaseAdapter pattern enables easy extension
2. **Comprehensive Index:** 16 items with keywords, useCases, labels - excellent for search
3. **Visual Lock Pattern:** WHAT/SOURCE/MODE/LOCK/SPEC/ALT format in BananaAdapter is well-structured
4. **Layout Presets:** Centralized in JSON, covers 20+ slide types
5. **Error Objects:** Resolver returns `{ error }` vs throwing - graceful degradation
6. **CLI Included:** Resolver has built-in CLI for testing/debugging

---

## Recommended Actions

1. **[CRITICAL]** Add path traversal protection in resolver.js
2. **[HIGH]** Add null safety for visual.description/altText
3. **[MEDIUM]** Refactor duplicate buildSpeakerNotes
4. **[MEDIUM]** Fix feature_matrix template to match expected row format
5. **[LOW]** Consider async file I/O for production scaling

---

## Metrics

| Metric | Value |
|--------|-------|
| Files Changed | 9 |
| Visual Assets | 16 (12 SVG, 4 JSON) |
| Critical Issues | 0 |
| High Priority | 2 |
| Medium Priority | 4 |
| Low Priority | 3 |
| Test Coverage | N/A (no tests in scope) |

---

## File Checklist

| File | Status | Notes |
|------|--------|-------|
| visual-library/index.json | OK | Well-structured metadata |
| visual-library/resolver.js | WARN | Path traversal risk |
| adapters/base-adapter.js | OK | Clean integration |
| adapters/banana-adapter.js | WARN | Null safety, DRY violation |
| adapters/pptxgenjs-adapter.js | OK | Good library support |
| circuits/*.svg (4) | OK | Valid SVG, proper labels |
| flowcharts/*.svg (4) | OK | Valid SVG structure |
| diagrams/*.svg (4) | OK | Valid SVG structure |
| tables/*.json (4) | WARN | feature_matrix format mismatch |

---

## Unresolved Questions

1. Should resolver support async operations for high-load scenarios?
2. Is the feature_matrix different format intentional or oversight?
3. Are SVG colors meant to be themeable in future phases?

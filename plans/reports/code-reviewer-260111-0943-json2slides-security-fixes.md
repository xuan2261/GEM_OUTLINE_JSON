# Code Review Report: json2slides Library

**Date:** 2026-01-11
**Reviewer:** code-reviewer
**Scope:** Security fixes verification + remaining issues

---

## Fix Verification Status

| # | Severity | Issue | File | Status |
|---|----------|-------|------|--------|
| 1 | CRITICAL | Command injection (exec -> spawn) | `mermaid-generator.ts` | VERIFIED |
| 2 | CRITICAL | Command injection (exec -> spawn) | `circuit-generator.ts` | VERIFIED |
| 3 | HIGH | MD5 -> SHA256 | `cache.ts` | VERIFIED |
| 4 | HIGH | Puppeteer browser leak | `html-generator.ts` | VERIFIED |
| 5 | HIGH | Sync readFile -> async | `builder.ts` | VERIFIED |

### Verification Details

**1. mermaid-generator.ts (Lines 7, 14-23)**
- Uses `spawn` from `child_process`
- `execCommand()` passes args as array, no shell injection possible
- `stdio: 'pipe'` prevents output leakage

**2. circuit-generator.ts (Lines 8, 14-24)**
- Identical safe pattern with `spawn()`
- Args passed as array: `['python', [tempPy]]`

**3. cache.ts (Line 5, 29)**
- Uses `createHash('sha256')` - cryptographically secure
- Key generation: `sha256(JSON.stringify(spec))`

**4. html-generator.ts (Lines 95-113)**
- 30s timeout with `setTimeout()` as safety net
- `try/finally` ensures `browser.close()` always called
- Page operations have 15s timeout

**5. builder.ts (Lines 6, 199, 211)**
- Uses `readFile` from `fs/promises` (async)
- All file reads are async: `await readFile(visual.path, ...)`

---

## Remaining Issues

### Medium Priority

| File | Line | Issue | Description |
|------|------|-------|-------------|
| `cli.ts` | 22 | Sync file read | `readFileSync` for package.json (startup only, acceptable) |
| `schema-validator.ts` | 62 | Sync file read | `readFileSync` for schema (one-time lazy load, acceptable) |
| `circuit-generator.ts` | 129-137 | String interpolation in Python | User labels injected into Python code without full sanitization |

### Low Priority

| File | Line | Issue | Description |
|------|------|------|-------------|
| `normalizer.ts` | 43-45 | JSON deep clone | `JSON.parse(JSON.stringify())` - inefficient for large objects |
| `html-generator.ts` | 107 | File URL | `file://${htmlFile}` may have issues with special chars in path |
| `router.ts` | 14-25 | Eager instantiation | All generators created at import, not on-demand |

---

## Positive Observations

1. **Consistent error handling** - try/catch with fallbacks throughout
2. **Type safety** - Good TypeScript interfaces, explicit types
3. **Clean architecture** - Clear separation: cleaners, validators, generators, builders
4. **Defensive coding** - Fallback SVGs when tools unavailable
5. **Cache implementation** - Memory + file cache with cleanup
6. **HTML escaping** - `escape()` function in html-generator prevents XSS

---

## Quality Score

| Category | Score | Notes |
|----------|-------|-------|
| Security | 8.5/10 | Critical fixes applied; minor Python injection risk |
| Type Safety | 8/10 | Good coverage; some `any` casts for ESM compat |
| Error Handling | 9/10 | Comprehensive try/catch, graceful fallbacks |
| Code Structure | 9/10 | Clean modules, single responsibility |
| Performance | 7.5/10 | JSON deep clone, eager generator init |
| Documentation | 7/10 | JSDoc present, could use more inline comments |

### Overall Score: **8.2/10**

---

## Recommended Actions

1. **[MEDIUM]** Sanitize Python code generation in circuit-generator.ts:
   - Escape single quotes in labels: `label.replace(/'/g, "\\'")`

2. **[LOW]** Consider lazy generator initialization in router.ts for faster startup

3. **[LOW]** Replace JSON deep clone with structuredClone() or lodash.cloneDeep()

---

## Summary

All 5 critical/high security fixes have been properly implemented. The codebase demonstrates good security practices with spawn() for subprocess execution, SHA256 for hashing, and proper resource cleanup. Remaining issues are medium/low priority with minimal security impact.

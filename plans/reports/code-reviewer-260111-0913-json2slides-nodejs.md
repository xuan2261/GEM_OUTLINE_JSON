# Code Review Report: json2slides Node.js Implementation

**Date:** 2026-01-11
**Reviewer:** code-reviewer
**Scope:** src/*.ts, src/visual/*.ts, src/slides/*.ts

---

## Overall Score: 7.5/10

Implementation is solid with good architecture, proper TypeScript usage, and reasonable error handling. Some security and performance concerns need attention.

---

## Summary

| Category | Status |
|----------|--------|
| TypeScript | PASS - strict mode, no type errors |
| Architecture | GOOD - modular, separation of concerns |
| Security | WARN - command injection risks |
| Performance | WARN - potential memory issues |
| Error Handling | GOOD - graceful fallbacks |
| YAGNI/KISS/DRY | GOOD - minimal violations |

---

## Critical Issues (2)

### 1. Command Injection in mermaid-generator.ts (Line 78)

```typescript
await execAsync(`mmdc -i "${mmdFile}" -o "${outputFile}" -t neutral -b transparent`);
```

**Risk:** File paths containing shell metacharacters could enable command injection.

**Fix:** Use spawn with array args instead of exec with string interpolation:
```typescript
import { spawn } from 'child_process';
await new Promise((resolve, reject) => {
  const proc = spawn('mmdc', ['-i', mmdFile, '-o', outputFile, '-t', 'neutral', '-b', 'transparent']);
  proc.on('close', code => code === 0 ? resolve(null) : reject(new Error(`mmdc failed: ${code}`)));
});
```

### 2. Command Injection in circuit-generator.ts (Lines 93, 133)

```typescript
await execAsync('python -c "import schemdraw"');
await execAsync(`python "${tempPy}"`);
```

**Risk:** Same issue - shell metacharacters in paths.

**Fix:** Use spawn with array arguments.

---

## High Priority (4)

### 1. Unbounded Memory in Batch Processing (pipeline.ts)

```typescript
for (let i = 0; i < jsonFiles.length; i++) {
  const result = await this.run(jsonFile, outputPath);
  results.push(result);  // All results kept in memory
}
```

**Issue:** Large batch could exhaust memory.
**Suggestion:** Stream results or limit batch size.

### 2. Puppeteer Browser Not Closed on Error (html-generator.ts)

```typescript
const browser = await puppeteer.default.launch({ headless: true });
try {
  // ... operations
} finally {
  await browser.close();  // OK - but page errors could leak
}
```

**Issue:** If `page.goto()` times out, browser may not close properly.
**Suggestion:** Add timeout and explicit error handling.

### 3. Synchronous File Read in Hot Path (builder.ts)

```typescript
const svgData = readFileSync(visual.path, 'utf-8');  // Line 199
const imgData = readFileSync(visual.path);  // Line 211
```

**Issue:** Blocking I/O during slide building.
**Suggestion:** Use async `readFile` or pre-load visuals.

### 4. MD5 Hash for Cache Keys (cache.ts)

```typescript
return createHash('md5').update(json).digest('hex');
```

**Issue:** MD5 has collision vulnerabilities (low risk for cache, but not ideal).
**Suggestion:** Use sha256 for better collision resistance.

---

## Medium Priority (5)

### 1. Hardcoded Colors in Generators

Multiple files have hardcoded colors (`#2E5266`, `#333`, etc.) that should come from theme.

### 2. Missing Input Size Limits (json-cleaner.ts)

No validation on input string size before processing. Large JSON could cause issues.

### 3. Unused Constructor Parameter (mermaid-generator.ts)

```typescript
private diagramType: DiagramType;
constructor(diagramType: DiagramType = 'flowchart') {
  this.diagramType = diagramType;  // Never used
}
```

### 4. Type Assertions Without Validation (normalizer.ts)

```typescript
const specNested = spec[key] as Record<string, unknown>;
```

Multiple unsafe casts without runtime checks.

### 5. Console.log in Library Code (router.ts, builder.ts)

```typescript
console.error(`Visual generation failed for ${kind}:`, error);
console.warn(`Failed to embed visual: ${visual.path}`, error);
```

Should use injected logger instead.

---

## Low Priority (4)

### 1. Magic Numbers

- `layout.body.w + layout.visual.w` - implicit full width calculation
- `substring(0, 100)` - arbitrary label truncation
- `errors.slice(0, 5)` - arbitrary limit display

### 2. Redundant Regex Patterns (json-cleaner.ts)

```typescript
/\[cite:\s*\d+\]/g,
/\[cite:\d+\]/g,  // Second pattern is subset of first
```

### 3. Empty Catch Blocks

```typescript
} catch {
  // Ignore cleanup errors
}
```

Consider logging at debug level.

### 4. Non-Null Assertion (schema-validator.ts)

```typescript
return validateFn!;  // Line 65
```

Could use type guard instead.

---

## Positive Observations

1. **Clean Module Structure** - Clear separation: cleaners, validators, normalizers, generators, builders
2. **Graceful Degradation** - Fallbacks when mmdc/puppeteer/schemdraw unavailable
3. **Good TypeScript** - Strict mode, proper interfaces, type exports
4. **Sensible Defaults** - Education theme, reasonable layouts, color palettes
5. **XSS Prevention** - HTML escaping in SVG/HTML generators
6. **Caching Layer** - File-based cache with cleanup for visuals

---

## Metrics

| Metric | Value |
|--------|-------|
| Files Reviewed | 17 |
| Lines of Code | ~1,500 |
| TypeScript Errors | 0 |
| Critical Issues | 2 |
| High Priority | 4 |
| Medium Priority | 5 |
| Low Priority | 4 |

---

## Recommended Actions

1. **[CRITICAL]** Replace `exec()` with `spawn()` in mermaid-generator.ts and circuit-generator.ts
2. **[HIGH]** Add async file reading in builder.ts
3. **[HIGH]** Add browser timeout and proper cleanup in html-generator.ts
4. **[MEDIUM]** Replace MD5 with SHA256 for cache keys
5. **[MEDIUM]** Add input size validation in json-cleaner.ts
6. **[LOW]** Remove unused `diagramType` field or implement its usage

---

## Security Summary

| Risk | Status | Notes |
|------|--------|-------|
| Command Injection | HIGH | exec() with interpolated paths |
| XSS | LOW | Proper escaping implemented |
| Path Traversal | LOW | Uses path.join(), but no explicit validation |
| DoS | MEDIUM | No input size limits |

---

## Unresolved Questions

1. Is schemdraw Python dependency mandatory or optional in production?
2. What is the expected max batch size for `runBatch()`?
3. Should cache keys include version to invalidate on generator changes?

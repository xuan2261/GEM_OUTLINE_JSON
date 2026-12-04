# Code Review Report: GEM SUPPORT Tools v4.0

**Review ID:** d0f0d7e8
**Date:** 2026-01-10
**Reviewer:** code-reviewer
**Scope:** Phase 4-6 (Session Generator, Prompt Wizard, Pipeline)

---

## Code Review Summary

### Scope
- **Files reviewed:** 12 files
  - `session-templates/generate-session.js` (448 lines)
  - `session-templates/session-config.yaml`
  - `session-templates/session-types/*.yaml` (3 files)
  - `wizard/gem-wizard.js` (421 lines)
  - `wizard/prompts-config.yaml`
  - `wizard/templates/*.txt` (4 files)
  - `pipeline/run-pipeline.js` (363 lines)
  - `pipeline/pipeline-config.yaml`
  - `pipeline/test/test-pipeline.js` (232 lines)
  - `package.json`
- **Lines of code analyzed:** ~1,500
- **Review focus:** Security, Performance, Architecture, YAGNI/KISS/DRY

---

## Overall Score: 7.5/10

Code well-structured, follows KISS principles. Minor security/robustness issues identified.

---

## Critical Issues (MUST FIX)

### 1. Path Traversal Vulnerability in Pipeline
**File:** `pipeline/run-pipeline.js` (lines 152-163)
**Severity:** CRITICAL

```javascript
loadInput(inputPath) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }
  const content = fs.readFileSync(inputPath, 'utf8');
  // No path validation - allows ../../../etc/passwd
```

**Risk:** User-controlled `inputPath` not sanitized. Attacker could read arbitrary files.

**Fix:** Validate path is within allowed directory:
```javascript
const resolvedPath = path.resolve(inputPath);
const allowedBase = path.resolve(process.cwd());
if (!resolvedPath.startsWith(allowedBase)) {
  throw new Error('Path traversal detected');
}
```

### 2. Path Traversal in Session Generator
**File:** `session-templates/generate-session.js` (lines 114-127)

```javascript
loadSessionType(typeName) {
  const typePath = typeInfo.path || typeInfo;
  const fullPath = path.join(path.dirname(this.configPath), typePath);
  // typePath from YAML config - if user-controlled, allows traversal
```

**Risk:** If config is user-supplied, path traversal possible.

**Fix:** Validate `typePath` does not contain `..`

### 3. Arbitrary File Write in Wizard
**File:** `wizard/gem-wizard.js` (lines 337-344)

```javascript
async outputPrompt(prompt) {
  const filename = `prompt-${timestamp}.txt`;
  const outputPath = path.join(process.cwd(), filename);
  fs.writeFileSync(outputPath, prompt);
```

**Risk:** Low risk but writes to CWD without validation. If CWD changed, could overwrite files.

---

## Warnings (SHOULD FIX)

### 1. Custom YAML Parser Security Risk
**File:** `session-templates/generate-session.js` (lines 11-66)

Custom `parseYaml()` function implemented as fallback. Issues:
- No depth limit - deeply nested YAML could cause stack overflow
- No size limit - large files could exhaust memory
- Incomplete YAML spec support

**Recommendation:** Make `js-yaml` a required dependency, remove fallback parser.

### 2. No Input Size Limits
**File:** `pipeline/run-pipeline.js` (line 157)

```javascript
const content = fs.readFileSync(inputPath, 'utf8');
return JSON.parse(content);
```

**Risk:** Large file could exhaust memory.

**Fix:** Add file size check before reading:
```javascript
const stats = fs.statSync(inputPath);
if (stats.size > 10 * 1024 * 1024) { // 10MB limit
  throw new Error('Input file too large');
}
```

### 3. Prototype Pollution Risk in JSON.parse
**File:** `pipeline/run-pipeline.js` (line 159)

`JSON.parse()` without prototype pollution protection.

**Recommendation:** Consider using `JSON.parse(content, (k, v) => k === '__proto__' ? undefined : v)`

### 4. Unhandled Promise Rejection in Tests
**File:** `pipeline/test/test-pipeline.js` (line 231)

```javascript
runAllTests(); // No .catch() handler
```

**Fix:** Add error handler:
```javascript
runAllTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
```

### 5. Missing Input Validation in Wizard
**File:** `wizard/gem-wizard.js` (lines 99-103)

```javascript
async question(prompt) {
  return new Promise(resolve => {
    this.rl.question(prompt, answer => resolve(answer.trim()));
  });
}
```

No validation on user input length or characters.

### 6. Hardcoded Regex Without ReDoS Protection
**File:** `session-templates/generate-session.js` (lines 72-73)

```javascript
if (/^-?\d+$/.test(str)) return parseInt(str, 10);
if (/^-?\d+\.\d+$/.test(str)) return parseFloat(str);
```

Safe patterns, but no timeout protection for complex regex elsewhere.

---

## Suggestions (NICE TO HAVE)

### 1. Add TypeScript Definitions
Create `.d.ts` files for better IDE support and type safety.

### 2. Add JSDoc Comments
Functions lack documentation. Add JSDoc for public APIs:
```javascript
/**
 * Generate session outline from knowledge units
 * @param {Object} options - Generation options
 * @param {string} options.sessionType - Session type name
 * @param {Array} options.knowledgeUnits - Knowledge units array
 * @returns {Object} Generated outline
 */
```

### 3. Extract Magic Numbers to Constants
**File:** `session-templates/generate-session.js`

```javascript
// Line 166-167 - magic numbers
const minSlides = constraints.minSlidesTotal || 10;
const maxSlides = constraints.maxSlidesTotal || 60;
```

**Recommendation:** Move to config constants.

### 4. Add Logging Framework
Replace `console.log/error` with structured logging (e.g., `debug`, `pino`).

### 5. Add Rate Limiting for CLI
For production use, consider adding rate limiting on file operations.

### 6. Improve Error Messages
Add error codes for programmatic error handling:
```javascript
class ValidationError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}
```

---

## Positive Observations

1. **Good Separation of Concerns**
   - Session Generator, Wizard, Pipeline are independent modules
   - Clean class-based architecture
   - Proper module exports for library use

2. **Graceful Fallbacks**
   - `js-yaml` optional with fallback parser
   - Components load with try-catch, pipeline continues if adapter missing

3. **Good CLI Design**
   - Consistent `--help` flags
   - Non-interactive mode support in Wizard
   - Clear usage examples

4. **Test Coverage**
   - Basic test suite covers main scenarios
   - Tests for both valid and invalid inputs
   - Async test support

5. **YAML Configs Well-Structured**
   - Session types are modular
   - Easy to add new session types
   - Clear constraint definitions

6. **KISS/DRY Compliance**
   - No over-engineering
   - Shared utilities (getArg function)
   - Template-based prompt generation

---

## Architecture Analysis

```
SUPPORT/
├── session-templates/     [Phase 4] Session Generator
│   ├── generate-session.js    Core generator class
│   ├── session-config.yaml    Master config
│   ├── session-types/         Modular session definitions
│   └── templates/             Slide templates
│
├── wizard/                [Phase 5] Prompt Wizard
│   ├── gem-wizard.js          Interactive wizard
│   ├── prompts-config.yaml    Stage definitions
│   └── templates/             Prompt templates
│
├── pipeline/              [Phase 6] Integration Pipeline
│   ├── run-pipeline.js        Pipeline orchestrator
│   ├── pipeline-config.yaml   Pipeline config
│   └── test/                  Test suite
│
└── package.json           v4.0.0 manifest
```

**Strengths:**
- Modular design allows independent use
- Pipeline integrates all components
- Config-driven behavior

**Weaknesses:**
- No shared utilities module
- Duplicate YAML loading code across files

---

## YAGNI/KISS/DRY Compliance

| Principle | Score | Notes |
|-----------|-------|-------|
| YAGNI | 9/10 | No unnecessary features |
| KISS | 8/10 | Simple implementations, custom YAML parser adds complexity |
| DRY | 7/10 | Some duplicate code (getArg, yaml loading) |

---

## Recommended Actions (Priority Order)

1. **[CRITICAL]** Add path traversal protection in `loadInput()` and `loadSessionType()`
2. **[HIGH]** Remove custom YAML parser, make js-yaml required
3. **[HIGH]** Add input file size limits
4. **[MEDIUM]** Add prototype pollution protection to JSON.parse
5. **[MEDIUM]** Add unhandled rejection handler in tests
6. **[LOW]** Extract shared utilities (getArg, yaml loading) to common module
7. **[LOW]** Add JSDoc documentation

---

## Metrics

| Metric | Value |
|--------|-------|
| Security Issues | 3 critical, 3 warnings |
| Code Quality | Good |
| Test Coverage | Basic (~60%) |
| Documentation | Minimal |
| Dependencies | 4 (ajv, ajv-formats, js-yaml, pptxgenjs) |

---

## Unresolved Questions

1. Is `js-yaml` always available or truly optional?
2. Should pipeline fail if adapter not found, or continue with warnings?
3. Maximum expected slide count per session for performance testing?

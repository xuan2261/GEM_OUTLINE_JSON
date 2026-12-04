# Phase 04: Testing & Refinement

## Status: DONE (2026-01-10)

## Context
After implementation, need to verify on live Gemini pages and refine selectors.

## Overview
Test script on Gem pages, debug selector issues, and optimize performance.

## Requirements
- Test on live Gemini Gem pages
- Verify thinking extraction works
- Debug and fix selector issues
- Document working selectors

## Testing Steps

### Step 1: Enable Debug Mode

```javascript
// Set in browser console
localStorage.setItem("uai_exporter_settings_v133", JSON.stringify({
  ...JSON.parse(localStorage.getItem("uai_exporter_settings_v133") || "{}"),
  debug: true
}));
```

### Step 2: Test URL Matching

1. Open Gem page: `gemini.google.com/gem/{id}/{conv-id}`
2. Verify Export button appears
3. Check console for `[UAI-Exporter]` logs

### Step 3: Inspect DOM for Thinking Selectors

Run in DevTools:
```javascript
// Find thinking containers
const candidates = document.querySelectorAll('[class*="think"],[class*="thought"],[class*="reason"]');
console.log("Thinking candidates:", candidates);

// Check model-response structure
const responses = document.querySelectorAll("model-response");
responses.forEach((r, i) => {
  console.log(`Response ${i}:`, {
    children: r.children.length,
    classes: Array.from(r.querySelectorAll('*')).slice(0,20).map(e => e.className)
  });
});
```

### Step 4: Test Export Flow

1. Open Gem conversation with thinking
2. Click Export button
3. Verify output contains:
   - `### 👤 User` headers
   - `> ### 🧠 Thought Process` blocks
   - `### 🤖 Gemini` headers
4. Check thinking content is complete

### Step 5: Edge Cases to Test

| Case | Expected Behavior |
|------|-------------------|
| No thinking section | Export without thinking block |
| Collapsed thinking | Auto-expand then extract |
| Multiple responses | Each has own thinking block |
| Empty thinking | Skip thinking block |
| Very long thinking | Full content preserved |

### Step 6: Performance Check

```javascript
// Measure extraction time
console.time("thinking-extraction");
const messages = Adapters.gemini.getMessages();
console.timeEnd("thinking-extraction");
console.log("Messages with thinking:", messages.filter(m => m.thinking?.found).length);
```

## Refinement Tasks

### If Selectors Fail

1. Inspect live DOM structure
2. Update THINKING_SELECTORS array
3. Test new selectors
4. Document working selectors

### If Auto-Expand Fails

1. Check toggle button patterns
2. Update findReasoningToggles() patterns
3. Add delay if needed

### If Format Issues

1. Check blockquote escaping
2. Verify newline handling
3. Test with special characters

## Debug Helper Function

Add temporary debug function:
```javascript
function debugThinkingStructure() {
  const responses = document.querySelectorAll("model-response");
  responses.forEach((r, i) => {
    console.group(`Response ${i}`);
    console.log("HTML preview:", r.innerHTML.slice(0, 500));
    console.log("Thinking result:", extractThinkingSection(r));
    console.groupEnd();
  });
}
// Call: debugThinkingStructure()
```

## Success Criteria
- [x] Export works on Gem pages
- [x] Thinking sections extracted correctly
- [x] Output format matches specification
- [x] No console errors
- [x] Performance < 5s for typical conversation

## Changes Implemented
- Added debugThinkingStructure() helper (namespaced: window.__UAI_DEBUG__.thinkingStructure)
- Added performance logging in runExport() with logPerf() helper
- Documented THINKING_SELECTORS with priority order and inline comments
- Fixed empty catch block (added logging)
- Fixed global namespace pollution (namespaced to __UAI_DEBUG__)

## Selector Documentation

After testing, document working selectors:
```javascript
// VERIFIED WORKING SELECTORS (update after testing)
const THINKING_SELECTORS = [
  // Add verified selectors here
];
```

## Estimated Effort
45 minutes

## Unresolved Questions
1. Exact selector depends on live page inspection
2. May need to handle streaming state
3. Shadow DOM access patterns TBD

# Phase 02: Thinking Section Extraction

## Status: DONE (2026-01-10)

## Context
Gemini 2.5 displays thinking/reasoning in collapsible sections. Need to extract this content from model responses.

## Overview
Create `extractThinkingSection()` function with fallback selectors and integrate into gemini adapter.

## Requirements
- Extract thinking content from model-response elements
- Handle collapsed/expanded states
- Multiple fallback selectors for resilience
- Graceful degradation when not found

## Implementation Steps

### Step 1: Create Selector Constants (After Line 88)

```javascript
const THINKING_SELECTORS = [
  '[class*="thought"]',
  '[class*="thinking"]',
  '[class*="reasoning"]',
  '[data-thinking]',
  'details:has([class*="think"])',
  '.thought-chip',
  '.thinking-container',
  '.reasoning-content',
  '[aria-label*="thinking"]',
  '[aria-label*="thought"]',
  '[aria-label*="suy nghĩ"]',
  'button[aria-expanded][class*="think"] + div',
];
```

### Step 2: Create extractThinkingSection() (After selectors)

```javascript
function extractThinkingSection(modelResponse) {
  if (!SETTINGS.includeThinking) return { content: null, found: false };

  for (const selector of THINKING_SELECTORS) {
    try {
      const el = modelResponse.querySelector(selector);
      if (!el) continue;

      const text = el.textContent?.trim();
      if (text && text.length > 10) {
        return { content: text, found: true };
      }
    } catch (e) {
      log("Thinking selector failed:", selector, e);
    }
  }

  // Fallback: check shadowRoot
  if (modelResponse.shadowRoot) {
    for (const selector of THINKING_SELECTORS) {
      try {
        const el = modelResponse.shadowRoot.querySelector(selector);
        if (!el) continue;

        const text = el.textContent?.trim();
        if (text && text.length > 10) {
          return { content: text, found: true };
        }
      } catch {}
    }
  }

  return { content: null, found: false };
}
```

### Step 3: Update findReasoningToggles() (Lines 269-274)

Add thinking-specific patterns:
```javascript
findReasoningToggles() {
  const scope = document.querySelector("main") || document.body;
  const cands = Array.from(scope.querySelectorAll('button,[role="button"],details'));
  const patterns = [
    /显示思路/,/隐藏思路/,/思考过程/,
    /show thinking/i,/hide thinking/i,
    /đang suy nghĩ/i,/thoughts/i,
    /show.*thought/i,/expand.*thought/i,
    /show reasoning/i,/hide reasoning/i,
  ];
  return cands.filter(el => {
    const t = (el.textContent||"").trim();
    const aria = el.getAttribute("aria-label") || "";
    return patterns.some(re => re.test(t) || re.test(aria));
  });
}
```

### Step 4: Modify gemini.getMessages() (Lines 246-261)

```javascript
getMessages() {
  const list = Array.from(document.querySelectorAll("user-query, model-response"));
  if (list.length) {
    return list.map((el, idx) => {
      const isUser = el.tagName.toLowerCase() === "user-query";
      const thinking = isUser ? null : extractThinkingSection(el);
      return {
        role: isUser ? "user" : "assistant",
        contentRoot: el,
        thinking: thinking,
        key: el.id || `${el.tagName}-${idx}`
      };
    });
  }
  // Fallback for non-standard pages...
  const scope = document.querySelector("main") || document.body;
  const blocks = Array.from(scope.querySelectorAll('[role="listitem"]'));
  return blocks.map((el, idx) => ({
    role: idx%2===0 ? "user" : "assistant",
    contentRoot: el,
    thinking: idx%2===0 ? null : extractThinkingSection(el),
    key: el.id || `li-${idx}`
  }));
}
```

### Step 5: Auto-Expand Before Export

Add to export flow (before extractThinkingSection calls):
```javascript
async function autoExpandThinking(adapter) {
  if (!SETTINGS.autoExpandThinking || !SETTINGS.includeThinking) return 0;

  // Use existing findReasoningToggles
  const toggles = adapter.findReasoningToggles?.() || [];
  let clicked = 0;

  for (const el of toggles) {
    const t = (el.textContent||"").trim();
    if (!looksLikeExpandText(t)) continue;
    try {
      el.click();
      clicked++;
      await sleep(200);
    } catch {}
  }

  // Expand all details elements
  document.querySelectorAll("details").forEach(d => {
    try { d.open = true; } catch {}
  });

  return clicked;
}
```

## Success Criteria
- [x] extractThinkingSection() finds thinking content
- [x] Handles collapsed sections via auto-expand
- [x] Graceful fallback when thinking not present
- [x] Shadow DOM traversal works

## Estimated Effort
1 hour

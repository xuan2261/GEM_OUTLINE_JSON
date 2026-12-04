# Brainstorm Report: Gemini Thinking Process Exporter

**Date:** 2026-01-10
**Type:** Solution Brainstorm
**Status:** Completed

---

## 1. Problem Statement

User cần script Tampermonkey để export cuộc hội thoại từ Gemini Gem pages, bao gồm:
- Nội dung chat thông thường (User queries + Gemini responses)
- **Phần "Thinking/Đang suy nghĩ"** - collapsible section hiển thị quá trình reasoning của Gemini 2.5

### Target URLs
- Gemini Gem pages: `gemini.google.com/gem/{gem-id}/{conversation-id}`
- Share pages (bonus): `gemini.google.com/share/{share-id}`

### Desired Output Format
```markdown
### 👤 User
[User message content]

> ### 🧠 Thought Process
> [Thinking content in blockquote format]
> - Step 1: Defining the Goal...
> - Step 2: Establishing Parameters...

### 🤖 Gemini
[Final response content]
```

---

## 2. Technical Analysis

### 2.1 Existing Script (v132) Analysis

Script `ai_exporter_v132.js` đã có:

| Feature | Status | Notes |
|---------|--------|-------|
| Gemini adapter | ✅ Yes | Lines 234-275 |
| `user-query` selector | ✅ Yes | Line 247 |
| `model-response` selector | ✅ Yes | Line 247 |
| Gem page support | ⚠️ Partial | URL matching exists but not optimized |
| Thinking section | ❌ No | Missing entirely |
| Custom output format | ❌ No | Uses generic User/Assistant headers |

### 2.2 DOM Structure Findings

Based on FullInspect.txt analysis:

```
Gemini Architecture:
├── Angular-based (ng-* attributes)
├── Custom Web Components
│   ├── <user-query> - User messages
│   ├── <model-response> - AI responses
│   └── [thinking-container] - Thinking UI (dynamic)
├── Shadow DOM usage (limited)
└── Dynamic content loading
```

**Key Observations:**
1. Gemini uses Angular with dynamic component IDs (`_nghost-ng-c*`, `_ngcontent-ng-c*`)
2. Thinking section likely uses:
   - Collapsible container với toggle button
   - CSS classes chứa `thought`, `thinking`, `reasoning`
   - Possible `<details>` element hoặc custom expand/collapse
3. Content có thể ở trong Shadow DOM của custom elements

### 2.3 Potential Thinking Section Selectors

```javascript
// Primary selectors (cần verify trên live page)
const THINKING_SELECTORS = [
  '[class*="thought"]',
  '[class*="thinking"]',
  '[class*="reasoning"]',
  '[data-thinking]',
  'details[class*="thought"]',
  '.thought-chip',
  '.thinking-container',
  '.reasoning-content',
  // Gemini-specific patterns
  '[aria-label*="thinking"]',
  '[aria-label*="thought"]',
  'button[aria-expanded][class*="think"]',
];
```

---

## 3. Evaluated Approaches

### Approach A: Modify Existing v132 Script
**Effort:** Medium
**Risk:** Low

**Pros:**
- Proven foundation với robust error handling
- Already handles Gemini DOM structure
- Shadow DOM traversal implemented
- Image/attachment handling ready

**Cons:**
- Need to add new selectors carefully
- Output format change requires refactoring `buildMarkdownDoc()`

### Approach B: Create New Specialized Script
**Effort:** High
**Risk:** Medium

**Pros:**
- Clean slate, optimized for Gem pages
- Custom output format from start
- Simpler codebase

**Cons:**
- Duplicate effort on common features
- Miss edge cases already handled in v132
- More maintenance burden

### Approach C: Fork v132 + Heavy Modifications
**Effort:** Medium-High
**Risk:** Low

**Pros:**
- Best of both worlds
- Can diverge as needed
- Keep original as fallback

**Cons:**
- Two codebases to maintain
- May miss upstream fixes

---

## 4. Recommended Solution

### **Approach A: Modify Existing v132 Script** (Recommended)

Lý do:
1. v132 đã có foundation tốt cho Gemini
2. Giảm thiểu effort và risk
3. Tận dụng được các features hiện có (image embed, math extraction, etc.)

### 4.1 Key Modifications Required

```javascript
// 1. Add Gem page URL matching
// @match https://gemini.google.com/gem/*

// 2. New thinking extraction function
function extractThinkingSection(modelResponse) {
  const selectors = [
    '[class*="thought"]',
    '[class*="thinking"]',
    'details:has([class*="think"])',
    // ... more selectors
  ];
  // Return { thinking: string, expanded: boolean }
}

// 3. Modify getMessages() in gemini adapter
gemini: {
  getMessages() {
    const list = Array.from(document.querySelectorAll("user-query, model-response"));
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
}

// 4. New output format in buildMarkdownDoc()
function formatMessage(m, i) {
  if (m.role === "user") {
    return `### 👤 User\n\n${m.md}\n\n`;
  }

  let out = "";
  if (m.thinking) {
    out += `> ### 🧠 Thought Process\n`;
    out += m.thinking.split('\n').map(l => `> ${l}`).join('\n');
    out += `\n\n`;
  }
  out += `### 🤖 Gemini\n\n${m.md}\n\n`;
  return out;
}
```

### 4.2 Auto-Expand Thinking Sections

```javascript
// Add to findReasoningToggles() in gemini adapter
findReasoningToggles() {
  const scope = document.querySelector("main") || document.body;
  const cands = Array.from(scope.querySelectorAll('button,[role="button"],details'));
  const patterns = [
    /显示思路/,/隐藏思路/,/思考过程/,
    /show thinking/i,/hide thinking/i,
    /đang suy nghĩ/i,/thoughts/i,
    /show.*thought/i,/expand.*thought/i
  ];
  return cands.filter(el => {
    const t = (el.textContent||"").trim();
    const aria = el.getAttribute("aria-label") || "";
    return patterns.some(re => re.test(t) || re.test(aria));
  });
}
```

### 4.3 Settings Additions

```javascript
const DEFAULT_SETTINGS = {
  // ... existing settings ...

  // NEW: Thinking export options
  includeThinking: true,
  thinkingFormat: "blockquote",  // "blockquote" | "details" | "inline"
  autoExpandThinking: true,
  thinkingHeader: "🧠 Thought Process",
  userHeader: "👤 User",
  assistantHeader: "🤖 Gemini",
};
```

---

## 5. Implementation Considerations

### 5.1 DOM Discovery Strategy

Vì không thể xác định chính xác selectors từ static HTML dump, cần:

1. **Runtime inspection**: Thêm debug mode log DOM structure
2. **Fallback chain**: Multiple selector strategies
3. **MutationObserver**: Watch for dynamic content loading

```javascript
// Debug helper
function debugDOMStructure(root) {
  if (!SETTINGS.debug) return;
  console.log("[UAI] DOM Structure:", {
    tagName: root.tagName,
    classes: root.className,
    children: Array.from(root.children).map(c => ({
      tag: c.tagName,
      class: c.className?.toString()?.slice(0,50)
    }))
  });
}
```

### 5.2 Handling Dynamic Angular Components

```javascript
// Wait for Angular to render
async function waitForAngularRender(timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const responses = document.querySelectorAll("model-response");
    if (responses.length > 0) {
      // Check if content is rendered
      const hasContent = Array.from(responses).some(r =>
        r.textContent?.trim().length > 10
      );
      if (hasContent) return true;
    }
    await sleep(200);
  }
  return false;
}
```

### 5.3 Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Selectors break after Gemini update | Use multiple fallback selectors + semantic patterns |
| Thinking section not found | Graceful degradation - export without thinking |
| Performance with large conversations | Lazy extraction, progressive loading |
| Shadow DOM access | Use `el.shadowRoot` traversal (already in v132) |

---

## 6. Success Metrics

1. **Functional**: Export includes thinking section when present
2. **Format**: Output matches User/ThoughtProcess/Gemini structure
3. **Reliability**: Works on Gem pages consistently
4. **Performance**: Export completes in <10s for typical conversations
5. **Maintainability**: Selector changes require minimal code updates

---

## 7. Next Steps

1. **Verify selectors**: Inspect live Gemini page với DevTools để xác định exact selectors
2. **Fork v132**: Create v133 với thinking support
3. **Implement extraction**: Add `extractThinkingSection()` function
4. **Test on Gem pages**: Verify with user's specific Gem
5. **Refine output format**: Match user's expected format exactly

---

## 8. Unresolved Questions

1. **Exact thinking selector**: Cần inspect live page để xác định - FullInspect.txt không đủ detail
2. **Multiple thinking blocks**: Một response có thể có nhiều thinking phases?
3. **Streaming vs Final**: Export thinking khi đang stream hay chỉ khi complete?
4. **Gem-specific customizations**: Gem pages có structure khác regular chat?

---

## Sources

- [Greasyfork - AI Chat Exporter scripts](https://greasyfork.org)
- [Google AI Developer Docs - Gemini Thinking](https://ai.google.dev)
- Existing script: `ai_exporter_v132.js`
- DOM analysis: `FullInpect.txt`

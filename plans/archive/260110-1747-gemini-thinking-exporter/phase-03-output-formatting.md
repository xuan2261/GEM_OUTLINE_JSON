# Phase 03: Custom Output Formatting

## Status: DONE (2026-01-10)

## Context
User wants specific output format with emoji headers and blockquote-style thinking sections.

## Overview
Modify `buildMarkdownDoc()` to output custom format: User/ThoughtProcess/Gemini.

## Target Output Format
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

## Requirements
- Custom emoji headers from settings
- Thinking in blockquote format
- Maintain existing features (images, math, etc.)

## Implementation Steps

### Step 1: Create formatThinkingBlock() Helper

```javascript
function formatThinkingBlock(thinking, format) {
  if (!thinking?.content) return "";

  const header = SETTINGS.thinkingHeader || "🧠 Thought Process";
  const content = thinking.content.trim();

  switch (format || SETTINGS.thinkingFormat) {
    case "blockquote":
      const lines = content.split('\n').map(l => `> ${l}`).join('\n');
      return `> ### ${header}\n${lines}\n\n`;

    case "details":
      return `<details>\n<summary>${header}</summary>\n\n${content}\n\n</details>\n\n`;

    case "inline":
      return `**${header}**\n\n${content}\n\n`;

    default:
      return `> ### ${header}\n> ${content.split('\n').join('\n> ')}\n\n`;
  }
}
```

### Step 2: Create formatMessageHeader() Helper

```javascript
function formatMessageHeader(role, platform) {
  if (role === "user") {
    return `### ${SETTINGS.userHeader || "👤 User"}`;
  }

  // Assistant header varies by platform
  if (platform === "gemini") {
    return `### ${SETTINGS.assistantHeader || "🤖 Gemini"}`;
  }
  if (platform === "chatgpt") {
    return `### 🤖 ChatGPT`;
  }
  if (platform === "grok") {
    return `### 🤖 Grok`;
  }
  return `### 🤖 Assistant`;
}
```

### Step 3: Modify buildMarkdownDoc() Message Formatting

Locate the message formatting section and update:

```javascript
// In buildMarkdownDoc(), replace message header logic

for (const m of messages) {
  const header = formatMessageHeader(m.role, platform);

  let block = `${header}\n\n`;

  // Add thinking section for assistant messages (before main content)
  if (m.role === "assistant" && m.thinking?.found) {
    block += formatThinkingBlock(m.thinking, SETTINGS.thinkingFormat);
  }

  // Add main content
  block += `${m.md}\n\n`;

  // Add attachments/images if present
  if (m.attachmentMd) {
    block += m.attachmentMd;
  }

  parts.push(block);
}
```

### Step 4: Update YAML Frontmatter (Optional)

Add thinking metadata to frontmatter:
```javascript
if (SETTINGS.includeYamlFrontMatter) {
  const hasThinking = messages.some(m => m.thinking?.found);
  frontmatter += `thinking_included: ${hasThinking}\n`;
}
```

### Step 5: Ensure Backward Compatibility

Check platform before applying custom format:
```javascript
function shouldUseCustomFormat(platform) {
  // Only use custom emoji format for Gemini Gem pages
  if (platform !== "gemini") return false;

  // Check if any custom header is set
  return SETTINGS.userHeader || SETTINGS.assistantHeader || SETTINGS.thinkingHeader;
}
```

## Success Criteria
- [x] Output matches target format exactly
- [x] Thinking appears before main response
- [x] Blockquote formatting correct
- [x] Emoji headers configurable via settings
- [x] Non-Gemini platforms unaffected

## Estimated Effort
45 minutes

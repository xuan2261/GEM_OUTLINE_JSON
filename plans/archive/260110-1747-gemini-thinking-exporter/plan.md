---
title: "Gemini Thinking Process Exporter"
description: "Modify v132 script to export Gemini thinking sections with custom format"
status: completed
priority: P1
effort: 3h
branch: main
tags: [tampermonkey, gemini, export, thinking]
created: 2026-01-10
completed: 2026-01-10
---

# Gemini Thinking Process Exporter

## Overview

Modify `ai_exporter_v132.js` to support exporting Gemini Gem pages with thinking section extraction. Output format: User/ThoughtProcess/Gemini with emoji headers.

## Target URLs
- Gem pages: `gemini.google.com/gem/{gem-id}/{conversation-id}`
- Share pages (bonus): `gemini.google.com/share/{share-id}`

## Phases

| Phase | Description | Effort |
|-------|-------------|--------|
| 01 | URL matching + new settings | 30m | DONE (2026-01-10) |
| 02 | Thinking section extraction | 1h | DONE (2026-01-10) |
| 03 | Custom output formatting | 45m | DONE (2026-01-10) |
| 04 | Testing & refinement | 45m | DONE (2026-01-10) |

## Key Changes Summary

### 1. Settings Additions (Lines 31-82)
```javascript
includeThinking: true,
thinkingFormat: "blockquote",  // "blockquote" | "details" | "inline"
autoExpandThinking: true,
thinkingHeader: "🧠 Thought Process",
userHeader: "👤 User",
assistantHeader: "🤖 Gemini",
```

### 2. New Function: extractThinkingSection()
- Multiple fallback selectors for thinking container
- Handle collapsed/expanded states
- Return `{ content: string, found: boolean }`

### 3. Modify gemini.getMessages() (Lines 246-261)
- Add `thinking` property to message objects
- Extract thinking content before main response

### 4. Modify buildMarkdownDoc()
- Custom format with emoji headers
- Blockquote format for thinking sections

## Success Criteria
1. Export includes thinking section when present
2. Output matches User/ThoughtProcess/Gemini structure
3. Works on Gem pages consistently
4. Graceful degradation when thinking not found

## Unresolved Questions
1. Exact thinking selector - need live page inspection
2. Multiple thinking blocks per response?
3. Streaming vs final state handling?

## Files
- [Phase 01: URL & Settings](./phase-01-url-matching-settings.md)
- [Phase 02: Thinking Extraction](./phase-02-thinking-extraction.md)
- [Phase 03: Output Formatting](./phase-03-output-formatting.md)
- [Phase 04: Testing](./phase-04-testing-refinement.md)

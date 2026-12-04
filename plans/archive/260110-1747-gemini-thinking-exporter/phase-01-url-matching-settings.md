# Phase 01: URL Matching & Settings

## Context
Script v132 already matches `gemini.google.com/*` but needs explicit Gem page support and new thinking-related settings.

## Overview
Add URL matching for Gem pages and new settings for thinking export configuration.

## Requirements
- Match Gem page URLs explicitly
- Add settings for thinking export options
- Maintain backward compatibility

## Implementation Steps

### Step 1: Verify URL Matching (Line 8)
Current `@match https://gemini.google.com/*` already covers Gem pages. No change needed.

Optional: Add explicit match for clarity:
```javascript
// @match        https://gemini.google.com/gem/*
```

### Step 2: Add New Settings (After Line 62)

Insert after `autoExpandReasoning: false,`:

```javascript
// Thinking export (Gemini 2.5)
includeThinking: true,
thinkingFormat: "blockquote",  // "blockquote" | "details" | "inline"
autoExpandThinking: true,
thinkingHeader: "🧠 Thought Process",
userHeader: "👤 User",
assistantHeader: "🤖 Gemini",
```

### Step 3: Update Storage Key (Line 84)

Change storage key to avoid conflicts:
```javascript
const LS_KEY = "uai_exporter_settings_v133";
```

### Step 4: Add Migration Logic (Lines 90-110)

Add migration for v132 settings:
```javascript
// Migrate from v132
const raw132 = localStorage.getItem("uai_exporter_settings_v132");
if (raw132) {
  const obj = JSON.parse(raw132);
  // Map existing reasoning settings to thinking
  if (obj.includeReasoning !== undefined && obj.includeThinking === undefined) {
    obj.includeThinking = obj.includeReasoning;
  }
  return { ...DEFAULT_SETTINGS, ...obj };
}
```

## Status: DONE (2026-01-10)

## Changes Implemented
- Added 6 thinking settings to DEFAULT_SETTINGS
- Updated storage key v132 → v133
- Added migration logic from v132 with null check fix
- Renamed file to ai_exporter_v133.js
- Version bumped to 1.3.3

## Success Criteria
- [x] Gem page URLs matched correctly (existing wildcard covers)
- [x] New settings available in DEFAULT_SETTINGS
- [x] Old settings migrated properly
- [x] No breaking changes to existing functionality

## Estimated Effort
30 minutes

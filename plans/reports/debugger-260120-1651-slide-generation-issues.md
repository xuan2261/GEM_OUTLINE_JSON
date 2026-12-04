# Debug Report: Slide Image Generation Issues

**Date**: 2026-01-20 16:51
**Debugger ID**: a0fb3a4
**Status**: Investigation Complete

---

## Executive Summary

3 issues investigated for slide 43 (`43-slide-vi-du-chia.jpg`). Root cause identified: **script does NOT pass aspect ratio to Gemini API** - parameters are accepted but never used in API call.

---

## Issue 1: Aspect Ratio 1:1 Instead of 16:9

### Evidence

| File | Dimensions | Aspect Ratio |
|------|-----------|--------------|
| `43-slide-vi-du-chia.jpg` (problematic) | 1024x1024 | 1.00 (1:1) |
| `42-slide-phep-chia.png` (working) | 1376x768 | 1.79 (16:9) |
| `01-slide-cover.png` (working) | 1376x768 | 1.79 (16:9) |

### Root Cause

**Critical Bug in `generate_image.py`**: The script accepts `--aspect` and `--resolution` parameters but **NEVER passes them to the API**.

```python
# Line 75-82: Function accepts parameters
def generate_image(prompt, resolution, aspect_ratio, output_dir, ...):

# Line 132: Parameters are logged
print(f"[Info] Settings: resolution={resolution}, aspect={aspect_ratio}, model={model}")

# Line 137: API call does NOT include aspect/resolution
response = gen_model.generate_content(contents)  # <-- Missing parameters!
```

The `generate_content()` call only passes `contents` (prompt text). No `generation_config` with aspect ratio or resolution is provided.

### Why Slides 1-42 Worked

Slides 1-42 were likely generated using a **different method** or **different API** that properly handled aspect ratio (possibly native Gemini API with proper config, or manual prompt embedding).

---

## Issue 2: Vietnamese Text Display Issues

### Analysis

The `base-style.md` correctly specifies:
```markdown
- **ALL text MUST be in Vietnamese**
- Title text: Large, bold, immediately readable
```

The slide prompt (`43-slide-vi-du-chia.md`) contains proper Vietnamese:
```
**Headline**: VÍ DỤ 1.30: CHIA 11010₂ ÷ 101₂
```

### Possible Causes

1. **Prompt not properly combined**: If base-style.md is not prepended to slide prompt, Vietnamese instructions may be missing
2. **UTF-8 encoding**: Python script should handle UTF-8, but command-line invocation may corrupt characters
3. **Model limitation**: `gemini-3-pro-image` via custom endpoint may have different text rendering behavior
4. **Font availability**: Gemini's image generation may not have Vietnamese-compatible fonts

### Recommendation

- Verify prompt is sent with UTF-8 encoding
- Check if base-style + slide prompt are properly concatenated before API call
- Consider adding explicit font instructions in prompt: "Use Vietnamese-compatible fonts like Roboto, Open Sans"

---

## Issue 3: Base Style Not Applied

### Analysis

`base-style.md` contains comprehensive styling:
- Blueprint Off-White (#FAF8F5) background
- Engineering Blue (#2563EB) accents
- Grid overlay texture
- Sans-serif typography

### Root Cause

The script receives `prompt` as single argument. There's **no mechanism** to:
1. Read and prepend `base-style.md`
2. Merge style instructions with slide-specific content

The caller must manually concatenate:
```
base-style.md content + slide prompt content → single prompt string
```

If this concatenation is not happening, only the slide-specific prompt is sent.

---

## Technical Analysis: Script Code

### What Script Does
```python
# Accepts parameters
--resolution 2K
--aspect 16:9

# Logs them (line 132)
print(f"[Info] Settings: resolution={resolution}, aspect={aspect_ratio}")

# But IGNORES them in API call (line 137)
response = gen_model.generate_content(contents)
```

### What Script Should Do
```python
# Should use generation_config
response = gen_model.generate_content(
    contents,
    generation_config=genai.types.GenerationConfig(
        response_modalities=["IMAGE"],
        # aspect_ratio and resolution need proper API support
    )
)
```

---

## Recommendations (Do Not Implement)

### 1. Fix Aspect Ratio (Priority: HIGH)

**Option A - Embed in Prompt**:
Add aspect ratio instruction directly in prompt text:
```
"Generate a 16:9 landscape presentation slide..."
```

**Option B - Use Generation Config**:
If API supports it, add proper `generation_config` parameter.

### 2. Fix Base Style Application (Priority: HIGH)

Ensure caller concatenates files:
```bash
base_content=$(cat base-style.md)
slide_content=$(cat 43-slide-vi-du-chia.md)
full_prompt="$base_content\n\n$slide_content"
```

### 3. Fix Vietnamese Text (Priority: MEDIUM)

- Add explicit instruction: "Render all Vietnamese text with proper diacritics"
- Consider using reference image of properly rendered Vietnamese text
- Test with explicit font specifications in prompt

### 4. Verify API Endpoint Compatibility

Custom endpoint `http://127.0.0.1:8045` may have different behavior than native Gemini API. Test with:
- Native Gemini API (if available)
- Different model names
- Different generation parameters

---

## Files Analyzed

| File | Purpose | Finding |
|------|---------|---------|
| `generate_image.py` | Image generation script | Aspect ratio NOT passed to API |
| `base-style.md` | Style template | Correct content, may not be applied |
| `43-slide-vi-du-chia.md` | Slide prompt | Correct Vietnamese content |
| `43-slide-vi-du-chia.jpg` | Generated image | 1024x1024 (wrong), Vietnamese issues |
| `42-slide-phep-chia.png` | Previous slide | 1376x768 (correct) |

---

## Unresolved Questions

1. How were slides 1-42 generated? Different script? Different API call?
2. Does custom endpoint `http://127.0.0.1:8045` support aspect ratio config?
3. What model version is `gemini-3-pro-image` - does it support image generation params?
4. Is there a wrapper script that should concatenate base-style + slide prompt?

---

## Next Steps

1. Find how slides 1-42 were generated (check command history, logs, or wrapper scripts)
2. Determine if aspect ratio should be in prompt text or API config
3. Test prompt concatenation: base-style.md + slide prompt
4. Verify UTF-8 encoding in command invocation

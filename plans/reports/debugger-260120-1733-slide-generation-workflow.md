# Slide Generation Workflow Analysis Report

**Report ID**: debugger-260120-1733-slide-generation-workflow
**Generated**: 2026-01-20 17:33
**Work Context**: d:/NCKH_2025/GEM_OUTLINE_JSON

---

## Executive Summary

Phân tích chi tiết cách hai skills `baoyu-slide-deck` và `baoyu-danger-gemini-web` hoạt động cùng nhau để tạo slides. Report này document workflow, command structure, và cách apply cho slides 43-90.

### Key Findings

1. **Slides 1-42 được tạo đúng 16:9** nhờ base-prompt.md chỉ định "Aspect Ratio: 16:9"
2. **Prompt merging**: STYLE_INSTRUCTIONS từ outline.md + base-prompt.md + slide-specific content
3. **Model mặc định**: `gemini-3-pro` (nano banana pro)
4. **Output format**: PNG (mặc định khi không chỉ định extension)
5. **SessionId**: `slides-{topic-slug}-{timestamp}` để duy trì style consistency

---

## 1. Workflow Architecture

### 1.1 Skills Interaction Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     baoyu-slide-deck                            │
│  ┌─────────────┐    ┌──────────────┐    ┌───────────────────┐  │
│  │ Content.md  │ -> │ Outline Gen  │ -> │ Prompt Files Gen  │  │
│  │ (source)    │    │ (3 variants) │    │ (prompts/*.md)    │  │
│  └─────────────┘    └──────────────┘    └───────────────────┘  │
│                                                 │               │
│                                                 ▼               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │   For each slide:                                        │   │
│  │   1. Read base-prompt.md                                 │   │
│  │   2. Insert STYLE_INSTRUCTIONS from outline.md           │   │
│  │   3. Append slide-specific prompt (prompts/XX-slide.md)  │   │
│  │   4. Call baoyu-danger-gemini-web with merged prompt     │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                  baoyu-danger-gemini-web                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │   npx -y bun scripts/main.ts                             │   │
│  │     --promptfiles base-prompt.md prompts/XX-slide.md     │   │
│  │     --image XX-slide-{slug}.png                          │   │
│  │     --sessionId slides-{topic}-{timestamp}               │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Directory Structure (Generated)

```
slide-deck/chuong1-he-thong-so-dem/
├── source-bai-giang.md              # Source content
├── outline.md                        # Selected outline with STYLE_INSTRUCTIONS
├── prompts/                          # Individual slide prompts
│   ├── 01-slide-cover.md
│   ├── 02-slide-muc-tieu-chuong.md
│   ├── ...
│   └── 90-slide-back-cover.md
├── 01-slide-cover.png               # Generated images
├── 02-slide-muc-tieu-chuong.png
├── ...
└── 42-slide-phep-chia.png
```

---

## 2. Prompt Building/Merging Logic

### 2.1 Base Prompt Template

**File**: `C:/Users/Z10PAD8C_Xuan2261/.claude/skills/baoyu-slide-deck/references/base-prompt.md`

```markdown
Create a presentation slide image following these guidelines:

## Image Specifications
- **Type**: Presentation slide
- **Aspect Ratio**: 16:9 (landscape)     <-- KEY: Ensures 16:9 ratio
- **Style**: Professional slide deck

## Core Persona: The Architect
[... detailed instructions ...]

## Core Principles
- Hand-drawn quality throughout - NO realistic or photographic elements
- NO slide numbers, page numbers, footers, headers, or logos
[...]

---

## STYLE_INSTRUCTIONS

[Insert style-specific instructions here]   <-- PLACEHOLDER for style

---

Please use nano banana pro to generate the slide image...
```

### 2.2 STYLE_INSTRUCTIONS Block

**Extracted from**: `outline.md` (between `<STYLE_INSTRUCTIONS>` tags)

```markdown
<STYLE_INSTRUCTIONS>
Design Aesthetic: Clean, structured visual metaphors using blueprints...

Background:
  Color: Blueprint Off-White (#FAF8F5)
  Texture: Subtle grid overlay, light engineering paper feel

Typography:
  Primary Font: Clean bold sans-serif...
  Secondary Font: Elegant readable serif...

Color Palette:
  Primary Text: Deep Slate (#334155)
  Background: Blueprint Paper (#FAF8F5)
  Accent 1: Engineering Blue (#2563EB)
  [...]

Visual Elements:
  - Precise lines with consistent stroke weights
  - Technical schematics and clean vector graphics
  [...]

Style Rules:
  Do: Maintain consistent line weights, use grid alignment...
  Don't: Use hand-drawn shapes, add decorative flourishes...
</STYLE_INSTRUCTIONS>
```

### 2.3 Slide-Specific Prompt

**Example**: `prompts/01-slide-cover.md`

```markdown
## Slide Content

**Type**: Cover Slide

**Headline**: CHƯƠNG 1: HỆ THỐNG SỐ ĐẾM

**Sub-headline**: Bài giảng Điện Tử Số | Dành cho SV Điện tử...

**Visual Description**:
Blueprint style cover slide with subtle grid pattern background...

**Layout**:
- Title centered horizontally, positioned in upper-middle area
- Sub-headline centered below title
- Technical decorative elements in all four corners
```

### 2.4 Merged Prompt Structure

Khi generate slide, prompts được merge theo thứ tự:

```
1. base-prompt.md (core instructions + 16:9 spec)
   │
   ├── [STYLE_INSTRUCTIONS placeholder replaced with outline.md style block]
   │
2. + prompts/XX-slide-{slug}.md (slide-specific content)
```

---

## 3. Command Structure for Image Generation

### 3.1 Basic Command

```bash
# Skill directory
SKILL_DIR="C:/Users/Z10PAD8C_Xuan2261/.claude/skills/baoyu-danger-gemini-web"

# Generate single slide
npx -y bun "$SKILL_DIR/scripts/main.ts" \
  --promptfiles "base-prompt-merged.md" \
  --image "slide-deck/chuong1-he-thong-so-dem/01-slide-cover.png"
```

### 3.2 With SessionId (Style Consistency)

```bash
# Generate slide with session for multi-turn consistency
npx -y bun "$SKILL_DIR/scripts/main.ts" \
  --promptfiles "base-prompt.md" "prompts/01-slide-cover.md" \
  --image "01-slide-cover.png" \
  --sessionId "slides-chuong1-he-thong-so-dem-20260120-1030"
```

### 3.3 Model Selection

```bash
# Default model: gemini-3-pro (nano banana pro)
npx -y bun "$SKILL_DIR/scripts/main.ts" \
  --prompt "..." \
  --image output.png \
  -m gemini-3-pro      # Default, không cần specify

# Alternative models:
# -m gemini-2.5-pro
# -m gemini-2.5-flash
```

---

## 4. PNG Output Format

### 4.1 How PNG is Ensured

**From `main.ts` line 255-260**:

```typescript
function normalizeOutputImagePath(p: string): string {
  const full = path.resolve(p);
  const ext = path.extname(full);
  if (ext) return full;
  return `${full}.png`;  // <-- Default to PNG if no extension
}
```

**Key points**:
- Nếu specify `--image slide.png` → output là PNG
- Nếu specify `--image slide` (no extension) → auto add `.png`
- Nếu specify `--image slide.jpg` → output là JPG

### 4.2 Explicit PNG Command

```bash
# Explicitly specify PNG extension
npx -y bun "$SKILL_DIR/scripts/main.ts" \
  --promptfiles "prompt.md" \
  --image "43-slide-vi-du-chia.png"   # <-- .png extension
```

### 4.3 Image Save Logic

**From `main.ts` line 458-462**:

```typescript
if (img instanceof GeneratedImage) {
  savedImage = await img.save(dp, fn, undefined, false, false, true);
} else {
  savedImage = await img.save(dp, fn, c.cookies, false, false);
}
```

Output format determined by filename extension provided.

---

## 5. SessionId Mechanism

### 5.1 Purpose

- Duy trì style consistency across multiple slides
- Gemini remembers previous context trong cùng session
- Giúp slides có visual cohesion

### 5.2 Session ID Format

```
slides-{topic-slug}-{timestamp}

Example: slides-chuong1-he-thong-so-dem-20260120-1030
```

### 5.3 Session Storage

**Location**:
```
~/Library/Application Support/baoyu-skills/gemini-web/sessions/<id>.json
```

**Windows**:
```
%APPDATA%\baoyu-skills\gemini-web\sessions\<id>.json
```

### 5.4 Session Record Structure

```json
{
  "id": "slides-chuong1-he-thong-so-dem-20260120-1030",
  "metadata": ["conversationId", "responseId", "choiceId"],
  "messages": [
    { "role": "user", "content": "...", "timestamp": "..." },
    { "role": "assistant", "content": "...", "timestamp": "..." }
  ],
  "createdAt": "2026-01-20T10:30:00.000Z",
  "updatedAt": "2026-01-20T17:00:00.000Z"
}
```

---

## 6. Recommendations for Slides 43-90

### 6.1 Pre-Generation Checklist

- [ ] Verify prompts exist: `prompts/43-slide-*.md` through `prompts/90-slide-*.md`
- [ ] Check outline.md has all 90 slide definitions
- [ ] Ensure sessionId matches existing session (if continuing)

### 6.2 Batch Generation Script

```bash
#!/bin/bash
# generate-all.sh for slides 43-90

SKILL_DIR="C:/Users/Z10PAD8C_Xuan2261/.claude/skills/baoyu-danger-gemini-web"
SLIDE_DIR="d:/NCKH_2025/GEM_OUTLINE_JSON/slide-deck/chuong1-he-thong-so-dem"
SESSION_ID="slides-chuong1-he-thong-so-dem-20260120-1030"

# Base prompt with style instructions merged
BASE_PROMPT="$SLIDE_DIR/base-prompt-merged.md"

for i in $(seq 43 90); do
  PROMPT_FILE=$(ls "$SLIDE_DIR/prompts/${i}-slide-"*.md 2>/dev/null | head -1)
  if [ -z "$PROMPT_FILE" ]; then
    echo "Warning: No prompt file found for slide $i"
    continue
  fi

  FILENAME=$(basename "$PROMPT_FILE" .md)
  OUTPUT="$SLIDE_DIR/${FILENAME}.png"

  echo "Generating slide $i: $FILENAME"

  npx -y bun "$SKILL_DIR/scripts/main.ts" \
    --promptfiles "$BASE_PROMPT" "$PROMPT_FILE" \
    --image "$OUTPUT" \
    --sessionId "$SESSION_ID"

  # Wait between generations to avoid rate limiting
  sleep 5
done
```

### 6.3 Individual Slide Generation

```bash
# Generate single slide (e.g., slide 43)
SKILL_DIR="C:/Users/Z10PAD8C_Xuan2261/.claude/skills/baoyu-danger-gemini-web"
SLIDE_DIR="d:/NCKH_2025/GEM_OUTLINE_JSON/slide-deck/chuong1-he-thong-so-dem"

npx -y bun "$SKILL_DIR/scripts/main.ts" \
  --promptfiles "$SLIDE_DIR/prompts/43-slide-vi-du-chia.md" \
  --image "$SLIDE_DIR/43-slide-vi-du-chia.png" \
  --sessionId "slides-chuong1-he-thong-so-dem-20260120-1030"
```

### 6.4 Merged Base Prompt Creation

Trước khi generate, cần tạo file base-prompt với STYLE_INSTRUCTIONS đã merge:

```bash
# Create merged base prompt
cat > "$SLIDE_DIR/base-prompt-merged.md" << 'EOF'
Create a presentation slide image following these guidelines:

## Image Specifications
- **Type**: Presentation slide
- **Aspect Ratio**: 16:9 (landscape)
- **Style**: Professional slide deck

[... rest of base-prompt.md ...]

---

## STYLE_INSTRUCTIONS

Design Aesthetic: Clean, structured visual metaphors using blueprints...
[... copy STYLE_INSTRUCTIONS from outline.md ...]

---

Please use nano banana pro to generate the slide image...
EOF
```

---

## 7. Troubleshooting

### 7.1 Wrong Aspect Ratio

**Cause**: Missing "Aspect Ratio: 16:9" in prompt
**Fix**: Ensure base-prompt.md is included in --promptfiles

### 7.2 JPG Instead of PNG

**Cause**: File extension specified as .jpg
**Fix**: Always use `.png` extension in --image parameter

### 7.3 Style Inconsistency

**Cause**: Different sessionId or no sessionId
**Fix**: Use same sessionId for all slides in deck

### 7.4 Generation Failure

**Cause**: Rate limiting or API issues
**Fix**: Add delays between generations (5-10 seconds)

---

## 8. Summary

| Component | Location | Purpose |
|-----------|----------|---------|
| Slide Deck Skill | `.claude/skills/baoyu-slide-deck/` | Orchestration, outline generation |
| Gemini Web Skill | `.claude/skills/baoyu-danger-gemini-web/` | Image generation backend |
| Base Prompt | `references/base-prompt.md` | Core 16:9 specs + style template |
| Style Instructions | `outline.md` (STYLE_INSTRUCTIONS block) | Visual style definition |
| Slide Prompts | `prompts/XX-slide-*.md` | Individual slide content |
| Output | `XX-slide-*.png` | Generated slide images |

### Quick Command Reference

```bash
# Full command for generating a slide
npx -y bun "C:/Users/Z10PAD8C_Xuan2261/.claude/skills/baoyu-danger-gemini-web/scripts/main.ts" \
  --promptfiles "base-prompt-merged.md" "prompts/43-slide-vi-du-chia.md" \
  --image "43-slide-vi-du-chia.png" \
  --sessionId "slides-chuong1-he-thong-so-dem-20260120"
```

---

## Unresolved Questions

1. **Session persistence**: Liệu session cũ (từ slides 1-42) vẫn còn valid để tiếp tục cho slides 43-90?
2. **Rate limits**: Gemini Web API có rate limit không và bao nhiêu requests/phút?
3. **Image quality**: Có cách nào tăng resolution của generated images không?
4. **Retry logic**: Khi generation fail, retry mechanism hoạt động thế nào?

---

*Report generated by debugger agent*

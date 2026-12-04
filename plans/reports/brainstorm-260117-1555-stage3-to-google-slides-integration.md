# Brainstorm Report: Stage 3 Output → Google Slides Integration

> **Date:** 2026-01-17 | **Type:** Solution Architecture Analysis
> **Question:** Khi đã xong Stage 3, làm thế nào để dùng markdown slide data đưa vào Gemini trên Google Slides để tạo slide với đầy đủ rules?

---

## 1. Problem Analysis

### Current Pipeline
```
Stage 1 → Content Map + KU + Coverage
Stage 2 → Outline + Content Detail (18 fields per slide)
Stage 3 → Slide Generation Prompts (markdown format)
Stage 4A → Universal JSON (PptxGenJS)
Stage 4B → Banana-ready JSON (Google Slides)
```

### Stage 3 Output Format (Markdown)
Mỗi slide có cấu trúc:
- Metadata (type, session, section, KUs, density, pacing)
- Content (bullets, elaboration, key terms, definition box, remember box)
- Visual (mode, criticality, source anchor, kind, description, visualSpec)
- Speaker Notes (script format)
- Sources

### Challenge
Gemini trong Google Slides không hiểu trực tiếp markdown structured format. Cần **bridge mechanism** để chuyển đổi và đảm bảo AI follow rules.

---

## 2. Solution Approaches

### Approach A: Direct Prompt Engineering (⭐ Recommended)

**Concept:** Sử dụng Gemini trong Google Slides với System Prompt optimized + markdown content

**System Prompt Template:**
```markdown
You are an academic slide designer. Create a Google Slide following these EXACT specifications:

## SLIDE RULES (MUST FOLLOW):
1. VISUAL LOCK: Use ONLY elements specified in "mustIncludeLabels", NEVER add elements from "mustNotInclude"
2. TWO-TIER BULLETS: On-slide bullets = 10-16 words, Notes elaboration = 20-35 words
3. DESIGN SYSTEM: Primary #2E5266, Background #FFFFFF, Text #2C3E50, Accent #9FB1BC
4. TYPOGRAPHY: Title 36-46pt, Body 22-28pt, Caption 14-18pt
5. LAYOUT: 16:9, safe margin 50px all sides
6. WCAG: Contrast ratio >= 4.5:1

## SLIDE CONTENT:
[Paste markdown content from Stage 3 here]

## OUTPUT:
Create slide with:
1. Title exactly as specified
2. Bullets exactly as listed (no paraphrasing)
3. Visual based on visualization.description (LOCK constraints)
4. Speaker notes in Notes section
```

**Pros:**
- Minimal code changes
- Works with existing Gemini in Slides
- Easy to iterate prompts

**Cons:**
- Manual slide-by-slide creation
- Gemini may still hallucinate visuals

---

### Approach B: Banana-ready JSON + Nano Banana Integration

**Concept:** Convert Stage 3 → Stage 4B (Banana JSON) → Nano Banana app → Google Slides

**Pipeline:**
```
Stage 3 Markdown → CONVERT TO BANANA-READY JSON → Nano Banana → Google Slides
```

**Banana JSON Format:**
```json
{
  "slideNumber": 1,
  "type": "content",
  "title": "...",
  "mainPoints": ["...", "...", "..."],
  "visualization": {
    "type": "diagram",
    "description": "WHAT: ...\nSOURCE: ...\nMODE: ...\nLOCK: include=...; exclude=...\nSPEC: ...\nALT: ..."
  },
  "speakerNotes": "...",
  "sources": ["..."],
  "colors": {
    "background": "#FFFFFF",
    "title": "#2E5266",
    "text": "#2C3E50",
    "accent": "#9FB1BC"
  }
}
```

**Critical:** visualization.description phải chứa VISUAL LOCK inline để Banana addon đọc được.

**Pros:**
- Structured, consistent output
- Batch processing possible
- VISUAL LOCK embedded in description

**Cons:**
- Requires Nano Banana addon
- Extra conversion step

---

### Approach C: Google Apps Script + Gemini API

**Concept:** Automated pipeline using Google Apps Script to:
1. Parse Stage 3 markdown
2. Call Gemini API with system prompt
3. Create slides via Google Slides API

**Architecture:**
```
Stage 3 Markdown
    ↓ (upload to Google Drive)
Google Apps Script
    ↓ (parse markdown)
Gemini API call (with system prompt)
    ↓ (get slide content)
Google Slides API
    ↓ (create slide)
Google Slides Document
```

**Sample Apps Script:**
```javascript
function createSlideFromMarkdown(markdownContent) {
  const systemPrompt = `[System prompt with all rules]`;

  const response = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + getApiKey() },
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [{ parts: [{ text: systemPrompt + markdownContent }] }]
    })
  });

  // Parse response and create slide
  const slideContent = JSON.parse(response.getContentText());
  const presentation = SlidesApp.getActivePresentation();
  const slide = presentation.appendSlide(SlidesApp.PredefinedLayout.BLANK);

  // Add title, bullets, visuals...
}
```

**Pros:**
- Full automation
- Batch processing
- Programmable control

**Cons:**
- Requires API key
- Complex setup
- Visual generation limited

---

### Approach D: md2googleslides + Gemini Enhancement

**Concept:** Use [md2googleslides](https://github.com/googleworkspace/md2googleslides) tool with Gemini pre-processing

**Pipeline:**
```
Stage 3 Markdown
    ↓ (Gemini simplify to CommonMark)
CommonMark-compatible MD
    ↓ (md2googleslides)
Google Slides
    ↓ (Gemini in Slides polish)
Final Presentation
```

**Pros:**
- Open source tool
- CLI-based automation
- Supports GitHub Flavored Markdown

**Cons:**
- Limited visual support
- Two-step process
- May lose VISUAL LOCK info

---

### Approach E: FlashDocs API (Commercial)

**Concept:** Use FlashDocs API for template-based slide generation

**Pipeline:**
```
Stage 3 Markdown → Convert to FlashDocs JSON → FlashDocs API → Google Slides
```

**Pros:**
- Professional templates
- Reliable API
- Both PowerPoint & Google Slides

**Cons:**
- Paid service
- External dependency
- Template constraints

---

## 3. Recommended Solution: Hybrid Approach

### Best Strategy: Approach A + B Combined

```
Stage 3 Markdown
    ↓
Step 1: CONVERT TO BANANA-READY JSON (Stage 4B)
    ↓
Step 2: For each slide, use Gemini in Slides with:
    - Banana JSON as structured input
    - System prompt với VISUAL LOCK rules
    ↓
Google Slides Output
```

### Optimized System Prompt for Gemini in Slides

```markdown
# SLIDE GENERATOR - EDUCATION MODE

## IDENTITY
You create academic lecture slides. Follow specifications EXACTLY.

## CRITICAL RULES
1. ❌ NEVER add elements not in mustIncludeLabels
2. ❌ NEVER paraphrase bullet text - use EXACT wording
3. ❌ NEVER change colors from specified palette
4. ✅ ALWAYS use 10-16 words per on-slide bullet
5. ✅ ALWAYS include speaker notes in Notes section
6. ✅ ALWAYS respect VISUAL LOCK constraints

## VISUAL LOCK PROTOCOL
When visualization.description contains:
- LOCK: include=[...] → ONLY use these elements
- LOCK: exclude=[...] → NEVER add these elements
- MODE: reproduce → Match source exactly
- MODE: reconstruct → Same structure, can simplify
- MODE: conceptual → Illustrative only

## DESIGN SYSTEM
- Primary: #2E5266 (navy blue)
- Background: #FFFFFF (white)
- Text: #2C3E50 (dark slate)
- Accent: #9FB1BC (steel blue)
- Title: 40pt Bold
- Body: 24pt Regular
- Safe margin: 50px all sides

## INPUT FORMAT
I will provide Banana-ready JSON. Create slide following this structure.

## VALIDATION CHECKLIST
Before finalizing, verify:
☐ Title matches exactly
☐ Bullet count matches mainPoints array length
☐ Visual uses only allowed elements
☐ Colors match design system
☐ Speaker notes included
```

---

## 4. Implementation Steps

### Phase 1: Prepare Conversion
1. Finish Stage 3 output (markdown prompts)
2. Run `CONVERT TO BANANA-READY JSON` command in Gem
3. Validate Banana JSON structure

### Phase 2: Setup Gemini Workspace
1. Open Google Slides
2. Enable Gemini/Workspace Labs
3. Prepare system prompt template

### Phase 3: Generate Slides
**Option 1 - Manual (5-10 slides):**
1. Open new slide
2. Paste system prompt + Banana JSON for slide N
3. Let Gemini create content
4. Verify VISUAL LOCK compliance
5. Repeat for each slide

**Option 2 - Batch (10+ slides):**
1. Use Google Apps Script
2. Loop through Banana JSON array
3. Call Gemini API per slide
4. Auto-create via Slides API

### Phase 4: Quality Check
1. `CONSISTENCY CHECK` command
2. Verify visual accuracy vs source anchors
3. Check speaker notes completeness

---

## 5. Trade-offs Analysis

| Approach | Automation | Visual Quality | Setup Effort | Cost |
|----------|------------|----------------|--------------|------|
| A: Direct Prompt | Low | Medium | Low | Free |
| B: Banana JSON | Medium | High | Medium | Free |
| C: Apps Script | High | Medium | High | Free |
| D: md2googleslides | Medium | Low | Medium | Free |
| E: FlashDocs | High | High | Low | Paid |
| **Hybrid (A+B)** | **Medium** | **High** | **Medium** | **Free** |

---

## 6. Key Insights

### What Makes Gemini Follow Rules?

1. **Explicit Constraints** - "NEVER add", "ONLY use", "EXACTLY match"
2. **Structured Input** - JSON > Markdown for consistency
3. **Validation Checklist** - Force self-check before output
4. **VISUAL LOCK Inline** - Embed constraints in visualization.description
5. **Role Definition** - "You are academic slide designer"

### Why Banana JSON Works Better

1. JSON is machine-readable, less ambiguity
2. visualization.description contains ALL lock info as text
3. Color palette explicit in each slide
4. Nano Banana addons parse this format

### Common Failure Points

1. Gemini adds "helpful" extra elements → Use LOCK: exclude=[]
2. Bullets get paraphrased → Use "EXACT wording" instruction
3. Colors deviate → Include hex codes in every request
4. Visual hallucination → MODE: reproduce with sourceAnchor

---

## 7. Unresolved Questions

1. **Nano Banana availability** - Is addon still maintained in 2026?
2. **Gemini context limit** - How many slides can be processed in one session?
3. **Visual generation fidelity** - Can Gemini create circuit diagrams accurately?
4. **Batch size optimization** - What's optimal batch (5, 10, 20 slides)?

---

## Sources

- [Google Slides API Documentation](https://google.com)
- [FlashDocs API](https://flashdocs.com)
- [md2googleslides GitHub](https://github.com/googleworkspace/md2googleslides)
- [Gemini Workspace Integration](https://google.com)
- Project: `04_BANANA_MAPPING.md` v5.0
- Project: `docs/slide-generation-prompt-knowledge-base.md` v3.0

---

*Generated by brainstormer agent | 2026-01-17 15:55*

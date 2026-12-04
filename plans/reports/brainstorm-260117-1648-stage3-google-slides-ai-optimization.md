# 🧠 Brainstorming Report: Stage 3 Optimization for Google Slides AI

**Date:** 2026-01-17
**Task:** Phân tích và đề xuất tối ưu Stage 3 output cho Nano Banana / Gemini trong Google Slides
**Version:** 1.0

---

## 📋 Executive Summary

Stage 3 hiện tại đã có cấu trúc tốt nhưng **chưa được tối ưu hoàn toàn** cho 2 tính năng chính của Google Slides AI:

1. **"Help me visualize → Slide"** (Beta) - Tạo slide dạng IMAGE
2. **"Generate a slide"** - Tạo slide EDITABLE

**Phát hiện chính:** Stage 3 output hiện thiên về **structured JSON** trong khi Google Slides AI cần **natural language prompts** với cấu trúc đặc biệt.

---

## 🔍 Research Findings

### 1. Google Slides AI Features (2025-2026)

| Feature | Type | Cách hoạt động | Input tốt nhất |
|---------|------|----------------|----------------|
| **"Help me visualize → Slide"** | IMAGE slide | Tạo hình ảnh slide | Detailed text prompt |
| **"Generate a slide"** | EDITABLE slide | Tạo slide có thể edit | Structured prompt |
| **Nano Banana Pro** | Integration | AI image generation | Natural language + style keywords |
| **"Beautify this slide"** | Enhancement | Tự động đẹp hoá | Existing slide content |

### 2. Prompt Best Practices (từ Google/Community)

```markdown
## Cấu trúc prompt hiệu quả:
1. Title and body text (nội dung chính)
2. Goal (mục đích slide)
3. Overall tone (giọng điệu)
4. Layout and visual style (bố cục, phong cách)
5. Technical specifics (fonts, colors, etc.)
```

### 3. Key Insight - Sự khác biệt quan trọng

| Aspect | Current Stage 3 | Google Slides AI cần |
|--------|-----------------|---------------------|
| Format | Markdown blocks + JSON | Natural language paragraph |
| Visual | `visualSpec` JSON structure | Text description với spatial hints |
| Style | Color hex codes | Style keywords ("professional", "academic") |
| Layout | Technical specs | Natural descriptions ("side-by-side", "centered") |

---

## 📊 Gap Analysis - GEM_LECTURE_PACKAGE_V4_OPTIMIZED

### Files đã phân tích:

| File | Lines | Vấn đề | Mức độ cần sửa |
|------|-------|--------|----------------|
| `01_MASTER_SPEC.md` | 1422 | Tốt, nhưng thiếu prompt format cho Google Slides AI | 🟡 Medium |
| `02_PROMPTS.md` | 585 | Stage 3 chưa có template cho Google Slides AI prompts | 🔴 High |
| `03_BANANA_MAPPING.md` | 225 | `renderDescription` tốt, cần mở rộng | 🟡 Medium |
| `04_SLIDE_DESIGN_AND_GEM_KB.md` | 623 | Thiếu Google Slides AI integration section | 🔴 High |

### Current Stage 3 Output Structure:

```markdown
### SLIDE XX: [Title]

📋 METADATA
- Slide: XX | Type: [type] | Session: Buổi #
- Covered KUs: [KU-XX, ...]
...

📝 CONTENT
- Bullets (On-slide): [...]
...

🖼️ VISUAL
- Mode: [reproduce|reconstruct|conceptual]
- Visual spec: { nodes: [...], edges: [...] }
...

🎨 STYLE
- Color palette: Primary #2E5266...
```

### Missing Elements cho Google Slides AI:

1. **Không có "One-shot prompt" format** - AI cần 1 đoạn text hoàn chỉnh, không phải cấu trúc phân đoạn
2. **Thiếu style keywords** - Chỉ có hex colors, không có keywords như "academic", "minimal"
3. **visualSpec quá technical** - Google Slides AI không parse JSON
4. **Không có negative prompts** - Cần chỉ rõ những gì KHÔNG muốn

---

## 💡 Đề xuất Sửa đổi & Bổ sung

### A. Thêm Stage 3.5 - GOOGLE SLIDES AI PROMPTS (MỚI)

**Mục đích:** Chuyển đổi Stage 3 output thành prompts tối ưu cho Google Slides AI

#### A.1 Template cho "Help me visualize → Slide" (Image Slide)

```markdown
### SLIDE PROMPT (IMAGE MODE) - Slide XX

Create a [slide_type] slide for university lecture with:

**CONTENT:**
- Title: "[exact title]"
- Main points:
  • [bullet 1 - 10-16 words]
  • [bullet 2 - 10-16 words]
  • [bullet 3 - 10-16 words]

**VISUAL:**
[1-2 sentence description of diagram/visual]
- Layout: [description - "diagram on left 60%, text on right"]
- Must include labels: [label1, label2, ...]
- Do NOT include: [item1, item2, ...]

**STYLE:**
- Academic, professional, educational
- Color theme: Deep blue (#2E5266) and neutral gray
- Clean typography, sans-serif fonts
- 16:9 aspect ratio

**TONE:** Formal, scholarly, clear for classroom projection
```

#### A.2 Template cho "Generate a slide" (Editable Slide)

```markdown
### SLIDE PROMPT (EDITABLE MODE) - Slide XX

Generate an editable [slide_type] slide:

TITLE: "[exact title text]"

BODY:
1. [Point 1 - complete sentence]
2. [Point 2 - complete sentence]
3. [Point 3 - complete sentence]

VISUAL SUGGESTION: Create a [diagram type] showing [description].
Include: [required_labels]. Exclude: [forbidden_items].

SPEAKER NOTES:
"[2-3 sentences for presenter]"

STYLE: Academic presentation, minimal design, professional blue color scheme.
GOAL: Educate undergraduate students about [topic].
```

### B. Cập nhật renderDescription Format

**File:** `03_BANANA_MAPPING.md` và `01_MASTER_SPEC.md`

**Hiện tại:**
```
DIAGRAM TYPE: flowchart
NODES: Input(left), Process(center), Output(right)
CONNECTIONS: Input -> Process -> Output
STYLE: horizontal flow, rounded rectangles, blue theme
LABELS: Must show 'Vin', 'A(ω)', 'Vout'
```

**Đề xuất thêm:**
```
DIAGRAM TYPE: flowchart
DESCRIPTION: A horizontal flowchart showing data processing pipeline
NODES: Input(left side), Process(center), Output(right side)
FLOW: Left-to-right arrows connecting all nodes sequentially
STYLE: Academic presentation style, clean rounded rectangles,
       professional blue (#2E5266) theme, white background
MUST INCLUDE: Labels 'Vin', 'A(ω)', 'Vout' visible on nodes
DO NOT INCLUDE: Decorative icons, 3D effects, gradients
CAPTION: "Figure X.X: [description]"
```

### C. Thêm Style Keywords Mapping

**File mới hoặc section mới trong `04_SLIDE_DESIGN_AND_GEM_KB.md`**

```markdown
## Style Keywords cho Google Slides AI

### SubjectType → Style Keywords Mapping

| SubjectType | Style Keywords (for AI prompt) |
|-------------|-------------------------------|
| `theory-heavy` | academic, scholarly, minimal, clean white space, formal |
| `lab-heavy` | technical, grid-based, precise, step-by-step, annotated |
| `case-based` | professional, corporate, photo-focused, storytelling |
| `math-heavy` | clean, equation-focused, structured, symmetrical |
| `humanities` | elegant, classical, typography-focused, serif accents |
| `mixed` | modern, balanced, versatile, clear hierarchy |

### Color Keywords (thay cho hex codes)

| Palette | Natural Language Description |
|---------|------------------------------|
| Education/Learning | "deep blue and neutral gray with white background" |
| Education Dark | "dark navy with cyan accents, easy on eyes" |
| Corporate | "professional gray and navy, minimal" |

### Layout Keywords

| Layout | Natural Language |
|--------|------------------|
| Two-column 60/40 | "main content on left (60%), supporting visual on right" |
| Visual-centered | "large visual in center, text as captions around it" |
| Grid 2x2 | "four equal quadrants for comparison" |
```

### D. Thêm Negative Prompts Section

**Đề xuất thêm vào Stage 3 template:**

```markdown
**AVOID:**
- Decorative clip art or cartoon icons
- 3D effects and heavy shadows
- Gradient backgrounds
- More than 3 colors
- Text smaller than readable from back of classroom
- Overly complex diagrams with too many elements
```

### E. Cập nhật 02_PROMPTS.md - Stage 3 Command

**Thay đổi đề xuất:**

```markdown
## STAGE 3 — SLIDE GENERATION PROMPTS

> Ref: §16 PHẦN D, `04_SLIDE_DESIGN_AND_GEM_KB.md`

**Command:**
```
RUN STAGE 3.

Input: Stage 2B Content Detail
Output Mode: [SELECT ONE]
  - MARKDOWN_BLOCKS (default) - Structured blocks for Nano Banana JSON
  - GSAI_IMAGE - Single-paragraph prompts for Google Slides "Help me visualize → Slide"
  - GSAI_EDITABLE - Structured prompts for Google Slides "Generate a slide"

⚠️ FOR GSAI MODES:
- Convert technical specs to natural language
- Use style KEYWORDS instead of hex colors
- Include negative prompts (AVOID section)
- Keep prompts 150-250 words per slide
- Batch size: 5-10 slides
```

---

## 📋 Implementation Priority Matrix

| Priority | Task | File(s) Affected | Effort |
|----------|------|------------------|--------|
| 🔴 P1 | Add Stage 3.5 GSAI templates | `02_PROMPTS.md` | Medium |
| 🔴 P1 | Add Style Keywords section | `04_SLIDE_DESIGN_AND_GEM_KB.md` | Low |
| 🟡 P2 | Expand renderDescription format | `01_MASTER_SPEC.md`, `03_BANANA_MAPPING.md` | Medium |
| 🟡 P2 | Add Negative Prompts section | `01_MASTER_SPEC.md` | Low |
| 🟢 P3 | Create GSAI conversion guide | New file or append to `03_BANANA_MAPPING.md` | Medium |

---

## 🔄 Proposed Workflow Update

```
Current Pipeline:
Stage 1 → Stage 2A → Stage 2B → Stage 3 → Stage 4A/4B

Proposed Pipeline:
Stage 1 → Stage 2A → Stage 2B → Stage 3
                                    ↓
                              ┌─────┴─────┐
                              ↓           ↓
                      Stage 3.5A    Stage 3.5B
                      (GSAI IMAGE)  (GSAI EDIT)
                              ↓           ↓
                      Google Slides   Google Slides
                      "Help me        "Generate a
                       visualize"      slide"
                              ↓
                      Stage 4A/4B (unchanged)
```

---

## ⚠️ Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Google Slides AI feature changes | High | Modular design, easy to update templates |
| Prompt length limits | Medium | Keep prompts 150-250 words |
| Style keywords interpretation varies | Medium | Provide examples, test iteratively |
| Two output modes increase complexity | Low | Clear mode selection in command |

---

## 🎯 Success Criteria

1. ✅ Stage 3 có thể xuất prompts tương thích với Google Slides AI
2. ✅ Visual descriptions đủ chi tiết để AI tạo đúng diagram structure
3. ✅ Style keywords mapping consistent với Design System hiện tại
4. ✅ Negative prompts giúp tránh visual "bịa" sai
5. ✅ Workflow không breaking changes với pipeline hiện tại

---

## 📚 Sources

- [promevo.com - Google Workspace AI](https://promevo.com)
- [blog.google - Gemini in Workspace](https://blog.google)
- [slidesai.io - AI Slide Generation](https://slidesai.io)
- [1827marketing.com - Gemini Prompts](https://1827marketing.com)
- [gptaiflow.com - Prompt Engineering](https://gptaiflow.com)
- [plusai.com - AI Presentations](https://plusai.com)
- [notegpt.io - Nano Banana Pro](https://notegpt.io)

---

## 🔮 Unresolved Questions

1. **Google Slides API access?** Liệu có thể tự động hoá việc gửi prompts qua API không?
2. **Nano Banana Pro limits?** Số lượng generations/ngày cho Workspace users?
3. **Image vs Editable trade-off?** Khi nào nên dùng Image mode vs Editable mode?
4. **Vietnamese support?** Google Slides AI xử lý prompts tiếng Việt như thế nào?

---

*Report generated: 2026-01-17 16:48*

> [!WARNING]
> **Tài liệu Legacy (v3.0):** Nội dung bên dưới đã được hợp nhất và cập nhật vào SSOT v4.3.0 tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/04_SLIDE_DESIGN_AND_GEM_KB.md) và [`01_MASTER_SPEC.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md). Xem [`docs/README.md`](README.md).

# Slide Generation Prompt Knowledge Base v3.0

> Complete reference for crafting effective prompts for AI-powered slide generation (Google Slides Gemini, etc.)

---

## Table of Contents

1. [Slide Types](#1-slide-types)
2. [Content Elements](#2-content-elements)
3. [Purpose & Audience](#3-purpose--audience)
4. [Visual Design](#4-visual-design)
5. [Tone & Voice](#5-tone--voice)
6. [Technical Specifications](#6-technical-specifications)
7. [Hierarchy & Spacing](#7-hierarchy--spacing)
8. [Animation & Transitions](#8-animation--transitions)
9. [Data Visualization](#9-data-visualization)
10. [Media & Imagery](#10-media--imagery)
11. [Accessibility](#11-accessibility)
12. [Branding](#12-branding)
13. [Presentation Context](#13-presentation-context)
14. [Speaker Support](#14-speaker-support)
15. [Localization](#15-localization)
16. [Master Prompt Template](#16-master-prompt-template)

---

## 1. Slide Types

### Opening Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `title` | Main opening slide | Title, subtitle, logo, date |
| `cover` | Full visual cover | Full image, title overlay |
| `agenda` | Content overview | Numbered topics, time estimates |
| `objectives` | Learning goals | Outcomes, targets |

### Content Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `content` | Main text content | Title, body paragraphs |
| `bullet` | Bullet list | Title, 3-7 bullet points |
| `numbered` | Numbered list | Title, ordered items |
| `definition` | Term definition | Term, definition, examples |
| `key-points` | Key takeaways | 3-5 highlighted points |
| `section` | Section divider | Section title, brief intro |

### Data Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `data` | Metrics display | Hero metric, supporting data |
| `chart` | Chart slide | Chart + title + legend |
| `table` | Data table | Rows, columns, headers |
| `infographic` | Info graphics | Visual data story |

### Comparison Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `comparison` | 2-option compare | Side-by-side columns |
| `pros-cons` | Advantages/disadvantages | Two lists |
| `before-after` | Transformation | Before/after visual |
| `matrix` | Multi-dimensional grid | Feature comparison table |

### Process Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `timeline` | Chronological | Events in sequence |
| `process` | Step-by-step | Sequential steps |
| `flowchart` | Decision flow | Decision/process flow |
| `diagram` | Conceptual diagram | Visual relationships |

### Visual Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `image` | Image-focused | Large image |
| `diagram` | Technical diagram | Conceptual visualization |
| `screenshot` | UI screenshot | Product/UI capture |

### Closing Slides
| Type | Description | Key Elements |
|------|-------------|--------------|
| `summary` | Key takeaways | Main points review |
| `cta` | Call-to-action | Action request |
| `q-and-a` | Q&A prompt | Questions section |
| `thank-you` | Closing | Thank you message |

---

## 2. Content Elements

### Text Elements

```yaml
title:
  length: short (1-3) | medium (4-7) | long (8-12 words)
  case: title-case | sentence-case | UPPERCASE | lowercase
  style: statement | question | command | fragment

subtitle:
  type: tagline | date | author | context | none

body:
  format: paragraph | bullets | numbered | key-value
  max_points: 3-5 for impact, 7 max
  sentence_style: complete | fragments | mixed

footer:
  type: page-number | copyright | date | source | none
  position: left | center | right
```

### Data Elements

```yaml
hero_metric:
  format: number | percentage | currency | ratio
  prefix: $ | € | # | none
  suffix: % | x | + | K | M | none
  comparison: vs-previous | vs-target | standalone

supporting_metrics:
  count: 2-4 recommended
  layout: row | grid | list
```

---

## 3. Purpose & Audience

### Goals

| Goal | Description | Keywords |
|------|-------------|----------|
| `inform` | Provide information | explain, present, show |
| `educate` | Teach/training | teach, demonstrate |
| `persuade` | Convince | argue, propose |
| `compare` | Compare options | contrast, evaluate |
| `summarize` | Recap | conclude, highlight |

### Audience Types

```yaml
role:
  - executive | manager | technical | general
  - investor | customer | student

knowledge_level:
  - expert | advanced | intermediate | beginner | mixed

relationship:
  - internal | external | new | existing

size:
  - individual | small-group | medium | large | conference
```

### Context

```yaml
setting:
  - boardroom | conference | virtual | classroom | self-serve

formality:
  - formal | semi-formal | informal

stakes:
  - high | medium | low
```

---

## 4. Visual Design

### Layout Types

| Layout | Description | Best For |
|--------|-------------|----------|
| `single-column` | Centered content | Text-heavy, simple |
| `two-column` | Side-by-side | Comparisons, text+visual |
| `two-column-60-40` | Left emphasis | Main + supporting |
| `grid-2x2` | 4 quadrants | 4 equal items |
| `split-50-50` | Even split | Direct comparison |
| `centered` | Center-aligned | Titles, quotes |
| `full-bleed` | Edge-to-edge | Full-screen images |

### Style Types

| Style | Characteristics |
|-------|-----------------|
| `minimal` | Essential elements, whitespace |
| `corporate` | Professional, formal |
| `creative` | Unique, bold |
| `elegant` | Refined, sophisticated |
| `modern` | Contemporary, trendy |
| `educational` | Clear, structured |

### Mood Types

```yaml
energy:
  - calm | steady | neutral | dynamic | high-energy

emotion:
  - optimistic | confident | serious | thoughtful

atmosphere:
  - formal | casual | inspirational | analytical
```

---

## 5. Tone & Voice

### Tone Spectrum

| Tone | Description | Example |
|------|-------------|---------|
| `professional` | Business formal | "Our analysis indicates..." |
| `educational` | Teaching | "Let's understand..." |
| `casual` | Relaxed | "Here's what we found..." |
| `authoritative` | Expert | "Research demonstrates..." |
| `inspirational` | Motivating | "Imagine a world..." |

### Voice Options

```yaml
perspective:
  - first-person-singular: I, my
  - first-person-plural: we, our
  - second-person: you, your
  - third-person: they, the company

directness:
  - very-direct | direct | balanced | diplomatic

energy_level: 1-5
  1 = calm, reflective
  3 = neutral, professional
  5 = high-energy, urgent
```

---

## 6. Technical Specifications

### Colors

```yaml
color_roles:
  primary: Main brand/theme color
  secondary: Supporting color
  accent: Highlight, CTA, emphasis
  background: Slide background
  text: Primary text color

semantic_colors:
  success: "#22c55e"
  warning: "#f59e0b"
  error: "#ef4444"
  info: "#3b82f6"
```

### Typography

```yaml
font_families:
  sans_serif: Inter, Roboto, Open Sans, Poppins
  serif: Georgia, Playfair Display

font_weights:
  light: 300 | regular: 400 | medium: 500
  semibold: 600 | bold: 700

font_sizes:
  title: 36-48pt
  subtitle: 28-32pt
  body: 18-24pt
  caption: 12-14pt
```

### Graphics

```yaml
icons:
  style: outlined | filled | duotone
  size: small (24px) | medium (48px) | large (64px)

images:
  treatment: full-color | duotone | grayscale
  shape: rectangle | rounded | circle
  effects: none | shadow | border

shapes:
  fill: solid | gradient | transparent
  corner_radius: none | small (4px) | medium (8px) | large (16px)
```

---

## 7. Hierarchy & Spacing

### Visual Hierarchy

```yaml
levels:
  primary: Most important, largest, boldest
  secondary: Supporting, medium size
  tertiary: Details, smaller, lighter
```

### Weight Distribution

| Pattern | Description | Best For |
|---------|-------------|----------|
| `centered` | Single focal center | Titles, quotes |
| `left-heavy` | Primary on left | Text slides |
| `right-heavy` | Primary on right | Image-focused |
| `balanced` | Even distribution | Comparisons |
| `z-pattern` | Natural reading | Content slides |

### Spacing

```yaml
margin:
  tight: 24-40px | normal: 48-72px | generous: 80-120px

gutter:
  tight: 16px | normal: 24-32px | wide: 48-64px

element_spacing:
  title_to_content: 24-48px
  between_bullets: 12-20px
```

---

## 8. Animation & Transitions

### Slide Transitions

| Type | Description | When to Use |
|------|-------------|-------------|
| `none` | Instant | Fast-paced, data-heavy |
| `fade` | Fade in/out | Most versatile |
| `slide` | Slide direction | Sequential content |
| `morph` | Shape morphing | Transformation |

### Object Animations

```yaml
entrance: appear | fade-in | fly-in | zoom-in
emphasis: pulse | shake | grow-shrink
exit: disappear | fade-out | fly-out

build_sequence:
  - one-by-one
  - by-paragraph
  - all-at-once

timing:
  duration: fast (0.3s) | medium (0.5s) | slow (1s)
```

---

## 9. Data Visualization

### Chart Types

| Category | Charts | Use For |
|----------|--------|---------|
| Comparison | bar, column | Compare values |
| Composition | pie, donut, treemap | Parts of whole |
| Trend | line, area | Changes over time |
| Distribution | histogram, scatter | Data spread |
| Progress | gauge, progress bar | Status |

### Chart Styling

```yaml
labels:
  - title (required)
  - axis_labels
  - data_labels
  - legend
  - source

emphasis:
  - highlight-key: Accent color on important
  - gray-others: Mute non-key data
  - callout: Annotation to key point
```

---

## 10. Media & Imagery

### Image Guidelines

```yaml
quality:
  resolution: 1920x1080 minimum
  sharpness: No blur unless intentional

composition:
  - rule-of-thirds
  - centered
  - negative-space for text

text_overlay:
  - dark-overlay
  - gradient-overlay
  - text-shadow
  contrast_ratio: Minimum 4.5:1
```

### Icon Guidelines

```yaml
consistency:
  - same-style throughout
  - same-weight
  - same-size
  - same-color treatment

sizing:
  inline: Same as text height
  small: 1.5x text height
  medium: 2-3x text height
  large: 48-96px
```

---

## 11. Accessibility

### Visual Accessibility

```yaml
contrast:
  normal-text: Minimum 4.5:1
  large-text: Minimum 3:1 (18pt+)

color-blindness:
  - dont-rely-on-color-alone
  - use shape, pattern, or label
  - avoid red-green only

text:
  minimum-body: 14pt (prefer 18pt)
  line-spacing: Minimum 1.5
```

### Cognitive Accessibility

```yaml
content:
  - simple-language
  - short-sentences
  - bullet-points
  - one-idea-per-slide

structure:
  - consistent-layout
  - clear-hierarchy
  - logical-flow
```

---

## 12. Branding

### Brand Elements

```yaml
logo:
  placement: header-right | header-left | footer
  versions: full-color | single-color | reversed
  sizing: 24-48px height

consistency:
  - same-position every slide
  - same-size
  - approved colors only
  - approved fonts only
```

---

## 13. Presentation Context

### Delivery Method

```yaml
live_presentation:
  screen_size: small | medium | large | massive
  adjustments:
    - larger-text for far viewing
    - higher-contrast for projector

virtual:
  considerations:
    - smaller-screens
    - readable-at-720p

self-serve:
  adjustments:
    - more-text (include spoken content)
    - clear-navigation
```

### Aspect Ratios

| Ratio | Resolution | Use |
|-------|------------|-----|
| 16:9 | 1920x1080 | Standard modern |
| 4:3 | 1024x768 | Older systems |
| 9:16 | 1080x1920 | Mobile/vertical |

---

## 14. Speaker Support

### Speaker Notes

```yaml
content:
  - key-talking-points
  - transitions
  - timing
  - data-sources

format:
  - bullet-points
  - short-phrases
  - max 100 words per slide
```

### Timing

| Slide Type | Duration |
|------------|----------|
| Title | 30 seconds |
| Content | 1-2 minutes |
| Data | 2-3 minutes |
| Transition | 15-30 seconds |

---

## 15. Localization

### Language Considerations

```yaml
text_direction:
  - ltr: English, Vietnamese, etc.
  - rtl: Arabic, Hebrew

text_expansion:
  - shorter: Chinese, Japanese, Korean
  - longer: German, Russian (+30-40%)

formatting:
  dates: DD/MM/YYYY vs MM/DD/YYYY
  numbers: 1.000,00 vs 1,000.00
```

---

## 16. Master Prompt Template

```
╔════════════════════════════════════════════════════════════════╗
║              SLIDE GENERATION PROMPT                           ║
╚════════════════════════════════════════════════════════════════╝

📌 IDENTIFICATION
• Type: [slide_type]
• Slide Number: [X of Y]

📝 CONTENT
• Title: "[exact text]"
• Subtitle: "[text]"
• Body:
  - [Point 1]
  - [Point 2]
  - [Point 3]
• Speaker Notes: "[talking points]"

🎯 PURPOSE
• Goal: [inform|educate|persuade|compare]
• Audience: [role], [knowledge level]
• Key Message: "[one sentence takeaway]"

🎨 VISUAL DESIGN
• Layout: [layout type]
• Style: [style type]
• Mood: [energy], [emotion]

🎭 TONE & VOICE
• Tone: [tone type]
• Voice: [perspective]
• Energy Level: [1-5]

⚙️ TECHNICAL SPECS
• Colors:
  - Primary: [#hex]
  - Secondary: [#hex]
  - Accent: [#hex]
  - Background: [#hex]
• Typography:
  - Title: [font], [weight], [size]
  - Body: [font], [weight], [size]

📐 HIERARCHY
• Primary Focus: [element]
• Secondary Focus: [element]
• Weight Distribution: [pattern]

🖼️ VISUAL ELEMENTS
• Diagram/Image: [description]
• Icons: [style], [size]
• Caption: "[text]"

♿ ACCESSIBILITY
• Contrast: [ensure 4.5:1]
• Min Font: [14pt+]
• Alt Text: [for images]

🔧 SPECIAL INSTRUCTIONS
• Must Include: [required elements]
• Must Avoid: [forbidden elements]
• Reference: [source materials]
```

---

## Quick Reference Card

### Essential Fields (Always Include)

1. **Type** - What kind of slide
2. **Title** - Exact title text
3. **Content** - Body text/bullets
4. **Goal** - What slide achieves
5. **Layout** - How content arranged
6. **Colors** - Primary + accent
7. **Typography** - Font sizes

### Optional Fields (As Needed)

- Animation/Transitions
- Data visualization specs
- Branding requirements
- Speaker notes
- Accessibility notes
- Localization needs

---

*Last Updated: January 2026*
*Version: 3.0*

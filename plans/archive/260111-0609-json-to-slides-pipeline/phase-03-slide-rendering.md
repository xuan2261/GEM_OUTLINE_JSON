# Phase 3: Slide Rendering

## Context
- **Plan:** [plan.md](./plan.md)
- **Depends on:** Phase 2 (visual files)

## Overview
| Field | Value |
|-------|-------|
| Date | 2026-01-11 |
| Priority | P1 |
| Status | pending |
| Effort | 8h |

## Description
Render slides sử dụng python-pptx. Map JSON fields → slide elements. Apply styling từ colorPalette.

## Requirements

1. **Slide layouts**: Title, content, summary per slide type
2. **Content mapping**: bullets, speakerNotes, visual
3. **Styling**: Color palette, fonts, spacing
4. **Visual embedding**: SVG/PNG from Phase 2

## Architecture

```
Clean JSON + Visual Files → Slide Builder → Layout Selector → python-pptx → .pptx
```

## Related Files

```
src/slides/
├── builder.py        # Main slide builder
├── layouts.py        # Layout templates
├── styler.py         # Color/font application
└── embedder.py       # Image embedding
templates/
└── base_template.pptx  # Master template (optional)
```

## Implementation Steps

### Step 1: Slide Builder Core (2h)
```python
# builder.py
from pptx import Presentation
from pptx.util import Inches, Pt
from pathlib import Path

class SlideBuilder:
    def __init__(self, template_path: Path = None):
        if template_path:
            self.prs = Presentation(str(template_path))
        else:
            self.prs = Presentation()
        self.prs.slide_width = Inches(13.33)  # 16:9
        self.prs.slide_height = Inches(7.5)

    def build(self, json_data: dict, visual_map: dict[int, Path]) -> Presentation:
        for slide_data in json_data['slides']:
            self._add_slide(slide_data, visual_map)
        return self.prs

    def _add_slide(self, data: dict, visual_map: dict):
        slide_type = data.get('type', 'content')
        layout = self._get_layout(slide_type)
        slide = self.prs.slides.add_slide(layout)

        # Title
        if slide.shapes.title:
            slide.shapes.title.text = data.get('title', '')

        # Bullets
        self._add_bullets(slide, data.get('bulletsOnSlide', []))

        # Visual
        slide_num = data['slideNumber']
        if slide_num in visual_map:
            self._add_visual(slide, visual_map[slide_num])

        # Speaker notes
        if data.get('speakerNotes'):
            slide.notes_slide.notes_text_frame.text = data['speakerNotes']

    def save(self, output_path: Path):
        self.prs.save(str(output_path))
```

### Step 2: Layout Selector (2h)
```python
# layouts.py
from pptx.enum.shapes import MSO_SHAPE_TYPE

LAYOUT_MAP = {
    'title': 0,           # Title Slide
    'purpose': 1,         # Title and Content
    'agenda': 1,
    'content': 1,
    'check_previous_mcq': 1,
    'check_previous_essay': 1,
    'summary': 1,
    'action': 1,
}

def get_layout_index(slide_type: str) -> int:
    return LAYOUT_MAP.get(slide_type, 1)  # Default: Title and Content
```

### Step 3: Content Mapper (2h)
```python
# builder.py (continued)
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor

def _add_bullets(self, slide, bullets: list[str]):
    # Find content placeholder or create text box
    body = None
    for shape in slide.shapes:
        if shape.has_text_frame and not shape.is_placeholder:
            continue
        if hasattr(shape, 'placeholder_format'):
            if shape.placeholder_format.idx == 1:  # Body placeholder
                body = shape
                break

    if body and body.has_text_frame:
        tf = body.text_frame
        for i, bullet in enumerate(bullets):
            if i == 0:
                p = tf.paragraphs[0]
            else:
                p = tf.add_paragraph()
            p.text = bullet
            p.level = 0
            p.font.size = Pt(18)

def _add_visual(self, slide, visual_path: Path):
    # Add image to right side of slide
    left = Inches(7)
    top = Inches(1.5)
    width = Inches(5.5)

    slide.shapes.add_picture(str(visual_path), left, top, width=width)
```

### Step 4: Styler (1h)
```python
# styler.py
from pptx.dml.color import RGBColor
from pptx.util import Pt

class SlideStyler:
    def __init__(self, palette: dict):
        self.primary = RGBColor.from_string(palette.get('primary', '2E5266')[1:])
        self.secondary = RGBColor.from_string(palette.get('secondary', '6E8898')[1:])
        self.text_color = RGBColor.from_string(palette.get('text', '2C3E50')[1:])

    def style_title(self, shape):
        for para in shape.text_frame.paragraphs:
            para.font.color.rgb = self.primary
            para.font.size = Pt(32)
            para.font.bold = True

    def style_body(self, shape):
        for para in shape.text_frame.paragraphs:
            para.font.color.rgb = self.text_color
            para.font.size = Pt(18)
```

### Step 5: Visual Embedder (1h)
```python
# embedder.py
from pathlib import Path
from pptx.util import Inches
from PIL import Image

class VisualEmbedder:
    MAX_WIDTH = Inches(5.5)
    MAX_HEIGHT = Inches(5)

    def embed(self, slide, visual_path: Path, position: str = 'right'):
        if not visual_path.exists():
            return

        # Get image dimensions for aspect ratio
        with Image.open(visual_path) as img:
            w, h = img.size
            aspect = w / h

        # Calculate size maintaining aspect ratio
        width = self.MAX_WIDTH
        height = width / aspect
        if height > self.MAX_HEIGHT:
            height = self.MAX_HEIGHT
            width = height * aspect

        # Position
        if position == 'right':
            left = Inches(7)
            top = Inches(1.5)
        elif position == 'center':
            left = Inches(4)
            top = Inches(2)

        slide.shapes.add_picture(str(visual_path), left, top, width=width)
```

## Todo

- [ ] Create `src/slides/builder.py`
- [ ] Create `src/slides/layouts.py`
- [ ] Create `src/slides/styler.py`
- [ ] Create `src/slides/embedder.py`
- [ ] Create base PowerPoint template (optional)
- [ ] Unit tests for builder
- [ ] Integration test: JSON → PPTX → open in PowerPoint

## Success Criteria

1. All 55 slides rendered in output .pptx
2. Titles and bullets correctly placed
3. Visuals embedded with proper sizing
4. Speaker notes included
5. Color palette applied
6. File opens in PowerPoint/LibreOffice without errors

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| SVG not supported | Medium | Convert SVG→PNG before embed |
| Layout misalignment | Low | Use fixed positioning |
| Large file size | Low | Compress images before embed |
| Font availability | Low | Use system fonts (Arial) |

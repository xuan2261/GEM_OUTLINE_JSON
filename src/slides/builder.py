"""Slide Builder - Main class for building PowerPoint presentations."""
import logging
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, List

try:
    from pptx import Presentation
    from pptx.util import Inches
    HAS_PPTX = True
except ImportError:
    HAS_PPTX = False

from .embedder import VisualEmbedder
from .layouts import get_layout_index
from .styler import SlideStyler

logger = logging.getLogger(__name__)


def _slugify_deck_name(name: Any, default: str = 'presentation') -> str:
    """Convert deckName into a safe single-segment filename stem (no path traversal)."""
    if not isinstance(name, str) or not name.strip():
        return default
    replaced = name.replace('đ', 'd').replace('Đ', 'D')
    normalized = unicodedata.normalize('NFKD', replaced)
    ascii_only = ''.join(ch for ch in normalized if not unicodedata.combining(ch))
    slug = re.sub(r'[^A-Za-z0-9_-]+', '-', ascii_only).strip('-_').lower()
    return slug or default


class SlideBuilder:
    """Build PowerPoint presentations from JSON data."""

    # Default slide dimensions (16:9)
    SLIDE_WIDTH = Inches(13.33)
    SLIDE_HEIGHT = Inches(7.5)

    def __init__(self, template_path: Path = None, palette: Dict[str, str] = None):
        """Initialize slide builder.

        Args:
            template_path: Optional path to template .pptx
            palette: Optional color palette dictionary
        """
        if not HAS_PPTX:
            raise ImportError("python-pptx not installed. Run: pip install python-pptx")

        if template_path and template_path.exists():
            self.prs = Presentation(str(template_path))
        else:
            self.prs = Presentation()
            self.prs.slide_width = self.SLIDE_WIDTH
            self.prs.slide_height = self.SLIDE_HEIGHT

        # Default palette
        default_palette = {
            'primary': '#2E5266',
            'secondary': '#6E8898',
            'accent': '#9FB1BC',
            'text': '#2C3E50',
            'background': '#FFFFFF',
        }
        self.palette = palette or default_palette
        self.styler = SlideStyler(self.palette)
        self.embedder = VisualEmbedder()

    def build(self, json_data: Dict[str, Any], visual_map: Dict[int, Path] = None) -> Presentation:
        """Build presentation from JSON data.

        Args:
            json_data: Full deck JSON data
            visual_map: Dictionary mapping slideNumber -> visual file path

        Returns:
            Presentation object
        """
        visual_map = visual_map or {}
        slides = json_data.get('slides', [])

        logger.info(f"Building presentation with {len(slides)} slides")

        for slide_data in slides:
            self._add_slide(slide_data, visual_map)

        return self.prs

    def _add_slide(self, data: Dict[str, Any], visual_map: Dict[int, Path]) -> None:
        """Add a single slide to the presentation.

        Args:
            data: Slide data dictionary
            visual_map: Visual file mapping
        """
        slide_type = data.get('type', 'content')
        slide_num = data.get('slideNumber', 0)

        # Get appropriate layout
        layout_idx = get_layout_index(slide_type)
        try:
            layout = self.prs.slide_layouts[layout_idx]
        except IndexError:
            layout = self.prs.slide_layouts[1]  # Fallback to Title+Content

        slide = self.prs.slides.add_slide(layout)

        # Add title
        title = data.get('title', '')
        if slide.shapes.title:
            slide.shapes.title.text = title
            self.styler.style_title(slide.shapes.title)

        # Add bullets
        bullets = data.get('bulletsOnSlide', [])
        if bullets:
            self._add_bullets(slide, bullets)

        # Add visual
        if slide_num in visual_map:
            visual_path = visual_map[slide_num]
            self.embedder.embed(slide, visual_path, position='right')

        # Add speaker notes
        notes = data.get('speakerNotes', '')
        if notes:
            self._add_notes(slide, notes)

        logger.debug(f"Added slide {slide_num}: {title[:30]}...")

    def _add_bullets(self, slide, bullets: List[str]) -> None:
        """Add bullet points to slide.

        Args:
            slide: Slide object
            bullets: List of bullet text
        """
        # Find body placeholder
        body_shape = None
        for shape in slide.shapes:
            if shape.has_text_frame:
                if hasattr(shape, 'placeholder_format'):
                    if shape.placeholder_format is not None:
                        # Check if it's a body placeholder (idx 1 typically)
                        if shape.placeholder_format.idx == 1:
                            body_shape = shape
                            break

        if body_shape is None:
            # Create text box if no placeholder
            left = Inches(0.5)
            top = Inches(1.5)
            width = Inches(6)
            height = Inches(5)
            body_shape = slide.shapes.add_textbox(left, top, width, height)

        tf = body_shape.text_frame
        tf.word_wrap = True

        for i, bullet in enumerate(bullets):
            if i == 0:
                p = tf.paragraphs[0]
            else:
                p = tf.add_paragraph()

            p.text = bullet
            p.level = 0

            # Check for sub-bullets (require trailing space so negative numbers like -128 stay intact)
            trimmed = bullet.strip()
            if trimmed.startswith('- ') or trimmed.startswith('– '):
                p.level = 1
                p.text = trimmed[2:].strip()

            self.styler.style_bullet(p)

    def _add_notes(self, slide, notes: str) -> None:
        """Add speaker notes to slide.

        Args:
            slide: Slide object
            notes: Speaker notes text
        """
        notes_slide = slide.notes_slide
        notes_frame = notes_slide.notes_text_frame
        notes_frame.text = notes

    def save(self, output_path: Path) -> Path:
        """Save presentation to file.

        Args:
            output_path: Path for output .pptx file

        Returns:
            Path to saved file
        """
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)

        self.prs.save(str(output_path))
        logger.info(f"Saved presentation: {output_path}")

        return output_path


class SlideBuilderConfig:
    """Configuration for SlideBuilder."""

    def __init__(self):
        self.slide_width = 13.33  # inches
        self.slide_height = 7.5   # inches
        self.font_family = 'Arial'
        self.title_size = 32
        self.body_size = 18
        self.bullet_size = 16

        self.palette = {
            'primary': '#2E5266',
            'secondary': '#6E8898',
            'accent': '#9FB1BC',
            'text': '#2C3E50',
            'background': '#FFFFFF',
        }

    @classmethod
    def from_json(cls, json_data: Dict[str, Any]) -> 'SlideBuilderConfig':
        """Create config from JSON style field."""
        config = cls()

        # Extract palette from JSON if present
        if 'colorPalette' in json_data:
            palette = json_data['colorPalette']
            config.palette.update({
                'primary': palette.get('primary', config.palette['primary']),
                'secondary': palette.get('secondary', config.palette['secondary']),
                'accent': palette.get('accent', config.palette['accent']),
                'text': palette.get('text', config.palette['text']),
                'background': palette.get('background', config.palette['background']),
            })

        return config


# Convenience function
def build_presentation(
    json_data: Dict[str, Any],
    visual_map: Dict[int, Path] = None,
    output_path: Path = None,
    template_path: Path = None
) -> Path:
    """Build and save presentation from JSON.

    Args:
        json_data: Full deck JSON data
        visual_map: Dictionary mapping slideNumber -> visual path
        output_path: Output file path
        template_path: Optional template file

    Returns:
        Path to saved presentation
    """
    builder = SlideBuilder(template_path=template_path)
    builder.build(json_data, visual_map)

    if output_path is None:
        safe_name = _slugify_deck_name(json_data.get('deckName', 'presentation'))
        output_path = Path(f"{safe_name}.pptx")

    return builder.save(output_path)

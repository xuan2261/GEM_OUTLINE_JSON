"""Tests for slide builder module."""
import tempfile
from pathlib import Path

import pytest

# Skip tests if python-pptx not installed
pytest.importorskip("pptx")

from src.slides.builder import SlideBuilder
from src.slides.layouts import get_layout_index, get_slide_category
from src.slides.styler import SlideStyler, hex_to_rgb


class TestSlideBuilder:
    """Test SlideBuilder class."""

    def test_create_builder(self):
        """Create builder without template."""
        builder = SlideBuilder()
        assert builder.prs is not None

    def test_build_simple_deck(self):
        """Build simple deck from JSON."""
        data = {
            'deckName': 'Test',
            'totalSlides': 2,
            'slides': [
                {
                    'slideNumber': 1,
                    'title': 'Title Slide',
                    'type': 'title',
                    'bulletsOnSlide': [],
                },
                {
                    'slideNumber': 2,
                    'title': 'Content Slide',
                    'type': 'content',
                    'bulletsOnSlide': ['Bullet 1', 'Bullet 2'],
                },
            ]
        }
        builder = SlideBuilder()
        prs = builder.build(data, {})
        assert len(prs.slides) == 2

    def test_save_presentation(self):
        """Save presentation to file."""
        data = {
            'deckName': 'Test',
            'slides': [
                {'slideNumber': 1, 'title': 'Test', 'type': 'title'}
            ]
        }
        builder = SlideBuilder()
        builder.build(data, {})

        with tempfile.TemporaryDirectory() as tmpdir:
            output = Path(tmpdir) / 'test.pptx'
            result = builder.save(output)
            assert result.exists()
            assert result.suffix == '.pptx'


class TestLayouts:
    """Test layout mapping."""

    def test_title_layout(self):
        """Title slide uses layout 0."""
        assert get_layout_index('title') == 0

    def test_content_layout(self):
        """Content slide uses layout 1."""
        assert get_layout_index('content') == 1

    def test_unknown_layout(self):
        """Unknown type defaults to layout 1."""
        assert get_layout_index('unknown_type') == 1

    def test_slide_category(self):
        """Get correct category for slide types."""
        assert get_slide_category('title') == 'intro'
        assert get_slide_category('content') == 'content'
        assert get_slide_category('summary') == 'closing'


class TestStyler:
    """Test slide styling."""

    def test_hex_to_rgb(self):
        """Convert hex to RGB."""
        assert hex_to_rgb('#FF0000') == (255, 0, 0)
        assert hex_to_rgb('00FF00') == (0, 255, 0)
        assert hex_to_rgb('#0000FF') == (0, 0, 255)

    def test_create_styler(self):
        """Create styler with palette."""
        palette = {
            'primary': '#2E5266',
            'text': '#2C3E50',
        }
        styler = SlideStyler(palette)
        assert styler.primary is not None
        assert styler.text_color is not None

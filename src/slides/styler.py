"""Slide Styler - Apply consistent styling to slide elements."""
import logging
from typing import Dict

try:
    from pptx.dml.color import RGBColor
    from pptx.util import Pt
    HAS_PPTX = True
except ImportError:
    HAS_PPTX = False

logger = logging.getLogger(__name__)


def hex_to_rgb(hex_color: str) -> tuple:
    """Convert hex color to RGB tuple.

    Args:
        hex_color: Hex color string (with or without #)

    Returns:
        Tuple of (R, G, B) integers
    """
    hex_color = hex_color.lstrip('#')
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


class SlideStyler:
    """Apply consistent styling to slide elements."""

    def __init__(self, palette: Dict[str, str] = None):
        """Initialize styler with color palette.

        Args:
            palette: Dictionary of color names to hex values
        """
        if not HAS_PPTX:
            raise ImportError("python-pptx required")

        # Default palette
        default_palette = {
            'primary': '#2E5266',
            'secondary': '#6E8898',
            'accent': '#9FB1BC',
            'text': '#2C3E50',
            'background': '#FFFFFF',
        }
        palette = palette or default_palette

        # Convert hex to RGBColor
        self.primary = RGBColor(*hex_to_rgb(palette.get('primary', '#2E5266')))
        self.secondary = RGBColor(*hex_to_rgb(palette.get('secondary', '#6E8898')))
        self.accent = RGBColor(*hex_to_rgb(palette.get('accent', '#9FB1BC')))
        self.text_color = RGBColor(*hex_to_rgb(palette.get('text', '#2C3E50')))
        self.background = RGBColor(*hex_to_rgb(palette.get('background', '#FFFFFF')))

        # Font settings
        self.font_family = 'Arial'
        self.title_size = Pt(32)
        self.subtitle_size = Pt(24)
        self.body_size = Pt(18)
        self.bullet_size = Pt(16)
        self.notes_size = Pt(12)

    def style_title(self, shape) -> None:
        """Style a title shape.

        Args:
            shape: Title shape object
        """
        if not shape.has_text_frame:
            return

        for para in shape.text_frame.paragraphs:
            para.font.name = self.font_family
            para.font.size = self.title_size
            para.font.bold = True
            para.font.color.rgb = self.primary

    def style_subtitle(self, shape) -> None:
        """Style a subtitle shape.

        Args:
            shape: Subtitle shape object
        """
        if not shape.has_text_frame:
            return

        for para in shape.text_frame.paragraphs:
            para.font.name = self.font_family
            para.font.size = self.subtitle_size
            para.font.bold = False
            para.font.color.rgb = self.secondary

    def style_body(self, shape) -> None:
        """Style a body text shape.

        Args:
            shape: Body shape object
        """
        if not shape.has_text_frame:
            return

        for para in shape.text_frame.paragraphs:
            para.font.name = self.font_family
            para.font.size = self.body_size
            para.font.color.rgb = self.text_color

    def style_bullet(self, paragraph, level: int = 0) -> None:
        """Style a bullet paragraph.

        Args:
            paragraph: Paragraph object
            level: Bullet level (0 = top level)
        """
        paragraph.font.name = self.font_family
        paragraph.font.color.rgb = self.text_color

        if level == 0:
            paragraph.font.size = self.body_size
        else:
            paragraph.font.size = self.bullet_size

    def style_notes(self, notes_frame) -> None:
        """Style speaker notes.

        Args:
            notes_frame: Notes text frame object
        """
        for para in notes_frame.paragraphs:
            para.font.name = self.font_family
            para.font.size = self.notes_size
            para.font.color.rgb = self.text_color


class ThemeManager:
    """Manage presentation themes and styles."""

    # Predefined themes
    THEMES = {
        'education': {
            'primary': '#2E5266',
            'secondary': '#6E8898',
            'accent': '#9FB1BC',
            'text': '#2C3E50',
            'background': '#FFFFFF',
        },
        'corporate': {
            'primary': '#1A365D',
            'secondary': '#2C5282',
            'accent': '#4299E1',
            'text': '#1A202C',
            'background': '#FFFFFF',
        },
        'modern': {
            'primary': '#6B46C1',
            'secondary': '#805AD5',
            'accent': '#B794F4',
            'text': '#2D3748',
            'background': '#FFFFFF',
        },
        'nature': {
            'primary': '#276749',
            'secondary': '#38A169',
            'accent': '#68D391',
            'text': '#1A202C',
            'background': '#FFFFFF',
        },
        'dark': {
            'primary': '#E2E8F0',
            'secondary': '#A0AEC0',
            'accent': '#63B3ED',
            'text': '#E2E8F0',
            'background': '#1A202C',
        },
    }

    @classmethod
    def get_theme(cls, name: str) -> Dict[str, str]:
        """Get theme by name.

        Args:
            name: Theme name

        Returns:
            Color palette dictionary
        """
        return cls.THEMES.get(name, cls.THEMES['education'])

    @classmethod
    def list_themes(cls) -> list:
        """List available themes.

        Returns:
            List of theme names
        """
        return list(cls.THEMES.keys())

    @classmethod
    def create_styler(cls, theme_name: str) -> SlideStyler:
        """Create styler with theme.

        Args:
            theme_name: Name of theme

        Returns:
            SlideStyler instance
        """
        palette = cls.get_theme(theme_name)
        return SlideStyler(palette)

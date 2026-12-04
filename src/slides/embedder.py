"""Visual Embedder - Embed images and visuals into slides."""
import html
import logging
import re
from pathlib import Path
from typing import Optional, Tuple

try:
    from pptx.util import Inches
    HAS_PPTX = True
except ImportError:
    HAS_PPTX = False

try:
    from PIL import Image, ImageDraw
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

logger = logging.getLogger(__name__)


class VisualEmbedder:
    """Embed visual files into PowerPoint slides."""

    # Default positioning (right side of slide)
    DEFAULT_POSITIONS = {
        'right': {
            'left': Inches(7) if HAS_PPTX else 0,
            'top': Inches(1.5) if HAS_PPTX else 0,
        },
        'center': {
            'left': Inches(4) if HAS_PPTX else 0,
            'top': Inches(2) if HAS_PPTX else 0,
        },
        'left': {
            'left': Inches(0.5) if HAS_PPTX else 0,
            'top': Inches(1.5) if HAS_PPTX else 0,
        },
        'full': {
            'left': Inches(0.5) if HAS_PPTX else 0,
            'top': Inches(1.5) if HAS_PPTX else 0,
        },
    }

    # Maximum dimensions
    MAX_WIDTH = Inches(5.5) if HAS_PPTX else 0
    MAX_HEIGHT = Inches(5) if HAS_PPTX else 0
    FULL_WIDTH = Inches(12) if HAS_PPTX else 0
    FULL_HEIGHT = Inches(6) if HAS_PPTX else 0

    def __init__(self):
        """Initialize embedder."""
        if not HAS_PPTX:
            logger.warning("python-pptx not installed")

    def embed(
        self,
        slide,
        visual_path: Path,
        position: str = 'right',
        max_width: float = None,
        max_height: float = None
    ) -> bool:
        """Embed visual into slide.

        Args:
            slide: Slide object
            visual_path: Path to visual file
            position: Position preset ('right', 'center', 'left', 'full')
            max_width: Optional max width override
            max_height: Optional max height override

        Returns:
            True if successful
        """
        visual_path = Path(visual_path)

        if not visual_path.exists():
            logger.warning(f"Visual file not found: {visual_path}")
            return False

        # Check if SVG (need to convert)
        if visual_path.suffix.lower() == '.svg':
            visual_path = self._convert_svg_to_png(visual_path)
            if visual_path is None:
                return False

        # Get dimensions
        width, height = self._calculate_dimensions(
            visual_path,
            position,
            max_width,
            max_height
        )

        # Get position
        pos = self.DEFAULT_POSITIONS.get(position, self.DEFAULT_POSITIONS['right'])

        try:
            slide.shapes.add_picture(
                str(visual_path),
                pos['left'],
                pos['top'],
                width=width,
                height=height
            )
            logger.debug(f"Embedded visual: {visual_path.name}")
            return True

        except Exception as e:
            logger.error(f"Failed to embed visual: {e}")
            return False

    def _calculate_dimensions(
        self,
        visual_path: Path,
        position: str,
        max_width: float = None,
        max_height: float = None
    ) -> Tuple:
        """Calculate dimensions maintaining aspect ratio.

        Args:
            visual_path: Path to image
            position: Position preset
            max_width: Optional max width
            max_height: Optional max height

        Returns:
            Tuple of (width, height)
        """
        # Set max dimensions based on position
        if position == 'full':
            max_w = max_width or self.FULL_WIDTH
            max_h = max_height or self.FULL_HEIGHT
        else:
            max_w = max_width or self.MAX_WIDTH
            max_h = max_height or self.MAX_HEIGHT

        # Try to get image dimensions
        if HAS_PIL:
            try:
                with Image.open(visual_path) as img:
                    img_w, img_h = img.size
                    aspect = img_w / img_h

                    # Calculate dimensions maintaining aspect ratio
                    width = max_w
                    height = width / aspect

                    if height > max_h:
                        height = max_h
                        width = height * aspect

                    return (width, height)

            except Exception as e:
                logger.warning(f"Could not read image dimensions: {e}")

        # Fallback: use max dimensions
        return (max_w, max_h)

    def _convert_svg_to_png(self, svg_path: Path) -> Optional[Path]:
        """Convert SVG to PNG for embedding.

        PowerPoint has limited SVG support, so we convert to PNG.

        Args:
            svg_path: Path to SVG file

        Returns:
            Path to PNG file, or None if conversion failed
        """
        png_path = svg_path.with_suffix('.png')

        # If PNG already exists, use it
        if png_path.exists():
            return png_path

        # Try cairosvg
        try:
            import cairosvg
            cairosvg.svg2png(url=str(svg_path), write_to=str(png_path))
            logger.debug(f"Converted SVG to PNG: {png_path}")
            return png_path
        except ImportError:
            pass
        except Exception as e:
            logger.warning(f"cairosvg conversion failed: {e}")

        # Try Pillow with svg support
        if HAS_PIL:
            try:
                # Note: Pillow's SVG support is limited
                with Image.open(svg_path) as img:
                    img.save(png_path, 'PNG')
                    return png_path
            except Exception:
                pass

        # Try inkscape CLI
        try:
            import subprocess
            result = subprocess.run(
                ['inkscape', str(svg_path), '-o', str(png_path)],
                capture_output=True,
                timeout=30
            )
            if result.returncode == 0:
                return png_path
        except Exception:
            pass

        # Fallback: render simple Pillow PNG card from SVG text labels
        if HAS_PIL:
            try:
                svg_text = svg_path.read_text(encoding='utf-8', errors='replace')
                raw_labels = re.findall(r'<text[^>]*>(.*?)</text>', svg_text, flags=re.DOTALL)
                labels = [
                    html.unescape(re.sub(r'\s+', ' ', label).strip())
                    for label in raw_labels
                    if label.strip()
                ]
                img = Image.new('RGB', (800, 600), color=(248, 249, 250))
                draw = ImageDraw.Draw(img)
                draw.rectangle([(12, 12), (787, 587)], outline=(46, 82, 102), width=4)
                y = 240
                for line in (labels[:4] or [svg_path.stem]):
                    draw.text((40, y), line[:80], fill=(44, 62, 80))
                    y += 40
                img.save(png_path, 'PNG')
                return png_path
            except Exception as e:
                logger.warning(f"Pillow SVG fallback rendering failed: {e}")

        logger.warning(f"Could not convert SVG to PNG: {svg_path}")
        # Return SVG path anyway - PowerPoint may handle simple SVGs
        return svg_path


class VisualLayoutManager:
    """Manage visual layouts on slides."""

    @staticmethod
    def get_text_area(position: str = 'right') -> dict:
        """Get text area dimensions based on visual position.

        Args:
            position: Visual position

        Returns:
            Dict with left, top, width, height
        """
        if not HAS_PPTX:
            return {}

        if position == 'right':
            # Text on left, visual on right
            return {
                'left': Inches(0.5),
                'top': Inches(1.5),
                'width': Inches(6),
                'height': Inches(5),
            }
        elif position == 'left':
            # Text on right, visual on left
            return {
                'left': Inches(6.5),
                'top': Inches(1.5),
                'width': Inches(6),
                'height': Inches(5),
            }
        elif position == 'full':
            # Text above visual
            return {
                'left': Inches(0.5),
                'top': Inches(1.2),
                'width': Inches(12),
                'height': Inches(1.5),
            }
        else:
            # Default: full width text
            return {
                'left': Inches(0.5),
                'top': Inches(1.5),
                'width': Inches(12),
                'height': Inches(5),
            }

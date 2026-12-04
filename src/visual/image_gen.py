"""Image Generator - Generate images using DALL-E 3 API."""
import hashlib
import html
import logging
import os
from pathlib import Path
from typing import Any, Dict, Optional

from .base_generator import BaseGenerator

logger = logging.getLogger(__name__)

# Try importing OpenAI
try:
    import openai
    HAS_OPENAI = True
except ImportError:
    HAS_OPENAI = False
    logger.warning("openai not installed. Install: pip install openai")

# Try importing requests for downloading
try:
    import requests
    HAS_REQUESTS = True
except ImportError:
    HAS_REQUESTS = False


class ImageGenerator(BaseGenerator):
    """Generate images using DALL-E 3 API."""

    def __init__(self, api_key: str = None):
        """Initialize image generator.

        Args:
            api_key: OpenAI API key (uses env var if not provided)
        """
        super().__init__(output_format='png')
        self.api_key = api_key or os.getenv('OPENAI_API_KEY', '')

        if HAS_OPENAI and self.api_key:
            self.client = openai.OpenAI(api_key=self.api_key)
        else:
            self.client = None

    def can_generate(self, spec: Dict[str, Any]) -> bool:
        """Check if DALL-E is available."""
        return HAS_OPENAI and bool(self.api_key)

    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate image using DALL-E.

        Args:
            spec: Visual specification with image subject/style
            output_dir: Output directory

        Returns:
            Path to generated image
        """
        if not self.can_generate(spec):
            logger.error("DALL-E not available (missing API key or openai package)")
            return None

        # Build prompt
        prompt = self._build_prompt(spec)

        # Create unique filename based on prompt
        prompt_hash = hashlib.md5(prompt.encode()).hexdigest()[:8]
        output_path = output_dir / f"image_{prompt_hash}.png"

        # Use cached if exists
        if output_path.exists():
            logger.debug(f"Using cached: {output_path}")
            return output_path

        output_dir.mkdir(parents=True, exist_ok=True)

        try:
            # Call DALL-E API
            response = self.client.images.generate(
                model="dall-e-3",
                prompt=prompt,
                size="1024x1024",
                quality="standard",
                n=1
            )

            image_url = response.data[0].url

            # Download image
            if not self._download_image(image_url, output_path):
                return None

            logger.info(f"Generated image: {output_path}")
            return output_path

        except openai.RateLimitError:
            logger.error("DALL-E rate limit exceeded")
            return None

        except openai.APIError as e:
            logger.error(f"DALL-E API error: {e}")
            return None

        except Exception as e:
            logger.error(f"Image generation error: {e}")
            return None

    def _build_prompt(self, spec: Dict[str, Any]) -> str:
        """Build DALL-E prompt from spec.

        Args:
            spec: Visual specification

        Returns:
            Prompt string for DALL-E
        """
        image_spec = spec.get('image', {})

        subject = image_spec.get('subject', spec.get('description', 'educational diagram'))
        style = image_spec.get('style', 'technical illustration')

        # Build structured prompt
        prompt_parts = [
            f"Educational {style} of {subject}",
            "clean white background",
            "suitable for presentation slide",
            "professional quality",
            "clear and informative",
        ]

        # Add any specific elements
        elements = image_spec.get('elements', [])
        if elements:
            prompt_parts.append(f"showing {', '.join(elements)}")

        return ", ".join(prompt_parts)

    def _download_image(self, url: str, output_path: Path) -> bool:
        """Download image from URL.

        Args:
            url: Image URL
            output_path: Path to save image

        Returns:
            True if successful
        """
        if not HAS_REQUESTS:
            logger.error("requests package not installed")
            return False

        try:
            response = requests.get(url, timeout=30)
            response.raise_for_status()

            output_path.write_bytes(response.content)
            return True

        except Exception as e:
            logger.error(f"Image download failed: {e}")
            return False


class MockImageGenerator(BaseGenerator):
    """Mock image generator for testing without API calls."""

    def __init__(self):
        super().__init__(output_format='svg')

    def can_generate(self, spec: Dict[str, Any]) -> bool:
        return True

    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate placeholder SVG instead of real image."""
        image_spec = spec.get('image', {}) or {}
        subject = str(image_spec.get('subject', spec.get('description', 'Image')))
        escaped_subject = html.escape(subject[:40], quote=True)

        svg_content = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
  <defs>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#eee" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#grid)"/>
  <rect width="100%" height="100%" fill="none" stroke="#2E5266" stroke-width="3"/>
  <text x="200" y="140" text-anchor="middle" font-family="Arial" font-size="14" fill="#2E5266">
    [AI Image]
  </text>
  <text x="200" y="170" text-anchor="middle" font-family="Arial" font-size="11" fill="#666">
    {escaped_subject}
  </text>
</svg>'''

        output_dir.mkdir(parents=True, exist_ok=True)
        content_hash = hashlib.md5(subject.encode()).hexdigest()[:8]
        output_path = output_dir / f"mock_image_{content_hash}.svg"
        output_path.write_text(svg_content, encoding='utf-8')

        return output_path


# Convenience function
def generate_image(spec: Dict[str, Any], output_dir: Path, use_mock: bool = False) -> Optional[Path]:
    """Generate an image.

    Args:
        spec: Visual specification
        output_dir: Output directory
        use_mock: Use mock generator instead of real API

    Returns:
        Path to generated file
    """
    if use_mock:
        generator = MockImageGenerator()
    else:
        generator = ImageGenerator()

    return generator.generate(spec, output_dir)

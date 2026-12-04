"""Base Generator - Abstract base class for visual generators."""
import hashlib
import html
import re
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, Optional


class BaseGenerator(ABC):
    """Abstract base class for all visual generators."""

    def __init__(self, output_format: str = 'svg'):
        """Initialize generator.

        Args:
            output_format: Output format ('svg' or 'png')
        """
        self.output_format = re.sub(r'[^a-z0-9]', '', str(output_format).lower()) or 'svg'

    @abstractmethod
    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate visual from spec.

        Args:
            spec: Visual specification dictionary
            output_dir: Directory for output files

        Returns:
            Path to generated file, or None if generation failed
        """
        pass

    @abstractmethod
    def can_generate(self, spec: Dict[str, Any]) -> bool:
        """Check if this generator can handle the given spec.

        Args:
            spec: Visual specification dictionary

        Returns:
            True if generator can handle this spec
        """
        pass

    def get_output_path(self, output_dir: Path, name: str) -> Path:
        """Get output file path, guarding against path traversal.

        Args:
            output_dir: Output directory
            name: Base name for file

        Returns:
            Resolved full path inside output_dir

        Raises:
            ValueError: If resulting path escapes output_dir
        """
        output_root = Path(output_dir).resolve()
        candidate = (output_root / f"{name}.{self.output_format}").resolve()
        if not candidate.is_relative_to(output_root) or candidate == output_root:
            raise ValueError(f"Output path escapes output directory: {name}")
        return candidate

    def validate_spec(self, spec: Dict[str, Any], required_keys: list) -> bool:
        """Validate that spec contains required keys.

        Args:
            spec: Visual specification
            required_keys: List of required keys

        Returns:
            True if all required keys present
        """
        return all(key in spec for key in required_keys)


class PlaceholderGenerator(BaseGenerator):
    """Fallback generator that creates placeholder images."""

    def __init__(self):
        super().__init__(output_format='svg')

    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate placeholder SVG with deterministic filename and sanitized kind."""
        description = str(spec.get('description', 'Visual placeholder'))
        raw_kind = str(spec.get('kind', 'unknown'))
        safe_kind = re.sub(r'[^a-z0-9_-]', '_', raw_kind.lower()) or 'unknown'

        escaped_kind = html.escape(raw_kind, quote=True)
        escaped_desc = html.escape(description[:50], quote=True)

        svg_content = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
  <rect width="100%" height="100%" fill="#f0f0f0" stroke="#ccc" stroke-width="2"/>
  <text x="200" y="140" text-anchor="middle" font-family="Arial" font-size="16" fill="#666">
    [{escaped_kind}]
  </text>
  <text x="200" y="170" text-anchor="middle" font-family="Arial" font-size="12" fill="#999">
    {escaped_desc}...
  </text>
</svg>'''

        output_dir = Path(output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)
        digest = hashlib.md5(f"{safe_kind}:{description}".encode('utf-8')).hexdigest()[:8]
        output_path = self.get_output_path(output_dir, f"placeholder_{safe_kind}_{digest}")
        output_path.write_text(svg_content, encoding='utf-8')

        return output_path

    def can_generate(self, spec: Dict[str, Any]) -> bool:
        """Placeholder can always generate."""
        return True

"""HTML Generator - Generate tables and lists as PNG via HTML."""
import hashlib
import html
import logging
import subprocess
from pathlib import Path
from typing import Any, Dict, Optional

from .base_generator import BaseGenerator

logger = logging.getLogger(__name__)


class HTMLGenerator(BaseGenerator):
    """Generate tables and lists by rendering HTML to PNG."""

    # Default styling
    DEFAULT_STYLES = {
        'primary': '#2E5266',
        'secondary': '#6E8898',
        'text': '#2C3E50',
        'background': '#FFFFFF',
        'border': '#ddd',
    }

    def __init__(self, html_type: str = 'table'):
        """Initialize HTML generator.

        Args:
            html_type: Type of HTML to generate ('table' or 'list')
        """
        super().__init__(output_format='png')
        self.html_type = html_type

    @staticmethod
    def _escape(value: Any) -> str:
        """HTML-escape any untrusted value before injecting into HTML/SVG."""
        return html.escape(str(value), quote=True)

    def can_generate(self, spec: Dict[str, Any]) -> bool:
        """Check if we can generate this type."""
        return self.html_type in ('table', 'list')

    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate HTML and convert to PNG.

        Args:
            spec: Visual specification
            output_dir: Output directory

        Returns:
            Path to generated PNG
        """
        # Generate HTML content
        html_content = self._to_html(spec)

        if not html_content:
            logger.warning("Could not generate HTML content")
            return None

        # Create unique filename
        content_hash = hashlib.md5(html_content.encode()).hexdigest()[:8]
        html_path = output_dir / f"temp_{self.html_type}_{content_hash}.html"
        output_path = output_dir / f"{self.html_type}_{content_hash}.png"

        # Use cached if exists
        if output_path.exists():
            logger.debug(f"Using cached: {output_path}")
            return output_path

        output_dir.mkdir(parents=True, exist_ok=True)

        # Write HTML file and always clean up temp HTML
        try:
            html_path.write_text(html_content, encoding='utf-8')
            success = self._html_to_png(html_path, output_path)
        finally:
            html_path.unlink(missing_ok=True)

        if success:
            return output_path

        # Fallback: return SVG version
        return self._generate_svg_fallback(spec, output_dir)

    def _to_html(self, spec: Dict[str, Any]) -> str:
        """Convert spec to HTML.

        Args:
            spec: Visual specification

        Returns:
            Complete HTML document string
        """
        if self.html_type == 'table':
            return self._to_table_html(spec)
        elif self.html_type == 'list':
            return self._to_list_html(spec)
        else:
            return ""

    def _to_table_html(self, spec: Dict[str, Any]) -> str:
        """Generate HTML table with all untrusted fields escaped."""
        table_spec = spec.get('table', {}) or {}
        columns = table_spec.get('columns') or table_spec.get('headers') or []
        rows = table_spec.get('rows', []) or []
        title = table_spec.get('title') or spec.get('title')

        # Try comparison format as fallback
        if not columns and not rows:
            comp_spec = spec.get('comparison', {}) or {}
            items = comp_spec.get('items', []) or []
            features = comp_spec.get('features', []) or []
            title = title or comp_spec.get('title')
            if items:
                if all(isinstance(item, dict) for item in items):
                    columns = ['Feature'] + [
                        item.get('name', item.get('label', '')) for item in items
                    ]
                    rows = [
                        [f] + [(item.get('features') or {}).get(f, '') for item in items]
                        for f in features
                    ]
                else:
                    columns = ['Feature'] + list(items)
                    rows = [[f] + [''] * len(items) for f in features]

        if not columns:
            columns = ['Column 1', 'Column 2']
        if not rows:
            rows = [['Data 1', 'Data 2']]

        # Build escaped table HTML
        title_html = f'<h3>{self._escape(title)}</h3>\n    ' if title else ''
        header_cells = ''.join(f'<th>{self._escape(col)}</th>' for col in columns)
        body_rows = ''.join(
            '<tr>' + ''.join(f'<td>{self._escape(cell)}</td>' for cell in row) + '</tr>'
            for row in rows
        )

        styles = self.DEFAULT_STYLES
        return f'''<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body {{
            font-family: Arial, sans-serif;
            padding: 20px;
            background: {styles['background']};
            margin: 0;
        }}
        h3 {{
            color: {styles['primary']};
            margin: 0 0 12px 0;
        }}
        table {{
            border-collapse: collapse;
            width: 100%;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }}
        th {{
            background: {styles['primary']};
            color: white;
            padding: 12px 16px;
            text-align: left;
            font-weight: bold;
        }}
        td {{
            padding: 10px 16px;
            border-bottom: 1px solid {styles['border']};
            color: {styles['text']};
        }}
        tr:nth-child(even) {{
            background: #f8f9fa;
        }}
        tr:hover {{
            background: #e9ecef;
        }}
    </style>
</head>
<body>
    {title_html}<table>
        <thead><tr>{header_cells}</tr></thead>
        <tbody>{body_rows}</tbody>
    </table>
</body>
</html>'''

    def _to_list_html(self, spec: Dict[str, Any]) -> str:
        """Generate HTML list with all untrusted fields escaped."""
        list_spec = spec.get('list', {}) or {}
        items = list_spec.get('items', []) or []
        title = list_spec.get('title') or spec.get('title')
        list_tag = 'ol' if list_spec.get('ordered') else 'ul'

        if not items:
            items = ['Item 1', 'Item 2', 'Item 3']

        rendered_items = []
        for item in items:
            if isinstance(item, dict):
                label = item.get('label') or item.get('title') or item.get('text') or ''
                desc = item.get('description') or ''
                if label and desc:
                    content = f'<strong>{self._escape(label)}</strong>: {self._escape(desc)}'
                else:
                    content = self._escape(label or desc or item)
            else:
                content = self._escape(item)
            rendered_items.append(f'<li>{content}</li>')

        list_items = ''.join(rendered_items)
        title_html = f'<h3>{self._escape(title)}</h3>\n    ' if title else ''

        styles = self.DEFAULT_STYLES
        return f'''<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body {{
            font-family: Arial, sans-serif;
            padding: 20px;
            background: {styles['background']};
            margin: 0;
        }}
        h3 {{
            color: {styles['primary']};
            margin: 0 0 12px 0;
        }}
        ul, ol {{
            list-style: none;
            padding: 0;
            margin: 0;
        }}
        li {{
            padding: 12px 16px;
            margin: 8px 0;
            background: #f8f9fa;
            border-left: 4px solid {styles['primary']};
            color: {styles['text']};
            border-radius: 0 4px 4px 0;
        }}
        li:hover {{
            background: #e9ecef;
        }}
    </style>
</head>
<body>
    {title_html}<{list_tag}>{list_items}</{list_tag}>
</body>
</html>'''

    def _html_to_png(self, html_path: Path, output_path: Path) -> bool:
        """Convert HTML to PNG using Puppeteer.

        Args:
            html_path: Path to HTML file
            output_path: Path for output PNG

        Returns:
            True if successful
        """
        # Try using our Puppeteer script
        script_path = Path(__file__).parent.parent.parent / "scripts" / "html_to_png.js"

        if not script_path.exists():
            logger.debug("Puppeteer script not found, trying npx")
            # Try npx as fallback
            return self._html_to_png_npx(html_path, output_path)

        try:
            result = subprocess.run(
                ['node', str(script_path), str(html_path), str(output_path)],
                capture_output=True,
                text=True,
                timeout=30
            )

            if result.returncode == 0:
                return True

            logger.warning(f"Puppeteer script failed: {result.stderr}")
            return False

        except FileNotFoundError:
            logger.warning("Node.js not found")
            return False

        except Exception as e:
            logger.warning(f"HTML to PNG conversion failed: {e}")
            return False

    def _html_to_png_npx(self, html_path: Path, output_path: Path) -> bool:
        """Try converting using npx puppeteer-screenshot or similar."""
        # This is a placeholder - in practice you'd need a proper solution
        logger.warning("npx fallback not implemented")
        return False

    def _generate_svg_fallback(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate SVG fallback when PNG conversion fails."""
        description = str(spec.get('description', self.html_type))
        safe_type = self._escape(self.html_type.title())
        safe_desc = self._escape(description[:50])

        svg_content = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200">
  <rect width="100%" height="100%" fill="#f8f9fa" stroke="#2E5266" stroke-width="2"/>
  <text x="200" y="90" text-anchor="middle" font-family="Arial" font-size="14" fill="#2E5266">
    [{safe_type}]
  </text>
  <text x="200" y="120" text-anchor="middle" font-family="Arial" font-size="11" fill="#666">
    {safe_desc}
  </text>
</svg>'''

        content_hash = hashlib.md5(description.encode()).hexdigest()[:8]
        output_path = output_dir / f"{self.html_type}_fallback_{content_hash}.svg"
        output_path.write_text(svg_content, encoding='utf-8')

        return output_path


# Convenience function
def generate_html_visual(
    html_type: str,
    spec: Dict[str, Any],
    output_dir: Path
) -> Optional[Path]:
    """Generate HTML-based visual.

    Args:
        html_type: Type ('table' or 'list')
        spec: Visual specification
        output_dir: Output directory

    Returns:
        Path to generated file
    """
    generator = HTMLGenerator(html_type)
    return generator.generate(spec, output_dir)

"""Visual Router - Route visual specs to appropriate generators."""
import logging
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

from .base_generator import BaseGenerator, PlaceholderGenerator

logger = logging.getLogger(__name__)

# Lazy imports to avoid dependency issues, keyed by (kind, use_mock_images)
_generators: Dict[Tuple[str, bool], BaseGenerator] = {}


def _get_generator(kind: str, use_mock_images: bool = False) -> BaseGenerator:
    """Get or create generator for kind (lazy loading)."""
    global _generators

    cache_key = (kind, bool(use_mock_images)) if kind == 'image' else (kind, False)

    if cache_key in _generators:
        return _generators[cache_key]

    try:
        if kind == 'circuit':
            from .circuit_gen import CircuitGenerator
            _generators[cache_key] = CircuitGenerator()

        elif kind in ('diagram', 'process', 'flowchart', 'timeline', 'tree'):
            from .mermaid_gen import MermaidGenerator
            diagram_type_map = {
                'diagram': 'flowchart',
                'process': 'flowchart',
                'flowchart': 'flowchart',
                'timeline': 'timeline',
                'tree': 'mindmap',
            }
            _generators[cache_key] = MermaidGenerator(diagram_type_map[kind])

        elif kind in ('table', 'comparison', 'list'):
            from .html_gen import HTMLGenerator
            html_type_map = {
                'table': 'table',
                'comparison': 'table',
                'list': 'list',
            }
            _generators[cache_key] = HTMLGenerator(html_type_map[kind])

        elif kind == 'image':
            if use_mock_images:
                from .image_gen import MockImageGenerator
                _generators[cache_key] = MockImageGenerator()
            else:
                from .image_gen import ImageGenerator
                _generators[cache_key] = ImageGenerator()

        else:
            # Use placeholder for unknown kinds
            _generators[cache_key] = PlaceholderGenerator()

    except ImportError as e:
        logger.warning(f"Generator import failed for {kind}: {e}, using placeholder")
        _generators[cache_key] = PlaceholderGenerator()

    return _generators[cache_key]


def route_visual(
    visual: Dict[str, Any],
    output_dir: Path,
    use_mock_images: bool = False,
) -> Optional[Path]:
    """Route visual to appropriate generator.

    Args:
        visual: Visual specification from slide
        output_dir: Directory for output files
        use_mock_images: If True, use MockImageGenerator instead of paid DALL-E API

    Returns:
        Path to generated visual file, or None if no visual needed
    """
    kind = visual.get('kind', 'text')

    # Skip text-only slides
    if kind == 'text':
        return None

    # Build a shallow copy so we never mutate visual['visualSpec'] in place
    spec = {
        **(visual.get('visualSpec') or {}),
        'kind': kind,
        'description': visual.get('description', ''),
        'mode': visual.get('mode', 'conceptual'),
    }

    # Get appropriate generator
    generator = _get_generator(kind, use_mock_images=use_mock_images)

    # Generate visual, falling back to placeholder on exception OR None return
    try:
        output_path = generator.generate(spec, output_dir)
    except Exception as e:
        logger.error(f"Visual generation failed for {kind}: {e}")
        output_path = None

    if output_path is None:
        logger.warning(f"Generator returned None for {kind}, falling back to placeholder")
        placeholder = PlaceholderGenerator()
        return placeholder.generate(spec, output_dir)

    logger.debug(f"Generated {kind} visual: {output_path}")
    return output_path


def get_visual_stats(data: Dict[str, Any]) -> Dict[str, int]:
    """Get statistics about visual kinds in deck.

    Args:
        data: Full deck JSON data

    Returns:
        Dictionary of kind -> count
    """
    stats = {}

    for slide in data.get('slides', []):
        visual = slide.get('visual', {})
        kind = visual.get('kind', 'none')
        stats[kind] = stats.get(kind, 0) + 1

    return stats


def batch_route_visuals(
    data: Dict[str, Any],
    output_dir: Path,
    progress_callback=None,
    use_mock_images: bool = False,
) -> Dict[int, Path]:
    """Route all visuals in a deck.

    Args:
        data: Full deck JSON data
        output_dir: Directory for output files
        progress_callback: Optional callback(current, total, message)
        use_mock_images: If True, use MockImageGenerator instead of DALL-E

    Returns:
        Dictionary mapping slideNumber -> visual path
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    visual_map = {}
    slides = data.get('slides', [])
    total = len(slides)

    for i, slide in enumerate(slides):
        if 'visual' in slide:
            slide_num = slide['slideNumber']

            try:
                path = route_visual(
                    slide['visual'],
                    output_dir,
                    use_mock_images=use_mock_images,
                )
                if path:
                    visual_map[slide_num] = path

            except Exception as e:
                logger.warning(f"Slide {slide_num} visual failed: {e}")

        if progress_callback:
            progress_callback(i + 1, total, f"Slide {slide.get('slideNumber', i+1)}")

    return visual_map


class VisualRouter:
    """Object-oriented router facade preserving use_mock_images configuration."""

    def __init__(self, use_mock_images: bool = False):
        self.use_mock_images = use_mock_images

    def route(self, visual: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Route a single visual using router configuration."""
        return route_visual(visual, output_dir, use_mock_images=self.use_mock_images)

    def batch_route(
        self,
        data: Dict[str, Any],
        output_dir: Path,
        progress_callback=None,
    ) -> Dict[int, Path]:
        """Route all visuals in a deck using router configuration."""
        return batch_route_visuals(
            data,
            output_dir,
            progress_callback=progress_callback,
            use_mock_images=self.use_mock_images,
        )

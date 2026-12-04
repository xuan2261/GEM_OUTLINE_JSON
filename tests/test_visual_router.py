"""Tests for visual router module."""
import copy
import tempfile
from pathlib import Path

from src.visual import router
from src.visual.image_gen import MockImageGenerator
from src.visual.mermaid_gen import MermaidGenerator
from src.visual.router import _get_generator, get_visual_stats, route_visual


class TestRouteVisual:
    """Test visual routing."""

    def test_skip_text_kind(self):
        """Return None for text kind."""
        visual = {'kind': 'text', 'description': 'Text only'}
        result = route_visual(visual, Path('.'))
        assert result is None

    def test_route_diagram_returns_real_file(self):
        """Route diagram produces a real output file (rendered or placeholder SVG)."""
        visual = {
            'kind': 'diagram',
            'description': 'Simple node diagram',
            'visualSpec': {
                'diagram': {'nodes': [{'label': 'A'}]}
            }
        }
        with tempfile.TemporaryDirectory() as tmpdir:
            result = route_visual(visual, Path(tmpdir))
            assert isinstance(result, Path)
            assert result.exists()
            assert result.suffix == '.svg'
            assert result.resolve().is_relative_to(Path(tmpdir).resolve())

    def test_fallback_to_placeholder_when_generator_returns_none(self, monkeypatch):
        """Fallback to PlaceholderGenerator whenever a generator returns None."""
        class NullGenerator:
            def generate(self, spec, output_dir):
                return None

        monkeypatch.setattr(router, '_get_generator', lambda kind, use_mock_images=False: NullGenerator())

        visual = {
            'kind': 'circuit',
            'description': 'RC low-pass filter',
            'visualSpec': {'circuit': {'components': []}},
        }
        with tempfile.TemporaryDirectory() as tmpdir:
            result = route_visual(visual, Path(tmpdir))
            assert isinstance(result, Path)
            assert result.exists()
            assert result.name.startswith('placeholder_circuit_')
            assert result.suffix == '.svg'

    def test_use_mock_images_instantiates_mock_generator(self):
        """When use_mock_images=True, router uses MockImageGenerator and never calls DALL-E."""
        router._generators.clear()
        gen = _get_generator('image', use_mock_images=True)
        assert isinstance(gen, MockImageGenerator)

        visual = {
            'kind': 'image',
            'description': 'Quantum processor illustration',
            'visualSpec': {'image': {'subject': 'Quantum processor'}},
        }
        with tempfile.TemporaryDirectory() as tmpdir:
            result = route_visual(visual, Path(tmpdir), use_mock_images=True)
            assert isinstance(result, Path)
            assert result.exists()
            assert result.name.startswith('mock_image_')
            assert result.suffix == '.svg'

    def test_does_not_mutate_input_visual_dict(self):
        """Routing a visual must not mutate visual or visual['visualSpec'] in place."""
        visual = {
            'kind': 'diagram',
            'description': 'Immutability check',
            'mode': 'conceptual',
            'visualSpec': {
                'diagram': {'nodes': [{'id': 'N1', 'label': 'Start'}]}
            },
        }
        snapshot = copy.deepcopy(visual)

        with tempfile.TemporaryDirectory() as tmpdir:
            result = route_visual(visual, Path(tmpdir))
            assert isinstance(result, Path)
            assert result.exists()

        assert visual == snapshot
        assert 'kind' not in visual['visualSpec']
        assert 'description' not in visual['visualSpec']
        assert 'mode' not in visual['visualSpec']

    def test_route_flowchart_to_mermaid_generator(self):
        """Flowchart kind routes to MermaidGenerator with diagram_type='flowchart'."""
        router._generators.clear()
        gen = _get_generator('flowchart')
        assert isinstance(gen, MermaidGenerator)
        assert gen.diagram_type == 'flowchart'


class TestGetVisualStats:
    """Test visual statistics."""

    def test_count_kinds(self):
        """Count visual kinds correctly."""
        data = {
            'slides': [
                {'slideNumber': 1, 'visual': {'kind': 'circuit'}},
                {'slideNumber': 2, 'visual': {'kind': 'circuit'}},
                {'slideNumber': 3, 'visual': {'kind': 'diagram'}},
                {'slideNumber': 4},  # No visual
            ]
        }
        stats = get_visual_stats(data)
        assert stats['circuit'] == 2
        assert stats['diagram'] == 1
        assert stats.get('none', 0) == 1

    def test_empty_slides(self):
        """Handle empty slides list."""
        data = {'slides': []}
        stats = get_visual_stats(data)
        assert stats == {}

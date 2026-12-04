"""Tests for normalizer module."""
from src.normalizer import normalize_deck, normalize_slide, normalize_visual


class TestNormalizeVisual:
    """Test visual normalization."""

    def test_add_missing_spec(self):
        """Add missing visualSpec."""
        visual = {'kind': 'circuit'}
        result = normalize_visual(visual)
        assert 'visualSpec' in result
        assert 'circuit' in result['visualSpec']

    def test_preserve_existing_spec(self):
        """Preserve existing visualSpec data."""
        visual = {
            'kind': 'table',
            'visualSpec': {
                'table': {'columns': ['A', 'B']}
            }
        }
        result = normalize_visual(visual)
        assert result['visualSpec']['table']['columns'] == ['A', 'B']

    def test_add_default_kind(self):
        """Add default kind if missing."""
        visual = {'description': 'Some visual'}
        result = normalize_visual(visual)
        assert result['kind'] == 'text'


class TestNormalizeSlide:
    """Test slide normalization."""

    def test_add_missing_fields(self):
        """Add missing optional fields."""
        slide = {'slideNumber': 1, 'title': 'Test'}
        result = normalize_slide(slide)
        assert 'bulletsOnSlide' in result
        assert 'speakerNotes' in result
        assert 'sources' in result

    def test_normalize_visual_in_slide(self):
        """Normalize visual within slide."""
        slide = {
            'slideNumber': 1,
            'title': 'Test',
            'visual': {'kind': 'diagram'}
        }
        result = normalize_slide(slide)
        assert 'visualSpec' in result['visual']


class TestNormalizeDeck:
    """Test deck normalization."""

    def test_update_total_slides(self):
        """Update totalSlides to match actual count."""
        data = {
            'deckName': 'Test',
            'totalSlides': 10,  # Wrong
            'slides': [
                {'slideNumber': 1, 'title': 'Slide 1'},
                {'slideNumber': 2, 'title': 'Slide 2'},
            ]
        }
        result = normalize_deck(data)
        assert result['totalSlides'] == 2

    def test_add_deck_name(self):
        """Add default deckName if missing."""
        data = {
            'totalSlides': 1,
            'slides': [{'slideNumber': 1, 'title': 'Test'}]
        }
        result = normalize_deck(data)
        assert 'deckName' in result

    def test_normalize_all_slides(self):
        """Normalize all slides in deck."""
        data = {
            'deckName': 'Test',
            'slides': [
                {'slideNumber': 1, 'title': 'Slide 1'},
                {'slideNumber': 2, 'title': 'Slide 2'},
            ]
        }
        result = normalize_deck(data)
        for slide in result['slides']:
            assert 'bulletsOnSlide' in slide

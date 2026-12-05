"""Tests for normalizer module."""
from src.normalizer import merge_style, normalize_deck, normalize_slide, normalize_visual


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

    def test_default_specs_not_mutated_across_calls(self):
        """Mutating nested defaults returned by normalize_visual never pollutes DEFAULT_SPECS."""
        from src.normalizer import DEFAULT_SPECS

        v1 = {
            'kind': 'table',
            'visualSpec': {'table': {'columns': ['A', 'B']}},
        }
        r1 = normalize_visual(v1)
        r1['visualSpec']['table']['rows'].append(['1', '2'])

        # Global DEFAULT_SPECS and subsequent normalizations must remain clean
        assert DEFAULT_SPECS['table']['table']['rows'] == []

        v2 = {
            'kind': 'table',
            'visualSpec': {'table': {'columns': ['X', 'Y']}},
        }
        r2 = normalize_visual(v2)
        assert r2['visualSpec']['table']['rows'] == []

    def test_null_visual_spec_does_not_crash(self):
        """visualSpec: None is safely normalized without raising TypeError."""
        visual = {'kind': 'diagram', 'visualSpec': None}
        result = normalize_visual(visual)
        assert isinstance(result['visualSpec'], dict)
        assert 'diagram' in result['visualSpec']
        assert result['visualSpec']['diagram']['nodes'] == []
        assert result['visualSpec']['diagram']['edges'] == []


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

    def test_default_style_inheritance_and_priority(self):
        """Apply defaultStyle onto slides with priority slide.style > defaultStyle > deck.colorPalette."""
        data = {
            'deckName': 'DefaultStyle Parity Deck',
            'theme': 'dark',
            'colorPalette': {
                'primary': '#111111',
                'accent': '#AAAAAA',
                'background': '#0F172A',
            },
            'defaultStyle': {
                'colorPalette': {
                    'primary': '#222222',
                    'text': '#F8FAFC',
                },
                'typographyPt': {'h1': 40, 'bullets': 22},
                'layout': {
                    'ratio': '16:9',
                    'marginPx': 30,
                    'signatureOverlay': {
                        'enabled': False,
                        'position': 'bottom-right',
                        'heightPx': 24,
                    },
                },
            },
            'slides': [
                {'slideNumber': 1, 'title': 'Inherits All'},
                {
                    'slideNumber': 2,
                    'title': 'Partial Override',
                    'style': {
                        'colorPalette': {'primary': '#38BDF8'},
                        'layout': {
                            'visualTextRatio': '50/50',
                            'signatureOverlay': {'enabled': True},
                        },
                    },
                },
            ],
        }

        result = normalize_deck(data)

        # Slide 1 inherits defaultStyle > deck.colorPalette
        s1_style = result['slides'][0]['style']
        assert s1_style['colorPalette']['primary'] == '#222222'
        assert s1_style['colorPalette']['accent'] == '#AAAAAA'
        assert s1_style['colorPalette']['background'] == '#0F172A'
        assert s1_style['colorPalette']['text'] == '#F8FAFC'
        assert s1_style['typographyPt'] == {'h1': 40, 'bullets': 22}
        assert s1_style['layout']['marginPx'] == 30
        assert s1_style['layout']['signatureOverlay']['enabled'] is False

        # Slide 2 overrides primary & signatureOverlay.enabled without losing sibling keys
        s2_style = result['slides'][1]['style']
        assert s2_style['colorPalette']['primary'] == '#38BDF8'
        assert s2_style['colorPalette']['text'] == '#F8FAFC'
        assert s2_style['colorPalette']['accent'] == '#AAAAAA'
        assert s2_style['layout']['marginPx'] == 30
        assert s2_style['layout']['visualTextRatio'] == '50/50'
        assert s2_style['layout']['signatureOverlay'] == {
            'enabled': True,
            'position': 'bottom-right',
            'heightPx': 24,
        }

        # Deepcopy isolation: mutating slide 1 style must not affect slide 2 or input data
        s1_style['layout']['signatureOverlay']['heightPx'] = 99
        assert result['slides'][1]['style']['layout']['signatureOverlay']['heightPx'] == 24
        assert data['defaultStyle']['layout']['signatureOverlay']['heightPx'] == 24

    def test_merge_style_handles_none_inputs(self):
        """merge_style handles None inputs cleanly without mutating dicts."""
        assert merge_style(None, None) is None
        only_default = {'layout': {'marginPx': 30}}
        merged = merge_style(only_default, None)
        assert merged == {'layout': {'marginPx': 30}}
        merged['layout']['marginPx'] = 10
        assert only_default['layout']['marginPx'] == 30

    def test_preserve_stage4a_batch_wrapper_without_injecting_deck_fields(self):
        """Stage 4A batch wrappers omitting deckName/totalSlides keep them omitted."""
        batch = {
            'slides': [
                {'slideNumber': 6, 'title': 'Batch 2 Slide 6'},
                {'slideNumber': 7, 'title': 'Batch 2 Slide 7'},
            ]
        }
        result = normalize_deck(batch)
        assert 'deckName' not in result
        assert 'totalSlides' not in result
        assert [s['slideNumber'] for s in result['slides']] == [6, 7]

    def test_normalize_visual_kind_none_and_path_traversal_sanitization(self):
        """visual.kind None normalizes to 'text' and traversal kinds sanitize to 'unknown'."""
        from src.normalizer import extract_visual_specs, sanitize_kind

        assert normalize_visual({'kind': None})['kind'] == 'text'
        assert normalize_visual({'kind': '   '})['kind'] == 'text'
        assert normalize_visual({'kind': '../../../evil'})['kind'] == 'unknown'
        assert sanitize_kind('foo/bar') == 'unknown'
        assert sanitize_kind('foo\\bar') == 'unknown'
        assert sanitize_kind('Flowchart') == 'flowchart'

        specs = extract_visual_specs({
            'slides': [
                {'slideNumber': 1, 'title': 'S1', 'visual': {'kind': None}},
                {'slideNumber': 2, 'title': 'S2', 'visual': {'kind': '../../evil'}},
            ]
        })
        assert len(specs) == 1
        assert specs[0]['slideNumber'] == 2
        assert specs[0]['kind'] == 'unknown'

    def test_python_builder_slugifies_deck_name_and_preserves_negative_bullets(self, tmp_path, monkeypatch):
        """builder.py slugifies deckName against path traversal and preserves '-128' bullets."""
        from src.slides.builder import _slugify_deck_name, build_presentation

        assert _slugify_deck_name('../../etc/passwd') == 'etc-passwd'
        assert _slugify_deck_name('Điện tử số — Buổi 2') == 'dien-tu-so-buoi-2'
        assert _slugify_deck_name('///') == 'presentation'

        monkeypatch.chdir(tmp_path)
        out = build_presentation({
            'deckName': '../../escape/evil deck',
            'slides': [
                {
                    'slideNumber': 1,
                    'title': 'Signed Range',
                    'type': 'concept',
                    'bulletsOnSlide': [
                        '-128 đến +127 là dải 8 bit bù 2',
                        '- Sub bullet item',
                    ],
                }
            ],
        })
        assert out.resolve().parent == tmp_path.resolve()
        assert out.name == 'escape-evil-deck.pptx'
        assert out.is_file()

        from pptx import Presentation
        prs = Presentation(str(out))
        paras = [
            (p.text, p.level)
            for shape in prs.slides[0].shapes
            if shape.has_text_frame
            for p in shape.text_frame.paragraphs
            if p.text.strip()
        ]
        assert ('-128 đến +127 là dải 8 bit bù 2', 0) in paras
        assert ('Sub bullet item', 1) in paras

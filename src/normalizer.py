"""Normalizer - Normalize visualSpec structure for consistency."""
import re
from copy import deepcopy
from typing import Any, Dict, List, Optional

SAFE_KIND_RE = re.compile(r'^[a-z0-9_-]+$')

# Default visualSpec structures per kind
DEFAULT_SPECS = {
    'circuit': {'circuit': {'components': [], 'type': 'generic'}},
    'diagram': {'diagram': {'nodes': [], 'edges': [], 'layoutHint': 'auto'}},
    'flowchart': {'flowchart': {'nodes': [], 'edges': [], 'direction': 'TD'}},
    'process': {'process': {'steps': []}},
    'timeline': {'timeline': {'events': []}},
    'table': {'table': {'columns': [], 'rows': []}},
    'comparison': {'comparison': {'items': [], 'features': []}},
    'tree': {'tree': {'root': '', 'children': []}},
    'image': {'image': {'subject': '', 'style': 'technical illustration'}},
    'list': {'list': {'items': []}},
    'text': {},
}


def sanitize_kind(kind: Any) -> str:
    """Sanitize a visual kind string to prevent path traversal and invalid filenames.

    Only allows lowercase alphanumeric characters, underscores, and hyphens.
    """
    if not isinstance(kind, str):
        return 'unknown'
    trimmed = kind.strip().lower()
    if not trimmed or not SAFE_KIND_RE.match(trimmed):
        return 'unknown'
    return trimmed


def _merge_dicts(
    base: Dict[str, Any],
    override: Dict[str, Any],
    max_depth: int,
) -> Dict[str, Any]:
    """Recursively merge plain dicts up to max_depth nested levels using deepcopy."""
    merged = deepcopy(base)
    for key, value in override.items():
        if value is None:
            continue
        existing = merged.get(key)
        if max_depth > 0 and isinstance(existing, dict) and isinstance(value, dict):
            merged[key] = _merge_dicts(existing, value, max_depth - 1)
        else:
            merged[key] = deepcopy(value)
    return merged


def merge_style(
    default_style: Optional[Dict[str, Any]],
    slide_style: Optional[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Merge deck-level defaultStyle with per-slide style (slide overrides win).

    Merges top-level keys and up to 2 nested dict levels (e.g., colorPalette,
    typography, typographyPt, layout, layout.signatureOverlay) using deepcopy.
    """
    has_default = isinstance(default_style, dict)
    has_slide = isinstance(slide_style, dict)
    if not has_default and not has_slide:
        return None
    if not has_default:
        return deepcopy(slide_style)
    if not has_slide:
        return deepcopy(default_style)
    return _merge_dicts(default_style, slide_style, 2)


def normalize_visual(visual: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Normalize a single visual object and sanitize its kind against path traversal.

    Ensures visualSpec has consistent structure based on kind.

    Args:
        visual: Visual dictionary from slide

    Returns:
        Normalized visual dictionary
    """
    if visual is None or not isinstance(visual, dict):
        return {'kind': 'text'}
    if not visual:
        return {'kind': 'text', 'visualSpec': {}}

    result = deepcopy(visual)
    raw_kind = result.get('kind')
    if raw_kind is None or (isinstance(raw_kind, str) and raw_kind.strip() == ''):
        kind = 'text'
    else:
        kind = sanitize_kind(raw_kind)

    raw_spec = result.get('visualSpec') or {}
    spec = raw_spec if isinstance(raw_spec, dict) else {}

    # Get deep-copied default structure for this kind so DEFAULT_SPECS is never mutated
    default = deepcopy(DEFAULT_SPECS.get(kind, {}))

    # Merge defaults with existing spec
    for key, default_value in default.items():
        if key not in spec:
            spec[key] = deepcopy(default_value)
        elif isinstance(default_value, dict) and isinstance(spec[key], dict):
            # Merge nested dicts safely with deep copies
            for subkey, subvalue in default_value.items():
                if subkey not in spec[key]:
                    spec[key][subkey] = deepcopy(subvalue)

    result['visualSpec'] = spec
    result['kind'] = kind

    return result


def normalize_slide(slide: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a single slide.

    Args:
        slide: Slide dictionary

    Returns:
        Normalized slide dictionary
    """
    result = deepcopy(slide)

    # Normalize visual if present
    if 'visual' in result and result['visual'] is not None:
        result['visual'] = normalize_visual(result['visual'])

    # Ensure required fields have defaults
    if 'bulletsOnSlide' not in result:
        result['bulletsOnSlide'] = []

    if 'speakerNotes' not in result:
        result['speakerNotes'] = ''

    if 'sources' not in result:
        result['sources'] = []

    return result


def normalize_deck(data: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize entire slide deck (handles both full deck and Stage 4A batch wrapper).

    Args:
        data: Full JSON data dictionary or Stage 4A batch wrapper

    Returns:
        Normalized data dictionary
    """
    result = deepcopy(data)
    is_batch_wrapper = (
        ('deckName' not in result or result['deckName'] is None)
        and ('totalSlides' not in result or result['totalSlides'] is None)
    )

    raw_deck_palette = result.get('colorPalette')
    deck_palette = raw_deck_palette if isinstance(raw_deck_palette, dict) else None
    raw_default_style = result.get('defaultStyle')
    default_style = raw_default_style if isinstance(raw_default_style, dict) else None
    raw_default_palette = default_style.get('colorPalette') if default_style else None
    default_style_palette = raw_default_palette if isinstance(raw_default_palette, dict) else None

    # Priority: slide.style > defaultStyle > deck.colorPalette
    base_style = merge_style(
        {'colorPalette': deepcopy(deck_palette)} if deck_palette is not None else None,
        default_style,
    )

    # Normalize each slide and apply deck-level defaultStyle
    if 'slides' in result and isinstance(result['slides'], list):
        normalized_slides = []
        for s in result['slides']:
            norm_slide = normalize_slide(s)
            if base_style is not None:
                slide_style = norm_slide.get('style')
                merged_style = merge_style(
                    base_style,
                    slide_style if isinstance(slide_style, dict) else None,
                )
                if merged_style is not None:
                    norm_slide['style'] = merged_style
            normalized_slides.append(norm_slide)
        result['slides'] = normalized_slides

    # Unify root colorPalette with defaultStyle.colorPalette > deck.colorPalette precedence
    if deck_palette is not None and default_style_palette is not None:
        result['colorPalette'] = _merge_dicts(deck_palette, default_style_palette, 1)
    elif default_style_palette is not None:
        result['colorPalette'] = deepcopy(default_style_palette)

    # Preserve Stage 4A batch-wrapper semantics (do not inject deckName/totalSlides when omitted)
    if is_batch_wrapper:
        return result

    # Ensure deckName exists for full decks
    if not isinstance(result.get('deckName'), str) or not result['deckName'].strip():
        result['deckName'] = 'Untitled'

    # Ensure totalSlides matches actual slide count
    if 'slides' in result and isinstance(result['slides'], list):
        result['totalSlides'] = len(result['slides'])

    return result


def extract_visual_specs(data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Extract all visual specs from deck for processing.

    Args:
        data: Full JSON data dictionary

    Returns:
        List of visual spec dictionaries
    """
    specs = []

    for slide in data.get('slides', []):
        visual = slide.get('visual') or {}
        if isinstance(visual, dict) and visual:
            raw_kind = visual.get('kind')
            if raw_kind is None or (isinstance(raw_kind, str) and raw_kind.strip() == ''):
                kind = 'text'
            else:
                kind = sanitize_kind(raw_kind)
            if kind != 'text':
                specs.append({
                    'slideNumber': slide['slideNumber'],
                    'kind': kind,
                    'spec': visual.get('visualSpec') or {},
                    'description': visual.get('description', ''),
                    'mode': visual.get('mode', 'conceptual'),
                })

    return specs


if __name__ == '__main__':
    # Test normalization
    sample_visual = {
        'kind': 'circuit',
        'description': 'Test circuit'
    }

    normalized = normalize_visual(sample_visual)
    print("Original:", sample_visual)
    print("Normalized:", normalized)

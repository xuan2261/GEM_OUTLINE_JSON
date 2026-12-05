"""Normalizer - Normalize visualSpec structure for consistency."""
from copy import deepcopy
from typing import Any, Dict, List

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


def normalize_visual(visual: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a single visual object.

    Ensures visualSpec has consistent structure based on kind.

    Args:
        visual: Visual dictionary from slide

    Returns:
        Normalized visual dictionary
    """
    if not visual:
        return visual

    result = deepcopy(visual)
    kind = result.get('kind', 'text')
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

    # Ensure kind is set
    if 'kind' not in result:
        result['kind'] = 'text'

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
    if 'visual' in result:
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
    """Normalize entire slide deck.

    Args:
        data: Full JSON data dictionary

    Returns:
        Normalized data dictionary
    """
    result = deepcopy(data)

    # Normalize each slide
    if 'slides' in result:
        result['slides'] = [normalize_slide(s) for s in result['slides']]

    # Ensure deckName exists
    if 'deckName' not in result:
        result['deckName'] = 'Untitled'

    # Ensure totalSlides matches
    if 'slides' in result:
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
        if isinstance(visual, dict) and visual and visual.get('kind') != 'text':
            specs.append({
                'slideNumber': slide['slideNumber'],
                'kind': visual.get('kind'),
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

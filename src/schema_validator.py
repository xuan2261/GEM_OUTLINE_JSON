"""Schema Validator - Validate JSON against slide schema."""
import json
from copy import deepcopy
from pathlib import Path
from typing import List, Tuple

try:
    from jsonschema import Draft7Validator
    HAS_JSONSCHEMA = True
except ImportError:
    HAS_JSONSCHEMA = False


SCHEMA_DIR = Path(__file__).parent / "schemas"
SCHEMA_PATH = SCHEMA_DIR / "slide-schema.json"
LEGACY_SCHEMA_PATH = SCHEMA_DIR / "slide_schema.json"


def _resolve_schema_path() -> Path:
    """Resolve canonical schema path, falling back to legacy name only if missing."""
    if SCHEMA_PATH.exists():
        return SCHEMA_PATH
    return LEGACY_SCHEMA_PATH


def load_schema() -> dict:
    """Load the slide schema from file."""
    with open(_resolve_schema_path(), 'r', encoding='utf-8') as f:
        return json.load(f)


def _is_batch_payload(data: object) -> bool:
    """Return True if payload uses batch format `{ "slides": [...] }` without deck metadata."""
    return (
        isinstance(data, dict)
        and 'slides' in data
        and 'deckName' not in data
        and 'totalSlides' not in data
    )


def validate_json(data: dict, schema: dict = None) -> List[str]:
    """Validate JSON data against schema.

    Supports both full deck format (`deckName`, `totalSlides`, `slides`)
    and batch format (`{"slides": [...]}`).

    Args:
        data: Parsed JSON dictionary
        schema: Optional schema dict (uses canonical slide-schema.json if None)

    Returns:
        List of error messages (empty if valid)
    """
    if not HAS_JSONSCHEMA:
        return ["jsonschema package not installed"]

    if schema is None:
        schema = load_schema()

    effective_schema = schema
    if (
        _is_batch_payload(data)
        and 'oneOf' not in schema
        and 'anyOf' not in schema
        and isinstance(schema.get('required'), list)
        and 'deckName' in schema['required']
    ):
        effective_schema = deepcopy(schema)
        effective_schema['required'] = ['slides']

    errors = []
    validator = Draft7Validator(effective_schema)

    for error in validator.iter_errors(data):
        path = " -> ".join(str(p) for p in error.absolute_path)
        if path:
            errors.append(f"{path}: {error.message}")
        else:
            errors.append(error.message)

    return errors


def validate_slide_count(data: dict) -> List[str]:
    """Validate that totalSlides matches actual slide count (when totalSlides is present)."""
    errors = []

    if 'totalSlides' not in data or data.get('totalSlides') is None:
        return errors

    expected = data.get('totalSlides', 0)
    actual = len(data.get('slides', []))

    if expected != actual:
        errors.append(f"totalSlides ({expected}) does not match actual count ({actual})")

    return errors


def validate_slide_numbers(data: dict) -> List[str]:
    """Validate that slide numbers are sequential.

    Full decks must start at 1; batch payloads (`{"slides": [...]}`) must be sequential
    starting from the first slide's number (>= 1).
    """
    errors = []
    slides = data.get('slides', [])
    if not slides:
        return errors

    if _is_batch_payload(data):
        first_num = slides[0].get('slideNumber') if isinstance(slides[0], dict) else None
        start = first_num if isinstance(first_num, int) and first_num >= 1 else 1
    else:
        start = 1

    for i, slide in enumerate(slides):
        expected = start + i
        num = slide.get('slideNumber') if isinstance(slide, dict) else None
        if num != expected:
            errors.append(f"Slide at index {i} has slideNumber {num}, expected {expected}")

    return errors


def validate_visual_kinds(data: dict) -> List[str]:
    """Validate that all visual kinds are recognized."""
    valid_kinds = {
        'circuit', 'diagram', 'flowchart', 'process', 'timeline',
        'table', 'comparison', 'tree', 'image', 'list', 'text'
    }
    errors = []

    for slide in data.get('slides', []):
        if not isinstance(slide, dict):
            continue
        visual = slide.get('visual') or {}
        if not isinstance(visual, dict):
            continue
        kind = visual.get('kind')

        if kind and kind not in valid_kinds:
            errors.append(
                f"Slide {slide.get('slideNumber')}: unknown visual kind '{kind}'"
            )

    return errors


SOURCE_EXEMPT_TYPES = {'title', 'session_divider'}


def validate_strict(data: dict) -> List[str]:
    """Run strict content and accessibility checks matching TypeScript validator.

    Checks:
    - Non-empty `sources` on non-opening content slides (`title` and `session_divider` exempt)
    - Non-empty `visual.altText` whenever `visual` is present
    - Non-empty `speakerNotes` on every slide
    """
    errors = []

    for slide in data.get('slides', []):
        if not isinstance(slide, dict):
            continue
        slide_num = slide.get('slideNumber', '?')

        if slide.get('type') not in SOURCE_EXEMPT_TYPES:
            sources = slide.get('sources')
            if not isinstance(sources, list) or not any(
                isinstance(src, str) and src.strip() for src in sources
            ):
                errors.append(
                    f"Slide {slide_num}: content slide requires non-empty 'sources' in strict mode"
                )

        if 'visual' in slide and slide['visual'] is not None:
            visual = slide['visual']
            alt_text = visual.get('altText') if isinstance(visual, dict) else None
            if not isinstance(alt_text, str) or not alt_text.strip():
                errors.append(
                    f"Slide {slide_num}: visual requires non-empty 'altText' in strict mode"
                )

        speaker_notes = slide.get('speakerNotes')
        if not isinstance(speaker_notes, str) or not speaker_notes.strip():
            errors.append(
                f"Slide {slide_num}: strict mode requires non-empty 'speakerNotes'"
            )

    return errors


def validate_all(data: dict, strict: bool = False) -> Tuple[bool, List[str]]:
    """Run all validations.

    Args:
        data: Parsed JSON dictionary
        strict: If True, enforce strict source and altText checks

    Returns:
        Tuple of (is_valid, list_of_errors)
    """
    all_errors = []

    # Schema validation
    all_errors.extend(validate_json(data))

    # Custom validations (only when data is a dict)
    if isinstance(data, dict):
        all_errors.extend(validate_slide_count(data))
        all_errors.extend(validate_slide_numbers(data))
        all_errors.extend(validate_visual_kinds(data))
        if strict:
            all_errors.extend(validate_strict(data))

    return len(all_errors) == 0, all_errors


if __name__ == '__main__':
    # Test with sample data
    sample = {
        "deckName": "Test",
        "totalSlides": 1,
        "slides": [
            {
                "slideNumber": 1,
                "title": "Test Slide",
                "type": "content"
            }
        ]
    }

    is_valid, errors = validate_all(sample)
    print(f"Valid: {is_valid}")
    if errors:
        print("Errors:")
        for e in errors:
            print(f"  - {e}")

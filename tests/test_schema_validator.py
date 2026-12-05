"""Tests for schema validator module."""
from src.schema_validator import (
    SCHEMA_PATH,
    load_schema,
    validate_all,
    validate_json,
    validate_slide_count,
    validate_slide_numbers,
    validate_visual_kinds,
)


class TestValidateSlideCount:
    """Test slide count validation."""

    def test_matching_count(self):
        """No errors when count matches."""
        data = {
            'totalSlides': 2,
            'slides': [{'slideNumber': 1}, {'slideNumber': 2}]
        }
        errors = validate_slide_count(data)
        assert len(errors) == 0

    def test_mismatched_count(self):
        """Error when count doesn't match."""
        data = {
            'totalSlides': 5,
            'slides': [{'slideNumber': 1}, {'slideNumber': 2}]
        }
        errors = validate_slide_count(data)
        assert len(errors) == 1
        assert '5' in errors[0] and '2' in errors[0]


class TestValidateSlideNumbers:
    """Test slide number sequence validation."""

    def test_sequential_numbers(self):
        """No errors for sequential numbers."""
        data = {
            'slides': [
                {'slideNumber': 1},
                {'slideNumber': 2},
                {'slideNumber': 3},
            ]
        }
        errors = validate_slide_numbers(data)
        assert len(errors) == 0

    def test_wrong_sequence(self):
        """Error for wrong sequence."""
        data = {
            'slides': [
                {'slideNumber': 1},
                {'slideNumber': 3},  # Should be 2
            ]
        }
        errors = validate_slide_numbers(data)
        assert len(errors) == 1


class TestValidateVisualKinds:
    """Test visual kind validation."""

    def test_valid_kinds(self):
        """No errors for valid kinds including flowchart."""
        data = {
            'slides': [
                {'slideNumber': 1, 'visual': {'kind': 'circuit'}},
                {'slideNumber': 2, 'visual': {'kind': 'diagram'}},
                {'slideNumber': 3, 'visual': {'kind': 'table'}},
                {'slideNumber': 4, 'visual': {'kind': 'flowchart'}},
            ]
        }
        errors = validate_visual_kinds(data)
        assert len(errors) == 0

    def test_invalid_kind(self):
        """Error for invalid kind."""
        data = {
            'slides': [
                {'slideNumber': 1, 'visual': {'kind': 'invalid_kind'}},
            ]
        }
        errors = validate_visual_kinds(data)
        assert len(errors) == 1
        assert 'invalid_kind' in errors[0]


class TestValidateAll:
    """Test combined validation."""

    def test_uses_canonical_slide_schema(self):
        """Validator targets canonical slide-schema.json."""
        assert SCHEMA_PATH.name == 'slide-schema.json'
        schema = load_schema()
        assert isinstance(schema, dict)
        assert 'properties' in schema

    def test_valid_deck(self):
        """Valid deck passes all validation."""
        data = {
            'deckName': 'Test',
            'totalSlides': 2,
            'slides': [
                {'slideNumber': 1, 'title': 'Slide 1', 'type': 'title'},
                {'slideNumber': 2, 'title': 'Slide 2', 'type': 'content'},
            ]
        }
        is_valid, errors = validate_all(data)
        assert is_valid is True
        assert errors == []

    def test_invalid_deck_fails(self):
        """Invalid deck fails schema validation."""
        data = {'deckName': '', 'totalSlides': 0, 'slides': []}
        is_valid, errors = validate_all(data)
        assert is_valid is False
        assert len(errors) > 0
        assert len(validate_json(data)) > 0

    def test_batch_slides_format_valid(self):
        """Batch payload `{ 'slides': [...] }` validates cleanly."""
        batch = {
            'slides': [
                {'slideNumber': 11, 'title': 'Batch Slide 11', 'type': 'content'},
                {'slideNumber': 12, 'title': 'Batch Slide 12', 'type': 'summary'},
            ]
        }
        is_valid, errors = validate_all(batch)
        assert is_valid is True
        assert errors == []

    def test_strict_mode_requires_sources_and_alt_text(self):
        """Strict mode flags missing sources, visual.altText, and speakerNotes."""
        data = {
            'deckName': 'Strict Test',
            'totalSlides': 2,
            'slides': [
                {'slideNumber': 1, 'title': 'Intro', 'type': 'title'},
                {
                    'slideNumber': 2,
                    'title': 'Body',
                    'type': 'content',
                    'visual': {'kind': 'diagram', 'description': 'Architecture'},
                },
            ],
        }
        is_valid_normal, _ = validate_all(data, strict=False)
        assert is_valid_normal is True

        is_valid_strict, strict_errors = validate_all(data, strict=True)
        assert is_valid_strict is False
        assert any('sources' in err for err in strict_errors)
        assert any('altText' in err for err in strict_errors)
        assert any('speakerNotes' in err for err in strict_errors)

        # Adding non-empty sources, altText, and speakerNotes passes strict validation
        data['slides'][0]['speakerNotes'] = 'Welcome to the lecture.'
        data['slides'][1]['sources'] = ['Textbook p. 12']
        data['slides'][1]['visual']['altText'] = 'System architecture block diagram'
        data['slides'][1]['speakerNotes'] = 'Walk through each subsystem block.'
        is_valid_strict_ok, strict_errors_ok = validate_all(data, strict=True)
        assert is_valid_strict_ok is True
        assert strict_errors_ok == []

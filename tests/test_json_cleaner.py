"""Tests for JSON cleaner module."""
import pytest

from src.json_cleaner import clean_and_parse, clean_citations, clean_json


class TestCleanCitations:
    """Test citation marker removal."""

    def test_remove_cite_start(self):
        """Remove [cite_start] markers."""
        text = 'Hello [cite_start]world'
        assert clean_citations(text) == 'Hello world'

    def test_remove_cite_end(self):
        """Remove [cite_end] markers."""
        text = 'Hello[cite_end] world'
        assert clean_citations(text) == 'Hello world'

    def test_remove_cite_number(self):
        """Remove [cite: X] markers."""
        text = 'Reference [cite: 1] here'
        assert clean_citations(text) == 'Reference  here'

    def test_remove_cite_number_no_space(self):
        """Remove [cite:X] without space."""
        text = 'Reference [cite:42] here'
        assert clean_citations(text) == 'Reference  here'

    def test_multiple_markers(self):
        """Remove multiple citation markers."""
        text = '[cite_start]Text[cite_end] with [cite: 1] citations'
        result = clean_citations(text)
        assert '[cite' not in result

    def test_no_markers(self):
        """Handle text without markers."""
        text = 'Normal text without markers'
        assert clean_citations(text) == text


class TestCleanJson:
    """Test full JSON cleaning."""

    def test_clean_json_string(self):
        """Clean JSON string with citations."""
        json_str = '{"title": "[cite_start]Test[cite_end]"}'
        result = clean_json(json_str)
        assert '[cite' not in result

    def test_preserves_json_structure(self):
        """Preserve valid JSON structure."""
        json_str = '{"key": "value", "num": 123}'
        result = clean_json(json_str)
        assert result == json_str

    def test_preserves_spaces_and_comma_brace_inside_strings(self):
        """Do not corrupt consecutive spaces or ', }' inside JSON string literals."""
        json_str = '{"spaced": "a    b", "literal": ", }", "arr": ", ]"}'
        parsed = clean_and_parse(json_str)
        assert parsed == {"spaced": "a    b", "literal": ", }", "arr": ", ]"}

    def test_cleans_trailing_commas_outside_strings_only(self):
        """Strip trailing commas outside strings while keeping ', }' and spaces inside strings."""
        raw = '\ufeff```json\n{"spaced": "a    b", "literal": ", }", "list": [1, 2,],}\n```'
        parsed = clean_and_parse(raw)
        assert parsed == {"spaced": "a    b", "literal": ", }", "list": [1, 2]}


class TestCleanAndParse:
    """Test cleaning and parsing together."""

    def test_parse_clean_json(self):
        """Parse clean JSON."""
        json_str = '{"title": "Test"}'
        result = clean_and_parse(json_str)
        assert result == {"title": "Test"}

    def test_parse_with_citations(self):
        """Parse JSON with citations."""
        json_str = '{"title": "[cite_start]Test[cite_end]"}'
        result = clean_and_parse(json_str)
        assert result == {"title": "Test"}

    def test_invalid_json_raises(self):
        """Raise error for invalid JSON."""
        with pytest.raises(Exception):
            clean_and_parse('not valid json')

"""JSON Cleaner - Remove citation markers and clean JSON content."""
import json
import re


def clean_citations(json_str: str) -> str:
    """Remove citation markers from JSON string.

    Patterns removed:
    - [cite_start]
    - [cite_end]
    - [cite: X] where X is a number
    - [cite:X] without space
    """
    patterns = [
        r'\[cite_start\]',
        r'\[cite_end\]',
        r'\[cite:\s*\d+\]',
    ]

    result = json_str
    for pattern in patterns:
        result = re.sub(pattern, '', result)

    return result


def strip_bom_and_fences(json_str: str) -> str:
    """Strip UTF-8 BOM and surrounding markdown code fences without touching string values."""
    result = json_str.lstrip('\ufeff')
    stripped = result.strip()
    fence_match = re.match(
        r'^```(?:json)?\s*\r?\n(.*?)\r?\n?```\s*$',
        stripped,
        flags=re.DOTALL | re.IGNORECASE,
    )
    if fence_match:
        return fence_match.group(1)
    return result


def remove_trailing_commas(json_str: str) -> str:
    """Remove trailing commas before '}' or ']' only outside JSON string literals."""
    out = []
    in_string = False
    escaped = False
    length = len(json_str)
    i = 0

    while i < length:
        ch = json_str[i]
        if in_string:
            out.append(ch)
            if escaped:
                escaped = False
            elif ch == '\\':
                escaped = True
            elif ch == '"':
                in_string = False
            i += 1
            continue

        if ch == '"':
            in_string = True
            out.append(ch)
            i += 1
            continue

        if ch == ',':
            j = i + 1
            while j < length and json_str[j] in ' \t\r\n':
                j += 1
            if j < length and json_str[j] in '}]':
                i += 1
                continue

        out.append(ch)
        i += 1

    return ''.join(out)


def clean_json(json_str: str) -> str:
    """Full cleaning pipeline for JSON string.

    Strips BOM/markdown fences and citation markers without corrupting spaces
    or punctuation inside JSON string literals. Attempts `json.loads` first and
    only removes trailing commas outside strings when needed.

    Args:
        json_str: Raw JSON string from Gems output

    Returns:
        Cleaned JSON string ready for parsing
    """
    result = strip_bom_and_fences(json_str)
    result = clean_citations(result)

    try:
        json.loads(result)
        return result
    except json.JSONDecodeError:
        return remove_trailing_commas(result)


def clean_and_parse(json_str: str) -> dict:
    """Clean JSON string and parse to dict.

    Args:
        json_str: Raw JSON string

    Returns:
        Parsed JSON as dictionary

    Raises:
        json.JSONDecodeError: If JSON is invalid after cleaning
    """
    cleaned = clean_json(json_str)
    return json.loads(cleaned)


def clean_file(input_path: str, output_path: str = None) -> str:
    """Clean a JSON file and optionally save to new file.

    Args:
        input_path: Path to input JSON file
        output_path: Optional path for cleaned output

    Returns:
        Cleaned JSON string
    """
    with open(input_path, 'r', encoding='utf-8') as f:
        raw = f.read()

    cleaned = clean_json(raw)

    if output_path:
        with open(output_path, 'w', encoding='utf-8') as f:
            f.write(cleaned)

    return cleaned


if __name__ == '__main__':
    # Test with sample
    sample = '''{"title": "Test [cite_start]citation[cite_end] here [cite: 1]"}'''
    print(f"Before: {sample}")
    print(f"After:  {clean_json(sample)}")

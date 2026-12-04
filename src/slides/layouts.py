"""Slide Layouts - Layout mappings for different slide types."""
from typing import Dict

# Map slide types to layout indices
# Standard PowerPoint layouts:
# 0: Title Slide
# 1: Title and Content
# 2: Section Header
# 3: Two Content
# 4: Comparison
# 5: Title Only
# 6: Blank
# 7: Content with Caption
# 8: Picture with Caption

LAYOUT_MAP: Dict[str, int] = {
    # Opening slides
    'title': 0,           # Title Slide - big centered title
    'purpose': 1,         # Title and Content - purpose with bullets
    'agenda': 1,          # Title and Content - agenda items

    # Content slides
    'content': 1,         # Title and Content - main content type

    # Quiz/check slides
    'check_previous_mcq': 1,      # Multiple choice questions
    'check_previous_essay': 1,    # Essay questions

    # Summary slides
    'summary': 1,         # Title and Content - summary bullets
    'action': 1,          # Title and Content - action items

    # Special slides
    'section': 2,         # Section Header - new section divider
    'comparison': 4,      # Comparison layout
    'blank': 6,           # Blank slide
}


def get_layout_index(slide_type: str) -> int:
    """Get layout index for slide type.

    Args:
        slide_type: Type of slide (title, content, summary, etc.)

    Returns:
        Layout index (0-8 typically)
    """
    return LAYOUT_MAP.get(slide_type, 1)  # Default to Title and Content


def get_layout_name(slide_type: str) -> str:
    """Get human-readable layout name.

    Args:
        slide_type: Type of slide

    Returns:
        Layout name
    """
    layout_names = {
        0: 'Title Slide',
        1: 'Title and Content',
        2: 'Section Header',
        3: 'Two Content',
        4: 'Comparison',
        5: 'Title Only',
        6: 'Blank',
        7: 'Content with Caption',
        8: 'Picture with Caption',
    }
    idx = get_layout_index(slide_type)
    return layout_names.get(idx, 'Title and Content')


# Slide type categories
SLIDE_CATEGORIES = {
    'intro': ['title', 'purpose', 'agenda'],
    'content': ['content'],
    'quiz': ['check_previous_mcq', 'check_previous_essay'],
    'closing': ['summary', 'action'],
}


def get_slide_category(slide_type: str) -> str:
    """Get category for slide type.

    Args:
        slide_type: Type of slide

    Returns:
        Category name
    """
    for category, types in SLIDE_CATEGORIES.items():
        if slide_type in types:
            return category
    return 'content'

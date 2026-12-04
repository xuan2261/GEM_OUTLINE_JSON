# Phase 1: JSON Validation & Cleanup

## Context
- **Plan:** [plan.md](./plan.md)
- **Input:** `Bai_Giang_1/Bai_Giang_1_Full.json`

## Overview
| Field | Value |
|-------|-------|
| Date | 2026-01-11 |
| Priority | P1 |
| Status | pending |
| Effort | 4h |

## Description
Validate và cleanup JSON trước khi xử lý. Loại bỏ citation markers, normalize data.

## Requirements

1. **Remove citation markers**: `[cite_start]`, `[cite_end]`, `[cite: X]`
2. **Schema validation**: Ensure required fields exist
3. **Normalize visualSpec**: Consistent structure per kind
4. **Output**: Clean JSON ready for pipeline

## Architecture

```
Raw JSON → Citation Cleaner → Schema Validator → Normalizer → Clean JSON
```

## Related Files

```
src/
├── json_cleaner.py      # Citation removal
├── schema_validator.py  # JSON schema check
├── normalizer.py        # VisualSpec normalization
└── schemas/
    └── slide_schema.json
```

## Implementation Steps

### Step 1: Citation Cleaner (1h)
```python
# json_cleaner.py
import re

def clean_citations(json_str: str) -> str:
    patterns = [
        r'\[cite_start\]',
        r'\[cite_end\]',
        r'\[cite:\s*\d+\]'
    ]
    for p in patterns:
        json_str = re.sub(p, '', json_str)
    return json_str
```

### Step 2: Schema Definition (1h)
```json
{
  "type": "object",
  "required": ["deckName", "totalSlides", "slides"],
  "properties": {
    "slides": {
      "type": "array",
      "items": {
        "required": ["slideNumber", "title", "type"],
        "properties": {
          "visual": {
            "properties": {
              "kind": {"enum": ["circuit","diagram","process","timeline","table","comparison","tree","image","list","text"]}
            }
          }
        }
      }
    }
  }
}
```

### Step 3: Schema Validator (1h)
```python
# schema_validator.py
from jsonschema import validate, ValidationError

def validate_json(data: dict, schema: dict) -> list[str]:
    errors = []
    try:
        validate(instance=data, schema=schema)
    except ValidationError as e:
        errors.append(str(e.message))
    return errors
```

### Step 4: VisualSpec Normalizer (1h)
```python
# normalizer.py
def normalize_visual(visual: dict) -> dict:
    kind = visual.get('kind', 'text')
    spec = visual.get('visualSpec', {})

    # Ensure consistent keys per kind
    if kind == 'circuit' and 'circuit' not in spec:
        spec['circuit'] = {'components': []}
    if kind == 'table' and 'table' not in spec:
        spec['table'] = {'columns': [], 'rows': []}

    visual['visualSpec'] = spec
    return visual
```

## Todo

- [ ] Create `src/json_cleaner.py`
- [ ] Create `src/schemas/slide_schema.json`
- [ ] Create `src/schema_validator.py`
- [ ] Create `src/normalizer.py`
- [ ] Unit tests for each module
- [ ] Integration test with sample JSON

## Success Criteria

1. All `[cite_start]` markers removed
2. Schema validation passes for sample JSON
3. VisualSpec normalized for all 10 kinds
4. Output JSON parseable and complete

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Unknown citation formats | Low | Add more regex patterns |
| Missing required fields | Medium | Provide defaults |
| Large file memory | Low | Stream processing if needed |

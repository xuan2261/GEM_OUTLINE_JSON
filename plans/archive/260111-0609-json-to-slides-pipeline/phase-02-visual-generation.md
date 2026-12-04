# Phase 2: Visual Generation

## Context
- **Plan:** [plan.md](./plan.md)
- **Depends on:** Phase 1 (clean JSON)

## Overview
| Field | Value |
|-------|-------|
| Date | 2026-01-11 |
| Priority | P1 |
| Status | pending |
| Effort | 28h |

## Description
Tạo visual generators cho mỗi kind. Router điều phối theo `visual.kind` field.

## Requirements

1. **Router**: Switch by kind → generator
2. **Generators**: Mermaid (5 kinds), Schemdraw (circuit), DALL-E (image), HTML (3 kinds)
3. **Output**: SVG/PNG files + path mapping
4. **Caching**: Avoid regenerating same visuals

## Architecture

```
visualSpec → Router → Generator → SVG/PNG → Cache
                ↓
    ┌───────────┼───────────┬───────────┐
    ↓           ↓           ↓           ↓
 Mermaid    Schemdraw    DALL-E     HTML+Puppeteer
```

## Related Files

```
src/visual/
├── router.py           # Kind-based routing
├── base_generator.py   # Abstract base class
├── mermaid_gen.py      # diagram, process, timeline, tree, comparison
├── circuit_gen.py      # Schemdraw circuits
├── image_gen.py        # DALL-E 3 API
├── html_gen.py         # table, list, comparison fallback
└── cache.py            # File-based caching
```

## Implementation Steps

### Step 1: Base Generator & Router (4h)
```python
# base_generator.py
from abc import ABC, abstractmethod
from pathlib import Path

class BaseGenerator(ABC):
    @abstractmethod
    def generate(self, spec: dict, output_path: Path) -> Path:
        pass

# router.py
def route_visual(visual: dict, output_dir: Path) -> Path:
    kind = visual.get('kind', 'text')
    generators = {
        'circuit': CircuitGenerator(),
        'diagram': MermaidGenerator('flowchart'),
        'process': MermaidGenerator('flowchart'),
        'timeline': MermaidGenerator('timeline'),
        'tree': MermaidGenerator('mindmap'),
        'table': HTMLGenerator('table'),
        'comparison': HTMLGenerator('table'),
        'list': HTMLGenerator('list'),
        'image': ImageGenerator(),
    }
    gen = generators.get(kind)
    if gen:
        return gen.generate(visual['visualSpec'], output_dir)
    return None  # text kind - no visual
```

### Step 2: Mermaid Generator (4h)
```python
# mermaid_gen.py
import subprocess
from pathlib import Path

class MermaidGenerator(BaseGenerator):
    def __init__(self, diagram_type: str):
        self.diagram_type = diagram_type

    def generate(self, spec: dict, output_dir: Path) -> Path:
        mmd_content = self._to_mermaid(spec)
        mmd_file = output_dir / "temp.mmd"
        mmd_file.write_text(mmd_content)

        output = output_dir / f"{hash(mmd_content)}.svg"
        subprocess.run([
            "mmdc", "-i", str(mmd_file), "-o", str(output), "-t", "neutral"
        ], check=True)
        return output

    def _to_mermaid(self, spec: dict) -> str:
        # Convert visualSpec to Mermaid DSL
        if self.diagram_type == 'flowchart':
            steps = spec.get('process', {}).get('steps', [])
            nodes = " --> ".join([f'{chr(65+i)}[{s}]' for i, s in enumerate(steps)])
            return f"flowchart LR\n    {nodes}"
        # ... more conversions
```

### Step 3: Circuit Generator - Schemdraw (8h)
```python
# circuit_gen.py
import schemdraw
from schemdraw import elements as elm

class CircuitGenerator(BaseGenerator):
    ELEMENT_MAP = {
        'resistor': elm.Resistor,
        'capacitor': elm.Capacitor,
        'diode': elm.Diode,
        'transistor_npn': elm.BjtNpn,
        'voltage_source': elm.SourceV,
        'ground': elm.Ground,
    }

    def generate(self, spec: dict, output_dir: Path) -> Path:
        circuit_spec = spec.get('circuit', {})
        components = circuit_spec.get('components', [])

        with schemdraw.Drawing() as d:
            for comp in components:
                elem_class = self.ELEMENT_MAP.get(comp['kind'])
                if elem_class:
                    d += elem_class().label(comp.get('label', ''))

        output = output_dir / f"circuit_{hash(str(spec))}.svg"
        d.save(str(output))
        return output
```

### Step 4: DALL-E Image Generator (2h)
```python
# image_gen.py
import openai
import requests
from pathlib import Path

class ImageGenerator(BaseGenerator):
    def generate(self, spec: dict, output_dir: Path) -> Path:
        image_spec = spec.get('image', {})
        prompt = self._build_prompt(image_spec)

        response = openai.images.generate(
            model="dall-e-3",
            prompt=prompt,
            size="1024x1024",
            quality="standard"
        )

        image_url = response.data[0].url
        output = output_dir / f"image_{hash(prompt)}.png"

        # Download image
        img_data = requests.get(image_url).content
        output.write_bytes(img_data)
        return output

    def _build_prompt(self, spec: dict) -> str:
        subject = spec.get('subject', 'educational diagram')
        style = spec.get('style', 'technical illustration')
        return f"Educational {style} of {subject}, clean white background, suitable for presentation slide"
```

### Step 5: HTML Generator + Puppeteer (6h)
```python
# html_gen.py
import subprocess
from pathlib import Path

class HTMLGenerator(BaseGenerator):
    def __init__(self, html_type: str):
        self.html_type = html_type

    def generate(self, spec: dict, output_dir: Path) -> Path:
        html = self._to_html(spec)
        html_file = output_dir / "temp.html"
        html_file.write_text(html)

        output = output_dir / f"{self.html_type}_{hash(html)}.png"
        # Use Puppeteer script
        subprocess.run([
            "node", "scripts/html_to_png.js", str(html_file), str(output)
        ], check=True)
        return output

    def _to_html(self, spec: dict) -> str:
        if self.html_type == 'table':
            table_spec = spec.get('table', {})
            cols = table_spec.get('columns', [])
            rows = table_spec.get('rows', [])
            # Generate styled HTML table
            return f"""
            <html><head><style>
                table {{ border-collapse: collapse; font-family: Arial; }}
                th, td {{ border: 1px solid #ddd; padding: 12px; }}
                th {{ background: #2E5266; color: white; }}
            </style></head><body>
            <table><tr>{''.join(f'<th>{c}</th>' for c in cols)}</tr>
            {''.join('<tr>' + ''.join(f'<td>{cell}</td>' for cell in row) + '</tr>' for row in rows)}
            </table></body></html>
            """
```

### Step 6: Cache Layer (4h)
```python
# cache.py
import hashlib
import json
from pathlib import Path

class VisualCache:
    def __init__(self, cache_dir: Path):
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(exist_ok=True)

    def get_key(self, spec: dict) -> str:
        return hashlib.md5(json.dumps(spec, sort_keys=True).encode()).hexdigest()

    def get(self, spec: dict) -> Path | None:
        key = self.get_key(spec)
        for ext in ['.svg', '.png']:
            path = self.cache_dir / f"{key}{ext}"
            if path.exists():
                return path
        return None

    def put(self, spec: dict, path: Path) -> None:
        key = self.get_key(spec)
        dest = self.cache_dir / f"{key}{path.suffix}"
        path.rename(dest)
```

## Todo

- [ ] Create `src/visual/base_generator.py`
- [ ] Create `src/visual/router.py`
- [ ] Create `src/visual/mermaid_gen.py` + conversion logic
- [ ] Create `src/visual/circuit_gen.py` + element mapping
- [ ] Create `src/visual/image_gen.py` + DALL-E integration
- [ ] Create `src/visual/html_gen.py` + Puppeteer script
- [ ] Create `src/visual/cache.py`
- [ ] Unit tests for each generator
- [ ] Integration test with sample slides

## Success Criteria

1. All 10 visual kinds routed correctly
2. Mermaid generates valid SVG for diagram/process/timeline/tree
3. Schemdraw renders basic circuits (R, C, D, BJT)
4. DALL-E returns images with fallback for API errors
5. HTML tables render as PNG with styling
6. Cache prevents duplicate generation

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Complex circuits fail | High | Fallback to placeholder image |
| Mermaid syntax errors | Medium | Try/catch + error logging |
| DALL-E rate limits | Medium | Queue + retry logic |
| Puppeteer headless issues | Low | Use Docker container |

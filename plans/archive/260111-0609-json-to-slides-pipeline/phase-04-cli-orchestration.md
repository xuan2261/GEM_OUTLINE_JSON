# Phase 4: CLI & Pipeline Orchestration

## Context
- **Plan:** [plan.md](./plan.md)
- **Depends on:** Phase 1, 2, 3

## Overview
| Field | Value |
|-------|-------|
| Date | 2026-01-11 |
| Priority | P2 |
| Status | pending |
| Effort | 4h |

## Description
CLI interface để chạy pipeline. Hỗ trợ single file và batch mode. Logging và error handling.

## Requirements

1. **CLI**: `python -m json2slides input.json -o output.pptx`
2. **Batch mode**: Process directory of JSON files
3. **Logging**: Progress, errors, summary
4. **Config**: API keys, output settings

## Architecture

```
CLI → Config Loader → Pipeline Orchestrator → Phase 1→2→3 → Output
                              ↓
                        Progress Logger
```

## Related Files

```
src/
├── __main__.py       # CLI entrypoint
├── cli.py            # Argument parsing
├── pipeline.py       # Orchestration
├── config.py         # Configuration
└── logger.py         # Logging setup
config/
└── default.yaml      # Default settings
```

## Implementation Steps

### Step 1: CLI Interface (1h)
```python
# cli.py
import argparse
from pathlib import Path

def parse_args():
    parser = argparse.ArgumentParser(
        prog='json2slides',
        description='Convert JSON to PowerPoint slides'
    )
    parser.add_argument('input', type=Path, help='Input JSON file or directory')
    parser.add_argument('-o', '--output', type=Path, help='Output .pptx file')
    parser.add_argument('-c', '--config', type=Path, help='Config file')
    parser.add_argument('--batch', action='store_true', help='Batch mode')
    parser.add_argument('--skip-visuals', action='store_true', help='Skip visual generation')
    parser.add_argument('-v', '--verbose', action='store_true')
    return parser.parse_args()

# __main__.py
from .cli import parse_args
from .pipeline import Pipeline

def main():
    args = parse_args()
    pipeline = Pipeline(config_path=args.config)

    if args.batch:
        pipeline.run_batch(args.input, args.output)
    else:
        pipeline.run(args.input, args.output)

if __name__ == '__main__':
    main()
```

### Step 2: Pipeline Orchestrator (1.5h)
```python
# pipeline.py
from pathlib import Path
from .json_cleaner import clean_json
from .schema_validator import validate_json
from .visual.router import route_visual
from .slides.builder import SlideBuilder
from .logger import get_logger

class Pipeline:
    def __init__(self, config_path: Path = None):
        self.config = self._load_config(config_path)
        self.logger = get_logger()

    def run(self, input_path: Path, output_path: Path = None) -> Path:
        self.logger.info(f"Processing {input_path}")

        # Phase 1: Validate & Clean
        self.logger.info("Phase 1: JSON Validation")
        raw_json = input_path.read_text(encoding='utf-8')
        clean = clean_json(raw_json)
        data = json.loads(clean)
        errors = validate_json(data)
        if errors:
            self.logger.error(f"Validation errors: {errors}")
            raise ValueError(errors)

        # Phase 2: Generate Visuals
        self.logger.info("Phase 2: Visual Generation")
        visual_dir = input_path.parent / "visuals"
        visual_dir.mkdir(exist_ok=True)
        visual_map = {}

        for slide in data['slides']:
            if 'visual' in slide and slide['visual'].get('kind') != 'text':
                try:
                    path = route_visual(slide['visual'], visual_dir)
                    if path:
                        visual_map[slide['slideNumber']] = path
                        self.logger.debug(f"Generated visual for slide {slide['slideNumber']}")
                except Exception as e:
                    self.logger.warning(f"Visual failed for slide {slide['slideNumber']}: {e}")

        # Phase 3: Render Slides
        self.logger.info("Phase 3: Slide Rendering")
        builder = SlideBuilder()
        prs = builder.build(data, visual_map)

        if not output_path:
            output_path = input_path.with_suffix('.pptx')
        builder.save(output_path)

        self.logger.info(f"Output saved: {output_path}")
        return output_path

    def run_batch(self, input_dir: Path, output_dir: Path):
        json_files = list(input_dir.glob("*.json"))
        self.logger.info(f"Batch mode: {len(json_files)} files")

        output_dir.mkdir(exist_ok=True)
        results = []

        for json_file in json_files:
            try:
                output = output_dir / json_file.with_suffix('.pptx').name
                self.run(json_file, output)
                results.append((json_file, 'success'))
            except Exception as e:
                self.logger.error(f"Failed: {json_file}: {e}")
                results.append((json_file, f'error: {e}'))

        # Summary
        success = sum(1 for _, s in results if s == 'success')
        self.logger.info(f"Batch complete: {success}/{len(results)} successful")
```

### Step 3: Configuration (0.5h)
```yaml
# config/default.yaml
openai:
  api_key: ${OPENAI_API_KEY}
  model: dall-e-3

output:
  slide_width: 13.33  # inches (16:9)
  slide_height: 7.5
  image_quality: 85

visual:
  cache_enabled: true
  cache_dir: .cache/visuals

logging:
  level: INFO
  format: "%(asctime)s - %(levelname)s - %(message)s"
```

```python
# config.py
import yaml
import os
from pathlib import Path

def load_config(path: Path = None) -> dict:
    default = Path(__file__).parent.parent / "config" / "default.yaml"
    config = yaml.safe_load(default.read_text())

    if path and path.exists():
        override = yaml.safe_load(path.read_text())
        config.update(override)

    # Env var substitution
    if 'openai' in config:
        config['openai']['api_key'] = os.getenv('OPENAI_API_KEY', '')

    return config
```

### Step 4: Logging Setup (1h)
```python
# logger.py
import logging
import sys

def get_logger(name: str = 'json2slides') -> logging.Logger:
    logger = logging.getLogger(name)

    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(logging.Formatter(
            '%(asctime)s - %(levelname)s - %(message)s',
            datefmt='%H:%M:%S'
        ))
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)

    return logger

# Progress callback
class ProgressLogger:
    def __init__(self, total: int):
        self.total = total
        self.current = 0
        self.logger = get_logger()

    def update(self, msg: str = ''):
        self.current += 1
        pct = int(100 * self.current / self.total)
        self.logger.info(f"[{pct:3d}%] {msg}")
```

## Todo

- [ ] Create `src/__main__.py`
- [ ] Create `src/cli.py`
- [ ] Create `src/pipeline.py`
- [ ] Create `src/config.py`
- [ ] Create `src/logger.py`
- [ ] Create `config/default.yaml`
- [ ] Add `setup.py` or `pyproject.toml`
- [ ] Integration test: CLI end-to-end
- [ ] README with usage examples

## Success Criteria

1. `python -m json2slides input.json` produces .pptx
2. Batch mode processes multiple files
3. Progress logged to stdout
4. Errors logged with context
5. Config supports env vars for API keys
6. Exit code 0 on success, 1 on error

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Missing API key | High | Clear error message + docs |
| Memory with batch | Medium | Process files sequentially |
| Path issues (Windows) | Low | Use pathlib throughout |

## Usage Examples

```bash
# Single file
python -m json2slides Bai_Giang_1_Full.json -o output.pptx

# Batch mode
python -m json2slides ./lectures/ --batch -o ./output/

# With custom config
python -m json2slides input.json -c my_config.yaml

# Skip visual generation (text only)
python -m json2slides input.json --skip-visuals

# Verbose logging
python -m json2slides input.json -v
```

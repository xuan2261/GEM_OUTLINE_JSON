"""Pipeline - Main orchestration for JSON to Slides conversion."""
import json
from pathlib import Path
from typing import Any, Dict, List

from .json_cleaner import clean_json
from .logger import get_logger
from .normalizer import normalize_deck
from .schema_validator import validate_all
from .slides.builder import SlideBuilder
from .slides.styler import ThemeManager
from .visual.router import batch_route_visuals

logger = get_logger()


class Pipeline:
    """Main pipeline for JSON to Slides conversion."""

    def __init__(self, config: Dict[str, Any] = None):
        """Initialize pipeline.

        Args:
            config: Configuration dictionary
        """
        self.config = config or {}
        self.skip_visuals = self.config.get('skip_visuals', False)
        self.use_mock_images = self.config.get(
            'use_mock_images',
            self.config.get('visual', {}).get('use_mock_images', False),
        )
        self.theme = self.config.get(
            'theme',
            self.config.get('style', {}).get('theme', 'education'),
        )
        self.template_path = self.config.get('template_path')
        self.lenient = self.config.get('lenient', False)
        self.strict = self.config.get('strict', False)

    def run(self, input_path: Path, output_path: Path = None) -> Path:
        """Run pipeline on single JSON file.

        Args:
            input_path: Path to input JSON file
            output_path: Optional output path (auto-generated if None)

        Returns:
            Path to generated .pptx file

        Raises:
            ValueError: If JSON validation fails (unless lenient=True)
            Exception: If pipeline fails
        """
        input_path = Path(input_path)
        target_output = (
            Path(output_path) if output_path is not None else input_path.with_suffix('.pptx')
        )
        logger.info(f"Processing: {input_path.name}")

        # Phase 1: Load and validate JSON
        logger.info("Phase 1: JSON Validation")
        data = self._load_and_validate(input_path)

        # Phase 2: Generate visuals (place visuals/ next to output when -o is given)
        visual_map = {}
        if not self.skip_visuals:
            logger.info("Phase 2: Visual Generation")
            visual_dir = target_output.parent / "visuals"
            visual_map = self._generate_visuals(data, visual_dir)
            logger.info(f"Generated {len(visual_map)} visuals")
        else:
            logger.info("Phase 2: Skipped (--skip-visuals)")

        # Phase 3: Render slides
        logger.info("Phase 3: Slide Rendering")
        final_output = self._render_slides(data, visual_map, input_path, target_output)

        logger.info(f"Output: {final_output}")
        return final_output

    def run_batch(self, input_dir: Path, output_dir: Path = None) -> List[Dict[str, Any]]:
        """Run pipeline on all JSON files in directory.

        Args:
            input_dir: Directory containing JSON files
            output_dir: Output directory (uses input_dir if None)

        Returns:
            List of result dictionaries with 'file', 'success', 'output'/'error'
        """
        input_dir = Path(input_dir)
        output_dir = Path(output_dir) if output_dir else input_dir / "output"
        output_dir.mkdir(parents=True, exist_ok=True)

        json_files = list(input_dir.glob("*.json"))
        logger.info(f"Batch mode: {len(json_files)} files found")

        results = []
        for i, json_file in enumerate(json_files, 1):
            logger.info(f"[{i}/{len(json_files)}] {json_file.name}")

            result = {'file': str(json_file), 'success': False}

            try:
                output_path = output_dir / json_file.with_suffix('.pptx').name
                output = self.run(json_file, output_path)
                result['success'] = True
                result['output'] = str(output)

            except Exception as e:
                logger.error(f"Failed: {json_file.name}: {e}")
                result['error'] = str(e)

            results.append(result)

        return results

    def _load_and_validate(self, input_path: Path) -> Dict[str, Any]:
        """Load JSON file, clean, validate, and normalize.

        Args:
            input_path: Path to JSON file

        Returns:
            Validated and normalized data dictionary

        Raises:
            ValueError: If JSON parsing or schema validation fails (unless lenient=True)
        """
        # Read file
        raw_json = input_path.read_text(encoding='utf-8')

        # Clean citations and formatting issues safely
        cleaned = clean_json(raw_json)

        # Parse JSON
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as e:
            raise ValueError(f"Invalid JSON: {e}") from e

        # Validate schema (fail-closed by default; warn-and-continue when lenient)
        is_valid, errors = validate_all(data, strict=self.strict)
        if not is_valid:
            if self.lenient:
                logger.warning(f"Validation warnings: {len(errors)}")
                for err in errors[:5]:  # Show first 5 errors
                    logger.warning(f"  - {err}")
            else:
                error_details = "\n".join(f"  - {err}" for err in errors)
                raise ValueError(
                    f"Schema validation failed ({len(errors)} error(s)):\n{error_details}"
                )

        # Normalize structure
        data = normalize_deck(data)

        logger.debug(f"Loaded {data.get('totalSlides', 0)} slides")
        return data

    def _generate_visuals(self, data: Dict[str, Any], output_dir: Path) -> Dict[int, Path]:
        """Generate visuals for all slides.

        Args:
            data: Deck data
            output_dir: Directory for visual files

        Returns:
            Dictionary mapping slideNumber -> visual path
        """
        def progress_callback(current, total, msg):
            if current % 10 == 0 or current == total:
                logger.debug(f"  Visual {current}/{total}: {msg}")

        visual_map = batch_route_visuals(
            data,
            output_dir,
            progress_callback=progress_callback,
            use_mock_images=self.use_mock_images,
        )

        return visual_map

    def _render_slides(
        self,
        data: Dict[str, Any],
        visual_map: Dict[int, Path],
        input_path: Path,
        output_path: Path = None
    ) -> Path:
        """Render slides to PowerPoint.

        Args:
            data: Deck data
            visual_map: Visual file mapping
            input_path: Original input path (for naming)
            output_path: Output path (auto-generated if None)

        Returns:
            Path to generated .pptx file
        """
        # Get theme palette
        palette = ThemeManager.get_theme(self.theme)

        # Get template path
        template = None
        if self.template_path:
            template = Path(self.template_path)
            if not template.exists():
                logger.warning(f"Template not found: {template}")
                template = None

        # Build presentation
        builder = SlideBuilder(template_path=template, palette=palette)
        builder.build(data, visual_map)

        # Determine output path
        if output_path is None:
            output_path = input_path.with_suffix('.pptx')

        output_path = Path(output_path)
        return builder.save(output_path)


class PipelineResult:
    """Result of pipeline execution."""

    def __init__(self, success: bool, output_path: Path = None, error: str = None):
        self.success = success
        self.output_path = output_path
        self.error = error

    def __bool__(self):
        return self.success

    def __repr__(self):
        if self.success:
            return f"PipelineResult(success=True, output='{self.output_path}')"
        return f"PipelineResult(success=False, error='{self.error}')"


# Convenience function
def convert(
    input_path: str,
    output_path: str = None,
    skip_visuals: bool = False,
    theme: str = 'education',
    use_mock_images: bool = False,
    lenient: bool = False,
    strict: bool = False,
) -> Path:
    """Convert JSON to PowerPoint.

    Args:
        input_path: Path to input JSON file
        output_path: Optional output path
        skip_visuals: Skip visual generation
        theme: Presentation theme
        use_mock_images: Use mock placeholder images instead of DALL-E
        lenient: Warn instead of raising on schema validation failures
        strict: Enforce strict source and altText validation

    Returns:
        Path to generated .pptx file
    """
    config = {
        'skip_visuals': skip_visuals,
        'theme': theme,
        'use_mock_images': use_mock_images,
        'lenient': lenient,
        'strict': strict,
    }

    pipeline = Pipeline(config)
    return pipeline.run(Path(input_path), Path(output_path) if output_path else None)

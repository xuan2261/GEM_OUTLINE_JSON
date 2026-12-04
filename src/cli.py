"""CLI - Command line interface for json2slides."""
import argparse
import logging
import sys
from pathlib import Path
from typing import Optional

from .config import load_config
from .logger import get_logger, setup_logger
from .pipeline import Pipeline


def parse_args(args=None):
    """Parse command line arguments.

    Args:
        args: Optional list of arguments (for testing)

    Returns:
        Parsed arguments namespace
    """
    parser = argparse.ArgumentParser(
        prog='json2slides',
        description='Convert Universal JSON to PowerPoint presentations',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog='''
Examples:
  %(prog)s input.json                    # Convert single file
  %(prog)s input.json -o output.pptx     # Specify output
  %(prog)s ./lectures/ --batch           # Batch convert directory
  %(prog)s input.json --skip-visuals     # Text only (no images)
  %(prog)s input.json --lenient          # Warn instead of failing on schema errors
  %(prog)s input.json -v                 # Verbose output
        '''
    )

    parser.add_argument(
        'input',
        type=Path,
        help='Input JSON file or directory (for batch mode)'
    )

    parser.add_argument(
        '-o', '--output',
        type=Path,
        help='Output .pptx file or directory (for batch mode)'
    )

    parser.add_argument(
        '-c', '--config',
        type=Path,
        help='Path to config YAML file'
    )

    parser.add_argument(
        '--batch',
        action='store_true',
        help='Process all JSON files in input directory'
    )

    parser.add_argument(
        '--skip-visuals',
        action='store_true',
        help='Skip visual generation (text-only slides)'
    )

    parser.add_argument(
        '--use-mock-images',
        action='store_true',
        help='Use placeholder images instead of DALL-E API'
    )

    parser.add_argument(
        '--lenient',
        action='store_true',
        help='Warn and continue instead of failing on schema validation errors'
    )

    parser.add_argument(
        '--strict',
        action='store_true',
        help='Enforce strict schema checks (non-empty sources on content slides and visual altText)'
    )

    parser.add_argument(
        '--theme',
        type=str,
        default=None,
        choices=['education', 'corporate', 'modern', 'nature', 'dark'],
        help='Presentation theme (overrides config file)'
    )

    parser.add_argument(
        '--template',
        type=Path,
        help='Path to PowerPoint template file'
    )

    parser.add_argument(
        '-v', '--verbose',
        action='store_true',
        help='Verbose output (debug logging)'
    )

    parser.add_argument(
        '-q', '--quiet',
        action='store_true',
        help='Quiet mode (errors only)'
    )

    parser.add_argument(
        '--version',
        action='version',
        version='%(prog)s 0.1.0'
    )

    return parser.parse_args(args)


def validate_args(args) -> Optional[str]:
    """Validate parsed arguments.

    Args:
        args: Parsed arguments

    Returns:
        Error message if invalid, None if valid
    """
    # Check input exists
    if not args.input.exists():
        return f"Input not found: {args.input}"

    # Check batch mode requirements
    if args.batch:
        if not args.input.is_dir():
            return f"Batch mode requires input directory: {args.input}"
    else:
        if args.input.is_dir():
            return "Input is directory. Use --batch flag for batch mode."
        if args.input.suffix.lower() != '.json':
            return f"Input must be JSON file: {args.input}"

    # Check template if provided
    if args.template and not args.template.exists():
        return f"Template not found: {args.template}"

    return None


def main(args=None) -> int:
    """Main entry point.

    Args:
        args: Optional list of arguments

    Returns:
        Exit code (0 for success, 1 for error)
    """
    # Parse arguments
    parsed = parse_args(args)

    # Setup logging
    if parsed.quiet:
        log_level = logging.ERROR
    elif parsed.verbose:
        log_level = logging.DEBUG
    else:
        log_level = logging.INFO

    setup_logger(level=log_level)
    logger = get_logger()

    # Validate arguments
    error = validate_args(parsed)
    if error:
        logger.error(error)
        print(f"Error: {error}", file=sys.stderr)
        return 1

    # Load config
    try:
        config = load_config(parsed.config)
    except Exception as e:
        logger.error(f"Failed to load config: {e}")
        print(f"Error: Failed to load config: {e}", file=sys.stderr)
        return 1

    # Override config with explicitly passed CLI args
    if parsed.skip_visuals:
        config['skip_visuals'] = True
    if parsed.use_mock_images:
        config['use_mock_images'] = True
    if parsed.lenient:
        config['lenient'] = True
    if parsed.strict:
        config['strict'] = True
    if parsed.theme is not None:
        config['theme'] = parsed.theme

    if parsed.template:
        config['template_path'] = str(parsed.template)

    # Create pipeline
    try:
        pipeline = Pipeline(config)
    except Exception as e:
        logger.error(f"Failed to initialize pipeline: {e}")
        print(f"Error: Failed to initialize pipeline: {e}", file=sys.stderr)
        return 1

    # Run pipeline
    try:
        if parsed.batch:
            results = pipeline.run_batch(parsed.input, parsed.output)
            success_count = sum(1 for r in results if r['success'])
            logger.info(f"Batch complete: {success_count}/{len(results)} successful")

            if success_count < len(results):
                return 1
        else:
            output_path = pipeline.run(parsed.input, parsed.output)
            logger.info(f"Success: {output_path}")

        return 0

    except KeyboardInterrupt:
        logger.info("Interrupted by user")
        return 130

    except Exception as e:
        logger.error(f"Pipeline failed: {e}")
        print(f"Error: {e}", file=sys.stderr)
        if parsed.verbose:
            import traceback
            traceback.print_exc()
        return 1


if __name__ == '__main__':
    sys.exit(main())

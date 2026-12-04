"""Config - Configuration management for json2slides."""
import logging
import os
from pathlib import Path
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)

# Try importing yaml
try:
    import yaml
    HAS_YAML = True
except ImportError:
    HAS_YAML = False


# Default configuration
DEFAULT_CONFIG = {
    # OpenAI settings
    'openai': {
        'api_key': '',
        'model': 'dall-e-3',
        'size': '1024x1024',
        'quality': 'standard',
    },

    # Output settings
    'output': {
        'slide_width': 13.33,  # inches (16:9)
        'slide_height': 7.5,
        'image_quality': 85,
    },

    # Visual generation
    'visual': {
        'cache_enabled': True,
        'cache_dir': '.cache/visuals',
        'use_mock_images': False,
    },

    # Slide styling
    'style': {
        'theme': 'education',
        'font_family': 'Arial',
        'title_size': 32,
        'body_size': 18,
    },

    # Logging
    'logging': {
        'level': 'INFO',
        'format': '%(asctime)s - %(levelname)s - %(message)s',
    },

    # Pipeline behavior
    'skip_visuals': False,
    'use_mock_images': False,
    'theme': 'education',
}


def _sync_nested_options(config: Dict[str, Any], file_config: Dict[str, Any]) -> None:
    """Sync nested YAML keys (style.theme, visual.use_mock_images) to top-level keys."""
    if 'theme' not in file_config:
        style_theme = (file_config.get('style') or {}).get('theme')
        if style_theme:
            config['theme'] = style_theme

    if 'use_mock_images' not in file_config:
        visual_cfg = file_config.get('visual') or {}
        if 'use_mock_images' in visual_cfg:
            config['use_mock_images'] = bool(visual_cfg['use_mock_images'])


def load_config(config_path: Path = None) -> Dict[str, Any]:
    """Load configuration from file and environment.

    Args:
        config_path: Optional path to YAML config file

    Returns:
        Configuration dictionary
    """
    # Start with defaults
    config = _deep_copy(DEFAULT_CONFIG)

    # Load from file if provided
    if config_path:
        config_path = Path(config_path)
        if config_path.exists():
            file_config = _load_yaml(config_path)
            if file_config:
                config = _deep_merge(config, file_config)
                _sync_nested_options(config, file_config)
        else:
            logger.warning(f"Config file not found: {config_path}")

    # Try loading from default locations
    else:
        default_paths = [
            Path.cwd() / 'config.yaml',
            Path.cwd() / 'config' / 'default.yaml',
            Path.home() / '.json2slides' / 'config.yaml',
        ]

        for path in default_paths:
            if path.exists():
                file_config = _load_yaml(path)
                if file_config:
                    config = _deep_merge(config, file_config)
                    _sync_nested_options(config, file_config)
                    logger.debug(f"Loaded config from: {path}")
                    break

    # Apply environment variables
    config = _apply_env_vars(config)

    return config


def _load_yaml(path: Path) -> Optional[Dict[str, Any]]:
    """Load YAML file.

    Args:
        path: Path to YAML file

    Returns:
        Parsed dictionary or None
    """
    if not HAS_YAML:
        logger.warning("PyYAML not installed, cannot load config file")
        return None

    try:
        with open(path, 'r', encoding='utf-8') as f:
            return yaml.safe_load(f)
    except Exception as e:
        logger.error(f"Failed to load YAML: {e}")
        return None


def _deep_copy(d: Dict) -> Dict:
    """Deep copy a dictionary."""
    import copy
    return copy.deepcopy(d)


def _deep_merge(base: Dict, override: Dict) -> Dict:
    """Deep merge two dictionaries.

    Args:
        base: Base dictionary
        override: Override dictionary

    Returns:
        Merged dictionary
    """
    result = _deep_copy(base)

    for key, value in override.items():
        if key in result and isinstance(result[key], dict) and isinstance(value, dict):
            result[key] = _deep_merge(result[key], value)
        else:
            result[key] = value

    return result


def _apply_env_vars(config: Dict) -> Dict:
    """Apply environment variables to config.

    Supported env vars:
    - OPENAI_API_KEY: OpenAI API key
    - JSON2SLIDES_THEME: Default theme
    - JSON2SLIDES_CACHE_DIR: Cache directory

    Args:
        config: Configuration dictionary

    Returns:
        Updated configuration
    """
    # OpenAI API key
    api_key = os.getenv('OPENAI_API_KEY', '')
    if api_key:
        config['openai']['api_key'] = api_key

    # Theme
    theme = os.getenv('JSON2SLIDES_THEME', '')
    if theme:
        config['theme'] = theme

    # Cache directory
    cache_dir = os.getenv('JSON2SLIDES_CACHE_DIR', '')
    if cache_dir:
        config['visual']['cache_dir'] = cache_dir

    return config


def save_config(config: Dict[str, Any], path: Path) -> bool:
    """Save configuration to YAML file.

    Args:
        config: Configuration dictionary
        path: Output path

    Returns:
        True if successful
    """
    if not HAS_YAML:
        logger.error("PyYAML not installed, cannot save config")
        return False

    try:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)

        with open(path, 'w', encoding='utf-8') as f:
            yaml.dump(config, f, default_flow_style=False, allow_unicode=True)

        logger.info(f"Saved config to: {path}")
        return True

    except Exception as e:
        logger.error(f"Failed to save config: {e}")
        return False


def get_default_config() -> Dict[str, Any]:
    """Get copy of default configuration.

    Returns:
        Default configuration dictionary
    """
    return _deep_copy(DEFAULT_CONFIG)

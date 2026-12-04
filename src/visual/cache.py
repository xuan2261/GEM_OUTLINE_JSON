"""Visual Cache - Cache generated visuals to avoid regeneration."""
import hashlib
import json
import logging
import shutil
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)


class VisualCache:
    """File-based cache for generated visuals."""

    def __init__(self, cache_dir: Path):
        """Initialize cache.

        Args:
            cache_dir: Directory for cached files
        """
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.index_path = self.cache_dir / "cache_index.json"
        self._index = self._load_index()

    def _load_index(self) -> Dict[str, Any]:
        """Load cache index from disk."""
        if self.index_path.exists():
            try:
                with open(self.index_path, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except Exception as e:
                logger.warning(f"Failed to load cache index: {e}")
        return {'entries': {}, 'stats': {'hits': 0, 'misses': 0}}

    def _save_index(self) -> None:
        """Save cache index to disk."""
        try:
            with open(self.index_path, 'w', encoding='utf-8') as f:
                json.dump(self._index, f, indent=2)
        except Exception as e:
            logger.warning(f"Failed to save cache index: {e}")

    def get_key(self, spec: Dict[str, Any]) -> str:
        """Generate cache key from spec.

        Args:
            spec: Visual specification

        Returns:
            MD5 hash key
        """
        # Sort keys for consistent hashing
        normalized = json.dumps(spec, sort_keys=True, ensure_ascii=False)
        return hashlib.md5(normalized.encode()).hexdigest()

    def get(self, spec: Dict[str, Any]) -> Optional[Path]:
        """Get cached visual if exists.

        Args:
            spec: Visual specification

        Returns:
            Path to cached file, or None if not cached
        """
        key = self.get_key(spec)

        if key in self._index['entries']:
            entry = self._index['entries'][key]
            cached_path = self.cache_dir / entry['filename']

            if cached_path.exists():
                self._index['stats']['hits'] += 1
                logger.debug(f"Cache hit: {key[:8]}")
                return cached_path

            # File missing, remove stale entry
            del self._index['entries'][key]
            self._save_index()

        self._index['stats']['misses'] += 1
        return None

    def put(self, spec: Dict[str, Any], source_path: Path) -> Path:
        """Add visual to cache.

        Args:
            spec: Visual specification
            source_path: Path to generated visual file

        Returns:
            Path to cached file
        """
        key = self.get_key(spec)
        suffix = source_path.suffix

        # Create cached filename
        cached_filename = f"{key}{suffix}"
        cached_path = self.cache_dir / cached_filename

        # Copy or move file to cache
        if source_path != cached_path:
            shutil.copy2(source_path, cached_path)

        # Update index
        self._index['entries'][key] = {
            'filename': cached_filename,
            'created': datetime.now().isoformat(),
            'kind': spec.get('kind', 'unknown'),
        }
        self._save_index()

        logger.debug(f"Cached: {key[:8]}")
        return cached_path

    def contains(self, spec: Dict[str, Any]) -> bool:
        """Check if spec is in cache.

        Args:
            spec: Visual specification

        Returns:
            True if cached
        """
        key = self.get_key(spec)
        return key in self._index['entries']

    def clear(self) -> int:
        """Clear all cached files.

        Returns:
            Number of files removed
        """
        count = 0
        for entry in self._index['entries'].values():
            cached_path = self.cache_dir / entry['filename']
            if cached_path.exists():
                cached_path.unlink()
                count += 1

        self._index = {'entries': {}, 'stats': {'hits': 0, 'misses': 0}}
        self._save_index()

        logger.info(f"Cache cleared: {count} files removed")
        return count

    def get_stats(self) -> Dict[str, Any]:
        """Get cache statistics.

        Returns:
            Dictionary with cache stats
        """
        stats = self._index.get('stats', {})
        total = stats.get('hits', 0) + stats.get('misses', 0)

        return {
            'entries': len(self._index.get('entries', {})),
            'hits': stats.get('hits', 0),
            'misses': stats.get('misses', 0),
            'hit_rate': stats.get('hits', 0) / total if total > 0 else 0,
            'cache_dir': str(self.cache_dir),
        }

    def prune(self, max_age_days: int = 30) -> int:
        """Remove old cache entries.

        Args:
            max_age_days: Maximum age in days

        Returns:
            Number of entries pruned
        """
        from datetime import timedelta

        cutoff = datetime.now() - timedelta(days=max_age_days)
        pruned = 0

        entries_to_remove = []
        for key, entry in self._index['entries'].items():
            try:
                created = datetime.fromisoformat(entry['created'])
                if created < cutoff:
                    entries_to_remove.append(key)
            except (KeyError, ValueError):
                entries_to_remove.append(key)

        for key in entries_to_remove:
            entry = self._index['entries'][key]
            cached_path = self.cache_dir / entry['filename']
            if cached_path.exists():
                cached_path.unlink()
            del self._index['entries'][key]
            pruned += 1

        if pruned > 0:
            self._save_index()
            logger.info(f"Pruned {pruned} old cache entries")

        return pruned


# Global cache instance
_cache: Optional[VisualCache] = None


def get_cache(cache_dir: Path = None) -> VisualCache:
    """Get or create global cache instance.

    Args:
        cache_dir: Cache directory (uses default if None)

    Returns:
        VisualCache instance
    """
    global _cache

    if _cache is None:
        if cache_dir is None:
            cache_dir = Path.cwd() / ".cache" / "visuals"
        _cache = VisualCache(cache_dir)

    return _cache

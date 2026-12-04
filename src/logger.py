"""Logger - Logging setup for json2slides."""
import logging
import sys
from typing import Optional

# Module-level logger
_logger: Optional[logging.Logger] = None


def setup_logger(
    name: str = 'json2slides',
    level: int = logging.INFO,
    format_string: str = None
) -> logging.Logger:
    """Setup and configure logger.

    Args:
        name: Logger name
        level: Logging level
        format_string: Optional format string

    Returns:
        Configured logger
    """
    global _logger

    logger = logging.getLogger(name)
    logger.setLevel(level)

    # Remove existing handlers
    for handler in logger.handlers[:]:
        logger.removeHandler(handler)

    # Create console handler
    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(level)

    # Set format
    if format_string is None:
        if level == logging.DEBUG:
            format_string = '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        else:
            format_string = '%(asctime)s - %(levelname)s - %(message)s'

    formatter = logging.Formatter(format_string, datefmt='%H:%M:%S')
    handler.setFormatter(formatter)

    logger.addHandler(handler)

    # Prevent propagation to root logger
    logger.propagate = False

    _logger = logger
    return logger


def get_logger(name: str = 'json2slides') -> logging.Logger:
    """Get or create logger.

    Args:
        name: Logger name

    Returns:
        Logger instance
    """
    global _logger

    if _logger is None:
        _logger = setup_logger(name)

    return _logger


class ProgressLogger:
    """Log progress updates for long-running operations."""

    def __init__(self, total: int, prefix: str = '', logger: logging.Logger = None):
        """Initialize progress logger.

        Args:
            total: Total number of items
            prefix: Prefix for log messages
            logger: Logger to use (default: module logger)
        """
        self.total = total
        self.current = 0
        self.prefix = prefix
        self.logger = logger or get_logger()
        self._last_percent = -1

    def update(self, increment: int = 1, message: str = '') -> None:
        """Update progress.

        Args:
            increment: Number of items completed
            message: Optional status message
        """
        self.current += increment
        percent = int(100 * self.current / self.total) if self.total > 0 else 100

        # Only log every 10% or at completion
        if percent >= self._last_percent + 10 or self.current >= self.total:
            self._last_percent = percent
            prefix_str = f"{self.prefix}: " if self.prefix else ""
            msg = f"{prefix_str}[{percent:3d}%] {self.current}/{self.total}"
            if message:
                msg += f" - {message}"
            self.logger.info(msg)

    def set(self, current: int, message: str = '') -> None:
        """Set current progress.

        Args:
            current: Current item number
            message: Optional status message
        """
        diff = current - self.current
        if diff > 0:
            self.update(diff, message)

    def complete(self, message: str = 'Complete') -> None:
        """Mark progress as complete.

        Args:
            message: Completion message
        """
        self.current = self.total
        self._last_percent = 100
        prefix_str = f"{self.prefix}: " if self.prefix else ""
        self.logger.info(f"{prefix_str}[100%] {message}")


class LogCapture:
    """Context manager to capture log output."""

    def __init__(self, logger: logging.Logger = None, level: int = logging.DEBUG):
        """Initialize log capture.

        Args:
            logger: Logger to capture
            level: Minimum level to capture
        """
        self.logger = logger or get_logger()
        self.level = level
        self.records = []
        self._handler = None

    def __enter__(self):
        """Start capturing."""
        class CaptureHandler(logging.Handler):
            def __init__(self, records):
                super().__init__()
                self.records = records

            def emit(self, record):
                self.records.append(record)

        self._handler = CaptureHandler(self.records)
        self._handler.setLevel(self.level)
        self.logger.addHandler(self._handler)
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        """Stop capturing."""
        if self._handler:
            self.logger.removeHandler(self._handler)
        return False

    def get_messages(self) -> list:
        """Get captured messages.

        Returns:
            List of message strings
        """
        return [record.getMessage() for record in self.records]

    def has_errors(self) -> bool:
        """Check if any errors were captured.

        Returns:
            True if errors present
        """
        return any(r.levelno >= logging.ERROR for r in self.records)

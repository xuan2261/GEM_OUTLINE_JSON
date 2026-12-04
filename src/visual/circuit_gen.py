"""Circuit Generator - Generate circuit diagrams using Schemdraw."""
import hashlib
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

from .base_generator import BaseGenerator

logger = logging.getLogger(__name__)

# Try importing schemdraw
try:
    import schemdraw
    from schemdraw import elements as elm
    HAS_SCHEMDRAW = True
except ImportError:
    HAS_SCHEMDRAW = False
    logger.warning("schemdraw not installed. Install: pip install schemdraw")


class CircuitGenerator(BaseGenerator):
    """Generate circuit diagrams using Schemdraw."""

    # Map component kinds to Schemdraw elements
    ELEMENT_MAP = {
        'resistor': 'Resistor',
        'capacitor': 'Capacitor',
        'inductor': 'Inductor',
        'diode': 'Diode',
        'zener': 'Zener',
        'led': 'LED',
        'transistor_npn': 'BjtNpn',
        'transistor_pnp': 'BjtPnp',
        'mosfet_n': 'NFet',
        'mosfet_p': 'PFet',
        'voltage_source': 'SourceV',
        'current_source': 'SourceI',
        'ground': 'Ground',
        'vcc': 'Vdd',
        'switch': 'Switch',
        'opamp': 'Opamp',
        'dot': 'Dot',
        'line': 'Line',
    }

    def __init__(self):
        super().__init__(output_format='svg')

    def can_generate(self, spec: Dict[str, Any]) -> bool:
        """Check if schemdraw is available."""
        return HAS_SCHEMDRAW

    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate circuit diagram.

        Args:
            spec: Visual specification with circuit components
            output_dir: Output directory

        Returns:
            Path to generated SVG
        """
        if not HAS_SCHEMDRAW:
            logger.error("schemdraw not available")
            return None

        circuit_spec = spec.get('circuit', {})
        components = circuit_spec.get('components', [])

        if not components:
            # Try to generate simple circuit from description
            components = self._parse_description(spec.get('description', ''))

        if not components:
            logger.warning("No circuit components found in spec")
            return None

        # Create unique filename
        spec_hash = hashlib.md5(str(spec).encode()).hexdigest()[:8]
        output_path = output_dir / f"circuit_{spec_hash}.svg"

        # Skip if cached
        if output_path.exists():
            logger.debug(f"Using cached: {output_path}")
            return output_path

        output_dir.mkdir(parents=True, exist_ok=True)

        try:
            with schemdraw.Drawing() as d:
                d.config(unit=3, fontsize=12)

                for comp in components:
                    self._add_component(d, comp)

                d.save(str(output_path))

            return output_path

        except Exception as e:
            logger.error(f"Circuit generation error: {e}")
            return None

    def _add_component(self, drawing, comp: Dict[str, Any]) -> None:
        """Add a component to the drawing.

        Args:
            drawing: Schemdraw Drawing object
            comp: Component specification
        """
        kind = comp.get('kind', 'line')
        label = comp.get('label', '')
        value = comp.get('value', '')

        # Get element class name
        elem_name = self.ELEMENT_MAP.get(kind, 'Line')

        # Get element class from schemdraw.elements
        elem_class = getattr(elm, elem_name, elm.Line)

        # Create element with label
        element = elem_class()

        if label or value:
            full_label = f"{label}\n{value}" if value else label
            element = element.label(full_label)

        # Handle orientation
        orientation = comp.get('orientation', '')
        if 'down' in orientation:
            element = element.down()
        elif 'up' in orientation:
            element = element.up()
        elif 'left' in orientation:
            element = element.left()

        # Handle position
        pos = comp.get('pos', '')
        if pos == 'series':
            pass  # Default is series (right)
        elif pos == 'shunt' or pos == 'parallel':
            element = element.down()

        drawing += element

    def _parse_description(self, description: str) -> List[Dict[str, Any]]:
        """Parse circuit description to components.

        Simple heuristic parsing for common patterns.
        """
        components = []
        desc_lower = description.lower()

        # Look for common components
        if 'resistor' in desc_lower or 'r ' in desc_lower:
            components.append({'kind': 'resistor', 'label': 'R'})

        if 'capacitor' in desc_lower or 'c ' in desc_lower or 'tụ' in desc_lower:
            components.append({'kind': 'capacitor', 'label': 'C'})

        if 'diode' in desc_lower or 'd ' in desc_lower:
            components.append({'kind': 'diode', 'label': 'D'})

        if 'transistor' in desc_lower or 'bjt' in desc_lower or 'npn' in desc_lower:
            components.append({'kind': 'transistor_npn', 'label': 'T'})

        if 'ground' in desc_lower or 'gnd' in desc_lower or 'đất' in desc_lower:
            components.append({'kind': 'ground'})

        return components


class SimpleCircuitBuilder:
    """Helper class for building simple circuits programmatically."""

    def __init__(self):
        self.components = []

    def add_resistor(self, label: str = 'R', value: str = '') -> 'SimpleCircuitBuilder':
        self.components.append({'kind': 'resistor', 'label': label, 'value': value})
        return self

    def add_capacitor(self, label: str = 'C', value: str = '') -> 'SimpleCircuitBuilder':
        self.components.append({'kind': 'capacitor', 'label': label, 'value': value})
        return self

    def add_diode(self, label: str = 'D') -> 'SimpleCircuitBuilder':
        self.components.append({'kind': 'diode', 'label': label})
        return self

    def add_ground(self) -> 'SimpleCircuitBuilder':
        self.components.append({'kind': 'ground'})
        return self

    def build(self) -> Dict[str, Any]:
        return {'circuit': {'components': self.components}}


# Convenience function
def generate_circuit(spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
    """Generate a circuit diagram.

    Args:
        spec: Visual specification
        output_dir: Output directory

    Returns:
        Path to generated file
    """
    generator = CircuitGenerator()
    return generator.generate(spec, output_dir)

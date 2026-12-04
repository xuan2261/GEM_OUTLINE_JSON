"""Mermaid Generator - Generate diagrams using Mermaid.js CLI."""
import hashlib
import logging
import subprocess
from pathlib import Path
from typing import Any, Dict, Optional

from .base_generator import BaseGenerator

logger = logging.getLogger(__name__)

VALID_DIRECTIONS = {'LR', 'TD', 'TB', 'RL', 'BT'}


class MermaidGenerator(BaseGenerator):
    """Generate diagrams using Mermaid.js CLI (mmdc)."""

    def __init__(self, diagram_type: str = 'flowchart'):
        """Initialize Mermaid generator.

        Args:
            diagram_type: Type of diagram ('flowchart', 'timeline', 'mindmap')
        """
        super().__init__(output_format='svg')
        self.diagram_type = diagram_type

    @staticmethod
    def _escape_label(text: Any) -> str:
        """Sanitize label text for Mermaid node syntax."""
        return str(text).replace('"', "'").replace('\n', ' ').strip()

    def can_generate(self, spec: Dict[str, Any]) -> bool:
        """Check if we can generate this spec."""
        return self.diagram_type in ('flowchart', 'timeline', 'mindmap', 'classDiagram')

    def generate(self, spec: Dict[str, Any], output_dir: Path) -> Optional[Path]:
        """Generate Mermaid diagram.

        Args:
            spec: Visual specification
            output_dir: Output directory

        Returns:
            Path to generated SVG
        """
        mmd_content = self._to_mermaid(spec)

        if not mmd_content:
            logger.warning("Could not convert spec to Mermaid syntax")
            return None

        # Create unique filename based on content
        content_hash = hashlib.md5(mmd_content.encode()).hexdigest()[:8]
        output_path = output_dir / f"mermaid_{self.diagram_type}_{content_hash}.svg"

        # Skip if already exists (cache)
        if output_path.exists():
            logger.debug(f"Using cached: {output_path}")
            return output_path

        # Write temp .mmd file and always clean up in finally
        output_dir.mkdir(parents=True, exist_ok=True)
        mmd_file = output_dir / f"temp_{content_hash}.mmd"

        try:
            mmd_file.write_text(mmd_content, encoding='utf-8')

            # Run mmdc CLI
            result = subprocess.run(
                ['mmdc', '-i', str(mmd_file), '-o', str(output_path), '-t', 'neutral'],
                capture_output=True,
                text=True,
                timeout=30
            )

            if result.returncode != 0:
                logger.error(f"mmdc failed: {result.stderr}")
                return None

            return output_path

        except FileNotFoundError:
            logger.error("mmdc not found. Install: npm install -g @mermaid-js/mermaid-cli")
            return None

        except subprocess.TimeoutExpired:
            logger.error("mmdc timed out")
            return None

        except Exception as e:
            logger.error(f"Mermaid generation error: {e}")
            return None

        finally:
            mmd_file.unlink(missing_ok=True)

    def _to_mermaid(self, spec: Dict[str, Any]) -> Optional[str]:
        """Convert spec to Mermaid DSL.

        Args:
            spec: Visual specification

        Returns:
            Mermaid diagram string
        """
        if self.diagram_type == 'flowchart':
            return self._to_flowchart(spec)
        elif self.diagram_type == 'timeline':
            return self._to_timeline(spec)
        elif self.diagram_type == 'mindmap':
            return self._to_mindmap(spec)
        else:
            return None

    def _to_flowchart(self, spec: Dict[str, Any]) -> str:
        """Convert to flowchart diagram."""
        # Try process.steps or flowchart.steps format
        process_spec = spec.get('process') or {}
        flowchart_spec = spec.get('flowchart') or {}
        steps = process_spec.get('steps') or flowchart_spec.get('steps') or []

        if steps:
            raw_dir = str(
                process_spec.get('direction')
                or flowchart_spec.get('direction')
                or 'LR'
            ).upper()
            direction = raw_dir if raw_dir in VALID_DIRECTIONS else 'LR'

            nodes = []
            for i, step in enumerate(steps):
                node_id = f"S{i}"
                label = self._escape_label(
                    step.get('label', step) if isinstance(step, dict) else step
                )
                nodes.append(f'{node_id}["{label}"]')

            arrows = ' --> '.join(nodes)
            return f"flowchart {direction}\n    {arrows}"

        # Try flowchart.nodes or diagram.nodes format
        diagram_spec = flowchart_spec if flowchart_spec.get('nodes') else (spec.get('diagram') or {})
        nodes = diagram_spec.get('nodes', [])

        if nodes:
            raw_dir = str(
                diagram_spec.get('direction')
                or diagram_spec.get('layoutHint')
                or 'TD'
            ).upper()
            direction = raw_dir if raw_dir in VALID_DIRECTIONS else 'TD'

            lines = [f"flowchart {direction}"]
            node_ids = []
            for i, node in enumerate(nodes):
                if isinstance(node, dict):
                    node_id = node.get('id', f"S{i}")
                    label = self._escape_label(node.get('label', node_id))
                else:
                    node_id = f"S{i}"
                    label = self._escape_label(node)
                node_ids.append(node_id)
                lines.append(f'    {node_id}["{label}"]')

            edges = diagram_spec.get('edges', [])
            if edges:
                for edge in edges:
                    src = edge.get('from') or edge.get('source')
                    dst = edge.get('to') or edge.get('target')
                    if src and dst:
                        edge_label = edge.get('label')
                        if edge_label:
                            lines.append(f'    {src} -->|{self._escape_label(edge_label)}| {dst}')
                        else:
                            lines.append(f'    {src} --> {dst}')
            elif len(node_ids) > 1:
                chain = ' --> '.join(node_ids)
                lines.append(f'    {chain}')

            return '\n'.join(lines)

        # Fallback: use description
        desc = self._escape_label(spec.get('description', 'Process'))
        return f'flowchart LR\n    S0["{desc}"]'

    def _to_timeline(self, spec: Dict[str, Any]) -> str:
        """Convert to timeline diagram."""
        # Try timeline.events format
        timeline_spec = spec.get('timeline', {}) or {}
        events = timeline_spec.get('events', [])

        # Try process.steps as fallback
        if not events:
            process_spec = spec.get('process', {}) or {}
            steps = process_spec.get('steps', [])
            if steps:
                events = [{'label': s} for s in steps]

        if events:
            lines = ["timeline"]
            for event in events:
                label = event if isinstance(event, str) else event.get('label', '')
                lines.append(f'    {self._escape_label(label)}')
            return '\n'.join(lines)

        # Fallback
        desc = self._escape_label(spec.get('description', 'Timeline'))
        return f'timeline\n    {desc}'

    def _to_mindmap(self, spec: Dict[str, Any]) -> str:
        """Convert to mindmap diagram."""
        tree_spec = spec.get('tree', {}) or {}
        root = self._escape_label(tree_spec.get('root', 'Root'))
        children = tree_spec.get('children', [])

        lines = ["mindmap", f"  root(({root}))"]

        for child in children:
            if isinstance(child, str):
                lines.append(f"    {self._escape_label(child)}")
            elif isinstance(child, dict):
                label = child.get('label', child.get('id', 'Node'))
                lines.append(f"    {self._escape_label(label)}")

        if not children:
            # Fallback to description
            desc = self._escape_label(spec.get('description', ''))
            if desc:
                lines.append(f"    {desc[:30]}")

        return '\n'.join(lines)


# Convenience function
def generate_mermaid(
    diagram_type: str,
    spec: Dict[str, Any],
    output_dir: Path
) -> Optional[Path]:
    """Generate a Mermaid diagram.

    Args:
        diagram_type: Type of diagram
        spec: Visual specification
        output_dir: Output directory

    Returns:
        Path to generated file
    """
    generator = MermaidGenerator(diagram_type)
    return generator.generate(spec, output_dir)

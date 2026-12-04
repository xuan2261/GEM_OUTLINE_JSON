"""Regression tests for HTML, Mermaid, and Base/Placeholder visual generators."""
import subprocess
from pathlib import Path

import pytest

from src.visual.base_generator import PlaceholderGenerator
from src.visual.html_gen import HTMLGenerator
from src.visual.mermaid_gen import MermaidGenerator


class TestHTMLGeneratorSecurity:
    """Verify HTML XSS and local file disclosure payloads are escaped."""

    XSS_SCRIPT = '<script>alert("xss")</script>'
    XSS_IFRAME = '<iframe src="file:///etc/passwd"></iframe>'

    def test_table_escapes_headers_rows_and_title(self):
        """Escape untrusted HTML in table title, headers/columns, and rows."""
        gen = HTMLGenerator('table')
        spec = {
            'title': f'Summary {self.XSS_SCRIPT}',
            'table': {
                'columns': [f'Col {self.XSS_SCRIPT}', f'File {self.XSS_IFRAME}'],
                'rows': [
                    [self.XSS_SCRIPT, self.XSS_IFRAME],
                    ['Safe & Clean', '1 < 2 > 0'],
                ],
            },
        }
        rendered = gen._to_html(spec)

        assert '<script>' not in rendered
        assert '<iframe' not in rendered
        assert '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;' in rendered
        assert '&lt;iframe src=&quot;file:///etc/passwd&quot;&gt;&lt;/iframe&gt;' in rendered

    def test_list_escapes_items_and_title(self):
        """Escape untrusted HTML in list title and items."""
        gen = HTMLGenerator('list')
        spec = {
            'list': {
                'title': self.XSS_IFRAME,
                'items': [
                    self.XSS_SCRIPT,
                    self.XSS_IFRAME,
                    {'label': self.XSS_SCRIPT, 'description': self.XSS_IFRAME},
                ],
            }
        }
        rendered = gen._to_html(spec)

        assert '<script>' not in rendered
        assert '<iframe' not in rendered
        assert '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;' in rendered
        assert '&lt;iframe src=&quot;file:///etc/passwd&quot;&gt;&lt;/iframe&gt;' in rendered

    def test_svg_fallback_escapes_description(self, tmp_path):
        """SVG fallback escapes untrusted description text."""
        gen = HTMLGenerator('table')
        svg_path = gen._generate_svg_fallback({'description': self.XSS_SCRIPT}, tmp_path)
        assert svg_path is not None and svg_path.exists()
        content = svg_path.read_text(encoding='utf-8')
        assert '<script>' not in content
        assert '&lt;script&gt;' in content

    def test_puppeteer_script_hardening(self):
        """Verify scripts/html_to_png.js enforces Puppeteer sandboxing and blocks file:// goto."""
        script_path = Path(__file__).parent.parent / 'scripts' / 'html_to_png.js'
        source = script_path.read_text(encoding='utf-8')

        assert 'page.setContent(' in source
        assert "file://${" not in source
        assert 'page.setJavaScriptEnabled(false)' in source
        assert 'page.setRequestInterception(true)' in source
        assert 'req.abort()' in source
        assert "process.env.ALLOW_NO_SANDBOX === '1'" in source


class TestMermaidGenerator:
    """Verify Mermaid DSL generation and temp file cleanup."""

    def test_process_steps_preserve_labels_and_direction(self):
        """Generated Mermaid flowchart preserves step labels, S{i} IDs, and direction."""
        gen = MermaidGenerator('flowchart')
        spec = {
            'process': {
                'direction': 'TD',
                'steps': ['Load JSON', 'Validate Schema', 'Render PPTX'],
            }
        }
        dsl = gen._to_mermaid(spec)
        assert dsl is not None
        assert dsl.startswith('flowchart TD\n')
        assert 'S0["Load JSON"] --> S1["Validate Schema"] --> S2["Render PPTX"]' in dsl

    def test_more_than_26_steps_use_safe_node_ids(self):
        """Supports >26 steps without overflowing chr(65 + i) into punctuation."""
        gen = MermaidGenerator('flowchart')
        steps = [f'Step {i}' for i in range(30)]
        dsl = gen._to_mermaid({'flowchart': {'direction': 'LR', 'steps': steps}})
        assert dsl is not None
        assert dsl.startswith('flowchart LR\n')
        assert 'S0["Step 0"]' in dsl
        assert 'S29["Step 29"]' in dsl

    def test_temp_mmd_cleaned_up_on_mmdc_failure(self, tmp_path, monkeypatch):
        """Temporary .mmd file is always deleted even when mmdc fails or is missing."""
        def fake_run(*args, **kwargs):
            return subprocess.CompletedProcess(args[0], returncode=1, stdout='', stderr='boom')

        monkeypatch.setattr(subprocess, 'run', fake_run)
        gen = MermaidGenerator('flowchart')
        result = gen.generate({'process': {'steps': ['A', 'B']}}, tmp_path)

        assert result is None
        assert list(tmp_path.glob('*.mmd')) == []


class TestBaseAndPlaceholderGenerator:
    """Verify deterministic hashing, kind sanitization, and path traversal guards."""

    def test_deterministic_filename_and_kind_sanitization(self, tmp_path):
        """Placeholder uses deterministic MD5 hash and sanitizes malicious kind."""
        gen = PlaceholderGenerator()
        spec = {'kind': '../../etc/passwd', 'description': 'Sensitive test'}

        p1 = gen.generate(spec, tmp_path)
        p2 = gen.generate(spec, tmp_path)

        assert p1 is not None and p1.exists()
        assert p1 == p2
        assert p1.resolve().is_relative_to(tmp_path.resolve())
        assert '..' not in p1.name

    def test_get_output_path_rejects_path_traversal(self, tmp_path):
        """Direct path traversal in get_output_path raises ValueError."""
        gen = PlaceholderGenerator()
        with pytest.raises(ValueError, match='escapes'):
            gen.get_output_path(tmp_path, '../../etc/evil')

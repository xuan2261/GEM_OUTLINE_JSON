"""Regression tests for Pipeline fail-closed validation, visuals dir, mock images, and CLI."""
import json

import pytest

pytest.importorskip("pptx")

from src import cli
from src import pipeline as pipeline_mod
from src.pipeline import Pipeline


def _valid_deck() -> dict:
    return {
        "deckName": "Pipeline Test Deck",
        "totalSlides": 2,
        "slides": [
            {"slideNumber": 1, "title": "Intro", "type": "title"},
            {
                "slideNumber": 2,
                "title": "Visual Slide",
                "type": "content",
                "bulletsOnSlide": ["Point A"],
                "visual": {
                    "kind": "image",
                    "description": "Test diagram",
                    "visualSpec": {"image": {"subject": "Test diagram"}},
                },
            },
        ],
    }


def _invalid_deck() -> dict:
    # Missing deckName & mismatched totalSlides
    return {
        "totalSlides": 99,
        "slides": [
            {"slideNumber": 1, "title": "Broken Slide", "type": "content"},
        ],
    }


class TestPipelineValidationAndRouting:
    """Verify Pipeline fail-closed behavior, lenient mode, output dir isolation, and mock images."""

    def test_fails_closed_on_invalid_input(self, tmp_path):
        """Pipeline raises ValueError by default when schema validation fails."""
        bad_json = tmp_path / "invalid.json"
        bad_json.write_text(json.dumps(_invalid_deck()), encoding="utf-8")

        p = Pipeline({"skip_visuals": True})
        with pytest.raises(ValueError, match="Schema validation failed"):
            p.run(bad_json, tmp_path / "out.pptx")

    def test_lenient_mode_allows_invalid_input(self, tmp_path):
        """Pipeline succeeds with warning when lenient=True."""
        bad_json = tmp_path / "invalid.json"
        bad_json.write_text(json.dumps(_invalid_deck()), encoding="utf-8")
        out_pptx = tmp_path / "out.pptx"

        p = Pipeline({"skip_visuals": True, "lenient": True})
        result = p.run(bad_json, out_pptx)
        assert result == out_pptx
        assert out_pptx.exists()

    def test_visuals_dir_relative_to_output_dir(self, tmp_path):
        """When output_path is specified, visuals/ is created in output dir, not input dir."""
        input_dir = tmp_path / "input_zone"
        output_dir = tmp_path / "output_zone"
        input_dir.mkdir()
        output_dir.mkdir()

        in_file = input_dir / "deck.json"
        in_file.write_text(json.dumps(_valid_deck()), encoding="utf-8")
        out_file = output_dir / "deck.pptx"

        p = Pipeline({"use_mock_images": True})
        result = p.run(in_file, out_file)

        assert result == out_file
        assert out_file.exists()
        assert not (input_dir / "visuals").exists()
        assert (output_dir / "visuals").exists()
        assert any((output_dir / "visuals").glob("mock_image_*.svg"))

    def test_forwards_use_mock_images_to_router(self, tmp_path, monkeypatch):
        """Pipeline forwards use_mock_images flag into batch_route_visuals."""
        captured = {}

        def fake_batch(data, output_dir, progress_callback=None, use_mock_images=False):
            captured["use_mock_images"] = use_mock_images
            return {}

        monkeypatch.setattr(pipeline_mod, "batch_route_visuals", fake_batch)

        in_file = tmp_path / "deck.json"
        in_file.write_text(json.dumps(_valid_deck()), encoding="utf-8")

        p = Pipeline({"use_mock_images": True})
        p.run(in_file, tmp_path / "out.pptx")
        assert captured["use_mock_images"] is True


class TestCLIBehavior:
    """Verify CLI fail-closed exit code, --lenient, and --theme config precedence."""

    def test_cli_fails_closed_with_stderr_and_exit_1(self, tmp_path, capsys):
        """CLI exits with code 1 and prints errors to stderr on invalid input."""
        bad_json = tmp_path / "invalid.json"
        bad_json.write_text(json.dumps(_invalid_deck()), encoding="utf-8")

        rc = cli.main([str(bad_json), "-o", str(tmp_path / "out.pptx"), "--skip-visuals"])
        captured = capsys.readouterr()

        assert rc == 1
        assert "Schema validation failed" in captured.err

    def test_cli_lenient_allows_invalid_input(self, tmp_path):
        """CLI --lenient flag allows invalid input to complete with exit code 0."""
        bad_json = tmp_path / "invalid.json"
        bad_json.write_text(json.dumps(_invalid_deck()), encoding="utf-8")
        out_pptx = tmp_path / "out.pptx"

        rc = cli.main([str(bad_json), "-o", str(out_pptx), "--skip-visuals", "--lenient"])
        assert rc == 0
        assert out_pptx.exists()

    def test_theme_default_none_respects_yaml_config(self, tmp_path, monkeypatch):
        """--theme defaults to None so YAML config theme is preserved unless overridden."""
        parsed = cli.parse_args(["input.json"])
        assert parsed.theme is None

        cfg_file = tmp_path / "custom.yaml"
        cfg_file.write_text("style:\n  theme: corporate\n", encoding="utf-8")
        in_file = tmp_path / "deck.json"
        in_file.write_text(json.dumps(_valid_deck()), encoding="utf-8")

        seen_themes = []
        orig_init = Pipeline.__init__

        def spy_init(self, config=None):
            orig_init(self, config)
            seen_themes.append(self.theme)

        monkeypatch.setattr(Pipeline, "__init__", spy_init)

        rc1 = cli.main(
            [str(in_file), "-c", str(cfg_file), "-o", str(tmp_path / "a.pptx"), "--skip-visuals"]
        )
        rc2 = cli.main(
            [
                str(in_file),
                "-c",
                str(cfg_file),
                "-o",
                str(tmp_path / "b.pptx"),
                "--skip-visuals",
                "--theme",
                "dark",
            ]
        )

        assert rc1 == 0
        assert rc2 == 0
        assert seen_themes == ["corporate", "dark"]

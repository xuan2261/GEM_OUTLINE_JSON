"""Tests for stdlib-only `--lint-only` and all v6.2 linter gates in build_pptx_mini.py."""
from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import types
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPT_PATH = REPO_ROOT / "skills" / "lecture-slide-architect" / "scripts" / "build_pptx_mini.py"
GOLDEN_V5_JSON = REPO_ROOT / "evals" / "golden" / "ky_thuat_xung_mini.stage4a.json"
GOLDEN_V6_JSON = REPO_ROOT / "evals" / "golden" / "he_thong_so_dem_45m_v6.stage4a.json"
REAL_BAI4_JSON = Path("/home/antigravity/Bai4_Buoi1_Universal.json")

ALL_22_METRICS = (
    "slideTypes",
    "visualKinds",
    "visualSpec",
    "visualRatio",
    "checkPrevOrder",
    "sources",
    "altText",
    "safeMargin",
    "bulletCount",
    "bulletWords",
    "speakerNotes",
    "coveredKUs",
    "sessionSlideCap",
    "distinctRenderDescription",
    "noSlideMetaTalk",
    "pedagogicalRichness",
    "layoutArchetype",
    "svgSafety",
    "imageFile",
    "technicalFigure",
    "notesPace",
    "teachingMoves",
)


def _load_lint_module_without_pptx() -> types.ModuleType:
    """Verify --lint-only functions execute without importing python-pptx or PIL."""
    spec = importlib.util.spec_from_file_location("build_pptx_mini_lint_only", SCRIPT_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    prev_pptx = sys.modules.get("pptx")
    prev_pil = sys.modules.get("PIL")
    prev_dont_write = sys.dont_write_bytecode
    sys.modules["pptx"] = None  # type: ignore[assignment]
    sys.modules["PIL"] = None  # type: ignore[assignment]
    sys.dont_write_bytecode = True
    try:
        spec.loader.exec_module(mod)
    finally:
        sys.dont_write_bytecode = prev_dont_write
        if prev_pptx is None:
            sys.modules.pop("pptx", None)
        else:
            sys.modules["pptx"] = prev_pptx
        if prev_pil is None:
            sys.modules.pop("PIL", None)
        else:
            sys.modules["PIL"] = prev_pil
    return mod


def _good_notes(words: int = 75) -> str:
    base = (
        "Các em quan sát sơ đồ khối trên màn hình để nắm cơ chế truyền tín hiệu qua từng tầng mạch số "
        "khi có cạnh xung nhịp tác động trực tiếp vào ngõ vào điều khiển và giữ ổn định trạng thái đầu ra"
    )
    toks = base.split()
    out: list[str] = []
    while len(out) < words:
        out.extend(toks)
    return " ".join(out[:words])


def _make_slide(sn: int, **overrides: Any) -> dict[str, Any]:
    slide: dict[str, Any] = {
        "slideNumber": sn,
        "title": f"Slide kiến thức chuẩn số {sn}",
        "type": "concept",
        "layout": ("content-split", "visual-dominant", "cards-grid", "comparison-split")[sn % 4],
        "coveredKUs": [f"KU-{sn}"],
        "bulletsOnSlide": [
            "Trình bày nguyên lý hoạt động cơ bản của phần tử nhớ số",
            "Phân tích quan hệ giữa ngõ vào điều khiển và trạng thái ngõ ra",
            "Xác định điều kiện chuyển trạng thái an toàn theo chu kỳ xung",
        ],
        "speakerNotes": _good_notes(72),
        "sources": ["Giáo trình Kỹ thuật xung số, Chương 2"],
        "visual": {
            "kind": "list",
            "altText": "Danh sách ba bước kiểm tra đáp ứng mạch logic tuần tự",
            "description": "Ba bước tuần tự kiểm tra đầu vào, xung nhịp và giá trị Q",
            "renderDescription": "Thẻ danh sách 3 mục đánh số dọc nằm bên phải khung nội dung",
            "visualSpec": {"list": {"ordered": True, "items": ["Đọc đầu vào", "Xác nhận cạnh xung", "Ghi nhận Q"]}},
        },
    }
    slide.update(overrides)
    return slide


def _make_full_deck(slides: list[dict[str, Any]], **extra: Any) -> dict[str, Any]:
    deck: dict[str, Any] = {
        "deckName": "Bài kiểm tra Linter v6.2",
        "totalSlides": len(slides),
        "defaultStyle": {"layout": {"marginPx": 30}},
        "slides": slides,
    }
    deck.update(extra)
    return deck


def test_lint_only_cli_runs_stdlib_only_even_when_pptx_blocked(tmp_path: Path) -> None:
    """Block python-pptx and PIL via PYTHONPATH shadowing and assert --lint-only succeeds cleanly."""
    blocked = tmp_path / "blocked_pkgs"
    for pkg in ("pptx", "PIL"):
        d = blocked / pkg
        d.mkdir(parents=True)
        (d / "__init__.py").write_text(f'raise ImportError("{pkg} must not be imported in --lint-only")\n', encoding="utf-8")

    env = dict(os.environ)
    env["PYTHONPATH"] = str(blocked)
    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), "--lint-only", str(GOLDEN_V6_JSON), "--strict", "--json"],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert proc.returncode == 0, f"stdout={proc.stdout}\nstderr={proc.stderr}"
    report = json.loads(proc.stdout)
    assert report["errorCount"] == 0
    assert report["warningCount"] == 0
    assert tuple(report["metrics"].keys()) == ALL_22_METRICS


def test_lint_only_golden_decks_and_real_bai4_parity() -> None:
    """Verify PASS on both golden decks and FAIL on pre-v6.2 Bai4 deck with exact rule counts."""
    for golden, extra in ((GOLDEN_V5_JSON, []), (GOLDEN_V6_JSON, ["--strict"])):
        proc = subprocess.run(
            [sys.executable, str(SCRIPT_PATH), "--lint-only", str(golden), "--json", *extra],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode == 0, proc.stdout + proc.stderr
        data = json.loads(proc.stdout)
        assert data["errorCount"] == 0
        assert data["warningCount"] == 0

    if REAL_BAI4_JSON.is_file():
        proc_b = subprocess.run(
            [sys.executable, str(SCRIPT_PATH), "--lint-only", str(REAL_BAI4_JSON), "--json"],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc_b.returncode == 1
        data_b = json.loads(proc_b.stdout)
        assert data_b["errorCount"] > 0
        tf_slides = [w["slideNumber"] for w in data_b["warnings"] if w["rule"] == "technical-figure"]
        assert tf_slides == [1, 6, 10], f"Unexpected technical-figure slides: {tf_slides}"


def test_v62_layout_gates_invalid_variety_and_consecutive() -> None:
    mod = _load_lint_module_without_pptx()

    # layout-invalid
    slides_inv = [_make_slide(1, layout="bogus-layout")]
    rep_inv = mod.lint_deck(_make_full_deck(slides_inv))
    assert any(e["rule"] == "layout-invalid" for e in rep_inv["errors"])

    # layout-variety (<4 distinct across >=6 slides) + layout-consecutive (>2 in a row)
    slides_mono = [
        _make_slide(1, type="title", layout="hero-cover", sources=[]),
        _make_slide(2, layout="content-split"),
        _make_slide(3, layout="content-split"),
        _make_slide(4, layout="content-split"),
        _make_slide(5, layout="cards-grid"),
        _make_slide(6, layout="cards-grid"),
    ]
    rep_warn = mod.lint_deck(_make_full_deck(slides_mono), strict=False)
    warn_rules = {w["rule"] for w in rep_warn["warnings"]}
    assert "layout-variety" in warn_rules
    assert "layout-consecutive" in warn_rules

    rep_strict = mod.lint_deck(_make_full_deck(slides_mono), strict=True)
    err_rules = {e["rule"] for e in rep_strict["errors"]}
    assert "layout-variety" in err_rules
    assert "layout-consecutive" in err_rules


def test_v62_svg_gates_unsafe_and_text_size() -> None:
    mod = _load_lint_module_without_pptx()
    bad_svgs = [
        "",
        "<div>not svg</div>",
        '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert(1)</script></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)"></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><a href="https://evil.com"><text>x</text></a></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="image-set(url(#a) 1x)"/></svg>',
    ]
    for bad in bad_svgs:
        sl = _make_slide(
            1,
            visual={
                "kind": "diagram",
                "altText": "Sơ đồ kiểm tra SVG",
                "svg": bad,
            },
        )
        rep = mod.lint_deck(_make_full_deck([sl]))
        assert any(e["rule"] == "svg-unsafe" for e in rep["errors"]), f"Missed svg-unsafe for {bad!r}"

    small_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">'
        '<text x="50" y="50" font-size="9">Nhỏ</text></svg>'
    )
    rep_sm = mod.lint_deck(
        _make_full_deck(
            [_make_slide(1, visual={"kind": "diagram", "altText": "Sơ đồ chữ nhỏ", "svg": small_svg})]
        )
    )
    assert rep_sm["errorCount"] == 0
    assert any(w["rule"] == "svg-text-size" for w in rep_sm["warnings"])


def test_v62_image_file_gates_unsafe_missing_and_valid(tmp_path: Path) -> None:
    mod = _load_lint_module_without_pptx()
    assets = tmp_path / "assets"
    assets.mkdir()
    valid_png = assets / "valid.png"
    Image.new("RGB", (60, 40), (15, 118, 110)).save(valid_png, format="PNG")
    fake_png = assets / "spoofed.png"
    fake_png.write_bytes(b"NOT_A_PNG_FILE")

    for bad_path in ("", "../outside.png", "/etc/passwd.png", "https://example.com/a.png", "assets/a.gif", "assets/spoofed.png"):
        sl = _make_slide(1, visual={"kind": "image", "altText": "Ảnh không hợp lệ", "imageFile": bad_path})
        rep = mod.lint_deck(_make_full_deck([sl]), base_dir=tmp_path)
        assert any(e["rule"] == "image-file-unsafe" for e in rep["errors"]), f"Expected image-file-unsafe for {bad_path!r}"

    rep_missing = mod.lint_deck(
        _make_full_deck([_make_slide(1, visual={"kind": "image", "altText": "Ảnh thiếu", "imageFile": "assets/absent.png"})]),
        base_dir=tmp_path,
    )
    assert any(w["rule"] == "image-file-missing" for w in rep_missing["warnings"])

    rep_ok = mod.lint_deck(
        _make_full_deck([_make_slide(1, visual={"kind": "image", "altText": "Ảnh hợp lệ", "imageFile": "assets/valid.png"})]),
        base_dir=tmp_path,
    )
    assert not [d for d in rep_ok["errors"] + rep_ok["warnings"] if d["rule"].startswith("image-file")]


def test_v62_technical_figure_gate_and_exemptions() -> None:
    mod = _load_lint_module_without_pptx()
    diag_clock = _make_slide(
        1,
        type="diagram",
        visual={
            "kind": "diagram",
            "altText": "Dạng sóng xung Clock cạnh lên",
            "description": "Minh họa dạng sóng clock kích hoạt Flip-Flop",
            "renderDescription": "Trục thời gian ngang vẽ sóng vuông CLK",
            "visualSpec": {"diagram": {"nodes": [{"id": "a", "label": "CLK"}], "edges": []}},
        },
    )
    rep_warn = mod.lint_deck(_make_full_deck([diag_clock]))
    assert any(w["rule"] == "technical-figure" for w in rep_warn["warnings"])

    safe_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="600" height="300"/><text x="80" y="80" font-size="18">CLK</text></svg>'
    diag_clock_fixed = _make_slide(1, type="diagram", visual={**diag_clock["visual"], "svg": safe_svg})
    rep_ok = mod.lint_deck(_make_full_deck([diag_clock_fixed]))
    assert not any(w["rule"] == "technical-figure" for w in rep_ok["warnings"])

    exempt_fc = _make_slide(
        1,
        type="flowchart",
        visual={
            "kind": "flowchart",
            "altText": "Lưu đồ phân tích xung clock",
            "description": "Lưu đồ trình tự kiểm tra tín hiệu mạch",
            "renderDescription": "Lưu đồ 2 khối nối mũi tên từ trên xuống",
            "visualSpec": {"flowchart": {"nodes": [{"id": "1", "label": "Đọc xung"}, {"id": "2", "label": "Chốt"}], "edges": [{"from": "1", "to": "2"}]}},
        },
    )
    rep_ex = mod.lint_deck(_make_full_deck([exempt_fc]))
    assert not any(w["rule"] == "technical-figure" for w in rep_ex["warnings"])


def test_v62_notes_pace_teaching_moves_and_meta_talk_gates() -> None:
    mod = _load_lint_module_without_pptx()

    # notes-pace + notes-meta-talk + slide-meta-talk + missing worked example + missing mid checkpoint
    slides = [
        _make_slide(1, type="title", layout="hero-cover", sources=[], pacing={"suggestedMinutes": 2}),
        _make_slide(
            2,
            title="Khái niệm minh họa khái niệm cơ bản",
            pacing={"suggestedMinutes": 10},
            speakerNotes=_good_notes(70) + " Slide này trình bày nội dung theo giáo án.",
        ),
        _make_slide(3, pacing={"suggestedMinutes": 10}, bulletsOnSlide=["Tài liệu nêu rõ nguyên tắc mạch tuần tự", "Nguồn cho biết ngõ ra phụ thuộc quá khứ"]),
        _make_slide(4, pacing={"suggestedMinutes": 10}),
        _make_slide(5, pacing={"suggestedMinutes": 10}),
        _make_slide(6, type="summary", layout="cards-grid", pacing={"suggestedMinutes": 5}),
    ]
    rep = mod.lint_deck(_make_full_deck(slides), session_minutes=45)
    err_rules = {e["rule"] for e in rep["errors"]}
    warn_rules = {w["rule"] for w in rep["warnings"]}
    assert "notes-meta-talk" in err_rules
    assert "slide-meta-talk" in err_rules
    assert "notes-pace" in warn_rules  # 80w / 10m = 8 w/min < 40
    assert "teaching-checkpoint" in warn_rules
    assert "teaching-worked-example" in warn_rules

    # Satisfy checkpoint in middle third & worked example
    slides_ok = [
        _make_slide(1, type="title", layout="hero-cover", sources=[], pacing={"suggestedMinutes": 2}),
        _make_slide(2, title="Ví dụ tính toán đáp ứng mạch SR", pacing={"suggestedMinutes": 2}, speakerNotes=_good_notes(90)),
        _make_slide(3, type="quiz", layout="quiz-card", miniCheck={"question": "Q?", "answer": "A"}, pacing={"suggestedMinutes": 1}),
        _make_slide(4, pacing={"suggestedMinutes": 2}, speakerNotes=_good_notes(90)),
        _make_slide(5, pacing={"suggestedMinutes": 2}, speakerNotes=_good_notes(90)),
        _make_slide(6, type="summary", layout="cards-grid", pacing={"suggestedMinutes": 1}),
    ]
    rep_tm_ok = mod.lint_deck(_make_full_deck(slides_ok), session_minutes=45)
    warn_ok_rules = {w["rule"] for w in rep_tm_ok["warnings"]}
    assert "teaching-checkpoint" not in warn_ok_rules
    assert "teaching-worked-example" not in warn_ok_rules


def test_v62_g14_jaccard_distinct_render_description() -> None:
    mod = _load_lint_module_without_pptx()
    dup_prose = "Sơ đồ khối bộ đếm nhị phân 4 bit dùng bốn tầng Flip-Flop ghép nối tiếp"
    slide_copy = _make_slide(
        1,
        visual={
            "kind": "diagram",
            "altText": dup_prose,
            "description": dup_prose,
            "renderDescription": dup_prose,
            "svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><text x="40" y="40" font-size="18">FF</text></svg>',
        },
    )
    rep1 = mod.lint_deck(_make_full_deck([slide_copy]), strict=False)
    assert any(w["rule"] == "distinct-render-description" and "visual.description" in w["message"] and "visual.altText" in w["message"] for w in rep1["warnings"])

    # >=2 violations escalate to error even without --strict
    slide_copy_2 = _make_slide(
        2,
        visual={
            "kind": "diagram",
            "altText": dup_prose,
            "description": dup_prose,
            "svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><text x="40" y="40" font-size="18">FF</text></svg>',
        },
    )
    rep2 = mod.lint_deck(_make_full_deck([slide_copy, slide_copy_2]), strict=False)
    assert len([e for e in rep2["errors"] if e["rule"] == "distinct-render-description"]) == 2


def test_v621_lint_svg_parity_css_escapes_viewbox_use_dag_and_redos() -> None:
    import time

    mod = _load_lint_module_without_pptx()

    # 1. Quoted fragment url('#g1') and comma-separated viewBox PASS with 1/1 PASS
    good_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" aria-label="Vin -> Vout" viewBox="0, 0, 400, 200">'
        '<defs><linearGradient id="g1"><stop offset="0%" stop-color="#0F766E"/></linearGradient></defs>'
        '<rect width="380" height="180" fill="url(\'#g1\')" style=\'stroke:url("#g1")\'/>'
        '<text x="60" y="90" font-size="18">OK</text></svg>'
    )
    rep_ok = mod.lint_deck(_make_full_deck([_make_slide(1, visual={"kind": "diagram", "altText": "Sơ đồ", "svg": good_svg})]))
    assert rep_ok["errorCount"] == 0
    assert not [w for w in rep_ok["warnings"] if w["rule"].startswith("svg-")]
    assert rep_ok["metrics"]["svgSafety"]["passed"] == 1
    assert rep_ok["metrics"]["svgSafety"]["total"] == 1
    assert rep_ok["metrics"]["svgSafety"]["status"] == "PASS"

    # 2. svg-text-size warning yields 0/1 WARN (matching lint-gem-output.mjs)
    warn_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><text x="20" y="40" font-size="10">Nhỏ</text></svg>'
    rep_warn = mod.lint_deck(_make_full_deck([_make_slide(1, visual={"kind": "diagram", "altText": "Nhỏ", "svg": warn_svg})]))
    assert rep_warn["errorCount"] == 0
    assert len([w for w in rep_warn["warnings"] if w["rule"] == "svg-text-size"]) == 1
    assert rep_warn["metrics"]["svgSafety"]["passed"] == 0
    assert rep_warn["metrics"]["svgSafety"]["total"] == 1
    assert rep_warn["metrics"]["svgSafety"]["status"] == "WARN"

    # 3. Invalid viewBox values, CSS /*comment*/ @\69mport, <defs><use>, and >64 <use> FAIL with svg-unsafe
    bad_cases = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0 200"><rect width="10" height="10"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 -50"><rect width="10" height="10"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200"><rect width="10" height="10"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 NaN 200"><rect width="10" height="10"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><defs><marker id="m" viewBox="0 0 10 10"/></defs></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><style>/*comment*/ @\\69mport "https://evil.example/a.css";</style></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><use href="#x"/></defs></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><symbol id="s"><use href="#x"/></symbol></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><rect id="r" width="2" height="2"/></defs>'
        + "".join(f'<use href="#r" x="{i}"/>' for i in range(65))
        + "</svg>",
    ]
    for bad in bad_cases:
        rep_bad = mod.lint_deck(_make_full_deck([_make_slide(1, visual={"kind": "diagram", "altText": "Bad", "svg": bad})]))
        assert any(e["rule"] == "svg-unsafe" for e in rep_bad["errors"]), f"Expected svg-unsafe for: {bad[:100]}"

    # 4. 50k unclosed '<' and '<use ' lint in <50ms
    for adv in ("<" * 50_000, "<use " * 50_000):
        t0 = time.perf_counter()
        rep_adv = mod.lint_deck(_make_full_deck([_make_slide(1, visual={"kind": "diagram", "altText": "Adv", "svg": adv})]))
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        assert any(e["rule"] == "svg-unsafe" for e in rep_adv["errors"])
        assert elapsed_ms < 50.0, f"lint_deck took {elapsed_ms:.2f}ms on 50k adversarial SVG"


def test_v621_lint_corrupt_4byte_jpg_and_oversized_png(tmp_path: Path) -> None:
    import struct
    import zlib

    mod = _load_lint_module_without_pptx()
    assets = tmp_path / "assets"
    assets.mkdir()

    (assets / "corrupt4.jpg").write_bytes(b"\xff\xd8\xff\xe0")
    (assets / "short.png").write_bytes(b"\x89PNG\r\n\x1a\n1234")

    ihdr_big = struct.pack(">IIBBBBB", 9000, 100, 8, 2, 0, 0, 0)
    crc_big = zlib.crc32(b"IHDR" + ihdr_big) & 0xFFFFFFFF
    (assets / "wide9000.png").write_bytes(b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + ihdr_big + struct.pack(">I", crc_big))

    valid_jpg = assets / "ok.jpg"
    Image.new("RGB", (80, 60), (20, 80, 120)).save(valid_jpg, format="JPEG")

    for bad_img in ("assets/corrupt4.jpg", "assets/short.png", "assets/wide9000.png"):
        sl = _make_slide(1, visual={"kind": "image", "altText": "Ảnh kiểm tra", "imageFile": bad_img})
        rep = mod.lint_deck(_make_full_deck([sl]), base_dir=tmp_path)
        assert any(e["rule"] == "image-file-unsafe" for e in rep["errors"]), f"Expected image-file-unsafe for {bad_img}"

    sl_ok = _make_slide(1, visual={"kind": "image", "altText": "Ảnh JPEG hợp lệ", "imageFile": "assets/ok.jpg"})
    rep_ok = mod.lint_deck(_make_full_deck([sl_ok]), base_dir=tmp_path)
    assert not [d for d in rep_ok["errors"] + rep_ok["warnings"] if d["rule"].startswith("image-file")]


def test_v621_lint_minicheck_recursion_defbox_parity_and_depth_guard(tmp_path: Path) -> None:
    import pytest

    mod = _load_lint_module_without_pptx()

    # _has_mini_check recursive up to depth 4
    assert mod._has_mini_check({"prompt": "Xác định Q+"}) is True
    assert mod._has_mini_check({"items": [{"question": "Q1?"}]}) is True
    assert mod._has_mini_check([{"questions": ["Câu hỏi 1?"]}]) is True
    assert mod._has_mini_check({"hint": "Chỉ có gợi ý"}) is False
    too_deep: Any = {"question": "Quá sâu"}
    for _ in range(5):
        too_deep = [too_deep]
    assert mod._has_mini_check(too_deep) is False

    # Gate 16a parity: definitionBox rejects bare list, accepts str/dict; rememberBox accepts str/list/dict
    slides_bare_def_list = [
        _make_slide(1, type="title", layout="hero-cover", sources=[]),
        _make_slide(2, definitionBox=["Mảng trần không phải dict"], visual={**_make_slide(2)["visual"], "caption": "H1"}),
        _make_slide(3, definitionBox=["Mảng trần 2"], visual={**_make_slide(3)["visual"], "caption": "H2"}),
        _make_slide(4, visual={**_make_slide(4)["visual"], "caption": "H3"}),
        _make_slide(5, visual={**_make_slide(5)["visual"], "caption": "H4"}),
        _make_slide(6, type="summary", layout="cards-grid"),
    ]
    rep_bare = mod.lint_deck(_make_full_deck(slides_bare_def_list))
    assert any(w["rule"] == "pedagogical-callouts" for w in rep_bare["warnings"])

    slides_str_and_rem_list = [
        _make_slide(1, type="title", layout="hero-cover", sources=[]),
        _make_slide(2, definitionBox="Định nghĩa dạng chuỗi hợp lệ", visual={**_make_slide(2)["visual"], "caption": "H1"}),
        _make_slide(3, rememberBox=["Ghi nhớ dạng mảng hợp lệ"], visual={**_make_slide(3)["visual"], "caption": "H2"}),
        _make_slide(4, visual={**_make_slide(4)["visual"], "caption": "H3"}),
        _make_slide(5, visual={**_make_slide(5)["visual"], "caption": "H4"}),
        _make_slide(6, type="summary", layout="cards-grid"),
    ]
    rep_valid_boxes = mod.lint_deck(_make_full_deck(slides_str_and_rem_list))
    assert not any(w["rule"] == "pedagogical-callouts" for w in rep_valid_boxes["warnings"])

    # Depth > 64 rejected in lint_deck (ValueError) and CLI --lint-only (exit 2, no traceback)
    nested: Any = "x"
    for _ in range(66):
        nested = {"k": nested}
    with pytest.raises(ValueError, match="depth"):
        mod.lint_deck({"slides": [_make_slide(1, extra=nested)]})

    deep_file = tmp_path / "deep66.json"
    deep_file.write_text("[" * 70 + "]" * 70, encoding="utf-8")
    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), "--lint-only", str(deep_file)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 2
    assert "Lint failed:" in proc.stderr
    assert "Traceback" not in proc.stderr

    # Extreme depth triggering json.loads RecursionError is also caught cleanly in run_lint_cli
    extreme_file = tmp_path / "deep2000.json"
    extreme_file.write_text("[" * 2000 + "]" * 2000, encoding="utf-8")
    proc_ext = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), "--lint-only", str(extreme_file)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_ext.returncode == 2
    assert "Lint failed:" in proc_ext.stderr
    assert "Traceback" not in proc_ext.stderr


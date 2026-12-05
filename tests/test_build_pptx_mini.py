"""Pytest suite for skills/lecture-slide-architect/scripts/build_pptx_mini.py."""
from __future__ import annotations

import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPT_PATH = REPO_ROOT / "skills" / "lecture-slide-architect" / "scripts" / "build_pptx_mini.py"
GOLDEN_JSON = REPO_ROOT / "evals" / "golden" / "ky_thuat_xung_mini.stage4a.json"

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
}


def _all_text(xml_bytes: bytes) -> str:
    root = ET.fromstring(xml_bytes)
    return " ".join(t.text for t in root.findall(".//a:t", NS) if t.text)


def test_golden_v5_deck_pptx_and_zero_cdn_html(tmp_path: Path) -> None:
    out_pptx = tmp_path / "golden.pptx"
    out_html = tmp_path / "golden.html"

    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(GOLDEN_JSON), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"
    assert out_pptx.is_file() and out_pptx.stat().st_size > 10_000
    assert out_html.is_file() and out_html.stat().st_size > 3_000

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        names = set(zf.namelist())
        slide_files = sorted(n for n in names if re.fullmatch(r"ppt/slides/slide\d+\.xml", n))
        notes_files = sorted(n for n in names if re.fullmatch(r"ppt/notesSlides/notesSlide\d+\.xml", n))
        assert len(slide_files) == 6
        assert len(notes_files) == 6

        # Native editable PowerPoint tables (<a:tbl>) on slide 4 (comparison/table) & slide 5 (quiz/table)
        s4_xml = zf.read("ppt/slides/slide4.xml")
        s5_xml = zf.read("ppt/slides/slide5.xml")
        assert ET.fromstring(s4_xml).findall(".//a:tbl", NS), "Slide 4 missing native <a:tbl>"
        assert ET.fromstring(s5_xml).findall(".//a:tbl", NS), "Slide 5 missing native <a:tbl>"
        assert "Mạch vi phân RC" in _all_text(s4_xml)
        assert "Tỉ số τ / tx" in _all_text(s5_xml)

        # Bottom Nguồn: footer on non-title slides
        for idx in range(2, 7):
            assert "Nguồn:" in _all_text(zf.read(f"ppt/slides/slide{idx}.xml"))

        # Non-empty Vietnamese speaker notes + guidingQuestions + miniCheck + selfReadingNote
        all_notes = "\n".join(_all_text(zf.read(nf)) for nf in notes_files)
        assert "Kỹ thuật xung số" in all_notes
        assert "Câu hỏi gợi mở:" in all_notes
        assert "Kiểm tra nhanh:" in all_notes
        assert "Tự học:" in all_notes

    # Zero-CDN offline HTML checks
    html_text = out_html.read_text(encoding="utf-8")
    assert "<!doctype html>" in html_text.lower()
    assert "default-src 'none'" in html_text
    assert not re.search(r"<(?:script|link)\b[^>]+(?:src|href)\s*=\s*['\"]https?://", html_text, re.I)
    assert "Mạch vi phân RC" in html_text
    assert "<table class='v-tbl'>" in html_text
    assert "N:Notes F:Full B:Black R:Reveal" in html_text


def test_synthetic_v6_default_style_dark_theme_and_xss_escape(tmp_path: Path) -> None:
    v6_deck = {
        "deckName": "Bài 2: <script>alert('deck')</script> Kiến trúc Cache",
        "theme": "dark",
        "defaultStyle": {
            "colorPalette": {
                "name": "Education Dark",
                "primary": "#1E3A5F",
                "secondary": "#2E5266",
                "accent": "#4ECDC4",
                "text": "#E8E8E8",
                "background": "#121820",
            },
            "layout": {"ratio": "16:9", "marginPx": 30},
        },
        "slides": [
            {
                "slideNumber": 1,
                "title": "BÀI 2: BỘ NHỚ CACHE <script>alert(1)</script>",
                "type": "title",
                "bulletsOnSlide": ["Học phần Kiến trúc Máy tính", "Thời lượng: 1 tiết (45 phút)"],
                "speakerNotes": "Chào mừng các em đến với bài bộ nhớ Cache trong kiến trúc máy tính hiện đại.",
                "sources": ["Giáo trình Kiến trúc máy tính – Chương 4"],
            },
            {
                "slideNumber": 2,
                "title": "NGUYÊN LÝ CỤC BỘ VÀ PHÂN CẤP CACHE",
                "type": "concept",
                "coveredKUs": ["KU-01"],
                "bulletsOnSlide": [
                    "Tính cục bộ thời gian: dữ liệu vừa dùng sẽ sớm dùng lại",
                    "Tính cục bộ không gian: dữ liệu lân cận <img src=x onerror=alert(1)>",
                ],
                "definitionBox": {
                    "label": "ĐỊNH NGHĨA CHUẨN",
                    "text": "Cache là bộ nhớ đệm SRAM tốc độ cao đặt giữa CPU và RAM.",
                },
                "rememberBox": {
                    "label": "GHI NHỚ",
                    "items": ["Tỷ lệ Hit càng cao, thời gian truy cập trung bình AMAT càng giảm."],
                },
                "guidingQuestions": [
                    {"type": "prediction", "question": "Điều gì xảy ra khi tỷ lệ Cache Miss tăng gấp đôi?"}
                ],
                "commonMistakes": ["Nhầm lẫn kích thước block với số tập set trong ánh xạ tập kết hợp."],
                "visual": {
                    "kind": "diagram",
                    "altText": "Sơ đồ luồng truy xuất CPU -> Cache L1 -> RAM",
                    "visualSpec": {
                        "diagram": {
                            "nodes": [
                                {"id": "CPU", "label": "CPU Core"},
                                {"id": "L1", "label": "Cache L1 (SRAM)"},
                                {"id": "RAM", "label": "Bộ nhớ chính DRAM"},
                            ],
                            "edges": [
                                {"from": "CPU", "to": "L1", "label": "Hit ~1ns"},
                                {"from": "L1", "to": "RAM", "label": "Miss ~60ns"},
                            ],
                        }
                    },
                },
                "speakerNotes": "Quan sát sơ đồ bên phải, CPU luôn tìm dữ liệu trong Cache L1 trước khi xuống DRAM.",
                "sources": ["Giáo trình Kiến trúc máy tính – Mục 4.1 – Trang 92"],
            },
            {
                "slideNumber": 3,
                "title": "SO SÁNH ÁNH XẠ TRỰC TIẾP VÀ TẬP KẾT HỢP",
                "type": "comparison",
                "coveredKUs": ["KU-02"],
                "bulletsOnSlide": ["Ánh xạ trực tiếp đơn giản nhưng dễ xung đột dòng"],
                "visual": {
                    "kind": "comparison",
                    "altText": "Bảng so sánh ánh xạ trực tiếp và tập kết hợp 4 chiều",
                    "visualSpec": {
                        "comparison": {
                            "features": ["Độ phức tạp phần cứng", "Xung đột Conflict Miss"],
                            "items": [
                                {"name": "Trực tiếp", "features": {"Độ phức tạp phần cứng": "Thấp", "Xung đột Conflict Miss": "Cao"}},
                                {"name": "Tập kết hợp 4-way", "features": {"Độ phức tạp phần cứng": "Trung bình", "Xung đột Conflict Miss": "Thấp"}},
                            ],
                        }
                    },
                },
                "speakerNotes": "Bảng so sánh cho thấy ánh xạ tập kết hợp giảm mạnh xung đột so với ánh xạ trực tiếp.",
                "sources": ["Giáo trình Kiến trúc máy tính – Mục 4.2 – Trang 98"],
            },
            {
                "slideNumber": 4,
                "title": "QUY TRÌNH XỬ LÝ CACHE MISS VÀ KIỂM TRA NHANH",
                "type": "quiz",
                "coveredKUs": ["KU-02"],
                "bulletsOnSlide": ["A. Ghi thẳng DRAM", "B. Nạp cả block từ DRAM lên Cache"],
                "miniCheck": {
                    "question": "Khi xảy ra Read Miss, hệ thống thực hiện thao tác nào?",
                    "answer": "B — Nạp nguyên block chứa từ cần đọc lên Cache.",
                    "hint": "Nhớ nguyên lý cục bộ không gian.",
                },
                "visual": {
                    "kind": "process",
                    "altText": "Quy trình 3 bước xử lý Cache Miss",
                    "visualSpec": {
                        "process": {"steps": ["Kiểm tra Tag", "Phát hiện Miss", "Nạp Block từ DRAM"]}
                    },
                },
                "speakerNotes": "Hãy chọn phương án đúng dựa trên sơ đồ quy trình ba bước bên phải.",
                "sources": ["Giáo trình Kiến trúc máy tính – Câu hỏi ôn tập – Trang 102"],
            },
        ],
    }

    in_json = tmp_path / "v6_dark.json"
    out_pptx = tmp_path / "v6_dark.pptx"
    out_html = tmp_path / "v6_dark.html"
    in_json.write_text(json.dumps(v6_deck, ensure_ascii=False, indent=2), encoding="utf-8")

    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(in_json), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None

        # Slide 2 dark-mode safety: dark slide background (#121820) and dark callout fill (#1E293B), never light fill
        s2_xml = zf.read("ppt/slides/slide2.xml")
        s2_root = ET.fromstring(s2_xml)
        bg_fills = [el.attrib.get("val", "").upper() for el in s2_root.findall(".//p:bg//a:srgbClr", NS)]
        assert "121820" in bg_fills

        callout_fills: list[str] = []
        for sp in s2_root.findall(".//p:sp", NS):
            txt = " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
            if "ĐỊNH NGHĨA CHUẨN" in txt or "GHI NHỚ" in txt:
                fills = [el.attrib.get("val", "").upper() for el in sp.findall(".//p:spPr/a:solidFill/a:srgbClr", NS)]
                callout_fills.extend(fills)
        assert len(callout_fills) == 2
        assert all(f == "1E293B" for f in callout_fills), f"Unsafe dark callout fills: {callout_fills}"
        assert not any(f in {"FFFFFF", "EEF3F7", "FEF9E7"} for f in callout_fills)

        # Slide 3 native <a:tbl> generated from visualSpec.comparison
        s3_xml = zf.read("ppt/slides/slide3.xml")
        assert ET.fromstring(s3_xml).findall(".//a:tbl", NS), "Slide 3 comparison missing native <a:tbl>"
        assert "Tập kết hợp 4-way" in _all_text(s3_xml)

        # Notes include guidingQuestions, commonMistakes, miniCheck & answer
        n2_text = _all_text(zf.read("ppt/notesSlides/notesSlide2.xml"))
        n4_text = _all_text(zf.read("ppt/notesSlides/notesSlide4.xml"))
        assert "Câu hỏi gợi mở:" in n2_text
        assert "Lỗi thường gặp:" in n2_text
        assert "Kiểm tra nhanh:" in n4_text and "Đáp án:" in n4_text

    # Zero-CDN HTML XSS safety + dark CSS variables
    html_text = out_html.read_text(encoding="utf-8")
    assert "default-src 'none'" in html_text
    assert "--bg:#121820" in html_text
    assert "--cb:#1E293B" in html_text
    assert "<script>alert(1)</script>" not in html_text
    assert "<script>alert('deck')</script>" not in html_text
    assert "<img src=x onerror=alert(1)>" not in html_text
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_text
    assert "&lt;img src=x onerror=alert(1)&gt;" in html_text


def test_cli_theme_override_and_default_output(tmp_path: Path) -> None:
    sample = tmp_path / "mini.json"
    sample.write_text(GOLDEN_JSON.read_text(encoding="utf-8"), encoding="utf-8")

    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(sample), "--theme", "dark"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"
    default_pptx = tmp_path / "mini.pptx"
    assert default_pptx.is_file()
    with zipfile.ZipFile(default_pptx, "r") as zf:
        assert zf.testzip() is None
        s3_root = ET.fromstring(zf.read("ppt/slides/slide3.xml"))
        bg_fills = [el.attrib.get("val", "").upper() for el in s3_root.findall(".//p:bg//a:srgbClr", NS)]
        assert "121820" in bg_fills

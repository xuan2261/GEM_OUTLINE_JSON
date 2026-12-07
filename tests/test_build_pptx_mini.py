"""Pytest suite for skills/lecture-slide-architect/scripts/build_pptx_mini.py."""
from __future__ import annotations

import base64
import hashlib
import html
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import time
import types
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

import pytest
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPT_PATH = REPO_ROOT / "skills" / "lecture-slide-architect" / "scripts" / "build_pptx_mini.py"
GOLDEN_JSON = REPO_ROOT / "evals" / "golden" / "ky_thuat_xung_mini.stage4a.json"
GOLDEN_V6_JSON = REPO_ROOT / "evals" / "golden" / "he_thong_so_dem_45m_v6.stage4a.json"

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
}


def _load_builder_module() -> types.ModuleType:
    spec = importlib.util.spec_from_file_location("build_pptx_mini_mod", SCRIPT_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    prev_dont_write = sys.dont_write_bytecode
    sys.dont_write_bytecode = True
    try:
        spec.loader.exec_module(mod)
    finally:
        sys.dont_write_bytecode = prev_dont_write
    return mod


def _all_text(xml_bytes: bytes) -> str:
    root = ET.fromstring(xml_bytes)
    return " ".join(t.text for t in root.findall(".//a:t", NS) if t.text)


def _extract_csp_and_script(html_text: str) -> tuple[str, str]:
    csp_match = re.search(
        r'<meta\s+http-equiv=["\']Content-Security-Policy["\']\s+content="([^"]+)"',
        html_text,
        re.IGNORECASE,
    )
    assert csp_match, "Missing Content-Security-Policy meta tag"
    script_match = re.search(r"<script>([\s\S]*?)</script>", html_text)
    assert script_match, "Missing inline <script> block"
    return csp_match.group(1), script_match.group(1)


def _assert_strict_sha256_csp(html_text: str) -> None:
    csp, script_body = _extract_csp_and_script(html_text)
    expected_hash = base64.b64encode(hashlib.sha256(script_body.encode("utf-8")).digest()).decode("ascii")
    assert "default-src 'none'" in csp
    assert "style-src 'unsafe-inline'" in csp
    assert "img-src data:" in csp
    assert f"script-src 'sha256-{expected_hash}'" in csp
    assert "font-src 'none'" in csp
    assert "connect-src 'none'" in csp
    assert "base-uri 'none'" in csp
    assert "form-action 'none'" in csp
    script_src_match = re.search(r"script-src\s+([^;]+)", csp)
    assert script_src_match, "Missing script-src directive"
    assert "'unsafe-inline'" not in script_src_match.group(1)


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

        # Slide 2 process steps had leading "1. " — must NOT produce double numbering "1. 1."
        s2_text = _all_text(zf.read("ppt/slides/slide2.xml"))
        assert "1. 1." not in s2_text
        assert "2. 2." not in s2_text

        # Native editable PowerPoint tables (<a:tbl>) on slide 4 (comparison/table) & slide 5 (quiz/table)
        s4_xml = zf.read("ppt/slides/slide4.xml")
        s5_xml = zf.read("ppt/slides/slide5.xml")
        assert ET.fromstring(s4_xml).findall(".//a:tbl", NS), "Slide 4 missing native <a:tbl>"
        assert ET.fromstring(s5_xml).findall(".//a:tbl", NS), "Slide 5 missing native <a:tbl>"
        assert "Mạch vi phân RC" in _all_text(s4_xml)
        assert "Tỉ số τ / tx" in _all_text(s5_xml)

        # Bottom Nguồn: footer on non-title slides with WCAG AA #4A6572
        for idx in range(2, 7):
            s_xml = zf.read(f"ppt/slides/slide{idx}.xml")
            assert "Nguồn:" in _all_text(s_xml)
            assert "4A6572" in s_xml.decode("utf-8").upper()

        # Non-empty Vietnamese speaker notes + guidingQuestions + miniCheck + selfReadingNote
        all_notes = "\n".join(_all_text(zf.read(nf)) for nf in notes_files)
        assert "Kỹ thuật xung số" in all_notes
        assert "Câu hỏi gợi mở:" in all_notes
        assert "Kiểm tra nhanh:" in all_notes
        assert "Tự học:" in all_notes

    # Zero-CDN offline HTML checks with strict SHA-256 CSP
    html_text = out_html.read_text(encoding="utf-8")
    assert "<!doctype html>" in html_text.lower()
    _assert_strict_sha256_csp(html_text)
    assert not re.search(r"<(?:script|link)\b[^>]+(?:src|href)\s*=\s*['\"]https?://", html_text, re.I)
    assert "Mạch vi phân RC" in html_text
    assert "<table class='v-tbl'>" in html_text
    assert "N:Notes F:Full B:Black R:Reveal" in html_text
    assert "1. 1." not in html_text


def test_golden_v6_45m_deck_full_parity(tmp_path: Path) -> None:
    """Validate golden v6 45-min deck: 10 slides, 6-node flowchart, captions, >=18pt bullets, no '.; ', SHA-256 CSP."""
    out_pptx = tmp_path / "he_thong_so_dem_45m.pptx"
    out_html = tmp_path / "he_thong_so_dem_45m.html"

    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(GOLDEN_V6_JSON), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"
    assert out_pptx.is_file() and out_html.is_file()

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        slide_files = sorted(n for n in zf.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n))
        assert len(slide_files) == 10

        # Slide 5: 6-node flowchart must render ALL 6 nodes (node #6 C2 must NOT be dropped!)
        s5_xml = zf.read("ppt/slides/slide5.xml")
        s5_text = _all_text(s5_xml)
        for expected_node in [
            "Nhập số nguyên X, độ rộng n bit",
            "X >= 0 ?",
            "Viết nhị phân n bit (MSB=0)",
            "Viết |X| đủ n bit (VD +13 = 00001101)",
            "Đảo tất cả bit → Bù 1 (11110010)",
            "Cộng 1 vào LSB → Bù 2 (11110011 = -13)",
        ]:
            assert expected_node in s5_text, f"Missing flowchart node in PPTX: {expected_node}"
        # Caption rendered below visual in PPTX
        assert "Hình 2.4: Lưu đồ tạo mã bù 1 và bù 2" in s5_text
        # Clean rememberBox join: must NOT contain ".; "
        assert ".; " not in s5_text

        # Slide 10: clean rememberBox join + caption
        s10_text = _all_text(zf.read("ppt/slides/slide10.xml"))
        assert ".; " not in s10_text
        assert "Hình 2.6: Checklist ôn tập" in s10_text

        # Every bullet paragraph across all 10 slides must have sz >= 2000 (>=20pt academic floor)
        bullet_sizes: list[int] = []
        for sf in slide_files:
            root = ET.fromstring(zf.read(sf))
            for p in root.findall(".//a:p", NS):
                p_text = "".join(t.text for t in p.findall(".//a:t", NS) if t.text)
                if p_text.lstrip().startswith("• "):
                    rpr_sizes = [
                        int(el.attrib["sz"])
                        for el in p.findall(".//a:rPr[@sz]", NS)
                    ]
                    assert rpr_sizes, f"Missing explicit sz on bullet in {sf}: {p_text}"
                    bullet_sizes.extend(rpr_sizes)
        assert bullet_sizes, "No bullets checked in golden v6 deck"
        assert all(sz >= 2000 for sz in bullet_sizes), f"Found bullet <20pt: {min(bullet_sizes)}"

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert "innerHTML" not in html_text
    assert "prog-bar" in html_text
    assert len(re.findall(r"<svg\b", html_text)) >= 4
    assert "calc((100vh - 96px) * 16 / 9)" in html_text
    assert "Escape" in html_text
    assert "blk.onclick" in html_text
    assert ".; " not in html_text
    assert "Hình 2.4: Lưu đồ tạo mã bù 1 và bù 2" in html_text
    assert "Cộng 1 vào LSB → Bù 2 (11110011 = -13)" in html_text
    assert "--mt:#4A6572" in html_text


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
            "typographyPt": {"h1": 38, "h2": 28, "bullets": 22},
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
                    "items": [
                        "Tỷ lệ Hit càng cao, thời gian truy cập trung bình AMAT càng giảm.",
                        "Cache miss làm tăng chu kỳ chờ của CPU.",
                    ],
                },
                "guidingQuestions": [
                    {"type": "prediction", "question": "Điều gì xảy ra khi tỷ lệ Cache Miss tăng gấp đôi?"}
                ],
                "commonMistakes": ["Nhầm lẫn kích thước block với số tập set trong ánh xạ tập kết hợp."],
                "visual": {
                    "kind": "diagram",
                    "altText": "Sơ đồ luồng truy xuất CPU -> Cache L1 -> RAM",
                    "caption": "Hình 1: Luồng truy xuất CPU tới Cache L1 và DRAM.",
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
                "style": {
                    "colorPalette": {
                        "primary": "#059669",
                        "background": "#FFFFFF",
                        "text": "#064E3B",
                    }
                },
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
                        "process": {"steps": ["1. Kiểm tra Tag", "2) Phát hiện Miss", "3. Nạp Block từ DRAM"]}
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

        # Slide 2 dark-mode safety: dark slide background (#121820) and dark callout fill (#1E293B)
        s2_xml = zf.read("ppt/slides/slide2.xml")
        s2_root = ET.fromstring(s2_xml)
        bg_fills = [el.attrib.get("val", "").upper() for el in s2_root.findall(".//p:bg//a:srgbClr", NS)]
        assert "121820" in bg_fills
        assert "CBD5E1" in s2_xml.decode("utf-8").upper()
        assert ".; " not in _all_text(s2_xml)
        assert "Hình 1: Luồng truy xuất CPU tới Cache L1 và DRAM." in _all_text(s2_xml)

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

        # Slide 4 process: no "1. 1." or "2. 2)" double numbering
        s4_text = _all_text(zf.read("ppt/slides/slide4.xml"))
        assert "1. Kiểm tra Tag" in s4_text
        assert "1. 1." not in s4_text
        assert "2. 2)" not in s4_text

        # Notes include guidingQuestions, commonMistakes, miniCheck & answer
        n2_text = _all_text(zf.read("ppt/notesSlides/notesSlide2.xml"))
        n4_text = _all_text(zf.read("ppt/notesSlides/notesSlide4.xml"))
        assert "Câu hỏi gợi mở:" in n2_text
        assert "Lỗi thường gặp:" in n2_text
        assert "Kiểm tra nhanh:" in n4_text and "Đáp án:" in n4_text

    # Zero-CDN HTML XSS safety + strict SHA-256 CSP + per-slide palette override + human edge labels
    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert "--bg:#121820" in html_text
    assert "--cb:#1E293B" in html_text
    assert "--mt:#CBD5E1" in html_text
    # Slide 3 overrides palette to light green theme via inline style on <section>
    assert "style='--bg:#FFFFFF;" in html_text
    assert "--p:#059669;" in html_text
    # Edges in HTML use human labels, not raw synthetic IDs
    assert "CPU Core → Cache L1 (SRAM)" in html_text
    assert "<script>alert(1)</script>" not in html_text
    assert "<script>alert('deck')</script>" not in html_text
    assert "<img src=x onerror=alert(1)>" not in html_text
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_text
    assert "&lt;img src=x onerror=alert(1)&gt;" in html_text
    assert "1. 1." not in html_text
    assert ".; " not in html_text


def test_visual_fidelity_tree_depth2_flowchart_6nodes_kind_text_and_dense_bullets(tmp_path: Path) -> None:
    """Verify Defects #4-#7: depth-2 tree leaves (no ROOT->C0), 6-node flowchart, kind=text hidden, dense >=18pt bullets."""
    deck = {
        "deckName": "Kiểm thử Visual Fidelity v6.0.1",
        "theme": "education",
        "defaultStyle": {"typography": {"h1": 40, "h2": 30, "bullets": 22}},
        "slides": [
            {
                "slideNumber": 1,
                "title": "CÂY PHÂN LOẠI ĐA TẦNG (DEPTH 2)",
                "type": "concept",
                "bulletsOnSlide": [
                    "Nhánh chính chia theo cơ số và có dấu",
                    "Mỗi nhánh có các lá con chi tiết cấp 2",
                ],
                "visual": {
                    "kind": "tree",
                    "altText": "Cây phân loại hệ đếm hai cấp",
                    "caption": "Hình A: Cây phân loại hai cấp đầy đủ.",
                    "visualSpec": {
                        "tree": {
                            "root": "Hệ thống số đếm",
                            "children": [
                                {
                                    "label": "Không dấu",
                                    "children": [
                                        {"label": "Nhị phân (Base 2)"},
                                        {"label": "Thập lục phân (Base 16)"},
                                    ],
                                },
                                {
                                    "label": "Có dấu",
                                    "children": [
                                        "Dấu - độ lớn",
                                        {"label": "Bù 1 (1's Complement)"},
                                        {"label": "Bù 2 (2's Complement)"},
                                    ],
                                },
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Chương 1"],
            },
            {
                "slideNumber": 2,
                "title": "LƯU ĐỒ 6 NÚT KHÔNG BỊ CẮT",
                "type": "workflow",
                "bulletsOnSlide": [
                    "Bước 1 phân tích yêu cầu",
                    "Bước 2 chọn cấu trúc dữ liệu",
                    "Bước 3 cài đặt thuật toán",
                    "Bước 4 kiểm thử biên",
                    "Bước 5 tối ưu hiệu năng",
                    "Bước 6 đóng gói triển khai",
                ],
                "visual": {
                    "kind": "flowchart",
                    "altText": "Lưu đồ 6 bước xử lý",
                    "visualSpec": {
                        "flowchart": {
                            "nodes": [
                                {"id": "N1", "label": "Nút 1: Khởi tạo"},
                                {"id": "N2", "label": "Nút 2: Kiểm tra"},
                                {"id": "N3", "label": "Nút 3: Xử lý A"},
                                {"id": "N4", "label": "Nút 4: Xử lý B"},
                                {"id": "N5", "label": "Nút 5: Hợp nhất"},
                                {"id": "N6", "label": "Nút 6: Hoàn tất"},
                            ],
                            "edges": [
                                {"from": "N1", "to": "N2"},
                                {"from": "N2", "to": "N3"},
                                {"from": "N2", "to": "N4"},
                                {"from": "N3", "to": "N5"},
                                {"from": "N4", "to": "N5"},
                                {"from": "N5", "to": "N6"},
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Chương 2"],
            },
            {
                "slideNumber": 3,
                "title": "SLIDE THUẦN VĂN BẢN (KIND=TEXT)",
                "type": "concept",
                "bulletsOnSlide": [
                    "Khi visual.kind là text, không vẽ khung visual rỗng bên phải",
                    "Cột văn bản mở rộng toàn chiều ngang slide để tăng độ dễ đọc",
                ],
                "visual": {
                    "kind": "text",
                    "altText": "Trình bày thuần văn bản",
                    "description": "Không cần hình minh họa",
                },
                "sources": ["Giáo trình Chương 3"],
            },
        ],
    }

    in_json = tmp_path / "fidelity.json"
    out_pptx = tmp_path / "fidelity.pptx"
    out_html = tmp_path / "fidelity.html"
    in_json.write_text(json.dumps(deck, ensure_ascii=False, indent=2), encoding="utf-8")

    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(in_json), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        # Slide 1: ALL depth-2 tree leaves present in PPTX, NO synthetic ROOT -> C0
        s1_text = _all_text(zf.read("ppt/slides/slide1.xml"))
        for leaf in [
            "Hệ thống số đếm",
            "Không dấu",
            "Nhị phân (Base 2)",
            "Thập lục phân (Base 16)",
            "Có dấu",
            "Dấu - độ lớn",
            "Bù 1 (1's Complement)",
            "Bù 2 (2's Complement)",
        ]:
            assert leaf in s1_text, f"Depth-2 tree label missing in PPTX: {leaf}"
        assert "ROOT" not in s1_text and "C0" not in s1_text

        # Slide 2: ALL 6 flowchart nodes rendered + dense >5 bullets clamped to academic floor 20pt (sz == 2000)
        s2_xml = zf.read("ppt/slides/slide2.xml")
        s2_text = _all_text(s2_xml)
        for idx in range(1, 7):
            assert f"Nút {idx}:" in s2_text, f"Flowchart node #{idx} missing in PPTX"
        s2_root = ET.fromstring(s2_xml)
        s2_bullet_sz = [
            int(rpr.attrib["sz"])
            for p in s2_root.findall(".//a:p", NS)
            if "".join(t.text for t in p.findall(".//a:t", NS) if t.text).startswith("• ")
            for rpr in p.findall(".//a:rPr[@sz]", NS)
        ]
        assert len(s2_bullet_sz) == 6
        assert all(sz == 2000 for sz in s2_bullet_sz), f"Dense 6-bullet slide expected 20pt (2000): {s2_bullet_sz}"

        # Slide 3: kind="text" must hide visual box and expand text column to full width (~12.4 in = 11338560 EMU)
        s3_xml = zf.read("ppt/slides/slide3.xml")
        s3_text = _all_text(s3_xml)
        assert "[TEXT]" not in s3_text
        s3_root = ET.fromstring(s3_xml)
        bullet_box_widths = []
        for sp in s3_root.findall(".//p:sp", NS):
            txt = " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
            if "Khi visual.kind là text" in txt:
                ext = sp.find(".//p:spPr/a:xfrm/a:ext", NS)
                if ext is not None and "cx" in ext.attrib:
                    bullet_box_widths.append(int(ext.attrib["cx"]))
        assert bullet_box_widths and bullet_box_widths[0] > 10_000_000, f"Text column not full width: {bullet_box_widths}"

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    for leaf in [
        "Nhị phân (Base 2)",
        "Thập lục phân (Base 16)",
        "Dấu - độ lớn",
        "Bù 1 (1's Complement)",
        "Bù 2 (2's Complement)",
    ]:
        assert html.escape(leaf, quote=True) in html_text, f"Depth-2 tree leaf missing in HTML: {leaf}"
    assert "ROOT → C0" not in html_text
    assert "N1 → N2" not in html_text
    assert "Nút 1: Khởi tạo → Nút 2: Kiểm tra" in html_text
    assert "Nút 6: Hoàn tất" in html_text
    assert "<strong>TEXT</strong>" not in html_text
    assert "s-body s-single" in html_text


def test_security_f2_xml_control_chars_table_caps_non_dict_guards_and_mathtext_safety(
    tmp_path: Path, monkeypatch
) -> None:
    """Verify DoS caps (MAX_SLIDES/TABLE_COLS/TABLE_ROWS), XML ctrl stripping, non-dict guards, and matplotlib parse_math=False + plt.close + altText."""
    mod = _load_builder_module()

    # Build pathological deck: XML control chars, $...$ mathtext, 20 cols x 45 rows table, non-dict style/defaultStyle, non-string theme
    huge_cols = [f"Col\x00{i}" for i in range(20)]
    huge_rows = [[f"R{r}C{c}\x0b\x0c\x1f $100+$200" for c in range(20)] for r in range(45)]
    deck = {
        "deckName": "Control\x00Char\x08 Deck $x^2 + $y",
        "theme": 12345,  # non-string theme must not crash
        "defaultStyle": "not-a-dict",  # non-dict defaultStyle must not crash
        "slides": [
            {
                "slideNumber": 1,
                "title": "Bảng lớn \x00\x07 với $100 và $HOME",
                "type": "table",
                "style": ["bad-style"],  # non-dict slide.style must not crash
                "bulletsOnSlide": ["Giá trị \x0b hợp lệ $a + $b = $c"],
                "visual": {
                    "kind": "table",
                    "altText": "Bảng kiểm thử giới hạn\x00",
                    "visualSpec": {"table": {"columns": huge_cols, "rows": huge_rows}},
                },
                "speakerNotes": "Ghi chú \x00\x01\x1f chứa ký tự điều khiển.",
                "sources": ["Nguồn \x02 kiểm thử"],
            },
            *[
                {
                    "slideNumber": i,
                    "title": f"Slide {i}",
                    "type": "concept",
                    "bulletsOnSlide": [f"Bullet {i}"],
                }
                for i in range(2, 115)  # 114 slides -> capped at MAX_SLIDES = 100
            ],
        ],
    }

    out_pptx = tmp_path / "hardened.pptx"
    out_html = tmp_path / "hardened.html"
    mod.build_pptx(deck, out_pptx)
    mod.build_html(deck, out_html)

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        slide_files = [n for n in zf.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)]
        assert len(slide_files) == mod.MAX_SLIDES == 100

        s1_root = ET.fromstring(zf.read("ppt/slides/slide1.xml"))
        tbl = s1_root.find(".//a:tbl", NS)
        assert tbl is not None
        grid_cols = tbl.findall("./a:tblGrid/a:gridCol", NS)
        tbl_rows = tbl.findall("./a:tr", NS)
        assert len(grid_cols) == mod.MAX_TABLE_COLS == 12
        assert len(tbl_rows) == mod.MAX_TABLE_ROWS + 1 == 31  # 1 header + 30 data rows
        assert "\x00" not in _all_text(zf.read("ppt/slides/slide1.xml"))

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert html_text.count("<section class='slide") == 100
    assert "\x00" not in html_text

    # Verify _render_matplotlib_png passes parse_math=False on ALL ax.text calls, closes fig in finally, and PPTX sets pic descr altText
    text_kwargs_log: list[dict[str, object]] = []
    closed_figs: list[object] = []

    class FakeAx:
        def set(self, **_kw: object) -> None:
            pass

        def axis(self, *_args: object) -> None:
            pass

        def add_patch(self, _patch: object) -> None:
            pass

        def text(self, *_args: object, **kwargs: object) -> None:
            text_kwargs_log.append(dict(kwargs))

        def annotate(self, *_args: object, **_kwargs: object) -> None:
            pass

    class FakeFig:
        def __init__(self) -> None:
            self.patch = types.SimpleNamespace(set_facecolor=lambda _c: None)

        def savefig(self, buf: object, **_kwargs: object) -> None:
            Image.new("RGB", (64, 44), (244, 247, 249)).save(buf, format="PNG")

    fake_mpl = types.ModuleType("matplotlib")
    fake_mpl.use = lambda _b: None  # type: ignore[attr-defined]
    fake_plt = types.ModuleType("matplotlib.pyplot")
    fake_plt.rcParams = {}  # type: ignore[attr-defined]
    fake_plt.subplots = lambda **_kw: (FakeFig(), FakeAx())  # type: ignore[attr-defined]
    fake_plt.close = lambda fig: closed_figs.append(fig)  # type: ignore[attr-defined]
    fake_patches = types.ModuleType("matplotlib.patches")
    fake_patches.FancyBboxPatch = lambda *a, **kw: ("patch", a, kw)  # type: ignore[attr-defined]

    monkeypatch.setitem(sys.modules, "matplotlib", fake_mpl)
    monkeypatch.setitem(sys.modules, "matplotlib.pyplot", fake_plt)
    monkeypatch.setitem(sys.modules, "matplotlib.patches", fake_patches)

    diag_deck = {
        "deckName": "Mathtext & AltText Test",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Sơ đồ giá $100 → $200",
                "type": "diagram",
                "bulletsOnSlide": ["Chi phí $100 cho mỗi nút"],
                "visual": {
                    "kind": "diagram",
                    "altText": "Sơ đồ chi phí $100 tới $200",
                    "caption": "Hình M1: Kiểm chứng altText và parse_math=False.",
                    "visualSpec": {
                        "diagram": {
                            "nodes": [
                                {"id": "A", "label": "Input $100"},
                                {"id": "B", "label": "Output $200"},
                            ],
                            "edges": [{"from": "A", "to": "B", "label": "Delta $100"}],
                        }
                    },
                },
            }
        ],
    }
    diag_pptx = tmp_path / "diag_mpl.pptx"
    mod.build_pptx(diag_deck, diag_pptx)

    assert len(text_kwargs_log) == 3  # 2 nodes + 1 edge label
    assert all(kw.get("parse_math") is False for kw in text_kwargs_log)
    assert len(closed_figs) == 1

    with zipfile.ZipFile(diag_pptx, "r") as zf:
        s1_root = ET.fromstring(zf.read("ppt/slides/slide1.xml"))
        pic_descrs = [
            el.attrib.get("descr", "")
            for el in s1_root.findall(".//p:pic/p:nvPicPr/p:cNvPr", NS)
        ]
        assert pic_descrs == ["Sơ đồ chi phí $100 tới $200"]
        assert "Hình M1: Kiểm chứng altText và parse_math=False." in _all_text(zf.read("ppt/slides/slide1.xml"))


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
        s3_xml = zf.read("ppt/slides/slide3.xml")
        s3_root = ET.fromstring(s3_xml)
        bg_fills = [el.attrib.get("val", "").upper() for el in s3_root.findall(".//p:bg//a:srgbClr", NS)]
        assert "1F2937" in bg_fills
        assert "CBD5E1" in s3_xml.decode("utf-8").upper()


def test_v61_inline_svg_ooxml_arrows_archetypes_and_unordered_lists(tmp_path: Path) -> None:
    """Verify v6.1.0 overhaul across HTML (<svg>, 0 double-numbering, multi-line quiz overlay, CSP, 0 innerHTML)
    and PPTX (Slide 1 dark hero + visual, OOXML <a:tailEnd>, altText, depth-3 tree, table borders, core_properties)."""
    deck = {
        "deckName": "Bài 4. Hệ tuần tự – Buổi 1 (v6.1.0 Suite)",
        "theme": "education",
        "courseMetadata": {
            "courseName": "Kỹ thuật xung – số",
            "lectureTitle": "Bài 4. Hệ tuần tự — Buổi 1",
        },
        "defaultStyle": {
            "typographyPt": {"h1": 44, "h2": 32, "bullets": 22, "caption": 16},
        },
        "slides": [
            {
                "slideNumber": 1,
                "title": "Bài 4. Hệ tuần tự",
                "type": "title",
                "session": "Buổi 1",
                "bulletsOnSlide": ["Buổi 1 · Tổng quan về hệ tuần tự", "Kỹ thuật xung – số · 45 phút"],
                "visual": {
                    "kind": "diagram",
                    "altText": "Sơ đồ khối tổng quan tín hiệu vào, mạch logic có nhớ và tín hiệu ra",
                    "visualSpec": {
                        "diagram": {
                            "layoutHint": "LR",
                            "nodes": [
                                {"id": "0", "label": "Tín hiệu vào"},
                                {"id": "1", "label": "Mạch logic có nhớ"},
                                {"id": "2", "label": "Tín hiệu ra"},
                            ],
                            "edges": [{"from": "0", "to": "1"}, {"from": "1", "to": "2"}],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 1"],
            },
            {
                "slideNumber": 2,
                "title": "Nội dung buổi học",
                "type": "agenda",
                "bulletsOnSlide": ["Ôn tập đặc điểm mạch tổ hợp", "Giới thiệu mạch tuần tự"],
                "visual": {
                    "kind": "list",
                    "altText": "Ba mục nội dung buổi học",
                    "visualSpec": {
                        "list": {
                            "ordered": False,
                            "items": [
                                "I.1. Một số khái niệm",
                                "I.2. Phân loại hệ tuần tự",
                                "I.3.a. Khái quát flip-flop",
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 4"],
            },
            {
                "slideNumber": 3,
                "title": "Mạch tuần tự có hồi tiếp",
                "type": "diagram",
                "bulletsOnSlide": [
                    "Vòng hồi tiếp đưa tín hiệu đầu ra quay lại đầu vào",
                    "Đường hồi tiếp là cơ sở tạo khả năng nhớ trạng thái",
                ],
                "definitionBox": {
                    "label": "ĐỊNH NGHĨA",
                    "text": "Mạch tuần tự có đầu ra phụ thuộc cả đầu vào hiện tại và trạng thái trước.",
                },
                "rememberBox": {
                    "label": "GHI NHỚ",
                    "items": ["Vòng hồi tiếp giữ trạng thái logic cũ"],
                },
                "visual": {
                    "kind": "diagram",
                    "altText": "Sơ đồ khối có đường hồi tiếp từ đầu ra về cổng logic",
                    "caption": "Hình 4.0: Mô hình vòng hồi tiếp trong mạch logic có nhớ.",
                    "visualSpec": {
                        "diagram": {
                            "layoutHint": "LR",
                            "nodes": [
                                {"id": "0", "label": "Đầu vào"},
                                {"id": "1", "label": "Cổng logic"},
                                {"id": "2", "label": "Đầu ra"},
                            ],
                            "edges": [
                                {"from": "0", "to": "1"},
                                {"from": "1", "to": "2"},
                                {"from": "2", "to": "1", "label": "Hồi tiếp"},
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 6"],
            },
            {
                "slideNumber": 4,
                "title": "Phân loại các phần tử flip-flop",
                "type": "comparison",
                "bulletsOnSlide": [
                    "Theo chức năng gồm RS, JK, D và T",
                    "Theo phương thức gồm không đồng bộ và đồng bộ (thường, chính-phụ)",
                ],
                "visual": {
                    "kind": "tree",
                    "altText": "Cây phân loại flip-flop độ sâu 3",
                    "visualSpec": {
                        "tree": {
                            "root": "Flip-flop",
                            "children": [
                                {
                                    "label": "Chức năng",
                                    "children": [{"label": "RS"}, {"label": "JK"}, {"label": "D"}, {"label": "T"}],
                                },
                                {
                                    "label": "Phương thức",
                                    "children": [
                                        {"label": "Không đồng bộ"},
                                        {
                                            "label": "Đồng bộ",
                                            "children": [{"label": "Thường"}, {"label": "Chính-phụ"}],
                                        },
                                    ],
                                },
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 7–8"],
            },
            {
                "slideNumber": 5,
                "title": "Biểu đồ tần số Clock theo công nghệ",
                "type": "concept",
                "bulletsOnSlide": ["So sánh mức xung nhịp minh họa theo họ mạch"],
                "visual": {
                    "kind": "chart",
                    "altText": "Biểu đồ cột so sánh tần số xung nhịp",
                    "visualSpec": {
                        "chart": {
                            "chartType": "bar",
                            "title": "Tần số minh họa (MHz)",
                            "labels": ["TTL", "CMOS", "BiCMOS"],
                            "datasets": [{"label": "MHz", "data": [10, 25, 40]}],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 6"],
            },
            {
                "slideNumber": 6,
                "title": "Xu hướng số tổ hợp 2^n",
                "type": "concept",
                "bulletsOnSlide": ["Số tổ hợp trạng thái tăng theo hàm mũ 2^n"],
                "visual": {
                    "kind": "chart",
                    "altText": "Biểu đồ đường minh họa tăng trưởng 2^n",
                    "visualSpec": {
                        "chart": {
                            "chartType": "line",
                            "title": "Tăng trưởng 2^n",
                            "labels": ["n=1", "n=2", "n=3", "n=4"],
                            "values": [2, 4, 8, 16],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 6"],
            },
            {
                "slideNumber": 7,
                "title": "Tiến trình buổi học",
                "type": "purpose",
                "bulletsOnSlide": ["Phân bổ thời lượng hợp lý trong 45 phút"],
                "visual": {
                    "kind": "timeline",
                    "altText": "Trục thời gian 3 chặng buổi học",
                    "visualSpec": {
                        "timeline": {
                            "events": [
                                {"period": "00–05p", "items": ["Ổn định lớp & kiểm tra bài cũ"]},
                                {"period": "05–38p", "items": ["Khái niệm, phân loại & FF"]},
                                {"period": "38–45p", "items": ["Củng cố & hướng dẫn tự học"]},
                            ]
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 1"],
            },
            {
                "slideNumber": 8,
                "title": "Bảng ký hiệu tính tích cực",
                "type": "table",
                "bulletsOnSlide": ["Phân biệt tác động mức và tác động sườn"],
                "visual": {
                    "kind": "table",
                    "altText": "Bảng bốn ký hiệu mức cao, mức thấp, sườn dương, sườn âm",
                    "visualSpec": {
                        "table": {
                            "columns": ["Ký hiệu", "Tính tích cực"],
                            "rows": [
                                ["Đường thẳng", "Mức cao"],
                                ["Vòng tròn nhỏ", "Mức thấp"],
                                ["Tam giác", "Sườn dương"],
                                ["Vòng tròn + tam giác", "Sườn âm"],
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Bài 4 – tr. 7"],
            },
            {
                "slideNumber": 9,
                "title": "Kiểm tra củng cố",
                "type": "quiz",
                "bulletsOnSlide": [
                    "Câu 1. Vì sao mạch tuần tự được gọi là mạch logic có nhớ?",
                    "Câu 2. Mạch có 3 biến trạng thái có bao nhiêu tổ hợp?",
                    "Câu 3. Một flip-flop nhớ được bao nhiêu bit?",
                    "Câu 4. Tam giác kèm vòng tròn ở đầu vào biểu thị gì?",
                ],
                "visual": {
                    "kind": "table",
                    "altText": "Bảng trọng tâm 4 câu hỏi củng cố",
                    "visualSpec": {
                        "table": {
                            "columns": ["Câu", "Trọng tâm"],
                            "rows": [
                                ["1", "Đặc điểm nhớ"],
                                ["2", "Tổ hợp 2^n"],
                                ["3", "Dung lượng 1 bit"],
                                ["4", "Ký hiệu sườn âm"],
                            ],
                        }
                    },
                },
                "miniCheck": {
                    "question": "Đáp án 4 câu củng cố",
                    "answer": "1. Phụ thuộc trạng thái trước. 2. 2³ = 8 tổ hợp. 3. Một bit. 4. Sườn âm.",
                    "hint": "Dựa vào khái niệm và ký hiệu đã học.",
                },
                "sources": ["Giáo trình Bài 4 – tr. 5–8"],
            },
        ],
    }

    in_json = tmp_path / "v61_suite.json"
    out_pptx = tmp_path / "v61_suite.pptx"
    out_html = tmp_path / "v61_suite.html"
    in_json.write_text(json.dumps(deck, ensure_ascii=False, indent=2), encoding="utf-8")

    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(in_json), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"

    # --- HTML Assertions ---
    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert "innerHTML" not in html_text
    assert "prog-bar" in html_text
    assert "1. I.1." not in html_text
    assert "<ul class='v-steps v-unordered'>" in html_text

    # >= 5 valid inline <svg> graphics with unique marker IDs
    svgs = re.findall(r"<svg\b[\s\S]*?</svg>", html_text)
    assert len(svgs) == 6  # S1 diagram, S3 feedback diagram, S4 tree, S5 bar chart, S6 line chart, S7 timeline
    svg_ns = {"s": "http://www.w3.org/2000/svg"}
    seen_marker_ids: set[str] = set()
    for svg_str in svgs:
        svg_root = ET.fromstring(svg_str)
        for mk in svg_root.findall(".//s:marker", svg_ns):
            mid = mk.attrib["id"]
            assert mid not in seen_marker_ids, f"Duplicate SVG marker id: {mid}"
            seen_marker_ids.add(mid)

    # S3 feedback diagram has curved Teal feedback arc and "Hồi tiếp" pill
    assert "svg-feedback" in svgs[1]
    assert "#0F766E" in svgs[1]
    assert "Hồi tiếp" in svgs[1]

    # S4 depth-3 tree puts Không đồng bộ & Đồng bộ side-by-side at same Y, with Thường & Chính-phụ below Đồng bộ
    tree_root = ET.fromstring(svgs[2])
    node_rects: dict[str, tuple[float, float]] = {}
    for g in tree_root.findall(".//s:g[@class='svg-node']", svg_ns):
        lbl = g.findtext("s:title", "", svg_ns)
        r = g.find("s:rect", svg_ns)
        if r is not None:
            node_rects[lbl] = (float(r.attrib["x"]), float(r.attrib["y"]))
    assert abs(node_rects["Không đồng bộ"][1] - node_rects["Đồng bộ"][1]) < 1.0
    assert node_rects["Không đồng bộ"][0] < node_rects["Đồng bộ"][0]
    assert node_rects["Thường"][1] > node_rects["Đồng bộ"][1]
    assert node_rects["Chính-phụ"][1] > node_rects["Đồng bộ"][1]
    assert abs(node_rects["Thường"][1] - node_rects["Chính-phụ"][1]) < 1.0

    # S9 structured multi-line Answer Reveal overlay (4 separate cards, never 1-line " | " squash)
    assert html_text.count("<div class='rev-item'>") == 4
    assert "1. Phụ thuộc trạng thái trước." in html_text
    assert "4. Sườn âm." in html_text

    # All 6 canonical layout archetypes present
    archs = set(re.findall(r"class='slide (arch-[a-z-]+)", html_text))
    assert archs == {
        "arch-hero-cover",
        "arch-cards-grid",
        "arch-visual-dominant",
        "arch-comparison-split",
        "arch-quiz-card",
        "arch-content-split",
    }

    # --- PPTX Assertions ---
    dc_ns = {"dc": "http://purl.org/dc/elements/1.1/"}
    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        core = ET.fromstring(zf.read("docProps/core.xml"))
        assert core.findtext(".//dc:title", "", dc_ns) == "Bài 4. Hệ tuần tự – Buổi 1 (v6.1.0 Suite)"
        assert core.findtext(".//dc:subject", "", dc_ns) == "Kỹ thuật xung – số"

        # Slide 1: dark hero cover (#1B3646) + visual rendered with OOXML <a:tailEnd> arrowheads + H1 44pt
        s1_xml = zf.read("ppt/slides/slide1.xml")
        s1_root = ET.fromstring(s1_xml)
        s1_bg = [el.attrib.get("val", "").upper() for el in s1_root.findall(".//p:bg//a:srgbClr", NS)]
        assert "1B3646" in s1_bg
        assert "Mạch logic có nhớ" in _all_text(s1_xml)
        assert len(s1_root.findall(".//a:tailEnd", NS)) >= 2
        assert any(int(el.attrib["sz"]) == 4400 for el in s1_root.findall(".//a:rPr[@sz]", NS))

        # Slide 2: unordered list must NOT double-number "1. I.1."
        s2_text = _all_text(zf.read("ppt/slides/slide2.xml"))
        assert "1. I.1." not in s2_text
        assert "• I.1. Một số khái niệm" in s2_text

        # Slide 3: LR diagram with feedback connectors (<a:tailEnd>), Feedback Teal 0F766E, and "Hồi tiếp"
        s3_xml = zf.read("ppt/slides/slide3.xml")
        s3_root = ET.fromstring(s3_xml)
        assert len(s3_root.findall(".//a:tailEnd", NS)) >= 3
        assert "0F766E" in s3_xml.decode("utf-8").upper()
        assert "Hồi tiếp" in _all_text(s3_xml)

        # Slide 4: depth-3 tree in native PPTX with connectors + all leaves
        s4_xml = zf.read("ppt/slides/slide4.xml")
        s4_root = ET.fromstring(s4_xml)
        assert len(s4_root.findall(".//p:cxnSp", NS)) >= 10
        for lbl in ("Flip-flop", "Không đồng bộ", "Đồng bộ", "Thường", "Chính-phụ"):
            assert lbl in _all_text(s4_xml)

        # Slide 8: explicit OOXML table borders (<a:lnL/R/T/B>)
        s8_root = ET.fromstring(zf.read("ppt/slides/slide8.xml"))
        assert s8_root.findall(".//a:tcPr/a:lnL", NS)
        assert s8_root.findall(".//a:tcPr/a:lnB", NS)

        # Every slide has altText (descr), ZERO wrap="none", and footer >= 11pt
        for i in range(1, 10):
            sr = ET.fromstring(zf.read(f"ppt/slides/slide{i}.xml"))
            descrs = [el.attrib.get("descr", "") for el in sr.findall(".//p:cNvPr[@descr]", NS) if el.attrib.get("descr")]
            assert descrs, f"Slide {i} missing OOXML altText descr"
            assert not sr.findall(".//a:bodyPr[@wrap='none']", NS), f"Slide {i} emitted wrap='none'"


def test_v61_matplotlib_lr_feedback_arc_and_depth3_tree(monkeypatch) -> None:
    """Verify _render_matplotlib_png honors LR/TD layoutHint, curved FancyArrowPatch feedback arcs, depth-3 trees,
    parse_math=False, and plt.close(fig)."""
    mod = _load_builder_module()
    text_kwargs_log: list[dict[str, object]] = []
    arrow_calls: list[dict[str, object]] = []
    closed_figs: list[object] = []

    class FakeAx:
        def set(self, **_kw: object) -> None:
            pass

        def axis(self, *_args: object) -> None:
            pass

        def add_patch(self, _patch: object) -> None:
            pass

        def text(self, *_args: object, **kwargs: object) -> None:
            text_kwargs_log.append(dict(kwargs))

        def annotate(self, *_args: object, **_kwargs: object) -> None:
            pass

    class FakeFig:
        def __init__(self) -> None:
            self.patch = types.SimpleNamespace(set_facecolor=lambda _c: None)

        def savefig(self, buf: object, **_kwargs: object) -> None:
            Image.new("RGB", (64, 44), (244, 247, 249)).save(buf, format="PNG")

    def fake_arrow(*args: object, **kwargs: object) -> tuple[str, object, dict[str, object]]:
        arrow_calls.append(dict(kwargs))
        return ("arrow", args, kwargs)

    fake_mpl = types.ModuleType("matplotlib")
    fake_mpl.use = lambda _b: None  # type: ignore[attr-defined]
    fake_plt = types.ModuleType("matplotlib.pyplot")
    fake_plt.rcParams = {}  # type: ignore[attr-defined]
    fake_plt.subplots = lambda **_kw: (FakeFig(), FakeAx())  # type: ignore[attr-defined]
    fake_plt.close = lambda fig: closed_figs.append(fig)  # type: ignore[attr-defined]
    fake_patches = types.ModuleType("matplotlib.patches")
    fake_patches.FancyBboxPatch = lambda *a, **kw: ("box", a, kw)  # type: ignore[attr-defined]
    fake_patches.FancyArrowPatch = fake_arrow  # type: ignore[attr-defined]

    monkeypatch.setitem(sys.modules, "matplotlib", fake_mpl)
    monkeypatch.setitem(sys.modules, "matplotlib.pyplot", fake_plt)
    monkeypatch.setitem(sys.modules, "matplotlib.patches", fake_patches)

    pal = mod.resolve_palette({"theme": "education"})
    png_lr = mod._render_matplotlib_png(
        "diagram",
        [("0", "Đầu vào"), ("1", "Cổng logic"), ("2", "Đầu ra")],
        [("0", "1", ""), ("1", "2", ""), ("2", "1", "Hồi tiếp")],
        pal,
        direction="LR",
    )
    assert png_lr is not None and png_lr[:4] == b"\x89PNG"
    assert any(kw.get("connectionstyle") == "arc3,rad=-0.35" for kw in arrow_calls)
    assert all(kw.get("parse_math") is False for kw in text_kwargs_log)

    tree_root = mod._extract_tree_structure(
        {
            "root": "Flip-flop",
            "children": [
                {"label": "Không đồng bộ"},
                {"label": "Đồng bộ", "children": [{"label": "Thường"}, {"label": "Chính-phụ"}]},
            ],
        }
    )
    png_tree = mod._render_matplotlib_png("tree", [], [], pal, tree_root=tree_root)
    assert png_tree is not None and png_tree[:4] == b"\x89PNG"
    assert all(kw.get("parse_math") is False for kw in text_kwargs_log)
    assert len(closed_figs) == 2


def test_v61_real_bai4_buoi1_universal_deck_smoke(tmp_path: Path) -> None:
    """Smoke-test real deck JSON provided via REAL_DECK_JSON env var."""
    real_path_str = os.environ.get("REAL_DECK_JSON", "").strip()
    if not real_path_str:
        pytest.skip("REAL_DECK_JSON not set")
    real_json = Path(real_path_str)
    if not real_json.is_file():
        pytest.skip(f"REAL_DECK_JSON file not found: {real_json}")

    out_pptx = tmp_path / "bai4.pptx"
    out_html = tmp_path / "bai4.html"
    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(real_json), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert "innerHTML" not in html_text
    assert "1. I.1." not in html_text
    assert len(re.findall(r"<svg\b[\s\S]*?</svg>", html_text)) >= 5
    assert html_text.count("<div class='rev-item'>") == 4
    assert len(set(re.findall(r"class='slide (arch-[a-z-]+)", html_text))) == 6

    dc_ns = {"dc": "http://purl.org/dc/elements/1.1/"}
    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        core = ET.fromstring(zf.read("docProps/core.xml"))
        assert core.findtext(".//dc:title", "", dc_ns) == "Bài 4. Hệ tuần tự – Buổi 1"
        assert core.findtext(".//dc:subject", "", dc_ns) == "Kỹ thuật xung – số"

        slide_files = sorted(
            (n for n in zf.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)),
            key=lambda s: int(re.search(r"(\d+)", s).group(1)),
        )
        assert len(slide_files) == 14
        s1_root = ET.fromstring(zf.read("ppt/slides/slide1.xml"))
        assert "1B3646" in [el.attrib.get("val", "").upper() for el in s1_root.findall(".//p:bg//a:srgbClr", NS)]
        assert "Mạch logic có nhớ" in _all_text(zf.read("ppt/slides/slide1.xml"))

        total_tails = 0
        alt_slides = 0
        for sf in slide_files:
            raw = zf.read(sf)
            root = ET.fromstring(raw)
            assert "1. I.1." not in _all_text(raw)
            assert not root.findall(".//a:bodyPr[@wrap='none']", NS)
            total_tails += len(root.findall(".//a:tailEnd", NS))
            if [el for el in root.findall(".//p:cNvPr[@descr]", NS) if el.attrib.get("descr", "").strip()]:
                alt_slides += 1
        assert alt_slides == 14
        assert total_tails >= 20


def test_security_redos_multi_ans_split_and_xml_noncharacters(tmp_path: Path) -> None:
    """Ensure _MULTI_ANS_SPLIT_RE runs in O(N) (<50ms on 10k spaces) and \\uFFFE/\\uFFFF/\\x7F build cleanly."""
    mod = _load_builder_module()

    adversarial = "1. Phương án A" + (" " * 10_000) + "không phải số thứ tự"
    t0 = time.perf_counter()
    parts = mod._MULTI_ANS_SPLIT_RE.split(adversarial)
    dt_regex_ms = (time.perf_counter() - t0) * 1000.0
    assert dt_regex_ms < 50.0, f"_MULTI_ANS_SPLIT_RE too slow: {dt_regex_ms:.2f}ms"
    assert len([p for p in parts if p.strip()]) == 1

    t1 = time.perf_counter()
    parsed = mod._parse_minicheck_answers({"question": "Q", "answer": adversarial})
    dt_parse_ms = (time.perf_counter() - t1) * 1000.0
    assert dt_parse_ms < 50.0, f"_parse_minicheck_answers too slow: {dt_parse_ms:.2f}ms"
    assert len(parsed["items"]) == 1

    parsed_multi = mod._parse_minicheck_answers({"answer": "1. Alpha   2. Beta   3) Gamma"})
    assert parsed_multi["items"] == ["1. Alpha", "2. Beta", "3) Gamma"]

    deck = {
        "deckName": "An toàn\ufffe\uffff\x7f XML",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Tiêu đề\ufffe sạch\uffff\x7f",
                "type": "table",
                "bulletsOnSlide": ["Mục\ufffe 1\uffff\x7f"],
                "visual": {
                    "kind": "table",
                    "altText": "Bảng\ufffe kiểm thử\uffff",
                    "visualSpec": {
                        "table": {
                            "columns": ["Cột\ufffe 1", "Cột\uffff 2"],
                            "rows": [["Giá\x7f trị", "Dữ\ufffe liệu\uffff"]],
                        }
                    },
                },
                "speakerNotes": "Ghi\ufffe chú\uffff\x7f",
                "sources": ["Nguồn\ufffe chuẩn\uffff"],
            }
        ],
    }
    out_pptx = tmp_path / "xml_nonchar.pptx"
    out_html = tmp_path / "xml_nonchar.html"
    mod.build_pptx(deck, out_pptx)
    mod.build_html(deck, out_html)

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        s1_xml = zf.read("ppt/slides/slide1.xml").decode("utf-8")
        for bad in ("\ufffe", "\uffff", "\x7f", "\x00"):
            assert bad not in s1_xml
        assert "Tiêu đề sạch" in _all_text(zf.read("ppt/slides/slide1.xml"))

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    for bad in ("\ufffe", "\uffff", "\x7f", "\x00"):
        assert bad not in html_text


def test_html_keyboard_navigation_handlers_and_guards(tmp_path: Path) -> None:
    """Verify Home/End/PageUp/PageDown navigation, preventDefault, modifier guards, input focus guards, and Space-on-button guard."""
    mod = _load_builder_module()
    deck = {
        "deckName": "Keyboard Nav Test",
        "slides": [
            {"slideNumber": i, "title": f"Slide {i}", "type": "title" if i == 1 else "concept", "bulletsOnSlide": [f"Mục {i}"]}
            for i in range(1, 5)
        ],
    }
    out_html = tmp_path / "nav.html"
    mod.build_html(deck, out_html)
    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    _, script_body = _extract_csp_and_script(html_text)

    for token in ("ctrlKey", "metaKey", "altKey", "INPUT", "TEXTAREA", "SELECT", "Home", "End", "PageUp", "PageDown", "preventDefault", "closest('button, a')"):
        assert token in script_body

    node_bin = shutil.which("node")
    if node_bin is not None:
        harness = """
const vm = require('vm');
const script = process.argv[1];
const makeEl = (id, tag='DIV') => ({
  id, tagName: tag, hidden: id === 'blk', textContent: '', style: {},
  classList: {
    _s: new Set(),
    add(c) { this._s.add(c); },
    remove(c) { this._s.delete(c); },
    contains(c) { return this._s.has(c); }
  },
  querySelector() { return null; }
});
const slides = [makeEl('s1'), makeEl('s2'), makeEl('s3'), makeEl('s4')];
const ct = makeEl('ct', 'SPAN');
const blk = makeEl('blk');
const pb = makeEl('pb');
const pv = makeEl('pv', 'BUTTON');
const nx = makeEl('nx', 'BUTTON');
let keydownHandler = null;
const ctx = {
  document: {
    querySelectorAll: (sel) => sel === '.slide' ? slides : [],
    getElementById: (id) => ({ ct, blk, pb, pv, nx }[id] || null),
    documentElement: {},
    fullscreenElement: null
  },
  addEventListener: (ev, fn) => { if (ev === 'keydown') keydownHandler = fn; }
};
vm.runInNewContext(script, ctx);
const activeIdx = () => slides.findIndex(s => s.classList.contains('active'));
const fire = (opts) => {
  let prevented = false;
  keydownHandler({
    key: 'ArrowRight', ctrlKey: false, metaKey: false, altKey: false,
    target: { tagName: 'BODY', closest: () => null },
    preventDefault: () => { prevented = true; },
    ...opts
  });
  return { idx: activeIdx(), prevented };
};
if (activeIdx() !== 0) throw new Error('expected initial 0');
let r = fire({ key: 'End' });
if (r.idx !== 3 || !r.prevented) throw new Error('End failed: ' + JSON.stringify(r));
r = fire({ key: 'Home' });
if (r.idx !== 0 || !r.prevented) throw new Error('Home failed: ' + JSON.stringify(r));
r = fire({ key: 'PageDown' });
if (r.idx !== 1 || !r.prevented) throw new Error('PageDown failed: ' + JSON.stringify(r));
r = fire({ key: 'PageUp' });
if (r.idx !== 0 || !r.prevented) throw new Error('PageUp failed: ' + JSON.stringify(r));
r = fire({ key: 'ArrowRight', ctrlKey: true });
if (r.idx !== 0 || r.prevented) throw new Error('ctrlKey guard failed');
r = fire({ key: 'End', metaKey: true });
if (r.idx !== 0 || r.prevented) throw new Error('metaKey guard failed');
r = fire({ key: 'PageDown', altKey: true });
if (r.idx !== 0 || r.prevented) throw new Error('altKey guard failed');
for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) {
  r = fire({ key: 'ArrowRight', target: { tagName: tag } });
  if (r.idx !== 0 || r.prevented) throw new Error(tag + ' guard failed');
}
r = fire({ key: ' ', target: { tagName: 'BUTTON', closest: (s) => s.includes('button') ? {} : null } });
if (r.idx !== 0 || r.prevented) throw new Error('button spacebar guard failed');
r = fire({ key: ' ' });
if (r.idx !== 1 || !r.prevented) throw new Error('body spacebar nav failed');
"""
        proc = subprocess.run([node_bin, "-e", harness, script_body], capture_output=True, text=True, check=False)
        assert proc.returncode == 0, f"JS runtime check failed: {proc.stderr}"


def test_canonical_six_archetypes_parity_with_layouts_ts(tmp_path: Path) -> None:
    """Verify _resolve_archetype matches src/slides/layouts.ts 1-to-1 and emits all 6 archetypes in PPTX & HTML."""
    mod = _load_builder_module()

    assert mod._resolve_archetype({"type": "title"}, True) == "hero-cover"
    assert mod._resolve_archetype({"type": "quiz"}, True) == "quiz-card"
    assert mod._resolve_archetype({"type": "practice"}, False) == "quiz-card"
    assert mod._resolve_archetype({"type": "exercise"}, True) == "quiz-card"
    for cg in ("agenda", "purpose", "objectives", "summary", "conclusion", "conclusion_guidance", "takeaways"):
        assert mod._resolve_archetype({"type": cg}, True) == "cards-grid"
    assert mod._resolve_archetype({"type": "comparison"}, True) == "comparison-split"
    assert mod._resolve_archetype({"type": "table"}, True) == "comparison-split"
    assert mod._resolve_archetype({"type": "comparison", "visual": {"kind": "tree"}}, True) == "visual-dominant"
    for vd in ("diagram", "flowchart", "circuit", "architecture", "chart", "timeline", "process", "mechanism", "workflow"):
        assert mod._resolve_archetype({"type": vd}, True) == "visual-dominant"
    for cs in ("concept", "example", "application", "tool"):
        assert mod._resolve_archetype({"type": cs, "visual": {"kind": "diagram", "layoutIntent": {"visualPercent": 50}}}, True) == "content-split"
        assert mod._resolve_archetype({"type": cs, "visual": {"kind": "diagram", "layoutIntent": {"visualPercent": 60}}}, True) == "visual-dominant"

    deck = {
        "deckName": "Canonical 6 Archetypes",
        "slides": [
            {"slideNumber": 1, "title": "Bìa", "type": "title", "bulletsOnSlide": ["Mở đầu"]},
            {"slideNumber": 2, "title": "Mục tiêu", "type": "objectives", "bulletsOnSlide": ["M1", "M2"]},
            {
                "slideNumber": 3,
                "title": "Khái niệm 50/50",
                "type": "concept",
                "bulletsOnSlide": ["Giải thích cân bằng hai cột"],
                "visual": {
                    "kind": "chart",
                    "layoutIntent": {"visualPercent": 50},
                    "visualSpec": {"chart": {"labels": ["A", "B"], "values": [10, 20]}},
                },
            },
            {
                "slideNumber": 4,
                "title": "Lưu đồ 65%",
                "type": "flowchart",
                "bulletsOnSlide": ["Luồng chính"],
                "visual": {"kind": "flowchart", "visualSpec": {"flowchart": {"nodes": [{"id": "1", "label": "B1"}, {"id": "2", "label": "B2"}], "edges": [{"from": "1", "to": "2"}]}}},
            },
            {
                "slideNumber": 5,
                "title": "So sánh",
                "type": "comparison",
                "bulletsOnSlide": ["Đối chiếu A và B"],
                "visual": {"kind": "table", "visualSpec": {"table": {"columns": ["A", "B"], "rows": [["1", "2"]]}}},
            },
            {
                "slideNumber": 6,
                "title": "Luyện tập",
                "type": "exercise",
                "bulletsOnSlide": ["Câu hỏi 1"],
                "miniCheck": {"question": "Đáp án?", "answer": "1. Đúng"},
            },
        ],
    }
    out_html = tmp_path / "arch6.html"
    out_pptx = tmp_path / "arch6.pptx"
    mod.build_html(deck, out_html)
    mod.build_pptx(deck, out_pptx)

    html_text = out_html.read_text(encoding="utf-8")
    archs = set(re.findall(r"class='slide (arch-[a-z-]+)", html_text))
    assert archs == {
        "arch-hero-cover",
        "arch-cards-grid",
        "arch-content-split",
        "arch-visual-dominant",
        "arch-comparison-split",
        "arch-quiz-card",
    }
    assert "body-content-split is-compact-split" in html_text
    assert "body-visual-dominant" in html_text
    assert "body-comparison-split" in html_text
    assert "c-cards c-cols-2" in html_text
    assert "quiz-reveal-bar" in html_text
    assert "comparison-table" not in html_text

    # PPTX v6.2: compact content-split (~36% text >=22pt + ~62% visual), visual-dominant full-width (~93% visual + full-width compact band)
    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        s3_root = ET.fromstring(zf.read("ppt/slides/slide3.xml"))
        s4_root = ET.fromstring(zf.read("ppt/slides/slide4.xml"))
        s3_body_w = [
            int(sp.find(".//p:spPr/a:xfrm/a:ext", NS).attrib["cx"])
            for sp in s3_root.findall(".//p:sp", NS)
            if "Giải thích cân bằng" in " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
        ]
        s3_bullet_sz = [
            int(rpr.attrib["sz"])
            for sp in s3_root.findall(".//p:sp", NS)
            if "Giải thích cân bằng" in " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
            for rpr in sp.findall(".//a:rPr[@sz]", NS)
        ]
        s4_body_w = [
            int(sp.find(".//p:spPr/a:xfrm/a:ext", NS).attrib["cx"])
            for sp in s4_root.findall(".//p:sp", NS)
            if "Luồng chính" in " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
        ]
        assert s3_body_w and s4_body_w
        assert s3_bullet_sz and all(sz >= 2200 for sz in s3_bullet_sz), s3_bullet_sz
        assert s3_body_w[0] < int(4.8 * 914400)
        assert s4_body_w[0] >= int(11.0 * 914400)
        assert s4_body_w[0] > s3_body_w[0]


def test_dark_mode_wcag_contrast_hero_vis_badges_and_matplotlib(tmp_path: Path, monkeypatch) -> None:
    """Verify dark-mode WCAG AA (>=4.5:1) across .hero-vis, amber/teal badges, callouts, headers, and Matplotlib pills."""
    mod = _load_builder_module()

    deck = {
        "deckName": "Dark WCAG Contrast Test",
        "theme": "dark",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Bìa chế độ tối",
                "type": "title",
                "bulletsOnSlide": ["Kiểm tra tương phản hero-vis"],
                "visual": {
                    "kind": "chart",
                    "caption": "Hình Dark-1: Biểu đồ trên hero dark mode",
                    "visualSpec": {"chart": {"chartType": "line", "title": "Hiệu năng", "labels": ["T1", "T2"], "values": [15, 35]}},
                },
            },
            {
                "slideNumber": 2,
                "title": "Tiến trình dark mode",
                "type": "timeline",
                "bulletsOnSlide": ["Kiểm tra badge hổ phách"],
                "visual": {
                    "kind": "timeline",
                    "visualSpec": {"timeline": {"events": [{"period": "P1", "items": ["Bước 1"]}, {"period": "P2", "items": ["Bước 2"]}]}},
                },
            },
            {
                "slideNumber": 3,
                "title": "Quy trình & Hồi tiếp",
                "type": "process",
                "bulletsOnSlide": ["Kiểm tra badge quy trình và callout"],
                "definitionBox": {"label": "ĐỊNH NGHĨA", "text": "Kiểm chứng tương phản callout dark mode."},
                "rememberBox": {"label": "GHI NHỚ", "text": "Chữ sáng trên nền tối phải đạt >= 4.5:1."},
                "visual": {
                    "kind": "process",
                    "visualSpec": {"process": {"steps": ["1. Nạp", "2. Xử lý", "3. Xuất"], "direction": "LR"}},
                },
            },
        ],
    }

    out_html = tmp_path / "dark_wcag.html"
    out_pptx = tmp_path / "dark_wcag.pptx"
    mod.build_html(deck, out_html)
    mod.build_pptx(deck, out_pptx)

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert ".hero-vis{background:var(--hvis);" in html_text
    assert ".hero-vis{background:#fff;" not in html_text
    assert "--hvis:#1B2430;" in html_text
    assert "--onp:#0F172A;" in html_text
    assert "--onam:#0F172A;" in html_text
    assert "--ontl:#0F172A;" in html_text

    # Every SVG badge circle (r >= 12) filled with #F59E0B/#3B82F6/#2DD4BF must have dark #0F172A text (>=4.5:1), never #FFFFFF
    pal_dark = mod.resolve_palette({"theme": "dark"})
    svgs = re.findall(r"<svg\b[\s\S]*?</svg>", html_text)
    assert len(svgs) == 3
    badge_count = 0
    for svg_str in svgs:
        root = ET.fromstring(svg_str)
        svg_ns = {"s": "http://www.w3.org/2000/svg"}
        svg_cls = root.attrib.get("class", "")
        circles = root.findall(".//s:circle", svg_ns)
        texts = root.findall(".//s:text", svg_ns)
        if "v-svg-chart" in svg_cls:
            for t in texts:
                tfill = t.attrib.get("fill", "").upper()
                assert tfill and mod._contrast_ratio(tfill, pal_dark["heroVisBg"]) >= 4.5, (
                    f"Low hero chart text contrast {tfill} on {pal_dark['heroVisBg']}"
                )
        for c in circles:
            if float(c.attrib.get("r", "0")) < 12.0:
                continue
            cfill = c.attrib.get("fill", "").upper()
            if cfill in ("#F59E0B", "#3B82F6", "#2DD4BF"):
                cx, cy = c.attrib.get("cx"), c.attrib.get("cy")
                matched = [t for t in texts if t.attrib.get("x") == cx and t.attrib.get("y") == cy]
                assert matched, f"Missing badge text for circle at ({cx}, {cy})"
                tfill = matched[0].attrib.get("fill", "").upper()
                assert tfill == "#0F172A"
                assert mod._contrast_ratio(tfill, cfill) >= 4.5, f"Low badge contrast {tfill} on {cfill}"
                badge_count += 1
    assert badge_count >= 4

    # Verify dark-mode hero caption & text contrast ratios
    assert mod._contrast_ratio(pal_dark["text"], pal_dark["heroVisBg"]) >= 4.5
    assert mod._contrast_ratio(pal_dark["muted"], pal_dark["heroVisBg"]) >= 4.5
    assert mod._contrast_ratio(pal_dark["teal"], pal_dark["surface"]) >= 4.5
    assert mod._contrast_ratio(pal_dark["surfacePrimary"], pal_dark["surface"]) >= 4.5
    assert mod._contrast_ratio(pal_dark["onPrimary"], pal_dark["primary"]) >= 4.5
    assert mod._contrast_ratio(pal_dark["readablePrimary"], pal_dark["background"]) >= 4.5

    # PPTX dark-mode badge ink & header ink must be 0F172A on F59E0B / 3B82F6
    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        s2_root = ET.fromstring(zf.read("ppt/slides/slide2.xml"))
        for sp in s2_root.findall(".//p:sp", NS):
            fills = [el.attrib.get("val", "").upper() for el in sp.findall(".//p:spPr/a:solidFill/a:srgbClr", NS)]
            if "F59E0B" in fills:
                txt_colors = [el.attrib.get("val", "").upper() for el in sp.findall(".//a:rPr/a:solidFill/a:srgbClr", NS)]
                assert txt_colors and all(mod._contrast_ratio(tc, "F59E0B") >= 4.5 for tc in txt_colors), txt_colors

    # Matplotlib dark-mode feedback pill must use dark surface facecolor, not #FFFFFF
    bbox_logs: list[dict[str, object]] = []

    class FakeAx:
        def set(self, **_kw: object) -> None:
            pass

        def axis(self, *_args: object) -> None:
            pass

        def add_patch(self, _p: object) -> None:
            pass

        def text(self, *_args: object, **kwargs: object) -> None:
            if "bbox" in kwargs:
                bbox_logs.append(dict(kwargs))

        def annotate(self, *_args: object, **_kwargs: object) -> None:
            pass

    class FakeFig:
        def __init__(self) -> None:
            self.patch = types.SimpleNamespace(set_facecolor=lambda _c: None)

        def savefig(self, buf: object, **_kwargs: object) -> None:
            Image.new("RGB", (64, 44), (27, 36, 48)).save(buf, format="PNG")

    fake_mpl = types.ModuleType("matplotlib")
    fake_mpl.use = lambda _b: None  # type: ignore[attr-defined]
    fake_plt = types.ModuleType("matplotlib.pyplot")
    fake_plt.rcParams = {}  # type: ignore[attr-defined]
    fake_plt.subplots = lambda **_kw: (FakeFig(), FakeAx())  # type: ignore[attr-defined]
    fake_plt.close = lambda _fig: None  # type: ignore[attr-defined]
    fake_patches = types.ModuleType("matplotlib.patches")
    fake_patches.FancyBboxPatch = lambda *a, **kw: ("box", a, kw)  # type: ignore[attr-defined]
    fake_patches.FancyArrowPatch = lambda *a, **kw: ("arrow", a, kw)  # type: ignore[attr-defined]

    monkeypatch.setitem(sys.modules, "matplotlib", fake_mpl)
    monkeypatch.setitem(sys.modules, "matplotlib.pyplot", fake_plt)
    monkeypatch.setitem(sys.modules, "matplotlib.patches", fake_patches)

    png = mod._render_matplotlib_png(
        "diagram",
        [("0", "In"), ("1", "Core"), ("2", "Out")],
        [("0", "1", ""), ("1", "2", ""), ("2", "1", "Hồi tiếp")],
        pal_dark,
        direction="LR",
    )
    assert png is not None
    fb_texts = [kw for kw in bbox_logs if kw.get("color") == pal_dark["teal"]]
    assert len(fb_texts) == 1
    pill_bg = fb_texts[0]["bbox"]["facecolor"]  # type: ignore[index]
    assert pill_bg == pal_dark["surface"] and pill_bg != "#FFFFFF"
    assert mod._contrast_ratio(pal_dark["teal"], str(pill_bg)) >= 4.5


def test_reverse_declared_dag_dfs_back_edge_and_cycle_handling() -> None:
    """Verify iterative DFS back-edge detection lays out reverse-declared DAGs left-to-right and isolates real cycles."""
    mod = _load_builder_module()

    # Reverse-declared valid DAG: OUT, MID, IN with IN -> MID -> OUT
    rev_layout = mod._layout_layered_graph(
        [("OUT", "Output"), ("MID", "Middle"), ("IN", "Input")],
        [("IN", "MID", ""), ("MID", "OUT", "")],
        "LR",
        720.0,
        420.0,
    )
    assert rev_layout["fb_edges"] == []
    assert len(rev_layout["fwd_edges"]) == 2
    boxes = rev_layout["boxes"]
    assert boxes["IN"][0] < boxes["MID"][0] < boxes["OUT"][0]

    # Reverse-declared graph with an actual feedback cycle OUT -> MID
    cyc_layout = mod._layout_layered_graph(
        [("OUT", "Output"), ("MID", "Middle"), ("IN", "Input")],
        [("IN", "MID", ""), ("MID", "OUT", ""), ("OUT", "MID", "fb")],
        "LR",
        720.0,
        420.0,
    )
    assert cyc_layout["fb_edges"] == [("OUT", "MID", "fb")]
    assert len(cyc_layout["fwd_edges"]) == 2
    assert cyc_layout["boxes"]["IN"][0] < cyc_layout["boxes"]["MID"][0] < cyc_layout["boxes"]["OUT"][0]

    # Pure cycle with no indeg==0 root (fallback to min-order node)
    pure_cyc = mod._layout_layered_graph(
        [("A", "Node A"), ("B", "Node B"), ("C", "Node C")],
        [("A", "B", ""), ("B", "C", ""), ("C", "A", "loop")],
        "TD",
        720.0,
        420.0,
    )
    assert pure_cyc["fb_edges"] == [("C", "A", "loop")]
    assert len(pure_cyc["fwd_edges"]) == 2
    assert pure_cyc["boxes"]["A"][1] < pure_cyc["boxes"]["B"][1] < pure_cyc["boxes"]["C"][1]


def test_matplotlib_arc3_signs_and_aspect_preserving_add_picture(tmp_path: Path, monkeypatch) -> None:
    """Verify Matplotlib arc3 rad=-0.35 (LR) / +0.35 (TD) and aspect-preserving centered add_picture."""
    mod = _load_builder_module()
    arrow_calls: list[dict[str, object]] = []

    class FakeAx:
        def set(self, **_kw: object) -> None:
            pass

        def axis(self, *_args: object) -> None:
            pass

        def add_patch(self, _p: object) -> None:
            pass

        def text(self, *_args: object, **_kwargs: object) -> None:
            pass

        def annotate(self, *_args: object, **_kwargs: object) -> None:
            pass

    class FakeFig:
        def __init__(self) -> None:
            self.patch = types.SimpleNamespace(set_facecolor=lambda _c: None)

        def savefig(self, buf: object, **_kwargs: object) -> None:
            # Wide 4:1 image to clearly detect stretching if aspect ratio isn't preserved
            Image.new("RGB", (800, 200), (244, 247, 249)).save(buf, format="PNG")

    def fake_arrow(*args: object, **kwargs: object) -> tuple[str, object, dict[str, object]]:
        arrow_calls.append(dict(kwargs))
        return ("arrow", args, kwargs)

    fake_mpl = types.ModuleType("matplotlib")
    fake_mpl.use = lambda _b: None  # type: ignore[attr-defined]
    fake_plt = types.ModuleType("matplotlib.pyplot")
    fake_plt.rcParams = {}  # type: ignore[attr-defined]
    fake_plt.subplots = lambda **_kw: (FakeFig(), FakeAx())  # type: ignore[attr-defined]
    fake_plt.close = lambda _fig: None  # type: ignore[attr-defined]
    fake_patches = types.ModuleType("matplotlib.patches")
    fake_patches.FancyBboxPatch = lambda *a, **kw: ("box", a, kw)  # type: ignore[attr-defined]
    fake_patches.FancyArrowPatch = fake_arrow  # type: ignore[attr-defined]

    monkeypatch.setitem(sys.modules, "matplotlib", fake_mpl)
    monkeypatch.setitem(sys.modules, "matplotlib.pyplot", fake_plt)
    monkeypatch.setitem(sys.modules, "matplotlib.patches", fake_patches)

    pal = mod.resolve_palette({"theme": "education"})
    mod._render_matplotlib_png(
        "diagram",
        [("0", "A"), ("1", "B"), ("2", "C")],
        [("0", "1", ""), ("1", "2", ""), ("2", "1", "LR-fb")],
        pal,
        direction="LR",
    )
    assert any(kw.get("connectionstyle") == "arc3,rad=-0.35" for kw in arrow_calls)

    arrow_calls.clear()
    mod._render_matplotlib_png(
        "diagram",
        [("0", "A"), ("1", "B"), ("2", "C")],
        [("0", "1", ""), ("1", "2", ""), ("2", "1", "TD-fb")],
        pal,
        direction="TD",
    )
    assert any(kw.get("connectionstyle") == "arc3,rad=0.35" for kw in arrow_calls)

    deck = {
        "deckName": "Aspect Ratio Test",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Sơ đồ bảo toàn tỉ lệ",
                "type": "diagram",
                "bulletsOnSlide": ["Kiểm tra tỉ lệ ảnh 4:1"],
                "visual": {
                    "kind": "diagram",
                    "altText": "Sơ đồ 4:1",
                    "visualSpec": {
                        "diagram": {
                            "nodes": [{"id": "0", "label": "In"}, {"id": "1", "label": "Out"}],
                            "edges": [{"from": "0", "to": "1"}],
                        }
                    },
                },
            }
        ],
    }
    out_pptx = tmp_path / "aspect.pptx"
    mod.build_pptx(deck, out_pptx)

    with zipfile.ZipFile(out_pptx, "r") as zf:
        s1_root = ET.fromstring(zf.read("ppt/slides/slide1.xml"))
        pic_xfrm = s1_root.find(".//p:pic/p:spPr/a:xfrm", NS)
        assert pic_xfrm is not None
        off = pic_xfrm.find("a:off", NS)
        ext = pic_xfrm.find("a:ext", NS)
        assert off is not None and ext is not None
        cx, cy = int(ext.attrib["cx"]), int(ext.attrib["cy"])
        px, py = int(off.attrib["x"]), int(off.attrib["y"])
        # Preserve natural 800:200 = 4.0 aspect ratio
        assert abs((cx / cy) - 4.0) < 0.02, f"Distorted aspect ratio: {cx}/{cy} = {cx / cy:.3f}"
        # Centered vertically inside (5.22, 1.34, 7.70, 5.40) -> top y > 1.34" (1225296 EMU)
        assert py > int(1.34 * 914400)
        assert px + cx <= int((5.22 + 7.70) * 914400) + 1000
        assert py + cy <= int((1.34 + 5.40) * 914400) + 1000


def test_bare_list_json_root_long_title_and_dense_16row_table(tmp_path: Path) -> None:
    """Verify bare list JSON root normalization, long title h2_pt step-down (24pt/22pt), and 16-row table bounds."""
    mod = _load_builder_module()

    long_68 = "Phân tích chi tiết đặc điểm hệ tuần tự đồng bộ và không đồng bộ trong số"
    long_95 = "Phân tích toàn diện cấu trúc phần tử nhớ flip-flop RS JK D T cùng ký hiệu kích theo mức và theo sườn xung"
    assert 65 < len(long_68) <= 90
    assert len(long_95) > 90

    rows_16 = [[str(r), f"Ký hiệu {r}", f"Mô tả chi tiết trạng thái {r}"] for r in range(1, 17)]
    bare_list_deck = [
        {
            "slideNumber": 1,
            "title": long_68,
            "type": "concept",
            "bulletsOnSlide": ["Nội dung ngắn gọn"],
        },
        {
            "slideNumber": 2,
            "title": long_95,
            "type": "table",
            "bulletsOnSlide": ["Bảng 16 hàng kiểm tra tràn khung"],
            "visual": {
                "kind": "table",
                "altText": "Bảng 16 hàng",
                "visualSpec": {"table": {"columns": ["STT", "Ký hiệu", "Mô tả"], "rows": rows_16}},
            },
        },
    ]

    bare_json = tmp_path / "bare_list.json"
    out_pptx = tmp_path / "bare_list.pptx"
    out_html = tmp_path / "bare_list.html"
    bare_json.write_text(json.dumps(bare_list_deck, ensure_ascii=False, indent=2), encoding="utf-8")

    # Test CLI loader + direct Python calls on bare list root
    proc = subprocess.run(
        [sys.executable, str(SCRIPT_PATH), str(bare_json), "-o", str(out_pptx), "--html", str(out_html)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"stderr: {proc.stderr}"

    mod.build_pptx(bare_list_deck, tmp_path / "direct.pptx")
    mod.build_html(bare_list_deck, tmp_path / "direct.html")

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        s1_root = ET.fromstring(zf.read("ppt/slides/slide1.xml"))
        s2_root = ET.fromstring(zf.read("ppt/slides/slide2.xml"))

        # Title font stepped down to 24pt (2400) for >65 chars and 22pt (2200) for >90 chars
        s1_hdr_sz = [
            int(rpr.attrib["sz"])
            for sp in s1_root.findall(".//p:sp", NS)
            if long_68 in " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
            for rpr in sp.findall(".//a:rPr[@sz]", NS)
        ]
        assert s1_hdr_sz and all(sz == 2400 for sz in s1_hdr_sz), s1_hdr_sz

        s2_hdr_sz = [
            int(rpr.attrib["sz"])
            for sp in s2_root.findall(".//p:sp", NS)
            if long_95 in " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
            for rpr in sp.findall(".//a:rPr[@sz]", NS)
        ]
        assert s2_hdr_sz and all(sz == 2200 for sz in s2_hdr_sz), s2_hdr_sz

        # 16-row table fits cleanly inside 16:9 visual box with compact 10-11pt font and compact cell margins
        gf = s2_root.find(".//p:graphicFrame", NS)
        assert gf is not None
        off = gf.find(".//p:xfrm/a:off", NS)
        ext = gf.find(".//p:xfrm/a:ext", NS)
        assert off is not None and ext is not None
        tbl_bottom_in = (int(off.attrib["y"]) + int(ext.attrib["cy"])) / 914400.0
        assert tbl_bottom_in <= 6.85, f"16-row table overflows slide bottom: {tbl_bottom_in:.2f} in"

        tbl = gf.find(".//a:tbl", NS)
        assert tbl is not None
        tr_list = tbl.findall("./a:tr", NS)
        assert len(tr_list) == 17  # 1 header + 16 rows
        hdr_sizes = [int(r.attrib["sz"]) for r in tr_list[0].findall(".//a:rPr[@sz]", NS)]
        body_sizes = [int(r.attrib["sz"]) for tr in tr_list[1:] for r in tr.findall(".//a:rPr[@sz]", NS)]
        assert hdr_sizes and all(1000 <= sz <= 1100 for sz in hdr_sizes), hdr_sizes
        assert body_sizes and all(1000 <= sz <= 1100 for sz in body_sizes), body_sizes
        for tc_pr in tbl.findall(".//a:tcPr", NS):
            assert int(tc_pr.attrib.get("marT", "0")) <= 27432
            assert int(tc_pr.attrib.get("marB", "0")) <= 27432

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert "s-hdr is-long" in html_text
    assert "s-hdr is-xlong" in html_text
    assert "v-tbl v-tbl-dense" in html_text
    assert "Mô tả chi tiết trạng thái 16" in html_text


def test_v62_layout_override_and_graceful_fallback(tmp_path: Path) -> None:
    """Verify explicit slides[].layout wins first, quiz-card 2x2 renders A-D + reveal, and unsatisfiable layouts fall back."""
    mod = _load_builder_module()
    assert mod._resolve_archetype({"type": "concept", "layout": "cards-grid", "bulletsOnSlide": ["A", "B"]}, False) == "cards-grid"
    assert mod._resolve_archetype({"type": "concept", "layout": "quiz-card", "bulletsOnSlide": ["Khái niệm trơn"]}, False) == "content-split"
    assert (
        mod._resolve_archetype(
            {
                "type": "concept",
                "layout": "comparison-split",
                "bulletsOnSlide": ["Một ý duy nhất"],
            },
            False,
        )
        == "content-split"
    )
    assert mod._resolve_archetype({"type": "concept", "layout": "visual-dominant"}, False) == "content-split"

    deck = {
        "deckName": "Layout Override v6.2",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Khái niệm dạng thẻ 3 cột",
                "type": "concept",
                "layout": "cards-grid",
                "bulletsOnSlide": ["Thẻ 1: Tín hiệu đồng bộ", "Thẻ 2: Cạnh lên", "Thẻ 3: Trạng thái Q"],
            },
            {
                "slideNumber": 2,
                "title": "Quiz trắc nghiệm 2x2",
                "type": "concept",
                "layout": "quiz-card",
                "bulletsOnSlide": [
                    "Cổng nào làm chốt cơ bản?",
                    "A. Hai cổng NOR chéo",
                    "B. Một cổng Buffer",
                    "C. Bộ cộng nửa",
                    "D. Bộ giải mã 3-8",
                ],
                "miniCheck": {"question": "Chọn mạch chốt SR tích cực mức cao", "answer": "A. Hai cổng NOR chéo", "hint": "Khi S=R=1 bị cấm"},
            },
            {
                "slideNumber": 3,
                "title": "Fallback khi thiếu dữ liệu quiz",
                "type": "concept",
                "layout": "quiz-card",
                "bulletsOnSlide": ["Mục 1 giải thích ngắn gọn", "Mục 2 minh họa"],
                "visual": {
                    "kind": "chart",
                    "altText": "Biểu đồ cột",
                    "visualSpec": {"chart": {"labels": ["X", "Y"], "values": [10, 30]}},
                },
            },
        ],
    }
    out_pptx = tmp_path / "layout_override.pptx"
    out_html = tmp_path / "layout_override.html"
    mod.build_pptx(deck, out_pptx)
    mod.build_html(deck, out_html)

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    assert "c-cards c-cols-3" in html_text
    assert "q-cards q-grid-2x2" in html_text
    assert "q-badge'>A</span>" in html_text
    assert "quiz-reveal-bar" in html_text
    assert "is-compact-split" in html_text

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        s2_txt = _all_text(zf.read("ppt/slides/slide2.xml"))
        assert "Hai cổng NOR chéo" in s2_txt
        assert "Speaker Notes" in s2_txt


def test_v62_author_svg_html_and_pptx_svgblip_and_sanitization(tmp_path: Path, capsys) -> None:
    """Verify safe visual.svg -> HTML data:image/svg+xml & PPTX a:svgBlip + PNG fallback, and unsafe SVG rejection."""
    from pptx import Presentation

    mod = _load_builder_module()
    safe_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">'
        '<rect x="20" y="20" width="600" height="320" rx="12" fill="#E6F4F1" stroke="#0F766E" stroke-width="4"/>'
        '<path d="M60 220 H180 V120 H300 V220 H420 V120 H560" fill="none" stroke="#1E3A5F" stroke-width="5"/>'
        '<text x="320" y="72" text-anchor="middle" font-size="22" font-weight="700" fill="#0F172A">Xung Clock CLK</text>'
        "</svg>"
    )
    unsafe_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" onload="alert(1)">'
        "<script>alert(1)</script><foreignObject width='100' height='50'/>"
        '<rect width="100" height="100" fill="image-set(url(#x) 1x)"/></svg>'
    )
    deck = {
        "deckName": "SVG Author Test",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Dạng sóng Clock tự vẽ",
                "type": "diagram",
                "layout": "visual-dominant",
                "bulletsOnSlide": ["Cạnh lên kích hoạt FF"],
                "visual": {
                    "kind": "circuit",
                    "caption": "Hình 1: Giản đồ xung Clock",
                    "altText": "Sóng vuông CLK tần số đều",
                    "svg": safe_svg,
                },
            },
            {
                "slideNumber": 2,
                "title": "SVG nguy hiểm bị từ chối và fallback",
                "type": "flowchart",
                "bulletsOnSlide": ["Fallback về visualSpec"],
                "visual": {
                    "kind": "flowchart",
                    "altText": "Lưu đồ fallback",
                    "svg": unsafe_svg,
                    "visualSpec": {
                        "flowchart": {
                            "nodes": [{"id": "n1", "label": "An toàn 1"}, {"id": "n2", "label": "An toàn 2"}],
                            "edges": [{"from": "n1", "to": "n2"}],
                        }
                    },
                },
            },
        ],
    }
    out_html = tmp_path / "svg_test.html"
    out_pptx = tmp_path / "svg_test.pptx"
    mod.build_html(deck, out_html)
    err_html = capsys.readouterr().err
    assert "visual.svg" in err_html
    assert "falling back" in err_html

    mod._WARNED.clear()
    mod.build_pptx(deck, out_pptx)
    err_pptx = capsys.readouterr().err
    assert "cairosvg unavailable" in err_pptx
    assert "falling back" in err_pptx

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
    m = re.search(r"<img class='visual-svg-img' src='data:image/svg\+xml;base64,([^']+)'", html_text)
    assert m is not None
    decoded = base64.b64decode(m.group(1)).decode("utf-8")
    assert "Xung Clock CLK" in decoded
    assert "alert(1)" not in html_text
    assert "<script>alert" not in html_text
    assert "An toàn 1" in html_text

    prs = Presentation(str(out_pptx))
    assert prs.core_properties.author == "Lecture Slide Architect v6.3.0"
    assert len(prs.slides) == 2

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        names = zf.namelist()
        svg_members = [n for n in names if n.startswith("ppt/media/") and n.endswith(".svg")]
        assert len(svg_members) == 1
        assert "Xung Clock CLK" in zf.read(svg_members[0]).decode("utf-8")
        assert "image/svg+xml" in zf.read("[Content_Types].xml").decode("utf-8")
        s1_xml = zf.read("ppt/slides/slide1.xml").decode("utf-8")
        assert "http://schemas.microsoft.com/office/drawing/2016/SVG/main" in s1_xml
        assert "svgBlip" in s1_xml
        assert "An toàn 2" in _all_text(zf.read("ppt/slides/slide2.xml"))
        for member in names:
            if member.endswith(".xml") or member.endswith(".rels"):
                ET.fromstring(zf.read(member))


def test_v62_image_file_priority_traversal_rejection_and_missing_fallback(tmp_path: Path, capsys) -> None:
    """Verify safe relative visual.imageFile embeds PNG, ../ traversal is rejected, and missing files fall back."""
    mod = _load_builder_module()
    assets = tmp_path / "assets"
    assets.mkdir()
    img_path = assets / "gate.png"
    Image.new("RGB", (240, 120), (30, 58, 95)).save(img_path, format="PNG")
    outside_path = tmp_path.parent / "outside_escape_test.png"
    Image.new("RGB", (80, 80), (200, 10, 10)).save(outside_path, format="PNG")

    try:
        deck = {
            "deckName": "ImageFile Test",
            "slides": [
                {
                    "slideNumber": 1,
                    "title": "Ảnh PNG hợp lệ",
                    "type": "diagram",
                    "bulletsOnSlide": ["Nhúng ảnh thực tế"],
                    "visual": {"kind": "image", "altText": "Sơ đồ cổng PNG", "imageFile": "assets/gate.png"},
                },
                {
                    "slideNumber": 2,
                    "title": "Từ chối đường dẫn cha ../",
                    "type": "concept",
                    "bulletsOnSlide": ["Chặn traversal"],
                    "visual": {
                        "kind": "chart",
                        "altText": "Biểu đồ dự phòng",
                        "imageFile": f"../{outside_path.name}",
                        "visualSpec": {"chart": {"labels": ["An toàn"], "values": [42]}},
                    },
                },
                {
                    "slideNumber": 3,
                    "title": "Ảnh không tồn tại -> fallback",
                    "type": "flowchart",
                    "bulletsOnSlide": ["Fallback mượt mà"],
                    "visual": {
                        "kind": "flowchart",
                        "altText": "Lưu đồ fallback",
                        "imageFile": "assets/missing_photo.png",
                        "visualSpec": {
                            "flowchart": {
                                "nodes": [{"id": "a", "label": "Bước X"}, {"id": "b", "label": "Bước Y"}],
                                "edges": [{"from": "a", "to": "b"}],
                            }
                        },
                    },
                },
            ],
        }
        out_html = tmp_path / "img.html"
        out_pptx = tmp_path / "img.pptx"
        mod.build_html(deck, out_html, base_dir=tmp_path)
        err_html = capsys.readouterr().err
        assert ".." in err_html
        assert "not found" in err_html

        mod.build_pptx(deck, out_pptx, base_dir=tmp_path)
        _ = capsys.readouterr().err

        html_text = out_html.read_text(encoding="utf-8")
        _assert_strict_sha256_csp(html_text)
        m = re.search(r"<img class='visual-img' src='data:image/png;base64,([^']+)'", html_text)
        assert m is not None
        assert base64.b64decode(m.group(1)) == img_path.read_bytes()
        assert "Bước X" in html_text and "Bước Y" in html_text

        with zipfile.ZipFile(out_pptx, "r") as zf:
            assert zf.testzip() is None
            media_blobs = [zf.read(n) for n in zf.namelist() if n.startswith("ppt/media/")]
            assert img_path.read_bytes() in media_blobs
            assert outside_path.read_bytes() not in media_blobs
            assert "Bước Y" in _all_text(zf.read("ppt/slides/slide3.xml"))
    finally:
        outside_path.unlink(missing_ok=True)


def test_v62_diagram_legibility_and_feedback_label_clearance(tmp_path: Path) -> None:
    """Verify node text >=16 in HTML SVG & PPTX and curved feedback labels stay clear of adjacent node boxes."""
    mod = _load_builder_module()
    sr_visual = {
        "kind": "diagram",
        "altText": "Chốt SR ghép chéo 2 cổng NOR",
        "visualSpec": {
            "diagram": {
                "direction": "LR",
                "nodes": [
                    {"id": "S", "label": "Ngõ vào S"},
                    {"id": "NOR1", "label": "Cổng NOR 1"},
                    {"id": "Q", "label": "Ngõ ra Q"},
                    {"id": "NOR2", "label": "Cổng NOR 2"},
                ],
                "edges": [
                    {"from": "S", "to": "NOR1"},
                    {"from": "NOR1", "to": "Q", "label": "Trạng thái"},
                    {"from": "Q", "to": "NOR2"},
                    {"from": "NOR2", "to": "NOR1", "label": "Hồi tiếp"},
                ],
            }
        },
    }
    svg_out = mod._svg_diagram(sr_visual, "diagram", mod.resolve_palette({}, None, None), 1, wide=True)
    node_groups = re.findall(r"<g class='svg-node'>([\s\S]*?)</g>", svg_out)
    assert len(node_groups) == 4
    node_sizes = [float(s) for grp in node_groups for s in re.findall(r"font-size='([\d.]+)'", grp)]
    assert node_sizes and min(node_sizes) >= 16.0, node_sizes

    nodes, edges, _, direction = mod._extract_graph_meta(sr_visual, "diagram")
    layout = mod._layout_layered_graph(nodes, edges, direction, 960.0, 400.0)
    boxes = layout["boxes"]
    pill_boxes = [
        (float(m.group(1)), float(m.group(2)), float(m.group(3)), float(m.group(4)))
        for m in re.finditer(
            r"class='svg-pill'[^>]*>\s*<rect x='([\d.-]+)' y='([\d.-]+)' width='([\d.-]+)' height='([\d.-]+)'",
            svg_out,
        )
    ]
    assert pill_boxes
    for px, py, pw, ph in pill_boxes:
        assert not mod._rect_hits_boxes(px + pw / 2.0, py + ph / 2.0, pw, ph, boxes)

    out_pptx = tmp_path / "feedback_clear.pptx"
    mod.build_pptx(
        {
            "deckName": "SR Latch Legibility",
            "slides": [{"slideNumber": 1, "title": "Chốt SR NOR", "type": "diagram", "bulletsOnSlide": ["Ghép chéo"], "visual": sr_visual}],
        },
        out_pptx,
    )
    with zipfile.ZipFile(out_pptx, "r") as zf:
        s1_root = ET.fromstring(zf.read("ppt/slides/slide1.xml"))
        node_rects = []
        fb_rects = []
        node_fonts = []
        for sp in s1_root.findall(".//p:sp", NS):
            txt = " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text).strip()
            off = sp.find(".//p:spPr/a:xfrm/a:off", NS)
            ext = sp.find(".//p:spPr/a:xfrm/a:ext", NS)
            if off is None or ext is None:
                continue
            rect = (int(off.attrib["x"]), int(off.attrib["y"]), int(ext.attrib["cx"]), int(ext.attrib["cy"]))
            if txt in ("Ngõ vào S", "Cổng NOR 1", "Ngõ ra Q", "Cổng NOR 2"):
                node_rects.append(rect)
                node_fonts.extend(int(r.attrib["sz"]) for r in sp.findall(".//a:rPr[@sz]", NS))
            elif txt == "Hồi tiếp":
                fb_rects.append(rect)
        assert node_fonts and min(node_fonts) >= 1600, node_fonts
        assert fb_rects and len(node_rects) == 4
        fx, fy, fw, fh = fb_rects[0]
        for nx, ny, nw, nh in node_rects:
            overlap = (fx < nx + nw and fx + fw > nx and fy < ny + nh and fy + fh > ny)
            assert not overlap, f"Feedback pill {(fx, fy, fw, fh)} overlaps node {(nx, ny, nw, nh)}"


def test_v62_clamp_pt_redos_resilience() -> None:
    """Verify _clamp_pt rejects adversarial long whitespace strings in <100ms (ReDoS check)."""
    mod = _load_builder_module()
    t0 = time.perf_counter()
    res = mod._clamp_pt("1" + " " * 50000 + "x", 8.0, 48.0, 14.0)
    elapsed = time.perf_counter() - t0
    assert res == 14.0
    assert elapsed < 0.1, f"_clamp_pt took {elapsed:.3f}s on adversarial input"


def test_v621_svg_quoted_fragment_urls_and_quote_aware_header() -> None:
    """[C-P1.2] Verify url('#g1') / style='fill:url(\"#g1\")' pass, external url() fails, and <SVG aria-label='Vin -> Vout'> parses cleanly."""
    mod = _load_builder_module()

    quoted_frag_svg = (
        '<SVG aria-label="Vin -> Vout" xmlns = "http://www.w3.org/2000/svg" '
        'xmlns:xlink = "http://www.w3.org/1999/xlink" viewBox="0 0 240 120">'
        '<defs><linearGradient id="g1"><stop offset="0%" stop-color="#0F766E"/></linearGradient>'
        '<g id="pin"><circle cx="12" cy="12" r="4"/></g></defs>'
        '<rect x="10" y="10" width="220" height="100" fill="url(\'#g1\')" style=\'stroke:url("#g1")\'/>'
        '<use xlink:href="#pin" x="20" y="20"/>'
        '<text x="120" y="68" font-size="18">Vin -&gt; Vout</text>'
        "</SVG>"
    )
    errs, warns = mod._svg_check(quoted_frag_svg)
    assert errs == [] and warns == []
    sanitized = mod._sanitize_svg(quoted_frag_svg)
    assert sanitized is not None
    assert sanitized.startswith("<svg ")
    assert sanitized.endswith("</svg>")
    assert sanitized.count("xmlns") == 2  # single xmlns + single xmlns:xlink (no duplicates)
    ET.fromstring(sanitized)

    no_xmlns_arrow_svg = (
        '<SVG aria-label="Vin -> Vout" viewBox="0 0 200 100">'
        '<rect width="180" height="80" fill="url(\'#g1\')"/>'
        "</SVG>"
    )
    sanitized_injected = mod._sanitize_svg(no_xmlns_arrow_svg)
    assert sanitized_injected is not None
    ET.fromstring(sanitized_injected)

    for bad_url_svg in (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="url(\'https://evil.example/a.svg#g1\')"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect style="fill: url (https://evil.example/a.png)"/></svg>',
        '<svg aria-label="Vin -> Vout" onload="alert(1)" viewBox="0 0 100 100"/>',
    ):
        b_errs, _ = mod._svg_check(bad_url_svg)
        assert b_errs, f"Expected _svg_check failure for {bad_url_svg}"
        assert mod._sanitize_svg(bad_url_svg) is None


def test_v621_svg_redos_50k_unclosed_lt_and_use_under_50ms() -> None:
    """[S-P1.2] Verify 50k unclosed '<' and '<use ' run in <25ms on regexes and <50ms in _svg_check."""
    mod = _load_builder_module()

    for label, payload in (("50k <", "<" * 50_000), ("50k <use ", "<use " * 50_000)):
        t0 = time.perf_counter()
        _ = mod._SVG_TAG_RE.findall(payload)
        _ = mod._SVG_USE_TAG_RE.findall(payload)
        dt_re_ms = (time.perf_counter() - t0) * 1000.0
        assert dt_re_ms < 25.0, f"Regex scan on {label} took {dt_re_ms:.2f}ms"

        t1 = time.perf_counter()
        errs, _ = mod._svg_check(payload)
        dt_chk_ms = (time.perf_counter() - t1) * 1000.0
        assert errs and "bytes" in errs[0]
        assert dt_chk_ms < 25.0, f"_svg_check on {label} took {dt_chk_ms:.2f}ms"

    # Also test <=16 KiB adversarial unclosed tags inside the byte cap
    for sub_payload in ("<" * 16_000, "<use " * 3_200):
        t2 = time.perf_counter()
        errs_sub, _ = mod._svg_check(sub_payload)
        dt_sub_ms = (time.perf_counter() - t2) * 1000.0
        assert errs_sub
        assert dt_sub_ms < 25.0, f"In-cap _svg_check took {dt_sub_ms:.2f}ms"


def test_v621_css_obfuscation_cairosvg_url_fetcher_and_use_dag_amplification(monkeypatch) -> None:
    """[S-P1.3 & P2-2] Verify CSS comment/escape normalization, style child element ban, cairosvg url_fetcher, and <use> DAG checks."""
    mod = _load_builder_module()

    assert "import" in mod._normalize_css_for_check(r"/*comment*/ @\69 mport 'https://x';")
    assert "import" in mod._normalize_css_for_check(r"@i\mport 'https://x';")

    css_bypass_svgs = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>/*c*/ @\\69mport "https://evil.example/x.css";</style></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style><![CDATA[ /*c*/ @\\69 mport url("https://evil.example/x.css"); ]]></style></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect style="background: u\\72 l(/*x*/https://evil.example/p.png)"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect style="fill: im\\61ge-set(url(#a) 1x)"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect style="width: exp\\72 ession(alert(1))"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect style="background: jav\\61 script:alert(1)"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="&#x75;&#x72;&#x6c;(https://evil.example/x.svg)"/></svg>',
    ]
    for bad_svg in css_bypass_svgs:
        errs, _ = mod._svg_check(bad_svg)
        assert errs, f"Expected _svg_check CSS rejection for: {bad_svg}"
        assert mod._sanitize_svg(bad_svg) is None

    # Child element inside <style> must be rejected by _sanitize_svg even if text looks benign
    style_child_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        "<style><desc>child</desc>.cls { fill: #0F766E; }</style></svg>"
    )
    assert mod._sanitize_svg(style_child_svg) is None

    # <use> amplification vectors: <defs><use>, <symbol><use>, chained <use>, and >64 <use>
    use_amp_svgs = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><g id="a"><rect width="5" height="5"/></g><g id="b"><use href="#a"/></g></defs><use href="#b"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><symbol id="s"><use href="#a"/></symbol></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g id="g0"><rect width="5" height="5"/></g><g id="g1"><use href="#g0"/></g><use href="#g1"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><rect id="r" width="2" height="2"/></defs>'
        + "".join(f'<use href="#r" x="{i}"/>' for i in range(65))
        + "</svg>",
    ]
    for amp_svg in use_amp_svgs:
        errs, _ = mod._svg_check(amp_svg)
        assert errs, f"Expected _svg_check <use> amplification error for: {amp_svg[:120]}"
        assert mod._sanitize_svg(amp_svg) is None

    # Legitimate flat <use href="#icon"> outside <defs>/<symbol> still passes
    ok_use_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        '<defs><g id="gate"><rect width="20" height="20"/></g></defs>'
        '<use href="#gate" x="10" y="10"/><use href="#gate" x="50" y="10"/></svg>'
    )
    assert mod._svg_check(ok_use_svg) == ([], [])
    assert mod._sanitize_svg(ok_use_svg) is not None

    # Verify _deny_svg_fetch and cairosvg url_fetcher wiring + legacy TypeError fallback
    with pytest.raises(ValueError, match="external fetch blocked"):
        mod._deny_svg_fetch("https://evil.example/ssrf.png")

    captured_fetchers: list[object] = []
    sample_png = mod._solid_png(16, 9, (15, 118, 110))
    pal = mod.resolve_palette({})

    fake_cairo = types.ModuleType("cairosvg")

    def fake_svg2png_modern(*, bytestring: bytes, output_width: int = 1600, url_fetcher: object = None) -> bytes:
        assert bytestring and output_width == 1600
        captured_fetchers.append(url_fetcher)
        assert callable(url_fetcher)
        with pytest.raises(ValueError, match="external fetch blocked"):
            url_fetcher("https://evil.example/fetch.svg")
        return sample_png

    fake_cairo.svg2png = fake_svg2png_modern  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "cairosvg", fake_cairo)
    png_bytes, is_exact = mod._svg_fallback_png(ok_use_svg, "Cap", pal)
    assert is_exact is True and png_bytes == sample_png
    assert captured_fetchers == [mod._deny_svg_fetch]

    # Legacy cairosvg without url_fetcher kwarg falls back on TypeError cleanly
    def fake_svg2png_legacy(*, bytestring: bytes, output_width: int = 1600) -> bytes:
        assert bytestring and output_width == 1600
        return sample_png

    fake_cairo.svg2png = fake_svg2png_legacy  # type: ignore[attr-defined]
    png_legacy, exact_legacy = mod._svg_fallback_png(ok_use_svg, "Cap", pal)
    assert exact_legacy is True and png_legacy == sample_png


def test_v621_corrupt_and_oversized_images_blank_half_slide_fix_and_depth_guard(
    tmp_path: Path, capsys
) -> None:
    """[P2-3, P2-4 & Sec P2-3/P2-4] Verify 4-byte .jpg & oversized PNG rejection, add_picture try/except, full-width fallback, and depth >64."""
    import struct as _struct
    import zlib as _zlib

    mod = _load_builder_module()
    mod._WARNED.clear()

    corrupt_jpg = tmp_path / "corrupt4.jpg"
    corrupt_jpg.write_bytes(b"\xff\xd8\xff\xe0")

    def _hdr_only_png(w: int, h: int) -> bytes:
        ihdr = _struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
        crc = _zlib.crc32(b"IHDR" + ihdr) & 0xFFFFFFFF
        return b"\x89PNG\r\n\x1a\n" + _struct.pack(">I", 13) + b"IHDR" + ihdr + _struct.pack(">I", crc)

    oversized_dim_png = tmp_path / "oversized_dim.png"
    oversized_dim_png.write_bytes(_hdr_only_png(10000, 100))

    oversized_mp_png = tmp_path / "oversized_mp.png"
    oversized_mp_png.write_bytes(_hdr_only_png(6000, 5000))  # 30MP > 25MP

    # IHDR-dimension-valid PNG (64x64) with invalid PNG color_type=99 so sl.shapes.add_picture raises and falls back cleanly
    bad_idat_png = tmp_path / "corrupt_idat.png"
    bad_ihdr = _struct.pack(">IIBBBBB", 64, 64, 8, 99, 0, 0, 0)
    bad_crc = _zlib.crc32(b"IHDR" + bad_ihdr) & 0xFFFFFFFF
    bad_idat_png.write_bytes(b"\x89PNG\r\n\x1a\n" + _struct.pack(">I", 13) + b"IHDR" + bad_ihdr + _struct.pack(">I", bad_crc))

    for bad_rel in ("corrupt4.jpg", "oversized_dim.png", "oversized_mp.png"):
        target, errs, warns = mod._check_image_file(bad_rel, tmp_path)
        assert target is None and errs and not warns, f"Expected rejection for {bad_rel}: {errs}"

    # Deck where S1 has rejected SVG + kind='text', S2 has corrupt 4-byte jpg + kind='', S3 has corrupt_idat.png + kind='image'
    deck = {
        "deckName": "Resilience v6.2.1",
        "slides": [
            {
                "slideNumber": 1,
                "title": "SVG lỗi trên kind=text mở rộng toàn trang",
                "type": "concept",
                "bulletsOnSlide": ["Cột chữ không được chừa trống nửa phải khi SVG bị từ chối"],
                "visual": {"kind": "text", "svg": "<svg><script>alert(1)</script></svg>"},
            },
            {
                "slideNumber": 2,
                "title": "Ảnh 4 byte hỏng mở rộng toàn trang",
                "type": "concept",
                "bulletsOnSlide": ["Cột chữ mở rộng toàn chiều ngang khi ảnh lỗi và không có visualSpec"],
                "visual": {"imageFile": "corrupt4.jpg"},
            },
            {
                "slideNumber": 3,
                "title": "Ảnh hỏng IDAT không làm sập add_picture",
                "type": "diagram",
                "bulletsOnSlide": ["Bắt ngoại lệ add_picture và fallback an toàn"],
                "visual": {"kind": "image", "altText": "Ảnh dự phòng an toàn", "imageFile": "corrupt_idat.png"},
            },
        ],
    }
    out_pptx = tmp_path / "resilience.pptx"
    out_html = tmp_path / "resilience.html"
    mod.build_pptx(deck, out_pptx, base_dir=tmp_path)
    mod.build_html(deck, out_html, base_dir=tmp_path)
    stderr_out = capsys.readouterr().err
    assert "corrupt4.jpg" in stderr_out
    assert "Failed to embed picture into PPTX" in stderr_out

    with zipfile.ZipFile(out_pptx, "r") as zf:
        assert zf.testzip() is None
        for slide_idx, needle in ((1, "Cột chữ không được"), (2, "Cột chữ mở rộng")):
            sr = ET.fromstring(zf.read(f"ppt/slides/slide{slide_idx}.xml"))
            widths = [
                int(sp.find(".//p:spPr/a:xfrm/a:ext", NS).attrib["cx"])
                for sp in sr.findall(".//p:sp", NS)
                if needle in " ".join(t.text for t in sp.findall(".//a:t", NS) if t.text)
            ]
            assert widths and widths[0] > 10_000_000, f"Slide {slide_idx} left half-blank: {widths}"
        assert "Ảnh dự phòng an toàn" in _all_text(zf.read("ppt/slides/slide3.xml"))

    html_text = out_html.read_text(encoding="utf-8")
    assert html_text.count("s-body s-single") == 2

    # JSON nesting depth > 64 rejected cleanly in Python API and CLI main()
    deep: object = "leaf"
    for _ in range(70):
        deep = [deep]
    deep_deck = {"slides": [{"slideNumber": 1, "title": "Deep", "extra": deep}]}
    with pytest.raises(ValueError, match="depth"):
        mod.build_pptx(deep_deck, tmp_path / "deep.pptx")
    deep_json = tmp_path / "deep.json"
    deep_json.write_text(json.dumps(deep_deck), encoding="utf-8")
    rc = mod.main([str(deep_json), "-o", str(tmp_path / "deep_cli.pptx")])
    assert rc == 2


def test_v621_tree_and_process_node_label_allowance() -> None:
    """Verify 22-26 char Vietnamese labels like 'JK-FF (Khử trạng thái)' wrap cleanly without cutting at 18 chars."""
    mod = _load_builder_module()
    pal = mod.resolve_palette({})
    tree_vis = {
        "kind": "tree",
        "altText": "Cây phân loại Flip-Flop",
        "visualSpec": {
            "tree": {
                "root": "Phần tử nhớ Flip-Flop",
                "children": [
                    {"label": "RS-FF (Cơ bản)"},
                    {"label": "JK-FF (Khử trạng thái)"},
                    {"label": "JK-FF (Khử trạng thái cấm)"},
                    {"label": "D-FF (Trễ dữ liệu)"},
                    {"label": "T-FF (Đếm lật)"},
                    {"label": "Chốt đồng bộ mức"},
                ],
            }
        },
    }
    svg_tree = mod._svg_tree(tree_vis, pal, 1, wide=False)
    assert "…" not in svg_tree
    assert "JK-FF" in svg_tree and "trạng thái)" in svg_tree and "trạng thái cấm)" in svg_tree

    proc_vis = {
        "kind": "process",
        "altText": "Quy trình 4 bước",
        "visualSpec": {
            "process": {
                "direction": "LR",
                "steps": [
                    "Thiết lập ngõ vào J, K",
                    "JK-FF (Khử trạng thái)",
                    "Kích cạnh xung Clock",
                    "Chốt ngõ ra Q kế tiếp",
                ],
            }
        },
    }
    svg_proc = mod._svg_process(proc_vis, pal, 2, wide=False)
    assert "…" not in svg_proc
    assert "trạng thái)" in svg_proc


def test_v630_p1_1_sequential_numbered_answers_preserve_equations() -> None:
    """P1-1: '2. C – 2³ = 8. 3. A – Vòng hồi tiếp.' splits into 3 clean items with '2³ = 8.' intact."""
    mod = _load_builder_module()
    raw = "1. B – Không đồng bộ chỉ cấp CLK cho tầng đầu. 2. C – 2³ = 8. 3. A – Vòng hồi tiếp."
    items = mod._parse_sequential_numbered_items(raw)
    assert items == [
        (1, "B – Không đồng bộ chỉ cấp CLK cho tầng đầu.", "1. B – Không đồng bộ chỉ cấp CLK cho tầng đầu."),
        (2, "C – 2³ = 8.", "2. C – 2³ = 8."),
        (3, "A – Vòng hồi tiếp.", "3. A – Vòng hồi tiếp."),
    ]
    parsed = mod._parse_minicheck_answers({"answer": raw})
    assert parsed["items"] == [
        "1. B – Không đồng bộ chỉ cấp CLK cho tầng đầu.",
        "2. C – 2³ = 8.",
        "3. A – Vòng hồi tiếp.",
    ]


def test_v630_interactive_slides_export_and_cli_engines(tmp_path: Path, monkeypatch) -> None:
    """Verify 4-marker export, standalone CLI export, mock interactive-slides build, and missing-engine error."""
    mod = _load_builder_module()
    deck = {
        "deckName": "Bài 4 – Hệ tuần tự",
        "slides": [
            {
                "slideNumber": 1,
                "title": "Hệ tuần tự <Demo>",
                "type": "title",
                "layout": "hero-cover",
                "bulletsOnSlide": ["Học viện Hải quân – CĐR 1"],
                "speakerNotes": "Giới thiệu bài giảng hôm nay với ví dụ xung đồng hồ và phần tử nhớ.",
            },
            {
                "slideNumber": 2,
                "title": "Kiểm tra trắc nghiệm",
                "type": "quiz",
                "layout": "quiz-card",
                "bulletsOnSlide": [
                    "1. Số trạng thái 3 Flip-Flop?",
                    "2. Đặc trưng mạch dãy?",
                ],
                "miniCheck": {
                    "question": "Kiểm tra nhanh",
                    "answer": "1. C – 2³ = 8. 2. A – Hồi tiếp từ ngõ ra về ngõ vào.",
                },
                "visual": {
                    "kind": "table",
                    "altText": "Bảng lựa chọn A/B/C/D",
                    "visualSpec": {
                        "table": {
                            "columns": ["Câu", "A", "B", "C", "D"],
                            "rows": [
                                ["1", "4", "6", "8", "16"],
                                ["2", "Hồi tiếp", "Không nhớ", "Tĩnh", "Ký sinh"],
                            ],
                        }
                    },
                },
                "sources": ["Giáo trình Kỹ thuật số, tr. 55"],
                "speakerNotes": "Các em phân tích từng câu hỏi trên màn hình theo bảng chân lý.",
            },
            {
                "slideNumber": 3,
                "title": "Xung Clock CLK",
                "type": "diagram",
                "layout": "visual-dominant",
                "bulletsOnSlide": ["Kích cạnh dương tại ngõ vào CK"],
                "visual": {
                    "kind": "circuit",
                    "altText": "Sơ đồ khối mạch dãy",
                    "svg": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 200'><rect width='400' height='200' fill='#FFFFFF'/></svg>",
                },
                "sources": ["Giáo trình Kỹ thuật số, tr. 56"],
                "speakerNotes": "Quan sát cạnh lên xung đồng hồ điều khiển toàn mạch.",
            },
        ],
    }

    content, info = mod.format_interactive_slides_content(deck)
    assert info["profile"] == "hvhq"
    assert info["quizzes"] == 2
    assert "@@META@@" in content
    assert "@@TITLE@@\nBài 4 – Hệ tuần tự\n" in content  # raw unescaped title
    assert "@@THEME_OVERRIDE@@" in content
    assert "@@SLIDES@@" in content
    assert "2³ = 8." in content
    assert "data-widget=\"random-picker\"" in content
    slides_region = content.split("@@SLIDES@@", 1)[1]
    # Zero inline hex in style= attributes on <section> (excluding <svg> data URI / tags)
    assert not re.search(r"style=(?:'[^']*#[0-9a-fA-F]{3,8}[^']*'|\"[^\"]*#[0-9a-fA-F]{3,8}[^\"]*\")", slides_region)
    # Every quiz section has <= 1 exercise widget
    for sec in re.findall(r"<section\b[^>]*>[\s\S]*?</section>", slides_region):
        assert len(re.findall(r'data-widget="quiz"', sec)) <= 1
    assert "Tổng kết" in slides_region

    deck_json = tmp_path / "deck.json"
    deck_json.write_text(json.dumps(deck, ensure_ascii=False), encoding="utf-8")

    # 1. Standalone --interactive-slides works even without python-pptx when -o is omitted
    content_out = tmp_path / "out.content.md"
    rc_export = mod.main([str(deck_json), "--interactive-slides", str(content_out)])
    assert rc_export == 0
    assert content_out.is_file() and "@@SLIDES@@" in content_out.read_text(encoding="utf-8")

    # 2. --html-engine builtin renders zero-CDN CSP fallback without interactive-slides
    builtin_html = tmp_path / "builtin.html"
    rc_builtin = mod.main([str(deck_json), "--html", str(builtin_html), "--html-engine", "builtin"])
    assert rc_builtin == 0
    _assert_strict_sha256_csp(builtin_html.read_text(encoding="utf-8"))

    # 3. Mock interactive-slides repo dir with scripts/build.mjs + validate.mjs + check_logic.mjs
    mock_is = tmp_path / "mock-interactive-slides"
    (mock_is / "scripts").mkdir(parents=True)
    log_file = tmp_path / "mock_calls.log"
    (mock_is / "scripts" / "build.mjs").write_text(
        "import fs from 'node:fs';\n"
        "const args = process.argv.slice(2);\n"
        "const out = args[args.indexOf('--out') + 1];\n"
        "const cpath = args[args.indexOf('--content') + 1];\n"
        f"fs.appendFileSync({json.dumps(str(log_file))}, 'build:' + args.join(' ') + '\\n');\n"
        "fs.writeFileSync(out, '<!DOCTYPE html><html><body>' + fs.readFileSync(cpath,'utf8') + '</body></html>');\n",
        encoding="utf-8",
    )
    (mock_is / "scripts" / "validate.mjs").write_text(
        f"import fs from 'node:fs'; fs.appendFileSync({json.dumps(str(log_file))}, 'validate:' + process.argv.slice(2).join(' ') + '\\n');\n",
        encoding="utf-8",
    )
    (mock_is / "scripts" / "check_logic.mjs").write_text(
        f"import fs from 'node:fs'; fs.appendFileSync({json.dumps(str(log_file))}, 'check_logic:' + process.argv.slice(2).join(' ') + '\\n');\n",
        encoding="utf-8",
    )
    is_html = tmp_path / "is_slides.html"
    rc_is = mod.main(
        [
            str(deck_json),
            "--html",
            str(is_html),
            "--html-engine",
            "interactive-slides",
            "--interactive-slides-dir",
            str(mock_is),
            "--strict",
        ]
    )
    assert rc_is == 0
    assert "@@SLIDES@@" in is_html.read_text(encoding="utf-8")
    calls_txt = log_file.read_text(encoding="utf-8")
    assert "build:" in calls_txt and "--strict" in calls_txt and "validate:" in calls_txt and "check_logic:" in calls_txt

    # 4. --html-engine interactive-slides fails cleanly (exit 2) when missing
    monkeypatch.delenv("INTERACTIVE_SLIDES_DIR", raising=False)
    rc_missing = mod.main(
        [
            str(deck_json),
            "--html",
            str(tmp_path / "missing.html"),
            "--html-engine",
            "interactive-slides",
            "--interactive-slides-dir",
            str(tmp_path / "does-not-exist"),
        ]
    )
    assert rc_missing == 2


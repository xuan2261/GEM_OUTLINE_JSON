"""Pytest suite for skills/lecture-slide-architect/scripts/build_pptx_mini.py."""
from __future__ import annotations

import base64
import hashlib
import html
import importlib.util
import json
import re
import subprocess
import sys
import types
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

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

        # Every bullet paragraph across all 10 slides must have sz >= 1800 (>=18pt)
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
        assert all(sz >= 1800 for sz in bullet_sizes), f"Found bullet <18pt: {min(bullet_sizes)}"

    html_text = out_html.read_text(encoding="utf-8")
    _assert_strict_sha256_csp(html_text)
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

        # Slide 2: ALL 6 flowchart nodes rendered + dense >5 bullets downscaled to 18pt (sz == 1800)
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
        assert all(sz == 1800 for sz in s2_bullet_sz), f"Dense 6-bullet slide expected 18pt (1800): {s2_bullet_sz}"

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

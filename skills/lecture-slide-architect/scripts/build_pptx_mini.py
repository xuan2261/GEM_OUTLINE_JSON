#!/usr/bin/env python3
"""Zero-internet PPTX & offline HTML builder + stdlib linter (Lecture Slide Architect v6.3.0).

CLI:
  python3 build_pptx_mini.py <deck.json> [-o output.pptx] [--html output.html] [--theme education]
  python3 build_pptx_mini.py <deck.json> --interactive-slides content.md [--html output.html]
  python3 build_pptx_mini.py <deck.json> --lint-only [--strict] [--session-minutes 45|90]

`--lint-only`, `--interactive-slides`, and `--html` need only the Python standard library.
Visual render priority: visual.svg -> visual.imageFile -> visual.visualSpec -> text fallback.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import html
import io
import json
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
import textwrap
import unicodedata
import zlib
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

try:  # python-pptx is only required for PPTX output (HTML + --lint-only are stdlib-only)
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
    from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
    from pptx.oxml.xmlchemy import OxmlElement
    from pptx.util import Inches, Pt

    _HAVE_PPTX = True
except Exception:  # pragma: no cover - exercised only on machines without python-pptx
    _HAVE_PPTX = False

    class _MissingPptx:
        def __getattr__(self, _name: str) -> None:
            return None

        def __call__(self, *_a: Any, **_k: Any) -> None:
            raise RuntimeError("python-pptx is required for PPTX output: pip install python-pptx")

    Presentation = RGBColor = OxmlElement = Inches = Pt = _MissingPptx()  # type: ignore[assignment]
    MSO_CONNECTOR = MSO_SHAPE = MSO_ANCHOR = PP_ALIGN = _MissingPptx()  # type: ignore[assignment]

THEMES: dict[str, dict[str, str]] = {
    "education": {
        "primary": "#2E5266",
        "secondary": "#6E8898",
        "accent": "#9FB1BC",
        "text": "#2C3E50",
        "background": "#FFFFFF",
    },
    "dark": {
        "primary": "#3B82F6",
        "secondary": "#93C5FD",
        "accent": "#A5B4FC",
        "text": "#F9FAFB",
        "background": "#1F2937",
    },
    "corporate": {
        "primary": "#1A365D",
        "secondary": "#2D4A6F",
        "accent": "#4299E1",
        "text": "#1A202C",
        "background": "#FFFFFF",
    },
    "modern": {
        "primary": "#6366F1",
        "secondary": "#8B5CF6",
        "accent": "#EC4899",
        "text": "#1F2937",
        "background": "#FFFFFF",
    },
    "nature": {
        "primary": "#059669",
        "secondary": "#10B981",
        "accent": "#34D399",
        "text": "#064E3B",
        "background": "#FFFFFF",
    },
    "minimal": {
        "primary": "#374151",
        "secondary": "#6B7280",
        "accent": "#9CA3AF",
        "text": "#111827",
        "background": "#FFFFFF",
    },
    "engineering": {
        "primary": "#2563EB",
        "secondary": "#3B82F6",
        "accent": "#F59E0B",
        "text": "#1E3A8A",
        "background": "#FFFFFF",
    },
}

FONT_MAIN = "DejaVu Sans"
MAX_SLIDES = 100
MAX_TABLE_COLS = 12
MAX_TABLE_ROWS = 30
MAX_FLOW_NODES = 10
MAX_TREE_NODES = 16
MAX_TREE_DEPTH = 6
MAX_CHART_POINTS = 12

HERO_BG_DEFAULT = "#1B3646"
SIGNAL_AMBER = "#D97706"
SIGNAL_AMBER_DARK = "#F59E0B"
FEEDBACK_TEAL = "#0F766E"
FEEDBACK_TEAL_DARK = "#2DD4BF"
CARD_BORDER_LIGHT = "#527082"
CARD_BORDER_DARK = "#64748B"
NODE_BORDER_LIGHT = "#3D5A6C"
NODE_BORDER_DARK = "#94A3B8"
NODE_FILL_LIGHT = "#F1F6F9"
NODE_FILL_DARK = "#1E293B"

_XML_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffe\uffff]")
_LEADING_STEP_NUM_RE = re.compile(r"^\s*\d+[.)]\s*")
_MULTI_ANS_SPLIT_RE = re.compile(r"(?:^|(?<=\S)\s+)(?=\d+[.)]\s+)")
_MULTI_ANS_ITEM_RE = re.compile(r"(?:^|(?<=[\s;\n]))(?:Câu\s*)?(\d{1,2})[.:)]\s+", re.IGNORECASE)


def _clean_text(val: Any) -> str:
    if val is None:
        return ""
    return _XML_CTRL_RE.sub("", str(val))


def _hex(val: Any, fallback: str) -> str:
    if not isinstance(val, str):
        return fallback
    s = val.strip().lstrip("#")
    s = "".join(c * 2 for c in s) if len(s) == 3 else s
    return (
        f"#{s.upper()}"
        if len(s) == 6 and all(c in "0123456789abcdefABCDEF" for c in s)
        else fallback
    )


def _darken_hex(color: str, factor: float = 0.60) -> str:
    h = _hex(color, HERO_BG_DEFAULT)[1:]
    r = max(0, min(255, int(int(h[0:2], 16) * factor)))
    g = max(0, min(255, int(int(h[2:4], 16) * factor)))
    b = max(0, min(255, int(int(h[4:6], 16) * factor)))
    return f"#{r:02X}{g:02X}{b:02X}"


def _rgb(color: str) -> RGBColor:
    h = _hex(color, "#2E5266")[1:]
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _rel_luminance(color: str) -> float:
    h = _hex(color, "#000000")[1:]
    chans: list[float] = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255.0
        chans.append(c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * chans[0] + 0.7152 * chans[1] + 0.0722 * chans[2]


def _contrast_ratio(c1: str, c2: str) -> float:
    l1 = _rel_luminance(c1)
    l2 = _rel_luminance(c2)
    hi, lo = (l1, l2) if l1 >= l2 else (l2, l1)
    return (hi + 0.05) / (lo + 0.05)


def _contrast_ink(bg_color: str) -> str:
    """Return WCAG-contrasting foreground ink (#0F172A or #FFFFFF) for any background fill."""
    return (
        "#0F172A"
        if _contrast_ratio("#0F172A", bg_color) >= _contrast_ratio("#FFFFFF", bg_color)
        else "#FFFFFF"
    )


def _pick_readable(candidates: list[str], bg_color: str, min_ratio: float = 4.5) -> str:
    for cand in candidates:
        if _contrast_ratio(cand, bg_color) >= min_ratio:
            return cand
    return _contrast_ink(bg_color)


def _png_size(data: bytes) -> tuple[int, int] | None:
    """Parse PNG IHDR pixel width and height without external dependencies."""
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
        pw, ph = struct.unpack(">II", data[16:24])
        if pw > 0 and ph > 0:
            return int(pw), int(ph)
    return None


def _normalize_deck(deck: Any) -> dict[str, Any]:
    if isinstance(deck, list):
        return {"slides": deck}
    return deck if isinstance(deck, dict) else {}


def _esc(val: Any) -> str:
    return html.escape(_clean_text(val), quote=True)


def _as_dict(val: Any) -> dict[str, Any]:
    return val if isinstance(val, dict) else {}


def _as_list(val: Any) -> list[Any]:
    return val if isinstance(val, list) else []


def _clamp_pt(val: Any, lo: float, hi: float, default: float) -> float:
    num: float | None = None
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        num = float(val)
    elif isinstance(val, str):
        s = val.strip()
        if 0 < len(s) <= 32:
            m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(?:pt)?", s, re.IGNORECASE)
            if m:
                num = float(m.group(1))
    if num is None or not math.isfinite(num) or num <= 0:
        return default
    return max(lo, min(hi, num))


def _wrap_lines(text: str, max_chars: int, max_lines: int = 3) -> list[str]:
    """Wrap text strictly on word boundaries; never slice words mid-token."""
    cleaned = " ".join(_clean_text(text).split())
    if not cleaned:
        return [""]
    width = max(8, int(max_chars))
    lines = textwrap.wrap(
        cleaned,
        width=width,
        break_long_words=False,
        break_on_hyphens=False,
    )
    if not lines:
        return [cleaned]
    if len(lines) <= max_lines:
        return lines
    kept = lines[: max_lines - 1]
    rest_words = " ".join(lines[max_lines - 1 :]).split()
    tail = ""
    for w in rest_words:
        cand = f"{tail} {w}".strip()
        if len(cand) <= max(width, 10) or not tail:
            tail = cand
        else:
            tail = f"{tail}…"
            break
    kept.append(tail)
    return kept


# ---------------------------------------------------------------------------
# v6.2 author-drawn figures: visual.svg (sanitized) and visual.imageFile (path-safe)
# ---------------------------------------------------------------------------

LAYOUT_ARCHETYPES: tuple[str, ...] = (
    "hero-cover",
    "visual-dominant",
    "content-split",
    "comparison-split",
    "cards-grid",
    "quiz-card",
)
SVG_MAX_BYTES = 16384
SVG_MIN_FONT = 14.0
IMAGE_MAX_BYTES = 5 * 1024 * 1024
IMAGE_MAX_DIM = 8192
IMAGE_MAX_PIXELS = 25_000_000
_SVG_NS = "http://www.w3.org/2000/svg"
_XLINK_NS = "http://www.w3.org/1999/xlink"
_PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
_JPEG_MAGIC = b"\xff\xd8\xff"
_WARNED: set[str] = set()

_SVG_FORBIDDEN_SNIPPETS: tuple[tuple[str, str], ...] = (
    ("<script", "contains <script>"),
    ("<foreignobject", "contains <foreignObject>"),
    ("<image", "contains <image>"),
    ("<!doctype", "contains <!DOCTYPE>"),
    ("<!entity", "contains <!ENTITY>"),
    ("@import", "contains CSS @import"),
    ("image-set(", "contains CSS image-set()"),
    ("javascript:", "contains a javascript: URL"),
)
_SVG_TAG_RE = re.compile(r"<[^<>]*>")
_SVG_QUOTE_TAG_RE = re.compile(r"""<(?:[^<>'"]|"[^"<]*"|'[^'<]*')*>""")
_SVG_QUOTE_VAL_RE = re.compile(r""""[^"]*"|'[^']*'""")
_SVG_ATTR_TOKEN_RE = re.compile(r"""([A-Za-z_:][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))""")
_SVG_TAG_NAME_RE = re.compile(r"^\s*([A-Za-z_][\w.:-]*)")
_SVG_ON_ATTR_RE = re.compile(r"[\s\"'/]on[a-z]+\s*=", re.IGNORECASE)
_SVG_HREF_QUOTED_RE = re.compile(r"(?:^|[\s\"'])(?:xlink:)?href\s*=\s*([\"'])(.*?)\1", re.IGNORECASE | re.DOTALL)
_SVG_HREF_UNQUOTED_RE = re.compile(r"(?:^|[\s\"'])(?:xlink:)?href\s*=\s*[^\"'\s>]", re.IGNORECASE)
_SVG_USE_TAG_RE = re.compile(r"<(?:use|[A-Za-z_][\w.-]*:use)\b[^<>]*>", re.IGNORECASE)
_SVG_CSS_URL_RE = re.compile(r"url\s*\(\s*(?![\"']?\s*#)", re.IGNORECASE)
_SVG_CSS_DANGER_RE = re.compile(
    r"(?:@import|(?:javascript|vbscript)\s*:|expression\s*\(|(?:image-set|cross-fade)\s*\(|\b(?:image|src)\s*\()",
    re.IGNORECASE,
)
_SVG_STYLE_BLOCK_RE = re.compile(
    r"<(?:[A-Za-z_][\w.-]*:)?style\b(?:[^<>'\"]|\"[^\"<]*\"|'[^'<]*')*>(.*?)(?:</(?:[A-Za-z_][\w.-]*:)?style\s*>|$)",
    re.IGNORECASE | re.DOTALL,
)
_CSS_COMMENT_RE = re.compile(r"/\*.*?(?:\*/|$)", re.DOTALL)
_CSS_ESCAPE_RE = re.compile(
    r"\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|[\r\n\f])|(.))",
    re.DOTALL,
)
_SVG_FONT_SIZE_RE = re.compile(r"font-size\s*(?:=\s*[\"']\s*|:\s*)(\d+(?:\.\d+)?)", re.IGNORECASE)
_SVG_MAX_USE_REFS = 64
# Builder-only extra strictness (animation can rewrite href/on* at runtime)
_SVG_BUILDER_BANNED_TAGS = frozenset(
    {
        "script",
        "foreignobject",
        "image",
        "iframe",
        "embed",
        "object",
        "audio",
        "video",
        "animate",
        "animatemotion",
        "animatetransform",
        "set",
        "discard",
        "handler",
        "listener",
    }
)


def _warn(msg: str) -> None:
    """Print a de-duplicated builder warning on stderr (never aborts the build)."""
    if msg not in _WARNED:
        _WARNED.add(msg)
        print(f"[build_pptx_mini] WARNING: {msg}", file=sys.stderr)


def _decode_css_escape(m: re.Match[str]) -> str:
    hex_part, nl_part, ch_part = m.group(1), m.group(2), m.group(3)
    if hex_part is not None:
        cp = int(hex_part, 16)
        if cp == 0:
            return ""
        if 0xD800 <= cp <= 0xDFFF or cp > 0x10FFFF:
            return "\ufffd"
        return chr(cp)
    if nl_part is not None:
        return ""
    return ch_part or ""


def _normalize_css_for_check(css: str) -> str:
    """Decode XML entities, strip CSS /*...*/ comments, and decode CSS backslash escapes."""
    s = html.unescape(css)
    s = _CSS_COMMENT_RE.sub("", s)
    s = _CSS_ESCAPE_RE.sub(_decode_css_escape, s)
    return s.replace("\x00", "")


def _find_tag_end_quote_aware(text: str, start: int = 0) -> int:
    """Return index of closing '>' for tag starting at `start`, ignoring '>' inside quotes."""
    n = len(text)
    if start < 0 or start >= n or text[start] != "<":
        return -1
    quote: str | None = None
    for idx in range(start + 1, n):
        ch = text[idx]
        if quote is not None:
            if ch == quote:
                quote = None
            elif ch == "<":
                return -1
        else:
            if ch in ('"', "'"):
                quote = ch
            elif ch == ">":
                return idx
            elif ch == "<":
                return -1
    return -1


def _raw_tag_local(fragment: str) -> str:
    m = _SVG_TAG_NAME_RE.match(fragment)
    return m.group(1).rsplit(":", 1)[-1].lower() if m else ""


def _iter_raw_attrs(tag_text: str) -> list[tuple[str, str]]:
    inner = tag_text[1 : -2 if tag_text.rstrip().endswith("/>") else -1]
    name_m = _SVG_TAG_NAME_RE.match(inner)
    attr_slice = inner[name_m.end() :] if name_m else inner
    out: list[tuple[str, str]] = []
    for m in _SVG_ATTR_TOKEN_RE.finditer(attr_slice):
        val = m.group(2) if m.group(2) is not None else (m.group(3) if m.group(3) is not None else (m.group(4) or ""))
        out.append((m.group(1), val))
    return out


def _check_css_violations(css: str, check_style_rules: bool) -> list[str]:
    norm = _normalize_css_for_check(css)
    errs: list[str] = []
    if re.search(r"@import", norm, re.IGNORECASE):
        errs.append("visual.svg contains CSS @import")
    if _SVG_CSS_URL_RE.search(norm):
        errs.append("visual.svg uses CSS url() other than url(#...)")
    if re.search(r"image-set\s*\(", norm, re.IGNORECASE):
        errs.append("visual.svg contains CSS image-set()")
    if re.search(r"(?:javascript|vbscript)\s*:", norm, re.IGNORECASE):
        errs.append("visual.svg contains a javascript: URL")
    if check_style_rules and (re.search(r"expression\s*\(", norm, re.IGNORECASE) or _SVG_CSS_DANGER_RE.search(norm)):
        errs.append("visual.svg contains unsafe CSS expression/directive")
    return errs


def _svg_check(svg: Any) -> tuple[list[str], list[str]]:
    """Contract rules for `visual.svg` (shared by --lint-only and the builders).

    Returns (errors, warnings); every message is a `visual.svg ...` sentence.
    """
    if not isinstance(svg, str):
        return ["visual.svg must be a string"], []
    errors: list[str] = []
    warnings: list[str] = []

    def add_err(msg: str) -> None:
        if msg not in errors:
            errors.append(msg)

    raw = svg.strip()
    raw_bytes = raw.encode("utf-8")
    if len(raw_bytes) > SVG_MAX_BYTES:
        errors.append(f"visual.svg is {len(raw_bytes)} bytes (> {SVG_MAX_BYTES} UTF-8 bytes)")
        return errors, warnings

    low = raw.lower()
    svg_head = ""
    if not re.match(r"^<svg(?:[\s/>]|$)", raw, re.IGNORECASE):
        add_err("visual.svg must start with <svg")
    else:
        head_end = _find_tag_end_quote_aware(raw, 0)
        if head_end < 0:
            add_err("visual.svg has an unclosed <svg> tag")
        else:
            svg_head = raw[: head_end + 1]

    if svg_head:
        vb_vals = [v for k, v in _iter_raw_attrs(svg_head) if k.lower() == "viewbox"]
        if not vb_vals:
            add_err("visual.svg must declare a viewBox attribute")
        else:
            vb_str = html.unescape(vb_vals[0]).strip()
            vb_parts = re.split(r"(?:\s*,\s*|\s+)", vb_str) if vb_str else []
            vb_ok = False
            if len(vb_parts) == 4 and not any("_" in p for p in vb_parts):
                try:
                    vb_nums = [float(p) for p in vb_parts]
                    vb_ok = all(math.isfinite(x) for x in vb_nums) and vb_nums[2] > 0 and vb_nums[3] > 0
                except ValueError:
                    vb_ok = False
            if not vb_ok:
                add_err("visual.svg viewBox must contain 4 finite numbers with width > 0 and height > 0")
    elif not re.search(r"\bviewBox\s*=\s*[\"'][^\"']+[\"']", raw, re.IGNORECASE):
        add_err("visual.svg must declare a viewBox attribute")

    for needle, reason in _SVG_FORBIDDEN_SNIPPETS:
        if needle in low:
            add_err(f"visual.svg {reason}")

    tags = _SVG_QUOTE_TAG_RE.findall(raw)
    if any(_SVG_ON_ATTR_RE.search(_SVG_QUOTE_VAL_RE.sub('""', t)) for t in tags):
        add_err("visual.svg contains an on* event-handler attribute")

    bad_href = False
    for m in _SVG_HREF_QUOTED_RE.finditer(raw):
        if not html.unescape(m.group(2)).strip().startswith("#"):
            bad_href = True
            break
    if not bad_href and _SVG_HREF_UNQUOTED_RE.search(raw):
        bad_href = True
    if bad_href:
        add_err("visual.svg has an href/xlink:href that is not a #fragment")

    open_stack: list[tuple[str, str | None]] = []
    use_count = 0
    use_in_defs = False
    ids_with_use: set[str] = set()
    use_targets: set[str] = set()

    for t in tags:
        if t.startswith(("<!--", "<?", "<!")):
            continue
        if t.startswith("</"):
            cname = _raw_tag_local(t[2:])
            for s_idx in range(len(open_stack) - 1, -1, -1):
                if open_stack[s_idx][0] == cname:
                    del open_stack[s_idx:]
                    break
            continue

        tname = _raw_tag_local(t[1:])
        attrs = _iter_raw_attrs(t)
        elem_id: str | None = None
        for ak, av in attrs:
            ak_local = ak.rsplit(":", 1)[-1].lower()
            if ak_local == "id":
                s_id = html.unescape(av).strip()
                if s_id:
                    elem_id = s_id
            for css_err in _check_css_violations(av, check_style_rules=(ak_local == "style")):
                add_err(css_err)

        if tname == "use":
            use_count += 1
            if any(anc in ("defs", "symbol") for anc, _ in open_stack):
                use_in_defs = True
            for _, anc_id in open_stack:
                if anc_id:
                    ids_with_use.add(anc_id)
            if elem_id:
                ids_with_use.add(elem_id)
            hm = _SVG_HREF_QUOTED_RE.search(t)
            if hm:
                hval = html.unescape(hm.group(2)).strip()
                if not hval.startswith("#"):
                    add_err("visual.svg has <use> with an external href")
                elif len(hval) > 1:
                    use_targets.add(hval[1:])
            elif _SVG_HREF_UNQUOTED_RE.search(t):
                add_err("visual.svg has <use> with an external href")

        if not t.rstrip().endswith("/>"):
            open_stack.append((tname, elem_id))

    if use_count > _SVG_MAX_USE_REFS:
        add_err(f"visual.svg has {use_count} <use> elements (> {_SVG_MAX_USE_REFS} max)")
    if use_in_defs:
        add_err("visual.svg contains <use> inside <defs> or <symbol>")
    if use_targets & ids_with_use:
        add_err("visual.svg contains nested <use> referencing an element that contains <use>")

    for sm in _SVG_STYLE_BLOCK_RE.finditer(raw):
        style_body = sm.group(1).replace("<![CDATA[", "").replace("]]>", "")
        for css_err in _check_css_violations(style_body, check_style_rules=True):
            add_err(css_err)

    sizes = [float(x) for x in _SVG_FONT_SIZE_RE.findall(raw)]
    small = [s for s in sizes if s < SVG_MIN_FONT]
    if small:
        warnings.append(
            f"visual.svg has text with font-size {min(small):g} < {SVG_MIN_FONT:g} (viewBox units) — enlarge labels."
        )
    return errors, warnings


def _svg_local(tag: Any) -> str:
    return str(tag).rsplit("}", 1)[-1].lower() if isinstance(tag, str) else ""


def _sanitize_svg(svg: Any) -> str | None:
    """Strict stdlib sanitizer: contract rules + XML parse + element/attribute allow-checks.

    Returns a self-contained SVG string (with xmlns) or None when the markup must be rejected.
    """
    errors, _ = _svg_check(svg)
    if errors or not isinstance(svg, str):
        return None
    text = re.sub(r"<(/?)svg(?=[\s/>])", lambda m: f"<{m.group(1)}svg", svg.strip(), flags=re.IGNORECASE)
    head_end = _find_tag_end_quote_aware(text, 0)
    if head_end < 0:
        return None
    head = text[:head_end]
    head_unquoted = _SVG_QUOTE_VAL_RE.sub('""', head)
    inject = ""
    if not re.search(r"(?<![:\w.-])xmlns\s*=", head_unquoted):
        inject += " xmlns='http://www.w3.org/2000/svg'"
    if "xlink:" in text and not re.search(r"\bxmlns:xlink\s*=", head_unquoted):
        inject += " xmlns:xlink='http://www.w3.org/1999/xlink'"
    if inject:
        text = "<svg" + inject + text[4:]
    try:
        root = ET.fromstring(text)
    except (ET.ParseError, RecursionError):
        return None
    if _svg_local(root.tag) != "svg":
        return None
    count = 0
    use_count = 0
    ids_with_use: set[str] = set()
    use_targets: set[str] = set()
    stack: list[tuple[ET.Element, int, bool, tuple[str, ...]]] = [(root, 1, False, ())]
    while stack:
        el, depth, in_defs, anc_ids = stack.pop()
        if depth > 64:
            return None
        count += 1
        if count > 4000:
            return None
        name = _svg_local(el.tag)
        if not name or name in _SVG_BUILDER_BANNED_TAGS:
            return None
        el_id = ""
        for attr, val in el.attrib.items():
            if _svg_local(attr) == "id" and str(val).strip():
                el_id = str(val).strip()
                break
        cur_ids = anc_ids + ((el_id,) if el_id else ())
        if name == "use":
            use_count += 1
            if use_count > _SVG_MAX_USE_REFS or in_defs:
                return None
            ids_with_use.update(cur_ids)
        for attr, val in el.attrib.items():
            aname = _svg_local(attr)
            sval = str(val).strip()
            if aname.startswith("on"):
                return None
            if aname == "href":
                if not sval.startswith("#"):
                    return None
                if name == "use" and len(sval) > 1:
                    use_targets.add(sval[1:])
            norm_val = _normalize_css_for_check(sval)
            if (
                re.search(r"(?:javascript|vbscript)\s*:", norm_val, re.IGNORECASE)
                or _SVG_CSS_URL_RE.search(sval)
                or _SVG_CSS_URL_RE.search(norm_val)
                or re.search(r"image-set\s*\(", norm_val, re.IGNORECASE)
                or (aname == "style" and _SVG_CSS_DANGER_RE.search(norm_val))
            ):
                return None
        if name == "style":
            if len(el) > 0:
                return None
            style_css = _normalize_css_for_check("".join(el.itertext()))
            if _SVG_CSS_URL_RE.search(style_css) or _SVG_CSS_DANGER_RE.search(style_css):
                return None
        next_in_defs = in_defs or name in ("defs", "symbol")
        for child in reversed(list(el)):
            stack.append((child, depth + 1, next_in_defs, cur_ids))
    if use_targets & ids_with_use:
        return None
    return text


def _svg_data_uri(svg_text: str) -> str:
    return "data:image/svg+xml;base64," + base64.b64encode(svg_text.encode("utf-8")).decode("ascii")


def _svg_viewbox_aspect(svg_text: str) -> float:
    m = re.search(
        r"\bviewBox\s*=\s*[\"']\s*([+-]?[\d.eE+-]+)[\s,]+([+-]?[\d.eE+-]+)[\s,]+([+-]?[\d.eE+-]+)[\s,]+([+-]?[\d.eE+-]+)",
        svg_text,
        re.IGNORECASE,
    )
    if m:
        try:
            vw, vh = float(m.group(3)), float(m.group(4))
            if vw > 0 and vh > 0 and math.isfinite(vw / vh):
                return max(0.25, min(4.0, vw / vh))
        except ValueError:
            pass
    return 16.0 / 9.0


def _jpeg_size(data: bytes) -> tuple[int, int] | None:
    """Parse JPEG SOF pixel width and height without external dependencies."""
    if len(data) < 4 or not data.startswith(_JPEG_MAGIC):
        return None
    offset = 2
    n = len(data)
    while offset + 4 <= n:
        if data[offset] != 0xFF:
            return None
        marker = data[offset + 1]
        while marker == 0xFF and offset + 2 < n:
            offset += 1
            marker = data[offset + 1]
        if marker in (0xD9, 0xDA):
            return None
        if marker in (0xD8, 0x01) or (0xD0 <= marker <= 0xD7):
            offset += 2
            continue
        if offset + 4 > n:
            return None
        seg_len = struct.unpack(">H", data[offset + 2 : offset + 4])[0]
        if seg_len < 2 or offset + 2 + seg_len > n:
            return None
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            if seg_len < 8 or offset + 9 > n:
                return None
            ph, pw = struct.unpack(">HH", data[offset + 5 : offset + 9])
            if pw > 0 and ph > 0:
                return int(pw), int(ph)
            return None
        offset += 2 + seg_len
    return None


def _image_size(data: bytes) -> tuple[int, int] | None:
    size = _png_size(data) or _jpeg_size(data)
    if size is not None:
        return size
    try:
        from PIL import Image

        with Image.open(io.BytesIO(data)) as im:
            if im.width > 0 and im.height > 0:
                return int(im.width), int(im.height)
    except Exception:
        pass
    return None


def _read_checked_image_file(
    rel: Any, base_dir: Path | None
) -> tuple[Path | None, bytes | None, list[str], list[str]]:
    """Bounded read + magic & PNG IHDR / JPEG SOF dimension validation for `visual.imageFile`."""
    if not isinstance(rel, str):
        return None, None, ["visual.imageFile must be a string"], []
    s = rel.strip()
    errors: list[str] = []
    if not s:
        return None, None, ["visual.imageFile must be a non-empty relative path"], []
    if "\x00" in s:
        errors.append("visual.imageFile contains a NUL byte")
    if s.startswith(("/", "\\")) or re.match(r"^[A-Za-z]:", s):
        errors.append(f'visual.imageFile "{s}" must be relative (absolute paths are not allowed)')
    elif re.match(r"^[a-z][a-z0-9+.-]*:", s, re.IGNORECASE):
        errors.append(f'visual.imageFile "{s}" must not be a URL or use a scheme')
    if any(seg == ".." for seg in re.split(r"[/\\]+", s)):
        errors.append(f'visual.imageFile "{s}" must not contain ".." segments')
    ext = s.lower().rsplit(".", 1)[-1] if "." in s else ""
    if ext not in ("png", "jpg", "jpeg"):
        errors.append(f'visual.imageFile "{s}" must be a .png, .jpg or .jpeg file')
    if errors:
        return None, None, errors, []
    missing = [f'visual.imageFile "{s}" not found next to the JSON — builders will fall back.']
    if base_dir is None:
        return None, None, [], missing
    try:
        root = Path(base_dir).resolve()
        target = (root / s).resolve()
    except (OSError, RuntimeError, ValueError):
        return None, None, [], missing
    if target != root and root not in target.parents:
        return None, None, [f'visual.imageFile "{s}" resolves outside the JSON directory'], []
    if not target.is_file():
        return None, None, [], missing
    try:
        size = target.stat().st_size
        if size > IMAGE_MAX_BYTES:
            return None, None, [f'visual.imageFile "{s}" is {size} bytes (> 5 MiB)'], []
        with target.open("rb") as fh:
            data = fh.read(IMAGE_MAX_BYTES + 1)
    except OSError:
        return None, None, [], missing
    if len(data) > IMAGE_MAX_BYTES:
        return None, None, [f'visual.imageFile "{s}" exceeds 5 MiB limit'], []
    is_png = data.startswith(_PNG_MAGIC)
    is_jpeg = data.startswith(_JPEG_MAGIC)
    if (ext == "png" and not is_png) or (ext in ("jpg", "jpeg") and not is_jpeg):
        return None, None, [f'visual.imageFile "{s}" magic bytes do not match its .{ext} extension'], []
    dims = _png_size(data) if ext == "png" else _jpeg_size(data)
    if dims is None:
        fmt = "PNG IHDR" if ext == "png" else "JPEG SOF"
        return None, None, [f'visual.imageFile "{s}" is corrupt or missing valid {fmt} dimensions'], []
    iw, ih = dims
    if not (0 < iw <= IMAGE_MAX_DIM and 0 < ih <= IMAGE_MAX_DIM and iw * ih <= IMAGE_MAX_PIXELS):
        return (
            None,
            None,
            [
                f'visual.imageFile "{s}" dimensions {iw}x{ih} exceed safe bounds '
                f"(max {IMAGE_MAX_DIM}x{IMAGE_MAX_DIM}, {IMAGE_MAX_PIXELS} pixels)"
            ],
            [],
        )
    return target, data, [], []


def _check_image_file(rel: Any, base_dir: Path | None) -> tuple[Path | None, list[str], list[str]]:
    """Contract rules for `visual.imageFile` (relative PNG/JPEG next to the JSON, ≤ 5 MiB, magic & dimensions)."""
    target, _data, errors, warnings = _read_checked_image_file(rel, base_dir)
    return target, errors, warnings


def _load_image_file(visual: dict[str, Any], base_dir: Path | None) -> tuple[bytes, str] | None:
    """Return (bytes, mime) for a safe, existing visual.imageFile; warn + None otherwise."""
    rel = visual.get("imageFile")
    if rel is None or (isinstance(rel, str) and not rel.strip()):
        return None
    path, data, errors, warnings = _read_checked_image_file(rel, base_dir)
    for msg in errors + warnings:
        _warn(msg)
    if path is None or data is None:
        return None
    mime = "image/png" if data.startswith(_PNG_MAGIC) else "image/jpeg"
    return data, mime


def _resolve_author_svg(visual: dict[str, Any]) -> str | None:
    """Return sanitized visual.svg or None (warns when present but rejected)."""
    raw = visual.get("svg")
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return None
    clean = _sanitize_svg(raw)
    if clean is None:
        errs, _ = _svg_check(raw)
        reason = errs[0] if errs else "visual.svg failed strict sanitization (malformed XML or banned element)"
        _warn(f"{reason} — falling back to visualSpec rendering")
    return clean


def _resolve_visual_media(
    visual: dict[str, Any], base_dir: Path | None
) -> tuple[str | None, tuple[bytes, str] | None]:
    """Pre-resolve author SVG / imageFile once per slide so failed figures do not leave blank half-slides."""
    svg_clean = _resolve_author_svg(visual)
    if svg_clean is not None:
        return svg_clean, None
    img_loaded = _load_image_file(visual, base_dir)
    return None, img_loaded


def _solid_png(width: int, height: int, rgb: tuple[int, int, int]) -> bytes:
    """Minimal stdlib PNG (solid colour) used when neither cairosvg nor Pillow is available."""
    width = max(1, int(width))
    height = max(1, int(height))
    row = b"\x00" + bytes(rgb) * width
    raw = row * height

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return _PNG_MAGIC + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def _hex_rgb(color: str) -> tuple[int, int, int]:
    h = _hex(color, "#F4F7F9")[1:]
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _deny_svg_fetch(url: Any = None, resource_type: Any = None, *_args: Any, **_kwargs: Any) -> bytes:
    raise ValueError("external fetch blocked")


def _svg_fallback_png(svg_text: str, caption: str, pal: dict[str, Any]) -> tuple[bytes, bool]:
    """Rasterize author SVG for PPTX: cairosvg → exact PNG; else a neutral Pillow/stdlib card.

    Returns (png_bytes, is_exact_raster).
    """
    try:
        import cairosvg  # type: ignore[import-not-found]

        try:
            png = cairosvg.svg2png(
                bytestring=svg_text.encode("utf-8"),
                output_width=1600,
                url_fetcher=_deny_svg_fetch,
            )
        except TypeError as exc:
            if "url_fetcher" not in str(exc):
                raise
            png = cairosvg.svg2png(bytestring=svg_text.encode("utf-8"), output_width=1600)
        if isinstance(png, bytes) and png.startswith(_PNG_MAGIC):
            return png, True
    except Exception:
        pass
    aspect = _svg_viewbox_aspect(svg_text)
    pw = 1600
    ph = max(200, int(pw / aspect))
    try:
        from PIL import Image, ImageDraw, ImageFont

        img = Image.new("RGB", (pw, ph), _hex_rgb(pal.get("surface", "#F4F7F9")))
        drw = ImageDraw.Draw(img)
        drw.rounded_rectangle(
            (8, 8, pw - 9, ph - 9), radius=28, outline=_hex_rgb(pal.get("cardBorder", "#527082")), width=6
        )
        try:
            font = ImageFont.truetype("DejaVuSans.ttf", 46)
        except Exception:
            font = ImageFont.load_default()
        lines = _wrap_lines(caption or "SVG figure", 48, max_lines=4)
        y0 = ph / 2.0 - len(lines) * 30
        for i, ln in enumerate(lines):
            drw.text((pw / 2.0, y0 + i * 60), ln, fill=_hex_rgb(pal.get("text", "#2C3E50")), font=font, anchor="mm")
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue(), False
    except Exception:
        return _solid_png(16, max(4, int(16 / aspect)), _hex_rgb(pal.get("surface", "#F4F7F9"))), False


def resolve_palette(
    deck: dict[str, Any] | list[Any],
    slide: dict[str, Any] | None = None,
    cli_theme: str | None = None,
) -> dict[str, Any]:
    deck_dict = _normalize_deck(deck)
    slide_dict = _as_dict(slide)
    raw_cli = cli_theme if isinstance(cli_theme, str) and cli_theme.strip() else None
    raw_deck_theme = deck_dict.get("theme")
    deck_theme = (
        raw_deck_theme.strip()
        if isinstance(raw_deck_theme, str) and raw_deck_theme.strip()
        else "education"
    )
    theme_key = (raw_cli or deck_theme).strip().lower()
    pal: dict[str, Any] = dict(THEMES.get(theme_key, THEMES["education"]))
    if not raw_cli:
        default_style = _as_dict(deck_dict.get("defaultStyle"))
        slide_style = _as_dict(slide_dict.get("style"))
        for src in (
            deck_dict.get("colorPalette"),
            default_style.get("colorPalette"),
            slide_style.get("colorPalette"),
        ):
            if isinstance(src, dict):
                for k in ("primary", "secondary", "accent", "text", "background"):
                    if src.get(k):
                        pal[k] = _hex(src[k], pal[k])
    bg = _hex(pal["background"], "#FFFFFF")[1:]
    dark = (
        0.299 * int(bg[0:2], 16)
        + 0.587 * int(bg[2:4], 16)
        + 0.114 * int(bg[4:6], 16)
    ) < 120.0
    prim_u = _hex(pal["primary"], "#2E5266")
    hero_bg = (
        HERO_BG_DEFAULT
        if prim_u == "#2E5266"
        else (_darken_hex(pal["background"], 0.72) if dark else _darken_hex(prim_u, 0.58))
    )
    surface = "#1B2430" if dark else "#F4F7F9"
    teal = FEEDBACK_TEAL_DARK if dark else FEEDBACK_TEAL
    amber = SIGNAL_AMBER_DARK if dark else SIGNAL_AMBER
    pal.update(
        isDark=dark,
        heroBg=hero_bg,
        heroVisBg=surface if dark else "#FFFFFF",
        heroText="#FFFFFF",
        heroMuted="#CBD5E1",
        surface=surface,
        calloutBg="#1E293B" if dark else "#EEF3F7",
        calloutBorder=pal["accent"] if dark else pal["primary"],
        defBg="#1E293B" if dark else "#F0FDFA",
        remBg="#1E293B" if dark else "#FFFBEB",
        teal=teal,
        amber=amber,
        onPrimary=_contrast_ink(pal["primary"]),
        onAmber=_contrast_ink(amber),
        onTeal=_contrast_ink(teal),
        readablePrimary=_pick_readable([pal["primary"], pal["secondary"], pal["text"]], pal["background"]),
        surfacePrimary=_pick_readable([pal["primary"], pal["secondary"], pal["text"]], surface),
        readableAmber=_pick_readable([amber, "#B45309", pal["text"]], pal["background"]),
        cardBorder=CARD_BORDER_DARK if dark else CARD_BORDER_LIGHT,
        nodeFill=NODE_FILL_DARK if dark else NODE_FILL_LIGHT,
        nodeBorder=NODE_BORDER_DARK if dark else NODE_BORDER_LIGHT,
        tableBorder="#475569" if dark else "#CBD5E1",
        rowAlt="#243041" if dark else "#F2F6F9",
        rowEven="#1B2430" if dark else "#FFFFFF",
        muted="#CBD5E1" if dark else "#4A6572",
    )
    return pal


def resolve_typography(
    deck: dict[str, Any] | list[Any],
    slide: dict[str, Any] | None = None,
) -> dict[str, float]:
    deck_dict = _normalize_deck(deck)
    slide_dict = _as_dict(slide)
    default_style = _as_dict(deck_dict.get("defaultStyle"))
    slide_style = _as_dict(slide_dict.get("style"))

    merged: dict[str, Any] = {}
    for src in (
        default_style.get("typography"),
        default_style.get("typographyPt"),
        slide_style.get("typography"),
        slide_style.get("typographyPt"),
    ):
        if isinstance(src, dict):
            merged.update(src)

    bullets_raw = merged.get("bullets") if merged.get("bullets") is not None else merged.get("body")
    return {
        "h1": _clamp_pt(merged.get("h1"), 40.0, 44.0, 42.0),
        "h2": _clamp_pt(merged.get("h2"), 28.0, 32.0, 30.0),
        "bullets": _clamp_pt(bullets_raw, 20.0, 22.0, 21.0),
        "subtitle": _clamp_pt(merged.get("body") or merged.get("bullets"), 20.0, 22.0, 20.0),
        "callout": _clamp_pt(merged.get("callout"), 14.0, 16.0, 14.5),
        "table_header": _clamp_pt(merged.get("tableHeader"), 13.5, 15.0, 14.0),
        "table_cell": _clamp_pt(merged.get("tableCell"), 12.5, 14.5, 13.5),
        "caption": _clamp_pt(merged.get("caption"), 14.0, 18.0, 14.5),
        "footer": 11.0,
    }


def _resolve_bullet_pt(
    bullets: list[str],
    typo: dict[str, float],
    has_vis: bool,
    callout_count: int,
) -> float:
    size = typo["bullets"]
    total_chars = sum(len(b) for b in bullets)
    if (
        len(bullets) > 5
        or (callout_count >= 2 and len(bullets) >= 3)
        or (callout_count >= 1 and len(bullets) >= 4)
        or (has_vis and total_chars > 240)
    ):
        size = 20.0
    elif has_vis and total_chars > 180:
        size = min(size, 21.0)
    return max(20.0, min(22.0, size))


def _has_author_figure(vis: Any) -> bool:
    if not isinstance(vis, dict):
        return False
    return any(isinstance(vis.get(k), str) and vis.get(k, "").strip() for k in ("svg", "imageFile"))


def _has_renderable_visual(vis: Any) -> bool:
    if not isinstance(vis, dict):
        return False
    if _has_author_figure(vis):
        return True
    kind = _clean_text(vis.get("kind") or "text").strip().lower()
    return bool(kind) and kind not in ("text", "none")


_HERO_TYPES = frozenset({"title", "session_divider", "section"})
_QUIZ_TYPES = frozenset({"quiz", "practice", "exercise", "check_previous_mcq", "check_previous_essay"})
_CARDS_GRID_TYPES = frozenset(
    {
        "agenda",
        "purpose",
        "outcomes",
        "objectives",
        "summary",
        "recap",
        "conclusion",
        "conclusion_guidance",
        "takeaways",
        "references",
        "action",
    }
)
_COMPARISON_TYPES = frozenset({"comparison", "table"})
_VISUAL_DOMINANT_TYPES = frozenset(
    {
        "diagram",
        "flowchart",
        "circuit",
        "architecture",
        "chart",
        "timeline",
        "process",
        "mechanism",
        "workflow",
    }
)


_MCQ_OPT_RE = re.compile(r"^\s*([A-D])[.)]\s+(.+)$")


def _slide_bullets(slide: dict[str, Any]) -> list[str]:
    return [_clean_text(b).strip() for b in _as_list(slide.get("bulletsOnSlide")) if _clean_text(b).strip()]


def _parse_quiz_parts(
    slide: dict[str, Any], bullets: list[str]
) -> tuple[list[str], list[tuple[str, str]], list[str]]:
    """Extract (prompt_lines, [(letter, text), ...], non_mcq_items) for quiz-card rendering."""
    prompts: list[str] = []
    options: list[tuple[str, str]] = []
    for b in bullets:
        m = _MCQ_OPT_RE.match(b)
        if m:
            options.append((m.group(1).upper(), m.group(2).strip()))
        else:
            prompts.append(b)
    if not options:
        raw_opts = _as_list(slide.get("options") or slide.get("choices"))
        for idx, opt in enumerate(raw_opts[:4]):
            txt = _clean_text(opt.get("text") or opt.get("label") or "" if isinstance(opt, dict) else opt).strip()
            if txt:
                m = _MCQ_OPT_RE.match(txt)
                if m:
                    options.append((m.group(1).upper(), m.group(2).strip()))
                else:
                    options.append((chr(65 + idx), txt))
    if options and not prompts:
        mc_q = _clean_text(_as_dict(slide.get("miniCheck")).get("question") or "").strip()
        if mc_q:
            prompts.append(mc_q)
    return prompts, options, ([] if options else bullets)


def _has_quiz_data(slide: dict[str, Any]) -> bool:
    mc = _as_dict(slide.get("miniCheck"))
    if _clean_text(mc.get("question") or mc.get("answer") or "").strip():
        return True
    if any(_as_list(slide.get(k)) for k in ("options", "questions", "choices")):
        return True
    bullets = _slide_bullets(slide)
    if sum(1 for b in bullets if _MCQ_OPT_RE.match(b)) >= 2:
        return True
    if any("?" in b for b in bullets):
        return True
    return _clean_text(slide.get("type") or "").strip().lower() in _QUIZ_TYPES


def _spec_col_count(vis: Any) -> int:
    if not isinstance(vis, dict):
        return 0
    spec = _as_dict(vis.get("visualSpec"))
    best = 0
    for key in ("comparison", "table"):
        obj = _as_dict(spec.get(key))
        for field in ("columns", "headers", "items"):
            arr = _as_list(obj.get(field))
            if len(arr) > best:
                best = len(arr)
    return best


def _comparison_columns(vis: Any) -> list[tuple[str, list[str]]] | None:
    """Derive exactly two comparable columns from a small 2/3-column table or comparison visual."""
    if not isinstance(vis, dict) or _has_author_figure(vis):
        return None
    kind = _clean_text(vis.get("kind") or "").strip().lower()
    if kind not in ("table", "comparison"):
        return None
    try:
        cols, rows = _extract_table(vis)
    except Exception:
        return None
    if not rows or len(rows) > 6:
        return None
    if len(cols) == 3:
        return [
            (cols[1], [f"{r[0]}: {r[1]}" if r[0] else r[1] for r in rows if len(r) >= 3 and r[1]]),
            (cols[2], [f"{r[0]}: {r[2]}" if r[0] else r[2] for r in rows if len(r) >= 3 and r[2]]),
        ]
    if len(cols) == 2:
        return [
            (cols[0], [r[0] for r in rows if len(r) >= 2 and r[0]]),
            (cols[1], [r[1] for r in rows if len(r) >= 2 and r[1]]),
        ]
    return None


def _declared_layout(slide: dict[str, Any]) -> str | None:
    raw = slide.get("layout")
    if isinstance(raw, str) and raw.strip() in LAYOUT_ARCHETYPES:
        return raw.strip()
    return None


def _layout_is_satisfiable(layout: str, slide: dict[str, Any], has_vis: bool) -> bool:
    bullets = _slide_bullets(slide)
    vis = _as_dict(slide.get("visual")) if has_vis else {}
    if layout == "quiz-card":
        return _has_quiz_data(slide)
    if layout == "comparison-split":
        return (
            bool(_comparison_columns(vis))
            or _spec_col_count(vis) >= 2
            or (has_vis and bool(bullets))
            or len(bullets) >= 2
        )
    if layout == "visual-dominant":
        return has_vis
    if layout == "cards-grid":
        return len(bullets) >= 2
    return True


def _resolve_archetype(slide: dict[str, Any], has_vis: bool) -> str:
    """Select one of the 6 canonical archetypes: declared `layout` first, then src/slides/layouts.ts heuristics."""
    declared = _declared_layout(slide)
    if declared and _layout_is_satisfiable(declared, slide, has_vis):
        return declared

    stype = _clean_text(slide.get("type") or "content").strip().lower()
    if stype in _HERO_TYPES:
        return "hero-cover"
    if stype in _QUIZ_TYPES:
        return "quiz-card"

    vis = _as_dict(slide.get("visual")) if has_vis else {}
    vkind = _clean_text(vis.get("kind") or "").strip().lower() if has_vis else ""
    layout_intent = _as_dict(vis.get("layoutIntent"))
    vis_pct = layout_intent.get("visualPercent")
    vis_pct_num = (
        float(vis_pct)
        if isinstance(vis_pct, (int, float)) and not isinstance(vis_pct, bool)
        else 0.0
    )

    if stype in _CARDS_GRID_TYPES:
        if has_vis and vis_pct_num >= 60.0:
            return "visual-dominant"
        return "cards-grid"
    if has_vis and vkind == "tree":
        return "visual-dominant"
    if stype in _COMPARISON_TYPES:
        return "comparison-split"
    if stype in _VISUAL_DOMINANT_TYPES:
        return "visual-dominant"
    if has_vis and vis_pct_num >= 60.0:
        return "visual-dominant"
    return "content-split"


def _join_callout_items(items: Any) -> str:
    if not isinstance(items, list):
        return _clean_text(items).strip()
    cleaned = [_clean_text(x).strip() for x in items if _clean_text(x).strip()]
    if not cleaned:
        return ""
    parts = [cleaned[0]]
    for item in cleaned[1:]:
        prev = parts[-1]
        if prev.endswith((".", "!", "?", ";", ":")):
            parts.append(" " + item)
        else:
            parts.append("; " + item)
    return "".join(parts)


def _strip_step_prefix(step: str) -> str:
    cleaned = _LEADING_STEP_NUM_RE.sub("", step).strip()
    return cleaned or step.strip()


def _is_ordered_list(visual: dict[str, Any], kind: str) -> bool:
    spec = _as_dict(visual.get("visualSpec"))
    if kind == "timeline":
        return False
    if kind == "process":
        proc_obj = _as_dict(spec.get("process"))
        if proc_obj.get("ordered") is False:
            return False
        return True
    list_obj = _as_dict(spec.get("list"))
    ordered_val = list_obj.get("ordered")
    if isinstance(ordered_val, bool):
        return ordered_val
    return False


def _extract_direction(visual: dict[str, Any], kind: str) -> str:
    spec = _as_dict(visual.get("visualSpec"))
    candidates: list[Any] = []
    for key in (kind, "diagram", "flowchart", "architecture", "process", "circuit"):
        obj = _as_dict(spec.get(key))
        if obj:
            candidates.append(obj.get("layoutHint"))
            candidates.append(obj.get("direction"))
    candidates.append(visual.get("layoutHint"))
    candidates.append(visual.get("direction"))
    for cand in candidates:
        if not isinstance(cand, str):
            continue
        norm = cand.strip().lower()
        if norm in ("lr", "rl", "left-to-right", "left_to_right", "horizontal", "row"):
            return "LR"
        if norm in ("td", "tb", "bt", "top-down", "top_down", "top-to-bottom", "vertical", "col"):
            return "TD"
    if kind in ("circuit", "process"):
        return "LR"
    return "TD"


def _extract_table(visual: dict[str, Any]) -> tuple[list[str], list[list[str]]]:
    spec = _as_dict(visual.get("visualSpec"))
    tbl = _as_dict(spec.get("table"))
    if tbl:
        raw_cols = _as_list(tbl.get("columns") or tbl.get("headers"))[:MAX_TABLE_COLS]
        raw_rows = _as_list(tbl.get("rows"))[:MAX_TABLE_ROWS]
        cols = [_clean_text(c) for c in raw_cols]
        rows = [
            [_clean_text(v) for v in (r[:MAX_TABLE_COLS] if isinstance(r, list) else [r])]
            for r in raw_rows
        ]
        if cols or rows:
            n = min(max(len(cols), max((len(r) for r in rows), default=0), 1), MAX_TABLE_COLS)
            norm_cols = (cols + [f"Cột {i + 1}" for i in range(len(cols), n)])[:n]
            norm_rows = [(r + [""] * n)[:n] for r in rows] or [[""] * n]
            return norm_cols, norm_rows[:MAX_TABLE_ROWS]

    comp = _as_dict(spec.get("comparison"))
    if comp:
        items = [it for it in _as_list(comp.get("items")) if isinstance(it, dict)][
            : MAX_TABLE_COLS - 1
        ]
        if items:
            raw_feats = [
                _clean_text(f).strip()
                for f in _as_list(comp.get("features"))
                if _clean_text(f).strip()
            ]
            if not raw_feats:
                raw_feats = list(
                    dict.fromkeys(
                        _clean_text(k).strip()
                        for it in items
                        for k in _as_dict(it.get("features"))
                        if _clean_text(k).strip()
                    )
                )
            feats = raw_feats[:MAX_TABLE_ROWS]
            cols = ["Tiêu chí"] + [
                _clean_text(it.get("name") or f"Mục {i + 1}") for i, it in enumerate(items)
            ]
            rows = (
                [
                    [f] + [_clean_text(_as_dict(it.get("features")).get(f, "")) for it in items]
                    for f in feats
                ]
                or [["Nội dung"] + [""] * len(items)]
            )
            return cols[:MAX_TABLE_COLS], rows[:MAX_TABLE_ROWS]
        if comp.get("columns") or comp.get("rows"):
            return _extract_table({"visualSpec": {"table": comp}})

    labels = [_clean_text(x) for x in _as_list(visual.get("mustIncludeLabels"))][:6]
    return (
        ["Thành phần", "Mô tả"],
        [[lb, ""] for lb in labels]
        if labels
        else [["Nội dung", _clean_text(visual.get("description") or "")]],
    )


def _extract_steps(visual: dict[str, Any], kind: str) -> list[str]:
    spec = _as_dict(visual.get("visualSpec"))
    ordered = _is_ordered_list(visual, kind)
    if kind == "process":
        raw = _as_list(_as_dict(spec.get("process")).get("steps"))
    elif kind == "timeline":
        raw = _as_list(_as_dict(spec.get("timeline")).get("events"))
    else:
        raw = _as_list(_as_dict(spec.get("list")).get("items"))

    out: list[str] = []
    for it in raw:
        if isinstance(it, dict):
            if "period" in it and it.get("items"):
                joined = ", ".join(_clean_text(x) for x in _as_list(it.get("items")))
                txt = f"{_clean_text(it.get('period'))}: {joined}"
            else:
                txt = _clean_text(
                    it.get("period")
                    or it.get("label")
                    or it.get("title")
                    or it.get("name")
                    or it.get("text")
                    or ""
                )
        else:
            txt = _clean_text(it)
        txt = txt.strip()
        if txt:
            out.append(_strip_step_prefix(txt) if ordered else txt)

    if out:
        return out
    labels = [
        _clean_text(x).strip()
        for x in _as_list(visual.get("mustIncludeLabels"))
        if _clean_text(x).strip()
    ][:6]
    if labels:
        return [_strip_step_prefix(lb) if ordered else lb for lb in labels]
    return [_clean_text(visual.get("description") or kind.upper())]


def _extract_timeline_events(visual: dict[str, Any]) -> list[tuple[str, str]]:
    spec = _as_dict(visual.get("visualSpec"))
    raw = _as_list(_as_dict(spec.get("timeline")).get("events"))
    events: list[tuple[str, str]] = []
    for idx, it in enumerate(raw[:8], 1):
        if isinstance(it, dict):
            period = _clean_text(
                it.get("period") or it.get("date") or it.get("time") or it.get("step") or f"Mốc {idx}"
            ).strip()
            items = [_clean_text(x).strip() for x in _as_list(it.get("items")) if _clean_text(x).strip()]
            detail = (
                "; ".join(items)
                if items
                else _clean_text(it.get("label") or it.get("title") or it.get("description") or "").strip()
            )
            events.append((period, detail or period))
        else:
            txt = _clean_text(it).strip()
            if ":" in txt:
                p, d = txt.split(":", 1)
                events.append((p.strip(), d.strip()))
            elif txt:
                events.append((f"Mốc {idx}", txt))
    if events:
        return events
    return [(f"Mốc {i}", st) for i, st in enumerate(_extract_steps(visual, "timeline")[:6], 1)]


def _extract_chart(visual: dict[str, Any]) -> dict[str, Any]:
    spec = _as_dict(visual.get("visualSpec"))
    chart = _as_dict(spec.get("chart"))
    chart_type = _clean_text(chart.get("chartType") or chart.get("type") or "bar").strip().lower()
    if chart_type not in ("bar", "line"):
        chart_type = "line" if "line" in chart_type else "bar"
    title = _clean_text(chart.get("title") or "").strip()
    unit = _clean_text(chart.get("unit") or chart.get("yLabel") or "").strip()

    labels = [_clean_text(x).strip() for x in _as_list(chart.get("labels") or chart.get("categories"))][
        :MAX_CHART_POINTS
    ]
    series: list[dict[str, Any]] = []
    raw_ds = _as_list(chart.get("datasets") or chart.get("series"))
    for idx, ds in enumerate(raw_ds[:4]):
        if isinstance(ds, dict):
            name = _clean_text(ds.get("label") or ds.get("name") or f"Chuỗi {idx + 1}").strip()
            vals: list[float] = []
            for v in _as_list(ds.get("data") or ds.get("values"))[:MAX_CHART_POINTS]:
                try:
                    fv = float(v)
                    vals.append(fv if math.isfinite(fv) else 0.0)
                except (TypeError, ValueError):
                    vals.append(0.0)
            if vals:
                series.append({"name": name, "values": vals})

    if not series:
        raw_vals = _as_list(chart.get("values") or chart.get("data"))[:MAX_CHART_POINTS]
        parsed_vals: list[float] = []
        parsed_labels: list[str] = []
        for idx, item in enumerate(raw_vals):
            if isinstance(item, dict):
                parsed_labels.append(_clean_text(item.get("label") or item.get("name") or f"M{idx + 1}"))
                try:
                    fv = float(item.get("value", 0))
                    parsed_vals.append(fv if math.isfinite(fv) else 0.0)
                except (TypeError, ValueError):
                    parsed_vals.append(0.0)
            else:
                try:
                    fv = float(item)
                    parsed_vals.append(fv if math.isfinite(fv) else 0.0)
                except (TypeError, ValueError):
                    parsed_vals.append(0.0)
        if parsed_vals:
            if not labels and parsed_labels:
                labels = parsed_labels
            series.append({"name": title or "Giá trị", "values": parsed_vals})

    if not series:
        fallback_lbls = [
            _clean_text(x).strip()
            for x in _as_list(visual.get("mustIncludeLabels"))
            if _clean_text(x).strip()
        ][:6] or ["Mục 1", "Mục 2", "Mục 3"]
        labels = fallback_lbls
        series = [{"name": "Minh họa", "values": [float(i + 1) * 10.0 for i in range(len(labels))]}]

    n_pts = max(len(labels), max((len(s["values"]) for s in series), default=1))
    if len(labels) < n_pts:
        labels.extend(f"M{i + 1}" for i in range(len(labels), n_pts))
    labels = labels[:n_pts]
    for s in series:
        if len(s["values"]) < n_pts:
            s["values"].extend([0.0] * (n_pts - len(s["values"])))
        s["values"] = s["values"][:n_pts]

    return {
        "chartType": chart_type,
        "title": title,
        "unit": unit,
        "labels": labels,
        "series": series,
    }


def _extract_tree_label(node: Any, fallback: str) -> str:
    if isinstance(node, dict):
        for key in ("label", "name", "title", "text", "root", "id"):
            val = _clean_text(node.get(key)).strip()
            if val:
                return val
        return fallback
    txt = _clean_text(node).strip()
    return txt or fallback


def _extract_tree_structure(tree_obj: dict[str, Any]) -> dict[str, Any] | None:
    """Build a bounded hierarchical tree structure preserving full depth-3+ branches."""
    counter = [0]

    def build_node(raw: Any, depth: int) -> dict[str, Any] | None:
        if counter[0] >= MAX_TREE_NODES or depth > MAX_TREE_DEPTH:
            return None
        nid = f"T{counter[0]}"
        counter[0] += 1
        label = _extract_tree_label(raw, f"Nhánh {counter[0]}")
        children_out: list[dict[str, Any]] = []
        if isinstance(raw, dict):
            for ch in _as_list(raw.get("children")):
                if counter[0] >= MAX_TREE_NODES:
                    break
                built = build_node(ch, depth + 1)
                if built is not None:
                    children_out.append(built)
        return {"id": nid, "label": label, "depth": depth, "children": children_out}

    root_label = _clean_text(
        tree_obj.get("root") or tree_obj.get("label") or tree_obj.get("title") or ""
    ).strip()
    children = _as_list(tree_obj.get("children"))
    if root_label:
        return build_node({"label": root_label, "children": children}, 0)
    if children:
        if len(children) == 1:
            return build_node(children[0], 0)
        return build_node({"label": "Phân loại", "children": children}, 0)
    return None


def _extract_tree_graph(
    tree_obj: dict[str, Any],
) -> tuple[list[tuple[str, str]], list[tuple[str, str, str]], dict[str, int]]:
    nodes: list[tuple[str, str]] = []
    edges: list[tuple[str, str, str]] = []
    depths: dict[str, int] = {}

    def walk(node: Any, parent_id: str | None, depth: int) -> None:
        if len(nodes) >= MAX_TREE_NODES or depth > MAX_TREE_DEPTH:
            return
        nid = f"T{len(nodes)}"
        label = _extract_tree_label(node, f"Nhánh {len(nodes)}")
        nodes.append((nid, label))
        depths[nid] = depth
        if parent_id is not None:
            edges.append((parent_id, nid, ""))
        if isinstance(node, dict):
            for child in _as_list(node.get("children")):
                if len(nodes) >= MAX_TREE_NODES:
                    break
                walk(child, nid, depth + 1)

    root_label = _clean_text(
        tree_obj.get("root") or tree_obj.get("label") or tree_obj.get("title") or ""
    ).strip()
    children = _as_list(tree_obj.get("children"))
    if root_label:
        walk({"label": root_label, "children": children}, None, 0)
    elif children:
        for child in children:
            if len(nodes) >= MAX_TREE_NODES:
                break
            walk(child, None, 0)
    return nodes, edges, depths


def _extract_graph_meta(
    visual: dict[str, Any],
    kind: str,
) -> tuple[list[tuple[str, str]], list[tuple[str, str, str]], dict[str, str], str]:
    spec = _as_dict(visual.get("visualSpec"))
    nodes: list[tuple[str, str]] = []
    edges: list[tuple[str, str, str]] = []
    shapes: dict[str, str] = {}
    direction = _extract_direction(visual, kind)

    if kind in ("diagram", "flowchart", "architecture"):
        obj = _as_dict(
            spec.get(kind) or spec.get("diagram") or spec.get("flowchart") or spec.get("architecture")
        )
        for i, nd in enumerate(_as_list(obj.get("nodes") or obj.get("components"))):
            if isinstance(nd, dict):
                nid = _clean_text(nd.get("id") or f"N{i}").strip() or f"N{i}"
                lbl = _clean_text(nd.get("label") or nd.get("name") or nid).strip() or nid
                nodes.append((nid, lbl))
                shp = _clean_text(nd.get("shape") or "rect").strip().lower()
                if shp:
                    shapes[nid] = shp
            else:
                lbl = _clean_text(nd).strip()
                if lbl:
                    nodes.append((f"N{i}", lbl))
        raw_edges = _as_list(obj.get("edges") or obj.get("connections"))
        edges = [
            (
                _clean_text(e.get("from", "")).strip(),
                _clean_text(e.get("to", "")).strip(),
                _clean_text(e.get("label", "")).strip(),
            )
            for e in raw_edges
            if isinstance(e, dict)
        ]
        if not nodes and obj.get("layers"):
            for li, layer in enumerate(_as_list(obj.get("layers"))):
                if isinstance(layer, dict):
                    lbl = _clean_text(layer.get("name") or layer.get("label") or f"Tầng {li + 1}").strip()
                    comps = [_clean_text(c).strip() for c in _as_list(layer.get("components")) if _clean_text(c).strip()]
                    if comps:
                        lbl = f"{lbl}: {', '.join(comps[:3])}"
                    nodes.append((f"L{li}", lbl))
                else:
                    lbl = _clean_text(layer).strip()
                    if lbl:
                        nodes.append((f"L{li}", lbl))
            edges = [(nodes[i][0], nodes[i + 1][0], "") for i in range(len(nodes) - 1)]
        if not nodes and obj.get("steps"):
            steps = [_clean_text(s).strip() for s in _as_list(obj.get("steps")) if _clean_text(s).strip()]
            nodes = [(f"S{i}", s) for i, s in enumerate(steps)]
            edges = [(f"S{i}", f"S{i + 1}", "") for i in range(len(nodes) - 1)]
    elif kind == "tree":
        tree_obj = _as_dict(spec.get("tree"))
        if tree_obj:
            t_nodes, t_edges, _ = _extract_tree_graph(tree_obj)
            nodes, edges = t_nodes, t_edges
    elif kind == "circuit":
        circ = _as_dict(spec.get("circuit"))
        comps = _as_list(circ.get("components"))
        for i, c in enumerate(comps):
            if isinstance(c, dict):
                base = _clean_text(c.get("label") or c.get("kind") or f"K{i}").strip()
                val = _clean_text(c.get("value") or "").strip()
                lbl = f"{base} ({val})" if val else base
            else:
                lbl = _clean_text(c).strip()
            if lbl:
                nodes.append((f"K{i}", lbl))
        edges = [(f"K{i}", f"K{i + 1}", "") for i in range(len(nodes) - 1)]

    if not nodes:
        labels = [
            _clean_text(x).strip()
            for x in _as_list(visual.get("mustIncludeLabels"))
            if _clean_text(x).strip()
        ][:MAX_FLOW_NODES]
        nodes = [(f"L{i}", lb) for i, lb in enumerate(labels)] or [
            ("N0", _clean_text(visual.get("description") or kind.upper()))
        ]
        edges = [(f"L{i}", f"L{i + 1}", "") for i in range(len(nodes) - 1)]

    max_nodes = MAX_TREE_NODES if kind == "tree" else MAX_FLOW_NODES
    capped_nodes = nodes[:max_nodes]
    valid_ids = {nid for nid, _ in capped_nodes}
    capped_edges = [e for e in edges if e[0] in valid_ids and e[1] in valid_ids][:16]
    return capped_nodes, capped_edges, shapes, direction


def _extract_graph(
    visual: dict[str, Any],
    kind: str,
) -> tuple[list[tuple[str, str]], list[tuple[str, str, str]]]:
    nodes, edges, _, _ = _extract_graph_meta(visual, kind)
    return nodes, edges


def _compute_node_depths(
    nodes: list[tuple[str, str]],
    edges: list[tuple[str, str, str]],
) -> dict[str, int]:
    depths: dict[str, int] = {}
    if not nodes:
        return depths
    children_map: dict[str, list[str]] = {nid: [] for nid, _ in nodes}
    indeg: dict[str, int] = {nid: 0 for nid, _ in nodes}
    for src, dst, _ in edges:
        if src in children_map and dst in indeg:
            children_map[src].append(dst)
            indeg[dst] += 1
    roots = [nid for nid, _ in nodes if indeg[nid] == 0] or [nodes[0][0]]
    queue: list[tuple[str, int]] = [(r, 0) for r in roots]
    while queue:
        cur, d = queue.pop(0)
        if cur in depths:
            continue
        depths[cur] = d
        for nxt in children_map.get(cur, []):
            if nxt not in depths:
                queue.append((nxt, d + 1))
    for nid, _ in nodes:
        depths.setdefault(nid, 0)
    return depths


def _parse_sequential_numbered_items(raw_text: str) -> list[tuple[int, str, str]]:
    """Return [(num, body_text, full_segment)] for sequential 1, 2, 3... prefixes without breaking mid-equation."""
    collapsed = " ".join(_clean_text(raw_text).split())
    if not collapsed:
        return []
    seq_matches: list[re.Match[str]] = []
    expected = 1
    for m in _MULTI_ANS_ITEM_RE.finditer(collapsed):
        if int(m.group(1)) == expected:
            seq_matches.append(m)
            expected += 1
    if len(seq_matches) < 2:
        return []
    out: list[tuple[int, str, str]] = []
    for i, m in enumerate(seq_matches):
        end_idx = seq_matches[i + 1].start() if i + 1 < len(seq_matches) else len(collapsed)
        body = collapsed[m.end() : end_idx].rstrip("; ").strip()
        full_seg = collapsed[m.start() : end_idx].rstrip("; ").strip()
        if body:
            out.append((int(m.group(1)), body, full_seg))
    return out if len(out) >= 2 else []


def _parse_minicheck_answers(mc: dict[str, Any]) -> dict[str, Any]:
    """Parse miniCheck into structured question, multi-card answer items, and hint."""
    q = _clean_text(mc.get("question") or "").strip()
    raw_ans = _clean_text(mc.get("answer") or "").strip()
    hint = _clean_text(mc.get("hint") or "").strip()
    items: list[str] = []
    if raw_ans:
        if "\n" in raw_ans:
            items = [ln.strip() for ln in raw_ans.splitlines() if ln.strip()]
        else:
            seq_items = _parse_sequential_numbered_items(raw_ans)
            if seq_items:
                items = [full_seg for _num, _body, full_seg in seq_items]
            else:
                items = [raw_ans]
    return {"question": q, "items": items, "hint": hint}


# ---------------------------------------------------------------------------
# Shared Deterministic Layout Engines (Layered DAG & Weighted Multi-Depth Tree)
# ---------------------------------------------------------------------------


def _layout_layered_graph(
    nodes: list[tuple[str, str]],
    edges: list[tuple[str, str, str]],
    direction: str,
    width: float,
    height: float,
) -> dict[str, Any]:
    """Compute non-overlapping layered coordinates for LR or TD graphs with feedback routing."""
    idx_of = {nid: i for i, (nid, _) in enumerate(nodes)}
    valid_edges = [(src, dst, lbl) for src, dst, lbl in edges if src in idx_of and dst in idx_of]

    adj: dict[str, list[int]] = {nid: [] for nid, _ in nodes}
    indeg: dict[str, int] = {nid: 0 for nid, _ in nodes}
    for ei, (src, dst, _) in enumerate(valid_edges):
        adj[src].append(ei)
        if src != dst:
            indeg[dst] += 1

    state: dict[str, int] = {nid: 0 for nid, _ in nodes}  # 0=unvisited, 1=active, 2=done
    is_back_edge = [False] * len(valid_edges)
    roots = [nid for nid, _ in nodes if indeg[nid] == 0]
    if not roots and nodes:
        roots = [nodes[0][0]]

    for seed in roots + [nid for nid, _ in nodes]:
        if state[seed] != 0:
            continue
        state[seed] = 1
        stack: list[tuple[str, int]] = [(seed, 0)]
        while stack:
            u, pos = stack[-1]
            u_edges = adj[u]
            if pos < len(u_edges):
                stack[-1] = (u, pos + 1)
                ei = u_edges[pos]
                _, v, _ = valid_edges[ei]
                if state[v] == 1:
                    is_back_edge[ei] = True
                elif state[v] == 0:
                    state[v] = 1
                    stack.append((v, 0))
            else:
                state[u] = 2
                stack.pop()

    fwd_edges: list[tuple[str, str, str]] = []
    fb_edges: list[tuple[str, str, str]] = []
    for ei, edge in enumerate(valid_edges):
        if is_back_edge[ei]:
            fb_edges.append(edge)
        else:
            fwd_edges.append(edge)

    layer_of: dict[str, int] = {nid: 0 for nid, _ in nodes}
    if fwd_edges:
        for _ in range(len(nodes)):
            changed = False
            for src, dst, _ in fwd_edges:
                cand = layer_of[src] + 1
                if cand > layer_of[dst]:
                    layer_of[dst] = cand
                    changed = True
            if not changed:
                break
    elif len(nodes) > 1:
        # Disconnected nodes: spread cleanly across layers
        for i, (nid, _) in enumerate(nodes):
            layer_of[nid] = i if len(nodes) <= 5 else i % math.ceil(len(nodes) / 2)

    layers: dict[int, list[tuple[str, str]]] = {}
    for item in nodes:
        layers.setdefault(layer_of[item[0]], []).append(item)

    sorted_keys = sorted(layers.keys())
    num_layers = max(len(sorted_keys), 1)
    has_fb = bool(fb_edges)
    has_fwd_labels = any(lbl for _, _, lbl in fwd_edges)

    boxes: dict[str, tuple[float, float, float, float]] = {}

    if direction == "LR":
        pad_x = width * 0.035
        pad_top = height * (0.12 if has_fwd_labels else 0.07)
        fb_band = height * (0.34 if has_fb else 0.0)
        pad_bot = height * 0.06 + fb_band
        usable_w = max(width - 2 * pad_x, width * 0.55)
        usable_h = max(height - pad_top - pad_bot, height * 0.42)

        if has_fwd_labels:
            gap_cap = width * (0.125 if num_layers >= 4 else 0.165)
            gap_share = usable_w * (0.34 if num_layers >= 4 else 0.38)
        else:
            gap_cap = width * (0.065 if num_layers >= 4 else 0.095)
            gap_share = usable_w * (0.24 if num_layers >= 4 else 0.30)
        col_gap = (
            min(gap_cap, gap_share / max(num_layers - 1, 1))
            if num_layers > 1
            else 0.0
        )
        bw = (usable_w - col_gap * max(num_layers - 1, 0)) / num_layers
        bw = min(bw, width * 0.34) if num_layers <= 2 else bw
        total_w = bw * num_layers + col_gap * max(num_layers - 1, 0)
        start_x = (width - total_w) / 2.0

        for l_idx, l_key in enumerate(sorted_keys):
            col_items = layers[l_key]
            k = len(col_items)
            row_gap = min(usable_h * 0.09, usable_h * 0.24 / max(k - 1, 1)) if k > 1 else 0.0
            raw_bh = (usable_h - row_gap * max(k - 1, 0)) / max(k, 1)
            aspect_cap = max(height * 0.24, bw * 0.85)
            max_bh = min(usable_h * (0.44 if k == 1 else 0.42), aspect_cap)
            bh = min(raw_bh, max_bh)
            col_h = bh * k + row_gap * max(k - 1, 0)
            start_y = pad_top + (usable_h - col_h) / 2.0
            cx = start_x + l_idx * (bw + col_gap) + bw / 2.0
            for r_idx, (nid, _) in enumerate(col_items):
                cy = start_y + r_idx * (bh + row_gap) + bh / 2.0
                boxes[nid] = (cx, cy, bw, bh)

        max_bottom = max((cy + bh / 2.0 for _, cy, _, bh in boxes.values()), default=height * 0.58)
        fb_track = min(height - height * 0.08, max_bottom + height * 0.16)
    else:
        pad_x = width * 0.045
        fb_band = width * (0.28 if has_fb else 0.0)
        pad_top = height * 0.045
        pad_bot = height * 0.045
        usable_w = max(width - 2 * pad_x - fb_band, width * 0.54)
        usable_h = max(height - pad_top - pad_bot, height * 0.62)

        row_gap = (
            min(height * 0.085, usable_h * 0.30 / max(num_layers - 1, 1))
            if num_layers > 1
            else 0.0
        )
        bh = (usable_h - row_gap * max(num_layers - 1, 0)) / num_layers
        bh = min(bh, height * 0.24)
        total_h = bh * num_layers + row_gap * max(num_layers - 1, 0)
        start_y = pad_top + (usable_h - total_h) / 2.0

        parents_of: dict[str, list[str]] = {nid: [] for nid, _ in nodes}
        for src, dst, _ in fwd_edges:
            parents_of[dst].append(src)
        center_x = pad_x + usable_w / 2.0

        for l_idx, l_key in enumerate(sorted_keys):
            row_items = layers[l_key]
            k = len(row_items)
            col_gap = min(usable_w * 0.08, usable_w * 0.20 / max(k - 1, 1)) if k > 1 else 0.0
            max_bw = usable_w * (0.76 if k == 1 else 0.47)
            bw = min((usable_w - col_gap * max(k - 1, 0)) / max(k, 1), max_bw)
            cy = start_y + l_idx * (bh + row_gap) + bh / 2.0

            if k == 1:
                nid = row_items[0][0]
                plist = [p for p in parents_of.get(nid, []) if p in boxes]
                if len(plist) == 1 and (
                    len(layers[layer_of[plist[0]]]) > 1
                    or abs(boxes[plist[0]][0] - center_x) > usable_w * 0.08
                ):
                    # Align single-parent branch chain cleanly beneath its parent column
                    target_cx = boxes[plist[0]][0]
                    bw = min(bw, usable_w * 0.48)
                    cx = max(pad_x + bw / 2.0, min(pad_x + usable_w - bw / 2.0, target_cx))
                else:
                    cx = center_x
                boxes[nid] = (cx, cy, bw, bh)
            else:
                row_w = bw * k + col_gap * (k - 1)
                start_x = pad_x + (usable_w - row_w) / 2.0
                for c_idx, (nid, _) in enumerate(row_items):
                    cx = start_x + c_idx * (bw + col_gap) + bw / 2.0
                    boxes[nid] = (cx, cy, bw, bh)

        max_right = max((cx + bw / 2.0 for cx, _, bw, _ in boxes.values()), default=width * 0.68)
        fb_track = min(width - width * 0.08, max_right + width * 0.12)

    return {
        "boxes": boxes,
        "fwd_edges": fwd_edges,
        "fb_edges": fb_edges,
        "direction": direction,
        "fb_track": fb_track,
    }


def _layout_tree(
    root: dict[str, Any],
    width: float,
    height: float,
) -> dict[str, Any]:
    """Compute weighted horizontal multi-depth tree positions with zero sibling collision."""
    weights: dict[str, float] = {}
    max_depth = 0
    flat_nodes: list[dict[str, Any]] = []
    parent_children: list[tuple[str, list[str]]] = []

    def measure(nd: dict[str, Any]) -> float:
        nonlocal max_depth
        max_depth = max(max_depth, nd["depth"])
        lbl_w = max(1.0, min(2.4, len(nd["label"]) / 7.5))
        children = nd.get("children") or []
        if not children:
            weights[nd["id"]] = lbl_w
            return lbl_w
        ch_sum = sum(measure(c) for c in children)
        w = max(ch_sum, lbl_w)
        weights[nd["id"]] = w
        return w

    measure(root)
    num_levels = max_depth + 1
    pad_x = width * 0.025
    pad_y = height * 0.05
    usable_w = max(width - 2 * pad_x, width * 0.6)
    usable_h = max(height - 2 * pad_y, height * 0.6)

    level_gap = (
        min(height * 0.11, usable_h * 0.34 / max(num_levels - 1, 1))
        if num_levels > 1
        else 0.0
    )
    bh = min(height * 0.20, (usable_h - level_gap * max(num_levels - 1, 0)) / num_levels)
    total_h = bh * num_levels + level_gap * max(num_levels - 1, 0)
    start_y = pad_y + (usable_h - total_h) / 2.0

    boxes: dict[str, tuple[float, float, float, float]] = {}
    gap_x = max(width * 0.015, 0.08 if width < 20 else 9.0)

    def place(nd: dict[str, Any], x0: float, x1: float) -> float:
        nid = nd["id"]
        depth = nd["depth"]
        cy = start_y + depth * (bh + level_gap) + bh / 2.0
        children = nd.get("children") or []
        span = max(x1 - x0, gap_x * 2.0)

        if not children:
            cx = (x0 + x1) / 2.0
            bw = max(span - gap_x, span * 0.78)
            bw = min(bw, usable_w * 0.36)
        else:
            ch_total = sum(weights[c["id"]] for c in children)
            cur_x = x0
            ch_centers: list[float] = []
            for c in children:
                frac = weights[c["id"]] / max(ch_total, 1e-6)
                ch_w = (x1 - x0) * frac
                ch_centers.append(place(c, cur_x, cur_x + ch_w))
                cur_x += ch_w
            cx = (ch_centers[0] + ch_centers[-1]) / 2.0
            ideal_bw = min(usable_w * (0.34 if depth == 0 else 0.28), max(span * 0.56, usable_w * 0.17))
            bw = min(span - gap_x, ideal_bw)
            bw = max(bw, min(span * 0.88, usable_w * 0.15))
            parent_children.append((nid, [c["id"] for c in children]))

        boxes[nid] = (cx, cy, bw, bh)
        flat_nodes.append(nd)
        return cx

    place(root, pad_x, pad_x + usable_w)
    return {
        "nodes": flat_nodes,
        "boxes": boxes,
        "parent_children": parent_children,
        "max_depth": max_depth,
    }


# ---------------------------------------------------------------------------
# Pure-Python Zero-Dependency XSS-Safe Inline <svg> Generators (HTML)
# ---------------------------------------------------------------------------


def _svg_text_block(
    cx: float,
    cy: float,
    lines: list[str],
    font_size: float,
    fill: str,
    bold: bool = False,
) -> str:
    line_h = font_size * 1.24
    start_y = cy - (len(lines) - 1) * line_h / 2.0
    weight = "700" if bold else "500"
    tspans = "".join(
        f"<tspan x='{cx:.1f}' y='{(start_y + i * line_h):.1f}'>{_esc(ln)}</tspan>"
        for i, ln in enumerate(lines)
    )
    return (
        f"<text text-anchor='middle' dominant-baseline='central' "
        f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' "
        f"font-size='{font_size:.1f}' font-weight='{weight}' fill='{fill}'>{tspans}</text>"
    )


def _pill_dims(label: str, font_size: float) -> tuple[float, float]:
    clean = _clean_text(label).strip()
    pw = max(62.0, len(clean) * (font_size * 0.60) + 22.0)
    ph = font_size + 12.0
    return pw, ph


def _rect_hits_boxes(cx: float, cy: float, rw: float, rh: float, boxes: dict[str, tuple[float, float, float, float]]) -> bool:
    for bx, by, bw, bh in boxes.values():
        if abs(cx - bx) < (rw + bw) / 2.0 + 4.0 and abs(cy - by) < (rh + bh) / 2.0 + 4.0:
            return True
    return False


def _svg_pill_label(
    cx: float,
    cy: float,
    label: str,
    bg: str,
    border: str,
    text_color: str,
    font_size: float = 15.0,
) -> str:
    clean = _clean_text(label).strip()
    if not clean:
        return ""
    pw, ph = _pill_dims(clean, font_size)
    return (
        f"<g class='svg-pill'>"
        f"<rect x='{(cx - pw / 2.0):.1f}' y='{(cy - ph / 2.0):.1f}' "
        f"width='{pw:.1f}' height='{ph:.1f}' rx='{ph / 2.0:.1f}' "
        f"fill='{bg}' stroke='{border}' stroke-width='1.8'/>"
        f"<text x='{cx:.1f}' y='{cy:.1f}' text-anchor='middle' dominant-baseline='central' "
        f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' "
        f"font-size='{font_size:.1f}' font-weight='700' fill='{text_color}'>{_esc(clean)}</text>"
        f"</g>"
    )


def _svg_diagram(
    visual: dict[str, Any],
    kind: str,
    pal: dict[str, Any],
    svg_uid: int,
    wide: bool = False,
) -> str:
    nodes, edges, shapes, direction = _extract_graph_meta(visual, kind)
    w, h = (960.0, 400.0) if wide else (720.0, 420.0)
    layout = _layout_layered_graph(nodes, edges, direction, w, h)
    boxes: dict[str, tuple[float, float, float, float]] = layout["boxes"]
    fwd_edges: list[tuple[str, str, str]] = layout["fwd_edges"]
    fb_edges: list[tuple[str, str, str]] = layout["fb_edges"]

    alt_text = _clean_text(
        visual.get("altText") or visual.get("description") or visual.get("caption") or kind
    ).strip()
    label_map = dict(nodes)
    edge_summary = "; ".join(
        f"{label_map.get(a, a)} → {label_map.get(b, b)}" + (f" ({el})" if el else "")
        for a, b, el in edges
    )
    desc_text = edge_summary or ", ".join(lbl for _, lbl in nodes)

    mf = f"af{svg_uid}"
    mb = f"ab{svg_uid}"
    arrow_col = pal["nodeBorder"]
    fb_col = pal["teal"]
    pill_bg = pal["surface"] if pal["isDark"] else "#FFFFFF"

    parts: list[str] = [
        f"<svg class='v-svg' viewBox='0 0 {int(w)} {int(h)}' preserveAspectRatio='xMidYMid meet' "
        f"role='img' aria-label='{_esc(alt_text)}' xmlns='http://www.w3.org/2000/svg'>",
        f"<title>{_esc(alt_text)}</title>",
        f"<desc>{_esc(desc_text)}</desc>",
        "<defs>",
        f"<marker id='{mf}' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' orient='auto-start-reverse'>"
        f"<path d='M 0 1 L 10 5 L 0 9 z' fill='{arrow_col}'/></marker>",
        f"<marker id='{mb}' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='8' markerHeight='8' orient='auto-start-reverse'>"
        f"<path d='M 0 1 L 10 5 L 0 9 z' fill='{fb_col}'/></marker>",
        "</defs>",
    ]

    fwd_pill_fs = 15.0 if not wide else 15.5
    fb_pill_fs = 16.0
    max_node_bot = max((cy + bh / 2.0 for _, cy, _, bh in boxes.values()), default=h * 0.56)
    max_node_right = max((cx + bw / 2.0 for cx, _, bw, _ in boxes.values()), default=w * 0.66)

    # Forward edges
    for src, dst, elbl in fwd_edges:
        if src not in boxes or dst not in boxes:
            continue
        sx, sy, sw, sh = boxes[src]
        dx, dy, dw, dh = boxes[dst]
        if direction == "LR":
            x1, y1 = sx + sw / 2.0, sy
            x2, y2 = dx - dw / 2.0 - 4.0, dy
            if abs(y1 - y2) < 4.0:
                parts.append(
                    f"<line x1='{x1:.1f}' y1='{y1:.1f}' x2='{x2:.1f}' y2='{y2:.1f}' "
                    f"stroke='{arrow_col}' stroke-width='2.4' marker-end='url(#{mf})'/>"
                )
                mx, my = (x1 + x2) / 2.0, y1 - 18.0
            else:
                cx_mid = (x1 + x2) / 2.0
                parts.append(
                    f"<path d='M {x1:.1f} {y1:.1f} C {cx_mid:.1f} {y1:.1f}, {cx_mid:.1f} {y2:.1f}, {x2:.1f} {y2:.1f}' "
                    f"fill='none' stroke='{arrow_col}' stroke-width='2.4' marker-end='url(#{mf})'/>"
                )
                mx, my = cx_mid, (y1 + y2) / 2.0
        else:
            x1, y1 = sx, sy + sh / 2.0
            x2, y2 = dx, dy - dh / 2.0 - 4.0
            if abs(x1 - x2) < 4.0:
                parts.append(
                    f"<line x1='{x1:.1f}' y1='{y1:.1f}' x2='{x2:.1f}' y2='{y2:.1f}' "
                    f"stroke='{arrow_col}' stroke-width='2.4' marker-end='url(#{mf})'/>"
                )
                mx, my = x1 + 56.0, (y1 + y2) / 2.0
            else:
                cy_mid = (y1 + y2) / 2.0
                parts.append(
                    f"<path d='M {x1:.1f} {y1:.1f} C {x1:.1f} {cy_mid:.1f}, {x2:.1f} {cy_mid:.1f}, {x2:.1f} {y2:.1f}' "
                    f"fill='none' stroke='{arrow_col}' stroke-width='2.4' marker-end='url(#{mf})'/>"
                )
                mx, my = (x1 + x2) / 2.0, cy_mid
        if elbl:
            pw, ph = _pill_dims(elbl, fwd_pill_fs)
            if _rect_hits_boxes(mx, my, pw, ph, boxes):
                if direction == "LR":
                    above = min(sy - sh / 2.0, dy - dh / 2.0) - ph / 2.0 - 8.0
                    below = max(sy + sh / 2.0, dy + dh / 2.0) + ph / 2.0 + 8.0
                    if above >= ph / 2.0 + 4.0 and not _rect_hits_boxes(mx, above, pw, ph, boxes):
                        my = above
                    elif below <= h - ph / 2.0 - 4.0 and not _rect_hits_boxes(mx, below, pw, ph, boxes):
                        my = below
                else:
                    right = max(sx + sw / 2.0, dx + dw / 2.0) + pw / 2.0 + 10.0
                    left = min(sx - sw / 2.0, dx - dw / 2.0) - pw / 2.0 - 10.0
                    if right <= w - pw / 2.0 - 4.0 and not _rect_hits_boxes(right, my, pw, ph, boxes):
                        mx = right
                    elif left >= pw / 2.0 + 4.0 and not _rect_hits_boxes(left, my, pw, ph, boxes):
                        mx = left
            parts.append(_svg_pill_label(mx, my, elbl, pill_bg, arrow_col, pal["text"], fwd_pill_fs))

    # Feedback backward arcs (non-colliding curved Bezier in Feedback Teal #0F766E)
    for fb_i, (src, dst, elbl) in enumerate(fb_edges):
        if src not in boxes or dst not in boxes:
            continue
        sx, sy, sw, sh = boxes[src]
        dx, dy, dw, dh = boxes[dst]
        if direction == "LR":
            x1, y1 = sx, sy + sh / 2.0
            x2, y2 = dx, dy + dh / 2.0 + 4.0
            _, ph = _pill_dims(elbl or "fb", fb_pill_fs)
            mid_x = (x1 + x2) / 2.0
            mid_y = min(h - ph / 2.0 - 6.0, max_node_bot + ph / 2.0 + 18.0 + fb_i * (ph + 10.0))
            ctrl_y = (mid_y - 0.25 * ((y1 + y2) / 2.0)) / 0.75
            parts.append(
                f"<path class='svg-feedback' d='M {x1:.1f} {y1:.1f} "
                f"C {x1:.1f} {ctrl_y:.1f}, {x2:.1f} {ctrl_y:.1f}, {x2:.1f} {y2:.1f}' "
                f"fill='none' stroke='{fb_col}' stroke-width='2.8' marker-end='url(#{mb})'/>"
            )
            if elbl:
                parts.append(_svg_pill_label(mid_x, mid_y, elbl, pill_bg, fb_col, fb_col, fb_pill_fs))
        else:
            x1, y1 = sx + sw / 2.0, sy
            x2, y2 = dx + dw / 2.0 + 4.0, dy
            pw, _ = _pill_dims(elbl or "fb", fb_pill_fs)
            mid_x = min(w - pw / 2.0 - 6.0, max_node_right + pw / 2.0 + 18.0 + fb_i * 30.0)
            mid_y = (y1 + y2) / 2.0
            ctrl_x = (mid_x - 0.25 * ((x1 + x2) / 2.0)) / 0.75
            parts.append(
                f"<path class='svg-feedback' d='M {x1:.1f} {y1:.1f} "
                f"C {ctrl_x:.1f} {y1:.1f}, {ctrl_x:.1f} {y2:.1f}, {x2:.1f} {y2:.1f}' "
                f"fill='none' stroke='{fb_col}' stroke-width='2.8' marker-end='url(#{mb})'/>"
            )
            if elbl:
                parts.append(_svg_pill_label(mid_x, mid_y, elbl, pill_bg, fb_col, fb_col, fb_pill_fs))

    # Nodes (>=16-18px equivalent at 1280x720)
    base_fs = 19.0 if wide else 21.0
    min_fs = 16.0 if wide else 17.5
    for idx, (nid, lbl) in enumerate(nodes):
        cx, cy, bw, bh = boxes[nid]
        is_root = idx == 0
        is_diamond = shapes.get(nid) == "diamond"
        fill = pal["primary"] if is_root else pal["nodeFill"]
        stroke = pal["primary"] if is_root else pal["nodeBorder"]
        txt_col = _contrast_ink(fill) if is_root else pal["text"]
        font_sz = base_fs if bw >= 145 else (base_fs - 1.5 if bw >= 100 else min_fs)
        max_lines = 2 if bh < 66 else 3
        lines = _wrap_lines(lbl, max(7, int((bw - 16) / (font_sz * 0.56))), max_lines=max_lines)
        while (len(lines) * font_sz * 1.24 > bh - 8.0 or any(len(ln) * font_sz * 0.56 > bw - 10.0 for ln in lines)) and font_sz > min_fs:
            font_sz = max(min_fs, font_sz - 1.5)
            lines = _wrap_lines(lbl, max(7, int((bw - 14) / (font_sz * 0.56))), max_lines=max_lines)

        parts.append("<g class='svg-node'>")
        parts.append(f"<title>{_esc(lbl)}</title>")
        if is_diamond:
            pts = (
                f"{cx:.1f},{(cy - bh / 2.0):.1f} "
                f"{(cx + bw / 2.0):.1f},{cy:.1f} "
                f"{cx:.1f},{(cy + bh / 2.0):.1f} "
                f"{(cx - bw / 2.0):.1f},{cy:.1f}"
            )
            parts.append(
                f"<polygon points='{pts}' fill='{pal['remBg']}' stroke='{pal['amber']}' stroke-width='2.2'/>"
            )
            txt_col = pal["text"]
        else:
            parts.append(
                f"<rect x='{(cx - bw / 2.0):.1f}' y='{(cy - bh / 2.0):.1f}' "
                f"width='{bw:.1f}' height='{bh:.1f}' rx='10' ry='10' "
                f"fill='{fill}' stroke='{stroke}' stroke-width='2.2'/>"
            )
        parts.append(_svg_text_block(cx, cy, lines, font_sz, txt_col, bold=is_root or is_diamond))
        parts.append("</g>")

    parts.append("</svg>")
    return "".join(parts)


def _svg_tree(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int, wide: bool = False) -> str:
    spec = _as_dict(visual.get("visualSpec"))
    tree_obj = _as_dict(spec.get("tree"))
    root = _extract_tree_structure(tree_obj)
    if root is None:
        return _svg_diagram(visual, "tree", pal, svg_uid, wide=wide)

    w, h = (960.0, 400.0) if wide else (720.0, 420.0)
    layout = _layout_tree(root, w, h)
    boxes: dict[str, tuple[float, float, float, float]] = layout["boxes"]
    nodes: list[dict[str, Any]] = layout["nodes"]
    parent_children: list[tuple[str, list[str]]] = layout["parent_children"]

    alt_text = _clean_text(
        visual.get("altText") or visual.get("description") or visual.get("caption") or "Cây phân loại"
    ).strip()
    desc_text = " | ".join(nd["label"] for nd in nodes)
    line_col = pal["cardBorder"]

    parts: list[str] = [
        f"<svg class='v-svg v-svg-tree' viewBox='0 0 {int(w)} {int(h)}' preserveAspectRatio='xMidYMid meet' "
        f"role='img' aria-label='{_esc(alt_text)}' xmlns='http://www.w3.org/2000/svg'>",
        f"<title>{_esc(alt_text)}</title>",
        f"<desc>{_esc(desc_text)}</desc>",
    ]

    # Orthogonal tree connectors
    for pid, cids in parent_children:
        px, py, _, ph = boxes[pid]
        p_bot = py + ph / 2.0
        child_tops = [boxes[c][1] - boxes[c][3] / 2.0 for c in cids]
        child_xs = [boxes[c][0] for c in cids]
        mid_y = (p_bot + min(child_tops)) / 2.0
        parts.append(
            f"<line x1='{px:.1f}' y1='{p_bot:.1f}' x2='{px:.1f}' y2='{mid_y:.1f}' "
            f"stroke='{line_col}' stroke-width='2.2' stroke-linecap='round'/>"
        )
        if len(child_xs) > 1:
            parts.append(
                f"<line x1='{min(child_xs):.1f}' y1='{mid_y:.1f}' x2='{max(child_xs):.1f}' y2='{mid_y:.1f}' "
                f"stroke='{line_col}' stroke-width='2.2' stroke-linecap='round'/>"
            )
        for cid in cids:
            cx, cy, _, ch = boxes[cid]
            c_top = cy - ch / 2.0
            parts.append(
                f"<line x1='{cx:.1f}' y1='{mid_y:.1f}' x2='{cx:.1f}' y2='{c_top:.1f}' "
                f"stroke='{line_col}' stroke-width='2.2' stroke-linecap='round'/>"
            )

    # Tree node boxes
    for nd in nodes:
        nid = nd["id"]
        depth = nd["depth"]
        lbl = nd["label"]
        cx, cy, bw, bh = boxes[nid]

        if depth == 0:
            fill, stroke, txt_col, bold = pal["primary"], pal["primary"], _contrast_ink(pal["primary"]), True
        elif depth == 1:
            fill = pal["defBg"]
            stroke = pal["teal"]
            txt_col = pal["text"]
            bold = True
        elif depth == 2:
            fill = pal["nodeFill"]
            stroke = pal["nodeBorder"]
            txt_col = pal["text"]
            bold = False
        else:
            fill = pal["remBg"]
            stroke = pal["amber"]
            txt_col = pal["text"]
            bold = False

        base_fs = 20.5 if depth == 0 else (18.5 if bw >= 120 else 17.0)
        min_fs = 14.5
        font_sz = base_fs
        lines = _wrap_lines(lbl, max(15, int((bw - 10) / (font_sz * 0.50))), max_lines=2)
        while (
            len(lines) * font_sz * 1.24 > bh - 6.0
            or any(len(ln) * font_sz * 0.50 > bw - 8.0 for ln in lines)
        ) and font_sz > min_fs:
            font_sz = max(min_fs, font_sz - 1.5)
            lines = _wrap_lines(lbl, max(15, int((bw - 10) / (font_sz * 0.50))), max_lines=2)
        parts.append("<g class='svg-node'>")
        parts.append(f"<title>{_esc(lbl)}</title>")
        parts.append(
            f"<rect x='{(cx - bw / 2.0):.1f}' y='{(cy - bh / 2.0):.1f}' "
            f"width='{bw:.1f}' height='{bh:.1f}' rx='8' ry='8' "
            f"fill='{fill}' stroke='{stroke}' stroke-width='2.2'/>"
        )
        parts.append(_svg_text_block(cx, cy, lines, font_sz, txt_col, bold=bold))
        parts.append("</g>")

    parts.append("</svg>")
    return "".join(parts)


def _svg_chart(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int, wide: bool = False) -> str:
    chart = _extract_chart(visual)
    w, h = (960.0, 400.0) if wide else (720.0, 400.0)
    pad_l, pad_r, pad_t, pad_b = 72.0, 28.0, 56.0 if chart["title"] else 32.0, 74.0
    plot_w = w - pad_l - pad_r
    plot_h = h - pad_t - pad_b

    labels: list[str] = chart["labels"]
    series: list[dict[str, Any]] = chart["series"]
    all_vals = [v for s in series for v in s["values"]]
    max_val = max(max(all_vals, default=1.0), 1e-6)
    min_val = min(min(all_vals, default=0.0), 0.0)
    span = max(max_val - min_val, 1e-6)

    def y_of(v: float) -> float:
        return pad_t + plot_h * (1.0 - (v - min_val) / span)

    colors = [pal["primary"], pal["teal"], pal["amber"], pal["secondary"]]
    alt_text = _clean_text(
        visual.get("altText") or visual.get("description") or chart["title"] or "Biểu đồ"
    ).strip()
    desc_text = "; ".join(
        f"{lb}: " + ", ".join(f"{s['name']}={s['values'][i]:g}" for s in series)
        for i, lb in enumerate(labels)
    )

    parts: list[str] = [
        f"<svg class='v-svg v-svg-chart' viewBox='0 0 {int(w)} {int(h)}' preserveAspectRatio='xMidYMid meet' "
        f"role='img' aria-label='{_esc(alt_text)}' xmlns='http://www.w3.org/2000/svg'>",
        f"<title>{_esc(alt_text)}</title>",
        f"<desc>{_esc(desc_text)}</desc>",
    ]
    if chart["title"]:
        parts.append(
            f"<text x='{w / 2.0:.1f}' y='28' text-anchor='middle' "
            f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='20' font-weight='700' "
            f"fill='{pal['text']}'>{_esc(chart['title'])}</text>"
        )

    # Gridlines & Y-ticks
    for ti in range(5):
        v = min_val + span * ti / 4.0
        yy = y_of(v)
        parts.append(
            f"<line x1='{pad_l:.1f}' y1='{yy:.1f}' x2='{(w - pad_r):.1f}' y2='{yy:.1f}' "
            f"stroke='{pal['tableBorder']}' stroke-width='1' stroke-dasharray='4 4'/>"
        )
        parts.append(
            f"<text x='{(pad_l - 10):.1f}' y='{yy:.1f}' text-anchor='end' dominant-baseline='central' "
            f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='15' fill='{pal['muted']}'>{v:g}</text>"
        )

    base_y = y_of(0.0)
    parts.append(
        f"<line x1='{pad_l:.1f}' y1='{base_y:.1f}' x2='{(w - pad_r):.1f}' y2='{base_y:.1f}' "
        f"stroke='{pal['cardBorder']}' stroke-width='2'/>"
    )
    parts.append(
        f"<line x1='{pad_l:.1f}' y1='{pad_t:.1f}' x2='{pad_l:.1f}' y2='{(pad_t + plot_h):.1f}' "
        f"stroke='{pal['cardBorder']}' stroke-width='2'/>"
    )

    n = max(len(labels), 1)
    slot_w = plot_w / n

    if chart["chartType"] == "line":
        for si, s in enumerate(series):
            col = colors[si % len(colors)]
            pts = [
                (pad_l + (i + 0.5) * slot_w, y_of(val))
                for i, val in enumerate(s["values"])
            ]
            poly = " ".join(f"{px:.1f},{py:.1f}" for px, py in pts)
            parts.append(
                f"<polyline points='{poly}' fill='none' stroke='{col}' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/>"
            )
            for i, (px, py) in enumerate(pts):
                parts.append(f"<circle cx='{px:.1f}' cy='{py:.1f}' r='5.5' fill='{col}' stroke='#FFFFFF' stroke-width='1.5'/>")
                parts.append(
                    f"<text x='{px:.1f}' y='{(py - 12):.1f}' text-anchor='middle' "
                    f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='15' font-weight='700' "
                    f"fill='{pal['text']}'>{s['values'][i]:g}</text>"
                )
    else:
        n_ser = max(len(series), 1)
        group_w = slot_w * 0.72
        bar_w = max(10.0, group_w / n_ser - 4.0)
        for i in range(n):
            gx = pad_l + i * slot_w + (slot_w - group_w) / 2.0
            for si, s in enumerate(series):
                col = colors[si % len(colors)]
                val = s["values"][i]
                bx = gx + si * (group_w / n_ser) + 2.0
                vy = y_of(val)
                top_y = min(vy, base_y)
                bh = max(2.0, abs(base_y - vy))
                parts.append(
                    f"<rect x='{bx:.1f}' y='{top_y:.1f}' width='{bar_w:.1f}' height='{bh:.1f}' rx='4' fill='{col}'/>"
                )
                parts.append(
                    f"<text x='{(bx + bar_w / 2.0):.1f}' y='{(top_y - 7):.1f}' text-anchor='middle' "
                    f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='15' font-weight='700' "
                    f"fill='{pal['text']}'>{val:g}</text>"
                )

    for i, lb in enumerate(labels):
        lx = pad_l + (i + 0.5) * slot_w
        wrapped = _wrap_lines(lb, max(8, int(slot_w / 9.5)), max_lines=2)
        parts.append(_svg_text_block(lx, pad_t + plot_h + 28.0, wrapped, 15.5, pal["text"]))

    if len(series) > 1:
        leg_x = pad_l + 8.0
        for si, s in enumerate(series):
            col = colors[si % len(colors)]
            parts.append(f"<rect x='{leg_x:.1f}' y='{(h - 19):.1f}' width='13' height='13' rx='2' fill='{col}'/>")
            parts.append(
                f"<text x='{(leg_x + 19):.1f}' y='{(h - 12):.1f}' dominant-baseline='central' "
                f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='14.5' fill='{pal['muted']}'>{_esc(s['name'])}</text>"
            )
            leg_x += max(100.0, len(s["name"]) * 8.5 + 36.0)

    parts.append("</svg>")
    return "".join(parts)


def _svg_timeline(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int, wide: bool = False) -> str:
    events = _extract_timeline_events(visual)[:6]
    w, h = (960.0, 380.0) if wide else (720.0, 380.0)
    n = max(len(events), 1)
    pad_x = 26.0
    usable_w = w - 2 * pad_x
    spine_y = 92.0
    card_top = 148.0
    card_h = 198.0
    gap = 14.0
    card_w = (usable_w - gap * max(n - 1, 0)) / n

    alt_text = _clean_text(
        visual.get("altText") or visual.get("description") or visual.get("caption") or "Tiến trình"
    ).strip()
    desc_text = " | ".join(f"{p}: {d}" for p, d in events)

    parts: list[str] = [
        f"<svg class='v-svg v-svg-timeline' viewBox='0 0 {int(w)} {int(h)}' preserveAspectRatio='xMidYMid meet' "
        f"role='img' aria-label='{_esc(alt_text)}' xmlns='http://www.w3.org/2000/svg'>",
        f"<title>{_esc(alt_text)}</title>",
        f"<desc>{_esc(desc_text)}</desc>",
    ]
    first_cx = pad_x + card_w / 2.0
    last_cx = pad_x + (n - 1) * (card_w + gap) + card_w / 2.0
    if n > 1:
        parts.append(
            f"<line x1='{first_cx:.1f}' y1='{spine_y:.1f}' x2='{last_cx:.1f}' y2='{spine_y:.1f}' "
            f"stroke='{pal['cardBorder']}' stroke-width='3' stroke-linecap='round'/>"
        )

    period_col = pal.get("surfacePrimary") or _pick_readable([pal["primary"], pal["secondary"], pal["text"]], pal["surface"])
    badge_stroke = pal["surface"] if pal.get("isDark") else "#FFFFFF"
    for idx, (period, detail) in enumerate(events):
        cx = pad_x + idx * (card_w + gap) + card_w / 2.0
        badge_fill = pal["amber"] if idx == 0 else pal["primary"]
        badge_ink = _contrast_ink(badge_fill)
        p_lines = _wrap_lines(period, max(8, int(card_w / 9.2)), max_lines=2)
        parts.append(_svg_text_block(cx, 38.0, p_lines, 16.0, period_col, bold=True))
        parts.append(
            f"<line x1='{cx:.1f}' y1='{(spine_y + 18):.1f}' x2='{cx:.1f}' y2='{card_top:.1f}' "
            f"stroke='{pal['cardBorder']}' stroke-width='2'/>"
        )
        parts.append(
            f"<circle cx='{cx:.1f}' cy='{spine_y:.1f}' r='19' fill='{badge_fill}' stroke='{badge_stroke}' stroke-width='2.5'/>"
        )
        parts.append(
            f"<text x='{cx:.1f}' y='{spine_y:.1f}' text-anchor='middle' dominant-baseline='central' "
            f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='16.5' font-weight='700' fill='{badge_ink}'>{idx + 1}</text>"
        )
        parts.append("<g class='svg-node'>")
        parts.append(f"<title>{_esc(period)}: {_esc(detail)}</title>")
        parts.append(
            f"<rect x='{(cx - card_w / 2.0):.1f}' y='{card_top:.1f}' width='{card_w:.1f}' height='{card_h:.1f}' "
            f"rx='10' ry='10' fill='{pal['nodeFill']}' stroke='{pal['nodeBorder']}' stroke-width='2'/>"
        )
        font_sz = 17.5 if n <= 4 else 15.5
        d_lines = _wrap_lines(detail, max(8, int((card_w - 16) / (font_sz * 0.56))), max_lines=5)
        parts.append(_svg_text_block(cx, card_top + card_h / 2.0, d_lines, font_sz, pal["text"]))
        parts.append("</g>")

    parts.append("</svg>")
    return "".join(parts)


def _svg_process(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int, wide: bool = False) -> str:
    steps = _extract_steps(visual, "process")[:6]
    direction = _extract_direction(visual, "process")
    w, h = (960.0, 380.0) if wide else (720.0, 380.0)
    n = max(len(steps), 1)
    mf = f"ap{svg_uid}"

    alt_text = _clean_text(
        visual.get("altText") or visual.get("description") or visual.get("caption") or "Quy trình"
    ).strip()
    desc_text = " → ".join(steps)

    parts: list[str] = [
        f"<svg class='v-svg v-svg-process' viewBox='0 0 {int(w)} {int(h)}' preserveAspectRatio='xMidYMid meet' "
        f"role='img' aria-label='{_esc(alt_text)}' xmlns='http://www.w3.org/2000/svg'>",
        f"<title>{_esc(alt_text)}</title>",
        f"<desc>{_esc(desc_text)}</desc>",
        "<defs>",
        f"<marker id='{mf}' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' orient='auto-start-reverse'>"
        f"<path d='M 0 1 L 10 5 L 0 9 z' fill='{pal['nodeBorder']}'/></marker>",
        "</defs>",
    ]

    badge_stroke = pal["surface"] if pal.get("isDark") else "#FFFFFF"
    if direction == "LR" and n <= 4:
        pad_x = 24.0
        gap = 30.0
        card_w = (w - 2 * pad_x - gap * max(n - 1, 0)) / n
        card_h = 216.0
        cy = h / 2.0 + 8.0
        for idx, st in enumerate(steps):
            cx = pad_x + idx * (card_w + gap) + card_w / 2.0
            is_first = idx == 0
            fill = pal["primary"] if is_first else pal["nodeFill"]
            stroke = pal["primary"] if is_first else pal["nodeBorder"]
            tcol = _contrast_ink(fill) if is_first else pal["text"]
            badge_bg = pal["amber"] if is_first else pal["primary"]
            badge_ink = _contrast_ink(badge_bg)

            parts.append("<g class='svg-node'>")
            parts.append(f"<title>{idx + 1}. {_esc(st)}</title>")
            parts.append(
                f"<rect x='{(cx - card_w / 2.0):.1f}' y='{(cy - card_h / 2.0):.1f}' "
                f"width='{card_w:.1f}' height='{card_h:.1f}' rx='12' ry='12' "
                f"fill='{fill}' stroke='{stroke}' stroke-width='2'/>"
            )
            parts.append(
                f"<circle cx='{cx:.1f}' cy='{(cy - card_h / 2.0):.1f}' r='18' fill='{badge_bg}' stroke='{badge_stroke}' stroke-width='2'/>"
            )
            parts.append(
                f"<text x='{cx:.1f}' y='{(cy - card_h / 2.0):.1f}' text-anchor='middle' dominant-baseline='central' "
                f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='16' font-weight='700' fill='{badge_ink}'>{idx + 1}</text>"
            )
            font_sz = 18.5 if (wide or n <= 3) else 17.0
            lines = _wrap_lines(st, max(15, int((card_w - 16) / (font_sz * 0.52))), max_lines=5)
            parts.append(_svg_text_block(cx, cy + 8.0, lines, font_sz, tcol, bold=is_first))
            parts.append("</g>")
            if idx < n - 1:
                x1 = cx + card_w / 2.0 + 2.0
                x2 = x1 + gap - 6.0
                parts.append(
                    f"<line x1='{x1:.1f}' y1='{cy:.1f}' x2='{x2:.1f}' y2='{cy:.1f}' "
                    f"stroke='{pal['nodeBorder']}' stroke-width='2.4' marker-end='url(#{mf})'/>"
                )
    else:
        pad_x, pad_y = 40.0, 20.0
        gap = 18.0
        row_h = (h - 2 * pad_y - gap * max(n - 1, 0)) / n
        box_w = w - 2 * pad_x
        for idx, st in enumerate(steps):
            by = pad_y + idx * (row_h + gap)
            cy = by + row_h / 2.0
            is_first = idx == 0
            fill = pal["primary"] if is_first else pal["nodeFill"]
            stroke = pal["primary"] if is_first else pal["nodeBorder"]
            tcol = _contrast_ink(fill) if is_first else pal["text"]
            badge_bg = pal["amber"] if is_first else pal["primary"]
            badge_ink = _contrast_ink(badge_bg)
            parts.append("<g class='svg-node'>")
            parts.append(f"<title>{idx + 1}. {_esc(st)}</title>")
            parts.append(
                f"<rect x='{pad_x:.1f}' y='{by:.1f}' width='{box_w:.1f}' height='{row_h:.1f}' "
                f"rx='10' ry='10' fill='{fill}' stroke='{stroke}' stroke-width='2'/>"
            )
            parts.append(
                f"<circle cx='{(pad_x + 26):.1f}' cy='{cy:.1f}' r='15' fill='{badge_bg}' stroke='{badge_stroke}' stroke-width='1.5'/>"
            )
            parts.append(
                f"<text x='{(pad_x + 26):.1f}' y='{cy:.1f}' text-anchor='middle' dominant-baseline='central' "
                f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='15' font-weight='700' fill='{badge_ink}'>{idx + 1}</text>"
            )
            font_sz = 18.0 if n <= 4 else 16.5
            lines = _wrap_lines(st, max(28, int((box_w - 60) / (font_sz * 0.52))), max_lines=2)
            parts.append(_svg_text_block(pad_x + 34 + (box_w - 44) / 2.0, cy, lines, font_sz, tcol, bold=is_first))
            parts.append("</g>")
            if idx < n - 1:
                parts.append(
                    f"<line x1='{w / 2.0:.1f}' y1='{(by + row_h + 2):.1f}' "
                    f"x2='{w / 2.0:.1f}' y2='{(by + row_h + gap - 4):.1f}' "
                    f"stroke='{pal['nodeBorder']}' stroke-width='2.2' marker-end='url(#{mf})'/>"
                )

    parts.append("</svg>")
    return "".join(parts)


# ---------------------------------------------------------------------------
# Matplotlib Renderer (Fixed for LR/TD, Curved Feedback Arcs, Depth-3 Trees)
# ---------------------------------------------------------------------------


def _render_matplotlib_png(
    kind: str,
    nodes: list[tuple[str, str]],
    edges: list[tuple[str, str, str]],
    pal: dict[str, Any],
    direction: str = "TD",
    shapes: dict[str, str] | None = None,
    tree_root: dict[str, Any] | None = None,
) -> bytes | None:
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.patches as patches_mod
        import matplotlib.pyplot as plt
        from matplotlib.patches import FancyBboxPatch
    except Exception:
        return None

    fancy_arrow_cls = getattr(patches_mod, "FancyArrowPatch", None)
    plt.rcParams["font.sans-serif"] = [FONT_MAIN, "Arial", "sans-serif"]
    on_primary = pal.get("onPrimary") or _contrast_ink(pal["primary"])
    fb_pill_bg = pal["surface"] if pal.get("isDark") else "#FFFFFF"
    fig = None
    try:
        fig, ax = plt.subplots(figsize=(7.2, 4.6), dpi=180)
        fig.patch.set_facecolor(pal["surface"])
        ax.set(facecolor=pal["surface"], xlim=(0, 10), ylim=(0, 10))
        ax.axis("off")

        shape_map = shapes or {}

        if kind == "tree" and tree_root is not None:
            t_layout = _layout_tree(tree_root, 10.0, 10.0)
            t_boxes = t_layout["boxes"]
            # Convert top-down canvas y to matplotlib bottom-up y (10 - y)
            for pid, cids in t_layout["parent_children"]:
                px, py_td, _, ph = t_boxes[pid]
                p_bot = 10.0 - (py_td + ph / 2.0)
                c_tops = [10.0 - (t_boxes[c][1] - t_boxes[c][3] / 2.0) for c in cids]
                c_xs = [t_boxes[c][0] for c in cids]
                mid_y = (p_bot + max(c_tops)) / 2.0
                ax.annotate(
                    "",
                    xy=(px, mid_y),
                    xytext=(px, p_bot),
                    arrowprops={"arrowstyle": "-", "color": pal["cardBorder"], "lw": 1.6},
                )
                if len(c_xs) > 1:
                    ax.annotate(
                        "",
                        xy=(max(c_xs), mid_y),
                        xytext=(min(c_xs), mid_y),
                        arrowprops={"arrowstyle": "-", "color": pal["cardBorder"], "lw": 1.6},
                    )
                for cid in cids:
                    cx, cy_td, _, ch = t_boxes[cid]
                    c_top = 10.0 - (cy_td - ch / 2.0)
                    ax.annotate(
                        "",
                        xy=(cx, c_top),
                        xytext=(cx, mid_y),
                        arrowprops={"arrowstyle": "-", "color": pal["cardBorder"], "lw": 1.6},
                    )
            for nd in t_layout["nodes"]:
                nid = nd["id"]
                d = nd["depth"]
                cx, cy_td, bw, bh = t_boxes[nid]
                cy = 10.0 - cy_td
                fill = pal["primary"] if d == 0 else (pal["defBg"] if d == 1 else pal["nodeFill"])
                edge = pal["primary"] if d == 0 else (pal["teal"] if d == 1 else pal["nodeBorder"])
                ax.add_patch(
                    FancyBboxPatch(
                        (cx - bw / 2.0, cy - bh / 2.0),
                        bw,
                        bh,
                        boxstyle="round,pad=0.08",
                        facecolor=fill,
                        edgecolor=edge,
                        linewidth=1.6,
                    )
                )
                wrapped = "\n".join(_wrap_lines(nd["label"], max(15, int(bw * 9.5)), max_lines=2))
                ax.text(
                    cx,
                    cy,
                    wrapped,
                    ha="center",
                    va="center",
                    fontsize=9.2 if d == 0 else (8.4 if (bw >= 1.6 and len(nd["label"]) <= 20) else 7.4),
                    fontweight="bold" if d <= 1 else "normal",
                    color=on_primary if d == 0 else pal["text"],
                    parse_math=False,
                )
        else:
            g_layout = _layout_layered_graph(nodes, edges, direction, 10.0, 10.0)
            g_boxes = g_layout["boxes"]
            # Convert top-down layout y -> bottom-up matplotlib y (10 - y)
            m_boxes = {nid: (cx, 10.0 - cy, bw, bh) for nid, (cx, cy, bw, bh) in g_boxes.items()}

            for idx, (nid, label) in enumerate(nodes):
                cx, cy, bw, bh = m_boxes[nid]
                is_root = idx == 0
                is_diamond = shape_map.get(nid) == "diamond"
                fill = pal["primary"] if is_root else (pal["remBg"] if is_diamond else pal["nodeFill"])
                edge = pal["primary"] if is_root else (pal["amber"] if is_diamond else pal["nodeBorder"])
                ax.add_patch(
                    FancyBboxPatch(
                        (cx - bw / 2.0, cy - bh / 2.0),
                        bw,
                        bh,
                        boxstyle="round,pad=0.10",
                        facecolor=fill,
                        edgecolor=edge,
                        linewidth=1.7,
                    )
                )
                wrapped = "\n".join(_wrap_lines(label, max(14, int(bw * 9.0)), max_lines=3))
                ax.text(
                    cx,
                    cy,
                    wrapped,
                    ha="center",
                    va="center",
                    fontsize=9.5 if bw >= 2.2 else 8.4,
                    fontweight="bold" if is_root else "normal",
                    color=on_primary if is_root else pal["text"],
                    parse_math=False,
                )

            for src, dst, lbl in g_layout["fwd_edges"]:
                if src not in m_boxes or dst not in m_boxes:
                    continue
                sx, sy, sw, sh = m_boxes[src]
                dx, dy, dw, dh = m_boxes[dst]
                if direction == "LR":
                    p1 = (sx + sw / 2.0 + 0.08, sy)
                    p2 = (dx - dw / 2.0 - 0.08, dy)
                else:
                    p1 = (sx, sy - sh / 2.0 - 0.08)
                    p2 = (dx, dy + dh / 2.0 + 0.08)
                if fancy_arrow_cls is not None:
                    ax.add_patch(
                        fancy_arrow_cls(
                            p1,
                            p2,
                            arrowstyle="-|>",
                            mutation_scale=13,
                            color=pal["nodeBorder"],
                            lw=1.7,
                        )
                    )
                else:
                    ax.annotate(
                        "",
                        xy=p2,
                        xytext=p1,
                        arrowprops={"arrowstyle": "-|>", "color": pal["nodeBorder"], "lw": 1.7},
                    )
                if lbl:
                    ax.text(
                        (p1[0] + p2[0]) / 2.0,
                        (p1[1] + p2[1]) / 2.0 + (0.28 if direction == "LR" else 0.0),
                        _clean_text(lbl),
                        ha="center",
                        va="center",
                        fontsize=8.2,
                        color=pal["text"],
                        bbox={"boxstyle": "round,pad=0.18", "facecolor": pal["surface"], "edgecolor": pal["nodeBorder"], "lw": 0.9},
                        parse_math=False,
                    )

            for src, dst, lbl in g_layout["fb_edges"]:
                if src not in m_boxes or dst not in m_boxes:
                    continue
                sx, sy, sw, sh = m_boxes[src]
                dx, dy, dw, dh = m_boxes[dst]
                if direction == "LR":
                    p1 = (sx, sy - sh / 2.0 - 0.06)
                    p2 = (dx, dy - dh / 2.0 - 0.06)
                    rad = -0.35
                else:
                    p1 = (sx + sw / 2.0 + 0.06, sy)
                    p2 = (dx + dw / 2.0 + 0.06, dy)
                    rad = 0.35
                if fancy_arrow_cls is not None:
                    ax.add_patch(
                        fancy_arrow_cls(
                            p1,
                            p2,
                            arrowstyle="-|>",
                            mutation_scale=14,
                            connectionstyle=f"arc3,rad={rad}",
                            color=pal["teal"],
                            lw=2.0,
                        )
                    )
                else:
                    ax.annotate(
                        "",
                        xy=p2,
                        xytext=p1,
                        arrowprops={
                            "arrowstyle": "-|>",
                            "connectionstyle": f"arc3,rad={rad}",
                            "color": pal["teal"],
                            "lw": 2.0,
                        },
                    )
                if lbl:
                    lx = (p1[0] + p2[0]) / 2.0 + (0.0 if direction == "LR" else 1.05)
                    ly = min(p1[1], p2[1]) - 1.05 if direction == "LR" else (p1[1] + p2[1]) / 2.0
                    ax.text(
                        lx,
                        max(0.55, ly),
                        _clean_text(lbl),
                        ha="center",
                        va="center",
                        fontsize=8.5,
                        fontweight="bold",
                        color=pal["teal"],
                        bbox={"boxstyle": "round,pad=0.22", "facecolor": fb_pill_bg, "edgecolor": pal["teal"], "lw": 1.2},
                        parse_math=False,
                    )

        buf = io.BytesIO()
        fig.savefig(buf, format="png", bbox_inches="tight", facecolor=pal["surface"])
        return buf.getvalue()
    finally:
        if fig is not None:
            plt.close(fig)


# ---------------------------------------------------------------------------
# Speaker Notes Composer
# ---------------------------------------------------------------------------


def _compose_notes(slide: dict[str, Any]) -> str:
    parts = (
        [_clean_text(slide["speakerNotes"]).strip()]
        if slide.get("speakerNotes")
        else []
    )
    if isinstance(slide.get("notesElaboration"), list) and slide["notesElaboration"]:
        parts.append(
            "Diễn giải:\n"
            + "\n".join(f"- {_clean_text(x)}" for x in slide["notesElaboration"])
        )
    if isinstance(slide.get("guidingQuestions"), list) and slide["guidingQuestions"]:
        parts.append(
            "Câu hỏi gợi mở:\n"
            + "\n".join(
                f"- {_clean_text(q.get('question', q))}"
                if isinstance(q, dict)
                else f"- {_clean_text(q)}"
                for q in slide["guidingQuestions"]
            )
        )
    if isinstance(slide.get("commonMistakes"), list) and slide["commonMistakes"]:
        parts.append(
            "Lỗi thường gặp:\n"
            + "\n".join(f"- {_clean_text(m)}" for m in slide["commonMistakes"])
        )
    mc = _as_dict(slide.get("miniCheck"))
    if mc.get("question") or mc.get("answer"):
        parts.append(
            "\n".join(
                x
                for x in (
                    f"Kiểm tra nhanh: {_clean_text(mc['question'])}" if mc.get("question") else "",
                    f"Đáp án: {_clean_text(mc['answer'])}" if mc.get("answer") else "",
                    f"Gợi ý: {_clean_text(mc['hint'])}" if mc.get("hint") else "",
                )
                if x
            )
        )
    if slide.get("selfReadingHint") and slide.get("selfReadingNote"):
        parts.append(f"Tự học: {_clean_text(slide['selfReadingNote'])}")
    srcs = [_clean_text(s).strip() for s in _as_list(slide.get("sources")) if _clean_text(s).strip()]
    if srcs:
        parts.append("Nguồn: " + "; ".join(srcs))
    return "\n\n".join(p for p in parts if p)


# ---------------------------------------------------------------------------
# PPTX OOXML Helpers (Shapes, AltText, Arrow Connectors, Table Cell Borders)
# ---------------------------------------------------------------------------


def _set_shape_alt(shape: Any, alt_text: str) -> None:
    """Attach OOXML altText (`descr`) to Picture, AutoShape, Table, or Connector."""
    txt = _clean_text(alt_text).strip()
    if not txt:
        return
    el = shape._element
    for attr in ("nvPicPr", "nvSpPr", "nvGraphicFramePr", "nvCxnSpPr"):
        nv = getattr(el, attr, None)
        if nv is not None and getattr(nv, "cNvPr", None) is not None:
            nv.cNvPr.set("descr", txt)
            return
    c_nv = el.find(".//{http://schemas.openxmlformats.org/presentationml/2006/main}cNvPr")
    if c_nv is not None:
        c_nv.set("descr", txt)


def _set_cell_borders(cell: Any, border_hex: str, width_emu: int = 9525) -> None:
    """Insert explicit OOXML borders (<a:lnL/R/T/B>) in schema order on table cell."""
    tc_pr = cell._tc.get_or_add_tcPr()
    rgb_hex = _hex(border_hex, "#CBD5E1")[1:]
    for idx, tag in enumerate(("a:lnL", "a:lnR", "a:lnT", "a:lnB")):
        existing = tc_pr.find(f"{{{tc_pr.nsmap['a']}}}{tag.split(':')[1]}")
        if existing is not None:
            tc_pr.remove(existing)
        ln = OxmlElement(tag)
        ln.set("w", str(width_emu))
        ln.set("cap", "flat")
        ln.set("cmpd", "sng")
        ln.set("algn", "ctr")
        sf = OxmlElement("a:solidFill")
        clr = OxmlElement("a:srgbClr")
        clr.set("val", rgb_hex)
        sf.append(clr)
        ln.append(sf)
        tc_pr.insert(idx, ln)


def _add_connector_pptx(
    sl: Any,
    x1: float,
    y1: float,
    x2: float,
    y2: float,
    color: str,
    width_pt: float = 1.6,
    arrowhead: bool = True,
) -> Any:
    """Add an editable OOXML straight connector with optional <a:tailEnd> triangle arrowhead."""
    conn = sl.shapes.add_connector(
        MSO_CONNECTOR.STRAIGHT,
        Inches(x1),
        Inches(y1),
        Inches(x2),
        Inches(y2),
    )
    conn.line.color.rgb = _rgb(color)
    conn.line.width = Pt(width_pt)
    if arrowhead:
        ln = conn.line._get_or_add_ln()
        tail = OxmlElement("a:tailEnd")
        tail.set("type", "triangle")
        tail.set("w", "med")
        tail.set("len", "med")
        ln.append(tail)
    return conn


def _style_tf(
    tf: Any,
    text: str,
    size: float,
    color: str,
    bold: bool = False,
    italic: bool = False,
    align: Any = PP_ALIGN.LEFT,
) -> None:
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = align
    p.font.name = FONT_MAIN
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.italic = italic
    p.font.color.rgb = _rgb(color)
    run = p.add_run()
    run.text = _clean_text(text)
    run.font.name = FONT_MAIN
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = _rgb(color)


def _box(
    sl: Any,
    shape: Any,
    rect: tuple[float, float, float, float],
    fill: str,
    border: str | None = None,
    border_pt: float = 1.25,
) -> Any:
    s = sl.shapes.add_shape(shape, *(Inches(v) for v in rect))
    s.fill.solid()
    s.fill.fore_color.rgb = _rgb(fill)
    if border:
        s.line.color.rgb = _rgb(border)
        s.line.width = Pt(border_pt)
    else:
        s.line.fill.background()
    if s.has_text_frame:
        s.text_frame.word_wrap = True
    return s


def _add_caption_pptx(
    sl: Any,
    caption_txt: str,
    pal: dict[str, Any],
    rect: tuple[float, float, float, float],
    caption_pt: float,
    color_override: str | None = None,
) -> None:
    if not caption_txt:
        return
    x, y, w, h = rect
    tb = sl.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    _style_tf(
        tb.text_frame,
        caption_txt,
        caption_pt,
        color_override or pal["muted"],
        italic=True,
        align=PP_ALIGN.CENTER,
    )


def _attach_svg_blip_pptx(pic: Any, sl: Any, svg_text: str) -> None:
    """Attach an OOXML a:svgBlip extension and /ppt/media/image_svg_N.svg part to a Picture shape."""
    from lxml import etree  # type: ignore[import-untyped]
    from pptx.opc.constants import RELATIONSHIP_TYPE as RT
    from pptx.opc.package import Part

    partname = sl.part.package.next_partname("/ppt/media/image_svg_%d.svg")
    svg_part = Part(partname, "image/svg+xml", sl.part.package, svg_text.encode("utf-8"))
    svg_rid = sl.part.relate_to(svg_part, RT.IMAGE)

    ns_a = "http://schemas.openxmlformats.org/drawingml/2006/main"
    ns_r = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    ns_asvg = "http://schemas.microsoft.com/office/drawing/2016/SVG/main"

    blip = pic._element.blipFill.blip
    ext_lst = blip.find(f"{{{ns_a}}}extLst")
    if ext_lst is None:
        ext_lst = etree.SubElement(blip, f"{{{ns_a}}}extLst")
    ext = etree.SubElement(ext_lst, f"{{{ns_a}}}ext", uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}")
    svg_blip = etree.SubElement(ext, f"{{{ns_asvg}}}svgBlip", nsmap={"asvg": ns_asvg})
    svg_blip.set(f"{{{ns_r}}}embed", svg_rid)


def _place_picture_pptx(
    sl: Any,
    img_bytes: bytes,
    rect: tuple[float, float, float, float],
    alt_txt: str,
) -> tuple[Any, float, float] | None:
    """Place PNG/JPEG picture centered inside rect while preserving its natural aspect ratio."""
    x, y, w, box_h = rect
    img_size = _image_size(img_bytes)
    if img_size is not None:
        img_w, img_h = img_size
        scale = min(w / img_w, box_h / img_h)
        draw_w = img_w * scale
        draw_h = img_h * scale
    else:
        draw_w = w
        draw_h = min(box_h, 4.9)
    draw_x = x + (w - draw_w) / 2.0
    draw_y = y + (box_h - draw_h) / 2.0
    try:
        pic = sl.shapes.add_picture(
            io.BytesIO(img_bytes),
            Inches(draw_x),
            Inches(draw_y),
            width=Inches(draw_w),
            height=Inches(draw_h),
        )
    except Exception as exc:
        _warn(f"Failed to embed picture into PPTX ({exc}) — falling back")
        return None
    _set_shape_alt(pic, alt_txt)
    return pic, draw_y, draw_h


def _add_visual_pptx(
    sl: Any,
    visual: dict[str, Any],
    pal: dict[str, Any],
    typo: dict[str, float],
    rect: tuple[float, float, float, float],
    caption_color: str | None = None,
    base_dir: Path | None = None,
    _resolved_media: tuple[str | None, tuple[bytes, str] | None] | None = None,
) -> None:
    if not _has_renderable_visual(visual):
        return
    x, y, w, h = rect
    kind = _clean_text(visual.get("kind") or "text").strip().lower()
    caption_txt = _clean_text(visual.get("caption") or "").strip()
    alt_txt = _clean_text(
        visual.get("altText") or visual.get("description") or caption_txt or kind
    ).strip()
    cap_h = 0.44 if caption_txt else 0.0
    cap_gap = 0.06 if caption_txt else 0.0
    vis_h = max(h - cap_h - cap_gap, 1.6)
    cap_y = y + vis_h + cap_gap

    svg_text, img_loaded = (
        _resolved_media if _resolved_media is not None else _resolve_visual_media(visual, base_dir)
    )

    # Priority 1: sanitized author visual.svg -> cairosvg exact PNG or PNG fallback + a:svgBlip
    if svg_text:
        png_bytes, is_exact = _svg_fallback_png(svg_text, caption_txt or alt_txt, pal)
        placed = _place_picture_pptx(sl, png_bytes, (x, y, w, vis_h), alt_txt)
        if placed is not None:
            pic, draw_y, draw_h = placed
            if not is_exact:
                _attach_svg_blip_pptx(pic, sl, svg_text)
                _warn("cairosvg unavailable — embedded author visual.svg via OOXML a:svgBlip with PNG fallback")
            _add_caption_pptx(
                sl, caption_txt, pal, (x, min(draw_y + draw_h + 0.08, cap_y), w, cap_h), typo["caption"], caption_color
            )
            return

    # Priority 2: safe relative visual.imageFile (PNG/JPEG)
    if img_loaded:
        img_bytes, _mime = img_loaded
        placed = _place_picture_pptx(sl, img_bytes, (x, y, w, vis_h), alt_txt)
        if placed is not None:
            _pic, draw_y, draw_h = placed
            _add_caption_pptx(
                sl, caption_txt, pal, (x, min(draw_y + draw_h + 0.08, cap_y), w, cap_h), typo["caption"], caption_color
            )
            return

    if kind in ("text", "none"):
        return

    if kind in ("table", "comparison"):
        cols, rows = _extract_table(visual)
        n_rows = len(rows)
        row_step = 0.27 if n_rows > 10 else 0.56
        tbl_h = min(vis_h, row_step * (n_rows + 1) + 0.20)
        tbl_shape = sl.shapes.add_table(
            n_rows + 1,
            len(cols),
            Inches(x),
            Inches(y),
            Inches(w),
            Inches(tbl_h),
        )
        _set_shape_alt(tbl_shape, alt_txt)
        tbl = tbl_shape.table
        if n_rows > 14:
            hdr_pt, cell_pt, v_margin, h_margin = 11.0, 10.0, 0.015, 0.06
        elif n_rows > 10:
            hdr_pt, cell_pt, v_margin, h_margin = 11.0, 10.5, 0.02, 0.06
        else:
            hdr_pt = min(typo["table_header"], 13.0) if len(cols) > 6 else typo["table_header"]
            cell_pt = 12.5 if len(cols) > 5 or n_rows > 6 else typo["table_cell"]
            v_margin, h_margin = 0.04, 0.08
        on_primary = pal.get("onPrimary") or _contrast_ink(pal["primary"])
        if n_rows > 10:
            per_row_in = max(0.16, tbl_h / (n_rows + 1))
            for r_obj in tbl.rows:
                r_obj.height = Inches(per_row_in)
        for c, txt in enumerate(cols):
            cell = tbl.cell(0, c)
            _set_cell_borders(cell, pal["primary"], width_emu=12700)
            cell.fill.solid()
            cell.fill.fore_color.rgb = _rgb(pal["primary"])
            cell.margin_left = Inches(h_margin)
            cell.margin_right = Inches(h_margin)
            cell.margin_top = Inches(v_margin)
            cell.margin_bottom = Inches(v_margin)
            _style_tf(cell.text_frame, txt, hdr_pt, on_primary, bold=True)
        for ri, row in enumerate(rows):
            bg = pal["rowAlt"] if ri % 2 else pal["rowEven"]
            for ci, val in enumerate(row):
                cell = tbl.cell(ri + 1, ci)
                _set_cell_borders(cell, pal["tableBorder"], width_emu=9525)
                cell.fill.solid()
                cell.fill.fore_color.rgb = _rgb(bg)
                cell.margin_left = Inches(h_margin)
                cell.margin_right = Inches(h_margin)
                cell.margin_top = Inches(v_margin)
                cell.margin_bottom = Inches(v_margin)
                _style_tf(cell.text_frame, val, cell_pt, pal["text"])
        _add_caption_pptx(
            sl, caption_txt, pal, (x, min(y + tbl_h + 0.08, cap_y), w, cap_h), typo["caption"], caption_color
        )
        return

    if kind == "timeline":
        container = _box(
            sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["cardBorder"], border_pt=1.75
        )
        _set_shape_alt(container, alt_txt)
        events = _extract_timeline_events(visual)[:6]
        n = max(len(events), 1)
        pad_x, pad_y = 0.22, 0.20
        inner_w = w - 2 * pad_x
        spine_y = y + pad_y + 0.85
        gap = 0.14
        cw = (inner_w - gap * max(n - 1, 0)) / n
        first_cx = x + pad_x + cw / 2.0
        last_cx = x + pad_x + (n - 1) * (cw + gap) + cw / 2.0
        if n > 1:
            _add_connector_pptx(sl, first_cx, spine_y, last_cx, spine_y, pal["cardBorder"], width_pt=2.0, arrowhead=True)
        card_top = spine_y + 0.42
        card_h = max(1.2, (y + vis_h - pad_y) - card_top)
        period_col = pal.get("surfacePrimary") or _pick_readable([pal["primary"], pal["secondary"], pal["text"]], pal["surface"])
        badge_border = pal["surface"] if pal.get("isDark") else "#FFFFFF"
        for idx, (period, detail) in enumerate(events):
            cx = x + pad_x + idx * (cw + gap) + cw / 2.0
            ptb = sl.shapes.add_textbox(Inches(cx - cw / 2.0), Inches(y + pad_y), Inches(cw), Inches(0.55))
            _style_tf(ptb.text_frame, period, 14.0 if n <= 4 else 12.5, period_col, bold=True, align=PP_ALIGN.CENTER)
            badge_bg = pal["amber"] if idx == 0 else pal["primary"]
            badge_ink = _contrast_ink(badge_bg)
            badge = _box(
                sl,
                MSO_SHAPE.OVAL,
                (cx - 0.19, spine_y - 0.19, 0.38, 0.38),
                badge_bg,
                badge_border,
                border_pt=1.2,
            )
            _style_tf(badge.text_frame, str(idx + 1), 13.0, badge_ink, bold=True, align=PP_ALIGN.CENTER)
            _add_connector_pptx(sl, cx, spine_y + 0.19, cx, card_top, pal["cardBorder"], width_pt=1.2, arrowhead=False)
            card = _box(
                sl,
                MSO_SHAPE.ROUNDED_RECTANGLE,
                (cx - cw / 2.0, card_top, cw, card_h),
                pal["nodeFill"],
                pal["nodeBorder"],
                border_pt=1.4,
            )
            _style_tf(card.text_frame, detail, 14.5 if n <= 4 else 12.5, pal["text"], align=PP_ALIGN.CENTER)
        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"], caption_color)
        return

    if kind == "chart":
        container = _box(
            sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["cardBorder"], border_pt=1.75
        )
        _set_shape_alt(container, alt_txt)
        chart = _extract_chart(visual)
        labels = chart["labels"]
        series = chart["series"]
        colors = [pal["primary"], pal["teal"], pal["amber"], pal["secondary"]]
        pad_l, pad_r, pad_t, pad_b = 0.45, 0.25, 0.55 if chart["title"] else 0.30, 0.72
        if chart["title"]:
            ttb = sl.shapes.add_textbox(Inches(x + 0.2), Inches(y + 0.10), Inches(w - 0.4), Inches(0.38))
            _style_tf(ttb.text_frame, chart["title"], 15.0, pal["text"], bold=True, align=PP_ALIGN.CENTER)
        px0, py0 = x + pad_l, y + pad_t
        pw, ph = max(1.0, w - pad_l - pad_r), max(1.0, vis_h - pad_t - pad_b)
        base_y = py0 + ph
        _add_connector_pptx(sl, px0, base_y, px0 + pw, base_y, pal["cardBorder"], width_pt=1.5, arrowhead=False)
        _add_connector_pptx(sl, px0, py0, px0, base_y, pal["cardBorder"], width_pt=1.5, arrowhead=False)
        all_vals = [v for s in series for v in s["values"]]
        max_v = max(max(all_vals, default=1.0), 1e-6)
        n = max(len(labels), 1)
        slot_w = pw / n
        n_ser = max(len(series), 1)
        for i, lb in enumerate(labels):
            gx = px0 + i * slot_w + slot_w * 0.14
            gw = slot_w * 0.72
            bw = max(0.12, gw / n_ser - 0.04)
            for si, s in enumerate(series):
                val = max(0.0, s["values"][i])
                bh = max(0.08, ph * (val / max_v) * 0.88)
                bx = gx + si * (gw / n_ser)
                _box(sl, MSO_SHAPE.RECTANGLE, (bx, base_y - bh, bw, bh), colors[si % len(colors)])
                vtb = sl.shapes.add_textbox(Inches(bx - 0.08), Inches(max(py0, base_y - bh - 0.28)), Inches(bw + 0.16), Inches(0.26))
                _style_tf(vtb.text_frame, f"{val:g}", 12.0, pal["text"], bold=True, align=PP_ALIGN.CENTER)
            ltb = sl.shapes.add_textbox(Inches(px0 + i * slot_w), Inches(base_y + 0.06), Inches(slot_w), Inches(0.56))
            _style_tf(ltb.text_frame, lb, 12.5, pal["text"], align=PP_ALIGN.CENTER)
        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"], caption_color)
        return

    if kind in ("process", "list"):
        ordered = _is_ordered_list(visual, kind)
        steps = _extract_steps(visual, kind)[:8]
        container = _box(
            sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["cardBorder"], border_pt=1.75
        )
        _set_shape_alt(container, alt_txt)
        pad_x, pad_y = 0.22, 0.22
        inner_w = w - 2 * pad_x
        inner_h = vis_h - 2 * pad_y
        on_primary = pal.get("onPrimary") or _contrast_ink(pal["primary"])

        if kind == "process" and _extract_direction(visual, kind) == "LR" and len(steps) <= 4:
            gap_x = 0.26
            cw = (inner_w - gap_x * max(len(steps) - 1, 0)) / max(len(steps), 1)
            ch = min(2.4, inner_h * 0.72)
            cy = y + pad_y + (inner_h - ch) / 2.0
            step_pt = 16.0 if cw >= 2.2 else 14.5
            for i, txt in enumerate(steps):
                cx = x + pad_x + i * (cw + gap_x)
                label_txt = f"{i + 1}. {txt}" if ordered else f"• {txt}"
                card = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (cx, cy, cw, ch),
                    pal["primary"] if i == 0 else pal["nodeFill"],
                    pal["primary"] if i == 0 else pal["nodeBorder"],
                    border_pt=1.5,
                )
                _style_tf(card.text_frame, label_txt, step_pt, on_primary if i == 0 else pal["text"], bold=(i == 0), align=PP_ALIGN.CENTER)
                if i < len(steps) - 1:
                    _add_connector_pptx(
                        sl, cx + cw + 0.02, cy + ch / 2.0, cx + cw + gap_x - 0.02, cy + ch / 2.0, pal["nodeBorder"], width_pt=1.8, arrowhead=True
                    )
        elif len(steps) <= 5:
            gap_y = 0.22 if kind == "process" else 0.16
            sh = min(0.86, (inner_h - gap_y * max(len(steps) - 1, 0)) / max(len(steps), 1))
            total_h = sh * len(steps) + gap_y * max(len(steps) - 1, 0)
            start_y = y + pad_y + (inner_h - total_h) / 2.0
            for i, txt in enumerate(steps):
                sy = start_y + i * (sh + gap_y)
                label_txt = f"{i + 1}. {txt}" if ordered else f"• {txt}"
                is_first_proc = kind == "process" and i == 0
                card = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (x + pad_x, sy, inner_w, sh),
                    pal["primary"] if is_first_proc else pal["nodeFill"],
                    pal["primary"] if is_first_proc else pal["nodeBorder"],
                    border_pt=1.4,
                )
                _style_tf(
                    card.text_frame,
                    label_txt,
                    15.5 if len(steps) <= 4 else 14.0,
                    on_primary if is_first_proc else pal["text"],
                    bold=is_first_proc,
                    align=PP_ALIGN.LEFT,
                )
                if kind == "process" and i < len(steps) - 1:
                    _add_connector_pptx(
                        sl,
                        x + pad_x + inner_w / 2.0,
                        sy + sh + 0.02,
                        x + pad_x + inner_w / 2.0,
                        sy + sh + gap_y - 0.02,
                        pal["nodeBorder"],
                        width_pt=1.6,
                        arrowhead=True,
                    )
        else:
            rows_cnt = math.ceil(len(steps) / 2)
            gap_x, gap_y = 0.16, 0.14
            cw = (inner_w - gap_x) / 2.0
            ch = max(0.45, (inner_h - gap_y * max(rows_cnt - 1, 0)) / max(rows_cnt, 1))
            for i, txt in enumerate(steps):
                col = 0 if i < rows_cnt else 1
                row = i if i < rows_cnt else i - rows_cnt
                cx = x + pad_x + col * (cw + gap_x)
                cy = y + pad_y + row * (ch + gap_y)
                label_txt = f"{i + 1}. {txt}" if ordered else f"• {txt}"
                is_first_proc = kind == "process" and i == 0
                card = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (cx, cy, cw, ch),
                    pal["primary"] if is_first_proc else pal["nodeFill"],
                    pal["primary"] if is_first_proc else pal["nodeBorder"],
                    border_pt=1.3,
                )
                _style_tf(card.text_frame, label_txt, 13.5, on_primary if is_first_proc else pal["text"], bold=is_first_proc)
        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"], caption_color)
        return

    if kind in ("diagram", "flowchart", "tree", "circuit", "architecture"):
        nodes, edges, shapes, direction = _extract_graph_meta(visual, kind)
        spec = _as_dict(visual.get("visualSpec"))
        tree_root = _extract_tree_structure(_as_dict(spec.get("tree"))) if kind == "tree" else None

        if png := _render_matplotlib_png(
            kind, nodes, edges, pal, direction=direction, shapes=shapes, tree_root=tree_root
        ):
            placed = _place_picture_pptx(sl, png, (x, y, w, vis_h), alt_txt)
            if placed is not None:
                _pic, draw_y, draw_h = placed
                _add_caption_pptx(
                    sl, caption_txt, pal, (x, min(draw_y + draw_h + 0.08, cap_y), w, cap_h), typo["caption"], caption_color
                )
                return

        # Native pure python-pptx showcase card with real OOXML connectors & <a:tailEnd> arrowheads
        container = _box(
            sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["cardBorder"], border_pt=1.75
        )
        _set_shape_alt(container, alt_txt)
        pad_x, pad_y = 0.20, 0.18
        inner_x, inner_y = x + pad_x, y + pad_y
        inner_w, inner_h = max(1.5, w - 2 * pad_x), max(1.2, vis_h - 2 * pad_y)
        on_primary = pal.get("onPrimary") or _contrast_ink(pal["primary"])

        if kind == "tree" and tree_root is not None:
            t_layout = _layout_tree(tree_root, inner_w, inner_h)
            t_boxes = t_layout["boxes"]
            # Orthogonal tree connectors
            for pid, cids in t_layout["parent_children"]:
                px, py, _, ph = t_boxes[pid]
                p_bot = inner_y + py + ph / 2.0
                c_tops = [inner_y + t_boxes[c][1] - t_boxes[c][3] / 2.0 for c in cids]
                c_xs = [inner_x + t_boxes[c][0] for c in cids]
                mid_y = (p_bot + min(c_tops)) / 2.0
                _add_connector_pptx(
                    sl, inner_x + px, p_bot, inner_x + px, mid_y, pal["cardBorder"], width_pt=1.4, arrowhead=False
                )
                if len(c_xs) > 1:
                    _add_connector_pptx(
                        sl, min(c_xs), mid_y, max(c_xs), mid_y, pal["cardBorder"], width_pt=1.4, arrowhead=False
                    )
                for cid in cids:
                    cx, cy, _, ch = t_boxes[cid]
                    _add_connector_pptx(
                        sl,
                        inner_x + cx,
                        mid_y,
                        inner_x + cx,
                        inner_y + cy - ch / 2.0,
                        pal["cardBorder"],
                        width_pt=1.4,
                        arrowhead=True,
                    )

            for nd in t_layout["nodes"]:
                nid = nd["id"]
                d = nd["depth"]
                cx, cy, bw, bh = t_boxes[nid]
                if d == 0:
                    fill, bdr, tcol, bold = pal["primary"], pal["primary"], on_primary, True
                elif d == 1:
                    fill, bdr, tcol, bold = pal["defBg"], pal["teal"], pal["text"], True
                elif d == 2:
                    fill, bdr, tcol, bold = pal["nodeFill"], pal["nodeBorder"], pal["text"], False
                else:
                    fill, bdr, tcol, bold = pal["remBg"], pal["amber"], pal["text"], False
                card = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (inner_x + cx - bw / 2.0, inner_y + cy - bh / 2.0, bw, bh),
                    fill,
                    bdr,
                    border_pt=1.5,
                )
                card.text_frame.margin_left = Inches(0.04)
                card.text_frame.margin_right = Inches(0.04)
                card.text_frame.margin_top = Inches(0.02)
                card.text_frame.margin_bottom = Inches(0.02)
                lbl_len = len(nd["label"])
                font_pt = (
                    18.0
                    if d == 0
                    else (
                        16.5
                        if (bw >= 1.35 and lbl_len <= 20)
                        else (15.0 if (bw >= 0.95 and lbl_len <= 26) else 13.5)
                    )
                )
                _style_tf(card.text_frame, nd["label"], font_pt, tcol, bold=bold, align=PP_ALIGN.CENTER)
        else:
            g_layout = _layout_layered_graph(nodes, edges, direction, inner_w, inner_h)
            g_boxes = g_layout["boxes"]
            max_node_bot_abs = max(
                (inner_y + cy + bh / 2.0 for _, cy, _, bh in g_boxes.values()), default=y + vis_h * 0.58
            )
            max_node_right_abs = max(
                (inner_x + cx + bw / 2.0 for cx, _, bw, _ in g_boxes.values()), default=x + w * 0.68
            )

            # Forward OOXML arrow connectors
            for src, dst, elbl in g_layout["fwd_edges"]:
                if src not in g_boxes or dst not in g_boxes:
                    continue
                sx, sy, sw, sh = g_boxes[src]
                dx, dy, dw, dh = g_boxes[dst]
                if direction == "LR":
                    x1, y1 = inner_x + sx + sw / 2.0, inner_y + sy
                    x2, y2 = inner_x + dx - dw / 2.0, inner_y + dy
                else:
                    x1, y1 = inner_x + sx, inner_y + sy + sh / 2.0
                    x2, y2 = inner_x + dx, inner_y + dy - dh / 2.0
                _add_connector_pptx(sl, x1, y1, x2, y2, pal["nodeBorder"], width_pt=1.8, arrowhead=True)
                if elbl:
                    pw = min(2.0, max(0.75, len(elbl) * 0.105 + 0.24))
                    ph = 0.32
                    mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0 - (0.18 if direction == "LR" else 0.0)
                    # Offset clear of adjacent node bounding boxes if gap is tight
                    hits = _rect_hits_boxes(mx - inner_x, my - inner_y, pw, ph, g_boxes)
                    if hits and direction == "LR":
                        above = inner_y + min(sy - sh / 2.0, dy - dh / 2.0) - ph / 2.0 - 0.08
                        below = inner_y + max(sy + sh / 2.0, dy + dh / 2.0) + ph / 2.0 + 0.08
                        if above >= y + ph / 2.0 + 0.04 and not _rect_hits_boxes(mx - inner_x, above - inner_y, pw, ph, g_boxes):
                            my = above
                        elif below <= y + vis_h - ph / 2.0 - 0.04 and not _rect_hits_boxes(mx - inner_x, below - inner_y, pw, ph, g_boxes):
                            my = below
                    elif hits and direction == "TD":
                        right = inner_x + max(sx + sw / 2.0, dx + dw / 2.0) + pw / 2.0 + 0.10
                        if right <= x + w - pw / 2.0 - 0.04 and not _rect_hits_boxes(right - inner_x, my - inner_y, pw, ph, g_boxes):
                            mx = right
                    pill = _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (mx - pw / 2.0, my - ph / 2.0, pw, ph),
                        pal["surface"],
                        pal["nodeBorder"],
                        border_pt=1.1,
                    )
                    _style_tf(pill.text_frame, elbl, 12.5, pal["text"], bold=True, align=PP_ALIGN.CENTER)

            # Backward Feedback Teal (#0F766E) stepped OOXML connectors + pill label outside node boxes
            for fb_i, (src, dst, elbl) in enumerate(g_layout["fb_edges"]):
                if src not in g_boxes or dst not in g_boxes:
                    continue
                sx, sy, sw, sh = g_boxes[src]
                dx, dy, dw, dh = g_boxes[dst]
                if direction == "LR":
                    x1, y1 = inner_x + sx, inner_y + sy + sh / 2.0
                    x2, y2 = inner_x + dx, inner_y + dy + dh / 2.0
                    pw = min(2.1, max(0.95, len(elbl) * 0.11 + 0.28)) if elbl else 0.95
                    ph = 0.34
                    track_y = min(y + vis_h - ph / 2.0 - 0.08, max_node_bot_abs + ph / 2.0 + 0.22 + fb_i * (ph + 0.12))
                    _add_connector_pptx(sl, x1, y1, x1, track_y, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, x1, track_y, x2, track_y, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, x2, track_y, x2, y2, pal["teal"], width_pt=2.0, arrowhead=True)
                    if elbl:
                        pill = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            ((x1 + x2) / 2.0 - pw / 2.0, track_y - ph / 2.0, pw, ph),
                            "#FFFFFF" if not pal["isDark"] else pal["surface"],
                            pal["teal"],
                            border_pt=1.4,
                        )
                        _style_tf(pill.text_frame, elbl, 13.0, pal["teal"], bold=True, align=PP_ALIGN.CENTER)
                else:
                    x1, y1 = inner_x + sx + sw / 2.0, inner_y + sy
                    x2, y2 = inner_x + dx + dw / 2.0, inner_y + dy
                    pw = min(1.9, max(0.88, len(elbl) * 0.11 + 0.24)) if elbl else 0.88
                    ph = 0.32
                    track_x = min(x + w - pw / 2.0 - 0.08, max_node_right_abs + pw / 2.0 + 0.20 + fb_i * 0.36)
                    _add_connector_pptx(sl, x1, y1, track_x, y1, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, track_x, y1, track_x, y2, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, track_x, y2, x2, y2, pal["teal"], width_pt=2.0, arrowhead=True)
                    if elbl:
                        pill = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (track_x - pw / 2.0, (y1 + y2) / 2.0 - ph / 2.0, pw, ph),
                            "#FFFFFF" if not pal["isDark"] else pal["surface"],
                            pal["teal"],
                            border_pt=1.4,
                        )
                        _style_tf(pill.text_frame, elbl, 12.5, pal["teal"], bold=True, align=PP_ALIGN.CENTER)

            # Diagram nodes (>= 16-18pt readable labels)
            for idx, (nid, lbl) in enumerate(nodes):
                cx, cy, bw, bh = g_boxes[nid]
                is_root = idx == 0
                is_diamond = shapes.get(nid) == "diamond"
                shape_kind = MSO_SHAPE.DIAMOND if is_diamond else MSO_SHAPE.ROUNDED_RECTANGLE
                fill = pal["primary"] if is_root else (pal["remBg"] if is_diamond else pal["nodeFill"])
                bdr = pal["primary"] if is_root else (pal["amber"] if is_diamond else pal["nodeBorder"])
                tcol = on_primary if is_root else pal["text"]
                card = _box(
                    sl,
                    shape_kind,
                    (inner_x + cx - bw / 2.0, inner_y + cy - bh / 2.0, bw, bh),
                    fill,
                    bdr,
                    border_pt=1.6,
                )
                card.text_frame.margin_left = Inches(0.05)
                card.text_frame.margin_right = Inches(0.05)
                card.text_frame.margin_top = Inches(0.03)
                card.text_frame.margin_bottom = Inches(0.03)
                font_pt = (
                    18.0
                    if (bw >= 2.0 and bh >= 0.85)
                    else (17.0 if (bw >= 1.45 and bh >= 0.65) else (16.0 if bh >= 0.45 else 14.5))
                )
                _style_tf(card.text_frame, lbl, font_pt, tcol, bold=(is_root or is_diamond), align=PP_ALIGN.CENTER)

        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"], caption_color)
        return

    body_txt = _clean_text(
        visual.get("description") or visual.get("altText") or caption_txt or kind.upper()
    )
    fallback_card = _box(
        sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["cardBorder"], border_pt=1.75
    )
    _set_shape_alt(fallback_card, alt_txt)
    _style_tf(
        fallback_card.text_frame,
        f"[{kind.upper()}]\n{body_txt}",
        14.0,
        pal["text"],
        align=PP_ALIGN.CENTER,
    )
    _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"], caption_color)


def _add_callouts_pptx(
    sl: Any,
    callouts: list[tuple[str, str, str]],
    pal: dict[str, Any],
    typo: dict[str, float],
    x: float,
    yc: float,
    w: float,
    ch: float,
) -> float:
    """Render definitionBox (Teal #0F766E) and rememberBox (Amber #D97706) callouts."""
    for kind_key, lbl, body in callouts:
        box_y = min(yc, 6.74 - ch)
        is_def = kind_key == "definitionBox"
        fill = pal["defBg"] if is_def else pal["remBg"]
        accent = pal["teal"] if is_def else pal["amber"]
        cbox = _box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, box_y, w, ch), fill, accent, border_pt=1.4)
        cbox.text_frame.margin_left = Inches(0.18)
        cbox.text_frame.margin_right = Inches(0.12)
        callout_ink = pal["text"] if _contrast_ratio(pal["text"], fill) >= 4.5 else _contrast_ink(fill)
        _style_tf(cbox.text_frame, f"{lbl}: {body}", typo["callout"], callout_ink)
        # Left semantic accent stripe (separate untexted shape to preserve dark callout fill semantics)
        _box(sl, MSO_SHAPE.RECTANGLE, (x, box_y + 0.04, 0.08, max(0.2, ch - 0.08)), accent)
        yc = box_y + ch + 0.12
    return yc


def build_pptx(
    deck: dict[str, Any] | list[Any],
    out_path: Path,
    cli_theme: str | None = None,
    base_dir: Path | None = None,
) -> Path:
    _check_json_depth(deck)
    deck_dict = _normalize_deck(deck)
    course_meta = _as_dict(deck_dict.get("courseMetadata"))
    raw_slides = [s for s in _as_list(deck_dict.get("slides")) if isinstance(s, dict)][:MAX_SLIDES]

    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)

    # Set clean OOXML core properties (dc:title, dc:subject, dc:creator)
    prs.core_properties.title = _clean_text(
        deck_dict.get("deckName") or course_meta.get("lectureTitle") or "Bài giảng"
    ).strip()
    prs.core_properties.subject = _clean_text(
        course_meta.get("courseName")
        or course_meta.get("lectureTitle")
        or deck_dict.get("theme")
        or "Lecture Slides"
    ).strip()
    prs.core_properties.author = "Lecture Slide Architect v6.3.0"

    for idx, s in enumerate(raw_slides, 1):
        pal = resolve_palette(deck_dict, s, cli_theme)
        typo = resolve_typography(deck_dict, s)
        sl = prs.slides.add_slide(prs.slide_layouts[6])

        stype = _clean_text(s.get("type") or "concept").strip() or "concept"
        title_txt = _clean_text(s.get("title") or f"Slide {idx}")
        bullets = [
            _clean_text(b).strip()
            for b in _as_list(s.get("bulletsOnSlide"))
            if _clean_text(b).strip()
        ]
        vis = s.get("visual") if isinstance(s.get("visual"), dict) else None
        resolved_media: tuple[str | None, tuple[bytes, str] | None] | None = None
        if vis is not None:
            resolved_media = _resolve_visual_media(vis, base_dir)
            if resolved_media[0] is not None or resolved_media[1] is not None:
                has_vis = True
            else:
                vkind = _clean_text(vis.get("kind") or "text").strip().lower()
                has_vis = bool(vkind) and vkind not in ("text", "none")
        else:
            has_vis = False
        arch = _resolve_archetype(s, has_vis)

        if arch == "hero-cover":
            sl.background.fill.solid()
            sl.background.fill.fore_color.rgb = _rgb(pal["heroBg"])
            # Top slim Signal Amber strip
            _box(sl, MSO_SHAPE.RECTANGLE, (0.0, 0.0, 13.333, 0.12), pal["amber"])

            if has_vis and vis is not None:
                # Left hero content + Right visual preview card
                session_lbl = _clean_text(s.get("session") or course_meta.get("courseName") or "").strip()
                if session_lbl:
                    ktb = sl.shapes.add_textbox(Inches(0.55), Inches(0.85), Inches(5.9), Inches(0.42))
                    _style_tf(ktb.text_frame, session_lbl.upper(), 13.0, pal["amber"], bold=True)
                _box(sl, MSO_SHAPE.RECTANGLE, (0.55, 1.35, 1.55, 0.09), pal["amber"])
                htb = sl.shapes.add_textbox(Inches(0.55), Inches(1.58), Inches(6.05), Inches(2.25))
                _style_tf(htb.text_frame, title_txt, typo["h1"], pal["heroText"], bold=True)

                if bullets:
                    tf = sl.shapes.add_textbox(Inches(0.55), Inches(3.98), Inches(6.05), Inches(2.45)).text_frame
                    tf.word_wrap = True
                    sub_pt = typo["subtitle"]
                    for bi, btxt in enumerate(bullets):
                        p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                        p.space_after = Pt(8)
                        p.font.name = FONT_MAIN
                        p.font.size = Pt(sub_pt)
                        p.font.color.rgb = _rgb(pal["heroMuted"])
                        run = p.add_run()
                        run.text = f"▪  {btxt}"
                        run.font.name = FONT_MAIN
                        run.font.size = Pt(sub_pt)
                        run.font.color.rgb = _rgb(pal["heroMuted"])

                # Render right visual preview card (light surface on light themes for crisp contrast)
                vis_pal = dict(pal)
                if not pal["isDark"]:
                    vis_pal["surface"] = "#FFFFFF"
                    vis_pal["cardBorder"] = pal["amber"]
                    vis_pal["surfacePrimary"] = _pick_readable(
                        [vis_pal["primary"], vis_pal["secondary"], vis_pal["text"]], "#FFFFFF"
                    )
                _add_visual_pptx(
                    sl,
                    vis,
                    vis_pal,
                    typo,
                    (6.85, 1.05, 5.98, 5.45),
                    caption_color=pal["heroMuted"],
                    base_dir=base_dir,
                    _resolved_media=resolved_media,
                )
            else:
                _box(sl, MSO_SHAPE.RECTANGLE, (5.75, 1.55, 1.83, 0.10), pal["amber"])
                htb = sl.shapes.add_textbox(Inches(0.80), Inches(1.85), Inches(11.73), Inches(2.05))
                _style_tf(htb.text_frame, title_txt, typo["h1"], pal["heroText"], bold=True, align=PP_ALIGN.CENTER)
                if bullets:
                    tf = sl.shapes.add_textbox(Inches(1.20), Inches(4.15), Inches(10.93), Inches(2.35)).text_frame
                    tf.word_wrap = True
                    sub_pt = typo["subtitle"]
                    for bi, btxt in enumerate(bullets):
                        p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                        p.alignment = PP_ALIGN.CENTER
                        p.space_after = Pt(8)
                        p.font.name = FONT_MAIN
                        p.font.size = Pt(sub_pt)
                        p.font.color.rgb = _rgb(pal["heroMuted"])
                        run = p.add_run()
                        run.text = f"• {btxt}"
                        run.font.name = FONT_MAIN
                        run.font.size = Pt(sub_pt)
                        run.font.color.rgb = _rgb(pal["heroMuted"])

            _style_tf(
                sl.shapes.add_textbox(Inches(12.0), Inches(6.92), Inches(0.9), Inches(0.36)).text_frame,
                _clean_text(s.get("slideNumber", idx)),
                typo["footer"],
                pal["heroMuted"],
                align=PP_ALIGN.RIGHT,
            )
            if notes := _compose_notes(s):
                sl.notes_slide.notes_text_frame.text = notes
            continue

        # Standard content slides across the 5 non-hero archetypes
        sl.background.fill.solid()
        sl.background.fill.fore_color.rgb = _rgb(pal["background"])

        if len(title_txt) > 90:
            h2_pt = min(typo["h2"], 22.0)
        elif len(title_txt) > 65:
            h2_pt = min(typo["h2"], 24.0)
        elif len(title_txt) > 54:
            h2_pt = min(typo["h2"], 28.0)
        else:
            h2_pt = typo["h2"]
        hdr = _box(sl, MSO_SHAPE.RECTANGLE, (0.42, 0.28, 12.50, 0.88), pal["primary"])
        hdr.text_frame.margin_top = Inches(0.04)
        hdr.text_frame.margin_bottom = Inches(0.04)
        hdr.text_frame.margin_left = Inches(0.18)
        hdr.text_frame.margin_right = Inches(0.18)
        _style_tf(hdr.text_frame, title_txt, h2_pt, pal["onPrimary"], bold=True)
        # Subtle semantic accent underline below header
        hdr_accent = (
            pal["amber"]
            if arch == "quiz-card"
            else (pal["teal"] if arch in ("visual-dominant", "comparison-split") else pal["accent"])
        )
        _box(sl, MSO_SHAPE.RECTANGLE, (0.42, 1.16, 12.50, 0.05), hdr_accent)

        callouts: list[tuple[str, str, str]] = []
        for key, dl in (("definitionBox", "ĐỊNH NGHĨA CHUẨN"), ("rememberBox", "GHI NHỚ")):
            bx = _as_dict(s.get(key))
            if not bx:
                continue
            raw_text = _clean_text(bx.get("text") or "").strip()
            body = raw_text or _join_callout_items(bx.get("items"))
            if body:
                lbl = _clean_text(bx.get("label") or dl).strip() or dl
                callouts.append((key, lbl, body))

        callout_count = len(callouts)
        ch = 1.00 if callout_count == 2 else 1.14
        reserved_callouts = callout_count * (ch + 0.12)
        yc = 1.34
        mc = _as_dict(s.get("miniCheck"))
        mc_ans = _clean_text(mc.get("answer") or "").strip()
        mc_hint = _clean_text(mc.get("hint") or "").strip()
        has_mc = bool(_clean_text(mc_ans or mc.get("question") or "").strip())

        def _add_bullet_box(bx_x: float, bx_y: float, bx_w: float, bx_h: float, b_items: list[str], b_pt: float) -> None:
            tf = sl.shapes.add_textbox(Inches(bx_x), Inches(bx_y), Inches(bx_w), Inches(bx_h)).text_frame
            tf.word_wrap = True
            tf.margin_top = Inches(0.02)
            tf.margin_bottom = Inches(0.02)
            for bi, btxt in enumerate(b_items):
                p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                p.space_after = Pt(5 if len(b_items) >= 4 else 7)
                p.font.name = FONT_MAIN
                p.font.size = Pt(b_pt)
                p.font.color.rgb = _rgb(pal["text"])
                run = p.add_run()
                run.text = f"• {btxt}"
                run.font.name = FONT_MAIN
                run.font.size = Pt(b_pt)
                run.font.color.rgb = _rgb(pal["text"])

        vis_rect: tuple[float, float, float, float] | None = None

        if arch == "visual-dominant" and has_vis and vis is not None:
            # Full content-width visual showcase (93% width) + compact top bullet/callout band
            full_w = 12.45
            band_h = 0.0
            bullet_pt = _resolve_bullet_pt(bullets, typo, has_vis, callout_count) if bullets else typo["bullets"]
            if bullets and callout_count == 1 and len(bullets) <= 3:
                _add_bullet_box(0.45, yc, 7.25, 1.08, bullets, min(bullet_pt, 20.5))
                _add_callouts_pptx(sl, callouts, pal, typo, 7.90, yc, 5.00, 1.02)
                band_h = 1.12
            else:
                if bullets:
                    if len(bullets) >= 3:
                        mid = math.ceil(len(bullets) / 2)
                        col1, col2 = bullets[:mid], bullets[mid:]
                        chars_per_line = 52
                        est_lines = max(
                            sum(max(1, math.ceil((len(b) + 2) / chars_per_line)) for b in col1),
                            sum(max(1, math.ceil((len(b) + 2) / chars_per_line)) for b in col2),
                        )
                        b_h = min(1.56, max(0.55, est_lines * (bullet_pt * 1.28 / 72.0) + 0.14))
                        _add_bullet_box(0.45, yc, 6.08, b_h, col1, bullet_pt)
                        _add_bullet_box(6.82, yc, 6.08, b_h, col2, bullet_pt)
                    else:
                        est_lines = sum(max(1, math.ceil((len(b) + 2) / 108)) for b in bullets)
                        b_h = min(1.15, max(0.45, est_lines * (bullet_pt * 1.28 / 72.0) + 0.12))
                        _add_bullet_box(0.45, yc, full_w, b_h, bullets, bullet_pt)
                    band_h += b_h + 0.08
                if callouts:
                    c_ch = 0.78 if bullets else 0.90
                    c_y = yc + band_h
                    if callout_count == 2:
                        _add_callouts_pptx(sl, [callouts[0]], pal, typo, 0.45, c_y, 6.12, c_ch)
                        _add_callouts_pptx(sl, [callouts[1]], pal, typo, 6.78, c_y, 6.12, c_ch)
                    else:
                        _add_callouts_pptx(sl, callouts, pal, typo, 0.45, c_y, full_w, c_ch)
                    band_h += c_ch + 0.08
            vis_top = yc + band_h + (0.04 if band_h > 0 else 0.0)
            vis_h = max(3.05, 6.74 - vis_top)
            vis_rect = (0.45, vis_top, full_w, vis_h)

        elif arch == "quiz-card":
            lw = 6.35 if has_vis else 12.45
            vis_rect = (7.02, 1.34, 5.88, 5.40) if has_vis else None
            prompts, options, fallback_items = _parse_quiz_parts(s, bullets)
            reveal_h = 0.56 if has_mc else 0.0
            reveal_gap = 0.10 if has_mc else 0.0

            if options:
                q_text = " ".join(prompts).strip() or _clean_text(mc.get("question") or "").strip() or title_txt
                q_h = 0.90 if len(q_text) > 90 else 0.72
                q_card = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (0.45, yc, lw, q_h),
                    pal["defBg"],
                    pal["teal"],
                    border_pt=1.5,
                )
                q_card.text_frame.margin_left = Inches(0.22)
                q_card.text_frame.margin_right = Inches(0.14)
                _style_tf(
                    q_card.text_frame,
                    q_text,
                    18.5 if len(q_text) > 95 else 20.0,
                    pal["text"],
                    bold=True,
                )
                _box(sl, MSO_SHAPE.RECTANGLE, (0.45, yc + 0.05, 0.09, max(0.2, q_h - 0.10)), pal["teal"])
                yc += q_h + 0.14

                avail_opt = max(1.8, 6.74 - yc - reveal_h - reveal_gap - reserved_callouts)
                use_2x2 = len(options) in (3, 4) and (lw >= 10.0 or max(len(t) for _, t in options) <= 72)
                if use_2x2:
                    gap_x, gap_y = 0.18, 0.14
                    cw = (lw - gap_x) / 2.0
                    ch_o = min(1.36, (avail_opt - gap_y) / 2.0)
                    opt_pt = 16.5 if (max(len(t) for _, t in options) > 55 or cw < 4.5) else 18.5
                    for oi, (ltr, otxt) in enumerate(options):
                        ox = 0.45 + (oi % 2) * (cw + gap_x)
                        oy = yc + (oi // 2) * (ch_o + gap_y)
                        ocard = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (ox, oy, cw, ch_o),
                            pal["surface"],
                            pal["cardBorder"],
                            border_pt=1.35,
                        )
                        ocard.text_frame.margin_left = Inches(0.58)
                        ocard.text_frame.margin_right = Inches(0.12)
                        _style_tf(ocard.text_frame, otxt, opt_pt, pal["text"])
                        badge = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (ox + 0.10, oy + max(0.08, (ch_o - 0.36) / 2.0), 0.38, 0.36),
                            pal["amber"],
                        )
                        _style_tf(badge.text_frame, ltr, 14.0, pal["onAmber"], bold=True, align=PP_ALIGN.CENTER)
                    yc += 2 * ch_o + gap_y + 0.12
                else:
                    gap_y = 0.12
                    ch_o = min(1.08, (avail_opt - gap_y * max(len(options) - 1, 0)) / max(len(options), 1))
                    opt_pt = 17.0 if max(len(t) for _, t in options) > 75 else 19.0
                    for oi, (ltr, otxt) in enumerate(options):
                        oy = yc + oi * (ch_o + gap_y)
                        ocard = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (0.45, oy, lw, ch_o),
                            pal["surface"],
                            pal["cardBorder"],
                            border_pt=1.35,
                        )
                        ocard.text_frame.margin_left = Inches(0.58)
                        ocard.text_frame.margin_right = Inches(0.12)
                        _style_tf(ocard.text_frame, otxt, opt_pt, pal["text"])
                        badge = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (0.55, oy + max(0.06, (ch_o - 0.34) / 2.0), 0.38, 0.34),
                            pal["amber"],
                        )
                        _style_tf(badge.text_frame, ltr, 14.0, pal["onAmber"], bold=True, align=PP_ALIGN.CENTER)
                    yc += len(options) * (ch_o + gap_y)
            elif prompts or fallback_items:
                items = prompts or fallback_items
                q_head = _clean_text(mc.get("question") or "").strip()
                if q_head and q_head not in items:
                    q_h = 0.74
                    q_card = _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (0.45, yc, lw, q_h),
                        pal["defBg"],
                        pal["teal"],
                        border_pt=1.5,
                    )
                    q_card.text_frame.margin_left = Inches(0.22)
                    _style_tf(q_card.text_frame, q_head, 19.0, pal["text"], bold=True)
                    _box(sl, MSO_SHAPE.RECTANGLE, (0.45, yc + 0.05, 0.09, q_h - 0.10), pal["teal"])
                    yc += q_h + 0.14
                avail_c = max(1.8, 6.74 - yc - reveal_h - reveal_gap - reserved_callouts)
                gap_c = 0.14
                card_h = min(1.22, (avail_c - gap_c * max(len(items) - 1, 0)) / max(len(items), 1))
                card_pt = 20.0 if len(items) <= 4 else 18.0
                for bi, btxt in enumerate(items):
                    cy = yc + bi * (card_h + gap_c)
                    card = _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (0.45, cy, lw, card_h),
                        pal["surface"],
                        pal["cardBorder"],
                        border_pt=1.25,
                    )
                    card.text_frame.margin_left = Inches(0.20)
                    card.text_frame.margin_right = Inches(0.12)
                    _style_tf(card.text_frame, btxt, card_pt, pal["text"])
                    _box(sl, MSO_SHAPE.RECTANGLE, (0.45, cy + 0.05, 0.08, max(0.2, card_h - 0.10)), pal["amber"])
                yc += len(items) * (card_h + gap_c)

            if callouts:
                yc = _add_callouts_pptx(sl, callouts, pal, typo, 0.45, yc, lw, ch)

            if has_mc:
                pill_y = min(max(yc + 0.04, 1.34), 6.74 - reveal_h)
                hint_box = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (0.45, pill_y, lw, reveal_h),
                    pal["remBg"],
                    pal["amber"],
                    border_pt=1.4,
                )
                hint_box.text_frame.margin_left = Inches(0.20)
                hint_ink = (
                    pal["text"] if _contrast_ratio(pal["text"], pal["remBg"]) >= 4.5 else _contrast_ink(pal["remBg"])
                )
                reveal_lbl = (
                    f"Gợi ý: {mc_hint} — Nhấn R (HTML) hoặc xem Speaker Notes để đối chiếu đáp án"
                    if mc_hint
                    else "Đáp án đối chiếu: xem Speaker Notes hoặc nhấn R khi trình chiếu HTML"
                )
                _style_tf(hint_box.text_frame, reveal_lbl, 13.0, hint_ink, italic=True)
                _box(sl, MSO_SHAPE.RECTANGLE, (0.45, pill_y + 0.05, 0.08, reveal_h - 0.10), pal["amber"])

        elif arch == "cards-grid":
            lw = 6.35 if has_vis else 12.45
            vis_rect = (7.05, 1.34, 5.85, 5.40) if has_vis else None
            if bullets:
                avail_bh = max(2.2, 5.36 - reserved_callouts)
                bullet_pt = _resolve_bullet_pt(bullets, typo, has_vis, callout_count)
                stripe_cycle = (pal["primary"], pal["teal"], pal["amber"])
                if len(bullets) >= 2 and (len(bullets) <= 6 if not has_vis else (len(bullets) <= 4 or callout_count == 0)):
                    ncols = 3 if (not has_vis and len(bullets) in (3, 5, 6)) else 2
                    nrows = math.ceil(len(bullets) / ncols)
                    gap_x, gap_y = (0.20, 0.18) if not has_vis else (0.16, 0.14)
                    cw = (lw - gap_x * (ncols - 1)) / ncols
                    ch_c = min(2.10 if not has_vis else 1.65, (avail_bh - gap_y * max(nrows - 1, 0)) / max(nrows, 1))
                    card_pt = (
                        19.0
                        if (not has_vis and nrows <= 2 and sum(len(b) for b in bullets) <= 360)
                        else (17.5 if nrows >= 3 else min(bullet_pt, 18.5))
                    )
                    for bi, btxt in enumerate(bullets):
                        r_i, c_i = bi // ncols, bi % ncols
                        cx = 0.45 + c_i * (cw + gap_x)
                        cy = yc + r_i * (ch_c + gap_y)
                        stripe = stripe_cycle[bi % len(stripe_cycle)]
                        card = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (cx, cy, cw, ch_c),
                            pal["surface"],
                            pal["cardBorder"],
                            border_pt=1.35,
                        )
                        card.text_frame.margin_left = Inches(0.22)
                        card.text_frame.margin_right = Inches(0.12)
                        _style_tf(card.text_frame, btxt, card_pt, pal["text"])
                        _box(sl, MSO_SHAPE.RECTANGLE, (cx, cy + 0.05, 0.09, max(0.2, ch_c - 0.10)), stripe)
                    yc += nrows * ch_c + max(nrows - 1, 0) * gap_y + 0.14
                else:
                    _add_bullet_box(0.45, yc, lw, avail_bh, bullets, bullet_pt)
                    yc += avail_bh + 0.12
            if callouts:
                _add_callouts_pptx(sl, callouts, pal, typo, 0.45, yc, lw, ch)

        elif arch == "comparison-split":
            if has_vis:
                # Balanced 2-column comparison layout (framed summary card left + table/comparison showcase right)
                lw = 5.85
                vis_rect = (6.60, 1.34, 6.30, 5.40)
                avail_bh = max(2.2, 5.36 - reserved_callouts)
                if bullets:
                    panel_h = min(avail_bh, max(2.1, len(bullets) * 0.72 + 0.36))
                    _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (0.45, yc, lw, panel_h),
                        pal["surface"],
                        pal["cardBorder"],
                        border_pt=1.35,
                    )
                    _box(sl, MSO_SHAPE.RECTANGLE, (0.45, yc, lw, 0.08), pal["teal"])
                    bullet_pt = _resolve_bullet_pt(bullets, typo, has_vis, callout_count)
                    _add_bullet_box(0.62, yc + 0.16, lw - 0.34, panel_h - 0.24, bullets, bullet_pt)
                    yc += panel_h + 0.14
                if callouts:
                    _add_callouts_pptx(sl, callouts, pal, typo, 0.45, yc, lw, ch)
            else:
                lw = 12.45
                vis_rect = None
                avail_bh = max(2.2, 5.36 - reserved_callouts)
                bullet_pt = _resolve_bullet_pt(bullets, typo, False, callout_count) if bullets else typo["bullets"]
                if len(bullets) >= 2:
                    mid = math.ceil(len(bullets) / 2)
                    col_w = 6.08
                    for col_i, (col_x, col_items, accent_col) in enumerate(
                        ((0.45, bullets[:mid], pal["primary"]), (6.82, bullets[mid:], pal["teal"]))
                    ):
                        _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (col_x, yc, col_w, avail_bh),
                            pal["surface"],
                            pal["cardBorder"],
                            border_pt=1.35,
                        )
                        _box(sl, MSO_SHAPE.RECTANGLE, (col_x, yc, col_w, 0.08), accent_col)
                        _add_bullet_box(col_x + 0.18, yc + 0.16, col_w - 0.36, avail_bh - 0.24, col_items, bullet_pt)
                    yc += avail_bh + 0.14
                elif bullets:
                    _add_bullet_box(0.45, yc, lw, avail_bh, bullets, bullet_pt)
                    yc += avail_bh + 0.12
                if callouts:
                    _add_callouts_pptx(sl, callouts, pal, typo, 0.45, yc, lw, ch)

        else:  # content-split (dynamic column ratio by bullet count/length)
            if not has_vis:
                lw = 12.40
                vis_rect = None
                total_chars = sum(len(b) for b in bullets)
                bullet_pt = _resolve_bullet_pt(bullets, typo, False, callout_count)
                if len(bullets) <= 3 and total_chars <= 220 and callout_count <= 1:
                    bullet_pt = max(bullet_pt, 22.0)
            else:
                total_chars = sum(len(b) for b in bullets)
                is_compact = len(bullets) <= 3 and total_chars <= 220 and callout_count <= 1
                if is_compact:
                    # Compact left text (~36%) + expanded right visual (~62%), larger bullets (>=22pt)
                    lw = 4.48
                    vis_rect = (5.20, 1.34, 7.70, 5.40)
                    bullet_pt = 23.0 if (len(bullets) <= 2 and total_chars <= 130 and callout_count == 0) else 22.0
                else:
                    lw = 5.95
                    vis_rect = (6.65, 1.34, 6.25, 5.40)
                    bullet_pt = _resolve_bullet_pt(bullets, typo, has_vis, callout_count)
            if bullets:
                avail_bh = max(2.2, 5.36 - reserved_callouts)
                _add_bullet_box(0.45, yc, lw, avail_bh, bullets, bullet_pt)
                yc += avail_bh + 0.12
            if callouts:
                _add_callouts_pptx(sl, callouts, pal, typo, 0.45, yc, lw, ch)

        if has_vis and vis is not None and vis_rect is not None:
            _add_visual_pptx(sl, vis, pal, typo, vis_rect, base_dir=base_dir, _resolved_media=resolved_media)

        srcs = [_clean_text(x).strip() for x in _as_list(s.get("sources")) if _clean_text(x).strip()]
        if srcs and stype not in ("title", "session_divider"):
            _style_tf(
                sl.shapes.add_textbox(Inches(0.45), Inches(6.92), Inches(11.3), Inches(0.36)).text_frame,
                "Nguồn: " + "; ".join(srcs),
                typo["footer"],
                pal["muted"],
            )
        _style_tf(
            sl.shapes.add_textbox(Inches(12.0), Inches(6.92), Inches(0.9), Inches(0.36)).text_frame,
            _clean_text(s.get("slideNumber", idx)),
            typo["footer"],
            pal["muted"],
            align=PP_ALIGN.RIGHT,
        )
        if notes := _compose_notes(s):
            sl.notes_slide.notes_text_frame.text = notes

    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out_path))
    return out_path


# ---------------------------------------------------------------------------
# Zero-CDN Offline HTML Builder (Inline <svg>, 6 Archetypes, SHA-256 CSP)
# ---------------------------------------------------------------------------


def _visual_html(
    vis: dict[str, Any] | None,
    pal: dict[str, Any],
    svg_uid: int,
    wide: bool = False,
    base_dir: Path | None = None,
    _resolved_media: tuple[str | None, tuple[bytes, str] | None] | None = None,
) -> str:
    if not _has_renderable_visual(vis) or not isinstance(vis, dict):
        return ""

    kind = _clean_text(vis.get("kind") or "text").strip().lower()
    caption = _clean_text(vis.get("caption") or "").strip()
    alt_text = _clean_text(vis.get("altText") or vis.get("description") or caption or kind).strip()
    cap_html = f"<figcaption class='v-cap'>{_esc(caption)}</figcaption>" if caption else ""

    svg_text, img_loaded = (
        _resolved_media if _resolved_media is not None else _resolve_visual_media(vis, base_dir)
    )

    # Priority 1: sanitized author visual.svg rendered as base64 data:image/svg+xml <img>
    if svg_text:
        inner = f"<img class='visual-svg-img' src='{_svg_data_uri(svg_text)}' alt='{_esc(alt_text)}'>"
        return f"<figure class='v-fig' aria-label='{_esc(alt_text)}'>{inner}{cap_html}</figure>"

    # Priority 2: safe relative visual.imageFile (PNG/JPEG) embedded as base64 data URI
    if img_loaded:
        data, mime = img_loaded
        b64 = base64.b64encode(data).decode("ascii")
        inner = f"<img class='visual-img' src='data:{mime};base64,{b64}' alt='{_esc(alt_text)}'>"
        return f"<figure class='v-fig' aria-label='{_esc(alt_text)}'>{inner}{cap_html}</figure>"

    if kind in ("text", "none"):
        return ""

    inner = ""
    if kind in ("table", "comparison"):
        cols, rows = _extract_table(vis)
        tbl_cls = "v-tbl v-tbl-dense" if len(rows) > 10 else "v-tbl"
        thead = "".join(f"<th>{_esc(c)}</th>" for c in cols)
        tbody = "".join(
            "<tr>" + "".join(f"<td>{_esc(v)}</td>" for v in r) + "</tr>"
            for r in rows
        )
        inner = f"<table class='{tbl_cls}'><thead><tr>{thead}</tr></thead><tbody>{tbody}</tbody></table>"
    elif kind == "timeline":
        inner = _svg_timeline(vis, pal, svg_uid, wide=wide)
    elif kind == "process":
        inner = _svg_process(vis, pal, svg_uid, wide=wide)
    elif kind == "chart":
        inner = _svg_chart(vis, pal, svg_uid, wide=wide)
    elif kind == "list":
        ordered = _is_ordered_list(vis, kind)
        steps = _extract_steps(vis, kind)
        items = "".join(f"<li>{_esc(st)}</li>" for st in steps)
        if ordered:
            inner = f"<ol class='v-steps v-ordered'>{items}</ol>"
        else:
            inner = f"<ul class='v-steps v-unordered'>{items}</ul>"
    elif kind == "tree":
        inner = _svg_tree(vis, pal, svg_uid, wide=wide)
    elif kind in ("diagram", "flowchart", "circuit", "architecture"):
        inner = _svg_diagram(vis, kind, pal, svg_uid, wide=wide)
    else:
        body_txt = _clean_text(vis.get("description") or vis.get("altText") or caption or "")
        inner = f"<div class='v-card'><strong>{_esc(kind.upper())}</strong><p>{_esc(body_txt)}</p></div>"

    return f"<figure class='v-fig' aria-label='{_esc(alt_text)}'>{inner}{cap_html}</figure>"


def _palette_css_vars(pal: dict[str, Any]) -> str:
    return (
        f"--bg:{pal['background']};--sf:{pal['surface']};--cb:{pal['calloutBg']};"
        f"--bd:{pal['calloutBorder']};--p:{pal['primary']};--s:{pal['secondary']};"
        f"--t:{pal['text']};--ra:{pal['rowAlt']};--mt:{pal['muted']};"
        f"--hero:{pal['heroBg']};--hvis:{pal['heroVisBg']};--tl:{pal['teal']};--am:{pal['amber']};"
        f"--onp:{pal['onPrimary']};--onam:{pal['onAmber']};--ontl:{pal['onTeal']};"
        f"--rp:{pal['readablePrimary']};--ram:{pal['readableAmber']};"
        f"--cbd:{pal['cardBorder']};--dfb:{pal['defBg']};--rmb:{pal['remBg']};"
        f"--tbd:{pal['tableBorder']};"
    )


def _render_reveal_overlay_html(mc: dict[str, Any]) -> str:
    parsed = _parse_minicheck_answers(mc)
    if not (parsed["question"] or parsed["items"] or parsed["hint"]):
        return ""
    q_html = (
        f"<div class='rev-q'>{_esc(parsed['question'])}</div>" if parsed["question"] else ""
    )
    items_html = "".join(
        f"<div class='rev-item'>{_esc(it)}</div>" for it in parsed["items"]
    )
    hint_html = (
        f"<div class='rev-hint'><strong>Gợi ý:</strong> {_esc(parsed['hint'])}</div>"
        if parsed["hint"]
        else ""
    )
    return (
        "<div class='mcq-reveal' role='dialog' aria-label='Đáp án đối chiếu' hidden>"
        "<div class='rev-head'><span>ĐÁP ÁN ĐỐI CHIẾU (Nhấn R hoặc Esc để đóng)</span></div>"
        f"{q_html}<div class='rev-list'>{items_html}</div>{hint_html}</div>"
    )


def build_html(
    deck: dict[str, Any] | list[Any],
    out_path: Path,
    cli_theme: str | None = None,
    base_dir: Path | None = None,
) -> Path:
    _check_json_depth(deck)
    deck_dict = _normalize_deck(deck)
    course_meta = _as_dict(deck_dict.get("courseMetadata"))
    slides = [s for s in _as_list(deck_dict.get("slides")) if isinstance(s, dict)][:MAX_SLIDES]
    pal = resolve_palette(deck_dict, None, cli_theme)
    deck_vars = _palette_css_vars(pal)

    sections: list[str] = []
    for idx, s in enumerate(slides, 1):
        s_pal = resolve_palette(deck_dict, s, cli_theme)
        s_vars = _palette_css_vars(s_pal)
        style_attr = f" style='{s_vars}'" if s_vars != deck_vars else ""

        vis = s.get("visual") if isinstance(s.get("visual"), dict) else None
        resolved_media: tuple[str | None, tuple[bytes, str] | None] | None = None
        if vis is not None:
            resolved_media = _resolve_visual_media(vis, base_dir)
            if resolved_media[0] is not None or resolved_media[1] is not None:
                has_vis = True
            else:
                vkind = _clean_text(vis.get("kind") or "text").strip().lower()
                has_vis = bool(vkind) and vkind not in ("text", "none")
        else:
            has_vis = False
        arch = _resolve_archetype(s, has_vis)
        title_txt = _clean_text(s.get("title") or f"Slide {idx}")
        slide_num = _clean_text(s.get("slideNumber", idx))

        bullet_list = [
            _clean_text(b).strip()
            for b in _as_list(s.get("bulletsOnSlide"))
            if _clean_text(b).strip()
        ]

        if arch == "hero-cover":
            session_lbl = _clean_text(s.get("session") or course_meta.get("courseName") or "").strip()
            kicker = f"<div class='hero-kicker'>{_esc(session_lbl)}</div>" if session_lbl else ""
            sub_items = "".join(f"<li>{_esc(b)}</li>" for b in bullet_list)
            sub_html = f"<ul class='hero-subs'>{sub_items}</ul>" if sub_items else ""
            hero_vis_html = ""
            if has_vis and vis is not None:
                vis_pal = dict(s_pal)
                if not s_pal["isDark"]:
                    vis_pal["surface"] = "#FFFFFF"
                    vis_pal["surfacePrimary"] = _pick_readable(
                        [vis_pal["primary"], vis_pal["secondary"], vis_pal["text"]], "#FFFFFF"
                    )
                hero_vis_html = _visual_html(
                    vis, vis_pal, idx, wide=False, base_dir=base_dir, _resolved_media=resolved_media
                )
            if hero_vis_html:
                body_html = (
                    "<div class='hero-grid'>"
                    f"<div class='hero-copy'>{kicker}<div class='hero-bar'></div>"
                    f"<h1 class='hero-h1'>{_esc(title_txt)}</h1>{sub_html}</div>"
                    f"<div class='hero-vis'>{hero_vis_html}</div>"
                    "</div>"
                )
            else:
                body_html = (
                    "<div class='hero-center'>"
                    f"{kicker}<div class='hero-bar'></div>"
                    f"<h1 class='hero-h1'>{_esc(title_txt)}</h1>{sub_html}"
                    "</div>"
                )
            sections.append(
                f"<section class='slide arch-hero-cover{' active' if idx == 1 else ''}'{style_attr}>"
                f"{body_html}"
                f"<footer class='src hero-src'><span>{_esc(slide_num)}</span></footer>"
                f"<aside class='notes' hidden>{_esc(_compose_notes(s)).replace(chr(10), '<br>')}</aside>"
                "</section>"
            )
            continue

        vis_html = (
            _visual_html(
                vis, s_pal, idx, wide=(arch == "visual-dominant"), base_dir=base_dir, _resolved_media=resolved_media
            )
            if has_vis and vis is not None
            else ""
        )
        eff_vis = bool(vis_html)

        box_parts: list[str] = []
        for key, dl, ccls in (
            ("definitionBox", "ĐỊNH NGHĨA CHUẨN", "callout callout-def"),
            ("rememberBox", "GHI NHỚ", "callout callout-rem"),
        ):
            bx = _as_dict(s.get(key))
            if not bx:
                continue
            body = _clean_text(bx.get("text") or "").strip() or _join_callout_items(bx.get("items"))
            if body:
                lbl = _clean_text(bx.get("label") or dl).strip() or dl
                box_parts.append(f"<div class='{ccls}'><strong>{_esc(lbl)}:</strong> {_esc(body)}</div>")
        boxes = "".join(box_parts)

        mc_dict = _as_dict(s.get("miniCheck"))
        mc_html = _render_reveal_overlay_html(mc_dict)

        if arch == "quiz-card":
            prompts, options, fallback_items = _parse_quiz_parts(s, bullet_list)
            mc_q = _clean_text(mc_dict.get("question") or "").strip()
            q_banner = ""
            items_html = ""
            if options:
                q_txt = " ".join(prompts).strip() or mc_q or title_txt
                q_banner = f"<div class='q-prompt'>{_esc(q_txt)}</div>"
                grid_cls = "q-cards q-grid-2x2" if len(options) in (3, 4) else "q-cards"
                items_html = (
                    f"<div class='{grid_cls}'>"
                    + "".join(
                        f"<div class='card-item q-opt'><span class='q-badge'>{_esc(ltr)}</span><span>{_esc(otxt)}</span></div>"
                        for ltr, otxt in options
                    )
                    + "</div>"
                )
            else:
                q_items = prompts or fallback_items
                if mc_q and mc_q not in q_items:
                    q_banner = f"<div class='q-prompt'>{_esc(mc_q)}</div>"
                items_html = (
                    "<div class='q-cards'>"
                    + "".join(f"<div class='card-item'><span>{_esc(it)}</span></div>" for it in q_items)
                    + "</div>"
                )
            reveal_bar = (
                "<div class='quiz-reveal-bar'><button type='button' class='mcq-btn'>Hiện / Ẩn đáp án (R)</button>"
                "<span>Đối chiếu với Speaker Notes (N)</span></div>"
                if mc_html
                else ""
            )
            bullets_html = f"{q_banner}{items_html}{reveal_bar}"
        elif arch == "cards-grid" and len(bullet_list) >= 2:
            cols_cls = "c-cards c-cols-3" if (not eff_vis and len(bullet_list) in (3, 5, 6)) else "c-cards c-cols-2"
            bullets_html = (
                f"<div class='{cols_cls}'>"
                + "".join(
                    f"<div class='card-item'><span>{_esc(b)}</span></div>"
                    for b in bullet_list
                )
                + "</div>"
            )
        elif arch == "comparison-split" and not eff_vis and len(bullet_list) >= 2:
            mid = math.ceil(len(bullet_list) / 2)
            col_a = "".join(f"<li>{_esc(b)}</li>" for b in bullet_list[:mid])
            col_b = "".join(f"<li>{_esc(b)}</li>" for b in bullet_list[mid:])
            bullets_html = (
                "<div class='cmp-split-2col'>"
                f"<div class='cmp-panel cmp-a'><ul class='b-list'>{col_a}</ul></div>"
                f"<div class='cmp-panel cmp-b'><ul class='b-list'>{col_b}</ul></div>"
                "</div>"
            )
        else:
            b_cls = "b-list b-cols-2" if (arch == "visual-dominant" and eff_vis and len(bullet_list) >= 3) else "b-list"
            bullets_html = (
                f"<ul class='{b_cls}'>"
                + "".join(f"<li>{_esc(b)}</li>" for b in bullet_list)
                + "</ul>"
                if bullet_list
                else ""
            )

        if arch == "visual-dominant" and eff_vis:
            boxes_wrap = f"<div class='vd-callouts'>{boxes}</div>" if boxes else ""
            strip_html = f"<div class='s-col vd-strip'>{bullets_html}{boxes_wrap}</div>" if (bullets_html or boxes_wrap) else ""
            body_html = f"<div class='s-body body-visual-dominant'>{strip_html}<div class='s-vis'>{vis_html}</div></div>"
        elif eff_vis:
            total_chars = sum(len(b) for b in bullet_list)
            compact_cls = (
                " is-compact-split"
                if (arch == "content-split" and len(bullet_list) <= 3 and total_chars <= 220 and len(box_parts) <= 1)
                else ""
            )
            col_cls = "s-col cmp-col" if arch == "comparison-split" else "s-col"
            body_cls = f"s-body body-{arch}{compact_cls}"
            body_html = (
                f"<div class='{body_cls}'><div class='{col_cls}'>{bullets_html}{boxes}</div>"
                f"<div class='s-vis'>{vis_html}</div></div>"
            )
        else:
            body_html = (
                f"<div class='s-body s-single body-{arch}'><div class='s-col'>{bullets_html}{boxes}</div></div>"
            )

        srcs = "; ".join(
            _clean_text(x).strip()
            for x in _as_list(s.get("sources"))
            if _clean_text(x).strip()
        )
        hdr_cls = "s-hdr is-xlong" if len(title_txt) > 90 else ("s-hdr is-long" if len(title_txt) > 65 else "s-hdr")
        sections.append(
            f"<section class='slide arch-{arch}{' active' if idx == 1 else ''}'{style_attr}>"
            f"<header class='{hdr_cls}'><h1>{_esc(title_txt)}</h1><span class='s-num'>{_esc(slide_num)}</span></header>"
            f"{body_html}"
            f"{mc_html}"
            f"<footer class='src'>{('Nguồn: ' + _esc(srcs)) if srcs else ''}</footer>"
            f"<aside class='notes' hidden>{_esc(_compose_notes(s)).replace(chr(10), '<br>')}</aside>"
            "</section>"
        )

    inline_js = (
        "const S=[...document.querySelectorAll('.slide')],ct=document.getElementById('ct'),"
        "blk=document.getElementById('blk'),pb=document.getElementById('pb');let i=0;"
        "function show(n){if(!S.length)return;S[i].classList.remove('active');i=(n+S.length)%S.length;"
        "S[i].classList.add('active');ct.textContent=`${i+1}/${S.length}`;"
        "if(pb)pb.style.width=`${((i+1)/S.length)*100}%`;}"
        "document.getElementById('pv').onclick=()=>show(i-1);document.getElementById('nx').onclick=()=>show(i+1);"
        "blk.onclick=()=>{blk.hidden=true;};"
        "[...document.querySelectorAll('.mcq-btn')].forEach(b=>b.onclick=()=>{const m=S[i]?.querySelector('.mcq-reveal');if(m)m.hidden=!m.hidden;});"
        "addEventListener('keydown',ev=>{"
        "if(ev.ctrlKey||ev.metaKey||ev.altKey)return;"
        "const tg=ev.target;"
        "if(tg&&(/^(INPUT|TEXTAREA|SELECT)$/i.test(tg.tagName||'')||tg.isContentEditable))return;"
        "const k=ev.key.toLowerCase();"
        "if(ev.key==='Escape'){if(!blk.hidden){blk.hidden=true;return;}"
        "const m=S[i]?.querySelector('.mcq-reveal');if(m&&!m.hidden){m.hidden=true;return;}"
        "const a=S[i]?.querySelector('.notes');if(a&&!a.hidden)a.hidden=true;return;}"
        "if(!blk.hidden){if(k==='b'){ev.preventDefault();blk.hidden=true;}return;}"
        "if(ev.key===' '&&tg&&tg.closest&&tg.closest('button, a'))return;"
        "if(ev.key==='ArrowRight'||ev.key==='PageDown'||ev.key===' '){ev.preventDefault();show(i+1);}"
        "else if(ev.key==='ArrowLeft'||ev.key==='PageUp'){ev.preventDefault();show(i-1);}"
        "else if(ev.key==='Home'){ev.preventDefault();show(0);}"
        "else if(ev.key==='End'){ev.preventDefault();show(S.length-1);}"
        "else if(k==='n'){const a=S[i]?.querySelector('.notes');if(a)a.hidden=!a.hidden;}"
        "else if(k==='r'){const m=S[i]?.querySelector('.mcq-reveal');if(m)m.hidden=!m.hidden;}"
        "else if(k==='b'){blk.hidden=!blk.hidden;}"
        "else if(k==='f'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();}});"
        "show(0);"
    )
    script_hash = base64.b64encode(hashlib.sha256(inline_js.encode("utf-8")).digest()).decode("ascii")
    csp = (
        "default-src 'none'; "
        "style-src 'unsafe-inline'; "
        "img-src data:; "
        f"script-src 'sha256-{script_hash}'; "
        "font-src 'none'; "
        "connect-src 'none'; "
        "base-uri 'none'; "
        "form-action 'none';"
    )

    doc = (
        "<!doctype html><html lang='vi'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f'<meta http-equiv="Content-Security-Policy" content="{csp}">'
        f"<title>{_esc(deck_dict.get('deckName') or 'Bài giảng')}</title><style>"
        f":root{{{deck_vars}}}"
        "*{box-sizing:border-box}"
        "body{margin:0;padding:12px;background:#0b0f14;color:var(--t);font-family:'Segoe UI','Roboto','DejaVu Sans',system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;overflow:hidden}"
        ".deck{width:min(96vw,calc((100vh - 96px) * 16 / 9),1280px);aspect-ratio:16/9;background:var(--bg);position:relative;overflow:hidden;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.45)}"
        ".prog{position:absolute;top:0;left:0;right:0;height:4px;background:rgba(148,163,184,.25);z-index:20}"
        ".prog-bar{height:100%;width:0;background:var(--am);transition:width .25s ease}"
        ".slide{display:none;flex-direction:column;height:100%;padding:24px 28px 36px;gap:14px;background:var(--bg);color:var(--t);position:relative}.slide.active{display:flex}"
        ".arch-hero-cover{background:var(--hero);color:#fff;padding:36px 42px 34px;border-top:6px solid var(--am)}"
        ".hero-grid{flex:1;display:grid;grid-template-columns:1fr 1.05fr;gap:28px;align-items:center;min-height:0}"
        ".hero-center{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:14px}"
        ".hero-kicker{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--am)}"
        ".hero-bar{width:84px;height:5px;border-radius:3px;background:var(--am)}"
        ".hero-h1{margin:8px 0 0;font-size:clamp(28px,3.2vw,44px);line-height:1.18;color:#fff}"
        ".hero-subs{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:8px;font-size:clamp(15px,1.5vw,21px);color:#CBD5E1}"
        ".hero-vis{background:var(--hvis);border:2px solid var(--am);border-radius:12px;padding:12px;color:var(--t)}"
        ".hero-src{color:#CBD5E1;text-align:right}"
        ".s-hdr{background:var(--p);color:var(--onp);padding:11px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px;border-radius:7px;border-bottom:4px solid var(--tl)}"
        ".arch-quiz-card .s-hdr{border-bottom-color:var(--am)}"
        ".s-hdr h1{margin:0;font-size:clamp(20px,2.2vw,30px);line-height:1.2}.s-hdr.is-long h1{font-size:clamp(17px,1.8vw,24px)}.s-hdr.is-xlong h1{font-size:clamp(15px,1.55vw,21px)}.s-num{font-weight:700}"
        ".s-body{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:20px;min-height:0;overflow:auto;align-items:start}"
        ".s-body.body-content-split{grid-template-columns:48fr 50fr}"
        ".s-body.body-content-split.is-compact-split{grid-template-columns:36fr 62fr;align-items:center}"
        ".s-body.body-content-split.is-compact-split .b-list{font-size:clamp(24px,1.95vw,27px);line-height:1.45;gap:12px}"
        ".s-body.body-visual-dominant{display:flex;flex-direction:column;gap:12px;align-items:stretch}"
        ".s-body.body-visual-dominant .vd-strip{display:flex;flex-direction:column;gap:8px;flex:0 0 auto}"
        ".s-body.body-visual-dominant .b-list{font-size:clamp(14.5px,1.35vw,17.5px);line-height:1.38;gap:5px}"
        ".s-body.body-visual-dominant .b-list.b-cols-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));row-gap:6px;column-gap:36px}"
        ".s-body.body-visual-dominant .b-list.b-cols-2 li{min-width:0;padding-right:4px}"
        ".vd-callouts{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}"
        ".vd-callouts .callout{margin-top:0;padding:8px 12px;font-size:13.5px}"
        ".s-body.body-visual-dominant .s-vis{flex:1;min-height:0;width:100%}"
        ".s-body.body-comparison-split{grid-template-columns:47fr 51fr;align-items:stretch}"
        ".cmp-col{background:var(--sf);border:1.5px solid var(--cbd);border-top:5px solid var(--tl);border-radius:10px;padding:14px 16px}"
        ".cmp-split-2col{display:grid;grid-template-columns:1fr 1fr;gap:18px}"
        ".cmp-panel{background:var(--sf);border:1.5px solid var(--cbd);border-top:5px solid var(--p);border-radius:10px;padding:14px 16px}"
        ".cmp-panel.cmp-b{border-top-color:var(--tl)}"
        ".s-body.body-cards-grid{grid-template-columns:52fr 46fr}"
        ".s-body.body-quiz-card{grid-template-columns:54fr 44fr}"
        ".s-body.s-single{grid-template-columns:1fr}"
        ".b-list{margin:0;padding-left:22px;line-height:1.5;font-size:clamp(16px,1.55vw,21px);display:flex;flex-direction:column;gap:8px}"
        ".q-prompt{background:var(--dfb);border:1.5px solid var(--tl);border-left:5px solid var(--tl);border-radius:8px;padding:10px 14px;font-size:clamp(16px,1.5vw,20px);font-weight:700;margin-bottom:10px;line-height:1.38}"
        ".q-cards{display:flex;flex-direction:column;gap:10px}"
        ".q-cards.q-grid-2x2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}"
        ".c-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}"
        ".c-cards.c-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}"
        ".card-item{background:var(--sf);border:1.5px solid var(--cbd);border-left:5px solid var(--p);padding:11px 14px;border-radius:7px;font-size:clamp(15px,1.45vw,19.5px);line-height:1.42}"
        ".c-cards .card-item:nth-child(3n+2){border-left-color:var(--tl)}"
        ".c-cards .card-item:nth-child(3n+3){border-left-color:var(--am)}"
        ".q-cards .card-item{border-left-color:var(--am)}"
        ".card-item.q-opt{display:flex;align-items:center;gap:10px}"
        ".q-badge{flex:0 0 auto;width:28px;height:28px;border-radius:6px;background:var(--am);color:var(--onam);font-weight:700;font-size:14px;display:grid;place-items:center}"
        ".quiz-reveal-bar{margin-top:10px;padding:8px 12px;background:var(--rmb);border:1.5px solid var(--am);border-left:5px solid var(--am);border-radius:7px;display:flex;align-items:center;gap:12px;font-size:13px;color:var(--t)}"
        ".mcq-btn{background:var(--am);color:var(--onam);border:none;border-radius:5px;padding:5px 11px;font-weight:700;font-size:12.5px;cursor:pointer}"
        ".callout{margin-top:12px;padding:11px 15px;background:var(--cb);color:var(--t);border:1.5px solid var(--bd);border-left:5px solid var(--bd);border-radius:6px;font-size:15px;line-height:1.45}"
        ".callout-def{background:var(--dfb);border-color:var(--tl)}"
        ".callout-rem{background:var(--rmb);border-color:var(--am)}"
        ".s-vis{display:flex;flex-direction:column;height:100%;min-height:0}"
        ".v-fig{margin:0;display:flex;flex-direction:column;gap:8px;height:100%;background:var(--sf);border:2px solid var(--cbd);border-radius:10px;padding:12px;overflow:auto}"
        ".arch-hero-cover .v-fig{border:none;background:transparent;padding:0}"
        ".v-svg{width:100%;height:auto;max-height:100%;flex:1;display:block}"
        ".visual-svg-img,.visual-img{width:100%;height:auto;max-width:100%;max-height:100%;flex:1;min-height:0;object-fit:contain;display:block;border-radius:6px}"
        ".v-cap{font-size:14px;font-style:italic;color:var(--mt);text-align:center}"
        ".v-tbl{width:100%;border-collapse:collapse;font-size:14px;background:var(--bg);border-radius:6px;overflow:hidden}"
        ".v-tbl th{background:var(--p);color:var(--onp);padding:9px 10px;text-align:left;border:1px solid var(--p)}"
        ".v-tbl td{padding:8px 10px;border:1px solid var(--tbd);line-height:1.35}.v-tbl tr:nth-child(even) td{background:var(--ra)}"
        ".v-tbl.v-tbl-dense{font-size:11.5px}.v-tbl.v-tbl-dense th,.v-tbl.v-tbl-dense td{padding:3px 7px;line-height:1.2}"
        ".v-steps{margin:0;padding:0;display:flex;flex-direction:column;gap:9px;list-style:none}"
        ".v-steps.v-ordered{list-style:decimal;padding-left:22px}"
        ".v-steps li,.v-card{background:var(--bg);border:1.5px solid var(--cbd);padding:9px 13px;border-radius:7px;font-size:14.5px;line-height:1.4}"
        ".v-steps.v-unordered li{border-left:4px solid var(--tl)}"
        ".mcq-reveal{position:absolute;inset:14% 10%;z-index:30;background:var(--bg);color:var(--t);border:2px solid var(--am);border-radius:12px;padding:18px 22px;box-shadow:0 24px 60px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:12px;overflow:auto}"
        ".mcq-reveal[hidden]{display:none}"
        ".rev-head{font-size:13px;font-weight:700;letter-spacing:.06em;color:var(--ram);border-bottom:1.5px solid var(--tbd);padding-bottom:8px}"
        ".rev-q{font-size:16px;font-weight:700;color:var(--rp)}"
        ".rev-list{display:flex;flex-direction:column;gap:9px}"
        ".rev-item{background:var(--dfb);border:1.5px solid var(--tl);border-left:5px solid var(--tl);padding:10px 14px;border-radius:7px;font-size:15px;line-height:1.42}"
        ".rev-hint{background:var(--rmb);border:1.5px solid var(--am);padding:9px 13px;border-radius:7px;font-size:14px}"
        ".src{font-size:12px;color:var(--mt)}"
        ".notes{position:absolute;inset:auto 28px 42px 28px;max-height:38%;overflow:auto;background:var(--cb);color:var(--t);border:1.5px solid var(--cbd);padding:12px 14px;border-radius:8px;font-size:13.5px;line-height:1.45;z-index:25}"
        ".bar{position:absolute;right:24px;bottom:8px;display:flex;gap:8px;align-items:center;font-size:12px;color:var(--mt);z-index:22}.bar button{background:var(--sf);color:var(--t);border:1px solid var(--cbd);border-radius:4px;padding:2px 8px;cursor:pointer}"
        "#blk{position:fixed;inset:0;background:#000;z-index:99;cursor:pointer}"
        f"</style></head><body><main class='deck'><div class='prog'><div class='prog-bar' id='pb'></div></div>{''.join(sections)}"
        "<div class='bar'><button id='pv'>◀</button><span id='ct'></span><button id='nx'>▶</button><span>N:Notes F:Full B:Black R:Reveal</span></div>"
        f"</main><div id='blk' hidden></div><script>{inline_js}</script></body></html>"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(doc, encoding="utf-8")
    return out_path


# ---------------------------------------------------------------------------
# Interactive-Slides 4-Marker Exporter & Loose Build Bridge (xuan2261/interactive-slides)
# ---------------------------------------------------------------------------

_IS_BCP47_RE = re.compile(r"^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$")
_IS_HVHQ_RE = re.compile(
    r"(?:học\s+viện\s+hải\s+quân|\bhvhq\b|hvhq-logo|(?:^|[^A-Za-z0-9_])cđr\s*1(?![0-9]))",
    re.IGNORECASE,
)
_IS_SUMMARY_RE = re.compile(
    r"tổng\s+kết|tóm\s+tắt|ghi\s+nhớ|kết\s+luận|ôn\s+tập|hướng\s+dẫn\s+nghiên\s+cứu|"
    r"\bsummary\b|key\s+takeaways|\bconclusion\b|\brecap\b|\breview\b",
    re.IGNORECASE,
)
_IS_KTBC_TITLE_RE = re.compile(r"kiểm\s+tra\s+bài\s+cũ|\bKTBC\b", re.IGNORECASE)
_IS_STEM_RE = re.compile(r"^(?:câu\s*)?(\d{1,2})\s*(?:[.):]\s+|-\s+)(.+)$", re.IGNORECASE)
_IS_OPT_COL_RE = re.compile(r"^(?:lựa\s*chọn\s*|đáp\s*án\s*)?([A-F])(?:[.)]|$)", re.IGNORECASE)
_IS_OPT_PREFIX_RE = re.compile(r"^[A-F][.)]\s+", re.IGNORECASE)
_IS_EXPLICIT_ANS_RE = re.compile(
    r"(?:đáp án(?:\s+đúng)?(?:\s+là)?|(?:correct(?:\s+answer)?|answer)(?:\s+is)?)"
    r"(?:\s*[:\-–—]\s*|\s+)([A-F])(?=\s*[.):,\-(–—]|\s|$)",
    re.IGNORECASE,
)
_IS_LEADING_ANS_RE = re.compile(r"^\s*([A-F])(?:\s*[.):,\-(–—]|$)", re.IGNORECASE)
_IS_MARKER_RE = re.compile(r"@@(META|TITLE|THEME_OVERRIDE|SLIDES|QUIZ_ENGINE)@@")
_IS_HBARS_MARKER_RE = re.compile(
    r"\{\{(TITLE|THEME_OVERRIDE|SLIDES|LOGO_HTML|LANG|BODY_CLASS)\}\}"
)


def _is_safe_str(val: Any) -> str:
    txt = _clean_text(val).strip()
    txt = _IS_MARKER_RE.sub(lambda m: f"[{m.group(1)}]", txt)
    txt = _IS_HBARS_MARKER_RE.sub(lambda m: f"[{m.group(1)}]", txt)
    return txt


def _is_esc(val: Any) -> str:
    return html.escape(_is_safe_str(val), quote=True)


def _encode_widget_json(cfg: dict[str, Any]) -> str:
    raw = json.dumps(cfg, ensure_ascii=False)
    return (
        raw.replace("&", "&amp;")
        .replace("'", "&#39;")
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
    )


def _detect_is_profile(deck: dict[str, Any]) -> str:
    parts: list[str] = []
    if deck.get("deckName"):
        parts.append(str(deck["deckName"]))
    if deck.get("courseMetadata"):
        parts.append(json.dumps(deck["courseMetadata"], ensure_ascii=False))
    for s in _as_list(deck.get("slides")):
        sd = _as_dict(s)
        for key in ("title", "speakerNotes"):
            if sd.get(key):
                parts.append(str(sd[key]))
        for key in ("bulletsOnSlide", "sources"):
            arr = _as_list(sd.get(key))
            if arr:
                parts.append(" ".join(str(x) for x in arr))
    blob = unicodedata.normalize("NFC", "\n".join(parts))
    return "hvhq" if _IS_HVHQ_RE.search(blob) else "general"


def _resolve_is_correct_idx(answer_text: str, options: list[str]) -> int | None:
    norm = " ".join(_is_safe_str(answer_text).split())
    if not norm:
        return None
    m = _IS_EXPLICIT_ANS_RE.search(norm) or _IS_LEADING_ANS_RE.match(norm)
    if m:
        idx = ord(m.group(1).upper()) - 65
        if 0 <= idx < len(options):
            return idx
    lower_ans = norm.lower()
    for i, opt in enumerate(options):
        opt_low = opt.strip().lower()
        if len(opt_low) >= 2 and opt_low in lower_ans:
            return i
    return None


def _extract_is_mcq_quizzes(slide: dict[str, Any], bullets: list[str]) -> list[dict[str, Any]]:
    stype = _is_safe_str(slide.get("type") or "content").lower()
    mc = _as_dict(slide.get("miniCheck"))
    if stype not in ("quiz", "check_previous_mcq", "exercise") and not mc:
        return []

    prompts, opts, _non_mcq = _parse_quiz_parts(slide, bullets)
    if 2 <= len(opts) <= 6:
        opt_texts = [t for _ltr, t in opts]
        mc_ans = _is_safe_str(mc.get("answer"))
        mc_q = _is_safe_str(mc.get("question"))
        cidx = _resolve_is_correct_idx(mc_ans or mc_q, opt_texts)
        if cidx is not None:
            stem = " ".join(prompts).strip() or mc_q or _is_safe_str(slide.get("title")) or "Câu hỏi"
            expl = (
                mc_ans
                or _is_safe_str(mc.get("hint"))
                or _is_safe_str(slide.get("speakerNotes"))
                or f"Đáp án đúng: {chr(65 + cidx)}. {opt_texts[cidx]}."
            )
            return [{"stem": stem, "options": opt_texts, "correct": cidx, "explanation": expl}]

    # Multi-question stems paired with visualSpec.table option columns A..D
    stems: list[tuple[int, str]] = []
    for b in bullets:
        sm = _IS_STEM_RE.match(b)
        if sm:
            stems.append((int(sm.group(1)), sm.group(2).strip()))

    vis = _as_dict(slide.get("visual"))
    if len(stems) >= 2 and vis:
        cols, rows = _extract_table(vis)
        if len(rows) >= len(stems) and len(cols) >= 2:
            opt_col_idxs: list[int] = []
            q_col_idx = -1
            for ci, header in enumerate(cols):
                if _IS_OPT_COL_RE.match(header.strip()):
                    opt_col_idxs.append(ci)
                elif q_col_idx < 0:
                    q_col_idx = ci

            if 2 <= len(opt_col_idxs) <= 6:
                seq_ans = _parse_sequential_numbered_items(mc.get("answer") or "")
                ans_by_num = {num: body for num, body, _full in seq_ans}
                extracted: list[dict[str, Any]] = []
                all_ok = True
                for idx, (snum, stext) in enumerate(stems):
                    row = None
                    if q_col_idx >= 0:
                        for cand in rows:
                            try:
                                if int(str(cand[q_col_idx]).strip()) == snum:
                                    row = cand
                                    break
                            except (ValueError, IndexError):
                                continue
                    if row is None and idx < len(rows):
                        row = rows[idx]
                    if row is None:
                        all_ok = False
                        break

                    q_opts = [
                        _IS_OPT_PREFIX_RE.sub("", _is_safe_str(row[ci])).strip()
                        for ci in opt_col_idxs
                        if ci < len(row)
                    ]
                    q_opts = [o for o in q_opts if o]
                    if not (2 <= len(q_opts) <= 6):
                        all_ok = False
                        break

                    ans_txt = ans_by_num.get(snum) or (seq_ans[idx][1] if idx < len(seq_ans) else "")
                    cidx = _resolve_is_correct_idx(ans_txt, q_opts)
                    if cidx is None:
                        all_ok = False
                        break

                    extracted.append(
                        {
                            "stem": stext,
                            "options": q_opts,
                            "correct": cidx,
                            "explanation": ans_txt
                            or f"Đáp án đúng: {chr(65 + cidx)}. {q_opts[cidx]}.",
                        }
                    )
                if all_ok and len(extracted) >= 2:
                    return extracted
    return []


def _is_visual_markup(
    slide: dict[str, Any],
    base_dir: Path | None,
    compact_wide: bool = False,
) -> tuple[str, bool]:
    vis = slide.get("visual") if isinstance(slide.get("visual"), dict) else None
    if not vis or not _has_renderable_visual(vis):
        return "", False
    kind = _is_safe_str(vis.get("kind") or "text").lower()
    if kind in ("text", "none") and not vis.get("svg") and not vis.get("imageFile"):
        return "", False

    alt_txt = (
        _is_safe_str(vis.get("altText"))
        or _is_safe_str(vis.get("caption"))
        or _is_safe_str(vis.get("description"))
        or _is_safe_str(slide.get("title"))
        or f"Minh họa slide {slide.get('slideNumber', '')}"
    )
    cap_txt = _is_safe_str(vis.get("caption"))
    cap_html = f"<p class='hint lsa-caption'>{_is_esc(cap_txt)}</p>" if cap_txt else ""
    img_cls = "diagram-img lsa-diagram-wide" if compact_wide else "diagram-img"

    svg_text, img_loaded = _resolve_visual_media(vis, base_dir)
    if svg_text:
        return (
            f"<div class='lsa-visual-wrap'>"
            f"<img class='{img_cls}' src='{_svg_data_uri(svg_text)}' alt='{_is_esc(alt_txt)}'>"
            f"{cap_html}</div>",
            True,
        )
    if img_loaded:
        data, mime = img_loaded
        b64 = base64.b64encode(data).decode("ascii")
        return (
            f"<div class='lsa-visual-wrap'>"
            f"<img class='{img_cls}' src='data:{mime};base64,{b64}' alt='{_is_esc(alt_txt)}'>"
            f"{cap_html}</div>",
            True,
        )

    # Structured visualSpec fallback without hex colors
    body = ""
    if kind in ("table", "comparison"):
        cols, rows = _extract_table(vis)
        if cols or rows:
            th = "".join(f"<th>{_is_esc(c)}</th>" for c in cols)
            tb = "".join("<tr>" + "".join(f"<td>{_is_esc(cell)}</td>" for cell in r) + "</tr>" for r in rows)
            body = f"<div class='table-wrap'><table><thead><tr>{th}</tr></thead><tbody>{tb}</tbody></table></div>"
    elif kind == "timeline":
        evs = _extract_timeline_events(vis)
        if evs:
            lis = "".join(
                f"<li><strong>{_is_esc(lbl)}:</strong> {_is_esc(desc)}</li>" if lbl else f"<li>{_is_esc(desc)}</li>"
                for lbl, desc in evs
            )
            body = f"<div class='card-box'><ol>{lis}</ol></div>"
    else:
        steps = _extract_steps(vis, kind)
        if steps:
            tag = "ol" if _is_ordered_list(vis, kind) or kind in ("process", "flowchart") else "ul"
            lis = "".join(f"<li>{_is_esc(st)}</li>" for st in steps)
            body = f"<div class='card-box'><{tag}>{lis}</{tag}></div>"
        elif _is_safe_str(vis.get("description")):
            body = f"<div class='card-box'><p>{_is_esc(vis.get('description'))}</p></div>"

    if not body:
        return "", False
    return f"<div class='lsa-visual-wrap'>{body}{cap_html}</div>", True


def format_interactive_slides_content(
    deck: Any,
    *,
    profile: str = "auto",
    lang: str = "vi",
    logo: str = "auto",
    base_dir: Path | None = None,
) -> tuple[str, dict[str, Any]]:
    """Convert Universal Stage 4A JSON deck into xuan2261/interactive-slides 4-marker content.md."""
    deck_dict = _normalize_deck(deck)
    raw_slides = _as_list(deck_dict.get("slides"))[:MAX_SLIDES]
    slides = [_as_dict(s) for s in raw_slides]

    req_profile = (profile or "auto").strip().lower()
    eff_profile = _detect_is_profile(deck_dict) if req_profile == "auto" else req_profile
    if eff_profile not in ("general", "hvhq"):
        eff_profile = "general"

    eff_lang = (lang or "vi").strip()
    if not _IS_BCP47_RE.match(eff_lang):
        eff_lang = "vi"

    logo_opt = (logo or "auto").strip()
    eff_logo = logo_opt if logo_opt not in ("", "auto") else ("hvhq" if eff_profile == "hvhq" else "none")
    deck_title = " ".join(
        (
            _is_safe_str(deck_dict.get("deckName"))
            or (_is_safe_str(slides[0].get("title")) if slides else "")
            or "Bài giảng tương tác"
        ).split()
    )

    theme_css = "\n".join(
        [
            "/* Helper styles for lecture-slide-architect interactive-slides export (CSS variables only) */",
            ".reveal .columns { gap: 0.9em; }",
            ".reveal .columns > .column-50, .reveal .columns > .column-60 { flex: 1 1 0; min-width: 0; }",
            ".reveal .columns > .column-40 { flex: 0 0 38%; min-width: 0; }",
            ".reveal img.diagram-img { box-sizing: border-box; max-width: 100%; height: auto; max-height: 450px; }",
            ".reveal section.slide-center img.diagram-img { max-height: 360px; }",
            ".reveal img.diagram-img.lsa-diagram-wide { max-height: 390px; }",
            ".reveal .lsa-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.45em; margin: 0.25em 0; }",
            ".reveal .lsa-card { display: flex; align-items: flex-start; gap: 0.5em; margin: 0; font-size: 0.88em; }",
            ".reveal .lsa-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 1.55em; height: 1.55em; border-radius: 4px; background: var(--accent); color: var(--bg-primary); font-weight: 700; font-size: 0.85em; flex-shrink: 0; }",
            ".reveal .lsa-def { border-left-color: var(--signal-1); }",
            ".reveal .lsa-rem { border-left-color: var(--accent2); }",
            ".reveal .lsa-err { border-left: 4px solid var(--signal-0); }",
            ".reveal .lsa-visual-wrap { text-align: center; max-width: 100%; }",
            ".reveal .lsa-caption { margin-top: 0.2em; text-align: center; font-size: 0.72em; }",
            ".reveal .lsa-source { margin: auto 105px 0 115px; padding-top: 0.25em; font-size: 0.6em; opacity: 0.8; text-align: center; }",
            ".reveal .lsa-dense ul { font-size: 0.78em; line-height: 1.32; }",
            ".reveal .lsa-dense .card-accent, .reveal .lsa-dense .card-box { font-size: 0.76em; padding: 0.4em 0.7em; margin-bottom: 0.3em; }",
            ".reveal .lsa-ktbc-row { margin-top: 0.4em; }",
        ]
    )

    sections: list[str] = []
    quiz_count = 0

    for i, s in enumerate(slides):
        is_first = i == 0
        snum = s.get("slideNumber", i + 1)
        title = _is_safe_str(s.get("title")) or f"Slide {snum}"
        stype = _is_safe_str(s.get("type") or "concept").lower()
        bullets = [_is_safe_str(b) for b in _as_list(s.get("bulletsOnSlide")) if _is_safe_str(b)]

        def _notes_tag(extra_expl: str | None = None) -> str:
            composed = _compose_notes(s)
            if extra_expl:
                composed = (composed + f"\nĐáp án: {extra_expl}").strip()
            composed = _is_safe_str(composed) or title
            return f"<aside class='notes'>{_is_esc(composed)}</aside>"

        src_items = [_is_safe_str(x) for x in _as_list(s.get("sources")) if _is_safe_str(x)]
        src_html = (
            f"<p class='hint lsa-source'>Nguồn: {_is_esc('; '.join(src_items))}</p>"
            if (src_items and stype not in ("title", "session_divider"))
            else ""
        )

        # Path 1: Interactive quiz extraction (1 quiz widget per <section>)
        quizzes = _extract_is_mcq_quizzes(s, bullets)
        if quizzes:
            vis_d = _as_dict(s.get("visual"))
            keep_diag = (
                len(quizzes) == 1
                and bool(vis_d)
                and _is_safe_str(vis_d.get("kind")).lower() != "table"
                and bool(vis_d.get("svg") or vis_d.get("imageFile"))
            )
            q_vis_html, q_has_vis = _is_visual_markup(s, base_dir, False) if keep_diag else ("", False)
            total_q = len(quizzes)
            for qi, qd in enumerate(quizzes):
                htag = "h1" if (is_first and qi == 0) else "h2"
                sec_title = f"{title} — Câu {qi + 1}/{total_q}" if total_q > 1 else title
                wcfg = {
                    "type": "mcq",
                    "question": qd["stem"],
                    "options": qd["options"],
                    "correct": qd["correct"],
                    "explanation": qd["explanation"],
                }
                whtml = f"<div data-widget=\"quiz\" data-config='{_encode_widget_json(wcfg)}'></div>"
                qbody = (
                    f"  <div class='columns'>\n    <div class='column-40'>\n      {q_vis_html}\n    </div>\n"
                    f"    <div class='column-60'>\n      {whtml}\n    </div>\n  </div>"
                    if q_has_vis
                    else f"  {whtml}"
                )
                lines = [
                    "<section>",
                    f"  <{htag}>{_is_esc(sec_title)}</{htag}>",
                    qbody,
                ]
                if src_html:
                    lines.append(f"  {src_html}")
                lines.append(f"  {_notes_tag(qd['explanation'])}")
                lines.append("</section>")
                sections.append("\n".join(lines))
                quiz_count += 1
            continue

        # Path 2: Standard content / hero / KTBC
        vis_d = s.get("visual") if isinstance(s.get("visual"), dict) else None
        has_vis_decl = _has_renderable_visual(vis_d)
        arch = _resolve_archetype(s, has_vis_decl)
        is_hero = is_first or arch == "hero-cover"
        is_vd = arch == "visual-dominant" and not is_hero
        vis_html, has_vis = _is_visual_markup(s, base_dir, is_vd)
        is_ktbc = stype == "check_previous_essay" or (
            eff_profile == "hvhq" and bool(_IS_KTBC_TITLE_RE.search(title))
        )

        if is_hero:
            lines = ["<section class='slide-center'>"]
            if eff_profile == "hvhq" and is_first:
                lines.append("  <h3 class='fg-muted'>Học viện Hải quân</h3>")
                sec_lbl = _is_safe_str(s.get("section")) or deck_title
                lines.append(f"  <h4 class='fg-muted'>{_is_esc(sec_lbl)}</h4>")
            if not is_first:
                lines.append(f"  <p class='fg-accent'><strong>{_is_esc(s.get('section') or 'CHUYỂN PHẦN')}</strong></p>")
            lines.append(f"  <h1>{_is_esc(title)}</h1>")
            sub_html = "\n".join(f"  <p class='subtitle'>{_is_esc(b)}</p>" for b in bullets)
            if has_vis and not is_first:
                lines.append(
                    f"  <div class='columns'>\n    <div class='column-50'>\n{sub_html}\n    </div>\n"
                    f"    <div class='column-50'>\n      {vis_html}\n    </div>\n  </div>"
                )
            else:
                if sub_html:
                    lines.append(sub_html)
                if has_vis:
                    lines.append(f"  {vis_html}")
            if is_first:
                lines.append(
                    "  <p class='hint'>Phím mũi tên chuyển slide &bull; M mục lục &bull; B bảng đen &bull; C bút vẽ &bull; S ghi chú &bull; R hiện đáp án</p>"
                )
            lines.append(f"  {_notes_tag()}")
            lines.append("</section>")
            sections.append("\n".join(lines))
            continue

        # Bullets
        b_html = ""
        if bullets:
            if arch in ("cards-grid", "quiz-card"):
                cards: list[str] = []
                for idx_b, b in enumerate(bullets):
                    clean_b = re.sub(r"^[-–]\s+", "", b).strip()
                    sm = _IS_STEM_RE.match(clean_b)
                    badge = sm.group(1) if sm else str(idx_b + 1)
                    btxt = sm.group(2).strip() if sm else clean_b
                    cards.append(
                        f"<div class='card-box lsa-card fragment fade-up'>"
                        f"<span class='lsa-badge'>{_is_esc(badge)}</span><span>{_is_esc(btxt)}</span></div>"
                    )
                b_html = "<div class='lsa-cards'>\n    " + "\n    ".join(cards) + "\n  </div>"
            else:
                lis = "\n    ".join(
                    "<li class='fragment fade-up'>" + _is_esc(re.sub(r"^[-–]\s+", "", b).strip()) + "</li>"
                    for b in bullets
                )
                b_html = f"<ul>\n    {lis}\n  </ul>"

        # Callouts & non-MCQ miniCheck
        cparts: list[str] = []
        dbox = _as_dict(s.get("definitionBox"))
        if _is_safe_str(dbox.get("text")):
            dlbl = _is_safe_str(dbox.get("label")) or "ĐỊNH NGHĨA"
            cparts.append(
                f"<div class='card-accent lsa-def'><p><strong>{_is_esc(dlbl)}:</strong> {_is_esc(dbox.get('text'))}</p></div>"
            )
        rbox = _as_dict(s.get("rememberBox"))
        ritems = [_is_safe_str(it) for it in _as_list(rbox.get("items")) if _is_safe_str(it)]
        if ritems:
            rlbl = _is_safe_str(rbox.get("label")) or "GHI NHỚ"
            if len(ritems) == 1:
                cparts.append(
                    f"<div class='card-accent lsa-rem'><p><strong>{_is_esc(rlbl)}:</strong> {_is_esc(ritems[0])}</p></div>"
                )
            else:
                rlis = "".join(f"<li>{_is_esc(it)}</li>" for it in ritems)
                cparts.append(f"<div class='card-accent lsa-rem'><p><strong>{_is_esc(rlbl)}:</strong></p><ul>{rlis}</ul></div>")
        mistakes = [_is_safe_str(m) for m in _as_list(s.get("commonMistakes")) if _is_safe_str(m)]
        if mistakes and stype != "quiz":
            cparts.append(f"<div class='card-box lsa-err'><p><strong>Lỗi thường gặp:</strong> {_is_esc('; '.join(mistakes))}</p></div>")

        mc = _as_dict(s.get("miniCheck"))
        mcq_q, mcq_a = _is_safe_str(mc.get("question")), _is_safe_str(mc.get("answer"))
        if mcq_q or mcq_a:
            mc_inner = (f"<p><strong>Kiểm tra nhanh:</strong> {_is_esc(mcq_q)}</p>" if mcq_q else "") + (
                f"<p class='fragment fade-up'><strong>Đáp án đối chiếu:</strong> {_is_esc(mcq_a)}</p>" if mcq_a else ""
            )
            cparts.append(f"<div class='card-accent fragment fade-up'>{mc_inner}</div>")

        if is_ktbc:
            cparts.append('<div class="lsa-ktbc-row"><div data-widget="random-picker" data-config=\'{"max":23}\'></div></div>')

        has_callout_boxes = bool(_is_safe_str(dbox.get("text")) or ritems or (mistakes and stype != "quiz"))
        has_mc_card = bool(mcq_q or mcq_a)
        is_dense_left = (len(bullets) >= 4 and (has_callout_boxes or has_mc_card)) or (
            len(bullets) >= 2 and has_callout_boxes and has_mc_card
        )
        dense_suffix = " lsa-dense" if is_dense_left else ""

        left_html = "\n      ".join(x for x in (b_html, *cparts) if x)
        if is_vd and has_vis and len(bullets) <= 2 and not cparts:
            body_html = "\n".join(x for x in (f"  {b_html}" if b_html else "", f"  {vis_html}") if x)
        elif has_vis and left_html:
            lcls = ("column-40" if is_vd else "column-50") + dense_suffix
            rcls = "column-60" if is_vd else "column-50"
            body_html = (
                f"  <div class='columns'>\n    <div class='{lcls}'>\n      {left_html}\n    </div>\n"
                f"    <div class='{rcls}'>\n      {vis_html}\n    </div>\n  </div>"
            )
        elif has_vis:
            body_html = f"  {vis_html}"
        elif left_html:
            body_html = f"  <div class='lsa-dense'>\n    {left_html}\n  </div>" if dense_suffix else f"  {left_html}"
        else:
            body_html = ""

        lines = ["<section>", f"  <h2>{_is_esc(title)}</h2>"]
        if body_html:
            lines.append(body_html)
        if src_html:
            lines.append(f"  {src_html}")
        lines.append(f"  {_notes_tag()}")
        lines.append("</section>")
        sections.append("\n".join(lines))

    # Guarantee HVHQ profile satisfies validate.mjs --profile hvhq KTBC/random-picker gate
    if eff_profile == "hvhq" and sections:
        joined_blob = unicodedata.normalize("NFC", "\n".join(sections))
        if 'data-widget="random-picker"' not in joined_blob and not _IS_KTBC_TITLE_RE.search(joined_blob):
            picker_row = '  <div class="lsa-ktbc-row"><div data-widget="random-picker" data-config=\'{"max":23}\'></div></div>\n'
            if "  <aside class='notes'>" in sections[0]:
                sections[0] = sections[0].replace("  <aside class='notes'>", f"{picker_row}  <aside class='notes'>", 1)
            else:
                sections[0] = sections[0].replace("</section>", f"{picker_row}</section>", 1)

    # Guarantee Rule 10 closing summary inside last 2 sections
    tail_blob = unicodedata.normalize("NFC", "\n".join(sections[-2:]))
    if sections and not _IS_SUMMARY_RE.search(tail_blob):
        first_notes = _is_safe_str(_compose_notes(slides[0])) if slides else "Tổng kết bài giảng."
        sections.append(
            "\n".join(
                [
                    "<section>",
                    "  <h2>Tổng kết &amp; Ghi nhớ trọng tâm</h2>",
                    "  <div class='card-accent lsa-rem'><p><strong>Tóm tắt buổi học:</strong> Ôn tập khái niệm, sơ đồ và câu hỏi trọng tâm trước khi sang phần tiếp theo.</p></div>",
                    f"  <aside class='notes'>{_is_esc(first_notes)}</aside>",
                    "</section>",
                ]
            )
        )

    meta_json = json.dumps(
        {"lang": eff_lang, "profile": eff_profile, "packs": ["auto"], "logo": eff_logo},
        ensure_ascii=False,
    )
    content = "\n".join(
        [
            "@@META@@",
            meta_json,
            "@@TITLE@@",
            deck_title,
            "@@THEME_OVERRIDE@@",
            theme_css,
            "@@SLIDES@@",
            "\n\n".join(sections),
            "",
        ]
    )
    return content, {"sections": len(sections), "quizzes": quiz_count, "profile": eff_profile, "lang": eff_lang}


def export_interactive_slides_content(
    deck: Any,
    out_path: Path,
    *,
    profile: str = "auto",
    lang: str = "vi",
    logo: str = "auto",
    base_dir: Path | None = None,
) -> tuple[Path, dict[str, Any]]:
    content, info = format_interactive_slides_content(
        deck, profile=profile, lang=lang, logo=logo, base_dir=base_dir
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(content, encoding="utf-8")
    return out_path, info


def _verify_inside_engine(engine_dir: Path, rel_path: str) -> Path | None:
    cand = (engine_dir / rel_path).resolve()
    try:
        engine_real = engine_dir.resolve()
        cand.relative_to(engine_real)
    except ValueError:
        return None
    return cand if cand.is_file() else None


def _discover_interactive_slides(explicit_dir: Path | None = None) -> Path | None:
    """Locate xuan2261/interactive-slides scripts/build_web.py + assets/TEMPLATE-offline.html or build.mjs."""
    def _valid_dir(d: Path) -> Path | None:
        if not d.is_dir():
            return None
        real = d.resolve()
        has_py = (
            _verify_inside_engine(real, "scripts/build_web.py") is not None
            and _verify_inside_engine(real, "assets/TEMPLATE-offline.html") is not None
        )
        has_mjs = _verify_inside_engine(real, "scripts/build.mjs") is not None
        return real if (has_py or has_mjs) else None

    if explicit_dir is not None:
        checked = _valid_dir(explicit_dir)
        if checked is None:
            raise FileNotFoundError(
                f"Invalid interactive-slides directory '{explicit_dir}': expected scripts/build_web.py + assets/TEMPLATE-offline.html (or scripts/build.mjs)"
            )
        return checked

    env_dir = os.environ.get("INTERACTIVE_SLIDES_DIR", "").strip()
    candidates: list[Path] = []
    if env_dir:
        candidates.append(Path(env_dir))
    script_dir = Path(__file__).resolve().parent
    home = Path.home()
    candidates.extend(
        [
            Path("/mnt/data/interactive-slides"),
            Path("/mnt/data"),
            script_dir.parent.parent / "interactive-slides",
            script_dir.parent.parent.parent / "interactive-slides",
            home / ".gemini" / "skills" / "interactive-slides",
            home / ".codex" / "skills" / "interactive-slides",
            home / ".claude" / "skills" / "interactive-slides",
        ]
    )
    for cand in candidates:
        found = _valid_dir(cand)
        if found is not None:
            return found
    return None


def build_interactive_slides_html(
    content_path: Path,
    out_html: Path,
    engine_dir: Path,
    *,
    profile: str = "auto",
    lang: str | None = None,
    strict: bool = False,
) -> Path:
    """Build offline Reveal.js 5.2 HTML using discovered xuan2261/interactive-slides (no shell=True)."""
    out_html.parent.mkdir(parents=True, exist_ok=True)
    build_mjs = _verify_inside_engine(engine_dir, "scripts/build.mjs")
    build_web_py = _verify_inside_engine(engine_dir, "scripts/build_web.py")
    tpl_html = _verify_inside_engine(engine_dir, "assets/TEMPLATE-offline.html")

    if build_mjs is not None:
        argv = [
            "node",
            str(build_mjs),
            "--content",
            str(content_path.resolve()),
            "--out",
            str(out_html.resolve()),
            "--profile",
            profile,
            "--pack",
            "auto",
        ]
        if lang:
            argv.extend(["--lang", lang])
        subprocess.run(argv, cwd=str(engine_dir), check=True, capture_output=True, text=True)
    elif build_web_py is not None and tpl_html is not None:
        argv = [
            sys.executable,
            str(build_web_py),
            "--content",
            str(content_path.resolve()),
            "--template",
            str(tpl_html),
            "--out",
            str(out_html.resolve()),
            "--profile",
            profile,
            "--pack",
            "auto",
        ]
        if lang:
            argv.extend(["--lang", lang])
        if strict:
            argv.append("--strict")
        subprocess.run(argv, cwd=str(engine_dir), check=True, capture_output=True, text=True)
    else:
        raise FileNotFoundError(f"No usable interactive-slides builder in '{engine_dir}'")

    validate_mjs = _verify_inside_engine(engine_dir, "scripts/validate.mjs")
    if validate_mjs is not None:
        val_args = ["node", str(validate_mjs), str(out_html.resolve()), "--profile", profile]
        if strict:
            val_args.append("--strict")
        try:
            subprocess.run(val_args, cwd=str(engine_dir), check=True, capture_output=True, text=True)
        except FileNotFoundError:
            pass
    check_logic_mjs = _verify_inside_engine(engine_dir, "scripts/check_logic.mjs")
    if check_logic_mjs is not None:
        try:
            subprocess.run(
                ["node", str(check_logic_mjs), str(out_html.resolve())],
                cwd=str(engine_dir),
                check=True,
                capture_output=True,
                text=True,
            )
        except FileNotFoundError:
            pass
    return out_html


# ---------------------------------------------------------------------------
# --lint-only: stdlib-only mirror of scripts/lint-gem-output.mjs (v6.3 gate table)
# ---------------------------------------------------------------------------

LINTER_VERSION = "v6.3.0 (python --lint-only mirror)"
DEFAULT_SESSION_MINUTES = 45
SESSION_SLIDE_LIMITS: dict[int, tuple[int, int]] = {45: (15, 18), 90: (30, 35)}
CANONICAL_SLIDE_TYPES = frozenset(
    "title hook outcomes agenda session_divider check_previous_essay check_previous_mcq purpose section "
    "concept diagram table comparison mechanism example application tool workflow exercise quiz recap "
    "conclusion_guidance summary references appendix".split()
)
LEGACY_SLIDE_TYPES = frozenset({"content", "action", "conclusion"})
LEVEL1_SLIDE_TYPES = frozenset(
    "title hook outcomes agenda session_divider check_previous_essay check_previous_mcq purpose section "
    "exercise quiz references appendix".split()
)
CORE_CONTENT_SLIDE_TYPES = frozenset(
    "concept diagram table comparison mechanism example application tool workflow content".split()
)
VISUAL_HEAVY_SLIDE_TYPES = frozenset("diagram table comparison mechanism workflow".split())
CLOSING_SLIDE_TYPES = frozenset("recap conclusion_guidance summary conclusion action".split())
NON_VISUAL_KINDS = frozenset({"text", "none"})
STRUCTURAL_SLIDE_TYPES = frozenset("title agenda session_divider section references appendix".split())
SOURCES_EXEMPT_TYPES = frozenset({"title", "session_divider"})
CANONICAL_VISUAL_KINDS = frozenset(
    "diagram table flowchart timeline process image circuit comparison tree list text".split()
)
ACADEMIC_VISUAL_KINDS = frozenset("diagram table flowchart timeline process circuit comparison tree".split())
STRUCTURED_VISUAL_KINDS = frozenset(
    "table comparison diagram flowchart process timeline tree circuit list".split()
)
_TECHFIG_EXEMPT_KINDS = frozenset(
    {"text", "none", "table", "list", "process", "flowchart", "timeline", "tree", "comparison"}
)

META_TALK_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(p, re.IGNORECASE)
    for p in (
        r"(?:được\s+)?(?:dẫn|nêu|trình\s+bày|mô\s+tả)\s+(?:theo|trong)\s+giáo\s+án",
        r"(?:^|[^\w])giáo\s+án\s+(?:nêu|chỉ\s+rõ|mô\s+tả|trình\s+bày|phân\s+loại)(?=$|[^\w])",
        r"các\s+dạng\s+theo\s+giáo\s+án",
        r"tái\s+dựng\s+theo\s+hình\s+nguồn",
        r"không\s+phải\s+giới\s+hạn\s+chung",
        r"as\s+(?:stated|described|noted)\s+in\s+the\s+(?:lesson\s+plan|syllabus)",
        r"reconstructed\s+from\s+source\s+figure",
        # v6.2 widened family (slide face AND speakerNotes)
        r"(?:theo|trong|dẫn\s+theo)\s+(?:giáo\s+án|giáo\s+trình|tài\s+liệu)",
        r"giáo\s+án\s+(?:nêu|ghi|cho\s+biết)",
        r"tài\s+liệu\s+(?:nêu|ghi|cho\s+biết)",
        r"nguồn\s+(?:cho\s+biết|ghi)",
        r"minh\s+họa\s+khái\s+niệm",
        r"slide\s+này\s+(?:trình\s+bày|giới\s+thiệu)",
    )
)
_TECHFIG_RE = re.compile(
    r"(?<!\w)(?:xung|clock|dạng\s+sóng|giản\s+đồ\s+thời\s+gian|timing|waveform|cổng\s+logic|mạch|"
    r"flip-flop|trigger|latch|chốt|ký\s+hiệu|symbol|circuit)(?!\w)",
    re.IGNORECASE,
)
_TECHFIG_CS_RE = re.compile(r"(?<!\w)(?:FF|IC)(?!\w)")
_CHECKPOINT_TITLE_RE = re.compile(r"kiểm\s+tra\s+nhanh|checkpoint|mini-?check", re.IGNORECASE)
_WORKED_EXAMPLE_RE = re.compile(r"ví\s+dụ|bài\s+tập\s+mẫu|worked|example|minh\s+họa\s+tính", re.IGNORECASE)
_PLACEHOLDER_RE = re.compile(r"(?:n/a|none|null|undefined|-|—|tbd|\[\]|\{\})", re.IGNORECASE)
_QUOTE_CHARS = frozenset({'"', "'", "“", "”"})
_LINT_TREE_MAX_DEPTH = 8
_LINT_TREE_BUDGET = 64


def _nfc(val: Any) -> str:
    return unicodedata.normalize("NFC", val) if isinstance(val, str) else ""


def _is_meaningful(val: Any) -> bool:
    if val is None or isinstance(val, (dict, list)):
        return False
    s = str(val).strip() if not isinstance(val, bool) else str(val).lower()
    return bool(s) and not _PLACEHOLDER_RE.fullmatch(s)


def _count_words(text: Any) -> int:
    if not isinstance(text, str) or not text:
        return 0
    start, end = 0, len(text)
    while start < end and text[start] in _QUOTE_CHARS:
        start += 1
    while end > start and text[end - 1] in _QUOTE_CHARS:
        end -= 1
    return len(text[start:end].split())


def _lint_node_ok(node: Any) -> bool:
    if isinstance(node, (str, int, float)) and not isinstance(node, bool):
        return _is_meaningful(node)
    if isinstance(node, dict):
        return any(_is_meaningful(node.get(k)) for k in ("label", "name", "title", "text", "id"))
    return False


def _lint_edge_ok(edge: Any) -> bool:
    return isinstance(edge, dict) and _is_meaningful(edge.get("from")) and _is_meaningful(edge.get("to"))


def _lint_item_ok(item: Any) -> bool:
    if isinstance(item, (str, int, float)) and not isinstance(item, bool):
        return _is_meaningful(item)
    if isinstance(item, dict):
        return any(_is_meaningful(item.get(k)) for k in ("label", "title", "name", "text", "description"))
    return False


def _lint_row_ok(row: Any) -> bool:
    if isinstance(row, list):
        return any(_is_meaningful(v) for v in row)
    if isinstance(row, dict):
        return any(_is_meaningful(v) for v in row.values())
    return _is_meaningful(row)


def _lint_cmp_item_ok(item: Any) -> bool:
    if not isinstance(item, dict):
        return False
    if not any(_is_meaningful(item.get(k)) for k in ("name", "title", "label")):
        return False
    feats = item.get("features")
    if isinstance(feats, dict):
        return any(_is_meaningful(k) and _is_meaningful(v) for k, v in feats.items())
    if isinstance(feats, list):
        return any(_is_meaningful(v) for v in feats)
    return False


def _lint_tree_ok(child: Any, depth: int, budget: list[int]) -> bool:
    if depth > _LINT_TREE_MAX_DEPTH or budget[0] >= _LINT_TREE_BUDGET:
        return False
    budget[0] += 1
    if isinstance(child, (str, int, float)) and not isinstance(child, bool):
        return _is_meaningful(child)
    if isinstance(child, dict):
        if any(_is_meaningful(child.get(k)) for k in ("label", "name", "title", "text")):
            return True
        if isinstance(child.get("children"), list) and depth < _LINT_TREE_MAX_DEPTH:
            for nested in child["children"]:
                if budget[0] >= _LINT_TREE_BUDGET:
                    return False
                if _lint_tree_ok(nested, depth + 1, budget):
                    return True
    return False


def _lint_timeline_ok(ev: Any) -> bool:
    if isinstance(ev, (str, int, float)) and not isinstance(ev, bool):
        return _is_meaningful(ev)
    if isinstance(ev, dict):
        if any(_is_meaningful(ev.get(k)) for k in ("period", "date", "label", "title", "name", "text")):
            return True
        if isinstance(ev.get("items"), list):
            return any(_is_meaningful(x) for x in ev["items"])
    return False


def _lint_component_ok(comp: Any) -> bool:
    if isinstance(comp, (str, int, float)) and not isinstance(comp, bool):
        return _is_meaningful(comp)
    if isinstance(comp, dict):
        return any(_is_meaningful(comp.get(k)) for k in ("kind", "label", "name", "value"))
    return False


def _has_populated_visual_spec(visual: Any) -> bool:
    if not isinstance(visual, dict):
        return False
    if _is_meaningful(_as_dict(visual.get("mermaidExport")).get("code")):
        return True
    spec = visual.get("visualSpec")
    if not isinstance(spec, dict):
        return False

    def lst(obj: Any, key: str) -> list[Any]:
        return _as_list(_as_dict(obj).get(key))

    if any(_lint_row_ok(r) for r in lst(spec.get("table"), "rows")):
        return True
    cmp_ = spec.get("comparison")
    if any(_lint_cmp_item_ok(i) for i in lst(cmp_, "items")) or any(_lint_row_ok(r) for r in lst(cmp_, "rows")):
        return True
    dg = spec.get("diagram")
    if any(_lint_node_ok(n) for n in lst(dg, "nodes")) or any(_lint_edge_ok(e) for e in lst(dg, "edges")):
        return True
    fc = spec.get("flowchart")
    if (
        any(_lint_node_ok(n) for n in lst(fc, "nodes"))
        or any(_lint_item_ok(s) for s in lst(fc, "steps"))
        or any(_lint_edge_ok(e) for e in lst(fc, "edges"))
    ):
        return True
    if any(_lint_item_ok(s) for s in lst(spec.get("process"), "steps")):
        return True
    if any(_lint_timeline_ok(e) for e in lst(spec.get("timeline"), "events")):
        return True
    budget = [0]
    for child in lst(spec.get("tree"), "children"):
        if budget[0] >= _LINT_TREE_BUDGET:
            break
        if _lint_tree_ok(child, 0, budget):
            return True
    circ = _as_dict(spec.get("circuit"))
    if any(_lint_component_ok(c) for c in _as_list(circ.get("components"))) or (
        _is_meaningful(circ.get("type")) and str(circ.get("type")).strip().lower() != "generic"
    ):
        return True
    return any(_lint_item_ok(i) for i in lst(spec.get("list"), "items"))


def _student_facing_entries(slide: dict[str, Any]) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []

    def push(field: str, val: Any) -> None:
        if isinstance(val, str) and val.strip():
            out.append((field, _nfc(val.strip())))

    push("title", slide.get("title"))
    push("subtitle", slide.get("subtitle"))
    bos = slide.get("bulletsOnSlide")
    for i, b in enumerate(_as_list(bos)):
        push(f"bulletsOnSlide[{i}]", b)
    if isinstance(slide.get("bullets"), list) and slide.get("bullets") is not bos:
        for i, b in enumerate(slide["bullets"]):
            push(f"bullets[{i}]", b)
    push("visual.caption", _as_dict(slide.get("visual")).get("caption"))
    def_box = slide.get("definitionBox")
    if isinstance(def_box, str):
        push("definitionBox", def_box)
    elif isinstance(def_box, dict):
        push("definitionBox.label", def_box.get("label"))
        push("definitionBox.text", def_box.get("text"))
        for i, it in enumerate(_as_list(def_box.get("items"))):
            push(f"definitionBox.items[{i}]", it)
    rem_box = slide.get("rememberBox")
    if isinstance(rem_box, str):
        push("rememberBox", rem_box)
    elif isinstance(rem_box, list):
        for i, it in enumerate(rem_box):
            push(f"rememberBox[{i}]", it)
    elif isinstance(rem_box, dict):
        push("rememberBox.label", rem_box.get("label"))
        push("rememberBox.text", rem_box.get("text"))
        for i, it in enumerate(_as_list(rem_box.get("items"))):
            push(f"rememberBox.items[{i}]", it)
    return out


def _meta_talk_match(text: str) -> str | None:
    for pat in META_TALK_PATTERNS:
        m = pat.search(text)
        if m:
            return m.group(0).strip()
    return None


def _jaccard_tokens(text: Any) -> set[str]:
    return {t for t in re.split(r"[\W_]+", _nfc(text).lower()) if t}


def _jaccard(a: Any, b: Any) -> float:
    na = _nfc(str(a)).strip().lower() if isinstance(a, str) else ""
    nb = _nfc(str(b)).strip().lower() if isinstance(b, str) else ""
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    ta, tb = _jaccard_tokens(a), _jaccard_tokens(b)
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


def _slide_minutes(slide: dict[str, Any]) -> float | None:
    for val in (_as_dict(slide.get("pacing")).get("suggestedMinutes"), slide.get("suggestedMinutes")):
        if isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(val) and val > 0:
            return float(val)
    return None


def _has_definition_box(box: Any) -> bool:
    if isinstance(box, str):
        return _is_meaningful(box)
    if isinstance(box, dict):
        return _is_meaningful(box.get("text")) or any(_is_meaningful(x) for x in _as_list(box.get("items")))
    return False


def _has_remember_box(box: Any) -> bool:
    if isinstance(box, str):
        return _is_meaningful(box)
    if isinstance(box, list):
        return any(_is_meaningful(x) for x in box)
    if isinstance(box, dict):
        return any(_is_meaningful(x) for x in _as_list(box.get("items"))) or _is_meaningful(box.get("text"))
    return False


def _has_box(box: Any) -> bool:
    return _has_remember_box(box)


def _has_mini_check(mc: Any, depth: int = 0) -> bool:
    if mc is None or depth > 4:
        return False
    if isinstance(mc, str):
        return _is_meaningful(mc)
    if isinstance(mc, list):
        return depth < 4 and any(_has_mini_check(x, depth + 1) for x in mc)
    if isinstance(mc, dict):
        if any(
            isinstance(mc.get(k), (str, int, float))
            and not isinstance(mc.get(k), bool)
            and _is_meaningful(mc.get(k))
            for k in ("question", "answer", "prompt", "text")
        ):
            return True
        if depth < 4:
            for arr_key in ("items", "questions"):
                arr = mc.get(arr_key)
                if isinstance(arr, list) and any(_has_mini_check(x, depth + 1) for x in arr):
                    return True
    return False


def _check_json_depth(obj: Any, max_depth: int = 64) -> None:
    """Iteratively enforce a maximum JSON container nesting depth (avoids RecursionError DoS)."""
    if not isinstance(obj, (dict, list)):
        return
    stack: list[tuple[Any, int]] = [(obj, 1)]
    while stack:
        cur, depth = stack.pop()
        if depth > max_depth:
            raise ValueError(f"JSON nesting depth exceeds maximum allowed ({max_depth}).")
        if isinstance(cur, dict):
            for val in cur.values():
                if isinstance(val, (dict, list)):
                    stack.append((val, depth + 1))
        elif isinstance(cur, list):
            for val in cur:
                if isinstance(val, (dict, list)):
                    stack.append((val, depth + 1))


def _visual_percent(slide: dict[str, Any], default_style: dict[str, Any]) -> Any:
    pct = _as_dict(_as_dict(slide.get("visual")).get("layoutIntent")).get("visualPercent")
    if isinstance(pct, (int, float)) and not isinstance(pct, bool) and math.isfinite(pct):
        return pct
    for src in (_as_dict(slide.get("style")), default_style):
        ratio = _as_dict(src.get("layout")).get("visualTextRatio")
        if isinstance(ratio, str):
            m = re.fullmatch(r"(\d{1,3})\s*/\s*(\d{1,3})", ratio.strip()[:16])
            if m and 0 <= int(m.group(1)) <= 100:
                return int(m.group(1))
    return None


def _fmt_num(val: Any) -> str:
    if isinstance(val, float) and val.is_integer():
        return str(int(val))
    return f"{val:g}" if isinstance(val, (int, float)) else str(val)


def lint_deck(
    deck: Any,
    base_dir: Path | None = None,
    strict: bool = False,
    session_minutes: int = DEFAULT_SESSION_MINUTES,
) -> dict[str, Any]:
    """Lint a Stage 4A Universal JSON deck (stdlib only). Mirrors lint-gem-output.mjs rule IDs."""
    _check_json_depth(deck)
    if session_minutes not in SESSION_SLIDE_LIMITS:
        raise ValueError(f'Unsupported sessionMinutes "{session_minutes}" — expected 45 or 90.')
    target_max, hard_cap = SESSION_SLIDE_LIMITS[session_minutes]
    if isinstance(deck, list):
        slides_raw: list[Any] = deck
        deck_obj: dict[str, Any] = {}
        fmt_label = "JSON (Slide array)"
    elif isinstance(deck, dict) and isinstance(deck.get("slides"), list):
        slides_raw = deck["slides"]
        deck_obj = deck
        fmt_label = ""
    else:
        raise ValueError('JSON root must be an object containing a "slides" array (or a slide array).')
    total_declared = deck_obj.get("totalSlides")
    if isinstance(total_declared, bool) or not isinstance(total_declared, (int, float)):
        total_declared = None
    is_full = isinstance(deck_obj.get("deckName"), str) or total_declared is not None
    if not fmt_label:
        fmt_label = "JSON (Full deck)" if is_full else "JSON (Stage 4A batch)"
    default_style = _as_dict(deck_obj.get("defaultStyle"))
    slides = [s if isinstance(s, dict) else {} for s in slides_raw]

    errors: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []

    def add(sev: str, num: Any, rule: str, msg: str) -> None:
        (errors if sev == "error" else warnings).append(
            {"slideNumber": num, "rule": rule, "severity": sev, "message": msg}
        )

    labels = (
        ("slideTypes", "Slide types (§9 canonical)", "PASS"),
        ("visualKinds", "Visual kinds (11 canonical)", "PASS"),
        ("visualSpec", "Structured visualSpec / mermaidExport", "PASS"),
        ("visualRatio", "Academic visual ratio (≥40%)", "N/A"),
        ("checkPrevOrder", "Check-previous order (Essay→MCQ)", "N/A"),
        ("sources", "Sources present (non-title/divider)", "PASS"),
        ("altText", "Visual altText present", "PASS"),
        ("safeMargin", "Safe margin (marginPx = 30)", "PASS"),
        ("bulletCount", "Bullet count (2–5 visual; 3–6 text; 0–6 L1)", "PASS"),
        ("bulletWords", "Bullet length (≤20 words)", "PASS"),
        ("speakerNotes", "Speaker notes (non-empty; ≥60w)", "PASS"),
        ("coveredKUs", "Covered KUs (core content)", "PASS"),
        ("sessionSlideCap", f"Session slide cap (≤{target_max}; cap ≤{hard_cap})", "N/A"),
        ("distinctRenderDescription", "Distinct visual renderDescription", "PASS"),
        ("noSlideMetaTalk", "No meta-talk (slide face + speakerNotes)", "PASS"),
        ("pedagogicalRichness", "Pedagogical richness (callouts/captions/layout)", "N/A"),
        ("layoutArchetype", "Layout archetypes (valid; ≥4 kinds; ≤2 in a row)", "PASS"),
        ("svgSafety", "Inline visual.svg safety", "PASS"),
        ("imageFile", "visual.imageFile safety", "PASS"),
        ("technicalFigure", "Technical figures drawn (svg/imageFile)", "PASS"),
        ("notesPace", "Notes pace (≥40 words/min)", "PASS"),
        ("teachingMoves", "Teaching moves (mid checkpoint; worked example)", "N/A"),
    )
    metrics: dict[str, dict[str, Any]] = {
        k: {"label": lbl, "passed": 0, "total": 0, "status": st} for k, lbl, st in labels
    }

    def bump(key: str, ok: bool, fail_status: str | None = None) -> None:
        m = metrics[key]
        m["total"] += 1
        if ok:
            m["passed"] += 1
        elif fail_status:
            mark(key, fail_status)

    def mark(key: str, status: str) -> None:
        m = metrics[key]
        if status == "FAIL" or (status == "WARN" and m["status"] != "FAIL"):
            m["status"] = status
        elif status == "PASS" and m["status"] == "N/A":
            m["status"] = "PASS"

    if not slides:
        add("error", None, "deck-empty", "Deck contains 0 slides.")
        return _lint_report(fmt_label, deck_obj, slides, session_minutes, metrics, errors, warnings)

    if total_declared is not None and total_declared != len(slides):
        add(
            "error",
            None,
            "total-slides",
            f"Declared totalSlides ({_fmt_num(total_declared)}) does not match actual slide count ({len(slides)}).",
        )

    default_margin = _as_dict(default_style.get("layout")).get("marginPx")
    if default_margin is not None and default_margin != 30:
        add("error", None, "safe-margin", f"defaultStyle.layout.marginPx is {default_margin}px — must be 30px.")
        mark("safeMargin", "FAIL")

    seen: set[int] = set()
    session_slides: dict[str, list[tuple[int, str]]] = {}
    academic = 0
    render_viol: list[tuple[int, str]] = []

    for idx, slide in enumerate(slides):
        sn = slide.get("slideNumber")
        valid_sn = isinstance(sn, int) and not isinstance(sn, bool)
        num = sn if valid_sn else idx + 1
        if not valid_sn or sn < 1:
            add("error", num, "slide-number", f"Missing or invalid slideNumber at index {idx}.")
        elif sn in seen:
            add("error", num, "slide-number", f"Duplicate slideNumber {sn}.")
        else:
            seen.add(sn)

        stype = slide.get("type").strip() if isinstance(slide.get("type"), str) else ""
        tlc = stype.lower()
        metrics["slideTypes"]["total"] += 1
        if stype in CANONICAL_SLIDE_TYPES:
            metrics["slideTypes"]["passed"] += 1
        elif stype in LEGACY_SLIDE_TYPES:
            add(
                "warning",
                num,
                "slide-type-legacy",
                f'Legacy slide type "{stype}" — prefer a canonical §9 type (e.g., concept, workflow, conclusion_guidance).',
            )
            mark("slideTypes", "WARN")
        else:
            add(
                "error",
                num,
                "slide-type",
                f'Invalid slide type "{stype or "(missing)"}" — must be one of the 25 canonical §9 types.',
            )
            mark("slideTypes", "FAIL")

        skey = str(slide.get("session")).strip() if _is_meaningful(slide.get("session")) else "__default__"
        session_slides.setdefault(skey, []).append((num, tlc))

        # G_layout (per-slide validity)
        if "layout" in slide and slide.get("layout") is not None:
            lv = slide.get("layout")
            ok = isinstance(lv, str) and lv.strip() in LAYOUT_ARCHETYPES
            bump("layoutArchetype", ok, "FAIL")
            if not ok:
                add(
                    "error",
                    num,
                    "layout-invalid",
                    f'Invalid layout "{lv}" — must be one of: {", ".join(LAYOUT_ARCHETYPES)}.',
                )

        visual = slide.get("visual")
        if isinstance(visual, dict):
            kind = visual.get("kind").strip() if isinstance(visual.get("kind"), str) else ""
            klc = kind.lower()
            metrics["visualKinds"]["total"] += 1
            if kind in CANONICAL_VISUAL_KINDS:
                metrics["visualKinds"]["passed"] += 1
            else:
                add(
                    "error",
                    num,
                    "visual-kind",
                    f'Invalid visual.kind "{kind or "(missing)"}" — must be one of the 11 canonical kinds.',
                )
                mark("visualKinds", "FAIL")
            if klc in ACADEMIC_VISUAL_KINDS:
                academic += 1
            if klc in STRUCTURED_VISUAL_KINDS:
                ok = _has_populated_visual_spec(visual) or _has_author_figure(visual)
                bump("visualSpec", ok, "WARN")
                if not ok:
                    add(
                        "warning",
                        num,
                        "visual-spec",
                        f'Structured visual ("{kind}") is missing populated visualSpec data and mermaidExport.code.',
                    )
            ok = _is_meaningful(visual.get("altText"))
            bump("altText", ok, "FAIL")
            if not ok:
                add(
                    "error",
                    num,
                    "visual-alt-text",
                    "Missing or empty visual.altText (required whenever visual is present).",
                )

            # G14 (Jaccard ≥ 0.6 near-copy)
            if klc not in NON_VISUAL_KINDS:
                rd, ds, al = visual.get("renderDescription"), visual.get("description"), visual.get("altText")
                rd_s = rd.strip() if isinstance(rd, str) else ""
                ds_s = ds.strip() if isinstance(ds, str) else ""
                al_s = al.strip() if isinstance(al, str) else ""
                tail = " — write concrete visual layout/node/axis instructions instead of copy-pasting prose."
                if rd_s:
                    metrics["distinctRenderDescription"]["total"] += 1
                    hits: list[str] = []
                    for fname, other in (("visual.description", ds_s), ("visual.altText", al_s)):
                        jac = _jaccard(rd_s, other) if other else 0.0
                        if jac >= 0.6:
                            hits.append(f"{fname} (Jaccard {jac:.2f} ≥ 0.6)")
                    if hits:
                        render_viol.append((num, f"visual.renderDescription is a near-copy of {' and '.join(hits)}{tail}"))
                    else:
                        metrics["distinctRenderDescription"]["passed"] += 1
                elif ds_s and al_s:
                    metrics["distinctRenderDescription"]["total"] += 1
                    jac = _jaccard(ds_s, al_s)
                    if jac >= 0.6:
                        render_viol.append(
                            (
                                num,
                                f"visual.description is a near-copy of visual.altText (Jaccard {jac:.2f} ≥ 0.6) "
                                "and visual.renderDescription is omitted — write distinct description, altText, "
                                "and renderDescription.",
                            )
                        )
                    else:
                        metrics["distinctRenderDescription"]["passed"] += 1

            # G_svg
            if "svg" in visual and visual.get("svg") is not None:
                svg_raw = visual.get("svg")
                s_err, s_warn = _svg_check(svg_raw)
                bump("svgSafety", not s_err and not s_warn, "FAIL" if s_err else "WARN")
                for msg in s_err:
                    add("error", num, "svg-unsafe", msg)
                for msg in s_warn:
                    add("warning", num, "svg-text-size", msg)

            # G_imageFile
            if "imageFile" in visual and visual.get("imageFile") is not None:
                img_raw = visual.get("imageFile")
                _p, i_err, i_warn = _check_image_file(img_raw, base_dir)
                bump("imageFile", not i_err and not i_warn, "FAIL" if i_err else "WARN")
                for msg in i_err:
                    add("error", num, "image-file-unsafe", msg)
                for msg in i_warn:
                    add("warning", num, "image-file-missing", msg)

            # G_techfig
            if klc not in _TECHFIG_EXEMPT_KINDS:
                hay = _nfc(
                    " ".join(
                        str(visual.get(k)) for k in ("kind", "title", "description", "renderDescription")
                        if isinstance(visual.get(k), str)
                    )
                )
                if _TECHFIG_RE.search(hay) or _TECHFIG_CS_RE.search(hay):
                    ok = _has_author_figure(visual)
                    bump("technicalFigure", ok, "WARN")
                    if not ok:
                        add(
                            "warning",
                            num,
                            "technical-figure",
                            "Technical figure without visual.svg/imageFile — author visual.svg or imageFile; "
                            "generic visualSpec misdraws technical figures.",
                        )

        if tlc not in SOURCES_EXEMPT_TYPES:
            srcs = [x for x in _as_list(slide.get("sources")) if _is_meaningful(x)]
            bump("sources", bool(srcs), "FAIL")
            if not srcs:
                add(
                    "error",
                    num,
                    "sources",
                    "Missing or empty sources (required on all slides except title and session_divider).",
                )

        slide_margin = _as_dict(_as_dict(slide.get("style")).get("layout")).get("marginPx")
        margin = slide_margin if slide_margin is not None else default_margin
        if margin is not None:
            bump("safeMargin", margin == 30, "FAIL")
            if margin != 30 and slide_margin is not None:
                add("error", num, "safe-margin", f"style.layout.marginPx is {slide_margin}px — must be 30px.")

        bullets = [b for b in _as_list(slide.get("bulletsOnSlide")) if isinstance(b, str) and b.strip()]
        vkind_lc = (
            visual.get("kind").strip().lower()
            if isinstance(visual, dict) and isinstance(visual.get("kind"), str)
            else ""
        )
        is_l1 = tlc in LEVEL1_SLIDE_TYPES
        heavy = not is_l1 and (tlc in VISUAL_HEAVY_SLIDE_TYPES or vkind_lc in ACADEMIC_VISUAL_KINDS)
        nb = len(bullets)
        metrics["bulletCount"]["total"] += 1
        if nb > 10:
            add("error", num, "bullet-count", f"Slide has {nb} bullets (>10 max allowed).")
            mark("bulletCount", "FAIL")
        elif heavy:
            if nb < 2:
                add("warning", num, "bullet-count", f'Visual-heavy slide ("{stype}") has only {nb} bullet(s) (target 2–5).')
                mark("bulletCount", "WARN")
            elif nb > 5:
                add(
                    "warning",
                    num,
                    "bullet-count",
                    f'Visual-heavy slide ("{stype}") has {nb} bullets (target 2–5; trim to keep visual dominant).',
                )
                mark("bulletCount", "WARN")
            else:
                metrics["bulletCount"]["passed"] += 1
        elif is_l1:
            if nb > 6:
                add(
                    "warning",
                    num,
                    "bullet-count",
                    f'Level 1 slide ("{stype}") has {nb} bullets (target 0–6; >6 should be trimmed or split).',
                )
                mark("bulletCount", "WARN")
            else:
                metrics["bulletCount"]["passed"] += 1
        elif nb > 6:
            add(
                "warning",
                num,
                "bullet-count",
                f'Content/closing slide ("{stype}") has {nb} bullets (target 3–6; >6 should be trimmed or split).',
            )
            mark("bulletCount", "WARN")
        elif nb < 3:
            add(
                "warning",
                num,
                "bullet-count",
                f'Content/closing slide ("{stype}") has only {nb} bullet(s) (target 3–6; 2–5 visual-heavy; 0–6 Level 1).',
            )
            mark("bulletCount", "WARN")
        else:
            metrics["bulletCount"]["passed"] += 1
        for b_idx, b in enumerate(bullets):
            wc = _count_words(b)
            bump("bulletWords", wc <= 20, "WARN")
            if wc > 20:
                add("warning", num, "bullet-length", f"Bullet #{b_idx + 1} has {wc} words (target 10–16, warn >20).")

        notes = slide.get("speakerNotes").strip() if isinstance(slide.get("speakerNotes"), str) else ""
        n_words = _count_words(notes)
        metrics["speakerNotes"]["total"] += 1
        if not _is_meaningful(notes) or n_words == 0:
            add("error", num, "speaker-notes", "Missing or empty speakerNotes (target 80–120 words).")
            mark("speakerNotes", "FAIL")
        elif n_words < 60:
            add(
                "warning",
                num,
                "speaker-notes",
                f"speakerNotes is too short ({n_words} words; target 80–120, warn <60).",
            )
            mark("speakerNotes", "WARN")
        else:
            metrics["speakerNotes"]["passed"] += 1

        # G_notes_pace
        minutes = _slide_minutes(slide)
        if minutes and n_words > 0:
            rate = n_words / minutes
            bump("notesPace", rate >= 40, "WARN")
            if rate < 40:
                add(
                    "warning",
                    num,
                    "notes-pace",
                    f"speakerNotes pace {n_words} words / {_fmt_num(minutes)} min = {rate:.1f} w/min < 40 — "
                    "write ~60–80 spoken words per minute.",
                )

        if tlc in CORE_CONTENT_SLIDE_TYPES:
            kus = [k for k in _as_list(slide.get("coveredKUs")) if _is_meaningful(k)]
            bump("coveredKUs", bool(kus), "WARN")
            if not kus:
                add("warning", num, "covered-kus", f'Core content slide ("{stype}") is missing coveredKUs.')

        # G15 meta-talk (slide face + speakerNotes)
        face_hits: list[tuple[str, str, str]] = []
        for field, text in _student_facing_entries(slide):
            hit = _meta_talk_match(text)
            if hit:
                face_hits.append((field, text, hit))
        notes_hit = _meta_talk_match(_nfc(notes)) if notes else None
        bump("noSlideMetaTalk", not face_hits and not notes_hit, "FAIL")
        for field, text, hit in face_hits:
            preview = text if len(text) <= 90 else text[:87] + "..."
            add(
                "error",
                num,
                "slide-meta-talk",
                f'Student-facing field {field} contains AI/pipeline meta-talk ("{hit}"): "{preview}" — '
                "move source/syllabus disclaimers to speakerNotes.",
            )
        if notes_hit:
            add(
                "error",
                num,
                "notes-meta-talk",
                f'speakerNotes contains source/pipeline meta-talk ("{notes_hit}") — speak directly to learners; '
                "move caveats to notesElaboration.",
            )

    if render_viol:
        escalate = strict or len(render_viol) >= 2
        for num, msg in render_viol:
            add("error" if escalate else "warning", num, "distinct-render-description", msg)
        mark("distinctRenderDescription", "FAIL" if escalate else "WARN")

    if is_full and seen:
        missing: list[str] = []
        expected = 1
        for sn in sorted(seen):
            while expected < sn and len(missing) < 10:
                missing.append(str(expected))
                expected += 1
            if expected < sn:
                missing.append(f"...{sn - 1}")
                expected = sn
            if sn == expected:
                expected += 1
        while expected <= len(slides) and len(missing) < 10:
            missing.append(str(expected))
            expected += 1
        if missing:
            add(
                "error",
                None,
                "slide-number-gap",
                f"Full deck has non-contiguous slideNumber sequence (missing: {', '.join(missing)}).",
            )
        else:
            for i, s in enumerate(slides):
                sn = s.get("slideNumber")
                if isinstance(sn, int) and not isinstance(sn, bool) and sn != i + 1:
                    add(
                        "error",
                        sn,
                        "slide-number-gap",
                        f"Full deck slideNumber out of sequence at position {i + 1} (expected {i + 1}, got {sn}).",
                    )
                    break

    for sname, items in session_slides.items():
        types = [t for _, t in items]
        if "check_previous_essay" in types and "check_previous_mcq" in types:
            metrics["checkPrevOrder"]["total"] += 1
            first_mcq = types.index("check_previous_mcq")
            last_essay = len(types) - 1 - types[::-1].index("check_previous_essay")
            if last_essay > first_mcq:
                lbl = "default session" if sname == "__default__" else f'"{sname}"'
                e_num, m_num = items[last_essay][0], items[first_mcq][0]
                add(
                    "error",
                    e_num,
                    "check-previous-order",
                    f"check_previous_essay (Slide {e_num}) appears after check_previous_mcq (Slide {m_num}) in "
                    f"{lbl} — all Essay slides must precede MCQ.",
                )
                mark("checkPrevOrder", "FAIL")
            else:
                metrics["checkPrevOrder"]["passed"] += 1
                mark("checkPrevOrder", "PASS")

    if len(slides) >= 5:
        metrics["visualRatio"].update(passed=academic, total=len(slides))
        ratio = academic / len(slides)
        if ratio >= 0.4:
            metrics["visualRatio"]["status"] = "PASS"
        else:
            add(
                "error",
                None,
                "visual-ratio",
                f"Academic visual ratio is {academic}/{len(slides)} ({ratio * 100:.1f}%) — minimum required is "
                "40% for decks ≥5 slides.",
            )
            metrics["visualRatio"]["status"] = "FAIL"

    for sname, items in session_slides.items():
        count = len(items)
        is_default = sname == "__default__"
        if is_default and count <= hard_cap:
            continue
        metrics["sessionSlideCap"]["total"] += 1
        lbl = "Unlabeled deck (default session)" if is_default else f'Session "{sname}"'
        if count > hard_cap:
            add(
                "error",
                None,
                "session-slide-cap",
                f"{lbl} has {count} slides — exceeds hard cap of {hard_cap} for a {session_minutes}-min session "
                f"(target ≤{target_max}).",
            )
            mark("sessionSlideCap", "FAIL")
        elif count > target_max:
            add(
                "warning",
                None,
                "session-slide-cap",
                f"{lbl} has {count} slides — exceeds target ≤{target_max} for a {session_minutes}-min session "
                f"(hard cap ≤{hard_cap}).",
            )
            mark("sessionSlideCap", "WARN")
        else:
            metrics["sessionSlideCap"]["passed"] += 1
            mark("sessionSlideCap", "PASS")

    def escalating(key: str, rule: str, msg: str, num: Any = None) -> None:
        if strict:
            add("error", num, rule, msg)
            mark(key, "FAIL")
        else:
            add("warning", num, rule, msg)
            mark(key, "WARN")

    def tlc_of(s: dict[str, Any]) -> str:
        return s.get("type").strip().lower() if isinstance(s.get("type"), str) else ""

    if len(slides) >= 6:
        core_closing = [s for s in slides if tlc_of(s) in CORE_CONTENT_SLIDE_TYPES or tlc_of(s) in CLOSING_SLIDE_TYPES]
        if is_full or len(core_closing) >= 4:
            metrics["pedagogicalRichness"]["total"] += 1
            callouts = sum(
                1
                for s in slides
                if _has_definition_box(s.get("definitionBox")) or _has_remember_box(s.get("rememberBox"))
            )
            required = max(2, math.ceil(len(core_closing) * 0.25))
            if callouts >= required:
                metrics["pedagogicalRichness"]["passed"] += 1
                mark("pedagogicalRichness", "PASS")
            else:
                escalating(
                    "pedagogicalRichness",
                    "pedagogical-callouts",
                    f"Deck has only {callouts}/{len(slides)} slide(s) with definitionBox or rememberBox across "
                    f"{len(core_closing)} core/closing slide(s) — require at least {required} callout box(es) "
                    "(max(2, ceil(25% of core/closing))).",
                )
        with_vis = [
            s
            for s in slides
            if isinstance(s.get("visual"), dict)
            and (str(s["visual"].get("kind")).strip().lower() if isinstance(s["visual"].get("kind"), str) else "")
            not in NON_VISUAL_KINDS
        ]
        legacy_v4 = (
            not deck_obj.get("defaultStyle")
            and bool(with_vis)
            and all(
                isinstance(_as_dict(s["visual"].get("visualSpec")).get("_purpose"), str)
                and re.search(r"documentation[- ]only", s["visual"]["visualSpec"]["_purpose"], re.IGNORECASE)
                for s in with_vis
            )
        )
        if with_vis and not legacy_v4:
            metrics["pedagogicalRichness"]["total"] += 1
            captioned = sum(1 for s in with_vis if _is_meaningful(s["visual"].get("caption")))
            cratio = captioned / len(with_vis)
            if cratio >= 0.5:
                metrics["pedagogicalRichness"]["passed"] += 1
                mark("pedagogicalRichness", "PASS")
            else:
                escalating(
                    "pedagogicalRichness",
                    "visual-captions",
                    f"Only {captioned}/{len(with_vis)} ({cratio * 100:.1f}%) slides with visuals have a non-empty "
                    "visual.caption — minimum required is 50% on decks ≥6 slides.",
                )
        if is_full and len(slides) >= 8:
            content = [s for s in slides if tlc_of(s) not in STRUCTURAL_SLIDE_TYPES]
            if len(content) >= 4:
                pairs: dict[str, int] = {}
                for s in content:
                    vp = _visual_percent(s, default_style)
                    bc = sum(1 for b in _as_list(s.get("bulletsOnSlide")) if isinstance(b, str) and b.strip())
                    key = f"{'default' if vp is None else _fmt_num(vp)}|{bc}"
                    pairs[key] = pairs.get(key, 0) + 1
                metrics["pedagogicalRichness"]["total"] += 1
                max_key, max_cnt = max(pairs.items(), key=lambda kv: kv[1])
                mono = max_cnt / len(content)
                if mono >= 0.8:
                    vp_s, b_s = max_key.split("|")
                    escalating(
                        "pedagogicalRichness",
                        "layout-monotony",
                        f"{max_cnt}/{len(content)} ({mono * 100:.1f}%) content slides repeat the identical layout "
                        f"(visualPercent={vp_s}, bullets={b_s}) — vary bullet counts and visual proportions across "
                        "slide types (<80% identical).",
                    )
                else:
                    metrics["pedagogicalRichness"]["passed"] += 1
                    mark("pedagogicalRichness", "PASS")

    # G_layout deck-level variety / consecutive runs
    content_slides = [s for s in slides if tlc_of(s) not in STRUCTURAL_SLIDE_TYPES]
    valid_declared = [s for s in content_slides if _declared_layout(s)]
    if content_slides and len(valid_declared) * 2 >= len(content_slides):
        all_layouts = [_declared_layout(s) for s in slides]
        distinct = sorted({lv for lv in all_layouts if lv})
        if len(slides) >= 6 and len(distinct) < 4:
            escalating(
                "layoutArchetype",
                "layout-variety",
                f"Deck uses only {len(distinct)} distinct layout archetype(s) ({', '.join(distinct)}) — use at least 4.",
            )
        run_start = 0
        for i in range(1, len(slides) + 1):
            if i < len(slides) and all_layouts[i] and all_layouts[i] == all_layouts[run_start]:
                continue
            run_len = i - run_start
            lv = all_layouts[run_start]
            if lv and run_len > 2:

                def sn_of(j: int) -> int:
                    v = slides[j].get("slideNumber")
                    return v if isinstance(v, int) and not isinstance(v, bool) else j + 1

                first, last = sn_of(run_start), sn_of(i - 1)
                escalating(
                    "layoutArchetype",
                    "layout-consecutive",
                    f'Layout "{lv}" repeats on {run_len} consecutive slides ({first:02d}–{last:02d}) — max 2 in a row.',
                    first,
                )
            run_start = i

    # G_teaching (warn only)
    mins = [_slide_minutes(s) for s in slides]
    deck_minutes = sum(m for m in mins if m) if any(mins) else float(session_minutes)
    if is_full and deck_minutes >= 30:
        metrics["teachingMoves"]["status"] = "PASS"

        def is_checkpoint(s: dict[str, Any]) -> bool:
            title = _nfc(s.get("title")) if isinstance(s.get("title"), str) else ""
            return (
                tlc_of(s) in ("quiz", "exercise")
                or _has_mini_check(s.get("miniCheck"))
                or bool(_CHECKPOINT_TITLE_RE.search(title))
            )

        n = len(slides)
        if all(mins):
            total_t = sum(m for m in mins if m)
            mid: list[int] = []
            t0 = 0.0
            for i, m in enumerate(mins):
                t1 = t0 + float(m or 0)
                if t0 < 2 * total_t / 3 and t1 > total_t / 3:
                    mid.append(i)
                t0 = t1
        else:
            mid = list(range(n // 3, math.ceil(2 * n / 3)))
        has_cp = any(is_checkpoint(slides[i]) for i in mid)
        bump("teachingMoves", has_cp)
        if not has_cp:
            add(
                "warning",
                None,
                "teaching-checkpoint",
                f"No checkpoint (quiz/exercise/miniCheck) in the middle third of a {_fmt_num(deck_minutes)}-min deck "
                "— add a checkpoint question around minute 18–28.",
            )
            mark("teachingMoves", "WARN")
        has_we = any(
            _WORKED_EXAMPLE_RE.search(_nfc(s.get("title")) if isinstance(s.get("title"), str) else "")
            or _WORKED_EXAMPLE_RE.search(tlc_of(s))
            for s in slides
        )
        bump("teachingMoves", has_we)
        if not has_we:
            add(
                "warning",
                None,
                "teaching-worked-example",
                "No worked-example slide (title/type matching ví dụ | bài tập mẫu | worked | example | minh họa "
                "tính) — add at least one worked example per core cluster.",
            )
            mark("teachingMoves", "WARN")

    for key in (
        "visualKinds",
        "visualSpec",
        "altText",
        "safeMargin",
        "bulletWords",
        "coveredKUs",
        "sources",
        "distinctRenderDescription",
        "layoutArchetype",
        "svgSafety",
        "imageFile",
        "technicalFigure",
        "notesPace",
    ):
        if metrics[key]["total"] == 0 and metrics[key]["status"] == "PASS":
            metrics[key]["status"] = "N/A"

    return _lint_report(fmt_label, deck_obj, slides, session_minutes, metrics, errors, warnings)


def _lint_report(
    fmt_label: str,
    deck_obj: dict[str, Any],
    slides: list[Any],
    session_minutes: int,
    metrics: dict[str, dict[str, Any]],
    errors: list[dict[str, Any]],
    warnings: list[dict[str, Any]],
) -> dict[str, Any]:
    for m in metrics.values():
        m["percent"] = round(m["passed"] / m["total"] * 100, 1) if m["total"] else None
    return {
        "version": LINTER_VERSION,
        "format": fmt_label,
        "deckName": deck_obj.get("deckName") if isinstance(deck_obj.get("deckName"), str) else None,
        "slideCount": len(slides),
        "sessionMinutes": session_minutes,
        "errorCount": len(errors),
        "warningCount": len(warnings),
        "metrics": metrics,
        "errors": errors,
        "warnings": warnings,
    }


def lint_passed(report: dict[str, Any], strict: bool) -> bool:
    return report["errorCount"] == 0 and (not strict or report["warningCount"] == 0)


def format_lint_report(file_label: str, report: dict[str, Any], strict: bool) -> str:
    """Render the same gate table / message layout as lint-gem-output.mjs formatTextReport."""
    out = [
        f"GEM Output Linter {report['version']}",
        f"File:   {file_label}",
        f"Format: {report['format']} | Slides: {report['slideCount']} | Session: {report['sessionMinutes']}m | "
        f"Mode: {'strict' if strict else 'default'}",
        "",
    ]
    cm, cs, cp, ct = 49, 12, 8, 8
    out.append(f"{'Metric'.ljust(cm)}| {'Pass/Total'.ljust(cs)}| {'Rate'.ljust(cp)}| {'Status'.ljust(ct)}")
    out.append(f"{'-' * cm}+-{'-' * cs}+-{'-' * cp}+-{'-' * ct}")
    for m in report["metrics"].values():
        score = f"{m['passed']}/{m['total']}" if m["total"] else "—"
        pct = f"{m['percent']:.1f}%" if m["percent"] is not None else "N/A"
        out.append(f"{m['label'].ljust(cm)}| {score.ljust(cs)}| {pct.ljust(cp)}| {m['status'].ljust(ct)}")
    out.append("")
    for title, items, tag in (("Errors", report["errors"], "[ERROR]"), ("Warnings", report["warnings"], "[WARN ]")):
        if items:
            out.append(f"{title} ({len(items)}):")
            for it in items:
                sn = it["slideNumber"]
                loc = f"Slide {str(sn).zfill(2)}" if sn is not None else "Deck"
                out.append(f"  {tag} [{loc}] ({it['rule']}) {it['message']}")
            out.append("")
    ec, wc = report["errorCount"], report["warningCount"]
    if lint_passed(report, strict):
        verdict = f"PASS ({ec} errors, {wc} warnings)"
    else:
        extra = ", failed under --strict" if strict and ec == 0 else ""
        verdict = f"FAIL ({ec} errors, {wc} warnings{extra})"
    out.append(f"{ec} errors, {wc} warnings")
    out.append(f"Result: {verdict}")
    return "\n".join(out)


def _strip_json_fence(raw: str) -> str:
    text = raw.lstrip("\ufeff").replace("\r\n", "\n").strip()
    if not text.startswith("```"):
        return text
    first_nl = text.find("\n")
    last_nl = text.rfind("\n")
    if first_nl < 0 or last_nl <= first_nl:
        return text
    if text[3:first_nl].strip().lower() not in ("", "json") or text[last_nl + 1 :].strip() != "```":
        return text
    return text[first_nl + 1 : last_nl].strip()


def run_lint_cli(path: Path, strict: bool, session_minutes: int, as_json: bool = False) -> int:
    try:
        deck = json.loads(_strip_json_fence(path.read_text(encoding="utf-8")))
        _check_json_depth(deck)
        report = lint_deck(deck, base_dir=path.resolve().parent, strict=strict, session_minutes=session_minutes)
    except (OSError, ValueError, RecursionError) as exc:
        print(f"Lint failed: {exc}", file=sys.stderr)
        return 2
    if as_json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(format_lint_report(str(path), report, strict))
    return 0 if lint_passed(report, strict) else 1


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description="Build 16:9 PPTX, Reveal.js interactive HTML (interactive-slides), or zero-CDN HTML from Universal Slide JSON."
    )
    ap.add_argument("input", type=Path, help="Stage 4A Universal JSON deck")
    ap.add_argument("-o", "--output", type=Path, default=None, help="Output .pptx path")
    ap.add_argument("--html", type=Path, default=None, help="Optional offline .html path")
    ap.add_argument(
        "--interactive-slides",
        type=Path,
        default=None,
        help="Export 4-marker content.md for xuan2261/interactive-slides (build_web.py / merge.html)",
    )
    ap.add_argument(
        "--html-engine",
        type=str,
        default="auto",
        choices=["auto", "interactive-slides", "builtin"],
        help="HTML engine: auto (prefer xuan2261/interactive-slides, fallback builtin), interactive-slides, or builtin",
    )
    ap.add_argument(
        "--interactive-slides-dir",
        type=Path,
        default=None,
        help="Explicit path to cloned xuan2261/interactive-slides directory",
    )
    ap.add_argument(
        "--profile",
        type=str,
        default="auto",
        choices=["auto", "general", "hvhq"],
        help="interactive-slides profile (auto, general, hvhq)",
    )
    ap.add_argument("--lang", type=str, default="vi", help="BCP-47 language code for interactive-slides (default: vi)")
    ap.add_argument(
        "--theme",
        type=str,
        default=None,
        choices=sorted(THEMES.keys()),
        help="Optional theme override",
    )
    ap.add_argument(
        "--lint-only",
        action="store_true",
        help="Run the stdlib quality-gate linter only (no python-pptx needed); exit 1 on FAIL",
    )
    ap.add_argument("--strict", action="store_true", help="With --lint-only or interactive-slides: warnings/strict validation also fail")
    ap.add_argument(
        "--session-minutes", type=int, default=DEFAULT_SESSION_MINUTES, choices=sorted(SESSION_SLIDE_LIMITS)
    )
    ap.add_argument("--json", action="store_true", help="With --lint-only: print the JSON report")
    args = ap.parse_args(argv)
    if args.lint_only:
        return run_lint_cli(args.input, args.strict, args.session_minutes, args.json)
    try:
        raw_deck = json.loads(_strip_json_fence(args.input.read_text(encoding="utf-8")))
        _check_json_depth(raw_deck)
    except (OSError, ValueError, RecursionError) as exc:
        print(f"Build failed: {exc}", file=sys.stderr)
        return 2
    deck = _normalize_deck(raw_deck)
    base_dir = args.input.resolve().parent

    try:
        if args.output is not None or (args.html is None and args.interactive_slides is None):
            build_pptx(deck, args.output or args.input.with_suffix(".pptx"), cli_theme=args.theme, base_dir=base_dir)

        exported_path: Path | None = None
        exported_info: dict[str, Any] | None = None
        if args.interactive_slides is not None:
            exported_path, exported_info = export_interactive_slides_content(
                deck,
                args.interactive_slides,
                profile=args.profile,
                lang=args.lang,
                base_dir=base_dir,
            )

        if args.html is not None:
            if args.html_engine == "builtin":
                build_html(deck, args.html, cli_theme=args.theme, base_dir=base_dir)
            else:
                engine_dir = _discover_interactive_slides(args.interactive_slides_dir)
                if engine_dir is None:
                    if args.html_engine == "interactive-slides":
                        raise FileNotFoundError(
                            "xuan2261/interactive-slides not found. Clone it and pass --interactive-slides-dir "
                            "(or set INTERACTIVE_SLIDES_DIR), export content.md via --interactive-slides, "
                            "or pass --html-engine builtin."
                        )
                    build_html(deck, args.html, cli_theme=args.theme, base_dir=base_dir)
                else:
                    if exported_path is not None and exported_info is not None:
                        build_interactive_slides_html(
                            exported_path,
                            args.html,
                            engine_dir,
                            profile=exported_info["profile"],
                            lang=exported_info["lang"],
                            strict=args.strict,
                        )
                    else:
                        with tempfile.TemporaryDirectory(prefix="lsa-is-") as tmp_dir:
                            tmp_content = Path(tmp_dir) / "content.md"
                            _, info = export_interactive_slides_content(
                                deck,
                                tmp_content,
                                profile=args.profile,
                                lang=args.lang,
                                base_dir=base_dir,
                            )
                            build_interactive_slides_html(
                                tmp_content,
                                args.html,
                                engine_dir,
                                profile=info["profile"],
                                lang=info["lang"],
                                strict=args.strict,
                            )
    except (OSError, ValueError, FileNotFoundError, subprocess.CalledProcessError) as exc:
        detail = ""
        if isinstance(exc, subprocess.CalledProcessError):
            stderr_txt = (exc.stderr or "").strip()
            stdout_txt = (exc.stdout or "").strip()
            detail = f": {stderr_txt or stdout_txt or exc}"
        print(f"Build failed{detail or f': {exc}'}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


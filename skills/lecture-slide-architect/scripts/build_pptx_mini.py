#!/usr/bin/env python3
"""Zero-internet PPTX & offline HTML builder for Lecture Slide Architect v6.1.0.

CLI: python3 build_pptx_mini.py <deck.json> [-o output.pptx] [--html output.html] [--theme education]
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import html
import io
import json
import math
import re
import struct
import textwrap
from pathlib import Path
from typing import Any

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.xmlchemy import OxmlElement
from pptx.util import Inches, Pt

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
        m = re.match(r"^\s*(\d+(?:\.\d+)?)\s*(?:pt)?\s*$", val, re.IGNORECASE)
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


def _has_renderable_visual(vis: Any) -> bool:
    if not isinstance(vis, dict):
        return False
    kind = _clean_text(vis.get("kind") or "text").strip().lower()
    return bool(kind) and kind != "text"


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


def _resolve_archetype(slide: dict[str, Any], has_vis: bool) -> str:
    """Select one of the 6 canonical slide layout archetypes matching src/slides/layouts.ts."""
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
            collapsed = " ".join(raw_ans.split())
            parts = [p.strip() for p in _MULTI_ANS_SPLIT_RE.split(collapsed) if p.strip()]
            items = parts if len(parts) > 1 else [raw_ans]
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

    boxes: dict[str, tuple[float, float, float, float]] = {}

    if direction == "LR":
        pad_x = width * 0.045
        pad_top = height * 0.08
        fb_band = height * (0.28 if has_fb else 0.0)
        pad_bot = height * 0.07 + fb_band
        usable_w = max(width - 2 * pad_x, width * 0.5)
        usable_h = max(height - pad_top - pad_bot, height * 0.42)

        gap_cap = width * (0.055 if num_layers >= 4 else 0.085)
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
            aspect_cap = max(height * 0.18, bw * 0.72)
            max_bh = min(usable_h * (0.36 if k == 1 else 0.34), aspect_cap)
            bh = min(raw_bh, max_bh)
            col_h = bh * k + row_gap * max(k - 1, 0)
            start_y = pad_top + (usable_h - col_h) / 2.0
            cx = start_x + l_idx * (bw + col_gap) + bw / 2.0
            for r_idx, (nid, _) in enumerate(col_items):
                cy = start_y + r_idx * (bh + row_gap) + bh / 2.0
                boxes[nid] = (cx, cy, bw, bh)

        max_bottom = max((cy + bh / 2.0 for _, cy, _, bh in boxes.values()), default=height * 0.65)
        fb_track = min(height - height * 0.08, max_bottom + height * 0.14)
    else:
        pad_x = width * 0.055
        fb_band = width * (0.20 if has_fb else 0.0)
        pad_top = height * 0.05
        pad_bot = height * 0.05
        usable_w = max(width - 2 * pad_x - fb_band, width * 0.55)
        usable_h = max(height - pad_top - pad_bot, height * 0.6)

        row_gap = (
            min(height * 0.085, usable_h * 0.32 / max(num_layers - 1, 1))
            if num_layers > 1
            else 0.0
        )
        bh = (usable_h - row_gap * max(num_layers - 1, 0)) / num_layers
        bh = min(bh, height * 0.22)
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
            max_bw = usable_w * (0.72 if k == 1 else 0.47)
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

        max_right = max((cx + bw / 2.0 for cx, _, bw, _ in boxes.values()), default=width * 0.78)
        fb_track = min(width - width * 0.06, max_right + width * 0.09)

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
    pad_x = width * 0.03
    pad_y = height * 0.06
    usable_w = max(width - 2 * pad_x, width * 0.6)
    usable_h = max(height - 2 * pad_y, height * 0.6)

    level_gap = (
        min(height * 0.11, usable_h * 0.36 / max(num_levels - 1, 1))
        if num_levels > 1
        else 0.0
    )
    bh = min(height * 0.17, (usable_h - level_gap * max(num_levels - 1, 0)) / num_levels)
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
            bw = max(span - gap_x, span * 0.72)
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
            ideal_bw = min(usable_w * (0.34 if depth == 0 else 0.28), max(span * 0.52, usable_w * 0.15))
            bw = min(span - gap_x, ideal_bw)
            bw = max(bw, min(span * 0.85, usable_w * 0.14))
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


def _svg_pill_label(
    cx: float,
    cy: float,
    label: str,
    bg: str,
    border: str,
    text_color: str,
    font_size: float = 12.0,
) -> str:
    clean = _clean_text(label).strip()
    if not clean:
        return ""
    pw = max(54.0, len(clean) * (font_size * 0.58) + 18.0)
    ph = font_size + 10.0
    return (
        f"<g class='svg-pill'>"
        f"<rect x='{(cx - pw / 2.0):.1f}' y='{(cy - ph / 2.0):.1f}' "
        f"width='{pw:.1f}' height='{ph:.1f}' rx='{ph / 2.0:.1f}' "
        f"fill='{bg}' stroke='{border}' stroke-width='1.5'/>"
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
) -> str:
    nodes, edges, shapes, direction = _extract_graph_meta(visual, kind)
    w, h = 720.0, 420.0
    layout = _layout_layered_graph(nodes, edges, direction, w, h)
    boxes: dict[str, tuple[float, float, float, float]] = layout["boxes"]
    fwd_edges: list[tuple[str, str, str]] = layout["fwd_edges"]
    fb_edges: list[tuple[str, str, str]] = layout["fb_edges"]
    fb_track: float = layout["fb_track"]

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
                    f"stroke='{arrow_col}' stroke-width='2.2' marker-end='url(#{mf})'/>"
                )
                mx, my = (x1 + x2) / 2.0, y1 - 14.0
            else:
                cx_mid = (x1 + x2) / 2.0
                parts.append(
                    f"<path d='M {x1:.1f} {y1:.1f} C {cx_mid:.1f} {y1:.1f}, {cx_mid:.1f} {y2:.1f}, {x2:.1f} {y2:.1f}' "
                    f"fill='none' stroke='{arrow_col}' stroke-width='2.2' marker-end='url(#{mf})'/>"
                )
                mx, my = cx_mid, (y1 + y2) / 2.0
        else:
            x1, y1 = sx, sy + sh / 2.0
            x2, y2 = dx, dy - dh / 2.0 - 4.0
            if abs(x1 - x2) < 4.0:
                parts.append(
                    f"<line x1='{x1:.1f}' y1='{y1:.1f}' x2='{x2:.1f}' y2='{y2:.1f}' "
                    f"stroke='{arrow_col}' stroke-width='2.2' marker-end='url(#{mf})'/>"
                )
                mx, my = x1 + 48.0, (y1 + y2) / 2.0
            else:
                cy_mid = (y1 + y2) / 2.0
                parts.append(
                    f"<path d='M {x1:.1f} {y1:.1f} C {x1:.1f} {cy_mid:.1f}, {x2:.1f} {cy_mid:.1f}, {x2:.1f} {y2:.1f}' "
                    f"fill='none' stroke='{arrow_col}' stroke-width='2.2' marker-end='url(#{mf})'/>"
                )
                mx, my = (x1 + x2) / 2.0, cy_mid
        if elbl:
            parts.append(_svg_pill_label(mx, my, elbl, pill_bg, arrow_col, pal["text"], 11.5))

    # Feedback backward arcs (non-colliding curved Bezier in Feedback Teal #0F766E)
    for fb_i, (src, dst, elbl) in enumerate(fb_edges):
        if src not in boxes or dst not in boxes:
            continue
        sx, sy, sw, sh = boxes[src]
        dx, dy, dw, dh = boxes[dst]
        offset = fb_i * 26.0
        if direction == "LR":
            x1, y1 = sx, sy + sh / 2.0
            x2, y2 = dx, dy + dh / 2.0 + 4.0
            ctrl_y = min(h - 14.0, fb_track + 34.0 + offset)
            parts.append(
                f"<path class='svg-feedback' d='M {x1:.1f} {y1:.1f} "
                f"C {x1:.1f} {ctrl_y:.1f}, {x2:.1f} {ctrl_y:.1f}, {x2:.1f} {y2:.1f}' "
                f"fill='none' stroke='{fb_col}' stroke-width='2.6' marker-end='url(#{mb})'/>"
            )
            if elbl:
                mid_x = (x1 + x2) / 2.0
                mid_y = 0.25 * ((y1 + y2) / 2.0) + 0.75 * ctrl_y
                parts.append(_svg_pill_label(mid_x, mid_y, elbl, pill_bg, fb_col, fb_col, 12.5))
        else:
            x1, y1 = sx + sw / 2.0, sy
            x2, y2 = dx + dw / 2.0 + 4.0, dy
            ctrl_x = min(w - 14.0, fb_track + 34.0 + offset)
            parts.append(
                f"<path class='svg-feedback' d='M {x1:.1f} {y1:.1f} "
                f"C {ctrl_x:.1f} {y1:.1f}, {ctrl_x:.1f} {y2:.1f}, {x2:.1f} {y2:.1f}' "
                f"fill='none' stroke='{fb_col}' stroke-width='2.6' marker-end='url(#{mb})'/>"
            )
            if elbl:
                mid_x = 0.25 * ((x1 + x2) / 2.0) + 0.75 * ctrl_x
                mid_y = (y1 + y2) / 2.0
                parts.append(_svg_pill_label(mid_x, mid_y, elbl, pill_bg, fb_col, fb_col, 12.5))

    # Nodes
    for idx, (nid, lbl) in enumerate(nodes):
        cx, cy, bw, bh = boxes[nid]
        is_root = idx == 0
        is_diamond = shapes.get(nid) == "diamond"
        fill = pal["primary"] if is_root else pal["nodeFill"]
        stroke = pal["primary"] if is_root else pal["nodeBorder"]
        txt_col = _contrast_ink(fill) if is_root else pal["text"]
        font_sz = 14.0 if bw >= 145 else (13.0 if bw >= 105 else 11.8)
        chars_per_line = max(9, int((bw - 18) / (font_sz * 0.56)))
        max_lines = 2 if bh < 60 else 3
        lines = _wrap_lines(lbl, chars_per_line, max_lines=max_lines)
        if len(lines) >= 3 and bh < 74:
            font_sz = min(font_sz, 12.0)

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
                f"fill='{fill}' stroke='{stroke}' stroke-width='2'/>"
            )
        parts.append(_svg_text_block(cx, cy, lines, font_sz, txt_col, bold=is_root or is_diamond))
        parts.append("</g>")

    parts.append("</svg>")
    return "".join(parts)


def _svg_tree(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int) -> str:
    spec = _as_dict(visual.get("visualSpec"))
    tree_obj = _as_dict(spec.get("tree"))
    root = _extract_tree_structure(tree_obj)
    if root is None:
        return _svg_diagram(visual, "tree", pal, svg_uid)

    w, h = 720.0, 420.0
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
            f"stroke='{line_col}' stroke-width='2' stroke-linecap='round'/>"
        )
        if len(child_xs) > 1:
            parts.append(
                f"<line x1='{min(child_xs):.1f}' y1='{mid_y:.1f}' x2='{max(child_xs):.1f}' y2='{mid_y:.1f}' "
                f"stroke='{line_col}' stroke-width='2' stroke-linecap='round'/>"
            )
        for cid in cids:
            cx, cy, _, ch = boxes[cid]
            c_top = cy - ch / 2.0
            parts.append(
                f"<line x1='{cx:.1f}' y1='{mid_y:.1f}' x2='{cx:.1f}' y2='{c_top:.1f}' "
                f"stroke='{line_col}' stroke-width='2' stroke-linecap='round'/>"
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

        font_sz = 14.0 if depth == 0 else (13.0 if bw >= 110 else (12.0 if bw >= 76 else 11.2))
        chars_per_line = max(6, int((bw - 12) / (font_sz * 0.56)))
        lines = _wrap_lines(lbl, chars_per_line, max_lines=2)
        parts.append("<g class='svg-node'>")
        parts.append(f"<title>{_esc(lbl)}</title>")
        parts.append(
            f"<rect x='{(cx - bw / 2.0):.1f}' y='{(cy - bh / 2.0):.1f}' "
            f"width='{bw:.1f}' height='{bh:.1f}' rx='8' ry='8' "
            f"fill='{fill}' stroke='{stroke}' stroke-width='2'/>"
        )
        parts.append(_svg_text_block(cx, cy, lines, font_sz, txt_col, bold=bold))
        parts.append("</g>")

    parts.append("</svg>")
    return "".join(parts)


def _svg_chart(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int) -> str:
    chart = _extract_chart(visual)
    w, h = 720.0, 400.0
    pad_l, pad_r, pad_t, pad_b = 64.0, 28.0, 52.0 if chart["title"] else 30.0, 68.0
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
            f"<text x='{w / 2.0:.1f}' y='24' text-anchor='middle' "
            f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='15' font-weight='700' "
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
            f"<text x='{(pad_l - 8):.1f}' y='{yy:.1f}' text-anchor='end' dominant-baseline='central' "
            f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='11' fill='{pal['muted']}'>{v:g}</text>"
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
                parts.append(f"<circle cx='{px:.1f}' cy='{py:.1f}' r='5' fill='{col}' stroke='#FFFFFF' stroke-width='1.5'/>")
                parts.append(
                    f"<text x='{px:.1f}' y='{(py - 11):.1f}' text-anchor='middle' "
                    f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='11' font-weight='700' "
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
                    f"<text x='{(bx + bar_w / 2.0):.1f}' y='{(top_y - 6):.1f}' text-anchor='middle' "
                    f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='11' font-weight='700' "
                    f"fill='{pal['text']}'>{val:g}</text>"
                )

    for i, lb in enumerate(labels):
        lx = pad_l + (i + 0.5) * slot_w
        wrapped = _wrap_lines(lb, max(8, int(slot_w / 7.5)), max_lines=2)
        parts.append(_svg_text_block(lx, pad_t + plot_h + 26.0, wrapped, 11.5, pal["text"]))

    if len(series) > 1:
        leg_x = pad_l + 8.0
        for si, s in enumerate(series):
            col = colors[si % len(colors)]
            parts.append(f"<rect x='{leg_x:.1f}' y='{(h - 18):.1f}' width='12' height='12' rx='2' fill='{col}'/>")
            parts.append(
                f"<text x='{(leg_x + 17):.1f}' y='{(h - 12):.1f}' dominant-baseline='central' "
                f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='11' fill='{pal['muted']}'>{_esc(s['name'])}</text>"
            )
            leg_x += max(90.0, len(s["name"]) * 7.5 + 32.0)

    parts.append("</svg>")
    return "".join(parts)


def _svg_timeline(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int) -> str:
    events = _extract_timeline_events(visual)[:6]
    w, h = 720.0, 380.0
    n = max(len(events), 1)
    pad_x = 30.0
    usable_w = w - 2 * pad_x
    spine_y = 92.0
    card_top = 148.0
    card_h = 196.0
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
        # Period label above milestone node
        p_lines = _wrap_lines(period, max(9, int(card_w / 7.5)), max_lines=2)
        parts.append(_svg_text_block(cx, 38.0, p_lines, 12.5, period_col, bold=True))
        # Vertical stem from badge to card
        parts.append(
            f"<line x1='{cx:.1f}' y1='{(spine_y + 18):.1f}' x2='{cx:.1f}' y2='{card_top:.1f}' "
            f"stroke='{pal['cardBorder']}' stroke-width='2'/>"
        )
        # Numbered circle badge
        parts.append(
            f"<circle cx='{cx:.1f}' cy='{spine_y:.1f}' r='18' fill='{badge_fill}' stroke='{badge_stroke}' stroke-width='2.5'/>"
        )
        parts.append(
            f"<text x='{cx:.1f}' y='{spine_y:.1f}' text-anchor='middle' dominant-baseline='central' "
            f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='14' font-weight='700' fill='{badge_ink}'>{idx + 1}</text>"
        )
        # Milestone card
        parts.append("<g class='svg-node'>")
        parts.append(f"<title>{_esc(period)}: {_esc(detail)}</title>")
        parts.append(
            f"<rect x='{(cx - card_w / 2.0):.1f}' y='{card_top:.1f}' width='{card_w:.1f}' height='{card_h:.1f}' "
            f"rx='10' ry='10' fill='{pal['nodeFill']}' stroke='{pal['nodeBorder']}' stroke-width='2'/>"
        )
        font_sz = 13.0 if n <= 4 else 11.8
        d_lines = _wrap_lines(detail, max(10, int((card_w - 16) / (font_sz * 0.56))), max_lines=5)
        parts.append(_svg_text_block(cx, card_top + card_h / 2.0, d_lines, font_sz, pal["text"]))
        parts.append("</g>")

    parts.append("</svg>")
    return "".join(parts)


def _svg_process(visual: dict[str, Any], pal: dict[str, Any], svg_uid: int) -> str:
    steps = _extract_steps(visual, "process")[:6]
    direction = _extract_direction(visual, "process")
    w, h = 720.0, 380.0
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
        card_h = 200.0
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
                f"<circle cx='{cx:.1f}' cy='{(cy - card_h / 2.0):.1f}' r='17' fill='{badge_bg}' stroke='{badge_stroke}' stroke-width='2'/>"
            )
            parts.append(
                f"<text x='{cx:.1f}' y='{(cy - card_h / 2.0):.1f}' text-anchor='middle' dominant-baseline='central' "
                f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='13.5' font-weight='700' fill='{badge_ink}'>{idx + 1}</text>"
            )
            font_sz = 13.5 if n <= 3 else 12.5
            lines = _wrap_lines(st, max(10, int((card_w - 18) / (font_sz * 0.56))), max_lines=5)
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
        pad_x, pad_y = 44.0, 22.0
        gap = 20.0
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
                f"<circle cx='{(pad_x + 26):.1f}' cy='{cy:.1f}' r='14' fill='{badge_bg}' stroke='{badge_stroke}' stroke-width='1.5'/>"
            )
            parts.append(
                f"<text x='{(pad_x + 26):.1f}' y='{cy:.1f}' text-anchor='middle' dominant-baseline='central' "
                f"font-family='Segoe UI,DejaVu Sans,Arial,sans-serif' font-size='12.5' font-weight='700' fill='{badge_ink}'>{idx + 1}</text>"
            )
            lines = _wrap_lines(st, 48, max_lines=2)
            parts.append(_svg_text_block(pad_x + 34 + (box_w - 44) / 2.0, cy, lines, 13.5, tcol, bold=is_first))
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
                wrapped = "\n".join(_wrap_lines(nd["label"], max(8, int(bw * 7.5)), max_lines=2))
                ax.text(
                    cx,
                    cy,
                    wrapped,
                    ha="center",
                    va="center",
                    fontsize=9.2 if d == 0 else (8.5 if bw >= 1.6 else 7.8),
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
                wrapped = "\n".join(_wrap_lines(label, max(10, int(bw * 8.2)), max_lines=3))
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


def _add_visual_pptx(
    sl: Any,
    visual: dict[str, Any],
    pal: dict[str, Any],
    typo: dict[str, float],
    rect: tuple[float, float, float, float],
    caption_color: str | None = None,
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
        pad_x, pad_y = 0.22, 0.24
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
            _style_tf(ptb.text_frame, period, 11.5 if n <= 4 else 10.5, period_col, bold=True, align=PP_ALIGN.CENTER)
            badge_bg = pal["amber"] if idx == 0 else pal["primary"]
            badge_ink = _contrast_ink(badge_bg)
            badge = _box(
                sl,
                MSO_SHAPE.OVAL,
                (cx - 0.18, spine_y - 0.18, 0.36, 0.36),
                badge_bg,
                badge_border,
                border_pt=1.2,
            )
            _style_tf(badge.text_frame, str(idx + 1), 11.0, badge_ink, bold=True, align=PP_ALIGN.CENTER)
            _add_connector_pptx(sl, cx, spine_y + 0.18, cx, card_top, pal["cardBorder"], width_pt=1.2, arrowhead=False)
            card = _box(
                sl,
                MSO_SHAPE.ROUNDED_RECTANGLE,
                (cx - cw / 2.0, card_top, cw, card_h),
                pal["nodeFill"],
                pal["nodeBorder"],
                border_pt=1.4,
            )
            _style_tf(card.text_frame, detail, 11.5 if n <= 4 else 10.5, pal["text"], align=PP_ALIGN.CENTER)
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
            _style_tf(ttb.text_frame, chart["title"], 13.0, pal["text"], bold=True, align=PP_ALIGN.CENTER)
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
                _style_tf(vtb.text_frame, f"{val:g}", 10.0, pal["text"], bold=True, align=PP_ALIGN.CENTER)
            ltb = sl.shapes.add_textbox(Inches(px0 + i * slot_w), Inches(base_y + 0.06), Inches(slot_w), Inches(0.56))
            _style_tf(ltb.text_frame, lb, 10.5, pal["text"], align=PP_ALIGN.CENTER)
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
            ch = min(2.4, inner_h * 0.68)
            cy = y + pad_y + (inner_h - ch) / 2.0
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
                _style_tf(card.text_frame, label_txt, 12.5, on_primary if i == 0 else pal["text"], bold=(i == 0), align=PP_ALIGN.CENTER)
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
                    13.5 if len(steps) <= 4 else 12.5,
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
                _style_tf(card.text_frame, label_txt, 12.0, on_primary if is_first_proc else pal["text"], bold=is_first_proc)
        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"], caption_color)
        return

    if kind in ("diagram", "flowchart", "tree", "circuit", "architecture"):
        nodes, edges, shapes, direction = _extract_graph_meta(visual, kind)
        spec = _as_dict(visual.get("visualSpec"))
        tree_root = _extract_tree_structure(_as_dict(spec.get("tree"))) if kind == "tree" else None

        if png := _render_matplotlib_png(
            kind, nodes, edges, pal, direction=direction, shapes=shapes, tree_root=tree_root
        ):
            box_h = vis_h
            img_size = _png_size(png)
            if img_size is None:
                try:
                    from PIL import Image

                    with Image.open(io.BytesIO(png)) as im:
                        if im.width > 0 and im.height > 0:
                            img_size = (im.width, im.height)
                except Exception:
                    img_size = None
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
            pic = sl.shapes.add_picture(
                io.BytesIO(png),
                Inches(draw_x),
                Inches(draw_y),
                width=Inches(draw_w),
                height=Inches(draw_h),
            )
            _set_shape_alt(pic, alt_txt)
            _add_caption_pptx(
                sl, caption_txt, pal, (x, min(draw_y + draw_h + 0.08, cap_y), w, cap_h), typo["caption"], caption_color
            )
            return

        # Native pure python-pptx showcase card with real OOXML connectors & <a:tailEnd> arrowheads
        container = _box(
            sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["cardBorder"], border_pt=1.75
        )
        _set_shape_alt(container, alt_txt)
        pad_x, pad_y = 0.22, 0.22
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
                card.text_frame.margin_left = Inches(0.05)
                card.text_frame.margin_right = Inches(0.05)
                card.text_frame.margin_top = Inches(0.03)
                card.text_frame.margin_bottom = Inches(0.03)
                font_pt = 12.0 if d == 0 else (11.0 if bw >= 1.15 else 10.0)
                _style_tf(card.text_frame, nd["label"], font_pt, tcol, bold=bold, align=PP_ALIGN.CENTER)
        else:
            g_layout = _layout_layered_graph(nodes, edges, direction, inner_w, inner_h)
            g_boxes = g_layout["boxes"]
            fb_track = g_layout["fb_track"]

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
                _add_connector_pptx(sl, x1, y1, x2, y2, pal["nodeBorder"], width_pt=1.6, arrowhead=True)
                if elbl:
                    pw = min(1.35, max(0.58, len(elbl) * 0.085 + 0.18))
                    ph = 0.26
                    mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0 - (0.16 if direction == "LR" else 0.0)
                    pill = _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (mx - pw / 2.0, my - ph / 2.0, pw, ph),
                        pal["surface"],
                        pal["nodeBorder"],
                        border_pt=1.0,
                    )
                    _style_tf(pill.text_frame, elbl, 9.5, pal["text"], bold=True, align=PP_ALIGN.CENTER)

            # Backward Feedback Teal (#0F766E) stepped OOXML connectors + pill label
            for fb_i, (src, dst, elbl) in enumerate(g_layout["fb_edges"]):
                if src not in g_boxes or dst not in g_boxes:
                    continue
                sx, sy, sw, sh = g_boxes[src]
                dx, dy, dw, dh = g_boxes[dst]
                off = fb_i * 0.28
                if direction == "LR":
                    x1, y1 = inner_x + sx, inner_y + sy + sh / 2.0
                    x2, y2 = inner_x + dx, inner_y + dy + dh / 2.0
                    track_y = min(y + vis_h - 0.18, inner_y + fb_track + 0.18 + off)
                    _add_connector_pptx(sl, x1, y1, x1, track_y, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, x1, track_y, x2, track_y, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, x2, track_y, x2, y2, pal["teal"], width_pt=2.0, arrowhead=True)
                    if elbl:
                        pw = min(1.8, max(0.85, len(elbl) * 0.095 + 0.24))
                        ph = 0.30
                        pill = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            ((x1 + x2) / 2.0 - pw / 2.0, track_y - ph / 2.0, pw, ph),
                            "#FFFFFF" if not pal["isDark"] else pal["surface"],
                            pal["teal"],
                            border_pt=1.4,
                        )
                        _style_tf(pill.text_frame, elbl, 10.5, pal["teal"], bold=True, align=PP_ALIGN.CENTER)
                else:
                    x1, y1 = inner_x + sx + sw / 2.0, inner_y + sy
                    x2, y2 = inner_x + dx + dw / 2.0, inner_y + dy
                    track_x = min(x + w - 0.18, inner_x + fb_track + 0.18 + off)
                    _add_connector_pptx(sl, x1, y1, track_x, y1, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, track_x, y1, track_x, y2, pal["teal"], width_pt=2.0, arrowhead=False)
                    _add_connector_pptx(sl, track_x, y2, x2, y2, pal["teal"], width_pt=2.0, arrowhead=True)
                    if elbl:
                        pw = min(1.5, max(0.75, len(elbl) * 0.09 + 0.20))
                        ph = 0.28
                        pill = _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (track_x - pw / 2.0, (y1 + y2) / 2.0 - ph / 2.0, pw, ph),
                            "#FFFFFF" if not pal["isDark"] else pal["surface"],
                            pal["teal"],
                            border_pt=1.4,
                        )
                        _style_tf(pill.text_frame, elbl, 10.0, pal["teal"], bold=True, align=PP_ALIGN.CENTER)

            # Diagram nodes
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
                card.text_frame.margin_left = Inches(0.06)
                card.text_frame.margin_right = Inches(0.06)
                card.text_frame.margin_top = Inches(0.04)
                card.text_frame.margin_bottom = Inches(0.04)
                font_pt = 12.0 if bw >= 1.5 else (11.0 if bw >= 1.0 else 10.0)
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


def build_pptx(deck: dict[str, Any] | list[Any], out_path: Path, cli_theme: str | None = None) -> Path:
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
    prs.core_properties.author = "Lecture Slide Architect v6.1.0"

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
        has_vis = _has_renderable_visual(vis)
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
        hdr_accent = pal["amber"] if arch == "quiz-card" else (pal["teal"] if arch == "visual-dominant" else pal["accent"])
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

        # Compute column widths per archetype
        if not has_vis:
            lw = 12.40
            vis_rect = None
        elif arch == "visual-dominant":
            # 36% compact left rail + 62% large showcase visual card
            lw = 4.55
            vis_rect = (5.22, 1.34, 7.70, 5.40)
        elif arch == "comparison-split":
            # 38% concise takeaways + 60% bordered table showcase
            lw = 4.75
            vis_rect = (5.42, 1.34, 7.50, 5.40)
        elif arch == "quiz-card":
            lw = 5.85
            vis_rect = (6.52, 1.34, 6.40, 5.40)
        elif arch == "cards-grid":
            lw = 5.95
            vis_rect = (6.62, 1.34, 6.30, 5.40)
        else:  # content-split (50/50 balanced split)
            lw = 6.12
            vis_rect = (6.80, 1.34, 6.12, 5.40)

        mc = _as_dict(s.get("miniCheck"))
        has_mc = bool(_clean_text(mc.get("answer") or mc.get("question") or "").strip())
        mc_pill_h = 0.44 if (arch == "quiz-card" and has_mc) else 0.0

        if bullets:
            avail_bh = max(2.2, 5.36 - reserved_callouts - mc_pill_h)
            bullet_pt = _resolve_bullet_pt(bullets, typo, has_vis, callout_count)
            use_cards = arch in ("quiz-card", "cards-grid") and has_vis and len(bullets) <= 4 and callout_count == 0

            if use_cards:
                gap_c = 0.14
                card_h = min(1.22, (avail_bh - gap_c * max(len(bullets) - 1, 0)) / max(len(bullets), 1))
                card_accent = pal["amber"] if arch == "quiz-card" else pal["primary"]
                card_pt = max(20.0, min(bullet_pt, 20.5)) if sum(len(b) for b in bullets) > 180 else bullet_pt
                for bi, btxt in enumerate(bullets):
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
                    _box(sl, MSO_SHAPE.RECTANGLE, (0.45, cy + 0.05, 0.08, max(0.2, card_h - 0.10)), card_accent)
                yc += len(bullets) * (card_h + gap_c)
            else:
                tf = sl.shapes.add_textbox(Inches(0.45), Inches(yc), Inches(lw), Inches(avail_bh)).text_frame
                tf.word_wrap = True
                for bi, btxt in enumerate(bullets):
                    p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                    p.space_after = Pt(7)
                    p.font.name = FONT_MAIN
                    p.font.size = Pt(bullet_pt)
                    p.font.color.rgb = _rgb(pal["text"])
                    run = p.add_run()
                    run.text = f"• {btxt}"
                    run.font.name = FONT_MAIN
                    run.font.size = Pt(bullet_pt)
                    run.font.color.rgb = _rgb(pal["text"])
                yc += avail_bh + 0.12

        if callouts:
            yc = _add_callouts_pptx(sl, callouts, pal, typo, 0.45, yc, lw, ch)

        if arch == "quiz-card" and has_mc:
            pill_y = min(yc + 0.06, 6.32)
            hint_box = _box(
                sl, MSO_SHAPE.ROUNDED_RECTANGLE, (0.45, pill_y, lw, 0.38), pal["remBg"], pal["amber"], border_pt=1.2
            )
            hint_ink = pal["text"] if _contrast_ratio(pal["text"], pal["remBg"]) >= 4.5 else _contrast_ink(pal["remBg"])
            _style_tf(
                hint_box.text_frame,
                "Đáp án đối chiếu: xem Speaker Notes hoặc nhấn R khi trình chiếu HTML",
                12.0,
                hint_ink,
                italic=True,
            )

        if has_vis and vis is not None and vis_rect is not None:
            _add_visual_pptx(sl, vis, pal, typo, vis_rect)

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


def _visual_html(vis: dict[str, Any] | None, pal: dict[str, Any], svg_uid: int) -> str:
    if not _has_renderable_visual(vis) or not isinstance(vis, dict):
        return ""

    kind = _clean_text(vis.get("kind") or "text").strip().lower()
    caption = _clean_text(vis.get("caption") or "").strip()
    alt_text = _clean_text(vis.get("altText") or vis.get("description") or caption or kind).strip()
    cap_html = f"<figcaption class='v-cap'>{_esc(caption)}</figcaption>" if caption else ""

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
        inner = _svg_timeline(vis, pal, svg_uid)
    elif kind == "process":
        inner = _svg_process(vis, pal, svg_uid)
    elif kind == "chart":
        inner = _svg_chart(vis, pal, svg_uid)
    elif kind == "list":
        ordered = _is_ordered_list(vis, kind)
        steps = _extract_steps(vis, kind)
        items = "".join(f"<li>{_esc(st)}</li>" for st in steps)
        if ordered:
            inner = f"<ol class='v-steps v-ordered'>{items}</ol>"
        else:
            inner = f"<ul class='v-steps v-unordered'>{items}</ul>"
    elif kind == "tree":
        inner = _svg_tree(vis, pal, svg_uid)
    elif kind in ("diagram", "flowchart", "circuit", "architecture"):
        inner = _svg_diagram(vis, kind, pal, svg_uid)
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


def build_html(deck: dict[str, Any] | list[Any], out_path: Path, cli_theme: str | None = None) -> Path:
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
        has_vis = _has_renderable_visual(vis)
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
            if has_vis and vis is not None:
                vis_pal = dict(s_pal)
                if not s_pal["isDark"]:
                    vis_pal["surface"] = "#FFFFFF"
                    vis_pal["surfacePrimary"] = _pick_readable(
                        [vis_pal["primary"], vis_pal["secondary"], vis_pal["text"]], "#FFFFFF"
                    )
                body_html = (
                    "<div class='hero-grid'>"
                    f"<div class='hero-copy'>{kicker}<div class='hero-bar'></div>"
                    f"<h1 class='hero-h1'>{_esc(title_txt)}</h1>{sub_html}</div>"
                    f"<div class='hero-vis'>{_visual_html(vis, vis_pal, idx)}</div>"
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

        if arch in ("quiz-card", "cards-grid") and has_vis and len(bullet_list) <= 5:
            card_cls = "q-cards" if arch == "quiz-card" else "c-cards"
            bullets_html = (
                f"<div class='{card_cls}'>"
                + "".join(
                    f"<div class='card-item'><span>{_esc(b)}</span></div>"
                    for b in bullet_list
                )
                + "</div>"
            )
        else:
            bullets_html = (
                "<ul class='b-list'>"
                + "".join(f"<li>{_esc(b)}</li>" for b in bullet_list)
                + "</ul>"
            )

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

        mc_html = _render_reveal_overlay_html(_as_dict(s.get("miniCheck")))

        if has_vis:
            body_cls = f"s-body body-{arch}"
            body_html = (
                f"<div class='{body_cls}'><div class='s-col'>{bullets_html}{boxes}</div>"
                f"<div class='s-vis'>{_visual_html(vis, s_pal, idx)}</div></div>"
            )
        else:
            body_html = (
                f"<div class='s-body s-single'><div class='s-col'>{bullets_html}{boxes}</div></div>"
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
        ".s-body.body-visual-dominant{grid-template-columns:36fr 62fr}"
        ".s-body.body-comparison-split{grid-template-columns:38fr 60fr}"
        ".s-body.body-content-split{grid-template-columns:1fr 1fr}"
        ".s-body.body-cards-grid{grid-template-columns:46fr 52fr}"
        ".s-body.body-quiz-card{grid-template-columns:54fr 44fr}"
        ".s-body.s-single{grid-template-columns:1fr}"
        ".b-list{margin:0;padding-left:22px;line-height:1.5;font-size:clamp(16px,1.55vw,21px);display:flex;flex-direction:column;gap:8px}"
        ".q-cards,.c-cards{display:flex;flex-direction:column;gap:10px}"
        ".card-item{background:var(--sf);border:1.5px solid var(--cbd);border-left:5px solid var(--p);padding:11px 14px;border-radius:7px;font-size:clamp(15px,1.45vw,19.5px);line-height:1.42}"
        ".q-cards .card-item{border-left-color:var(--am)}"
        ".callout{margin-top:12px;padding:11px 15px;background:var(--cb);color:var(--t);border:1.5px solid var(--bd);border-left:5px solid var(--bd);border-radius:6px;font-size:15px;line-height:1.45}"
        ".callout-def{background:var(--dfb);border-color:var(--tl)}"
        ".callout-rem{background:var(--rmb);border-color:var(--am)}"
        ".s-vis{display:flex;flex-direction:column;height:100%;min-height:0}"
        ".v-fig{margin:0;display:flex;flex-direction:column;gap:8px;height:100%;background:var(--sf);border:2px solid var(--cbd);border-radius:10px;padding:12px;overflow:auto}"
        ".arch-hero-cover .v-fig{border:none;background:transparent;padding:0}"
        ".v-svg{width:100%;height:auto;max-height:100%;flex:1;display:block}"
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


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description="Build 16:9 PPTX & zero-CDN offline HTML from Universal Slide JSON."
    )
    ap.add_argument("input", type=Path, help="Stage 4A Universal JSON deck")
    ap.add_argument("-o", "--output", type=Path, default=None, help="Output .pptx path")
    ap.add_argument("--html", type=Path, default=None, help="Optional zero-CDN offline .html path")
    ap.add_argument(
        "--theme",
        type=str,
        default=None,
        choices=sorted(THEMES.keys()),
        help="Optional theme override",
    )
    args = ap.parse_args(argv)
    deck = _normalize_deck(json.loads(args.input.read_text(encoding="utf-8")))
    build_pptx(deck, args.output or args.input.with_suffix(".pptx"), cli_theme=args.theme)
    if args.html:
        build_html(deck, args.html, cli_theme=args.theme)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

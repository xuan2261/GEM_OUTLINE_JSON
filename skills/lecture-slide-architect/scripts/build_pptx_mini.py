#!/usr/bin/env python3
"""Zero-internet PPTX & offline HTML builder for Lecture Slide Architect v6.0.1.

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
from pathlib import Path
from typing import Any

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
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

_XML_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")
_LEADING_STEP_NUM_RE = re.compile(r"^\s*\d+[.)]\s*")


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


def _rgb(color: str) -> RGBColor:
    h = _hex(color, "#2E5266")[1:]
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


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


def resolve_palette(
    deck: dict[str, Any],
    slide: dict[str, Any] | None = None,
    cli_theme: str | None = None,
) -> dict[str, Any]:
    deck_dict = _as_dict(deck)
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
    pal.update(
        isDark=dark,
        surface="#1B2430" if dark else "#F4F7F9",
        calloutBg="#1E293B" if dark else "#EEF3F7",
        calloutBorder=pal["accent"] if dark else pal["primary"],
        rowAlt="#243041" if dark else "#F2F6F9",
        rowEven="#1B2430" if dark else "#FFFFFF",
        muted="#CBD5E1" if dark else "#4A6572",
    )
    return pal


def resolve_typography(
    deck: dict[str, Any],
    slide: dict[str, Any] | None = None,
) -> dict[str, float]:
    deck_dict = _as_dict(deck)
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
        "h1": _clamp_pt(merged.get("h1"), 34.0, 40.0, 36.0),
        "h2": _clamp_pt(merged.get("h2"), 26.0, 30.0, 26.0),
        "bullets": _clamp_pt(bullets_raw, 20.0, 22.0, 20.0),
        "subtitle": _clamp_pt(merged.get("body") or merged.get("bullets"), 20.0, 22.0, 20.0),
        "callout": _clamp_pt(merged.get("callout"), 14.0, 15.0, 14.0),
        "table_header": _clamp_pt(merged.get("tableHeader"), 13.0, 14.0, 14.0),
        "table_cell": _clamp_pt(merged.get("tableCell"), 12.0, 14.0, 13.0),
        "caption": _clamp_pt(merged.get("caption"), 11.5, 13.0, 12.0),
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
        or (callout_count >= 2 and len(bullets) >= 4)
        or (callout_count >= 1 and len(bullets) >= 5)
        or (has_vis and total_chars > 340)
    ):
        size = 18.0
    elif (callout_count >= 1 and len(bullets) >= 4) or (has_vis and total_chars > 260):
        size = min(size, 20.0)
    return max(18.0, size)


def _has_renderable_visual(vis: Any) -> bool:
    if not isinstance(vis, dict):
        return False
    kind = _clean_text(vis.get("kind") or "text").strip().lower()
    return bool(kind) and kind != "text"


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
            out.append(_strip_step_prefix(txt) if kind in ("process", "list") else txt)

    if out:
        return out
    labels = [
        _clean_text(x).strip()
        for x in _as_list(visual.get("mustIncludeLabels"))
        if _clean_text(x).strip()
    ][:6]
    if labels:
        return [_strip_step_prefix(lb) if kind in ("process", "list") else lb for lb in labels]
    return [_clean_text(visual.get("description") or kind.upper())]


def _extract_tree_label(node: Any, fallback: str) -> str:
    if isinstance(node, dict):
        for key in ("label", "name", "title", "text", "root", "id"):
            val = _clean_text(node.get(key)).strip()
            if val:
                return val
        return fallback
    txt = _clean_text(node).strip()
    return txt or fallback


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


def _extract_graph(
    visual: dict[str, Any],
    kind: str,
) -> tuple[list[tuple[str, str]], list[tuple[str, str, str]]]:
    spec = _as_dict(visual.get("visualSpec"))
    nodes: list[tuple[str, str]] = []
    edges: list[tuple[str, str, str]] = []

    if kind in ("diagram", "flowchart"):
        obj = _as_dict(spec.get(kind) or spec.get("diagram") or spec.get("flowchart"))
        for i, nd in enumerate(_as_list(obj.get("nodes"))):
            if isinstance(nd, dict):
                nid = _clean_text(nd.get("id") or f"N{i}").strip() or f"N{i}"
                lbl = _clean_text(nd.get("label") or nd.get("name") or nid).strip() or nid
                nodes.append((nid, lbl))
            else:
                lbl = _clean_text(nd).strip()
                if lbl:
                    nodes.append((f"N{i}", lbl))
        edges = [
            (
                _clean_text(e.get("from", "")).strip(),
                _clean_text(e.get("to", "")).strip(),
                _clean_text(e.get("label", "")).strip(),
            )
            for e in _as_list(obj.get("edges"))
            if isinstance(e, dict)
        ]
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
        comps = _as_list(_as_dict(spec.get("circuit")).get("components"))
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
    return capped_nodes, capped_edges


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


def _render_matplotlib_png(
    kind: str,
    nodes: list[tuple[str, str]],
    edges: list[tuple[str, str, str]],
    pal: dict[str, Any],
) -> bytes | None:
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        from matplotlib.patches import FancyBboxPatch
    except Exception:
        return None

    plt.rcParams["font.sans-serif"] = [FONT_MAIN, "Arial", "sans-serif"]
    fig = None
    try:
        fig, ax = plt.subplots(figsize=(6.4, 4.4), dpi=180)
        fig.patch.set_facecolor(pal["surface"])
        ax.set(facecolor=pal["surface"], xlim=(0, 10), ylim=(0, 10))
        ax.axis("off")

        n = max(len(nodes), 1)
        pos: dict[str, tuple[float, float]] = {}

        if kind == "tree":
            depths = _compute_node_depths(nodes, edges)
            levels: dict[int, list[tuple[str, str]]] = {}
            for item in nodes:
                levels.setdefault(depths.get(item[0], 0), []).append(item)
            num_levels = max(len(levels), 1)
            for lvl_idx, lvl_key in enumerate(sorted(levels.keys())):
                row_items = levels[lvl_key]
                y = 8.6 - lvl_idx * (7.2 / max(num_levels - 1, 1)) if num_levels > 1 else 5.0
                cnt = len(row_items)
                bw = min(4.2, max(1.8, 9.0 / max(cnt, 1) - 0.3))
                bh = 1.05 if num_levels <= 3 else 0.82
                for c_idx, (nid, label) in enumerate(row_items):
                    x = 5.0 if cnt == 1 else (0.7 + bw / 2 + c_idx * ((8.6 - bw) / max(cnt - 1, 1)))
                    pos[nid] = (x, y)
                    is_root = lvl_idx == 0 and c_idx == 0
                    ax.add_patch(
                        FancyBboxPatch(
                            (x - bw / 2, y - bh / 2),
                            bw,
                            bh,
                            boxstyle="round,pad=0.12",
                            facecolor=pal["primary"] if is_root else pal["calloutBg"],
                            edgecolor=pal["calloutBorder"],
                            linewidth=1.5,
                        )
                    )
                    ax.text(
                        x,
                        y,
                        _clean_text(label)[:32],
                        ha="center",
                        va="center",
                        fontsize=8.5 if cnt > 3 else 9.5,
                        fontweight="bold" if is_root else "normal",
                        color="#FFFFFF" if is_root else pal["text"],
                        parse_math=False,
                    )
        else:
            use_two_cols = n > 5
            rows_cnt = math.ceil(n / 2) if use_two_cols else n
            bw = 4.2 if use_two_cols else 5.4
            bh = min(1.05, max(0.62, 7.6 / max(rows_cnt, 1) - 0.35))
            for idx, (nid, label) in enumerate(nodes):
                if use_two_cols:
                    col = 0 if idx < rows_cnt else 1
                    row = idx if idx < rows_cnt else idx - rows_cnt
                    x = 2.6 if col == 0 else 7.4
                    y = 8.6 - row * (7.2 / max(rows_cnt - 1, 1)) if rows_cnt > 1 else 5.0
                else:
                    x = 5.0
                    y = 8.4 - idx * (7.0 / max(n - 1, 1)) if n > 1 else 5.0
                pos[nid] = (x, y)
                ax.add_patch(
                    FancyBboxPatch(
                        (x - bw / 2, y - bh / 2),
                        bw,
                        bh,
                        boxstyle="round,pad=0.14",
                        facecolor=pal["primary"] if idx == 0 else pal["calloutBg"],
                        edgecolor=pal["calloutBorder"],
                        linewidth=1.5,
                    )
                )
                ax.text(
                    x,
                    y,
                    _clean_text(label)[:42],
                    ha="center",
                    va="center",
                    fontsize=8.8 if use_two_cols else 10,
                    fontweight="bold" if idx == 0 else "normal",
                    color="#FFFFFF" if idx == 0 else pal["text"],
                    parse_math=False,
                )

        for src, dst, lbl in edges:
            if src in pos and dst in pos:
                (x1, y1), (x2, y2) = pos[src], pos[dst]
                dy = 0.45 if y2 < y1 else (-0.45 if y2 > y1 else 0.0)
                ax.annotate(
                    "",
                    xy=(x2, y2 + dy),
                    xytext=(x1, y1 - dy),
                    arrowprops={"arrowstyle": "->", "color": pal["secondary"], "lw": 1.5},
                )
                if lbl:
                    ax.text(
                        (x1 + x2) / 2 + 0.2,
                        (y1 + y2) / 2,
                        _clean_text(lbl)[:24],
                        fontsize=8.0,
                        color=pal["text"],
                        parse_math=False,
                    )

        buf = io.BytesIO()
        fig.savefig(buf, format="png", bbox_inches="tight", facecolor=pal["surface"])
        return buf.getvalue()
    finally:
        if fig is not None:
            plt.close(fig)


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
) -> Any:
    s = sl.shapes.add_shape(shape, *(Inches(v) for v in rect))
    s.fill.solid()
    s.fill.fore_color.rgb = _rgb(fill)
    if border:
        s.line.color.rgb = _rgb(border)
    else:
        s.line.fill.background()
    return s


def _add_caption_pptx(
    sl: Any,
    caption_txt: str,
    pal: dict[str, Any],
    rect: tuple[float, float, float, float],
    caption_pt: float,
) -> None:
    if not caption_txt:
        return
    x, y, w, h = rect
    tb = sl.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    _style_tf(tb.text_frame, caption_txt, caption_pt, pal["muted"], italic=True, align=PP_ALIGN.CENTER)


def _add_visual_pptx(
    sl: Any,
    visual: dict[str, Any],
    pal: dict[str, Any],
    typo: dict[str, float],
    rect: tuple[float, float, float, float],
) -> None:
    if not _has_renderable_visual(visual):
        return
    x, y, w, h = rect
    kind = _clean_text(visual.get("kind") or "text").strip().lower()
    caption_txt = _clean_text(visual.get("caption") or "").strip()
    cap_h = 0.40 if caption_txt else 0.0
    cap_gap = 0.06 if caption_txt else 0.0
    vis_h = max(h - cap_h - cap_gap, 1.5)
    cap_y = y + vis_h + cap_gap

    if kind in ("table", "comparison"):
        cols, rows = _extract_table(visual)
        tbl_h = min(vis_h, 0.55 * (len(rows) + 1) + 0.25)
        tbl = sl.shapes.add_table(
            len(rows) + 1,
            len(cols),
            Inches(x),
            Inches(y),
            Inches(w),
            Inches(tbl_h),
        ).table
        hdr_pt = min(typo["table_header"], 12.5) if len(cols) > 6 or len(rows) > 10 else typo["table_header"]
        cell_pt = 12.0 if len(cols) > 5 or len(rows) > 6 else typo["table_cell"]
        for c, txt in enumerate(cols):
            tbl.cell(0, c).fill.solid()
            tbl.cell(0, c).fill.fore_color.rgb = _rgb(pal["primary"])
            _style_tf(tbl.cell(0, c).text_frame, txt, hdr_pt, "#FFFFFF", bold=True)
        for ri, row in enumerate(rows):
            bg = pal["rowAlt"] if ri % 2 else pal["rowEven"]
            for ci, val in enumerate(row):
                tbl.cell(ri + 1, ci).fill.solid()
                tbl.cell(ri + 1, ci).fill.fore_color.rgb = _rgb(bg)
                _style_tf(tbl.cell(ri + 1, ci).text_frame, val, cell_pt, pal["text"])
        _add_caption_pptx(sl, caption_txt, pal, (x, min(y + tbl_h + 0.08, cap_y), w, cap_h), typo["caption"])
        return

    if kind in ("process", "timeline", "list"):
        steps = _extract_steps(visual, kind)[:8]
        if len(steps) <= 5:
            sh = min(0.76, (vis_h - 0.16 * max(len(steps) - 1, 0)) / max(len(steps), 1))
            for i, txt in enumerate(steps):
                sy = y + i * (sh + 0.16)
                label_txt = f"{i + 1}. {txt}" if kind != "timeline" else txt
                _style_tf(
                    _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (x, sy, w, sh),
                        pal["primary"] if i == 0 else pal["calloutBg"],
                        pal["calloutBorder"],
                    ).text_frame,
                    label_txt,
                    13.0,
                    "#FFFFFF" if i == 0 else pal["text"],
                    bold=(i == 0),
                )
                if kind != "list" and i < len(steps) - 1:
                    _box(
                        sl,
                        MSO_SHAPE.DOWN_ARROW,
                        (x + w / 2 - 0.15, sy + sh + 0.02, 0.3, 0.12),
                        pal["secondary"],
                    )
        else:
            rows_cnt = math.ceil(len(steps) / 2)
            gap_x, gap_y = 0.18, 0.14
            cw = (w - gap_x) / 2
            ch = max(0.45, (vis_h - gap_y * max(rows_cnt - 1, 0)) / max(rows_cnt, 1))
            for i, txt in enumerate(steps):
                col = 0 if i < rows_cnt else 1
                row = i if i < rows_cnt else i - rows_cnt
                cx = x + col * (cw + gap_x)
                cy = y + row * (ch + gap_y)
                label_txt = f"{i + 1}. {txt}" if kind != "timeline" else txt
                _style_tf(
                    _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (cx, cy, cw, ch),
                        pal["primary"] if i == 0 else pal["calloutBg"],
                        pal["calloutBorder"],
                    ).text_frame,
                    label_txt,
                    12.0,
                    "#FFFFFF" if i == 0 else pal["text"],
                    bold=(i == 0),
                )
        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"])
        return

    if kind in ("diagram", "flowchart", "tree", "circuit"):
        nodes, edges = _extract_graph(visual, kind)
        if png := _render_matplotlib_png(kind, nodes, edges, pal):
            pic_h = min(vis_h, 4.4)
            pic = sl.shapes.add_picture(
                io.BytesIO(png),
                Inches(x),
                Inches(y),
                width=Inches(w),
                height=Inches(pic_h),
            )
            alt_txt = _clean_text(
                visual.get("altText") or visual.get("description") or caption_txt or kind
            ).strip()
            if alt_txt:
                pic._element.nvPicPr.cNvPr.set("descr", alt_txt)
            _add_caption_pptx(sl, caption_txt, pal, (x, min(y + pic_h + 0.08, cap_y), w, cap_h), typo["caption"])
            return

        _box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["secondary"])
        pad_x, pad_y = 0.20, 0.20
        inner_w = w - 2 * pad_x
        inner_h = vis_h - 2 * pad_y

        if kind == "tree":
            depths = _compute_node_depths(nodes, edges)
            if len(nodes) <= 6:
                gap_y = 0.12
                nh = max(0.38, (inner_h - gap_y * max(len(nodes) - 1, 0)) / max(len(nodes), 1))
                for i, (nid, lbl) in enumerate(nodes):
                    d = min(depths.get(nid, 0), 3)
                    indent = d * 0.28
                    prefix = "↳ " if d >= 2 else ("• " if d == 1 else "")
                    _style_tf(
                        _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (x + pad_x + indent, y + pad_y + i * (nh + gap_y), max(1.5, inner_w - indent), nh),
                            pal["primary"] if d == 0 else pal["calloutBg"],
                            pal["calloutBorder"],
                        ).text_frame,
                        f"{prefix}{lbl}",
                        12.0 if d >= 2 else 12.5,
                        "#FFFFFF" if d == 0 else pal["text"],
                        bold=(d == 0),
                        align=PP_ALIGN.CENTER if d == 0 else PP_ALIGN.LEFT,
                    )
            else:
                # Root banner across top + 2-column hierarchical cards so all depth-2+ leaves render cleanly
                root_id, root_lbl = nodes[0]
                rest = nodes[1:]
                root_h = 0.56
                _style_tf(
                    _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (x + pad_x, y + pad_y, inner_w, root_h),
                        pal["primary"],
                        pal["calloutBorder"],
                    ).text_frame,
                    root_lbl,
                    12.5,
                    "#FFFFFF",
                    bold=True,
                    align=PP_ALIGN.CENTER,
                )
                grid_y = y + pad_y + root_h + 0.14
                grid_h = max(1.0, inner_h - root_h - 0.14)
                rows_cnt = math.ceil(len(rest) / 2)
                gap_x, gap_y = 0.16, 0.10
                cw = (inner_w - gap_x) / 2
                ch = max(0.34, (grid_h - gap_y * max(rows_cnt - 1, 0)) / max(rows_cnt, 1))
                for i, (nid, lbl) in enumerate(rest):
                    d = depths.get(nid, 1)
                    col = 0 if i < rows_cnt else 1
                    row = i if i < rows_cnt else i - rows_cnt
                    cx = x + pad_x + col * (cw + gap_x)
                    cy = grid_y + row * (ch + gap_y)
                    prefix = "↳ " if d >= 2 else ""
                    _style_tf(
                        _box(
                            sl,
                            MSO_SHAPE.ROUNDED_RECTANGLE,
                            (cx, cy, cw, ch),
                            pal["calloutBg"],
                            pal["calloutBorder"] if d == 1 else pal["secondary"],
                        ).text_frame,
                        f"{prefix}{lbl}",
                        11.0 if len(rest) > 8 else 11.5,
                        pal["text"],
                        bold=(d == 1),
                        align=PP_ALIGN.LEFT,
                    )
        elif len(nodes) <= 5:
            gap_y = 0.14
            nh = max(0.42, min(0.72, (inner_h - gap_y * max(len(nodes) - 1, 0)) / max(len(nodes), 1)))
            for i, (_, lbl) in enumerate(nodes):
                ny = y + pad_y + i * (nh + gap_y)
                _style_tf(
                    _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (x + pad_x, ny, inner_w, nh),
                        pal["primary"] if i == 0 else pal["calloutBg"],
                        pal["calloutBorder"],
                    ).text_frame,
                    lbl,
                    12.5,
                    "#FFFFFF" if i == 0 else pal["text"],
                    bold=(i == 0),
                    align=PP_ALIGN.CENTER,
                )
        else:
            # 6..10 nodes: clean 2-column grid (never drop node #6+)
            rows_cnt = math.ceil(len(nodes) / 2)
            gap_x, gap_y = 0.18, 0.12
            cw = (inner_w - gap_x) / 2
            ch = max(0.42, (inner_h - gap_y * max(rows_cnt - 1, 0)) / max(rows_cnt, 1))
            for i, (_, lbl) in enumerate(nodes):
                col = 0 if i < rows_cnt else 1
                row = i if i < rows_cnt else i - rows_cnt
                cx = x + pad_x + col * (cw + gap_x)
                cy = y + pad_y + row * (ch + gap_y)
                _style_tf(
                    _box(
                        sl,
                        MSO_SHAPE.ROUNDED_RECTANGLE,
                        (cx, cy, cw, ch),
                        pal["primary"] if i == 0 else pal["calloutBg"],
                        pal["calloutBorder"],
                    ).text_frame,
                    lbl,
                    11.5 if len(nodes) > 8 else 12.0,
                    "#FFFFFF" if i == 0 else pal["text"],
                    bold=(i == 0),
                    align=PP_ALIGN.CENTER,
                )

        _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"])
        return

    body_txt = _clean_text(
        visual.get("description") or visual.get("altText") or caption_txt or kind.upper()
    )
    _style_tf(
        _box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, y, w, vis_h), pal["surface"], pal["secondary"]).text_frame,
        f"[{kind.upper()}]\n{body_txt}",
        14.0,
        pal["text"],
        align=PP_ALIGN.CENTER,
    )
    _add_caption_pptx(sl, caption_txt, pal, (x, cap_y, w, cap_h), typo["caption"])


def build_pptx(deck: dict[str, Any], out_path: Path, cli_theme: str | None = None) -> Path:
    deck_dict = _as_dict(deck)
    raw_slides = [s for s in _as_list(deck_dict.get("slides")) if isinstance(s, dict)][:MAX_SLIDES]

    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)

    for idx, s in enumerate(raw_slides, 1):
        pal = resolve_palette(deck_dict, s, cli_theme)
        typo = resolve_typography(deck_dict, s)
        sl = prs.slides.add_slide(prs.slide_layouts[6])
        sl.background.fill.solid()
        sl.background.fill.fore_color.rgb = _rgb(pal["background"])

        stype = _clean_text(s.get("type") or "concept").strip() or "concept"
        title_txt = _clean_text(s.get("title") or f"Slide {idx}")
        bullets = [
            _clean_text(b).strip()
            for b in _as_list(s.get("bulletsOnSlide"))
            if _clean_text(b).strip()
        ]

        if stype in ("title", "section", "session_divider"):
            hdr = _box(sl, MSO_SHAPE.RECTANGLE, (0.42, 1.4, 12.5, 2.15), pal["primary"])
            _style_tf(hdr.text_frame, title_txt, typo["h1"], "#FFFFFF", bold=True, align=PP_ALIGN.CENTER)
            if bullets:
                tf = sl.shapes.add_textbox(Inches(1.0), Inches(3.9), Inches(11.3), Inches(2.5)).text_frame
                tf.word_wrap = True
                sub_pt = typo["subtitle"]
                for bi, btxt in enumerate(bullets):
                    p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                    p.alignment = PP_ALIGN.CENTER
                    p.space_after = Pt(6)
                    p.font.name = FONT_MAIN
                    p.font.size = Pt(sub_pt)
                    p.font.color.rgb = _rgb(pal["text"])
                    run = p.add_run()
                    run.text = f"• {btxt}"
                    run.font.name = FONT_MAIN
                    run.font.size = Pt(sub_pt)
                    run.font.color.rgb = _rgb(pal["text"])
        else:
            h2_pt = min(typo["h2"], 26.0) if len(title_txt) > 54 else typo["h2"]
            hdr = _box(sl, MSO_SHAPE.RECTANGLE, (0.42, 0.32, 12.5, 0.95), pal["primary"])
            hdr.text_frame.margin_top = Inches(0.04)
            hdr.text_frame.margin_bottom = Inches(0.04)
            hdr.text_frame.margin_left = Inches(0.16)
            hdr.text_frame.margin_right = Inches(0.16)
            _style_tf(hdr.text_frame, title_txt, h2_pt, "#FFFFFF", bold=True)

            vis = s.get("visual") if isinstance(s.get("visual"), dict) else None
            has_vis = _has_renderable_visual(vis)
            lw = 5.65 if has_vis else 12.4
            yc = 1.40

            callouts: list[tuple[str, str]] = []
            for key, dl in (("definitionBox", "ĐỊNH NGHĨA CHUẨN"), ("rememberBox", "GHI NHỚ")):
                bx = _as_dict(s.get(key))
                if not bx:
                    continue
                raw_text = _clean_text(bx.get("text") or "").strip()
                body = raw_text or _join_callout_items(bx.get("items"))
                if body:
                    lbl = _clean_text(bx.get("label") or dl).strip() or dl
                    callouts.append((lbl, body))

            callout_count = len(callouts)
            ch = 1.02 if callout_count == 2 else 1.16
            if bullets:
                reserved_callouts = callout_count * (ch + 0.12)
                bh = max(2.2, 5.32 - reserved_callouts)
                bullet_pt = _resolve_bullet_pt(bullets, typo, has_vis, callout_count)
                tf = sl.shapes.add_textbox(Inches(0.45), Inches(yc), Inches(lw), Inches(bh)).text_frame
                tf.word_wrap = True
                for bi, btxt in enumerate(bullets):
                    p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                    p.space_after = Pt(6)
                    p.font.name = FONT_MAIN
                    p.font.size = Pt(bullet_pt)
                    p.font.color.rgb = _rgb(pal["text"])
                    run = p.add_run()
                    run.text = f"• {btxt}"
                    run.font.name = FONT_MAIN
                    run.font.size = Pt(bullet_pt)
                    run.font.color.rgb = _rgb(pal["text"])
                yc += bh + 0.12

            for lbl, body in callouts:
                box_y = min(yc, 6.76 - ch)
                cbox = _box(
                    sl,
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    (0.45, box_y, lw, ch),
                    pal["calloutBg"],
                    pal["calloutBorder"],
                )
                _style_tf(cbox.text_frame, f"{lbl}: {body}", typo["callout"], pal["text"])
                yc = box_y + ch + 0.12

            if has_vis and vis is not None:
                _add_visual_pptx(sl, vis, pal, typo, (6.35, 1.40, 6.52, 5.32))

        srcs = [_clean_text(x).strip() for x in _as_list(s.get("sources")) if _clean_text(x).strip()]
        if srcs and stype not in ("title", "session_divider"):
            _style_tf(
                sl.shapes.add_textbox(Inches(0.45), Inches(6.90), Inches(11.3), Inches(0.36)).text_frame,
                "Nguồn: " + "; ".join(srcs),
                10.5,
                pal["muted"],
            )
        _style_tf(
            sl.shapes.add_textbox(Inches(12.0), Inches(6.90), Inches(0.9), Inches(0.36)).text_frame,
            _clean_text(s.get("slideNumber", idx)),
            11.0,
            pal["muted"],
            align=PP_ALIGN.RIGHT,
        )
        if notes := _compose_notes(s):
            sl.notes_slide.notes_text_frame.text = notes

    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out_path))
    return out_path


def _render_tree_html(node: Any, depth: int, budget: list[int]) -> str:
    if budget[0] <= 0 or depth > MAX_TREE_DEPTH:
        return ""
    budget[0] -= 1
    label = _extract_tree_label(node, "Nhánh")
    children = _as_list(node.get("children")) if isinstance(node, dict) else []
    sub_parts = [
        part
        for child in children
        if budget[0] > 0 and (part := _render_tree_html(child, depth + 1, budget))
    ]
    sub_html = f"<ul>{''.join(sub_parts)}</ul>" if sub_parts else ""
    cls = "v-tree-root" if depth == 0 else ("v-tree-branch" if sub_html else "v-tree-leaf")
    return f"<li class='{cls}'><span>{_esc(label)}</span>{sub_html}</li>"


def _visual_html(vis: dict[str, Any] | None) -> str:
    if not _has_renderable_visual(vis) or not isinstance(vis, dict):
        return ""

    kind = _clean_text(vis.get("kind") or "text").strip().lower()
    caption = _clean_text(vis.get("caption") or "").strip()
    alt_text = _clean_text(vis.get("altText") or vis.get("description") or caption or kind).strip()
    cap_html = f"<figcaption class='v-cap'>{_esc(caption)}</figcaption>" if caption else ""

    inner = ""
    if kind in ("table", "comparison"):
        cols, rows = _extract_table(vis)
        thead = "".join(f"<th>{_esc(c)}</th>" for c in cols)
        tbody = "".join(
            "<tr>" + "".join(f"<td>{_esc(v)}</td>" for v in r) + "</tr>"
            for r in rows
        )
        inner = f"<table class='v-tbl'><thead><tr>{thead}</tr></thead><tbody>{tbody}</tbody></table>"
    elif kind == "timeline":
        items = "".join(f"<li>{_esc(st)}</li>" for st in _extract_steps(vis, kind))
        inner = f"<ul class='v-steps v-timeline'>{items}</ul>"
    elif kind in ("process", "list"):
        items = "".join(f"<li>{_esc(st)}</li>" for st in _extract_steps(vis, kind))
        inner = f"<ol class='v-steps'>{items}</ol>"
    elif kind == "tree":
        spec = _as_dict(vis.get("visualSpec"))
        tree_obj = _as_dict(spec.get("tree"))
        root_lbl = _clean_text(
            tree_obj.get("root") or tree_obj.get("label") or tree_obj.get("title") or ""
        ).strip()
        children = _as_list(tree_obj.get("children"))
        if root_lbl or children:
            budget = [MAX_TREE_NODES]
            if root_lbl:
                tree_items = _render_tree_html({"label": root_lbl, "children": children}, 0, budget)
            else:
                tree_items = "".join(_render_tree_html(c, 0, budget) for c in children)
            inner = f"<ul class='v-tree'>{tree_items}</ul>"
        else:
            nodes, edges = _extract_graph(vis, kind)
            label_map = dict(nodes)
            nd = "".join(f"<div class='v-node'>{_esc(lbl)}</div>" for _, lbl in nodes)
            ed = "".join(
                f"<span>{_esc(label_map.get(a, a))} → {_esc(label_map.get(b, b))}"
                f"{' (' + _esc(elbl) + ')' if elbl else ''}</span>"
                for a, b, elbl in edges
            )
            inner = f"<div class='v-graph'>{nd}<div class='v-edges'>{ed}</div></div>"
    elif kind in ("diagram", "flowchart", "circuit"):
        nodes, edges = _extract_graph(vis, kind)
        label_map = dict(nodes)
        grid_cls = " v-graph-grid" if len(nodes) > 5 else ""
        nd = "".join(f"<div class='v-node'>{_esc(lbl)}</div>" for _, lbl in nodes)
        ed = "".join(
            f"<span>{_esc(label_map.get(a, a))} → {_esc(label_map.get(b, b))}"
            f"{' (' + _esc(elbl) + ')' if elbl else ''}</span>"
            for a, b, elbl in edges
        )
        inner = f"<div class='v-graph{grid_cls}'><div class='v-nodes'>{nd}</div><div class='v-edges'>{ed}</div></div>"
    else:
        body_txt = _clean_text(vis.get("description") or vis.get("altText") or caption or "")
        inner = f"<div class='v-card'><strong>{_esc(kind.upper())}</strong><p>{_esc(body_txt)}</p></div>"

    return f"<figure class='v-fig' aria-label='{_esc(alt_text)}'>{inner}{cap_html}</figure>"


def _palette_css_vars(pal: dict[str, Any]) -> str:
    return (
        f"--bg:{pal['background']};--sf:{pal['surface']};--cb:{pal['calloutBg']};"
        f"--bd:{pal['calloutBorder']};--p:{pal['primary']};--s:{pal['secondary']};"
        f"--t:{pal['text']};--ra:{pal['rowAlt']};--mt:{pal['muted']};"
    )


def build_html(deck: dict[str, Any], out_path: Path, cli_theme: str | None = None) -> Path:
    deck_dict = _as_dict(deck)
    slides = [s for s in _as_list(deck_dict.get("slides")) if isinstance(s, dict)][:MAX_SLIDES]
    pal = resolve_palette(deck_dict, None, cli_theme)
    deck_vars = _palette_css_vars(pal)

    sections: list[str] = []
    for idx, s in enumerate(slides, 1):
        s_pal = resolve_palette(deck_dict, s, cli_theme)
        s_vars = _palette_css_vars(s_pal)
        style_attr = f" style='{s_vars}'" if s_vars != deck_vars else ""

        bullets = "".join(
            f"<li>{_esc(b)}</li>"
            for b in _as_list(s.get("bulletsOnSlide"))
            if _clean_text(b).strip()
        )
        box_parts: list[str] = []
        for key, dl in (("definitionBox", "ĐỊNH NGHĨA CHUẨN"), ("rememberBox", "GHI NHỚ")):
            bx = _as_dict(s.get(key))
            if not bx:
                continue
            body = _clean_text(bx.get("text") or "").strip() or _join_callout_items(bx.get("items"))
            if body:
                lbl = _clean_text(bx.get("label") or dl).strip() or dl
                box_parts.append(f"<div class='callout'><strong>{_esc(lbl)}:</strong> {_esc(body)}</div>")
        boxes = "".join(box_parts)

        mc = _as_dict(s.get("miniCheck"))
        mc_txt = " | ".join(
            _clean_text(x).strip()
            for x in (mc.get("question"), mc.get("answer"), mc.get("hint"))
            if _clean_text(x).strip()
        )
        mc_html = (
            f"<div class='mcq-reveal' hidden><strong>Đáp án / Gợi ý (R):</strong> {_esc(mc_txt)}</div>"
            if mc_txt
            else ""
        )

        vis = s.get("visual") if isinstance(s.get("visual"), dict) else None
        has_vis = _has_renderable_visual(vis)
        if has_vis:
            body_html = (
                f"<div class='s-body'><div class='s-col'><ul>{bullets}</ul>{boxes}{mc_html}</div>"
                f"<div class='s-vis'>{_visual_html(vis)}</div></div>"
            )
        else:
            body_html = (
                f"<div class='s-body s-single'><div class='s-col'><ul>{bullets}</ul>{boxes}{mc_html}</div></div>"
            )

        srcs = "; ".join(
            _clean_text(x).strip()
            for x in _as_list(s.get("sources"))
            if _clean_text(x).strip()
        )
        slide_num = _clean_text(s.get("slideNumber", idx))
        sections.append(
            f"<section class='slide{' active' if idx == 1 else ''}'{style_attr}>"
            f"<header class='s-hdr'><h1>{_esc(s.get('title') or f'Slide {idx}')}</h1><span>{_esc(slide_num)}</span></header>"
            f"{body_html}"
            f"<footer class='src'>{('Nguồn: ' + _esc(srcs)) if srcs else ''}</footer>"
            f"<aside class='notes' hidden>{_esc(_compose_notes(s)).replace(chr(10), '<br>')}</aside>"
            f"</section>"
        )

    inline_js = (
        "const S=[...document.querySelectorAll('.slide')],ct=document.getElementById('ct'),blk=document.getElementById('blk');let i=0;"
        "function show(n){if(!S.length)return;S[i].classList.remove('active');i=(n+S.length)%S.length;S[i].classList.add('active');ct.textContent=`${i+1}/${S.length}`;}"
        "document.getElementById('pv').onclick=()=>show(i-1);document.getElementById('nx').onclick=()=>show(i+1);"
        "blk.onclick=()=>{blk.hidden=true;};"
        "addEventListener('keydown',ev=>{const k=ev.key.toLowerCase();"
        "if(ev.key==='Escape'){if(!blk.hidden){blk.hidden=true;return;}const a=S[i]?.querySelector('.notes');if(a&&!a.hidden)a.hidden=true;return;}"
        "if(!blk.hidden){if(k==='b'){blk.hidden=true;}return;}"
        "if(ev.key==='ArrowRight'||ev.key===' ')show(i+1);else if(ev.key==='ArrowLeft')show(i-1);"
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
        ".deck{width:min(96vw,calc((100vh - 96px) * 16 / 9),1280px);aspect-ratio:16/9;background:var(--bg);position:relative;overflow:hidden;border-radius:8px}"
        ".slide{display:none;flex-direction:column;height:100%;padding:26px 28px 34px;gap:12px;background:var(--bg);color:var(--t)}.slide.active{display:flex}"
        ".s-hdr{background:var(--p);color:#fff;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;border-radius:6px}.s-hdr h1{margin:0;font-size:clamp(18px,2.1vw,26px)}"
        ".s-body{flex:1;display:grid;grid-template-columns:1fr 1.1fr;gap:18px;min-height:0;overflow:auto}.s-body.s-single{grid-template-columns:1fr}"
        ".s-col ul{margin:0;padding-left:20px;line-height:1.48;font-size:clamp(14px,1.4vw,19px)}"
        ".callout,.mcq-reveal{margin-top:10px;padding:10px 14px;background:var(--cb);border-left:4px solid var(--bd);border-radius:4px;font-size:14px}"
        ".v-fig{margin:0;display:flex;flex-direction:column;gap:6px}.v-cap{font-size:12px;font-style:italic;color:var(--mt);text-align:center}"
        ".v-tbl{width:100%;border-collapse:collapse;font-size:13px}.v-tbl th{background:var(--p);color:#fff;padding:7px 8px;text-align:left}.v-tbl td{padding:6px 8px;border:1px solid var(--s)}.v-tbl tr:nth-child(even) td{background:var(--ra)}"
        ".v-steps{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:7px}.v-steps.v-timeline{list-style:none;padding-left:0}"
        ".v-steps li,.v-node,.v-card{background:var(--sf);border:1px solid var(--bd);padding:7px 11px;border-radius:6px;font-size:13.5px}"
        ".v-graph{display:flex;flex-direction:column;gap:8px}.v-nodes{display:flex;flex-direction:column;gap:7px}.v-graph-grid .v-nodes{display:grid;grid-template-columns:1fr 1fr;gap:7px}"
        ".v-edges{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;color:var(--mt)}"
        ".v-tree,.v-tree ul{list-style:none;margin:0;padding-left:16px;display:flex;flex-direction:column;gap:5px}.v-tree{padding-left:0}"
        ".v-tree li>span{display:inline-block;background:var(--sf);border:1px solid var(--bd);padding:5px 10px;border-radius:6px;font-size:13px}"
        ".v-tree-root>span{background:var(--p);color:#fff;font-weight:700}.v-tree-leaf>span{border-color:var(--s)}"
        ".src{font-size:12px;color:var(--mt)}"
        ".notes{position:absolute;inset:auto 28px 42px 28px;max-height:36%;overflow:auto;background:var(--cb);color:var(--t);border:1px solid var(--bd);padding:12px;border-radius:6px;font-size:13px}"
        ".bar{position:absolute;right:28px;bottom:8px;display:flex;gap:8px;align-items:center;font-size:12px;color:var(--mt)}.bar button{background:var(--sf);color:var(--t);border:1px solid var(--s);border-radius:4px;padding:2px 8px;cursor:pointer}"
        "#blk{position:fixed;inset:0;background:#000;z-index:99;cursor:pointer}"
        f"</style></head><body><main class='deck'>{''.join(sections)}"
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
    deck = json.loads(args.input.read_text(encoding="utf-8"))
    build_pptx(deck, args.output or args.input.with_suffix(".pptx"), cli_theme=args.theme)
    if args.html:
        build_html(deck, args.html, cli_theme=args.theme)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

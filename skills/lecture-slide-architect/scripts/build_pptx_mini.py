#!/usr/bin/env python3
"""Zero-internet PPTX & offline HTML builder for Lecture Slide Architect v6.0.

CLI: python3 build_pptx_mini.py <deck.json> [-o output.pptx] [--html output.html] [--theme education]
"""
from __future__ import annotations

import argparse
import html
import io
import json
from pathlib import Path
from typing import Any

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

THEMES: dict[str, dict[str, str]] = {
    "education": {"primary": "#2E5266", "secondary": "#6E8898", "accent": "#9FB1BC", "text": "#2C3E50", "background": "#FFFFFF"},
    "dark": {"primary": "#3B82F6", "secondary": "#6366F1", "accent": "#4ECDC4", "text": "#F9FAFB", "background": "#121820"},
    "corporate": {"primary": "#1A365D", "secondary": "#2D4A6F", "accent": "#4299E1", "text": "#1A202C", "background": "#FFFFFF"},
    "modern": {"primary": "#6366F1", "secondary": "#8B5CF6", "accent": "#EC4899", "text": "#1F2937", "background": "#FFFFFF"},
    "nature": {"primary": "#059669", "secondary": "#10B981", "accent": "#34D399", "text": "#064E3B", "background": "#FFFFFF"},
    "minimal": {"primary": "#374151", "secondary": "#6B7280", "accent": "#9CA3AF", "text": "#111827", "background": "#FFFFFF"},
    "engineering": {"primary": "#2563EB", "secondary": "#3B82F6", "accent": "#F59E0B", "text": "#1E3A8A", "background": "#FFFFFF"},
}
FONT_MAIN = "DejaVu Sans"


def _hex(val: Any, fallback: str) -> str:
    s = str(val or "").strip().lstrip("#")
    s = "".join(c * 2 for c in s) if len(s) == 3 else s
    return f"#{s.upper()}" if len(s) == 6 and all(c in "0123456789abcdefABCDEF" for c in s) else fallback


def _rgb(color: str) -> RGBColor:
    h = _hex(color, "#2E5266")[1:]
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _esc(val: Any) -> str:
    return html.escape(str(val), quote=True)


def resolve_palette(deck: dict[str, Any], slide: dict[str, Any] | None = None, cli_theme: str | None = None) -> dict[str, Any]:
    pal: dict[str, Any] = dict(THEMES.get((cli_theme or deck.get("theme") or "education").strip().lower(), THEMES["education"]))
    if not cli_theme:
        for src in (deck.get("colorPalette"), (deck.get("defaultStyle") or {}).get("colorPalette"), ((slide or {}).get("style") or {}).get("colorPalette")):
            if isinstance(src, dict):
                for k in ("primary", "secondary", "accent", "text", "background"):
                    if src.get(k):
                        pal[k] = _hex(src[k], pal[k])
    bg = _hex(pal["background"], "#FFFFFF")[1:]
    dark = (0.299 * int(bg[0:2], 16) + 0.587 * int(bg[2:4], 16) + 0.114 * int(bg[4:6], 16)) < 120.0
    pal.update(
        isDark=dark, surface="#1B2430" if dark else "#F4F7F9", calloutBg="#1E293B" if dark else "#EEF3F7",
        calloutBorder=pal["accent"] if dark else pal["primary"], rowAlt="#243041" if dark else "#F2F6F9",
        rowEven="#1B2430" if dark else "#FFFFFF", muted="#94A3B8" if dark else pal["secondary"],
    )
    return pal


def _extract_table(visual: dict[str, Any]) -> tuple[list[str], list[list[str]]]:
    spec = visual.get("visualSpec") or {}
    tbl = spec.get("table") if isinstance(spec.get("table"), dict) else {}
    if tbl:
        cols = [str(c) for c in (tbl.get("columns") or tbl.get("headers") or [])]
        rows = [[str(v) for v in (r if isinstance(r, list) else [r])] for r in (tbl.get("rows") or [])]
        if cols or rows:
            n = max(len(cols), max((len(r) for r in rows), default=0), 1)
            return (cols + [f"Cột {i + 1}" for i in range(len(cols), n)])[:n], [(r + [""] * n)[:n] for r in rows] or [[""] * n]
    comp = spec.get("comparison") if isinstance(spec.get("comparison"), dict) else {}
    if comp:
        items = [it for it in (comp.get("items") or []) if isinstance(it, dict)]
        if items:
            feats = [str(f) for f in (comp.get("features") or [])] or list(dict.fromkeys(k for it in items for k in (it.get("features") or {})))
            cols = ["Tiêu chí"] + [str(it.get("name") or f"Mục {i + 1}") for i, it in enumerate(items)]
            return cols, [[f] + [str((it.get("features") or {}).get(f, "")) for it in items] for f in feats] or [["Nội dung"] + [""] * len(items)]
        if comp.get("columns") or comp.get("rows"):
            return _extract_table({"visualSpec": {"table": comp}})
    labels = [str(x) for x in (visual.get("mustIncludeLabels") or [])]
    return ["Thành phần", "Mô tả"], ([[lb, ""] for lb in labels[:6]] if labels else [["Nội dung", str(visual.get("description") or "")]])


def _extract_steps(visual: dict[str, Any], kind: str) -> list[str]:
    spec = visual.get("visualSpec") or {}
    raw = (spec.get("process") or {}).get("steps") if kind == "process" else (spec.get("timeline") or {}).get("events") if kind == "timeline" else (spec.get("list") or {}).get("items")
    out = [
        (f"{it['period']}: {', '.join(str(x) for x in it.get('items') or [])}" if "period" in it and it.get("items") else str(it.get("period") or it.get("label") or it.get("title") or it.get("name") or it.get("text") or ""))
        if isinstance(it, dict) else str(it)
        for it in (raw or [])
    ]
    return [s for s in out if s.strip()] or [str(x) for x in (visual.get("mustIncludeLabels") or [])][:5] or [str(visual.get("description") or kind.upper())]


def _extract_graph(visual: dict[str, Any], kind: str) -> tuple[list[tuple[str, str]], list[tuple[str, str, str]]]:
    spec, nodes, edges = visual.get("visualSpec") or {}, [], []
    if kind in ("diagram", "flowchart"):
        obj = spec.get(kind) or spec.get("diagram") or spec.get("flowchart") or {}
        nodes = [(str(nd.get("id") or f"N{i}"), str(nd.get("label") or nd.get("id") or f"N{i}")) if isinstance(nd, dict) else (f"N{i}", str(nd)) for i, nd in enumerate(obj.get("nodes") or [])]
        edges = [(str(e.get("from", "")), str(e.get("to", "")), str(e.get("label", ""))) for e in (obj.get("edges") or []) if isinstance(e, dict)]
        if not nodes and obj.get("steps"):
            nodes = [(f"S{i}", str(s)) for i, s in enumerate(obj["steps"])]
            edges = [(f"S{i}", f"S{i + 1}", "") for i in range(len(nodes) - 1)]
    elif kind == "tree" and isinstance(spec.get("tree"), dict) and spec["tree"].get("root"):
        nodes = [("ROOT", str(spec["tree"]["root"]))] + [(f"C{i}", str(c.get("label") or c.get("name") or c) if isinstance(c, dict) else str(c)) for i, c in enumerate(spec["tree"].get("children") or [])]
        edges = [("ROOT", nid, "") for nid, _ in nodes[1:]]
    elif kind == "circuit":
        comps = (spec.get("circuit") or {}).get("components") or []
        nodes = [(f"K{i}", f"{c.get('label', c.get('kind', ''))} ({c['value']})" if isinstance(c, dict) and c.get("value") else str(c.get("label", c) if isinstance(c, dict) else c)) for i, c in enumerate(comps)]
        edges = [(f"K{i}", f"K{i + 1}", "") for i in range(len(nodes) - 1)]
    if not nodes:
        labels = [str(x) for x in (visual.get("mustIncludeLabels") or [])][:5]
        nodes = [(f"L{i}", lb) for i, lb in enumerate(labels)] or [("N0", str(visual.get("description") or kind.upper()))]
        edges = [(f"L{i}", f"L{i + 1}", "") for i in range(len(nodes) - 1)]
    return nodes[:6], edges[:8]


def _render_matplotlib_png(kind: str, nodes: list[tuple[str, str]], edges: list[tuple[str, str, str]], pal: dict[str, Any]) -> bytes | None:
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        from matplotlib.patches import FancyBboxPatch
    except Exception:
        return None
    plt.rcParams["font.sans-serif"] = [FONT_MAIN, "Arial", "sans-serif"]
    fig, ax = plt.subplots(figsize=(6.4, 4.4), dpi=180)
    fig.patch.set_facecolor(pal["surface"])
    ax.set(facecolor=pal["surface"], xlim=(0, 10), ylim=(0, 10))
    ax.axis("off")
    n, pos = max(len(nodes), 1), {}
    for idx, (nid, label) in enumerate(nodes):
        y, x = (8.4 - idx * (7.2 / max(n - 1, 1)) if n > 1 else 5.0), (5.0 if n <= 4 else (2.7 if idx % 2 == 0 else 7.3))
        pos[nid] = (x, y)
        ax.add_patch(FancyBboxPatch((x - 2.3, y - 0.55), 4.6, 1.1, boxstyle="round,pad=0.15", facecolor=pal["primary"] if idx == 0 else pal["calloutBg"], edgecolor=pal["calloutBorder"], linewidth=1.6))
        ax.text(x, y, label[:44], ha="center", va="center", fontsize=10, fontweight="bold" if idx == 0 else "normal", color="#FFFFFF" if idx == 0 else pal["text"])
    for src, dst, lbl in edges:
        if src in pos and dst in pos:
            (x1, y1), (x2, y2) = pos[src], pos[dst]
            ax.annotate("", xy=(x2, y2 + (0.58 if y2 < y1 else -0.58)), xytext=(x1, y1 + (-0.58 if y2 < y1 else 0.58)), arrowprops={"arrowstyle": "->", "color": pal["secondary"], "lw": 1.6})
            if lbl:
                ax.text((x1 + x2) / 2 + 0.25, (y1 + y2) / 2, lbl[:24], fontsize=8.5, color=pal["text"])
    buf = io.BytesIO()
    fig.savefig(buf, format="png", bbox_inches="tight", facecolor=pal["surface"])
    plt.close(fig)
    return buf.getvalue()


def _compose_notes(slide: dict[str, Any]) -> str:
    parts = [str(slide["speakerNotes"]).strip()] if slide.get("speakerNotes") else []
    if slide.get("notesElaboration"):
        parts.append("Diễn giải:\n" + "\n".join(f"- {x}" for x in slide["notesElaboration"]))
    if slide.get("guidingQuestions"):
        parts.append("Câu hỏi gợi mở:\n" + "\n".join(f"- {q.get('question', q)}" if isinstance(q, dict) else f"- {q}" for q in slide["guidingQuestions"]))
    if slide.get("commonMistakes"):
        parts.append("Lỗi thường gặp:\n" + "\n".join(f"- {m}" for m in slide["commonMistakes"]))
    mc = slide.get("miniCheck") if isinstance(slide.get("miniCheck"), dict) else {}
    if mc.get("question") or mc.get("answer"):
        parts.append("\n".join(x for x in (f"Kiểm tra nhanh: {mc['question']}" if mc.get("question") else "", f"Đáp án: {mc['answer']}" if mc.get("answer") else "", f"Gợi ý: {mc['hint']}" if mc.get("hint") else "") if x))
    if slide.get("selfReadingHint") and slide.get("selfReadingNote"):
        parts.append(f"Tự học: {slide['selfReadingNote']}")
    if slide.get("sources"):
        parts.append("Nguồn: " + "; ".join(str(s) for s in slide["sources"]))
    return "\n\n".join(p for p in parts if p)


def _style_tf(tf: Any, text: str, size: float, color: str, bold: bool = False, align: Any = PP_ALIGN.LEFT) -> None:
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text, p.alignment = text, align
    p.font.name, p.font.size, p.font.bold, p.font.color.rgb = FONT_MAIN, Pt(size), bold, _rgb(color)


def _box(sl: Any, shape: Any, rect: tuple[float, float, float, float], fill: str, border: str | None = None) -> Any:
    s = sl.shapes.add_shape(shape, *(Inches(v) for v in rect))
    s.fill.solid()
    s.fill.fore_color.rgb = _rgb(fill)
    if border:
        s.line.color.rgb = _rgb(border)
    else:
        s.line.fill.background()
    return s


def _add_visual_pptx(sl: Any, visual: dict[str, Any], pal: dict[str, Any], rect: tuple[float, float, float, float]) -> None:
    x, y, w, h = rect
    kind = str(visual.get("kind") or "text").lower()
    if kind in ("table", "comparison"):
        cols, rows = _extract_table(visual)
        tbl = sl.shapes.add_table(len(rows) + 1, len(cols), Inches(x), Inches(y), Inches(w), Inches(min(h, 0.55 * (len(rows) + 1) + 0.25))).table
        for c, txt in enumerate(cols):
            tbl.cell(0, c).fill.solid()
            tbl.cell(0, c).fill.fore_color.rgb = _rgb(pal["primary"])
            _style_tf(tbl.cell(0, c).text_frame, txt, 13, "#FFFFFF", bold=True)
        for ri, row in enumerate(rows):
            bg = pal["rowAlt"] if ri % 2 else pal["rowEven"]
            for ci, val in enumerate(row):
                tbl.cell(ri + 1, ci).fill.solid()
                tbl.cell(ri + 1, ci).fill.fore_color.rgb = _rgb(bg)
                _style_tf(tbl.cell(ri + 1, ci).text_frame, val, 12, pal["text"])
        return
    if kind in ("process", "timeline", "list"):
        steps = _extract_steps(visual, kind)[:5]
        sh = min(0.75, (h - 0.15 * max(len(steps) - 1, 0)) / max(len(steps), 1))
        for i, txt in enumerate(steps):
            sy = y + i * (sh + 0.16)
            _style_tf(_box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x, sy, w, sh), pal["primary"] if i == 0 else pal["calloutBg"], pal["calloutBorder"]).text_frame, f"{i + 1}. {txt}" if kind != "timeline" else txt, 13, "#FFFFFF" if i == 0 else pal["text"], bold=(i == 0))
            if kind != "list" and i < len(steps) - 1:
                _box(sl, MSO_SHAPE.DOWN_ARROW, (x + w / 2 - 0.15, sy + sh + 0.02, 0.3, 0.12), pal["secondary"])
        return
    if kind in ("diagram", "flowchart", "tree", "circuit"):
        nodes, edges = _extract_graph(visual, kind)
        if png := _render_matplotlib_png(kind, nodes, edges, pal):
            sl.shapes.add_picture(io.BytesIO(png), Inches(x), Inches(y), width=Inches(w), height=Inches(min(h, 4.4)))
            return
        _box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, rect, pal["surface"], pal["secondary"])
        nh = min(0.65, (h - 0.65) / max(len(nodes), 1) - 0.12)
        for i, (_, lbl) in enumerate(nodes[:5]):
            _style_tf(_box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, (x + 0.25, y + 0.35 + i * (nh + 0.14), w - 0.5, max(nh, 0.38)), pal["primary"] if i == 0 else pal["calloutBg"], pal["calloutBorder"]).text_frame, lbl, 12.5, "#FFFFFF" if i == 0 else pal["text"], bold=(i == 0), align=PP_ALIGN.CENTER)
        return
    _style_tf(_box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, rect, pal["surface"], pal["secondary"]).text_frame, f"[{kind.upper()}]\n{visual.get('caption') or visual.get('description') or visual.get('altText') or kind.upper()}", 14, pal["text"], align=PP_ALIGN.CENTER)


def build_pptx(deck: dict[str, Any], out_path: Path, cli_theme: str | None = None) -> Path:
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
    for idx, s in enumerate(deck.get("slides") or [], 1):
        pal, sl = resolve_palette(deck, s, cli_theme), prs.slides.add_slide(prs.slide_layouts[6])
        sl.background.fill.solid()
        sl.background.fill.fore_color.rgb = _rgb(pal["background"])
        stype, title_txt, bullets = str(s.get("type") or "concept"), str(s.get("title") or f"Slide {idx}"), [str(b) for b in (s.get("bulletsOnSlide") or [])]
        if stype in ("title", "section", "session_divider"):
            _style_tf(_box(sl, MSO_SHAPE.RECTANGLE, (0.42, 1.4, 12.5, 2.1), pal["primary"]).text_frame, title_txt, 34, "#FFFFFF", bold=True, align=PP_ALIGN.CENTER)
            if bullets:
                _style_tf(sl.shapes.add_textbox(Inches(1.0), Inches(3.9), Inches(11.3), Inches(2.4)).text_frame, "\n".join(f"• {b}" for b in bullets), 18, pal["text"], align=PP_ALIGN.CENTER)
        else:
            _style_tf(_box(sl, MSO_SHAPE.RECTANGLE, (0.42, 0.36, 12.5, 0.85), pal["primary"]).text_frame, title_txt, 22, "#FFFFFF", bold=True)
            vis = s.get("visual") if isinstance(s.get("visual"), dict) else None
            lw, yc = (5.65 if vis else 12.4), 1.4
            both_boxes = bool(s.get("definitionBox") and s.get("rememberBox"))
            if bullets:
                bh = 2.85 if both_boxes else (3.35 if (s.get("definitionBox") or s.get("rememberBox")) else 4.9)
                tf = sl.shapes.add_textbox(Inches(0.45), Inches(yc), Inches(lw), Inches(bh)).text_frame
                tf.word_wrap = True
                for bi, btxt in enumerate(bullets):
                    p = tf.paragraphs[0] if bi == 0 else tf.add_paragraph()
                    p.text, p.space_after, p.font.name, p.font.size, p.font.color.rgb = f"• {btxt}", Pt(6), FONT_MAIN, Pt(15.5), _rgb(pal["text"])
                yc += bh + 0.12
            ch = 0.92 if both_boxes else 1.15
            for key, dl in (("definitionBox", "ĐỊNH NGHĨA CHUẨN"), ("rememberBox", "GHI NHỚ")):
                bx = s.get(key)
                body = (bx.get("text") or "; ".join(str(x) for x in (bx.get("items") or []))) if isinstance(bx, dict) else ""
                if body:
                    _style_tf(_box(sl, MSO_SHAPE.ROUNDED_RECTANGLE, (0.45, min(yc, 5.75), lw, ch), pal["calloutBg"], pal["calloutBorder"]).text_frame, f"{bx.get('label') or dl}: {body}", 12, pal["text"])
                    yc += ch + 0.12
            if vis:
                _add_visual_pptx(sl, vis, pal, (6.35, 1.42, 6.52, 5.15))
        srcs = [str(x) for x in (s.get("sources") or []) if str(x).strip()]
        if srcs and stype not in ("title", "session_divider"):
            _style_tf(sl.shapes.add_textbox(Inches(0.45), Inches(6.9), Inches(11.3), Inches(0.36)).text_frame, "Nguồn: " + "; ".join(srcs), 10.5, pal["muted"])
        _style_tf(sl.shapes.add_textbox(Inches(12.0), Inches(6.9), Inches(0.9), Inches(0.36)).text_frame, str(s.get("slideNumber", idx)), 11, pal["muted"], align=PP_ALIGN.RIGHT)
        if notes := _compose_notes(s):
            sl.notes_slide.notes_text_frame.text = notes
    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out_path))
    return out_path


def _visual_html(vis: dict[str, Any] | None) -> str:
    if not isinstance(vis, dict):
        return ""
    kind = str(vis.get("kind") or "text").lower()
    if kind in ("table", "comparison"):
        cols, rows = _extract_table(vis)
        return f"<table class='v-tbl'><thead><tr>{''.join(f'<th>{_esc(c)}</th>' for c in cols)}</tr></thead><tbody>{''.join('<tr>' + ''.join(f'<td>{_esc(v)}</td>' for v in r) + '</tr>' for r in rows)}</tbody></table>"
    if kind in ("process", "timeline", "list"):
        return "<ol class='v-steps'>" + "".join(f"<li>{_esc(st)}</li>" for st in _extract_steps(vis, kind)) + "</ol>"
    if kind in ("diagram", "flowchart", "tree", "circuit"):
        nodes, edges = _extract_graph(vis, kind)
        nd = "".join(f"<div class='v-node'>{_esc(lbl)}</div>" for _, lbl in nodes)
        ed = "".join(f"<span>{_esc(a)} → {_esc(b)}{' (' + _esc(elbl) + ')' if elbl else ''}</span>" for a, b, elbl in edges)
        return f"<div class='v-graph'>{nd}<div class='v-edges'>{ed}</div></div>"
    return f"<div class='v-card'><strong>{_esc(kind.upper())}</strong><p>{_esc(vis.get('caption') or vis.get('description') or vis.get('altText') or '')}</p></div>"


def build_html(deck: dict[str, Any], out_path: Path, cli_theme: str | None = None) -> Path:
    slides = deck.get("slides") or []
    pal = resolve_palette(deck, slides[0] if slides else None, cli_theme)
    sections = []
    for idx, s in enumerate(slides, 1):
        bullets = "".join(f"<li>{_esc(b)}</li>" for b in (s.get("bulletsOnSlide") or []))
        boxes = "".join(f"<div class='callout'><strong>{_esc(s[k].get('label') or dl)}:</strong> {_esc(s[k].get('text') or '; '.join(str(x) for x in (s[k].get('items') or [])))}</div>" for k, dl in (("definitionBox", "ĐỊNH NGHĨA CHUẨN"), ("rememberBox", "GHI NHỚ")) if isinstance(s.get(k), dict) and (s[k].get("text") or s[k].get("items")))
        mc = s.get("miniCheck") if isinstance(s.get("miniCheck"), dict) else {}
        mc_txt = " | ".join(str(x) for x in (mc.get("question"), mc.get("answer"), mc.get("hint")) if x)
        mc_html = f"<div class='mcq-reveal' hidden><strong>Đáp án / Gợi ý (R):</strong> {_esc(mc_txt)}</div>" if mc_txt else ""
        srcs = "; ".join(str(x) for x in (s.get("sources") or []) if str(x).strip())
        sections.append(f"<section class='slide{' active' if idx == 1 else ''}'><header class='s-hdr'><h1>{_esc(s.get('title') or f'Slide {idx}')}</h1><span>{idx}</span></header><div class='s-body'><div class='s-col'><ul>{bullets}</ul>{boxes}{mc_html}</div><div>{_visual_html(s.get('visual'))}</div></div><footer class='src'>{('Nguồn: ' + _esc(srcs)) if srcs else ''}</footer><aside class='notes' hidden>{_esc(_compose_notes(s)).replace(chr(10), '<br>')}</aside></section>")
    doc = (
        f"<!doctype html><html lang='vi'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
        "<meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;\">"
        f"<title>{_esc(deck.get('deckName') or 'Bài giảng')}</title><style>"
        f":root{{--bg:{pal['background']};--sf:{pal['surface']};--cb:{pal['calloutBg']};--bd:{pal['calloutBorder']};--p:{pal['primary']};--s:{pal['secondary']};--t:{pal['text']};--ra:{pal['rowAlt']};}}"
        "*{box-sizing:border-box}body{margin:0;background:#0b0f14;color:var(--t);font-family:'Segoe UI','Roboto','DejaVu Sans',system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}"
        ".deck{width:min(96vw,1280px);aspect-ratio:16/9;background:var(--bg);position:relative;overflow:hidden}.slide{display:none;flex-direction:column;height:100%;padding:30px;gap:14px}.slide.active{display:flex}"
        ".s-hdr{background:var(--p);color:#fff;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;border-radius:6px}.s-hdr h1{margin:0;font-size:clamp(18px,2.2vw,28px)}"
        ".s-body{flex:1;display:grid;grid-template-columns:1fr 1.1fr;gap:20px;overflow:auto}.s-col ul{margin:0;padding-left:20px;line-height:1.5;font-size:clamp(14px,1.4vw,19px)}"
        ".callout,.mcq-reveal{margin-top:10px;padding:10px 14px;background:var(--cb);border-left:4px solid var(--bd);border-radius:4px;font-size:14px}"
        ".v-tbl{width:100%;border-collapse:collapse;font-size:13px}.v-tbl th{background:var(--p);color:#fff;padding:8px;text-align:left}.v-tbl td{padding:7px 8px;border:1px solid var(--s)}.v-tbl tr:nth-child(even) td{background:var(--ra)}"
        ".v-steps{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px}.v-steps li,.v-node,.v-card{background:var(--sf);border:1px solid var(--bd);padding:8px 12px;border-radius:6px;font-size:14px}"
        ".v-graph{display:flex;flex-direction:column;gap:8px}.v-edges{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;color:var(--s)}.src{font-size:12px;color:var(--s)}"
        ".notes{position:absolute;inset:auto 30px 44px 30px;max-height:36%;overflow:auto;background:var(--cb);color:var(--t);border:1px solid var(--bd);padding:12px;border-radius:6px;font-size:13px}"
        ".bar{position:absolute;right:30px;bottom:8px;display:flex;gap:8px;font-size:12px;color:var(--s)}.bar button{background:var(--sf);color:var(--t);border:1px solid var(--s);border-radius:4px;padding:2px 8px;cursor:pointer}#blk{position:fixed;inset:0;background:#000;z-index:99}"
        f"</style></head><body><main class='deck'>{''.join(sections)}<div class='bar'><button id='pv'>◀</button><span id='ct'></span><button id='nx'>▶</button><span>N:Notes F:Full B:Black R:Reveal</span></div></main><div id='blk' hidden></div><script>"
        "const S=[...document.querySelectorAll('.slide')],ct=document.getElementById('ct'),blk=document.getElementById('blk');let i=0;"
        "function show(n){if(!S.length)return;S[i].classList.remove('active');i=(n+S.length)%S.length;S[i].classList.add('active');ct.textContent=`${i+1}/${S.length}`;}"
        "document.getElementById('pv').onclick=()=>show(i-1);document.getElementById('nx').onclick=()=>show(i+1);"
        "addEventListener('keydown',ev=>{const k=ev.key.toLowerCase();if(ev.key==='ArrowRight'||ev.key===' ')show(i+1);else if(ev.key==='ArrowLeft')show(i-1);"
        "else if(k==='n'){const a=S[i]?.querySelector('.notes');if(a)a.hidden=!a.hidden;}else if(k==='r'){const m=S[i]?.querySelector('.mcq-reveal');if(m)m.hidden=!m.hidden;}"
        "else if(k==='b'){blk.hidden=!blk.hidden;}else if(k==='f'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();}});show(0);</script></body></html>"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(doc, encoding="utf-8")
    return out_path


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Build 16:9 PPTX & zero-CDN offline HTML from Universal Slide JSON.")
    ap.add_argument("input", type=Path, help="Stage 4A Universal JSON deck")
    ap.add_argument("-o", "--output", type=Path, default=None, help="Output .pptx path")
    ap.add_argument("--html", type=Path, default=None, help="Optional zero-CDN offline .html path")
    ap.add_argument("--theme", type=str, default=None, choices=sorted(THEMES.keys()), help="Optional theme override")
    args = ap.parse_args(argv)
    deck = json.loads(args.input.read_text(encoding="utf-8"))
    build_pptx(deck, args.output or args.input.with_suffix(".pptx"), cli_theme=args.theme)
    if args.html:
        build_html(deck, args.html, cli_theme=args.theme)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

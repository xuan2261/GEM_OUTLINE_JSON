# UNIVERSAL JSON → BANANA-READY JSON (Mapping Guide) v4.5.1

> **Summary:** Universal JSON (25 canonical types, 11 visual kinds) → Banana JSON (4 types, archived compat) mapping rules.

**Version:** 4.5.1 | **Updated:** 2026-12-05 | **Synced with MASTER_SPEC:** ✓

Mục tiêu: chuyển Universal JSON (Stage 4A) sang **Banana-ready JSON** (Stage 4B) cho Nano Banana JSON mode. *(Gợi ý hiện đại 2026: để xuất Google Slides/PPTX miễn phí, dùng quy trình **2 bước Gem → Gemini Canvas** từ dàn ý đã chốt `Pending = 0`; hoặc chạy **Stage 3.5 `EDU_DS_V1_MINI`** trong `02_PROMPTS.md` cho Google Slides AI.)*

---

## A) Đầu vào (Universal JSON — Stage 4A)
- Core: `slideNumber`, `title`, `type` (25 canonical §9), `session`, `section`, `coveredKUs[]`, `objective`
- Text: `bulletsOnSlide[]` (4–6 cho Core/Closing Level 2–3; 0–6 [ưu tiên 0–3 mở đầu/phân cách] cho 13 Level 1 types; 10–16 từ), `notesElaboration[]` (20–35 từ/bullet), `speakerNotes` (80–120 từ văn nói), `sources[]`
- Visual: `mode`, `criticality`, `sourceAnchor`, `kind` (11 canonical §11), `description`, `renderDescription` *(ưu tiên)*, `altText`, `mustIncludeLabels`, `mustNotInclude`, `allowedSymbols`, `visualSpec` *(dữ liệu cấu trúc hoạt động cho 9 structured kinds trong `json2slides` / `build_pptx_mini.py` — lược bỏ khi xuất sang Banana JSON)*

---

## B) Banana-ready Schema (Đầu ra an toàn)
```json
{
  "slideNumber": 1,
  "type": "title|content|summary|quiz",
  "title": "…",
  "mainPoints": ["…"],
  "visualization": {
    "type": "diagram|table|flow|timeline|process|image",
    "description": "renderDescription (ưu tiên) hoặc WHAT/SOURCE/MODE/LOCK/SPEC/ALT"
  },
  "speakerNotes": "… (script văn nói 80–120 từ + elaboration nếu cần)",
  "sources": ["<file> – mục/trang …"],
  "colors": { "background": "#FFFFFF", "title": "#2E5266", "text": "#2C3E50", "accent": "#9FB1BC" }
}
```

> Nhét VISUAL LOCK vào `visualization.description` vì hầu hết add-on chỉ đọc `visualization.type` và `visualization.description`.

---

## C) Quy tắc Mapping chi tiết

### C.0 Ánh xạ đầy đủ 25 Canonical Slide Types (§9) → 4 Banana Types

| Universal `type` (§9) | Banana `type` | Nhóm / Ghi chú |
|-----------------------|---------------|----------------|
| `title` | `title` | Opening — Tiêu đề chính |
| `session_divider` | `title` | Opening — Phân cách Buổi 2+ |
| `section` | `title` | Core — Tiêu đề section mới |
| `hook` | `content` | Opening — Tình huống mở đầu |
| `outcomes` | `content` | Opening — Chuẩn đầu ra |
| `agenda` | `content` | Opening — Dàn ý tổng quan |
| `purpose` | `content` | Session — Mục đích buổi học |
| `concept` | `content` | Core — Khái niệm + boxes |
| `diagram` | `content` | Core — Sơ đồ kỹ thuật |
| `table` | `content` | Core — Bảng dữ liệu |
| `comparison` | `content` | Core — So sánh 2+ đối tượng |
| `mechanism` | `content` | Core — Cơ chế / nguyên lý |
| `example` | `content` | Core — Ví dụ minh họa |
| `application` | `content` | Core — Ứng dụng thực tế |
| `tool` | `content` | Core — Công cụ / phần mềm |
| `workflow` | `content` | Core — Quy trình làm việc |
| `appendix` | `content` | Closing — Phụ lục kỹ thuật |
| `check_previous_essay` | `quiz` | Session — Tự luận lên bảng (**TRƯỚC** MCQ) |
| `check_previous_mcq` | `quiz` | Session — Trắc nghiệm (**SAU** Essay) |
| `exercise` | `quiz` | Interactive — Bài tập thực hành |
| `quiz` | `quiz` | Interactive — Checkpoint nhanh |
| `recap` | `summary` | Closing — Tóm tắt cuối section |
| `conclusion_guidance` | `summary` | Closing — Kết luận + tự học cuối buổi |
| `summary` | `summary` | Closing — Tóm tắt toàn bài |
| `references` | `summary` | Closing — Tài liệu tham khảo |

*(Tổng: 3 `title` + 14 `content` + 4 `quiz` + 4 `summary` = **25 canonical types**.)*

### C.1 `mainPoints`
- Lấy từ `bulletsOnSlide[]` (4–6 bullets cho Core/Closing Level 2–3; 0–6 [ưu tiên 0–3 mở đầu/phân cách] cho 13 Level 1 types; 10–16 từ/bullet); chi tiết đưa vào `speakerNotes`.

### C.2 `visualization.type` (11 Canonical `visual.kind` → 6 Banana types)
- `diagram`, `circuit`, `tree` → `diagram`
- `flowchart` → `flow`
- `table`, `comparison` → `table`
- `timeline` → `timeline`
- `process` → `process`
- `image` → `image`
- `list`, `text` → `diagram` (trình bày khối/danh sách trực quan)

### C.3 `visualization.description`
1. **Ưu tiên `visual.renderDescription`:** dùng trực tiếp (bổ sung LOCK nếu thiếu). Template chuẩn:
   `DIAGRAM TYPE: ... NODES: ...(left/center/right). CONNECTIONS: ... STYLE: 16:9, Education/Learning blue theme, 30px safe zone. LABELS: ...`
2. **Fallback (khi thiếu `renderDescription`):** ghép 6 dòng `WHAT` (16:9) / `SOURCE` (`sourceAnchor`) / `MODE` / `LOCK` (`include=...; exclude=...`) / `SPEC` (nodes/edges hoặc columns/rows hoặc steps) / `ALT` (`altText`).

### C.4 `speakerNotes`
1. **Script văn nói tự nhiên (80–120 từ):** đoạn văn hoàn chỉnh có chuyển ý từ slide trước và câu trỏ vào visual.
2. **Elaboration per bullet (tùy chọn):** nối ngắn gọn các câu 20–35 từ từ `notesElaboration[]`.

---

## D) Ví dụ chuyển đổi

### D.1 Ưu tiên `renderDescription`
- **Input (Universal):** `type: "diagram"`, `visual.kind: "diagram"`, `renderDescription: "DIAGRAM TYPE: block diagram. NODES: CPU(left), Cache(center), RAM(right). CONNECTIONS: CPU <-> Cache <-> RAM. STYLE: 16:9 horizontal, Education/Learning blue theme, 30px safe zone. LABELS: 'CPU', 'Cache L1/L2', 'RAM'."`
- **Output (Banana):**
```json
{
  "slideNumber": 5,
  "type": "content",
  "title": "Kiến trúc bộ nhớ máy tính",
  "visualization": {
    "type": "diagram",
    "description": "DIAGRAM TYPE: block diagram. NODES: CPU(left), Cache(center), RAM(right). CONNECTIONS: CPU <-> Cache <-> RAM. STYLE: 16:9 horizontal, Education/Learning blue theme, 30px safe zone. LABELS: 'CPU', 'Cache L1/L2', 'RAM'."
  }
}
```

### D.2 Fallback (không có `renderDescription`)
```json
{
  "slideNumber": 5,
  "type": "content",
  "title": "Kiến trúc bộ nhớ máy tính",
  "visualization": {
    "type": "diagram",
    "description": "WHAT: Sơ đồ khối kiến trúc bộ nhớ (16:9).\nSOURCE: Giáo trình – Hình 2.1 – trang 15.\nMODE: reconstruct.\nLOCK: include=CPU,Cache,RAM.\nSPEC: nodes=[CPU,Cache,RAM]; edges=[CPU→Cache→RAM].\nALT: Sơ đồ khối thể hiện luồng dữ liệu CPU-Cache-RAM."
  }
}
```

---

## E) Prompt chuyển đổi (Stage 4B)
> `RUN STAGE 4B for Slide X` — Input: Universal JSON (Stage 4A). Map `type` (25→4 theo §C.0), `visual.kind` (§C.2), ưu tiên `renderDescription` (fallback WHAT/SOURCE/MODE/LOCK/SPEC/ALT), giữ `speakerNotes` 80–120 từ, bỏ `visualSpec`, xuất đúng 1 slide JSON hợp lệ.

---

*UNIVERSAL JSON → BANANA-READY JSON v4.5.1 | 2026-12-05 | Synced with MASTER_SPEC v4.5.1*

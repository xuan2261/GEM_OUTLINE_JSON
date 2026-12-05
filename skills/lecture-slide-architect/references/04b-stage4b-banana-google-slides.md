# Stage 4B — Banana-Ready JSON & Google Slides Guide

> **OUTPUT BRANCH B (MUTUALLY EXCLUSIVE):** Use this reference ONLY for **Stage 4B Banana-ready JSON** targeting Nano Banana JSON mode / Google Slides JSON add-ons (uses **4 Banana types:** `title | content | summary | quiz`). **NEVER** mix this schema with Stage 4A Universal JSON (`references/04a-stage4a-json-pptx.md`).
> *(Nếu cần dán prompt văn liền mạch vào Google Slides AI `"Help me visualize → Slide"` hoặc Nano Banana prose mode → dùng **Stage 3.5 `EDU_DS_V1_MINI`** trong `references/03-stage3-design-and-visual-prompts.md`.)*

---

## 1. Đầu vào (từ Stage 4A Universal JSON)

- **Core:** `slideNumber`, `title`, `type` (25 canonical §9 types), `session`, `section`, `coveredKUs[]`, `objective`.
- **Text:** `bulletsOnSlide[]` (`4–6` cho Core/Closing Level 2–3; `0–6` cho 13 Level 1 types, ưu tiên `0–3` mở đầu/phân cách; `10–16` từ), `notesElaboration[]` (`20–35` từ/bullet), `speakerNotes` (`80–120` từ văn nói), `sources[]`.
- **Visual:** `mode`, `criticality`, `sourceAnchor`, `kind` (11 canonical kinds), `description`, `renderDescription` *(ưu tiên)*, `altText`, `mustIncludeLabels`, `mustNotInclude`, `allowedSymbols`.
- **Loại bỏ khi xuất Banana:** **KHÔNG** xuất `visualSpec` (chỉ dùng cho documentation/kiểm tra thủ công).

---

## 2. Banana-Ready Per-Slide Schema (Đầu ra an toàn)

```json
{
  "slideNumber": 1,
  "type": "title|content|summary|quiz",
  "title": "…",
  "mainPoints": ["…"],
  "visualization": {
    "type": "diagram|table|flow|timeline|process|image",
    "description": "renderDescription (ưu tiên) hoặc fallback 6 dòng WHAT/SOURCE/MODE/LOCK/SPEC/ALT"
  },
  "speakerNotes": "… (script văn nói 80–120 từ + elaboration nếu cần)",
  "sources": ["<file> – mục/trang …"],
  "colors": {
    "background": "#FFFFFF",
    "title": "#2E5266",
    "text": "#2C3E50",
    "accent": "#9FB1BC"
  }
}
```

> **Lý do gộp Visual Lock vào `visualization.description`:** Hầu hết add-on Google Slides / Nano Banana chỉ đọc `visualization.type` và `visualization.description`; gộp toàn bộ ràng buộc nhãn/nguồn vào chuỗi mô tả giúp bảo toàn chống bịa hình.

---

## 3. Bảng Ánh Xạ Đầy Đủ

### 3.1 Ánh xạ 25 Canonical Slide Types (§9) → 4 Banana Types

| Universal `type` (§9) | Banana `type` | Nhóm / Ghi chú |
|---|---|---|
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

*(Tổng đủ 25 canonical types: `3 title` + `14 content` + `4 quiz` + `4 summary` = **25**.)*

### 3.2 Ánh xạ 11 Canonical `visual.kind` → 6 Banana `visualization.type`

| Universal `visual.kind` | Banana `visualization.type` | Ghi chú |
|---|---|---|
| `diagram`, `circuit`, `tree` | `diagram` | Sơ đồ khối, mạch, cây phân cấp |
| `flowchart` | `flow` | Lưu đồ thuật toán / rẽ nhánh |
| `table`, `comparison` | `table` | Bảng dữ liệu / đối chiếu |
| `timeline` | `timeline` | Tiến trình thời gian |
| `process` | `process` | Quy trình từng bước |
| `image` | `image` | Ảnh thực tế / screenshot |
| `list`, `text` | `diagram` | Trình bày khối/danh sách trực quan |

### 3.3 Quy tắc ánh xạ các trường nội dung
- **`mainPoints`:** Lấy trực tiếp từ `bulletsOnSlide[]` (`4–6` bullets cho Core/Closing Level 2–3; `0–6` cho 13 Level 1 types, ưu tiên `0–3` mở đầu/phân cách; `10–16` từ/bullet); phần giải thích sâu đưa vào `speakerNotes`.
- **`visualization.description` (2 mức ưu tiên):**
  1. **Ưu tiên 1 — `visual.renderDescription`:** Dùng trực tiếp (bổ sung ràng buộc LOCK nếu thiếu):
     `DIAGRAM TYPE: ... NODES: ...(left/center/right). CONNECTIONS: ... STYLE: 16:9, Education/Learning blue theme, 30px safe zone. LABELS: ...`
  2. **Ưu tiên 2 — Fallback (khi thiếu `renderDescription`):** Ghép 6 dòng chuẩn:
     - `WHAT:` mô tả ngắn kèm `(16:9)`
     - `SOURCE:` `sourceAnchor`
     - `MODE:` `reproduce | reconstruct | conceptual`
     - `LOCK:` `include=...; exclude=...`
     - `SPEC:` tóm tắt `nodes/edges` hoặc `columns/rows` hoặc `steps`
     - `ALT:` `altText`
- **`speakerNotes`:** Giữ trọn script văn nói tự nhiên `80–120` từ (đoạn văn có chuyển ý và chỉ dẫn visual); có thể nối gọn `notesElaboration[]` (`20–35` từ/bullet) ở cuối khi cần.

---

## 4. Ví dụ Chuyển Đổi

### 4.1 Ưu tiên `renderDescription`
- **Input (Universal):** `type: "diagram"`, `visual.kind: "diagram"`, `renderDescription: "DIAGRAM TYPE: block diagram. NODES: CPU(left), Cache(center), RAM(right). CONNECTIONS: CPU <-> Cache <-> RAM. STYLE: 16:9 horizontal, Education/Learning blue theme, 30px safe zone. LABELS: 'CPU', 'Cache L1/L2', 'RAM'."`
- **Output (Banana):**
```json
{
  "slideNumber": 5,
  "type": "content",
  "title": "Kiến trúc bộ nhớ máy tính",
  "mainPoints": [
    "CPU trao đổi trực tiếp với Cache tốc độ cao để giảm độ trễ",
    "Cache lưu trữ bản sao dữ liệu và lệnh được truy cập gần nhất",
    "RAM đóng vai trò bộ nhớ chính chứa chương trình đang thực thi",
    "Phân cấp bộ nhớ cân bằng giữa tốc độ truy xuất và chi phí"
  ],
  "visualization": {
    "type": "diagram",
    "description": "DIAGRAM TYPE: block diagram. NODES: CPU(left), Cache(center), RAM(right). CONNECTIONS: CPU <-> Cache <-> RAM. STYLE: 16:9 horizontal, Education/Learning blue theme, 30px safe zone. LABELS: 'CPU', 'Cache L1/L2', 'RAM'."
  },
  "speakerNotes": "Tiếp nối khái niệm phân cấp lưu trữ ở slide trước, chúng ta cùng quan sát sơ đồ khối kiến trúc bộ nhớ bên phải. Khi bộ xử lý trung tâm CPU cần dữ liệu, yêu cầu sẽ đi qua lớp bộ nhớ đệm Cache trước tiên nhờ tốc độ truy cập cực nhanh. Nếu dữ liệu không có trong Cache, hệ thống mới truy xuất xuống RAM với độ trễ lớn hơn đáng kể. Thiết kế ba tầng này giúp máy tính đạt hiệu năng cao mà vẫn tối ưu chi phí sản xuất phần cứng cho sinh viên dễ hình dung.",
  "sources": ["Giáo trình Kiến trúc máy tính – Hình 2.1 – trang 15"],
  "colors": { "background": "#FFFFFF", "title": "#2E5266", "text": "#2C3E50", "accent": "#9FB1BC" }
}
```

### 4.2 Fallback (không có `renderDescription`)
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

## 5. Stage 4B Prompt Template (1 Slide / Lần)

```text
RUN STAGE 4B for Slide X.

Xuất 1 slide JSON hợp lệ theo schema Banana-ready:
- Map `type` (25 canonical → 4 Banana types: title|content|summary|quiz) và `visual.kind` (11 → 6: diagram|table|flow|timeline|process|image).
- Ưu tiên `visual.renderDescription` (hoặc fallback 6 dòng WHAT/SOURCE/MODE/LOCK/SPEC/ALT) cho `visualization.description`.
- Giữ `speakerNotes` 80–120 từ văn nói + `notesElaboration` (nếu cần), `sources` không rỗng, `colors` Education/Learning.
- KHÔNG đưa `visualSpec` vào output.

CHỈ XUẤT 1 SLIDE DUY NHẤT.
```

---

## 6. Mẹo vận hành Google Slides AI & Nano Banana

- **Chọn đúng chế độ:** Dùng **Stage 3.5 (`EDU_DS_V1_MINI` prose)** khi dán thẳng vào Google Slides `"Help me visualize → Slide"` hoặc Nano Banana text-to-slide; dùng **Stage 4B (Banana JSON)** khi nạp qua add-on/API yêu cầu cấu trúc JSON 4-type.
- **Không để Speaker Notes lọt vào ảnh:** Khi dùng Stage 3.5, chỉ sao chép phần từ `Create a 16:9...` đến hết `SAFE ZONE 30PX...`; dán khối `[PRESENTER NOTES]` vào khung Speaker Notes của Google Slides.
- **Xử lý hình giáo trình `mode: reproduce`:** Với mạch điện, đồ thị đo đạc hoặc sơ đồ kỹ thuật chuẩn (`criticality: high`), chèn/crop ảnh gốc từ tài liệu nguồn lên Google Slides thay vì để AI vẽ lại tự do; chỉ dùng AI cho layout và callout.
- **Khóa chất lượng chữ Việt & khung hình:** Luôn kiểm tra tỷ lệ `16:9`, lề an toàn `30px` 4 cạnh, không vỡ dấu tiếng Việt, và giữ bảng màu Education/Learning (`#2E5266` / `#6E8898` / `#9FB1BC` / `#2C3E50` / `#FFFFFF`) nhất quán toàn deck.

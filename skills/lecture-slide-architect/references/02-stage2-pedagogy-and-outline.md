# Stage 2 — Pedagogy, Visual Lock, 18-Field Outline & Recovery Playbook

> Reference for **Stage 2A** (`RUN STAGE 2A`), **Stage 2B** (`RUN STAGE 2B`), 25 Canonical Slide Types, Two-Tier Bullets & Oral Speaker Notes, Visual Lock, **Teaching Moves** (Bloom-VN, hook, worked example, checkpoint), Hook + EDER + Guiding Questions, Fit Check & Concept Splitting, Batching Protocol, and Recovery/FIX Commands.
>
> **Nguồn số liệu duy nhất** cho bullets/callouts/captions là §2.1; các phần khác (và `03`, `04a`) chỉ tham chiếu tới đây.

---

## 1. Thư viện 25 Canonical Slide Types (§9)

Mỗi slide chọn đúng **1 `type`** trong 25 giá trị chuẩn dưới đây (khớp `assets/slide-schema.json` và linter; **KHÔNG** bịa type ngoài danh sách, **KHÔNG** thêm hậu tố `_2`, **KHÔNG** dùng legacy types `content`/`action`/`conclusion` trong bài mới):

### 1.1 Opening Slides (5)
| Type | Mô tả | Khi dùng | Density |
|---|---|---|---|
| `title` | Slide tiêu đề chính | Slide 1 của bài/buổi | Level 1 |
| `hook` | Câu hỏi/tình huống mở đầu | Mở đầu section/bài | Level 1 |
| `outcomes` | Mục tiêu/chuẩn đầu ra | Sau `title`/`hook` | Level 1 |
| `agenda` | Nội dung tổng quan | Sau `outcomes` | Level 1 |
| `session_divider` | Phân cách giữa các buổi | Đầu mỗi buổi (Buổi 2+) | Level 1 |

### 1.2 Session Structure Slides (3)
| Type | Mô tả | Khi dùng | Density |
|---|---|---|---|
| `check_previous_essay` | Kiểm tra bài cũ – Tự luận / Lên bảng | Đầu mỗi buổi từ Buổi 2+ (`1` slide, `1` câu ngắn, `4–5`p, **TRƯỚC** MCQ; ghi đè 90p: `1–2` slides, lặp type gốc — không `_2`) | Level 1 |
| `check_previous_mcq` | Kiểm tra bài cũ – Trắc nghiệm nhanh | Ngay sau `check_previous_essay` (`1` slide, `2–3` câu, `2–3`p; ghi đè 90p: `1–2` slides) | Level 1 |
| `purpose` | Mục đích & dàn ý tiết học | Sau cụm Check-Previous (`1` slide, `2–3`p, `3–4` CĐR ngắn + dàn ý tiết) | Level 1 |

### 1.3 Core Content Slides (10)
| Type | Mô tả | Visual chính | Density |
|---|---|---|---|
| `section` | Tiêu đề section mới | Background/minimal line graphic | Level 1 |
| `concept` | Giải thích khái niệm | Diagram | Level 2 |
| `diagram` | Sơ đồ/hình vẽ kỹ thuật | Diagram / Circuit | Level 2 |
| `table` | Bảng dữ liệu/so sánh | Table | Level 2 |
| `comparison` | So sánh 2+ đối tượng | Table / Comparison | Level 2 |
| `mechanism` | Cơ chế/quy trình | Flowchart / Process | Level 2 |
| `example` | Ví dụ minh họa | Image / Diagram | Level 2 |
| `application` | Ứng dụng thực tế | Image / Diagram | Level 2 |
| `tool` | Công cụ/phần mềm | Image (screenshot) / Diagram | Level 2 |
| `workflow` | Quy trình làm việc | Process / Flowchart | Level 2 |

### 1.4 Interactive Slides (2)
| Type | Mô tả | Khi dùng | Density |
|---|---|---|---|
| `exercise` | Bài tập thực hành | Sau `concept`/`mechanism` | Level 1 |
| `quiz` | Câu hỏi kiểm tra nhanh | Checkpoint trong core | Level 1 |

### 1.5 Closing Slides (5)
| Type | Mô tả | Khi dùng | Density |
|---|---|---|---|
| `recap` | Tóm tắt nội dung | Cuối section | Level 2–3 |
| `conclusion_guidance` | Kết luận + hướng dẫn tự học | Cuối buổi (`1` slide, `4–5`p: recap `3` ý + nhiệm vụ tự học tiết sau) | Level 2–3 |
| `summary` | Tóm tắt toàn bài | Cuối bài giảng | Level 2–3 |
| `references` | Tài liệu tham khảo | Cuối bài | Level 1 |
| `appendix` | Phụ lục | Cuối bài | Level 1 |

### 1.6 Quy tắc chọn type, Xoay vòng bố cục & Chiều sâu sư phạm (v6.3.0)
- **Phân nhóm mật độ:** 13 `LEVEL_1_TYPES` (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`) · Visual-heavy (`diagram`, `table`, `comparison`, `mechanism`, `workflow`, hoặc core slide mang academic `visual.kind`) · Text-led Core/Closing (`concept`, `example`, `application`, `tool`, `recap`, `conclusion_guidance`, `summary`). Số bullet từng nhóm: §2.1.
- **Anti-Monotony Layout Rotation (Chống đơn điệu):** Xoay vòng **`>= 4` layout archetypes** (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`); tối đa **`2` slide liên tiếp** cùng một bố cục; **CẤM** lặp tiêu đề phụ chung chung như `"KIẾN THỨC TRỌNG TÂM"` trên các slide liên tiếp. Archetype chọn ở cột `Layout Archetype` của Stage 2A được giữ nguyên thành `slides[].layout` ở Stage 4A.
- **Mandatory Pedagogical Depth (Chống rỗng ruột — Gate #16):**
  - Callout `definitionBox` (`ĐỊNH NGHĨA CHUẨN`) / `rememberBox` (`GHI NHỚ`) phải cụ thể, có giá trị học thuật thực chất (ngưỡng: §2.1).
  - `purpose`/`outcomes`: `3–4` chuẩn đầu ra ngắn mở đầu bằng động từ Bloom-VN (§4.0) + dàn ý tiết (chuẩn buổi 45p; tối đa `3–6` khi tổng quan bài/ghi đè 90p).
  - `quiz`/`exercise`: câu hỏi trên slide; đáp án/định hướng đặt trong `speakerNotes`.
  - `conclusion_guidance`: recap `3` ý trọng tâm + nhiệm vụ tự học/chuẩn bị tiết sau (`1` slide, `4–5` phút).

---

## 2. Two-Tier Bullet System, Zero AI Meta-Talk & Oral Speaker Notes

### 2.1 Right-Sized Bullet Policy & Cấm Meta-Talk trên mặt slide (v6.3.0)
- **Visual-heavy slides** (`slide.type`: `diagram`, `table`, `comparison`, `mechanism`, `workflow`, HOẶC core slide mang academic `visual.kind`: `diagram`, `flowchart`, `circuit`, `timeline`, `tree`, `table`, `comparison`, `process`): **`2–4` bullets** (lint `2–5`), mỗi bullet `10–16` từ (`<= 20` max), tối đa `2` dòng, font `>= 22–24pt`. Visual là trung tâm — KHÔNG nhồi câu độn.
- **Text-led Core/Closing slides** (`concept`, `example`, `application`, `tool`, `recap`, `conclusion_guidance`, `summary`): **`3–5` bullets** (lint `3–6`), mỗi bullet `10–16` từ (`<= 20` max), tối đa `2` dòng, font `>= 22–24pt`. Không bao giờ giảm font `< 22pt` để nhồi chữ.
- **13 `LEVEL_1_TYPES`:** cho phép **`0–6` bullets** (ưu tiên **`0–3`** cho `title`, `hook`, `section`, `session_divider`, `references`, `appendix`).
- **Định dạng `check_previous_mcq` (`<= 20` từ/bullet):** Tách mỗi câu hỏi thành từng bullet gọn `<= 20` từ (hoặc đưa bảng lựa chọn A/B/C/D sang visual `table`).
- **Callouts & captions (Gate #16):** `>= 25%` slide Core/Closing (tối thiểu `2` trên full deck `>= 6` slides) có `definitionBox` hoặc `rememberBox`; `>= 50%` slide có visual mang `visual.caption` thực chất.
- **ZERO AI META-TALK (BẮT BUỘC):** **CẤM** các câu thanh minh như `"theo/trong/dẫn theo giáo án|giáo trình|tài liệu"`, `"giáo án/tài liệu nêu|ghi|cho biết"`, `"nguồn cho biết"`, `"tái dựng theo hình nguồn"`, `"minh họa khái niệm"`, `"slide này trình bày/giới thiệu"`, `"không phải giới hạn chung"` trong `title`, `subtitle`, `bulletsOnSlide`, `visual.caption` **và cả `speakerNotes`**. Lưu ý phạm vi/giới hạn giáo trình dành cho giảng viên → **`notesElaboration`** (không đọc to cho người học).
- **Trường tùy chọn (Clean Optionals — KHÔNG đánh đổi chiều sâu sư phạm):** Root `defaultStyle` đã đảm nhiệm việc tiết kiệm token schema — **KHÔNG BAO GIỜ** cắt bỏ `definitionBox`/`rememberBox`, `visual.caption`, `keyTerms` hay `commonMistakes` chỉ để tiết kiệm token! Chỉ lược bỏ (omit) những trường thực sự không áp dụng cho slide đó thay vì điền `"N/A"`, `"none"`, `"TBD"` hay `"-"`.

### 2.2 Bullet Two-Tier Mode (Mặc định BẬT ở Stage 2B; tùy chọn ở Stage 4A JSON)
| Vị trí | Độ dài mục tiêu | Giới hạn số lượng |
|---|---|---|
| **On-slide (`bulletsOnSlide`)** | `10–16` từ/bullet (`<= 20` max) | Theo §2.1; tối đa `2` dòng |
| **Notes (`notesElaboration`, chỉ giảng viên đọc)** | `20–35` từ/bullet *(tùy chọn trong Stage 4A JSON)* | 1 câu diễn giải tương ứng từng bullet trong Stage 2B + mọi lưu ý phạm vi/giới hạn giáo trình; có thể bỏ ở Stage 4A khi không có lưu ý và `speakerNotes` đã diễn giải đủ |

- Nếu user bật `LongBulletsOnSlide=true`: on-slide cho phép `20–26` từ/bullet, giữ `<= 5` bullets, `<= 3` dòng, font `>= 22pt`.
- Nếu slide tràn chữ: ưu tiên rút bullet on-slide về `10–16` từ và đẩy chi tiết sang `notesElaboration` / `speakerNotes` trước khi tách slide.

### 2.3 Speaker Notes Script (lời nói trực tiếp, theo nhịp thời gian)
Speaker Notes là **lời giảng viên nói trực tiếp với người học** (không chép nguyên văn bullet, không gạch đầu dòng cụt, không bình luận về tài liệu nguồn):
- **Độ dài theo nhịp:** ≈ `60–80` từ tiếng Việt cho mỗi phút nói → slide `3` phút ≈ `180–240` từ, slide `1.5` phút ≈ `100–120` từ. Linter lỗi nếu rỗng, cảnh báo nếu `< 60` từ hoặc từ ÷ `pacing.suggestedMinutes` `< 40`.
- **Cấu trúc (đoạn văn tự nhiên):**
  1. **Transition (Chuyển ý):** 1 câu nối từ slide trước (*"Sau khi hiểu khái niệm X, ta xem xét cấu trúc của nó..."*).
  2. **Elaboration:** Giảng giải ý các bullet bằng lời nói; với ví dụ mẫu thì đi từng bước (§4.0).
  3. **Engagement:** Câu hỏi hoặc chỉ dẫn vào visual (*"Các em quan sát sườn lên của xung bên phải..."*).
- **CẤM trong `speakerNotes`:** `"Giáo án/tài liệu nêu…"`, `"theo giáo trình…"`, `"không hàm ý…"`, `"slide này trình bày…"`. Lưu ý phạm vi → `notesElaboration`.
- Nếu `selfReadingHint: true`: gắn thêm khối `📚 TỰ HỌC:` (xem `references/01-stage1-analysis-and-sizing.md` §1.3).

---

## 3. Visual Lock Specification

Mục tiêu: khóa chặt nội dung trực quan để tránh sai lệch với giáo trình và tránh AI vẽ bịa.

### 3.1 11 Canonical `visual.kind`
- **Toàn bộ 11 giá trị hợp lệ:** `diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text`.
- **Nhóm học thuật (`>= 40%` tổng slide với deck `>= 5` slides; ưu tiên `45–60%` dạng cấu trúc `diagram`/`table`/`flowchart`/`circuit`):** `diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`.
- **Bổ trợ:** `image` (ảnh thiết bị/screenshot/ví dụ thực tế), `list`/`text` (agenda hoặc mở đầu Level 1). **CẤM** dùng `icon` hay `icon-grid`.

### 3.2 `mode`, `criticality` & `sourceAnchor`
| `visual.mode` | Khi dùng | Mức độ tự do của AI | `criticality` tương ứng |
|---|---|---|---|
| `reproduce` | Hình/bảng đã có sẵn trong tài liệu | Chặt nhất — chèn/crop ảnh gốc; AI chỉ hỗ trợ layout/callout | `high` |
| `reconstruct` | Tái dựng đúng cấu trúc và nhãn | Không cần giống pixel nhưng đúng nodes/edges/labels | `medium` |
| `conceptual` | Sơ đồ khái niệm/luồng tự xây | Linh hoạt theo mô tả nhưng bám KU | `low` |

- **`sourceAnchor`** (bắt buộc khi `reproduce`/`reconstruct`): `"Tên file – Hình/Bảng/Mục – trang …"` (ví dụ `"Giáo trình A – Hình 3.2 – trang 18"`).
- **`altText`** (bắt buộc cho **100%** visuals): mô tả ngắn gọn, rõ ràng cho accessibility và kiểm chứng.

### 3.3 Constraints, Layout Intent, Caption & Checklist
- Khi `reconstruct` (bắt buộc):
  - `mustIncludeLabels`: danh sách nhãn/ký hiệu BẮT BUỘC xuất hiện (`V_in`, `V_out`, `R`, `C`…).
  - `mustNotInclude`: danh sách thành phần CẤM vẽ thêm (`op-amp`, `transistor`…).
  - `allowedSymbols`: ký hiệu được phép (`ω`, `φ`, `Δt`…).
  - `assumptions`: giả định tối thiểu nếu nguồn thiếu (ghi rõ BỔ SUNG nếu từ kiến thức nền).
- **`caption` (BẮT BUỘC `>= 50%` slide có visual):** Phải là 1 câu chú thích học thuật thực chất mô tả ý nghĩa hình/bảng; **CẤM** viết câu debug/meta-talk kiểu `"Tái dựng theo hình nguồn, tr. 7"` vào `caption` (mã nguồn đặt ở `sourceAnchor` và `sources`!).
- Khuyến nghị: `layoutIntent` (`{ twoColumn, visualPercent, captionPosition }`), `validationChecklist` (`3–6` câu tự kiểm tra: đủ nhãn, đúng chiều mũi tên, đúng hình học chân IC/sóng/cây).

### 3.4 `renderDescription` & Technical Visual Blueprints (BẮT BUỘC KHÁC BIỆT `description`/`altText`)
Dùng cho **External Slide Designer Handoff (`$slide-design-pro`, `ppt-master`, Gemini Canvas, Claude `pptx`)**, **Google Slides AI (`EDU_DS_V1_MINI`)**, và các công cụ sinh hình.
- **Quy tắc chống copy-paste (Cổng #14):** `visual.renderDescription` **TUYỆT ĐỐI KHÔNG** được sao chép nguyên văn `visual.description` hay `visual.altText`! Phải viết đầy đủ 5 phần định hướng không gian + màu nhấn ngữ nghĩa (`#D97706` Signal Amber / `#0F766E` Feedback Teal / `#DC2626` Alert Crimson):
```text
DIAGRAM TYPE: [flowchart|sequence|block|process|timeline|ic-pinout|waveform|tree]
NODES / GEOMETRY: [vị trí left/center/right/top/bottom; với IC/Waveform/Tree ghi rõ cạnh đặt chân, vòng tròn tích cực thấp, tam giác sườn xung, trục thời gian hoặc phân cấp cây 3 tầng]
CONNECTIONS: [chiều mũi tên/luồng tường minh — đường hồi tiếp đi vòng dưới/trên, KHÔNG cắt đè mũi tên thuận]
STYLE: [hướng bố cục, khung viền tương phản >=3:1, Education theme + 3 Semantic Accents, 30px safe zone]
LABELS: [các nhãn tiếng Việt/ký hiệu Unicode bắt buộc hiển thị]
```
- **Technical Visual Blueprint (khi `{nodes, edges}` không đủ sức diễn đạt):** Với ký hiệu IC Flip-Flop (`Pr`, `CL` tích cực thấp có vòng tròn màu Crimson `#DC2626`, `CK` tam giác sườn dương màu Amber `#D97706`, `Q̅`), giản đồ sóng vuông Clock (mũi tên sườn xung thẳng hàng mép chuyển, không đâm xuyên sóng), hay cây phân loại đa cấp, mô tả tường minh tọa độ/cạnh/nhánh ngay trong `renderDescription` (và gói **Design-Ready Deck Brief**).
- **Builder không đọc `renderDescription`.** Để PPTX/HTML vẽ đúng hình kỹ thuật (sóng xung, giản đồ thời gian, mạch cổng, ký hiệu FF/IC), Stage 4A phải kèm **`visual.svg`** do tác giả vẽ hoặc **`visual.imageFile`** (PNG matplotlib) — mẫu và quy tắc ở `03` §1.10, ràng buộc an toàn ở `04a` §2.2–2.3.

### 3.5 `visualSpec` (BẮT BUỘC cho `json2slides` Structured Visuals) & `mermaidExport` (Tùy chọn)
> **Hợp đồng dữ liệu v6.3.0 (`visualSpec` vs `renderDescription`):**
> - **Compact `visualSpec` là BẮT BUỘC** cho 9 loại `visual.kind` có cấu trúc (**`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`**) khi xuất Stage 4A JSON cho **`json2slides`** và **`build_pptx_mini.py`** (khi script có trên disk) — trình dựng đọc trực tiếp `visualSpec` để vẽ bảng PowerPoint gốc (`add_table`), sơ đồ khối/mạch/quy trình và bảng HTML tất định.
> - **`renderDescription`** (khác biệt hoàn toàn `description`/`altText`) phục vụ **External Slide Designer Handoff**, **Gemini Canvas**, **`ppt-master`**, **Stage 3.5 `EDU_DS_V1_MINI`**, và các trình sinh ảnh.
- **Table:** `{ "table": { "columns": ["..."], "rows": [["..."]], "title": "..." } }`
- **Comparison:** `{ "comparison": { "features": ["Tiêu chí 1", ...], "items": [{ "name": "Đối tượng A", "features": { "Tiêu chí 1": "..." } }] } }` *(hoặc bảng `table.columns/rows` tương đương)*
- **Diagram / Flowchart:** `{ "diagram": { "nodes": [{"id":"N1","label":"..."}], "edges": [{"from":"N1","to":"N2","label":"..."}], "layoutHint": "LR" } }` *(hoặc `flowchart: { nodes, edges | steps, direction }`)*
- **Process:** `{ "process": { "steps": ["Bước 1", "Bước 2", ...], "direction": "LR" } }`
- **Timeline:** `{ "timeline": { "title": "...", "events": [{"period": "Giai đoạn 1", "items": ["..."]}] } }`
- **Tree:** `{ "tree": { "root": "Gốc", "children": [{"label": "Nhánh A", "children": ["..."]}] } }`
- **Circuit:** `{ "circuit": { "type": "rc_lowpass|rc_highpass|custom", "components": [{"kind":"resistor|capacitor|ground","label":"R","value":"10kΩ"}], "description": "..." } }`
- **List:** `{ "list": { "items": ["Mục 1", "Mục 2"], "ordered": false } }`
- **`mermaidExport` (tùy chọn):** Dùng khi muốn render tất định qua `mmdc` cho flowchart thuật toán, sequence giao thức, state machine/FSM, ER hoặc class diagram: `{ "type": "flowchart|sequence|class|state|er|gantt|mindmap", "code": "<valid Mermaid>", "theme": "neutral|default|forest|dark", "renderFormat": "png|svg|pdf" }`. Escape ký tự đặc biệt (`#quot;`, `#semi;`); nếu lỗi cú pháp khi render, fallback về `visualSpec`/`renderDescription`.

### 3.6 Ví dụ Visual Lock hoàn chỉnh
```json
{
  "visual": {
    "mode": "reconstruct",
    "criticality": "high",
    "sourceAnchor": "Giáo trình A – Hình 3.2 – trang 18",
    "kind": "diagram",
    "description": "Sơ đồ khối dao động RC 3 tầng",
    "renderDescription": "DIAGRAM TYPE: block diagram. NODES: Vin(left), Amplifier A(ω)(center), RC Network 3-stage(center-right), Vout(right). CONNECTIONS: Vin -> Amplifier -> Vout; Vout -> RC Network -> Amplifier (feedback). STYLE: 16:9 horizontal flow, Education/Learning blue theme, 30px safe zone. LABELS: Must show 'Vin', 'Vout', 'R1', 'C1', 'R2', 'C2', 'R3', 'C3', 'A(ω)'.",
    "altText": "Sơ đồ khối gồm khối khuếch đại A(ω) và mạng RC hồi tiếp 3 tầng, thể hiện chiều hồi tiếp",
    "caption": "Hình 3.2: Mạch dao động RC",
    "layoutIntent": { "twoColumn": true, "visualPercent": 60, "captionPosition": "below_visual" },
    "mustIncludeLabels": ["Vout", "Vin", "R1", "C1", "R2", "C2", "R3", "C3", "A(ω)"],
    "mustNotInclude": ["op-amp IC package", "transistor", "extra stages"],
    "allowedSymbols": ["ω", "φ", "β"],
    "assumptions": [],
    "validationChecklist": ["Đủ 3 tầng RC?", "Chiều hồi tiếp đúng?", "Có nhãn A(ω)?"],
    "visualSpec": {
      "diagram": {
        "nodes": [{"id": "Vin", "label": "Vin"}, {"id": "Amp", "label": "Khuếch đại A(ω)"}, {"id": "RC", "label": "Mạng RC 3 tầng"}, {"id": "Vout", "label": "Vout"}],
        "edges": [{"from": "Vin", "to": "Amp"}, {"from": "Amp", "to": "Vout"}, {"from": "Vout", "to": "RC", "label": "hồi tiếp"}, {"from": "RC", "to": "Amp", "label": "β"}],
        "layoutHint": "LR"
      }
    },
    "mermaidExport": {
      "type": "flowchart",
      "code": "graph LR\n  Vin[Vin] --> Amp[A ω] --> Vout[Vout]\n  Vout --> RC[RC 3 tầng] --> Amp",
      "theme": "neutral",
      "renderFormat": "png"
    }
  }
}
```

### 3.7 Tóm tắt vai trò các field `visual`
| Field | Bắt buộc | Đích sử dụng |
|---|---|---|
| `mode`, `kind`, `description`, `altText` | Có | Schema + Accessibility + Renderer |
| `visualSpec` (compact) | **Có** cho 9 structured kinds (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`) | `json2slides` PPTX/HTML & `scripts/build_pptx_mini.py` (native tables, shapes, diagrams) |
| `renderDescription` | **Bắt buộc** (`distinct` từ `description`/`altText`) | External Designer Brief, Gemini Canvas, `ppt-master`, Stage 3.5 `EDU_DS_V1_MINI`, AI image gen |
| `sourceAnchor` + constraints | Khi `reproduce`/`reconstruct` | Khóa bám sát giáo trình |
| `mermaidExport` | Tùy chọn | Render tất định qua `mmdc` |
| `svg` / `imageFile` | Nên có cho hình kỹ thuật | Builder render ưu tiên `svg` → `imageFile` → `visualSpec` (`04a` §2.4) |

---

## 4. Pedagogy Framework — Teaching Moves, Hook + EDER + Guiding Questions

### 4.0 Teaching Moves (mỗi buổi 45′)
Quota không tạo ra bài giảng hay; 5 "nước đi" dưới đây mới tạo ra. Áp dụng từ Stage 2A (skeleton) và kiểm lại ở 2B.

| Bậc Bloom-VN | Động từ gợi ý cho chuẩn đầu ra | Câu checkpoint mẫu |
|---|---|---|
| **Nhớ** | nêu, liệt kê, nhận biết, gọi tên | "Kể tên 3 loại trigger…" |
| **Hiểu** | giải thích, phân biệt, mô tả, tóm tắt | "Vì sao RS-FF cấm S = R = 1?" |
| **Vận dụng** | tính, vẽ, lập bảng, xác định, áp dụng | "Vẽ dạng sóng Q khi cho chuỗi xung CK sau…" |
| **Phân tích** | so sánh, chỉ ra nguyên nhân, truy vết | "Truy vết trạng thái mạch qua 4 sườn xung…" |
| **Đánh giá** | lựa chọn, biện luận, kiểm chứng | "Chọn loại FF phù hợp cho bộ đếm và giải thích" |
| **Sáng tạo** | thiết kế, đề xuất, xây dựng | "Thiết kế bộ đếm mod-6 từ JK-FF" |

1. **Chuẩn đầu ra đo được:** `3–4` CĐR mở đầu bằng động từ Bloom-VN, `>= 1` CĐR ở bậc **Vận dụng** trở lên. Mỗi CĐR ánh xạ tới `>= 1` slide nội dung và `>= 1` câu hỏi checkpoint/quiz. Không bịa nhãn kiểu "CĐR04 – Nhận dạng" nếu nguồn không có mã CĐR.
2. **Hook có xung đột nhận thức (5′ đầu):** một tình huống/câu hỏi mà trực giác người học trả lời sai hoặc chưa trả lời được (*"Vì sao chỉ 2 cổng NOR lại 'nhớ' được 1 bit?"*). Đặt ở slide `hook`/`purpose`, trả lời ở giữa buổi.
3. **Ví dụ mẫu (worked example) mỗi cụm core:** `>= 1` slide `example` (hoặc `exercise` có lời giải) đi từng bước: đề → bước 1…n → kết quả → lỗi hay gặp. Ví dụ từ kiến thức nền được phép nếu gắn `BỔ SUNG – KIẾN THỨC NỀN` trong `sources` (không ghi trên mặt slide).
4. **Checkpoint phút 18–28 + câu hỏi kết thúc:** 1 slide `quiz` (`quiz-card`) ở 1/3 giữa buổi kiểm tra CĐR bậc Hiểu/Vận dụng; 1 câu exit question trong `conclusion_guidance` (hoặc `miniCheck`) để người học tự đánh giá trước khi rời lớp.
5. **Notes là lời nói:** `speakerNotes` nói trực tiếp với người học ≈ `60–80` từ/phút (§2.3); lưu ý phạm vi → `notesElaboration`.


### 4.1 Hook → Outcomes & EDER cho concept lớn (3–6 slides/cụm)
- Mở bài / Buổi 1: `title` + `outcomes`/`agenda` (`2` slides, `4–5`p) + `purpose`/`hook` (`1` slide, `2–3`p); từ Buổi 2 trở đi dùng cụm `2` slides Check-Previous (`1` Essay → `1` MCQ) + `1` `purpose` (`3–4` CĐR ngắn + dàn ý tiết).
- **Chuỗi EDER:**
  - **E**xplain (`concept`): ĐỊNH NGHĨA CHUẨN + thuật ngữ cốt lõi.
  - **D**emonstrate (`diagram`/`table`/`mechanism`): Sơ đồ/bảng/luồng trực quan + chú thích.
  - **E**xercise (`quiz`/`exercise`): Câu hỏi nhanh / think–pair–share.
  - **R**ecap (`recap`): GHI NHỚ + takeaway.
- **Ví dụ EDER ("Bộ nhớ Cache"):** Slide 15 (`concept`: Cache là gì? + diagram vị trí) → Slide 16 (`diagram`: Kiến trúc L1/L2/L3) → Slide 17 (`mechanism`: Flowchart read/write) → Slide 18 (`quiz`: Cache miss xảy ra điều gì?) → Slide 19 (`recap`: 3 điểm ghi nhớ + summary table).

### 4.2 Guiding Questions Policy (≥ 30% tổng slide)
| Slide Type | Số câu gợi mở | Vị trí gợi ý |
|---|---|---|
| `concept` | `1–2` câu | Bullet cuối hoặc Mini-check |
| `mechanism` | `1–2` câu | Trước/sau giải thích cơ chế |
| `diagram` | `1` câu | Liên quan trực tiếp đến visual |
| `example` / `application` | `1–2` câu | `"Tại sao...?"`, `"Nếu...?"`, `"Ứng dụng khác...?"` |
| `comparison` | `1` câu | `"Trong trường hợp nào...?"` |

- **9 loại câu hỏi chuẩn:** `rhetorical` (dẫn dắt), `prediction` (dự đoán trước khi giải thích), `reflection` (kết nối thực tế), `comparison` (so sánh), `application` (mở rộng ứng dụng), `critical` (phản biện nhược điểm), `connection` (nối bài cũ), `curiosity` (thay đổi biến số), `deeper` (đào sâu lý do thiết kế).
- **Tích hợp Speaker Notes:**
```text
💬 CÂU HỎI GỢI MỞ:
- [Đặt câu hỏi] → [Dừng 5–10 giây] → [Gọi 1–2 SV trả lời] → [Kết nối với slide]
- Timing: before_explain | after_diagram | before_recap
```

---

## 5. Fit Check & Concept Splitting

### 5.1 Fit Check
- Bullets `> 6` trên slide 60/40 → rút gọn / đẩy diễn giải sang `notesElaboration` hoặc tách slide.
- On-slide bullet `> 2` dòng (mặc định) hoặc `> 3` dòng (`LongBulletsOnSlide=true`) → rút ngắn on-slide + đẩy chi tiết sang notes; vẫn không vừa → split.
- Chữ che lấp visual chính → chuyển layout 2 cột (`content-split`) hoặc split.
- Slide quá trống → tăng visual + áp dụng Density Level 2–3 phù hợp.

### 5.2 Concept Splitting Rules
- Tách theo mạch sư phạm: `Concept → Detail → Example → Mini-check/Quiz → Recap`.
- Không tách tùy tiện: mỗi slide sau khi tách phải có `objective` riêng và `coveredKUs` rõ ràng.

---

## 6. Stage 2A & Stage 2B Templates (18 Fields Chuẩn + 5 Luật Anti-Slop)

### Stage 2A — Skeleton & Coverage (Bắt buộc trước Stage 2B)
```text
RUN STAGE 2A.

Sinh SKELETON OUTLINE để chốt cấu trúc, xoay vòng bố cục và Coverage Gate trước khi viết chi tiết:
1. Skeleton Table (chỉ dùng 25 canonical types; mỗi buổi 45p đạt 10–15 slides, hard cap <= 18; từ Buổi 2+ có 2 slides Check-Previous đúng thứ tự 1 check_previous_essay TRƯỚC → 1 check_previous_mcq SAU + 1 purpose + 1 conclusion_guidance; ghi đè 90p dùng 3–4 Check-Previous và lặp type gốc, KHÔNG dùng hậu tố _2; xoay vòng >= 4 layout archetypes [hero-cover|visual-dominant|content-split|comparison-split|cards-grid|quiz-card], tối đa 2 slide liên tiếp cùng bố cục):
   | Slide # | Title | Type | Layout Archetype | Session | Section | Covered KUs | Minutes |
   (Layout Archetype được giữ nguyên thành `slides[].layout` ở Stage 4A.)
2. Teaching Moves (§4.0): liệt kê CĐR Bloom-VN (>= 1 Vận dụng+) → slide + câu checkpoint; slide hook (5′ đầu); slide ví dụ mẫu mỗi cụm core; slide quiz ở phút 18–28; exit question.
3. Coverage Update: cập nhật Coverage Matrix, báo số Pending KU và tỷ lệ slides học thuật (diagram/table/flowchart/timeline/process/circuit/comparison/tree >= 40%).

⚠️ COVERAGE GATE & HARD STOP: Nếu Pending > 0 → đề xuất ADD/MERGE slide ngay. CHƯA viết nội dung chi tiết — DỪNG chờ duyệt trước Stage 2B.
```

### Stage 2B — Content Detail (18 Fields Chuẩn — Đầy đủ Chiều sâu Sư phạm)
```text
RUN STAGE 2B.

Dựa trên Skeleton đã chốt, sinh CONTENT DETAIL cho Slide 01…FinalN (áp dụng BATCHING PROTOCOL nếu deck > 15 slides).

DANH SÁCH 18 FIELDS CHUẨN MỖI SLIDE:
1.  Title (thuần học thuật — CẤM AI meta-talk "theo giáo án")
2.  Slide type (1 trong 25 canonical types) + Layout archetype (xoay vòng >=4 archetypes, tối đa 2 liên tiếp; CẤM lặp tiêu đề phụ "KIẾN THỨC TRỌNG TÂM")
3.  Session (nếu >=2 buổi: Buổi #)
4.  Section (S#)
5.  Learning objective (1 câu)
6.  Covered KUs ([KU-..])
7.  Self-reading hint: true/false (nếu true kèm selfReadingNote; >=10% slides toàn deck)
8.  Bullets (On-slide — ZERO AI meta-talk): số lượng theo §2.1; 10–16 từ/bullet (<=20 max); mỗi bullet check_previous_mcq tách gọn <= 20 từ
9.  Notes elaboration (chỉ giảng viên đọc): 20–35 từ/bullet + mọi lưu ý phạm vi/giới hạn giáo trình (có thể bỏ ở Stage 4A khi không có lưu ý)
10. Guiding questions (>=30% slides): 1–2 câu hỏi gợi mở (9 loại chuẩn + timing; tích hợp khối 💬 CÂU HỎI GỢI MỞ: trong notes)
11. Speaker Notes Script: lời nói trực tiếp với người học, ≈ 60–80 từ/phút theo Minutes của slide, có chuyển ý (nếu self-reading thêm "📚 TỰ HỌC: ..."; KHÔNG "giáo án nêu…")
12. Density level: Level 1|2|3
13. Definition box ("ĐỊNH NGHĨA CHUẨN" — viền Feedback Teal #0F766E): cùng #14 đạt ngưỡng §2.1
14. Remember box ("GHI NHỚ" — viền Signal Amber #D97706): cùng #13 đạt ngưỡng §2.1
15. Key terms (2–5 thuật ngữ học thuật cho slide Core; lược bỏ nếu không áp dụng cho Level 1)
16. Mini-check / Common mistakes (viền Alert Crimson #DC2626 khi cảnh báo lỗi sai; lược bỏ nếu không áp dụng)
17. Visual suggestion: mode, criticality, sourceAnchor, kind (11 canonical), description, renderDescription (5 phần + 3 màu nhấn ngữ nghĩa + hình học IC/sóng/cây — PHẢI KHÁC BIỆT với description và altText!), caption (thực chất, ngưỡng §2.1; CẤM "tái dựng theo hình nguồn"), altText (BẮT BUỘC), constraints, compact visualSpec (BẮT BUỘC cho 9 structured kinds), hình kỹ thuật → kế hoạch svg/imageFile (03 §1.10), mermaidExport (tùy chọn)
18. Sources (BẮT BUỘC trừ title/session_divider — file + mục/đoạn/trang, không rỗng)

QUY TẮC:
- KHÔNG BAO GIỜ cắt bỏ definitionBox/rememberBox/caption/renderDescription để tiết kiệm token! Chỉ lược bỏ (omit) field thực sự không áp dụng thay vì điền "N/A".
- Cập nhật chính xác firstSlideNumber trong Glossary sau slide cuối. Nếu dừng ở Stage 2B hoặc bàn giao External Slide Designer, xuất kèm Course Metadata + Quality Report (22 cổng nếu đã chạy linter, hoặc bảng "Tự kiểm (chưa chạy linter chính thức)" — `04a` §3.2) và DỪNG chờ duyệt trước Stage 3/4.
- Thiếu field bắt buộc → tự bổ sung trước khi trả kết quả.
```

---

## 7. Hard `full stage` Stop, Batching Protocol & Fast Track 45m

- **HARD `full stage` STOP RULE:** Khi user yêu cầu `full stage` / `từng stage` / `từng bước` (kể cả khi gọi kèm plugin thiết kế slide ngoài như `$slide-design-pro`), xuất **đủ 100% Stage hiện tại và DỪNG chờ xác nhận** (`Stage 1 → STOP → Stage 2A → STOP → Stage 2B → STOP → Stage 3/4 Handoff`).
- **Fast Track 45m (Tùy chọn cho 1 buổi `<= 15` slides):** Sau Stage 1 / Stage 2A (`Pending KU = 0`), có thể xuất trọn 1 buổi trong 1 shot bằng root `defaultStyle` — nhưng **VẪN BẮT BUỘC giữ đủ** ngưỡng callouts/captions (§2.1), `layout`, Teaching Moves (§4.0), `renderDescription` khác biệt `description`/`altText`, và 0 AI meta-talk! Nếu web UI bị cắt → dùng `RESUME FROM SLIDE X`.
- **Multi-Session / 90m (`> 15` slides) — Batch size chuẩn:**
  - Stage 2B: `10–15` slides/lô (1 buổi/lô khi `> 15` slides).
  - Stage 3 / 3.5: `5–8` slides/lô.
  - Stage 4A: `3–5` slides/lô (fallback an toàn khi `> 15` slides).
  - Stage 4B (legacy): `1` slide/lần.
- **Trước batch 1 (khi chia lô):** Xác nhận `FinalN`, tổng số slides và batch size.
- **Sau mỗi batch:** Báo:
  `✅ Đã xuất: Slide X–Y (Y/FinalN) | Còn lại: Slide Z–FinalN`
  `"Gõ 'CONTINUE' hoặc 'TIẾP TỤC' cho batch kế tiếp, hoặc 'DỪNG'."`
- **BẮT BUỘC DỪNG** và chờ user xác nhận trước batch tiếp theo. KHÔNG tự chạy nối tiếp.

---

## 8. Recovery & FIX Command Playbook

### `RESUME FROM SLIDE {X}` (Phục hồi khi web UI cắt ngang bản xuất 1-shot)
- Dùng khi giao diện web (Gemini Web, ChatGPT Web, Claude Web) ngắt output giữa chừng trong Fast Track 45m hoặc Stage 4A/HTML.
- Bắt đầu lại chính xác từ **Slide X**, giữ nguyên `slideNumber` liên tiếp, root `defaultStyle`/`theme` đã chốt và kết thúc bằng Course Metadata + Quality Report sau slide cuối.

### `REGENERATE SLIDE {X}` (Tràn chữ / quá nhiều bullet / dính meta-talk)
- **Giữ nguyên:** `coveredKUs`, `objective`, `sources`.
- **Sửa:** bullets theo §2.1, `10–16` từ/bullet (`<= 20` max), xóa sạch meta-talk khỏi mặt slide và `speakerNotes`, không giảm font `< 22pt`; đẩy chi tiết sang `speakerNotes` (lời nói, §2.3) và lưu ý phạm vi sang `notesElaboration`; giữ `definitionBox`/`rememberBox`/`caption` có giá trị và không ghi `"N/A"`.
- Xuất lại Slide X theo đủ 18 fields (Stage 2B) hoặc Universal JSON (Stage 4A).

### `EXPAND VISUAL SPEC for Slide {X}` (Visual sai / lệch giáo trình / copy-paste `renderDescription`)
- Bổ sung đầy đủ Visual Lock: `mode`, `criticality`, `sourceAnchor`, `kind` (11 canonical), `mustIncludeLabels` (`3–8` nhãn), `mustNotInclude`, `allowedSymbols`, `assumptions`, `layoutIntent`, `caption` thực chất (0 meta-talk), `validationChecklist` (`3–6` items), **compact `visualSpec`** (bắt buộc cho 9 structured kinds), **`svg`/`imageFile`** cho hình kỹ thuật, **`renderDescription`** 5 phần + 3 màu nhấn ngữ nghĩa + hình học chân IC/sóng/cây (PHẢI khác biệt `description` & `altText`), `mermaidExport` (tùy chọn), `altText` (BẮT BUỘC).
- Xuất lại object `visual` đầy đủ cho Slide X.

### `CONSISTENCY CHECK` (Kiểm toán toàn deck không viết lại)
Không có output linter thật → đặt tiêu đề "Tự kiểm (chưa chạy linter chính thức)", không huy hiệu PASS/đếm cổng (`04a` §3.2).
Kiểm tra và báo lỗi + đề xuất sửa trên 6 trục:
1. **Coverage & Sizing:** `Pending = 0`; `10–15` slides/buổi 45p (hard cap `<= 18`; 90p: `20–30`, `<= 35`); 100% đúng 25 canonical types & 11 `visual.kind`.
2. **Session Template (buổi 45p, từ Buổi 2):** `2` Check-Previous (`1` `check_previous_essay` TRƯỚC `4–5`p → `1` `check_previous_mcq` SAU `2–3`p) + `1` `purpose` (`2–3`p) + `6–11` Core (`28–32`p) + `1` `conclusion_guidance` (`4–5`p) — tổng `45` phút, `10–15` slides.
3. **Visual Lock, Anti-CopyPaste (#14) & Sources:** 100% slide có 1 visual + `altText`; `>= 40%` academic kinds; compact `visualSpec` cho 9 structured kinds; hình kỹ thuật có `svg`/`imageFile` hợp lệ; **`renderDescription` khác biệt `description` và `altText`**; `>= 50%` slide visual có `caption` thực chất; `sources` không rỗng (trừ `title`/`session_divider`).
4. **Bullets, Zero Meta-Talk (#15), Notes & Teaching Moves:** bullets theo §2.1; **0 cụm meta-talk** trên mặt slide và trong `speakerNotes`; `speakerNotes` lời nói ≈ `60–80` từ/phút; CĐR Bloom-VN, hook, ví dụ mẫu, checkpoint phút 18–28, exit question (§4.0); không `"N/A"`.
5. **Glossary Lock:** Nhất quán thuật ngữ xuyên suốt, mở rộng viết tắt ngay lần đầu trên slide, và khớp chính xác `firstSlideNumber`.
6. **Design, Contrast & Pedagogical Depth (#16):** `16:9`; `marginPx = 30`; `signatureOverlay.enabled = false`; `layout` hợp lệ, xoay vòng `>= 4` archetypes (max 2 liên tiếp, cấm lặp `"KIẾN THỨC TRỌNG TÂM"`); khung/viền `>= 3:1` + 3 màu nhấn ngữ nghĩa (`#D97706`, `#0F766E`, `#DC2626`); Typography H1 `40–46`, H2 `30–34`, Body `>= 26`, Bullets `>= 22–24`, Caption `>= 18–20`; WCAG AA `>= 4.5:1`; callouts theo §2.1; `>= 10%` `selfReadingHint`; `>= 30%` `guidingQuestions`.

### `FIX COVERAGE GAP` (Khi `Pending > 0`)
1. Liệt kê Pending KUs: `| KU ID | Title | Type | Suggested Action (ADD sau Slide X / MERGE vào Slide X) |`.
2. Cập nhật Skeleton Table & Coverage Matrix (`Status = Mapped`).
3. Xác minh `Pending = 0` → quay lại Stage 2B hoặc Stage 4A.

### `CONTINUE` / `TIẾP TỤC` (Hoặc `Tiếp tục từ Slide X`)
Xuất tiếp batch kế tiếp của Stage hiện tại từ Slide X, giữ nguyên định dạng chuẩn (18 fields / Stage 3 / Stage 3.5 / Stage 4A JSON) và tiếp tục dừng sau batch theo Batching Protocol.

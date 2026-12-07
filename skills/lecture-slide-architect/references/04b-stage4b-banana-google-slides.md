# Branch B — External Designer Handoff, Gemini/Claude Web HTML & Legacy Stage 4B

> **OUTPUT BRANCH B (WEB DELIVERY, DESIGNER HANDOFF & ARCHIVED 4B):** Dùng file này cho **(1) Design-Ready Deck Brief** bản đầy đủ (`§2`) bàn giao sang plugin thiết kế ngoài (`$slide-design-pro`, `ppt-master`, Gemini Canvas, ChatGPT Slides, Claude `pptx`), **(2) Gemini Web** (`§3`), **(3) Claude Web** (`§4`), và **(4) Legacy Stage 4B Banana JSON** (`§5`). Hợp đồng **Stage 4A JSON** và **ChatGPT Honest Runtime + Render Contract** chuẩn nằm ở `references/04a-stage4a-json-pptx.md` (§6). **KHÔNG** trộn lẫn Stage 4A Universal JSON với Legacy Stage 4B Banana JSON.

---

## 1. ChatGPT Web — Honest Runtime & Render Contract (đồng bộ `04a` §6)

> **ChatGPT Web Skills-only Plugins (`capabilities: ["Read"]`)** chỉ nạp `SKILL.md` và `references/` vào ngữ cảnh đọc — **KHÔNG tự động mount `scripts/build_pptx_mini.py` vào `/mnt/data/`**. File builder nằm sẵn trong plugin ZIP (`skills/lecture-slide-architect/scripts/build_pptx_mini.py`) hoặc `ChatGPT-Project-Files/` để giảng viên tải lên khi cần.

Luôn chạy kiểm tra filesystem trước (`os.path.exists` theo `04a` §6.1 trên `build_pptx_mini.py`, `/mnt/data/build_pptx_mini.py`, `skills/lecture-slide-architect/scripts/build_pptx_mini.py`, `scripts/build_pptx_mini.py`):

1. **Khi `builder_path` CÓ trên disk** *(ChatGPT Project đã upload `build_pptx_mini.py`, user đính kèm trong chat, hoặc môi trường cục bộ)*:
   - Chốt `Pending KU = 0` và xuất `/mnt/data/deck.json` chuẩn `04a` (kèm `slides[].layout`, `visual.svg` hoặc `visual.imageFile` đặt tại `/mnt/data/figures/` cho hình kỹ thuật).
   - Chạy `python3 "$builder_path" /mnt/data/deck.json --lint-only --strict`, tự sửa `<= 3` vòng tới khi sạch lỗi, rồi dựng `python3 "$builder_path" /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html --interactive-slides /mnt/data/content.md --html-engine auto --theme education`.
   - Giao đủ `deck.json`, `deck.pptx`, `slides.html` (Reveal.js 5.2 từ `interactive-slides` nếu có trên disk, ngược lại fallback SHA-256 CSP), `content.md` (4-marker cho `merge.html`) + **dán nguyên văn output `--lint-only`** (nhắc tải ngay trước khi sandbox *idle timeout* xóa tệp).
2. **Khi `builder_path` KHÔNG có trên disk** *(ChatGPT Skills-only Plugin chưa upload `build_pptx_mini.py`)*:
   - **BẮT BUỘC nói rõ ngay ở Lượt 1:** *"Không thấy `build_pptx_mini.py` trên disk — builder chính thức chưa chạy được."* và đưa 3 lối cho giảng viên chọn:
     - **(a)** Upload `build_pptx_mini.py` vào chat/Project → chạy mục 1 ở trên (chất lượng chuẩn nhất; thêm `interactive-slides` nếu muốn dựng thẳng Reveal.js HTML trong sandbox).
     - **(b)** **Render PPTX ngay bằng `python-pptx` theo hợp đồng tại `04a` §6.3:** Đọc DUY NHẤT từ `/mnt/data/deck.json` đã kiểm (`§3.2`), khung 16:9, lề 30px, 1 archetype/slide theo `slides[].layout`, callout 3 màu nhấn (`#0F766E` / `#D97706` / `#DC2626`), labels `>= 18pt`, hình kỹ thuật từ `visual.imageFile`/`visual.svg` (`matplotlib` PNG), không tiêu đề phụ chung chung, không tự chế layout engine mới hay viết tay `slides.html`. Nếu user yêu cầu **slide HTML**, gọi/chuyển giao cho **`$interactive-slides`** (§2.4) hoặc xuất 4-marker **`content.md`** cho `merge.html`. Ghi rõ *"Render theo hợp đồng, không phải builder chính thức"*.
     - **(c)** Xuất **Design-Ready Deck Brief** (§2) cho plugin thiết kế ngoài (`$slide-design-pro`, `$interactive-slides`, ChatGPT Slides, `ppt-master`).
3. **QA honesty:** Chỉ báo PASS/FAIL hoặc số cổng khi dán nguyên văn output thật từ `lint-gem-output.mjs` hoặc `build_pptx_mini.py --lint-only`. Nếu không chạy được linter → dùng checklist **"Tự kiểm (chưa chạy linter chính thức)"** (`04a` §3.2), không huy hiệu PASS, không đếm số cổng.

---

## 2. Official Multi-Plugin Composition Protocol & External Slide Designer Handoff

Dùng khi giảng viên kết hợp **`$lecture-slide-architect`** với một công cụ/plugin dựng slide chuyên biệt (**`$interactive-slides`**, **`$slide-design-pro`**, **`$slide-design-pro---rebuilt`**, **`ppt-master`**, **Gemini Canvas**, **ChatGPT Slides**, **Claude `pptx` / Artifacts**).

### 2.1 Phân vai rạch ròi (Role Split)
- **`lecture-slide-architect` (Kiến trúc sư Sư phạm & Nội dung):** Chịu trách nhiệm toàn bộ chiều sâu học thuật — Stage 1 (Content Map, KU List, Glossary Draft, Coverage Matrix, Auto-Sizing `FinalN` & `Session time plan` 45p) → Stage 2A (Skeleton Table + `Pending KU = 0` + cột `Layout Archetype`) → Stage 2B (Nội dung chuẩn từng slide, Teaching Moves, Callout boxes `definitionBox`/`rememberBox`, Oral `speakerNotes`, `notesElaboration`, `sources`, và **Technical Visual Blueprints** / `visual.svg` / `imageFile` chính xác chuyên ngành).
- **External Slide / Interactive HTML5 Skill (`$interactive-slides`, `$slide-design-pro`, `ppt-master`, Gemini Canvas):** Chịu trách nhiệm dựng bố cục thị giác, widget tương tác Reveal.js 5.2 + KaTeX (`xuan2261/interactive-slides`) hoặc `.pptx` / Google Slides từ bản đặc tả đã khóa kiến thức.

### 2.2 HARD `full stage` STOP RULE, Turn Boundary & Batching (`<= 15` slides/Brief)
- **HARD `full stage` STOP RULE:** Bất cứ khi nào người dùng chỉ định **`full stage` / `từng stage` / `từng bước`** — **ngay cả khi trong cùng câu lệnh có nhắc tới plugin thiết kế slide ngoài** (ví dụ: *"làm buổi 5, full stage, dùng `$slide-design-pro` hoặc `$interactive-slides` để tạo slides"*):
  1. **CHỈ thực hiện và xuất ĐẦY ĐỦ 100% đầu ra của Stage HIỆN TẠI** (ví dụ Stage 1 phải có đủ cả 5 phần + công thức `BaseSlidesKU`/`NeedKU`/`CoreSlidesTime`/`NeedTime`/`FinalN` + bảng thời gian 45 phút không để trống).
  2. **DỪNG GỌN** ở cuối Stage đó và chờ giảng viên duyệt trước khi sang bước kế tiếp:
     `Stage 1 (Full 5 parts) → ⛔ STOP → Stage 2A (Skeleton + Pending=0) → ⛔ STOP → Stage 2B (Full Content + Callouts + Technical Visual Blueprints + Notes) → ⛔ STOP → Handoff / Build`.
  3. **TUYỆT ĐỐI KHÔNG** tóm tắt Stage 1 thành 2 đoạn văn rồi bỏ lửng, và KHÔNG nhảy thẳng sang plugin thiết kế/HTML khi chưa hoàn tất Stage 2B!
- **Ranh giới chuyển giao sau khi Stage 2B được duyệt (Turn Boundary):**
  - **Cùng một phiên chat có cả 2 plugin đang bật** (ví dụ `$lecture-slide-architect` + `$interactive-slides` hoặc `$slide-design-pro`): xuất **4-marker `content.md` (§2.4)** hoặc **Design-Ready Deck Brief (§2.3)** rồi **gọi / bàn giao trực tiếp ngay cho skill đích** để dựng slide.
  - **Người dùng muốn copy-paste sang chat/công cụ khác** (ví dụ `merge.html` trong `interactive-slides`, Gemini Canvas mới hoặc phiên `ppt-master` riêng): xuất `content.md` hoặc Brief sạch và **DỪNG GỌN** để người dùng sao chép.
- **Chia lô đa buổi (Multi-Session Batching):** Mỗi **Design-Ready Deck Brief** tối đa **`<= 15` slides** (1 buổi 45 phút/Brief). Với học phần nhiều buổi (`> 15` slides), xuất từng Brief theo buổi và dừng chờ xác nhận trước khi sang buổi kế tiếp.

### 2.3 Template: Design-Ready Deck Brief (Gói bàn giao chuẩn cho External Designer)
Sau khi Stage 2B đã được giảng viên duyệt (`Pending KU = 0`, đạt đủ 5 Luật Anti-Slop), xuất gói bàn giao tự chứa tách bạch rõ **Content & Fact Lock (Bất biến)** và **Visual Guardrails (Linh hoạt — không xung đột thẩm mỹ của plugin thiết kế ngoài)**:

```markdown
# DESIGN-READY DECK BRIEF (HANDOFF FROM lecture-slide-architect)
<!-- Batch limit: <= 15 slides per Brief (1 x 45-min session) -->

## 1. Content & Fact Lock (IMMUTABLE — DO NOT ALTER, DROP, OR FABRICATE)
- **Coverage & Academic Integrity:** All mapped KUs, exact Vietnamese/English technical terms, `mustIncludeLabels`, `mustNotInclude`, student bullets (verbatim), `definitionBox`/`rememberBox` callouts, `visual.caption`, and `sources` are LOCKED.
- **Zero AI Meta-Talk on Slides AND in Spoken Notes:** Keep titles, subtitles, bullets, captions, AND spoken `speakerNotes` free of source/pipeline meta-talk (never `"theo giáo án"`, `"tài liệu nêu"`, `"tái dựng theo hình nguồn"`, `"minh họa khái niệm"`). Put any syllabus scope caveats strictly in `Teacher Scope Caveats (notesElaboration)` — off the slide and separate from spoken script.
- **Presenter Notes Separation:** Put `speakerNotes` (direct speech to learners, `≈ 60–80` words/min + `💬`/`📚`) and `notesElaboration` exclusively in the Presenter Notes pane — NEVER render notes onto the slide canvas.

## 2. Visual Guardrails (FLEXIBLE DESIGN CONTRACT — Apply your native design craft within these bounds)
- **Canvas & Accessibility:** 16:9 widescreen (`1920×1080`), uniform `30px` safe margin (`signatureOverlay: off` unless requested), WCAG AA `>= 4.5:1` text contrast (AAA preferred), typography floors (H1 `40–46pt`, H2 `30–34pt`, Body `>= 26pt`, Bullets `>= 22–24pt`, Caption `>= 18–20pt`), pure Unicode Vietnamese (no raw LaTeX/Markdown).
- **Projector-Safe Contrast & 3 Semantic Accent Roles:** Card/table borders `>= 3:1` (never washed-out `#F6F9FA` + `1px #A9BAC4`). Base Education palette (`#2E5266` / `#6E8898` / `#2C3E50` / `#FFFFFF`) paired with 3 disciplined semantic roles (adapt tones harmoniously if using a custom theme):
  - **Signal Amber (`#D97706`):** Active highlights, `GHI NHỚ` callouts, key clock/trigger markers.
  - **Feedback Teal (`#0F766E`):** Positive mechanisms, retention/feedback paths, `ĐỊNH NGHĨA CHUẨN` callouts.
  - **Alert Crimson (`#DC2626`):** Warnings, `commonMistakes`, forbidden/active-low states.
- **Anti-Monotony Layout Rotation:** Rotate `>= 4` archetypes across the deck (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`); max `2` consecutive slides with the same archetype; NEVER repeat generic subheads like `"KIẾN THỨC TRỌNG TÂM"`.

## 3. Slide-by-Slide Handoff Specification (`FinalN <= 15` slides in this Brief · Pending KU = 0)

### SLIDE [XX]: [Verbatim Student Title]
- **Type:** `[25 canonical §9 type]` | **Layout Archetype:** `[hero-cover | visual-dominant | content-split | comparison-split | cards-grid | quiz-card]` | **Topic Subhead:** `[Unique topic-specific subhead or NONE]`
- **Session / Section / Covered KUs / Pacing:** `Buổi X | S# | [KU-..] | ~X.X phút`
- **Student Bullets (IMMUTABLE — `2–4` visual-heavy / `3–5` text-led core / `0–3` opening):**
  - [Bullet 1 — Unicode Vietnamese, 10–16w, acronyms expanded on first appearance]
  - [Bullet 2]
- **Pedagogical Callout Box (IMMUTABLE when present; >= 25% Core/Closing, min 2 on full decks >= 6):**
  - **[ĐỊNH NGHĨA CHUẨN — Teal `#0F766E`]** hoặc **[GHI NHỚ — Amber `#D97706`]** hoặc **[LỖI THƯỜNG GẶP — Crimson `#DC2626`]**: `[Exact callout text]`
- **Technical Visual Blueprint (FACT-LOCKED):**
  - **Kind / Mode / Source Anchor:** `[diagram|table|circuit|flowchart|comparison|tree|timeline|process]` · `[reproduce|reconstruct|conceptual]` · `[File – Hình/Bảng – tr.]`
  - **Caption (display below visual):** `[Meaningful Vietnamese caption — zero meta-talk]`
  - **Alt Text:** `[Concise accessibility description]`
  - **Semantic Accent Roles Used:** `[e.g., highlight Amber #D97706, positive/feedback Teal #0F766E, warning Crimson #DC2626]`
  - **Attached SVG / PNG (`03` §1.10) or Explicit Geometry / Pinout / Waveform / Tree Spec** *(mandatory whenever simple `{nodes, edges}` cannot represent the diagram accurately)*:
    - `[Example — IC / Flip-Flop symbols: rectangle center; LEFT pins J(top-left), K(bottom-left), CK(mid-left with Signal Amber rising-edge triangle ▶); TOP pin Pr with Alert Crimson active-low bubble ○; BOTTOM pin CL with Alert Crimson bubble ○; RIGHT pins Q(top-right), Q̅(bottom-right with overline).]`
    - `[Example — Timing Waveforms: aligned horizontal time axis t; square-wave high/low plateaus; Signal Amber vertical rising-edge arrows strictly aligned to transition edges — NEVER crossing the waveform body; labeled T, t_H, t_L.]`
    - `[Example — Multi-Level Trees: explicit 3-tier hierarchy root → level-1 branches (left/right orthogonal connectors, never stacked under sibling) → level-2 leaves with zero disconnected stubs.]`
    - `[Tables/Comparisons: exact markdown columns & rows, bold primary header, zebra rows, crisp >= 3:1 borders.]`
  - **Must Include / Must Not Include:** `[Labels]` / `[Forbidden artifacts]`
- **Presenter Speaker Notes (PUT IN NOTES PANE ONLY — direct speech `≈ 60–80` words/min):**
  > [Natural spoken Vietnamese with transition, visual pointer, guiding question `💬 CÂU HỎI GỢI MỞ:` / self-reading `📚 TỰ HỌC:` if applicable — ZERO `"giáo án nêu..."` meta-talk.]
- **Teacher Scope Caveats (`notesElaboration`, optional — keep off slide & out of spoken script):** `[Any syllabus boundary or background-example note, if needed]`
- **Sources (subtle footer):** `[File – mục/trang; tag BỔ SUNG – KIẾN THỨC NỀN here if background example]`
```

### 2.4 Interactive HTML5 Handoff (`xuan2261/interactive-slides` — Loose Composition, Zero Vendoring)
Khi đầu ra là **slide HTML5**, ưu tiên kết hợp với skill **[`xuan2261/interactive-slides`](https://github.com/xuan2261/interactive-slides)** (`v6.0+`: Reveal.js 5.2, KaTeX, Chalkboard, Menu, Speaker View, Light/Dark mode, 2 Core + 4 Universal + 17 `dtso` widgets tương tác):
- **CLI / Python tự động:** `json2slides convert deck.json -f html` (hoặc `build_pptx_mini.py deck.json --html slides.html`) tự động phát hiện `interactive-slides` nếu đã cài (`--html-engine auto`), hoặc xuất thẳng tệp 4 marker: `json2slides export deck.json --target interactive-slides -o content.md` / `build_pptx_mini.py deck.json --interactive-slides content.md`.
- **Hợp đồng 4 marker bắt buộc (`validate.mjs --strict` + `check_logic.mjs`):**
  1. `@@META@@` — 1 dòng JSON hợp lệ: `{"lang":"vi","profile":"general"|"hvhq","packs":["auto"],"logo":"none"|"hvhq"}` (profile `hvhq` cho Học viện Hải quân / `CĐR 1`; `general` cho các học phần khác).
  2. `@@TITLE@@` — Tên bài giảng **thuần text, KHÔNG escape HTML** (vì `build.mjs` / `build_web.py` tự escape khi nạp template).
  3. `@@THEME_OVERRIDE@@` — CSS phụ dùng biến `var(--...)` của `interactive-slides` (**TUYỆT ĐỐI KHÔNG** đặt `#hex` nội tuyến trong `style="..."` của `<section>` ngoài `<svg>`).
  4. `@@SLIDES@@` — Chuỗi `<section>...</section>`: slide 1 có `<h1>`, từ slide 2 trở đi bắt buộc có `<aside class="notes">`, mỗi `<section>` chứa **`<= 1` widget bài tập** (`data-widget="quiz"` hoặc widget môn học; tự tách câu MCQ nhiều ý sang từng `<section>`), giữ nguyên số thứ tự phương trình (`2³ = 8.`), chèn `data-widget="random-picker"` khi profile là `hvhq`, và kết thúc bằng 1 trong 2 slide cuối có nội dung Tổng kết/Tóm tắt/Ghi nhớ.
- **Ghép HTML trên Web (0-CLI):** Dán `content.md` vào `merge.html` (trong gói `xuan2261/interactive-slides`), chạy `build_web.py --content content.md --template TEMPLATE-offline.html --out slides.html`, hoặc bàn giao trực tiếp trong cùng phiên chat cho **`$interactive-slides`** / **`/interactive-slides`**.

---

## 3. Gemini Web (`@gmail.com` — Gemini App Skills)

> **Lưu ý trung thực về nền tảng Gemini Web:** **Gemini App Skills và Gemini Canvas KHÔNG thể chạy đồng thời trong cùng 1 lượt/phiên chat**. Khi giảng viên dùng Skill trên `gemini.google.com`, chọn rõ 1 trong 2 lộ trình sau:

### Route 1 — 2-Step Miễn Phí ra Google Slides / PPTX (Skill → Gemini Canvas)
1. **Bước 1 (Trong chat chạy Skill):** Chốt Coverage Gate (`Pending KU = 0`) + Teaching Moves + 5 Luật Anti-Slop, sau đó xuất **2 khối sạch**:
   - **Khối A — Tự kiểm (chưa chạy linter chính thức):** Bảng đối chiếu `| Slide # | Title | Type (25 §9) | Layout Archetype | Covered KUs | Visual Kind | Callout/Caption | Sources |` kèm checklist rà soát `04a` §3.2 (không gắn huy hiệu PASS giả).
   - **Khối B — Canvas-Ready Deck Brief:** Dùng cấu trúc gọn theo **Design-Ready Deck Brief (Mục 2.3, tối đa 15 slides/Brief)** kèm câu lệnh mở đầu:
     *"Hãy tạo bài thuyết trình 16:9 học thuật tiếng Việt từ Design-Ready Deck Brief dưới đây (xoay vòng >= 4 bố cục, bảng màu Education + 3 màu nhấn Amber `#D97706` / Teal `#0F766E` / Crimson `#DC2626`, tương phản khung >= 3:1, lề 30px, giữ nguyên Callout boxes, sơ đồ kỹ thuật và Speaker Notes), rồi bật nút Export to Google Slides."*
2. **Bước 2 (Mở 1 chat Gemini Canvas mới):** Dán Khối B vào phiên **Gemini Canvas** mới → bấm **Export to Google Slides** (hoặc tải `.pptx` / PDF).

### Route 2 — Slide HTML5 Ngoại Tuyến (`interactive-slides` Ưu Tiên + Fallback Zero-CDN)
- **Route 2A (Khuyên dùng — Khi đã cài skill `/interactive-slides` hoặc dùng `merge.html` của `xuan2261/interactive-slides`):**
  1. Chạy Stage 1 → Stage 2A → Stage 2B với `lecture-slide-architect` (đủ Coverage `Pending = 0`, Teaching Moves, 5 Luật Anti-Slop, `visual.svg`).
  2. Xuất đúng **khối 4 marker (`@@META@@`, `@@TITLE@@`, `@@THEME_OVERRIDE@@`, `@@SLIDES@@`)** theo §2.4 rồi gọi **`/interactive-slides`** (nếu có trong Workspace/Gem Skill) hoặc dán 4 marker vào **`merge.html`** để đóng gói ngay bản Reveal.js 5.2 + KaTeX + widget tương tác ngoại tuyến 100%.
- **Route 2B (Fallback — 1-Step Zero-CDN HTML khi KHÔNG có `interactive-slides`):**
  - Xuất **1 file `.html` tự chứa duy nhất**:
    - **Zero-CDN & Pure-LLM Safe CSP:** Không tải script/font/CSS ngoài. Vì Gemini Web không tính digest SHA-256 của `<script>` một cách tất định, dùng `default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'unsafe-inline'; font-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none';` **HOẶC** điều hướng thuần CSS (`:target`/radio inputs) để trình duyệt không chặn các phím điều khiển slide! *(Strict `script-src 'sha256-...'` chỉ áp dụng cho tool build tất định `json2slides` & `build_pptx_mini.py` fallback.)*
    - **Khung 16:9 + Xoay vòng bố cục + Tương phản máy chiếu:** `aspect-ratio: 16 / 9`, `padding: 30px`, xoay vòng `>= 4` layout archetypes, viền khung `>= 3:1`, 3 màu nhấn ngữ nghĩa (`#D97706`, `#0F766E`, `#DC2626`), font `'Segoe UI', 'Roboto', 'DejaVu Sans', system-ui, sans-serif`, WCAG AA `>= 4.5:1`.
    - **Escape HTML đầy đủ:** Render native `<table>`, `<svg>` sạch (`03` §1.10) cho sơ đồ kỹ thuật, callout `ĐỊNH NGHĨA CHUẨN` / `GHI NHỚ`, chân trang `Nguồn:`, 0 AI meta-talk trên mặt slide và trong `speakerNotes`.
    - **Phím tắt giảng đường:** `←`/`→`/`Space` chuyển slide, **`N`** Speaker Notes, **`F`** fullscreen, **`B`** blackout, **`R`** đáp án MCQ.

---

## 4. Claude Web (`claude.ai`)

Trên `claude.ai`, sau khi Skill chốt Coverage Gate (`Pending KU = 0`) và hoàn tất Stage 2B theo Teaching Moves & 5 Luật Anti-Slop:
- **Xuất `.pptx` qua Anthropic built-in `pptx` skill:** Chuyển trực tiếp **Design-Ready Deck Brief (Mục 2.3)** (hoặc Stage 4A JSON) kèm layout rotation, 3 semantic accents, Technical Visual Blueprints (`visual.svg`/`imageFile`) và `speakerNotes` tiếng Việt (`≈ 60–80` từ/phút) cho built-in `pptx` skill của Claude tạo tệp `.pptx`.
- **Trình chiếu HTML5 tương tác (`xuan2261/interactive-slides` hoặc Claude Artifacts fallback):** Nếu dùng `interactive-slides`, xuất 4-marker `content.md` (§2.4) để build bằng `build.mjs`/`merge.html` (Reveal.js 5.2 + KaTeX + widget tương tác); ngược lại, xuất 1-file zero-CDN 16:9 HTML deck (inline CSS/JS, pure-LLM safe CSP `script-src 'unsafe-inline'` với `default-src 'none'` hoặc zero-JS CSS navigation; phím tắt `N`/`F`/`B`/`R`, SVG vector sắc nét & bảng chuẩn tiếng Việt Unicode) để xem trước trong Artifact hoặc tải về trình chiếu ngoại tuyến.

---

## 5. Legacy Stage 4B — Banana-Ready JSON (Archived Compat)

> *Giữ lại để tương thích ngược cho người dùng vẫn sử dụng add-on Nano Banana JSON mode / Google Slides JSON cũ (4 types: `title | content | summary | quiz`, **không** xuất `visualSpec`). Để dán prompt văn liền mạch vào Google Slides `"Help me visualize → Slide"`, dùng Stage 3.5 `EDU_DS_V1_MINI` trong `references/03-stage3-design-and-visual-prompts.md`.*

### 5.1 Banana-Ready Per-Slide Schema
```json
{
  "slideNumber": 1,
  "type": "title|content|summary|quiz",
  "title": "…",
  "mainPoints": ["…"],
  "visualization": {
    "type": "diagram|table|flow|timeline|process|image",
    "description": "renderDescription (ưu tiên, khác description/altText) hoặc fallback 6 dòng WHAT/SOURCE/MODE/LOCK/SPEC/ALT"
  },
  "speakerNotes": "… (lời nói trực tiếp ≈ 60–80 từ/phút)",
  "sources": ["<file> – mục/trang …"],
  "colors": { "background": "#FFFFFF", "title": "#2E5266", "text": "#2C3E50", "accent": "#D97706" }
}
```

### 5.2 Bảng Ánh Xạ 25 §9 Types → 4 Banana Types & 11 `visual.kind` → 6 Banana Kinds
- **Slide `type` (25 → 4):**
  - `title` (3): `title`, `session_divider`, `section`
  - `content` (14): `hook`, `outcomes`, `agenda`, `purpose`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `appendix`
  - `quiz` (4): `check_previous_essay` (TRƯỚC), `check_previous_mcq` (SAU), `exercise`, `quiz`
  - `summary` (4): `recap`, `conclusion_guidance`, `summary`, `references`
- **`visual.kind` (11 → 6):** `diagram`/`circuit`/`tree`/`list`/`text` → `diagram` · `flowchart` → `flow` · `table`/`comparison` → `table` · `timeline` → `timeline` · `process` → `process` · `image` → `image`.
- **`visualization.description`:** Ưu tiên `visual.renderDescription` (khác biệt với `description`/`altText`); nếu thiếu thì ghép 6 dòng `WHAT` (16:9) / `SOURCE` / `MODE` / `LOCK` (`include=...; exclude=...`) / `SPEC` / `ALT`.

### 5.3 Legacy Stage 4B Prompt Template (1 Slide / Lần)
```text
RUN STAGE 4B for Slide X.

Xuất 1 slide JSON hợp lệ theo schema Banana-ready (archived compat):
- Map `type` (25 canonical → 4 Banana: title|content|summary|quiz) và `visual.kind` (11 → 6: diagram|table|flow|timeline|process|image).
- Ưu tiên `visual.renderDescription` (hoặc fallback 6 dòng WHAT/SOURCE/MODE/LOCK/SPEC/ALT) cho `visualization.description`.
- Giữ `speakerNotes` lời nói trực tiếp ≈ 60–80 từ/phút, `sources` không rỗng, 0 AI meta-talk trên slide và trong `speakerNotes`, `colors` Education/Learning + semantic accents. KHÔNG đưa `visualSpec` vào output.

CHỈ XUẤT 1 SLIDE DUY NHẤT.
```

### 5.4 Mẹo Vận Hành Nhanh Google Slides AI & Hình Giáo Trình
- **Không để Speaker Notes lọt vào ảnh:** Khi dùng Stage 3.5 `EDU_DS_V1_MINI`, chỉ dán phần từ `Create a 16:9...` đến hết `SAFE ZONE 30PX...`; dán `[PRESENTER NOTES]` vào khung Speaker Notes.
- **Hình `mode: reproduce` (`criticality: high`):** Với mạch điện hoặc đồ thị đo đạc chuẩn trong giáo trình, chèn/crop ảnh gốc lên slide thay vì để AI vẽ lại tự do.

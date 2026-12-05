# Branch B — Honest ChatGPT Runtime, External Slide Designer Handoff & Web Delivery (v6.1.0)

> **OUTPUT BRANCH B (WEB-NATIVE, MULTI-PLUGIN HANDOFF & OFFLINE HTML):** Use this reference when running inside consumer web interfaces without local `json2slides` Node CLI — **ChatGPT Web**, **External Slide Designer Plugins** (`$slide-design-pro`, `ppt-master`, Gemini Canvas, ChatGPT Slides, Claude `pptx`/Artifacts), **Gemini Web (`@gmail.com`)**, **Claude Web (`claude.ai`)**, or archived **Stage 4B Banana JSON**. **NEVER** mix Stage 4A Universal JSON and Legacy Stage 4B Banana JSON in one output.

---

## 1. ChatGPT Web — Honest Plugin Runtime Rule (BẮT BUỘC)

> **Sự thật nền tảng đã kiểm chứng thực tế trên ChatGPT Web:**
> **ChatGPT Web Skills-only Plugins (`capabilities: ["Read"]`)** chỉ nạp `SKILL.md` và `references/` vào ngữ cảnh đọc (*Read context*) — **KHÔNG tự động mount `scripts/build_pptx_mini.py` vào sandbox Code Interpreter `/mnt/data/`**.

Trước khi thực thi `build_pptx_mini.py` trong Code Interpreter, **LUÔN kiểm tra tồn tại trên filesystem trước**:

```python
import os

candidates = [
    "build_pptx_mini.py",
    "/mnt/data/build_pptx_mini.py",
    "skills/lecture-slide-architect/scripts/build_pptx_mini.py",
    "scripts/build_pptx_mini.py",
]
builder_path = next((p for p in candidates if os.path.exists(p)), None)
```

### Trường hợp 1 — `builder_path` TỒN TẠI trên disk *(ChatGPT Project đã upload `build_pptx_mini.py`, user đính kèm file trong chat, hoặc Codex/Claude local workspace)*
1. Chốt **Coverage Gate (`Pending KU = 0`)** và kiểm đủ **5 Luật Anti-Slop + 16 chất lượng cổng** (xem `SKILL.md` & `04a`).
2. Ghi `/mnt/data/deck.json` chuẩn Universal JSON v6.1.0 (root `defaultStyle`, compact `visualSpec` cho 9 structured kinds, `>= 25%` Core/Closing có `definitionBox`/`rememberBox`, `>= 50%` visual có `caption`, `renderDescription` khác biệt `description`/`altText`, 0 AI meta-talk trên slide).
3. Chạy builder chuẩn:
   ```bash
   python3 "$builder_path" /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html --theme education
   ```
4. Trả đủ **3 tệp tải về** (`deck.json`, `deck.pptx` bảng native + sơ đồ, `slides.html` zero-CDN strict **SHA-256 CSP `default-src 'none'`**) và nhắc rõ:
   > *"Hãy tải ngay cả `deck.pptx`, `slides.html` và `deck.json` vì sandbox Code Interpreter sẽ xóa tệp tạm sau thời gian chờ (idle timeout)."*

### Trường hợp 2 — `builder_path` KHÔNG tồn tại trên disk *(ChatGPT Web Skills-only Plugin chưa upload `build_pptx_mini.py`)*
- **⛔ CỔNG DỪNG CỨNG:** **TUYỆT ĐỐI KHÔNG âm thầm tự viết một script Python tạm bợ (ad-hoc) để vẽ PPTX/HTML tách rời khỏi `Universal.json`!** *(Thực nghiệm chứng minh script ad-hoc tạo hàng trăm hình rời, lệch hình giữa JSON và PPTX, tràn khung và vỡ font trên giảng đường.)*
- Thay vào đó, **nói rõ tình trạng môi trường một cách trung thực** và đề xuất đúng **2 lối ra sắc gọn** cho giảng viên chọn:
  - **Lối (a) — Xuất `Universal.json` chuẩn v6.1.0 để dựng bằng builder chính thức:** Xuất `deck.json` đã kiểm định đầy đủ (đạt 16 cổng) kèm hướng dẫn: **(1)** chạy cục bộ `node dist/cli.js convert deck.json --format both --strict -o output` bằng `json2slides`, **HOẶC (2)** upload tệp `build_pptx_mini.py` vào ngay cuộc trò chuyện / ChatGPT Project rồi gọi lại lệnh dựng để nhận `deck.pptx` + `slides.html` chuẩn.
  - **Lối (b) — Bàn giao Design-Ready Deck Brief sang Plugin thiết kế slide ngoài (Mục 2 bên dưới):** Nếu giảng viên muốn slide hoàn thiện đẹp mắt ngay trên web, chuyển giao toàn bộ nội dung học thuật đã khóa (Stage 2B) theo cấu trúc **Design-Ready Deck Brief** sang `$slide-design-pro`, `$slide-design-pro---rebuilt`, `ppt-master`, **ChatGPT Slides**, **Gemini Canvas**, hoặc **Claude Artifacts / `pptx`**.

---

## 2. Official Multi-Plugin Composition Protocol & External Slide Designer Handoff

Dùng khi giảng viên kết hợp **`$lecture-slide-architect`** với một công cụ/plugin dựng slide chuyên biệt (**`$slide-design-pro`**, **`$slide-design-pro---rebuilt`**, **`ppt-master`**, **Gemini Canvas**, **ChatGPT Slides**, **Claude `pptx` / Artifacts**).

### 2.1 Phân vai rạch ròi (Role Split)
- **`lecture-slide-architect` (Kiến trúc sư Sư phạm & Nội dung):** Chịu trách nhiệm toàn bộ chiều sâu học thuật — Stage 1 (Content Map, KU List, Glossary Draft, Coverage Matrix, Auto-Sizing `FinalN` & `Session time plan` 45p) → Stage 2A (Skeleton Table + `Pending KU = 0` + kế hoạch xoay vòng bố cục) → Stage 2B (Nội dung chuẩn từng slide, Callout boxes `definitionBox`/`rememberBox`, Oral `speakerNotes`, `sources`, và **Technical Visual Blueprints** chính xác chuyên ngành).
- **External Slide Designer Plugin (Kỹ sư Mỹ thuật & Trình bày):** Chịu trách nhiệm dựng bố cục thị giác đẹp mắt, căn lề, màu nhấn, sơ đồ vector sắc nét và xuất tệp `.pptx` / `.html` / Google Slides từ bản đặc tả **Design-Ready Deck Brief**.

### 2.2 HARD `full stage` STOP RULE (Cấm chạy tắt hoặc ngắt cụt!)
- Bất cứ khi nào người dùng chỉ định **`full stage` / `từng stage` / `từng bước`** — **ngay cả khi trong cùng câu lệnh có nhắc tới plugin thiết kế slide ngoài** (ví dụ: *"làm buổi 5, full stage, dùng `$slide-design-pro` để tạo slides"*):
  1. **CHỈ thực hiện và xuất ĐẦY ĐỦ 100% đầu ra của Stage HIỆN TẠI** (ví dụ Stage 1 phải có đủ cả 5 phần + công thức `BaseSlidesKU`/`NeedKU`/`CoreSlidesTime`/`NeedTime`/`FinalN` + bảng thời gian 45 phút không để trống).
  2. **DỪNG GỌN** ở cuối Stage đó và chờ giảng viên duyệt trước khi sang bước kế tiếp:
     `Stage 1 (Full 5 parts) → ⛔ STOP → Stage 2A (Skeleton + Pending=0) → ⛔ STOP → Stage 2B (Full Content + Callouts + Technical Visual Blueprints + Notes) → ⛔ STOP → Stage 3/4 External Designer Handoff`.
  3. **TUYỆT ĐỐI KHÔNG** tóm tắt Stage 1 thành 2 đoạn văn rồi bỏ lửng, và KHÔNG nhảy thẳng sang plugin thiết kế khi chưa hoàn tất Stage 2B!

### 2.3 Template: Design-Ready Deck Brief (Gói bàn giao chuẩn cho External Designer)
Sau khi Stage 2B đã được giảng viên duyệt (`Pending KU = 0`, đạt đủ 5 Luật Anti-Slop), xuất gói bàn giao tự chứa sau để dán/chuyển thẳng sang plugin thiết kế slide ngoài:

```markdown
# DESIGN-READY DECK BRIEF (HANDOFF FROM lecture-slide-architect v6.1.0)

## 1. Deck Design Contract (LOCKED — DO NOT VIOLATE)
- **Aspect Ratio & Safe Zone:** 16:9 (1920×1080), uniform 30px margin on all 4 sides (`signatureOverlay: off` unless requested).
- **Projector-Safe Palette (Contrast >= 3:1 for ALL cards/borders/tables; NEVER washed-out `#F6F9FA` + `1px #A9BAC4`):**
  - Base: Primary `#2E5266`, Secondary `#6E8898`, Dark Text `#2C3E50`, Canvas `#FFFFFF`, Structural Border `#475569` (`1.5–2px`).
  - **3 Mandatory Semantic Accents:**
    - **Signal Amber `#D97706`** — Clock edges, active highlights, `GHI NHỚ` callouts.
    - **Feedback Teal `#0F766E`** — Feedback loops, memory/state retention, `ĐỊNH NGHĨA CHUẨN` callouts.
    - **Alert Crimson `#DC2626`** — Active-low bubbles (`Pr`, `CL`), warnings, `commonMistakes`, forbidden states.
- **Typography Floors (Lecture Hall):** H1 `40–46pt` Bold, H2 `30–34pt` SemiBold, Body `>= 26pt`, Bullets `>= 22–24pt` (NEVER `< 22pt`), Caption `>= 18–20pt`. Pure Unicode Vietnamese, zero raw LaTeX/Markdown.
- **Anti-Monotony Layout Rotation:** Rotate `>= 4` archetypes (`hero-cover`, `visual-dominant-65`, `split-40-60`, `comparison-split`, `cards-grid`, `quiz-card`); max `2` consecutive slides with the same archetype; **NEVER** repeat generic subheads like `"KIẾN THỨC TRỌNG TÂM"`.
- **Zero AI Meta-Talk on Student Slides:** Keep all bullets, titles, and captions 100% clean academic Vietnamese (no `"theo giáo án"`, `"nêu trong giáo án"`, `"tái dựng theo hình nguồn"`). Scope notes belong strictly in Presenter Notes.

## 2. Slide-by-Slide Handoff Specification (`FinalN` slides · Pending KU = 0)

### SLIDE [XX]: [Verbatim Student Title]
- **Type:** `[25 canonical §9 type]` | **Layout Archetype:** `[hero-cover | visual-dominant-65 | split-40-60 | comparison-split | cards-grid | quiz-card]` | **Topic Subhead:** `[Unique topic-specific subhead or NONE]`
- **Session / Section / Covered KUs / Pacing:** `Buổi X | S# | [KU-..] | ~X.X phút`
- **Student Bullets (KEEP VERBATIM — `2–4` visual-heavy / `3–5` text-led core / `0–3` opening):**
  - [Bullet 1 — Unicode Vietnamese, 10–16w, acronyms expanded on first appearance]
  - [Bullet 2]
- **Pedagogical Callout Box (Include verbatim when present; >= 25% Core/Closing, min 2 slides):**
  - **[ĐỊNH NGHĨA CHUẨN — Teal `#0F766E` border]** hoặc **[GHI NHỚ — Amber `#D97706` border]** hoặc **[LỖI THƯỜNG GẶP — Crimson `#DC2626` border]**: `[Exact callout text]`
- **Technical Visual Blueprint (EXACT — DO NOT SIMPLIFY OR INVENT):**
  - **Kind / Mode / Source Anchor:** `[diagram|table|circuit|flowchart|comparison|tree|timeline|process]` · `[reproduce|reconstruct|conceptual]` · `[File – Hình/Bảng – tr.]`
  - **Caption (display below visual):** `[Meaningful Vietnamese caption — zero meta-talk]`
  - **Alt Text:** `[Concise accessibility description]`
  - **Semantic Colors Used:** `[e.g., Amber #D97706 for CK rising edge, Teal #0F766E for Q feedback, Crimson #DC2626 for active-low Pr/CL bubbles]`
  - **Explicit Geometry / Pinout / Waveform / Tree Spec** *(mandatory whenever simple `{nodes, edges}` cannot represent the diagram accurately)*:
    - `[For IC / Flip-Flop symbols: rectangle center; LEFT pins J(top-left), K(bottom-left), CK(mid-left with Signal Amber rising-edge triangle ▶); TOP pin Pr with Alert Crimson active-low bubble ○; BOTTOM pin CL with Alert Crimson bubble ○; RIGHT pins Q(top-right), Q̅(bottom-right with overline).]`
    - `[For Timing Waveforms: aligned horizontal time axis t; square-wave high/low plateaus; Signal Amber vertical rising-edge arrows strictly aligned to transition edges — NEVER crossing the waveform body; labeled T, t_H, t_L.]`
    - `[For Multi-Level Trees: explicit 3-tier hierarchy root → level-1 branches (left/right orthogonal connectors, never stacked under sibling!) → level-2 leaves with zero disconnected stubs.]`
    - `[For Tables/Comparisons: exact markdown columns & rows, bold primary header #2E5266, zebra rows, crisp >= 3:1 borders.]`
  - **Must Include / Must Not Include:** `[Labels]` / `[Forbidden artifacts]`
- **Presenter Speaker Notes (PUT IN NOTES PANE ONLY — 80–120w oral Vietnamese):**
  > [Natural spoken Vietnamese with transition, visual pointer, guiding question `💬 CÂU HỎI GỢI MỞ:` / self-reading `📚 TỰ HỌC:` if applicable, and any scope disclaimers kept strictly off the slide.]
- **Sources (subtle footer):** `[File – mục/trang]`
```

---

## 3. Gemini Web (`@gmail.com` — Gemini App Skills)

> **Lưu ý trung thực về nền tảng Gemini Web:** **Gemini App Skills và Gemini Canvas KHÔNG thể chạy đồng thời trong cùng 1 lượt/phiên chat**. Khi giảng viên dùng Skill trên `gemini.google.com`, chọn rõ 1 trong 2 lộ trình sau:

### Route 1 — 2-Step Miễn Phí ra Google Slides / PPTX (Skill → Gemini Canvas)
1. **Bước 1 (Trong chat chạy Skill):** Chốt Coverage Gate (`Pending KU = 0`) + 5 Luật Anti-Slop, sau đó xuất **2 khối sạch**:
   - **Khối A — Pre-Export Verification Table (16 checks):** `| Slide # | Title | Type (25 §9) | Layout Archetype | Covered KUs | Visual Kind | Callout/Caption | Sources |` + xác nhận `Pending KU = 0`, `Academic Visual >= 40%`, `>= 25% Callouts`, `>= 50% Captions`, `Zero AI Meta-Talk`, `Session Cap <= 15 (45p)`.
   - **Khối B — Canvas-Ready Deck Brief:** Dùng cấu trúc gọn theo **Design-Ready Deck Brief (Mục 2.3)** kèm câu lệnh mở đầu:
     *"Hãy tạo bài thuyết trình 16:9 học thuật tiếng Việt từ Design-Ready Deck Brief dưới đây (xoay vòng >= 4 bố cục, bảng màu Education + 3 màu nhấn Amber `#D97706` / Teal `#0F766E` / Crimson `#DC2626`, tương phản khung >= 3:1, lề 30px, giữ nguyên Callout boxes, sơ đồ kỹ thuật và Speaker Notes), rồi bật nút Export to Google Slides."*
2. **Bước 2 (Mở 1 chat Gemini Canvas mới):** Dán Khối B vào phiên **Gemini Canvas** mới → bấm **Export to Google Slides** (hoặc tải `.pptx` / PDF).

### Route 2 — 1-Step Trực Tiếp Trong Skill (Zero-CDN Offline 16:9 HTML Deck)
- Xuất **1 file `.html` tự chứa duy nhất** chuẩn v6.1.0:
  - **Zero-CDN & Strict SHA-256 CSP:** Không tải script/font/CSS ngoài (`default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-<HASH>'; img-src data:;`).
  - **Khung 16:9 + Xoay vòng bố cục + Tương phản máy chiếu:** `aspect-ratio: 16 / 9`, `padding: 30px`, xoay vòng `>= 4` layout archetypes, viền khung `>= 3:1`, 3 màu nhấn ngữ nghĩa (`#D97706`, `#0F766E`, `#DC2626`), font `'Segoe UI', 'Roboto', 'DejaVu Sans', system-ui, sans-serif`, WCAG AA `>= 4.5:1`.
  - **Escape HTML đầy đủ:** Render native `<table>`, `<svg>` sạch cho sơ đồ kỹ thuật, callout `ĐỊNH NGHĨA CHUẨN` / `GHI NHỚ`, chân trang `Nguồn:`, 0 AI meta-talk.
  - **Phím tắt giảng đường:** `←`/`→`/`Space` chuyển slide, **`N`** Speaker Notes, **`F`** fullscreen, **`B`** blackout, **`R`** đáp án MCQ.

---

## 4. Claude Web (`claude.ai`)

Trên `claude.ai`, sau khi Skill chốt Coverage Gate (`Pending KU = 0`) và hoàn tất Stage 2B theo 5 Luật Anti-Slop:
- **Xuất `.pptx` qua Anthropic built-in `pptx` skill:** Chuyển trực tiếp **Design-Ready Deck Brief (Mục 2.3)** (hoặc Stage 4A JSON) kèm layout rotation, 3 semantic accents, Technical Visual Blueprints và `speakerNotes` tiếng Việt cho built-in `pptx` skill của Claude tạo tệp `.pptx`.
- **Trình chiếu ngay qua Claude Artifacts (HTML):** Xuất 1-file zero-CDN 16:9 HTML deck (inline CSS/JS, SHA-256 CSP, phím tắt `N`/`F`/`B`/`R`, SVG vector sắc nét & bảng chuẩn tiếng Việt Unicode) để xem trước trong Artifact hoặc tải về trình chiếu ngoại tuyến.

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
  "speakerNotes": "… (script văn nói 80–120 từ)",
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
- Giữ `speakerNotes` 80–120 từ văn nói, `sources` không rỗng, 0 AI meta-talk trên slide, `colors` Education/Learning + semantic accents. KHÔNG đưa `visualSpec` vào output.

CHỈ XUẤT 1 SLIDE DUY NHẤT.
```

### 5.4 Mẹo Vận Hành Nhanh Google Slides AI & Hình Giáo Trình
- **Không để Speaker Notes lọt vào ảnh:** Khi dùng Stage 3.5 `EDU_DS_V1_MINI`, chỉ dán phần từ `Create a 16:9...` đến hết `SAFE ZONE 30PX...`; dán `[PRESENTER NOTES]` vào khung Speaker Notes.
- **Hình `mode: reproduce` (`criticality: high`):** Với mạch điện hoặc đồ thị đo đạc chuẩn trong giáo trình, chèn/crop ảnh gốc lên slide thay vì để AI vẽ lại tự do.

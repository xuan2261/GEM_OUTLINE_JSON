# Branch B — Platform-Adaptive Web Delivery & Offline HTML (v6.0.1)

> **OUTPUT BRANCH B (WEB-NATIVE & OFFLINE HTML):** Use this reference when running inside consumer web interfaces without local `json2slides` Node CLI — **ChatGPT Web**, **Gemini Web (`@gmail.com`)**, **Claude Web (`claude.ai`)**, or archived **Stage 4B Banana JSON** add-ons. **NEVER** mix Stage 4A Universal JSON and Legacy Stage 4B Banana JSON in one output.

---

## 1. ChatGPT Web (Default — Code Interpreter + `build_pptx_mini.py`)

Khi plugin/skill được cài trên ChatGPT Web (hoặc khi người dùng tải lên `build_pptx_mini.py` trong ChatGPT Free Projects), ưu tiên **luồng mặc định Code Interpreter** (tất định, không cần internet, sinh file tải về ngay trong chat):

1. **Chốt Coverage Gate (`Pending KU = 0`):** Hoàn tất Stage 1 / Stage 2A (hoặc Fast Track 45m `<= 15` slides), bảo đảm đạt đủ **13 automated linter checks** (12 core gates + #3 structured `visualSpec`).
2. **Ghi `deck.json` vào `/mnt/data/`:** Xuất Universal JSON v6.0.1 (dùng root `defaultStyle` với `typographyPt` & `layout.ratio: "16:9"`, `theme`, có compact `visualSpec` cho 9 structured visual kinds, đủ `speakerNotes` tiếng Việt & `sources`).
3. **Chạy `build_pptx_mini.py` trong Python sandbox** *(đường dẫn: `scripts/build_pptx_mini.py` trong **Plugin ZIP**, hoặc `/mnt/data/build_pptx_mini.py` khi tải phẳng trong **ChatGPT Free Projects**)*:
   ```bash
   # ChatGPT Plugin ZIP:
   python3 scripts/build_pptx_mini.py /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html --theme education
   # ChatGPT Free Projects (flat file upload):
   python3 /mnt/data/build_pptx_mini.py /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html --theme education
   ```
   - **Đầu ra tải trực tiếp (3 tệp):**
     - `/mnt/data/deck.json` — nguồn SSOT để kiểm định lại (13 checks) hoặc chỉnh sửa sau.
     - `/mnt/data/deck.pptx` — slide 16:9 PowerPoint với **bảng gốc chỉnh sửa được (`add_table`)**, khối quy trình/timeline gốc, sơ đồ PNG tiếng Việt sắc nét (hoặc thẻ native nếu thiếu `matplotlib`), chân trang `Nguồn:`, và đầy đủ `speakerNotes` + `guidingQuestions` + `commonMistakes` + `miniCheck` trong Presenter Notes.
     - `/mnt/data/slides.html` — bản trình chiếu **zero-CDN offline 16:9** với **strict SHA-256 CSP (`default-src 'none'`)** mở trực tiếp trên trình duyệt giảng đường (`←`/`→`, `N` notes, `F` fullscreen, `B` blackout, `R` đáp án MCQ).
   - **⚠️ Nhắc người dùng tải ngay:** Luôn cảnh báo rõ: *"Hãy tải về cả `deck.pptx`, `slides.html` và `deck.json` ngay lập tức vì sandbox Code Interpreter của ChatGPT sẽ xóa tệp tạm sau khi hết thời gian chờ (idle timeout)."*
4. **Opt-in cho ChatGPT Plus / Pro / Edu — ChatGPT Slides:** Nếu người dùng muốn chỉnh sửa trực tiếp trên giao diện slide native của ChatGPT thay vì tải `.pptx`, chuyển thẳng dàn ý Stage 2B đã qua Coverage Gate (`Pending KU = 0`) + `renderDescription` sang **ChatGPT Slides** (nhắc giữ nguyên `bulletsOnSlide`, `sources`, và dán `speakerNotes` vào ghi chú thuyết trình).

---

## 2. Gemini Web (`@gmail.com` — Gemini App Skills)

> **Lưu ý trung thực về nền tảng Gemini Web:** Tại thời điểm hiện hành, **Gemini App Skills và Gemini Canvas KHÔNG thể chạy đồng thời trong cùng 1 lượt/phiên chat**. Vì vậy, khi giảng viên dùng Skill trên `gemini.google.com`, hãy chọn rõ 1 trong 2 lộ trình sau:

### Route 1 — 2-Step Miễn Phí ra Google Slides / PPTX (Skill → Gemini Canvas)
Phù hợp khi giảng viên cần file **Google Slides** hoặc **`.pptx`** chỉnh sửa trực tiếp trên Google Drive:
1. **Bước 1 (Trong chat chạy Skill):** Chốt Coverage Gate (`Pending KU = 0`), sau đó xuất **2 khối sạch** để người dùng sao chép:
   - **Khối A — Pre-Export Verification Table (Bảng kiểm tra độ phủ gọn — 13 checks):**
     `| Slide # | Title | Type (25 §9) | Covered KUs | Visual Kind | Sources |` + xác nhận `Pending KU = 0`, `Academic Visual >= 40%`, `Structured visualSpec OK`, `Session Cap <= 15 (45p)`.
   - **Khối B — Canvas-Ready Markdown:** Toàn bộ nội dung từng slide theo cấu trúc gọn (`## Slide X: [Title]`, 4–6 bullets `<= 16` từ, `[Visual: kind + renderDescription + labels]`, `[Notes: 80–120 từ]`, `[Nguồn: ...]`), kèm câu lệnh mở đầu:
     *"Hãy tạo bài thuyết trình 16:9 học thuật tiếng Việt từ dàn ý đã kiểm định dưới đây (bảng màu Education `#2E5266`/`#6E8898`/`#2C3E50`/`#FFFFFF`, lề an toàn 30px, giữ nguyên bảng/sơ đồ và ghi chú giảng viên), rồi bật nút Export to Google Slides."*
2. **Bước 2 (Mở 1 chat Gemini Canvas mới):** Người dùng dán Khối B vào phiên **Gemini Canvas** mới → bấm **Export to Google Slides** (hoặc tải `.pptx` từ Google Slides).

### Route 2 — 1-Step Trực Tiếp Trong Skill (Zero-CDN Offline 16:9 HTML Deck)
Phù hợp khi giảng viên muốn **trình chiếu ngay chỉ trong 1 lượt chat** mà không cần chuyển tab sang Canvas hay cài đặt công cụ:
- Xuất **1 file `.html` tự chứa duy nhất** tuân thủ nghiêm ngặt chuẩn v6.0.1:
  - **Zero-CDN & Strict CSP:** Không tải bất kỳ script/font/CSS ngoài nào (`default-src 'none'`; toàn bộ CSS/JS nội tuyến, trong đó `build_pptx_mini.py` và `json2slides` khóa bằng strict SHA-256 CSP `default-src 'none'`).
  - **Khung 16:9 + Font Tiếng Việt hệ thống:** `aspect-ratio: 16 / 9`, safe margin `30px` đều 4 cạnh, font `'Segoe UI', 'Roboto', 'DejaVu Sans', system-ui, sans-serif`, bảng màu Education/Dark đạt WCAG AA `>= 4.5:1`.
  - **Escape HTML đầy đủ:** Không chèn dữ liệu chưa escape vào DOM; render native `<table>`, khối sơ đồ/quy trình, callout `ĐỊNH NGHĨA CHUẨN` / `GHI NHỚ`, chân trang `Nguồn:`.
  - **Phím tắt giảng đường:** `←`/`→`/`Space` chuyển slide, **`N`** bật/tắt Speaker Notes, **`F`** toàn màn hình, **`B`** màn hình đen (blackout), **`R`** hiện/ẩn đáp án trắc nghiệm (`miniCheck`).

---

## 3. Claude Web (`claude.ai`)

Trên `claude.ai`, giảng viên có hai lựa chọn giao hàng tức thì sau khi Skill chốt Coverage Gate (`Pending KU = 0`):
- **Xuất `.pptx` qua Anthropic built-in `pptx` skill:** Chuyển trực tiếp Stage 2B Outline (hoặc Stage 4A JSON) kèm bảng màu Education/Dark, safe margin 30px, compact `visualSpec` và `speakerNotes` tiếng Việt cho built-in `pptx` skill của Claude tạo tệp `.pptx` tải về.
- **Trình chiếu ngay qua Claude Artifacts (HTML):** Xuất 1-file zero-CDN 16:9 HTML deck (inline CSS/JS, phím tắt `N`/`F`/`B`/`R`, bảng & sơ đồ chuẩn tiếng Việt Unicode) để xem trước trực tiếp trong khung Artifact hoặc tải về trình chiếu ngoại tuyến.

---

## 4. Legacy Stage 4B — Banana-Ready JSON (Archived Compat)

> *Giữ lại để tương thích ngược cho người dùng vẫn sử dụng add-on Nano Banana JSON mode / Google Slides JSON cũ (4 types: `title | content | summary | quiz`, **không** xuất `visualSpec`). Để dán prompt văn liền mạch vào Google Slides `"Help me visualize → Slide"`, dùng Stage 3.5 `EDU_DS_V1_MINI` trong `references/03-stage3-design-and-visual-prompts.md`.*

### 4.1 Banana-Ready Per-Slide Schema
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
  "speakerNotes": "… (script văn nói 80–120 từ)",
  "sources": ["<file> – mục/trang …"],
  "colors": { "background": "#FFFFFF", "title": "#2E5266", "text": "#2C3E50", "accent": "#9FB1BC" }
}
```

### 4.2 Bảng Ánh Xạ 25 §9 Types → 4 Banana Types & 11 `visual.kind` → 6 Banana Kinds
- **Slide `type` (25 → 4):**
  - `title` (3): `title`, `session_divider`, `section`
  - `content` (14): `hook`, `outcomes`, `agenda`, `purpose`, `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `appendix`
  - `quiz` (4): `check_previous_essay` (TRƯỚC), `check_previous_mcq` (SAU), `exercise`, `quiz`
  - `summary` (4): `recap`, `conclusion_guidance`, `summary`, `references`
- **`visual.kind` (11 → 6):** `diagram`/`circuit`/`tree`/`list`/`text` → `diagram` · `flowchart` → `flow` · `table`/`comparison` → `table` · `timeline` → `timeline` · `process` → `process` · `image` → `image`.
- **`visualization.description`:** Ưu tiên `visual.renderDescription`; nếu thiếu thì ghép 6 dòng `WHAT` (16:9) / `SOURCE` / `MODE` / `LOCK` (`include=...; exclude=...`) / `SPEC` / `ALT`.

### 4.3 Legacy Stage 4B Prompt Template (1 Slide / Lần)
```text
RUN STAGE 4B for Slide X.

Xuất 1 slide JSON hợp lệ theo schema Banana-ready (archived compat):
- Map `type` (25 canonical → 4 Banana: title|content|summary|quiz) và `visual.kind` (11 → 6: diagram|table|flow|timeline|process|image).
- Ưu tiên `visual.renderDescription` (hoặc fallback 6 dòng WHAT/SOURCE/MODE/LOCK/SPEC/ALT) cho `visualization.description`.
- Giữ `speakerNotes` 80–120 từ văn nói, `sources` không rỗng, `colors` Education/Learning. KHÔNG đưa `visualSpec` vào output.

CHỈ XUẤT 1 SLIDE DUY NHẤT.
```

### 4.4 Mẹo Vận Hành Nhanh Google Slides AI & Hình Giáo Trình
- **Không để Speaker Notes lọt vào ảnh:** Khi dùng Stage 3.5 `EDU_DS_V1_MINI`, chỉ dán phần từ `Create a 16:9...` đến hết `SAFE ZONE 30PX...`; dán `[PRESENTER NOTES]` vào khung Speaker Notes.
- **Hình `mode: reproduce` (`criticality: high`):** Với mạch điện hoặc đồ thị đo đạc chuẩn trong giáo trình, chèn/crop ảnh gốc lên slide thay vì để AI vẽ lại tự do.

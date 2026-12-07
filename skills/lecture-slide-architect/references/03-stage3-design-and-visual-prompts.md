# Stage 3 & Stage 3.5 — Design System, Structured Spec & Google Slides AI Prompts

> Reference for **Design System**, **Stage 3** (`RUN STAGE 3` — Structured Markdown Spec for designer/review & automated lint), and **Stage 3.5 / alias 3B** (`RUN STAGE 3.5` — `EDU_DS_V1_MINI` clean 16:9 prose prompts for Google Slides AI / Nano Banana).

---

## 1. Design System (Giảng đường Đại học)

Mục tiêu: slide **nghiêm túc – học thuật – trực quan**, đọc rõ từ cuối giảng đường.

### 1.1 Color Palettes & 3 Semantic Accents (Projector-Safe v6.3.0)

#### Palette mặc định: Education/Learning
```json
{
  "name": "Education/Learning",
  "primary": "#2E5266",
  "secondary": "#6E8898",
  "accent": "#9FB1BC",
  "text": "#2C3E50",
  "background": "#FFFFFF",
  "wcagStandard": "AAA (preferred), AA minimum"
}
```
- **Text trên nền trắng:** dùng `text` (`#2C3E50`).
- **Text trên nền `primary`/`secondary`:** dùng `#FFFFFF` (hoặc đảm bảo đạt WCAG AA/AAA).
- **Accent (`#9FB1BC`):** CHỈ dùng cho gạch chân, đường kẻ phụ, callout fill nhẹ — **TUYỆT ĐỐI KHÔNG** dùng làm chữ nhỏ trên nền trắng (dễ `< 4.5:1`).
- **Độ tương phản khung/viền an toàn máy chiếu (`>= 3:1`):** Mọi khung thẻ, hộp callout, viền bảng và hộp sơ đồ phải có độ tương phản hình khối/viền rõ **`>= 3:1`** (ví dụ viền `1.5–2px` dùng `#2E5266` / `#475569` hoặc dải màu nhấn bên trái `4px`). **CẤM** kiểu thẻ trắng nhợt `#F6F9FA` + viền mảnh `1px #A9BAC4` (độ tương phản `1.06:1`, lên máy chiếu phòng sáng sẽ mất hút thành trắng xóa!).

#### 3 Màu Nhấn Ngữ Nghĩa Bắt Buộc (Semantic Accents — Chống đơn điệu)
Kết hợp có kỷ luật cùng bảng màu Education để làm rõ cấu trúc kỹ thuật và trọng tâm sư phạm:
| Semantic Accent | Mã màu | Công dụng chuẩn trên slide & sơ đồ |
|---|---|---|
| **Signal Amber** | **`#D97706`** | Xung đồng hồ (Clock, sườn dương/âm), điểm nhấn trọng tâm, hộp `GHI NHỚ` (`rememberBox`), nhãn kích hoạt |
| **Feedback Teal** | **`#0F766E`** | Vòng hồi tiếp (feedback loops), trạng thái nhớ, phân biệt tích cực, hộp `ĐỊNH NGHĨA CHUẨN` (`definitionBox`) |
| **Alert Crimson** | **`#DC2626`** | Chân tích cực thấp có vòng tròn đảo (`Pr`, `CL`), cảnh báo kỹ thuật, lỗi thường gặp (`commonMistakes`), trạng thái cấm |

#### Palette tùy chọn: Education Dark Mode
Dùng khi giảng đường tối, máy chiếu yếu hoặc quay video (user yêu cầu ghi đè):
- Primary `#1E3A5F` | Secondary `#2E5266` | Accent `#4ECDC4` (highlight only) | Text `#E8E8E8` | Background `#121820`.
- Độ tương phản đạt chuẩn AAA: `#E8E8E8` trên `#121820` (`14.56:1` ✓), `#FFFFFF` trên `#1E3A5F` (`11.50:1` ✓), `#4ECDC4` trên `#121820` (`9.22:1` ✓).

#### Extended Visualization Palette (EVP — Đa chuỗi)
Chỉ dùng cho biểu đồ/sơ đồ nhiều chuỗi dữ liệu — **Okabe-Ito CAT6** (an toàn mù màu):
- `#0072B2` (Blue), `#E69F00` (Orange), `#009E73` (Bluish Green), `#D55E00` (Vermilion), `#CC79A7` (Reddish Purple), `#56B4E9` (Sky Blue).
- Luôn đi kèm nhãn trực tiếp + chú giải (legend); không tự bịa màu ngoài Base + 3 Semantic Accents + EVP.

### 1.2 Quy tắc 60–30–10
- **60% Primary & Neutral Canvas:** nền sáng sạch (`#FFFFFF`), thanh tiêu đề/hero header (`#2E5266`), khối cấu trúc chính.
- **30% Secondary & Structural Contrast:** viền rõ `>= 3:1`, tiêu đề phụ, nhãn cột/bảng, khung thẻ nổi bật.
- **10% Semantic Accents:** Signal Amber (`#D97706`), Feedback Teal (`#0F766E`), Alert Crimson (`#DC2626`) chỉ đặt đúng chỗ có nghĩa.

### 1.3 Typography (pt — Giảng đường)
| Element | Size | Weight | Ghi chú |
|---|---|---|---|
| H1 | **40–46pt** | Bold 700 | `<= 10` từ, `1–2` dòng |
| H2 | **30–34pt** | SemiBold 600 | Tiêu đề mục/cột |
| H3 | `24–26pt` | SemiBold 600 | Tiêu đề thẻ/callout đặc thù (KHÔNG lặp `"KIẾN THỨC TRỌNG TÂM"` trên nhiều slide) |
| Body | **>= 26pt** | Regular 400 | Đoạn văn chính |
| Bullets | **>= 22–24pt** (`22–26pt`) | Regular 400 | Line spacing `1.20–1.35`; **KHÔNG `< 22pt`** |
| Caption | **>= 18–20pt** | Regular 400 | Chú thích hình/bảng có nội dung thực (không ghi `"tái dựng theo hình nguồn"`) |

- **Font:** Sans-serif hiện đại (`Inter` / `Roboto` / `Montserrat`), tối đa 2 font (Heading/Body).
- **Auto-fit Rule:** Không giảm bullets `< 22pt`; dùng **`2–4` bullets** trên slide visual-heavy (`slide.type`: `diagram`/`table`/`comparison`/`mechanism`/`workflow` hoặc core slide mang `visual.kind` học thuật) và **`3–5` bullets** trên slide core thiên chữ (không nhồi câu độn); nếu vẫn tràn thì đẩy chi tiết sang `speakerNotes` hoặc tách slide.

### 1.4 Layout, 16:9 Ratio, 8px Grid & Safe Zone 30px
- **Tỷ lệ duy nhất:** **16:9 (`1920×1080`)** — tuyệt đối không dùng 1:1 hay 4:3.
- **Lưới:** Grid `8px` (bội số `4/8`). Không dùng icon vui/trang trí; chỉ icon line tối giản khi cần nhãn.
- **Uniform Safe Margin (Bắt buộc):** **30px** đều cả 4 cạnh (`Top 30px | Bottom 30px | Left 30px | Right 30px`). Toàn bộ text, visual, callout box, caption nằm trọn trong vùng an toàn 30px.
- **Signature Overlay (Tùy chọn — Opt-in):** Mặc định `signatureOverlay.enabled: false`. Chỉ bật khi giảng viên yêu cầu branding: vị trí `bottom-right` trong dải 30px dưới cùng, `heightPx: 24` (`20–24px`, 1 dòng), `overlayOnly: true` (overlay sau export, không đẩy layout chính).

### 1.5 Approved Academic Layout Archetypes & Anti-Monotony Rotation (v6.3.0)
| Layout Archetype | Phân bổ 16:9 | Áp dụng cho slide type |
|---|---|---|
| `hero-cover` | Hero header đậm (`#2E5266`) + tiêu đề lớn + `0–3` dòng ngữ cảnh + visual tối giản | `title`, `session_divider`, `section`, `hook` |
| `visual-dominant` | Visual lớn `65–75%` + `visual.caption` rõ + `2–4` bullet chú thích sắc gọn | `diagram`, `mechanism`, `workflow`, hoặc core slide mang `visual.kind` cấu trúc đậm (`circuit`, `timeline`, `process`, `tree`, `flowchart`) |
| `content-split` | Text trái `40%` (`3–5` bullets + callout box) \| 1 Visual chính phải `60%` | `concept`, `example`, `application`, `tool`, `appendix` |
| `comparison-split` | 2 cột so sánh đối xứng / bảng so sánh nổi bật với màu nhấn ngữ nghĩa | `comparison`, `table` (so sánh 2 đối tượng) |
| `cards-grid` | Lưới 2×2 / 3 thẻ ngang (viền `>= 3:1`, thanh nhấn màu trên/trái) | `outcomes`, `agenda`, `purpose`, `recap`, `conclusion_guidance`, `summary` |
| `quiz-card` | Thẻ câu hỏi / tình huống nổi bật + vùng lựa chọn hoặc bảng rubric gọn | `check_previous_essay`, `check_previous_mcq`, `exercise`, `quiz` |

- **Luật Chống Đơn Điệu (Anti-Monotony Rotation — BẮT BUỘC):**
  - Mỗi deck học thuật `>= 6` slides phải xoay vòng **tối thiểu `4` layout archetypes** trên bảng trên.
  - **Tối đa `2` slide liên tiếp** dùng cùng một layout archetype (CẤM lặp 50/50 từ Slide 2 đến cuối deck!).
  - **CẤM** lặp tiêu đề phụ chung chung (như `"KIẾN THỨC TRỌNG TÂM"`) qua các slide liên tiếp — mỗi slide phải dùng tiêu đề phụ đặc thù theo chủ đề hoặc bỏ tiêu đề phụ thừa.
- **Density Level & Pedagogical Depth:**
  - Level 1 — 13 `LEVEL_1_TYPES` (`0–6` bullets, ưu tiên `0–3` trên `title`/`hook`/`section`/`session_divider`/`references`/`appendix` + 1 visual gọn).
  - Level 2 — Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) HOẶC bất kỳ canonical core slide nào mang academic `visual.kind` (`diagram`, `flowchart`, `circuit`, `timeline`, `tree`, `table`, `comparison`, `process`): **`2–4` bullets** (lint `2–5`) + visual lớn + `caption`; Text-led Core (`concept`, `example`, `application`, `tool`): **`3–5` bullets** (lint `3–6`) + `definitionBox`/`rememberBox`.
  - Level 3 — Closing (`recap`/`conclusion_guidance`/`summary`): **`3–5` bullets** (lint `3–6`) + thẻ/bảng tổng hợp + `rememberBox`.
  - **Ngưỡng chiều sâu bắt buộc:** `>= 25%` slide Core/Closing (tối thiểu `2` slide trên full deck `>= 6` slides) có `definitionBox` hoặc `rememberBox`; `>= 50%` slide có visual mang `visual.caption` thực chất; `visual.renderDescription` khác biệt rõ so với `description` và `altText`.

### 1.6 Animation & Accessibility (WCAG)
- **Animation:** Chỉ `Appear | Fade | None` (khuyến nghị `Appear` cho bullet/label).
- **WCAG:** Chữ thường tối thiểu **AA `>= 4.5:1`** (ưu tiên **AAA `>= 7:1`**); chữ lớn AA `>= 3:1`.
- **Visual Accessibility:** 100% visual phải có `altText`; không dùng màu làm cách truyền đạt duy nhất (luôn có nhãn/chữ).

### 1.7 SubjectType → Style Mapping
| `SubjectType` | Recommended Style | Recommended Mood | Visual Emphasis |
|---|---|---|---|
| `theory-heavy` | **Minimal / Academic** | Calm, Focus | Typographic hierarchy, clean white space |
| `lab-heavy` | **Technical / Grid** | Analytical, Exact | Screenshots, code blocks, step-by-step |
| `case-based` | **Corporate / Story** | Real-world, Dynamic | Photo-heavy, quotes, human-centric |
| `math-heavy` | **Clean / LaTeX-like** | Precise, Logical | Formulas, plots (SVG/PNG), derivation flows |
| `humanities` | **Elegant / Seriffed** | Thoughtful, Classic | Typography, art/historical imagery |
| `mixed` | **Modern / Balanced** | Engaged, Clear | Balanced text/visual mix |

### 1.8 Chuẩn Tiếng Việt Unicode-Only (Standard A)
- Mọi chữ và nhãn trên slide dùng **UTF-8 Unicode thuần** (`D = (c × t) / 2`, `A(ω)`, `≥`, `→`).
- **KHÔNG** đưa LaTeX thô (`\frac`, `$`), Markdown (`**`) hay gạch dưới thô (`_`) vào chữ hiển thị trên ảnh slide.
- Dấu tiếng Việt sắc nét, định dạng ngày `DD/MM/YYYY`, số `1.000,00`.

### 1.9 Offline HTML5 Design Tokens (`interactive-slides` Preferred + Zero-CDN Fallback)
Khi xuất bản trình chiếu HTML ngoại tuyến (từ `json2slides convert --format html|both`, `scripts/build_pptx_mini.py --html` khi script có trên disk, hoặc Gemini/Claude Web HTML):
- **Ưu tiên `xuan2261/interactive-slides` (Reveal.js 5.2 + KaTeX + Interactive Widgets):** Khi có skill/repo `interactive-slides` (tại chỗ, qua `$interactive-slides`, `/interactive-slides`, hoặc ghép bằng `merge.html`), HTML export dùng định dạng 4 marker (`@@META@@`, `@@TITLE@@`, `@@THEME_OVERRIDE@@`, `@@SLIDES@@`) với biến CSS `var(--...)`, **0 `#hex` nội tuyến** trên `<section>`, tối đa `<= 1` widget bài tập/slide và `<aside class="notes">`; các token Zero-CDN bên dưới là **built-in fallback** khi `interactive-slides` vắng mặt.
- **Zero-CDN & Chính sách CSP theo môi trường (Built-in Fallback):**
  - **Deterministic local/tool builders (`json2slides`, `build_pptx_mini.py` fallback):** BẮT BUỘC khóa bằng strict **SHA-256 CSP** tính tự động từ script inline: `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'sha256-<BASE64_SHA256_OF_INLINE_SCRIPT>'; font-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none';">` — không tải Google Fonts hay CDN ngoài.
  - **Pure-LLM Web 1-step HTML (Gemini/Claude Web không có shell/Code Interpreter & chưa cài `/interactive-slides`):** Vì LLM không tính chính xác digest SHA-256 của `<script>`, **PHẢI** dùng `script-src 'unsafe-inline'` (vẫn khóa `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none';`) **HOẶC** điều hướng thuần CSS không JS (`:target` / radio inputs) để trình duyệt không bao giờ chặn nút điều khiển slide!
- **CSS Custom Properties (khớp Education/Dark palette, tương phản khung `>= 3:1` & 3 màu nhấn ngữ nghĩa):**
  - Light (Education): `--bg: #FFFFFF; --surface: #F1F5F9; --callout-bg: #E8F0F4; --card-border: #475569; --primary: #2E5266; --secondary: #6E8898; --accent: #9FB1BC; --text: #2C3E50; --accent-amber: #D97706; --accent-teal: #0F766E; --accent-crimson: #DC2626;`
  - Dark (Education Dark): `--bg: #121820; --surface: #1B2430; --callout-bg: #1E293B; --card-border: #64748B; --primary: #3B82F6; --secondary: #6366F1; --accent: #4ECDC4; --text: #E8E8E8; --accent-amber: #F59E0B; --accent-teal: #14B8A6; --accent-crimson: #F87171;` *(không bao giờ dùng nền trắng `#FFFFFF` hay vàng nhạt cho callout box trong Dark Mode)*.
  - Khung slide: `aspect-ratio: 16 / 9`, lề an toàn `padding: 30px` đều 4 cạnh, font hệ thống chuẩn dấu tiếng Việt: `'Segoe UI', 'Roboto', 'DejaVu Sans', system-ui, sans-serif`.
- **Phím tắt giảng đường (fallback):** `←`/`→`/`Space` chuyển slide, `N` bật/tắt Speaker Notes, `F` toàn màn hình, `B` màn hình đen (blackout), `R` hiện/ẩn đáp án MCQ (`miniCheck`).

### 1.10 Technical Figures (Author-Drawn SVG / PNG)
Với hình kỹ thuật mà `visualSpec` `{nodes, edges}` vẽ sai — **sóng vuông/clock, giản đồ thời gian, mạch cổng logic, ký hiệu Flip-Flop/IC, đồ thị hàm số** — hãy tự vẽ bằng **`visual.svg`** hoặc **`visual.imageFile`** (ưu tiên render: `visual.svg` → `visual.imageFile` → `visualSpec`; quy tắc trường JSON chi tiết ở `04a` §2.2–2.3):

- **Quy tắc `visual.svg` (inline SVG an toàn):**
  - Bắt đầu bằng `<svg`, khai báo `xmlns="http://www.w3.org/2000/svg"` và `viewBox` (vd. `0 0 960 360` hoặc `0 0 960 540`), tổng dung lượng **`<= 16 KB` (`16384` byte UTF-8)**.
  - Cỡ chữ `<text font-size=">= 14">` (đơn vị `viewBox`, **khuyên `>= 18`** trên khung rộng 960 để chữ hiển thị tương đương `>= 18pt`); độ tương phản nét vẽ `>= 3:1`; dùng bảng màu Education + 3 Semantic Accents (`#D97706` Amber cho sườn xung/nhấn, `#0F766E` Teal cho hồi tiếp, `#DC2626` Crimson cho chân tích cực thấp/cảnh báo).
  - **CẤM tuyệt đối (bị linter chặn & sanitizer loại):** `<script>`, `<foreignObject>`, `<image>`, thuộc tính `on*=`, `<!DOCTYPE>`/`<!ENTITY>`, `href`/`xlink:href` khác `#fragment`, `<use>` trỏ ra ngoài, CSS `url(...)` khác `url(#...)`, `@import`, `image-set(`, `javascript:`.

- **Mẫu `visual.svg` gọn — Sóng vuông Clock (hợp lệ 100%):**
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 360">
  <defs>
    <marker id="up" viewBox="0 0 10 10" refX="5" refY="2" markerWidth="7" markerHeight="7" orient="0">
      <path d="M1,9 L5,1 L9,9 Z" fill="#D97706"/>
    </marker>
  </defs>
  <rect width="960" height="360" fill="#FFFFFF"/>
  <text x="48" y="48" font-size="22" font-weight="700" fill="#2E5266">Xung đồng hồ (Clock — Sườn dương)</text>
  <line x1="80" y1="250" x2="900" y2="250" stroke="#475569" stroke-width="2"/>
  <text x="908" y="256" font-size="20" font-weight="700" fill="#2C3E50">t</text>
  <text x="24" y="138" font-size="20" font-weight="700" fill="#2E5266">CK</text>
  <polyline points="80,220 180,220 180,120 340,120 340,220 500,220 500,120 660,120 660,220 820,220"
            fill="none" stroke="#2E5266" stroke-width="4" stroke-linejoin="miter"/>
  <line x1="180" y1="210" x2="180" y2="132" stroke="#D97706" stroke-width="3" marker-end="url(#up)"/>
  <line x1="500" y1="210" x2="500" y2="132" stroke="#D97706" stroke-width="3" marker-end="url(#up)"/>
  <text x="260" y="102" text-anchor="middle" font-size="18" font-weight="700" fill="#2C3E50">t_H</text>
  <text x="420" y="244" text-anchor="middle" font-size="18" fill="#475569">t_L</text>
  <line x1="180" y1="292" x2="500" y2="292" stroke="#0F766E" stroke-width="2.5"/>
  <text x="340" y="324" text-anchor="middle" font-size="18" font-weight="700" fill="#0F766E">Chu kỳ T</text>
  <text x="680" y="96" font-size="18" font-weight="700" fill="#D97706">▲ Sườn lên kích hoạt</text>
</svg>
```

- **Mẫu Python `matplotlib` xuất PNG cho `visual.imageFile` (đặt cạnh `deck.json`, đường dẫn tương đối không `..`, `<= 5 MiB`):**
```python
from pathlib import Path
import matplotlib.pyplot as plt

Path("figures").mkdir(exist_ok=True)
t = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5]
ck = [0, 0, 1, 1, 0, 0, 1, 1, 0, 0]
fig, ax = plt.subplots(figsize=(7.5, 3.2), dpi=180, facecolor="#FFFFFF")
ax.plot(t, ck, color="#2E5266", linewidth=3)
ax.annotate("", xy=(1, 0.85), xytext=(1, 0.15), arrowprops={"arrowstyle": "->", "color": "#D97706", "lw": 2.2})
ax.set_ylim(-0.25, 1.35); ax.set_xlabel("Thời gian t", fontsize=13); ax.set_ylabel("CK", fontsize=13)
ax.set_yticks([0, 1]); ax.tick_params(labelsize=12); ax.spines[["top", "right"]].set_visible(False)
fig.tight_layout()
fig.savefig("figures/clock.png", dpi=180, facecolor="#FFFFFF")
plt.close(fig)
# Trong JSON: "visual": { ..., "imageFile": "figures/clock.png" }
```

---

## 2. Stage 3 — Structured Slide Prompts (Markdown Spec)

Dùng cho team review/designer và kiểm định tự động bằng `scripts/lint-gem-output.mjs`. **Phạm vi kiểm định Markdown:** `lint-gem-output.mjs` kiểm **22 cổng** trên Stage 4A JSON, còn trên Stage 3 Markdown chạy tập cổng Markdown (bỏ qua `#3 visualSpec`, `#16 pedagogicalRichness` và các trường JSON-only như `layout`, `svg`, `imageFile`, `notesPace`, `teachingMoves`; Cổng `#15 noSlideMetaTalk` quét cả callout và `speakerNotes`). *(Nếu dán vào Google Slides AI / Nano Banana prose mode → dùng **Stage 3.5** ở Mục 3.)*

### Workflow 3 pha
1. **Phase 3.1 (Extraction Gate từ Stage 2B):** Xác nhận 25 canonical `type`, 11 canonical `visual.kind`, Right-Sized Bullets (`2–4` [lint `2–5`] cho visual-heavy `slide.type` [`diagram`, `table`, `comparison`, `mechanism`, `workflow`] hoặc core slide mang academic `visual.kind` [`diagram`, `flowchart`, `circuit`, `timeline`, `tree`, `table`, `comparison`, `process`]; `3–5` [lint `3–6`] cho Core/Closing thiên chữ; `0–6` [ưu tiên `0–3` mở đầu/phân cách/tham khảo/phụ lục] cho 13 `LEVEL_1_TYPES`), **CẤM AI Meta-Talk** (`"theo giáo án"`, `"tài liệu nêu"`, `"tái dựng theo hình nguồn"`, ...) trên mặt slide và trong `speakerNotes`, `>= 25%` Core/Closing (tối thiểu `2` slide trên full deck `>= 6`) có `definitionBox`/`rememberBox`, `>= 50%` slide visual có `caption` thực chất, `renderDescription` khác biệt hoàn toàn `description`/`altText`, `speakerNotes` `≈ 60–80` từ/phút (lời nói trực tiếp; lưu ý phạm vi đưa vào `Notes elaboration`), `sources` không rỗng.
2. **Phase 3.2 (Design System & Anti-Monotony Injection):** Khóa chặt bảng màu Education + **3 Semantic Accents** (`#D97706` / `#0F766E` / `#DC2626`), tương phản khung/viền `>= 3:1`, xoay vòng `>= 4` layout archetypes (tối đa `2` slide liên tiếp cùng bố cục, cấm lặp `"KIẾN THỨC TRỌNG TÂM"`), typography, `16:9`, `marginPx: 30`, `signatureOverlay.enabled: false`, animation, WCAG AA `>= 4.5:1` và Subject→Style mapping.
3. **Phase 3.3 (Output & Batching):** Xuất từng lô **`5–8` slides**, dừng chờ `CONTINUE` / `TIẾP TỤC`. Với agent có shell, chạy `node scripts/lint-gem-output.mjs <stage3.md> --strict --json [--session-minutes 45|90]` sau mỗi lô (self-repair `<= 3` vòng tới exit `0` trên tập cổng Markdown).

### Stage 3 Prompt & Output Template (Tương thích 100% với `lint-gem-output.mjs`)
```text
RUN STAGE 3.

Input: Stage 2B Content Detail. Condition: GeneratePrompts=ON hoặc user yêu cầu. Áp dụng BATCHING PROTOCOL (5–8 slides/lô).

Mỗi slide xuất đúng cấu trúc heading độc lập sau để tương thích kiểm định tự động (Markdown lint chạy tập cổng tương ứng — #3 visualSpec, #16 & các trường JSON-only kiểm trên Stage 4A; Gate #15 quét cả callout & speakerNotes):

### SLIDE XX: [Title — thuần kiến thức, KHÔNG meta-talk "theo giáo án"]

**METADATA**
- Slide: XX | Type: [1 trong 25 canonical types] | Layout archetype: [hero-cover|visual-dominant|content-split|comparison-split|cards-grid|quiz-card] | Session: Buổi # | Section: S# | Covered KUs: [KU-01, KU-02]
- Density: Level 1|2|3 | Objective: [1 câu] | Pacing: [~3.0 phút]

**CONTENT**
- Bullets (On-slide — KHÔNG câu thanh minh "theo giáo án" / "nêu trong giáo án"):
  - [2–4 bullets (lint 2–5) trên slide visual-heavy; 3–5 bullets (lint 3–6) trên Core/Closing thiên chữ; 0–6 (0–3 pref.) cho 13 Level 1 types; 10–16 từ/bullet]
- Notes elaboration:
  - [20–35 từ tương ứng mỗi bullet + mọi lưu ý phạm vi/giới hạn giáo trình dành cho giảng viên]
- [Đảm bảo >=25% slide Core/Closing (min 2 trên full deck >=6) có Definition box hoặc Remember box; chỉ lược bỏ field thực sự không áp dụng, KHÔNG ghi "N/A"]

**VISUAL**
- Mode: [reproduce|reconstruct|conceptual]
- Criticality: [high|medium|low]
- Source anchor: [Tên file – Hình/Bảng/Mục – trang …]
- Kind: [1 trong 11 canonical kinds]
- Description: [Mô tả rõ nội dung visual]
- Render description: [DIAGRAM TYPE / NODES / CONNECTIONS / STYLE + 3 Semantic Accents / LABELS — PHẢI KHÁC BIỆT với Description và Alt text]
- Caption: [1 dòng chú thích học thuật thực chất dưới visual — bắt buộc >=50% slide visual; KHÔNG ghi "tái dựng theo hình nguồn"]
- Layout intent: [archetype, twoColumn, visualPercent: 60–75, captionPosition: below_visual]
- Constraints: [MustInclude / MustNotInclude / AllowedSymbols]
- VisualSpec: [Compact structured spec cho 9 structured kinds; hình kỹ thuật lập kế hoạch visual.svg / imageFile theo §1.10]
- Alt text: [BẮT BUỘC — mô tả ngắn gọn, rõ ràng]

**STYLE**
- Palette: Education/Learning (#2E5266 / #6E8898 / #9FB1BC / #2C3E50 / #FFFFFF, khung/viền >=3:1) + Semantic Accents (Amber #D97706 / Teal #0F766E / Crimson #DC2626)
- Typography: H1 40–46pt, H2 30–34pt, Body >=26pt, Bullets >=22–24pt, Caption >=18–20pt
- Ratio: 16:9 (1920x1080) | Safe margin: 30px (uniform 4 sides) | signatureOverlay.enabled: false
- Animation: Appear/Fade/None | Subject style: [theo bảng SubjectType]

**SPEAKER NOTES**
[Lời nói trực tiếp với người học, ≈ 60–80 từ/phút theo Pacing, có câu chuyển ý Transition và câu trỏ vào visual — KHÔNG "giáo án nêu…"; lưu ý phạm vi đặt ở Notes elaboration]

**SOURCES**
- [Tên file – mục/đoạn/trang — KHÔNG RỖNG trừ title/session_divider]
---
```

---

## 3. Stage 3.5 (Alias `Stage 3B`) — Google Slides AI / Nano Banana Prose Prompt (`EDU_DS_V1_MINI`)

Tối ưu cho Google Slides **"Help me visualize → Slide"** và Nano Banana prose/image mode.

### Quy tắc cốt lõi
- Viết **văn liền mạch tự nhiên**: KHÔNG chèn raw JSON `visualSpec`, KHÔNG emoji trang trí, KHÔNG chuỗi mã hex kỹ thuật thừa trong thân mô tả.
- Mở đầu mỗi slide bằng chỉ thị khóa tỷ lệ: `Create a 16:9 widescreen presentation slide image (1920x1080).`
- Nhãn và text hiển thị dùng **tiếng Việt Unicode thuần** (KHÔNG LaTeX/Markdown/underscore thô, KHÔNG meta-talk `"theo giáo án"` / `"tái dựng theo hình nguồn"`).
- **8 khối bắt buộc:** `16:9 Directive` → `TITLE` → `GOAL` → `TONE` → `LAYOUT` (ghi rõ 1 trong 6 archetype xoay vòng) → `CONTENT (verbatim)` → `VISUAL (strict lock)` → `SAFE ZONE 30PX & VIETNAMESE TYPOGRAPHY`.
- **Anti-artifacts:** Cấm icon trang trí, gradient nặng, thẻ xám mờ nhạt `< 3:1`, ảnh nền làm mờ chữ, số trang/footer/logo tự tạo.
- **Tách Speaker Notes (`≈ 60–80` từ/phút)** vào khối `[PRESENTER NOTES]` riêng bên dưới để không bị vẽ lên ảnh slide.
- Áp dụng **BATCHING PROTOCOL (`5–8` slides/lô)**.

### Stage 3.5 Prompt & Output Template
```text
RUN STAGE 3.5.
(Alias: RUN STAGE 3B)

Input: Stage 2B Content Detail (hoặc Stage 4A JSON). Áp dụng BATCHING PROTOCOL (5–8 slides/lô).
Output: Prompt văn liền mạch chuẩn EDU_DS_V1_MINI dán trực tiếp vào Google Slides ("Help me visualize → Slide") hoặc Nano Banana.

---
### SLIDE XX

Create a 16:9 widescreen presentation slide image (1920x1080).

TITLE: [Tiêu đề tiếng Việt chính xác, ngắn gọn, đậm 40–46pt, <=10 từ]
GOAL: [1 câu mục tiêu sư phạm]
TONE: [Academic, clear, structured, serious — tinh chỉnh nhẹ theo SubjectType]
LAYOUT: [Chọn rõ 1 trong 6 layout archetypes xoay vòng (hero-cover / visual-dominant / content-split / comparison-split / cards-grid / quiz-card); khung/viền tương phản >=3:1; đặt callout box ĐỊNH NGHĨA CHUẨN (viền Teal) hoặc GHI NHỚ (viền Amber) khi có; KHÔNG lặp tiêu đề phụ "KIẾN THỨC TRỌNG TÂM", không icon trang trí, không số trang/footer/logo tự tạo.]

CONTENT (On-slide Vietnamese text — keep verbatim, zero AI meta-talk):
- [2–4 bullets trên slide visual-heavy; 3–5 bullets trên Core/Closing thiên chữ; 0–6 (0–3 pref.) cho 13 Level 1 types; 10–16 từ/bullet; thuần Unicode]

VISUAL (16:9, strict lock — kind: [diagram|table|flowchart|timeline|process|image|circuit|comparison|tree|list|text]):
Caption: [1 dòng chú thích học thuật tiếng Việt dưới visual — KHÔNG ghi "tái dựng theo hình nguồn"]
WHAT: [Mô tả ngôn ngữ tự nhiên rõ bố cục trái/giữa/phải/trên/dưới, hình học chân IC/sóng/cây, các khối và chiều mũi tên, bám sourceAnchor]
MUST INCLUDE: [Nhãn tiếng Việt/ký hiệu Unicode bắt buộc + màu nhấn ngữ nghĩa (Signal Amber cho Clock/highlight, Feedback Teal cho hồi tiếp, Alert Crimson cho chân tích cực thấp/cảnh báo)]
MUST NOT INCLUDE: [Chi tiết cấm vẽ thêm, cấm hoạt hình, cấm chữ rác]

SAFE ZONE 30PX & VIETNAMESE TYPOGRAPHY (EDU_DS_V1_MINI):
Keep all content inside a uniform 30px safe zone on all four sides of the 16:9 canvas (8px grid). Use the Education/Learning palette with projector-safe card/border contrast (>=3:1, never washed-out pale gray boxes): deep slate-blue primary headers/shapes, crisp slate borders, dark charcoal body text on clean white background, and disciplined semantic accents (Signal Amber for clock/highlights, Feedback Teal for feedback/definitions, Alert Crimson for active-low bubbles/warnings; use colorblind-safe Okabe-Ito distinct colors with explicit legend only for multi-series diagrams). Use clean sans-serif typography (Inter/Roboto/Montserrat): H1 40–46pt bold, H2 30–34pt, body >=26pt, bullets >=22–24pt (line spacing 1.20–1.35, never <22pt), caption >=18–20pt. Render crisp Vietnamese diacritics with zero garbled letters and WCAG AA/AAA contrast (>=4.5:1).

[PRESENTER NOTES — KHÔNG DÁN VÀO IMAGE GENERATOR]:
[Lời nói trực tiếp ≈ 60–80 từ/phút | Ghi chú phạm vi giảng viên (nếu có): ... | Sources: ...]
---
```

# Stage 3 & Stage 3.5 — Design System, Structured Spec & Google Slides AI Prompts

> Reference for **Design System**, **Stage 3** (`RUN STAGE 3` — Structured Markdown Spec for designer/review & automated lint), and **Stage 3.5 / alias 3B** (`RUN STAGE 3.5` — `EDU_DS_V1_MINI` clean 16:9 prose prompts for Google Slides AI / Nano Banana).

---

## 1. Design System (Giảng đường Đại học)

Mục tiêu: slide **nghiêm túc – học thuật – trực quan**, đọc rõ từ cuối giảng đường.

### 1.1 Color Palettes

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
- **Accent (`#9FB1BC`):** CHỈ dùng cho gạch chân, tag nền nhạt, đường kẻ, callout fill nhẹ — **TUYỆT ĐỐI KHÔNG** dùng làm chữ nhỏ trên nền trắng (dễ `< 4.5:1`).

#### Palette tùy chọn: Education Dark Mode
Dùng khi giảng đường tối, máy chiếu yếu hoặc quay video (user yêu cầu ghi đè):
- Primary `#1E3A5F` | Secondary `#2E5266` | Accent `#4ECDC4` (highlight only) | Text `#E8E8E8` | Background `#121820`.
- Độ tương phản đạt chuẩn AAA: `#E8E8E8` trên `#121820` (`14.56:1` ✓), `#FFFFFF` trên `#1E3A5F` (`11.50:1` ✓), `#4ECDC4` trên `#121820` (`9.22:1` ✓).

#### Extended Visualization Palette (EVP — Đa chuỗi)
Chỉ dùng cho biểu đồ/sơ đồ nhiều chuỗi dữ liệu — **Okabe-Ito CAT6** (an toàn mù màu):
- `#0072B2` (Blue), `#E69F00` (Orange), `#009E73` (Bluish Green), `#D55E00` (Vermilion), `#CC79A7` (Reddish Purple), `#56B4E9` (Sky Blue).
- Luôn đi kèm nhãn trực tiếp + chú giải (legend); không tự bịa màu ngoài Base + EVP.

### 1.2 Quy tắc 60–30–10
- **60% Primary:** thanh tiêu đề, khối nền lớn, shape cấu trúc chính.
- **30% Secondary:** đường kẻ, nhãn, viền bảng, tiêu đề phụ.
- **10% Accent:** tag/callout nhẹ, điểm nhấn tối giản.

### 1.3 Typography (pt — Giảng đường)
| Element | Size | Weight | Ghi chú |
|---|---|---|---|
| H1 | **40–46pt** | Bold 700 | `<= 10` từ, `1–2` dòng |
| H2 | **30–34pt** | SemiBold 600 | Tiêu đề mục/cột |
| H3 | `24–26pt` | SemiBold 600 | ALL CAPS |
| Body | **>= 26pt** | Regular 400 | Đoạn văn chính |
| Bullets | **>= 22–24pt** (`22–26pt`) | Regular 400 | Line spacing `1.15–1.35`; **KHÔNG `< 22pt`** |
| Caption | **>= 18–20pt** | Regular 400 | Chú thích hình/bảng |

- **Font:** Sans-serif hiện đại (`Inter` / `Roboto` / `Montserrat`), tối đa 2 font (Heading/Body).
- **Auto-fit Rule:** Không giảm bullets `< 22pt`; nếu tràn, rút về `4–6` bullets (Bullet Two-Tier) hoặc tách slide.

### 1.4 Layout, 16:9 Ratio, 8px Grid & Safe Zone 30px
- **Tỷ lệ duy nhất:** **16:9 (`1920×1080`)** — tuyệt đối không dùng 1:1 hay 4:3.
- **Lưới:** Grid `8px` (bội số `4/8`). Không dùng icon vui/trang trí; chỉ icon line tối giản khi cần nhãn.
- **Uniform Safe Margin (Bắt buộc):** **30px** đều cả 4 cạnh (`Top 30px | Bottom 30px | Left 30px | Right 30px`). Toàn bộ text, visual, callout box, caption nằm trọn trong vùng an toàn 30px.
- **Signature Overlay (Tùy chọn — Opt-in):** Mặc định `signatureOverlay.enabled: false`. Chỉ bật khi giảng viên yêu cầu branding: vị trí `bottom-right` trong dải 30px dưới cùng, `heightPx: 24` (`20–24px`, 1 dòng), `overlayOnly: true` (overlay sau export, không đẩy layout chính).

### 1.5 Approved Academic Layout Patterns & Density Mapping
| Pattern | Phân bổ 16:9 | Áp dụng cho slide type |
|---|---|---|
| `two-column-40-60` (mặc định) | Text trái `40–45%` \| 1 Visual chính phải `55–60%` | `concept`, `mechanism`, `example`, `application`, `workflow`, `tool` |
| `visual-dominant` | Visual `65–75%` trung tâm + caption + `2–4` nhãn | `diagram`, `table`, `comparison` |
| `two-column-split` | 2 cột cân bằng `50/50` | `comparison`, `check_previous_essay`, `check_previous_mcq`, `exercise`, `quiz` |
| `grid-2x2` | 4 ô cân đối | `outcomes`, `agenda`, `recap`, `summary` |
| `centered-focus` (Level 1) | Tiêu đề lớn + `0–3` dòng ngữ cảnh + visual tối giản | `title`, `hook`, `section`, `session_divider`, `purpose`, `references`, `appendix` |

- **Density Level:** Level 1 — 13 `LEVEL_1_TYPES` (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`: `0–6` bullets, ưu tiên `0–3` trên `title`/`hook`/`section`/`session_divider`/`references`/`appendix` + 1 visual gọn) | Level 2 (9 Core types: `4–6` bullets + 1 visual + `1–2` boxes) | Level 3 (Closing `recap`/`conclusion_guidance`/`summary`: `4–6` bullets + bảng tổng hợp + boxes).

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
| `math-heavy` | **Clean / LaTeX-like** | Precise, Logical | Equations, graphs, derivation flows |
| `humanities` | **Elegant / Seriffed** | Thoughtful, Classic | Typography, art/historical imagery |
| `mixed` | **Modern / Balanced** | Engaged, Clear | Balanced text/visual mix |

### 1.8 Chuẩn Tiếng Việt Unicode-Only (Standard A)
- Mọi chữ và nhãn trên slide dùng **UTF-8 Unicode thuần** (`D = (c × t) / 2`, `A(ω)`, `≥`, `→`).
- **KHÔNG** đưa LaTeX thô (`\frac`, `$`), Markdown (`**`) hay gạch dưới thô (`_`) vào chữ hiển thị trên ảnh slide.
- Dấu tiếng Việt sắc nét, định dạng ngày `DD/MM/YYYY`, số `1.000,00`.

### 1.9 Zero-CDN Offline HTML Design Tokens (v6.0)
Khi xuất bản trình chiếu HTML ngoại tuyến (từ `json2slides convert --format html|both`, `scripts/build_pptx_mini.py --html`, hoặc 1-step Gemini/Claude Web HTML):
- **Zero-CDN & Strict CSP:** Inline toàn bộ CSS/JS trong **1 file `.html` duy nhất**, khai báo `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;">` — tuyệt đối không tải Google Fonts hay CDN ngoài.
- **CSS Custom Properties (khớp Education/Dark palette & 16:9 Safe Zone):**
  - Light (Education): `--bg: #FFFFFF; --surface: #F4F7F9; --callout-bg: #EEF3F7; --primary: #2E5266; --secondary: #6E8898; --accent: #9FB1BC; --text: #2C3E50;`
  - Dark (Education Dark): `--bg: #121820; --surface: #1B2430; --callout-bg: #1E293B; --primary: #3B82F6; --secondary: #6366F1; --accent: #4ECDC4; --text: #E8E8E8;` *(không bao giờ dùng nền trắng `#FFFFFF` hay vàng nhạt cho callout box trong Dark Mode)*.
  - Khung slide: `aspect-ratio: 16 / 9`, lề an toàn `padding: 30px` đều 4 cạnh, font hệ thống chuẩn dấu tiếng Việt: `'Segoe UI', 'Roboto', 'DejaVu Sans', system-ui, sans-serif`.
- **Phím tắt giảng đường:** `←`/`→`/`Space` chuyển slide, `N` bật/tắt Speaker Notes, `F` toàn màn hình, `B` màn hình đen (blackout), `R` hiện/ẩn đáp án MCQ (`miniCheck`).

---

## 2. Stage 3 — Structured Slide Prompts (Markdown Spec)

Dùng cho team review/designer và kiểm định tự động bằng `scripts/lint-gem-output.mjs`. *(Nếu dán vào Google Slides AI / Nano Banana prose mode → dùng **Stage 3.5** ở Mục 3.)*

### Workflow 3 pha
1. **Phase 3.1 (Extraction Gate từ Stage 2B):** Xác nhận 25 canonical `type`, 11 canonical `visual.kind`, `bulletsOnSlide` (`4–6` max 6 cho Core/Closing Level 2–3; `0–6` [ưu tiên `0–3` mở đầu/phân cách/tham khảo/phụ lục] cho 13 Level 1 types), lược bỏ field tùy chọn không áp dụng (không `"N/A"`), `speakerNotes` `80–120` từ văn nói, `visual` (`mode`, `altText`, `renderDescription`), `sources` không rỗng.
2. **Phase 3.2 (Design System Injection):** Khóa chặt bảng màu, typography, `16:9`, `marginPx: 30`, `signatureOverlay.enabled: false`, animation, WCAG AA `>= 4.5:1` và Subject→Style mapping.
3. **Phase 3.3 (Output & Batching):** Xuất từng lô **`5–8` slides**, dừng chờ `CONTINUE` / `TIẾP TỤC`. Với agent có shell, chạy `node scripts/lint-gem-output.mjs <stage3.md> --strict --json [--session-minutes 45|90]` sau mỗi lô (self-repair `<= 3` vòng tới exit `0`).

### Stage 3 Prompt & Output Template (Tương thích 100% với `lint-gem-output.mjs`)
```text
RUN STAGE 3.

Input: Stage 2B Content Detail. Condition: GeneratePrompts=ON hoặc user yêu cầu. Áp dụng BATCHING PROTOCOL (5–8 slides/lô).

Mỗi slide xuất đúng cấu trúc heading độc lập sau để tương thích kiểm định tự động:

### SLIDE XX: [Title]

**METADATA**
- Slide: XX | Type: [1 trong 25 canonical types] | Session: Buổi # | Section: S# | Covered KUs: [KU-01, KU-02]
- Density: Level 1|2|3 | Objective: [1 câu] | Pacing: [~3.0 phút]

**CONTENT**
- Bullets (On-slide):
  - [4–6 bullets, max 6, 10–16 từ/bullet cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách) cho 13 Level 1 types]
- Notes elaboration:
  - [20–35 từ tương ứng mỗi bullet]
- [Chỉ ghi Definition box / Remember box / Key terms / Mini-check / Guiding questions khi thực sự áp dụng — lược bỏ hoàn toàn nếu không có]

**VISUAL**
- Mode: [reproduce|reconstruct|conceptual]
- Criticality: [high|medium|low]
- Source anchor: [Tên file – Hình/Bảng/Mục – trang …]
- Kind: [1 trong 11 canonical kinds]
- Description: [Mô tả rõ nội dung visual]
- Render description: [DIAGRAM TYPE / NODES / CONNECTIONS / STYLE / LABELS]
- Caption: [1 dòng chú thích dưới visual]
- Layout intent: [twoColumn: true, visualPercent: 60, captionPosition: below_visual]
- Constraints: [MustInclude / MustNotInclude / AllowedSymbols]
- VisualSpec: [Compact structured spec cho 9 structured kinds — bắt buộc cho json2slides/build_pptx_mini.py]
- Alt text: [BẮT BUỘC — mô tả ngắn gọn, rõ ràng]

**STYLE**
- Palette: Education/Learning (#2E5266 / #6E8898 / #9FB1BC / #2C3E50 / #FFFFFF, WCAG AA >=4.5:1)
- Typography: H1 40–46pt, H2 30–34pt, Body >=26pt, Bullets >=22–24pt, Caption >=18–20pt
- Ratio: 16:9 (1920x1080) | Safe margin: 30px (uniform 4 sides) | signatureOverlay.enabled: false
- Animation: Appear/Fade/None | Subject style: [theo bảng SubjectType]

**SPEAKER NOTES**
[80–120 từ văn nói tự nhiên hoàn chỉnh có câu chuyển ý Transition và câu trỏ vào visual]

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
- Nhãn và text hiển thị dùng **tiếng Việt Unicode thuần** (KHÔNG LaTeX/Markdown/underscore thô).
- **8 khối bắt buộc:** `16:9 Directive` → `TITLE` → `GOAL` → `TONE` → `LAYOUT` → `CONTENT (verbatim)` → `VISUAL (strict lock)` → `SAFE ZONE 30PX & VIETNAMESE TYPOGRAPHY`.
- **Anti-artifacts:** Cấm icon trang trí, gradient nặng, ảnh nền làm mờ chữ, số trang/footer/logo tự tạo.
- **Tách Speaker Notes (`80–120` từ)** vào khối `[PRESENTER NOTES]` riêng bên dưới để không bị vẽ lên ảnh slide.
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
LAYOUT: [Bố cục đại học sạch: ưu tiên 2 cột Text trái 40–45% và đúng 1 visual chính phải 55–60%; hoặc bố cục tập trung cho Level 1. Dùng callout box gọn cho Định nghĩa/Công thức/Ghi nhớ nếu có. Không icon trang trí, không gradient nặng, không số trang/footer/logo tự tạo.]

CONTENT (On-slide Vietnamese text — keep verbatim):
- [4–6 bullets, 10–16 từ/bullet cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách) cho 13 Level 1 types; thuần Unicode]

VISUAL (16:9, strict lock — kind: [diagram|table|flowchart|timeline|process|image|circuit|comparison|tree|list|text]):
Caption: [1 dòng chú thích tiếng Việt dưới visual]
WHAT: [Mô tả ngôn ngữ tự nhiên rõ bố cục trái/giữa/phải/trên/dưới, các khối và chiều mũi tên, bám sourceAnchor]
MUST INCLUDE: [Nhãn tiếng Việt/ký hiệu Unicode bắt buộc]
MUST NOT INCLUDE: [Chi tiết cấm vẽ thêm, cấm hoạt hình, cấm chữ rác]

SAFE ZONE 30PX & VIETNAMESE TYPOGRAPHY (EDU_DS_V1_MINI):
Keep all content inside a uniform 30px safe zone on all four sides of the 16:9 canvas (8px grid). Use the Education/Learning palette: deep slate-blue primary headers/shapes, muted steel-blue secondary borders/labels, soft blue-gray accent strictly for subtle lines or callout fills (never small accent text on white), and dark charcoal body text on clean white background (use colorblind-safe Okabe-Ito distinct colors with explicit legend only for multi-series diagrams). Use clean sans-serif typography (Inter/Roboto/Montserrat): H1 40–46pt bold, H2 30–34pt, body >=26pt, bullets >=22–24pt (line spacing 1.15–1.35, never <22pt), caption >=18–20pt. Render crisp Vietnamese diacritics with zero garbled letters and WCAG AA/AAA contrast (>=4.5:1).

[PRESENTER NOTES — KHÔNG DÁN VÀO IMAGE GENERATOR]:
[Speaker Notes Script 80–120 từ văn nói tự nhiên có chuyển ý | Sources: ...]
---
```

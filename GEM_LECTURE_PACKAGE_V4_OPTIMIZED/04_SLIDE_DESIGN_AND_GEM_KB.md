# SLIDE DESIGN & GEM INTEGRATION KB v4.5.1

> **Summary:** MASTER-aligned 16:9 visual design patterns, `EDU_DS_V1_MINI` (Stage 3.5) prose guidelines, 2-step Gem→Canvas handoff, Stage 3 workflow & Gem KB. SSOT: `01_MASTER_SPEC.md` v4.5.1.

**Version:** 4.5.1 | **Updated:** 2026-12-05 | **Synced with MASTER_SPEC:** ✓

> **SSOT:** Toàn bộ quy chuẩn cứng về màu, typography, safe zone, coverage, 25 slide types và 11 `visual.kind` nằm tại `01_MASTER_SPEC.md`. File này chỉ bổ sung hướng dẫn bố cục trực quan, sinh prompt Stage 3 / 3.5, 2 bước Gem → Gemini Canvas và tích hợp Gem (KHÔNG lặp lại hay mâu thuẫn với MASTER_SPEC).

---

## §1. Academic Visual Design & 16:9 Composition

### 1.1 Khóa tỷ lệ 16:9 & Lưới 8px
- **Tỷ lệ duy nhất:** **16:9 (`1920×1080`)** — tuyệt đối KHÔNG xuất khung 1:1 hoặc 4:3.
- Luôn mở đầu prompt sinh ảnh/slide bằng chỉ thị: `Create a 16:9 widescreen presentation slide image (1920x1080).`
- Grid **8px** (bội số 4/8); mọi thành phần nằm trọn trong **Safe Zone 30px đều 4 cạnh**.

### 1.2 Approved Academic Layout Patterns
| Pattern | Phân bổ 16:9 | Áp dụng cho slide type (§9) |
|---------|--------------|-----------------------------|
| `two-column-40-60` (mặc định) | Text trái 40–45% \| 1 Visual chính phải 55–60% | `concept`, `mechanism`, `example`, `application`, `workflow`, `tool` |
| `visual-dominant` | Visual 65–75% trung tâm + caption + 2–4 nhãn | `diagram`, `table`, `comparison` |
| `two-column-split` | 2 cột cân bằng 50/50 | `comparison`, `check_previous_essay`, `check_previous_mcq`, `exercise`, `quiz` |
| `grid-2x2` | 4 ô cân đối | `outcomes`, `agenda`, `recap`, `summary` |
| `centered-focus` (Level 1) | Tiêu đề lớn + 0–3 dòng ngữ cảnh + visual tối giản | `title`, `hook`, `section`, `session_divider`, `purpose`, `references`, `appendix` |

### 1.3 Chọn `visual.kind` (11 Canonical Kinds — §11)
- **Nhóm học thuật ưu tiên (≥40% toàn deck là nhóm học thuật):** `diagram` (sơ đồ khối/kiến trúc), `circuit` (mạch điện/xung), `flowchart` (thuật toán/rẽ nhánh), `table` (bảng dữ liệu/rubric), `comparison` (đối chiếu 2+ đối tượng), `process` (quy trình bước), `timeline` (tiến trình thời gian), `tree` (cây phân cấp).
- **Bổ trợ:** `image` (ảnh thiết bị/screenshot), `list` / `text` (agenda/Level 1). **CẤM** dùng `icon` / `icon-grid`.

### 1.4 EVP & Chuẩn Tiếng Việt (Unicode-Only)
- **EVP (chỉ cho biểu đồ/sơ đồ đa chuỗi):** Okabe-Ito CAT6 (`#0072B2`, `#E69F00`, `#009E73`, `#D55E00`, `#CC79A7`, `#56B4E9`) kèm nhãn trực tiếp + chú giải; không bịa màu ngoài Base (§15.1) + EVP.
- **Unicode-only (Standard A):** Nhãn trên hình và text slide dùng UTF-8 thuần (`D = (c × t) / 2`, `A(ω)`), **KHÔNG** đưa LaTeX (`\frac`, `$`), Markdown (`**`) hay gạch dưới thô (`_`) vào prompt vẽ ảnh. Dấu tiếng Việt rõ nét, tương phản ≥4.5:1; ngày `DD/MM/YYYY`, số `1.000,00`.

---

## §2. `EDU_DS_V1_MINI` Visual Prompt Guidelines (Stage 3.5)

> Dùng cho `RUN STAGE 3.5` (alias `RUN STAGE 3B`) trong `02_PROMPTS.md` — tối ưu cho Google Slides **"Help me visualize → Slide"** và Nano Banana prose/image mode.

- **Nguyên tắc:** Viết văn liền mạch tự nhiên; **KHÔNG** chèn raw JSON `visualSpec`, emoji trang trí (📋📝🖼️) hay chuỗi mã hex kỹ thuật thừa trong thân mô tả.
- **8 khối bắt buộc mỗi slide:**
  1. `16:9 Directive`: `Create a 16:9 widescreen presentation slide image (1920x1080).`
  2. `TITLE`: tiêu đề tiếng Việt nguyên văn (H1 40–46pt đậm, ≤10 từ).
  3. `GOAL`: 1 câu mục tiêu sư phạm.
  4. `TONE`: sắc thái học thuật (map theo `SubjectType`, §15.8).
  5. `LAYOUT`: bố cục 16:9 (2 cột 40–45% text / 55–60% visual hoặc centered Level 1), đúng 1 visual chính, callout box nếu có Định nghĩa/Công thức/Ghi nhớ.
  6. `CONTENT (verbatim)`: 4–6 bullets (max 6, 10–16 từ) cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách) cho 13 Level 1 types; thuần Unicode.
  7. `VISUAL (strict lock)`: `Caption` + `WHAT` (vị trí trái/giữa/phải/trên/dưới & chiều mũi tên) + `MUST INCLUDE` (nhãn Unicode) + `MUST NOT INCLUDE` (thành phần cấm).
  8. `SAFE ZONE 30PX & VIETNAMESE TYPOGRAPHY`: khóa safe zone **30px** 4 cạnh, lưới 8px, bảng màu Education/Learning + Okabe-Ito (đa chuỗi), typography §15.3, dấu tiếng Việt sắc nét, WCAG AA ≥4.5:1.
- **Anti-artifacts:** Cấm icon trang trí, gradient nặng, ảnh nền làm mờ chữ, số trang/footer/logo tự tạo. Tách **Speaker Notes (80–120 từ văn nói)** vào khối `[PRESENTER NOTES]` riêng bên dưới để không bị vẽ lên ảnh slide.

---

## §16. Stage 3 — Structured Slide Generation Workflow

1. **Phase 3.1 (Extraction Gate từ Stage 2B — 18 fields chuẩn):** Kiểm tra `type` (25 canonical), `visual.kind` (11 canonical), `bulletsOnSlide` (4–6 max 6 cho Core/Closing Level 2–3; 0–6 [ưu tiên 0–3 mở đầu/phân cách/tham khảo/phụ lục] cho 13 `LEVEL_1_TYPES`), lược bỏ field tùy chọn không áp dụng (không ghi `"N/A"`), `speakerNotes` (80–120 từ văn nói), `visual` (`mode` + `altText` + `renderDescription`), `sources` không rỗng.
2. **Phase 3.2 (Design System Injection):** Áp đúng ngưỡng cứng ở §17.9 (`01_MASTER_SPEC.md` §15) và đủ **13 cổng kiểm định** (`lint-gem-output.mjs --strict --session-minutes 45|90`).
3. **Phase 3.3 (Output & Batching):** Chọn Stage 3 (Markdown spec cho designer/review) hoặc Stage 3.5 (`EDU_DS_V1_MINI` prose cho Google Slides AI / Nano Banana). Xuất lô 5–8 slides và dừng chờ `CONTINUE` / `TIẾP TỤC` (hoặc single-shot cho 1 buổi 45p `<= 15` slides, phục hồi bằng `RESUME FROM SLIDE X` nếu bị cắt).

---

## §17. Gem Ecosystem Integration (Lecture Hall EDU v4.5.1)

### 17.1 Concept Mapping & 2-Step Gem → Gemini Canvas Handoff
- `SubjectType` → Style/Mood theo `01_MASTER_SPEC.md` §15.8.
- `type` (25 canonical §9) → giữ nguyên trong Stage 2–4A; map sang 4 loại Banana theo `03_BANANA_MAPPING.md` §C.0.
- `visual.mode` → độ tự do AI: `reproduce` (chặt nhất) | `reconstruct` (đúng cấu trúc & nhãn) | `conceptual` (linh hoạt theo mô tả).
- `densityLevel` → Level 1 — 13 `LEVEL_1_TYPES` (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`: `0–6` bullets, ưu tiên `0–3` mở đầu/phân cách/tham khảo/phụ lục + 1 visual gọn) | Level 2 (9 Core types: `4–6` bullets + 1 visual + 1–2 boxes) | Level 3 (Closing `recap`/`conclusion_guidance`/`summary`: `4–6` bullets + bảng tổng hợp + boxes).
- **Mẹo 2 bước Gem → Gemini Canvas (xuất Google Slides/PPTX miễn phí):** Sau khi Gem chốt Coverage Gate (`Pending KU = 0`), yêu cầu Gem xuất **Bảng kiểm tra độ phủ + Markdown dàn ý sạch** rồi dán sang một phiên **Gemini Canvas** mới để dựng slide 16:9 và bấm **Export to Google Slides** (hoặc tải `.pptx`).

### 17.2 Session Template (Buổi chuẩn 45 phút = 1 tiết — 10–15 slides, hard cap 18)
1. **CHECK-PREVIOUS (6–8p, 2 slides):** `1` `check_previous_essay` **TRƯỚC** (4–5p) → `1` `check_previous_mcq` **SAU** (2–3p) *(Buổi 2+)*
2. **PURPOSE (2–3p, 1 slide):** `purpose` / `outcomes`
3. **CORE CONTENT (28–32p, 6–11 slides, `coreMinutes = 30p`):** `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, `quiz`, `exercise`
4. **CONCLUSION_GUIDANCE (4–5p, 1 slide):** `conclusion_guidance` (recap + hướng dẫn tự học)

*(Tùy chọn buổi ghép 90 phút = 2 tiết: `20–30` slides, hard cap `35`, Check-Previous `3–4` slides [11–16p], Core `55–65p`, Conclusion `1–3` slides [5–10p].)*

### 17.9 Design System Enforcement (SSOT: `01_MASTER_SPEC.md` §15)
- **RATIO & SAFE ZONE:** **16:9** (`1920×1080`) | **Safe Margin 30px uniform all 4 sides** | `signatureOverlay.enabled: false` mặc định (opt-in).
- **COLOR:** Primary `#2E5266` | Secondary `#6E8898` | Accent `#9FB1BC` (lines/callouts only; never small text on white) | Text `#2C3E50` | BG `#FFFFFF` | WCAG AA ≥4.5:1 (ưu tiên AAA ≥7:1).
- **TYPOGRAPHY:** H1 **40–46pt** | H2 **30–34pt** | H3 24–26pt | Body **≥26pt** | Bullets **≥22–24pt** (line 1.15–1.35, không `<22pt`) | Caption **≥18–20pt** | Animation: `Appear | Fade | None`.
- **CONTENT & PEDAGOGY:** Bullets **4–6 (max 6)** cho Core/Closing Level 2–3 (**0–6**, ưu tiên **0–3** mở đầu/phân cách, cho 13 `LEVEL_1_TYPES`; 10–16 từ/bullet) | Speaker notes **80–120 từ** văn nói | ≥10% `selfReadingHint` | ≥30% `guidingQuestions` | ≥40% academic visual kinds (`diagram/table/flowchart/timeline/process/circuit/comparison/tree`).

---

## §18. Quick Reference Card
- **Bắt buộc mọi slide:** `slideNumber`, `title`, `type` (25 canonical), `coveredKUs` (bắt buộc trên 9 core types), `objective`, `bulletsOnSlide` (4–6 Core/Closing; 0–6 [0–3 preferred] cho 13 Level 1 types), `speakerNotes` (80–120 từ), `visual` (`mode`, `kind` ∈ 11, `description`/`renderDescription`, `altText`, compact `visualSpec` **bắt buộc** cho 9 structured kinds ở Stage 4A JSON), `sources` (không rỗng trừ `title`/`session_divider`), Design Lock (§17.9 — có thể đặt qua root `defaultStyle` v6.0).
- **Tùy chọn (lược bỏ khi không áp dụng — KHÔNG ghi `"N/A"`):** `notesElaboration` (tùy chọn ở Stage 4A), `definitionBox`, `rememberBox`, `miniCheck`, `commonMistakes`, `keyTerms` (Level 1), `selfReadingNote` (khi `selfReadingHint=false`), `mermaidExport`, `signatureOverlay` (`enabled: false`).

---

*SLIDE DESIGN & GEM INTEGRATION KB v4.5.1 | 2026-12-05 | Synced with MASTER_SPEC v4.5.1*

# PROMPT TEMPLATES — Lecture Hall EDU v4.5.1

> **Summary:** Copy-paste prompts for Stage 1/1.1/2A/2B/3/3.5/4A/4B, 2-step Gem→Canvas handoff & fix commands. SSOT: `01_MASTER_SPEC.md` v4.5.1.

**Version:** 4.5.1 | **Updated:** 2026-12-05 | **Synced with MASTER_SPEC:** ✓

> **Quick Ref (`01_MASTER_SPEC.md`):** Pipeline A–H (§4) | Coverage Gate (§1.3) | Check-Previous Essay→MCQ 2 slides/buổi 45p (§6) | Session Cap 10–15 [Core 6–11], hard cap 18 (90p opt-in: 20–30 / 35) & `BaseSlidesKU = ceil(KU × 1.5)` (§8) | 25 Canonical Types (§9) | Bullets 4–6 Core / 0–6 [0–3 preferred] cho 13 Level 1 types & Oral Notes 80–120 từ (§10) | VISUAL LOCK & 11 `visual.kind` (§11) | 16:9 & Safe Margin 30px (§15) | JSON Schema (hỗ trợ tùy chọn root `defaultStyle` v6.0) & 13 cổng kiểm định (§16).

---

## BATCHING PROTOCOL & SINGLE-SHOT 45M (STAGE 2B / 3 / 3.5 / 4A)

- **Single-shot 45m (1 buổi `<= 15` slides):** Sau Stage 1 / 2A (`Pending KU = 0`), có thể xuất trọn 1 buổi trong **1 lượt duy nhất** (khuyến nghị đặt `defaultStyle` ở root để tiết kiệm ~28% token). Nếu trình duyệt bị cắt ngang → gõ **`RESUME FROM SLIDE X`**.
- **Batch size chuẩn (`> 15` slides / nhiều buổi):** Stage 2B = `10–15` slides; Stage 3 / 3.5 = `5–8` slides; Stage 4A = `3–5` slides.
- **Trước batch 1 (khi chia lô):** Xác nhận `FinalN` và báo tổng số slides + batch size.
- **Sau mỗi batch:** Báo `✅ Đã xuất: Slide X–Y (Y/FinalN)` + `Còn lại: Slide Z–FinalN` + hỏi `"Gõ 'CONTINUE' hoặc 'TIẾP TỤC' cho batch kế tiếp, hoặc 'DỪNG'."`
- **BẮT BUỘC DỪNG** và chờ user xác nhận trước khi xuất batch tiếp theo. KHÔNG tự chạy nối tiếp.

---

## STAGE 1 — CONTENT ANALYSIS (5 OUTPUTS BẮT BUỘC)

> Ref: §4 STEP A–E, §8

```
RUN STAGE 1.

Dựa trên toàn bộ tài liệu nguồn đã cung cấp, XUẤT ĐẦY ĐỦ 5 PHẦN THEO THỨ TỰ:
☐ PHẦN 0 — CONTENT MAP: LectureTitle, SourceFiles, Time info (totalPeriods, periodMinutes=45, periodsPerSession=1 mặc định [hoặc 2 nếu override 90p], sessionsCount), Pacing assumptions (~3.0 phút/slide mặc định + overrides §8.5–§8.6), Session Map (nếu ≥2 buổi), Sections S1…Sn + topic labels, Coverage plan, Risk flags.
☐ PHẦN 1 — KU LIST: KU-01…KU-n (id, title, typeTag, sources: file + mục/trang, importance: Core/Support).
☐ PHẦN 1.5 — GLOSSARY DRAFT: 15–40 thuật ngữ cốt lõi (term_vi, term_en, definition_short, sources, firstSlideNumber=null).
☐ PHẦN 2 — COVERAGE MATRIX: KU ID | Title | Type | Source | Mapped Slide(s) | Status=Planned.
☐ SLIDE ALLOCATION (FinalN theo §8.8): KU_count, BaseSlidesKU = ceil(KU × 1.5), overhead (Buổi 1: 3 opening + 1 conclusion; Buổi 2+: 2 Check-Previous [1 Essay → 1 MCQ] + 1 Purpose + 1 Conclusion cho buổi 45p, hoặc 3–4 Check-Previous nếu override 90p; cuối bài: summary+references), CoreSlidesTime & NeedTime (tính trên coreMinutes=30p/buổi 45p §8.5), đối chiếu Session Cap 10–15 slides/buổi 45p [6–11 Core] (hard cap ≤18; tùy chọn 90p: 20–30, hard cap ≤35), FinalN + lý do.

CHƯA XUẤT OUTLINE. CHƯA XUẤT JSON.
```

---

## STAGE 1.1 — VISUAL INVENTORY (Optional)

> Ref: §11.6

```
RUN VISUAL INVENTORY.

Liệt kê tất cả Hình/Bảng trong tài liệu nguồn:
| # | ID | Trang | Caption | Criticality (high/medium/low) | Mode gợi ý (reproduce/reconstruct/conceptual) |

CHƯA TẠO SLIDE.
```

---

## STAGE 2A — SKELETON & COVERAGE (BẮT BUỘC)

> Ref: §4 STEP F, §9 (25 canonical types)

```
RUN STAGE 2A.

Sinh SKELETON OUTLINE để chốt cấu trúc và Coverage Gate trước khi viết chi tiết:
1. Skeleton Table (chỉ dùng 25 canonical types ở §9; Check-Previous đúng thứ tự Essay TRƯỚC → MCQ SAU, lặp lại type gốc nếu cần 2 slides — KHÔNG dùng hậu tố _2):
   | Slide # | Title | Type | Session | Section | Covered KUs |
2. Coverage Update: cập nhật Coverage Matrix, báo số Pending KU và tỷ lệ slides diagram/table/flowchart/circuit (≥40%).

⚠️ COVERAGE GATE: Nếu Pending > 0 → đề xuất ADD/MERGE slide ngay. CHƯA viết nội dung chi tiết.
```

---

## STAGE 2B — CONTENT DETAIL (18 FIELDS CHUẨN — SSOT)

> Ref: §4 STEP G, §10, §16 PHẦN A

```
RUN STAGE 2B.

Dựa trên Skeleton đã chốt, sinh CONTENT DETAIL cho Slide 01…FinalN (áp dụng BATCHING PROTOCOL nếu deck > 25 slides).

⚠️ DANH SÁCH 18 FIELDS CHUẨN MỖI SLIDE:
1.  Title
2.  Slide type (1 trong 25 canonical types §9)
3.  Session (nếu ≥2 buổi)
4.  Section
5.  Learning objective (1 câu)
6.  Covered KUs
7.  Self-reading hint: true/false (nếu true kèm selfReadingNote; ≥10% slides toàn deck)
8.  Bullets (On-slide): 4–6 bullets (tối đa 6), 10–16 từ/bullet cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 trên title/hook/section/session_divider/references/appendix) cho 13 LEVEL_1_TYPES (title, hook, outcomes, agenda, session_divider, check_previous_essay, check_previous_mcq, purpose, section, exercise, quiz, references, appendix); mỗi bullet check_previous_mcq tách gọn ≤ 20 từ
9.  Notes elaboration: 20–35 từ/bullet tương ứng từng bullet trên slide
10. Guiding questions (≥30% slides): 1–2 câu hỏi gợi mở (rhetorical/prediction/reflection/comparison/application/critical/connection/curiosity/deeper)
11. Speaker Notes Script: 80–120 từ, văn nói tự nhiên (đoạn văn hoàn chỉnh có câu chuyển ý Transition; nếu self-reading thêm "📚 TỰ HỌC: ...")
12. Density level (Level 1|2|3)
13. Definition box (tùy chọn — lược bỏ nếu không áp dụng)
14. Remember box (tùy chọn — lược bỏ nếu không áp dụng)
15. Key terms (tùy chọn với Level 1 — lược bỏ nếu không áp dụng)
16. Mini-check / Common mistakes (tùy chọn — lược bỏ nếu không áp dụng)
17. Visual suggestion (mode, criticality, sourceAnchor, kind ∈ 11 canonical kinds, description, renderDescription, altText, constraints, visualSpec, mermaidExport tùy chọn)
18. Sources (BẮT BUỘC — file + mục/đoạn/trang, không rỗng)

⚠️ QUY TẮC:
- Field tùy chọn không áp dụng (#13–#16, #10 nếu không phù hợp): LƯỢC BỎ (omit), KHÔNG điền "N/A".
- Cập nhật firstSlideNumber trong Glossary sau slide cuối. Nếu dừng ở Stage 2B, xuất kèm PHẦN C (Course Metadata + Quality Report).
- Thiếu field bắt buộc → tự bổ sung trước khi trả kết quả.
```

---

## STAGE 3 — STRUCTURED SLIDE PROMPTS (MARKDOWN SPEC)

> Ref: `04_SLIDE_DESIGN_AND_GEM_KB.md` §16. *Dùng cho team review/designer. Nếu dán vào Google Slides AI / Nano Banana prose mode → dùng **STAGE 3.5**.*

```
RUN STAGE 3.

Input: Stage 2B Content Detail. Condition: GeneratePrompts=ON hoặc user yêu cầu. Áp dụng BATCHING PROTOCOL (5–8 slides/lô).

Mỗi slide gồm:
### SLIDE XX: [Title]
- METADATA: Slide XX | Type (25 canonical) | Session | Section | Covered KUs | Density | Objective | Pacing
- CONTENT: Bullets (4–6, max 6, 10–16 từ cho Core/Closing Level 2–3; 0–6 [ưu tiên 0–3 mở đầu/phân cách] cho 13 Level 1 types) | Notes elaboration (20–35 từ/bullet) | [chỉ ghi các box/terms thực sự có, lược bỏ nếu không áp dụng]
- VISUAL (LOCK): Mode | Criticality | SourceAnchor | Kind (11 canonical) | Description | RenderDescription | Caption | LayoutIntent (60/40) | MustInclude / MustNotInclude / AllowedSymbols | VisualSpec (bắt buộc ở Stage 4A JSON cho 9 structured kinds) | AltText (BẮT BUỘC)
- STYLE (§15): Palette Education/Learning (#2E5266/#6E8898/#9FB1BC/#2C3E50/#FFFFFF, WCAG AA >=4.5:1) | Typography H1 40–46, H2 30–34, Body >=26, Bullets >=22–24, Caption >=18–20 | 16:9 | marginPx: 30 | signatureOverlay.enabled=false | Animation Appear/Fade/None | Style mapping (§15.8)
- SPEAKER NOTES: [80–120 từ, script văn nói tự nhiên có chuyển ý]
- SOURCES: [file + mục/đoạn/trang — KHÔNG RỖNG]
```

---

## STAGE 3.5 — GOOGLE SLIDES AI / NANO BANANA PROSE PROMPT (`EDU_DS_V1_MINI`)

> Ref: `04_SLIDE_DESIGN_AND_GEM_KB.md` §2. *Văn liền mạch sạch (KHÔNG raw JSON, KHÔNG emoji/hex bloat), khóa cứng tỷ lệ **16:9**, vùng an toàn **30px** và **tiếng Việt Unicode sắc nét**.*

**Command (`RUN STAGE 3.5` hoặc alias `RUN STAGE 3B`):**
```
RUN STAGE 3.5.
(Alias: RUN STAGE 3B)

Input: Stage 2B Content Detail (hoặc Stage 4A JSON). Áp dụng BATCHING PROTOCOL (5–8 slides/lô).
Output: Prompt văn liền mạch chuẩn EDU_DS_V1_MINI để dán trực tiếp vào Google Slides ("Help me visualize → Slide") hoặc Nano Banana.

⚠️ QUY TẮC:
- Mở đầu mỗi slide bằng: "Create a 16:9 widescreen presentation slide image (1920x1080)."
- Văn liền mạch tự nhiên; KHÔNG raw JSON, KHÔNG emoji trang trí, KHÔNG chuỗi hex kỹ thuật thừa.
- Nhãn và chữ hiển thị trên slide dùng tiếng Việt Unicode thuần (KHÔNG LaTeX/Markdown/underscore thô).
- Tách Speaker Notes (80–120 từ) ra khối [PRESENTER NOTES] bên dưới để không lọt vào ảnh slide.

⚠️ TEMPLATE MỖI SLIDE:

---
### SLIDE XX

Create a 16:9 widescreen presentation slide image (1920x1080).

TITLE: [Tiêu đề tiếng Việt chính xác, ngắn gọn, đậm 40–46pt]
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

---

## STAGE 4A — UNIVERSAL JSON (1-SHOT `<=15` SLIDES HOẶC BATCH `3–5` SLIDES)

> Ref: `01_MASTER_SPEC.md` §16.1–§16.2 *(Mẹo 2 bước Gem → Gemini Canvas: sau khi chốt `Pending = 0`, có thể yêu cầu Gem xuất Bảng kiểm tra độ phủ + Canvas-ready Markdown để dán sang một chat Gemini Canvas mới và bấm Export to Google Slides).*

```
RUN STAGE 4A.

⚠️ PRE-CHECK (COVERAGE GATE): Pending KU = 0? Nếu Pending > 0 → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.

Xuất UNIVERSAL JSON theo đúng schema `01_MASTER_SPEC.md` §16.1:
- 1 buổi 45p (<=15 slides): xuất trọn 1 lần (single-shot; nếu bị cắt gõ `RESUME FROM SLIDE X`). Deck >15 slides: chia lô 3–5 slides/lô theo BATCHING PROTOCOL rồi ghép bằng `json2slides merge`.
- Tùy chọn v6.0: có thể đặt `theme` và `defaultStyle` 1 lần ở root (bỏ lặp `style` trên từng slide & `notesElaboration` tùy chọn để tiết kiệm ~28% token), hoặc giữ `style` đầy đủ từng slide.

⚠️ RÀNG BUỘC CỨNG MỖI SLIDE JSON (khớp 13 cổng kiểm định `lint-gem-output.mjs --strict --session-minutes 45|90`):
- `type`: 1 trong 25 canonical types (§9); `visual.kind`: 1 trong 11 canonical kinds (§11); compact `visualSpec` (hoặc `mermaidExport.code`) BẮT BUỘC cho 9 structured kinds (`table|comparison|diagram|flowchart|process|timeline|tree|circuit|list`).
- `bulletsOnSlide`: 4–6 bullets (max 6, 10–16 từ) cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách/tham khảo/phụ lục) cho 13 LEVEL_1_TYPES; lược bỏ field tùy chọn không áp dụng (KHÔNG ghi "N/A").
- `speakerNotes`: 80–120 từ, script văn nói tự nhiên có chuyển ý; `sources`: không rỗng (trừ title/session_divider); `visual.altText`: bắt buộc; `coveredKUs`: bắt buộc trên 9 core content types.
- `defaultStyle` ở root (hoặc `style` trên mỗi slide): `ratio: "16:9"`, `marginPx: 30`, `maxBullets: 6`, `preferredBullets: "4–6"`, `typographyPt` (H1 40–46, H2 30–34, body >=26, bullets >=22–24, caption >=18–20), `signatureOverlay: { "enabled": false, "position": "bottom-right", "heightPx": 24 }`.

⚠️ SAU DECK / LÔ CUỐI, XUẤT THÊM PHẦN C (§16.2):
1. COURSE METADATA JSON
2. QUALITY REPORT CHECKLIST (Time/Session Cap 10–15 slides/buổi 45p [Core 6–11, hard cap ≤18], Essay→MCQ 2 slides/buổi 45p [tùy chọn 90p: 3–4 slides, cap 20–30/35], Pending=0, Visual 100% / ≥40%, compact `visualSpec` cho 9 structured kinds, Bullets ≤6, Notes 80–120 từ, marginPx=30, AltText & Sources không rỗng, đủ 13 cổng kiểm định).
```

---

## STAGE 4B — BANANA-READY JSON (1 SLIDE — ARCHIVED COMPAT)

> Ref: `03_BANANA_MAPPING.md`

```
RUN STAGE 4B for Slide X.

Xuất 1 slide JSON hợp lệ theo schema `03_BANANA_MAPPING.md`:
- Map `type` (25 canonical → 4 Banana types: title|content|summary|quiz) theo bảng §C.0 và `visual.kind` theo §C.2.
- Ưu tiên `visual.renderDescription` (hoặc fallback WHAT+SOURCE+MODE+LOCK+SPEC+ALT) cho `visualization.description`.
- Giữ `speakerNotes` 80–120 từ văn nói + `notesElaboration`. KHÔNG đưa `visualSpec` vào output.

CHỈ XUẤT 1 SLIDE DUY NHẤT.
```

---

## FIX COMMANDS

### REGENERATE SLIDE (Tràn chữ / quá nhiều bullet)
```
REGENERATE SLIDE X.

GIỮ NGUYÊN: coveredKUs, objective, sources.
SỬA: rút bulletsOnSlide về 4–6 bullets (max 6 cho Core/Closing Level 2–3; 0–6 [ưu tiên 0–3 mở đầu/phân cách/tham khảo/phụ lục] cho 13 Level 1 types), 10–16 từ/bullet (≤ 20 max), max 2 dòng, không giảm font <22pt; đẩy diễn giải sang speakerNotes (80–120 từ văn nói) hoặc notesElaboration (20–35 từ/bullet); lược bỏ field tùy chọn không áp dụng (không ghi "N/A").

Xuất lại Slide X theo đầy đủ 18 fields chuẩn (Stage 2B) hoặc JSON schema (§16.1).
```

### EXPAND VISUAL SPEC (Visual sai / lệch giáo trình)
```
EXPAND VISUAL SPEC for Slide X.

Bổ sung đầy đủ VISUAL LOCK (§11): mode, criticality, sourceAnchor, kind (11 canonical), mustIncludeLabels (3–8 nhãn), mustNotInclude, allowedSymbols, assumptions, layoutIntent, caption, validationChecklist (3–6 items), compact visualSpec (cho 9 structured kinds), renderDescription (DIAGRAM TYPE/NODES/CONNECTIONS/STYLE/LABELS), mermaidExport (tùy chọn), altText (BẮT BUỘC).

Xuất lại JSON Slide X với object `visual` đầy đủ.
```

### CONSISTENCY CHECK
```
CONSISTENCY CHECK.

Kiểm tra & báo lỗi + đề xuất sửa (không viết lại toàn deck):
1. Coverage & Sizing: Pending=0; BaseSlidesKU=ceil(KU×1.5); 10–15 slides/buổi 45p (hard cap ≤18; tùy chọn 90p: 20–30, hard cap ≤35); 100% đúng 25 canonical types & 11 visual.kind.
2. Session Template (từ Buổi 2, chuẩn 45p): 2 slides Check-Previous (1 check_previous_essay TRƯỚC → 1 check_previous_mcq SAU) + 1 purpose + 6–11 Core (28–32p) + 1 conclusion_guidance (tùy chọn 90p: 3–4 Check-Previous + 1 purpose + 1–3 conclusion_guidance).
3. Visual & Sources: 100% slide có 1 visual chính; ≥40% academic visual kinds (diagram/table/flowchart/timeline/process/circuit/comparison/tree); đủ mode/altText/renderDescription; sources không rỗng (trừ title/session_divider).
4. Bullets & Notes: 4–6 (max 6) cho Core/Closing Level 2–3, 0–6 (ưu tiên 0–3 mở đầu/phân cách/tham khảo/phụ lục) cho 13 Level 1 types, 10–16 từ/bullet (≤ 20 max); Speaker Notes 80–120 từ văn nói; lược bỏ field tùy chọn (không "N/A").
5. Glossary Lock: nhất quán thuật ngữ & đã điền firstSlideNumber.
6. Design & Pedagogy: 16:9; marginPx=30 uniform 4 cạnh; signatureOverlay.enabled=false mặc định; H1 40–46, H2 30–34, Body ≥26, Bullets ≥22–24, Caption ≥18–20; WCAG AA ≥4.5:1; ≥10% selfReadingHint; ≥30% guidingQuestions.
```

### FIX COVERAGE GAP (Khi Pending > 0)
```
FIX COVERAGE GAP.

1. Liệt kê Pending KUs: | KU ID | Title | Type | Suggested Action (ADD sau Slide X / MERGE vào Slide X) |
2. Cập nhật Skeleton Table & Coverage Matrix (Status = Mapped).
3. Verify Pending = 0 → quay lại RUN STAGE 2B hoặc RUN STAGE 4A.
```

### CONTINUE / RESUME OUTPUT (Tiếp tục batch hoặc phục hồi khi bị cắt)
```
RESUME FROM SLIDE X (hoặc: CONTINUE / Tiếp tục từ Slide X).

Xuất tiếp liền mạch từ Slide X của Stage hiện tại (hoặc lô kế tiếp).
Giữ nguyên format, root `defaultStyle` (nếu dùng), đủ 18 fields chuẩn (Stage 2B) hoặc JSON schema (§16.1), và dừng sau batch nếu đang ở chế độ chia lô >15 slides.
```

---

## QUICK REFERENCE — SECTION MAP

| Topic | Reference |
|-------|-----------|
| Coverage-first & Self-Reading | `01_MASTER_SPEC.md` §1 |
| Hard Constraints & Sources | `01_MASTER_SPEC.md` §2 |
| Design Principles (Visual 100% / ≥40%) | `01_MASTER_SPEC.md` §3 |
| Pipeline A-H | `01_MASTER_SPEC.md` §4 |
| Session Template & Check-Previous (45p: 2 slides Essay→MCQ, 6–11 Core) | `01_MASTER_SPEC.md` §5–§6 |
| Time Budget & Slide Count (`ceil(KU × 1.5)`, 45p: 10–15 / 18; 90p opt-in: 20–30 / 35) | `01_MASTER_SPEC.md` §7–§8 |
| 25 Canonical Slide Types (13 `LEVEL_1_TYPES` + 12 Core/Closing) | `01_MASTER_SPEC.md` §9 |
| Bullets (4–6 Core; 0–6 [0–3 preferred] 13 Level 1 types) & Oral Notes (80–120 từ) | `01_MASTER_SPEC.md` §10 |
| VISUAL LOCK & 11 `visual.kind` | `01_MASTER_SPEC.md` §11 |
| Glossary Lock, EDER & Guiding Questions | `01_MASTER_SPEC.md` §12–§13 |
| Fit Check & Design System (16:9, Safe Margin 30px) | `01_MASTER_SPEC.md` §14–§15 |
| Output Format, JSON Schema (root `defaultStyle` opt.), 13 cổng kiểm định & Controls | `01_MASTER_SPEC.md` §16–§18 |
| Stage 3.5 (`EDU_DS_V1_MINI` Prose) & 2-step Gem→Canvas | `04_SLIDE_DESIGN_AND_GEM_KB.md` §2, §17 |
| Banana Mapping (25 → 4 types, archived compat) | `03_BANANA_MAPPING.md` |

---

*PROMPT TEMPLATES v4.5.1 | 2026-12-05 | Synced with MASTER_SPEC v4.5.1*

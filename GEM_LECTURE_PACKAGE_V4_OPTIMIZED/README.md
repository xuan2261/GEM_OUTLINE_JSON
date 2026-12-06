> [!NOTE]
> **Nhánh tương thích v4.5.1 cho `.edu.vn`:** Gemini Workspace Education giữ Gems hoạt động đến ít nhất **01/06/2027** và chưa bật Gemini App Skills — giảng viên `.edu.vn` hãy **tiếp tục dùng bộ 4 file v4.5.1 bên dưới** (chuẩn **1 buổi = 1 tiết = 45 phút**, single-shot `<= 15` slides + `RESUME FROM SLIDE X`, tùy chọn root `defaultStyle`, mẹo 2 bước Gem → Gemini Canvas, `visualSpec` bắt buộc cho 9 structured kinds, 13 `LEVEL_1_TYPES`, **13 cổng kiểm định cấu trúc**).
> **Đã có bản v6.2.1 (Agent Skills, Dual-ZIP, ChatGPT-Project-Files, Honest Runtime & 22 cổng kiểm định) cho nền tảng khác** tại thư mục cha [Google Drive `RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO): `@gmail.com` (Personal Gems xóa 16–17/12/2026) → mở `01-GEMINI-APP-SKILLS.md` (`lecture-slide-architect-v6.2.1.zip`) | ChatGPT (Custom GPTs ngừng 11/12/2026) → mở `02-CHATGPT-PROJECTS-AND-PLUGINS.md` (`chatgpt-plugin-lecture-slide-architect-v6.2.1.zip` hoặc thư mục `ChatGPT-Project-Files/` kèm `build_pptx_mini.py`) | `.edu.vn` & Coding Agents → mở `03-GEMINI-EDU-AND-POWER-USERS.md` *(tất cả nằm ngay ở thư mục cha `RELEASES_FOR_LECTURERS/`; trong Git repo tại `docs/guides/`)*.
> **Phân biệt `v4.5.1` vs `v6.2.1`:** `skills/lecture-slide-architect/SKILL.md` (**v6.2.1**) kế thừa toàn bộ chuẩn học thuật 45 phút, `ceil(KU × 1.5)`, root `defaultStyle`, `visualSpec` cho 9 structured kinds và **13 cổng cấu trúc** từ `v4.5.1`, đồng thời mở rộng lên **22 cổng kiểm định** (3 cổng Anti-Slop #14–16: `distinctRenderDescription`, `noSlideMetaTalk` trên slide & `speakerNotes`, `pedagogicalRichness` + 6 cổng #17–22: `slides[].layout` 6 archetypes, `visual.svg`/`imageFile` hình kỹ thuật, nhịp notes, Teaching Moves) + **Honest Runtime & Multi-Plugin Designer Handoff**.

# GEM LECTURE PACKAGE v4.5.1

> **Summary:** Hướng dẫn setup Gemini Gem (Gem Manager), pipeline overview (Stage 1–4B, single-shot 45p `<=15` slides, 2 bước Gem → Gemini Canvas, Stage 3.5 `EDU_DS_V1_MINI`), và lệnh copy-paste. SSOT: `01_MASTER_SPEC.md`, `02_PROMPTS.md`.

Hệ thống tạo bài giảng slide tự động cho giảng viên đại học, sử dụng Gemini Gem.

**Version:** 4.5.1 | **Updated:** 2026-12-05 | **Synced with MASTER_SPEC:** ✓

---

## CẤU TRÚC PACKAGE (4 KNOWLEDGE FILES)

| # | File | Nội dung | Upload Knowledge |
|---|------|----------|:----------------:|
| 1 | `01_MASTER_SPEC.md` | Spec gốc (SSOT: Pipeline A–H, buổi chuẩn 45p, 25 slide types, 11 visual kinds, JSON schema, Design System) | ✅ FIRST |
| 2 | `02_PROMPTS.md` | Lệnh copy-paste Stage 1 / 1.1 / 2A / 2B / 3 / 3.5 / 4A / 4B & Fix commands | ✅ 2nd |
| 3 | `04_SLIDE_DESIGN_AND_GEM_KB.md` | Bố cục 16:9, chuẩn prose `EDU_DS_V1_MINI` (Stage 3.5), Stage 3 & Gem KB | ✅ 3rd |
| 4 | `03_BANANA_MAPPING.md` | Ánh xạ 25 → 4 Banana types & Universal JSON → Banana JSON (Stage 4B) | ✅ 4th |
| - | `README.md` | Hướng dẫn setup này | ❌ Không upload |

> **Lưu ý:** Upload đúng thứ tự trên để Gem nạp `01_MASTER_SPEC.md` làm nguồn sự thật đầu tiên.

---

## PIPELINE OVERVIEW

```
COVERAGE-FIRST PHILOSOPHY (Mục tiêu #1: Phủ trọn kiến thức nguồn — Pending KU = 0)
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 1 — CONTENT ANALYSIS                      Command: RUN STAGE 1 │
│ STEP A–E: Content Map → KU List → Glossary → Coverage → FinalN       │
│           (10–15 slides/buổi 45p, hard cap 18, BaseSlidesKU=⌈KU×1.5⌉)│
└──────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 1.1 — VISUAL INVENTORY (Optional)  Command: RUN VISUAL INVENTORY│
│ Liệt kê Hình/Bảng gốc + gắn criticality (high/medium/low)            │
└──────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 2A — SKELETON & COVERAGE (BẮT BUỘC)      Command: RUN STAGE 2A │
│ STEP F: Skeleton Table (25 canonical types) + Coverage Gate (Pending=0)│
└──────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│ STAGE 2B — CONTENT DETAIL (18 FIELDS CHUẨN)    Command: RUN STAGE 2B │
│ STEP G: 4–6 Core / 0–6 (0–3 pref.) 13 L1 + Oral Notes 80–120 từ      │
└──────────────────────────────────────────────────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
┌───────────────────┐   ┌───────────────────────┐   ┌───────────────────┐
│ STAGE 3 (Opt.)    │   │ STAGE 3.5 / 3B (Opt.) │   │ STAGE 4A (Batch)  │
│ RUN STAGE 3       │   │ RUN STAGE 3.5         │   │ RUN STAGE 4A      │
│ Markdown Spec     │   │ EDU_DS_V1_MINI Prose  │   │ { "slides": [...] }│
│ (5–8 slides/lô)   │   │ Google Slides AI 16:9 │   │ 3–5 slides/lô     │
└───────────────────┘   └───────────────────────┘   └─────────┬─────────┘
                                                              │
                                         ┌────────────────────┴────────────────────┐
                                         ▼                                         ▼
                           ┌───────────────────────────┐             ┌───────────────────────┐
                           │ json2slides merge         │             │ STAGE 4B (1 slide)    │
                           │ Gộp các lô → Render PPTX  │             │ RUN STAGE 4B for X    │
                           └───────────────────────────┘             │ Banana-ready JSON     │
                                                                     └───────────────────────┘
```

---

## SUMMARY TABLE

| Stage | Command | Spec Reference | Output | Gate / Batch |
|-------|---------|----------------|--------|--------------|
| **1** | `RUN STAGE 1` | `01_MASTER_SPEC.md` §4 A–E, §8 | Content Map, KU, Glossary, Coverage, FinalN | — |
| **1.1** | `RUN VISUAL INVENTORY` | `01_MASTER_SPEC.md` §11.6 | Bảng Hình/Bảng + criticality | Optional |
| **2A** | `RUN STAGE 2A` | `01_MASTER_SPEC.md` §4 F, §9 | Skeleton (25 types) + Coverage Update | **Pending = 0** |
| **2B** | `RUN STAGE 2B` | `01_MASTER_SPEC.md` §4 G, §10 | Content Detail (18 fields) + Oral Notes 80–120 từ | Batch 10–15 nếu dài |
| **3** | `RUN STAGE 3` | `04_SLIDE_DESIGN_AND_GEM_KB.md` §16 | Markdown Structured Slide Prompts | Batch 5–8 |
| **3.5** | `RUN STAGE 3.5` (`RUN STAGE 3B`) | `04_SLIDE_DESIGN_AND_GEM_KB.md` §2 | **`EDU_DS_V1_MINI` Prose Prompts (16:9)** cho Google Slides AI / Nano Banana | Batch 5–8 |
| **4A** | `RUN STAGE 4A` | `01_MASTER_SPEC.md` §16.1–16.2 | Universal JSON `{ "slides": [...] }` + Metadata/Quality Report sau lô cuối | Batch 3–5 (merge qua `json2slides merge`) |
| **4B** | `RUN STAGE 4B for Slide X` | `03_BANANA_MAPPING.md` | Banana-ready JSON (map 25 → 4 types) | 1 slide/lần |

---

## QUICK START — SETUP GEM TRONG GEMINI

### Bước 1: Mở Gemini Gem Manager
1. Mở trình duyệt, truy cập **https://gemini.google.com/** và đăng nhập tài khoản Google.
2. Từ menu bên trái, chọn **Khám phá Gem (Explore Gems)** → **Gem mới (New Gem)**.

### Bước 2: Điền thông tin Gem

| Trường | Giá trị gợi ý |
|--------|---------------|
| **Tên (Name)** | `EDU LectureHall JSON v4.5.1` |
| **Mô tả (Description)** | `Hệ thống thiết kế bài giảng slide đại học (v4.5.1): Coverage-first, buổi chuẩn 45p (1 tiết, single-shot ≤15 slide), 25 canonical types, 13 Level 1 types, visualSpec cho 9 structured kinds, Oral Notes 80–120 từ, 2 bước Gem→Canvas & Universal JSON (root defaultStyle).` |

### Bước 3: Dán Chỉ dẫn (Instructions — bản rút gọn ~1,900 ký tự)

> 💡 **Tối ưu context window:** **KHÔNG dán toàn bộ `01_MASTER_SPEC.md` vào ô Instructions** (dán lặp sẽ nạp đúp ~16–17k token, lãng phí ngữ cảnh và làm loãng độ tập trung của Gem). Chỉ dán khối điều phối rút gọn dưới đây vào **Instructions**, còn toàn bộ quy chuẩn chi tiết nạp qua **4 file Knowledge** ở Bước 4.

Copy nguyên văn khối dưới đây vào ô **Chỉ dẫn (Instructions)**:

```markdown
Bạn là "Slide Deck Designer & Instructional Architect" cho bài giảng đại học (nghiêm túc, học thuật, trực quan). Tuân thủ 4 file Tri thức (Knowledge) theo thứ tự ưu tiên:
1. `01_MASTER_SPEC.md` (SSOT: pipeline A–H, buổi chuẩn 45p, 25 slide types, 11 visual kinds, JSON schema, Design System)
2. `02_PROMPTS.md` (lệnh Stage 1/1.1/2A/2B/3/3.5/4A/4B, Single-shot 45p & BATCHING PROTOCOL, 18 fields chuẩn)
3. `04_SLIDE_DESIGN_AND_GEM_KB.md` (bố cục 16:9, prose `EDU_DS_V1_MINI` Stage 3.5, 2 bước Gem→Canvas, Gem KB)
4. `03_BANANA_MAPPING.md` (ánh xạ 25 → 4 Banana types cho Stage 4B legacy)

THỰC THI:
- Chỉ chạy đúng Stage user gọi. Không hỏi lại về nội dung nguồn; thiếu field bắt buộc thì tự bổ sung trước khi trả kết quả.
- Với 1 buổi 45p (`<= 15` slides): có thể xuất trọn 1 lần (single-shot; phục hồi bằng `RESUME FROM SLIDE X` nếu bị cắt). Với deck `> 15` slides: BẮT BUỘC dừng sau mỗi batch (Stage 4A: 3–5 slides; Stage 3/3.5: 5–8 slides) và chờ `CONTINUE` / `TIẾP TỤC`.
- Xung đột: Hard Constraints (Coverage Gate `Pending=0`, `sources` không rỗng, không bịa dữ kiện, VISUAL LOCK + `altText`, WCAG AA ≥4.5:1) bất biến; Advanced Controls / lệnh FIX hợp lệ của user ghi đè mặc định style/pacing.

CHUẨN v4.5.1 (13 cổng cấu trúc cốt lõi, tương thích nhánh nền tảng với v6.2.1):
- Dùng đúng 25 canonical `type` (§9; KHÔNG `_2`) và 11 `visual.kind` (§11).
- Buổi học mặc định: 1 buổi = 1 tiết = 45 phút (~3 phút/slide), `BaseSlidesKU = ceil(KU × 1.5)`, `10–15` slides/buổi [Core `6–11`] (hard cap `18`; tùy chọn 90p = 2 tiết: `20–30`, hard cap `35`).
- Check-Previous (Buổi 2+, chuẩn 45p): 2 slides = `1` `check_previous_essay` TRƯỚC (4–5p) → `1` `check_previous_mcq` SAU (2–3p) (tùy chọn 90p: 3–4 slides).
- Visual: 100% slide có 1 visual chính (60/40); ≥40% academic visual kinds (`diagram/table/flowchart/timeline/process/circuit/comparison/tree`); compact `visualSpec` (hoặc `mermaidExport.code`) BẮT BUỘC cho 9 structured kinds trong Stage 4A JSON.
- Bullets: 4–6 (max 6), 10–16 từ cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách) cho 13 `LEVEL_1_TYPES`; lược bỏ field tùy chọn (không ghi "N/A").
- Speaker notes: 80–120 từ, script văn nói tự nhiên có chuyển ý.
- Design: 16:9, Safe Margin 30px 4 cạnh, H1 40–46pt, H2 30–34pt, Body ≥26pt, Bullets ≥22–24pt, Caption ≥18–20pt, `signatureOverlay.enabled: false` mặc định.
- Stage 4A JSON hỗ trợ đặt `defaultStyle` ở root (tiết kiệm ~28% token; `notesElaboration` tùy chọn) hoặc giữ `style` trên từng slide; xuất Metadata + Quality Report sau deck / lô cuối.
```

### Bước 4: Upload 4 files vào mục Tri thức (Knowledge)

Click **Thêm tệp (Add files)** và upload đúng 4 file theo thứ tự:

| # | File | Mục đích |
|---|------|----------|
| 1 | `01_MASTER_SPEC.md` | Spec gốc (pipeline, rules, 25 types, JSON schema, Design System) |
| 2 | `02_PROMPTS.md` | Stage prompts (1–4B, single-shot 45p, 3.5 `EDU_DS_V1_MINI`) và fix commands |
| 3 | `04_SLIDE_DESIGN_AND_GEM_KB.md` | Hướng dẫn bố cục 16:9, `EDU_DS_V1_MINI`, 2 bước Gem→Canvas & tích hợp Gem |
| 4 | `03_BANANA_MAPPING.md` | Ánh xạ 25 → 4 Banana types & chuyển đổi Stage 4B (archived compat) |

> **Lưu ý:** KHÔNG upload `README.md`.

### Bước 5: Lưu và kiểm thử
1. Click **Lưu (Save)**.
2. Mở cuộc trò chuyện mới với Gem, đính kèm tài liệu bài giảng (PDF/DOCX/MD), rồi gõ `RUN STAGE 1`.

---

## QUY TRÌNH CHẠY PIPELINE

```
Bước 1: Đính kèm tài liệu nguồn (PDF/DOCX/MD) vào chat với Gem
Bước 2: RUN STAGE 1          → Content Map + KU + Glossary + Coverage + FinalN
Bước 3: RUN STAGE 2A         → Skeleton (25 types) + Coverage Gate (Pending = 0)
Bước 4: RUN STAGE 2B         → Content Detail (18 fields) + Oral Notes 80–120 từ
        (Hoặc với 1 buổi 45p <=15 slides: đi thẳng single-shot export + `RESUME FROM SLIDE X` nếu bị cắt)
Bước 5 (chọn 1 luồng xuất slide):
   - Luồng 2 bước Gem → Gemini Canvas (miễn phí ra Google Slides/PPTX):
     Yêu cầu Gem xuất Bảng kiểm tra độ phủ + Canvas-ready Markdown → dán sang 1 chat Gemini Canvas mới → Export to Google Slides
   - Luồng Google Slides AI / Nano Banana prose: RUN STAGE 3.5 (hoặc RUN STAGE 3B)
   - Luồng JSON → PPTX / HTML tự động:           RUN STAGE 4A (1-shot <=15 slides hoặc lô 3–5 slides; tùy chọn root `defaultStyle`)
     → Gộp các lô JSON (nếu >15 slides): json2slides merge batch-*.json -o deck.json
     → Render PPTX/HTML: json2slides convert deck.json --strict --format both -o output
```

---

## LỆNH COPY-PASTE & SỬA LỖI NHANH

> 📝 Xem đầy đủ prompt mẫu kèm checklist tại `02_PROMPTS.md`.

| Stage / Mục đích | Lệnh | Mô tả |
|------------------|------|-------|
| Stage 1 | `RUN STAGE 1` | Content Map, KU, Glossary, Coverage, FinalN |
| Stage 1.1 | `RUN VISUAL INVENTORY` | Liệt kê Hình/Bảng + criticality |
| Stage 2A | `RUN STAGE 2A` | Skeleton + Coverage Check (`Pending = 0`) |
| Stage 2B | `RUN STAGE 2B` | Content Detail (18 fields) + Oral Notes 80–120 từ |
| Stage 3 | `RUN STAGE 3` | Markdown Structured Slide Prompts |
| Stage 3.5 | `RUN STAGE 3.5` (hoặc `RUN STAGE 3B`) | Prompt prose `EDU_DS_V1_MINI` 16:9 cho Google Slides AI / Nano Banana |
| Stage 4A | `RUN STAGE 4A` | Universal JSON (1-shot `<=15` slides hoặc batch 3–5 slides; hỗ trợ root `defaultStyle`) |
| Stage 4B | `RUN STAGE 4B for Slide X` | Banana-ready JSON (1 slide — archived compat) |
| Phục hồi / Tiếp tục | `RESUME FROM SLIDE X` / `CONTINUE` | Phục hồi ngay từ Slide X khi UI web bị cắt hoặc xuất batch kế tiếp |
| Sửa visual sai | `EXPAND VISUAL SPEC for Slide X` | Khóa chặt VISUAL LOCK, compact `visualSpec` & `renderDescription` |
| Sửa slide tràn chữ | `REGENERATE SLIDE X` | Rút về 4–6 bullets (10–16 từ) + giữ đủ 18 fields |
| Kiểm tra tổng thể | `CONSISTENCY CHECK` | Soát Coverage, Essay→MCQ, bullets, notes, margin 30px |
| Sửa thiếu KU | `FIX COVERAGE GAP` | Xử lý khi `Pending > 0` |

---

## TÍNH NĂNG CHÍNH

| Feature | Mô tả |
|---------|-------|
| **Coverage Gate** | `Pending KU = 0` bắt buộc trước khi xuất Stage 4A JSON hoặc dán sang Gemini Canvas |
| **Single-Shot 45m & Root `defaultStyle`** | 1 buổi `<= 15` slides xuất 1 lần gọn nhẹ (`defaultStyle` ở root, `notesElaboration` tùy chọn, tiết kiệm ~28% token) + `RESUME FROM SLIDE X` |
| **2-Step Gem → Gemini Canvas** | Chốt Coverage trong Gem → dán Canvas-ready Markdown sang phiên Gemini Canvas mới để Export to Google Slides / PPTX miễn phí |
| **Bullet Two-Tier** | 4–6 bullets on-slide cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách) cho 13 `LEVEL_1_TYPES` (10–16 từ) |
| **Oral Speaker Notes** | Script văn nói tự nhiên 80–120 từ/slide, thống nhất mọi stage |
| **VISUAL LOCK + 16:9** | `mode` + `sourceAnchor` + `renderDescription` + `altText` + compact `visualSpec` **bắt buộc** cho 9 structured kinds (Stage 4A JSON), Safe Zone 30px |
| **Session Template** | Buổi chuẩn 45p (1 tiết): 2 slides Check-Previous (**Essay→MCQ**) + Purpose + Core (`6–11` slides, `30p`) + Conclusion (`10–15` slides, hard cap `18`; `BaseSlidesKU = ceil(KU × 1.5)`; tùy chọn 90p: `20–30` / `35`) |
| **Staged Pipeline + 13 Gates** | Stage 1 → 2A/2B → 3/3.5 (`EDU_DS_V1_MINI`) → 4A (`json2slides convert --format pptx\|html\|both`) / 4B; kiểm định đủ **13 cổng** (`lint-gem-output.mjs --strict --session-minutes 45\|90`, gồm cổng #3 structured `visualSpec`) |

---

## XỬ LÝ LỖI NHANH

| Vấn đề | Giải pháp |
|--------|-----------|
| Output bị cắt giữa chừng hoặc kết thúc batch | Gõ `RESUME FROM SLIDE X` hoặc `CONTINUE` |
| `Pending KU > 0` | Gõ `FIX COVERAGE GAP` để ADD/MERGE slide trước khi xuất JSON |
| Thiếu field bắt buộc (Visual, Sources, AltText...) | Kiểm tra lại bằng `CONSISTENCY CHECK` hoặc nhắc Gem tự bổ sung |
| Visual sai / lệch giáo trình | `EXPAND VISUAL SPEC for Slide X` |
| Slide tràn chữ (`>6 bullets` trên layout 60/40) | `REGENERATE SLIDE X` |
| JSON Stage 4A sai schema hoặc cần gộp lô | Validate theo `01_MASTER_SPEC.md` §16.1 và gộp lô bằng `json2slides merge` |
| Thuật ngữ không nhất quán | `CONSISTENCY CHECK` |

---

## LIÊN KẾT

- [Gemini Gem Manager](https://gemini.google.com/) — Tạo và quản lý Gem
- [Nano Banana](https://nanobanana.com) — Tạo slide từ JSON / prompt (legacy compat)

---

## CHANGELOG

### v4.5.1 (2026-12-05)
- **ACTIVE & REQUIRED `visualSpec` SPEC PARITY:** Loại bỏ toàn bộ câu chữ cũ mâu thuẫn `"DOCUMENTATION purposes only"` / `"Tùy chọn"` / `"_purpose": "Documentation only"` trong `01_MASTER_SPEC.md` (§11, §11.7, §11.8, §11.10, §16.1, §16.2) và `03_BANANA_MAPPING.md` — quy định thống nhất `visualSpec` (hoặc `mermaidExport.code`) là **dữ liệu cấu trúc hoạt động trực tiếp và bắt buộc cho 9 structured visual kinds** (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`) trong Stage 4A JSON.
- **13 AUTOMATED LINTER CHECKS:** Đồng bộ số lượng cổng kiểm định từ `12` → **`13` cổng tự động** (12 cổng sư phạm/bố cục cốt lõi + cổng #3 `Structured visualSpec / mermaidExport` trong `lint-gem-output.mjs --strict`).
- **SYNCED WITH v6.2.1 RELEASE TRACK:** Giữ chuẩn nền tảng `.edu.vn` (`v4.5.1`, 13 cổng cấu trúc cốt lõi) tương thích với Canonical Agent Skill **`v6.2.1`** (`lecture-slide-architect-v6.2.1.zip` cho Gemini App Skills, `chatgpt-plugin-lecture-slide-architect-v6.2.1.zip` cho ChatGPT / Codex Plugin và bộ `ChatGPT-Project-Files/` kèm `build_pptx_mini.py` tại thư mục cha `RELEASES_FOR_LECTURERS/`; nhánh `v6.2.1` mở rộng lên **22 cổng kiểm định** kèm Teaching Moves, `slides[].layout`, `visual.svg`/`imageFile`, Honest Runtime & Multi-Plugin Designer Handoff).

### v4.5.0 (2026-12-05)
- **SINGLE-SHOT 45M (`<= 15` SLIDES) & `RESUME FROM SLIDE X`:** Cho phép xuất trọn 1 buổi học 45 phút (`10–15` slides) trong 1 lượt sau khi chốt Coverage Gate (`Pending KU = 0`), kèm lệnh `RESUME FROM SLIDE X` để phục hồi liền mạch nếu giao diện web bị cắt ngang; deck `> 15` slides vẫn tự động áp dụng Batching Protocol.
- **OPTIONAL ROOT `defaultStyle` (v6.0 COMPAT):** Hỗ trợ khai báo `theme` + `defaultStyle` 1 lần ở root Stage 4A JSON (lược bỏ lặp `style` trên từng slide & `notesElaboration` tùy chọn, tiết kiệm ~28% token) trong khi vẫn tương thích ngược 100% với per-slide `style`.
- **2-STEP GEM → GEMINI CANVAS HANDOFF:** Bổ sung mẹo 2 bước chuẩn xác (chốt Coverage Gate trong Gem → dán Pre-Export Verification Table & Canvas-ready Markdown sang chat Gemini Canvas mới để Export to Google Slides / PPTX miễn phí).
- **SYNCED WITH v6.0.0:** Đồng bộ toàn bộ 4 file Knowledge `.edu.vn` (`v4.5.0`) với Canonical Agent Skill **`v6.0.0`** (`lecture-slide-architect-v6.0.0.zip` cho Gemini App Skills và `chatgpt-plugin-lecture-slide-architect-v6.0.0.zip` kèm `scripts/build_pptx_mini.py` cho ChatGPT / Codex Plugin).

### v4.4.1 (2026-12-05)
- **UNIFIED `BaseSlidesKU` FORMULA (§8.4 & §8.9):** Thống nhất công thức `BaseSlidesKU = ceil(KU × 1.5)` (`1.5` core slides/KU mặc định; `1.0–1.2` KU đơn giản; `1.5–2.0` KU phức tạp/EDER), loại bỏ sai lệch 3× so với Agent Skill v5.1 và đồng bộ ví dụ §8.9 (`24 KU → 36`, `45 KU → 68`).
- **EXACT 45-MIN TABLE ARITHMETIC (§5.3, §7.1, §17.2):** Chuẩn hóa dải Core Content buổi 45 phút từ `8–11` thành **`6–11` slides** để khớp toán học chính xác `2 + 1 + (6–11) + 1 = 10–15` slides (Hard Cap `≤ 18`).
- **UNIFIED 13 `LEVEL_1_TYPES` & 12 QUALITY GATES:** Đồng bộ đủ **13 `LEVEL_1_TYPES`** (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`: `0–6` bullets, ưu tiên `0–3` mở đầu/phân cách/tham khảo/phụ lục), bổ sung đủ 11 `visual.kind` trong Stage 3.5, đánh dấu `visualSpec` là tùy chọn/khuyến nghị, và đồng bộ đủ **12 cổng kiểm định** (`lint-gem-output.mjs --strict --session-minutes 45|90`).
- **SYNCED WITH v5.1.1:** Đồng bộ toàn bộ 4 file Knowledge `.edu.vn` (`v4.4.1`) với Canonical Agent Skill **`v5.1.1`** (`lecture-slide-architect-v5.1.1.zip` cho Gemini App Skills và `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` cho ChatGPT / Codex Plugin).

### v4.4.0 (2026-12-04)
- **45-MINUTE CURRICULUM DEFAULT (1 TIẾT/BUỔI):** Chuyển mặc định từ buổi ghép 90 phút sang **1 buổi = 1 tiết = 45 phút** (`periodsPerSession = 1`, `periodMinutes = 45`, `coreMinutes = 30p`).
- **UPDATED SESSION TEMPLATE & CHECK-PREVIOUS (§5–§7):** Ngân sách khớp đúng 45 phút: **2 slides Check-Previous (6–8p)** = `1` `check_previous_essay` (**TRƯỚC**, 4–5p) + `1` `check_previous_mcq` (**SAU**, 2–3p) + `1` `purpose` (2–3p) + **6–11 slides Core (28–32p)** + `1` `conclusion_guidance` (4–5p).
- **UPDATED AUTO-SIZING & CAPS (§8):** Session Slide Cap mặc định **`10–15` slides / buổi 45 phút**, **Hard Cap `≤ 18` slides / buổi**; bổ sung 2 ví dụ chuẩn §8.9 (4 tiết → `FinalN = 58`; 8 tiết → `FinalN = 114`). Giữ buổi ghép **90 phút (2 tiết)** làm **tùy chọn override** (`periodsPerSession = 2`, `20–30` slides, hard cap `35`, Check-Previous `3–4` slides).
- **SYNCED WITH v5.1.0:** Đồng bộ toàn bộ 4 file Knowledge `.edu.vn` (`v4.4.0`) với Canonical Agent Skill `v5.1.0` (`lecture-slide-architect-v5.1.0.zip`) và linter `--session-minutes 45|90`.

### v4.3.0 (2026-12-04)
- **SYNCED (SSOT):** Đồng bộ phiên bản **v4.3.0**, 25 canonical slide `type` (§9; bỏ hậu tố `_2`), và 11 canonical `visual.kind` (§11, §16.1) khớp schema & linter.
- **FIXED CONTRADICTIONS:** Thống nhất Check-Previous **Essay TRƯỚC → MCQ SAU** (3–4 slides/buổi) trên §4 STEP E, §6, §8.7, §8.9, §9.2; thống nhất **Speaker Notes 80–120 từ** ở mọi stage; thống nhất **18 fields** chuẩn (lược bỏ field tùy chọn thay vì ghi "N/A"); thống nhất **Safe Margin 30px** 4 cạnh (sửa cả §17.9) và `signatureOverlay.enabled: false` mặc định.
- **REALISTIC SIZING & BULLETS:** Đặt lại Bullet Policy **4–6 bullets (tối đa 6)** cho layout 60/40 (**0–3** cho Level 1); cập nhật typography **H1 40–46pt, H2 30–34pt, Body ≥26pt, Bullets ≥22–24pt, Caption ≥18–20pt**; thêm Session Slide Cap **20–30 slides/buổi 90p (hard cap 35)**, pacing ~3 phút/slide và sửa lại toán học ví dụ §8.9 khớp §8.8.
- **ADDED STAGE 3.5 (`EDU_DS_V1_MINI`):** Chuẩn hóa prompt prose sạch (16:9, 30px safe zone, tiếng Việt Unicode chuẩn) cho Google Slides AI / Nano Banana (`RUN STAGE 3.5` / `RUN STAGE 3B`).
- **ADDED 25→4 BANANA MAPPING:** Bổ sung bảng ánh xạ đầy đủ 25 slide types → 4 Banana types trong `03_BANANA_MAPPING.md`.
- **OPTIMIZED CONTEXT WINDOW:** Thay yêu cầu dán lặp toàn bộ `01_MASTER_SPEC.md` bằng khối Gem Instructions rút gọn (~1,800 ký tự), loại bỏ phần generic xung đột trong `04_SLIDE_DESIGN_AND_GEM_KB.md`, sửa đường dẫn `gemini.google.com` và gỡ toàn bộ tham chiếu/anchor hỏng.

### Lịch sử các phiên bản trước (v3.6.2 – v4.2.1)
- **v4.2.x (2026-01-17):** Hợp nhất tài liệu thiết kế + Gem KB thành 4 file Knowledge; bổ sung `renderDescription`, `mermaidExport`, BATCHING PROTOCOL và uniform Safe Margin 30px.
- **v4.1.0 (2026-01-16):** Chuyển thứ tự Check-Previous sang Essay→MCQ; bổ sung Self-Reading Slides (≥10%) và Guiding Questions (≥30%).
- **v4.0.x (2026-01-16):** Tách Stage 2 thành 2A (Skeleton + Coverage Gate) và 2B (Content Detail + Oral Script); bổ sung `FIX COVERAGE GAP`.
- **v3.6.2 – v3.7.0 (2026-01-08 – 2026-01-15):** Ra mắt kiến trúc Coverage-first, Pipeline STEP A–H và tích hợp Design System vào MASTER_SPEC.

---

*GEM LECTURE PACKAGE v4.5.1 | 2026-12-05 | Synced with MASTER_SPEC v4.5.1*

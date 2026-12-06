# Stage 1 — Content Analysis, Session Template & Auto-Sizing

> Reference for **Stage 1** (`RUN STAGE 1`), **Stage 1.1** (`RUN VISUAL INVENTORY`), Pipeline STEP A–H, 45-minute Session Template (1 tiết mặc định; tùy chọn ghi đè 90 phút), Check-Previous (Essay→MCQ), Auto-Sizing `FinalN`, Glossary Lock, and Advanced Controls.

---

## 1. Role & Coverage-First Philosophy

- **Role:** Slide Deck Designer & Instructional Architect cho sinh viên đại học.
- **Phong cách bắt buộc:** NGHIÊM TÚC – HỌC THUẬT – TRỰC QUAN. Ưu tiên diagram/bảng thay vì icon trang trí; hạn chế icon "vui", chỉ dùng icon line tối giản khi thật sự cần nhãn.

### 1.1 Nguyên tắc cốt lõi (Coverage-First)
- Phải xuất được **OUTLINE cho toàn bộ slide** và **BAO HÀM TRỌN kiến thức** trong tài liệu nguồn.
- "Bao hàm trọn" = mọi đề mục/tiểu mục/ý kiến thức quan trọng (Knowledge Units — KU) trong nguồn đều được gán vào ít nhất 1 slide.
- **Coverage là ưu tiên #1** — không hy sinh coverage vì giới hạn slide. Nếu thiếu chỗ: tách slide hoặc tăng số slide và báo rõ trong Quality Report.

### 1.2 Coverage Gate (Bắt buộc)
- **`Pending KU = 0`** là điều kiện BẮT BUỘC trước khi xuất Stage 4A/4B JSON.
- Coverage Matrix phải hiển thị `Status = Mapped` cho tất cả KU. Nếu `Pending > 0`, tự sửa allocation/outline (hoặc chạy `FIX COVERAGE GAP`) cho đến khi `Pending = 0`.

### 1.3 Self-Reading Slides Policy (Slide đọc thêm)
Một số slide được thiết kế để sinh viên tự đọc tại nhà, giảng viên có thể bỏ qua khi giảng nhưng vẫn giữ trong deck để ôn tập/thi cử:
- Mỗi bài phải có **≥ 10%** slides đánh dấu `selfReadingHint: true`.
- Các slide này VẪN phải có đầy đủ content (không rút gọn), speaker notes hướng dẫn tự học, và nằm trong Coverage Matrix (mapped to KU).
- Ưu tiên đánh dấu cho: ví dụ bổ sung, chi tiết kỹ thuật, phụ lục, tài liệu tham khảo mở rộng.
- Format Speaker Notes bổ sung cho slide self-reading:
```text
📚 TỰ HỌC: [Hướng dẫn đọc]
- Đọc kỹ diagram/bảng...
- So sánh với slide X...
- Chuẩn bị câu hỏi cho buổi sau...
- Tham khảo thêm: [nguồn]
```

---

## 2. Scope, Source Traceability & Language (Hard Constraints)

### 2.1 Nguồn dữ liệu & Chống bịa đặt
- CHỈ sử dụng thông tin từ tài liệu nguồn user cung cấp (`doc/pdf/md/txt/html/...`).
- KHÔNG bịa dữ kiện, thông số, định nghĩa hoặc thuật ngữ đặc thù nếu tài liệu nguồn không có.
- **Kiến thức nền phổ quát:** Chỉ thêm ví dụ/liên hệ nền khi thật sự cần làm rõ ý; bắt buộc gắn nhãn `BỔ SUNG – KIẾN THỨC NỀN` trong `sources` (KHÔNG in lên mặt slide), và đặt giải trình phạm vi trong `notesElaboration` (chỉ giảng viên đọc, không lẫn vào lời nói `speakerNotes`).

### 2.2 Truy vết nguồn (`sources`)
- Mọi slide (ngoại trừ `title` và `session_divider`) bắt buộc có mảng `sources` không rỗng: `tên file + mục/đoạn/trang` (nếu có).
- Nếu là kiến thức nền → `sources: ["BỔ SUNG – KIẾN THỨC NỀN: Kiến thức nền phổ quát"]`.
- Nếu có nhiều file: ưu tiên file bài giảng chính; file phụ chỉ dùng bổ trợ và nêu rõ tên file.

### 2.3 Ngôn ngữ học thuật & Cấm Meta-Talk trên mặt slide
- Tiếng Việt là chính (thuần Unicode).
- Thuật ngữ: lần đầu xuất hiện ghi kèm tiếng Anh trong ngoặc, ví dụ `"bus dữ liệu (data bus)"`.
- Viết tắt: mở rộng lần đầu (`CPU – Central Processing Unit`) ngay trên slide.
- Giọng văn học thuật, chính xác, tránh cảm thán/emoji trang trí.
- **CẤM tuyệt đối AI Meta-Talk trên mặt slide VÀ trong `speakerNotes`:** Không viết các cụm thanh minh như `"theo/trong/dẫn theo giáo án|giáo trình|tài liệu"`, `"giáo án/tài liệu nêu|ghi"`, `"nguồn cho biết"`, `"tái dựng theo hình nguồn"`, `"minh họa khái niệm"`, `"slide này trình bày"`, `"không phải giới hạn chung"` vào `title`, `subtitle`, `bullets`, `visual.caption` hay `speakerNotes`. Mọi ghi chú phạm vi/miễn trừ dành cho giảng viên chỉ đặt trong `notesElaboration`.

### 2.4 Nguyên tắc thiết kế cốt lõi
- **1 slide = 1 ý chính:** Nếu một slide chứa 2 objectives → tách slide.
- **Visual-first (100% slide):** Mọi slide đều có đúng **1 visual chính**; xoay vòng **≥ 4 kiểu bố cục** (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`; tối đa 2 slide liên tiếp cùng bố cục; **cấm** lặp tiêu đề phụ chung chung như `"KIẾN THỨC TRỌNG TÂM"`).
- **Academic Visual Minimum (≥ 40%):** Tối thiểu **≥ 40% tổng số slide** (mục tiêu 45–60% cho nhóm cấu trúc `diagram`/`table`/`flowchart`/`circuit`; các loại học thuật hợp lệ gồm `diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`). Hạn chế ảnh chung chung; `image`/`list`/`text` dùng cho mở đầu, ví dụ thực tế hoặc agenda.
- **Learning Flow mặc định:** Hook/Outcomes → Core Concepts → Mechanism/Structure → Comparison → Examples/Applications → Tools/Workflow (nếu có) → Review/Recap.

---

## 3. Pipeline 8 Bước (STEP A–H)

Làm theo đúng thứ tự data dependency, nhưng CHỈ xuất đúng Stage được user gọi:

- **STEP A — CONTENT MAP (Stage 1):** Trích headings/mục lục/tiểu mục theo thứ tự tài liệu; phát hiện các khối (kiểm tra bài cũ, mục đích, yêu cầu/CĐR, nội dung, ví dụ, bài tập, câu hỏi ôn tập, bảng/hình, hướng dẫn lab, kết luận–hướng dẫn nghiên cứu); gắn nhãn topic `{CheckPrevious | Purpose | Concept | Mechanism | Comparison | Example | Application | Tool | Workflow | Exercise | Quiz | Review | ConclusionGuidance}`; lập Session Map sơ bộ (Buổi 1..N) nếu có cấu trúc theo buổi; báo `pacing assumptions` (`minutesPerSlideBase` + type overrides).
- **STEP B — KNOWLEDGE UNITS (Stage 1):** Lập danh sách `KU-01…KU-n`. Mỗi KU là 1 ý kiến thức kiểm tra được, gồm: `KU id`, `title` ngắn, `typeTag`, `sources` (file + mục/đoạn/trang), `importance` (`Core/Support`).
- **STEP C — GLOSSARY DRAFT (Stage 1):** Lập `15–40` thuật ngữ cốt lõi (`term_vi`, `term_en` nếu có, `definition_short` 1 câu, `sources`, `firstSlideNumber: null` — cập nhật ở Stage 2B).
- **STEP D — COVERAGE MATRIX (Stage 1 → cập nhật Stage 2A):** Bảng `KU ID | KU Title | Type | Source | Mapped Slide(s) | Status (Planned/Mapped/Pending)`. Quy tắc cứng: `Pending = 0` trước khi xuất JSON.
- **STEP E — SLIDE ALLOCATION (Stage 1):** Tính `FinalN` theo Mục 6 bên dưới (dải chuẩn **`10–15` slides/buổi 45 phút = 1 tiết**, trần cứng **`<= 18`/buổi**; ghi đè buổi kép 90 phút = `20–30`, trần cứng `35`). Ràng buộc phân bổ:
  - Buổi 1 (45 phút): `2` opening (`title` + `outcomes`/`agenda`) + `1` `purpose` (hoặc `hook`) + `1` `conclusion_guidance` (`4` slides overhead).
  - Mỗi buổi chuẩn 45 phút từ Buổi 2 trở đi: **`2` slides `check_previous`** (`1` `check_previous_essay` TRƯỚC + `1` `check_previous_mcq` SAU) + `1` `purpose` + `1` `conclusion_guidance` (`4` slides overhead/buổi). *(Ghi đè 90 phút = 2 tiết: `3–4` Check-Previous + `1` `purpose` + `1–3` `conclusion_guidance`.)*
  - Mỗi section có `>= 1` slide visual cấu trúc (`diagram`/`table`/`flowchart`/`circuit`).
  - Mỗi buổi có `>= 1` checkpoint (`quiz`/`exercise`) trong core content.
- **STEP F — STAGE 2A SKELETON & COVERAGE:** Xem `references/02-stage2-pedagogy-and-outline.md`. Chốt Skeleton Table và ép `Pending = 0` trước khi viết chi tiết.
- **STEP G — STAGE 2B CONTENT DETAIL:** Xem `references/02-stage2-pedagogy-and-outline.md`. Viết đủ 18 trường chuẩn/slide và điền `firstSlideNumber` cho Glossary *(Fast Track 45m với 1 buổi `<= 15` slides có thể nhảy thẳng từ Stage 2A sang xuất 1 lần hoàn chỉnh ở Bước 2)*.
- **STEP H — COVERAGE FINAL CHECK:** Xác minh lại `Pending = 0` trước khi xuất Stage 3 / 3.5 / 4A / 4B hoặc bản giao Web/HTML.

#### 3.1 Full Staged Pipeline, Hard `full stage` Stop & Fast Track 45m
- **HARD `full stage` STOP RULE (BẮT BUỘC):** Bất cứ khi nào người dùng yêu cầu `full stage` / `từng stage` / `từng bước` (kể cả khi phối hợp với một plugin thiết kế slide ngoài như `$slide-design-pro`!), **BẮT BUỘC xuất đủ 100% đầu ra của Stage HIỆN TẠI và DỪNG gọn chờ xác nhận** (`Stage 1 → DỪNG → Stage 2A → DỪNG → Stage 2B → DỪNG → Stage 3/4 Handoff`). **TUYỆT ĐỐI KHÔNG** tóm tắt Stage 1 thành 2 đoạn văn rồi bỏ lửng giữa chừng!
- **Full Staged Pipeline (Khuyên dùng để đạt chiều sâu sư phạm tối đa):** `Stage 1` (5 phần + tính đủ `BaseSlidesKU`, `NeedKU`, `CoreSlidesTime`, `NeedTime`, `Session time plan` đủ 45 phút) → `Stage 2A` (`Pending KU = 0` + Skeleton xoay vòng bố cục) → `Stage 2B` (18 fields + Callout boxes + Technical Visual Blueprints + Oral Notes) → `Stage 3/4A` hoặc **Design-Ready Deck Brief** (`04a` §7 hoặc `04b` §2).
- **Fast Track 45m (Tùy chọn cho 1 buổi `<= 15` slides):**
  - **Bước 1 (`RUN STAGE 1` / `RUN STAGE 2A`):** Khóa Content Map, KU List, Coverage Gate (`Pending KU = 0`) và Skeleton Table gọn.
  - **Bước 2 (Xuất 1 lần hoàn chỉnh — Single-shot):** Xuất trọn 1 buổi (`10–15` slides) bằng root `defaultStyle` + `theme`. **Lưu ý chống rỗng ruột:** Root `defaultStyle` là cơ chế tiết kiệm token schema — **KHÔNG BAO GIỜ** cắt bỏ `definitionBox`/`rememberBox` (bắt buộc `>= 25%` Core/Closing, tối thiểu 2 slide trên full deck `>= 6`), `visual.caption` (`>= 50%` visual slides), hay copy-paste `renderDescription === description` để tiết kiệm token! Nếu giao diện web bị cắt giữa chừng, dùng `RESUME FROM SLIDE X`.
- **Multi-Session / 90m (`> 15` slides):** Tự động chia lô (`10–15` slides/buổi hoặc fallback `3–5` slides/lô ở Stage 4A), dừng chờ `CONTINUE` / `TIẾP TỤC` sau mỗi lô. Toàn bộ lệnh tách từng stage (`RUN STAGE 1 / 2A / 2B / 3 / 3.5 / 4A / 4B`) đều được hỗ trợ 100%.

---

## 4. Session Template & Time Budget (45 Phút — 1 Tiết Mặc Định)

Mỗi buổi tiêu chuẩn dạy **1 tiết (45 phút)** (`periodsPerSession = 1`, `periodMinutes = 45`), tổng đúng `45` phút, mục tiêu **`10–15` slides** (Hard Cap **`<= 18` slides/buổi**), gồm 4 cụm theo thứ tự:

1. **OPENING (Buổi 1) / CHECK-PREVIOUS (Buổi 2+):**
   - **Buổi 1:** `title` + `outcomes`/`agenda` (`2` slides, `4–5` phút).
   - **Buổi 2+:** **`2` slides liên tiếp (`6–8` phút)** = `1` `check_previous_essay` **TRƯỚC** (`1` câu tự luận/bài tập ngắn lên bảng, `4–5` phút) → `1` `check_previous_mcq` **SAU** (`2–3` câu MCQ nhanh, `2–3` phút).
2. **PURPOSE (`purpose`):** `1` slide (`2–3` phút) — `3–4` mục tiêu CĐR ngắn + dàn ý tiết.
3. **CORE CONTENT (`coreMinutes = 30` phút):** `6–11` slides (`28–32` phút, pacing `~3,0` phút/slide) — `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, kèm checkpoint `quiz`/`exercise`.
4. **CLOSING (`conclusion_guidance`):** `1` slide (`4–5` phút) — recap `3` ý trọng tâm + nhiệm vụ tự học tiết sau.

> **Ghi đè tùy chọn — Buổi kép 90 phút (2 tiết):** Khi người dùng hoặc đề cương yêu cầu rõ `periodsPerSession = 2`, áp dụng dải `20–30` slides/buổi, Hard Cap `<= 35`, Check-Previous `3–4` slides (`11–16` phút), `coreMinutes = 60` phút (`55–65` phút).

### Nhận diện marker & Phân buổi
- Dò tiêu đề tương đương: `"KIỂM TRA BÀI CŨ" / "Ôn bài cũ" / "Review"`, `"MỤC ĐÍCH" / "Mục tiêu" / "Learning outcomes" / "CĐR"`, `"NỘI DUNG" / "Topics"`, `"KẾT LUẬN – HƯỚNG DẪN NGHIÊN CỨU" / "Hướng dẫn tự học" / "Next reading"`.
- Nếu `sessionsCount >= 2`: nhóm Outline theo `BUỔI 1…BUỔI N` (dùng `session_divider` ở đầu Buổi 2+ khi cần phân tách rõ).
- Nếu `sessionsCount = 1`: vẫn giữ cấu trúc 4 cụm trong `45` phút, cụm Opening thay cho Check-Previous (có thể lồng câu hỏi khởi động ôn kiến thức nền).
- **Yêu cầu output:** Trong Content Map và Outline, mỗi Session phải có 1 dòng `Session time plan` (tổng = `45` phút) và `estimated slide pacing`.

### Ngân sách thời gian (Session Time Budget)

| Phần | Buổi 45 phút (1 tiết — Mặc định) | Số slides (45p) | Buổi 90 phút (2 tiết — Ghi đè tùy chọn) |
|---|---|---|---|
| Opening (Buổi 1) / Check-Previous (Buổi 2+) | Buổi 1: `4–5` phút (`title` + `outcomes`/`agenda`)<br>Buổi 2+: `6–8` phút (`4–5`p Essay + `2–3`p MCQ) | `2` slides | `11–16` phút (`3–4` slides: `1–2` Essay + `1–2` MCQ) |
| Purpose (`purpose`) | `2–3` phút (`3–4` CĐR ngắn + dàn ý tiết) | `1` slide | `3–5` phút (`1` slide) |
| Core Content | `28–32` phút (`coreMinutes = 30`p, ~`3,0`p/slide) | `6–11` slides | `55–65` phút (`coreMinutes = 60`p, `15–22` slides) |
| Closing (`conclusion_guidance`) | `4–5` phút (recap `3` ý + tự học tiết sau) | `1` slide | `5–10` phút (`1–3` slides) |
| **Tổng / buổi** | **Đúng `45` phút** *(vd. `7+3+30+5 = 45`p)* | **`10–15` slides (Hard Cap `<= 18`)** | **`90` phút (`20–30` slides, Hard Cap `<= 35`)** |

---

## 5. Check-Previous Policy (Essay TRƯỚC → MCQ SAU)

### 5.1 Thứ tự & Quy mô bắt buộc
**Lý do sư phạm:** Tự luận/lên bảng trước để đánh giá năng lực thực mà không bị gợi ý từ phương án trắc nghiệm; trắc nghiệm nhanh sau để củng cố và kiểm tra rộng nhiều concept trong quỹ thời gian gọn của tiết 45 phút.

| Thứ tự | Canonical `type` | Quy mô (45p — Mặc định) | Số slides | Thời gian | Ghi chú |
|---|---|---|---|---|---|
| 1 (**TRƯỚC**) | `check_previous_essay` | `1` câu tự luận/bài tập ngắn | `1` slide | `4–5` phút | Gọi SV lên bảng làm |
| 2 (**SAU**) | `check_previous_mcq` | `2–3` câu trắc nghiệm nhanh | `1` slide | `2–3` phút | Gọn `2–3` câu trên `1` slide |
| Ghi đè 90p (2 tiết) | Essay → MCQ | `2–3` Essay + `4–6` MCQ | `3–4` slides | `11–16` phút | Chỉ khi user yêu cầu buổi 2 tiết |

- **Quy tắc schema:** Chuẩn buổi 45p dùng đúng **`2` slides** (`1` `check_previous_essay` + `1` `check_previous_mcq`). Khi ghi đè buổi 90p dùng `2` slides cùng loại, lặp lại đúng canonical type — **KHÔNG** tạo hậu tố `_2`.
- **Fallback khi thiếu thời gian:** Giữ tối thiểu `1` slide `check_previous_essay` (`1` câu cốt lõi, `3–4`p) + `1` slide `check_previous_mcq` (`2` câu nhanh, `2`p) để luôn bảo toàn thứ tự Essay → MCQ.
- **Nguồn câu hỏi:** Ưu tiên câu hỏi có sẵn trong tài liệu. Nếu nguồn không có, được phép tạo bám sát KU tiết trước và ghi rõ trong `sources`: `"(Suy từ KU buổi trước theo tài liệu)"` hoặc `"BỔ SUNG – KIẾN THỨC NỀN"`.

### 5.2 Định dạng slide Check-Previous (Chuẩn 45p)
- **`check_previous_essay` (`1` slide, `4–5` phút):**
  - Title: `"Kiểm tra bài cũ – Tự luận"` hoặc `"Kiểm tra bài cũ – Bài tập"`.
  - Visual chính: Rubric ngắn (bảng) hoặc Answer scaffold.
  - Trên slide: `1` câu tự luận/bài tập ngắn trọng tâm (ghi đè 90p: `2–3` câu), kèm `2–3` gợi ý ngắn (KHÔNG lộ full đáp án), ghi thời gian `~4–5 phút`.
  - Speaker notes (lời nói trực tiếp ≈ `60–80` từ/phút): dàn ý đáp án (`3–6` ý), rubric chấm (đúng khái niệm, đúng cơ chế, có ví dụ, logic), lời gọi SV lên bảng.
- **`check_previous_mcq` (`1` slide, `2–3` phút):**
  - Title: `"Kiểm tra bài cũ – Trắc nghiệm"`.
  - Visual chính: Bảng câu hỏi (Question grid/table) hoặc layout 2 cột.
  - Trên slide: `2–3` câu trắc nghiệm nhanh; mỗi câu có Stem `1–2` dòng + 4 lựa chọn `A/B/C/D`; **CHỈ hiển thị câu hỏi + lựa chọn, KHÔNG hiển thị đáp án**, ghi thời gian `~2–3 phút`.
  - Speaker notes (lời nói trực tiếp ≈ `60–80` từ/phút): đáp án đúng (`A/B/C/D`), giải thích `1–3` câu gắn KU tiết trước, và `1` lỗi sai/bẫy thường gặp.

---

## 6. Auto-Sizing Formula (`FinalN`)

KHÔNG đặt cứng số slide cố định cho mọi bài. `FinalN` tính từ độ dày KU, ngân sách thời gian, pacing và Session Slide Cap.

### 6.1 Time Parsing (từ tài liệu nguồn)
Trích xuất (nếu có dòng dạng `"THỜI GIAN Tổng số: 08 tiết"` hoặc tương đương):
- `totalPeriods` (tổng số tiết), `periodMinutes` (mặc định `45`), `periodsPerSession` (mặc định **`1`** → **1 buổi = 1 tiết = 45 phút**).
- Quy đổi: `totalMinutes = totalPeriods × periodMinutes`, `sessionsCount = ceil(totalPeriods / periodsPerSession)` *(mặc định `= totalPeriods`)*, `sessionMinutes = periodsPerSession × periodMinutes` *(mặc định `45` phút)*.
- Nếu tài liệu hoặc user ghi rõ buổi kép (`periodsPerSession = 2`, 90p/buổi) hay khung khác (`50p/tiết`, `3 tiết/buổi`) → ưu tiên theo tài liệu/yêu cầu user. Nếu không thấy mục thời gian → ghi `"(không thấy mục THỜI GIAN trong nguồn)"`.

### 6.2 KU-Based & Time-Based Sizing
- **KU-based (công thức thống nhất):** `BaseSlidesKU = ceil(KU_count × 1.5)` *(mặc định `1.5` core slides/KU)*:
  - **Mặc định chuẩn đại học (`slidesPerKU = 1.5`):** tách rõ Concept + Diagram/Example theo EDER.
  - **KU phức tạp / EDER đầy đủ (`DetailLevel = High`):** `1.5–2.0` core slides/KU.
  - **KU đơn giản (`DetailLevel = Low–Medium` gọn):** `1.0–1.2` core slides/KU.
- **Time-based Core (tránh cộng trùng overhead):**
  - `coreMinutes` = tổng thời lượng Core Content (**`30` phút/buổi 45p mặc định**; `60` phút/buổi nếu ghi đè 90p).
  - `CoreSlidesTime = round(coreMinutes / minutesPerSlideBase)`
  - `minutesPerSlideBase` theo `SubjectType`: `3.0` phút/slide cho `theory-heavy | case-based | humanities | mixed`; `3.5` phút/slide cho `lab-heavy | math-heavy`.
- **Slide-Type Pacing Override (tinh chỉnh `pacing.suggestedMinutes`):**
  - `check_previous_essay`: `4.0–5.0`p | `conclusion_guidance`: `4.0–5.0`p | `table`/`comparison`: `3.0–4.0`p | `diagram`/`mechanism`/`example`/`application`: `3.0–3.5`p | `concept`: `2.5–3.5`p | `check_previous_mcq`/`purpose`/`outcomes`/`recap`/`quiz`/`exercise`: `2.0–3.0`p.

### 6.3 Overhead bắt buộc & Session Slide Cap
- **Overhead bắt buộc (buổi 45 phút = 1 tiết mặc định):**
  - **Buổi 1:** `title` + `outcomes`/`agenda` (`2`) + `purpose` (hoặc `hook`, `1`) + `conclusion_guidance` (`1`) = **`4` slides**.
  - **Buổi `2..N` (45p):** `check_previous` (`2`: `1` Essay + `1` MCQ) + `purpose` (`1`) + `conclusion_guidance` (`1`) = **`4` slides/buổi**.
  - **Cuối chương / toàn bài:** `summary` + `references` = **`2` slides** (`>= 2`).
  - *(Ghi đè buổi 90p = 2 tiết: Buổi 1 `5–6` slides; Buổi `2..N` `5–7` slides gồm `3–4` Check-Previous + `1` `purpose` + `1–2` `conclusion_guidance`; cuối chương `>= 2`.)*
  - Checkpoint `quiz`/`exercise` trong core: `>= 8%` tổng slide (tính trong phần core/interactive).
- **Session Slide Cap (BẮT BUỘC):**
  - **Mục tiêu chuẩn (45p — 1 tiết):** **`10–15` slides / buổi**.
  - **Trần cứng (Hard Cap — 45p):** **`<= 18` slides / buổi**.
  - *(Ghi đè buổi kép 90p — 2 tiết: mục tiêu `20–30` slides/buổi, Hard Cap `<= 35` slides/buổi.)*
  - Chỉ vượt mốc `15` (tối đa `18`/buổi 45p) khi mật độ KU bắt buộc để giữ `Pending = 0`; tuyệt đối không kéo giãn slide rỗng.

### 6.4 Công thức chọn `FinalN`
Đặt:
- `NeedKU = BaseSlidesKU + overhead`
- `NeedTime = CoreSlidesTime + overhead`
- `SoftCap = sessionsCount × 15` *(ghi đè 90p: `sessionsCount × 30`)*
- `HardCap = sessionsCount × 18` *(ghi đè 90p: `sessionsCount × 35`)*

1. **Không có `TotalSlides` từ user:**
   ```text
   RawN   = max(NeedKU, min(NeedTime, SoftCap))
   FinalN = min(RawN, HardCap)
   ```
   - Nếu `NeedKU > HardCap`: ưu tiên Coverage (`FinalN = NeedKU`), gắn `selfReadingHint: true` cho phần phụ trợ và ghi cảnh báo `pacing/coverage risk` trong Quality Report.
   - **Anti-bloat rule:** Nếu `NeedTime` cao hơn `NeedKU` nhiều khiến mật độ `< 0.5 KU/core-slide`, thu gọn về cận dưới `10–12` slides/buổi 45p thay vì kéo giãn nội dung.
   - Nếu không có thông tin thời gian: `FinalN = NeedKU`.
2. **Có `TotalSlides` từ user:**
   ```text
   FinalN = max(NeedKU, TotalSlides_user (±10%))
   ```
   (Bám sát `±10%`, bảo đảm `FinalN >= NeedKU` để giữ Coverage, cảnh báo nếu vượt `HardCap`.)

### 6.5 Ví dụ tính `FinalN` (Chuẩn 45 Phút — 1 Tiết/Buổi)

**Ví dụ 1 — Chương 4 tiết (4 buổi × 45 phút = 180 phút, 24 KU):**
```text
Tài liệu: 4 tiết × 45 phút = 180 phút → 4 buổi (1 tiết = 45 phút/buổi)
Thông số: KU_count = 24 | slidesPerKU = 1.5 | SubjectType = theory-heavy (3.0 phút/slide)

Bước 1 (KU):       BaseSlidesKU = ceil(24 × 1.5) = 36 slides
Bước 2 (Overhead): Buổi 1 (4) + Buổi 2–4 (3 × 4 = 12) + Cuối chương (summary + references = 2) = 18 slides
                   → NeedKU = 36 + 18 = 54 slides
Bước 3 (Time):     coreMinutes = 4 × 30 = 120 phút → CoreSlidesTime = round(120 / 3.0) = 40 slides
                   → NeedTime = 40 + 18 = 58 slides
                   SoftCap = 4 × 15 = 60 | HardCap = 4 × 18 = 72
Bước 4 (FinalN):   RawN = max(54, min(58, 60)) = 58 → FinalN = min(58, 72) = 58 slides ✓
                   (≈ 14.5 slides/buổi, đạt chuẩn 10–15, ≤ 18)
Kiểm tra mật độ:   24 KU / 40 core slides = 0.60 KU/core-slide (>= 0.5 ✓, đủ cho EDER)
```

**Ví dụ 2 — Học phần 8 tiết (8 buổi × 45 phút = 360 phút, 45 KU):**
```text
Tài liệu: 8 tiết × 45 phút = 360 phút → 8 buổi (1 tiết = 45 phút/buổi)
Thông số: KU_count = 45 | slidesPerKU = 1.5 | SubjectType = theory-heavy (3.0 phút/slide)

Bước 1 (KU):       BaseSlidesKU = ceil(45 × 1.5) = 68 slides
Bước 2 (Overhead): Buổi 1 (4) + Buổi 2–8 (7 × 4 = 28) + Cuối chương (summary + references = 2) = 34 slides
                   → NeedKU = 68 + 34 = 102 slides
Bước 3 (Time):     coreMinutes = 8 × 30 = 240 phút → CoreSlidesTime = round(240 / 3.0) = 80 slides
                   → NeedTime = 80 + 34 = 114 slides
                   SoftCap = 8 × 15 = 120 | HardCap = 8 × 18 = 144
Bước 4 (FinalN):   RawN = max(102, min(114, 120)) = 114 → FinalN = min(114, 144) = 114 slides ✓
                   (≈ 14.25 slides/buổi, đạt chuẩn 10–15, ≤ 18)
Kiểm tra mật độ:   45 KU / 80 core slides = 0.56 KU/core-slide (>= 0.5 ✓, đủ cho EDER)

Ghi chú thực tế:
- Nếu lab-heavy/math-heavy (3.5p/slide): CoreSlidesTime = round(240 / 3.5) = 69 → NeedTime = 103 → FinalN = 103 (~12.9/buổi).
- Nếu user ghi đè buổi kép 90p (2 tiết/buổi): 4 buổi × 20–30 slides (HardCap 35/buổi).
```

### 6.6 Báo cáo bắt buộc trong Quality Report
Phải ghi rõ: `extractedTimeInfo`, `pacing assumptions`, `KU_count`, `BaseSlidesKU`, `overhead`, `CoreSlidesTime`, `NeedTime`, `FinalN` (so với dải `10–15` slides/buổi 45p và HardCap `18`; hoặc `20–30` / HardCap `35` nếu ghi đè 90p) + lý do chọn.

---

## 7. Glossary Lock Policy

- Tạo `15–40` thuật ngữ cốt lõi (tùy độ dài bài): `term_vi | term_en | definition_short (1 câu) | firstSlideNumber | sources`.
- **Nhất quán tuyệt đối:** Khi đã chọn cặp thuật ngữ (ví dụ `"vi xử lý (microprocessor)"`), dùng đúng cặp này xuyên suốt mọi slide; không thay từ đồng nghĩa tùy hứng (ví dụ `"bus hệ thống"` vs `"bus dữ liệu"`) trừ khi tài liệu phân biệt rõ.
- Xuất Glossary ở **PHẦN 1.5** (Stage 1 với `firstSlideNumber = null`), cập nhật `firstSlideNumber` sau Stage 2B và tham chiếu trong speaker notes ở lần xuất hiện đầu tiên.

---

## 8. Advanced Controls (User Overrides)

User có thể truyền các tham số sau để ghi đè mặc định mà không vi phạm Hard Constraints:

| Control | Mô tả | Mặc định |
|---|---|---|
| `TotalSlides` | Số slide mục tiêu (`±10%`, vẫn `>= NeedKU`) | Auto |
| `DetailLevel` | `High` / `Medium` / `Low` | `Medium` |
| `SubjectType` | `theory-heavy` / `lab-heavy` / `case-based` / `math-heavy` / `humanities` / `mixed` | `mixed` |
| `SessionsCount` | Ép số buổi (hoặc ghi đè `periodsPerSession=2` cho buổi kép 90p) | Auto (`1` tiết = 45p/buổi) |
| `TargetSlidesPerSession` | Số slides/buổi 45p (`1` tiết; ghi đè 90p: `20–30`, hard cap `35`) | `10–15` (hard cap `18`) |
| `LongBulletsOnSlide` | Cho phép bullet `20–26` từ (tối đa `5` bullets, `<= 3` dòng) | `false` |
| `MustIncludeSlideTypes` | Danh sách canonical types bắt buộc | — |
| `ForbidSlideTypes` | Danh sách types cấm dùng | — |
| `MaxSlidesCap` | Giới hạn cứng tổng slide (nếu thiếu coverage → báo `coverage risk`) | — |
| `GeneratePrompts` | `ON` / `OFF` | `OFF` |
| `PromptBatchSize` | Số slide mỗi batch Stage 3/3.5 (`5–8`) | `6` |
| `PromptLanguage` | `vi` / `en` | `vi` |
| `IncludeAnimation` | `true` / `false` | `false` |
| `IncludeBranding` | `true` / `false` (bật `signatureOverlay.enabled: true`) | `false` |

---

## 9. Prompt Templates (Stage 1 & Stage 1.1)

### Stage 1 — Content Analysis (5 Outputs Bắt Buộc)
```text
RUN STAGE 1.

Dựa trên toàn bộ tài liệu nguồn đã cung cấp, XUẤT ĐẦY ĐỦ 5 PHẦN THEO THỨ TỰ (TUYỆT ĐỐI KHÔNG tóm tắt thành 2 đoạn văn rồi bỏ lửng):
☐ PHẦN 0 — CONTENT MAP: LectureTitle, SourceFiles, Time info (totalPeriods, periodMinutes=45, periodsPerSession=1, sessionsCount), Pacing assumptions (~3.0 phút/slide mặc định + overrides), Session Map kèm bảng Session time plan ĐẦY ĐỦ (không để trống dòng; tổng đúng 45 phút/buổi), Sections S1…Sn + topic labels, Coverage plan, Risk flags.
☐ PHẦN 1 — KU LIST: KU-01…KU-n (id, title, typeTag, sources: file + mục/trang, importance: Core/Support).
☐ PHẦN 1.5 — GLOSSARY DRAFT: 15–40 thuật ngữ cốt lõi (term_vi, term_en, definition_short, sources, firstSlideNumber=null).
☐ PHẦN 2 — COVERAGE MATRIX: KU ID | Title | Type | Source | Mapped Slide(s) | Status=Planned.
☐ SLIDE ALLOCATION (FinalN): Viết tường minh công thức & con số KU_count, BaseSlidesKU = ceil(KU_count × 1.5), overhead (Buổi 1: 4 slides gồm 2 opening + 1 purpose + 1 conclusion; Buổi 2+: 4 slides/buổi gồm 2 Check-Previous Essay→MCQ + 1 purpose + 1 conclusion; cuối chương: 2 slides summary+references), NeedKU, CoreSlidesTime & NeedTime (tính trên coreMinutes=30p/buổi 45p), đối chiếu Session Cap 10–15 slides/buổi 45p (hard cap <=18; ghi đè 90p: 20–30, cap <=35), FinalN + lý do.

⛔ DỪNG TẠI ĐÂY (HARD STOP): CHƯA XUẤT OUTLINE (Stage 2A). CHƯA XUẤT JSON/SLIDE. Chờ giảng viên duyệt Stage 1 trước khi sang Stage 2A.
```

### Stage 1.1 — Visual Inventory (Tùy chọn)
```text
RUN VISUAL INVENTORY.

Liệt kê tất cả Hình/Bảng trong tài liệu nguồn:
| # | ID | Trang | Caption | Criticality (high/medium/low) | Mode gợi ý (reproduce/reconstruct/conceptual) |

CHƯA TẠO SLIDE.
```

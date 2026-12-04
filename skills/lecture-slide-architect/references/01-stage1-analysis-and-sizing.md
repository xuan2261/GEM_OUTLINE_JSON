# Stage 1 — Content Analysis, Session Template & Auto-Sizing

> Reference for **Stage 1** (`RUN STAGE 1`), **Stage 1.1** (`RUN VISUAL INVENTORY`), Pipeline STEP A–H, 90-minute Session Template, Check-Previous (Essay→MCQ), Auto-Sizing `FinalN`, Glossary Lock, and Advanced Controls.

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
- **Kiến thức nền phổ quát:** Chỉ thêm khi thật sự cần làm rõ ý; bắt buộc gắn nhãn **(BỔ SUNG – KIẾN THỨC NỀN)**, không trộn lẫn như trích từ tài liệu, và ghi trong speaker notes: `"Bổ sung để dễ hiểu, không phải trích nguyên văn từ tài liệu"`.

### 2.2 Truy vết nguồn (`sources`)
- Mọi slide (ngoại trừ `title` và `session_divider`) bắt buộc có mảng `sources` không rỗng: `tên file + mục/đoạn/trang` (nếu có).
- Nếu là kiến thức nền → `sources: ["Kiến thức nền phổ quát"]`.
- Nếu có nhiều file: ưu tiên file bài giảng chính; file phụ chỉ dùng bổ trợ và nêu rõ tên file.

### 2.3 Ngôn ngữ học thuật
- Tiếng Việt là chính (thuần Unicode).
- Thuật ngữ: lần đầu xuất hiện ghi kèm tiếng Anh trong ngoặc, ví dụ `"bus dữ liệu (data bus)"`.
- Viết tắt: mở rộng lần đầu (`CPU – Central Processing Unit`).
- Giọng văn học thuật, chính xác, tránh cảm thán/emoji trang trí.

### 2.4 Nguyên tắc thiết kế cốt lõi
- **1 slide = 1 ý chính:** Nếu một slide chứa 2 objectives → tách slide.
- **Visual-first (100% slide):** Mọi slide đều có đúng **1 visual chính**; tỉ lệ Visual/Text ưu tiên **60/40** (hoặc 50/50 khi dày thông tin).
- **Academic Visual Minimum (≥ 40%):** Tối thiểu **≥ 40% tổng số slide** (mục tiêu 45–60% cho nhóm cấu trúc `diagram`/`table`/`flowchart`/`circuit`; các loại học thuật hợp lệ gồm `diagram`, `table`, `flowchart`, `timeline`, `process`, `circuit`, `comparison`, `tree`). Hạn chế ảnh chung chung; `image`/`list`/`text` dùng cho mở đầu, ví dụ thực tế hoặc agenda.
- **Learning Flow mặc định:** Hook/Outcomes → Core Concepts → Mechanism/Architecture → Comparison → Examples/Applications → Tools/Workflow (nếu có) → Review/Recap.

---

## 3. Pipeline 8 Bước (STEP A–H)

Làm theo đúng thứ tự data dependency, nhưng CHỈ xuất đúng Stage được user gọi:

- **STEP A — CONTENT MAP (Stage 1):** Trích headings/mục lục/tiểu mục theo thứ tự tài liệu; phát hiện các khối (kiểm tra bài cũ, mục đích, yêu cầu/CĐR, nội dung, ví dụ, bài tập, câu hỏi ôn tập, bảng/hình, hướng dẫn lab, kết luận–hướng dẫn nghiên cứu); gắn nhãn topic `{CheckPrevious | Purpose | Concept | Mechanism | Comparison | Example | Application | Tool | Workflow | Exercise | Quiz | Review | ConclusionGuidance}`; lập Session Map sơ bộ (Buổi 1..N) nếu có cấu trúc theo buổi; báo `pacing assumptions` (`minutesPerSlideBase` + type overrides).
- **STEP B — KNOWLEDGE UNITS (Stage 1):** Lập danh sách `KU-01…KU-n`. Mỗi KU là 1 ý kiến thức kiểm tra được, gồm: `KU id`, `title` ngắn, `typeTag`, `sources` (file + mục/đoạn/trang), `importance` (`Core/Support`).
- **STEP C — GLOSSARY DRAFT (Stage 1):** Lập `15–40` thuật ngữ cốt lõi (`term_vi`, `term_en` nếu có, `definition_short` 1 câu, `sources`, `firstSlideNumber: null` — cập nhật ở Stage 2B).
- **STEP D — COVERAGE MATRIX (Stage 1 → cập nhật Stage 2A):** Bảng `KU ID | KU Title | Type | Source | Mapped Slide(s) | Status (Planned/Mapped/Pending)`. Quy tắc cứng: `Pending = 0` trước khi xuất JSON.
- **STEP E — SLIDE ALLOCATION (Stage 1):** Tính `FinalN` theo Mục 6 bên dưới (dải chuẩn `20–30` slides/buổi 90 phút, trần cứng `35`/buổi). Ràng buộc phân bổ:
  - Mỗi buổi chuẩn (từ Buổi 2 trở đi): `3–4` slides `check_previous` (`1–2` `check_previous_essay` TRƯỚC + `1–2` `check_previous_mcq` SAU) + `1` `purpose` + `1–3` `conclusion_guidance` (Buổi 1 dùng cụm opening `title`/`hook`/`outcomes`/`agenda` + tùy chọn ôn kiến thức nền).
  - Mỗi section có `>= 1` slide visual cấu trúc (`diagram`/`table`/`flowchart`/`circuit`).
  - Mỗi buổi có `>= 1` checkpoint (`quiz`/`exercise`) trong core content.
- **STEP F — STAGE 2A SKELETON & COVERAGE:** Xem `references/02-stage2-pedagogy-and-outline.md`. Chốt Skeleton Table và ép `Pending = 0` trước khi viết chi tiết.
- **STEP G — STAGE 2B CONTENT DETAIL:** Xem `references/02-stage2-pedagogy-and-outline.md`. Viết đủ 18 trường chuẩn/slide và điền `firstSlideNumber` cho Glossary.
- **STEP H — COVERAGE FINAL CHECK:** Xác minh lại `Pending = 0` trước khi sang Stage 3 / 3.5 / 4A / 4B.

---

## 4. Session Template & Time Budget (90 Phút)

Mỗi buổi tiêu chuẩn dạy 1 cặp 2 tiết (90 phút) gồm 4 cụm theo thứ tự:

1. **CHECK-PREVIOUS** (`3–4` slides liên tiếp): `1–2` `check_previous_essay` **TRƯỚC** → `1–2` `check_previous_mcq` **SAU**.
2. **PURPOSE / OUTCOMES** (`1` slide/buổi): `3–6` chuẩn đầu ra / mục đích buổi học.
3. **CORE CONTENT** (phần lớn slides): `concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`, kèm checkpoint `quiz`/`exercise`.
4. **CONCLUSION_GUIDANCE** (`1–3` slides/buổi): `recap` + hướng dẫn tự học/chuẩn bị bài sau.

### Nhận diện marker & Phân buổi
- Dò tiêu đề tương đương: `"KIỂM TRA BÀI CŨ" / "Ôn bài cũ" / "Review"`, `"MỤC ĐÍCH" / "Mục tiêu" / "Learning outcomes" / "CĐR"`, `"NỘI DUNG" / "Topics"`, `"KẾT LUẬN – HƯỚNG DẪN NGHIÊN CỨU" / "Hướng dẫn tự học" / "Next reading"`.
- Nếu `sessionsCount >= 2`: nhóm Outline theo `BUỔI 1…BUỔI N` (dùng `session_divider` ở đầu Buổi 2+).
- Nếu `sessionsCount = 1`: vẫn giữ cấu trúc 4 phần, cụm Check-Previous có thể đóng vai trò khởi động/ôn kiến thức nền.
- **Yêu cầu output:** Trong Content Map và Outline, mỗi Session phải có 1 dòng `Session time plan` và `estimated slide pacing`.

### Ngân sách thời gian (Session Time Budget)

| Phần | Buổi chuẩn 90 phút (2 tiết) | Buổi cuối/lẻ 45 phút (1 tiết) | Số slides gợi ý (90p) |
|---|---|---|---|
| Check-Previous (Essay→MCQ) | `11–16` phút | `6–8` phút | `3–4` slides (`2` cho 45p) |
| Purpose / Outcomes | `3–5` phút | `2–3` phút | `1` slide |
| Core Content | `55–65` phút | `28–32` phút | Phần lớn slides |
| Conclusion & Guidance | `5–10` phút | `3–5` phút | `1–3` slides |

---

## 5. Check-Previous Policy (Essay TRƯỚC → MCQ SAU)

### 5.1 Thứ tự & Quy mô bắt buộc
**Lý do sư phạm:** Tự luận/lên bảng trước để đánh giá năng lực thực mà không bị gợi ý từ phương án trắc nghiệm; trắc nghiệm sau để củng cố nhanh và kiểm tra rộng nhiều concept.

| Thứ tự | Canonical `type` | Quy mô (90p) | Số slides | Thời gian | Ghi chú |
|---|---|---|---|---|---|
| 1 (**TRƯỚC**) | `check_previous_essay` | `2–3` câu tự luận/bài tập | `1–2` slides | `5–8` phút | Gọi SV lên bảng làm |
| 2 (**SAU**) | `check_previous_mcq` | `4–6` câu trắc nghiệm | `1–2` slides | `6–8` phút | `2–3` câu/slide |
| Buổi 45p (1 tiết) | Essay + MCQ | `1–2` Essay + `2–3` MCQ | `2` slides | `6–8` phút | Rút gọn tương ứng |

- **Quy tắc schema:** Khi dùng 2 slides cùng loại, lặp lại đúng canonical type `check_previous_essay` hoặc `check_previous_mcq` — **KHÔNG** tạo hậu tố `_2`.
- **Fallback khi thiếu thời gian:** Giữ `1` slide Essay (`2` câu) + `1–2` slides MCQ (`3–4` câu).
- **Nguồn câu hỏi:** Ưu tiên câu hỏi có sẵn trong tài liệu. Nếu nguồn không có, được phép tạo bám sát KU buổi trước và ghi rõ trong `sources`: `"(Suy từ KU buổi trước theo tài liệu)"` hoặc `"(BỔ SUNG – KIẾN THỨC NỀN)"`.

### 5.2 Định dạng slide Check-Previous
- **`check_previous_essay`:**
  - Title: `"Kiểm tra bài cũ – Tự luận"` hoặc `"Kiểm tra bài cũ – Bài tập"`.
  - Visual chính: Rubric ngắn (bảng) hoặc Answer scaffold.
  - Trên slide: `2–3` câu hỏi (hoặc chia 2 slides nếu bài tập dài), mỗi câu `2–3` gợi ý ngắn (KHÔNG lộ full đáp án), ghi thời gian `~5–8 phút`.
  - Speaker notes (`80–120` từ văn nói): dàn ý đáp án (`3–6` ý/câu), rubric chấm (đúng khái niệm, đúng cơ chế, có ví dụ, logic), hướng dẫn gọi SV lên bảng.
- **`check_previous_mcq`:**
  - Title: `"Kiểm tra bài cũ – Trắc nghiệm"`.
  - Visual chính: Bảng câu hỏi (Question grid/table) hoặc layout 2 cột.
  - Trên slide: `2–3` câu/slide; mỗi câu có Stem `1–2` dòng + 4 lựa chọn `A/B/C/D`; **CHỈ hiển thị câu hỏi + lựa chọn, KHÔNG hiển thị đáp án**.
  - Speaker notes (`80–120` từ văn nói): đáp án đúng (`A/B/C/D`), giải thích `1–3` câu gắn KU buổi trước, và `1` lỗi sai/bẫy thường gặp.

---

## 6. Auto-Sizing Formula (`FinalN`)

KHÔNG đặt cứng số slide cố định cho mọi bài. `FinalN` tính từ độ dày KU, ngân sách thời gian, pacing và Session Slide Cap.

### 6.1 Time Parsing (từ tài liệu nguồn)
Trích xuất (nếu có dòng dạng `"THỜI GIAN Tổng số: 08 tiết"` hoặc tương đương):
- `totalPeriods` (tổng số tiết), `periodMinutes` (mặc định `45`), `periodsPerSession` (mặc định `2` → 1 buổi = 90 phút).
- Quy đổi: `totalMinutes = totalPeriods × periodMinutes`, `sessionsCount = ceil(totalPeriods / periodsPerSession)`, `sessionMinutes = periodsPerSession × periodMinutes`.
- Nếu tài liệu ghi khác (ví dụ 50p/tiết, 3 tiết/buổi) → ưu tiên theo tài liệu. Nếu `totalPeriods` lẻ → ghi rõ buổi cuối 1 tiết (45p). Nếu không thấy mục thời gian → ghi `"(không thấy mục THỜI GIAN trong nguồn)"`.

### 6.2 KU-Based & Time-Based Sizing
- **KU-based:** `BaseSlidesKU = ceil(KU_count / KU_per_slide)`
  - `DetailLevel = High`: `1–2` (mặc định `1.5` KU/slide)
  - `DetailLevel = Medium`: `2–3` (mặc định `2.0` KU/slide)
  - `DetailLevel = Low`: `3–5` (mặc định `3.5` KU/slide)
- **Time-based Core (tránh cộng trùng overhead):**
  - `coreMinutes` = tổng thời lượng Core Content (`60` phút/buổi 90p; `30` phút/buổi 45p).
  - `CoreSlidesTime = round(coreMinutes / minutesPerSlideBase)`
  - `minutesPerSlideBase` theo `SubjectType`: `3.0` phút/slide cho `theory-heavy | case-based | humanities | mixed`; `3.5` phút/slide cho `lab-heavy | math-heavy`.
- **Slide-Type Pacing Override (tinh chỉnh `pacing.suggestedMinutes`):**
  - `check_previous_essay`: `3.0–5.0`p | `table`/`comparison`: `3.0–4.5`p | `diagram`/`mechanism`/`example`/`application`: `3.0–4.0`p | `concept`: `2.5–3.5`p | `check_previous_mcq`/`purpose`/`outcomes`/`recap`/`conclusion_guidance`/`quiz`/`exercise`: `2.0–3.0`p.

### 6.3 Overhead bắt buộc & Session Slide Cap
- **Overhead bắt buộc:**
  - Buổi 1: `title` + `hook` + `outcomes` + `agenda` (`4`) + `conclusion_guidance` (`1–2`) = `5–6` slides (tùy chọn thêm `1–2` slide ôn kiến thức nền).
  - Buổi `2..N` (90p): `check_previous` (`3–4`: `1–2` Essay + `1–2` MCQ) + `purpose` (`1`) + `conclusion_guidance` (`1–2`) = `5–7` slides/buổi.
  - Toàn bài: `summary` + `references` (`>= 2` slides cuối bài).
  - Checkpoint `quiz`/`exercise` trong core: `>= 8%` tổng slide (tính trong phần core/interactive).
- **Session Slide Cap (BẮT BUỘC):**
  - **Mục tiêu chuẩn:** `20–30` slides / buổi 90 phút (`10–15` slides / buổi 45 phút).
  - **Trần cứng (Hard Cap):** `<= 35` slides / buổi 90 phút (`<= 18` slides / buổi 45 phút).
  - Chỉ vượt mốc 30 khi mật độ KU bắt buộc để giữ `Pending = 0`; tuyệt đối không kéo giãn slide rỗng.

### 6.4 Công thức chọn `FinalN`
Đặt:
- `NeedKU = BaseSlidesKU + overhead`
- `NeedTime = CoreSlidesTime + overhead`
- `SoftCap = sessionsCount × 30`
- `HardCap = sessionsCount × 35`

1. **Không có `TotalSlides` từ user:**
   ```text
   RawN   = max(NeedKU, min(NeedTime, SoftCap))
   FinalN = min(RawN, HardCap)
   ```
   - Nếu `NeedKU > HardCap`: ưu tiên Coverage (`FinalN = NeedKU`), gắn `selfReadingHint: true` cho phần phụ trợ và ghi cảnh báo `pacing/coverage risk` trong Quality Report.
   - **Anti-bloat rule:** Nếu `NeedTime` cao hơn `NeedKU` nhiều khiến mật độ `< 0.5 KU/core-slide`, thu gọn về cận dưới `20–22` slides/buổi thay vì kéo giãn nội dung.
   - Nếu không có thông tin thời gian: `FinalN = NeedKU`.
2. **Có `TotalSlides` từ user:**
   ```text
   FinalN = max(NeedKU, TotalSlides_user (±10%))
   ```
   (Bám sát `±10%`, bảo đảm `FinalN >= NeedKU` để giữ Coverage, cảnh báo nếu vượt `HardCap`.)

### 6.5 Ví dụ tính `FinalN`
```text
Tài liệu: 8 tiết × 45 phút = 360 phút → 4 buổi (2 tiết = 90 phút/buổi)
Thông số: KU_count = 45 | DetailLevel = Medium (2.0 KU/slide) | SubjectType = theory-heavy (3.0 phút/slide)

Bước 1 (KU):       BaseSlidesKU = ceil(45 / 2.0) = 23 slides
Bước 2 (Overhead): Buổi 1 (4 opening + 1 conclusion = 5)
                   + Buổi 2–4 (3 × [3 check_previous + 1 purpose + 1 conclusion] = 15)
                   + Cuối bài (summary + references = 2) = 22 slides
                   → NeedKU = 23 + 22 = 45 slides
Bước 3 (Time):     coreMinutes = 4 × 60 = 240 phút → CoreSlidesTime = round(240 / 3.0) = 80 slides
                   → NeedTime = 80 + 22 = 102 slides (~25.5 slides/buổi)
                   SoftCap = 4 × 30 = 120 | HardCap = 4 × 35 = 140
Bước 4 (FinalN):   RawN = max(45, min(102, 120)) = 102 → FinalN = min(102, 140) = 102 slides ✓
Kiểm tra mật độ:   45 KU / 80 core slides = 0.56 KU/core-slide (>= 0.5 ✓, đủ cho EDER)

Ghi chú thực tế:
- Nếu lab-heavy/math-heavy (3.5p/slide): CoreSlidesTime = round(240 / 3.5) = 69 → FinalN = 91 (~23/buổi).
- Nếu 6 tiết lý thuyết (3 buổi) + 2 tiết lab: 3 buổi × ~25 + hướng dẫn lab ≈ 78–85 slides.
```

### 6.6 Báo cáo bắt buộc trong Quality Report
Phải ghi rõ: `extractedTimeInfo`, `pacing assumptions`, `KU_count`, `BaseSlidesKU`, `overhead`, `CoreSlidesTime`, `NeedTime`, `FinalN` (so với dải 20–30 và HardCap 35) + lý do chọn.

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
| `SessionsCount` | Ép số buổi | Auto |
| `TargetSlidesPerSession` | Số slides/buổi 90p | `20–30` (hard cap `35`) |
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

Dựa trên toàn bộ tài liệu nguồn đã cung cấp, XUẤT ĐẦY ĐỦ 5 PHẦN THEO THỨ TỰ:
☐ PHẦN 0 — CONTENT MAP: LectureTitle, SourceFiles, Time info (totalPeriods, periodMinutes, periodsPerSession, sessionsCount), Pacing assumptions (~3.0 phút/slide mặc định + overrides), Session Map (nếu >=2 buổi), Sections S1…Sn + topic labels, Coverage plan, Risk flags.
☐ PHẦN 1 — KU LIST: KU-01…KU-n (id, title, typeTag, sources: file + mục/trang, importance: Core/Support).
☐ PHẦN 1.5 — GLOSSARY DRAFT: 15–40 thuật ngữ cốt lõi (term_vi, term_en, definition_short, sources, firstSlideNumber=null).
☐ PHẦN 2 — COVERAGE MATRIX: KU ID | Title | Type | Source | Mapped Slide(s) | Status=Planned.
☐ SLIDE ALLOCATION (FinalN): KU_count, BaseSlidesKU, overhead (Buổi 1: opening+conclusion; Buổi 2+: 3–4 Check-Previous Essay→MCQ + Purpose + Conclusion; cuối bài: summary+references), CoreSlidesTime & NeedTime (tính trên coreMinutes), đối chiếu Session Cap 20–30 slides/buổi 90p (hard cap <=35), FinalN + lý do.

CHƯA XUẤT OUTLINE. CHƯA XUẤT JSON.
```

### Stage 1.1 — Visual Inventory (Tùy chọn)
```text
RUN VISUAL INVENTORY.

Liệt kê tất cả Hình/Bảng trong tài liệu nguồn:
| # | ID | Trang | Caption | Criticality (high/medium/low) | Mode gợi ý (reproduce/reconstruct/conceptual) |

CHƯA TẠO SLIDE.
```

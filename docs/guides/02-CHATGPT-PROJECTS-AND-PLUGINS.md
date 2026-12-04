# Hướng dẫn 02: Cài đặt trên ChatGPT Projects & Plugins (v5.1.0)

> Dành cho giảng viên dùng **ChatGPT Web (Free / Plus / Pro)** và **ChatGPT Edu / Business** — thiết lập **0-code trong chưa tới 2 phút**.

> [!WARNING]
> **Mốc chuyển đổi bắt buộc:** **ChatGPT Custom GPTs sẽ ngừng hoạt động vào ngày 11/12/2026.**
> Trên **ChatGPT Web (Free / Plus / Pro)**, manifest `.agents/plugins/marketplace.json` chỉ chạy trên ChatGPT Desktop/Codex còn tải plugin ZIP trực tiếp trên Web đòi hỏi quyền Workspace Admin — vì vậy **ChatGPT Projects** là lộ trình 0-code chính thức cho giảng viên.

---

## Lộ trình chính (Free / Plus / Pro): ChatGPT Projects (< 2 phút)

### Bước 1: Chuẩn bị đúng 4 file tham chiếu theo mục tiêu xuất slide

Từ thư mục [`skills/lecture-slide-architect/references/`](../../skills/lecture-slide-architect/references/) (hoặc giải nén `lecture-slide-architect-v5.1.0.zip` tải từ Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`), chọn **đúng 1 trong 2 bộ 4 file** sau:

| Mục tiêu xuất slide | 4 file cần upload vào Project Files |
|---------------------|-------------------------------------|
| **Xuất PowerPoint (`.pptx`)** qua `json2slides` | `01-stage1-analysis-and-sizing.md`, `02-stage2-pedagogy-and-outline.md`, `03-stage3-design-and-visual-prompts.md`, **`04a-stage4a-json-pptx.md`** |
| **Xuất Google Slides AI / Nano Banana** | `01-stage1-analysis-and-sizing.md`, `02-stage2-pedagogy-and-outline.md`, `03-stage3-design-and-visual-prompts.md`, **`04b-stage4b-banana-google-slides.md`** |

> **Tại sao chỉ upload 4 file?** Bộ 4 file nằm gọn dưới **giới hạn 5 file/Project của ChatGPT Free** (vừa tránh lỗi quá tải vừa gọn cửa sổ ngữ cảnh **27k token**). Giáo trình từng chương sẽ đính kèm trực tiếp trong mỗi cuộc trò chuyện.

### Bước 2: Tạo Project & nạp Skill

1. Mở [chatgpt.com](https://chatgpt.com) → thanh bên trái chọn **Projects → New Project** (đặt tên ví dụ: `Lecture Slide Architect v5.1`).
2. Vào **Project Instructions**: mở file [`skills/lecture-slide-architect/SKILL.md`](../../skills/lecture-slide-architect/SKILL.md), copy toàn bộ nội dung dán vào ô Instructions → **Save**.
3. Vào **Project Files → Add files**: upload **4 file `references/`** đã chọn ở Bước 1.

---

## Prompt đầu tiên (Copy-paste)

Mở cuộc trò chuyện mới bên trong Project, đính kèm file giáo trình (PDF/DOCX/MD) vào ô nhập chat, rồi gửi:

```text
RUN STAGE 1.
Môn học: Kỹ thuật xung (2 buổi × 45 phút, 1 tiết/buổi).
Phân tích tài liệu đính kèm và xuất đủ 5 phần: Content Map, KU List, Glossary Draft, Coverage Matrix và FinalN.
```

**Chạy tiếp pipeline:**
1. `RUN STAGE 2A` — Chốt khung slide (`10–15` slides/buổi 45p, hard cap `18`; Buổi 2+ có 2 slides Essay trước → MCQ sau) & kiểm tra cổng **`Pending KU = 0`**.
2. `RUN STAGE 2B` — Xuất nội dung chi tiết 18 trường & speaker notes 80–120 từ/slide.
3. Xuất đầu ra theo bộ 4 file bạn đã chọn:
   - Nhánh `.pptx` (`04a`): `RUN STAGE 4A` (mỗi lô 3–5 slides, gõ `CONTINUE` sau mỗi lô).
   - Nhánh Google Slides / Banana (`04b`): `RUN STAGE 3.5` (prose 16:9) hoặc `RUN STAGE 4B for Slide X`.

---

## Lộ trình phụ: ChatGPT Edu / Business & Desktop

- **ChatGPT Edu / Business (Web):** Dùng **`@Plugin Creator`** hoặc vào **`My GPTs → Migrate to plugin`** để chuyển Custom GPT cũ sang plugin (hoặc nhờ Workspace Admin tải lên `lecture-slide-architect-v5.1.0.zip`).
- **ChatGPT Desktop / Codex:** Dùng trực tiếp marketplace manifest [`.agents/plugins/marketplace.json`](../../.agents/plugins/marketplace.json) — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md).

---

## Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **ChatGPT Free báo chạm giới hạn 5 file** | Chỉ để đúng 4 file `references/` trong **Project Files**; đính kèm giáo trình trực tiếp trong từng đoạn chat. |
| **Phản hồi dừng giữa chừng / hết batch** | Gõ **`CONTINUE`** hoặc **`Tiếp tục từ Slide X`**. |
| **Xuất sai định dạng Stage 4A ↔ Stage 4B** | Kiểm tra Project Files đang gắn `04a-stage4a-json-pptx.md` hay `04b-stage4b-banana-google-slides.md` và đổi đúng file. |
| **Thiếu kiến thức (`Pending KU > 0`) hoặc lỗi mật độ chữ** | Gõ **`FIX COVERAGE GAP`**, **`REGENERATE SLIDE X`**, hoặc **`CONSISTENCY CHECK`**. |

---

## Liên kết nhanh

- **Skill chuẩn v5.1.0:** [`skills/lecture-slide-architect/SKILL.md`](../../skills/lecture-slide-architect/SKILL.md)
- **Dùng Gemini `@gmail.com`?** Xem [Hướng dẫn 01: Gemini App Skills](01-GEMINI-APP-SKILLS.md)
- **Dùng `.edu.vn` hoặc Coding Agents?** Xem [Hướng dẫn 03: Gemini Education & Power Users](03-GEMINI-EDU-AND-POWER-USERS.md)
- **Tổng quan & CLI `json2slides`:** [`README.md`](../../README.md)

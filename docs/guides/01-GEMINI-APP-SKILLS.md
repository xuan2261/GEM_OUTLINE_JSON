# Hướng dẫn 01: Cài đặt trên Gemini App Skills (`@gmail.com`, v5.1.1)

> Dành cho giảng viên dùng **tài khoản Google cá nhân (`@gmail.com`, 18+)** — thiết lập **0-code trong chưa tới 2 phút**.

> [!WARNING]
> **Mốc chuyển đổi bắt buộc:** Gemini Personal Gems (18+) đã chuyển sang **chỉ đọc từ 17/11/2026** và sẽ bị **xóa vĩnh viễn vào ngày 16–17/12/2026**. Hãy chuyển sang **Gemini App Skills** theo hướng dẫn dưới đây.
> *(Nếu bạn dùng tài khoản trường **`.edu.vn`**, Gems vẫn chạy đến ít nhất **01/06/2027** — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md) và tiếp tục dùng bản v4.4.1.)*

---

## Cài đặt trong 4 bước (< 2 phút)

1. **Tải gói Skill v5.1.1 (không giải nén):**
   - Tải đúng file **`lecture-slide-architect-v5.1.1.zip`** (`SKILL.md` ở gốc ZIP) từ thư mục Google Drive **`GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`** hoặc [GitHub Releases](https://github.com/xuan2261/GEM_OUTLINE_JSON/releases). *(Không nhầm với `chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` dành riêng cho ChatGPT Web Plugin.)*
   - Giữ nguyên định dạng `.zip` (bên trong đã gồm `SKILL.md`, 5 file `references/` và `assets/slide-schema.json`).
2. **Tải lên Gemini App Skills (trên trình duyệt máy tính):**
   - Mở [gemini.google.com](https://gemini.google.com) bằng tài khoản `@gmail.com`.
   - Vào **Customize → Skills → Create → Upload** → chọn file `lecture-slide-architect-v5.1.1.zip` → nhấn lưu.
3. **Đính kèm giáo trình bằng Google Drive / Gemini Notebook:**
   - Mở cuộc trò chuyện mới và gắn tài liệu nguồn (PDF/DOCX/MD) qua **Google Drive** hoặc liên kết sống **Gemini Notebook** (live link) để không tốn giới hạn upload tệp cục bộ.
4. **Gọi Skill trong ô chat:**
   - Gõ **`/lecture-slide-architect`** (hoặc **`@lecture-slide-architect`**) kèm lệnh ở mục dưới.

---

## Prompt đầu tiên (Copy-paste)

```text
/lecture-slide-architect
RUN STAGE 1.
Môn học: Kỹ thuật số (2 buổi × 45 phút, 1 tiết/buổi).
Dựa trên chương giáo trình đã đính kèm, lập đủ 5 phần: Content Map, KU List, Glossary Draft, Coverage Matrix và FinalN.
```

**Chạy tiếp pipeline theo từng bước:**

1. `RUN STAGE 2A` — Chốt khung slide (`10–15` slides/buổi 45p, hard cap `18`; 25 loại chuẩn; Buổi 2+ có 2 slides kiểm tra bài cũ Essay trước → MCQ sau; đạt cổng **Pending KU = 0**).
2. `RUN STAGE 2B` — Xuất nội dung chi tiết 18 trường & lời giảng văn nói 80–120 từ/slide.
3. Chọn nhánh xuất slide:
   - **Google Slides AI / Nano Banana:** `RUN STAGE 3.5` (hoặc `RUN STAGE 4B for Slide X`).
   - **PowerPoint (`.pptx`) qua `json2slides`:** `RUN STAGE 4A` (mỗi lô 3–5 slides, gõ `CONTINUE` cho lô tiếp theo).

---

> [!CAUTION]
> **CẢNH BÁO ĐỎ — Tránh 2 tính năng chưa tương thích:**
> - **KHÔNG dùng Workspace Slides/Docs Skills:** Hiện chỉ hỗ trợ tiếng Anh (*English-only*) và **không đồng bộ** với Gemini App Skills.
> - **KHÔNG bật Canvas hoặc Deep Research** khi đang chạy skill: Hai chế độ này hiện chưa được hỗ trợ trong Gemini Skills.

---

## Cập nhật & Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Cần cập nhật skill lên bản mới** | Tải file `.zip` phiên bản mới và **upload lại trên trình duyệt máy tính (desktop web)** tại `Customize → Skills`. |
| **Không thấy lệnh `/lecture-slide-architect`** | Kiểm tra đã đăng nhập đúng `@gmail.com` (18+) và đã lưu Skill sau bước Upload; tải lại trang nếu cần. |
| **Gemini dừng giữa chừng / hết batch** | Gõ **`CONTINUE`** hoặc **`Tiếp tục từ Slide X`** để xuất lô kế tiếp. |
| **Stage 2A báo `Pending KU > 0`** | Gõ **`FIX COVERAGE GAP`** để bổ sung/gộp slide trước khi chuyển sang Stage 2B. |
| **Slide tràn chữ (>6 bullets) hoặc hình lệch giáo trình** | Gõ **`REGENERATE SLIDE X`** hoặc **`EXPAND VISUAL SPEC for Slide X`**. |
| **Kiểm tra lại toàn bộ quy chuẩn v5.1.1 (12 cổng chất lượng)** | Gõ **`CONSISTENCY CHECK`** (soát Coverage, Essay→MCQ 2 slides/45p, trần ≤18 slide, bullets, speaker notes, margin 30px). |

---

## Liên kết nhanh

- **Skill chuẩn v5.1.1:** [`skills/lecture-slide-architect/SKILL.md`](../../skills/lecture-slide-architect/SKILL.md)
- **Dùng ChatGPT?** Xem [Hướng dẫn 02: ChatGPT Projects & Plugins](02-CHATGPT-PROJECTS-AND-PLUGINS.md)
- **Dùng `.edu.vn` hoặc Coding Agents?** Xem [Hướng dẫn 03: Gemini Education & Power Users](03-GEMINI-EDU-AND-POWER-USERS.md)
- **Tổng quan & CLI `json2slides`:** [`README.md`](../../README.md)

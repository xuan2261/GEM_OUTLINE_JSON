# Hướng dẫn 01: Gemini App Skills (`@gmail.com`, v6.0.1)

> Dành cho giảng viên dùng **Google cá nhân (`@gmail.com`, 18+)** — thiết lập **0-code trong < 2 phút**, có **2 lối xuất slide không cần cài CLI**.

> [!WARNING]
> **Mốc chuyển đổi bắt buộc:** Gemini Personal Gems (18+) đã chỉ đọc từ **17/11/2026** và bị **xóa vĩnh viễn ngày 16–17/12/2026**. Hãy chuyển sang **Gemini App Skills** dưới đây.
> *(Tài khoản trường **`.edu.vn`**: Gems vẫn chạy đến ít nhất **01/06/2027** — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md) bản **v4.5.1**.)*

---

## 1. Cài đặt trong 4 bước (< 2 phút)

1. **Tải đúng gói Skill v6.0.1 (không giải nén):**
   - Tải **`lecture-slide-architect-v6.0.1.zip`** (`SKILL.md` ở gốc ZIP) từ Drive **`GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`** hoặc [GitHub Releases](https://github.com/xuan2261/GEM_OUTLINE_JSON/releases).
   - *(Không dùng `chatgpt-plugin-lecture-slide-architect-v6.0.1.zip` — gói đó dành riêng cho ChatGPT Web Plugin.)*
2. **Upload vào Gemini App Skills (trên trình duyệt máy tính):**
   - Mở [gemini.google.com](https://gemini.google.com) → **Customize → Skills → Create → Upload** → chọn `lecture-slide-architect-v6.0.1.zip` → Lưu.
3. **Đính kèm giáo trình:** Gắn PDF/DOCX/MD qua **Google Drive** hoặc **Gemini Notebook** (live link).
4. **Gọi Skill:** Gõ **`/lecture-slide-architect`** (hoặc **`@lecture-slide-architect`**) kèm prompt bên dưới.

---

## 2. Fast Track 45 phút (2 bước — khuyên dùng cho 1 buổi ≤ 15 slide)

**Bước 1 — Chốt khung & độ phủ (`Pending KU = 0`):** Copy-paste prompt sau:

```text
/lecture-slide-architect
RUN STAGE 1 + STAGE 2A (Fast Track 45p).
Môn học: Kỹ thuật số — 1 buổi × 45 phút (1 tiết, 10–15 slide, Buổi 2+ có 2 slide Essay→MCQ).
Trích KU List, Coverage Matrix (Pending KU = 0) và bảng khung slide gọn từ tài liệu đính kèm.
```

**Bước 2 — Xuất trọn 1 buổi (≤ 15 slide) chọn 1 trong 2 lối ra KHÔNG cần cài CLI:**

### Lối A — 2 bước: Skill → Gemini Canvas *(miễn phí 1-click ra Google Slides / PDF / `.pptx`)*
1. Sau khi chốt `Pending KU = 0` ở Bước 1, gửi trong **chính chat đang chạy Skill**:
   `Xuất Bảng kiểm tra độ phủ + dàn ý Canvas-Ready Markdown trọn buổi (≤15 slide, đủ 4–6 bullets, visual & speakerNotes 80–120 từ).`
2. Copy khối **Canvas-Ready Markdown**, mở **1 cuộc trò chuyện Gemini mới**, **bật chế độ Canvas**, dán vào và chạy → bấm **Export to Google Slides** (hoặc tải **PDF / `.pptx`** miễn phí).

### Lối B — 1 bước: HTML Offline 0-CDN *(trình chiếu ngay trong 1 chat)*
- Sau khi chốt `Pending KU = 0`, gửi thẳng trong chat Skill:
  `Xuất 1 file HTML trình chiếu 16:9 offline 0-CDN trọn buổi (inline CSS/JS, bảng & sơ đồ chuẩn tiếng Việt, phím N/F/B/R).`
- Lưu mã thành `buoi1.html` → mở trực tiếp bằng trình duyệt không cần mạng (`←`/`→` chuyển slide, **`N`** xem ghi chú giảng viên, **`F`** toàn màn hình, **`B`** blackout, **`R`** hiện đáp án trắc nghiệm, `Ctrl+P` in PDF).

*(Học phần nhiều buổi > 15 slide: dùng đầy đủ `RUN STAGE 1` → `RUN STAGE 2A` → `RUN STAGE 2B` → `RUN STAGE 3.5` / `RUN STAGE 4A` như chuẩn v6.0.1.)*

---

> [!CAUTION]
> **CẢNH BÁO QUAN TRỌNG TRÊN GEMINI WEB:**
> - **KHÔNG bật Canvas hoặc Deep Research TRONG CÙNG LƯỢT chạy Skill:** Gemini chưa hỗ trợ chạy chung; hãy chạy Skill xong trước rồi mới dán sang **chat Canvas mới** (Lối A).
> - **KHÔNG dùng Workspace Slides/Docs Skills:** Hiện chỉ hỗ trợ tiếng Anh (*English-only*) và không đồng bộ với Gemini App Skills.

---

## 3. Cập nhật & Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Output bị cắt giữa chừng ở Fast Track** | Gõ **`RESUME FROM SLIDE X`** để xuất nối tiếp mạch lạc từ Slide X. |
| **Cần cập nhật skill lên bản mới** | Tải `.zip` mới và **upload lại trên trình duyệt máy tính** tại `Customize → Skills`. |
| **Stage 2A báo `Pending KU > 0`** | Gõ **`FIX COVERAGE GAP`** trước khi xuất slide. |
| **Slide tràn chữ (>6 bullets) hoặc hình lệch sách** | Gõ **`REGENERATE SLIDE X`** hoặc **`EXPAND VISUAL SPEC for Slide X`**. |
| **Soát lại đủ 13 cổng kiểm định v6.0.1** | Gõ **`CONSISTENCY CHECK`** (Coverage, Essay→MCQ, `visualSpec`, cap ≤18/45p, notes, margin 30px). |

**Liên kết nhanh:** [`SKILL.md`](../../skills/lecture-slide-architect/SKILL.md) · [02: ChatGPT Plugins & Projects](02-CHATGPT-PROJECTS-AND-PLUGINS.md) · [03: `.edu.vn` v4.5.1 & Coding Agents](03-GEMINI-EDU-AND-POWER-USERS.md) · [`README.md`](../../README.md)

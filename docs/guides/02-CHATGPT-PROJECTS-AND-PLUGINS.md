# Hướng dẫn 02: Cài đặt Plugin & Project trên ChatGPT Web (v5.1.1)

> Dành cho giảng viên dùng **ChatGPT Web (Plus / Pro / Edu / Business / Free)** và **ChatGPT Desktop / Codex** — **0-code, sẵn sàng trước hạn khai tử Custom GPTs 11/12/2026**.

Trong thư mục Google Drive **`GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`** (hoặc build bằng `npm run pack:skill`), có **2 file ZIP v5.1.1 khác cấu trúc** — nhớ chọn đúng file:
- **`chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`** → dành cho **ChatGPT Web Plugin / Developer Portal** (`plugin.json` + `assets/icon.png` + `assets/logo.png` + `skills/lecture-slide-architect/` ở gốc ZIP; chuẩn OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 ký tự).
- **`lecture-slide-architect-v5.1.1.zip`** → chỉ dành cho **Gemini App Skills** (`SKILL.md` ở gốc ZIP).

---

## Cách 1: Cài Plugin trực tiếp trên ChatGPT Web (khuyên dùng nếu tài khoản mở Plugins)

### 1A. Tài khoản có nút **Upload plugin** (Workspace Owner/Admin, tài khoản được cấp quyền upload, hoặc Developer Portal)
1. Tải **`chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`** từ Drive `RELEASES_FOR_LECTURERS/`.
2. **Với ChatGPT Workspace (Business / Edu / Enterprise):** Mở **Admin console → chọn Workspace → Plugins → Add → Upload plugin** → chọn file ZIP trên → bật cho workspace/tổ bộ môn.
3. **Với OpenAI Public Directory (chia sẻ công khai):** Mở [developers.openai.com/plugins/deploy/submission](https://developers.openai.com/plugins/deploy/submission) → **Plugins → Upload plugin** → tải ZIP lên, chờ quét tự động và gửi duyệt *(lưu ý: cần xác minh danh tính developer; plugin Skills-only đã nộp sẽ không gắn thêm MCP về sau)*.
4. Sử dụng ngay trong mọi đoạn chat trên Web bằng **`@Lecture Slide Architect`** (hoặc bấm `+` → chọn plugin).

### 1B. Tài khoản ChatGPT Web cá nhân (Plus / Pro / Edu / Business) KHÔNG có nút Upload ZIP
OpenAI hiện giới hạn nút *Upload plugin ZIP* cho Workspace Admin / Developer Portal, nhưng cho phép tạo **Personal Plugin** trực tiếp trên Web qua **`@plugin-creator`**:
1. Vào [chatgpt.com/plugins](https://chatgpt.com/plugins) → bấm **Add (+)** (hoặc tìm và cài **`Plugin Creator`**).
2. Đính kèm file **`chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`** (hoặc các file trong `ChatGPT-Project-Files/`) và gửi:
   > `@plugin-creator Tạo Personal Plugin tên "Lecture Slide Architect" (Skills-only, không MCP) sử dụng nguyên văn SKILL.md và 5 file references/ trong file ZIP đính kèm.`
3. Bấm xác nhận cài vào mục **Personal** → từ giờ gõ **`@Lecture Slide Architect`** trong bất kỳ cuộc trò chuyện nào trên ChatGPT Web.
   *(Nếu bạn đã có Custom GPT cũ, dùng thêm nút **`My GPTs → Migrate to plugin`** trước 11/12/2026.)*

---

## Cách 2: ChatGPT Projects (0-code, chạy được 100% trên MỌI gói kể cả ChatGPT Free)

Dùng khi gói **ChatGPT Free** chưa bật `Plugin Creator` hoặc không có nút Upload ZIP:
1. Mở [chatgpt.com](https://chatgpt.com) → **Projects → New Project** (`Lecture Slide Architect v5.1.1`).
2. Vào **Project Instructions**: copy toàn bộ file `SKILL.md` trong Drive `RELEASES_FOR_LECTURERS/ChatGPT-Project-Files/` dán vào → **Save**.
3. Vào **Project Files → Add files**: chọn **đúng 4 file** theo nhánh xuất slide *(gọn dưới trần 5 file của ChatGPT Free & cửa sổ 27k token)*:
   - **Xuất PowerPoint (`.pptx`):** `01`, `02`, `03` + **`04a-stage4a-json-pptx.md`**
   - **Xuất Google Slides AI / Banana:** `01`, `02`, `03` + **`04b-stage4b-banana-google-slides.md`**

---

## Prompt đầu tiên (Copy-paste)

Đính kèm giáo trình (PDF/DOCX/MD) vào ô chat (gọi `@Lecture Slide Architect` nếu dùng Plugin, hoặc chat thẳng trong Project) rồi gửi:

```text
RUN STAGE 1.
Môn học: Kỹ thuật xung (2 buổi × 45 phút, 1 tiết/buổi).
Phân tích tài liệu đính kèm và xuất đủ 5 phần: Content Map, KU List, Glossary Draft, Coverage Matrix và FinalN.
```

**Chạy tiếp:** `RUN STAGE 2A` (`10–15` slides/tiết, hard cap `18`, 2 slides Essay→MCQ) → `RUN STAGE 2B` → `RUN STAGE 4A` (PPTX) hoặc `RUN STAGE 3.5` / `RUN STAGE 4B` (Google Slides). Hết batch gõ **`CONTINUE`**.

---

## Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|---|---|
| **ChatGPT Web báo lỗi cấu trúc ZIP** | Đảm bảo tải đúng **`chatgpt-plugin-lecture-slide-architect-v5.1.1.zip`** (có `plugin.json` + `assets/` ở gốc), KHÔNG dùng file ZIP của Gemini. |
| **Không thấy nút Upload plugin trên ChatGPT Web** | Đây là giới hạn quyền gói của OpenAI → dùng **Cách 1B (`@plugin-creator`)** hoặc **Cách 2 (ChatGPT Projects)**. |
| **Dùng ChatGPT Desktop / Codex** | Cài trực tiếp từ repo qua [`.agents/plugins/marketplace.json`](../../.agents/plugins/marketplace.json) — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md). |
| **Thiếu kiến thức hoặc tràn slide (>18/tiết)** | Gõ **`FIX COVERAGE GAP`**, **`REGENERATE SLIDE X`**, hoặc **`CONSISTENCY CHECK`** (soát 12 cổng chất lượng v5.1.1). |

**Liên kết nhanh:** [`SKILL.md`](../../skills/lecture-slide-architect/SKILL.md) · [`plugin.json`](../../plugin.json) · [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [03: `.edu.vn` & Coding Agents](03-GEMINI-EDU-AND-POWER-USERS.md) · [`README.md`](../../README.md)

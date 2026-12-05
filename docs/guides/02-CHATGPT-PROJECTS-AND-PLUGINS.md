# Hướng dẫn 02: ChatGPT Web — Plugins, Code Interpreter & Projects (v6.0.1)

> Dành cho giảng viên dùng **ChatGPT Web (Plus / Pro / Edu / Business / Free)** và **ChatGPT Desktop / Codex** — **0-code, sẵn sàng trước hạn ngừng Custom GPTs 11/12/2026**.

Trong Google Drive **`GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`** (hoặc build bằng `npm run pack:skill`), chọn đúng file **v6.0.1**:
- **`chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal** (chứa `plugin.json`, `assets/`, `skills/lecture-slide-architect/` và **`scripts/build_pptx_mini.py`** chạy trực tiếp trong Code Interpreter).
- **`lecture-slide-architect-v6.0.1.zip`** → chỉ dành cho **Gemini App Skills** (`SKILL.md` ở gốc, không kèm script Python).

---

## 1. Cách 1: Cài Plugin trên ChatGPT Web *(khuyên dùng — xuất `.pptx` & `.html` ngay trong chat)*

### 1A. Tài khoản có nút **Upload plugin** (Workspace Admin / Developer Portal)
1. Tải **`chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`** từ Drive `RELEASES_FOR_LECTURERS/`.
2. **Workspace (Business / Edu / Enterprise):** **Admin console → Workspace → Plugins → Add → Upload plugin** → chọn file ZIP → bật cho giảng viên.
3. **Public Directory:** [developers.openai.com/plugins/deploy/submission](https://developers.openai.com/plugins/deploy/submission) → **Plugins → Upload plugin** *(category `"Education & Research"`, `shortDescription` ≤ 30 ký tự)*.
4. Gọi ngay trong mọi cuộc trò chuyện bằng **`@Lecture Slide Architect`** (hoặc bấm `+` → chọn plugin).

### 1B. Tài khoản cá nhân (Plus / Pro / Edu / Business) KHÔNG có nút Upload ZIP
1. Vào [chatgpt.com/plugins](https://chatgpt.com/plugins) → mở **`Plugin Creator`** (`@plugin-creator`).
2. Đính kèm **`chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`** và gửi:
   > `@plugin-creator Tạo Personal Plugin "Lecture Slide Architect" (Skills-only, không MCP) giữ nguyên SKILL.md, 5 file references/ và scripts/build_pptx_mini.py trong ZIP.`
3. Xác nhận lưu vào **Personal** → gọi **`@Lecture Slide Architect`** trong bất kỳ đoạn chat nào. *(Custom GPT cũ: bấm `My GPTs → Migrate to plugin` trước 11/12/2026.)*

---

## 2. Cách 2: ChatGPT Projects *(0-code, chạy mượt 100% cả trên ChatGPT Free)*

Dùng khi bản **Free** chưa bật Plugin (giới hạn 5 file / Project):
1. Mở [chatgpt.com](https://chatgpt.com) → **Projects → New Project** (`Lecture Slide Architect v6.0.1`).
2. **Project Instructions:** Dán toàn bộ nội dung `SKILL.md` từ `RELEASES_FOR_LECTURERS/ChatGPT-Project-Files/` → **Save**.
3. **Project Files → Add files (4–5 file gọn dưới trần Free):**
   - **Nhánh PPTX + HTML offline (khuyên dùng):** `01`, `02`, `03`, **`04a-stage4a-json-pptx.md`** + tùy chọn file thứ 5 **`build_pptx_mini.py`** *(khi tải phẳng trong Free Projects, script nằm tại `/mnt/data/build_pptx_mini.py` thay vì `scripts/build_pptx_mini.py`)*.
   - **Nhánh Google Slides / Web:** `01`, `02`, `03`, **`04b-stage4b-banana-google-slides.md`** (4 file).

---

## 3. Xuất slide tức thì với Code Interpreter (mặc định) & ChatGPT Slides

### Luồng mặc định — Code Interpreter (`build_pptx_mini.py`)
Đính kèm giáo trình (PDF/DOCX/MD), gọi `@Lecture Slide Architect` (hoặc chat trong Project) và chạy **Fast Track 45p (2 bước)**:

```text
Bước 1: RUN STAGE 1 + STAGE 2A (Fast Track 45p — 1 buổi 45 phút, 10–15 slide, Pending KU = 0).
Bước 2 (sau khi duyệt khung): Xuất Stage 4A JSON v6.0.1 (root defaultStyle) rồi chạy build_pptx_mini.py (Plugin: scripts/build_pptx_mini.py; Free Projects: /mnt/data/build_pptx_mini.py) trả link tải deck.json, deck.pptx và slides.html.
```

ChatGPT tự chạy Python trong sandbox và trả thẳng **3 link tải ngay**:
- **`deck.json`** — Universal JSON v6.0.1 chuẩn SSOT (`typographyPt` / `layout.ratio`, tiện kiểm định lại 13 checks).
- **`deck.pptx`** — PowerPoint 16:9 với **bảng native chỉnh sửa được (`add_table`)**, sơ đồ, nguồn `Nguồn:` và đủ `speakerNotes` tiếng Việt.
- **`slides.html`** — Bài trình chiếu **offline 0-CDN** với **strict SHA-256 CSP (`default-src 'none'`)** (`←`/`→`, `N` ghi chú, `F` toàn màn hình, `B` blackout, `R` đáp án MCQ).

> [!IMPORTANT]
> **Tải file ngay lập tức:** Sandbox Code Interpreter của ChatGPT sẽ tự xóa tệp trong `/mnt/data/` khi phiên chờ hết hạn (*idle timeout*). Hãy bấm tải đủ **`deck.pptx`**, **`slides.html`** và **`deck.json`** ngay khi link xuất hiện!

### Tùy chọn cho Plus / Pro / Edu — ChatGPT Slides
Nếu muốn chỉnh sửa trực tiếp trên giao diện slide của ChatGPT thay vì tải `.pptx`, sau Bước 1 (`Pending KU = 0`) hãy yêu cầu xuất Stage 2B Outline rồi chuyển giao sang **ChatGPT Slides** (nhắc giữ nguyên bullets, nguồn và dán `speakerNotes` vào ghi chú thuyết trình).

---

## 4. Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Báo lỗi cấu trúc ZIP khi upload** | Kiểm tra đúng **`chatgpt-plugin-lecture-slide-architect-v6.0.1.zip`** (`plugin.json` + `assets/` ở gốc), không dùng ZIP của Gemini. |
| **Link tải `.pptx` bị báo hết hạn (File not found)** | Gửi lệnh: `Chạy lại build_pptx_mini.py từ deck.json đã tạo và xuất lại link tải mới.` |
| **Output bị cắt giữa chừng / thiếu độ phủ** | Dùng **`RESUME FROM SLIDE X`**, **`FIX COVERAGE GAP`**, hoặc **`CONSISTENCY CHECK`** (soát 13 cổng kiểm định v6.0.1). |
| **Dùng ChatGPT Desktop / Codex CLI** | Cài trực tiếp qua [`.agents/plugins/marketplace.json`](../../.agents/plugins/marketplace.json) — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md). |

**Liên kết nhanh:** [`SKILL.md`](../../skills/lecture-slide-architect/SKILL.md) · [`plugin.json`](../../plugin.json) · [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [03: `.edu.vn` v4.5.1 & Coding Agents](03-GEMINI-EDU-AND-POWER-USERS.md) · [`README.md`](../../README.md)

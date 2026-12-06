# Hướng dẫn 02: ChatGPT Web — Plugins, Multi-Plugin Handoff & Projects (v6.1.1)

> Dành cho giảng viên dùng **ChatGPT Web (Plus / Pro / Edu / Business / Free)** và **ChatGPT Desktop / Codex** — **trung thực 100% với hành vi sandbox thật, sẵn sàng trước hạn ngừng Custom GPTs 11/12/2026**.

> [!IMPORTANT]
> **Sự thật quan trọng về ChatGPT Web Skills-only Plugin (`capabilities: ["Read"]`):**
> Trên ChatGPT Web, Skills-only Plugin chỉ nạp `SKILL.md` và `references/` vào ngữ cảnh đọc (*Read context*) — **KHÔNG tự động mount file `build_pptx_mini.py` vào `/mnt/data/` của Code Interpreter**.
> Trong **v6.1.1**, Skill luôn kiểm tra `os.path.exists(...)` trước khi chạy Python và **TUYỆT ĐỐI KHÔNG tự viết script `python-pptx`/HTML tạm bợ (ad-hoc) khi `build_pptx_mini.py` không có trên disk (kể cả khi có thông báo trước)**; đồng thời nêu rõ 2 lối giao hàng ngay từ Lượt 1.

Trong thư mục công khai [Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO) (hoặc `npm run pack:skill`), chọn đúng file **v6.1.1**:
- **`chatgpt-plugin-lecture-slide-architect-v6.1.1.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal**.
- **`build_pptx_mini.py`** (tệp rời trong `ChatGPT-Project-Files/`) → tải thêm vào **ChatGPT Project** hoặc đính kèm trong chat khi bạn muốn Code Interpreter dựng `.pptx` + `.html` trực tiếp từ `Universal.json`.

---

## 1. Cách 1: Cài Plugin trên ChatGPT Web & Phối hợp Đa Plugin *(khuyên dùng cho slide đẹp trên Web)*

### 1A. Cài Plugin (Upload ZIP hoặc `@plugin-creator`)
1. **Workspace Admin / Developer Portal:** Upload **`chatgpt-plugin-lecture-slide-architect-v6.1.1.zip`** tại Admin console → Plugins → Upload plugin (hoặc [developers.openai.com/plugins/deploy/submission](https://developers.openai.com/plugins/deploy/submission)).
2. **Tài khoản cá nhân (Plus / Pro / Edu / Business):** Mở [chatgpt.com/plugins](https://chatgpt.com/plugins) → **`@plugin-creator`**, đính kèm **`chatgpt-plugin-lecture-slide-architect-v6.1.1.zip`** và gửi:
   > `@plugin-creator Tạo Personal Plugin "Lecture Slide Architect" (Skills-only, không MCP) giữ nguyên SKILL.md và 5 file references/ trong ZIP.`
   *(Custom GPT cũ: bấm `My GPTs → Migrate to plugin` trước 11/12/2026.)*

### 1B. Luồng phối hợp Đa Plugin (External Slide Designer Handoff — KHUYÊN DÙNG)
Khi bạn muốn kết hợp **chiều sâu sư phạm 100% phủ giáo trình** của `@Lecture Slide Architect` với **mỹ thuật dàn trang chuyên nghiệp** của một plugin thiết kế slide ngoài (`$slide-design-pro`, `ppt-master`, ChatGPT Slides):
```text
[$lecture-slide-architect] Soạn bài giảng 1 buổi 45 phút (10–15 slide) từ giáo trình đính kèm — chạy FULL STAGE từng bước (Stage 1 → dừng → Stage 2A → dừng → Stage 2B → dừng), sau đó xuất Design-Ready Deck Brief để bàn giao cho [$slide-design-pro] dựng slides.
```
- **Phân vai & Ranh giới chuyển giao:** `@Lecture Slide Architect` khóa Stage 1 (Coverage + Auto-Sizing) → Stage 2A (`Pending KU = 0`) → Stage 2B (Bullets `2–4` slide hình / `3–5` slide chữ, `>= 25%` Callouts trên full deck `>= 6`, Technical Visual Blueprints, Oral Notes, 0 meta-talk), **luôn dừng đúng cuối mỗi stage chờ bạn duyệt**. Sau khi duyệt Stage 2B (`<= 15` slides/Brief): nếu cả 2 plugin cùng bật trong chat, xuất **Design-Ready Deck Brief** (tách rõ *Content & Fact Lock* vs *Visual Guardrails* linh hoạt) và gọi ngay plugin thiết kế; nếu copy-paste, dừng gọn ở Brief.

---

## 2. Cách 2: ChatGPT Projects hoặc Đính kèm `build_pptx_mini.py` *(Chạy Code Interpreter trực tiếp — hỗ trợ cả Free)*

Muốn ChatGPT Code Interpreter chạy thẳng **`build_pptx_mini.py`** từ `Universal.json` mà không cần công cụ cục bộ:
1. Mở [chatgpt.com](https://chatgpt.com) → **Projects → New Project** (`Lecture Slide Architect v6.1.1`).
2. **Project Instructions:** Dán nội dung `SKILL.md` (`<= 7.500` ký tự — không bao giờ bị cắt mất phần cuối!) từ `RELEASES_FOR_LECTURERS/ChatGPT-Project-Files/` → **Save**.
3. **Project Files (≤ 5 file dưới trần bản Free):** Upload `01`, `02`, `03`, `04a-stage4a-json-pptx.md` + **`build_pptx_mini.py`** *(khi tải vào Project hoặc đính kèm trực tiếp trong chat Plugin, script nằm trên disk tại `/mnt/data/build_pptx_mini.py`; `04a` đã tích hợp sẵn Honest Runtime Check tự chứa)*.
4. Chạy Stage 1 → 2A → 2B (hoặc Fast Track 45p) rồi yêu cầu:
   > `Xuất Stage 4A Universal JSON v6.1.1 (đạt 16 checks) vào /mnt/data/deck.json, kiểm tra /mnt/data/build_pptx_mini.py rồi chạy tạo deck.pptx và slides.html.`

ChatGPT trả thẳng **3 link tải chuẩn** từ đúng 1 nguồn `deck.json`:
- **`deck.json`** — Universal JSON v6.1.1 chuẩn SSOT (tiện kiểm định 16 checks hoặc chạy cục bộ `json2slides`).
- **`deck.pptx`** — PowerPoint 16:9 với bảng native `add_table`, sơ đồ SVG/PNG, xoay vòng bố cục + 3 màu nhấn ngữ nghĩa và đủ `speakerNotes`.
- **`slides.html`** — Bài trình chiếu **offline 0-CDN** khóa **strict SHA-256 CSP (`default-src 'none'`)** (`←`/`→`, `N`, `F`, `B`, `R`).

> [!IMPORTANT]
> **Tải file ngay lập tức:** Sandbox Code Interpreter xóa tệp trong `/mnt/data/` sau *idle timeout*. Hãy bấm tải đủ `deck.pptx`, `slides.html`, `deck.json` ngay khi link xuất hiện!

---

## 3. Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Plugin báo không thấy `build_pptx_mini.py` trên disk** | Bình thường với Skills-only Plugin! Chọn **(a)** tải `deck.json` về chạy cục bộ `json2slides` hoặc upload `build_pptx_mini.py` ngay vào chat/Project, HOẶC **(b)** xuất **Design-Ready Deck Brief** sang `$slide-design-pro` / ChatGPT Slides. |
| **Muốn kiểm định đầy đủ từng stage không bị chạy tắt** | Ghi rõ **`full stage`** / **`từng stage`** — v6.1.1 bắt buộc xuất đủ 100% Stage hiện tại và DỪNG chờ bạn duyệt. |
| **Output bị cắt giữa chừng / thiếu độ phủ** | Dùng **`RESUME FROM SLIDE X`**, **`FIX COVERAGE GAP`**, hoặc **`CONSISTENCY CHECK`** (soát 16 cổng v6.1.1). |
| **Dùng ChatGPT Desktop / Codex CLI** | Cài trực tiếp qua [`.agents/plugins/marketplace.json`](../../.agents/plugins/marketplace.json) — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md). |

**Liên kết nhanh:** [`SKILL.md`](../../skills/lecture-slide-architect/SKILL.md) · [`plugin.json`](../../plugin.json) · [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [03: `.edu.vn` v4.5.1 & Coding Agents](03-GEMINI-EDU-AND-POWER-USERS.md) · [`README.md`](../../README.md)

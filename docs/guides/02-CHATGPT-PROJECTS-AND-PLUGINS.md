# Hướng dẫn 02: ChatGPT Web — Plugins, Multi-Plugin Handoff & Projects (v6.2.1)

> Dành cho giảng viên dùng **ChatGPT Web (Plus / Pro / Edu / Business / Free)** và **ChatGPT Desktop / Codex** — **trung thực với hành vi sandbox thật, sẵn sàng trước hạn ngừng Custom GPTs 11/12/2026**.

> [!IMPORTANT]
> **Honest Runtime & Hợp đồng dựng slide v6.2.1:**
> Trên ChatGPT Web, Skills-only Plugin (`capabilities: ["Read"]`) chỉ nạp `SKILL.md` và `references/` — **KHÔNG tự động mount `build_pptx_mini.py` vào `/mnt/data/`**. Gói plugin ZIP **có kèm sẵn `skills/lecture-slide-architect/scripts/build_pptx_mini.py`** để bạn lấy upload thủ công vào chat khi muốn, hoặc tải trực tiếp từ `RELEASES_FOR_LECTURERS/ChatGPT-Project-Files/`.
> - **Khi `build_pptx_mini.py` CÓ trên disk:** Skill chạy `python3 "$builder_path" /mnt/data/deck.json --lint-only --strict` kiểm **22 cổng** trước rồi mới dựng `deck.pptx` + `slides.html` (SHA-256 CSP), kèm dán nguyên văn output lint.
> - **Khi `build_pptx_mini.py` KHÔNG có trên disk:** Skill báo rõ ngay Lượt 1, và bạn có 3 lối: **(a)** upload `build_pptx_mini.py` vào chat/Project, **(b)** dựng ngay `deck.pptx` bằng `python-pptx` **theo hợp đồng v6.2.1** (chỉ từ `deck.json` đã kiểm, tôn trọng `slides[].layout`, 3 màu nhấn, labels `>= 18pt`, hình kỹ thuật qua `visual.svg`/`imageFile` matplotlib PNG, không tiêu đề phụ chung chung), hoặc **(c)** xuất **Design-Ready Deck Brief**. **QA trung thực:** không có output `--lint-only`/`lint-gem-output.mjs` thì chỉ ghi *"Tự kiểm (chưa chạy linter chính thức)"*, không gắn huy hiệu PASS giả.

Trong thư mục công khai [Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO) (hoặc `npm run pack:skill`), chọn đúng bộ **v6.2.1** *(nếu đang dùng v6.0/v6.1, nhớ **upload lại ZIP mới** và thay bộ Project files)*:
- **`chatgpt-plugin-lecture-slide-architect-v6.2.1.zip`** → dành cho **ChatGPT Web Plugin / `@plugin-creator` / Developer Portal** (đã đóng gói sẵn `build_pptx_mini.py` bên trong để trích xuất upload vào chat nếu cần).
- **`ChatGPT-Project-Files/`** → bộ **tự chứa 100%** (6 tệp: `SKILL.md` dán vào Instructions + 5 tệp tải vào Project Files vừa khít trần bản Free: `01`, `02`, `03`, `04a`, `build_pptx_mini.py` — không cần `04b`).

---

## 1. Cách 1: Cài Plugin trên ChatGPT Web & Phối hợp Đa Plugin *(khuyên dùng cho slide đẹp trên Web)*

### 1A. Cài hoặc nâng cấp Plugin (Upload ZIP hoặc `@plugin-creator`)
1. **Workspace Admin / Developer Portal:** Upload **`chatgpt-plugin-lecture-slide-architect-v6.2.1.zip`** tại Admin console → Plugins → Upload plugin (hoặc [developers.openai.com/plugins/deploy/submission](https://developers.openai.com/plugins/deploy/submission)).
2. **Tài khoản cá nhân (Plus / Pro / Edu / Business):** Mở [chatgpt.com/plugins](https://chatgpt.com/plugins) → **`@plugin-creator`**, đính kèm **`chatgpt-plugin-lecture-slide-architect-v6.2.1.zip`** và gửi:
   > `@plugin-creator Tạo hoặc cập nhật Personal Plugin "Lecture Slide Architect" (Skills-only, không MCP) giữ nguyên SKILL.md và 5 file references/ trong ZIP.`
   *(Custom GPT cũ: bấm `My GPTs → Migrate to plugin` trước 11/12/2026. Người dùng bản cũ nhớ **re-upload ZIP mới** để có v6.2.1.)*

### 1B. Luồng phối hợp Đa Plugin (External Slide Designer Handoff — KHUYÊN DÙNG)
Khi muốn kết hợp **Teaching Moves + độ phủ 100%** của `@Lecture Slide Architect` với **mỹ thuật dàn trang** của plugin thiết kế ngoài (`$slide-design-pro`, `ppt-master`, ChatGPT Slides):
```text
[$lecture-slide-architect] Soạn bài giảng 1 buổi 45 phút (10–15 slide) từ giáo trình đính kèm — chạy FULL STAGE từng bước (Stage 1 → dừng → Stage 2A → dừng → Stage 2B → dừng), sau đó xuất Design-Ready Deck Brief để bàn giao cho [$slide-design-pro] dựng slides.
```
- **Phân vai:** `@Lecture Slide Architect` khóa Stage 1 (Coverage + Auto-Sizing) → Stage 2A (`Pending KU = 0` + cột `Layout Archetype`) → Stage 2B (Teaching Moves: CĐR Bloom-VN, hook 5′ đầu, ví dụ mẫu, checkpoint phút 18–28; bullets `2–4` hình / `3–5` chữ; callouts `>= 25%`; lời giảng trực tiếp ≈60–80 từ/phút; `visual.svg`/blueprints; 0 meta-talk). Sau khi duyệt Stage 2B (`<= 15` slides/Brief): cùng chat có plugin thiết kế → gọi ngay; khác chat → xuất Brief và dừng.

---

## 2. Cách 2: ChatGPT Projects hoặc Đính kèm `build_pptx_mini.py` *(Code Interpreter — hỗ trợ cả Free)*

Muốn ChatGPT Code Interpreter kiểm định `--lint-only --strict` (22 cổng) và dựng thẳng **`deck.pptx` + `slides.html`** từ `Universal.json`:
1. Mở [chatgpt.com](https://chatgpt.com) → **Projects → New Project** (`Lecture Slide Architect v6.2.1`).
2. **Project Instructions:** Dán nguyên văn `SKILL.md` (`<= 7.500` ký tự) từ `RELEASES_FOR_LECTURERS/ChatGPT-Project-Files/` → **Save**.
3. **Project Files (đủ 5 file — vừa khít trần bản Free, tự chứa không cần `04b`):** Upload `01-stage1-analysis-and-sizing.md`, `02-stage2-pedagogy-and-outline.md`, `03-stage3-design-and-visual-prompts.md`, `04a-stage4a-json-pptx.md`, **`build_pptx_mini.py`** *(nằm trên disk tại `/mnt/data/build_pptx_mini.py`; `04a` đã chứa đủ Honest Runtime, hợp đồng `python-pptx`, `--lint-only`, QA trung thực và Design-Ready Brief)*.
4. Chạy Stage 1 → 2A → 2B (hoặc Fast Track 45p), xuất hình kỹ thuật (nếu cần) bằng `visual.svg` hoặc PNG matplotlib lưu tại `/mnt/data/figures/` trỏ qua `visual.imageFile`, rồi yêu cầu:
   > `Xuất Stage 4A Universal JSON vào /mnt/data/deck.json, chạy python3 /mnt/data/build_pptx_mini.py /mnt/data/deck.json --lint-only --strict (sửa nếu lỗi rồi dán nguyên văn output lint), sau đó chạy tạo deck.pptx và slides.html.`
   - **Tránh đứt JSON giữa chừng khi nhúng nhiều `visual.svg`:** Cho Code Interpreter **ghi thẳng `/mnt/data/deck.json` trên disk** thay vì in toàn bộ JSON ~50–60 KB ra khung chat (trên Web chat không chạy Code Interpreter thì chia lô `3–5` slides/lượt); nếu mở `.pptx` bằng LibreOffice Impress hoặc trình nhập Google Slides cũ khi thiếu `cairosvg`, ưu tiên xuất PNG qua `matplotlib` (`visual.imageFile`).

ChatGPT trả **3 link tải chuẩn** từ đúng 1 nguồn `deck.json`: **`deck.json`** (Universal JSON chuẩn `slides[].layout` + `visual.svg`/`imageFile`), **`deck.pptx`** (16:9 native `add_table`, hình kỹ thuật, speaker notes + `notesElaboration`), và **`slides.html`** (offline 0-CDN khóa SHA-256 CSP `default-src 'none'`; phím `←`/`→`, `N`, `F`, `B`, `R`). *(Nếu chưa upload `build_pptx_mini.py`, yêu cầu dựng `deck.pptx` theo hợp đồng `04a` §6.3 — không viết tay HTML deck.)*

> [!IMPORTANT]
> **Tải file ngay lập tức:** Sandbox Code Interpreter xóa tệp trong `/mnt/data/` sau *idle timeout*. Hãy bấm tải đủ `deck.pptx`, `slides.html`, `deck.json` ngay khi link xuất hiện!

---

## 3. Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Plugin báo không thấy `build_pptx_mini.py` trên disk** | Bình thường với Skills-only Plugin! Chọn **(a)** upload `build_pptx_mini.py` (từ `ChatGPT-Project-Files/` hoặc trong ZIP plugin) vào chat/Project, **(b)** để ChatGPT dựng `deck.pptx` ngay theo **hợp đồng v6.2.1 (`04a` §6.3)**, hoặc **(c)** xuất **Design-Ready Deck Brief** sang `$slide-design-pro`. |
| **ChatGPT báo "20/20 PASS" nhưng không chạy linter** | Yêu cầu chạy `build_pptx_mini.py --lint-only --strict` và dán nguyên văn output — nếu chưa chạy linter thật, chỉ chấp nhận bảng **"Tự kiểm (chưa chạy linter chính thức)"**. |
| **Muốn kiểm đủ từng stage / sửa lỗi giữa chừng** | Ghi **`full stage`** để dừng cuối mỗi stage; dùng **`RESUME FROM SLIDE X`**, **`FIX COVERAGE GAP`**, hoặc **`CONSISTENCY CHECK`**. |
| **Dùng ChatGPT Desktop / Codex CLI** | Cài qua `.agents/plugins/marketplace.json` — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md). |

**Tham khảo thêm:** `SKILL.md` & `plugin.json` (trong ZIP/Drive) · [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [03: `.edu.vn` v4.5.1 & Coding Agents](03-GEMINI-EDU-AND-POWER-USERS.md) · thư mục Drive [`RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO)

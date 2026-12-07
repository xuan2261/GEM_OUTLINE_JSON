# Hướng dẫn 01: Gemini App Skills (`@gmail.com`, v6.3.0)

> Dành cho giảng viên dùng **Google cá nhân (`@gmail.com`, 18+)** — thiết lập **0-code trong < 2 phút**, hỗ trợ **Full Stage / Fast Track 45p**, **Teaching Moves**, **5 Luật Anti-Slop (22 cổng)** và **2 lối xuất slide không cần cài CLI** (tích hợp **`xuan2261/interactive-slides`** cho slide HTML5 Reveal.js 5.2 + KaTeX + widget tương tác).

> [!WARNING]
> **Mốc chuyển đổi bắt buộc:** Gemini Personal Gems (18+) đã chỉ đọc từ **17/11/2026** và bị **xóa vĩnh viễn ngày 16–17/12/2026**. Hãy chuyển sang **Gemini App Skills** dưới đây.
> *(Tài khoản trường **`.edu.vn`**: Gems vẫn chạy đến ít nhất **01/06/2027** — xem [Hướng dẫn 03](03-GEMINI-EDU-AND-POWER-USERS.md) bản **v4.5.1**.)*

---

## 1. Cài đặt (hoặc nâng cấp) trong 4 bước (< 2 phút)

1. **Tải đúng gói Skill mới nhất (không giải nén):**
   - Tải **`lecture-slide-architect-v6.3.0.zip`** (`SKILL.md` ở gốc ZIP) từ thư mục công khai [Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO).
   - *(Khuyên cài kèm skill [**`xuan2261/interactive-slides`**](https://github.com/xuan2261/interactive-slides) nếu bạn muốn tạo slide HTML5 Reveal.js + KaTeX + widget tương tác; không dùng `chatgpt-plugin-lecture-slide-architect-*.zip` cho Gemini. Nếu bạn đang dùng v6.0–v6.2 cũ, hãy **upload lại ZIP mới**.)*
2. **Upload vào Gemini App Skills (trên trình duyệt máy tính):**
   - Mở [gemini.google.com](https://gemini.google.com) → **Customize → Skills → Create → Upload** (hoặc mở skill hiện có để cập nhật ZIP mới) → chọn `lecture-slide-architect-v6.3.0.zip` → Lưu.
3. **Đính kèm giáo trình:** Gắn PDF/DOCX/MD qua **Google Drive** hoặc **Gemini Notebook** (live link).
4. **Gọi Skill:** Gõ **`/lecture-slide-architect`** (hoặc **`@lecture-slide-architect`**) kèm prompt bên dưới.

---

## 2. Soạn bài giảng 45 phút (Full Stage khuyên dùng hoặc Fast Track 2 bước)

**Bước 1 — Chốt khung, Teaching Moves & độ phủ (`Pending KU = 0`):** Copy-paste prompt sau:

```text
/lecture-slide-architect
RUN STAGE 1 (Full Stage — 1 buổi × 45 phút, 10–15 slide, Buổi 2+ có 2 slide Essay→MCQ).
Xuất đủ 5 phần Stage 1 (Content Map, KU List, Glossary Draft, Coverage Matrix, FinalN) và DỪNG chờ duyệt trước khi sang Stage 2A / 2B.
```
*(Ở Stage 2A/2B, Skill áp dụng **Teaching Moves** — CĐR Bloom-VN có ≥1 bậc Vận dụng+, hook xung đột 5′ đầu, ví dụ mẫu từng bước, checkpoint phút 18–28, lời giảng trực tiếp ≈60–80 từ/phút — và chọn cột `Layout Archetype` cho `slides[].layout`. Nếu cần nhanh gọn cho 1 buổi ≤ 15 slide, dùng `RUN STAGE 1 + STAGE 2A (Fast Track 45p)`.)*

**Bước 2 — Sau khi chốt Stage 2B (hoặc 2A), chọn 1 trong 2 lối ra KHÔNG cần cài CLI:**

### Lối A — 2 bước: Skill → Gemini Canvas *(miễn phí 1-click ra Google Slides / PDF / `.pptx`)*
1. Gửi trong **chính chat đang chạy Skill**:
   `Xuất bảng Tự kiểm (chưa chạy linter chính thức) + Design-Ready Deck Brief trọn buổi (<=15 slide/Brief, xoay vòng >=4 trong 6 layout archetypes, 2–4 bullets trên slide hình ảnh / 3–5 trên slide khái niệm, đủ Callout boxes, hình kỹ thuật SVG/đặc tả chi tiết, speakerNotes lời nói trực tiếp ≈60–80 từ/phút, 0 meta-talk).`
2. Copy khối **Design-Ready Deck Brief**, mở **1 cuộc trò chuyện Gemini mới**, **bật chế độ Canvas**, dán vào và chạy → bấm **Export to Google Slides** (hoặc tải **PDF / `.pptx`** miễn phí).

### Lối B — Slide HTML5 Ngoại Tuyến (`interactive-slides` Ưu Tiên + Fallback Zero-CDN)
- **Cách B1 (Khuyên dùng — Kết hợp [`xuan2261/interactive-slides`](https://github.com/xuan2261/interactive-slides) để có Reveal.js 5.2, KaTeX, bảng viết phấn & widget tương tác):**
  1. Gửi trong chat Skill: `Xuất khối 4 marker interactive-slides (@@META@@, @@TITLE@@, @@THEME_OVERRIDE@@ dùng var(--...), @@SLIDES@@ với 0 #hex nội tuyến, tách mỗi quiz <= 1 widget/slide, <aside class="notes">) từ bài giảng vừa chốt.`
  2. Gọi **`/interactive-slides`** (nếu đã cài skill trong Gemini) hoặc dán khối 4 marker vào **`merge.html`** (trong gói `interactive-slides`) để tải ngay 1 tệp `.html` ngoại tuyến đầy đủ widget!
- **Cách B2 (Fallback — 1 bước Zero-CDN HTML nếu KHÔNG cài `interactive-slides`):**
  - Gửi: `Xuất 1 file HTML trình chiếu 16:9 offline 0-CDN trọn buổi (inline CSS/JS với CSP 'unsafe-inline' + default-src 'none' hoặc điều hướng thuần CSS, xoay vòng >=4 layout archetypes, 3 màu nhấn ngữ nghĩa, hình kỹ thuật SVG tự vẽ + bảng tiếng Việt, phím N/F/B/R).`
  - Lưu mã thành `buoi1.html` → mở trực tiếp bằng trình duyệt không cần mạng (`←`/`→` chuyển slide, **`N`** ghi chú, **`F`** toàn màn hình, **`B`** blackout, **`R`** hiện đáp án, `Ctrl+P` in PDF).

---

> [!CAUTION]
> **CẢNH BÁO QUAN TRỌNG TRÊN GEMINI WEB:**
> - **KHÔNG bật Canvas hoặc Deep Research TRONG CÙNG LƯỢT chạy Skill:** Gemini chưa hỗ trợ chạy chung; hãy chạy Skill xong trước rồi mới dán sang **chat Canvas mới** (Lối A).
> - **KHÔNG dùng Workspace Slides/Docs Skills:** Hiện chỉ hỗ trợ tiếng Anh (*English-only*) và không đồng bộ với Gemini App Skills.
> - **QA trung thực:** Trên Gemini Web không có shell chạy linter, bảng kiểm phải ghi rõ **"Tự kiểm (chưa chạy linter chính thức)"** — không tự gắn huy hiệu PASS giả.

---

## 3. Cập nhật & Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Output bị cắt giữa chừng** | Gõ **`RESUME FROM SLIDE X`** để xuất nối tiếp mạch lạc từ Slide X. |
| **Cần cập nhật skill lên bản mới** | Tải file `.zip` mới nhất từ Google Drive `RELEASES_FOR_LECTURERS/` và **upload lại trên trình duyệt máy tính** tại `Customize → Skills`. |
| **Stage 2A báo `Pending KU > 0`** | Gõ **`FIX COVERAGE GAP`** trước khi xuất slide. |
| **Slide tràn chữ hoặc hình kỹ thuật vẽ sai** | Gõ **`REGENERATE SLIDE X`** hoặc **`EXPAND VISUAL SPEC for Slide X`** (yêu cầu vẽ `visual.svg` hoặc PNG rõ nét). |
| **Soát lại đủ 22 cổng kiểm định v6.3.0** | Gõ **`CONSISTENCY CHECK`** (Coverage, Teaching Moves, `slides[].layout`, `visual.svg`/`imageFile`, Essay→MCQ, `visualSpec`, Anti-CopyPaste, Zero Meta-Talk trong slide & `speakerNotes`, Callouts/Captions, nhịp notes). |

**Tham khảo thêm:** `SKILL.md` (trong gói ZIP) · [02: ChatGPT Plugins & Projects](02-CHATGPT-PROJECTS-AND-PLUGINS.md) · [03: `.edu.vn` v4.5.1 & Coding Agents](03-GEMINI-EDU-AND-POWER-USERS.md) · thư mục Drive [`RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO)

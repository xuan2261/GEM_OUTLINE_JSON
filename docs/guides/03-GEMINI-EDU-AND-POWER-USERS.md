# Hướng dẫn 03: Gemini Education (`.edu.vn` v4.5.1) & Power Users / Coding Agents (v6.2.1)

> Chọn đúng phần của bạn: **Phần A** cho giảng viên dùng email trường **`.edu.vn`**; **Phần B** cho Power Users & Coding Agents chạy tự động **End-to-End** với CLI `json2slides` v6.2.1 (22 cổng kiểm định + Teaching Moves + 5 Luật Anti-Slop).

---

## Phần A: Giảng viên dùng tài khoản trường (`.edu.vn` — Workspace Education, v4.5.1)

> [!NOTE]
> **Ổn định đến ≥ 01/06/2027:** Trên Google Workspace for Education (`.edu.vn`), **Gemini Gems vẫn hoạt động đến ít nhất 01/06/2027** (chưa mở Gemini App Skills). Tiếp tục dùng nhánh tương thích **`v4.5.1`** (chuẩn 45 phút, `visualSpec` bắt buộc cho 9 structured kinds & slim JSON `defaultStyle`).

**Thiết lập nhanh (< 2 phút) từ thư mục công khai Drive:**
1. Mở thư mục công khai [Google Drive `GEM_OUTLINE_JSON/RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO) → vào thư mục con **`GEM_EDU_KNOWLEDGE/`** (hoặc thư mục `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/` nếu dùng từ Git repo; gồm 5 file: `README.md`, `01_MASTER_SPEC.md`, `02_PROMPTS.md`, `03_BANANA_MAPPING.md`, `04_SLIDE_DESIGN_AND_GEM_KB.md`).
2. Mở [gemini.google.com](https://gemini.google.com) bằng email **`.edu.vn`** → **Explore Gems → New Gem**.
3. Dán khối **Instructions rút gọn** lấy từ file `README.md` trong `GEM_EDU_KNOWLEDGE/`.
4. Upload đúng **4 file Knowledge** theo thứ tự từ `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/`:
   `01_MASTER_SPEC.md` → `02_PROMPTS.md` → `04_SLIDE_DESIGN_AND_GEM_KB.md` → `03_BANANA_MAPPING.md`.
5. Lưu Gem, đính kèm giáo trình và chạy `RUN STAGE 1` (Full Stage hoặc Fast Track 45p).
6. **Mẹo 2 bước Gem → Gemini Canvas (xuất slide miễn phí 0-CLI):** Không bật Canvas cùng lượt chạy Gem. Sau khi Gem chốt `Pending KU = 0` và xuất dàn ý Markdown chuẩn, **copy sang 1 chat Gemini mới bật chế độ Canvas** → bấm **Export to Google Slides** (hoặc tải PDF / `.pptx`). Khi trường mở App Skills, chuyển mượt sang [Hướng dẫn 01](01-GEMINI-APP-SKILLS.md).

---

## Phần B: Power Users & Coding Agents (v6.2.1 — End-to-End `.pptx` + `.html` + `ppt-master`)

Repo phát hành **Portable Skills-Only Plugin** chuẩn mở (`plugin.json`, `.agents/plugins/marketplace.json`, `.claude-plugin/plugin.json`) cùng CI tự động (`.github/workflows/ci.yml`) — *MCP server hoãn sang 2027, shell agent gọi thẳng linter và CLI*.

### Bước 1: Cài Skill / Plugin từ `xuan2261/GEM_OUTLINE_JSON`

| Coding Agent | Cách cài đặt |
|--------------|--------------|
| **Codex CLI / ChatGPT Desktop** | `codex plugin marketplace add xuan2261/GEM_OUTLINE_JSON` |
| **Claude Code** | Cài plugin từ repo `https://github.com/xuan2261/GEM_OUTLINE_JSON` (đọc `.claude-plugin/plugin.json`) |
| **Gemini CLI** | `gemini skills install https://github.com/xuan2261/GEM_OUTLINE_JSON` (hoặc cài từ `skills/lecture-slide-architect/`) |
| **Antigravity / Cursor** | `git clone https://github.com/xuan2261/GEM_OUTLINE_JSON` và mở workspace chứa `skills/lecture-slide-architect/SKILL.md` |

### Bước 2: Build CLI `json2slides` (Node ≥ 22.12)

```bash
npm ci && npm run build
```

### Bước 3: Prompt mẫu & Chuỗi lệnh tự động v6.2.1

```text
Dùng skill lecture-slide-architect soạn bài giảng 1 buổi × 45 phút (Full Stage, 10–15 slide, Pending KU = 0, đủ Teaching Moves và 5 Luật Anti-Slop) từ ./giao_trinh.pdf.
Xuất Stage 4A JSON (root defaultStyle, slides[].layout, visual.svg/imageFile cho hình kỹ thuật), chạy lint 22 cổng --strict và xuất song sinh .pptx + .html offline.
```

Chuỗi lệnh chuẩn cho Coding Agent (sau `npm run build` có thể dùng `npx json2slides` hoặc `node dist/cli.js`):

```bash
# 1. Kiểm định 22 cổng chất lượng (13 cổng cấu trúc + 3 Anti-Slop + 6 cổng v6.2.1; mặc định --session-minutes 45)
node scripts/lint-gem-output.mjs deck.json --session-minutes 45 --strict --json
# (Hoặc không cần Node: python3 skills/lecture-slide-architect/scripts/build_pptx_mini.py deck.json --lint-only --strict)

# 2. Gộp nhiều batch Stage 4A (nếu học phần > 15 slide) & kiểm tra schema
node dist/cli.js merge batch1.json batch2.json -o deck.json --name "Chương 1" --strict
node dist/cli.js validate deck.json --strict -v

# 3. Xuất song sinh .pptx (ưu tiên visual.svg -> imageFile -> visualSpec; tôn trọng slides[].layout) + .html offline 0-CDN (SHA-256 CSP)
npx json2slides convert deck.json --format both --strict -o output
# (Tuỳ chọn riêng lẻ: --format pptx | --format html | --theme education | --skip-visuals)

# 4. Chuyển giao lỏng sang hệ sinh thái hugohe3/ppt-master (không cần cài/gộp vào repo)
npx json2slides export deck.json --target ppt-master -o ppt-master-outline.md
```

> **Đóng gói phát hành v6.2.1:** Chạy `npm run pack:skill` → tạo đồng thời `dist/releases/lecture-slide-architect-v6.2.1.zip` (Gemini App Skills, không kèm script Python), `dist/releases/chatgpt-plugin-lecture-slide-architect-v6.2.1.zip` (ChatGPT Web Plugin, gồm `plugin.json` + `assets/` + `skills/`), và thư mục tự chứa **`dist/releases/ChatGPT-Project-Files/`** (đúng 6 tệp khớp byte với nguồn: `SKILL.md`, `01..04a`, `build_pptx_mini.py`).

---

## Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **`.edu.vn` không thấy `Customize → Skills`** | Bình thường — Workspace Education dùng Gem **v4.5.1** từ Drive `RELEASES_FOR_LECTURERS/GEM_EDU_KNOWLEDGE/` đến 06/2027 (kết hợp mẹo 2 bước → Canvas). |
| **Không tìm thấy `dist/cli.js` / `json2slides`** | Chạy `npm ci && npm run build` tại gốc repo (kiểm tra `node -v` ≥ 22.12). |
| **`lint-gem-output.mjs --strict` / `--lint-only` thoát mã 1** | Xem lỗi chi tiết với `--json` (22 cổng: `layout`, `visual.svg`/`imageFile`, cảnh báo hình kỹ thuật, meta-talk trên slide & `speakerNotes`, nhịp notes `<40` từ/phút, Teaching Moves, callouts/captions, cap >18/45p). |
| **Thiếu `mmdc` hoặc Puppeteer khi render hình** | `json2slides` tự render `visual.svg`/`imageFile` trước, hoặc dựng **pure-TS vector SVG** + bảng native `addTable` (hoặc `--skip-visuals`). |

**Tham khảo thêm:** `SKILL.md` · `evals/README.md` · [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [02: ChatGPT Plugins & Projects](02-CHATGPT-PROJECTS-AND-PLUGINS.md) · `README.md` · Drive [`RELEASES_FOR_LECTURERS/`](https://drive.google.com/drive/folders/10aYFoqF3qHQmeXa4JX196ncnNH54nfXO)

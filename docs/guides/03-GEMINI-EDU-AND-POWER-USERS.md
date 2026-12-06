# Hướng dẫn 03: Gemini Education (`.edu.vn` v4.5.1) & Power Users / Coding Agents (v6.1.1)

> Chọn đúng phần của bạn: **Phần A** cho giảng viên dùng email trường **`.edu.vn`**; **Phần B** cho Power Users & Coding Agents chạy tự động **End-to-End** với CLI `json2slides` v6.1.1 (16 automated checks + 5 Luật Anti-Slop).

---

## Phần A: Giảng viên dùng tài khoản trường (`.edu.vn` — Workspace Education, v4.5.1)

> [!NOTE]
> **Ổn định đến ≥ 01/06/2027:** Trên Google Workspace for Education (`.edu.vn`), **Gemini Gems vẫn hoạt động đến ít nhất 01/06/2027** (chưa mở Gemini App Skills). Tiếp tục dùng nhánh tương thích **`v4.5.1`** (chuẩn 45 phút, `visualSpec` bắt buộc cho 9 structured kinds & slim JSON `defaultStyle`).

**Thiết lập nhanh (< 2 phút):**
1. Mở [gemini.google.com](https://gemini.google.com) bằng email **`.edu.vn`** → **Explore Gems → New Gem**.
2. Dán khối **Instructions rút gọn** từ [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md).
3. Upload đúng **4 file Knowledge** theo thứ tự từ [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md):
   `01_MASTER_SPEC.md` → `02_PROMPTS.md` → `04_SLIDE_DESIGN_AND_GEM_KB.md` → `03_BANANA_MAPPING.md`.
4. Lưu Gem, đính kèm giáo trình và chạy `RUN STAGE 1` (Full Stage hoặc Fast Track 45p).
5. **Mẹo 2 bước Gem → Gemini Canvas (xuất slide miễn phí 0-CLI):** Không bật Canvas cùng lượt chạy Gem. Sau khi Gem chốt `Pending KU = 0` và xuất dàn ý Markdown chuẩn, **copy sang 1 chat Gemini mới bật chế độ Canvas** → bấm **Export to Google Slides** (hoặc tải PDF / `.pptx`). Khi trường mở App Skills, chuyển mượt sang [Hướng dẫn 01](01-GEMINI-APP-SKILLS.md).

---

## Phần B: Power Users & Coding Agents (v6.1.1 — End-to-End `.pptx` + `.html` + `ppt-master`)

Repo phát hành **Portable Skills-Only Plugin** chuẩn mở ([`plugin.json`](../../plugin.json), [`.agents/plugins/marketplace.json`](../../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../../.claude-plugin/plugin.json)) cùng CI tự động ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)) — *MCP server hoãn sang 2027, shell agent gọi thẳng linter và CLI*.

### Bước 1: Cài Skill / Plugin từ `xuan2261/GEM_OUTLINE_JSON`

| Coding Agent | Cách cài đặt |
|--------------|--------------|
| **Codex CLI / ChatGPT Desktop** | `codex plugin marketplace add xuan2261/GEM_OUTLINE_JSON` |
| **Claude Code** | Cài plugin từ repo `https://github.com/xuan2261/GEM_OUTLINE_JSON` (đọc [`.claude-plugin/plugin.json`](../../.claude-plugin/plugin.json)) |
| **Gemini CLI** | `gemini skills install https://github.com/xuan2261/GEM_OUTLINE_JSON` (hoặc cài từ `skills/lecture-slide-architect/`) |
| **Antigravity / Cursor** | `git clone https://github.com/xuan2261/GEM_OUTLINE_JSON` và mở workspace chứa [`skills/lecture-slide-architect/`](../../skills/lecture-slide-architect/SKILL.md) |

### Bước 2: Build CLI `json2slides` (Node ≥ 22.12)

```bash
npm ci && npm run build
```

### Bước 3: Prompt mẫu & Chuỗi lệnh tự động v6.1.1

```text
Dùng skill lecture-slide-architect soạn bài giảng 1 buổi × 45 phút (Full Stage, 10–15 slide, Pending KU = 0, đạt đủ 5 Luật Anti-Slop) từ ./giao_trinh.pdf.
Xuất Stage 4A JSON v6.1.1 (root defaultStyle: typographyPt & layout.ratio), chạy lint 16 cổng --strict và xuất song sinh .pptx + .html offline.
```

Chuỗi lệnh chuẩn cho Coding Agent (sau `npm run build` có thể dùng `npx json2slides` hoặc `node dist/cli.js`):

```bash
# 1. Kiểm định 16 automated checks (13 cổng cấu trúc + 3 cổng Anti-Slop v6.1.1; mặc định --session-minutes 45)
node scripts/lint-gem-output.mjs deck.json --session-minutes 45 --strict --json

# 2. Gộp nhiều batch Stage 4A (nếu học phần > 15 slide) & kiểm tra schema
node dist/cli.js merge batch1.json batch2.json -o deck.json --name "Chương 1" --strict
node dist/cli.js validate deck.json --strict -v

# 3. Xuất song sinh .pptx (bảng native + rasterized visual + xoay vòng >=4 bố cục) + .html offline 0-CDN (SHA-256 CSP)
npx json2slides convert deck.json --format both --strict -o output
# (Tuỳ chọn riêng lẻ: --format pptx | --format html | --theme education | --skip-visuals)

# 4. Chuyển giao lỏng sang hệ sinh thái hugohe3/ppt-master (không cần cài/gộp vào repo)
npx json2slides export deck.json --target ppt-master -o ppt-master-outline.md
```

> **Đóng gói 2 ZIP phát hành v6.1.1:** Chạy `npm run pack:skill` → tạo đồng thời `dist/releases/lecture-slide-architect-v6.1.1.zip` (Gemini App Skills, không kèm script Python) và `dist/releases/chatgpt-plugin-lecture-slide-architect-v6.1.1.zip` (ChatGPT Web Plugin, gồm `plugin.json` + `assets/` + `skills/`). *(Lưu ý: trên ChatGPT Web Skills-only Plugin, `build_pptx_mini.py` không tự mount vào `/mnt/data/` — xem [Hướng dẫn 02](02-CHATGPT-PROJECTS-AND-PLUGINS.md).)*

---

## Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **`.edu.vn` không thấy `Customize → Skills`** | Bình thường — Workspace Education dùng Gem **v4.5.1** ở Phần A đến 06/2027 (kết hợp mẹo 2 bước → Canvas). |
| **Không tìm thấy `dist/cli.js` / `json2slides`** | Chạy `npm ci && npm run build` tại gốc repo (kiểm tra `node -v` ≥ 22.12). |
| **`lint-gem-output.mjs --strict` thoát mã 1** | Xem lỗi chi tiết với `--json` (16 cổng: cap >18/45p, thiếu `visualSpec`, MCQ trước Essay, copy-paste `renderDescription`, AI meta-talk trên slide, thiếu `definitionBox`/`rememberBox`/`caption`). |
| **Thiếu `mmdc` hoặc Puppeteer khi render hình** | `json2slides` tự dựng **pure-TS vector SVG** (rasterize chuẩn cho PPTX) + bảng native `addTable` (hoặc dùng `--skip-visuals`). |

**Liên kết nhanh:** [`SKILL.md`](../../skills/lecture-slide-architect/SKILL.md) · [`evals/README.md`](../../evals/README.md) · [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [02: ChatGPT Plugins & Projects](02-CHATGPT-PROJECTS-AND-PLUGINS.md) · [`README.md`](../../README.md)

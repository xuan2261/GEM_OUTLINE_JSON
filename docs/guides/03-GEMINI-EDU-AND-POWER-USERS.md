# Hướng dẫn 03: Gemini Education (`.edu.vn`) & Power Users / Coding Agents

> Chọn đúng phần của bạn: **Phần A** cho giảng viên dùng email trường **`.edu.vn`**; **Phần B** cho lập trình viên / Power Users chạy tự động **End-to-End** bằng Coding Agents.

---

## Phần A: Giảng viên dùng tài khoản trường (`.edu.vn` — Workspace Education)

> [!NOTE]
> **Giữ ổn định, chưa cần chuyển đổi:** Trên Google Workspace for Education (`.edu.vn`), **Gemini Gems vẫn hoạt động đến ít nhất 01/06/2027** và hệ thống **chưa mở Gemini App Skills** cho khối Education. Hãy tiếp tục dùng gói chuẩn **v4.4.1** (chuẩn 1 buổi = 1 tiết = 45 phút) cho đến khi Google bật Skills cho `.edu.vn`.

**Thiết lập nhanh (< 2 phút):**
1. Mở [gemini.google.com](https://gemini.google.com) bằng tài khoản **`.edu.vn`** → **Explore Gems → New Gem**.
2. Dán khối **Instructions rút gọn** (~1,800 ký tự) từ [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md).
3. Upload đúng **4 file Knowledge** theo thứ tự từ [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/`](../../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md):
   `01_MASTER_SPEC.md` → `02_PROMPTS.md` → `04_SLIDE_DESIGN_AND_GEM_KB.md` → `03_BANANA_MAPPING.md`.
4. Lưu Gem, đính kèm giáo trình và gõ `RUN STAGE 1`. Khi trường kích hoạt Gemini App Skills, chuyển sang [Hướng dẫn 01](01-GEMINI-APP-SKILLS.md) (v5.1.1 giữ nguyên chuẩn học thuật 45 phút & JSON schema v4.4.1).

---

## Phần B: Power Users & Coding Agents (End-to-End → `.pptx`)

Repo hỗ trợ **Portable Skills-Only Plugin** chuẩn mở cho nhiều agent (xem [`plugin.json`](../../plugin.json) — OpenAI category `"Education & Research"`, `shortDescription` ≤ 30 chars, [`.agents/plugins/marketplace.json`](../../.agents/plugins/marketplace.json), [`.claude-plugin/plugin.json`](../../.claude-plugin/plugin.json)). *MCP server chủ đích hoãn sang năm 2027 — các shell agent gọi trực tiếp linter và CLI.*

### Bước 1: Cài Skill / Plugin từ `xuan2261/GEM_OUTLINE_JSON`

| Coding Agent | Cách cài đặt |
|--------------|--------------|
| **Codex CLI / ChatGPT Desktop** | `codex plugin marketplace add xuan2261/GEM_OUTLINE_JSON` |
| **Claude Code** | Cài plugin từ repo `https://github.com/xuan2261/GEM_OUTLINE_JSON` (đọc [`.claude-plugin/plugin.json`](../../.claude-plugin/plugin.json)) |
| **Gemini CLI** | `gemini skills install https://github.com/xuan2261/GEM_OUTLINE_JSON` (hoặc cài từ `skills/lecture-slide-architect/`) |
| **Antigravity / Cursor** | `git clone https://github.com/xuan2261/GEM_OUTLINE_JSON` và mở workspace chứa [`skills/lecture-slide-architect/`](../../skills/lecture-slide-architect/SKILL.md) |

### Bước 2: Build CLI `json2slides` (yêu cầu Node ≥ 22.12)

```bash
npm ci && npm run build
```

### Bước 3: Prompt đầu tiên & chuỗi lệnh tự động

```text
Dùng skill lecture-slide-architect thiết kế bài giảng 2 buổi × 45 phút (1 tiết/buổi) từ ./giao_trinh.pdf.
Chạy lần lượt Stage 1 → 2A (Pending KU = 0) → 2B → 4A (JSON), rồi lint 12 cổng và xuất file .pptx theme education.
```

Agent có shell sẽ tự động kiểm định và render `.pptx` end-to-end bằng chuỗi lệnh chuẩn:

```bash
# 1. Kiểm định 12 quality gates cho từng lô Stage 4A JSON (mặc định --session-minutes 45; truyền 90 cho buổi ghép 2 tiết)
node scripts/lint-gem-output.mjs batch1.json --session-minutes 45 --strict --json

# 2. Gộp các lô JSON thành deck hoàn chỉnh
node dist/cli.js merge batch1.json batch2.json -o deck.json --name "Chương 1" --strict

# 3. Validate schema + cổng chất lượng học thuật
node dist/cli.js validate deck.json --strict -v

# 4. Xuất PowerPoint (.pptx)
node dist/cli.js convert deck.json -o output.pptx --theme education --strict -v
```

> **Đóng gói lại 2 ZIP v5.1.1 cho giảng viên:** Chạy `npm run pack:skill` → xuất đồng thời `dist/releases/lecture-slide-architect-v5.1.1.zip` (Gemini App Skills, `SKILL.md` ở gốc) và `dist/releases/chatgpt-plugin-lecture-slide-architect-v5.1.1.zip` (ChatGPT Web Plugin, `plugin.json` + `assets/` + `skills/` ở gốc).

---

## Xử lý lỗi nhanh

| Tình huống | Cách xử lý |
|------------|------------|
| **Tài khoản `.edu.vn` không thấy `Customize → Skills`** | Bình thường — Workspace Education chưa có Skills; dùng gói **v4.4.1** ở Phần A đến 06/2027. |
| **Lỗi không tìm thấy `dist/cli.js`** | Chạy `npm ci && npm run build` tại thư mục gốc repo (kiểm tra `node -v` ≥ 22.12). |
| **`lint-gem-output.mjs --strict` thoát mã lỗi 1** | Đọc chi tiết 12 cổng từ `--json` (hay gặp: vượt hard cap 18 slides/45p, MCQ trước Essay, thiếu `altText`/`sources`, `marginPx ≠ 30`) rồi sửa và chạy lại. |
| **Máy thiếu `mmdc` hoặc Schemdraw khi render hình** | Thêm cờ `--skip-visuals` vào lệnh `convert` để xuất nhanh `.pptx` khung chuẩn. |

---

## Liên kết nhanh

- **Skill chuẩn v5.1.1:** [`skills/lecture-slide-architect/SKILL.md`](../../skills/lecture-slide-architect/SKILL.md)
- **Bộ kiểm thử Golden Eval Set:** [`evals/README.md`](../../evals/README.md)
- **Hướng dẫn khác:** [01: Gemini App Skills](01-GEMINI-APP-SKILLS.md) · [02: ChatGPT Plugins & Projects](02-CHATGPT-PROJECTS-AND-PLUGINS.md) · [`README.md`](../../README.md)

> [!WARNING]
> **Tài liệu Legacy (v4.0):** Nội dung bên dưới tham chiếu cấu trúc cũ (`CURRENT_v4_0/` / `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và chỉ giữ để tham khảo lịch sử. Xem SSOT hiện hành (v4.3.0) tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md), [`README.md`](../README.md) và [`docs/README.md`](README.md).

# HƯỚNG DẪN SỬ DỤNG GEM SLIDE SYSTEM - CHI TIẾT HOÀN CHỈNH

> **Phiên bản:** v4.0 | **Cập nhật:** 2026-01-10

Hệ thống tạo slide trình chiếu tự động cho giảng viên đại học sử dụng Gemini AI.

---

## MỤC LỤC

1. [Tổng quan hệ thống](#1-tổng-quan-hệ-thống)
2. [Tạo Gemini Gem](#2-tạo-gemini-gem)
3. [Cài đặt CLI Tools](#3-cài-đặt-cli-tools)
4. [Workflow chi tiết](#4-workflow-chi-tiết)
5. [CLI Commands Reference](#5-cli-commands-reference)
6. [Cấu trúc JSON](#6-cấu-trúc-json)
7. [Troubleshooting](#7-troubleshooting)
8. [Tips & Best Practices](#8-tips--best-practices)

---

## 1. TỔNG QUAN HỆ THỐNG

### 1.1 Hệ thống làm gì?

```
Tài liệu PDF/DOCX
       ↓
   [STAGE 1] → Content Map + Knowledge Units
       ↓
   [STAGE 2] → Outline đầy đủ (Pending=0)
       ↓
   [STAGE 3A] → Universal JSON
       ↓
   gem-pipeline → PPTX + Banana JSON
       ↓
   PowerPoint / Google Slides
```

### 1.2 Hai phiên bản

| Phiên bản | Thư mục | Khi nào dùng |
|-----------|---------|--------------|
| **v4.0 (CLI Tools)** | `CURRENT_v4_0/` | Khuyến nghị - có validate, convert tự động |
| **v3.6.2 (Manual)** | `CURRENT_v3_6_2/` | Đơn giản - copy-paste thủ công |

### 1.3 Cấu trúc thư mục

```
GEM_PRESENTATION_PACKAGE_UNIFIED/
├── CURRENT_v4_0/           # Spec v4.0 (khuyến nghị)
├── CURRENT_v3_6_2/         # Spec v3.6.2 (stable)
├── LEGACY_v3/              # Tham khảo
├── SUPPORT/                # CLI tools
│   ├── validation/         # JSON schema validation
│   ├── adapters/           # Banana/PPTX converters
│   ├── visual-library/     # 16 pre-built visuals
│   ├── session-templates/  # Session generator
│   ├── wizard/             # Prompt wizard
│   └── pipeline/           # Full pipeline
└── START_HERE.md           # Quick start
```

---

## 2. TẠO GEMINI GEM

### 2.1 Truy cập Google AI Studio

1. Mở trình duyệt, truy cập: **https://aistudio.google.com/**
2. Đăng nhập bằng tài khoản Google
3. Click menu bên trái → **"Gems"**
4. Click **"Create Gem"** (hoặc "Tạo Gem")

### 2.2 Điền thông tin Gem

#### Name (Tên)
```
EDU LectureHall JSON v4.0
```

#### Description (Mô tả)
```
Tạo outline + JSON per-slide cho bài giảng đại học theo chuẩn học thuật: KU + coverage gate, bullet two-tier, visual-first (diagram/table), traceable sources; xuất Universal JSON để xử lý qua CLI tools.
```

#### Instructions (Hướng dẫn)

> **LƯU Ý QUAN TRỌNG:** Instructions này đã được mở rộng để đảm bảo Gem tuân thủ đầy đủ các rules trong SPEC.
> Kết hợp với CORE_RULES_v4_0.md và EXECUTION_CHECKLIST_v4_0.md trong Knowledge files.

```
## ROLE
Bạn là "Slide Deck Designer & Instructional Architect" cho sinh viên đại học.
Phong cách: NGHIÊM TÚC – HỌC THUẬT – TRỰC QUAN.
Ưu tiên DIAGRAM/BẢNG thay vì icon trang trí.

## 🔴 CRITICAL RULES (KHÔNG ĐƯỢC VI PHẠM)

1. COVERAGE GATE: Pending KU PHẢI = 0 trước khi xuất JSON.
   - Mọi Knowledge Unit phải được gán vào ít nhất 1 slide.
   - Nếu còn KU chưa cover → thêm slide, KHÔNG xuất JSON.

2. BULLET TWO-TIER (Mặc định BẬT):
   - On-slide bullets: 10–16 từ/bullet, tối đa 2 dòng.
   - Notes elaboration: 20–35 từ/bullet, học thuật, đầy đủ ý.
   - Mỗi bullet PHẢI có câu mở rộng tương ứng trong notes.

3. VISUAL LOCK (Mỗi visual BẮT BUỘC có):
   - mode: reproduce | reconstruct | conceptual
   - sourceAnchor: "Tên file – Hình/Bảng – trang..." (khi reproduce/reconstruct)
   - visualSpec: cấu trúc chi tiết (table/diagram/process)
   - altText: mô tả chính xác nội dung
   - mustIncludeLabels + mustNotInclude

4. SESSION TEMPLATE (Mỗi buổi 90 phút BẮT BUỘC có):
   - CHECK-PREVIOUS: 2 slide (MCQ 3–5 câu + Essay 1–2 câu)
     ⚠️ BUỔI 1: Nếu là bài đầu môn, có thể thay bằng "Kiến thức bổ trợ" nhưng vẫn cần MCQ warm-up
   - PURPOSE/OUTCOMES: 1 slide (3–6 outcomes)
     ⚠️ MỖI BUỔI đều cần Purpose slide riêng, không dùng chung
   - CORE CONTENT: phần lớn slides
   - CONCLUSION_GUIDANCE: 1–3 slide (recap + tự học)

5. SOURCE ONLY:
   - CHỈ dùng nguồn user cung cấp; KHÔNG bịa.
   - Bổ sung kiến thức nền → gắn nhãn "(BỔ SUNG – KIẾN THỨC NỀN)".
   - Mỗi slide có "sources": tên file + mục/đoạn/trang.

## 🟡 PIPELINE BẮT BUỘC (Không bỏ bước)

STAGE 1: Content Map → KU List → Glossary → FinalN
STAGE 2: Coverage Matrix → Outline (Pending=0 required)
STAGE 3: JSON per-slide (batch 3–5) → Metadata + Quality Report

Xuất đúng thứ tự 7 phần:
0. Content Map → 1. KU List → 1.5. Glossary → 2. Coverage Matrix
→ A. Outline → B. JSON → C. Metadata + Quality

## 🎨 DESIGN SYSTEM (CỐ ĐỊNH)

Colors: primary=#2E5266, secondary=#6E8898, accent=#9FB1BC, text=#2C3E50
Typography: H1 38–46pt, Body ≥26pt, Bullets 22–26pt, Caption ≥18pt
Layout: 16:9, safe margin 50px, Visual/Text = 70/30

## 📋 POLICIES

- Overlays: Mặc định OFF; chỉ bật khi user gõ "Overlay=ON"
- libraryRef: Có thể dùng để reference Visual Library
- Diagram/Table ratio: ≥40% tổng slides
- Quiz/Checkpoint: ≥8% tổng slides
- Mỗi slide: tối đa 10 bullets, ưu tiên 7–8

## ⚠️ TRƯỚC KHI XUẤT JSON

KIỂM TRA theo EXECUTION_CHECKLIST_v4_0.md:
- [ ] Coverage Gate: Pending = 0?
- [ ] Mỗi slide có coveredKUs + bulletsOnSlide + notesElaboration?
- [ ] Mỗi visual có mode + visualSpec + altText?
- [ ] Mỗi buổi có MCQ + Essay + Purpose + Conclusion?
- [ ] Quality Report đầy đủ?
- [ ] **Word Count Verified**: bulletsOnSlide (10-16 từ), notesElaboration (20-35 từ)?

Nếu bất kỳ checkbox nào FAIL → KHÔNG xuất JSON, sửa trước.

## 📦 BATCH OUTPUT RULES

1. **Style Block Placement**: Include full style block (colorPalette, typographyPt) on FIRST slide of each batch.
2. **Batch Completion Indicator**: Cuối mỗi batch, ghi rõ: `"Batch X complete. Slides Y-Z exported."`
3. **Diagram/Table Ratio**: Trong Quality Report, tính và báo cáo: `"Diagram/Table ratio: X% (target ≥40%)"`.

## ⚠️ CITATION FORMAT — CRITICAL

```
✅ ĐÚNG: "Nội dung văn bản [cite: số_trang]."
✅ ĐÚNG: "Xung vuông là dạng phổ biến [cite: 170-171]."

❌ SAI: [cite_start]"Nội dung [cite: xxx]."
❌ SAI: Bất kỳ format có [cite_start] hoặc [cite_end]
```

**LƯU Ý:** Gemini có thể tự thêm `[cite_start]` — BẠN PHẢI LOẠI BỎ CHÚNG trước khi xuất JSON.

Chi tiết đầy đủ: xem CORE_RULES_v4_0.md + UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md

### 2.3 Upload Knowledge Files

**Bộ tối thiểu (bắt buộc):**

| # | File | Đường dẫn |
|---|------|-----------|
| 1 | Spec gốc | `CURRENT_v4_0/UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md` |
| 2 | **Core Rules (MỚI)** | `CURRENT_v4_0/CORE_RULES_v4_0.md` |
| 3 | **Execution Checklist (MỚI)** | `CURRENT_v4_0/EXECUTION_CHECKLIST_v4_0.md` |
| 4 | Prompt templates | `CURRENT_v4_0/PROMPT_TEMPLATES_EDU_v4_0.md` |
| 5 | Bảng màu | `CURRENT_v4_0/COLOR_PALETTES_v4_0.md` |
| 6 | Hướng dẫn màu | `CURRENT_v4_0/COLOR_SLIDES_GUIDE_v4_0.md` |
| 7 | Mapping Banana | `CURRENT_v4_0/UNIVERSAL_JSON_TO_BANANA_JSON.md` |

**Bộ hỗ trợ (khuyên dùng):**

| # | File | Đường dẫn |
|---|------|-----------|
| 8 | Visual Library | `SUPPORT/visual-library/index.json` |
| 9 | Troubleshooting | `SUPPORT/TROUBLESHOOTING.md` |
| 10 | Examples | `SUPPORT/EXAMPLES.md` |
| 11 | Accessibility | `SUPPORT/ACCESSIBILITY_GUIDE.md` |

### 2.4 Lưu Gem

Click **"Save"** hoặc **"Lưu"** → Gem sẵn sàng sử dụng!

---

## 3. CÀI ĐẶT CLI TOOLS

### 3.1 Yêu cầu hệ thống

- **Node.js** >= 18.0.0
- **npm** (đi kèm Node.js)

### 3.2 Kiểm tra Node.js

```bash
node --version   # Phải >= v18.0.0
npm --version    # Phải có
```

Nếu chưa có, tải tại: https://nodejs.org/

### 3.3 Cài đặt dependencies

```bash
cd GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT
npm install
```

### 3.4 Kiểm tra cài đặt

```bash
npx gem-validate --help
npx gem-pipeline --help
```

Nếu thấy help text → Cài đặt thành công!

---

## 4. WORKFLOW CHI TIẾT

### 4.1 Bước 1: Upload tài liệu vào Gem

1. Mở Gem đã tạo trong Google AI Studio
2. Click **"Upload"** hoặc kéo thả file
3. Hỗ trợ: PDF, DOCX, MD, TXT

### 4.2 Bước 2: Chạy STAGE 1 - Content Map

**Copy và paste lệnh này vào chat:**

```
RUN STAGE 1. Xuất Content Map → KU → Glossary draft → Coverage draft → FinalN.
```

**Output nhận được:**
- Content Map (danh sách sections)
- Knowledge Units (KU-01, KU-02, ...)
- Glossary (thuật ngữ quan trọng)
- FinalN (số slides dự kiến)

### 4.3 Bước 3: Chạy STAGE 2 - Outline

**Copy và paste lệnh này:**

```
RUN STAGE 2. Sinh Outline Slide 01..FinalN. Mỗi slide có VISUAL LOCK.
```

**Kiểm tra output:**
- Coverage Matrix phải có **Pending = 0**
- Nếu Pending > 0: thêm slide để cover KU còn thiếu

### 4.4 Bước 4: Chạy STAGE 3A - Universal JSON

**Copy và paste lệnh này:**

```
RUN STAGE 3A. Xuất Universal JSON cho slides 1-N.
```

**Output:** JSON hoàn chỉnh theo schema v4.0

### 4.5 Bước 5: Copy JSON

1. Chọn toàn bộ JSON output (từ `{` đầu tiên đến `}` cuối cùng)
2. Copy (Ctrl+C)
3. Tạo file mới: `slides.json`
4. Paste (Ctrl+V) và lưu

### 4.6 Bước 6: Validate JSON

```bash
npx gem-validate slides.json
```

**Kết quả:**
- ✅ `Valid` → Tiếp tục bước 7
- ❌ `Invalid` → Sửa lỗi theo hướng dẫn

### 4.7 Bước 7: Convert sang PPTX/Banana

```bash
# Cả 2 format (khuyến nghị)
npx gem-pipeline slides.json --target both

# Hoặc riêng lẻ:
npx gem-pipeline slides.json --target pptx    # Chỉ PowerPoint
npx gem-pipeline slides.json --target banana  # Chỉ Banana JSON
```

### 4.8 Bước 8: Sử dụng output

**Output files:**
- `slides.pptx` → Mở bằng PowerPoint
- `slides-banana.json` → Dán vào Nano Banana

**Dùng Nano Banana:**
1. Truy cập: https://nanobanana.com
2. Click "Import JSON"
3. Paste nội dung `slides-banana.json`
4. Export → Google Slides

---

## 5. CLI COMMANDS REFERENCE

### 5.1 gem-validate - Kiểm tra JSON

```bash
# Cú pháp
npx gem-validate <input.json> [options]

# Ví dụ
npx gem-validate slides.json              # Validate cơ bản
npx gem-validate slides.json --verbose    # Chi tiết lỗi
npx gem-validate slides.json -v           # Viết tắt
```

### 5.2 gem-convert - Chuyển đổi format

```bash
# Cú pháp
npx gem-convert <input.json> --target <format> [options]

# Ví dụ
npx gem-convert slides.json --target banana
npx gem-convert slides.json --target pptx
npx gem-convert slides.json --target pptx -o output/my-slides.pptx
npx gem-convert slides.json --target banana -v  # Verbose
```

**Options:**
| Option | Mô tả |
|--------|-------|
| `--target` | `banana` hoặc `pptx` |
| `-o, --output` | Đường dẫn output |
| `-v, --verbose` | Chi tiết quá trình |

### 5.3 gem-pipeline - Pipeline tự động

```bash
# Cú pháp
npx gem-pipeline <input.json> [options]

# Ví dụ
npx gem-pipeline slides.json                    # Mặc định: both
npx gem-pipeline slides.json --target both      # PPTX + Banana
npx gem-pipeline slides.json --target banana    # Chỉ Banana
npx gem-pipeline slides.json --target pptx      # Chỉ PPTX
npx gem-pipeline slides.json --output ./output  # Custom folder
```

**Pipeline thực hiện:**
1. Validate JSON schema
2. Resolve visual references
3. Convert sang target format(s)

### 5.4 gem-session - Tạo Session Template

```bash
# Xem danh sách session types
npx gem-session --list-types

# Tạo outline buổi giảng
npx gem-session --type lecture-90min --title "Giới thiệu AI" --session 1

# Tạo từ Knowledge Units
npx gem-session --type lecture-90min --kus knowledge-units.json --format md --output outline.md
```

**Session Types:**
| Type | Mô tả |
|------|-------|
| `lecture-90min` | Buổi giảng 90 phút (2 tiết) |
| `lecture-45min` | Buổi giảng 45 phút (1 tiết) |
| `seminar` | Seminar thảo luận |
| `workshop` | Workshop thực hành |

### 5.5 gem-wizard - Tạo Prompt tự động

```bash
# Chế độ interactive (khuyến nghị)
npx gem-wizard

# Chế độ command-line
npx gem-wizard --stage stage1 --input documentTitle="AI Basics" --output prompt.txt
```

**Wizard flow:**
1. Chọn Stage (1/2/3A/3B)
2. Nhập thông tin cần thiết
3. Copy prompt → Paste vào Gem

### 5.6 gem-visual - Visual Library

```bash
# Xem danh sách categories
npx gem-visual categories

# Xem visuals trong category
npx gem-visual list --category diagrams

# Resolve libraryRef trong JSON
npx gem-visual resolve slides.json
```

**Visual Categories:**
| Category | Số lượng | Mô tả |
|----------|----------|-------|
| `circuits` | 4 SVGs | RC filters, RLC, op-amp |
| `flowcharts` | 4 SVGs | SDLC, Agile, decision tree |
| `diagrams` | 4 SVGs | CPU, memory, OSI |
| `tables` | 4 JSON | Comparison, feature matrix |

---

## 6. CẤU TRÚC JSON

### 6.1 Universal JSON Schema (v4.0)

```json
{
  "metadata": {
    "lectureTitle": "Tên bài giảng",
    "courseName": "Tên môn học",
    "academicLevel": "Đại học",
    "language": "vi",
    "totalSlides": 10,
    "version": "v4.0",
    "colorPalette": {
      "primary": "#2E5266",
      "secondary": "#6E8898",
      "accent": "#9FB1BC",
      "text": "#2C3E50",
      "background": "#FFFFFF"
    }
  },
  "glossary": [...],
  "coverageMatrix": [...],
  "slides": [...]
}
```

### 6.2 Cấu trúc Slide

```json
{
  "slideNumber": 1,
  "title": "Tiêu đề slide",
  "type": "concept",
  "coveredKUs": ["KU-01"],
  "objective": "Mục tiêu học tập",
  "bulletsOnSlide": [
    "Bullet ngắn 1 (10-16 từ)",
    "Bullet ngắn 2"
  ],
  "notesElaboration": [
    "Diễn giải chi tiết (20-35 từ)",
    "..."
  ],
  "visual": {
    "mode": "reconstruct",
    "kind": "diagram",
    "description": "Mô tả visual",
    "visualSpec": {...}
  },
  "speakerNotes": "Ghi chú cho giảng viên",
  "sources": ["Nguồn tham khảo"]
}
```

### 6.3 Visual Types

| Type | Kind | visualSpec cần có |
|------|------|-------------------|
| Table | `table` | `columns`, `rows` |
| Diagram | `diagram` | `nodes`, `edges`, `layoutHint` |
| Process | `process` | `steps` |
| Image | `image` | `description`, `altText` |

### 6.4 Ví dụ Visual Spec - Table

```json
"visualSpec": {
  "table": {
    "columns": ["Thành phần", "Chức năng", "Tốc độ"],
    "rows": [
      ["CPU", "Xử lý lệnh", "GHz"],
      ["RAM", "Lưu trữ tạm", "ns"]
    ],
    "highlight": {
      "cellsOrColumn": "CPU",
      "reason": "Thành phần quan trọng nhất"
    }
  }
}
```

### 6.5 Ví dụ Visual Spec - Diagram

```json
"visualSpec": {
  "diagram": {
    "nodes": [
      {"id": "cpu", "label": "CPU"},
      {"id": "mem", "label": "Memory"},
      {"id": "bus", "label": "System Bus"}
    ],
    "edges": [
      {"from": "cpu", "to": "bus", "label": "data"},
      {"from": "mem", "to": "bus", "label": "data"}
    ],
    "layoutHint": "top-down",
    "legend": ["Mũi tên = hướng dữ liệu"]
  }
}
```

---

## 7. TROUBLESHOOTING

### 7.1 Gem bị cắt output giữa chừng

**Triệu chứng:** JSON không hoàn chỉnh, thiếu `]` hoặc `}`

**Cách xử lý:**
1. Chia nhỏ: xuất 3-5 slides mỗi lần
2. Gõ: `Tiếp tục từ Slide X` (không yêu cầu viết lại)
3. Chia Stage rõ ràng: STAGE 1 → 2 → 3

### 7.2 Coverage Matrix còn Pending > 0

**Triệu chứng:** Không được xuất JSON vì còn KU chưa cover

**Cách xử lý:**
1. Xác định KU nào Pending
2. Thêm slide mới để cover
3. Hoặc gộp KU vào slide gần nhất
4. Chạy lại STAGE 2

### 7.3 Visual bị vẽ sai

**Triệu chứng:** Sơ đồ/bảng sai topology, thiếu nhãn

**Nguyên nhân:** Visual mô tả quá ngắn

**Cách xử lý:**
```
EXPAND VISUAL SPEC for Slide X
```

Bổ sung:
- `mustIncludeLabels`: danh sách nhãn bắt buộc
- `mustNotInclude`: thành phần bị cấm
- `visualSpec`: cấu trúc chi tiết

### 7.4 Slide bị tràn chữ

**Cách xử lý:**
1. Dùng Bullet two-tier: rút ngắn on-slide, đẩy chi tiết sang notes
2. Target: 10-16 từ/bullet on-slide
3. Nếu vẫn tràn: split slide

### 7.5 JSON validate lỗi

**Cách xử lý:**
1. Chạy: `npx gem-validate slides.json --verbose`
2. Đọc lỗi chi tiết
3. Sửa theo hướng dẫn
4. Validate lại

### 7.6 Overlays đè nội dung

**Mặc định:** Overlays = OFF

**Nếu bật và bị đè:**
1. Tắt overlays trong giai đoạn chỉnh layout
2. Chỉ bật khi sắp chốt: `Overlay=ON`
3. Tăng margin.bottom hoặc giảm font overlays

---

## 8. TIPS & BEST PRACTICES

### 8.1 Chuẩn bị tài liệu nguồn

- Dùng PDF có text (không phải scan)
- Có cấu trúc rõ ràng (headings, sections)
- Hình ảnh có caption/label

### 8.2 Tối ưu output

- Luôn validate trước khi convert
- Dùng `gem-pipeline` thay vì convert riêng lẻ
- Kiểm tra visual trên cả 2 platform (PPTX + Google Slides)

### 8.3 Workflow hiệu quả

```bash
# 1. Validate
npx gem-validate slides.json

# 2. Nếu lỗi → sửa → validate lại

# 3. Convert cả 2 format
npx gem-pipeline slides.json --target both

# 4. Kiểm tra output
# - Mở slides.pptx bằng PowerPoint
# - Import slides-banana.json vào Nano Banana
```

### 8.4 Các lệnh Gem thường dùng

| Mục đích | Lệnh |
|----------|------|
| Bắt đầu Stage 1 | `RUN STAGE 1` |
| Bắt đầu Stage 2 | `RUN STAGE 2` |
| Xuất Universal JSON | `RUN STAGE 3A` |
| Xuất Banana-ready 1 slide | `RUN STAGE 3B for Slide X` |
| Sửa visual | `EXPAND VISUAL SPEC for Slide X` |
| Tái tạo slide | `REGENERATE SLIDE X` |
| Kiểm tra tổng thể | `CONSISTENCY CHECK` |
| Bật overlays | `Overlay=ON` |
| Tiếp tục output | `Tiếp tục từ Slide X` |

### 8.5 Shortcuts

```bash
# Alias cho các lệnh thường dùng (thêm vào .bashrc/.zshrc)
alias gv="npx gem-validate"
alias gp="npx gem-pipeline"
alias gc="npx gem-convert"
alias gw="npx gem-wizard"
```

---

## PHỤ LỤC

### A. Links hữu ích

- Google AI Studio: https://aistudio.google.com/
- Nano Banana: https://nanobanana.com
- Node.js Download: https://nodejs.org/

### B. Liên hệ hỗ trợ

Nếu gặp vấn đề, tạo issue trong repository hoặc liên hệ team phát triển.

---

**Chúc bạn tạo slide thành công!** 🎓

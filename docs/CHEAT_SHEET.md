> [!WARNING]
> **Tài liệu Legacy (v4.0):** Nội dung bên dưới tham chiếu cấu trúc cũ (`CURRENT_v4_0/` / `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và chỉ giữ để tham khảo lịch sử. Xem SSOT hiện hành (v4.3.0) tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md), [`README.md`](../README.md) và [`docs/README.md`](README.md).

# 📋 GEM SLIDE CHEAT SHEET

> Tất cả lệnh bạn cần - 1 trang

---

## 🔧 CLI COMMANDS

```bash
# Cài đặt (chạy 1 lần)
cd SUPPORT && npm install

# Validate JSON
npx gem-validate slides.json
npx gem-validate slides.json -v        # Verbose

# Convert
npx gem-convert slides.json --target banana
npx gem-convert slides.json --target pptx

# Pipeline (khuyến nghị)
npx gem-pipeline slides.json --target both
npx gem-pipeline slides.json --target pptx
npx gem-pipeline slides.json --target banana

# Session Generator
npx gem-session --list-types
npx gem-session --type lecture-90min --title "Tên bài" --session 1

# Prompt Wizard
npx gem-wizard

# Visual Library
npx gem-visual categories
npx gem-visual list --category diagrams
```

---

## 💬 GEM COMMANDS (Copy-Paste)

### Stage Commands

```
RUN STAGE 1. Xuất Content Map → KU → Glossary draft → Coverage draft → FinalN.
```

```
RUN STAGE 2. Sinh Outline Slide 01..FinalN. Mỗi slide có VISUAL LOCK.
```

```
RUN STAGE 3A. Xuất Universal JSON cho slides 1-N.
```

```
RUN STAGE 3B. Chỉ xuất Banana-ready JSON cho Slide X.
```

### Fix Commands

```
EXPAND VISUAL SPEC for Slide X
```

```
REGENERATE SLIDE X
```

```
CONSISTENCY CHECK
```

```
Tiếp tục từ Slide X
```

### Options

```
Overlay=ON
```

---

## 📁 FILES CẦN UPLOAD VÀO GEM

| # | File |
|---|------|
| 1 | `UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md` |
| 2 | `PROMPT_TEMPLATES_EDU_v4_0.md` |
| 3 | `COLOR_PALETTES_v4_0.md` |
| 4 | `COLOR_SLIDES_GUIDE_v4_0.md` |
| 5 | `UNIVERSAL_JSON_TO_BANANA_JSON.md` |

**Đường dẫn:** `CURRENT_v4_0/`

---

## 🔄 WORKFLOW NHANH

```
1. Upload PDF/DOCX → Gem
2. RUN STAGE 1
3. RUN STAGE 2 (kiểm tra Pending=0)
4. RUN STAGE 3A
5. Copy JSON → slides.json
6. npx gem-validate slides.json
7. npx gem-pipeline slides.json --target both
8. Output: slides.pptx + slides-banana.json
```

---

## ⚠️ FIX NHANH

| Lỗi | Lệnh |
|-----|------|
| JSON validate lỗi | `npx gem-validate slides.json -v` |
| Gem cắt output | `Tiếp tục từ Slide X` |
| Visual sai | `EXPAND VISUAL SPEC for Slide X` |
| Slide tràn chữ | `REGENERATE SLIDE X` |
| Pending > 0 | Thêm slide rồi `RUN STAGE 2` lại |

---

## 🔗 LINKS

| Resource | URL |
|----------|-----|
| Google AI Studio | https://aistudio.google.com/ |
| Nano Banana | https://nanobanana.com |
| Node.js | https://nodejs.org/ |

---

## 📊 JSON STRUCTURE

```json
{
  "metadata": {
    "lectureTitle": "...",
    "version": "v4.0"
  },
  "slides": [
    {
      "slideNumber": 1,
      "title": "...",
      "type": "concept",
      "bulletsOnSlide": ["..."],
      "visual": {
        "mode": "reconstruct",
        "kind": "diagram",
        "visualSpec": {...}
      }
    }
  ]
}
```

---

**📖 Chi tiết:** [HUONG_DAN_SU_DUNG_CHI_TIET.md](HUONG_DAN_SU_DUNG_CHI_TIET.md)

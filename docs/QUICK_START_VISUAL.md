> [!WARNING]
> **Tài liệu Legacy (v4.0):** Nội dung bên dưới tham chiếu cấu trúc cũ (`CURRENT_v4_0/` / `GEM_PRESENTATION_PACKAGE_UNIFIED/`) và chỉ giữ để tham khảo lịch sử. Xem SSOT hiện hành (v4.3.0) tại [`GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md`](../GEM_LECTURE_PACKAGE_V4_OPTIMIZED/README.md), [`README.md`](../README.md) và [`docs/README.md`](README.md).

# 🚀 QUICK START - TẠO SLIDE TRONG 10 PHÚT

> Hướng dẫn nhanh với hình ảnh minh họa

---

## BƯỚC 1: TẠO GEMINI GEM (5 phút)

### 1.1 Truy cập Google AI Studio

```
┌─────────────────────────────────────────────────────────────┐
│  🌐 https://aistudio.google.com/                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   ┌──────┐  ┌──────┐  ┌──────┐  ┌──────────┐               │
│   │Prompt│  │ Chat │  │Stream│  │   Gems   │ ◄── Click     │
│   └──────┘  └──────┘  └──────┘  └──────────┘               │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Tạo Gem mới

```
┌─────────────────────────────────────────────────────────────┐
│  GEMS                                         [+ Create]    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   Click [+ Create] hoặc [+ Tạo Gem]                        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 1.3 Điền thông tin

```
┌─────────────────────────────────────────────────────────────┐
│  CREATE GEM                                                 │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Name:  ┌────────────────────────────────────────────┐     │
│         │ EDU LectureHall JSON v4.0                  │     │
│         └────────────────────────────────────────────┘     │
│                                                             │
│  Description:                                               │
│         ┌────────────────────────────────────────────┐     │
│         │ Tạo outline + JSON cho bài giảng đại học   │     │
│         └────────────────────────────────────────────┘     │
│                                                             │
│  Instructions:                                              │
│         ┌────────────────────────────────────────────┐     │
│         │ - Chỉ dùng nguồn user cung cấp; không bịa  │     │
│         │ - Chạy theo STAGE 1 → STAGE 2 → STAGE 3    │     │
│         │ - Mỗi slide có VISUAL LOCK đầy đủ          │     │
│         └────────────────────────────────────────────┘     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 1.4 Upload Knowledge Files

```
┌─────────────────────────────────────────────────────────────┐
│  KNOWLEDGE                              [📎 Upload files]   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Kéo thả các file sau:                                     │
│                                                             │
│  📄 UNIVERSAL_ACADEMIC_SPEC_v4_0_FULL.md      ✅           │
│  📄 PROMPT_TEMPLATES_EDU_v4_0.md               ✅           │
│  📄 COLOR_PALETTES_v4_0.md                     ✅           │
│  📄 COLOR_SLIDES_GUIDE_v4_0.md                 ✅           │
│  📄 UNIVERSAL_JSON_TO_BANANA_JSON.md           ✅           │
│                                                             │
│  Đường dẫn: CURRENT_v4_0/                                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 1.5 Lưu Gem

```
┌─────────────────────────────────────────────────────────────┐
│                                              [💾 Save]      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Click [Save] → Gem sẵn sàng! ✅                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## BƯỚC 2: CHAT VỚI GEM (3 phút)

### 2.1 Mở Gem và Upload tài liệu

```
┌─────────────────────────────────────────────────────────────┐
│  EDU LectureHall JSON v4.0                                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  [📎 Upload file bài giảng PDF/DOCX]                       │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 📄 Chuong1_AI_Basics.pdf                            │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Chạy các Stage

```
┌─────────────────────────────────────────────────────────────┐
│  CHAT                                                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  YOU: RUN STAGE 1. Xuất Content Map → KU → Glossary        │
│       draft → Coverage draft → FinalN.                      │
│                                                             │
│  GEM: ✅ Content Map: S1-S5                                │
│       ✅ KU: KU-01 đến KU-08                               │
│       ✅ FinalN: 12 slides                                 │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  YOU: RUN STAGE 2. Sinh Outline Slide 01..FinalN.          │
│       Mỗi slide có VISUAL LOCK.                            │
│                                                             │
│  GEM: ✅ Outline 12 slides                                 │
│       ✅ Coverage: Pending = 0                             │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  YOU: RUN STAGE 3A. Xuất Universal JSON cho slides 1-12.   │
│                                                             │
│  GEM: ```json                                              │
│       {                                                     │
│         "metadata": {...},                                  │
│         "slides": [...]                                     │
│       }                                                     │
│       ```                                                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 2.3 Copy JSON

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  1. Chọn từ { đầu tiên đến } cuối cùng                     │
│  2. Ctrl+C (Copy)                                          │
│  3. Tạo file: slides.json                                  │
│  4. Ctrl+V (Paste)                                         │
│  5. Save file                                              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## BƯỚC 3: CONVERT SANG SLIDE (2 phút)

### 3.1 Mở Terminal

```
┌─────────────────────────────────────────────────────────────┐
│  Terminal / Command Prompt                                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  > cd GEM_PRESENTATION_PACKAGE_UNIFIED/SUPPORT             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Validate JSON

```
┌─────────────────────────────────────────────────────────────┐
│  > npx gem-validate slides.json                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ✅ Valid JSON                                             │
│  📊 12 slides                                              │
│  🎨 Color palette: Education/Learning                      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 3.3 Chạy Pipeline

```
┌─────────────────────────────────────────────────────────────┐
│  > npx gem-pipeline slides.json --target both              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ⏳ Validating...     ✅                                   │
│  ⏳ Resolving...      ✅                                   │
│  ⏳ Converting PPTX... ✅                                  │
│  ⏳ Converting Banana... ✅                                │
│                                                             │
│  📁 Output:                                                │
│     • slides.pptx                                          │
│     • slides-banana.json                                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## BƯỚC 4: SỬ DỤNG OUTPUT

### 4.1 PowerPoint

```
┌─────────────────────────────────────────────────────────────┐
│  Mở slides.pptx bằng Microsoft PowerPoint                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                                                     │   │
│  │        📊 KIẾN TRÚC MÁY TÍNH                       │   │
│  │           Chương 1: Tổng quan                       │   │
│  │                                                     │   │
│  │   ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐                  │   │
│  │   │ S1  │ │ S2  │ │ S3  │ │ ... │                  │   │
│  │   └─────┘ └─────┘ └─────┘ └─────┘                  │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 Google Slides (qua Nano Banana)

```
┌─────────────────────────────────────────────────────────────┐
│  🍌 https://nanobanana.com                                 │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. Click [Import JSON]                                    │
│  2. Paste nội dung slides-banana.json                      │
│  3. Click [Generate]                                       │
│  4. Click [Export to Google Slides]                        │
│                                                             │
│  ✅ Done! Slide đã có trong Google Drive                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🎉 HOÀN THÀNH!

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│   📄 PDF/DOCX                                              │
│       ↓                                                     │
│   🤖 Gemini Gem (STAGE 1 → 2 → 3)                         │
│       ↓                                                     │
│   📋 Universal JSON                                        │
│       ↓                                                     │
│   🔧 gem-pipeline                                          │
│       ↓                                                     │
│   ┌────────────┬────────────┐                              │
│   │ 📊 PPTX    │ 🍌 Banana  │                              │
│   │ PowerPoint │ → Google   │                              │
│   └────────────┴────────────┘                              │
│                                                             │
│   ⏱️ Tổng thời gian: ~10 phút                              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## ❓ GẶP VẤN ĐỀ?

| Vấn đề | Giải pháp nhanh |
|--------|-----------------|
| JSON validate lỗi | `npx gem-validate slides.json -v` để xem chi tiết |
| Gem cắt output | Gõ: `Tiếp tục từ Slide X` |
| Visual sai | Gõ: `EXPAND VISUAL SPEC for Slide X` |
| Pending > 0 | Thêm slide cover KU còn thiếu |

**Xem thêm:** [HUONG_DAN_SU_DUNG_CHI_TIET.md](HUONG_DAN_SU_DUNG_CHI_TIET.md)

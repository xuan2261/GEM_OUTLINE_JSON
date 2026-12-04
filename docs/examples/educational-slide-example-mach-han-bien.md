# Educational Slide Example: Mạch Hạn Biên (Clipper Circuits)

> Ví dụ chi tiết về cách sử dụng prompt template cho slide giáo dục kỹ thuật điện tử

---

## 📋 Source Data (JSON Input)

```json
{
  "slideNumber": 9,
  "title": "Tổng quan Mạch hạn biên",
  "type": "section",
  "session": "Buổi 1",
  "section": "S2",
  "coveredKUs": ["KU-08"],
  "objective": "Định nghĩa và phân loại các dạng mạch hạn biên.",
  "bulletsOnSlide": [
    "Chức năng: Cắt bỏ phần tín hiệu vượt quá mức ngưỡng",
    "Tín hiệu ra: Giữ nguyên dạng nếu dưới ngưỡng",
    "Phân loại theo cấu trúc: Nối tiếp, Song song",
    "Phân loại theo chức năng: Hạn biên trên, Dưới, Hai phía"
  ],
  "visual": {
    "kind": "diagram",
    "description": "Đặc tuyến truyền đạt của các loại mạch hạn biên"
  },
  "style": {
    "colorPalette": {
      "name": "Education/Learning",
      "primary": "#2E5266",
      "secondary": "#6E8898",
      "accent": "#9FB1BC",
      "text": "#2C3E50",
      "background": "#FFFFFF"
    },
    "typographyPt": {
      "h1": 44,
      "h2": 32,
      "body": 26,
      "bullets": 24
    }
  }
}
```

---

## 🎯 Generated Prompt (Complete)

```
╔════════════════════════════════════════════════════════════════════════════════╗
║              SLIDE GENERATION PROMPT - EDUCATIONAL                              ║
║              Môn: Kỹ thuật Xung số | Buổi 1 | Slide 9                          ║
╚════════════════════════════════════════════════════════════════════════════════╝

═══════════════════════════════════════════════════════════════════════════════════
📌 IDENTIFICATION
═══════════════════════════════════════════════════════════════════════════════════
• Type: section (Section divider với nội dung overview)
• Slide Number: 9
• Section: S2 - Mạch biến đổi xung
• Session: Buổi 1
• Knowledge Unit: KU-08

═══════════════════════════════════════════════════════════════════════════════════
📝 CONTENT
═══════════════════════════════════════════════════════════════════════════════════
• Title: "Tổng quan Mạch hạn biên"
  - Length: medium (4 từ)
  - Case: title-case
  - Style: statement

• Subtitle: "Buổi 1 | Phần S2 | Mạch biến đổi xung"
  - Type: context + session info

• Learning Objective (hiển thị nhỏ hoặc trong notes):
  "Định nghĩa và phân loại các dạng mạch hạn biên."

• Body (4 Bullet Points):
  1. Chức năng: Cắt bỏ phần tín hiệu vượt quá mức ngưỡng
  2. Tín hiệu ra: Giữ nguyên dạng nếu dưới ngưỡng
  3. Phân loại theo cấu trúc: Nối tiếp, Song song
  4. Phân loại theo chức năng: Hạn biên trên, Dưới, Hai phía

• Notes Elaboration (cho speaker notes hoặc handout):
  - "Mạch hạn biên (Clipper/Limiter) là mạng 4 cực phi tuyến, tín hiệu ra
     lặp lại đầu vào khi chưa vượt ngưỡng."
  - "Ngưỡng hạn biên phụ thuộc vào nguồn điện áp chuẩn E và điện áp rơi
     trên Diode (nếu có)."
  - "Hạn biên trên: Cắt phần điện áp dương hơn ngưỡng."
  - "Hạn biên dưới: Cắt phần âm hơn ngưỡng."
  - "Hạn biên hai phía: Cắt cả đỉnh và đáy, chỉ giữ lại phần giữa hai
     mức ngưỡng."

• Speaker Notes:
  "Chúng ta sang phần mạch biến đổi xung đầu tiên: Mạch hạn biên.
   Hãy nhìn vào đặc tuyến truyền đạt."

• Sources: "Bai_Giang_1.docx – mục 224-230"

═══════════════════════════════════════════════════════════════════════════════════
🎯 PURPOSE
═══════════════════════════════════════════════════════════════════════════════════
• Primary Goal: educate
  - Sub-goal: Giới thiệu khái niệm mới
  - Sub-goal: Phân loại hệ thống hóa kiến thức

• Learning Objective: "Định nghĩa và phân loại các dạng mạch hạn biên"

• Audience:
  - Role: student (sinh viên kỹ thuật điện tử)
  - Knowledge Level: intermediate (đã học cơ bản về diode, mạch điện)
  - Relationship: internal (sinh viên trong lớp)
  - Size: medium (20-50 sinh viên)

• Context:
  - Setting: classroom (giảng đường)
  - Formality: semi-formal (bài giảng đại học)
  - Stakes: medium (kiến thức nền tảng quan trọng)

• Key Message:
  "Mạch hạn biên cắt bỏ phần tín hiệu vượt ngưỡng, phân loại theo
   cấu trúc (nối tiếp/song song) và chức năng (trên/dưới/hai phía)."

═══════════════════════════════════════════════════════════════════════════════════
🎨 VISUAL DESIGN
═══════════════════════════════════════════════════════════════════════════════════
• Layout: two-column-60-40
  - Left (60%): Title + 4 bullet points
  - Right (40%): Diagram đặc tuyến truyền đạt
  - Reading Pattern: z-pattern (title → bullets → diagram)

• Style: educational
  - Clean, structured
  - Clear visual hierarchy
  - Technical but approachable

• Theme: Education/Learning
  - Industry: higher-education, engineering
  - Academic presentation style

• Mood:
  - Energy: steady (Level 2) - methodical, clear
  - Emotion: thoughtful, analytical
  - Atmosphere: educational, focused

═══════════════════════════════════════════════════════════════════════════════════
🎭 TONE & VOICE
═══════════════════════════════════════════════════════════════════════════════════
• Tone: educational
  - Clear explanations
  - Technical accuracy
  - Structured presentation

• Voice:
  - Perspective: first-person-plural (chúng ta, ta)
  - Formality: semi-formal
  - Directness: direct (clear technical statements)

• Energy Level: 2 (steady, methodical)
  - Không quá khô khan
  - Không quá năng động
  - Phù hợp với nội dung kỹ thuật

═══════════════════════════════════════════════════════════════════════════════════
⚙️ TECHNICAL SPECIFICATIONS
═══════════════════════════════════════════════════════════════════════════════════
• Color Palette: Education/Learning

  ┌─────────────┬───────────┬─────────────────────────────────┐
  │ Role        │ Hex Code  │ Usage                           │
  ├─────────────┼───────────┼─────────────────────────────────┤
  │ Primary     │ #2E5266   │ Title, headers, key elements    │
  │ Secondary   │ #6E8898   │ Subtitles, borders, containers  │
  │ Accent      │ #9FB1BC   │ Highlights, bullet markers      │
  │ Text        │ #2C3E50   │ Body text, bullets              │
  │ Background  │ #FFFFFF   │ Slide background                │
  └─────────────┴───────────┴─────────────────────────────────┘

• Typography:

  ┌─────────────┬─────────────────────────────────────────────┐
  │ Element     │ Specification                               │
  ├─────────────┼─────────────────────────────────────────────┤
  │ Title (H1)  │ Sans-serif, Bold (700), 44pt, #2E5266       │
  │ Subtitle(H2)│ Sans-serif, Medium (500), 32pt, #6E8898     │
  │ Body        │ Sans-serif, Regular (400), 26pt, #2C3E50    │
  │ Bullets     │ Sans-serif, Regular (400), 24pt, #2C3E50    │
  │ Caption     │ Sans-serif, Regular (400), 18pt, #6E8898    │
  └─────────────┴─────────────────────────────────────────────┘

  Recommended Fonts: Roboto, Open Sans, Source Sans Pro

• Layout Specifications:
  - Aspect Ratio: 16:9
  - Resolution: 1920 x 1080
  - Safe Margin: 50px all sides
  - Max Bullets: 10 (using 4)

═══════════════════════════════════════════════════════════════════════════════════
📐 HIERARCHY & SPACING
═══════════════════════════════════════════════════════════════════════════════════
• Visual Hierarchy:
  - Primary Focus: Title "Tổng quan Mạch hạn biên"
  - Secondary Focus: Diagram đặc tuyến (visual explanation)
  - Tertiary Focus: 4 bullet points (supporting details)

• Weight Distribution: left-heavy
  - Text content dominates left side
  - Diagram supports on right side

• Spacing:
  - Margin: 50px (generous for educational clarity)
  - Title to content: 40px
  - Between bullets: 16px
  - Column gutter: 48px
  - Diagram padding: 24px

• Alignment:
  - Title: left-aligned
  - Bullets: left-aligned with bullet marker
  - Diagram: center within right column
  - Caption: center below diagram

═══════════════════════════════════════════════════════════════════════════════════
📊 VISUAL ELEMENT: DIAGRAM
═══════════════════════════════════════════════════════════════════════════════════
• Type: Technical diagram (Đặc tuyến truyền đạt)

• Content Description:
  "6 đồ thị đặc tuyến truyền đạt của mạch hạn biên:
   - Row 1: Hạn biên trên (2 variants)
   - Row 2: Hạn biên dưới (2 variants)
   - Row 3: Hạn biên hai phía (2 variants)"

• Source: Bai_Giang_1.docx – Hình 1.4 – trang 5
• Criticality: medium (quan trọng nhưng không critical)
• Mode: reproduce (tái tạo từ nguồn)

• Alt Text (Accessibility):
  "6 đồ thị đặc tuyến truyền đạt của mạch hạn biên trên, dưới và hai phía.
   Mỗi đồ thị thể hiện mối quan hệ giữa điện áp đầu vào (Vin) và điện áp
   đầu ra (Vout), với các mức ngưỡng cắt được đánh dấu rõ ràng."

• Caption: "Hình 1.4. Đặc tuyến đồ thị phân loại mạch hạn biên"

• Styling:
  - Grid: 3x2 hoặc 2x3 tùy không gian
  - Axis labels: Vin (x-axis), Vout (y-axis)
  - Threshold lines: Dashed với accent color
  - Transfer curve: Solid với primary color
  - Background: Subtle grid hoặc clean white

═══════════════════════════════════════════════════════════════════════════════════
♿ ACCESSIBILITY
═══════════════════════════════════════════════════════════════════════════════════
• Color Contrast:
  - Text (#2C3E50) on Background (#FFFFFF): 12.6:1 ✓ (exceeds 4.5:1)
  - Primary (#2E5266) on Background (#FFFFFF): 8.5:1 ✓

• Font Sizes:
  - Minimum body: 24pt ✓ (exceeds 14pt minimum)
  - All text readable from back of classroom

• Alt Text: Provided for diagram

• Color Independence:
  - Diagram uses shapes + labels, not just color
  - Different line styles (solid, dashed) for distinction

• Cognitive:
  - Limited to 4 bullet points (manageable cognitive load)
  - Clear hierarchy
  - One main concept per slide

═══════════════════════════════════════════════════════════════════════════════════
🎬 ANIMATION (Optional)
═══════════════════════════════════════════════════════════════════════════════════
• Transition In: fade (0.3s)

• Build Sequence: one-by-one
  1. Title appears
  2. Bullets appear sequentially (click-through)
  3. Diagram fades in after all bullets

• Timing:
  - Each bullet: 0.3s fade-in
  - Delay between: 0s (on-click)

• Rationale:
  Cho phép giảng viên giải thích từng điểm trước khi hiện điểm tiếp theo

═══════════════════════════════════════════════════════════════════════════════════
🎤 SPEAKER SUPPORT
═══════════════════════════════════════════════════════════════════════════════════
• Opening Line:
  "Chúng ta sang phần mạch biến đổi xung đầu tiên: Mạch hạn biên."

• Talking Points per Bullet:

  Bullet 1 (Chức năng):
  → "Mạch hạn biên, còn gọi là Clipper hoặc Limiter, có nhiệm vụ
     cắt bỏ phần tín hiệu vượt quá một mức ngưỡng nhất định."

  Bullet 2 (Tín hiệu ra):
  → "Khi tín hiệu đầu vào còn dưới ngưỡng, mạch cho tín hiệu đi qua
     nguyên vẹn, không làm méo dạng sóng."

  Bullet 3 (Phân loại cấu trúc):
  → "Về mặt cấu trúc, ta có hai loại chính: mạch nối tiếp - diode
     nằm trên đường tín hiệu, và mạch song song - diode nằm song
     song với tải."

  Bullet 4 (Phân loại chức năng):
  → "Về chức năng, ta phân thành: hạn biên trên - cắt đỉnh dương,
     hạn biên dưới - cắt đỉnh âm, và hạn biên hai phía - cắt cả hai."

• Diagram Explanation:
  → "Hãy nhìn vào đặc tuyến truyền đạt. Trục hoành là Vin, trục tung
     là Vout. Đường thẳng 45° thể hiện Vout = Vin. Khi vượt ngưỡng,
     đường đặc tuyến nằm ngang - nghĩa là Vout không đổi."

• Estimated Time: 2-3 minutes

• Questions to Pose:
  → "Theo các bạn, ứng dụng thực tế nào cần dùng mạch hạn biên?"

═══════════════════════════════════════════════════════════════════════════════════
🔧 SPECIAL INSTRUCTIONS
═══════════════════════════════════════════════════════════════════════════════════
• Must Include:
  ✓ Slide number (9) ở góc
  ✓ Section marker (S2)
  ✓ Source citation nhỏ ở footer
  ✓ Alt text cho diagram
  ✓ Clear visual hierarchy

• Must Avoid:
  ✗ Quá 4 bullets (density level = 1)
  ✗ Text quá nhỏ (< 24pt cho bullets)
  ✗ Diagram quá phức tạp cho overview slide
  ✗ Animation phức tạp gây distraction
  ✗ Màu sắc ngoài palette

• Reference:
  - Source: Bai_Giang_1.docx – mục 224-230
  - Image: Hình 1.4 – trang 5
  - Style: Education/Learning palette

• Quality Checklist:
  □ Title readable from back row
  □ Bullets scannable trong 3 giây
  □ Diagram tự giải thích được
  □ Color contrast đạt chuẩn
  □ Consistent với slides khác trong deck
```

---

## 🖼️ Visual Mockup (ASCII Layout)

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│ S2                                                              Slide 9         │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                 │
│   Tổng quan Mạch hạn biên                                                       │
│   ════════════════════════                                                      │
│   Buổi 1 | Phần S2                                                              │
│                                                                                 │
│   ┌─────────────────────────────────────┐    ┌────────────────────────────┐    │
│   │                                     │    │   ┌───┐ ┌───┐             │    │
│   │  • Chức năng: Cắt bỏ phần tín hiệu │    │   │ / │ │ / │  Hạn biên   │    │
│   │    vượt quá mức ngưỡng             │    │   └───┘ └───┘  trên       │    │
│   │                                     │    │                           │    │
│   │  • Tín hiệu ra: Giữ nguyên dạng    │    │   ┌───┐ ┌───┐             │    │
│   │    nếu dưới ngưỡng                 │    │   │ / │ │ / │  Hạn biên   │    │
│   │                                     │    │   └───┘ └───┘  dưới      │    │
│   │  • Phân loại theo cấu trúc:        │    │                           │    │
│   │    Nối tiếp, Song song             │    │   ┌───┐ ┌───┐             │    │
│   │                                     │    │   │/\/│ │/\/│  Hạn biên  │    │
│   │  • Phân loại theo chức năng:       │    │   └───┘ └───┘  hai phía  │    │
│   │    Hạn biên trên, Dưới, Hai phía   │    │                           │    │
│   │                                     │    │   Hình 1.4. Đặc tuyến    │    │
│   └─────────────────────────────────────┘    └────────────────────────────┘    │
│                                                                                 │
├─────────────────────────────────────────────────────────────────────────────────┤
│ Nguồn: Bai_Giang_1.docx                                                         │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Color Palette Visualization

```
┌────────────────────────────────────────────────────────────────┐
│                    Education/Learning Palette                   │
├──────────────┬──────────┬──────────────────────────────────────┤
│ Primary      │ #2E5266  │ ████████████  Deep Steel Blue       │
│ Secondary    │ #6E8898  │ ████████████  Muted Steel           │
│ Accent       │ #9FB1BC  │ ████████████  Light Steel           │
│ Text         │ #2C3E50  │ ████████████  Dark Slate            │
│ Background   │ #FFFFFF  │ ████████████  Pure White            │
└──────────────┴──────────┴──────────────────────────────────────┘

Contrast Ratios:
• Text on Background: 12.6:1 ✓ (AAA)
• Primary on Background: 8.5:1 ✓ (AAA)
• Secondary on Background: 4.8:1 ✓ (AA)
```

---

## ✅ Checklist trước khi Generate

- [x] Slide type xác định (section)
- [x] Title và content đầy đủ
- [x] Audience và context rõ ràng
- [x] Color palette specified với hex codes
- [x] Typography với sizes cụ thể
- [x] Layout xác định (two-column-60-40)
- [x] Diagram description chi tiết
- [x] Alt text cho accessibility
- [x] Speaker notes đầy đủ
- [x] Source citations
- [x] Spacing và alignment specs

---

## 🔄 Variations

### Simplified Version (Quick Prompt)

```
Tạo section slide về "Tổng quan Mạch hạn biên":

📝 Content:
- Title: "Tổng quan Mạch hạn biên"
- 4 bullets: Chức năng cắt tín hiệu, Giữ nguyên dưới ngưỡng,
  Phân loại cấu trúc (nối tiếp/song song),
  Phân loại chức năng (trên/dưới/hai phía)

🎨 Visual:
- Layout: 2 cột (60-40), text trái, diagram phải
- Style: educational, clean
- Colors: Primary #2E5266, Accent #9FB1BC, Text #2C3E50

📊 Diagram:
- 6 đồ thị đặc tuyến truyền đạt (Vin vs Vout)
- Caption: "Hình 1.4. Đặc tuyến đồ thị phân loại mạch hạn biên"

🎯 Goal: educate | Audience: sinh viên kỹ thuật | Tone: educational
```

---

*Example created: January 2026*
*Based on: Kỹ thuật Xung số - Bài giảng 1*

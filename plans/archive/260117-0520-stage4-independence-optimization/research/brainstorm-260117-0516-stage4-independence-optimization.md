# BRAINSTORM: STAGE 4 Independence & Optimization

**Date:** 2026-01-17 05:16
**Topic:** Độc lập hóa STAGE 4 — SLIDE GENERATION PROMPTS khỏi STAGE 3A
**Status:** Proposal Ready

---

## 📊 PHÂN TÍCH HIỆN TRẠNG

### STAGE 4 hiện tại phụ thuộc STAGE 3A như thế nào?

| Vị trí | Dependency | Mức độ |
|--------|------------|--------|
| Line 264-265 | `Input: Dựa trên Universal JSON đã có (hoặc Outline)` | **Hard** |
| Line 344 | `NẾU THIẾU FIELD → TỰ BỔ SUNG TỪ STAGE 3A JSON` | **Fallback** |

### Data flow hiện tại:
```
STAGE 2B (Content Detail)
    ↓
STAGE 3A (Universal JSON) ← STAGE 4 depends on this
    ↓
STAGE 4 (Slide Generation Prompts)
```

**Vấn đề:** User muốn chạy STAGE 4 **ngay sau STAGE 2B**, bỏ qua STAGE 3A.

---

## 🔍 SO SÁNH NGUỒN DỮ LIỆU

| Field | STAGE 2B (Outline) | STAGE 3A (JSON) | STAGE 4 cần? |
|-------|-------------------|-----------------|--------------|
| slideNumber, title, type | ✅ | ✅ | ✅ |
| session, section | ✅ | ✅ | ✅ |
| coveredKUs, objective | ✅ | ✅ | ✅ |
| bulletsOnSlide (7-8, 10-16 từ) | ✅ | ✅ | ✅ |
| notesElaboration (20-35 từ) | ✅ | ✅ | ✅ |
| densityLevel | ✅ | ✅ | ✅ |
| definitionBox, rememberBox | ✅ | ✅ | ✅ |
| keyTerms, miniCheck | ✅ | ✅ | ✅ |
| visual (mode, spec, altText) | ✅ | ✅ | ✅ |
| speakerNotes | ✅ | ✅ | ✅ |
| sources | ✅ | ✅ | ✅ |
| **style object** | ❌ (không có) | ✅ | ✅ |
| **pacing object** | ❌ (implicit) | ✅ | ✅ |
| **animation, wcag** | ❌ | ✅ | ✅ |

**Insight:** STAGE 2B có ~80% data, còn thiếu `style`, `pacing`, `animation`, `wcag`.

---

## 💡 CÁC PHƯƠNG ÁN ĐỘC LẬP HÓA STAGE 4

### **Option A: STAGE 4 đọc từ STAGE 2B + inject defaults**

```
STAGE 2B (Content Detail)
    ↓
STAGE 4 (Slide Prompts) ← inject style/pacing/animation defaults
```

| Pros | Cons |
|------|------|
| Độc lập hoàn toàn với STAGE 3A | Cần duplicate default values |
| Đơn giản, nhanh | Style có thể không nhất quán |
| User skip được STAGE 3A | |

### **Option B: STAGE 4 có "mini-extraction" phase riêng** ⭐ RECOMMENDED

```
STAGE 4:
  Phase 1: Extract all 16+ fields from STAGE 2B
  Phase 2: Apply design system defaults (§15)
  Phase 3: Generate prompts
```

| Pros | Cons |
|------|------|
| Self-contained, complete | Dài hơn |
| Validate data trước khi gen | Duplicate logic với 3A |
| Explicit requirements | |

### **Option C: Merge STAGE 3A + 4 thành STAGE 3 (Universal Output)**

```
STAGE 3: Universal Output (JSON + Prompts)
  - Output JSON cho automation
  - Output Prompts cho manual use
```

| Pros | Cons |
|------|------|
| Single stage, no dependency | Output lớn hơn |
| Always in sync | User phải chọn format |

### **Option D: STAGE 4-LITE (Minimal) + STAGE 4-FULL**

```
STAGE 4-LITE: Quick prompts từ STAGE 2B (no style details)
STAGE 4-FULL: Complete prompts từ STAGE 3A (with all style)
```

| Pros | Cons |
|------|------|
| Flexible choice | 2 versions to maintain |
| Fast path available | |

---

## ⚖️ TRADE-OFF ANALYSIS

| Factor | Option A | **Option B** | Option C | Option D |
|--------|----------|--------------|----------|----------|
| Independence | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐ | ⭐⭐⭐⭐ |
| Completeness | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐ |
| Simplicity | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ | ⭐⭐ |
| Maintainability | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐ |

---

## 🎯 KHUYẾN NGHỊ: **Option B (Mini-extraction)**

**Lý do:**
1. **Complete Independence:** STAGE 4 tự lấy data, không cần STAGE 3A
2. **Full Info:** Inject tất cả fields từ Design System (§15) và Spec
3. **Validation:** Có thể check Coverage Gate ngay trong STAGE 4
4. **Backward Compatible:** STAGE 3A vẫn available cho user cần pure JSON

---

## 📐 KIẾN TRÚC MỚI

```
┌─────────────────────────────────────────────────────────────┐
│                    STAGE 4 (INDEPENDENT)                     │
├─────────────────────────────────────────────────────────────┤
│  INPUT: Stage 2B Outline HOẶC Stage 3A JSON (flexible)      │
├─────────────────────────────────────────────────────────────┤
│  PHASE 1: DATA VALIDATION & EXTRACTION                       │
│    → Extract 20+ fields từ source                            │
│    → Validate completeness                                   │
├─────────────────────────────────────────────────────────────┤
│  PHASE 2: DESIGN SYSTEM INJECTION                            │
│    → Apply color palette, typography, layout                 │
│    → Calculate pacing per slide type                         │
│    → Set WCAG/accessibility standards                        │
├─────────────────────────────────────────────────────────────┤
│  PHASE 3: PROMPT GENERATION                                  │
│    → Generate rich prompts with ALL metadata                 │
│    → Batch 5-10 slides                                       │
├─────────────────────────────────────────────────────────────┤
│  OUTPUT: Complete Slide Generation Prompts                   │
└─────────────────────────────────────────────────────────────┘
```

---

## 📝 ĐỀ XUẤT STAGE 4 MỚI

```markdown
## STAGE 4 — SLIDE GENERATION PROMPTS (INDEPENDENT)

> **Ref:** §16 PHẦN D, `04_SLIDE_DESIGN_AND_GEM_KB.md`
> **Input:** Stage 2B (Content Detail) HOẶC Stage 3A (Universal JSON)
> **Output:** Complete prompts cho AI slide generation

**Command:**

═══════════════════════════════════════════════════════════════
PHASE 1 — DATA EXTRACTION & VALIDATION
═══════════════════════════════════════════════════════════════

⚠️ INPUT SOURCE (chọn 1):
□ Stage 3A JSON → sử dụng trực tiếp, skip Phase 1
□ Stage 2B Outline → extract theo checklist dưới đây

⚠️ EXTRACTION CHECKLIST (20 fields/slide):

┌─── IDENTIFICATION ───┐
│ 1. slideNumber       │
│ 2. title             │
│ 3. type (từ §9)      │
│ 4. session           │
│ 5. section           │
└──────────────────────┘

┌─── CONTENT ───────────────────────────────────┐
│ 6. coveredKUs: [KU-XX, ...]                   │
│ 7. objective (1 câu)                          │
│ 8. bulletsOnSlide: 7-8 bullets, 10-16 từ/each │
│ 9. notesElaboration: 20-35 từ/bullet          │
│ 10. keyTerms: [term1, term2, ...]             │
│ 11. definitionBox: {label, text}              │
│ 12. rememberBox: {label, items[]}             │
│ 13. miniCheck: {question}                     │
│ 14. commonMistakes: [...]                     │
│ 15. guidingQuestions: [{type, question}]      │
└───────────────────────────────────────────────┘

┌─── VISUAL ────────────────────────────────────┐
│ 16. visual.mode: reproduce|reconstruct|conceptual │
│ 17. visual.criticality: high|medium|low       │
│ 18. visual.sourceAnchor: "File – Hình X – trang Y" │
│ 19. visual.kind: diagram|table|flowchart|...  │
│ 20. visual.description                        │
│ 21. visual.altText (BẮT BUỘC)                 │
│ 22. visual.mustIncludeLabels: [...]           │
│ 23. visual.mustNotInclude: [...]              │
│ 24. visual.allowedSymbols: [...]              │
│ 25. visual.assumptions: [...]                 │
│ 26. visual.validationChecklist: [...]         │
│ 27. visual.visualSpec: {diagram|table|process} │
│ 28. visual.layoutIntent: {twoColumn, visualPercent} │
│ 29. visual.caption                            │
└───────────────────────────────────────────────┘

┌─── SPEAKER SUPPORT ───┐
│ 30. speakerNotes: 80-120 từ, script văn nói   │
│ 31. sources: [file + mục/trang] (KHÔNG RỖNG)  │
│ 32. selfReadingHint: true|false               │
│ 33. selfReadingNote (nếu true)                │
└───────────────────────────────────────────────┘

⚠️ VALIDATION GATE:
□ Tất cả 33 fields đã extract? (cho phép null nếu không applicable)
□ bulletsOnSlide có 7-8 bullets?
□ Mỗi bullet 10-16 từ?
□ notesElaboration có 20-35 từ/bullet?
□ speakerNotes là script văn nói (không phải gạch đầu dòng)?
□ visual.altText không rỗng?
□ sources không rỗng?

NẾU THIẾU → BỔ SUNG NGAY, KHÔNG TIẾP TỤC.

═══════════════════════════════════════════════════════════════
PHASE 2 — DESIGN SYSTEM INJECTION (§15 MASTER SPEC)
═══════════════════════════════════════════════════════════════

⚠️ COLOR PALETTE (Education/Learning):
┌────────────────────────────────────────┐
│ primary:    #2E5266 (headers, shapes)  │
│ secondary:  #6E8898 (lines, labels)    │
│ accent:     #9FB1BC (highlights only)  │
│ text:       #2C3E50 (body text)        │
│ background: #FFFFFF                    │
│ WCAG:       AAA preferred, AA minimum  │
└────────────────────────────────────────┘

⚠️ TYPOGRAPHY (pt):
┌────────────────────────────────────────┐
│ H1 (Title):     38-46pt, Bold 700      │
│ H2 (Subtitle):  30-34pt, SemiBold 600  │
│ H3 (Section):   24-26pt, SemiBold 600  │
│ Body:           ≥26pt, Regular 400     │
│ Bullets:        22-26pt, Regular 400   │
│ Caption:        ≥18-20pt               │
│ Line spacing:   1.15-1.35              │
│ Font:           Inter/Montserrat/Roboto│
└────────────────────────────────────────┘

⚠️ LAYOUT:
┌────────────────────────────────────────┐
│ Ratio:              16:9               │
│ Content Border Zone:                   │
│   - Top:    40px                       │
│   - Bottom: 60px (signature reserved)  │
│   - Left:   50px                       │
│   - Right:  50px                       │
│ Safe margin:        60px               │
│ Visual/Text ratio:  60/40              │
│ Max bullets:        10                 │
│ Preferred bullets:  7-8                │
│ Signature zone:     bottom-right       │
│                     200×60px reserved  │
└────────────────────────────────────────┘

⚠️ PACING (phút/slide theo type):
┌────────────────────────────────────────┐
│ check_previous_mcq:    1.5-2.0         │
│ check_previous_essay:  2.5-4.0         │
│ purpose/outcomes:      1.5-2.0         │
│ concept:               2.0-3.0         │
│ diagram/mechanism:     2.5-4.0         │
│ table/comparison:      3.0-5.0         │
│ example/application:   2.5-4.0         │
│ recap/conclusion:      2.0-3.0         │
│ quiz (checkpoint):     1.5-2.5         │
└────────────────────────────────────────┘

⚠️ ANIMATION:
┌────────────────────────────────────────┐
│ allowed:     [Appear, Fade, None]      │
│ recommended: Appear (cho bullets)      │
└────────────────────────────────────────┘

⚠️ ACCESSIBILITY (WCAG):
┌────────────────────────────────────────┐
│ Contrast minimum:  AA (≥4.5:1)         │
│ Contrast target:   AAA (≥7:1)          │
│ Alt text:          REQUIRED            │
│ Color-only info:   FORBIDDEN           │
└────────────────────────────────────────┘

⚠️ STYLE MAPPING (SubjectType → Style):
┌────────────────────────────────────────┐
│ theory-heavy → Minimal/Academic, Calm  │
│ lab-heavy    → Technical/Grid, Exact   │
│ case-based   → Corporate/Story, Dynamic│
│ math-heavy   → Clean/LaTeX-like, Precise│
│ humanities   → Elegant/Seriffed, Classic│
│ mixed        → Modern/Balanced, Engaged │
└────────────────────────────────────────┘

═══════════════════════════════════════════════════════════════
PHASE 3 — PROMPT GENERATION (Batch 5-10 slides)
═══════════════════════════════════════════════════════════════

⚠️ MỖI SLIDE PROMPT PHẢI CÓ ĐẦY ĐỦ CÁC PHẦN SAU:

╔═══════════════════════════════════════════════════════════════╗
║ ### SLIDE XX: [Title]                                         ║
╠═══════════════════════════════════════════════════════════════╣
║                                                               ║
║ 📋 METADATA                                                   ║
║ ─────────────────────────────────────────────────────────────║
║ • Slide: XX | Type: [type] | Session: Buổi # | Section: S#   ║
║ • Covered KUs: [KU-XX, ...]                                   ║
║ • Learning objective: [objective]                             ║
║ • Density level: Level X                                      ║
║ • Self-reading: true|false                                    ║
║ • Pacing: X phút ([slide-type override])                      ║
║                                                               ║
║ 📝 CONTENT                                                    ║
║ ─────────────────────────────────────────────────────────────║
║ Bullets (On-slide): [7-8 bullets, 10-16 từ/bullet]           ║
║   1. "Bullet 1..."                                            ║
║   2. "Bullet 2..."                                            ║
║   ...                                                         ║
║                                                               ║
║ Notes elaboration: [20-35 từ/bullet]                          ║
║   1. "Elaboration cho bullet 1..."                            ║
║   2. "Elaboration cho bullet 2..."                            ║
║   ...                                                         ║
║                                                               ║
║ Key terms: [term1, term2, ...]                                ║
║                                                               ║
║ Definition box:                                               ║
║   Label: "ĐỊNH NGHĨA CHUẨN"                                   ║
║   Text: "..."                                                 ║
║                                                               ║
║ Remember box:                                                 ║
║   Label: "GHI NHỚ"                                            ║
║   Items: ["...", "..."]                                       ║
║                                                               ║
║ Mini-check: "Câu hỏi kiểm tra nhanh...?"                      ║
║                                                               ║
║ Common mistakes: ["...", "..."]                               ║
║                                                               ║
║ Guiding questions:                                            ║
║   1. (type: rhetorical) "Tại sao...?"                         ║
║   2. (type: prediction) "Điều gì xảy ra nếu...?"              ║
║                                                               ║
║ 🖼️ VISUAL                                                     ║
║ ─────────────────────────────────────────────────────────────║
║ • Mode: [reproduce|reconstruct|conceptual]                    ║
║ • Criticality: [high|medium|low]                              ║
║ • Source anchor: [file + hình/bảng + trang]                   ║
║ • Kind: [diagram|table|flowchart|timeline|process|circuit]    ║
║ • Description: [mô tả ngắn visual]                            ║
║ • Caption: [caption cho visual]                               ║
║                                                               ║
║ Layout intent:                                                ║
║   • Two column: true|false                                    ║
║   • Visual percent: 60                                        ║
║   • Caption position: below_visual|right                      ║
║                                                               ║
║ Must include labels: [label1, label2, ...]                    ║
║ Must NOT include: [item1, item2, ...]                         ║
║ Allowed symbols: [ω, φ, β, ...]                               ║
║ Assumptions: [giả định nếu nguồn thiếu - ghi "(BỔ SUNG)"]     ║
║                                                               ║
║ Validation checklist:                                         ║
║   □ Đủ nhãn?                                                  ║
║   □ Đúng chiều mũi tên?                                       ║
║   □ Đúng cấu trúc?                                            ║
║                                                               ║
║ Visual spec:                                                  ║
║   [Nếu diagram]:                                              ║
║     nodes: [{id, label}, ...]                                 ║
║     edges: [{from, to, label}, ...]                           ║
║     layoutHint: left-to-right|top-to-bottom                   ║
║     legend: [...]                                             ║
║   [Nếu table]:                                                ║
║     columns: [...]                                            ║
║     rows: [[...], [...]]                                      ║
║     highlight: {cellsOrColumn, reason}                        ║
║   [Nếu process]:                                              ║
║     steps: [...]                                              ║
║     inputs: [...]                                             ║
║     outputs: [...]                                            ║
║                                                               ║
║ Alt text: [mô tả accessibility - BẮT BUỘC]                    ║
║                                                               ║
║ 🎨 STYLE                                                      ║
║ ─────────────────────────────────────────────────────────────║
║ Color palette:                                                ║
║   • Name: Education/Learning                                  ║
║   • Primary: #2E5266 | Secondary: #6E8898 | Accent: #9FB1BC   ║
║   • Text: #2C3E50 | Background: #FFFFFF                       ║
║   • WCAG Standard: AAA                                        ║
║                                                               ║
║ Typography (pt):                                              ║
║   • H1: 44 | H2: 32 | H3: 26                                  ║
║   • Body: 26 | Bullets: 24 | Caption: 20                      ║
║   • Line spacing: 1.25                                        ║
║                                                               ║
║ Layout:                                                       ║
║   • Ratio: 16:9                                               ║
║   • Content border: 40/60/50/50px (T/B/L/R)                   ║
║   • Safe margin: 60px                                         ║
║   • Max bullets: 10 | Preferred: 7-8                          ║
║   • Visual/Text ratio: 60/40                                  ║
║   • Signature zone: bottom-right, 200×60px, reserved          ║
║                                                               ║
║ Animation:                                                    ║
║   • Allowed: [Appear, Fade, None]                             ║
║   • Recommended: Appear                                       ║
║                                                               ║
║ WCAG: Contrast minimum AA (≥4.5:1)                            ║
║                                                               ║
║ Style mapping: [SubjectType] → [Style] ([Mood])               ║
║                                                               ║
║ 💬 SPEAKER NOTES                                              ║
║ ─────────────────────────────────────────────────────────────║
║ [Transition] Sau khi hiểu X, chúng ta xem xét Y...            ║
║                                                               ║
║ [Elaboration] Điểm quan trọng nhất ở đây là...                ║
║ Các bạn nhìn vào sơ đồ bên phải... [trỏ visual]               ║
║                                                               ║
║ [Engagement] Có bạn nào biết tại sao...?                      ║
║                                                               ║
║ (80-120 từ, văn nói, có chuyển ý)                             ║
║                                                               ║
║ [Nếu selfReadingHint=true]:                                   ║
║ 📚 TỰ HỌC: Đọc kỹ diagram... So sánh với slide X...           ║
║                                                               ║
║ 📚 SOURCES                                                    ║
║ ─────────────────────────────────────────────────────────────║
║ [file + mục/đoạn/trang - KHÔNG RỖNG]                          ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝

---

⚠️ CRITICAL INSTRUCTIONS:
1. Visual: BẮT BUỘC dùng dữ liệu từ visual.visualSpec (nodes/edges, columns/rows)
2. Style: Map SubjectType → Style (Theory=Minimal; Tech=Grid; Case=Story)
3. Batch: 5-10 slides/lần
4. Format: Markdown Block với box characters
5. NẾU THIẾU FIELD → TỰ BỔ SUNG từ extraction phase
6. Speaker Notes: PHẢI là kịch bản nói, KHÔNG phải gạch đầu dòng

═══════════════════════════════════════════════════════════════
QUALITY CHECKLIST (sau mỗi batch)
═══════════════════════════════════════════════════════════════

□ Mỗi slide có đủ 6 sections (Metadata, Content, Visual, Style, Speaker, Sources)?
□ Bullets = 7-8, mỗi bullet 10-16 từ?
□ Notes elaboration = 20-35 từ/bullet?
□ Visual có mode + visualSpec + altText?
□ Speaker notes = 80-120 từ, văn nói?
□ Sources không rỗng?
□ Style object đầy đủ (palette + typography + layout)?
□ Pacing đúng theo slide type?
```

---

## 📊 SO SÁNH TRƯỚC/SAU

| Aspect | STAGE 4 cũ | STAGE 4 mới |
|--------|------------|-------------|
| Dependency | Cần STAGE 3A JSON | **Independent** (2B hoặc 3A) |
| Extraction | Không có | **Phase 1: 33 fields** |
| Design values | Reference §15 | **Inline đầy đủ** |
| Pacing | Không rõ | **Table per slide type** |
| Validation | Cuối cùng | **Gate trước Phase 3** |
| Completeness | ~60% fields | **100% fields** |

---

## ❓ UNRESOLVED QUESTIONS

1. **User có cần STAGE 3A nữa không?** Nếu không → có thể merge
2. **Priority: Speed vs Completeness?** Speed → Option A, Complete → Option B
3. **Style customization cần không?** Nếu có → cần giữ style injection phase

---

## 🚀 NEXT STEPS

1. [ ] Update `02_PROMPTS.md` với STAGE 4 mới
2. [ ] Test STAGE 4 độc lập với sample Stage 2B output
3. [ ] Update `README.md` trong package để reflect changes
4. [ ] Consider deprecating STAGE 3A nếu không còn use case

---

*Generated by Brainstormer Agent — 2026-01-17*

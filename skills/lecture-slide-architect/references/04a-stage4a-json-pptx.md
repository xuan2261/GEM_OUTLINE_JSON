# Stage 4A — Universal JSON, Local PPTX/HTML Build (`json2slides`) & `ppt-master` Export (v6.1.1)

> **OUTPUT BRANCH A (MUTUALLY EXCLUSIVE):** Use this reference ONLY for **Stage 4A Universal JSON** targeting `json2slides` (PPTX + zero-CDN offline HTML), `json2slides export --target ppt-master`, or `scripts/build_pptx_mini.py` (when verified on disk). Uses the **25 canonical §9 slide types** and `assets/slide-schema.json`. **NEVER** mix this schema with legacy Stage 4B Banana JSON (`references/04b-stage4b-banana-google-slides.md`).

---

## 1. Pre-Check, Root `defaultStyle` & 5 Anti-Slop Quality Gates (v6.1.1)

- **Coverage Gate (BẮT BUỘC):** Chỉ xuất JSON sau khi **`Pending KU = 0`**. Nếu `Pending > 0` → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.
- **Full Staged vs Fast Track 45m:**
  - Khuyên dùng **Full Staged Pipeline** (`Stage 1 → 2A → 2B → 4A`) để đảm bảo chiều sâu sư phạm tối đa; khi user yêu cầu `full stage` / `từng stage`, BẮT BUỘC dừng sau mỗi stage chờ duyệt.
  - **Fast Track 45m (`<= 15` slides, tùy chọn):** Xuất trọn 1 buổi trong 1 shot bọc trong `{ "deckName": "...", "theme": "education", "defaultStyle": {...}, "slides": [...] }`. Nếu UI web bị cắt giữa chừng, dùng `RESUME FROM SLIDE X`.
  - **Multi-Session / 90m (`> 15` slides):** Chia lô **`3–5` slides/lô** bọc trong `{ "defaultStyle": {...}, "slides": [...] }` với `slideNumber` tăng liên tiếp, dừng chờ `CONTINUE` / `TIẾP TỤC` theo Batching Protocol rồi ghép bằng `json2slides merge`.
- **Cơ chế tiết kiệm token đúng cách (KHÔNG cắt xén nội dung sư phạm!):**
  - Khai báo **`theme`** (`"education"`, `"dark"`, `"corporate"`, `"modern"`, `"nature"`, `"minimal"`, `"engineering"`) và **`defaultStyle`** (`defaultStyle.typographyPt`, `defaultStyle.layout.ratio`) **1 lần ở root** thay vì lặp `style` trên từng slide — đây mới là cách tiết kiệm ~28% token schema (per-slide `style` vẫn hỗ trợ làm override).
  - `notesElaboration` là tùy chọn trong Stage 4A JSON khi `speakerNotes` (`80–120` từ văn nói) đã diễn giải đầy đủ mọi bullet.
  - **CẤM CẮT XÉN CHIỀU SÂU SƯ PHẠM:** **KHÔNG BAO GIỜ** xóa sạch `definitionBox`, `rememberBox`, `visual.caption`, `keyTerms`, `commonMistakes` hay copy-paste `renderDescription === description` để "tiết kiệm token"! Chỉ lược bỏ các field thực sự không áp dụng cho slide đó thay vì điền `"N/A"`.
- **Ràng buộc cứng & 5 Luật Anti-Slop (16 Automated Linter Checks):**
  1. **Enums:** `type` ∈ 25 canonical §9 types (KHÔNG `_2`, tránh legacy `content`/`action`/`conclusion`); `visual.kind` ∈ 11 canonical kinds (NEVER `icon`).
  2. **Visual Lock & Anti-CopyPaste (#14):** 1 visual + `altText` trên 100% slide; compact `visualSpec` (hoặc `mermaidExport.code`) BẮT BUỘC cho 9 structured kinds (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`); `>= 40%` academic visual kinds (`>= 5` slides); **`visual.renderDescription` PHẢI khác biệt hoàn toàn với `visual.description` và `visual.altText`** (cấm copy-paste 1 câu!).
  3. **Zero AI Meta-Talk (#15):** **CẤM TUYỆT ĐỐI** các câu thanh minh AI (`"theo giáo án"`, `"dẫn theo giáo án"`, `"nêu trong giáo án"`, `"trình bày trong giáo án"`, `"tái dựng theo hình nguồn"`, `"không phải giới hạn chung"`) trong `title`, `subtitle`, `bulletsOnSlide`, hoặc `visual.caption` — chỉ đặt lưu ý phạm vi trong `speakerNotes`.
  4. **Right-Sized Bullets:** Visual-heavy `slide.type`s (`diagram`, `table`, `comparison`, `mechanism`, `workflow`) OR bất kỳ canonical core slide nào mang academic `visual.kind` (`diagram`, `flowchart`, `circuit`, `chart`, `timeline`, `tree`, `table`, `comparison`, `process`, `equation`) dùng **`2–4` bullets sắc gọn** *(lint `2–5`, cấm nhồi bullet độn)*; Text-led Core/Closing dùng **`3–5` bullets** *(lint `3–6`)*; 13 `LEVEL_1_TYPES` dùng `0–6` (`0–3` pref. trên `title`/`hook`/`section`/`session_divider`/`references`/`appendix`); `10–16` từ (`<= 20` max).
  5. **Pedagogical Depth & Layout Diversity (#16):** **`>= 25%` slide Core/Closing** (tối thiểu **`2` slides** trên full deck **`>= 6` slides**) BẮT BUỘC có `definitionBox` hoặc `rememberBox`; **`>= 50%` slide visual** BẮT BUỘC có `visual.caption` học thuật thực chất; xoay vòng **`>= 4` layout archetypes** (`hero-cover`, `visual-dominant`, `content-split`, `comparison-split`, `cards-grid`, `quiz-card`, tối đa 2 slide liên tiếp cùng layout, cấm lặp `"KIẾN THỨC TRỌNG TÂM"`); tương phản khung/viền **`>= 3:1`** + **3 màu nhấn ngữ nghĩa** (`#D97706` Signal Amber, `#0F766E` Feedback Teal, `#DC2626` Alert Crimson).
  6. **Notes, Sources & KUs:** `speakerNotes` `80–120` từ văn nói (`>= 60` min) có chuyển ý; `sources` không rỗng (trừ `title`, `session_divider`); `coveredKUs` không rỗng trên 9 Core types; `>= 10%` `selfReadingHint`, `>= 30%` `guidingQuestions`.

---

## 2. Universal JSON Schema (§16.1 — v6.1.1 Root `defaultStyle`)

Khớp 100% với machine-readable schema tại `assets/slide-schema.json` (dùng chuẩn `defaultStyle.typographyPt` và `defaultStyle.layout.ratio`; alias `typography` / `aspectRatio` vẫn được chấp nhận khi đọc):

```json
{
  "deckName": "Tên Bài Giảng",
  "theme": "education",
  "defaultStyle": {
    "colorPalette": {
      "name": "Education/Learning",
      "primary": "#2E5266",
      "secondary": "#6E8898",
      "accent": "#9FB1BC",
      "text": "#2C3E50",
      "background": "#FFFFFF",
      "wcagStandard": "AAA"
    },
    "typographyPt": { "h1": 44, "h2": 32, "h3": 26, "body": 26, "bullets": 24, "caption": 20, "lineSpacing": 1.25 },
    "layout": {
      "ratio": "16:9",
      "marginPx": 30,
      "maxBullets": 6,
      "preferredBullets": "2–4 visual / 3–5 core",
      "visualTextRatio": "60/40",
      "signatureOverlay": { "enabled": false, "position": "bottom-right", "heightPx": 24 }
    }
  },
  "slides": [
    {
      "slideNumber": 1,
      "title": "...",
      "type": "title|hook|outcomes|agenda|session_divider|check_previous_essay|check_previous_mcq|purpose|section|concept|diagram|table|comparison|mechanism|example|application|tool|workflow|exercise|quiz|recap|conclusion_guidance|summary|references|appendix",
      "session": "Buổi 1",
      "section": "S1",
      "coveredKUs": ["KU-01", "KU-02"],
      "objective": "...",
      "selfReadingHint": false,
      "bulletsOnSlide": ["... (10–16 từ; 2–4 visual-heavy; 3–5 Core/Closing thiên chữ; 0–6 [0–3 pref.] cho 13 Level 1 types; ZERO AI meta-talk)"],
      "densityLevel": 2,
      "definitionBox": { "label": "ĐỊNH NGHĨA CHUẨN", "text": "..." },
      "rememberBox": { "label": "GHI NHỚ", "items": ["..."] },
      "keyTerms": ["...", "..."],
      "miniCheck": { "question": "...", "answer": "...", "hint": "..." },
      "commonMistakes": ["..."],
      "guidingQuestions": [
        {
          "type": "rhetorical|prediction|reflection|comparison|application|critical|connection|curiosity|deeper",
          "question": "Tại sao...?",
          "purpose": "Dẫn dắt vào khái niệm",
          "timing": "before_explain|after_diagram|before_recap"
        }
      ],
      "visual": {
        "mode": "reproduce|reconstruct|conceptual",
        "criticality": "high|medium|low",
        "sourceAnchor": "Tên file – Hình/Bảng/Mục – trang …",
        "kind": "diagram|table|flowchart|timeline|process|image|circuit|comparison|tree|list|text",
        "description": "...",
        "renderDescription": "DIAGRAM TYPE:... NODES:... CONNECTIONS:... STYLE (Signal Amber #D97706 / Feedback Teal #0F766E / Alert Crimson #DC2626)... LABELS:... (MUST be distinct from description & altText)",
        "altText": "...",
        "caption": "... (required on >=50% visual slides; zero meta-talk)",
        "layoutIntent": { "twoColumn": true, "visualPercent": 65, "captionPosition": "below_visual" },
        "mustIncludeLabels": ["..."],
        "mustNotInclude": ["..."],
        "visualSpec": {
          "diagram": { "nodes": [{"id": "N1", "label": "..."}], "edges": [{"from": "N1", "to": "N2", "label": "..."}], "layoutHint": "LR" }
        }
      },
      "speakerNotes": "... (80–120 từ văn nói tự nhiên có chuyển ý; mọi lưu ý phạm vi giáo án đặt tại đây)",
      "sources": ["Tên file – mục/đoạn/trang"],
      "pacing": { "suggestedMinutes": 3.0, "basis": "slide-type override" }
    }
  ]
}
```
*(Ghi chú: `notesElaboration`, per-slide `style`, `animation`, `wcag`, `mermaidExport`, `selfReadingNote` là tùy chọn; `definitionBox`/`rememberBox` bắt buộc đạt `>= 25%` Core/Closing, tối thiểu `2` slides trên deck `>= 6` slides.)*

---

## 3. Course Metadata & Quality Report (§16.2)

Xuất sau deck (hoặc sau lô cuối Stage 4A / cuối Stage 2B nếu dừng tại outline).

### 3.1 Course Metadata JSON
```json
{
  "courseName": "...",
  "lectureTitle": "...",
  "academicLevel": "Đại học",
  "language": "vi",
  "subjectType": "theory-heavy|lab-heavy|case-based|math-heavy|humanities|mixed",
  "detailLevel": "High|Medium|Low",
  "timePlan": {
    "totalPeriods": 8,
    "periodMinutes": 45,
    "periodsPerSession": 1,
    "sessionsCount": 8,
    "sessionMinutes": 45,
    "totalMinutes": 360,
    "minutesPerSlideBase": 3.0,
    "typePacingOverridesEnabled": true,
    "coreSlidesTime": 80
  },
  "sessionTemplate": {
    "enabled": true,
    "requiredPartsPerSession": ["check_previous_essay", "check_previous_mcq", "purpose", "core_content", "conclusion_guidance"],
    "checkPreviousOrder": "essay_first",
    "checkPreviousSlidesPerSession": 2,
    "sessionTimeBudget": { "checkPrevious": "6–8m", "purpose": "2–3m", "core": "28–32m", "conclusion": "4–5m" }
  },
  "assessmentFormat": {
    "checkPrevious": { "essayPerSession": "1", "mcqPerSession": "2–3", "order": "essay_before_mcq" }
  },
  "bulletMode": {
    "twoTierEnabled": true,
    "onSlideWordsTarget": "10–16",
    "visualHeavyBulletsTarget": "2–4",
    "textCoreBulletsTarget": "3–5",
    "notesElaborationOptionalInStage4A": true,
    "longBulletsOnSlide": false
  },
  "slideSizing": {
    "userTargetSlides": null,
    "kuCount": 45,
    "baseSlidesKU": 68,
    "overheadSlides": 34,
    "coreSlidesTime": 80,
    "sessionSlideCap": { "target": "10–15/buổi 45p", "hardCap": 18 },
    "finalSlides": 114,
    "rationale": "8 tiết = 8 buổi × 45p (coreMinutes=30p/buổi); NeedKU=102, NeedTime=114, SoftCap=120, HardCap=144 → FinalN=114 (~14.25 slides/buổi)"
  },
  "designSystem": {
    "theme": "education",
    "rootDefaultStyleEnabled": true,
    "palette": { "name": "Education/Learning", "primary": "#2E5266", "secondary": "#6E8898", "accent": "#9FB1BC", "text": "#2C3E50", "background": "#FFFFFF" },
    "semanticAccents": { "signalAmber": "#D97706", "feedbackTeal": "#0F766E", "alertCrimson": "#DC2626" },
    "typography": { "h1": "40–46pt", "h2": "30–34pt", "h3": "24–26pt", "body": ">=26pt", "bullets": ">=22–24pt", "caption": ">=18–20pt" },
    "layout": {
      "ratio": "16:9",
      "marginPx": 30,
      "visualTextRatio": "60/40",
      "minArchetypesPerDeck": 4,
      "maxConsecutiveSameLayout": 2,
      "cardBorderMinContrast": ">=3:1",
      "diagramTableMinRatio": ">=40%",
      "signatureOverlay": { "enabled": false, "position": "bottom-right", "heightPx": 24 }
    },
    "accessibility": { "wcag": "AA>=4.5:1 (preferred AAA)", "altTextRequired": true }
  },
  "glossaryLock": { "enabled": true, "glossaryIncluded": true },
  "framework": { "opening": "Hook+Outcomes", "core": "EDER" },
  "coveragePolicy": { "kuList": true, "coverageMatrix": true, "gatePendingMustBeZeroBeforeJSON": true },
  "selfReadingPolicy": { "enabled": true, "minRatio": ">=10%", "requiresSpeakerNotes": true },
  "guidingQuestionsPolicy": { "enabled": true, "minRatio": ">=30%" }
}
```

### 3.2 Quality Report Checklist (Markdown — 16 Automated Linter Checks)
```markdown
- [ ] Time extraction & Sizing: có/không? (totalPeriods, periodMinutes=45, periodsPerSession=1, BaseSlidesKU, NeedKU, CoreSlidesTime, NeedTime, FinalN)
- [ ] Session slide cap: 10–15 slides/buổi 45p (hard cap <= 18; 90p opt-in: 20–30, cap <= 35): OK?
- [ ] Session template (Buổi 2+): 1 check_previous_essay TRƯỚC → 1 check_previous_mcq SAU + 1 purpose + 6–11 Core + 1 conclusion_guidance?
- [ ] Canonical enums: 100% dùng 25 types (§9) và 11 visual.kind?
- [ ] Coverage Gate: Pending KU = 0?
- [ ] Visual Lock & Anti-CopyPaste (#14): 100% slide có 1 visual + altText; >= 40% academic kinds; có compact visualSpec cho 9 structured kinds; renderDescription KHÁC BIỆT hoàn toàn với description & altText?
- [ ] Zero AI Meta-Talk (#15): 0 cụm "theo giáo án" / "nêu trong giáo án" / "trình bày trong giáo án" / "tái dựng theo hình nguồn" / "không phải giới hạn chung" trên title/subtitle/bullets/caption?
- [ ] Right-Sized Bullets & Optionals: 2–4 (lint 2–5) visual-heavy (`slide.type` `diagram`/`table`/`comparison`/`mechanism`/`workflow` hoặc academic `visual.kind`); 3–5 (lint 3–6) text-led Core/Closing; 0–6 (0–3 pref.) 13 L1 types; 10–16 từ (<=20 max); không "N/A"?
- [ ] Pedagogical Depth & Layout Diversity (#16): >= 25% Core/Closing (min 2 trên full deck >= 6) có definitionBox/rememberBox; >= 50% visual slides có caption thực chất; xoay vòng >= 4 layout archetypes (max 2 liên tiếp, không lặp "KIẾN THỨC TRỌNG TÂM")?
- [ ] Speaker notes: 80–120 từ văn nói tự nhiên có chuyển ý (>=60w min), giữ mọi lưu ý phạm vi giáo án tại đây?
- [ ] Root `defaultStyle` (`typographyPt`, `layout.ratio: "16:9"`, `marginPx: 30`, Bullets >=22pt, `signatureOverlay.enabled: false`, card/border >=3:1, 3 semantic accents #D97706/#0F766E/#DC2626, WCAG AA >=4.5:1): OK?
- [ ] Sources không rỗng (trừ title/session_divider); Glossary lock (`firstSlideNumber` chuẩn); >=10% selfReadingHint; >=30% guidingQuestions: OK?
```

---

## 4. Stage 4A Prompt Template

```text
RUN STAGE 4A.

⚠️ PRE-CHECK (COVERAGE GATE): Pending KU = 0? Nếu Pending > 0 → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.

Xuất UNIVERSAL JSON v6.1.1 theo `assets/slide-schema.json`:
- Đặt `theme` và `defaultStyle` (`typographyPt`, `layout.ratio: "16:9"`, `marginPx: 30`) 1 lần ở root (KHÔNG lặp `style` trên từng slide trừ khi override). Root `defaultStyle` tiết kiệm token schema — KHÔNG BAO GIỜ cắt bỏ `definitionBox`/`rememberBox`, `visual.caption`, hay copy-paste `renderDescription`!
- Nếu 1 buổi 45p (<=15 slides): xuất trọn 1 lần (nếu bị cắt, dùng `RESUME FROM SLIDE X`). Nếu >15 slides: chia lô 3–5 slides/lô theo BATCHING PROTOCOL rồi ghép bằng `json2slides merge`.
- Ràng buộc cứng (16 automated linter checks & 5 Anti-Slop Rules): 25 canonical `type`, 11 `visual.kind`, compact `visualSpec` cho 9 structured kinds, `visual.altText` bắt buộc, `renderDescription` KHÁC `description`/`altText`, ZERO AI meta-talk trên mặt slide, `2–4` (lint `2–5`) bullets trên visual-heavy / `3–5` (lint `3–6`) trên Core/Closing thiên chữ, `>= 25%` Core/Closing (min 2 trên full deck `>= 6`) có `definitionBox`/`rememberBox`, `>= 50%` visual có `caption`, `speakerNotes` 80–120 từ văn nói, `sources` không rỗng (trừ title/session_divider), `coveredKUs` trên 9 core types, không ghi "N/A".

SAU DECK / LÔ CUỐI, XUẤT THÊM: 1. COURSE METADATA JSON · 2. QUALITY REPORT CHECKLIST (16 CHECKS).
```

---

## 5. Local Verification, PPTX/HTML Build & `ppt-master` Export

Khi chạy trong môi trường agent có shell và Node 22 (Claude Code, Codex CLI, Antigravity, Gemini CLI):

1. **Strict Lint & Self-Repair (`<= 3` vòng tới exit `0`):**
   ```bash
   node scripts/lint-gem-output.mjs deck.json --strict --json [--session-minutes 45|90]
   ```
   Kiểm tra đủ **16 automated linter checks**: 13 cổng cấu trúc cốt lõi — (1) canonical `type`, (2) canonical `visual.kind`, (3) compact `visualSpec` / `mermaidExport.code` cho 9 structured kinds, (4) `>= 40%` academic visual ratio (deck `>= 5` slides), (5) thứ tự `check_previous_essay` → `check_previous_mcq`, (6) `sources` không rỗng (trừ `title`/`session_divider`), (7) `visual.altText` không rỗng, (8) `marginPx === 30` (từ root `defaultStyle` hoặc slide `style`), (9) Right-Sized Bullets (`2–5` visual-heavy, `3–6` text-led Core/Closing, `0–6` 13 `LEVEL_1_TYPES`), (10) độ dài bullet (`<= 20` từ), (11) `speakerNotes` (`>= 60` từ, mục tiêu `80–120`), (12) `coveredKUs` trên 9 core types, (13) `session-slide-cap` (`<= 15`/`<= 18` cho 45p; `<= 30`/`<= 35` cho 90p) — cộng **3 cổng chất lượng Anti-Slop v6.1.1**: **(14) Anti-CopyPaste Visual** (`renderDescription` phải khác `description` và `altText`), **(15) Anti-Meta-Filler** (cấm `"theo giáo án"`, `"nêu trong giáo án"`, `"trình bày trong giáo án"`, `"tái dựng theo hình nguồn"` trên mặt slide), và **(16) Pedagogical & Layout Richness** (`>= 25%` Core/Closing [min 2 trên full deck `>= 6`] có `definitionBox`/`rememberBox`, `>= 50%` visual slides có `caption`).
2. **Merge các batch Stage 4A (nếu chia lô `> 15` slides):**
   ```bash
   node dist/cli.js merge batch-01.json batch-02.json -o deck.json --name "Tên Bài Giảng" --strict
   ```
   *(Nếu chưa build `dist/`, chạy `npm run build` trước.)*
3. **Convert sang PowerPoint (`.pptx`), Zero-CDN Offline HTML (`.html`), hoặc cả hai:**
   ```bash
   node dist/cli.js convert deck.json --strict --format pptx -o output.pptx
   node dist/cli.js convert deck.json --strict --format html -o slides.html
   node dist/cli.js convert deck.json --strict --format both -o output
   ```
   - **Native Vector SVG & Rasterized PPTX Images:** `json2slides` dựng sơ đồ từ `visualSpec` với bảng native `addTable`, xoay vòng `>= 4` bố cục thực thụ + 3 màu nhấn ngữ nghĩa, và xuất HTML offline tự chứa khóa SHA-256 CSP.
   - Tùy chọn: `-t <theme>` (`education|dark|corporate|modern|nature|minimal|engineering`), `--skip-visuals`, `--cache <dir>`, `-v`, xem thống kê qua `node dist/cli.js info deck.json`.
4. **Export sang `ppt-master` (Loose Composition — Zero Vendoring):**
   ```bash
   node dist/cli.js export deck.json --target ppt-master -o ppt-master-outline.md
   ```
   - Xuất dàn ý học thuật đã qua Coverage Gate (`Pending KU = 0`) + `renderDescription` + speaker notes thành file Markdown tương thích trực tiếp với workflow SVG/PPTX ngoài như `hugohe3/ppt-master` — kết nối lỏng lẻo qua định dạng chuẩn, **không vendor/bundle mã ngoài** vào repo.
5. **Python Zero-Internet Builder (`build_pptx_mini.py` — Honest Runtime Check Self-Contained):**
   - Skills-only Plugins (`capabilities: ["Read"]`) chỉ nạp tài liệu đọc, **KHÔNG tự động mount `build_pptx_mini.py` vào `/mnt/data/`**. Trước khi gọi Python trong Code Interpreter (ChatGPT Free 5-file Projects hoặc chat Plugin), **LUÔN kiểm tra tồn tại trên filesystem**:
     ```python
     import os
     builder_path = next((p for p in [
         "build_pptx_mini.py",
         "/mnt/data/build_pptx_mini.py",
         "skills/lecture-slide-architect/scripts/build_pptx_mini.py",
         "scripts/build_pptx_mini.py",
     ] if os.path.exists(p)), None)
     ```
   - **Khi `builder_path` CÓ trên disk** (ChatGPT Project đã upload `build_pptx_mini.py`, file đính kèm trong chat, hoặc local workspace): ghi `/mnt/data/deck.json` đạt 16 cổng rồi chạy:
     ```bash
     python3 "$builder_path" /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html --theme education
     ```
     Trả đủ 3 tệp (`deck.json`, `deck.pptx`, `slides.html` strict SHA-256 CSP `default-src 'none'`) và nhắc tải ngay trước khi Code Interpreter *idle timeout*.
   - **Khi `builder_path` KHÔNG có trên disk:** **TUYỆT ĐỐI KHÔNG tự viết script `python-pptx` hay HTML builder tạm bợ (ad-hoc) khi `build_pptx_mini.py` vắng mặt — kể cả khi có thông báo trước cho người dùng!** Báo rõ ngay từ Lượt 1 (Turn 1) cho Skills-only Plugin để chọn 1 trong 2 lối ra: **(a)** xuất `Universal.json` v6.1.1 hợp lệ để chạy cục bộ `json2slides` hoặc upload `build_pptx_mini.py` vào Project/chat; HOẶC **(b)** chuyển sang **Design-Ready Deck Brief** (`04b`) cho plugin thiết kế slide ngoài.

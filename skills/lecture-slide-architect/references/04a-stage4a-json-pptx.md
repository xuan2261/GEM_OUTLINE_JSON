# Stage 4A — Universal JSON & Local PPTX Build (`json2slides`)

> **OUTPUT BRANCH A (MUTUALLY EXCLUSIVE):** Use this reference ONLY for **Stage 4A Universal JSON** targeting `json2slides` PPTX generation (uses the **25 canonical §9 slide types** and `assets/slide-schema.json`). **NEVER** mix this schema with Stage 4B Banana JSON (`references/04b-stage4b-banana-google-slides.md`).

---

## 1. Pre-Check & Batch Wrapper Format

- **Coverage Gate (BẮT BUỘC):** Chỉ xuất JSON sau khi Stage 2B hoàn tất và **`Pending KU = 0`**. Nếu `Pending > 0` → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.
- **Batch Wrapper chuẩn:** Mỗi lô **`3–5` slides** bọc trong `{ "slides": [ ... ] }` với `slideNumber` tăng liên tiếp (`1..5`, `6..10`, …). Dừng sau mỗi batch theo Batching Protocol chờ `CONTINUE` / `TIẾP TỤC`.
- **Ràng buộc cứng mỗi slide:**
  - `type`: đúng 1 trong 25 canonical §9 types (KHÔNG bịa type, KHÔNG thêm hậu tố `_2`, tránh legacy `content`/`action`/`conclusion`).
  - `visual.kind`: đúng 1 trong 11 canonical kinds (`diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text`; NEVER `icon`); `visual.altText` bắt buộc không rỗng; `>= 40%` academic visual kinds cho deck `>= 5` slides.
  - `bulletsOnSlide`: `4–6` bullets (max `6`, `10–16` từ, `<= 20` từ max) cho Core/Closing Level 2–3; `0–6` (ưu tiên `0–3` trên `title`/`hook`/`section`/`session_divider`/`references`/`appendix`) cho 13 `LEVEL_1_TYPES` (`title`, `hook`, `outcomes`, `agenda`, `session_divider`, `check_previous_essay`, `check_previous_mcq`, `purpose`, `section`, `exercise`, `quiz`, `references`, `appendix`).
  - `speakerNotes`: `80–120` từ văn nói tự nhiên có chuyển ý (không rỗng, tối thiểu `>= 60` từ).
  - `sources`: mảng không rỗng cho mọi slide trừ `title` và `session_divider`.
  - `coveredKUs`: bắt buộc không rỗng trên mọi core content slide (`concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`).
  - `style`: bao gồm đầy đủ trong **MỌI** slide (`ratio: "16:9"`, `marginPx: 30`, `maxBullets: 6`, `preferredBullets: "4–6"`, `typographyPt`, `signatureOverlay.enabled: false` mặc định).
  - **Clean optionals:** Lược bỏ (omit) field tùy chọn không áp dụng (`definitionBox`, `rememberBox`, `miniCheck`, `commonMistakes`, `keyTerms` Level 1, `selfReadingNote` khi `selfReadingHint: false`, `mermaidExport`) — **KHÔNG** điền `"N/A"`.

---

## 2. Per-Slide Universal JSON Schema (§16.1)

Khớp 100% với machine-readable schema tại `assets/slide-schema.json`. Mỗi file batch bọc trong `{ "slides": [ <slide_object>, ... ] }`:

```json
{
  "slides": [
    {
      "slideNumber": 1,
      "title": "...",
      "type": "title|hook|outcomes|agenda|session_divider|check_previous_essay|check_previous_mcq|purpose|section|concept|diagram|table|comparison|mechanism|example|application|tool|workflow|exercise|quiz|recap|conclusion_guidance|summary|references|appendix",
      "session": "Buổi # (nếu >=2 buổi)",
      "section": "S#",
      "coveredKUs": ["KU-01", "KU-02"],
      "objective": "...",
      "selfReadingHint": false,
      "selfReadingNote": "(CHỈ ghi khi selfReadingHint=true; lược bỏ khi false)",
      "bulletsOnSlide": ["... (10–16 từ; 4–6 cho Core/Closing Level 2–3; 0–6 [ưu tiên 0–3 mở đầu/phân cách] cho 13 Level 1 types)"],
      "notesElaboration": ["... (20–35 từ diễn giải cho bullet 1)"],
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
        "renderDescription": "DIAGRAM TYPE:... NODES:... CONNECTIONS:... STYLE:... LABELS:...",
        "altText": "...",
        "caption": "...",
        "layoutIntent": { "twoColumn": true, "visualPercent": 60, "captionPosition": "below_visual" },
        "mustIncludeLabels": ["..."],
        "mustNotInclude": ["..."],
        "allowedSymbols": ["..."],
        "assumptions": ["..."],
        "validationChecklist": ["..."],
        "visualSpec": { "_purpose": "Documentation only", "diagram": { "nodes": [], "edges": [], "layoutHint": "left-to-right" } },
        "mermaidExport": { "type": "flowchart", "code": "graph LR...", "theme": "neutral", "renderFormat": "png" }
      },
      "speakerNotes": "... (80–120 từ văn nói tự nhiên có chuyển ý)",
      "sources": ["Tên file – mục/đoạn/trang"],
      "pacing": { "suggestedMinutes": 3.0, "basis": "slide-type override" },
      "style": {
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
          "preferredBullets": "4–6",
          "visualTextRatio": "60/40",
          "signatureOverlay": {
            "enabled": false,
            "position": "bottom-right",
            "heightPx": 24
          }
        }
      },
      "animation": { "allowed": ["Appear", "Fade", "None"], "recommended": "Appear" },
      "wcag": { "contrastMinimum": "AA (>=4.5:1)" }
    }
  ]
}
```

---

## 3. Course Metadata & Quality Report (§16.2)

Xuất sau lô cuối cùng của **Stage 4A** (hoặc ở cuối **Stage 2B** nếu dừng tại outline).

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
    "checkPrevious": {
      "essayPerSession": "1",
      "mcqPerSession": "2–3",
      "order": "essay_before_mcq"
    }
  },
  "bulletMode": {
    "twoTierEnabled": true,
    "onSlideWordsTarget": "10–16",
    "notesElaborationWordsTarget": "20–35",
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
    "rationale": "8 tiết = 8 buổi × 45p (coreMinutes=30p/buổi); NeedKU=102, NeedTime=114, SoftCap=120, HardCap=144 → FinalN=114 (~14.25 slides/buổi, đạt chuẩn 10–15, <=18)"
  },
  "designSystem": {
    "palette": { "name": "Education/Learning", "primary": "#2E5266", "secondary": "#6E8898", "accent": "#9FB1BC", "text": "#2C3E50", "background": "#FFFFFF" },
    "typography": { "h1": "40–46pt", "h2": "30–34pt", "h3": "24–26pt", "body": ">=26pt", "bullets": ">=22–24pt", "caption": ">=18–20pt" },
    "layout": {
      "ratio": "16:9",
      "marginPx": 30,
      "visualTextRatio": "60/40",
      "diagramTableMinRatio": ">=40%",
      "signatureOverlay": { "enabled": false, "position": "bottom-right", "heightPx": 24 }
    },
    "animation": { "allowed": ["Appear", "Fade", "None"] },
    "accessibility": { "wcag": "AA>=4.5:1 (preferred AAA)", "altTextRequired": true }
  },
  "glossaryLock": { "enabled": true, "glossaryIncluded": true },
  "framework": { "opening": "Hook+Outcomes", "core": "EDER" },
  "coveragePolicy": { "kuList": true, "coverageMatrix": true, "gatePendingMustBeZeroBeforeJSON": true },
  "densityPolicy": { "densityLadder": true, "noLargeBlankAreas": true, "visualDominant": true, "maxBullets": 6, "preferredBullets": "4–6", "level1Bullets": "0–6 (0–3 preferred)" },
  "selfReadingPolicy": { "enabled": true, "minRatio": ">=10%", "requiresSpeakerNotes": true },
  "guidingQuestionsPolicy": { "enabled": true, "minRatio": ">=30%", "types": ["rhetorical", "prediction", "reflection", "comparison", "application", "critical", "connection", "curiosity", "deeper"] }
}
```

### 3.2 Quality Report Checklist (Markdown)
```markdown
- [ ] Time extraction: có/không? (nêu totalPeriods, periodMinutes=45, periodsPerSession=1, sessionsCount nếu có)
- [ ] Pacing assumptions present (~3.0 phút/slide mặc định + overrides): OK?
- [ ] Session slide cap: 10–15 slides/buổi 45 phút (1 tiết, hard cap <= 18/buổi; ghi đè 90p: 20–30, cap <= 35): OK?
- [ ] Session template: mỗi buổi 45p (từ Buổi 2) có 2 slides Check-Previous (1 Essay TRƯỚC 4–5p → 1 MCQ SAU 2–3p) + 1 purpose (2–3p) + 6–11 Core (28–32p) + 1 conclusion_guidance (4–5p)?
- [ ] Canonical types: 100% slide dùng đúng 25 types (§9) và 11 visual.kind?
- [ ] Session time budget shown per session (tổng 45 phút/buổi): OK?
- [ ] Slide sizing: UserTarget vs NeedKU vs NeedTime vs FinalN
- [ ] Coverage Gate: Pending KU = 0?
- [ ] 1 idea/slide: OK?
- [ ] Visual coverage: 100% slide có 1 visual chính; >= 40% academic visual kinds (diagram/table/flowchart/timeline/process/circuit/comparison/tree): OK?
- [ ] Bullets/slide: 4–6 (max 6) cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách/tham khảo/phụ lục) cho 13 Level 1 types; lược bỏ field tùy chọn (không "N/A"): OK?
- [ ] Bullet Two-tier: on-slide 10–16 từ (<=20 max) + notes 20–35 từ: OK?
- [ ] Speaker notes: 80–120 từ văn nói tự nhiên có chuyển ý (>=60w min): OK?
- [ ] Font min: H1 40–46, H2 30–34, Body>=26, Bullets>=22–24, Caption>=18–20: OK?
- [ ] Accent usage (không làm chữ nhỏ) & WCAG AA (>=4.5:1): OK?
- [ ] AltText (BẮT BUỘC) cho mọi visual; visualSpec (tùy chọn/khuyến nghị, documentation-only) khi cần kiểm chứng cấu trúc: OK?
- [ ] Sources present (không rỗng) cho mọi slide trừ title/session_divider: OK?
- [ ] Glossary lock consistency: OK?
- [ ] Safe Zone: uniform margin 30px all sides; signatureOverlay.enabled=false mặc định: OK?
- [ ] Self-Reading Slides: >= 10% slides có selfReadingHint=true: OK?
- [ ] Guiding Questions: >= 30% slides có guidingQuestions: OK?
```

---

## 4. Stage 4A Prompt Template

```text
RUN STAGE 4A.

⚠️ PRE-CHECK (COVERAGE GATE): Pending KU = 0? Nếu Pending > 0 → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.

Xuất UNIVERSAL JSON theo đúng schema §16.1 (assets/slide-schema.json), bọc trong wrapper `{ "slides": [ ... ] }` theo BATCHING PROTOCOL (3–5 slides/lô; ghép nhiều lô thành deck bằng `json2slides merge`).

RÀNG BUỘC CỨNG MỖI SLIDE JSON:
- `type`: 1 trong 25 canonical types; `visual.kind`: 1 trong 11 canonical kinds.
- `bulletsOnSlide`: 4–6 bullets (max 6, 10–16 từ) cho Core/Closing Level 2–3; 0–6 (ưu tiên 0–3 mở đầu/phân cách/tham khảo/phụ lục) cho 13 Level 1 types; lược bỏ field tùy chọn không áp dụng (KHÔNG ghi "N/A").
- `speakerNotes`: 80–120 từ văn nói tự nhiên có chuyển ý; `sources`: không rỗng (trừ title/session_divider); `visual.altText`: bắt buộc; `coveredKUs`: bắt buộc trên core content slides.
- Include `style` đầy đủ trong mọi slide: `ratio: "16:9"`, `marginPx: 30`, `maxBullets: 6`, `preferredBullets: "4–6"`, `typographyPt` (H1 40–46, H2 30–34, body >=26, bullets >=22–24, caption >=18–20), `signatureOverlay: { "enabled": false, "position": "bottom-right", "heightPx": 24 }`.

SAU LÔ CUỐI, XUẤT THÊM:
1. COURSE METADATA JSON
2. QUALITY REPORT CHECKLIST
```

---

## 5. Local Verification & PPTX Build Workflow (Node 22)

Khi chạy trong môi trường agent có shell và Node 22 (Claude Code, Codex CLI, Antigravity, Gemini CLI):

1. **Strict Lint & Self-Repair (`<= 3` vòng tới exit `0`):**
   ```bash
   node scripts/lint-gem-output.mjs batch-01.json --strict --json [--session-minutes 45|90]
   ```
   Kiểm tra đủ **12 cổng**: (1) canonical `type`, (2) canonical `visual.kind`, (3) `>= 40%` academic visual ratio (deck `>= 5` slides), (4) thứ tự `check_previous_essay` → `check_previous_mcq`, (5) `sources` không rỗng (trừ `title`/`session_divider`), (6) `visual.altText` không rỗng, (7) `marginPx === 30`, (8) số lượng bullet (`4–6` Core/Closing Level 2–3; `0–6` cho 13 `LEVEL_1_TYPES`, tối đa `<= 10`), (9) độ dài bullet (`<= 20` từ), (10) `speakerNotes` (`>= 60` từ, mục tiêu `80–120`), (11) `coveredKUs` trên 9 core content types, và (12) `session-slide-cap` (`<= 15` mục tiêu, `<= 18` hard cap cho 45 phút mặc định; `<= 30` / `<= 35` với `--session-minutes 90`) — kèm tính duy nhất/tuần tự của `slideNumber`.
2. **Merge các batch Stage 4A thành 1 deck thống nhất:**
   ```bash
   node dist/cli.js merge batch-01.json batch-02.json batch-03.json -o deck.json --name "Tên Bài Giảng" --strict
   ```
   *(Nếu chưa build `dist/`, chạy `npm run build` trước.)*
3. **Validate độc lập (tùy chọn):**
   ```bash
   node dist/cli.js validate deck.json --strict -v
   ```
4. **Convert sang PowerPoint (`.pptx`):**
   ```bash
   node dist/cli.js convert deck.json --strict -o output.pptx
   ```
   - Tùy chọn hữu ích: `-t <theme>` (xem danh sách qua `node dist/cli.js themes`), `--skip-visuals`, `--cache <dir>`, `-v`, xem thống kê deck qua `node dist/cli.js info deck.json`.
   - Sau khi merge `deck.json`, chạy lại `node scripts/lint-gem-output.mjs deck.json --strict --json [--session-minutes 45|90]` để xác nhận deck hoàn chỉnh đạt `0 errors, 0 warnings` (bao gồm tỷ lệ visual học thuật `>= 40%`, thứ tự Essay→MCQ và `session-slide-cap` theo từng buổi).

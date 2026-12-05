# Stage 4A — Universal JSON, Local PPTX/HTML Build (`json2slides`) & `ppt-master` Export

> **OUTPUT BRANCH A (MUTUALLY EXCLUSIVE):** Use this reference ONLY for **Stage 4A Universal JSON** targeting `json2slides` (PPTX + zero-CDN offline HTML), `json2slides export --target ppt-master`, or `scripts/build_pptx_mini.py` (uses the **25 canonical §9 slide types** and `assets/slide-schema.json`). **NEVER** mix this schema with legacy Stage 4B Banana JSON (`references/04b-stage4b-banana-google-slides.md`).

---

## 1. Pre-Check, Fast Track 45m & Root `defaultStyle` (v6.0.1)

- **Coverage Gate (BẮT BUỘC):** Chỉ xuất JSON sau khi **`Pending KU = 0`**. Nếu `Pending > 0` → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.
- **Fast Track 45m (1 buổi `<= 15` slides — Mặc định v6.0.1):** Xuất trọn 1 buổi trong **1 shot duy nhất** bọc trong `{ "deckName": "...", "theme": "education", "defaultStyle": {...}, "slides": [...] }`. Nếu UI web người dùng bị cắt giữa chừng, dùng `RESUME FROM SLIDE X`.
- **Multi-Session / 90m (`> 15` slides):** Chia lô **`3–5` slides/lô** bọc trong `{ "defaultStyle": {...}, "slides": [...] }` với `slideNumber` tăng liên tiếp (`1..5`, `6..10`, …), dừng chờ `CONTINUE` / `TIẾP TỤC` theo Batching Protocol rồi ghép bằng `json2slides merge`.
- **Tiết kiệm ~28% token với `defaultStyle` & `notesElaboration` tùy chọn:**
  - Khai báo **`theme`** (vd. `"education"`, `"dark"`, `"corporate"`, `"modern"`, `"nature"`, `"minimal"`, `"engineering"`) và **`defaultStyle`** **1 lần ở root** thay vì lặp lại `style` trên từng slide. Khóa chuẩn SSOT (`assets/slide-schema.json`) là **`defaultStyle.typographyPt`** và **`defaultStyle.layout.ratio`** (các alias `typography` và `aspectRatio` vẫn được normalizer chấp nhận để tương thích ngược). Per-slide `style` vẫn được hỗ trợ 100% như một override tùy chọn (tương thích ngược v5.1.1).
  - **`notesElaboration` là tùy chọn** trong Stage 4A JSON — có thể lược bỏ khi `speakerNotes` (`80–120` từ văn nói) đã diễn giải đầy đủ từng ý trên slide.
- **Ràng buộc cứng mỗi slide:**
  - `type`: đúng 1 trong 25 canonical §9 types (KHÔNG bịa type, KHÔNG thêm hậu tố `_2`, tránh legacy `content`/`action`/`conclusion`).
  - `visual.kind`: đúng 1 trong 11 canonical kinds (`diagram`, `table`, `flowchart`, `timeline`, `process`, `image`, `circuit`, `comparison`, `tree`, `list`, `text`; NEVER `icon`); `visual.altText` bắt buộc không rỗng; `>= 40%` academic visual kinds cho deck `>= 5` slides.
  - **`visual.visualSpec` (BẮT BUỘC cho 9 structured kinds — cổng #3):** Bắt buộc có `visualSpec` gọn (hoặc `mermaidExport.code`) cho `table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list` để `json2slides` (bảng native `addTable` + pure-TS vector SVG gốc ngay cả khi chưa cài `mmdc`/Puppeteer) & `build_pptx_mini.py` dựng bảng / sơ đồ chính xác; `renderDescription` phục vụ Canvas / `ppt-master` / image-gen prompts.
  - `bulletsOnSlide`: `4–6` bullets (max `6`, `10–16` từ, `<= 20` từ max) cho 12 Core/Closing Level 2–3; `0–6` (ưu tiên `0–3` trên `title`/`hook`/`section`/`session_divider`/`references`/`appendix`) cho 13 `LEVEL_1_TYPES`.
  - `speakerNotes`: `80–120` từ văn nói tự nhiên có chuyển ý (không rỗng, tối thiểu `>= 60` từ).
  - `sources`: mảng không rỗng cho mọi slide trừ `title` và `session_divider`.
  - `coveredKUs`: bắt buộc không rỗng trên 9 core content types (`concept`, `diagram`, `table`, `comparison`, `mechanism`, `example`, `application`, `tool`, `workflow`).
  - **Clean optionals:** Lược bỏ (omit) field tùy chọn không áp dụng (`notesElaboration`, `definitionBox`, `rememberBox`, `miniCheck`, `commonMistakes`, `keyTerms` Level 1, `selfReadingNote` khi `false`, `mermaidExport`) — **KHÔNG** điền `"N/A"`.

---

## 2. Universal JSON Schema (§16.1 — v6.0.1 Root `defaultStyle`)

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
      "preferredBullets": "4–6",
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
      "bulletsOnSlide": ["... (10–16 từ; 4–6 Core/Closing L2–3; 0–6 [0–3 pref.] cho 13 Level 1 types)"],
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
        "visualSpec": {
          "diagram": { "nodes": [{"id": "N1", "label": "..."}], "edges": [{"from": "N1", "to": "N2", "label": "..."}], "layoutHint": "LR" }
        }
      },
      "speakerNotes": "... (80–120 từ văn nói tự nhiên có chuyển ý)",
      "sources": ["Tên file – mục/đoạn/trang"],
      "pacing": { "suggestedMinutes": 3.0, "basis": "slide-type override" }
    }
  ]
}
```
*(Ghi chú: `notesElaboration`, per-slide `style`, `animation`, `wcag`, `mermaidExport`, `selfReadingNote` là tùy chọn; chỉ đưa vào khi cần override hoặc bổ sung chi tiết.)*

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
    "typography": { "h1": "40–46pt", "h2": "30–34pt", "h3": "24–26pt", "body": ">=26pt", "bullets": ">=22–24pt", "caption": ">=18–20pt" },
    "layout": {
      "ratio": "16:9",
      "marginPx": 30,
      "visualTextRatio": "60/40",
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

### 3.2 Quality Report Checklist (Markdown — 13 Automated Linter Checks)
```markdown
- [ ] Time extraction: có/không? (totalPeriods, periodMinutes=45, periodsPerSession=1, sessionsCount)
- [ ] Pacing assumptions (~3.0 phút/slide mặc định + overrides): OK?
- [ ] Session slide cap: 10–15 slides/buổi 45p (hard cap <= 18; 90p opt-in: 20–30, cap <= 35): OK?
- [ ] Session template (Buổi 2+): 1 check_previous_essay TRƯỚC → 1 check_previous_mcq SAU + 1 purpose + 6–11 Core + 1 conclusion_guidance?
- [ ] Canonical enums: 100% dùng 25 types (§9) và 11 visual.kind?
- [ ] Coverage Gate: Pending KU = 0?
- [ ] Visual Lock: 100% slide có 1 visual + altText; >= 40% academic kinds; có compact visualSpec (hoặc mermaidExport.code) cho 9 structured kinds (check #3)?
- [ ] Bullets & Optionals: 4–6 (max 6) Core/Closing L2–3; 0–6 (0–3 pref.) 13 L1 types; 10–16 từ (<=20 max); lược bỏ field thừa (không "N/A")?
- [ ] Speaker notes: 80–120 từ văn nói tự nhiên có chuyển ý (>=60w min)?
- [ ] Root `defaultStyle` (`typographyPt`, `layout.ratio: "16:9"`, `marginPx: 30`, font H1 40–46 / Bullets >=22pt, `signatureOverlay.enabled: false`, WCAG AA >=4.5:1): OK?
- [ ] Sources không rỗng (trừ title/session_divider); Glossary lock; >=10% selfReadingHint; >=30% guidingQuestions: OK?
```

---

## 4. Stage 4A Prompt Template

```text
RUN STAGE 4A.

⚠️ PRE-CHECK (COVERAGE GATE): Pending KU = 0? Nếu Pending > 0 → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.

Xuất UNIVERSAL JSON v6.0.1 theo `assets/slide-schema.json`:
- Đặt `theme` và `defaultStyle` (`typographyPt`, `layout.ratio: "16:9"`, `marginPx: 30`) 1 lần ở root (KHÔNG lặp lại `style` trên từng slide trừ khi override; `notesElaboration` tùy chọn).
- Nếu 1 buổi 45p (<=15 slides): xuất trọn 1 lần (Fast Track 45m); nếu bị cắt, dùng `RESUME FROM SLIDE X`. Nếu >15 slides: chia lô 3–5 slides/lô theo BATCHING PROTOCOL rồi ghép bằng `json2slides merge`.
- Ràng buộc cứng (13 automated linter checks): 25 canonical `type`, 11 `visual.kind`, compact `visualSpec` bắt buộc cho 9 structured kinds (`table|comparison|diagram|flowchart|process|timeline|tree|circuit|list`), `visual.altText` bắt buộc, `speakerNotes` 80–120 từ văn nói, `sources` không rỗng (trừ title/session_divider), `coveredKUs` bắt buộc trên 9 core types, không ghi "N/A".

SAU DECK / LÔ CUỐI, XUẤT THÊM: 1. COURSE METADATA JSON · 2. QUALITY REPORT CHECKLIST.
```

---

## 5. Local Verification, PPTX/HTML Build & `ppt-master` Export

Khi chạy trong môi trường agent có shell và Node 22 (Claude Code, Codex CLI, Antigravity, Gemini CLI):

1. **Strict Lint & Self-Repair (`<= 3` vòng tới exit `0`):**
   ```bash
   node scripts/lint-gem-output.mjs deck.json --strict --json [--session-minutes 45|90]
   ```
   Kiểm tra đủ **13 automated linter checks** (12 core pedagogy/layout gates + #3 structured `visualSpec`): (1) canonical `type`, (2) canonical `visual.kind`, (3) structured `visualSpec` / `mermaidExport.code` cho 9 structured kinds, (4) `>= 40%` academic visual ratio (deck `>= 5` slides), (5) thứ tự `check_previous_essay` → `check_previous_mcq`, (6) `sources` không rỗng (trừ `title`/`session_divider`), (7) `visual.altText` không rỗng, (8) `marginPx === 30` (từ root `defaultStyle` hoặc slide `style`), (9) số lượng bullet (`4–6` Core/Closing L2–3; `0–6` cho 13 `LEVEL_1_TYPES`), (10) độ dài bullet (`<= 20` từ), (11) `speakerNotes` (`>= 60` từ, mục tiêu `80–120`), (12) `coveredKUs` trên 9 core types, và (13) `session-slide-cap` (`<= 15` / `<= 18` cho 45p; `<= 30` / `<= 35` cho 90p).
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
   - **Pure-TS Vector SVG Native Rendering:** Ngay cả khi không cài `mmdc` (Mermaid CLI) hoặc Puppeteer, `json2slides` vẫn tự dựng **pure-TS vector SVG** trực tiếp từ `visualSpec` (kèm bảng native `addTable` cho `table`/`comparison` và HTML offline tự chứa) mà không rơi về placeholder rỗng.
   - Tùy chọn: `-t <theme>` (`education|dark|corporate|modern|nature|minimal|engineering`), `--skip-visuals`, `--cache <dir>`, `-v`, xem thống kê qua `node dist/cli.js info deck.json`.
4. **Export sang `ppt-master` (Loose Composition — Zero Vendoring):**
   ```bash
   node dist/cli.js export deck.json --target ppt-master -o ppt-master-outline.md
   ```
   - Xuất dàn ý học thuật đã qua Coverage Gate (`Pending KU = 0`) + `renderDescription` + speaker notes thành file Markdown tương thích trực tiếp với workflow SVG/PPTX ngoài như `hugohe3/ppt-master` — kết nối lỏng lẻo qua định dạng chuẩn, **không vendor/bundle mã ngoài** vào repo.
5. **Python Zero-Internet Builder (ChatGPT Code Interpreter / Python-only):**
   ```bash
   python3 skills/lecture-slide-architect/scripts/build_pptx_mini.py deck.json -o deck.pptx --html slides.html --theme education
   ```
   *(Trong ChatGPT Plugin ZIP là `scripts/build_pptx_mini.py`; trên ChatGPT Free Projects là `/mnt/data/build_pptx_mini.py`; file `slides.html` dùng strict SHA-256 CSP `default-src 'none'`.)*

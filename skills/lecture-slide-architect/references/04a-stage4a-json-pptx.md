# Stage 4A — Universal JSON, Local PPTX/HTML Build (`json2slides`) & `ppt-master` Export

> **OUTPUT BRANCH A (MUTUALLY EXCLUSIVE):** Use this reference ONLY for **Stage 4A Universal JSON** targeting `json2slides` (PPTX + zero-CDN offline HTML), `json2slides export --target ppt-master`, `scripts/build_pptx_mini.py` (when verified on disk), or the **ChatGPT render contract** (§6). Uses the **25 canonical §9 slide types** and `assets/slide-schema.json`. **NEVER** mix this schema with legacy Stage 4B Banana JSON (`references/04b-stage4b-banana-google-slides.md`).
>
> **ChatGPT Project self-contained set:** `SKILL.md` (Instructions) + `01`, `02`, `03`, `04a` + `build_pptx_mini.py`. This file therefore carries the Honest Runtime (§6) and the self-contained Designer Brief (§7); `04b` is absent in ChatGPT Projects and only needed for Gemini/Claude Web, Google Slides and legacy 4B.

---

## 1. Pre-Check, Root `defaultStyle` & 5 Anti-Slop Quality Gates

- **Coverage Gate (BẮT BUỘC):** Chỉ xuất JSON sau khi **`Pending KU = 0`**. Nếu `Pending > 0` → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.
- **Full Staged vs Fast Track 45m:**
  - Khuyên dùng **Full Staged Pipeline** (`Stage 1 → 2A → 2B → 4A`) để đảm bảo chiều sâu sư phạm tối đa; khi user yêu cầu `full stage` / `từng stage`, BẮT BUỘC dừng sau mỗi stage chờ duyệt.
  - **Fast Track 45m (`<= 15` slides, tùy chọn):** Xuất trọn 1 buổi trong 1 shot bọc trong `{ "deckName": "...", "theme": "education", "defaultStyle": {...}, "slides": [...] }`. Nếu UI web bị cắt giữa chừng, dùng `RESUME FROM SLIDE X`.
  - **Multi-Session / 90m (`> 15` slides):** Chia lô **`3–5` slides/lô** bọc trong `{ "defaultStyle": {...}, "slides": [...] }` với `slideNumber` tăng liên tiếp, dừng chờ `CONTINUE` / `TIẾP TỤC` theo Batching Protocol rồi ghép bằng `json2slides merge`.
- **Cơ chế tiết kiệm token đúng cách (KHÔNG cắt xén nội dung sư phạm!):**
  - Khai báo **`theme`** (`"education"`, `"dark"`, `"corporate"`, `"modern"`, `"nature"`, `"minimal"`, `"engineering"`) và **`defaultStyle`** (`defaultStyle.typographyPt`, `defaultStyle.layout.ratio`) **1 lần ở root** thay vì lặp `style` trên từng slide — đây mới là cách tiết kiệm ~28% token schema (per-slide `style` vẫn hỗ trợ làm override).
  - `notesElaboration` (chỉ giảng viên đọc) chứa lưu ý phạm vi/giới hạn giáo trình; có thể bỏ khi không có lưu ý nào và `speakerNotes` đã diễn giải đủ mọi bullet.
  - **CẤM CẮT XÉN CHIỀU SÂU SƯ PHẠM:** **KHÔNG BAO GIỜ** xóa sạch `definitionBox`, `rememberBox`, `visual.caption`, `keyTerms`, `commonMistakes` hay copy-paste `renderDescription === description` để "tiết kiệm token"! Chỉ lược bỏ các field thực sự không áp dụng cho slide đó thay vì điền `"N/A"`.
- **Ràng buộc cứng & 5 Luật Anti-Slop (cổng linter tự động):**
  1. **Enums:** `type` ∈ 25 canonical §9 types (KHÔNG `_2`, tránh legacy `content`/`action`/`conclusion`); `visual.kind` ∈ 11 canonical kinds (NEVER `icon`).
  2. **Visual Lock & Anti-CopyPaste (#14):** 1 visual + `altText` trên 100% slide; compact `visualSpec` (hoặc `mermaidExport.code`) BẮT BUỘC cho 9 structured kinds (`table`, `comparison`, `diagram`, `flowchart`, `process`, `timeline`, `tree`, `circuit`, `list`); `>= 40%` academic visual kinds (`>= 5` slides); **`visual.renderDescription` phải diễn đạt khác hẳn `visual.description` và `visual.altText`** (linter so độ trùng từ — Jaccard `>= 0.6` là lỗi, đổi 1 từ không qua được).
  3. **Zero AI Meta-Talk (#15):** CẤM các cụm thanh minh (`"theo/trong/dẫn theo giáo án|giáo trình|tài liệu"`, `"giáo án/tài liệu nêu|ghi|cho biết"`, `"nguồn cho biết"`, `"tái dựng theo hình nguồn"`, `"minh họa khái niệm"`, `"slide này trình bày/giới thiệu"`, `"không phải giới hạn chung"`) trên `title`, `subtitle`, `bulletsOnSlide`, `visual.caption` **và trong `speakerNotes`** (lỗi). Lưu ý phạm vi dành cho giảng viên → `notesElaboration`.
  4. **Right-Sized Bullets & Pedagogical Depth (#9, #16):** dùng đúng ngưỡng ở `02` §2.1 (nguồn số liệu duy nhất); KHÔNG cắt `definitionBox`/`rememberBox`/`caption` để tiết kiệm token.
  5. **Layout (`slides[].layout`):** chép cột `Layout Archetype` của Stage 2A vào `layout` (§2.1); `>= 4` archetypes, tối đa 2 slide liên tiếp trùng, cấm lặp `"KIẾN THỨC TRỌNG TÂM"`; tương phản khung/viền `>= 3:1` + 3 màu nhấn (`#D97706`, `#0F766E`, `#DC2626`).
  6. **Technical figures:** sóng xung/clock, giản đồ thời gian, mạch cổng logic, ký hiệu flip-flop/IC → `visual.svg` hoặc `visual.imageFile` (§2.2–2.3; hướng dẫn vẽ ở `03` §1.10). Thiếu cả hai → linter cảnh báo vì `visualSpec` chung vẽ sai.
  7. **Notes, Sources & KUs:** `speakerNotes` là lời nói trực tiếp với người học, ≈ `60–80` từ/phút nói (linter cảnh báo khi từ ÷ `suggestedMinutes` `< 40`); `sources` không rỗng (trừ `title`, `session_divider`); `coveredKUs` không rỗng trên 9 Core types; `>= 10%` `selfReadingHint`, `>= 30%` `guidingQuestions`.

---

## 2. Universal JSON Schema (§16.1 — Root `defaultStyle`)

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
      "layout": "hero-cover|visual-dominant|content-split|comparison-split|cards-grid|quiz-card",
      "session": "Buổi 1",
      "section": "S1",
      "coveredKUs": ["KU-01", "KU-02"],
      "objective": "...",
      "selfReadingHint": false,
      "bulletsOnSlide": ["... (10–16 từ; số lượng theo 02 §2.1; ZERO AI meta-talk)"],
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
        },
        "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 960 540\">… (tùy chọn — hình kỹ thuật, §2.2)</svg>",
        "imageFile": "figures/clock.png (tùy chọn — PNG/JPEG tự render, §2.3)"
      },
      "speakerNotes": "... (lời nói trực tiếp với người học, ≈ 60–80 từ × suggestedMinutes; có chuyển ý; KHÔNG \"giáo án nêu…\")",
      "notesElaboration": ["... (tùy chọn, chỉ giảng viên đọc: lưu ý phạm vi/giới hạn giáo trình)"],
      "sources": ["Tên file – mục/đoạn/trang"],
      "pacing": { "suggestedMinutes": 3.0, "basis": "slide-type override" }
    }
  ]
}
```
*(Ghi chú: `layout`, `visual.svg`, `visual.imageFile`, `notesElaboration`, per-slide `style`, `animation`, `wcag`, `mermaidExport`, `selfReadingNote` là tùy chọn; ngưỡng `definitionBox`/`rememberBox`/`caption` theo `02` §2.1.)*

### 2.1 `slides[].layout` (persist Stage 2A)
- Enum: `hero-cover | visual-dominant | content-split | comparison-split | cards-grid | quiz-card`. Chép nguyên cột `Layout Archetype` của Stage 2A — đừng để builder tự đoán.
- Builders đọc `layout` TRƯỚC các heuristic theo `type`/`visual.kind`; nếu không khớp dữ liệu (`quiz-card` mà không có câu hỏi, `comparison-split` mà `< 2` cột nội dung) thì tự lùi về heuristic.
- Linter: giá trị sai enum → lỗi; khi `>= 50%` slide nội dung khai báo `layout`: `< 4` archetypes hoặc `> 2` slide liên tiếp trùng → lỗi (`--strict`).

### 2.2 `visual.svg` — hình kỹ thuật do tác giả vẽ
Dùng cho sóng xung/clock, giản đồ thời gian, mạch cổng logic, ký hiệu flip-flop/IC — những hình `{nodes, edges}` vẽ sai. Mẫu và quy tắc vẽ: `03` §1.10.
- Bắt đầu bằng `<svg`, có `viewBox` (khuyên `0 0 960 540` hoặc `0 0 1600 900`), `<= 16384` byte UTF-8.
- CẤM: `<script>`, `<foreignObject>`, `<image>`, `<use>` trỏ ra ngoài, thuộc tính `on*=`, `href`/`xlink:href` khác `#fragment`, `<!DOCTYPE>`/`<!ENTITY>`, CSS `url(` khác `url(#…)`, `@import`, `image-set(`.
- `<text>` `font-size >= 14` (đơn vị viewBox, rộng 960–1600) — nhỏ hơn linter cảnh báo; nhãn hiển thị tương đương `>= 18pt` trên slide.
- Vẫn giữ `kind` (thường `diagram`/`circuit`/`timeline`), `altText`, `caption`, và `visualSpec` khi kind thuộc 9 structured kinds (làm phương án dự phòng).

### 2.3 `visual.imageFile` — PNG/JPEG tự render (vd. matplotlib)
- Đường dẫn TƯƠNG ĐỐI so với thư mục chứa `deck.json` (vd. `figures/clock.png`); cấm tuyệt đối/URL/scheme/`..`; đuôi `.png|.jpg|.jpeg`; `<= 5 MiB`; builder kiểm magic bytes. Thiếu file → cảnh báo + dự phòng.
- Trong ChatGPT: lưu ảnh cạnh `deck.json` (vd. `/mnt/data/figures/clock.png`) rồi ghi `"imageFile": "figures/clock.png"`.

### 2.4 Thứ tự render (mọi builder)
`visual.svg` → `visual.imageFile` → `visual.visualSpec` / `mermaidExport` → dự phòng mặc định. HTML nhúng SVG đã làm sạch dưới dạng `data:image/svg+xml;base64` (giữ CSP `img-src data:`); PPTX raster hóa SVG (cairosvg/Chromium) hoặc nhúng SVG kèm PNG dự phòng.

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

### 3.2 Quality Report (QA honesty)
- **Có output linter thật** (`lint-gem-output.mjs` hoặc `build_pptx_mini.py --lint-only`): dán nguyên văn output; chỉ khi đó mới được ghi PASS/FAIL hay số cổng đạt.
- **Không chạy được linter:** dùng checklist dưới với tiêu đề **"Tự kiểm (chưa chạy linter chính thức)"** — đánh dấu `[x]`/`[ ]` từng mục, KHÔNG huy hiệu PASS, KHÔNG đếm kiểu "20/20".

```markdown
## Tự kiểm (chưa chạy linter chính thức)
- [ ] Sizing: totalPeriods, periodMinutes=45, BaseSlidesKU, NeedKU, CoreSlidesTime, NeedTime, FinalN; 10–15 slides/buổi 45p (cap <= 18; 90p: 20–30, cap <= 35)
- [ ] Session template (Buổi 2+): check_previous_essay → check_previous_mcq + purpose + 6–11 Core + conclusion_guidance
- [ ] Enums: 25 types, 11 visual.kind; `layout` hợp lệ, >= 4 archetypes, tối đa 2 liên tiếp
- [ ] Coverage Gate: Pending KU = 0
- [ ] Visual: 1 visual + altText/slide; >= 40% academic; visualSpec cho 9 structured kinds; hình kỹ thuật có `svg`/`imageFile`; renderDescription diễn đạt khác description/altText
- [ ] Zero meta-talk trên mặt slide VÀ trong speakerNotes; lưu ý phạm vi nằm ở notesElaboration
- [ ] Bullets/callouts/captions đúng ngưỡng 02 §2.1; không "N/A"
- [ ] Teaching Moves: Bloom-VN outcomes (>= 1 Vận dụng+), hook 5′ đầu, worked example mỗi cụm core, checkpoint phút 18–28, exit question
- [ ] speakerNotes là lời nói trực tiếp, ≈ 60–80 từ/phút nói
- [ ] Root defaultStyle (16:9, marginPx 30, Bullets >= 22pt, signatureOverlay off, viền >= 3:1, 3 accents, WCAG AA)
- [ ] Sources không rỗng (trừ title/session_divider); Glossary firstSlideNumber; >= 10% selfReadingHint; >= 30% guidingQuestions
```

---

## 4. Stage 4A Prompt Template

```text
RUN STAGE 4A.

⚠️ PRE-CHECK (COVERAGE GATE): Pending KU = 0? Nếu Pending > 0 → DỪNG, liệt kê KU thiếu, KHÔNG xuất JSON.

Xuất UNIVERSAL JSON theo `assets/slide-schema.json`:
- Đặt `theme` và `defaultStyle` (`typographyPt`, `layout.ratio: "16:9"`, `marginPx: 30`) 1 lần ở root (KHÔNG lặp `style` trên từng slide trừ khi override). Root `defaultStyle` tiết kiệm token schema — KHÔNG BAO GIỜ cắt bỏ `definitionBox`/`rememberBox`, `visual.caption`, hay copy-paste `renderDescription`!
- Nếu 1 buổi 45p (<=15 slides): xuất trọn 1 lần (nếu bị cắt, dùng `RESUME FROM SLIDE X`). Nếu >15 slides: chia lô 3–5 slides/lô theo BATCHING PROTOCOL rồi ghép bằng `json2slides merge`.
- Ràng buộc cứng (22 cổng linter & 5 Anti-Slop Rules): 25 canonical `type`, 11 `visual.kind`, `layout` lấy từ cột Layout Archetype của 2A, compact `visualSpec` cho 9 structured kinds, hình kỹ thuật dùng `visual.svg`/`visual.imageFile`, `visual.altText` bắt buộc, `renderDescription` diễn đạt khác `description`/`altText`, ZERO meta-talk trên mặt slide và trong `speakerNotes`, bullets/callouts/captions theo 02 §2.1, `speakerNotes` là lời nói trực tiếp ≈ 60–80 từ/phút, lưu ý phạm vi → `notesElaboration`, `sources` không rỗng (trừ title/session_divider), `coveredKUs` trên 9 core types, không ghi "N/A".

SAU DECK / LÔ CUỐI, XUẤT THÊM: 1. COURSE METADATA JSON · 2. QUALITY REPORT (output linter dán nguyên văn, hoặc "Tự kiểm (chưa chạy linter chính thức)" — §3.2).
```

---

## 5. Local Verification, PPTX/HTML Build & Loose Handoff (`interactive-slides` / `ppt-master`)

Khi chạy trong môi trường agent có shell và Node 22 (Claude Code, Codex CLI, Antigravity, Gemini CLI):

1. **Strict Lint & Self-Repair (`<= 3` vòng tới exit `0`):**
   ```bash
   node scripts/lint-gem-output.mjs deck.json --strict --json [--session-minutes 45|90]
   ```
   Kiểm tra **22 cổng kiểm định** — 13 cổng cấu trúc: (1) canonical `type`, (2) canonical `visual.kind`, (3) `visualSpec` / `mermaidExport.code` cho 9 structured kinds, (4) `>= 40%` academic visual ratio (deck `>= 5` slides), (5) `check_previous_essay` → `check_previous_mcq`, (6) `sources` không rỗng (trừ `title`/`session_divider`), (7) `visual.altText`, (8) `marginPx === 30`, (9) Right-Sized Bullets (`02` §2.1), (10) bullet `<= 20` từ, (11) `speakerNotes`, (12) `coveredKUs` trên 9 core types, (13) `session-slide-cap` — 3 cổng Anti-Slop: (14) `renderDescription` không trùng `description`/`altText` (Jaccard `< 0.6`), (15) meta-talk trên mặt slide và trong `speakerNotes`, (16) callouts/captions/layout-monotony — và 6 cổng bổ sung: (17) `layout` (enum, `>= 4` archetypes, `<= 2` liên tiếp), (18) `visual.svg` (an toàn, cỡ chữ), (19) `visual.imageFile` (đường dẫn an toàn, file tồn tại), (20) cảnh báo hình kỹ thuật thiếu `svg`/`imageFile`, (21) cảnh báo nhịp notes (`< 40` từ/phút), (22) cảnh báo Teaching Moves (thiếu checkpoint ở 1/3 giữa buổi, thiếu slide ví dụ mẫu).
2. **Merge các batch Stage 4A (nếu chia lô `> 15` slides):**
   ```bash
   node dist/cli.js merge batch-01.json batch-02.json -o deck.json --name "Tên Bài Giảng" --strict
   ```
   *(Nếu chưa build `dist/`, chạy `npm run build` trước.)*
3. **Convert sang PowerPoint (`.pptx`), HTML5 tương tác (`xuan2261/interactive-slides` hoặc Zero-CDN Fallback), hoặc cả hai:**
   ```bash
   node dist/cli.js convert deck.json --strict --format pptx -o output.pptx
   node dist/cli.js convert deck.json --strict --format html -o slides.html --html-engine auto
   node dist/cli.js convert deck.json --strict --format both -o output --profile auto --lang vi
   ```
   - **Native Vector SVG & Dual HTML Engine:** `json2slides` dựng sơ đồ từ `visualSpec` với bảng native `addTable` và xoay vòng `>= 4` bố cục thực thụ + 3 màu nhấn ngữ nghĩa. Khi tạo HTML (`--format html|both`), chế độ mặc định `--html-engine auto` tự tìm repo/skill **`xuan2261/interactive-slides`** (`--interactive-slides-dir <dir>` hoặc biến môi trường `INTERACTIVE_SLIDES_DIR` hoặc thư mục skill cài sẵn) để dựng **Reveal.js 5.2 + KaTeX + widgets tương tác + Speaker View** và tự chạy `validate.mjs --strict` + `check_logic.mjs`; nếu chưa cài, tự động fallback về bộ dựng built-in zero-CDN khóa SHA-256 CSP (`--html-engine builtin` để ép dùng fallback, `--html-engine interactive-slides` để bắt buộc).
   - Tùy chọn: `-t <theme>` (`education|dark|corporate|modern|nature|minimal|engineering`), `--profile <auto|general|hvhq>`, `--lang vi`, `--skip-visuals`, `--cache <dir>`, `-v`, xem thống kê qua `node dist/cli.js info deck.json`.
4. **Export sang `interactive-slides` hoặc `ppt-master` (Loose Composition — Zero Vendoring):**
   ```bash
   node dist/cli.js export deck.json --target interactive-slides -o deck.content.md [--build-html slides.html]
   node dist/cli.js export deck.json --target ppt-master -o ppt-master-outline.md
   ```
   - `--target interactive-slides` xuất 4 marker chuẩn (`@@META@@`, `@@TITLE@@`, `@@THEME_OVERRIDE@@`, `@@SLIDES@@`) tương thích trực tiếp với `xuan2261/interactive-slides` (`build.mjs` / `build_web.py` / `merge.html` — kể cả tự tách từng câu hỏi Quiz sang widget `data-widget="quiz"`, gắn `random-picker` cho HVHQ và `<aside class="notes">`); không vendor mã runtime vào repo. `--target ppt-master` xuất Markdown cho `hugohe3/ppt-master`.
5. **Python builder không cần Internet (`build_pptx_mini.py`):** hỗ trợ `--lint-only --strict`, `-o deck.pptx`, `--interactive-slides content.md` (không cần `python-pptx` nếu bỏ `-o`), và `--html slides.html --html-engine auto|interactive-slides|builtin`. Quy trình cho ChatGPT/Code Interpreter ở §6.

---

## 6. ChatGPT / Code Interpreter — Honest Runtime & Render Contract

> Plugin chỉ-đọc (`capabilities: ["Read"]`) chỉ nạp `SKILL.md` + `references/`; **KHÔNG mount `build_pptx_mini.py` vào `/mnt/data/`**. File builder nằm trong ZIP plugin (`skills/lecture-slide-architect/scripts/build_pptx_mini.py`) và trong thư mục `ChatGPT-Project-Files/` — giảng viên phải tự upload vào Project hoặc đính kèm vào chat.

### 6.1 Kiểm tra builder (luôn chạy trước)
```python
import os
builder_path = next((p for p in [
    "build_pptx_mini.py",
    "/mnt/data/build_pptx_mini.py",
    "skills/lecture-slide-architect/scripts/build_pptx_mini.py",
    "scripts/build_pptx_mini.py",
] if os.path.exists(p)), None)
```

### 6.2 Builder CÓ trên disk → lint rồi build
1. Ghi `/mnt/data/deck.json` (hình kỹ thuật dạng PNG đặt ở `/mnt/data/figures/` và trỏ bằng `visual.imageFile`).
2. Lint (stdlib, không cần Node) và tự sửa `<= 3` vòng tới khi hết lỗi:
   ```bash
   python3 "$builder_path" /mnt/data/deck.json --lint-only --strict
   ```
3. Build (tự phát hiện `interactive-slides` nếu đã upload vào `/mnt/data/interactive-slides` hoặc `$INTERACTIVE_SLIDES_DIR`; hoặc xuất riêng 4-marker `content.md` cho `merge.html` / `$interactive-slides`):
   ```bash
   python3 "$builder_path" /mnt/data/deck.json -o /mnt/data/deck.pptx --html /mnt/data/slides.html --interactive-slides /mnt/data/content.md --html-engine auto --theme education
   ```
4. Trả `deck.json`, `deck.pptx`, `slides.html` (Reveal.js 5.2 từ `interactive-slides` nếu có trên disk, ngược lại fallback SHA-256 CSP `default-src 'none'`), `content.md` + dán nguyên văn output lint; nhắc tải ngay trước khi sandbox *idle timeout* xóa file.

### 6.3 Builder KHÔNG có trên disk → nói rõ ở Lượt 1, rồi chọn 1 lối
Ngay Lượt 1 ghi: *"Không thấy `build_pptx_mini.py` trên disk — builder chính thức chưa chạy được."* Rồi đưa 3 lối:
- **(a)** Upload `build_pptx_mini.py` vào chat/Project → chạy §6.2 (chất lượng chuẩn nhất; thêm `interactive-slides` nếu muốn build thẳng Reveal.js HTML trên sandbox).
- **(b)** Render PPTX ngay bằng `python-pptx` theo **hợp đồng** dưới đây; nếu user yêu cầu **slide HTML**, gọi/chuyển giao cho **`$interactive-slides`** (`build_web.py` + `TEMPLATE-offline.html`) hoặc xuất 4-marker **`content.md`** để giảng viên ghép bằng `merge.html`.
- **(c)** Design-Ready Deck Brief cho plugin thiết kế ngoài (§7).

**Hợp đồng render `python-pptx` (lối b):**
1. **Nguồn duy nhất = `deck.json` đã kiểm** (§3.2): khi nhúng nhiều `visual.svg`, ghi thẳng Stage 4A JSON ra file `/mnt/data/deck.json` trong Code Interpreter thay vì in toàn bộ ra chat (hoặc chia lô `3–5` slides khi xuất trên Web chat) để tránh đứt output token; chạy pre-check Python dưới đây trước khi gọi `python-pptx`, KHÔNG gõ lại hay thêm nội dung trong script:
   ```python
   import json, re
   slides = json.load(open("/mnt/data/deck.json", encoding="utf-8"))["slides"]; layouts = [s.get("layout") for s in slides]
   pending_kus = set(STAGE1_KUS) - {k for s in slides for k in s.get("coveredKUs", [])}  # STAGE1_KUS = tập KU buổi học
   assert len(pending_kus) == 0 and 10 <= len(slides) <= 18  # Pending KU == 0; 45p: 10–15/cap 18 (90p: <= 35)
   assert all(len(b.split()) <= 20 for s in slides for b in s.get("bulletsOnSlide", [])) and not any(layouts[i] and layouts[i] == layouts[i+1] == layouts[i+2] for i in range(len(layouts) - 2))
   assert not any(re.search(r"(theo|trong|dẫn theo)\s+(giáo án|giáo trình|tài liệu)|(giáo án|tài liệu|nguồn)\s+(nêu|ghi|cho biết)|tái dựng theo hình nguồn|minh họa khái niệm|slide này (trình bày|giới thiệu)", " ".join([s.get("title", ""), s.get("speakerNotes", ""), (s.get("visual") or {}).get("caption", ""), *s.get("bulletsOnSlide", [])]), re.I) for s in slides)
   ```
2. **16:9** (13.333 × 7.5 in), lề đều 30px (~0.31 in); không tự chế layout engine mới.
3. **Mỗi slide 1 archetype theo `slides[].layout`** (mô tả 6 archetype ở `03` §1.5) — cấm mặc định "bullet trái / hình phải" cho mọi slide.
4. **Callout 3 màu nhấn:** `definitionBox` viền Teal `#0F766E`, `rememberBox` viền Amber `#D97706`, `commonMistakes` viền Crimson `#DC2626`; viền khung `>= 3:1`.
5. **Cỡ chữ:** tiêu đề 40–46pt, bullets `>= 22pt`, nhãn hình/caption `>= 18pt`; không tiêu đề phụ chung chung ("KIẾN THỨC TRỌNG TÂM"), không số trang/logo tự chế.
6. **Hình:** `visual.imageFile` → `add_picture`; `visual.svg` → raster hóa bằng `cairosvg` nếu có — nếu thiếu `cairosvg` (hoặc khi đích mở là **LibreOffice Impress / các trình nhập Google Slides cũ**), **ưu tiên vẽ PNG bằng `matplotlib`** rồi ghi `visual.imageFile` vào JSON; `visualSpec.table` → `add_table` gốc; còn lại vẽ khối đơn giản từ `visualSpec`.
7. **Notes:** `speakerNotes` vào khung Notes; `notesElaboration` nối sau dòng `— Ghi chú giảng viên —`.
8. **Giao hàng:** `deck.json` + `deck.pptx`. Với `slides.html`: nếu cần HTML trong ChatGPT mà không chạy `build_pptx_mini.py`, ưu tiên bàn giao sang **`$interactive-slides`** hoặc xuất 4-marker **`content.md`** (`build_pptx_mini.py --interactive-slides` / `04b` §2.4) cho `merge.html`, KHÔNG tự viết tay HTML đơn giản. Ghi rõ "Render theo hợp đồng, không phải builder chính thức".

### 6.4 QA honesty
Chỉ báo PASS/FAIL/số cổng khi có output thật của `lint-gem-output.mjs` hoặc `build_pptx_mini.py --lint-only` được dán nguyên văn. Không có → checklist "Tự kiểm (chưa chạy linter chính thức)" (§3.2), không huy hiệu PASS, không đếm.

---

## 7. Design-Ready Deck Brief (tự chứa cho ChatGPT Projects & External Designer Handoff)

- Chỉ xuất sau khi Stage 2B được duyệt (`Pending KU = 0`); tôn trọng **`full stage` Stop** (`1 → STOP → 2A → STOP → 2B → STOP → Brief`) kể cả khi prompt nhắc plugin thiết kế.
- `<= 15` slides/Brief (1 buổi 45′). Cùng chat có plugin thiết kế hoặc **`$interactive-slides`** (HTML5) → gọi/chuyển giao luôn; copy-paste sang công cụ khác (`merge.html`, Gemini Canvas, `ppt-master`) → xuất Brief hoặc 4-marker `content.md` rồi DỪNG.

```markdown
# DESIGN-READY DECK BRIEF (HANDOFF FROM lecture-slide-architect -> PPTX / $interactive-slides / Gemini Canvas)
## 1. Content & Fact Lock (IMMUTABLE)
- KUs, thuật ngữ, mustIncludeLabels/mustNotInclude, bullets (nguyên văn), definitionBox/rememberBox, caption, sources: KHÓA.
- 0 meta-talk trên slide; speakerNotes chỉ ở khung Presenter Notes, không vẽ lên slide.
## 2. Visual Guardrails (FLEXIBLE)
- 16:9, lề 30px, WCAG AA >= 4.5:1, H1 40–46pt / bullets >= 22pt / caption >= 18pt, tiếng Việt Unicode.
- Viền >= 3:1; Amber #D97706 (GHI NHỚ/điểm nhấn), Teal #0F766E (ĐỊNH NGHĨA/hồi tiếp), Crimson #DC2626 (lỗi/cảnh báo).
- >= 4 archetypes, tối đa 2 liên tiếp; không tiêu đề phụ chung chung.
- Hình kỹ thuật: dùng nguyên SVG/PNG đính kèm, hoặc bám đúng đặc tả hình học.
## 3. Slides
### SLIDE XX: [Tiêu đề nguyên văn]
- Type | Layout | KUs | ~X phút
- Bullets: [nguyên văn]
- Callout: [ĐỊNH NGHĨA CHUẨN — Teal | GHI NHỚ — Amber | LỖI THƯỜNG GẶP — Crimson]: [...]
- Visual: kind · mode · sourceAnchor · caption · altText · [đặc tả hình học hoặc SVG]
- Presenter notes: [lời nói trực tiếp]
- Sources: [...]
```

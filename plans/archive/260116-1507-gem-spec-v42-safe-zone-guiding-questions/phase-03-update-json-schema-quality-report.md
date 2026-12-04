# Phase 03: Update JSON Schema & Quality Report

## Context Links
- Parent: [plan.md](./plan.md)
- Depends: [Phase 01](./phase-01-update-safe-zone-layout.md), [Phase 02](./phase-02-update-guiding-questions.md)
- Target: `01_MASTER_SPEC.md` §16.1, §16.2, `02_PROMPTS.md`, `README.md`

## Overview
| Field | Value |
|-------|-------|
| Priority | P1 |
| Status | ✅ Completed |
| Effort | 45m |

Cập nhật JSON Schema và Quality Report theo các thay đổi từ Phase 01 & 02.

## Key Insights

- JSON Schema cần thêm `contentBorderZone` object
- Quality Report cần thêm checklist items mới
- README cần update changelog v4.2.0

## Requirements

### Functional
- [ ] Add `contentBorderZone` to style.layout
- [ ] Update `signatureOverlayZone` position options
- [ ] Add 2 Quality Report checklist items
- [ ] Update PROMPTS.md CONSISTENCY CHECK

### Non-Functional
- [ ] Valid JSON examples
- [ ] Clear changelog entry

## Architecture

### New JSON Schema Fields (§16.1)

```json
{
  "style": {
    "layout": {
      "ratio": "16:9",
      "contentBorderZone": {
        "topPx": 40,
        "bottomPx": 60,
        "leftPx": 50,
        "rightPx": 50
      },
      "signatureOverlayZone": {
        "enabled": true,
        "position": "bottom-right",
        "widthPx": 200,
        "heightPx": 60,
        "reserved": true
      },
      "safeMarginPx": 60,
      "maxBullets": 10
    }
  }
}
```

### New Quality Report Items (§16.2)

```markdown
- [ ] Content Border Zone: margin ≥ 40/60/50/50px (T/B/L/R)?
- [ ] Signature Overlay Zone: không có content trong vùng 60px dưới-phải?
- [ ] Guiding Questions types: có sử dụng connection/curiosity/deeper?
```

## Related Code Files

| File | Section | Action |
|------|---------|--------|
| `01_MASTER_SPEC.md` | §16.1 JSON Schema | ADD fields |
| `01_MASTER_SPEC.md` | §16.2 Quality Report | ADD items |
| `02_PROMPTS.md` | CONSISTENCY CHECK | UPDATE |
| `README.md` | CHANGELOG | ADD v4.2.0 |

## Implementation Steps

### Step 1: Update §16.1 JSON Schema Per-Slide
Add `contentBorderZone` object inside `style.layout`.

### Step 2: Update §16.2 Course Metadata
Add `contentBorderZone` to `designSystem.layout`.

### Step 3: Update §16.2 Quality Report Checklist
Add 2 new items:
```markdown
- [ ] Content Border Zone: margin ≥ 40/60/50/50px (T/B/L/R): OK?
- [ ] Guiding Questions types: sử dụng connection/curiosity/deeper nếu phù hợp: OK?
```

### Step 4: Update 02_PROMPTS.md CONSISTENCY CHECK
Add new checklist items to CONSISTENCY CHECK command.

### Step 5: Update README.md Changelog
```markdown
### v4.2.0 (2026-01-16)
- **ADDED:** Content Border Zone (§15.5.0) — margin 40/60/50/50px (T/B/L/R) cho overlay chữ ký
- **ENHANCED:** Signature Overlay Zone — cập nhật documentation, height 60px
- **ADDED:** 3 loại câu hỏi gợi mở mới: connection, curiosity, deeper (§13.4.2)
- **UPDATED:** JSON Schema — thêm contentBorderZone object
- **UPDATED:** Quality Report — thêm 2 checklist items mới
```

### Step 6: Update Version Number
Change version from 4.1.0 to 4.2.0 in:
- 01_MASTER_SPEC.md header
- README.md header

## Todo List

- [x] Add contentBorderZone to §16.1
- [x] Update signatureOverlayZone position
- [x] Add Quality Report checklist items
- [x] Update 02_PROMPTS.md CONSISTENCY CHECK
- [x] Add README.md changelog entry
- [x] Bump version to v4.2.0

## Success Criteria

- [x] JSON Schema valid and complete
- [x] Quality Report has all new items
- [x] PROMPTS.md updated
- [x] README changelog accurate
- [x] Version bumped to 4.2.0

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Invalid JSON example | High | Validate manually |
| Missing cross-references | Medium | Search & replace |

## Security Considerations
N/A - Documentation update only

## Next Steps
→ Implementation complete after this phase

---
*Phase created: 2026-01-16*
*Completed: 2026-01-16*

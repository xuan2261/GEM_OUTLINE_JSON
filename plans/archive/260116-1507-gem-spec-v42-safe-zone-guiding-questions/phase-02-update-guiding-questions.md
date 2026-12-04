# Phase 02: Update Guiding Questions Policy

## Context Links
- Parent: [plan.md](./plan.md)
- Depends: [Phase 01](./phase-01-update-safe-zone-layout.md)
- Target: `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` §13.4

## Overview
| Field | Value |
|-------|-------|
| Priority | P1 |
| Status | ✅ Completed |
| Effort | 30m |

Tăng cường Guiding Questions Policy để phát huy tính chủ động, tích cực của học viên.

## Key Insights

- Spec hiện tại: ≥30% slides có guiding questions → **GIỮ NGUYÊN**
- Thêm các loại câu hỏi mới: connection, curiosity, deeper
- Mục đích: Phát huy tính chủ động, tích cực của học viên

## Requirements

### Functional
- [ ] Giữ nguyên minimum ratio 30%
- [ ] Thêm 3 loại câu hỏi mới
- [ ] Cập nhật ví dụ và mô tả

### Non-Functional
- [ ] Ví dụ rõ ràng cho mỗi loại câu hỏi
- [ ] Speaker notes integration updated

## Architecture

### New Question Types

| Type | Mô tả | Ví dụ |
|------|-------|-------|
| `connection` | Liên kết kiến thức cũ | "Kiến thức này liên quan gì đến bài về X?" |
| `curiosity` | Kích thích tò mò | "Điều gì sẽ xảy ra nếu chúng ta thay đổi Y?" |
| `deeper` | Tìm hiểu sâu hơn | "Tại sao các kỹ sư lại chọn giải pháp này?" |

### Updated Per Slide Type

| Slide Type | Before | After |
|------------|--------|-------|
| `concept` | 1-2 câu | 2-3 câu |
| `mechanism` | 1-2 câu | 2-3 câu |
| `diagram` | 1 câu | 1-2 câu |
| `example` | 1-2 câu | 2 câu |
| `application` | 1-2 câu | 2 câu |
| `comparison` | 1 câu | 2 câu |

## Related Code Files

| File | Section | Action |
|------|---------|--------|
| `01_MASTER_SPEC.md` | §13.4.1 | UPDATE ratio |
| `01_MASTER_SPEC.md` | §13.4.2 | ADD new types |

## Implementation Steps

### Step 1: Keep §13.4.1 Minimum Requirement (30%)
Giữ nguyên ratio 30%, chỉ cập nhật mô tả mục đích:
```markdown
**Minimum Requirement:**
- **≥30%** slides phải có ít nhất 1 guiding question
- Mục đích: Phát huy tính chủ động, tích cực của học viên
```

### Step 2: Keep Per Slide Type Table
Giữ nguyên số lượng câu hỏi hiện tại.

### Step 3: Add New Question Types to §13.4.2
```markdown
| `connection` | "Liên quan gì đến bài về X?" | Liên kết kiến thức |
| `curiosity` | "Điều gì xảy ra nếu...?" | Kích thích tò mò |
| `deeper` | "Tại sao chọn giải pháp này?" | Tìm hiểu sâu hơn |
```

### Step 4: Update Speaker Notes Integration (§13.4.3)
Ensure timing guidance covers new question types.

## Todo List

- [x] Giữ nguyên §13.4.1 ratio 30%
- [x] Add 3 new question types to §13.4.2
- [x] Update examples cho các loại mới
- [x] Verify JSON schema compatibility

## Success Criteria

- [x] Minimum ratio giữ 30%
- [x] 3 new question types documented
- [x] Examples provided for each new type
- [x] guidingQuestions types array updated in JSON schema

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Too many questions overwhelming | Low | Keep as minimum, not maximum |
| Confusion with existing types | Low | Clear descriptions + examples |

## Security Considerations
N/A - Documentation update only

## Next Steps
→ Phase 03: Update JSON Schema & Quality Report

---
*Phase created: 2026-01-16*
*Completed: 2026-01-16*

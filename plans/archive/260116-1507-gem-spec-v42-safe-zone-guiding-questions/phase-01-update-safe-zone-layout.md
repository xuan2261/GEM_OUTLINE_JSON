# Phase 01: Update Safe Zone / Content Border Zone

## Context Links
- Parent: [plan.md](./plan.md)
- Target: `GEM_LECTURE_PACKAGE_V4_OPTIMIZED/01_MASTER_SPEC.md` §15.5

## Overview
| Field | Value |
|-------|-------|
| Priority | P1 |
| Status | ✅ Completed |
| Effort | 45m |

Mở rộng Safe Zone Policy thành Content Border Zone để tạo "khung" quanh slide, dành vùng overlay chữ ký.

## Key Insights

- Spec hiện tại chỉ có signature zone ở góc dưới-phải (200×60px)
- User cần vùng trống ở DƯỚI slide để overlay 1 dòng text chữ ký
- Giữ signature zone ở bottom-right (như hiện tại)
- Approach: Inner content box với outer margin 4 cạnh (40/60/50/50)

## Requirements

### Functional
- [ ] Content Border Zone với margin 4 cạnh (50/80/50/50px)
- [ ] Signature Overlay Zone ở bottom-center
- [ ] Visual/diagram phải có margin bottom ≥100px

### Non-Functional
- [ ] Backward compatible với v4.1.0
- [ ] Clear documentation cho implementers

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    TOP MARGIN (40px)                     │
├─────────────────────────────────────────────────────────┤
│     │                                           │       │
│  L  │                                           │   R   │
│  E  │           CONTENT SAFE AREA               │   I   │
│  F  │        (All content goes here)            │   G   │
│  T  │                                           │   H   │
│     │                                           │   T   │
│ 50  │                                           │  50   │
│ px  │                                           │  px   │
├─────────────────────────────────────────────────────────┤
│              BOTTOM MARGIN (60px)                        │
│         ┌─────────────────────────────┐                  │
│         │  SIGNATURE OVERLAY ZONE     │                  │
│         │     (40px height)           │                  │
│         └─────────────────────────────┘                  │
└─────────────────────────────────────────────────────────┘
```

## Related Code Files

| File | Section | Action |
|------|---------|--------|
| `01_MASTER_SPEC.md` | §15.5 | UPDATE |
| `01_MASTER_SPEC.md` | §15.5.1 | UPDATE |

## Implementation Steps

### Step 1: Update §15.5 Header
Replace current §15.5 with new Content Border Zone section.

### Step 2: Add §15.5.0 Content Border Zone
```markdown
### 15.5.0 Content Border Zone (BẮT BUỘC)
> Mục đích: Tạo "khung" quanh slide để nội dung không tràn ra ngoài,
> dành vùng trống để overlay chữ ký/logo sau khi xuất.

| Cạnh | Margin | Lý do |
|------|--------|-------|
| **Top** | 40px | Header zone (tối thiểu) |
| **Bottom** | 60px | Signature/footer overlay |
| **Left** | 50px | Print/projection safe |
| **Right** | 50px | Print/projection safe |

**Content Box:** Toàn bộ nội dung slide (text, visual, bullets) phải nằm
trong vùng sau khi trừ margin 4 cạnh.
```

### Step 3: Update §15.5.1 Signature Zone
Giữ nguyên position `bottom-right`, chỉ cập nhật height và documentation.

### Step 4: Add Visual Margin Rule
```markdown
**Quy tắc Visual:**
- Diagram/table → margin bottom ≥80px từ cạnh dưới slide
- Caption/footnote → đặt ở trên vùng signature hoặc left-aligned
- Không có text quan trọng trong vùng 80px dưới cùng
```

## Todo List

- [x] Backup current §15.5 content
- [x] Add §15.5.0 Content Border Zone
- [x] Update §15.5.1 Signature Zone
- [x] Add visual margin rules
- [x] Verify cross-references

## Success Criteria

- [x] Content Border Zone defined with 4-side margins
- [x] Signature Overlay Zone documented
- [x] ASCII diagram included for clarity
- [x] No broken links/references

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Breaking existing slides | Medium | Backward-compatible defaults |
| Confusion with old spec | Low | Clear version bump |

## Security Considerations
N/A - Documentation update only

## Next Steps
→ Phase 02: Update Guiding Questions

---
*Phase created: 2026-01-16*
*Completed: 2026-01-16*

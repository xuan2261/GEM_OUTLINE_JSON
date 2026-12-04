# Brainstorm Report: Áp dụng Stage Reordering cho GEM_LECTURE_PACKAGE

**Date:** 2026-01-17 08:31
**Context:** Áp dụng plan `260117-0520-stage4-independence-optimization` cho `GEM_LECTURE_PACKAGE_V4_OPTIMIZED`

---

## 1. Executive Summary

User muốn áp dụng plan đã hoàn thành cho PRESENTATION package sang LECTURE package. Sau khi phân tích cả hai packages, tôi thấy **CÓ THỂ áp dụng** với effort tương đương (~3h) và các thay đổi tương tự.

**Kết luận:** ✅ Feasible, recommended approach là "Mirror Plan" - áp dụng gần như y hệt.

---

## 2. So sánh 2 Packages

### 2.1 Cấu trúc Pipeline Hiện tại

| Stage | PRESENTATION v5 (AFTER plan) | LECTURE v4.2 (BEFORE) |
|-------|------------------------------|------------------------|
| 1 | Content Map + KU + Coverage | Content Analysis (5 outputs) |
| 1.1 | - | Visual Inventory (Optional) |
| 2 | Outline Full | - |
| 2A | - | Skeleton & Coverage |
| 2B | - | Content Detail |
| **3** | **Slide Gen Prompts (NEW)** | Universal JSON (batch) |
| 3A | - | - |
| 3B | - | Banana-ready JSON |
| 4 | - | Slide Gen Prompts (PHẦN D) |
| 4A | Universal JSON | - |
| 4B | Banana JSON | - |

### 2.2 Key Differences

| Aspect | PRESENTATION | LECTURE |
|--------|--------------|---------|
| Stage 2 split | No (single Stage 2) | Yes (2A + 2B) |
| Visual Inventory | Not separate stage | Stage 1.1 (optional) |
| Slide Gen Prompts | §17.7 (was PHẦN D) | §16 PHẦN D |
| Current location | STAGE 3 (after reorder) | STAGE 4 (still old) |

---

## 3. Target State cho LECTURE Package

```
CURRENT LECTURE:                    TARGET LECTURE:
─────────────────                   ───────────────
STAGE 1   → Content Analysis        STAGE 1   → Content Analysis
STAGE 1.1 → Visual Inventory        STAGE 1.1 → Visual Inventory (unchanged)
STAGE 2A  → Skeleton                STAGE 2A  → Skeleton
STAGE 2B  → Content Detail          STAGE 2B  → Content Detail
STAGE 3A  → Universal JSON          STAGE 3   → Slide Gen Prompts ← MOVED UP
STAGE 3B  → Banana JSON             STAGE 4A  → Universal JSON ← WAS 3A
STAGE 4   → Slide Gen Prompts       STAGE 4B  → Banana JSON ← WAS 3B
```

---

## 4. Implementation Approach Options

### Option A: Mirror Plan (RECOMMENDED ⭐)

**Mô tả:** Áp dụng gần như y hệt plan đã hoàn thành.

**Phases:**
1. Phase 1: Update §16 PHẦN D → "STAGE 3 — SLIDE GENERATION PROMPTS"
2. Phase 2: Renumber Stage 3A → 4A, Stage 3B → 4B throughout docs
3. Phase 3: Validation & Testing

**Effort:** ~3h (same as original)

**Pros:**
- Đã có template và checklist từ plan trước
- Consistent giữa 2 packages
- Proven approach

**Cons:**
- LECTURE có Stage 2A/2B split, cần verify field extraction

### Option B: Simplified Renumber

**Mô tả:** Chỉ renumber stages, không thêm Phase 3.1/3.2 chi tiết.

**Effort:** ~1.5h

**Pros:**
- Nhanh hơn
- Less invasive

**Cons:**
- LECTURE package sẽ thiếu DATA EXTRACTION & DESIGN SYSTEM INJECTION phases
- Inconsistent với PRESENTATION package

### Option C: Full Sync (Most Thorough)

**Mô tả:** Sync hoàn toàn cấu trúc LECTURE với PRESENTATION (bao gồm merge Stage 2A+2B).

**Effort:** ~5-6h

**Pros:**
- 2 packages identical
- Easier maintenance

**Cons:**
- Breaking change lớn
- Stage 2A/2B split có thể là feature tốt (không nên bỏ)

---

## 5. Recommended Approach: Option A (Mirror Plan)

### 5.1 Rationale

1. **Consistency:** 2 packages nên có cùng stage numbering logic
2. **Proven:** Plan đã được validate và complete
3. **Moderate effort:** 3h là reasonable

### 5.2 Files cần thay đổi

| File | Changes |
|------|---------|
| `01_MASTER_SPEC.md` | §16 PHẦN D → STAGE 3, add Phase 3.1/3.2/3.3 |
| `02_PROMPTS.md` | Renumber Stage 3A→4A, 3B→4B, 4→3 |
| `03_BANANA_MAPPING.md` | Update references (nếu có) |
| `04_SLIDE_DESIGN_AND_GEM_KB.md` | Update §16-18 references |
| `README.md` | Update pipeline diagram |

### 5.3 Field Count Verification

LECTURE Stage 2B output có **16 fields** (theo 02_PROMPTS.md):
1. Title
2. Slide type
3. Session
4. Section
5. Learning objective
6. Covered KUs
7. Bullets (On-slide)
8. Notes elaboration
9. Speaker Notes Script
10. Density level
11. Definition box
12. Remember box
13. Key terms
14. Mini-check / Common mistakes
15. Visual suggestion
16. Sources

⚠️ **Khác biệt:** PRESENTATION có 29 fields, LECTURE có 16 fields.
→ Cần điều chỉnh Phase 3.1 extraction checklist cho phù hợp.

---

## 6. Risk Assessment

| Risk | Level | Mitigation |
|------|-------|------------|
| Breaking existing Gem instructions | Medium | Full testing required |
| Field count mismatch | Low | Recount từ actual Stage 2B output |
| Documentation inconsistency | Medium | Thorough review all 4 files |

---

## 7. Questions for User

1. **Keep Stage 1.1 (Visual Inventory)?** Có giữ nguyên hay merge vào Stage 1?
2. **Field count:** Xác nhận 16 fields từ Stage 2B hay cần verify lại?
3. **Timeline:** Có muốn implement ngay hay schedule cho sau?

---

## 8. Next Steps (if approved)

1. Create plan directory: `plans/260117-xxxx-lecture-stage-reordering/`
2. Create 3 phase files (mirror PRESENTATION plan)
3. Execute Phase 1 → Review → Phase 2 → Review → Phase 3
4. Final validation

---

*Report generated: 2026-01-17 08:31*

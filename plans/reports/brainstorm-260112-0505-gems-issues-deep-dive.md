# Deep Dive: Gems Test Issues Analysis

> **Report Type:** Detailed Issue Analysis
> **Date:** 2026-01-12
> **Source:** Test_New/2026-01-12_04-59-50_Phân tích Bài giảng Kỹ thuật Xung.md

---

## Issue #1: Citation Format VIOLATION 🔴

### Severity: CRITICAL

### Rule Reference
- **CORE_RULES_v4_0.md Line 79:**
  > `- **Citation Format**: Dùng [cite: xxx] - KHÔNG dùng [cite_start] hay biến thể.`

### Evidence from Test Conversation

**Location:** Lines 1141-1144, 1208-1209, 1295-1296, 1335-1337, 1381-1384

**Examples Found:**

```json
// ❌ WRONG FORMAT (Current Gem Output)
"bulletsOnSlide": [
  "[cite_start]\"Phần 1: Nhập môn, khái niệm cơ bản về tín hiệu xung [cite: 20-22].\",
  "[cite_start]\"Ưu điểm: Độ tin cậy cao, khả năng chống nhiễu tốt[cite: 166, 207].\",
  "\"Độ rộng xung (τx): Thời gian tồn tại của xung; [cite_start]Độ rộng đỉnh (τd) [cite: 178-179].\""
]
```

**Pattern Analysis:**
| Pattern Found | Count | Status |
|--------------|-------|--------|
| `[cite_start]"text[cite: xxx]."` | 47+ | ❌ Wrong |
| `"text [cite: xxx]."` | 0 | ✅ Expected |

### Root Cause
Gemini model có built-in citation behavior sử dụng `[cite_start]...[cite_end]` format. Mặc dù CORE_RULES đã chỉ định format `[cite: xxx]`, Gem vẫn thêm `[cite_start]` prefix.

### Impact
- JSON output có syntax không clean
- Post-processing phải strip `[cite_start]` tags
- Không match với expected schema

### Recommended Fix

**Option A: Update Instructions (Recommended)**
Thêm vào phần Instructions của Gem:
```markdown
## ⚠️ CITATION FORMAT - CRITICAL
- PHẢI DÙNG: "Nội dung văn bản [cite: số_trang]."
- TUYỆT ĐỐI KHÔNG DÙNG: [cite_start], [cite_end], hoặc bất kỳ prefix/suffix nào
- Gemini mặc định thêm [cite_start] - BẠN PHẢI BỎ CHÚNG ĐI
- Ví dụ đúng: "Độ tin cậy cao, khả năng chống nhiễu [cite: 166, 207]."
- Ví dụ sai: [cite_start]"Độ tin cậy cao [cite: 166]."
```

**Option B: Post-processing Script**
```python
import re
def clean_citations(text):
    # Remove [cite_start] prefix
    text = re.sub(r'\[cite_start\]', '', text)
    # Remove [cite_end] if present
    text = re.sub(r'\[cite_end\]', '', text)
    return text
```

**Recommendation:** Implement Option A first, Option B as fallback.

---

## Issue #2: Incomplete JSON Export 🟡

### Severity: MEDIUM

### Evidence
- **Planned slides:** 76 (from FinalN calculation)
- **Exported slides:** ~61 (Batch 1-11)
- **Missing:** 15 slides (Batch 12-16)

### Root Cause Analysis
1. **User-side:** Test chưa hoàn thành - user dừng giữa chừng
2. **Gem-side:** Không có vấn đề - Gem đang chờ prompt "có" để tiếp tục

### Verification
Line 1249:
> "Bạn có muốn tiếp tục xuất Batch 2 (Slides 06-11)..."

Gem đã hỏi xác nhận và chờ user response → Behavior đúng.

### Impact
- Không thể validate full coverage
- Quality Report chưa được generate

### Recommended Action
1. Complete full 76-slide export test
2. Verify Quality Report được generate ở cuối
3. Không cần sửa Instructions

---

## Issue #3: Quality Report Missing 🟡

### Severity: MEDIUM

### Rule Reference
- **EXECUTION_CHECKLIST_v4_0.md Section I:**
  > Quality Report checklist với Diagram/Table ratio, Word count validation, etc.

### Evidence
Không tìm thấy Quality Report trong conversation output. Export dừng ở Batch 11.

### Expected Output
```json
{
  "qualityReport": {
    "timeExtractionPresent": true,
    "pacingAssumptionsShown": true,
    "sessionTemplateComplete": true,
    "coverageGatePending0": true,
    "oneIdeaPerSlide": true,
    "diagramTableRatio": "57% (≥40%)",
    "bulletsPerSlide": "≤10",
    "bulletTwoTierApplied": true,
    "wordCountValidated": true,
    "fontMinRespected": true,
    "wcagAA": true,
    "altTextPresent": true,
    "sourcesPresent": true,
    "glossaryLockConsistent": true,
    "citationFormat": "[cite: xxx]"
  }
}
```

### Root Cause
Test incomplete - Quality Report chỉ được generate sau khi xuất tất cả slides.

### Recommended Fix
1. Add explicit reminder in Instructions:
```markdown
## FINAL STEP - MANDATORY
Sau khi xuất Batch cuối cùng:
1. PHẢI tạo Quality Report (JSON hoặc Table)
2. PHẢI báo "EXPORT COMPLETE - Coverage Gate PASS"
3. KHÔNG chờ user hỏi - tự động xuất
```

---

## Issue #4: Session Template Partial Compliance 🟡

### Severity: MEDIUM

### Rule Reference
- **CORE_RULES_v4_0.md Section 4:**
  > Mỗi buổi BẮT BUỘC có: CHECK-PREVIOUS (MCQ+Essay) + PURPOSE + CORE + CONCLUSION

### Evidence Analysis

| Session | MCQ | Essay | Purpose | Conclusion |
|---------|-----|-------|---------|------------|
| Buổi 1 | ⚠️ | ✅ Slide 5 | ✅ Slides 2-3 | ✅ Slides 21-22 |
| Buổi 2 | ✅ Slide 24 | ✅ Slide 25 | ❌ Missing | ✅ Slides 42-43 |
| Buổi 3 | ✅ Slide 46 | ✅ Slide 47 | ❌ Missing | ✅ Slides 59-61 |
| Buổi 4 | N/A (Lab) | N/A | ✅ Slide 63 | ✅ Slides 70-71 |

### Issues Found

**1. Buổi 1 thiếu MCQ riêng:**
- Slide 5 chỉ là Essay (check_previous_essay)
- Không có slide check_previous_mcq

**2. Buổi 2, 3 thiếu Purpose slide:**
- Không có slide type="purpose" hoặc "outcomes"
- Chỉ có session_divider rồi nhảy thẳng vào Check Previous

### Root Cause
1. Buổi 1: Outline đã note "Kiểm tra bài cũ (Bổ trợ)" - không phải Check Previous thật
2. Buổi 2, 3: Gem optimize bỏ Purpose vì đã có ở Buổi 1

### Recommended Fix
Update CORE_RULES:
```markdown
### 4. SESSION TEMPLATE (Cấu trúc theo buổi)
Mỗi buổi/cặp tiết (90 phút) BẮT BUỘC có 4 cụm theo thứ tự:

1. **CHECK-PREVIOUS**: 2 slide liên tiếp
   - Slide 1: `type: check_previous_mcq` (3-5 câu MCQ)
   - Slide 2: `type: check_previous_essay` (1-2 câu tự luận)
   - ⚠️ BUỔI 1: Nếu là bài đầu tiên của môn, có thể thay bằng "Kiến thức bổ trợ" nhưng PHẢI có ít nhất 1 MCQ

2. **PURPOSE/OUTCOMES**: 1 slide (3–6 outcomes)
   - ⚠️ MỖI BUỔI đều cần Purpose slide riêng
   - Không dùng chung Purpose của Buổi 1

3. **CORE CONTENT**: Phần lớn slide

4. **CONCLUSION_GUIDANCE**: 1–3 slide
```

---

## Issue #5: Glossary Under-sized 🟢

### Severity: LOW

### Rule Reference
- **CORE_RULES_v4_0.md Line 83:**
  > Tạo 15–40 thuật ngữ cốt lõi.

### Evidence
From conversation line ~100-140:
```
## PHẦN 1.5: GLOSSARY (TERM LOCK)
11 thuật ngữ cốt lõi:
- Tín hiệu xung
- Biên độ (Um)
- Độ rộng xung (τx)
- Độ rỗng (Qx)
- Hằng số thời gian (τ)
- Mạch hạn biên
- Mạch vi phân
- Mạch tích phân
- Dao động đa hài
- Trigger Schmitt
- Mạch tạo xung nhọn
```

**Count:** 11 terms (Below minimum 15)

### Missing Terms (Suggestions)
- Độ rộng đỉnh (τd)
- Sườn trước/sau (τstr, τss)
- Độ sụt đỉnh (ΔU)
- Chu kỳ (Tx)
- Hệ số đầy (γ)
- Phân cực thuận/ngược
- Trạng thái bão hòa
- Quá trình quá độ

### Root Cause
Gem tạo glossary với số lượng tối thiểu nhất có thể để tiết kiệm tokens.

### Recommended Fix
Update Instructions:
```markdown
## GLOSSARY REQUIREMENTS
- Số lượng: 15-40 thuật ngữ (TỐI THIỂU 15)
- Ưu tiên: Thuật ngữ kỹ thuật, ký hiệu, công thức
- Bao gồm: Tất cả ký hiệu toán học (τx, Um, Qx, γ, τstr, τss, ΔU, Tx, Fx)
```

---

## Issue #6: Word Count Not Explicitly Validated 🟢

### Severity: LOW

### Rule Reference
- **CORE_RULES_v4_0.md Line 21:**
  > ⚠️ WORD COUNT VALIDATION: Trước khi xuất JSON, đếm số từ mỗi bullet

### Evidence
Gem mentions "Word Count đã được tối ưu cho Bullet Two-tier" (Line 1277) nhưng không show actual counts.

### Sample Verification (Manual Count)

**Slide 6 - bulletsOnSlide[0]:**
> "Vai trò: Sử dụng rộng rãi trong thông tin liên lạc, radar, tự động hóa và điều khiển."

Word count: 12 ✅ (Rule: 10-16)

**Slide 6 - notesElaboration[0]:**
> "Kỹ thuật xung là nền tảng của các hệ thống số hiện đại, cho phép xử lý tín hiệu rời rạc hiệu quả."

Word count: 18 ⚠️ (Rule: 20-35) - SLIGHTLY UNDER

**Slide 8 - bulletsOnSlide[0]:**
> "Biên độ (Um): Giá trị điện áp hoặc dòng điện lớn nhất của tín hiệu xung."

Word count: 12 ✅

### Analysis
- On-slide bullets: Generally compliant (10-16)
- Notes elaboration: Sometimes under minimum (< 20)

### Recommended Fix
Add validation step in Instructions:
```markdown
## WORD COUNT CHECKPOINT
Trước mỗi batch JSON, thực hiện:
1. Đếm số từ 2-3 bullets ngẫu nhiên
2. Nếu on-slide < 10 hoặc > 16 → sửa
3. Nếu notes < 20 hoặc > 35 → sửa
4. Ghi note: "Word count spot-check: ✓"
```

---

## Summary: Priority Matrix

| Issue | Severity | Effort | Priority | Action |
|-------|----------|--------|----------|--------|
| #1 Citation Format | 🔴 Critical | Low | P0 | Update Instructions immediately |
| #3 Quality Report | 🟡 Medium | Low | P1 | Add final step reminder |
| #4 Session Template | 🟡 Medium | Medium | P1 | Clarify rules per session |
| #2 Incomplete Export | 🟡 Medium | N/A | P2 | Complete test (user action) |
| #5 Glossary Size | 🟢 Low | Low | P3 | Increase minimum requirement |
| #6 Word Count | 🟢 Low | Low | P3 | Add explicit checkpoint |

---

## Next Steps

1. **Immediate (P0):** Fix Citation Format in Instructions
2. **Short-term (P1):** Update CORE_RULES for Session Template + Quality Report
3. **Validation:** Complete full 76-slide test with updated rules
4. **Optional (P3):** Expand Glossary minimum, add Word Count checkpoint

---

*Report generated: 2026-01-12*
*Analyst: Claude Brainstormer Agent*

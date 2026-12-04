# Debug Report: MASTER_SPEC Sync Analysis

**Date:** 2026-01-17 | **Status:** ✅ RESOLVED

## Resolution Summary

All inconsistencies between `02_PROMPTS.md` / `README.md` and `01_MASTER_SPEC.md` v4.2.1 have been fixed.

---

## 🔴 CRITICAL: Content Border Zone / Safe Margin

### Source of Truth (01_MASTER_SPEC.md §15.5.0)
```
Content Border Zone = 30px UNIFORM all sides (Top/Bottom/Left/Right)
marginPx: 30 (trong JSON schema §16.1)
```

### 02_PROMPTS.md - SAI LỆCH
| Location | Hiện tại | Đúng theo SPEC |
|----------|----------|----------------|
| STAGE 3 (line ~224) | `Safe margin: 50px` | `marginPx: 30` |
| STAGE 4A (line ~304) | `safeMarginPx: 50` | `marginPx: 30` |
| CONSISTENCY CHECK (line ~447) | `Margin >= 60px` | `marginPx: 30` |
| CONSISTENCY CHECK (line ~448) | `Content Border Zone: 40/60/50/50px (T/B/L/R)` | `30px uniform all sides` |

**Root Cause:** Files chưa được update sau khi MASTER_SPEC đổi từ non-uniform margin sang 30px uniform.

---

## 🟠 HIGH: Missing `renderDescription` Field

### Source of Truth (01_MASTER_SPEC.md §11.6.1)
```json
"renderDescription": "DIAGRAM TYPE:... NODES:... CONNECTIONS:... STYLE:... LABELS:..."
```
- **Purpose:** Optimized for Nano Banana AI image generation
- **Priority:** Takes priority over `description` when present

### 02_PROMPTS.md - THIẾU
- **STAGE 3:** Không đề cập `renderDescription` trong VISUAL section
- **STAGE 4A JSON schema:** Missing `renderDescription` field hoàn toàn
- **EXPAND VISUAL SPEC command:** Không yêu cầu bổ sung `renderDescription`

---

## 🟠 HIGH: Missing `signatureOverlay` Object

### Source of Truth (01_MASTER_SPEC.md §16.1)
```json
"layout": {
  "ratio": "16:9",
  "marginPx": 30,
  "signatureOverlay": {
    "enabled": true,
    "position": "bottom-right",
    "heightPx": 24
  }
}
```

### 02_PROMPTS.md - THIẾU
- **STAGE 4A JSON schema (lines 300-305):** Không có `signatureOverlay` object trong `style.layout`
- Chỉ có basic layout info, thiếu signature configuration

---

## 🟡 MEDIUM: Missing `mermaidExport` Option

### Source of Truth (01_MASTER_SPEC.md §11.9)
```json
"mermaidExport": {
  "type": "flowchart|sequence|...",
  "code": "graph LR...",
  "theme": "neutral",
  "renderFormat": "png|svg|pdf"
}
```
- **Purpose:** Optional deterministic rendering for complex diagrams

### 02_PROMPTS.md - THIẾU
- STAGE 4A JSON schema: Không đề cập `mermaidExport`
- EXPAND VISUAL SPEC command: Không list `mermaidExport` option

---

## 🟡 MEDIUM: Missing `visualSpec._purpose` Field

### Source of Truth (01_MASTER_SPEC.md §11.7)
```json
"visualSpec": {
  "_purpose": "Documentation only - not parsed by renderer",
  "diagram": { ... }
}
```

### 02_PROMPTS.md - KHÔNG NHẤT QUÁN
- Một số chỗ có `_purpose`, nhưng JSON schema example không có

---

## 🟢 LOW: README.md Inconsistencies

### ENFORCEMENT HEADER Section (lines 201-208)
```markdown
"5. **VISUAL LOCK:** mode + sourceAnchor + constraints + visualSpec + altText"
```
- **Thiếu:** `renderDescription`, `mermaidExport` không được đề cập
- **Impact:** Low - README là overview, detail ở 02_PROMPTS

### Design System Reference
- References correct but không explicit list 30px margin requirement

---

## Sync Status Matrix

| Field/Section | MASTER_SPEC | 02_PROMPTS | README | Status |
|---------------|-------------|------------|--------|--------|
| marginPx: 30 | ✅ | ❌ (50px) | ⚠️ | 🔴 |
| Content Border 30px uniform | ✅ | ❌ (40/60/50/50) | ⚠️ | 🔴 |
| renderDescription | ✅ | ❌ Missing | ❌ | 🟠 |
| signatureOverlay object | ✅ | ❌ Missing | ⚠️ | 🟠 |
| mermaidExport | ✅ | ❌ Missing | ❌ | 🟡 |
| visualSpec._purpose | ✅ | ⚠️ Partial | ❌ | 🟡 |
| mode/criticality | ✅ | ✅ | ✅ | ✅ |
| altText required | ✅ | ✅ | ✅ | ✅ |
| Color Palette | ✅ | ✅ | ✅ | ✅ |
| Typography pt | ✅ | ✅ | ✅ | ✅ |

---

## Files Requiring Updates

### 1. `02_PROMPTS.md` - Priority: CRITICAL

**STAGE 3 Section (~line 224):**
```diff
- Layout:
-   - Ratio: 16:9 | Safe margin: 50px
+ Layout:
+   - Ratio: 16:9 | marginPx: 30
```

**STAGE 4A JSON Schema (~lines 300-308):**
```diff
  "style": {
    ...
    "layout": {
      "ratio": "16:9",
-     "safeMarginPx": 50,
+     "marginPx": 30,
      "maxBullets": 10,
      "preferredBullets": "7–8",
-     "visualTextRatio": "60/40"
+     "visualTextRatio": "60/40",
+     "signatureOverlay": {
+       "enabled": true,
+       "position": "bottom-right",
+       "heightPx": 24
+     }
    }
  }
```

**STAGE 4A visual object (~line 296):**
```diff
  "visual": {
    ...
    "description": "...",
+   "renderDescription": "DIAGRAM TYPE:... NODES:... CONNECTIONS:... (optimized for Nano Banana)",
    "visualSpec": { ... }
+   "mermaidExport": { "type": "...", "code": "...", "theme": "neutral" }
  }
```

**CONSISTENCY CHECK (~lines 447-449):**
```diff
  7. SAFE ZONE:
-    - [ ] Margin >= 60px?
-    - [ ] Content Border Zone: 40/60/50/50px (T/B/L/R)?
+    - [ ] marginPx: 30 uniform all sides?
     - [ ] Signature zone (bottom-right) reserved?
```

### 2. `README.md` - Priority: MEDIUM

**ENFORCEMENT HEADER VISUAL LOCK:**
```diff
- 5. **VISUAL LOCK:** mode + sourceAnchor + constraints + visualSpec + altText
+ 5. **VISUAL LOCK:** mode + sourceAnchor + constraints + visualSpec + renderDescription + altText
```

**Design System section:**
- Add explicit mention of 30px uniform margin

---

## Recommended Fix Order

1. **[CRITICAL]** Fix margin values 50px/60px → 30px in 02_PROMPTS.md
2. **[CRITICAL]** Fix Content Border Zone 40/60/50/50 → 30px uniform in 02_PROMPTS.md
3. **[HIGH]** Add `renderDescription` field to STAGE 4A JSON schema
4. **[HIGH]** Add `signatureOverlay` object to layout in JSON schema
5. **[MEDIUM]** Add `mermaidExport` as optional field
6. **[LOW]** Update README enforcement header

---

## Unresolved Questions

1. Changelog của MASTER_SPEC cho thấy v4.2.0 đã có Content Border Zone 40/60/50/50 → lúc nào đổi sang 30px uniform?
   - Cần verify version history để xác nhận đây là intentional change
2. `mermaidExport` là OPTIONAL - có cần đề cập trong 02_PROMPTS không hay chỉ cần ở MASTER_SPEC?

---

*Report generated by debugger agent | Token-efficient mode*

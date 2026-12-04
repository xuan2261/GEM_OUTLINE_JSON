# Dependency Analysis: 04_SLIDE_GEN_KB.md References

**Date:** 2026-01-16 | **Researcher ID:** a42f716

---

## 1. Direct File References to `04_SLIDE_GEN_KB.md`

### README.md
| Line | Context | Reference Type |
|------|---------|----------------|
| 16 | File table | `04_SLIDE_GEN_KB.md` - KB for Slide Generation Prompts |
| 88 | Pipeline diagram | `Reference: 04_SLIDE_GEN_KB.md (Master Template §16, Gem Integration §17)` |
| 104 | Summary table | Stage 4 references `04_SLIDE_GEN_KB` |
| 185 | Enforcement header | "Tuân thủ 04_SLIDE_GEN_KB.md" |
| 236 | Knowledge upload | File #4 upload instruction |

### 01_MASTER_SPEC.md
| Line | Context | Reference Type |
|------|---------|----------------|
| 993-994 | PHẦN D description | `Reference: xem 04_SLIDE_GEN_KB.md` |

### 02_PROMPTS.md
| Line | Context | Reference Type |
|------|---------|----------------|
| 255 | Stage 4 command header | `Ref: §16 PHẦN D, 04_SLIDE_GEN_KB.md` |

---

## 2. Section References (§16, §17)

### Current Structure in 04_SLIDE_GEN_KB.md
- **§16** = Master Prompt Template (lines 571-635)
- **§17** = Gem Ecosystem Integration (lines 639-1222)

### References Found

| File | Line | Reference | Context |
|------|------|-----------|---------|
| README.md | 77 | `§16.1` | Stage 3A schema reference |
| README.md | 88 | `§16, §17` | Stage 4 pipeline box |
| README.md | 102 | `§16.1` | Summary table - Stage 3A |
| 01_MASTER_SPEC.md | 993 | `§16 PHẦN D` | Output format section |

---

## 3. "Stage 4" and "Slide Generation Prompts" References

| File | Lines | Context |
|------|-------|---------|
| README.md | 83-89 | Pipeline diagram - Stage 4 box |
| README.md | 104, 367-448 | Command instructions |
| README.md | 503 | Commands table |
| 01_MASTER_SPEC.md | 991-994 | PHẦN D description |
| 02_PROMPTS.md | 253-342 | Full Stage 4 command template |
| 02_PROMPTS.md | 590-645 | Quick copy-paste version |

---

## 4. Update Requirements After Split

### If splitting into 04A + 04B:

**Option B Structure (proposed):**
- `04A_SLIDE_PROMPT_KB.md` - General KB (§1-15)
- `04B_GEM_INTEGRATION.md` - Gem-specific (§16-17)

### Files Requiring Updates

| File | Action | Details |
|------|--------|---------|
| **README.md** | UPDATE | Lines 16, 88, 104, 185, 236 - add 04B reference |
| **01_MASTER_SPEC.md** | UPDATE | Line 993-994 - reference both files |
| **02_PROMPTS.md** | UPDATE | Line 255 - reference 04B for Gem integration |

### Specific Changes Needed

1. **README.md line 16** (file table):
   ```
   | 4 | `04A_SLIDE_PROMPT_KB.md` | KB for Slide Generation Prompts | ✅ |
   | 5 | `04B_GEM_INTEGRATION.md` | Gem Ecosystem Integration | ✅ |
   ```

2. **README.md line 88** (pipeline diagram):
   ```
   Reference: 04A (Master Template §16), 04B (Gem Integration §17)
   ```

3. **README.md line 236** (upload instructions):
   ```
   | 4 | `04A_SLIDE_PROMPT_KB.md` | General Slide Generation KB |
   | 5 | `04B_GEM_INTEGRATION.md` | Gem Integration Mappings |
   ```

---

## 5. Section Numbering Impact

### Current §16/§17 in 04_SLIDE_GEN_KB.md

After split:
- **04A**: §1-16 (Master Prompt Template stays as §16)
- **04B**: §17 becomes §1 (or keep as §17 with cross-ref)

**Recommendation:** Keep §16/§17 numbering for backward compatibility. Add note: "§17 now in 04B_GEM_INTEGRATION.md"

---

## 6. Summary

| Metric | Count |
|--------|-------|
| Direct file references | 5 locations |
| §16/§17 references | 4 locations |
| Stage 4 mentions | 6+ locations |
| Files needing update | 3 files |

**Risk Level:** LOW - Updates are straightforward text replacements.

---

## Unresolved Questions

1. Should §17 keep its number in 04B or renumber to §1?
2. Should README upload instructions show 4 or 5 files to upload?
3. Does Gem Knowledge have file count limits affecting split decision?

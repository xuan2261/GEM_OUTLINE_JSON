# Gemini Gems Knowledge Base Constraints Research

**Date:** 2026-01-17 | **Researcher ID:** ae65720

## Current Package Analysis

| File | Size (bytes) | Est. Tokens |
|------|-------------|-------------|
| 01_MASTER_SPEC.md | 59,090 | ~14,772 |
| 04_SLIDE_GEN_KB.md | 26,376 | ~6,594 |
| README.md | 25,963 | ~6,490 |
| 02_PROMPTS.md | 19,452 | ~4,863 |
| 04a_SLIDE_DESIGN_GENERIC.md | 12,397 | ~3,099 |
| 03_BANANA_MAPPING.md | 7,753 | ~1,938 |
| **TOTAL** | **151,031** | **~37,757** |

*Token estimate: ~4 chars/token for Gemini models*

---

## Technical Limits Discovered

### File Size Limits
- **Direct upload (AI Studio console):** 7 MB per file
- **Via GCS/API:** 50 MB per file, 1,000 pages max
- **Gems saved to Drive:** 10 MB total for all uploaded files
- **Max files per prompt:** 3,000 documents

### Context Window
- **Gemini 2.5 Flash/Pro:** 1M input tokens
- **Enterprise:** 2M tokens
- **Free tier:** ~32K tokens only

### Instructions vs Knowledge Priority
- Instructions = core behavior programming
- Knowledge files = reference material/memory
- **Conflict resolution:** Add explicit priority instruction: *"Priority 1: read knowledge files before every response"*
- Long conversations can cause Gem to "forget" earlier instructions

### Key Limitation
- **Individual chats do NOT share context** - new session starts fresh
- Consumer web client uses aggressive "context slicing" - files may become inaccessible after few prompts

---

## Optimization Recommendations

### 1. File Organization (HIGH PRIORITY)
| Strategy | Benefit |
|----------|---------|
| Merge related files | Reduce file count, improve retrieval |
| Add 1-sentence summary at file start | Improves Gemini retrieval |
| Use descriptive filenames | Better indexing |

### 2. Token Reduction Strategies
- **Pre-summarize:** Upload summary before detailed content
- **Structured output:** JSON/tables consume fewer tokens than prose
- **Remove redundancy:** Don't repeat context model already has
- **Chunk logically:** 800-1000 token chunks with 100-200 overlap (per Document AI)

### 3. Recommended File Structure for Gem
```
OPTION A: Merged (Recommended)
├── GEM_MASTER_SPEC.md      (~60KB) - Core rules + JSON spec
├── GEM_SLIDE_KNOWLEDGE.md  (~40KB) - Merged 04+04a
└── GEM_QUICK_REFERENCE.md  (~20KB) - Merged README+03

OPTION B: Current (6 files, 151KB total)
└── Keep as-is, add explicit priority instruction
```

### 4. Instructions Field Best Practice
- Keep Instructions concise, behavioral rules only
- Move reference data to Knowledge files
- Add at top: "Always consult Knowledge files before responding"
- 80K chars ≈ 18K tokens for system instructions

---

## Trade-offs

| Approach | Pros | Cons |
|----------|------|------|
| Fewer merged files | Better retrieval, less confusion | Harder to update individual sections |
| Many small files | Modular updates | May cause "context overload" |
| Heavy Instructions | Consistent behavior | Consumes shared token budget |
| Heavy Knowledge | More reference data | May be ignored without priority instruction |

---

## Recommendations for GEM_LECTURE_PACKAGE_V4

1. **Current size (151KB, ~38K tokens) is acceptable** - well under 1M limit
2. **Merge 04_SLIDE_GEN_KB.md + 04a_SLIDE_DESIGN_GENERIC.md** - related content
3. **Add summary headers** to each file (1 sentence describing purpose)
4. **Add priority instruction** in Gem Instructions field
5. **Consider removing README.md from Knowledge** - move to Instructions if behavioral

---

## Unresolved Questions

1. Exact token consumption of current package in AI Studio? (need manual test)
2. Does Gem cache Knowledge files across sessions?
3. Performance difference between 3 vs 6 files in practice?

---

## Sources

- [Google AI Studio Docs](https://google.dev)
- [Gemini Token Limits](https://datastudios.org)
- [Reddit: Gems Custom Instructions](https://reddit.com/r/GoogleGeminiAI)
- [G2 Gemini Review](https://g2.com)

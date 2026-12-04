# JSON to Slides Tools Research

## Executive Summary

Đánh giá 5 công cụ chính cho pipeline JSON → Slides. **Khuyến nghị: python-pptx** (Python) hoặc **PptxGenJS** (Node.js) cho PowerPoint; **Google Slides API** cho Google Workspace integration.

---

## Top 5 Tools Comparison

| Tool | Language | Output | Complexity | Best For |
|------|----------|--------|------------|----------|
| **python-pptx** | Python | .pptx | ⭐⭐ Medium | Full PowerPoint control |
| **PptxGenJS** | Node.js | .pptx | ⭐⭐ Medium | Browser/Node automation |
| **Google Slides API** | Python/JS | Google Slides | ⭐⭐⭐ High | Google Workspace integration |
| **Marp** | Markdown | HTML/PDF/PPTX | ⭐ Low | Quick markdown slides |
| **Slidev** | Vue/MD | HTML/PDF | ⭐⭐ Medium | Interactive web presentations |

---

## 1. python-pptx (Python) ⭐ RECOMMENDED

**Pros:**
- Mature, stable (10+ years), well-documented
- Full control: shapes, charts, tables, images, masters
- No external dependencies/API keys needed
- Works offline

**Cons:**
- Python only
- Manual layout positioning required
- No live preview

```python
from pptx import Presentation
from pptx.util import Inches, Pt
import json

def json_to_pptx(json_data, output_path):
    prs = Presentation()

    for slide_data in json_data['slides']:
        slide_layout = prs.slide_layouts[1]  # Title + Content
        slide = prs.slides.add_slide(slide_layout)

        slide.shapes.title.text = slide_data['title']
        slide.placeholders[1].text = '\n'.join(slide_data['bullets'])

    prs.save(output_path)

# Usage
data = {"slides": [{"title": "Intro", "bullets": ["Point 1", "Point 2"]}]}
json_to_pptx(data, "output.pptx")
```

---

## 2. PptxGenJS (Node.js)

**Pros:**
- Works in browser + Node.js
- Good TypeScript support
- Active maintenance (Dec 2025)
- Supports charts, tables, media

**Cons:**
- Absolute positioning required
- No live preview
- Less intuitive than python-pptx

```javascript
import pptxgen from "pptxgenjs";

function jsonToPptx(jsonData) {
  const pptx = new pptxgen();

  jsonData.slides.forEach(slideData => {
    const slide = pptx.addSlide();
    slide.addText(slideData.title, { x: 0.5, y: 0.5, fontSize: 24 });
    slide.addText(slideData.bullets.map(b => ({ text: b, options: { bullet: true } })),
                  { x: 0.5, y: 1.5, fontSize: 14 });
  });

  return pptx.writeFile({ fileName: "output.pptx" });
}
```

---

## 3. Google Slides API

**Pros:**
- Native Google Workspace integration
- Real-time collaboration preserved
- Cloud-based, shareable links
- Embed Sheets charts dynamically

**Cons:**
- Requires OAuth2/service account setup
- API quota limits
- More complex authentication
- Internet required

```python
from google.oauth2 import service_account
from googleapiclient.discovery import build

def create_google_slide(title, bullets):
    creds = service_account.Credentials.from_service_account_file('creds.json')
    service = build('slides', 'v1', credentials=creds)

    # Create presentation
    presentation = service.presentations().create(body={'title': title}).execute()
    pres_id = presentation['presentationId']

    # Add slide with content
    requests = [{
        'createSlide': {
            'slideLayoutReference': {'predefinedLayout': 'TITLE_AND_BODY'}
        }
    }]
    service.presentations().batchUpdate(presentationId=pres_id, body={'requests': requests}).execute()

    return f"https://docs.google.com/presentation/d/{pres_id}"
```

---

## 4. Marp (Markdown → Slides)

**Pros:**
- Simplest syntax (pure Markdown)
- VS Code integration
- Export to HTML/PDF/PPTX

**Cons:**
- Limited programmatic control
- JSON → Markdown conversion needed first
- Less flexible layouts

```markdown
---
marp: true
---

# Slide Title

- Bullet point 1
- Bullet point 2

---

# Second Slide

Content here
```

---

## 5. Slidev (Vue-based)

**Pros:**
- Interactive, animated presentations
- Code highlighting, live demos
- Modern developer experience

**Cons:**
- Web-only output (no native PPTX)
- Vue.js knowledge required
- Overkill for simple JSON→slides

---

## PowerPoint vs Google Slides Comparison

| Aspect | PowerPoint (.pptx) | Google Slides |
|--------|-------------------|---------------|
| **Offline** | ✅ Yes | ❌ No |
| **Sharing** | Manual file transfer | ✅ Link sharing |
| **Collaboration** | Limited | ✅ Real-time |
| **API Complexity** | ⭐ Low | ⭐⭐⭐ High |
| **Auth Required** | ❌ No | ✅ OAuth2/Service Account |
| **Best For** | Batch generation, offline | Team collaboration, web |

---

## Complexity Estimates

| Approach | Setup Time | Dev Time | Maintenance |
|----------|------------|----------|-------------|
| python-pptx | 30 min | 2-4 hrs | Low |
| PptxGenJS | 30 min | 2-4 hrs | Low |
| Google Slides API | 2-3 hrs | 4-6 hrs | Medium |
| Marp | 15 min | 1-2 hrs | Low |
| Hybrid (PPTX + upload) | 1 hr | 3-5 hrs | Medium |

---

## Recommendation

**For JSON → PowerPoint pipeline:**
1. **Primary choice: python-pptx** - stable, full control, no auth needed
2. **Node.js alternative: PptxGenJS** - if already in JS ecosystem

**For Google Slides integration:**
- Use python-pptx to generate .pptx, then upload via Google Drive API
- OR use Google Slides API directly if real-time collab needed

---

## Sources

- [python-pptx Documentation](https://python-pptx.readthedocs.io)
- [PptxGenJS GitHub](https://github.com/gitbrent/PptxGenJS)
- [Google Slides API Guide](https://developers.google.com/slides)
- [Marp](https://marp.app)
- [Slidev](https://github.com/slidevjs/slidev)

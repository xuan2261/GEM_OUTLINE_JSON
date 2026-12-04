# Phase 02: Output Adapters (Banana + PptxGenJS)

## Context Links
- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)
- [v3.6.2 Spec](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md)
- [UNIVERSAL_JSON_TO_BANANA_JSON](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/UNIVERSAL_JSON_TO_BANANA_JSON.md)

## Overview
- **Priority**: P1 (Critical Path)
- **Status**: Done
- **Effort**: 10h
- **Description**: Tạo output adapters cho dual-target: Nano Banana (Google Slides) và PptxGenJS (PowerPoint)

## Key Insights
- Hiện tại chỉ có manual conversion guide (UNIVERSAL_JSON_TO_BANANA_JSON.md)
- Cần automated adapters với consistent interface
- PptxGenJS cần hex colors, pt sizes, specific layout format

## Requirements

### Functional
- [x] Banana adapter: Universal JSON → Banana-ready JSON
- [x] PptxGenJS adapter: Universal JSON → .pptx file
- [x] Unified interface: `adapter.convert(json, options)`
- [x] Layout mapping: slide types → position presets

### Non-Functional
- [x] CLI support: `node adapter.js <input.json> --target banana|pptx`
- [x] Maintain visual fidelity across formats
- [x] Error handling with clear messages

## Architecture

```
SUPPORT/adapters/
├── base-adapter.js          # Abstract base class
├── banana-adapter.js        # Google Slides (Nano Banana)
├── pptxgenjs-adapter.js     # PowerPoint via PptxGenJS
└── layout-presets.json      # Position/size presets per slide type
```

## Implementation Steps

### Step 1: Create base-adapter.js

```javascript
// base-adapter.js
class BaseAdapter {
  constructor(options = {}) {
    this.options = options;
  }

  // Abstract method - must be implemented by subclasses
  convert(universalJson) {
    throw new Error('convert() must be implemented');
  }

  // Shared utilities
  validateInput(json) {
    if (!json.metadata || !json.slides) {
      throw new Error('Invalid JSON: missing metadata or slides');
    }
    return true;
  }

  getColorHex(colorName, palette) {
    const colorMap = {
      primary: palette.primary,
      secondary: palette.secondary,
      accent: palette.accent,
      background: palette.background,
      text: palette.text
    };
    return colorMap[colorName] || colorName;
  }

  getLayoutPreset(slideType) {
    const presets = require('./layout-presets.json');
    return presets[slideType] || presets.default;
  }
}

module.exports = BaseAdapter;
```

### Step 2: Create layout-presets.json

```json
{
  "title": {
    "title": { "x": 0.5, "y": 2.5, "w": 9, "h": 1.5, "fontSize": 44 },
    "subtitle": { "x": 0.5, "y": 4.2, "w": 9, "h": 0.8, "fontSize": 24 }
  },
  "concept": {
    "title": { "x": 0.3, "y": 0.3, "w": 9.4, "h": 0.8, "fontSize": 32 },
    "bullets": { "x": 0.5, "y": 1.3, "w": 4.5, "h": 4.5, "fontSize": 18 },
    "visual": { "x": 5.2, "y": 1.3, "w": 4.5, "h": 4.5 }
  },
  "diagram": {
    "title": { "x": 0.3, "y": 0.3, "w": 9.4, "h": 0.8, "fontSize": 32 },
    "visual": { "x": 0.5, "y": 1.2, "w": 9, "h": 5 },
    "caption": { "x": 0.5, "y": 6.3, "w": 9, "h": 0.5, "fontSize": 14 }
  },
  "comparison": {
    "title": { "x": 0.3, "y": 0.3, "w": 9.4, "h": 0.8, "fontSize": 32 },
    "leftCol": { "x": 0.3, "y": 1.3, "w": 4.5, "h": 5 },
    "rightCol": { "x": 5.2, "y": 1.3, "w": 4.5, "h": 5 }
  },
  "default": {
    "title": { "x": 0.3, "y": 0.3, "w": 9.4, "h": 0.8, "fontSize": 32 },
    "content": { "x": 0.5, "y": 1.3, "w": 9, "h": 5.2, "fontSize": 18 }
  }
}
```

### Step 3: Create banana-adapter.js

```javascript
// banana-adapter.js
const BaseAdapter = require('./base-adapter');

class BananaAdapter extends BaseAdapter {
  constructor(options = {}) {
    super(options);
    this.target = 'banana';
  }

  convert(universalJson) {
    this.validateInput(universalJson);

    const { metadata, slides } = universalJson;
    const palette = metadata.colorPalette;

    return {
      presentation: {
        title: metadata.lectureTitle,
        slideCount: slides.length,
        theme: this.mapTheme(palette)
      },
      slides: slides.map(slide => this.convertSlide(slide, palette))
    };
  }

  convertSlide(slide, palette) {
    const layout = this.getLayoutPreset(slide.type);

    return {
      slideNumber: slide.slideNumber,
      layout: slide.type,
      elements: this.buildElements(slide, layout, palette)
    };
  }

  buildElements(slide, layout, palette) {
    const elements = [];

    // Title element
    if (slide.title) {
      elements.push({
        type: 'text',
        content: slide.title,
        position: layout.title,
        style: {
          fontFamily: 'Google Sans',
          fontSize: layout.title.fontSize,
          fontWeight: 'bold',
          color: this.getColorHex('primary', palette)
        }
      });
    }

    // Bullets
    if (slide.bulletsOnSlide?.length > 0) {
      elements.push({
        type: 'list',
        items: slide.bulletsOnSlide,
        position: layout.bullets || layout.content,
        style: {
          fontFamily: 'Google Sans',
          fontSize: 18,
          color: this.getColorHex('text', palette),
          bulletStyle: 'disc'
        }
      });
    }

    // Visual placeholder
    if (slide.visual && slide.visual.kind !== 'none') {
      elements.push({
        type: 'visualPlaceholder',
        description: slide.visual.description,
        altText: slide.visual.altText,
        position: layout.visual || { x: 5.2, y: 1.3, w: 4.5, h: 4.5 },
        bananaPrompt: this.generateBananaPrompt(slide.visual)
      });
    }

    return elements;
  }

  generateBananaPrompt(visual) {
    // Generate prompt for "Help me visualize" feature
    let prompt = `Create a ${visual.kind}`;

    if (visual.mode === 'reproduce') {
      prompt += ` that exactly reproduces: ${visual.description}`;
    } else if (visual.mode === 'reconstruct') {
      prompt += ` based on: ${visual.description}`;
    } else {
      prompt += ` illustrating: ${visual.description}`;
    }

    if (visual.constraints?.mustIncludeLabels?.length > 0) {
      prompt += `. Must include labels: ${visual.constraints.mustIncludeLabels.join(', ')}`;
    }

    return prompt;
  }

  mapTheme(palette) {
    return {
      primaryColor: palette.primary,
      backgroundColor: palette.background,
      textColor: palette.text,
      accentColor: palette.accent
    };
  }
}

module.exports = BananaAdapter;
```

### Step 4: Create pptxgenjs-adapter.js

```javascript
// pptxgenjs-adapter.js
const PptxGenJS = require('pptxgenjs');
const BaseAdapter = require('./base-adapter');

class PptxGenJSAdapter extends BaseAdapter {
  constructor(options = {}) {
    super(options);
    this.target = 'pptxgenjs';
  }

  async convert(universalJson, outputPath) {
    this.validateInput(universalJson);

    const { metadata, slides } = universalJson;
    const pptx = new PptxGenJS();

    // Set presentation properties
    pptx.title = metadata.lectureTitle;
    pptx.author = metadata.author || 'GEM System';
    pptx.subject = metadata.subject || '';
    pptx.layout = 'LAYOUT_16x9';

    // Define master slide with color palette
    this.defineMaster(pptx, metadata.colorPalette);

    // Add slides
    for (const slide of slides) {
      this.addSlide(pptx, slide, metadata.colorPalette);
    }

    // Save file
    if (outputPath) {
      await pptx.writeFile({ fileName: outputPath });
      return { success: true, path: outputPath };
    }

    // Return buffer for streaming
    return await pptx.write({ outputType: 'arraybuffer' });
  }

  defineMaster(pptx, palette) {
    pptx.defineSlideMaster({
      title: 'GEM_MASTER',
      background: { color: palette.background.replace('#', '') },
      objects: [
        // Footer
        {
          text: {
            text: '© GEM Presentation System',
            options: {
              x: 0.5, y: '95%', w: '90%',
              fontSize: 8,
              color: palette.text.replace('#', ''),
              align: 'center'
            }
          }
        }
      ]
    });
  }

  addSlide(pptx, slide, palette) {
    const layout = this.getLayoutPreset(slide.type);
    const pptxSlide = pptx.addSlide({ masterName: 'GEM_MASTER' });

    // Add title
    if (slide.title) {
      pptxSlide.addText(slide.title, {
        x: layout.title.x,
        y: layout.title.y,
        w: layout.title.w,
        h: layout.title.h,
        fontSize: layout.title.fontSize,
        fontFace: 'Arial',
        bold: true,
        color: palette.primary.replace('#', '')
      });
    }

    // Add bullets
    if (slide.bulletsOnSlide?.length > 0) {
      const bulletPos = layout.bullets || layout.content;
      pptxSlide.addText(
        slide.bulletsOnSlide.map(b => ({ text: b, options: { bullet: true } })),
        {
          x: bulletPos.x,
          y: bulletPos.y,
          w: bulletPos.w,
          h: bulletPos.h,
          fontSize: bulletPos.fontSize || 18,
          fontFace: 'Arial',
          color: palette.text.replace('#', ''),
          valign: 'top'
        }
      );
    }

    // Add visual (placeholder or render)
    if (slide.visual && slide.visual.kind !== 'none') {
      this.addVisual(pptxSlide, slide.visual, layout, palette);
    }

    // Add speaker notes
    if (slide.notesElaboration?.length > 0) {
      pptxSlide.addNotes(slide.notesElaboration.join('\n'));
    }
  }

  addVisual(pptxSlide, visual, layout, palette) {
    const pos = layout.visual || { x: 5.2, y: 1.3, w: 4.5, h: 4.5 };

    // Handle different visual types
    if (visual.visualSpec?.table) {
      this.addTable(pptxSlide, visual.visualSpec.table, pos, palette);
    } else if (visual.visualSpec?.diagram) {
      this.addDiagramPlaceholder(pptxSlide, visual, pos, palette);
    } else {
      // Generic visual placeholder
      pptxSlide.addShape('rect', {
        x: pos.x, y: pos.y, w: pos.w, h: pos.h,
        fill: { color: palette.secondary.replace('#', ''), transparency: 80 },
        line: { color: palette.primary.replace('#', ''), dashType: 'dash' }
      });
      pptxSlide.addText(`[Visual: ${visual.description}]`, {
        x: pos.x, y: pos.y + pos.h / 2 - 0.3,
        w: pos.w, h: 0.6,
        fontSize: 12,
        color: palette.text.replace('#', ''),
        align: 'center',
        italic: true
      });
    }
  }

  addTable(pptxSlide, tableSpec, pos, palette) {
    const { headers, rows } = tableSpec;
    const tableData = [headers, ...rows];

    pptxSlide.addTable(tableData, {
      x: pos.x, y: pos.y, w: pos.w,
      fontSize: 12,
      fontFace: 'Arial',
      border: { pt: 1, color: palette.primary.replace('#', '') },
      fill: { color: 'FFFFFF' },
      colW: Array(headers.length).fill(pos.w / headers.length),
      rowH: 0.4,
      align: 'center',
      valign: 'middle'
    });
  }

  addDiagramPlaceholder(pptxSlide, visual, pos, palette) {
    // For diagrams, add placeholder with description
    pptxSlide.addShape('rect', {
      x: pos.x, y: pos.y, w: pos.w, h: pos.h,
      fill: { color: 'F5F5F5' },
      line: { color: palette.primary.replace('#', '') }
    });

    pptxSlide.addText(visual.altText || visual.description, {
      x: pos.x + 0.2, y: pos.y + 0.2,
      w: pos.w - 0.4, h: pos.h - 0.4,
      fontSize: 11,
      color: '666666',
      align: 'center',
      valign: 'middle'
    });
  }
}

module.exports = PptxGenJSAdapter;
```

### Step 5: Create CLI interface

```javascript
// adapter-cli.js
#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const BananaAdapter = require('./banana-adapter');
const PptxGenJSAdapter = require('./pptxgenjs-adapter');

const args = process.argv.slice(2);

function printUsage() {
  console.log(`
Usage: node adapter-cli.js <input.json> --target <banana|pptx> [--output <file>]

Options:
  --target    Output format: banana or pptx
  --output    Output file path (default: input name with new extension)
  --help      Show this help
  `);
}

async function main() {
  if (args.includes('--help') || args.length < 3) {
    printUsage();
    process.exit(0);
  }

  const inputPath = args[0];
  const targetIndex = args.indexOf('--target');
  const outputIndex = args.indexOf('--output');

  if (targetIndex === -1) {
    console.error('Error: --target is required');
    process.exit(1);
  }

  const target = args[targetIndex + 1];
  let outputPath = outputIndex !== -1 ? args[outputIndex + 1] : null;

  // Read input JSON
  const inputJson = JSON.parse(fs.readFileSync(inputPath, 'utf8'));

  // Select adapter
  let adapter;
  if (target === 'banana') {
    adapter = new BananaAdapter();
    if (!outputPath) {
      outputPath = inputPath.replace('.json', '-banana.json');
    }
    const result = adapter.convert(inputJson);
    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
    console.log(`✓ Banana JSON written to: ${outputPath}`);
  } else if (target === 'pptx') {
    adapter = new PptxGenJSAdapter();
    if (!outputPath) {
      outputPath = inputPath.replace('.json', '.pptx');
    }
    await adapter.convert(inputJson, outputPath);
    console.log(`✓ PowerPoint written to: ${outputPath}`);
  } else {
    console.error(`Error: Unknown target "${target}". Use banana or pptx.`);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
```

## Related Code Files

### Create
| File | Description |
|------|-------------|
| `SUPPORT/adapters/base-adapter.js` | Abstract base class |
| `SUPPORT/adapters/banana-adapter.js` | Nano Banana adapter |
| `SUPPORT/adapters/pptxgenjs-adapter.js` | PptxGenJS adapter |
| `SUPPORT/adapters/layout-presets.json` | Position presets |
| `SUPPORT/adapters/adapter-cli.js` | CLI interface |

### Modify
| File | Description |
|------|-------------|
| `SUPPORT/package.json` | Add pptxgenjs dependency |

## Todo List

- [x] Create SUPPORT/adapters directory
- [x] Write base-adapter.js with shared utilities
- [x] Create layout-presets.json with all slide types
- [x] Implement banana-adapter.js
- [x] Implement pptxgenjs-adapter.js
- [x] Create adapter-cli.js
- [x] Test with sample Universal JSON
- [x] Verify PowerPoint output opens correctly
- [x] Document usage in README

## Success Criteria

1. Both adapters implement same interface
2. Banana adapter produces valid Nano Banana JSON
3. PptxGenJS adapter produces valid .pptx file
4. CLI works with `node adapter-cli.js input.json --target pptx`
5. Layout presets cover all slide types from v3.6.2

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| PptxGenJS API changes | Low | Medium | Pin version, test on update |
| Layout misalignment | Medium | Medium | Manual testing with sample |
| Large file performance | Low | Low | Streaming write for big presentations |

## Dependencies

- Phase 01 (Validation Schema): Input JSON must be valid
- Node.js >= 18.0.0
- pptxgenjs ^3.12.0

## Next Steps
- After completion: Proceed to Phase 03 (Visual Library)
- Visual library resolver will integrate with adapters for pre-built visuals

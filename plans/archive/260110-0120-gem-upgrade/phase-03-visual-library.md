# Phase 03: Visual Library

## Context Links
- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)
- [v3.6.2 VISUAL LOCK](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md)

## Overview
- **Priority**: P2 (Medium)
- **Status**: Done
- **Completed**: 2026-01-10T06:15:00
- **Effort**: 8h
- **Description**: Tạo thư viện visual templates để giảm AI "hallucination" và tăng consistency

## Key Insights
- VISUAL LOCK v3.6.2 có constraints nhưng thiếu reference images
- AI cần visual templates làm anchor thay vì chỉ mô tả text
- Library cần categorized, searchable, với resolver script

## Requirements

### Functional
- [x] 16+ visual items trong 4 categories
- [x] index.json với metadata cho mỗi visual
- [x] resolver.js để lookup visual by ID
- [x] libraryRef pattern: `LIBRARY:{category}/{item_id}`

### Non-Functional
- [x] Each visual < 50KB (SVG preferred)
- [x] Consistent naming convention
- [x] Extensible structure

## Architecture

```
SUPPORT/visual-library/
├── index.json              # Master index with metadata
├── resolver.js             # Lookup utility
├── circuits/               # Electronic circuit diagrams
│   ├── RC_lowpass.svg
│   ├── RC_highpass.svg
│   ├── RLC_series.svg
│   └── opamp_inverting.svg
├── flowcharts/             # Process flows
│   ├── software_lifecycle.svg
│   ├── agile_scrum.svg
│   ├── decision_tree.svg
│   └── data_pipeline.svg
├── diagrams/               # Architecture/concept diagrams
│   ├── cpu_architecture.svg
│   ├── memory_hierarchy.svg
│   ├── osi_model.svg
│   └── client_server.svg
└── tables/                 # Table templates
    ├── comparison_2col.json
    ├── comparison_3col.json
    ├── feature_matrix.json
    └── pros_cons.json
```

## Implementation Steps

### Step 1: Create index.json

```json
{
  "$schema": "visual-library-schema.json",
  "version": "1.0.0",
  "totalItems": 16,
  "categories": {
    "circuits": {
      "description": "Electronic circuit diagrams",
      "itemCount": 4,
      "items": {
        "RC_lowpass": {
          "name": "RC Lowpass Filter",
          "file": "circuits/RC_lowpass.svg",
          "format": "svg",
          "labels": ["Vin", "Vout", "R", "C", "GND"],
          "keywords": ["filter", "passive", "frequency", "electronics"],
          "useCases": ["Analog circuits", "Signal processing"]
        },
        "RC_highpass": {
          "name": "RC Highpass Filter",
          "file": "circuits/RC_highpass.svg",
          "format": "svg",
          "labels": ["Vin", "Vout", "R", "C", "GND"],
          "keywords": ["filter", "passive", "frequency", "electronics"],
          "useCases": ["Analog circuits", "Signal processing"]
        },
        "RLC_series": {
          "name": "RLC Series Circuit",
          "file": "circuits/RLC_series.svg",
          "format": "svg",
          "labels": ["Vin", "Vout", "R", "L", "C"],
          "keywords": ["resonance", "tuned", "bandpass"],
          "useCases": ["Radio frequency", "Tuned circuits"]
        },
        "opamp_inverting": {
          "name": "Inverting Op-Amp",
          "file": "circuits/opamp_inverting.svg",
          "format": "svg",
          "labels": ["Vin", "Vout", "Rf", "Rin", "V+", "V-"],
          "keywords": ["amplifier", "operational", "analog"],
          "useCases": ["Analog signal processing", "Audio"]
        }
      }
    },
    "flowcharts": {
      "description": "Process and workflow diagrams",
      "itemCount": 4,
      "items": {
        "software_lifecycle": {
          "name": "Software Development Lifecycle",
          "file": "flowcharts/software_lifecycle.svg",
          "format": "svg",
          "labels": ["Requirements", "Design", "Implementation", "Testing", "Deployment", "Maintenance"],
          "keywords": ["SDLC", "waterfall", "development"],
          "useCases": ["Software engineering", "Project management"]
        },
        "agile_scrum": {
          "name": "Agile Scrum Process",
          "file": "flowcharts/agile_scrum.svg",
          "format": "svg",
          "labels": ["Product Backlog", "Sprint Planning", "Sprint", "Daily Scrum", "Sprint Review", "Retrospective"],
          "keywords": ["agile", "scrum", "sprint", "iterative"],
          "useCases": ["Project management", "Agile methodology"]
        },
        "decision_tree": {
          "name": "Decision Tree Template",
          "file": "flowcharts/decision_tree.svg",
          "format": "svg",
          "labels": ["Start", "Decision", "Yes", "No", "Action", "End"],
          "keywords": ["decision", "branch", "logic"],
          "useCases": ["Algorithm explanation", "Business logic"]
        },
        "data_pipeline": {
          "name": "Data Pipeline Flow",
          "file": "flowcharts/data_pipeline.svg",
          "format": "svg",
          "labels": ["Source", "Extract", "Transform", "Load", "Data Warehouse"],
          "keywords": ["ETL", "data", "pipeline", "processing"],
          "useCases": ["Data engineering", "Big data"]
        }
      }
    },
    "diagrams": {
      "description": "Architecture and concept diagrams",
      "itemCount": 4,
      "items": {
        "cpu_architecture": {
          "name": "CPU Architecture",
          "file": "diagrams/cpu_architecture.svg",
          "format": "svg",
          "labels": ["ALU", "Control Unit", "Registers", "Cache", "Bus"],
          "keywords": ["processor", "architecture", "hardware"],
          "useCases": ["Computer architecture", "Hardware design"]
        },
        "memory_hierarchy": {
          "name": "Memory Hierarchy",
          "file": "diagrams/memory_hierarchy.svg",
          "format": "svg",
          "labels": ["Registers", "L1 Cache", "L2 Cache", "L3 Cache", "RAM", "SSD", "HDD"],
          "keywords": ["memory", "cache", "storage", "hierarchy"],
          "useCases": ["Computer architecture", "Performance"]
        },
        "osi_model": {
          "name": "OSI 7-Layer Model",
          "file": "diagrams/osi_model.svg",
          "format": "svg",
          "labels": ["Physical", "Data Link", "Network", "Transport", "Session", "Presentation", "Application"],
          "keywords": ["networking", "layers", "protocol"],
          "useCases": ["Networking", "Protocols"]
        },
        "client_server": {
          "name": "Client-Server Architecture",
          "file": "diagrams/client_server.svg",
          "format": "svg",
          "labels": ["Client", "Request", "Response", "Server", "Database"],
          "keywords": ["architecture", "web", "distributed"],
          "useCases": ["Web development", "System design"]
        }
      }
    },
    "tables": {
      "description": "Table layout templates",
      "itemCount": 4,
      "items": {
        "comparison_2col": {
          "name": "2-Column Comparison",
          "file": "tables/comparison_2col.json",
          "format": "json",
          "structure": { "columns": 2, "headerRow": true },
          "keywords": ["comparison", "versus", "contrast"],
          "useCases": ["Feature comparison", "A vs B analysis"]
        },
        "comparison_3col": {
          "name": "3-Column Comparison",
          "file": "tables/comparison_3col.json",
          "format": "json",
          "structure": { "columns": 3, "headerRow": true },
          "keywords": ["comparison", "options", "analysis"],
          "useCases": ["Multi-option comparison", "Product matrix"]
        },
        "feature_matrix": {
          "name": "Feature Matrix",
          "file": "tables/feature_matrix.json",
          "format": "json",
          "structure": { "columns": "dynamic", "headerRow": true, "headerCol": true },
          "keywords": ["matrix", "features", "capabilities"],
          "useCases": ["Product features", "Capability comparison"]
        },
        "pros_cons": {
          "name": "Pros and Cons",
          "file": "tables/pros_cons.json",
          "format": "json",
          "structure": { "columns": 2, "headerRow": true },
          "keywords": ["pros", "cons", "advantages", "disadvantages"],
          "useCases": ["Decision analysis", "Evaluation"]
        }
      }
    }
  }
}
```

### Step 2: Create resolver.js

```javascript
// resolver.js
const fs = require('fs');
const path = require('path');

class VisualLibraryResolver {
  constructor(libraryPath = __dirname) {
    this.libraryPath = libraryPath;
    this.index = null;
  }

  loadIndex() {
    if (!this.index) {
      const indexPath = path.join(this.libraryPath, 'index.json');
      this.index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    }
    return this.index;
  }

  /**
   * Resolve a library reference to visual metadata
   * @param {string} libraryRef - Format: "LIBRARY:{category}/{item_id}"
   * @returns {Object|null} Visual metadata or null if not found
   */
  resolve(libraryRef) {
    if (!libraryRef || !libraryRef.startsWith('LIBRARY:')) {
      return null;
    }

    const refPart = libraryRef.replace('LIBRARY:', '');
    const [category, itemId] = refPart.split('/');

    const index = this.loadIndex();

    if (!index.categories[category]) {
      return { error: `Category not found: ${category}` };
    }

    const item = index.categories[category].items[itemId];
    if (!item) {
      return { error: `Item not found: ${itemId} in ${category}` };
    }

    return {
      ...item,
      category,
      itemId,
      fullPath: path.join(this.libraryPath, item.file),
      libraryRef
    };
  }

  /**
   * Get visual content (SVG string or JSON object)
   * @param {string} libraryRef
   * @returns {Object} { format, content, metadata }
   */
  getContent(libraryRef) {
    const metadata = this.resolve(libraryRef);
    if (!metadata || metadata.error) {
      return metadata;
    }

    const content = fs.readFileSync(metadata.fullPath, 'utf8');

    return {
      format: metadata.format,
      content: metadata.format === 'json' ? JSON.parse(content) : content,
      metadata
    };
  }

  /**
   * Search library by keyword
   * @param {string} keyword
   * @returns {Array} Matching items
   */
  search(keyword) {
    const index = this.loadIndex();
    const results = [];
    const lowerKeyword = keyword.toLowerCase();

    for (const [catName, category] of Object.entries(index.categories)) {
      for (const [itemId, item] of Object.entries(category.items)) {
        const matchName = item.name.toLowerCase().includes(lowerKeyword);
        const matchKeyword = item.keywords?.some(k => k.includes(lowerKeyword));
        const matchUseCase = item.useCases?.some(u => u.toLowerCase().includes(lowerKeyword));

        if (matchName || matchKeyword || matchUseCase) {
          results.push({
            libraryRef: `LIBRARY:${catName}/${itemId}`,
            ...item,
            category: catName
          });
        }
      }
    }

    return results;
  }

  /**
   * List all items in a category
   * @param {string} category
   * @returns {Array}
   */
  listCategory(category) {
    const index = this.loadIndex();
    const cat = index.categories[category];

    if (!cat) {
      return { error: `Category not found: ${category}` };
    }

    return Object.entries(cat.items).map(([itemId, item]) => ({
      libraryRef: `LIBRARY:${category}/${itemId}`,
      ...item
    }));
  }

  /**
   * Get all categories
   * @returns {Array}
   */
  getCategories() {
    const index = this.loadIndex();
    return Object.entries(index.categories).map(([name, cat]) => ({
      name,
      description: cat.description,
      itemCount: cat.itemCount
    }));
  }

  /**
   * Validate a library reference
   * @param {string} libraryRef
   * @returns {boolean}
   */
  validate(libraryRef) {
    const result = this.resolve(libraryRef);
    return result && !result.error;
  }
}

module.exports = VisualLibraryResolver;

// CLI usage
if (require.main === module) {
  const resolver = new VisualLibraryResolver();
  const args = process.argv.slice(2);

  if (args[0] === 'search' && args[1]) {
    console.log(JSON.stringify(resolver.search(args[1]), null, 2));
  } else if (args[0] === 'resolve' && args[1]) {
    console.log(JSON.stringify(resolver.resolve(args[1]), null, 2));
  } else if (args[0] === 'list' && args[1]) {
    console.log(JSON.stringify(resolver.listCategory(args[1]), null, 2));
  } else if (args[0] === 'categories') {
    console.log(JSON.stringify(resolver.getCategories(), null, 2));
  } else {
    console.log(`
Usage:
  node resolver.js categories              - List all categories
  node resolver.js list <category>         - List items in category
  node resolver.js search <keyword>        - Search by keyword
  node resolver.js resolve <libraryRef>    - Resolve library reference
    `);
  }
}
```

### Step 3: Create sample SVG templates

**circuits/RC_lowpass.svg:**
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150">
  <style>
    .component { fill: none; stroke: #2E5266; stroke-width: 2; }
    .wire { stroke: #2E5266; stroke-width: 2; fill: none; }
    .label { font-family: Arial; font-size: 12px; fill: #333; }
    .node { fill: #2E5266; }
  </style>
  <!-- Wires -->
  <line class="wire" x1="20" y1="75" x2="60" y2="75"/>
  <line class="wire" x1="120" y1="75" x2="180" y2="75"/>
  <line class="wire" x1="180" y1="75" x2="180" y2="45"/>
  <line class="wire" x1="180" y1="105" x2="180" y2="125"/>
  <line class="wire" x1="180" y1="125" x2="100" y2="125"/>
  <line class="wire" x1="20" y1="125" x2="100" y2="125"/>
  <line class="wire" x1="20" y1="75" x2="20" y2="125"/>
  <line class="wire" x1="180" y1="75" x2="280" y2="75"/>
  <!-- Resistor -->
  <path class="component" d="M60,75 l10,-15 l10,30 l10,-30 l10,30 l10,-30 l10,30 l10,-15"/>
  <!-- Capacitor -->
  <line class="component" x1="170" y1="45" x2="190" y2="45"/>
  <line class="component" x1="170" y1="55" x2="190" y2="55"/>
  <line class="wire" x1="180" y1="55" x2="180" y2="105"/>
  <!-- Ground -->
  <line class="wire" x1="90" y1="125" x2="110" y2="125"/>
  <line class="wire" x1="95" y1="130" x2="105" y2="130"/>
  <line class="wire" x1="98" y1="135" x2="102" y2="135"/>
  <!-- Labels -->
  <text class="label" x="10" y="70">Vin</text>
  <text class="label" x="260" y="70">Vout</text>
  <text class="label" x="85" y="60">R</text>
  <text class="label" x="195" y="55">C</text>
  <text class="label" x="95" y="148">GND</text>
  <!-- Nodes -->
  <circle class="node" cx="20" cy="75" r="3"/>
  <circle class="node" cx="180" cy="75" r="3"/>
  <circle class="node" cx="280" cy="75" r="3"/>
</svg>
```

### Step 4: Create table templates

**tables/comparison_2col.json:**
```json
{
  "type": "comparison",
  "columns": 2,
  "template": {
    "headers": ["Option A", "Option B"],
    "rows": [
      ["Feature 1", "Feature 1"],
      ["Feature 2", "Feature 2"],
      ["Feature 3", "Feature 3"]
    ]
  },
  "styling": {
    "headerBackground": "primary",
    "alternateRows": true,
    "borderColor": "accent"
  },
  "placeholders": {
    "{{OPTION_A}}": "First option name",
    "{{OPTION_B}}": "Second option name"
  }
}
```

## Integration with Adapters

Update adapters to use visual library:

```javascript
// In banana-adapter.js or pptxgenjs-adapter.js
const VisualLibraryResolver = require('../visual-library/resolver');

class EnhancedAdapter {
  constructor() {
    this.visualResolver = new VisualLibraryResolver(
      path.join(__dirname, '../visual-library')
    );
  }

  processVisual(visual) {
    if (visual.libraryRef) {
      const resolved = this.visualResolver.getContent(visual.libraryRef);
      if (resolved && !resolved.error) {
        return {
          ...visual,
          resolvedContent: resolved.content,
          resolvedFormat: resolved.format,
          resolvedLabels: resolved.metadata.labels
        };
      }
    }
    return visual;
  }
}
```

## Related Code Files

### Create
| File | Description |
|------|-------------|
| `SUPPORT/visual-library/index.json` | Master index |
| `SUPPORT/visual-library/resolver.js` | Lookup utility |
| `SUPPORT/visual-library/circuits/*.svg` | 4 circuit diagrams |
| `SUPPORT/visual-library/flowcharts/*.svg` | 4 flowcharts |
| `SUPPORT/visual-library/diagrams/*.svg` | 4 architecture diagrams |
| `SUPPORT/visual-library/tables/*.json` | 4 table templates |

## Todo List

- [x] Create directory structure
- [x] Write index.json with all 16 items
- [x] Create resolver.js with search/resolve/validate
- [x] Create 4 circuit SVGs (RC_lowpass, RC_highpass, RLC_series, opamp_inverting)
- [x] Create 4 flowchart SVGs
- [x] Create 4 diagram SVGs
- [x] Create 4 table JSON templates
- [x] Test resolver CLI
- [x] Integrate with adapters (Phase 02)

## Success Criteria

1. 16+ visual items across 4 categories
2. resolver.resolve() returns correct metadata
3. resolver.search() finds relevant items
4. All SVGs render correctly in browser
5. Adapters can use libraryRef to embed visuals

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| SVG compatibility | Medium | Medium | Test across browsers |
| Library size growth | Medium | Low | Set size limits, prune unused |
| Outdated visuals | Low | Medium | Version control, periodic review |

## Dependencies

- Phase 02 (Adapters): Integration point
- SVG editing tool for creating diagrams

## Next Steps
- After completion: Proceed to Phase 04 (Session Generator)
- Session generator may reference visual library for standard visuals

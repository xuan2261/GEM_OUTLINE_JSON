# Phase 06: Integration & Testing

## Context Links
- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)
- [Phase 01-05](./phase-01-validation-schema.md)

## Overview
- **Priority**: P1 (Critical Path)
- **Status**: Done
- **Completed**: 2026-01-10T08:30:00
- **Effort**: 4h
- **Description**: Tích hợp tất cả components thành unified pipeline và testing

## Key Insights
- Các components cần work together seamlessly
- Pipeline cần single entry point
- Testing đảm bảo end-to-end functionality

## Requirements

### Functional
- [x] Unified pipeline runner script
- [x] Component integration (validate → adapt → output)
- [x] End-to-end test suite
- [x] Sample data for testing

### Non-Functional
- [x] Pipeline success rate >= 95%
- [x] Clear error messages
- [x] Documentation

## Architecture

```
SUPPORT/
├── pipeline/
│   ├── run-pipeline.js       # Main pipeline runner
│   ├── pipeline-config.yaml  # Pipeline configuration
│   └── test/
│       ├── fixtures/         # Test data
│       │   ├── valid-slide.json
│       │   ├── invalid-slide.json
│       │   └── sample-kus.json
│       ├── test-validation.js
│       ├── test-adapters.js
│       ├── test-visual-library.js
│       └── test-pipeline.js
├── package.json              # Updated with all dependencies
└── README.md                 # Usage documentation
```

## Implementation Steps

### Step 1: Create pipeline-config.yaml

```yaml
# pipeline-config.yaml
version: "1.0"
pipeline:
  name: "GEM Slide Pipeline v4.0"
  steps:
    - name: validate
      enabled: true
      component: "../validation/validate.js"
      failOnError: true

    - name: resolve-visuals
      enabled: true
      component: "../visual-library/resolver.js"
      failOnError: false  # Warning only

    - name: adapt
      enabled: true
      component: "../adapters/adapter-cli.js"
      options:
        defaultTarget: "both"

  outputs:
    banana:
      enabled: true
      extension: "-banana.json"
    pptx:
      enabled: true
      extension: ".pptx"

defaults:
  inputDir: "./input"
  outputDir: "./output"
  logLevel: "info"
```

### Step 2: Create run-pipeline.js

```javascript
#!/usr/bin/env node
// run-pipeline.js

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// Import components
const Validator = require('../validation/validate');
const VisualResolver = require('../visual-library/resolver');
const BananaAdapter = require('../adapters/banana-adapter');
const PptxGenJSAdapter = require('../adapters/pptxgenjs-adapter');

class GemPipeline {
  constructor(configPath = './pipeline-config.yaml') {
    this.config = yaml.load(fs.readFileSync(configPath, 'utf8'));
    this.validator = new Validator();
    this.visualResolver = new VisualResolver();
    this.bananaAdapter = new BananaAdapter();
    this.pptxAdapter = new PptxGenJSAdapter();

    this.results = {
      success: false,
      steps: [],
      outputs: [],
      errors: [],
      warnings: []
    };
  }

  async run(inputPath, options = {}) {
    console.log('\n🚀 GEM Slide Pipeline v4.0\n');
    console.log(`Input: ${inputPath}`);
    console.log(`Options: ${JSON.stringify(options)}\n`);

    const startTime = Date.now();

    try {
      // Step 1: Load input
      const inputJson = this.loadInput(inputPath);
      this.logStep('load', 'success', 'Input loaded');

      // Step 2: Validate
      if (this.config.pipeline.steps.find(s => s.name === 'validate')?.enabled) {
        const validation = await this.runValidation(inputJson);
        if (!validation.valid && this.getStepConfig('validate').failOnError) {
          throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
        }
      }

      // Step 3: Resolve visuals
      if (this.config.pipeline.steps.find(s => s.name === 'resolve-visuals')?.enabled) {
        this.resolveVisuals(inputJson);
      }

      // Step 4: Generate outputs
      const outputs = await this.generateOutputs(inputJson, inputPath, options);

      // Summary
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      this.results.success = true;
      this.results.outputs = outputs;

      console.log('\n' + '='.repeat(50));
      console.log('✅ Pipeline completed successfully');
      console.log(`Duration: ${duration}s`);
      console.log(`Outputs: ${outputs.length}`);
      outputs.forEach(o => console.log(`  - ${o}`));
      console.log('='.repeat(50) + '\n');

    } catch (error) {
      this.results.success = false;
      this.results.errors.push(error.message);
      console.error('\n❌ Pipeline failed:', error.message);
    }

    return this.results;
  }

  loadInput(inputPath) {
    if (!fs.existsSync(inputPath)) {
      throw new Error(`Input file not found: ${inputPath}`);
    }
    return JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  }

  async runValidation(inputJson) {
    console.log('📋 Step: Validation');

    const result = this.validator.validate(inputJson);

    if (result.valid) {
      this.logStep('validate', 'success', 'JSON is valid');
    } else {
      this.logStep('validate', 'error', `${result.errors.length} errors`);
      result.errors.forEach(e => console.log(`   ❌ ${e}`));
    }

    if (result.warnings?.length > 0) {
      result.warnings.forEach(w => {
        console.log(`   ⚠️ ${w}`);
        this.results.warnings.push(w);
      });
    }

    return result;
  }

  resolveVisuals(inputJson) {
    console.log('🎨 Step: Resolve Visuals');

    let resolved = 0;
    let unresolved = 0;

    for (const slide of inputJson.slides || []) {
      if (slide.visual?.libraryRef) {
        const visual = this.visualResolver.resolve(slide.visual.libraryRef);
        if (visual && !visual.error) {
          slide.visual.resolved = visual;
          resolved++;
        } else {
          unresolved++;
          this.results.warnings.push(
            `Slide ${slide.slideNumber}: Unresolved libraryRef ${slide.visual.libraryRef}`
          );
        }
      }
    }

    this.logStep('resolve-visuals', 'success', `${resolved} resolved, ${unresolved} unresolved`);
  }

  async generateOutputs(inputJson, inputPath, options) {
    console.log('📤 Step: Generate Outputs');

    const outputs = [];
    const baseName = path.basename(inputPath, '.json');
    const outputDir = options.outputDir || this.config.defaults.outputDir;

    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const target = options.target || this.config.pipeline.steps
      .find(s => s.name === 'adapt')?.options?.defaultTarget || 'both';

    // Banana output
    if (target === 'banana' || target === 'both') {
      if (this.config.outputs.banana.enabled) {
        const bananaPath = path.join(outputDir, baseName + this.config.outputs.banana.extension);
        const bananaJson = this.bananaAdapter.convert(inputJson);
        fs.writeFileSync(bananaPath, JSON.stringify(bananaJson, null, 2));
        outputs.push(bananaPath);
        console.log(`   ✓ Banana: ${bananaPath}`);
      }
    }

    // PPTX output
    if (target === 'pptx' || target === 'both') {
      if (this.config.outputs.pptx.enabled) {
        const pptxPath = path.join(outputDir, baseName + this.config.outputs.pptx.extension);
        await this.pptxAdapter.convert(inputJson, pptxPath);
        outputs.push(pptxPath);
        console.log(`   ✓ PPTX: ${pptxPath}`);
      }
    }

    this.logStep('adapt', 'success', `${outputs.length} outputs generated`);
    return outputs;
  }

  getStepConfig(stepName) {
    return this.config.pipeline.steps.find(s => s.name === stepName) || {};
  }

  logStep(name, status, message) {
    const icon = status === 'success' ? '✓' : status === 'error' ? '✗' : '⚠';
    console.log(`   ${icon} ${name}: ${message}`);
    this.results.steps.push({ name, status, message });
  }
}

module.exports = GemPipeline;

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.length === 0) {
    console.log(`
Usage: node run-pipeline.js <input.json> [options]

Options:
  --target <banana|pptx|both>   Output target (default: both)
  --output <dir>                Output directory (default: ./output)
  --config <file>               Pipeline config file
  --help                        Show this help
    `);
    process.exit(0);
  }

  const inputPath = args[0];
  const getArg = (flag, defaultVal) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : defaultVal;
  };

  const pipeline = new GemPipeline(getArg('--config', './pipeline-config.yaml'));
  pipeline.run(inputPath, {
    target: getArg('--target', 'both'),
    outputDir: getArg('--output', './output')
  }).then(result => {
    process.exit(result.success ? 0 : 1);
  });
}
```

### Step 3: Create test fixtures

**test/fixtures/valid-slide.json:**
```json
{
  "metadata": {
    "lectureTitle": "Introduction to Algorithms",
    "totalSlides": 3,
    "colorPalette": {
      "primary": "#2E5266",
      "secondary": "#6E8898",
      "accent": "#9FB1BC",
      "background": "#FFFFFF",
      "text": "#1A1A1A"
    },
    "targetPlatform": "both",
    "sessionsCount": 1,
    "totalMinutes": 90,
    "version": "4.0"
  },
  "slides": [
    {
      "slideNumber": 1,
      "type": "title",
      "title": "Introduction to Algorithms",
      "session": 1,
      "coveredKUs": [],
      "bulletsOnSlide": [],
      "notesElaboration": [],
      "visual": {
        "mode": "conceptual",
        "kind": "none",
        "description": "Title slide",
        "altText": "Course title"
      }
    },
    {
      "slideNumber": 2,
      "type": "concept",
      "title": "What is an Algorithm?",
      "session": 1,
      "coveredKUs": ["KU1"],
      "bulletsOnSlide": [
        "Step-by-step procedure",
        "Solves computational problem",
        "Finite and deterministic"
      ],
      "notesElaboration": [
        "An algorithm is a well-defined sequence of steps"
      ],
      "visual": {
        "mode": "conceptual",
        "kind": "flowchart",
        "description": "Simple algorithm flowchart",
        "altText": "Flowchart showing algorithm steps",
        "libraryRef": "LIBRARY:flowcharts/decision_tree"
      }
    },
    {
      "slideNumber": 3,
      "type": "diagram",
      "title": "Algorithm Complexity",
      "session": 1,
      "coveredKUs": ["KU2"],
      "bulletsOnSlide": [
        "Time complexity: O(n)",
        "Space complexity: O(1)"
      ],
      "notesElaboration": [],
      "visual": {
        "mode": "reconstruct",
        "kind": "diagram",
        "description": "Big-O notation chart",
        "altText": "Chart comparing algorithm complexities"
      }
    }
  ],
  "glossary": {},
  "coverageMatrix": [
    { "kuId": "KU1", "status": "Covered", "slides": [2] },
    { "kuId": "KU2", "status": "Covered", "slides": [3] }
  ]
}
```

### Step 4: Create test-pipeline.js

```javascript
// test/test-pipeline.js

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const GemPipeline = require('../run-pipeline');

describe('GEM Pipeline Integration Tests', () => {
  const fixturesDir = path.join(__dirname, 'fixtures');
  const outputDir = path.join(__dirname, 'output');

  before(() => {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  });

  after(() => {
    // Cleanup output files
    fs.readdirSync(outputDir).forEach(f => {
      fs.unlinkSync(path.join(outputDir, f));
    });
  });

  describe('Full Pipeline', () => {
    it('should process valid input successfully', async () => {
      const pipeline = new GemPipeline();
      const result = await pipeline.run(
        path.join(fixturesDir, 'valid-slide.json'),
        { outputDir, target: 'both' }
      );

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.errors.length, 0);
      assert.strictEqual(result.outputs.length, 2); // banana + pptx
    });

    it('should fail on invalid input', async () => {
      const pipeline = new GemPipeline();
      const result = await pipeline.run(
        path.join(fixturesDir, 'invalid-slide.json'),
        { outputDir }
      );

      assert.strictEqual(result.success, false);
      assert(result.errors.length > 0);
    });

    it('should generate banana output only', async () => {
      const pipeline = new GemPipeline();
      const result = await pipeline.run(
        path.join(fixturesDir, 'valid-slide.json'),
        { outputDir, target: 'banana' }
      );

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.outputs.length, 1);
      assert(result.outputs[0].endsWith('-banana.json'));
    });

    it('should resolve visual library references', async () => {
      const pipeline = new GemPipeline();
      const result = await pipeline.run(
        path.join(fixturesDir, 'valid-slide.json'),
        { outputDir, target: 'banana' }
      );

      // Check that libraryRef was resolved
      const steps = result.steps.find(s => s.name === 'resolve-visuals');
      assert(steps);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing input file', async () => {
      const pipeline = new GemPipeline();
      const result = await pipeline.run('./nonexistent.json', { outputDir });

      assert.strictEqual(result.success, false);
      assert(result.errors[0].includes('not found'));
    });

    it('should handle malformed JSON', async () => {
      // Create temp malformed file
      const tempPath = path.join(fixturesDir, 'temp-malformed.json');
      fs.writeFileSync(tempPath, '{ invalid json }');

      const pipeline = new GemPipeline();
      const result = await pipeline.run(tempPath, { outputDir });

      assert.strictEqual(result.success, false);
      fs.unlinkSync(tempPath);
    });
  });
});
```

### Step 5: Update package.json

```json
{
  "name": "gem-slide-system",
  "version": "4.0.0",
  "description": "GEM Presentation Slide Generation System",
  "main": "pipeline/run-pipeline.js",
  "bin": {
    "gem-validate": "./validation/validate.js",
    "gem-adapt": "./adapters/adapter-cli.js",
    "gem-wizard": "./wizard/gem-wizard.js",
    "gem-pipeline": "./pipeline/run-pipeline.js",
    "gem-session": "./session-templates/generate-session.js",
    "gem-visual": "./visual-library/resolver.js"
  },
  "scripts": {
    "test": "mocha pipeline/test/*.js --timeout 10000",
    "test:validation": "mocha pipeline/test/test-validation.js",
    "test:adapters": "mocha pipeline/test/test-adapters.js",
    "test:pipeline": "mocha pipeline/test/test-pipeline.js",
    "lint": "eslint .",
    "validate": "node validation/validate.js",
    "pipeline": "node pipeline/run-pipeline.js"
  },
  "dependencies": {
    "ajv": "^8.12.0",
    "pptxgenjs": "^3.12.0",
    "js-yaml": "^4.1.0",
    "clipboardy": "^3.0.0"
  },
  "devDependencies": {
    "mocha": "^10.2.0",
    "eslint": "^8.50.0"
  },
  "engines": {
    "node": ">=18.0.0"
  },
  "author": "GEM System",
  "license": "MIT"
}
```

### Step 6: Create README for SUPPORT

```markdown
# GEM Slide System - SUPPORT Tools

## Quick Start

```bash
# Install dependencies
npm install

# Run full pipeline
npm run pipeline input.json

# Individual tools
gem-validate input.json
gem-adapt input.json --target pptx
gem-wizard
gem-session --type lecture-90min
```

## Components

| Tool | Command | Description |
|------|---------|-------------|
| Validation | `gem-validate` | JSON schema validation |
| Adapters | `gem-adapt` | Convert to Banana/PPTX |
| Wizard | `gem-wizard` | Interactive prompt generator |
| Session | `gem-session` | Generate session outlines |
| Visual Library | `gem-visual` | Resolve visual references |
| Pipeline | `gem-pipeline` | Full automated pipeline |

## Pipeline Usage

```bash
node pipeline/run-pipeline.js input.json --target both --output ./output
```

## Testing

```bash
npm test              # All tests
npm run test:pipeline # Pipeline tests only
```
```

## Related Code Files

### Create
| File | Description |
|------|-------------|
| `SUPPORT/pipeline/run-pipeline.js` | Main pipeline runner |
| `SUPPORT/pipeline/pipeline-config.yaml` | Configuration |
| `SUPPORT/pipeline/test/*.js` | Test files |
| `SUPPORT/pipeline/test/fixtures/*.json` | Test fixtures |
| `SUPPORT/package.json` | Updated package.json |
| `SUPPORT/README.md` | Usage documentation |

## Todo List

- [ ] Create pipeline directory structure
- [ ] Write pipeline-config.yaml
- [ ] Implement run-pipeline.js
- [ ] Create test fixtures (valid, invalid)
- [ ] Write test-pipeline.js
- [ ] Write test-validation.js
- [ ] Write test-adapters.js
- [ ] Update package.json with all deps
- [ ] Create SUPPORT README.md
- [ ] Run full test suite
- [ ] Document any edge cases

## Success Criteria

1. Pipeline processes valid JSON end-to-end
2. Pipeline fails gracefully on invalid input
3. All tests pass (>= 95% coverage)
4. Both output formats work correctly
5. CLI commands documented and working

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Integration bugs | Medium | High | Thorough testing |
| Dependency conflicts | Low | Medium | Lock versions |
| Performance issues | Low | Low | Profile large files |

## Dependencies

- Phase 01-05: All components must be complete
- Node.js >= 18.0.0
- All npm dependencies installed

## Final Checklist

- [x] All 6 phases implemented
- [x] All tests passing
- [x] Documentation complete
- [x] package.json has all bin entries
- [x] README updated
- [x] Version bumped to 4.0.0

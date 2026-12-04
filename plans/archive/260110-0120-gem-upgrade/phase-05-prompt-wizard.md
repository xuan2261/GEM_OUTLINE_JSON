# Phase 05: Prompt Wizard CLI

## Context Links
- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)
- [Prompt Templates v3.6.2](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/PROMPT_TEMPLATES_EDU_v3_6_2.md)

## Overview
- **Priority**: P3 (Low)
- **Status**: Done
- **Completed**: 2026-01-10T08:21:00
- **Effort**: 4h
- **Description**: Interactive CLI wizard để generate prompts cho Gemini Gem

## Key Insights
- Prompt templates dài và khó customize nhanh
- Users cần quick way to generate prompts với custom parameters
- Wizard sẽ integrate với session generator và output clipboard-ready prompts

## Requirements

### Functional
- [x] Interactive CLI with questions
- [x] Generate prompts based on user input
- [x] Support all prompt templates from v3.6.2
- [x] Copy to clipboard option

### Non-Functional
- [x] Complete wizard in < 2 minutes
- [x] Clear UX with progress indicator
- [x] Error handling for invalid inputs

## Architecture

```
SUPPORT/wizard/
├── gem-wizard.js           # Main CLI wizard
├── templates/
│   ├── stage1-content-map.txt
│   ├── stage2-outline.txt
│   ├── stage3a-json-universal.txt
│   └── stage3b-json-banana.txt
└── prompts-config.yaml     # Prompt templates config
```

## Implementation Steps

### Step 1: Create prompts-config.yaml

```yaml
# prompts-config.yaml
version: "1.0"
stages:
  stage1:
    name: "Content Map & Knowledge Units"
    description: "Phân tích tài liệu nguồn, tạo Content Map và KU"
    template: "stage1-content-map.txt"
    requiredInputs:
      - documentTitle
      - documentType
      - totalHours
      - totalSessions
    optionalInputs:
      - focusAreas
      - excludeTopics

  stage2:
    name: "Full Outline Generation"
    description: "Tạo outline đầy đủ cho tất cả sessions"
    template: "stage2-outline.txt"
    requiredInputs:
      - lectureTitle
      - sessionsCount
      - detailLevel
      - colorPalette

  stage3a:
    name: "Universal JSON per-slide"
    description: "Tạo JSON per-slide format universal"
    template: "stage3a-json-universal.txt"
    requiredInputs:
      - sessionNumber
      - targetPlatform

  stage3b:
    name: "Banana-ready JSON"
    description: "Tạo JSON ready cho Nano Banana"
    template: "stage3b-json-banana.txt"
    requiredInputs:
      - sessionNumber

colorPalettes:
  education_learning:
    name: "Education/Learning"
    primary: "#2E5266"
    description: "Professional academic style"
  tech_innovation:
    name: "Tech/Innovation"
    primary: "#1A73E8"
    description: "Modern tech style"
  nature_calm:
    name: "Nature/Calm"
    primary: "#2E7D32"
    description: "Relaxed natural style"
  creative_bold:
    name: "Creative/Bold"
    primary: "#D84315"
    description: "Vibrant creative style"

detailLevels:
  high:
    name: "High (1-2 KU/slide)"
    slidesPerKU: 2
  medium:
    name: "Medium (2-3 KU/slide)"
    slidesPerKU: 1.5
  low:
    name: "Low (3-4 KU/slide)"
    slidesPerKU: 1
```

### Step 2: Create gem-wizard.js

```javascript
#!/usr/bin/env node
// gem-wizard.js

const readline = require('readline');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// Try to import clipboardy, fallback if not available
let clipboard = null;
try {
  clipboard = require('clipboardy');
} catch (e) {
  // Clipboard not available
}

class GemWizard {
  constructor() {
    this.configPath = path.join(__dirname, 'prompts-config.yaml');
    this.templatesPath = path.join(__dirname, 'templates');
    this.config = yaml.load(fs.readFileSync(this.configPath, 'utf8'));

    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    this.answers = {};
  }

  async run() {
    this.printHeader();

    // Step 1: Select stage
    const stage = await this.selectStage();

    // Step 2: Gather inputs
    await this.gatherInputs(stage);

    // Step 3: Generate prompt
    const prompt = this.generatePrompt(stage);

    // Step 4: Output
    await this.outputPrompt(prompt);

    this.rl.close();
  }

  printHeader() {
    console.log('\n' + '='.repeat(50));
    console.log('  GEM Prompt Wizard v1.0');
    console.log('  Generate prompts for Gemini Gem');
    console.log('='.repeat(50) + '\n');
  }

  async question(prompt) {
    return new Promise(resolve => {
      this.rl.question(prompt, answer => resolve(answer.trim()));
    });
  }

  async selectStage() {
    console.log('📋 Select Stage:\n');

    const stages = Object.entries(this.config.stages);
    stages.forEach(([key, stage], index) => {
      console.log(`  ${index + 1}. ${stage.name}`);
      console.log(`     ${stage.description}\n`);
    });

    const choice = await this.question('Enter choice (1-4): ');
    const index = parseInt(choice) - 1;

    if (index < 0 || index >= stages.length) {
      console.log('Invalid choice, defaulting to Stage 1');
      return 'stage1';
    }

    return stages[index][0];
  }

  async gatherInputs(stageName) {
    const stage = this.config.stages[stageName];
    console.log(`\n📝 ${stage.name}\n`);

    // Required inputs
    for (const inputName of stage.requiredInputs) {
      const value = await this.getInput(inputName);
      this.answers[inputName] = value;
    }

    // Optional inputs
    if (stage.optionalInputs?.length > 0) {
      const addOptional = await this.question('\nAdd optional inputs? (y/n): ');
      if (addOptional.toLowerCase() === 'y') {
        for (const inputName of stage.optionalInputs) {
          const value = await this.getInput(inputName, true);
          if (value) {
            this.answers[inputName] = value;
          }
        }
      }
    }
  }

  async getInput(inputName, optional = false) {
    const prompts = {
      documentTitle: 'Document title: ',
      documentType: 'Document type (textbook/slides/paper): ',
      totalHours: 'Total hours (e.g., 45): ',
      totalSessions: 'Total sessions (e.g., 15): ',
      focusAreas: 'Focus areas (comma-separated, optional): ',
      excludeTopics: 'Exclude topics (comma-separated, optional): ',
      lectureTitle: 'Lecture title: ',
      sessionsCount: 'Number of sessions: ',
      detailLevel: null,  // Special handling
      colorPalette: null, // Special handling
      sessionNumber: 'Session number: ',
      targetPlatform: null // Special handling
    };

    // Special handling for select inputs
    if (inputName === 'detailLevel') {
      return await this.selectDetailLevel();
    }
    if (inputName === 'colorPalette') {
      return await this.selectColorPalette();
    }
    if (inputName === 'targetPlatform') {
      return await this.selectTargetPlatform();
    }

    const prompt = prompts[inputName] || `${inputName}: `;
    const prefix = optional ? '(optional) ' : '* ';
    return await this.question(prefix + prompt);
  }

  async selectDetailLevel() {
    console.log('\n  Detail Level:');
    const levels = Object.entries(this.config.detailLevels);
    levels.forEach(([key, level], index) => {
      console.log(`    ${index + 1}. ${level.name}`);
    });

    const choice = await this.question('  Select (1-3): ');
    const index = parseInt(choice) - 1;
    return levels[index]?.[0] || 'medium';
  }

  async selectColorPalette() {
    console.log('\n  Color Palette:');
    const palettes = Object.entries(this.config.colorPalettes);
    palettes.forEach(([key, palette], index) => {
      console.log(`    ${index + 1}. ${palette.name} - ${palette.description}`);
    });

    const choice = await this.question('  Select (1-4): ');
    const index = parseInt(choice) - 1;
    return palettes[index]?.[0] || 'education_learning';
  }

  async selectTargetPlatform() {
    console.log('\n  Target Platform:');
    console.log('    1. Banana (Google Slides)');
    console.log('    2. PptxGenJS (PowerPoint)');
    console.log('    3. Both');

    const choice = await this.question('  Select (1-3): ');
    return ['banana', 'pptxgenjs', 'both'][parseInt(choice) - 1] || 'banana';
  }

  generatePrompt(stageName) {
    const stage = this.config.stages[stageName];
    const templatePath = path.join(this.templatesPath, stage.template);

    let template;
    if (fs.existsSync(templatePath)) {
      template = fs.readFileSync(templatePath, 'utf8');
    } else {
      template = this.getDefaultTemplate(stageName);
    }

    // Replace placeholders
    let prompt = template;
    for (const [key, value] of Object.entries(this.answers)) {
      const placeholder = `{{${key.toUpperCase()}}}`;
      prompt = prompt.replace(new RegExp(placeholder, 'g'), value);
    }

    // Add color palette info if selected
    if (this.answers.colorPalette) {
      const palette = this.config.colorPalettes[this.answers.colorPalette];
      prompt = prompt.replace('{{COLOR_PALETTE_NAME}}', palette.name);
      prompt = prompt.replace('{{COLOR_PRIMARY}}', palette.primary);
    }

    // Add detail level info
    if (this.answers.detailLevel) {
      const level = this.config.detailLevels[this.answers.detailLevel];
      prompt = prompt.replace('{{DETAIL_LEVEL_NAME}}', level.name);
      prompt = prompt.replace('{{SLIDES_PER_KU}}', level.slidesPerKU.toString());
    }

    return prompt;
  }

  getDefaultTemplate(stageName) {
    const templates = {
      stage1: `
# RUN STAGE 1 - Content Map & Knowledge Units

**Document:** {{DOCUMENT_TITLE}}
**Type:** {{DOCUMENT_TYPE}}
**Duration:** {{TOTAL_HOURS}} hours / {{TOTAL_SESSIONS}} sessions

Please analyze the uploaded document and create:
1. **Content Map** - Hierarchical structure of all topics
2. **Knowledge Units (KU)** - Atomic units of knowledge with:
   - KU ID (e.g., KU1, KU2, ...)
   - Title
   - Description
   - Complexity (low/medium/high)
   - Prerequisites
3. **Coverage Draft** - Map KUs to sessions

Output format: Markdown with structured tables.
      `.trim(),

      stage2: `
# RUN STAGE 2 - Full Outline Generation

**Lecture:** {{LECTURE_TITLE}}
**Sessions:** {{SESSIONS_COUNT}}
**Detail Level:** {{DETAIL_LEVEL_NAME}} ({{SLIDES_PER_KU}} slides per KU)
**Color Palette:** {{COLOR_PALETTE_NAME}} ({{COLOR_PRIMARY}})

Generate full outline for all sessions following UNIVERSAL_ACADEMIC_SPEC_v3_6_2:
- Session structure: check_previous → purpose → core → conclusion
- Visual ratio: ≥40%
- Bullet limit: 10 per slide
- Coverage Gate: All KUs must be mapped

Output format: Structured Markdown outline.
      `.trim(),

      stage3a: `
# RUN STAGE 3A - Universal JSON per-slide

**Session:** {{SESSION_NUMBER}}
**Target:** {{TARGET_PLATFORM}}

Generate JSON per-slide for session {{SESSION_NUMBER}} following schema:
- slideNumber, type, title, session, coveredKUs
- bulletsOnSlide (max 10), notesElaboration
- visual { mode, kind, description, altText, constraints }
- overlays (if applicable)

Output format: JSON array with one object per slide.
      `.trim(),

      stage3b: `
# RUN STAGE 3B - Banana-ready JSON

**Session:** {{SESSION_NUMBER}}

Convert session {{SESSION_NUMBER}} slides to Banana-ready format:
- Transform visual specs to Nano Banana prompts
- Add layout positions
- Include "Help me visualize" instructions

Output format: Banana-compatible JSON.
      `.trim()
    };

    return templates[stageName] || 'Template not found.';
  }

  async outputPrompt(prompt) {
    console.log('\n' + '='.repeat(50));
    console.log('  Generated Prompt');
    console.log('='.repeat(50) + '\n');
    console.log(prompt);
    console.log('\n' + '='.repeat(50));

    // Copy to clipboard if available
    if (clipboard) {
      const copy = await this.question('\nCopy to clipboard? (y/n): ');
      if (copy.toLowerCase() === 'y') {
        try {
          await clipboard.write(prompt);
          console.log('✓ Copied to clipboard!');
        } catch (e) {
          console.log('✗ Failed to copy to clipboard');
        }
      }
    }

    // Save to file option
    const save = await this.question('Save to file? (y/n): ');
    if (save.toLowerCase() === 'y') {
      const filename = `prompt-${Date.now()}.txt`;
      fs.writeFileSync(filename, prompt);
      console.log(`✓ Saved to ${filename}`);
    }

    console.log('\n✓ Done! Paste prompt into Gemini Gem.\n');
  }
}

// Run wizard
if (require.main === module) {
  const wizard = new GemWizard();
  wizard.run().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
  });
}

module.exports = GemWizard;
```

### Step 3: Create template files

**templates/stage1-content-map.txt:**
```text
# RUN STAGE 1 - Content Map & Knowledge Units

**Document:** {{DOCUMENT_TITLE}}
**Type:** {{DOCUMENT_TYPE}}
**Duration:** {{TOTAL_HOURS}} hours / {{TOTAL_SESSIONS}} sessions
{{#FOCUS_AREAS}}
**Focus Areas:** {{FOCUS_AREAS}}
{{/FOCUS_AREAS}}
{{#EXCLUDE_TOPICS}}
**Exclude:** {{EXCLUDE_TOPICS}}
{{/EXCLUDE_TOPICS}}

Please analyze the uploaded document and create:

## 1. Content Map
Create hierarchical structure showing:
- Main topics (Level 1)
- Subtopics (Level 2)
- Detailed points (Level 3)

## 2. Knowledge Units (KU)
For each atomic knowledge unit:
| KU ID | Title | Description | Complexity | Prerequisites |
|-------|-------|-------------|------------|---------------|
| KU1   | ...   | ...         | medium     | None          |

## 3. Coverage Draft
Map KUs to sessions ensuring balanced distribution:
| Session | KUs | Estimated Slides |
|---------|-----|------------------|
| 1       | KU1, KU2 | 25 |

## Output Requirements
- All topics from source document must have corresponding KUs
- Complexity: low (definition), medium (application), high (analysis)
- Each session should have 3-5 KUs
```

## Related Code Files

### Create
| File | Description |
|------|-------------|
| `SUPPORT/wizard/gem-wizard.js` | Main CLI wizard |
| `SUPPORT/wizard/prompts-config.yaml` | Configuration |
| `SUPPORT/wizard/templates/*.txt` | Prompt templates |

### Modify
| File | Description |
|------|-------------|
| `SUPPORT/package.json` | Add clipboardy, js-yaml |

## Todo List

- [x] Create directory structure
- [x] Write prompts-config.yaml
- [x] Implement gem-wizard.js
- [x] Create all 4 template files
- [x] Add clipboard integration
- [x] Test full wizard flow
- [x] Add to package.json bin

## Success Criteria

1. Wizard completes in < 2 minutes
2. All 4 stages generate valid prompts
3. Clipboard copy works
4. Prompts match v3.6.2 spec format
5. CLI UX is clear and intuitive

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Clipboard fails | Medium | Low | Fallback to file save |
| Template outdated | Medium | Medium | Sync with spec updates |
| Complex inputs | Low | Low | Validation & defaults |

## Dependencies

- js-yaml ^4.1.0
- clipboardy ^3.0.0 (optional)
- Phase 04: Session generator can be called from wizard

## Next Steps
- After completion: Proceed to Phase 06 (Integration)
- Integration will combine all components into unified pipeline

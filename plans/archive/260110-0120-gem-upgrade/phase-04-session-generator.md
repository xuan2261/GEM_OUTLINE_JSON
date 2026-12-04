# Phase 04: Session Template Generator

## Context Links
- [Brainstorm Report](../reports/brainstorm-260110-0120-gem-outline-json-analysis.md)
- [v3.6.2 Session Structure](../../GEM_PRESENTATION_PACKAGE_UNIFIED/CURRENT_v3_6_2/UNIVERSAL_ACADEMIC_SPEC_v3_6_2_FULL.md)

## Overview
- **Priority**: P2 (Medium)
- **Status**: Done
- **Completed**: 2026-01-10T07:46:00
- **Effort**: 6h
- **Description**: Tạo session template generator tự động cho cấu trúc buổi học 90 phút

## Key Insights
- Mỗi buổi 90 phút có structure cố định: check_previous → purpose → core → conclusion
- Hiện tại phải cấu hình thủ công trong prompt
- Generator sẽ auto-calculate slide counts based on KU và thời gian

## Requirements

### Functional
- [x] YAML config cho session structure
- [x] Auto-generate session outline từ KU list
- [x] Calculate slide counts per section
- [x] Support multiple session types (lecture, lab, review)

### Non-Functional
- [x] Config validation
- [x] CLI interface
- [x] Template output in Markdown/JSON

## Architecture

```
SUPPORT/session-templates/
├── session-config.yaml        # Session structure config
├── session-types/
│   ├── lecture-90min.yaml     # Standard 90-min lecture
│   ├── lab-120min.yaml        # Lab session
│   └── review-60min.yaml      # Review session
├── generate-session.js        # Generator script
└── templates/
    ├── check_previous.md      # Template snippets
    ├── purpose.md
    ├── core_content.md
    └── conclusion.md
```

## Implementation Steps

### Step 1: Create session-config.yaml (master)

```yaml
# session-config.yaml
version: "1.0"
defaults:
  slidesPerMinute: 1.5  # Average slides per minute
  bulletTarget: 6       # Target bullets per concept slide
  visualRatio: 0.4      # 40% visual slides

sessionTypes:
  lecture-90min:
    path: "./session-types/lecture-90min.yaml"
  lab-120min:
    path: "./session-types/lab-120min.yaml"
  review-60min:
    path: "./session-types/review-60min.yaml"
```

### Step 2: Create lecture-90min.yaml

```yaml
# session-types/lecture-90min.yaml
name: "Standard 90-Minute Lecture"
totalMinutes: 90
structure:
  - section: check_previous
    duration: 12
    slides:
      fixed: 2
    components:
      - type: mcq_review
        slides: 1
        title: "Quick Review: Multiple Choice"
        template: "check_previous_mcq"
      - type: essay_review
        slides: 1
        title: "Quick Review: Short Answer"
        template: "check_previous_essay"

  - section: purpose
    duration: 3
    slides:
      fixed: 1
    components:
      - type: learning_objectives
        slides: 1
        title: "Today's Learning Objectives"
        template: "purpose"

  - section: core_content
    duration: 65
    slides:
      mode: calculated  # Based on KU count
      minPerKU: 2
      maxPerKU: 4
    components:
      - type: knowledge_units
        distribution: "proportional"  # Distribute based on KU complexity

  - section: conclusion
    duration: 10
    slides:
      fixed: 2
    components:
      - type: summary
        slides: 1
        title: "Key Takeaways"
        template: "conclusion_summary"
      - type: next_session
        slides: 1
        title: "What's Next"
        template: "conclusion_next"

constraints:
  maxSlidesTotal: 60
  minSlidesTotal: 20
  requiredVisualRatio: 0.4
```

### Step 3: Create generate-session.js

```javascript
#!/usr/bin/env node
// generate-session.js

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

class SessionGenerator {
  constructor(configPath = './session-config.yaml') {
    this.config = yaml.load(fs.readFileSync(configPath, 'utf8'));
  }

  /**
   * Generate session outline from Knowledge Units
   * @param {Object} options
   * @param {string} options.sessionType - Type of session (lecture-90min, etc.)
   * @param {Array} options.knowledgeUnits - Array of KU objects
   * @param {string} options.lectureTitle - Title of the lecture
   * @param {number} options.sessionNumber - Session number (1, 2, 3...)
   * @returns {Object} Session outline
   */
  generate(options) {
    const {
      sessionType = 'lecture-90min',
      knowledgeUnits = [],
      lectureTitle = 'Untitled Lecture',
      sessionNumber = 1
    } = options;

    // Load session type config
    const sessionConfig = this.loadSessionType(sessionType);
    if (!sessionConfig) {
      throw new Error(`Unknown session type: ${sessionType}`);
    }

    // Calculate slide distribution
    const slideDistribution = this.calculateSlideDistribution(
      sessionConfig,
      knowledgeUnits
    );

    // Generate outline
    const outline = this.buildOutline(
      sessionConfig,
      slideDistribution,
      knowledgeUnits,
      { lectureTitle, sessionNumber }
    );

    return outline;
  }

  loadSessionType(typeName) {
    const typePath = this.config.sessionTypes[typeName]?.path;
    if (!typePath) return null;

    const fullPath = path.join(path.dirname('./session-config.yaml'), typePath);
    return yaml.load(fs.readFileSync(fullPath, 'utf8'));
  }

  calculateSlideDistribution(sessionConfig, knowledgeUnits) {
    const distribution = {
      sections: {},
      totalSlides: 0,
      details: []
    };

    for (const section of sessionConfig.structure) {
      let sectionSlides = 0;

      if (section.slides.fixed) {
        sectionSlides = section.slides.fixed;
      } else if (section.slides.mode === 'calculated') {
        // Calculate based on KU
        const kuCount = knowledgeUnits.length;
        const avgSlidesPerKU = (section.slides.minPerKU + section.slides.maxPerKU) / 2;
        sectionSlides = Math.ceil(kuCount * avgSlidesPerKU);

        // Apply complexity weighting
        sectionSlides = this.applyComplexityWeighting(
          sectionSlides,
          knowledgeUnits
        );
      }

      distribution.sections[section.section] = sectionSlides;
      distribution.totalSlides += sectionSlides;

      distribution.details.push({
        section: section.section,
        duration: section.duration,
        slides: sectionSlides,
        slidesPerMinute: (sectionSlides / section.duration).toFixed(2)
      });
    }

    // Apply constraints
    const { minSlidesTotal, maxSlidesTotal } = sessionConfig.constraints;
    if (distribution.totalSlides < minSlidesTotal) {
      distribution.totalSlides = minSlidesTotal;
      // Redistribute to core_content
      distribution.sections.core_content += (minSlidesTotal - distribution.totalSlides);
    } else if (distribution.totalSlides > maxSlidesTotal) {
      distribution.totalSlides = maxSlidesTotal;
      // Reduce core_content
      const excess = distribution.totalSlides - maxSlidesTotal;
      distribution.sections.core_content = Math.max(
        10,
        distribution.sections.core_content - excess
      );
    }

    return distribution;
  }

  applyComplexityWeighting(baseSlides, knowledgeUnits) {
    // Weight by KU complexity (if provided)
    let totalWeight = 0;
    for (const ku of knowledgeUnits) {
      const complexity = ku.complexity || 'medium';
      const weight = { low: 0.8, medium: 1.0, high: 1.3 }[complexity] || 1.0;
      totalWeight += weight;
    }

    const avgWeight = knowledgeUnits.length > 0
      ? totalWeight / knowledgeUnits.length
      : 1.0;

    return Math.ceil(baseSlides * avgWeight);
  }

  buildOutline(sessionConfig, distribution, knowledgeUnits, meta) {
    const outline = {
      metadata: {
        lectureTitle: meta.lectureTitle,
        sessionNumber: meta.sessionNumber,
        sessionType: sessionConfig.name,
        totalMinutes: sessionConfig.totalMinutes,
        totalSlides: distribution.totalSlides,
        generatedAt: new Date().toISOString()
      },
      distribution: distribution.details,
      sections: []
    };

    let slideNumber = 1;

    for (const section of sessionConfig.structure) {
      const sectionOutline = {
        name: section.section,
        duration: section.duration,
        slides: []
      };

      if (section.section === 'core_content') {
        // Distribute KUs across slides
        const coreSlides = this.distributeCoreContent(
          knowledgeUnits,
          distribution.sections.core_content,
          slideNumber
        );
        sectionOutline.slides = coreSlides;
        slideNumber += coreSlides.length;
      } else {
        // Fixed sections
        for (const component of section.components) {
          for (let i = 0; i < component.slides; i++) {
            sectionOutline.slides.push({
              slideNumber: slideNumber++,
              type: component.type,
              title: component.title,
              template: component.template,
              duration: Math.round(section.duration / section.slides.fixed)
            });
          }
        }
      }

      outline.sections.push(sectionOutline);
    }

    return outline;
  }

  distributeCoreContent(knowledgeUnits, totalSlides, startSlideNumber) {
    const slides = [];
    let slideNumber = startSlideNumber;

    if (knowledgeUnits.length === 0) {
      // No KUs, create placeholder slides
      for (let i = 0; i < totalSlides; i++) {
        slides.push({
          slideNumber: slideNumber++,
          type: 'concept',
          title: `Content Slide ${i + 1}`,
          coveredKUs: [],
          suggestedVisual: i % 2 === 0 ? 'diagram' : 'none'
        });
      }
      return slides;
    }

    // Calculate slides per KU
    const slidesPerKU = Math.max(2, Math.floor(totalSlides / knowledgeUnits.length));
    let remainingSlides = totalSlides;

    for (let kuIndex = 0; kuIndex < knowledgeUnits.length; kuIndex++) {
      const ku = knowledgeUnits[kuIndex];
      const isLast = kuIndex === knowledgeUnits.length - 1;
      const kuSlides = isLast ? remainingSlides : slidesPerKU;

      // First slide: Introduction/Definition
      slides.push({
        slideNumber: slideNumber++,
        type: 'concept',
        title: ku.title || `Knowledge Unit ${kuIndex + 1}`,
        coveredKUs: [ku.id || `KU${kuIndex + 1}`],
        suggestedType: 'definition',
        suggestedVisual: 'none'
      });

      // Middle slides: Explanation with visuals
      for (let i = 1; i < kuSlides - 1; i++) {
        slides.push({
          slideNumber: slideNumber++,
          type: i % 2 === 0 ? 'diagram' : 'concept',
          title: `${ku.title || 'Topic'} - ${this.getSubtopic(i)}`,
          coveredKUs: [ku.id || `KU${kuIndex + 1}`],
          suggestedVisual: i % 2 === 0 ? 'diagram' : 'table'
        });
      }

      // Last slide: Summary/Application
      if (kuSlides > 1) {
        slides.push({
          slideNumber: slideNumber++,
          type: 'application',
          title: `${ku.title || 'Topic'} - Application`,
          coveredKUs: [ku.id || `KU${kuIndex + 1}`],
          suggestedVisual: 'example'
        });
      }

      remainingSlides -= kuSlides;
    }

    return slides;
  }

  getSubtopic(index) {
    const subtopics = ['Details', 'Mechanism', 'Example', 'Comparison', 'Analysis'];
    return subtopics[index % subtopics.length];
  }

  /**
   * Output session outline in different formats
   */
  outputMarkdown(outline) {
    let md = `# ${outline.metadata.lectureTitle}\n\n`;
    md += `**Session ${outline.metadata.sessionNumber}** | `;
    md += `${outline.metadata.sessionType} | `;
    md += `${outline.metadata.totalMinutes} minutes | `;
    md += `${outline.metadata.totalSlides} slides\n\n`;

    md += `## Slide Distribution\n\n`;
    md += `| Section | Duration | Slides | Pace |\n`;
    md += `|---------|----------|--------|------|\n`;
    for (const d of outline.distribution) {
      md += `| ${d.section} | ${d.duration}min | ${d.slides} | ${d.slidesPerMinute}/min |\n`;
    }
    md += `\n`;

    for (const section of outline.sections) {
      md += `## ${section.name.toUpperCase()} (${section.duration}min)\n\n`;
      for (const slide of section.slides) {
        md += `### Slide ${slide.slideNumber}: ${slide.title}\n`;
        md += `- Type: ${slide.type}\n`;
        if (slide.coveredKUs?.length > 0) {
          md += `- KUs: ${slide.coveredKUs.join(', ')}\n`;
        }
        if (slide.suggestedVisual) {
          md += `- Visual: ${slide.suggestedVisual}\n`;
        }
        md += `\n`;
      }
    }

    return md;
  }
}

module.exports = SessionGenerator;

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.length === 0) {
    console.log(`
Usage: node generate-session.js [options]

Options:
  --type <session-type>    Session type (default: lecture-90min)
  --title <title>          Lecture title
  --session <number>       Session number
  --kus <file.json>        Knowledge units file
  --output <file>          Output file (json or md)
  --format <json|md>       Output format (default: json)
    `);
    process.exit(0);
  }

  const getArg = (flag, defaultVal) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : defaultVal;
  };

  const generator = new SessionGenerator();

  let knowledgeUnits = [];
  const kusFile = getArg('--kus', null);
  if (kusFile && fs.existsSync(kusFile)) {
    knowledgeUnits = JSON.parse(fs.readFileSync(kusFile, 'utf8'));
  }

  const outline = generator.generate({
    sessionType: getArg('--type', 'lecture-90min'),
    lectureTitle: getArg('--title', 'Untitled Lecture'),
    sessionNumber: parseInt(getArg('--session', '1')),
    knowledgeUnits
  });

  const format = getArg('--format', 'json');
  const output = format === 'md'
    ? generator.outputMarkdown(outline)
    : JSON.stringify(outline, null, 2);

  const outputFile = getArg('--output', null);
  if (outputFile) {
    fs.writeFileSync(outputFile, output);
    console.log(`✓ Session outline written to: ${outputFile}`);
  } else {
    console.log(output);
  }
}
```

### Step 4: Create template snippets

**templates/check_previous_mcq.md:**
```markdown
## Quick Review: Multiple Choice

**Purpose:** Kiểm tra kiến thức buổi trước

**Structure:**
- 3-5 câu MCQ (A, B, C, D)
- Mỗi câu 30 giây
- Reveal đáp án sau khi trả lời

**Slide Elements:**
- Title: "Quick Review: [Previous Topic]"
- 3-5 MCQ questions
- Answer reveal animation
```

**templates/purpose.md:**
```markdown
## Today's Learning Objectives

**Purpose:** Định hướng nội dung buổi học

**Structure:**
- 3-5 learning objectives (động từ Bloom)
- Timeline overview
- Connection to previous session

**Slide Elements:**
- Title: "Learning Objectives - Session {N}"
- Numbered list of objectives
- Small diagram showing session flow
```

## Related Code Files

### Create
| File | Description |
|------|-------------|
| `SUPPORT/session-templates/session-config.yaml` | Master config |
| `SUPPORT/session-templates/session-types/*.yaml` | Session type configs |
| `SUPPORT/session-templates/generate-session.js` | Generator script |
| `SUPPORT/session-templates/templates/*.md` | Template snippets |

### Modify
| File | Description |
|------|-------------|
| `SUPPORT/package.json` | Add js-yaml dependency |

## Todo List

- [x] Create directory structure
- [x] Write session-config.yaml
- [x] Create lecture-90min.yaml
- [x] Create lab-120min.yaml, review-60min.yaml
- [x] Implement generate-session.js
- [x] Create template snippets
- [x] Add CLI interface
- [x] Test with sample KU list
- [x] Integrate with main pipeline

## Success Criteria

1. Generator produces valid session outlines
2. Slide counts match duration constraints
3. Visual ratio >= 40% in core_content
4. CLI works with `node generate-session.js --type lecture-90min`
5. Output formats: JSON and Markdown

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Inflexible structure | Medium | Medium | Allow custom config |
| Wrong slide counts | Low | High | Thorough testing |
| Edge case KU distribution | Medium | Low | Fallback logic |

## Dependencies

- js-yaml ^4.1.0
- Phase 01: Validation can verify generated outlines

## Next Steps
- After completion: Proceed to Phase 05 (Prompt Wizard)
- Wizard will use session generator as backend

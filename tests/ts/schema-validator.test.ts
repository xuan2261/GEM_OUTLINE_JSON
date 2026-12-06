import { describe, it, expect } from 'vitest';
import {
  validateAll,
  validateStrict,
  CANONICAL_SLIDE_TYPES,
  LEGACY_SLIDE_TYPES,
  VALID_KINDS,
} from '../../src/schema-validator.js';

describe('schema-validator', () => {
  it('accepts a Stage 4A batch { slides: [...] } with §9 slide types and flowchart visual kind', () => {
    const batch = {
      slides: [
        {
          slideNumber: 1,
          title: 'Hook: Why Filters Matter',
          type: 'hook',
          session: 'Buổi 1',
          section: 'S1',
          coveredKUs: ['KU-01'],
          objective: 'Spark curiosity',
          selfReadingHint: false,
          bulletsOnSlide: ['Real-world noise problem'],
          notesElaboration: ['Detailed elaboration for bullet 1'],
          densityLevel: 1,
          keyTerms: ['Noise', 'Filter'],
          guidingQuestions: [
            {
              type: 'rhetorical',
              question: 'Why does audio crackle?',
              purpose: 'Engage students',
              timing: 'before_explain',
            },
          ],
          visual: {
            kind: 'flowchart',
            mode: 'conceptual',
            criticality: 'medium',
            sourceAnchor: 'Ch.1 Fig.1',
            description: 'Signal filtering flowchart',
            renderDescription: 'DIAGRAM TYPE: flowchart',
            altText: 'Flowchart from noisy input through filter to clean output',
            caption: 'Basic filtering flow',
            layoutIntent: { twoColumn: true, visualPercent: 60, captionPosition: 'below_visual' },
            mustIncludeLabels: ['Input', 'Filter', 'Output'],
            mustNotInclude: ['Brand logos'],
            allowedSymbols: ['->'],
            assumptions: ['Linear time-invariant'],
            validationChecklist: ['Has 3 nodes'],
            visualSpec: { flowchart: { steps: ['Input', 'Filter', 'Output'] } },
            mermaidExport: { type: 'flowchart', code: 'flowchart LR\n S0-->S1', theme: 'neutral' },
          },
          speakerNotes: 'Let us begin by thinking about noisy signals.',
          sources: ['Sedra & Smith, Ch. 1'],
          pacing: { suggestedMinutes: 2.0, basis: 'standard' },
          animation: { allowed: ['Appear', 'Fade'], recommended: 'Appear' },
          wcag: { contrastMinimum: 'AA (>=4.5:1)' },
        },
        {
          slideNumber: 2,
          title: 'Core Concept',
          type: 'concept',
          definitionBox: { label: 'ĐỊNH NGHĨA CHUẨN', text: 'A filter attenuates unwanted frequencies.' },
          rememberBox: { label: 'GHI NHỚ', items: ['fc = 1/(2piRC)'] },
          miniCheck: { question: 'What happens above fc?' },
          commonMistakes: ['Forgetting 2*pi factor'],
          speakerNotes: 'Here is the formal definition.',
          sources: ['Sedra & Smith, p. 42'],
        },
        {
          slideNumber: 3,
          title: 'Check Previous Knowledge',
          type: 'check_previous_essay',
          speakerNotes: 'Ask students to explain Ohm law in 2 sentences.',
          sources: ['Course syllabus'],
        },
        {
          slideNumber: 4,
          title: 'Conclusion & Self-Study Guidance',
          type: 'conclusion_guidance',
          selfReadingHint: true,
          selfReadingNote: 'Read Chapter 2 sections 2.1-2.3 before next session.',
          speakerNotes: 'Wrap up and guide students for next session.',
          sources: ['Course syllabus'],
        },
      ],
    };

    const normalRes = validateAll(batch);
    expect(normalRes.valid).toBe(true);
    expect(normalRes.errors).toEqual([]);

    const strictRes = validateStrict(batch);
    expect(strictRes.valid).toBe(true);
    expect(strictRes.errors).toEqual([]);
  });

  it('accepts all 25 canonical §9 types, 3 legacy aliases, and all 11 visual kinds', () => {
    const allTypes = [...CANONICAL_SLIDE_TYPES, ...LEGACY_SLIDE_TYPES];
    expect(allTypes).toHaveLength(28);
    expect(VALID_KINDS.size).toBe(11);

    const allKinds = Array.from(VALID_KINDS);
    const deck = {
      deckName: 'All Types & Kinds Deck',
      totalSlides: allTypes.length,
      slides: allTypes.map((type, idx) => ({
        slideNumber: idx + 1,
        title: `Slide ${idx + 1} (${type})`,
        type,
        visual: {
          kind: allKinds[idx % allKinds.length],
          altText: `Alt text for ${allKinds[idx % allKinds.length]}`,
        },
        speakerNotes: `Notes for slide ${idx + 1}`,
        sources: ['Textbook p. 1'],
      })),
    };

    const res = validateAll(deck, { strict: true });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('accepts contiguous Stage 4A batch starting at slideNumber > 1 and rejects gaps', () => {
    const validBatch2 = {
      slides: [
        { slideNumber: 6, title: 'Slide 6', type: 'mechanism' },
        { slideNumber: 7, title: 'Slide 7', type: 'workflow' },
      ],
    };
    expect(validateAll(validBatch2).valid).toBe(true);

    const gappedBatch = {
      slides: [
        { slideNumber: 6, title: 'Slide 6', type: 'mechanism' },
        { slideNumber: 8, title: 'Slide 8', type: 'workflow' },
      ],
    };
    const res = validateAll(gappedBatch);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('expected 7'))).toBe(true);
  });

  it('rejects unknown slide types and unknown visual kinds', () => {
    const badType = {
      slides: [{ slideNumber: 1, title: 'Bad Type', type: 'unknown_slide_type' }],
    };
    const badTypeRes = validateAll(badType);
    expect(badTypeRes.valid).toBe(false);
    expect(badTypeRes.errors.length).toBeGreaterThan(0);

    const badKind = {
      slides: [
        {
          slideNumber: 1,
          title: 'Bad Visual Kind',
          type: 'diagram',
          visual: { kind: 'hologram_3d' },
        },
      ],
    };
    const badKindRes = validateAll(badKind);
    expect(badKindRes.valid).toBe(false);
    expect(badKindRes.errors.length).toBeGreaterThan(0);
  });

  it('strict mode enforces non-empty sources (exempting title & session_divider), visual.altText, and speakerNotes', () => {
    const deck = {
      deckName: 'Strict Gate Test',
      totalSlides: 3,
      slides: [
        {
          slideNumber: 1,
          title: 'Opening Title',
          type: 'title',
          // sources intentionally omitted -> exempt
          speakerNotes: 'Welcome everyone.',
        },
        {
          slideNumber: 2,
          title: 'Session 2',
          type: 'session_divider',
          // sources intentionally omitted -> exempt
          speakerNotes: 'Moving to Session 2.',
        },
        {
          slideNumber: 3,
          title: 'Incomplete Concept Slide',
          type: 'concept',
          sources: [], // fail strict
          visual: { kind: 'diagram', description: 'Missing alt text' }, // fail strict
          speakerNotes: '   ', // fail strict
        },
      ],
    };

    // Non-strict passes schema
    expect(validateAll(deck).valid).toBe(true);

    // Strict fails all 3 gates on slide 3 only (slides 1 & 2 pass)
    const strictRes = validateAll(deck, { strict: true });
    expect(strictRes.valid).toBe(false);
    expect(strictRes.errors).toHaveLength(3);
    expect(strictRes.errors.some((e) => e.includes('Slide 3') && e.includes('sources'))).toBe(true);
    expect(strictRes.errors.some((e) => e.includes('Slide 3') && e.includes('altText'))).toBe(true);
    expect(strictRes.errors.some((e) => e.includes('Slide 3') && e.includes('speakerNotes'))).toBe(
      true
    );
  });

  it('rejects JSON payloads exceeding MAX_JSON_DEPTH (64) without stack overflow and validates v6.2.0 layout/media fields', async () => {
    const { MAX_JSON_DEPTH, measureJsonDepth, validateJsonDepth } = await import(
      '../../src/schema-validator.js'
    );
    expect(MAX_JSON_DEPTH).toBe(64);

    // Build depth 65 nested object safely iteratively
    let deepNode: Record<string, unknown> = { leaf: 'x' };
    for (let i = 0; i < 64; i++) {
      deepNode = { child: deepNode };
    }
    expect(measureJsonDepth(deepNode, MAX_JSON_DEPTH + 5)).toBeGreaterThan(MAX_JSON_DEPTH);

    const deepPayload = {
      slides: [
        {
          slideNumber: 1,
          title: 'Too Deep',
          type: 'concept',
          visual: { kind: 'diagram', description: 'Nested', visualSpec: deepNode },
        },
      ],
    };
    const depthErrors = validateJsonDepth(deepPayload);
    expect(depthErrors.length).toBeGreaterThan(0);
    const fullCheck = validateAll(deepPayload);
    expect(fullCheck.valid).toBe(false);
    expect(fullCheck.errors.some((e) => e.toLowerCase().includes('depth'))).toBe(true);

    // Build exact depth 64 structure -> should pass validateJsonDepth
    let okNode: Record<string, unknown> = { leaf: 'ok' };
    for (let i = 0; i < 58; i++) {
      okNode = { child: okNode };
    }
    const okDepthPayload = {
      slides: [
        {
          slideNumber: 1,
          title: 'Depth OK',
          type: 'concept',
          layout: 'visual-dominant',
          visual: {
            kind: 'diagram',
            description: 'Waveform figure',
            altText: 'Clock waveform',
            svg: '<svg viewBox="0 0 600 200"><path d="M10 100 L100 100"/></svg>',
            visualSpec: okNode,
          },
        },
        {
          slideNumber: 2,
          title: 'Image File Layout',
          type: 'concept',
          layout: 'content-split',
          visual: {
            kind: 'image',
            description: 'Measured plot',
            altText: 'Plot',
            imageFile: 'assets/waveform.png',
          },
        },
      ],
    };
    expect(validateJsonDepth(okDepthPayload)).toEqual([]);
    expect(validateAll(okDepthPayload).valid).toBe(true);

    // Invalid layout enum rejected cleanly
    const badLayout = validateAll({
      slides: [{ slideNumber: 1, title: 'Bad Layout', type: 'concept', layout: 'diagonal-chaos' }],
    });
    expect(badLayout.valid).toBe(false);
  });
});

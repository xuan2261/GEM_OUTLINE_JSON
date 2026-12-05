/**
 * PPT-Master Handoff Exporter - Read-only deterministic Markdown handoff adapter.
 *
 * Emits a self-contained Stage 4A Markdown specification (`*-ppt-master-handoff.md`)
 * designed to be fed directly into an independently installed `hugohe3/ppt-master`
 * agent session (zero vendoring, zero runtime coupling).
 */

import { mkdir, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import type { NormalizedSlideData, SlideData, SlideItem } from '../schema-validator.js';
import { getTheme, parseColor, type ColorPalette } from './themes.js';

export interface PptMasterExportResult {
  path: string;
  slides: number;
  markdown: string;
}

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;
const MATH_SYMBOL_RE =
  /[τπΩμΣΔλφωθαβγ±×÷≈≠≤≥≪≫∞∫∑√∂∈∉⊂⊃∪∩→↔⇒⇔]|\\(?:frac|sqrt|sum|int|alpha|beta|gamma|tau|pi|omega|cdot|times)\b|\b(?:sin|cos|tan|log|ln)\s*\(|[A-Za-z0-9]\s*[=≈≤≥≪≫]\s*[A-Za-z0-9(]/;

function toHexWithHash(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim())) {
    return `#${parseColor(raw.trim()).toUpperCase()}`;
  }
  return `#${parseColor(fallback).toUpperCase()}`;
}

function resolveDeckPalette(data: SlideData): { themeName: string; palette: ColorPalette } {
  const raw = data as unknown as Record<string, unknown>;
  const themeName =
    typeof raw.theme === 'string' && raw.theme.trim().length > 0 ? raw.theme.trim() : 'education';
  const base = getTheme(themeName);

  const defaultStyle =
    raw.defaultStyle && typeof raw.defaultStyle === 'object'
      ? (raw.defaultStyle as Record<string, unknown>)
      : undefined;
  const dsPalette =
    defaultStyle?.colorPalette && typeof defaultStyle.colorPalette === 'object'
      ? (defaultStyle.colorPalette as Record<string, unknown>)
      : undefined;
  const deckPalette =
    data.colorPalette && typeof data.colorPalette === 'object'
      ? (data.colorPalette as Record<string, unknown>)
      : undefined;

  const pick = (key: keyof ColorPalette): string => {
    const fromDeck = deckPalette?.[key];
    if (typeof fromDeck === 'string' && HEX_COLOR_RE.test(fromDeck.trim())) {
      return toHexWithHash(fromDeck, base[key]);
    }
    const fromDefaultStyle = dsPalette?.[key];
    if (typeof fromDefaultStyle === 'string' && HEX_COLOR_RE.test(fromDefaultStyle.trim())) {
      return toHexWithHash(fromDefaultStyle, base[key]);
    }
    return toHexWithHash(base[key], base[key]);
  };

  return {
    themeName,
    palette: {
      primary: pick('primary'),
      secondary: pick('secondary'),
      accent: pick('accent'),
      text: pick('text'),
      background: pick('background'),
    },
  };
}

function escapeMdTableCell(text: unknown): string {
  return String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function hasMathContent(slide: SlideItem): boolean {
  const chunks: string[] = [];
  if (slide.title) chunks.push(slide.title);
  if (slide.objective) chunks.push(slide.objective);
  if (Array.isArray(slide.bulletsOnSlide)) chunks.push(...slide.bulletsOnSlide);
  if (slide.definitionBox?.text) chunks.push(slide.definitionBox.text);
  if (Array.isArray(slide.rememberBox?.items)) chunks.push(...slide.rememberBox.items);
  if (slide.visual?.description) chunks.push(slide.visual.description);
  if (slide.visual?.renderDescription) chunks.push(slide.visual.renderDescription);
  if (slide.visual?.visualSpec) {
    try {
      chunks.push(JSON.stringify(slide.visual.visualSpec));
    } catch {
      // ignore unserializable
    }
  }
  return MATH_SYMBOL_RE.test(chunks.join('\n'));
}

function slugifyDeckName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'deck';
}

function buildKuCoverageMatrix(slides: SlideItem[]): string[] {
  const kuMap = new Map<string, Array<{ slideNumber: number; title: string }>>();

  for (const slide of slides) {
    if (!Array.isArray(slide.coveredKUs)) continue;
    for (const rawKu of slide.coveredKUs) {
      const ku = String(rawKu ?? '').trim();
      if (!ku) continue;
      if (!kuMap.has(ku)) {
        kuMap.set(ku, []);
      }
      kuMap.get(ku)!.push({
        slideNumber: slide.slideNumber,
        title: slide.title || `Slide ${slide.slideNumber}`,
      });
    }
  }

  const lines: string[] = ['### Knowledge Unit (KU) Coverage Matrix', ''];
  if (kuMap.size === 0) {
    lines.push('_No `coveredKUs` declared in source deck._', '');
    return lines;
  }

  const sortedKus = [...kuMap.keys()].sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })
  );

  lines.push('| KU | Slide Numbers | Slide Titles |');
  lines.push('| --- | --- | --- |');
  for (const ku of sortedKus) {
    const entries = kuMap.get(ku)!;
    const nums = entries.map((e) => `#${e.slideNumber}`).join(', ');
    const titles = entries.map((e) => escapeMdTableCell(e.title)).join('; ');
    lines.push(`| ${escapeMdTableCell(ku)} | ${nums} | ${titles} |`);
  }
  lines.push('');
  return lines;
}

function buildPacingSummary(slides: SlideItem[]): string[] {
  const lines: string[] = ['### Pacing Summary (45m / 90m Academic Blocks)', ''];
  const sessionTotals = new Map<string, { minutes: number; slides: number }>();
  let totalMinutes = 0;
  let pacedSlides = 0;

  for (const slide of slides) {
    const mins =
      typeof slide.pacing?.suggestedMinutes === 'number' &&
      Number.isFinite(slide.pacing.suggestedMinutes) &&
      slide.pacing.suggestedMinutes > 0
        ? slide.pacing.suggestedMinutes
        : 0;
    if (mins > 0) pacedSlides++;
    totalMinutes += mins;

    const sessionKey = slide.session?.trim() || 'Default Session';
    const curr = sessionTotals.get(sessionKey) || { minutes: 0, slides: 0 };
    curr.minutes += mins;
    curr.slides += 1;
    sessionTotals.set(sessionKey, curr);
  }

  const pct45 = totalMinutes > 0 ? ((totalMinutes / 45) * 100).toFixed(1) : '0.0';
  const pct90 = totalMinutes > 0 ? ((totalMinutes / 90) * 100).toFixed(1) : '0.0';
  const blocks45 = totalMinutes > 0 ? Math.ceil(totalMinutes / 45) : 0;

  lines.push(`- **Total Estimated Duration:** ${totalMinutes.toFixed(1)} minutes (${pacedSlides}/${slides.length} slides with explicit pacing)`);
  lines.push(`- **45-Minute Block (1 tiết) Fit:** ${pct45}% of 45m (${blocks45} × 45m block${blocks45 === 1 ? '' : 's'})`);
  lines.push(`- **90-Minute Block (2 tiết) Fit:** ${pct90}% of 90m`);

  if (sessionTotals.size > 0) {
    lines.push('');
    lines.push('| Session | Slides | Suggested Minutes | 45m Fit | 90m Fit |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const [session, info] of sessionTotals.entries()) {
      const s45 = `${((info.minutes / 45) * 100).toFixed(0)}%`;
      const s90 = `${((info.minutes / 90) * 100).toFixed(0)}%`;
      lines.push(
        `| ${escapeMdTableCell(session)} | ${info.slides} | ${info.minutes.toFixed(1)} min | ${s45} | ${s90} |`
      );
    }
  }

  lines.push('');
  return lines;
}

function formatSlideSection(slide: SlideItem): string[] {
  const lines: string[] = [];
  const slideType = slide.type || 'content';
  const title = slide.title || `Slide ${slide.slideNumber}`;

  lines.push(`## Slide ${slide.slideNumber}: ${title}`);
  lines.push('');

  // Core metadata
  const kuText =
    Array.isArray(slide.coveredKUs) && slide.coveredKUs.length > 0
      ? slide.coveredKUs.join(', ')
      : 'None';
  const pacingText =
    typeof slide.pacing?.suggestedMinutes === 'number'
      ? `${slide.pacing.suggestedMinutes} min${slide.pacing.basis ? ` (${slide.pacing.basis})` : ''}`
      : 'Unspecified';

  lines.push(`- **Slide Number:** ${slide.slideNumber}`);
  lines.push(`- **Type:** \`${slideType}\``);
  if (slide.session) lines.push(`- **Session:** ${slide.session}`);
  if (slide.section) lines.push(`- **Section:** ${slide.section}`);
  lines.push(`- **Covered KUs:** ${kuText}`);
  lines.push(`- **Pacing:** ${pacingText}`);
  if (typeof slide.densityLevel === 'number') {
    lines.push(`- **Density Level:** ${slide.densityLevel}`);
  }
  if (slide.selfReadingHint === true) {
    lines.push(
      `- **Self-Reading Hint (TỰ HỌC):** Yes${slide.selfReadingNote ? ` — ${slide.selfReadingNote}` : ''}`
    );
  }
  if (Array.isArray(slide.keyTerms) && slide.keyTerms.length > 0) {
    lines.push(`- **Key Terms:** ${slide.keyTerms.join(', ')}`);
  }
  if (slide.objective) {
    lines.push(`- **Objective:** ${slide.objective}`);
  }
  lines.push('');

  // On-slide bullets
  lines.push('### On-Slide Content (`bulletsOnSlide`)');
  lines.push('');
  if (Array.isArray(slide.bulletsOnSlide) && slide.bulletsOnSlide.length > 0) {
    for (const bullet of slide.bulletsOnSlide) {
      lines.push(`- ${String(bullet ?? '')}`);
    }
  } else {
    lines.push('_No bullets specified._');
  }
  lines.push('');

  // DefinitionBox & RememberBox
  if (slide.definitionBox?.text && slide.definitionBox.text.trim().length > 0) {
    const label = slide.definitionBox.label?.trim() || 'ĐỊNH NGHĨA';
    lines.push(`### Definition Box (\`${label}\`)`);
    lines.push('');
    lines.push(`> **${label}:** ${slide.definitionBox.text.trim()}`);
    lines.push('');
  }

  const rememberItems = Array.isArray(slide.rememberBox?.items)
    ? slide.rememberBox.items.map((it) => String(it ?? '').trim()).filter(Boolean)
    : [];
  if (rememberItems.length > 0) {
    const label = slide.rememberBox?.label?.trim() || 'GHI NHỚ';
    lines.push(`### Remember Box (\`${label}\`)`);
    lines.push('');
    for (const item of rememberItems) {
      lines.push(`- **${label}:** ${item}`);
    }
    lines.push('');
  }

  // OMML Native-Math Hint
  if (hasMathContent(slide)) {
    lines.push(
      '> **OMML Native-Math Hint:** Mathematical symbols/expressions detected on this slide. Prefer native PowerPoint OMML equations (`<a14:m>` / Equation Editor) rather than rasterized math bitmaps for crisp scaling and accessibility.'
    );
    lines.push('');
  }

  // Full Visual Contract
  if (slide.visual) {
    const v = slide.visual;
    lines.push('### Visual Contract');
    lines.push('');
    lines.push(`- **Kind:** \`${v.kind || 'text'}\``);
    if (v.mode) lines.push(`- **Mode:** \`${v.mode}\``);
    if (v.criticality) lines.push(`- **Criticality:** \`${v.criticality}\``);
    if (v.sourceAnchor) lines.push(`- **Source Anchor:** ${v.sourceAnchor}`);
    if (v.description) lines.push(`- **Description:** ${v.description}`);
    if (v.renderDescription) lines.push(`- **Render Description:** ${v.renderDescription}`);
    if (v.altText) lines.push(`- **Alt Text:** ${v.altText}`);
    if (v.caption) lines.push(`- **Caption:** ${v.caption}`);

    const mustInclude = Array.isArray(v.mustIncludeLabels) ? v.mustIncludeLabels.filter(Boolean) : [];
    lines.push(`- **Must Include Labels:** ${mustInclude.length > 0 ? mustInclude.join(', ') : 'None'}`);

    const mustNot = Array.isArray(v.mustNotInclude) ? v.mustNotInclude.filter(Boolean) : [];
    lines.push(`- **Must Not Include:** ${mustNot.length > 0 ? mustNot.join(', ') : 'None'}`);

    if (Array.isArray(v.allowedSymbols) && v.allowedSymbols.length > 0) {
      lines.push(`- **Allowed Symbols:** ${v.allowedSymbols.join(', ')}`);
    }

    if (v.visualSpec && typeof v.visualSpec === 'object' && Object.keys(v.visualSpec).length > 0) {
      lines.push('');
      lines.push('**`visualSpec` JSON:**');
      lines.push('```json');
      lines.push(JSON.stringify(v.visualSpec, null, 2));
      lines.push('```');
    }

    if (v.mermaidExport?.code && v.mermaidExport.code.trim().length > 0) {
      lines.push('');
      lines.push('**`mermaidExport`:**');
      lines.push('```mermaid');
      lines.push(v.mermaidExport.code.trim());
      lines.push('```');
    }
    lines.push('');
  }

  // Sources
  lines.push('### Sources');
  lines.push('');
  const cleanSources = Array.isArray(slide.sources)
    ? slide.sources.map((s) => String(s ?? '').trim()).filter(Boolean)
    : [];
  if (cleanSources.length > 0) {
    for (const src of cleanSources) {
      lines.push(`- ${src}`);
    }
  } else {
    lines.push('_No sources listed._');
  }
  lines.push('');

  // Speaker Notes & Facilitation
  lines.push('### Speaker Notes & Classroom Facilitation');
  lines.push('');
  if (slide.speakerNotes && slide.speakerNotes.trim().length > 0) {
    lines.push('**Speaker Notes:**');
    lines.push('');
    lines.push(slide.speakerNotes.trim());
    lines.push('');
  } else {
    lines.push('_No speaker notes._');
    lines.push('');
  }

  if (Array.isArray(slide.notesElaboration) && slide.notesElaboration.length > 0) {
    lines.push('**Notes Elaboration:**');
    for (const note of slide.notesElaboration) {
      lines.push(`- ${String(note ?? '')}`);
    }
    lines.push('');
  }

  if (Array.isArray(slide.guidingQuestions) && slide.guidingQuestions.length > 0) {
    lines.push('**Guiding Questions:**');
    for (const gq of slide.guidingQuestions) {
      const meta = [gq.type, gq.timing].filter(Boolean).join(' / ');
      const purpose = gq.purpose ? ` _(Purpose: ${gq.purpose})_` : '';
      lines.push(`- ${meta ? `**[${meta}]** ` : ''}${gq.question || ''}${purpose}`);
    }
    lines.push('');
  }

  if (Array.isArray(slide.commonMistakes) && slide.commonMistakes.length > 0) {
    lines.push('**Common Mistakes:**');
    for (const mistake of slide.commonMistakes) {
      lines.push(`- ${String(mistake ?? '')}`);
    }
    lines.push('');
  }

  if (slide.miniCheck && (slide.miniCheck.question || slide.miniCheck.answer || slide.miniCheck.hint)) {
    lines.push('**Mini-Check:**');
    if (slide.miniCheck.question) lines.push(`- **Question / Note:** ${slide.miniCheck.question}`);
    if (slide.miniCheck.answer) lines.push(`- **Answer:** ${slide.miniCheck.answer}`);
    if (slide.miniCheck.hint) lines.push(`- **Hint:** ${slide.miniCheck.hint}`);
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  return lines;
}

/**
 * Format a NormalizedSlideData deck into a deterministic read-only Markdown handoff
 * specification suitable for an independently installed `hugohe3/ppt-master` agent session.
 */
export function formatPptMasterHandoff(data: NormalizedSlideData): string {
  const slides = Array.isArray(data.slides) ? data.slides : [];
  const deckTitle = data.deckName?.trim() || slides[0]?.title?.trim() || 'Untitled Presentation';
  const { themeName, palette } = resolveDeckPalette(data);

  const lines: string[] = [
    `# PPT-Master Handoff Specification: ${deckTitle}`,
    '',
    '> Read-only deterministic Stage 4A handoff generated by `json2slides` for an independently installed `hugohe3/ppt-master` session.',
    '',
    '## Deck Overview & Design Contract',
    '',
    `- **Deck Title:** ${deckTitle}`,
    `- **Total Slides:** ${slides.length}`,
    '- **Canvas Aspect Ratio:** `16:9` widescreen (`13.333in × 7.5in` / `1920×1080` reference)',
    `- **Theme:** \`${themeName}\``,
    '',
    '### Color Palette',
    '',
    '| Role | Hex |',
    '| --- | --- |',
    `| Primary | \`${palette.primary}\` |`,
    `| Secondary | \`${palette.secondary}\` |`,
    `| Accent | \`${palette.accent}\` |`,
    `| Text | \`${palette.text}\` |`,
    `| Background | \`${palette.background}\` |`,
    '',
    '### Typography, WCAG & Safe-Zone Rules',
    '',
    '- **Fonts:** Vietnamese Unicode-safe sans-serif stack (`Segoe UI`, `Roboto`, `Noto Sans`, `Arial`).',
    '- **Type Scale:** Title `32–40pt` bold (`44pt` max on cover), Body/Bullets `20–24pt`, Callouts `14–16pt`, Captions `14–16pt`, Footer/Citations `10pt`.',
    '- **WCAG Accessibility:** Enforce minimum `WCAG AA (>= 4.5:1)` contrast for body text and `>= 3.0:1` for large titles/graphics; always populate image `altText`.',
    '- **Safe-Zone Margin:** Maintain a minimum `30px` (`~0.35in`) outer safe-zone margin on all four edges; never overlap bullets, callout cards, visuals, citations, or slide numbers.',
    '- **Native Math (OMML):** Where slides carry an OMML Native-Math Hint, use native Office Math (`<a14:m>`) equations instead of bitmap formulas.',
    '',
    ...buildKuCoverageMatrix(slides),
    ...buildPacingSummary(slides),
    '---',
    '',
    '# Slide-by-Slide Specification',
    '',
  ];

  for (const slide of slides) {
    lines.push(...formatSlideSection(slide));
  }

  return lines.join('\n').trimEnd() + '\n';
}

/**
 * Export a NormalizedSlideData deck to a deterministic `*-ppt-master-handoff.md` file.
 */
export async function exportPptMasterHandoff(
  data: NormalizedSlideData,
  outputPath?: string
): Promise<PptMasterExportResult> {
  const slides = Array.isArray(data.slides) ? data.slides : [];
  const deckTitle = data.deckName?.trim() || slides[0]?.title?.trim() || 'deck';
  const finalPath = resolve(
    outputPath || `${slugifyDeckName(deckTitle)}-ppt-master-handoff.md`
  );
  const markdown = formatPptMasterHandoff(data);

  await mkdir(dirname(finalPath), { recursive: true });
  await writeFile(finalPath, markdown, 'utf-8');

  return {
    path: finalPath,
    slides: slides.length,
    markdown,
  };
}

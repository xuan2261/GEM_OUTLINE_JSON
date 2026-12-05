/**
 * Deck Merger - Merge multiple Stage 4A batch JSON files into a single validated deck.
 */

import type { SlideData, NormalizedSlideData, SlideItem } from './schema-validator.js';
import { mergeStyle, normalizeDeck } from './normalizer.js';
import { canonicalStringify } from './visual/cache.js';

export interface MergeDecksOptions {
  /** Override deckName on the merged deck. */
  deckName?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Merge multiple Stage 4A batch decks (or partial decks) into a single deck
 * with sequential 1..N slideNumber values and updated totalSlides.
 */
export function mergeDecks(
  decks: SlideData[],
  options: MergeDecksOptions = {}
): NormalizedSlideData {
  if (!Array.isArray(decks) || decks.length === 0) {
    throw new Error('mergeDecks requires at least one input deck');
  }

  // First pass: validate inputs and detect whether batches have differing defaultStyle objects
  // Batches WITHOUT defaultStyle receive the distinct '__NONE__' signature so a later batch's
  // defaultStyle never leaks retroactively onto earlier unstyled batches.
  const defaultStyleSignatures = new Set<string>();
  for (let deckIdx = 0; deckIdx < decks.length; deckIdx++) {
    const deck = decks[deckIdx];
    if (!deck || !Array.isArray(deck.slides)) {
      throw new Error(`Input deck at index ${deckIdx} is missing a valid 'slides' array`);
    }
    if (isPlainObject(deck.defaultStyle)) {
      defaultStyleSignatures.add(canonicalStringify(deck.defaultStyle));
    } else {
      defaultStyleSignatures.add('__NONE__');
    }
  }
  const hasDifferingDefaultStyles = defaultStyleSignatures.size > 1;
  const hasUnstyledBatch = defaultStyleSignatures.has('__NONE__');

  const mergedSlides: SlideItem[] = [];
  let inferredDeckName: string | undefined;
  let colorPalette: Record<string, string> | undefined;
  let defaultStyle: Record<string, unknown> | undefined;
  let theme: string | undefined;
  let courseMetadata: Record<string, unknown> | undefined;

  for (let deckIdx = 0; deckIdx < decks.length; deckIdx++) {
    const deck = decks[deckIdx];

    if (!inferredDeckName && typeof deck.deckName === 'string' && deck.deckName.trim().length > 0) {
      inferredDeckName = deck.deckName.trim();
    }
    if (!colorPalette && isPlainObject(deck.colorPalette)) {
      colorPalette = { ...deck.colorPalette };
    }
    if (
      !(hasDifferingDefaultStyles && hasUnstyledBatch) &&
      !defaultStyle &&
      isPlainObject(deck.defaultStyle)
    ) {
      defaultStyle = JSON.parse(JSON.stringify(deck.defaultStyle)) as Record<string, unknown>;
    }
    if (!theme && typeof deck.theme === 'string' && deck.theme.trim().length > 0) {
      theme = deck.theme.trim();
    }
    if (!courseMetadata && deck.courseMetadata) {
      courseMetadata = JSON.parse(JSON.stringify(deck.courseMetadata)) as Record<string, unknown>;
    }

    const batchDefaultStyle = isPlainObject(deck.defaultStyle) ? deck.defaultStyle : undefined;

    for (const slide of deck.slides) {
      const cloned: SlideItem = JSON.parse(JSON.stringify(slide));
      if (hasDifferingDefaultStyles && batchDefaultStyle) {
        const mergedSlideStyle = mergeStyle(
          batchDefaultStyle,
          isPlainObject(cloned.style) ? cloned.style : undefined
        );
        if (mergedSlideStyle) {
          cloned.style = mergedSlideStyle;
        }
      }
      mergedSlides.push(cloned);
    }
  }

  // Re-number sequentially starting from 1
  const renumberedSlides = mergedSlides.map((slide, idx) => ({
    ...slide,
    slideNumber: idx + 1,
  }));

  const deckName =
    options.deckName && options.deckName.trim().length > 0
      ? options.deckName.trim()
      : inferredDeckName || 'Merged Presentation';

  const merged: SlideData = {
    deckName,
    totalSlides: renumberedSlides.length,
    ...(theme ? { theme } : {}),
    ...(colorPalette ? { colorPalette } : {}),
    ...(defaultStyle ? { defaultStyle } : {}),
    ...(courseMetadata ? { courseMetadata } : {}),
    slides: renumberedSlides,
  };

  return normalizeDeck(merged);
}

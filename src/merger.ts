/**
 * Deck Merger - Merge multiple Stage 4A batch JSON files into a single validated deck.
 */

import type { SlideData, NormalizedSlideData, SlideItem } from './schema-validator.js';
import { normalizeDeck } from './normalizer.js';

export interface MergeDecksOptions {
  /** Override deckName on the merged deck. */
  deckName?: string;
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

  const mergedSlides: SlideItem[] = [];
  let inferredDeckName: string | undefined;
  let colorPalette: Record<string, string> | undefined;
  let courseMetadata: Record<string, unknown> | undefined;

  for (let deckIdx = 0; deckIdx < decks.length; deckIdx++) {
    const deck = decks[deckIdx];
    if (!deck || !Array.isArray(deck.slides)) {
      throw new Error(`Input deck at index ${deckIdx} is missing a valid 'slides' array`);
    }

    if (!inferredDeckName && typeof deck.deckName === 'string' && deck.deckName.trim().length > 0) {
      inferredDeckName = deck.deckName.trim();
    }
    if (!colorPalette && deck.colorPalette) {
      colorPalette = { ...deck.colorPalette };
    }
    if (!courseMetadata && deck.courseMetadata) {
      courseMetadata = JSON.parse(JSON.stringify(deck.courseMetadata)) as Record<string, unknown>;
    }

    for (const slide of deck.slides) {
      const cloned: SlideItem = JSON.parse(JSON.stringify(slide));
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
    ...(colorPalette ? { colorPalette } : {}),
    ...(courseMetadata ? { courseMetadata } : {}),
    slides: renumberedSlides,
  };

  return normalizeDeck(merged);
}

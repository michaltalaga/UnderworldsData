/** A Rivals deck's playstyle, as printed on its box; also the name of its icon, public/assets/<playstyle>.svg. */
export type Playstyle = 'strike' | 'take-and-hold' | 'mastery' | 'flex';

export interface RivalDeckMeta {
  slug: string;
  code: string;
  name: string;
  faction: string;
  plot: string | null;
  cardCount: number;
  iconUrl: string | null;
  sourceUrl: string;
  /** Pairings feature: short tagline + 2-3 sentence strategy summary (English source). */
  strategyTagline?: string;
  strategy?: string;
  /** Hand-entered in deck.json (the scraper does not produce it, and a resync keeps it). */
  playstyle?: Playstyle;
}

export interface RivalCard {
  id: string;
  name: string;
  type: string;
  faction: string;
  text: string | null;
  value: string | null;
  previewImageUrl: string | null;
}

export interface RivalDeck extends RivalDeckMeta {
  cards: RivalCard[];
}

export interface RivalCardTranslation {
  name?: string;
  text?: string | null;
}

export interface RivalDeckTranslation {
  name?: string;
  plot?: string | null;
  strategyTagline?: string;
  strategy?: string;
  cards: RivalCardTranslation[];
}

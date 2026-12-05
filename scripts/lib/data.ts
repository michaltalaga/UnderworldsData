import { closeSync, existsSync, openSync, readFileSync, readSync, statSync, writeFileSync } from 'fs';
import { join } from 'path';

export const ROOT = join(import.meta.dirname, '..', '..');
export const WARBANDS_DIR = join(ROOT, 'warbands');
export const GA_DIR = join(WARBANDS_DIR, '_ga');
export const RIVALS_DIR = join(ROOT, 'rivals');
export const PAIRINGS_FILE = join(ROOT, 'warband-rivals-pairings.json');
export const PAIRINGS_PL_FILE = join(ROOT, 'warband-rivals-pairings.pl.json');

export const ALLIANCES = ['Chaos', 'Death', 'Destruction', 'Order'];
export const FACTION_ICONS = ['chaos', 'death', 'destruction', 'order', 'universal'];
export const GA_KEYS = ALLIANCES.flatMap((alliance) => [1, 2].map((variant) => `${alliance.toLowerCase()}-${variant}`));

export interface WarbandMeta {
  slug: string;
  name: string;
  fighters: number;
  opLegal: boolean;
  grandAlliance: string;
}

export interface RivalDeckMeta {
  slug: string;
  code: string;
  name: string;
  faction: string;
  plot: string | null;
  cardCount: number;
  iconUrl: string | null;
  sourceUrl: string;
}

export interface RivalDeck extends RivalDeckMeta {
  cards: { id: string; name: string; type: string; text: string | null; previewImageUrl: string | null }[];
  strategyTagline?: string;
  strategy?: string;
  /** strike, take-and-hold, mastery or flex: hand-entered, kept by rivals:sync. */
  playstyle?: 'strike' | 'take-and-hold' | 'mastery' | 'flex';
}

export interface Rating {
  warband: string;
  deck: string;
  stars: number;
  note?: string;
}

export interface PairingsFile {
  meta: {
    description: string;
    deckOrder: string[];
    ratingScale: { stars: number; label: string; description: string }[];
    method: string;
    [key: string]: unknown;
  };
  ratings: Rating[];
}

export interface PairingsPlFile {
  ratings: { warband: string; deck: string; note: string }[];
}

export function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export function readJsonIfExists<T>(path: string): T | null {
  return existsSync(path) ? readJson<T>(path) : null;
}

/** Writes pretty JSON with a trailing newline, like the hand-edited data files. */
export function writeJson(path: string, data: unknown): void {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

export function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

export const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** Whether the file exists and starts like a PNG. Reads only the first bytes, so it is cheap for many images. */
export function isPng(path: string): boolean {
  if (!isFile(path)) return false;
  const start = Buffer.alloc(PNG_MAGIC.length);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, start);
  } finally {
    closeSync(fd);
  }
  return start.equals(PNG_MAGIC);
}

export function loadWarbands(): WarbandMeta[] {
  return readJson<WarbandMeta[]>(join(WARBANDS_DIR, 'index.json'));
}

export function loadDeckIndex(): RivalDeckMeta[] {
  const path = join(RIVALS_DIR, 'index.json');
  return existsSync(path) ? readJson<RivalDeckMeta[]>(path) : [];
}

/** Universal Rivals decks: the columns of the pairings matrix. */
export function loadPairableDecks(): RivalDeckMeta[] {
  return loadDeckIndex().filter((deck) => deck.faction === 'Universal');
}

export const warbandFile = (slug: string, file: string) => join(WARBANDS_DIR, slug, file);
export const deckFile = (slug: string, file: string) => join(RIVALS_DIR, slug, file);

/** The picture of a Rivals deck card, named by card id (NP1, NP2...). */
export function rivalCardFile(slug: string, cardId: string): string {
  // Ids come from the website, so never let one point outside the deck's folder.
  if (!/^[A-Za-z0-9-]+$/.test(cardId)) throw new Error(`Unexpected card id "${cardId}" in ${slug}`);
  return deckFile(slug, `cards/${cardId}.png`);
}

/**
 * Where a warband's pairings playstyle lives: in its warscroll.json / warscroll.pl.json for
 * OP-legal warbands, and in playstyle.json / playstyle.pl.json for vaulted ones, which have
 * no warscroll of their own (they play with their Grand Alliance's warscrolls).
 */
export function playstyleFile(wb: WarbandMeta, language: 'en' | 'pl'): string {
  const base = wb.opLegal ? 'warscroll' : 'playstyle';
  return warbandFile(wb.slug, language === 'en' ? `${base}.json` : `${base}.pl.json`);
}

export function readPlaystyle(wb: WarbandMeta, language: 'en' | 'pl'): string | undefined {
  return readJsonIfExists<{ playstyle?: string }>(playstyleFile(wb, language))?.playstyle || undefined;
}

/** Sets the playstyle, keeping the rest of the file (a vaulted warband's file is created if needed). */
export function writePlaystyle(wb: WarbandMeta, language: 'en' | 'pl', playstyle: string): void {
  const path = playstyleFile(wb, language);
  writeJson(path, { ...(readJsonIfExists<object>(path) ?? { warband: wb.slug }), playstyle });
}

/** Grand Alliance warscroll files (variants 1 and 2) that a vaulted warband plays with. */
export function gaWarscrollFiles(wb: WarbandMeta): string[] {
  return [1, 2].map((variant) => join(GA_DIR, `${wb.grandAlliance.toLowerCase()}-${variant}.json`));
}

export function fighterCardFiles(wb: WarbandMeta): string[] {
  return Array.from({ length: wb.fighters }, (_, i) => i + 1).flatMap((n) => [
    warbandFile(wb.slug, `fighters/${n}.png`),
    warbandFile(wb.slug, `fighters/${n}-inspired.png`),
  ]);
}

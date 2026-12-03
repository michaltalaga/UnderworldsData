import { mkdirSync, renameSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { PNG_MAGIC, deckFile, isPng, loadDeckIndex, readJsonIfExists, rivalCardFile, type RivalDeck, type RivalDeckMeta } from './lib/data';
import { Limiter } from './lib/limit';

/**
 * Downloads the picture of every Rivals deck card into rivals/<deck>/cards/<card id>.png.
 *
 * The list of cards and their picture links come from each deck.json, so run rivals:sync
 * first. Cards that already have a picture are skipped.
 */

const CONCURRENCY = 4;

async function downloadCard(url: string, dest: string): Promise<void> {
  // Missing images can answer with a redirect, not a 404, so never follow it.
  const res = await fetch(url, { redirect: 'manual' });
  if (res.status !== 200) throw new Error(`HTTP ${res.status} for ${url}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.subarray(0, 4).equals(PNG_MAGIC)) throw new Error(`Not a PNG: ${url}`);
  // Saved under another name first, so a stopped run never leaves half a picture behind.
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(`${dest}.part`, buffer);
  renameSync(`${dest}.part`, dest);
}

/** Downloads a deck's missing cards and returns the number of problems. */
async function downloadDeck(meta: RivalDeckMeta, limiter: Limiter): Promise<number> {
  const deck = readJsonIfExists<RivalDeck>(deckFile(meta.slug, 'deck.json'));
  if (!deck) {
    console.log(`  ${meta.name}: FAILED: no deck.json, run npm run rivals:sync first`);
    return 1;
  }

  const pending = deck.cards.filter((card) => !isPng(rivalCardFile(meta.slug, card.id)));
  let downloaded = 0;
  const errors: string[] = [];
  await Promise.all(
    pending.map((card) =>
      limiter.run(async () => {
        try {
          if (!card.previewImageUrl) throw new Error('no picture link in deck.json');
          await downloadCard(card.previewImageUrl, rivalCardFile(meta.slug, card.id));
          downloaded++;
        } catch (error) {
          errors.push(`${card.id} ${card.name}: ${error instanceof Error ? error.message : error}`);
        }
      }),
    ),
  );

  if (deck.cards.length < meta.cardCount) {
    errors.push(`deck.json has ${deck.cards.length} of ${meta.cardCount} cards, run npm run rivals:sync again`);
  }
  console.log(`  ${meta.name}: downloaded ${downloaded} | skipped ${deck.cards.length - pending.length} | failed ${errors.length}`);
  errors.forEach((error) => console.log(`    - ${error}`));
  return errors.length;
}

async function main() {
  const decks = loadDeckIndex();
  if (decks.length === 0) throw new Error('No rival decks in rivals/index.json, run npm run rivals:sync first');

  console.log(`\n  Rival Deck Cards\n  ================\n`);
  const limiter = new Limiter(CONCURRENCY);
  let failed = 0;
  for (const deck of decks) failed += await downloadDeck(deck, limiter);

  console.log(`\n  Done. Decks: ${decks.length} | Failed: ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`\n  ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});

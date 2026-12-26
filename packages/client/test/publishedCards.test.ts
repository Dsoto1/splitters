import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { isMenuMode, isUnlistedMap } from '@tiletrigger/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ArcadeMap } from '../src/frontend/frontEnd.ts';
import type { PublishedEntry } from '../src/publishedMaps.ts';
import { pageDom } from './pageDom.ts';

/**
 * A version the owner publishes in an official map's place takes that map's card over, whatever tier the built-in map is
 * marked with: with a second card for the same place, Match Setup shows both and Story takes whichever comes first.
 * What is tested is main.ts `applyPublished` as it stands there: main.ts starts the page, so no test can import it.
 */

pageDom();
let menu: typeof import('../src/frontend/frontEnd.ts');
let applyPublished: (maps: ArcadeMap[], published: ReadonlyMap<string, PublishedEntry>) => void;
beforeAll(async () => {
  menu = await import('../src/frontend/frontEnd.ts');
  const { suggestedBots } = await import('../src/frontend/quickPlay.ts');
  const own = /^function applyPublished\([\s\S]*?^}$/m.exec(readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'))?.[0];
  if (!own) throw new Error('applyPublished is not in main.ts any more: import it from where it is now');
  // What it uses of main.ts's own is as small as it can be here; the rest is the real thing.
  const uses = {
    ownEntry: menu.ownEntry,
    isMenuMode,
    isUnlistedMap,
    suggestedBots,
    addToSuite: () => undefined,
    builtInEntry: (key: string, e: { metadata: ArcadeMap['metadata'] }, rest: object) => ({ key, metadata: e.metadata, ...rest }),
    blurbOf: (description: string) => description.split('. ')[0] ?? '',
    byName: (a: ArcadeMap, b: ArcadeMap) => a.metadata.name.localeCompare(b.metadata.name),
    isOfflineMap: (key: string) => key === 'canyon' || key === 'sandgate',
  };
  applyPublished = (new Function(...Object.keys(uses), `${stripTypeScriptTypes(own)}\nreturn applyPublished;`) as (...a: unknown[]) => typeof applyPublished)(...Object.values(uses));
}, 60000);

const card = (key: string, group?: string): ArcadeMap =>
  ({ key, group, metadata: { id: key, name: `Old ${key}`, description: 'Old.', author: 'Tile Trigger', recommendedPlayers: { min: 2, max: 12 } }, blurb: 'Old.', modes: ['core.tdm'], bots: 7 }) as unknown as ArcadeMap;
const published = (...ids: string[]): Map<string, PublishedEntry> =>
  new Map(ids.map((id) => [id, { id, name: `New ${id}`, description: 'New. And more.', author: 'Tile Trigger', recommendedPlayers: { min: 4, max: 12 }, modes: ['core.tdm', 'core.ctf'], at: 1, hash: `h_${id}`, added: false }]));
const cards = (maps: ArcadeMap[], key: string) => maps.filter((m) => m.key === key).map((m) => `${m.metadata.name}${m.group ? ` (${m.group})` : ''}`);

describe.each(['jungle_steps', 'vinefall_sanctum', 'step_temple'])('a version published in the place of %s', (id) => {
  it('takes its card over, marked Experimental in the build too: one card, the new details, the heading it had', () => {
    for (const group of [undefined, menu.EXPERIMENTAL_GROUP]) {
      const [before, maps] = [card(id, group), [card('canyon'), card('crossroads')]];
      maps.push(before);
      applyPublished(maps, published(id));
      expect(cards(maps, id)).toEqual([`New ${id}${group ? ` (${group})` : ''}`]);
      // The very card that was there, which loads the version in use; Story and Match Setup find it by its place.
      expect(menu.ownEntry(maps, id)).toBe(before);
      expect(before).toMatchObject({ blurb: 'New', modes: ['core.tdm', 'core.ctf'], metadata: { recommendedPlayers: { min: 4, max: 12 } } });
      expect(maps).toHaveLength(3);
    }
  });

  it("leaves a map of the player's own and a community one that carry the same ID as they are", () => {
    const others = [card(id, 'Your'), card(id, menu.PICK_GROUP)];
    const maps = [card('canyon'), ...others, card(id, menu.EXPERIMENTAL_GROUP)];
    applyPublished(maps, published(id));
    expect(cards(maps, id).sort()).toEqual([`New ${id} (Experimental)`, `Old ${id} (Community Pick)`, `Old ${id} (Your)`]);
  });
});

it('a published map with an ID of its own still joins the list, once', () => {
  const maps = [card('canyon'), card('crossroads'), card('the_spillway', menu.EXPERIMENTAL_GROUP)];
  applyPublished(maps, published('brand_new'));
  expect(maps.map((m) => m.key)).toEqual(['canyon', 'brand_new', 'crossroads', 'the_spillway']);
});

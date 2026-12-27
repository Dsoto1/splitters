// The first trilogy's three places (docs/CAMPAIGN.md; content/campaign.json, The Jade Empire), one by one: where each
// stands, what its win gives, what it opens, and that a version of the owner's published there changes none of it.
// Nothing here reads what is on the maps: the owner replaces them (ownerSlots.ts).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  builtInRecord,
  choosePublished,
  emptyProgress,
  intoSlot,
  loadMap,
  mapContentHash,
  mapLock,
  playableModes,
  progressShape,
  publishedRelease,
  readCampaign,
  recordWin,
  sectorStatus,
  settleProgress,
  slotAsks,
  slotRelease,
  stageSides,
  stageStates,
  storySetupRows,
  type CampaignProgress,
} from '../src/index.ts';

const file = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const DATA = readCampaign(JSON.parse(file('content/campaign.json')));
const OWNER = 'jade_empire';
const SECTOR = DATA.sectors.find((s) => s.id === OWNER)!;
const REWARDS = ['core.aztecjaguar', 'core.sunpriest', 'core.basaltguardian'];

/** Each place: its map ID, its mode, the players a side and the character its win unlocks. */
const SLOTS = [
  { map: 'jungle_steps', mode: 'core.tdm', sides: [6, 6], unlock: 'core.chimp_aztec' },
  { map: 'vinefall_sanctum', mode: 'core.tdm', sides: [10, 12], unlock: 'core.snakeshaman' },
  { map: 'step_temple', mode: 'core.tdm', sides: [14, 14], unlock: 'core.eagleclan' },
] as const;
const IDS = SLOTS.map((s) => s.map);
const key = (map: string) => `${OWNER}/${map}`;
/** The first `n` won, one after the other. */
const won = (n: number): CampaignProgress => IDS.slice(0, n).reduce((p, m) => recordWin(p, DATA, OWNER, m).progress, emptyProgress());
/** What the hub and a page work out for a map: `state` in Story's list, `row` in Match Setup, whether it can be hosted. */
const seen = (p: CampaignProgress, map: string) => ({
  state: stageStates(SECTOR, p).find((s) => s.map === map)!.state,
  row: storySetupRows(DATA, p).find((r) => r.sector.id === OWNER)!.maps.find((m) => m.map === map)!.state,
  lock: mapLock(DATA, p, map),
});

it('the sector has these three, in this order, and nothing more', () => {
  expect(SECTOR.maps.map((m) => m.map)).toEqual(IDS);
  expect(SECTOR.rewards).toEqual(REWARDS);
});

describe.each(SLOTS.map((s, i) => ({ ...s, i, nth: i + 1 })))('$map, mission $nth', ({ map, mode, sides, unlock, i }) => {
  it('its mode, its sides and its unlock', () => {
    const stage = SECTOR.maps[i]!;
    expect([stage.mode, stageSides(stage, SECTOR.expedition.crew), stage.unlock]).toEqual([mode, sides, unlock]);
  });

  it('stays shut until the one before it is won, in Story and for hosting', () => {
    for (let n = 0; n <= SLOTS.length; n++) {
      const at = seen(won(n), map);
      expect(at.state, `after ${n} wins`).toBe(n > i ? 'done' : n === i ? 'next' : 'locked');
      expect(at.row, `after ${n} wins`).toBe(n > i ? 'won' : i === 0 ? 'open' : n === i ? 'next' : 'locked');
      if (i === 0 || n > i) expect(at.lock, `after ${n} wins`).toBeNull();
      else expect(at.lock, `after ${n} wins`).toMatchObject({ previous: IDS[i - 1], previousWon: n === i });
    }
    // A win reported while it is shut (an old page, a copied link) counts for nothing.
    if (i > 0) expect(recordWin(won(i - 1), DATA, OWNER, map)).toEqual({ progress: won(i - 1), events: { completed: [], unlocked: [], repaired: [], discovered: [] } });
  });

  it('its win unlocks its character and opens the next; the last one repairs the sector', () => {
    const { progress, events } = recordWin(won(i), DATA, OWNER, map);
    const last = i === SLOTS.length - 1;
    expect(events).toEqual({ completed: [key(map)], unlocked: [unlock, ...(last ? REWARDS : [])], repaired: last ? [OWNER] : [], discovered: [] });
    expect(sectorStatus(SECTOR, progress)).toBe(last ? 'repaired' : 'in-progress');
    if (!last) expect(seen(progress, IDS[i + 1]!)).toMatchObject({ state: 'next', row: 'next' });
    // Played again, it changes nothing.
    expect(recordWin(progress, DATA, OWNER, map).events).toEqual({ completed: [], unlocked: [], repaired: [], discovered: [] });
  });

  it('the win is there after a reload, and out of a save from an older version, which had the wins alone', () => {
    const p = won(i + 1);
    expect(progressShape(JSON.parse(JSON.stringify(p)))).toEqual(p);
    const older = progressShape({ maps: IDS.slice(0, i + 1).map(key) })!;
    expect(settleProgress(older, DATA).progress).toEqual(p);
  });

  it("a version of the owner's published in its place, on either tier: the same mission, the same wins; and back again", () => {
    const loaded = loadMap(file(`maps/${map}.json`), undefined, { forEditing: true });
    if (!loaded.ok) throw new Error(`${map} does not open`);
    const official = loaded.map;
    const story = (m: typeof official) => slotAsks(m, { campaign: DATA });
    expect(story(official)).toEqual([{ by: `Story (${SECTOR.name})`, mode, sides }]);
    const builtIn = builtInRecord(official);
    for (const tier of ['experimental', undefined] as const) {
      const own = structuredClone(official);
      own.metadata = { ...own.metadata, id: 'map_q7wz2k9xh4', name: 'New Version', tier };
      const out = intoSlot(own, { id: map, release: slotRelease(builtIn, undefined) });
      const published = { hash: mapContentHash(out), at: Date.now(), release: publishedRelease(out)! };
      expect(choosePublished(builtIn, published).use, String(tier)).toBe('published');
      expect(story(out), String(tier)).toEqual(story(official));
      expect(playableModes(out)).toContain(mode);
      // What Story keeps goes by the place's ID, which the new version has: its win is that mission's, and a win of before stands.
      expect(recordWin(won(i), DATA, OWNER, out.metadata.id).progress).toEqual(won(i + 1));
      expect(seen(won(i + 1), out.metadata.id)).toMatchObject({ state: 'done', lock: null });
    }
    // Taken back, the built-in map plays; nothing in a save names a version.
    expect(JSON.stringify(won(i + 1))).not.toMatch(/map_q7wz2k9xh4|revision|m_/);
  });
});

import { emptyProgress, recordWin, type MapDocument } from '@tiletrigger/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArcadeMap } from '../src/frontend/frontEnd.ts';
import { pageDom } from './pageDom.ts';

/**
 * The first trilogy's three places on the page, one by one: the match a mission starts, what refuses to host it and the
 * words, and the button the card's Back to Story lands on. (The rules behind them: shared test/storySlots.test.ts; the
 * wins kept over a reload and on the account: storyOffline.test.ts; the page itself: the browser's `story` flow.)
 */

pageDom();
const kept = new Map<string, string>();
const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
let menu: typeof import('../src/frontend/frontEnd.ts');
let story: typeof import('../src/campaign/storyProgress.ts');
let match: typeof import('../src/campaign/storyMatch.ts');
let screen: typeof import('../src/frontend/storyScreen.ts');
beforeAll(async () => {
  menu = await import('../src/frontend/frontEnd.ts');
  story = await import('../src/campaign/storyProgress.ts');
  match = await import('../src/campaign/storyMatch.ts');
  screen = await import('../src/frontend/storyScreen.ts');
}, 60000);
beforeEach(() => {
  kept.clear();
  Object.assign(globalThis, { localStorage: storage });
});

const OWNER = 'jade_empire';
const NAMES = { jungle_steps: 'First', vinefall_sanctum: 'Second', step_temple: 'Third' } as const;
const SLOTS = [
  { map: 'jungle_steps', teams: [6, 6], before: null, on: 'story-launch-vinefall_sanctum' },
  { map: 'vinefall_sanctum', teams: [10, 12], before: 'jungle_steps', on: 'story-launch-step_temple' },
  { map: 'step_temple', teams: [14, 14], before: 'vinefall_sanctum', on: `story-mission-${OWNER}-1` },
] as const;
type Slot = keyof typeof NAMES;
const IDS = SLOTS.map((s) => s.map);
const name = (k: string) => NAMES[k as Slot] ?? k;
const entry = (key: string, group?: string) => ({ key, group, metadata: { id: key, name: name(key) }, modes: ['core.tdm'] }) as unknown as ArcadeMap;
/** Match Setup's own refusal for a map of the list. */
const refusal = (m: ArcadeMap): string | null =>
  (Object.assign(Object.create(menu.FrontEnd.prototype) as object, { maps: [m], mapName: name }) as unknown as { hostLock(m: ArcadeMap): string | null }).hostLock(m);
const sector = () => story.CAMPAIGN.sectors.find((s) => s.id === OWNER)!;

describe.each(SLOTS.map((s, i) => ({ ...s, i })))('$map', ({ map, teams, before, on, i }) => {
  it('its mission starts a Team Deathmatch with its own sides, whatever the map recommends or plays first', () => {
    const doc = { metadata: { recommendedPlayers: { min: 2, max: 8 } }, entities: [], teamSetup: { sizes: [3, 3] } } as unknown as MapDocument;
    const s = match.storyStageSetup(sector().maps[i]!, sector().expedition.crew, doc, map, ['core.koth', 'core.ctf', 'core.tdm'], 64);
    expect([s.mode, s.teams, s.bots, s.playerTeam]).toEqual(['core.tdm', teams, teams[0] + teams[1] - 1, 0]);
  });

  it('hosting it is refused with the reason until it is won, marked Experimental or not', () => {
    const both = () => {
      const [core, experimental] = [refusal(entry(map)), refusal(entry(map, menu.EXPERIMENTAL_GROUP))];
      expect(experimental).toBe(core);
      return core;
    };
    const wait = before && `Win ${name(before)} in Story to unlock ${name(map)} (${sector().name}).`;
    const turn = before && `Win ${name(map)} in Story to unlock it (${sector().name}).`;
    for (let n = 0; n <= SLOTS.length; n++) {
      expect(both(), `after ${n} wins`).toBe(!before || n > i ? null : n === i ? turn : wait);
      if (n < SLOTS.length) expect(story.recordStoryWin(OWNER, IDS[n]!).completed).toEqual([`${OWNER}/${IDS[n]}`]);
    }
  });

  it("won, the card's Back to Story lands on the next mission, after the last on its row’s first card", () => {
    const p = IDS.slice(0, i + 1).reduce((q, m) => recordWin(q, story.CAMPAIGN, OWNER, m).progress, emptyProgress());
    expect(screen.missionFocus(story.CAMPAIGN, p, OWNER)).toBe(on);
  });
});

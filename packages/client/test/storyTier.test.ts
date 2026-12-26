import { storySetupRows } from '@tiletrigger/shared';
import { beforeAll, expect, it } from 'vitest';
import type { ArcadeMap, FrontEnd } from '../src/frontend/frontEnd.ts';
import { El, pageDom } from './pageDom.ts';

/**
 * Story's maps in Match Setup, whatever tier they are marked with (STORY-TIER): a new map from MapMaker is Experimental until somebody says otherwise, and
 * such a map lost its card in its sector's row and could be hosted before it was won.
 */

pageDom();
let menu: typeof import('../src/frontend/frontEnd.ts');
let story: typeof import('../src/campaign/storyProgress.ts');
let rows: typeof import('../src/frontend/setupSectors.ts');
beforeAll(async () => {
  menu = await import('../src/frontend/frontEnd.ts');
  story = await import('../src/campaign/storyProgress.ts');
  rows = await import('../src/frontend/setupSectors.ts');
}, 60000);

const map = (key: string, group?: string) => ({ key, group, metadata: { id: key, name: key }, modes: ['core.tdm'] }) as unknown as ArcadeMap;
const lockOf = (m: ArcadeMap): string | null =>
  (Object.assign(Object.create(menu.FrontEnd.prototype) as object, { maps: [m], mapName: (k: string) => k }) as unknown as { hostLock(m: ArcadeMap): string | null } & Pick<FrontEnd, never>).hostLock(m);

it("a sector's second map is locked until the first is won, marked Experimental too; a map of the player's own or a community one never is", () => {
  const second = story.CAMPAIGN.sectors[0]!.maps[1]!.map;
  expect(lockOf(map(second))).toMatch(/in Story to unlock/);
  expect(lockOf(map(second, menu.EXPERIMENTAL_GROUP))).toBe(lockOf(map(second)));
  expect(lockOf(map(second, menu.PICK_GROUP))).toBeNull();
  expect(lockOf(map(story.CAMPAIGN.sectors[0]!.maps[0]!.map, menu.EXPERIMENTAL_GROUP))).toBeNull();
});

it("every sector's row has all of its maps, one of them marked Experimental", () => {
  const all = storySetupRows(story.CAMPAIGN, story.myStoryProgress(), true).flatMap((r) => r.maps.map((m) => m.map));
  const listed = all.map((key, i) => map(key, i === 2 ? menu.EXPERIMENTAL_GROUP : undefined));
  const box = new El('div');
  const shown: string[] = [];
  rows.drawStoryRows(box as unknown as HTMLElement, {
    card: (key) => {
      const m = menu.ownEntry(listed, key);
      if (m) shown.push(m.key);
      return m ? (new El('div') as unknown as HTMLElement) : null;
    },
    pickConvergence: () => undefined,
    name: (key) => key,
  });
  expect(shown).toEqual(all);
  expect(menu.ownEntry([map(all[0]!, menu.PICK_GROUP)], all[0]!)).toBeUndefined();
});

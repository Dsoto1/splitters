import { emptyProgress, recordWin, type CampaignProgress } from '@tiletrigger/shared';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { body, El, page, pageDom } from './pageDom.ts';

/**
 * Where one is on Story's page (frontEnd.ts `openStory`, design/atlas.ts): back from a match on what comes next, and when the account's progress comes
 * in a moment later, the page drawn again with what one had chosen and in focus as it was.
 */
let mine: CampaignProgress;
/** The account's answer: resolved by the test. */
let answer: () => void;
vi.mock('../src/campaign/storyProgress.ts', async (own) => ({
  ...(await own<typeof import('../src/campaign/storyProgress.ts')>()),
  myStoryProgress: () => mine,
  syncStoryProgress: () => new Promise<void>((done) => (answer = done)),
}));

type Menu = { maps: object[]; openStory(owner?: string | null): void; go(screen: 'home' | 'story'): void; storyKept: import('../src/frontend/design/atlas.ts').AtlasKept; collection: { key(e: KeyboardEvent): boolean } | null };
let campaign: typeof import('../src/campaign/storyProgress.ts').CAMPAIGN;
let menu: () => Menu;
let front: Menu;
const won = (owner: string, n: number, from = emptyProgress()): CampaignProgress => {
  const maps = campaign.sectors.find((s) => s.id === owner)!.maps.slice(0, n);
  return maps.reduce((p, m) => recordWin(p, campaign, owner, m.map).progress, from);
};
const settled = () => new Promise((r) => setTimeout(r));
const inFocus = () => (page.activeElement as El | null)?.id;

beforeAll(async () => {
  pageDom();
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  Object.assign(page, { getElementById: (id: string) => body.querySelector(`#${id}`) });
  const { FrontEnd } = await import('../src/frontend/frontEnd.ts');
  const { atlasKept } = await import('../src/frontend/storyScreen.ts');
  campaign = (await import('../src/campaign/storyProgress.ts')).CAMPAIGN;
  const none = () => undefined;
  menu = () => {
    const f = Object.assign(Object.create(FrontEnd.prototype, { displayName: { value: 'Player' } }) as Menu & { build(s: string): unknown }, {
      root: { hidden: false },
      body,
      footer: { dataset: {} },
      footerHints: new El('div'),
      live: { scene: { setLook: none, setShot: none, cover: none, setLoadBar: none }, portraits: { get: () => Promise.resolve('') } },
      starting: { leave: none },
      screenGone: new AbortController(),
      followSkill: none,
      maps: campaign.sectors.flatMap((s) => s.maps).map((m) => ({ key: m.map, metadata: { id: m.map, name: m.map, recommendedPlayers: { min: 2, max: 16 } }, modes: ['core.tdm'] })),
      storyKept: atlasKept(),
      look: 'ash',
    });
    const build = f.build;
    f.build = function (s) {
      return s === 'home' ? new El('div') : build.call(this, s);
    };
    return f;
  };
}, 60000);
beforeEach(() => {
  body.replaceChildren();
  page.activeElement = null;
  mine = emptyProgress();
  front = menu();
});

describe('Story’s page after a match', () => {
  it('the button of what comes next is in focus: the next mission’s after a win, the same one’s after a loss, LIST VIEW with all of them won', async () => {
    const [sector] = campaign.sectors;
    for (let n = 0; n <= sector!.maps.length; n++) {
      mine = won(sector!.id, n);
      front.go('home');
      // (One had looked at another sector's list before the match.)
      Object.assign(front.storyKept, { place: campaign.sectors[1]!.id, mission: 1, list: true });
      front.openStory(sector!.id);
      await settled();
      expect(body.querySelector(`#story-detail-${sector!.id}`), `${n} won`).toBeTruthy();
      expect(inFocus(), `${n} won`).toBe(n < sector!.maps.length ? `story-launch-${sector!.maps[n]!.map}` : 'story-back');
      expect(page.activeElement!.isConnected).toBe(true);
    }
  });

  it('the account’s progress comes in: drawn again on the same mission with the same bots, what is in focus still in focus', async () => {
    const [sector] = campaign.sectors;
    mine = won(sector!.id, 1);
    front.openStory(sector!.id);
    await settled();
    front.collection!.key({ key: 'ArrowUp', target: page.activeElement, preventDefault: () => undefined } as unknown as KeyboardEvent);
    body.querySelector('#story-skill-hard')!.click();
    // (The panel is drawn again with the bots picked.)
    const hard = body.querySelector('#story-skill-hard')!;
    hard.focus();
    mine = won(sector!.id, 2);
    answer();
    await settled();
    const after = body.querySelector('#story-skill-hard')!;
    expect([after === hard, page.activeElement === after]).toEqual([false, true]);
    expect(after.getAttribute('aria-pressed')).toBe('true');
    // The first mission was looked at, and is still; the third is open now.
    expect(body.querySelector(`#story-launch-${sector!.maps[0]!.map}`)).toBeTruthy();
    expect(body.querySelector('#story-mission-3')!.getAttribute('aria-disabled')).toBeNull();
  });

  it('what was in focus is gone with the account’s progress (the last mission won elsewhere): the way on is, not nothing', async () => {
    const [sector] = campaign.sectors;
    const last = sector!.maps.length;
    mine = won(sector!.id, last - 1);
    front.openStory(sector!.id);
    await settled();
    expect(inFocus()).toBe(`story-launch-${sector!.maps[last - 1]!.map}`);
    mine = won(sector!.id, last);
    answer();
    await settled();
    expect(page.activeElement!.isConnected).toBe(true);
    expect(['story-back', `story-launch-${sector!.maps[last - 1]!.map}`]).toContain(inFocus());
  });

  it('a mission’s map is ours, whatever a player’s own or a community map with the same key is called; marked Experimental it is still ours', async () => {
    const [sector] = campaign.sectors;
    const key = sector!.maps[0]!.map;
    const like = (group: string, name: string) => ({ ...front.maps.find((m) => (m as { key: string }).key === key), group, metadata: { id: key, name, recommendedPlayers: { min: 2, max: 16 } } });
    front.maps = [like('My maps', 'Mine'), like('Community', 'Theirs'), ...front.maps];
    front.openStory(sector!.id);
    await settled();
    expect(body.querySelector('.t-name')!.textContent).toBe(key);
    front.maps = [like('My maps', 'Mine'), like('Experimental', 'Ours'), ...front.maps.filter((m) => (m as { key: string }).key !== key)];
    front.openStory(sector!.id);
    await settled();
    expect(body.querySelector('.t-name')!.textContent).toBe('Ours');
  });

  it('nothing new from the account, or Story left meanwhile: the page isn’t drawn again', async () => {
    const [sector] = campaign.sectors;
    front.openStory(sector!.id);
    await settled();
    const page1 = body.firstChild;
    answer();
    await settled();
    expect(body.firstChild === page1).toBe(true);
    front.openStory(sector!.id);
    mine = won(sector!.id, 1);
    front.go('home');
    const home = body.firstChild;
    answer();
    await settled();
    expect(body.firstChild === home).toBe(true);
  });
});

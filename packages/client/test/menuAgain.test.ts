import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrontEnd } from '../src/frontend/frontEnd.ts';
import { couchLineup, couchSeats, couchSide, setCouchLineup, setCouchSeats, setCouchSide } from '../src/couchSeats.ts';
import { body, El, page, pageDom } from './pageDom.ts';

/**
 * A page of the menu whose file does not come (menuAgain.ts, docs/LOADING.md "When a page of the menu doesn't load"): one sentence, one button, one way back
 * for all of them. A press asks for the file again; only where that fails while the site answers is the game loaded anew, and the menu is where it was.
 */
pageDom();
const kept = new Map<string, string>();
const site = { up: true, asked: 0 };
const reload = vi.fn();
const at = { href: 'https://play.example/?test=1&join=ABC123&party=p1&name=Ann', pathname: '/' };
vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
vi.stubGlobal('location', Object.assign(at, { search: '?test=1', reload }));
vi.stubGlobal('history', { state: null, replaceState: (_: unknown, __: string, to: URL | string) => (at.href = String(to)) });
vi.stubGlobal('fetch', () => (site.asked++, site.up ? Promise.resolve(new Response('')) : Promise.reject(new TypeError('Failed to fetch'))));

/** The files that are missing now: every one of them the front end fetches when its page is opened. */
const missing = new Set<string>();
const file = (name: string, it: () => object) => async () => {
  if (missing.has(name)) throw new TypeError(`Failed to fetch dynamically imported module: ${name}`);
  return it();
};
const made = (what: string) => () => ({ root: Object.assign(new El('div'), { textContent: what }), leave: () => undefined, key: () => false, pad: () => false, scroll: () => false, step: () => undefined });
vi.doMock('../src/frontend/design/collection.ts', file('characters', () => ({ collection: made('Every character') })));
vi.doMock('../src/frontend/design/armoryPage.ts', file('armory', () => ({ armoryPage: made('Every weapon') })));
vi.doMock('../src/frontend/storyScreen.ts', file('story', () => ({ atlas: made('Every sector'), missionFocus: () => null, storyPicture: () => null, startHour: () => 12 })));
vi.doMock('../src/frontend/design/modeBrowser.ts', file('modes', () => ({ modeBrowser: ({ host }: { host: El }) => host.append(Object.assign(new El('div'), { textContent: 'Every mode' })), warmModes: () => undefined })));
// (The account's own progress would draw Story anew once more: not here.)
vi.doMock('../src/campaign/storyProgress.ts', async (actual) => ({ ...(await actual<object>()), syncStoryProgress: () => new Promise(() => undefined) }));
// (The weapon table, which Profile, Characters and the Armory wait for.)
vi.doMock('../src/weaponTableLoader.ts', async (actual) => {
  const real = await actual<typeof import('../src/weaponTableLoader.ts')>();
  return { ...real, weaponTableNow: () => (missing.has('weapons') ? undefined : real.weaponTableNow()), loadWeaponTable: async () => (missing.has('weapons') ? Promise.reject(new TypeError('Failed to fetch')) : real.loadWeaponTable()) };
});
vi.doMock('../src/frontend/controlsPage.ts', file('keys', () => ({ controlsPage: () => Object.assign(new El('div'), { textContent: 'Every key' }) })));

const none = () => undefined;
const settled = async () => {
  for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 0));
};
interface Front {
  screen: string;
  charFrom: string;
  hostOnline: boolean;
  watching: boolean;
  mapQuery: string;
  setupTab: string;
  optionsTab: string;
  armoryShow: string | null;
  armoryKept: { query: string; favsOnly: boolean; shown: string };
  storyKept: { place: string | null; mission: string | null; list: boolean; skill: string | null };
  saveSetup: () => void;
  go(screen: string): void;
  changeMode(): void;
  show(status?: string): void;
}
let FrontEndClass: typeof FrontEnd;
let mod: typeof import('../src/frontend/menuAgain.ts');
/** The front end with what going from page to page touches; Match Setup is its frame and Options its list of keys. */
function menu(): Front {
  const root = Object.assign(new El('div'), { hidden: false });
  const setup = new El('div');
  const front = Object.assign(Object.create(FrontEndClass.prototype), {
    root,
    body: new El('div'),
    status: new El('p'),
    footer: { dataset: {} },
    footerHints: new El('div'),
    live: { scene: { setLook: none, setShot: none, cover: none, setLoadBar: none, resetSpin: none }, portraits: { get: () => Promise.resolve('') } },
    maps: [{ key: 'sandgate', metadata: { name: 'Sandgate' }, modes: ['core.tdm'] }],
    starting: { leave: none },
    screenGone: new AbortController(),
    followSkill: none,
    hints: () => [],
    head: () => new El('div'),
    player: () => ({ name: 'Ann', level: 1, picture: Promise.resolve(''), open: none }),
    charKept: { query: '', favsOnly: false },
    armoryKept: { query: '', favsOnly: false, shown: '' },
    storyKept: { place: null, mission: null, list: false, skill: null },
    saveSetup: vi.fn(),
    menuSetup: { map: 'sandgate', mode: 'core.tdm' },
    setupView: { root: setup, list: { cards: new El('div') } },
    pause: null,
    home: () => new El('div'),
    arcade: () => ((front.setupView = { root: setup, list: { cards: new El('div') } }), setup),
    options: () => front.controlsList(),
    lookName: () => 'Ann',
    roster: () => [],
    charSections: () => [],
  });
  root.append(front.body);
  body.replaceChildren(root);
  page.activeElement = body;
  front.screen = 'home';
  front.charFrom = 'home';
  return front as Front;
}
const says = () => body.all().filter((e) => !(e instanceof El) || !e.children.length).map((e) => e.textContent).join(' ');
const button = () => body.querySelector('#load-again');
const press = async () => {
  button()!.click();
  await settled();
};

beforeAll(async () => {
  FrontEndClass = (await import('../src/frontend/frontEnd.ts')).FrontEnd;
  mod = await import('../src/frontend/menuAgain.ts');
}, 60000);
beforeEach(() => {
  missing.clear();
  kept.clear();
  reload.mockClear();
  site.up = true;
  site.asked = 0;
  at.href = 'https://play.example/?test=1&join=ABC123&party=p1&name=Ann';
  setCouchSeats(1);
  setCouchLineup(null);
});

/** Each page that is a file of its own: how it is opened, and what stands there once it is. */
const PAGES = [
  ['characters', 'This screen', (f: Front) => f.go('characters'), 'Every character'],
  ['armory', 'This screen', (f: Front) => f.go('armory'), 'Every weapon'],
  ['story', 'This screen', (f: Front) => f.go('story'), 'Every sector'],
  ['modes', 'Change Mode', (f: Front) => (f.go('play'), f.changeMode()), 'Every mode'],
  ['keys', 'The list of keys', (f: Front) => f.go('options'), 'Every key'],
] as const;

// (In this order in one go: once a file is there, it is there for as long as the page lives.)
it.each(PAGES)('%s: a sentence and a button in its place, and the button brings it', async (name, what, open, there) => {
  missing.add(name);
  open(menu());
  await settled();
  // It says so, and waits: Enter or a controller's A asks again, nothing does by itself.
  expect(says()).toContain(`${what} did not load: check your connection and try again.`);
  expect(page.activeElement).toBe(button());
  expect([site.asked, reload.mock.calls.length]).toEqual([0, 0]);

  // Offline: the page stays, and so does the button.
  site.up = false;
  await press();
  expect(says()).toContain('Still no connection');
  expect(button()!.textContent).toBe('Try again');
  expect([kept.size, reload.mock.calls.length]).toEqual([0, 0]);

  // The site answers and the file still doesn't come (a browser that keeps a failed import): the game is loaded anew, once.
  site.up = true;
  await press();
  await press();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(at.href).toBe('https://play.example/?test=1&name=Ann');

  // Its menu opens the same page, which says so again as long as the file is missing.
  let again = menu();
  again.show();
  await settled();
  expect(says()).toContain(`${what} did not load`);
  expect(kept.size).toBe(0);

  // The file is there: the press before, or the next one, shows the page, without loading the game anew.
  missing.clear();
  await press();
  expect(says()).toContain(there);
  expect(button()).toBeNull();
  expect(reload).toHaveBeenCalledTimes(1);

  // Used once: the menu opens on its main page the next time.
  again = menu();
  again.show();
  expect(again.screen).toBe('home');
});

it('Profile has its head, with Back in it, while its weapons are on the way and when they do not come', async () => {
  missing.add('weapons');
  const f = Object.assign(menu(), { head: () => Object.assign(new El('div'), { textContent: 'Back' }) });
  f.go('profile');
  expect(says()).toMatch(/^\s*Back Loading…/);
  await settled();
  expect(says()).toMatch(/^\s*Back This screen did not load/);
});

describe('the button', () => {
  const late = (load: () => Promise<unknown>, open = vi.fn()) => {
    const { line, button: b } = mod.didNotLoad({ what: 'This screen', load, open, place: () => ({}) }) as unknown as Record<'line' | 'button', El>;
    body.append(line);
    return { line, b, open };
  };

  it('is not pressed by an Enter held down since the page was opened', () => {
    menu();
    const { b } = late(() => Promise.resolve());
    const prevented = (repeat: boolean) => {
      const e = { repeat, preventDefault: vi.fn() };
      b.dispatch('keydown', e as never);
      return e.preventDefault.mock.calls.length > 0;
    };
    expect([prevented(true), prevented(false)]).toEqual([true, false]);
  });

  it('takes the focus only where it is seen: the list of keys stands under a page of sliders', () => {
    const f = menu() as unknown as { missing(line: El, what: string, load: () => Promise<unknown>, open: () => void): void };
    for (const [top, seen] of [[300, true], [1333, false]] as const) {
      const spot = vi.spyOn(El.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top, width: 99, height: 36, right: 99, bottom: top + 36 });
      const line = new El('p');
      body.append(line);
      page.activeElement = body;
      f.missing(line, 'The list of keys', () => Promise.reject(new Error()), none);
      expect(page.activeElement === button(), `at ${top} of 900`).toBe(seen);
      spot.mockRestore();
      button()!.closest('.late')!.remove();
    }
  });

  it('asks once however often it is pressed, and loads nothing anew for a player who went elsewhere meanwhile', async () => {
    menu();
    let fails: () => void = none;
    const load = vi.fn(() => new Promise((_, no) => (fails = () => no(new Error()))));
    const { line, b } = late(load);
    b.click();
    b.click();
    expect(load).toHaveBeenCalledTimes(1);
    expect(b.textContent).toBe('Loading…');
    line.remove();
    fails();
    await settled();
    expect([site.asked, reload.mock.calls.length, kept.size]).toEqual([0, 0, 0]);
  });
});

describe('what a page loaded anew would lose', () => {
  it('is there again: Host online, the search, the tab, the players on this screen; the setup itself is saved first', async () => {
    const f = menu();
    f.go('play');
    Object.assign(f, { hostOnline: true, watching: true, mapQuery: 'gate', setupTab: 'rules' });
    setCouchSeats(3);
    setCouchLineup([{ pad: 'none' }, { pad: 0, name: 'Bea', look: 'core.aztecjaguar' }, { pad: 1, name: 'Cy' }]);
    setCouchSide(2, 1);
    const place = (f as unknown as { place(): object }).place.bind(f);
    const { button: b } = mod.didNotLoad({ what: 'Change Mode', load: () => Promise.reject(new Error()), open: none, place: () => ({ ...place(), modes: true }) }) as unknown as { button: El };
    body.append(b);
    b.click();
    await settled();
    expect(f.saveSetup).toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);

    // (A page just loaded: one player, everything as it starts.)
    setCouchSeats(1);
    setCouchLineup(null);
    const next = menu();
    const changeMode = vi.fn();
    Object.assign(next, { changeMode });
    next.show();
    expect(next).toMatchObject({ screen: 'play', hostOnline: true, watching: true, mapQuery: 'gate', setupTab: 'rules' });
    expect(changeMode).toHaveBeenCalledTimes(1);
    expect(couchSeats()).toBe(3);
    expect(couchLineup()).toEqual([{ pad: 'none' }, { pad: 0, name: 'Bea', look: 'core.aztecjaguar' }, { pad: 1, name: 'Cy' }]);
    expect([1, 2].map((i) => couchSide(i))).toEqual([0, 1]);
  });

  it('Back from the Collection still leads to where it was opened from, and it opens on the weapon asked for', async () => {
    const f = menu();
    f.go('play');
    Object.assign(f, { armoryShow: 'core.sniper' });
    f.go('armory');
    const place = (f as unknown as { place(): object }).place();
    kept.set('tiletrigger.menuAgain', JSON.stringify(place));
    const next = menu();
    const go = vi.spyOn(next, 'go');
    next.show();
    expect(go).toHaveBeenCalledWith('armory');
    expect(next.charFrom).toBe('play');
  });

  it('Story opens where one was on its page, with the mission and the difficulty picked there', () => {
    const f = menu();
    f.go('story');
    Object.assign(f.storyKept, { place: 'a-sector', mission: 'a-mission', list: true, skill: 'hard' });
    kept.set('tiletrigger.menuAgain', JSON.stringify((f as unknown as { place(): object }).place()));
    const next = menu();
    next.show();
    expect(next.screen).toBe('story');
    expect(next.storyKept).toEqual({ place: 'a-sector', mission: 'a-mission', list: true, skill: 'hard' });
  });

  it('a damaged note is none', () => {
    kept.set('tiletrigger.menuAgain', '{"screen":');
    expect(mod.placeBefore()).toBeNull();
    kept.set('tiletrigger.menuAgain', '{"screen":"gone","from":"home"}');
    const f = menu();
    f.show();
    expect(f.screen).toBe('home');
  });
});

// (Its two files may still be on their way when Home stands: main.ts, SCENERY_MS.)
it.each([
  ['Characters', 'characters', 'Every character'],
  ['the Armory', 'armory', 'Every weapon'],
] as const)('%s opened before what draws the figure is there: Loading…, and it opens by itself once that has come', async (_, screen, there) => {
  const front = menu() as Front & { live: unknown; scenery: Promise<unknown> };
  const scenery = front.live;
  let come: () => void = none;
  Object.assign(front, { live: null, scenery: new Promise((r) => (come = () => r(scenery))).then((s) => (front.live = s)) });
  front.go(screen);
  await settled();
  expect(says()).toContain('Loading…');
  expect(says()).not.toContain(there);
  expect(button()).toBeNull();
  come();
  await settled();
  expect(says()).toContain(there);
  expect(says()).not.toContain('Loading…');
});

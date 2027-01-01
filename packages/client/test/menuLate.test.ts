import { newMapDocument } from '@tiletrigger/shared';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { FrontEnd } from '../src/frontend/frontEnd.ts';
import { setCouchLineup } from '../src/couchSeats.ts';
import { mapDefaultSetup } from '../src/frontend/quickPlay.ts';
import { body, El, page, pageDom } from './pageDom.ts';

/**
 * The parts of Match Setup and the server list that are files of their own (docs/LOADING.md, "When a page of the menu doesn't load"). One that did not
 * come said nothing: Name your bots did nothing, the sectors loaded for ever, the combat rules' fold was empty, the network was searched for ever.
 */
pageDom();
const site = { up: true, asked: 0 };
const reload = vi.fn();
const kept = new Map<string, string>();
const at = { href: 'https://play.example/?test=1', pathname: '/' };
vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) });
vi.stubGlobal('location', Object.assign(at, { search: '?test=1', hostname: 'play.example', reload }));
vi.stubGlobal('history', { state: null, replaceState: (_: unknown, __: string, to: URL | string) => (at.href = String(to)) });
vi.stubGlobal('fetch', () => (site.asked++, site.up ? Promise.resolve(new Response('')) : Promise.reject(new TypeError('Failed to fetch'))));
page.getElementById = ((id: string) => body.querySelector(`#${id}`)) as never;

const missing = new Set<string>();
const file = (name: string, it: () => object) => async () => {
  if (missing.has(name)) throw new TypeError(`Failed to fetch dynamically imported module: ${name}`);
  return it();
};
const botManager = vi.fn(() => new El('div'));
vi.doMock('../src/frontend/botManager.ts', file('bots', () => ({ botManager })));
vi.doMock('../src/frontend/design/botsWindow.css', file('look', () => ({ default: '' })));
vi.doMock('../src/frontend/setupSectors.ts', file('sectors', () => ({ drawStoryRows: (box: El) => box.replaceChildren(Object.assign(new El('div'), { textContent: 'Every sector' })) })));
vi.doMock('../src/game/lan.ts', file('lan', () => ({ scanLan: async () => ({ games: [], blocked: false }) })));
/** One row, as combatRows.ts makes them: its name, and what one picks from. */
vi.doMock('../src/frontend/combatRows.ts', file('combat', () => ({
  combatRows: () => {
    const [row, name, control] = ['div', 'span', 'div'].map((t) => new El(t)) as [El, El, El];
    name.className = 'row-label';
    name.append(Object.assign(new El('span'), { textContent: 'Every combat rule' }));
    row.append(name, control);
    return [row];
  },
})));

const none = () => undefined;
const settled = async () => {
  for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 0));
};
let screens: typeof FrontEnd.prototype;
beforeAll(async () => {
  screens = (await import('../src/frontend/frontEnd.ts')).FrontEnd.prototype;
}, 60000);
interface Front {
  body: El;
  setup: object;
  maps: object[];
  arcade(): El;
  fillSetup(panel: El): void;
  refreshSetup(): void;
  lanPanel(): El;
  padZone(zone: 'cards'): El[];
  padHome(): El | null;
}
const doc = newMapDocument('Sand Gate');
function menu(over: object = {}): Front {
  const entry = { key: 'sandgate', metadata: { ...doc.metadata, id: 'sandgate' }, modes: ['core.tdm'], blurb: '', map: doc, load: async () => doc };
  const front = Object.assign(Object.create(screens), {
    root: Object.assign(new El('div'), { hidden: false }),
    body: new El('div'),
    status: new El('p'),
    footer: { dataset: {} },
    footerHints: new El('div'),
    live: { scene: { setLook: none, setShot: none, cover: none, setLoadBar: none, resetSpin: none }, portraits: { get: () => Promise.resolve('') } },
    maps: [entry],
    setup: mapDefaultSetup('sandgate', ['core.tdm'], 11, 'normal', undefined, undefined, 24),
    starting: { leave: none },
    screenGone: new AbortController(),
    folds: new Set(['setup-combat']),
    browse: { kind: 'custom', modes: [], favs: [], recent: [], sort: 'featured', view: 'grid' },
    mapTab: 'all',
    mapCat: null,
    mapQuery: '',
    setupTab: 'rules',
    setupScroll: 0,
    mapScroll: 0,
    look: 'core.aztecjaguar',
    hooks: {},
    pause: null,
    ...over,
  });
  front.root.append(front.body);
  body.replaceChildren(front.root);
  page.activeElement = body;
  return front as Front;
}
beforeEach(() => {
  missing.clear();
  kept.clear();
  reload.mockClear();
  site.up = true;
  site.asked = 0;
});

const says = () => body.all().filter((e) => !(e instanceof El) || !e.children.length).map((e) => e.textContent).join(' ');
const button = () => body.querySelector('#load-again') ?? body.querySelector('#combat-again');
const press = async (e = button()) => {
  e!.click();
  await settled();
};
/** Match Setup on the page; or the pause menu's Host tab, over a match. */
const setup = async (over: object = {}) => {
  const f = menu({ screen: 'play', ...over });
  f.body.append(f.arcade());
  await settled();
  return f;
};
const paused = async () => {
  const panel = new El('div');
  const f = menu();
  Object.assign(f, { pause: { root: panel, setup: f.setup, entry: f.maps[0], max: 24, live: [], onChange: none } });
  body.append(panel);
  f.fillSetup(panel);
  await settled();
  return f;
};

// (In this order in one go: once a file is there, it is there for as long as the page lives.)
it('the combat rules over a match: only asked for again, the match is never left for them', async () => {
  missing.add('combat');
  await paused();
  expect(says()).toContain('The combat rules did not load: check your connection and try again.');
  await press();
  expect(says()).toContain('Still not there. The match goes on without it.');
  expect([site.asked, reload.mock.calls.length]).toEqual([0, 0]);
});

it('the combat rules in their fold say so without taking the focus, and are asked for again with every change', async () => {
  missing.add('combat');
  const f = await setup();
  expect(body.querySelector('#setup-combat-rows')!.all().map((e) => e.textContent).join(' ')).toContain('The combat rules did not load: check your connection and try again.');
  expect(page.activeElement).toBe(body);
  missing.clear();
  f.refreshSetup();
  await settled();
  expect(says()).toContain('Every combat rule');
  expect(button()).toBeNull();
});

it('Name your bots over a match: a line says that the window did not come, and the same button asks again', async () => {
  missing.add('bots');
  await paused();
  await press(body.querySelector('#arcade-botset'));
  await press(body.querySelector('#arcade-botset'));
  const line = 'The Bots window did not load: check your connection and press the button again.';
  expect(says().split(line)).toHaveLength(2);
  missing.clear();
  await press(body.querySelector('#arcade-botset'));
  expect(botManager).toHaveBeenCalledTimes(1);
  expect(says()).not.toContain(line);
  expect([site.asked, reload.mock.calls.length]).toEqual([0, 0]);
});

it('Name your bots in Match Setup, its look missing: a small window says so, and its button brings the real one', async () => {
  missing.add('look');
  botManager.mockClear();
  await setup();
  await press(body.querySelector('#arcade-botset'));
  expect(body.querySelector('dialog[open]')?.getAttribute('aria-label')).toBe('Your bots');
  expect(says()).toContain('The Bots window did not load: check your connection and try again.');
  expect(page.activeElement).toBe(button());

  // Still missing, as in a browser that keeps the failure: the game is loaded anew, and its menu opens the window again.
  await press();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(JSON.parse(kept.get('tiletrigger.menuAgain')!)).toMatchObject({ screen: 'play', bots: true });

  missing.clear();
  await setup();
  missing.add('look');
  await press(body.querySelector('#arcade-botset'));
  missing.clear();
  await press();
  expect(botManager).toHaveBeenCalledTimes(1);
  expect(body.querySelector('dialog[open]')).toBeNull();
});

it('the game loaded anew for the Bots window opens it again, once its map is there', async () => {
  botManager.mockClear();
  const f = menu({ charKept: {}, armoryKept: {}, storyKept: {} });
  const entry = f.maps[0] as { map: object | null; load(): Promise<object> };
  Object.assign(entry, { map: null, load: async () => (entry.map = doc) });
  Object.assign(f, { go: (screen: string) => (Object.assign(f, { screen }), f.body.replaceChildren(f.arcade())) });
  (f as unknown as { comeBack(place: object): void }).comeBack({ screen: 'play', from: 'home', own: {}, characters: {}, armory: {}, story: {}, couch: null, bots: true });
  expect(body.querySelector('#arcade-botset')).toBeNull();
  await settled();
  expect(botManager).toHaveBeenCalledTimes(1);
});

it("Story's sectors in the map list: a sentence and the button, which a controller reaches too", async () => {
  missing.add('sectors');
  const f = await setup({ browse: { kind: 'story', modes: [], favs: [], recent: [], sort: 'featured', view: 'grid' } });
  (f as unknown as { setupView: { open(part: 'maps'): void } }).setupView.open('maps');
  expect(says()).toContain('The list of sectors did not load: check your connection and try again.');
  expect(f.padZone('cards')).toEqual([button()]);
  expect(f.padHome()).toBe(button());
  missing.clear();
  await press();
  expect(says()).toContain('Every sector');
  expect(button()).toBeNull();
});

it('the search on your network says that it did not come, and Scan asks again', async () => {
  missing.add('lan');
  const f = menu();
  body.append(f.lanPanel());
  await press(body.querySelector('#lan-scan'));
  expect(says()).toContain('The search did not load: check your connection and press Scan again.');
  missing.clear();
  await press(body.querySelector('#lan-scan'));
  expect(says()).toContain('0 found');
});

it("a guest's list of sights says that the guns did not come, and asks once more each time it is opened", async () => {
  vi.stubGlobal('navigator', { getGamepads: () => [{ index: 0, id: 'pad', connected: true, mapping: 'standard', buttons: [] }] });
  setCouchLineup([{ pad: 'none' }, { pad: 0, look: 'b' }]);
  const { couchPage } = await import('../src/frontend/couchScreen.ts');
  let there = false;
  const guns = vi.fn(() => (there ? Promise.resolve([{ id: 'core.rifle', name: 'Every gun', choices: [{ id: 'irons', name: 'Iron sights' }] }]) : Promise.reject(new TypeError('Failed to fetch'))));
  const screen = couchPage({ name: 'Ann', look: 'a', looks: ['a', 'b'], lookName: (id) => id, portrait: () => Promise.resolve(''), p1Pad: null, account: null, guns: guns as never, go: none });
  body.replaceChildren(screen.root as unknown as El);
  await settled();
  const sights = () => press(body.querySelector('.couch-sight-name'));
  const done = () => press(body.querySelectorAll('.couch-panel .couch-rename').at(-1)!);
  await sights();
  expect(says()).toContain('The guns did not load. Check your connection and open this list again, or load the game anew.');
  expect(guns).toHaveBeenCalledTimes(2);
  await done();
  there = true;
  await sights();
  expect(says()).toContain('Every gun');
  expect(guns).toHaveBeenCalledTimes(3);
  setCouchLineup(null);
});

it("Zombies' choices (?holdout=1): gone with another map, a sentence where the map has enemies of its own, and a setup kept with one plays as Zombies there", async () => {
  Object.assign(at, { search: '?test=1&holdout=1' });
  const own = newMapDocument('Own Enemies');
  own.entities = [{ id: 'guards', kind: 'encounter', position: [0, 0, 0], yaw: 0, faction: 'f', startActive: true }] as never;
  const entry = (key: string, map: typeof doc) => ({ key, metadata: { ...map.metadata, id: key }, modes: ['core.zombies'], blurb: '', bots: 3, map, load: async () => map });
  const kept = { ...mapDefaultSetup('sandgate', ['core.zombies'], 3, 'normal', undefined, undefined, 24), enemies: 'soldiers' };
  const f = (await setup({ maps: [entry('sandgate', doc), entry('own_enemies', own)], setup: kept, setupTab: 'match' })) as Front & { pickMap(key: string): void; setup: { map: string; enemies?: string } };
  const why = () => body.querySelector('#arcade-enemies-why')?.textContent ?? null;
  const choices = () => [!!body.querySelector('#arcade-enemies'), !!body.querySelector('#arcade-fall')];
  expect([f.setup.enemies, choices(), why()]).toEqual(['soldiers', [true, true], null]);
  f.pickMap('own_enemies');
  f.refreshSetup();
  expect([f.setup.map, f.setup.enemies, choices()]).toEqual(['own_enemies', undefined, [false, false]]);
  expect(why()).toMatch(/enemies of its own/);
  f.pickMap('sandgate');
  f.refreshSetup();
  expect([f.setup.enemies, choices(), why()]).toEqual([undefined, [true, true], null]);
  // (Kept or saved with the choice, before its map had loaded.)
  f.setup = { ...kept, map: 'own_enemies' };
  f.refreshSetup();
  expect(f.setup.enemies).toBeUndefined();
  Object.assign(at, { search: '?test=1' });
});

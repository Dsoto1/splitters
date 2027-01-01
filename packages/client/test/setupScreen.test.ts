import { getEventListeners } from 'node:events';
import { readFileSync } from 'node:fs';
import { getLook, setTeamSize, type GameMode, type MapDocument, type MatchSetup, type PlayerCap } from '@tiletrigger/shared';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { ArcadeMap, FootParts, FrontEnd, SetupParts } from '../src/frontend/frontEnd.ts';
import type { MatchSetupView } from '../src/frontend/design/matchSetup.ts';
import { MODES } from '../src/frontend/design/modeBrowser.ts';
import { otherSide } from '../src/frontend/design/modeFamilies.ts';
import { setCouchSeats } from '../src/couchSeats.ts';
import { mapDefaultSetup } from '../src/frontend/quickPlay.ts';
import type { SetupKit } from '../src/frontend/setupControls.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, made, media, page, pageDom, win } from './pageDom.ts';

/** Match Setup's page beyond its looks: what it leaves behind as it goes, what it says while a map loads, how often it starts (design/matchSetup.ts, frontEnd.ts). */

const listening = (to: EventTarget, type: string) => getEventListeners(to, type).length;
const none = () => undefined;
pageDom();
vi.stubGlobal('CSS', { escape: (s: string) => s });

const map = (name: string) => ({ key: name, metadata: { id: name, name, author: 'Somebody' }, modes: ['core.tdm'] }) as unknown as ArcadeMap;
/** The lists over the maps, and what Start match starts, where a test asks for nothing else of them. */
const LISTS = [{ id: 'all', label: 'All', tip: '' }, { id: 'favs', label: 'Favourites', tip: '' }, { id: 'recent', label: 'Recent', tip: '' }];
const STARTS = { size: '8v8', map: 'Sandgate', who: 'You + 15 bots', skill: 'Normal', ends: ['First to 120', '15 min'] };
/** Who you play as. */
let playing = 'core.aztecjaguar';
const redraw = vi.fn();
const scrolled = vi.fn();
let view: MatchSetupView;
/** The front end with what going from screen to screen touches; its Match Setup is the page's frame, without the maps and the settings. */
let front: { go(screen: 'home' | 'play'): void; screenGone: AbortController } & Pick<FrontEnd, 'mapsChanged'>;
let screens: typeof FrontEnd.prototype;
let sheetOver: typeof import('../src/frontend/design/mapSheet.ts').mapSheet;
let filterOver: typeof import('../src/frontend/design/mapFilter.ts').mapFilter;
let tabs: typeof import('../src/frontend/design/setupTabs.ts');
let parts: typeof import('../src/frontend/design/parts.ts');
let controls: typeof import('../src/frontend/setupControls.ts');

beforeAll(async () => {
  const { FrontEnd } = await import('../src/frontend/frontEnd.ts');
  screens = FrontEnd.prototype;
  const { matchSetup } = await import('../src/frontend/design/matchSetup.ts');
  sheetOver = (await import('../src/frontend/design/mapSheet.ts')).mapSheet;
  filterOver = (await import('../src/frontend/design/mapFilter.ts')).mapFilter;
  tabs = await import('../src/frontend/design/setupTabs.ts');
  parts = await import('../src/frontend/design/parts.ts');
  controls = await import('../src/frontend/setupControls.ts');
  const picture = Promise.resolve('');
  const build = (screen: string) => {
    if (screen !== 'play') return new El('div');
    view = matchSetup({
      home: none,
      back: { label: 'Home', tip: '', go: none },
      player: { name: 'Player', level: 1, picture, open: none },
      character: { look: playing, name: getLook(playing).name, open: none },
      sort: () => 'Modern',
      stepMode: none,
      tabs: [{ id: 'match', label: 'Match', pane: 'setup-pane-match' }],
      tab: () => 'match',
      openTab: none,
      redraw,
      gone: front.screenGone.signal,
      scroll: { at: () => 0, to: scrolled },
      folds: { open: () => false, set: none },
      query: '',
      lists: { all: LISTS, pick: none },
      favourite: { on: () => false, flip: none },
    });
    return view.root;
  };
  front = Object.assign(Object.create(FrontEnd.prototype), {
    root: { hidden: false },
    body,
    footer: { dataset: {} },
    footerHints: new El('div'),
    live: { scene: { setLook: none, setShot: none, cover: none, setLoadBar: none, resetSpin: none } },
    starting: { leave: none },
    screenGone: new AbortController(),
    followSkill: none,
    hints: () => [],
    build,
  });
}, 60000);
beforeEach(() => {
  front.go('home');
  redraw.mockClear();
});

it('visits to Match Setup leave nothing listening for a turned phone, and a turn draws the setup again once', () => {
  for (let i = 0; i < 5; i++) {
    front.go('home');
    front.go('play');
  }
  // (Two follow the window: the setup of a turned phone, and how many words the search's field has room for.)
  expect(listening(media, 'change')).toBe(2);
  const asks = () => (view.root.querySelector('#map-search') as HTMLInputElement).placeholder;
  expect(asks()).toBe('Search maps');
  Object.assign(media, { matches: true });
  media.dispatchEvent(new Event('change'));
  Object.assign(media, { matches: false });
  expect([redraw.mock.calls.length, asks()]).toEqual([1, 'Search']);
  front.go('home');
  expect(listening(media, 'change')).toBe(0);
});

it('the card says who you play as by the short name they have in Characters, in one line, all of it for the title', () => {
  for (const [look, short] of [['core.cyberlion', 'Cyber Lion'], ['core.chimp_ninja', 'Ninja Ziggy'], ['core.aztecjaguar', 'Balam']] as const) {
    playing = look;
    front.go('play');
    const card = (view.root as unknown as El).querySelector('#setup-character')!;
    expect(card.querySelector('b')!.textContent).toBe(short);
    expect(card.title).toBe(`Character: ${getLook(look).name}. Pick another`);
  }
  // (A second word on a line of its own was gone without a sign: "Cyber", on a phone. A name that has no room ends in dots.)
  const css = readFileSync(new URL('../src/frontend/design/matchSetup.css', import.meta.url), 'utf8');
  expect(/#menu \.tt-design \.d-wear b \{[^}]*\}/.exec(css)![0]).toMatch(/text-overflow: ellipsis; white-space: nowrap;/);
});

it('back from Characters or the Armory it is on the card that opened them; come to from Home, on nothing yet', () => {
  const was = page.getElementById;
  page.getElementById = ((id: string) => body.querySelector(`#${id}`)) as never;
  try {
    page.activeElement = null;
    front.go('play');
    expect((page.activeElement as El | null)?.id).not.toBe('setup-character');
    for (const screen of ['characters', 'armory']) {
      page.activeElement = null;
      Object.assign(front, { screen });
      front.go('play');
      expect((page.activeElement as El | null)?.id).toBe('setup-character');
    }
  } finally {
    page.getElementById = was;
  }
});

it('Back from Profile leads to the page that opened it, on what opened it there, and never round and round with the Collection', () => {
  const was = page.getElementById;
  page.getElementById = ((id: string) => body.querySelector(`#${id}`)) as never;
  // (Of each page only what opens Profile there.)
  const opener = (screen: string) => (screen === 'home' ? [] : [Object.assign(new El('button'), { id: screen === 'options' ? 'options-edit-name' : 'screen-player' })]);
  const f = Object.assign(Object.create(front), {
    charKept: {}, charFrom: 'home', profileFrom: 'home', couchFrom: 'menu', screen: 'home',
    build: (screen: string) => {
      const root = new El('div');
      root.append(...opener(screen));
      return root;
    },
  }) as { screen: string; go(s: string): void; back(): void; backTarget(): string };
  const backs = (n: number) => Array.from({ length: n }, () => (f.back(), f.screen));
  try {
    for (const [from, name, id] of [['play', 'Custom match', 'screen-player'], ['story', 'Story', 'screen-player'], ['characters', 'Characters', 'screen-player'], ['armory', 'the Armory', 'screen-player'], ['options', 'Options', 'options-edit-name']] as const) {
      f.go('home');
      f.go(from);
      f.go('profile');
      // (Drawn again as the account's profile arrives.)
      f.go('profile');
      expect(f.backTarget().toLowerCase()).toBe(name.toLowerCase());
      page.activeElement = null;
      expect(backs(1)).toEqual([from]);
      expect((page.activeElement as El | null)?.id).toBe(id);
      expect(backs(1)).toEqual(['home']);
    }
    for (const [way, back] of [
      [['play', 'profile', 'characters', 'profile'], ['play', 'home', 'home']],
      [['play', 'profile', 'armory'], ['profile', 'play', 'home']],
      [['characters', 'profile', 'armory'], ['home', 'home', 'home']],
    ] as const) {
      f.go('home');
      for (const screen of way) f.go(screen);
      expect(backs(3)).toEqual(back);
    }
  } finally {
    page.getElementById = was;
  }
});

it('a finger has 44 px on the signs that turn a character or a weapon', () => {
  const css = readFileSync(new URL('../src/frontend/design/collection.css', import.meta.url), 'utf8');
  expect(/html\.touch #menu \.tt-design \.spin-btn::after \{[^}]*\}/.exec(css)![0]).toContain('width: max(100%, 44px); height: max(100%, 44px);');
});

it('neither the settings nor the maps beside them can be pulled sideways', () => {
  // (A box that scrolls one way scrolls the other too as soon as something reaches out of it, a link's place for a finger say.)
  const css = readFileSync(new URL('../src/frontend/design/menuDesign.css', import.meta.url), 'utf8');
  for (const rule of [/#menu \.tt-design \.d-body \{[^}]*\}/, /#menu \.tt-design \.d-cols \.d-left \{ display: block;[^}]*\}/]) expect(rule.exec(css)![0]).toContain('overflow: hidden auto;');
});

it("the map's sheet follows the window's size while it is open, not after its screen went from under it", () => {
  const p = { current: map('Sand Gate'), map: map('Sand Gate'), description: '', made: '', facts: new El('p'), fit: { label: 'Fits', items: [] } } as unknown as SetupParts;
  const open = () => {
    const sheet = sheetOver(() => view.root, view.root, front.screenGone.signal);
    sheet.refresh(p, { inspired: null, community: null, edit: [] });
    sheet.open();
    return view.root.querySelector('#map-about') as HTMLDialogElement;
  };
  front.go('play');
  open().close();
  expect(listening(win, 'resize')).toBe(0);
  open();
  expect(listening(win, 'resize')).toBe(1);
  front.go('home');
  expect(listening(win, 'resize')).toBe(0);
});

it('a window just shut opens again on the next press, though the browser has not said yet that it is shut; its word for the old one leaves the new one open', () => {
  // (A browser sends a window's `close` with the next picture it draws. Drawing the menu a slow computer takes its time: a press comes before that.)
  const shut = (w: El) => void (w.open = false);
  const p = { current: map('Sand Gate'), map: map('Sand Gate'), description: '', made: '', facts: new El('p'), fit: { label: 'Crowded', items: [] } } as unknown as SetupParts;
  const about = { inspired: null, community: null, edit: [] };
  const filled = vi.fn();
  front.go('play');
  const sheet = sheetOver(() => view.root, view.root, front.screenGone.signal);
  sheet.refresh(p, about);
  const filter = filterOver({
    host: () => view.root,
    collections: filled,
    categories: none,
    lists: () => [],
    modes: [],
    ticked: () => [],
    tick: none,
    sort: { options: [['name', 'A–Z']], now: () => 'name', pick: none },
    view: { options: [['grid', 'Grid']], now: () => 'grid', pick: none },
    story: () => false,
    state: () => ({ maps: 1, on: 0 }),
    clear: none,
  });
  for (const [id, over] of [['#map-about', sheet], ['#map-filter-dialog', filter]] as const) {
    const all = () => (view.root as unknown as El).querySelectorAll(id);
    over.open();
    const old = all()[0]!;
    shut(old);
    over.open();
    expect(all().length, id).toBe(1);
    const now = all()[0]!;
    expect([now === old, now.open], id).toEqual([false, true]);
    old.dispatch('close');
    // (Still the one open: a second press adds none, and the window's words follow the setup.)
    over.open();
    expect(all().map((w) => w === now), id).toEqual([true]);
    if (over === sheet) {
      expect(listening(win, 'resize')).toBe(1);
      sheet.refresh({ ...p, facts: new El('p'), made: 'Made for more.' } as unknown as SetupParts, about);
      expect(now.textContent).toContain('Made for more.');
    } else {
      filled.mockClear();
      filter.refresh();
      expect(filled).toHaveBeenCalledTimes(1);
    }
    now.close();
    expect(all().length, id).toBe(0);
  }
  expect(listening(win, 'resize')).toBe(0);
});

it('nothing of the last map is left while the next one loads: what kept it from starting', () => {
  front.go('play');
  const refused = { start: { press: none, tip: '' }, refused: 'Reach level 5 to host on this map.' } as unknown as FootParts;
  const starts = ['arcade-start', 'setup-peek-start'].map((id) => tabs.startButton(refused, { ...STARTS, map: 'Vinefall Sanctum' }, id));
  const says = () => starts.map((b) => [b.classList.contains('off'), b.getAttribute('aria-disabled'), b.getAttribute('aria-describedby')]);
  view.panel.append(starts[0]!);
  view.root.querySelector('#setup-bar')!.append(starts[1]!);
  expect(says()).toEqual(Array(2).fill([true, 'true', 'arcade-refused']));
  view.loading(map('Sand Gate'), true);
  expect(says()).toEqual(Array(2).fill([false, null, null]));
});

it('a map from the hub says so on its picture, and is by whoever listed it there, whatever its file says', () => {
  front.go('play');
  const by = (m: ArcadeMap, author: string) => ({ ...m.metadata, author });
  const says = () => ['.d-tag', '.d-by'].map((c) => view.root.querySelector(c)!.textContent);
  const yard = map('Pick Yard');
  view.loading({ ...yard, contentHash: 'sha256:0', metadata: by(yard, 'Marigold'), map: { metadata: by(yard, 'Tile Trigger') } } as unknown as ArcadeMap, true);
  expect(says()).toEqual(['Community map', 'Map by Marigold']);
  view.loading(map('Sand Gate'), true);
  expect(says()).toEqual(['Modern', 'Map by Somebody']);
});

it('while the next map loads the setup keeps its place: where it was scrolled', () => {
  front.go('play');
  const panel = view.panel as unknown as El;
  const own = made.filter((e) => e.classList.contains('setup-body')).at(-1)!;
  panel.append(own);
  own.scrollTop = 205;
  const next = { ...map('Iron Coast'), load: () => new Promise(none) };
  const page = Object.assign(front as unknown as { refreshSetup(): void; showSetupTab(tab: string): void; setupScroll: number }, { setupPanel: view.panel, setupView: view, currentMap: () => next });
  for (let picked = 0; picked < 2; picked++) {
    page.refreshSetup();
    expect(panel.textContent).toContain('Loading Iron Coast…');
    // (As in a browser: a box with one line in it has nothing to scroll.)
    for (const b of panel.querySelectorAll('.setup-body')) b.scrollTop = 0;
  }
  expect(page.setupScroll).toBe(205);
  expect(own.scrollTop).toBe(205);
  // (Still scrolling as the map was picked: the event comes in when the body is out of the page, where a browser says 0.)
  scrolled.mockClear();
  own.dispatch('scroll');
  expect(scrolled).not.toHaveBeenCalled();
  panel.append(own);
  own.dispatch('scroll');
  expect(scrolled).toHaveBeenCalledWith(205);
  own.remove();
  // Another tab opened meanwhile begins at its top all the same.
  page.showSetupTab('rules');
  expect(page.setupScroll).toBe(0);
});

it('the line of modes fades at an end where there are more of them, wherever it was pulled to', () => {
  front.go('play');
  const own = made.filter((e) => e.classList.contains('setup-body')).at(-1)!;
  const line = Object.assign(new El('div'), { scrollWidth: 498, clientWidth: 380 });
  line.classList.add('d-plays');
  (view.panel as unknown as El).append(own);
  own.append(line);
  const fades = (at: number) => {
    line.scrollLeft = at;
    own.dispatch('scroll');
    return ['before', 'after'].filter((c) => line.classList.contains(c));
  };
  expect([fades(0), fades(60), fades(118)]).toEqual([['after'], ['before', 'after'], ['before']]);
  line.scrollWidth = 380;
  expect(fades(0)).toEqual([]);
});

it('maps that join the list while a window is open are drawn once, as it shuts', () => {
  front.go('play');
  const page = view.root;
  const sheet = Object.assign(new EventTarget(), { onclose: null as (() => void) | null });
  const open = vi.spyOn(body, 'querySelector').mockImplementation((s) => (s === 'dialog[open]' ? (sheet as unknown as El) : null));
  const go = vi.spyOn(front, 'go');
  for (let i = 0; i < 3; i++) front.mapsChanged();
  expect(view.root).toBe(page);
  open.mockRestore();
  sheet.dispatchEvent(new Event('close'));
  sheet.onclose?.();
  expect(go).toHaveBeenCalledTimes(1);
  go.mockRestore();
});

it('Start match starts once and in its role, though Enter is held down or pressed twice', () => {
  // (The menu is hidden at once, main.ts showMatchLoading; the button has the focus until the next frame, and Enter still presses it.)
  const doc = JSON.parse(readFileSync(new URL('../../../maps/sandgate.json', import.meta.url), 'utf8')) as MapDocument;
  const root = { hidden: false };
  const starts: unknown[] = [];
  const menu = Object.assign(Object.create(screens), {
    root,
    browse: { recent: [] },
    setup: mapDefaultSetup('sandgate', ['core.tdm'], 15, 'normal'),
    watching: true,
    currentMap: () => ({ ...map('sandgate'), map: doc }),
    startRefusal: () => null,
    saveSetup: none,
    device: () => ({ max: 64, name: 'this device' }),
    footParts: () => ({ watch: { on: menu.watching } }),
    hooks: { playLocal: (...given: unknown[]) => ((root.hidden = true), starts.push(given[6])) },
  });
  for (let i = 0; i < 3; i++) menu.start();
  expect(starts).toEqual([true]);
});

/**
 * A setup on Sandgate as the menu words it with `here` at the screen (in the pause menu's Host tab: Match Setup has the same words).
 * `o`: the modes the map plays, whose controls it is drawn with, what the menu itself has (what a press does, what is locked).
 */
const worded = (here: number, mode: GameMode, more: Partial<MatchSetup> = {}, o: { modes?: GameMode[]; kit?: SetupKit; menu?: object } = {}): SetupParts => {
  const doc = JSON.parse(readFileSync(new URL('../../../maps/sandgate.json', import.meta.url), 'utf8')) as MapDocument;
  const entry = { ...map('sandgate'), metadata: doc.metadata, bots: 15, map: doc, ...(o.modes ? { modes: o.modes } : {}) };
  const setup = { ...mapDefaultSetup('sandgate', [mode], 15, 'normal', mode), ...more };
  setCouchSeats(here);
  const p = Object.assign(Object.create(screens), { maps: [entry], evenTeams: true, pause: { setup, entry, max: 24 } }, o.menu).setupParts(entry, doc, o.kit ?? controls.TODAYS_KIT);
  setCouchSeats(1);
  return p;
};
/** The first tab of a setup, as Match Setup draws it. */
const firstTab = (p: SetupParts) => {
  const { match } = tabs.setupTabs(p, { couch: [], sides: [], modes: { near: none, open: none } }, { card: { team: null }, naming: false, folds: { open: () => false, set: none } }).panes;
  const pane = new El('div');
  pane.append(...(match as unknown as El[]));
  return pane;
};

it('the modes the map plays are one press each under the one picked, in the same order on every map; one still to unlock says so and how; a map with one mode has none to pick', () => {
  const setMode = vi.fn();
  const setStatus = vi.fn();
  const menu = {
    setMode,
    setStatus,
    lockHint: (_: string, id: string) => (id === 'core.forts' ? 'Win 3 Capture the Flag matches' : null),
    unlockLock: (_: string, id: string) => (id === 'core.forts' ? 'Win 3 Capture the Flag matches to unlock Fort Wars.' : null),
  };
  const row = (modes: GameMode[], mode: GameMode) => firstTab(worded(1, mode, {}, { modes, kit: parts.DESIGN_KIT, menu })).querySelector('#setup-modes');
  const all: GameMode[] = ['core.discs', 'core.roulette', 'core.zombies', 'core.coop', 'core.breakthrough', 'core.hostage', 'core.bomb', 'core.lastman', 'core.elim', 'core.forts', 'core.koth', 'core.ctf', 'core.tdm', 'core.deathmatch'];
  const whole = row(all, 'core.tdm')!;
  expect(whole.children.map((b) => (b as El).textContent)).toEqual(['DM', 'CTF', 'King', 'Forts', 'Elim', 'Bomb', 'Hostage', 'Break', 'Co-op', 'Zombies', 'Roulette', 'Discs']);
  // (The order of Change Mode's page, whatever order the map's file has them in.)
  expect(whole.children.map((b) => (b as El).dataset.mode)).toEqual(MODES.map((m) => m.mode).filter((m) => m !== 'core.deathmatch' && m !== 'core.lastman'));
  expect(whole.children.map((b) => (b as El).getAttribute('aria-pressed')).indexOf('true')).toBe(0);
  const three = row(['core.forts', 'core.ctf', 'core.tdm'], 'core.ctf')!;
  const [tdm, ctf, forts] = three.children as El[];
  expect([tdm!.getAttribute('aria-label'), ctf!.classList.contains('on'), forts!.getAttribute('aria-label')]).toEqual(['DM: Deathmatch', true, 'Forts: Fort Wars, locked: Win 3 Capture the Flag matches']);
  // (A finger's tap picks: only what is locked says more to it.)
  expect([tdm!.dataset.tipTouch, forts!.dataset.tipTouch]).toEqual(['none', undefined]);
  ctf!.click();
  forts!.click();
  expect([setMode.mock.calls, setStatus.mock.calls]).toEqual([[], [['Win 3 Capture the Flag matches to unlock Fort Wars.']]]);
  tdm!.click();
  expect(setMode.mock.calls).toEqual([['core.tdm']]);
  expect(row(['core.tdm'], 'core.tdm')).toBeNull();
});

it('Deathmatch and Elimination are one press each, Free-for-All or Teams on a line of their own; what the map can’t play or is still locked says why', () => {
  const setMode = vi.fn();
  const setStatus = vi.fn();
  const shut = (_: string, id: string) => (id === 'core.elim' ? 'Reach level 4' : null);
  const tab = (modes: GameMode[], mode: GameMode, menu = {}) => firstTab(worded(1, mode, {}, { modes, kit: parts.DESIGN_KIT, menu: { setMode, setStatus, ...menu } }));
  const all: GameMode[] = ['core.deathmatch', 'core.tdm', 'core.ctf', 'core.lastman', 'core.elim'];
  const said = (b: El) => [b.dataset.mode, b.textContent, b.getAttribute('aria-pressed'), b.getAttribute('aria-disabled')];
  const form = (pane: El) => pane.querySelector('#setup-form')?.children as El[] | undefined;
  expect(form(tab(all, 'core.tdm'))!.map(said)).toEqual([['core.deathmatch', 'Free-for-All', 'false', null], ['core.tdm', 'Teams', 'true', null]]);
  const last = tab(all, 'core.lastman');
  expect(form(last)!.map(said)).toEqual([['core.lastman', 'Free-for-All', 'true', null], ['core.elim', 'Teams', 'false', null]]);
  form(last)![1]!.click();
  expect(setMode.mock.lastCall).toEqual(['core.elim']);
  // From a team mode a family is picked in teams, from a free-for-all as one.
  const family = (mode: GameMode, id: string, menu = {}) => tab(all, mode, menu).querySelector(`#setup-family-${id}`)!.dataset.mode;
  expect([family('core.ctf', 'elimination'), family('core.tdm', 'elimination'), family('core.deathmatch', 'elimination'), family('core.elim', 'deathmatch')]).toEqual(['core.elim', 'core.elim', 'core.lastman', 'core.tdm']);
  // Teams still to unlock: the family opens as a Free-for-All, and Teams says how.
  expect(family('core.tdm', 'elimination', { lockHint: shut, unlockLock: shut })).toBe('core.lastman');
  setMode.mockClear();
  const locked = form(tab(all, 'core.lastman', { lockHint: shut, unlockLock: shut }))![1]!;
  locked.click();
  expect([locked.getAttribute('aria-label'), setMode.mock.calls, setStatus.mock.lastCall]).toEqual(['Elimination: Teams, locked: Reach level 4', [], ['Reach level 4']]);
  // A map with one of the two: the other stands there, off, with the reason. Other modes have no such line.
  const off = form(tab(['core.ctf', 'core.elim'], 'core.elim'))![0]!;
  expect([off.getAttribute('aria-disabled'), off.dataset.tip]).toEqual(['true', expect.stringContaining('doesn’t play Elimination as a Free-for-All')]);
  expect(form(tab(all, 'core.ctf'))).toBeUndefined();
});

it('a layout keeps to the game that is set up: Elimination stays Elimination, other modes go to Deathmatch', () => {
  const press = (modes: GameMode[], mode: GameMode, label: string, shut: string | null = null) => {
    let next = mode;
    const change = (f: (x: MatchSetup) => void) => {
      const x = { ...p.s };
      f(x);
      next = x.mode;
    };
    const p = worded(1, mode, {}, { modes, kit: parts.DESIGN_KIT, menu: { change, unlockLock: (_: string, id: string) => (id === shut ? 'Reach level 4' : null) } });
    const chip = p.sixSizes.find((c) => c.label === label);
    chip?.press();
    return [next, chip?.off ?? null];
  };
  const all: GameMode[] = ['core.deathmatch', 'core.tdm', 'core.ctf', 'core.lastman', 'core.elim', 'core.roulette'];
  expect([press(all, 'core.lastman', '4v4'), press(all, 'core.deathmatch', '4v4'), press(all, 'core.roulette', '4v4')]).toEqual([['core.elim', null], ['core.tdm', null], ['core.tdm', null]]);
  // (Deathmatch in teams is there, but it is another game.)
  expect(press(['core.tdm', 'core.lastman'], 'core.lastman', '4v4')).toEqual(['core.lastman', 'This map doesn’t play Elimination in Teams.']);
  expect(press(all, 'core.lastman', '4v4', 'core.elim')).toEqual(['core.lastman', 'Reach level 4']);
  // The other way, from teams to everyone for themselves.
  const side = (mode: GameMode, pool: GameMode[]) => otherSide(mode, 'ffa', pool);
  expect([side('core.elim', all), side('core.tdm', all), side('core.ctf', all), side('core.elim', ['core.deathmatch']), side('core.ctf', ['core.roulette'])]).toEqual(['core.lastman', 'core.deathmatch', 'core.deathmatch', null, 'core.roulette']);
});

it('Recommended and Custom size: the real total stands beside them, Recommended is the way back to the map’s own size and keeps to the mode (CUSTOM-SIZE)', () => {
  const draw = (mode: GameMode, more: Partial<MatchSetup> = {}, here = 1, menu: object = {}) => {
    const p = worded(here, mode, more, { modes: ['core.deathmatch', 'core.tdm'], kit: parts.DESIGN_KIT, menu });
    const pane = firstTab(p);
    const b = (id: string) => pane.querySelector(`#setup-size-${id}`)!;
    return { p, pane, b, said: [pane.querySelector('#setup-total')!.textContent, b('recommended').getAttribute('aria-pressed'), b('custom').getAttribute('aria-pressed')] };
  };
  const own = draw('core.tdm').p.sizes;
  const all = own.reduce((x, y) => x + y, 0);
  expect(draw('core.tdm').said).toEqual([`${all} players · ${all - 1} bots`, 'true', 'false']);
  // (Two at this screen: people and bots, not places.)
  expect(draw('core.tdm', { teams: [3, 3] }, 2).said).toEqual(['6 players · 4 bots', 'false', 'true']);
  expect(draw('core.deathmatch').said).toEqual(['16 players · 15 bots', 'true', 'false']);
  expect(draw('core.deathmatch', { bots: 0 }).said).toEqual(['1 player', 'false', 'true']);

  // Pressed, Recommended puts back the map's own and nothing else of the setup.
  const pressed = (mode: GameMode, more: Partial<MatchSetup>) => {
    const change = vi.fn();
    const refreshSetup = vi.fn();
    const d = draw(mode, more, 1, { change, refreshSetup });
    d.b('recommended').click();
    const x = structuredClone(d.p.s);
    change.mock.calls[0]?.[0](x);
    return { x, change, refreshSetup };
  };
  const team = pressed('core.tdm', { teams: [11, 11], friendlyFire: 'half', playerTeam: 1 });
  expect([team.x.teams, team.x.friendlyFire, team.x.playerTeam, team.x.mode]).toEqual([undefined, 'half', 1, 'core.tdm']);
  expect(pressed('core.deathmatch', { bots: 3 }).x.bots).toBe(15);
  expect(pressed('core.tdm', {}).change).not.toHaveBeenCalled();

  // Custom size alone changes no number: it is lit, and the count under it is ready.
  const kept = { customSize: null as string | null, refreshSetup: vi.fn(), change: vi.fn() };
  const d = draw('core.tdm', {}, 1, kept);
  d.p.size.customise();
  expect([kept.change.mock.calls.length, d.p.s.teams]).toEqual([0, undefined]);
  expect(draw('core.tdm', {}, 1, { customSize: 'sandgate core.tdm' }).said).toEqual([`${all} players · ${all - 1} bots`, 'false', 'true']);
  // (On another map or mode the recommended one is lit again.)
  expect(draw('core.deathmatch', {}, 1, { customSize: 'sandgate core.tdm' }).said[1]).toBe('true');
});

it('Q and E step the modes as they stand on the page, whatever order the map has them in', () => {
  const plays = { ...map('sandgate'), modes: ['core.ctf', 'core.deathmatch', 'core.koth', 'core.tdm'] };
  const setMode = vi.fn();
  const step = (mode: GameMode, dir: 1 | -1) => {
    (Object.assign(Object.create(screens), { screen: 'play', currentMap: () => plays, setup: { mode }, setMode }) as { cycle(dir: 1 | -1): void }).cycle(dir);
    return setMode.mock.lastCall?.[0];
  };
  expect([step('core.deathmatch', 1), step('core.tdm', 1), step('core.koth', 1), step('core.deathmatch', -1)]).toEqual(['core.tdm', 'core.ctf', 'core.deathmatch', 'core.koth']);
});

it("Even teams is a box on Your team's line; on a phone held upright each has a line", () => {
  const p = () => worded(1, 'core.tdm', { teams: [8, 8] }, { kit: parts.DESIGN_KIT });
  const wide = firstTab(p());
  const even = wide.querySelector('#arcade-even')!;
  expect([(even as unknown as { role: string }).role, even.getAttribute('aria-checked'), even.closest('.r-yours') !== null, wide.querySelector('.r-even')]).toEqual(['checkbox', 'true', true, null]);
  Object.assign(media, { matches: true });
  const phone = firstTab(p());
  Object.assign(media, { matches: false });
  expect(['#arcade-even-off', '#arcade-even-on'].map((id) => phone.querySelector(id)!.closest('.r-even') !== null)).toEqual([true, true]);
  expect(phone.querySelector('.r-yours')!.querySelector('#arcade-even')).toBeNull();
});

it('what wins the mode is a sentence, in what the mode counts', () => {
  const aim = (mode: GameMode, score: number) => controls.aimText(mode, score);
  expect([aim('core.tdm', 180), aim('core.deathmatch', 25), aim('core.ctf', 1), aim('core.roulette', 30), aim('core.lastman', 5), aim('core.tdm', 0), aim('core.zombies', 0), aim('core.breakthrough', 60)]).toEqual([
    'First team to 180 kills wins.', 'First to 25 kills wins.', 'First team to 1 capture wins.', 'First to 30 points wins.', 'First to 5 rounds wins.', 'Most kills wins.', null, null,
  ]);
  expect([worded(1, 'core.tdm', {}).aim, worded(1, 'core.zombies', {}).aim]).toEqual([expect.stringMatching(/^First team to \d+ kills wins\.$/), expect.stringMatching(/waves/)]);
});

it('Start match says who plays, how well the bots do, and what ends the match, as each mode ends', () => {
  const line = (mode: GameMode, more: Partial<MatchSetup> = {}, o: { here?: number; watching?: boolean } = {}) => {
    const w = tabs.starts(worded(o.here ?? 1, mode, more), o.watching);
    const b = tabs.startButton({ refused: null, start: { press: none, tip: '' } } as unknown as FootParts, w) as unknown as El;
    return b.querySelector('.d-sum')!.textContent;
  };
  const own = { scoreAuto: false, timeAuto: false, scoreLimit: 120, minutes: 15, teams: [8, 8] };
  expect(line('core.tdm', own)).toBe('You + 15 bots · Normal · First to 120 · 15 min');
  expect(line('core.tdm', { ...own, minutes: 0, skill: 'hard' })).toBe('You + 15 bots · Hard · First to 120 · No time limit');
  expect(line('core.tdm', own, { here: 2 })).toBe('2 players + 14 bots · Normal · First to 120 · 15 min');
  expect(line('core.tdm', own, { watching: true })).toBe('You watch 16 bots · Normal · First to 120 · 15 min');
  // (Nobody but you: no bots, so no word on how well they play.)
  expect(line('core.deathmatch', { ...own, bots: 0, scoreLimit: 30 })).toBe('You · First to 30 · 15 min');
  // Breakthrough's number is no score: its reinforcements; Fort Wars runs by its phases; a mission ends as it ends.
  expect(line('core.breakthrough', { ...own, scoreLimit: 12, minutes: 4 })).toMatch(/^You \+ 15 bots · Normal · up to \d+ min$/);
  expect(line('core.forts', { ...own, scoreLimit: 2 })).toMatch(/^You \+ 15 bots · Normal · First to 2 · ~\d+ min$/);
  expect(line('core.zombies', { bots: 3 })).toBe('You + 3 bots · Normal · Until the last wave');
});

it("the pause menu's Host tab counts each team's bots without the players of this screen; with random sides, one less wherever you land, or fewer with several", () => {
  const line = (here: number, assign?: 'random') => worded(here, 'core.tdm', { teams: [8, 8], ...(assign ? { assign } : {}) }).bots.perTeam[0]!.textContent!.replace(/^Bots per team: | Each team.*$/g, '');
  expect([1, 2, 4].map((n) => line(n))).toEqual(['Embers 7 · Tide 8.', 'Embers 6 · Tide 8.', 'Embers 4 · Tide 8.']);
  expect([1, 2, 4].map((n) => line(n, 'random'))).toEqual(['one less', 'fewer', 'fewer'].map((x) => `Embers 8 · Tide 8 (${x} wherever you land).`));
});

it("everyone at this screen counts: in the map's sheet, and in a setup kept with no bots by one alone", () => {
  const sheet = (p: SetupParts) => p.facts.children[0]!.textContent;
  expect([1, 2, 4].map((n) => sheet(worded(n, 'core.tdm', { teams: [8, 8] })))).toEqual(['You + 15 bots · 8v8', '2 players + 14 bots · 8v8', '4 players + 12 bots · 8v8']);
  const alone = (here: number, mode: GameMode) => {
    const p = worded(here, mode, { bots: 0 });
    return [tabs.sizeWords(p), p.players, p.solo!.total, sheet(p), p.fit.items.find((x) => x.topic === 'size')!.text.match(/: (\d+) will feel empty/)?.[1]];
  };
  expect(alone(1, 'core.deathmatch')).toEqual(['1 player', 1, 'Total: 1 combatants', 'You', '1']);
  expect(alone(3, 'core.deathmatch')).toEqual(['3 players', 3, 'Total: 3 combatants', '3 players', '3']);
  expect(alone(2, 'core.zombies').slice(0, 4)).toEqual(['Squad of 2', 2, 'Squad of 2', '2 players']);
});

it("says what the map is best with and the most the controls take apart; a crowded size still says so, and the map's own takes that away", () => {
  const say = (p: SetupParts) => [p.suits, p.most, p.cap.max, p.fit.level];
  const [six, many, own] = [[6, 6], [12, 12], [8, 8]].map((teams) => worded(1, 'core.tdm', { teams })) as [SetupParts, SetupParts, SetupParts];
  expect([say(six), say(own)]).toEqual([[16, 24, 24, 'fits'], [16, 24, 24, 'fits']]);
  expect(say(many).slice(0, 3)).toEqual([16, 24, 24]);
  expect(many.fit.level).toBe('crowded');
  // Never more than runs here; a squad has its largest size alone.
  expect(worded(1, 'core.zombies').suits).toBeNull();
});

it('+ looks used up exactly where pressing it is stopped: at the most players the map, the mode or this device takes', () => {
  const seen = new Set<string>();
  for (const max of [2, 7, 16, 24, 48, 64]) {
    for (const sizes of [[1, 1], [8, 8], [8, 7], [12, 4], [24, 24], [5, 5, 5], [5, 5, 6], [4, 4, 4, 4], [31, 31]]) {
      const cap = { max } as PlayerCap;
      const people = sizes.map(() => 0);
      const room = tabs.noRoom({ sizes, players: sizes.reduce((a, b) => a + b, 0), cap });
      const each = setTeamSize(sizes, 0, Math.max(...sizes) + 1, { people, cap, even: true });
      expect(room.each, `one more on each team, ${sizes.join(' v ')} of ${max}`).toBe(each.stopped !== null);
      for (const [i, size] of sizes.entries()) {
        const any = setTeamSize(sizes, i, size + 1, { people, cap, even: false });
        expect(room.any, `one more on team ${i + 1}, ${sizes.join(' v ')} of ${max}`).toBe(any.stopped !== null);
      }
      seen.add(`${room.each} ${room.any}`);
    }
  }
  expect([...seen].sort()).toEqual(['false false', 'true false', 'true true']);
});

it("six sizes in one press: the largest that fit, the map's own always among them", () => {
  const offered = (most: number, own?: number[]) => tabs.sixTeamSizes(most, own).map((t) => t.join('v')).join(' ');
  expect(offered(64)).toBe('6v6 8v8 12v12 16v16 24v24 32v32');
  expect(offered(48)).toBe('4v4 6v6 8v8 12v12 16v16 24v24');
  expect(offered(13)).toBe('1v1 2v2 4v4 6v6');
  // The map's own size takes the place of the smallest, unless there is room.
  expect(offered(48, [8, 8])).toBe('4v4 6v6 8v8 12v12 16v16 24v24');
  expect(offered(48, [2, 2])).toBe('2v2 6v6 8v8 12v12 16v16 24v24');
  expect(offered(48, [10, 10])).toBe('6v6 8v8 10v10 12v12 16v16 24v24');
  expect(offered(48, [5, 5, 5, 5])).toBe('6v6 8v8 5v5v5v5 12v12 16v16 24v24');
  expect(offered(12, [3, 3])).toBe('1v1 2v2 3v3 4v4 6v6');
});

it('a number and what it counts stay on one line, in the words they came in', () => {
  const kept = (text: string) => parts.counted(text).flatMap((p) => (typeof p === 'string' ? [] : [p.textContent]));
  expect(kept('Team Deathmatch · 8v8 · 15 bots · Normal · 120 points · 15 min')).toEqual(['15 bots', '120 points', '15 min']);
  expect(kept('Made for 4–16 players, 1,200 pieces, 45 % of them glass.')).toEqual(['4–16 players', '1,200 pieces', '45 %']);
  expect(kept('No presets yet.')).toEqual([]);
  for (const text of ['Hosted for friends.', '16 players in all, 1 of them you: 2', '15 min', '']) expect(parts.note(text).textContent).toBe(text);
});

it('what Offline, Host online and Spectate say about themselves shows over them, clear of the page’s foot', () => {
  const foot = (off: string | null) =>
    tabs.setupWhere(
      { online: false, where: { tips: { offline: 'Alone', online: 'With friends' }, off, set: none }, watch: { on: false, off: null, tip: 'Watch', set: none }, note: null, refused: null, start: { press: none, tip: '' } } as unknown as FootParts,
    ).where as unknown as El;
  for (const off of [null, 'Not with three on one screen']) {
    const said = (foot(off).all() as El[]).filter((e) => e.dataset.tip);
    expect(said.map((e) => [e.id, e.dataset.tipSide])).toEqual([['arcade-offline', 'above'], ['arcade-host', 'above'], ['arcade-spectate', 'above']]);
  }
});

it('a setup kept by name: the line for the name shuts and the button that asked for it has the focus again; it stays open where nothing can be kept', () => {
  const kept: string[] = [];
  let keeps = false;
  const state = { card: { team: null }, naming: false, folds: { open: () => false, set: none } };
  const keep = (name: string) => (keeps && (kept.push(name), draw()), keeps);
  const p = {
    s: { mode: 'core.tdm' }, team: true, sizes: [8, 8], players: 16, ends: ['120 points'], map: { metadata: { name: 'Sandgate' } }, bots: { skillLabel: 'Normal' }, party: new El('div'), playlist: null,
    saved: { name: '', fallback: 'Sandgate TDM', items: [], keep },
  } as unknown as SetupParts;
  const draw = () => body.replaceChildren(...(tabs.presetsPane(p, state) as unknown as El[]));
  const at = (id: string) => body.querySelector(`#${id}`)!;
  const line = () => body.querySelector('.s-naming')!;
  vi.spyOn(page, 'getElementById').mockImplementation(((id: string) => at(id)) as never);
  draw();
  expect(line().hidden).toBe(true);
  at('setup-keep').click();
  expect([line().hidden, page.activeElement === at('setup-save-name')]).toEqual([false, true]);
  at('setup-save-name').value = 'Three way';
  // This browser keeps nothing: the name typed stays, to try again.
  at('setup-save').click();
  expect([kept, line().hidden, state.naming, at('setup-save-name').value]).toEqual([[], false, true, 'Three way']);
  keeps = true;
  at('setup-save-name').dispatch('keydown', { key: 'Enter', preventDefault: none });
  expect([kept, line().hidden, page.activeElement === at('setup-keep')]).toEqual([['Three way'], true, true]);
  vi.restoreAllMocks();
});

/** The front end on Match Setup with these maps to pick from, for Change Mode; `saved`: the setups it keeps. */
const menuWith = (maps: ArcadeMap[], saved: string[] = []) => {
  const menu = Object.assign(Object.create(screens), {
    root: { hidden: false },
    screen: 'play',
    maps,
    setup: mapDefaultSetup('sandgate', ['core.tdm'], 15, 'normal'),
    starting: { leave: none },
    listedMaps: () => maps,
    unlockLock: () => null,
    hostLock: () => null,
    followSkill: none,
    player: () => ({ name: 'Player', level: 1, picture: Promise.resolve(''), open: none }),
    device: () => ({ max: 64, name: 'this device' }),
    saveSetup: () => saved.push(`${menu.setup.mode} on ${menu.setup.map}`),
    refreshSetup: vi.fn(),
  });
  front.go('play');
  return Object.assign(menu, { setupView: view });
};

/** Match Setup's page as the menu itself fills it: the maps, their lists, the search and the filters; its settings are left out. */
const listing = (maps: ArcadeMap[], browse: object = {}) => {
  const menu = Object.assign(Object.create(screens), {
    root: body,
    body,
    screen: 'play',
    maps,
    look: playing,
    mapTab: 'all',
    mapQuery: '',
    folds: new Set(),
    setupTab: 'match',
    browse: { sort: 'name', view: 'grid', favs: [], modes: [], recent: [], kind: 'custom', ...browse },
    setup: mapDefaultSetup('sandgate', ['core.tdm'], 15, 'normal'),
    screenGone: new AbortController(),
    live: { portraits: { get: () => Promise.resolve('') } },
    player: () => ({ name: 'Player', level: 1, picture: Promise.resolve(''), open: none }),
    starting: { leave: none },
    hostLock: () => null,
    saveSetup: none,
    fillSetup: none,
    refreshSetup: none,
  });
  body.replaceChildren(menu.arcade() as El);
  const at = (id: string) => body.querySelector(`#map-list-${id}`)!;
  return {
    menu,
    at,
    tiles: () => body.querySelector('#map-cards')!.querySelectorAll('.map-card').map((t) => t.dataset.map),
    /** Each list as its button says it, the one that is on with a star behind it. */
    lists: () => ['all', 'favs', 'recent'].map((id) => `${at(id).textContent}${at(id).getAttribute('aria-pressed') === 'true' ? '*' : ''}`),
  };
};
const FOUR = ['sandgate', 'old_quarry', 'iron_tide', 'neon_spire'].map((k) => ({ ...map(k), blurb: '', metadata: { ...map(k).metadata, recommendedPlayers: { min: 2, max: 16 } } })) as unknown as ArcadeMap[];

it('All, Favourites and Recent stand over the maps with how many each has; a press lists them and the button keeps the focus', () => {
  const { at, tiles, lists, menu } = listing(FOUR, { favs: ['neon_spire'], recent: ['old_quarry', 'sandgate'] });
  expect([lists(), tiles().length]).toEqual([['All4*', 'Favourites1', 'Recent2'], 4]);
  const favs = at('favs');
  favs.focus();
  favs.click();
  expect([lists(), tiles(), body.querySelector('#map-count')!.textContent]).toEqual([['All4', 'Favourites1*', 'Recent2'], ['neon_spire'], '1 of 4']);
  expect([page.activeElement === favs, at('favs') === favs, favs.getAttribute('aria-label')]).toEqual([true, true, 'Favourites: 1 map']);
  // (The filter's sign counts what only its window holds: this list stands in plain sight.)
  const sign = () => [body.querySelector('#map-filter')!.getAttribute('aria-label'), body.querySelector('#map-filter')!.classList.contains('on')];
  expect(sign()).toEqual(['Filter maps', false]);
  // (A list as they were played, newest first, whatever the sort.)
  at('recent').click();
  expect(tiles()).toEqual(['old_quarry', 'sandgate']);
  // The star on a map changes its list's number at once.
  body.querySelector('[data-map="sandgate"]')!.querySelector('.card-fav')!.dispatch('click', { stopPropagation: none, preventDefault: none });
  expect(lists()).toEqual(['All4', 'Favourites2', 'Recent2*']);
  // What is searched for, and the modes ticked in the Filter window, narrow every list.
  const search = body.querySelector('#map-search')!;
  search.value = 'sand';
  search.dispatch('input');
  expect([lists(), tiles()]).toEqual([['All1', 'Favourites1', 'Recent1*'], ['sandgate']]);
  // The sectors of Story have no such lists: from there each one leads back to the maps.
  menu.browse.kind = 'story';
  search.value = '';
  menu.mapQuery = '';
  body.replaceChildren(menu.arcade() as El);
  expect([lists(), body.querySelector('.d-seek')!.hidden]).toEqual([['All4', 'Favourites2', 'Recent2'], true]);
  at('recent').click();
  expect([menu.browse.kind, lists(), tiles().length, body.querySelector('.d-seek')!.hidden]).toEqual(['custom', ['All4', 'Favourites2', 'Recent2*'], 2, false]);
  // (Mine and the modes ticked are the window's alone.)
  Object.assign(menu, { mapTab: 'mine', browse: { ...menu.browse, modes: ['core.tdm'] } });
  body.replaceChildren(menu.arcade() as El);
  expect(sign()).toEqual(['Filter maps: 2 on', true]);
});

it('LB and RB step the lists over the maps: from a map or a list the ring goes to the first one listed, from elsewhere it stays', () => {
  const { menu, at, tiles, lists } = listing(FOUR, { favs: ['neon_spire', 'iron_tide'], recent: ['old_quarry'] });
  menu.setupView.open('maps');
  const first = () => body.querySelector('#map-cards')!.querySelector('.map-card');
  first()!.focus();
  menu.padPlay(PAD.rb);
  expect([lists().at(1), tiles(), page.activeElement === first()]).toEqual(['Favourites2*', ['iron_tide', 'neon_spire'], true]);
  menu.padPlay(PAD.rb);
  expect([lists().at(2), tiles()]).toEqual(['Recent1*', ['old_quarry']]);
  menu.padPlay(PAD.rb);
  expect(lists()[0]).toBe('All4*');
  at('favs').focus();
  menu.padPlay(PAD.lb);
  expect([lists().at(2), page.activeElement === first()]).toEqual(['Recent1*', true]);
  const filter = body.querySelector('#map-filter')!;
  filter.focus();
  menu.padPlay(PAD.lb);
  expect([lists().at(1), page.activeElement === filter]).toEqual(['Favourites2*', true]);
});

it('a list without maps takes the ring itself, and the d-pad finds it there', () => {
  const { menu, at, tiles, lists } = listing(FOUR);
  menu.setupView.open('maps');
  const first = () => body.querySelector('#map-cards')!.querySelector('.map-card');
  first()!.focus();
  menu.padPlay(PAD.rb);
  expect([lists().at(1), tiles(), page.activeElement === at('favs')]).toEqual(['Favourites0*', [], true]);
  // (The ring went with a card that is gone, as when the last favourite's star is put out.)
  at('favs').blur();
  menu.padPlay(PAD.down);
  expect(page.activeElement === at('favs')).toBe(true);
  menu.padPlay(PAD.rb);
  expect([lists().at(2), page.activeElement === at('recent')]).toEqual(['Recent0*', true]);
  menu.padPlay(PAD.rb);
  expect([lists().at(0), page.activeElement === first()]).toEqual(['All4*', true]);
});

it('one part stands over the page at a time; back and Escape shut it, or show the page again over its picture, before they leave', () => {
  const { menu } = listing(FOUR);
  const v = menu.setupView as MatchSetupView;
  const shown = () => ['#match-setup', '#map-browse'].map((id) => !body.querySelector(id)!.hidden);
  expect([v.opened(), shown(), v.shut()]).toEqual([null, [false, false], false]);
  v.open('setup');
  expect(shown()).toEqual([true, false]);
  v.open('maps');
  expect([v.opened(), shown()]).toEqual(['maps', [false, true]]);
  menu.back = vi.fn();
  menu.padPlay(PAD.b);
  expect([v.opened(), menu.back.mock.calls.length]).toEqual([null, 0]);
  body.querySelector('#setup-expand')!.click();
  menu.padPlay(PAD.b);
  expect([v.root.classList.contains('d-bare'), menu.back.mock.calls.length]).toEqual([false, 0]);
  menu.padPlay(PAD.b);
  expect(menu.back.mock.calls.length).toBe(1);
});

it('the maps beside the one picked stand in the list’s order; left and right pick the next one, past what is locked and round its end', () => {
  const { menu } = listing(FOUR);
  const line = () => (body.querySelector('#setup-near')!.children as El[]).map((t) => `${t.dataset.near}${t.getAttribute('aria-pressed') === 'true' ? '*' : ''}`);
  expect(line()).toEqual(['iron_tide', 'neon_spire', 'old_quarry', 'sandgate*']);
  menu.hostLock = (m: ArcadeMap) => (m.key === 'neon_spire' ? 'Win it in Story' : null);
  menu.lockHint = () => null;
  menu.nearBy();
  menu.setupView.stepMap(1);
  expect(line()).toEqual(['iron_tide*', 'neon_spire', 'old_quarry', 'sandgate']);
  menu.setupView.stepMap(1);
  expect(line()[2]).toBe('old_quarry*');
  menu.setupView.stepMap(-1);
  expect(line()[0]).toBe('iron_tide*');
  expect(body.querySelectorAll('#map-cards .map-card').filter((t) => t.classList.contains('on')).map((t) => t.dataset.map)).toEqual(['iron_tide']);
});

it('a map with a long name has its short one on a small card too, and is read out whole', () => {
  const whole = "St. Jasper's Military Academy";
  const st = { ...FOUR[0]!, key: 'st_johns', metadata: { ...FOUR[0]!.metadata, id: 'st_johns', name: whole } } as unknown as ArcadeMap;
  listing([...FOUR, st]);
  const card = (body.querySelector('#setup-near')!.children as El[]).find((t) => t.dataset.near === 'st_johns')!;
  expect([card.querySelector('.d-short')!.textContent, card.querySelectorAll('b span').at(-1)!.textContent, card.getAttribute('aria-label')]).toEqual(["St. Jasper's", whole, whole]);
  expect(body.querySelectorAll('#setup-near .d-short').length).toBe(1);
});

it('a mode the map picked can’t play takes the match to a map that can, in that mode, though that map’s own matches are another', async () => {
  const defaults = { mode: 'core.tdm', scoreLimit: 90, minutes: 25 } as ArcadeMap['defaults'];
  const maps = [map('sandgate'), { ...map('old_quarry'), modes: ['core.tdm', 'core.ctf'], bots: 11, defaults }] as ArcadeMap[];
  const saved: string[] = [];
  const menu = menuWith(maps, saved);
  menu.changeMode();
  const page = await vi.waitFor(() => (view.root as unknown as El).querySelector('#mode-browser') ?? Promise.reject(new Error('not open yet')));
  page.querySelector('#arcade-mode-ctf')!.click();
  expect([menu.setup.map, saved]).toEqual(['sandgate', []]);
  page.querySelector('#mode-take')!.click();
  expect(menu.setup).toMatchObject({ map: 'old_quarry', mode: 'core.ctf', bots: 11, minutes: 25, scoreAuto: true });
  expect([saved.at(-1), menu.refreshSetup.mock.calls.length, menu.modePage]).toEqual(['core.ctf on old_quarry', 1, null]);
});

it('Change Mode pressed again before the browser says that it is shut: one page, and a controller’s presses stay with it', async () => {
  const menu = menuWith([map('sandgate')]);
  const pages = () => (view.root as unknown as El).querySelectorAll('#mode-browser');
  const shown = () => vi.waitFor(() => pages().find((p) => p.open) ?? Promise.reject(new Error('not open yet')));
  menu.changeMode();
  const old = await shown();
  old.open = false;
  menu.changeMode();
  const now = await shown();
  expect([now === old, pages().length]).toEqual([false, 1]);
  old.dispatch('close');
  expect(menu.modePage?.pad(PAD.right)).toBe(true);
  now.close();
  expect([pages().length, menu.modePage]).toEqual([0, null]);
});

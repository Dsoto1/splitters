import { getEventListeners } from 'node:events';
import { readFileSync } from 'node:fs';
import { setTeamSize, type GameMode, type MapDocument, type MatchSetup, type PlayerCap } from '@tiletrigger/shared';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { ArcadeMap, FootParts, FrontEnd, SetupParts } from '../src/frontend/frontEnd.ts';
import type { MatchSetupView } from '../src/frontend/design/matchSetup.ts';
import { setCouchSeats } from '../src/couchSeats.ts';
import { mapDefaultSetup } from '../src/frontend/quickPlay.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, made, media, page, pageDom, win } from './pageDom.ts';

/** Match Setup's page beyond its looks: what it leaves behind as it goes, what it says while a map loads, how often it starts (design/matchSetup.ts, frontEnd.ts). */

const listening = (to: EventTarget, type: string) => getEventListeners(to, type).length;
const none = () => undefined;
pageDom();

const map = (name: string) => ({ key: name, metadata: { id: name, name, author: 'Somebody' }, modes: ['core.tdm'] }) as unknown as ArcadeMap;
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
      character: { name: 'Ash', picture, open: none },
      tabs: [{ id: 'match', label: 'Match', pane: 'setup-pane-match' }],
      tab: () => 'match',
      openTab: none,
      redraw,
      gone: front.screenGone.signal,
      scroll: { at: () => 0, to: scrolled },
      folds: { open: () => false, set: none },
      query: '',
      favourite: { on: () => false, flip: none },
    });
    return view.root;
  };
  front = Object.assign(Object.create(FrontEnd.prototype), {
    root: { hidden: false },
    body,
    footer: { dataset: {} },
    footerHints: new El('div'),
    live: { scene: { setLook: none, setShot: none, cover: none, setLoadBar: none } },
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
  expect(listening(media, 'change')).toBe(1);
  media.dispatchEvent(new Event('change'));
  expect(redraw).toHaveBeenCalledTimes(1);
  front.go('home');
  expect(listening(media, 'change')).toBe(0);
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

it('nothing of the last map is left while the next one loads: what kept it from starting, and on a phone its teams under the setup', () => {
  front.go('play');
  const under = made.filter((e) => e.id === 'setup-under').at(-1)!;
  (view.panel as unknown as El).parent!.append(under);
  const refused = { start: { press: none, tip: '' }, refused: 'Reach level 5 to host on this map.' } as unknown as FootParts;
  const starts = ['arcade-start', 'setup-peek-start'].map((id) => tabs.startButton(refused, '8 v 8', 'Vinefall Sanctum', id));
  const says = () => starts.map((b) => [b.classList.contains('off'), b.getAttribute('aria-disabled'), b.getAttribute('aria-describedby')]);
  view.panel.append(starts[0]!);
  view.root.querySelector('#setup-bar')!.append(starts[1]!);
  expect(says()).toEqual(Array(2).fill([true, 'true', 'arcade-refused']));
  view.loading(map('Sand Gate'), true);
  expect(says()).toEqual(Array(2).fill([false, null, null]));
  expect(view.root.querySelectorAll('#setup-under').length).toBe(0);
});

it('a map from the hub says so on its picture, and is by whoever listed it there, whatever its file says', () => {
  front.go('play');
  const by = (m: ArcadeMap, author: string) => ({ ...m.metadata, author });
  const says = () => ['.d-tag', '.d-by'].map((c) => view.root.querySelector(c)!.textContent);
  const yard = map('Pick Yard');
  view.loading({ ...yard, contentHash: 'sha256:0', metadata: by(yard, 'Marigold'), map: { metadata: by(yard, 'Tile Trigger') } } as unknown as ArcadeMap, true);
  expect(says()).toEqual(['Community map', 'Map by Marigold']);
  view.loading(map('Sand Gate'), true);
  expect(says()).toEqual(['Selected map', 'Map by Somebody']);
});

it('while the next map loads the setup keeps its place: where it was scrolled, and on a phone how long the page is', () => {
  front.go('play');
  const panel = view.panel as unknown as El;
  const own = made.filter((e) => e.classList.contains('setup-body')).at(-1)!;
  const under = made.filter((e) => e.id === 'setup-under').at(-1)!;
  const from = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ left: 12, width: 366, top, bottom, height: bottom - top }) });
  panel.append(own);
  panel.parent!.append(under);
  Object.assign(panel, from(515, 1102));
  Object.assign(under, from(1114, 1157));
  own.scrollTop = 205;
  const next = { ...map('Iron Coast'), load: () => new Promise(none) };
  const page = Object.assign(front as unknown as { refreshSetup(): void; showSetupTab(tab: string): void; setupScroll: number }, { setupPanel: view.panel, setupView: view, currentMap: () => next });
  for (let picked = 0; picked < 2; picked++) {
    page.refreshSetup();
    expect(panel.textContent).toContain('Loading Iron Coast…');
    expect(panel.style).toMatchObject({ '--d-was': '587px', '--d-besides': '55px' });
    // (As in a browser: a box with one line in it has nothing to scroll, and the panel would be short without what is kept.)
    for (const b of panel.querySelectorAll('.setup-body')) b.scrollTop = 0;
    Object.assign(panel, from(515, 716));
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

/** A setup on Sandgate as the menu words it with `here` at the screen (in the pause menu's Host tab: Match Setup has the same words). */
const worded = (here: number, mode: GameMode, more: Partial<MatchSetup> = {}): SetupParts => {
  const doc = JSON.parse(readFileSync(new URL('../../../maps/sandgate.json', import.meta.url), 'utf8')) as MapDocument;
  const entry = { ...map('sandgate'), metadata: doc.metadata, bots: 15, map: doc };
  const setup = { ...mapDefaultSetup('sandgate', [mode], 15, 'normal', mode), ...more };
  setCouchSeats(here);
  const p = Object.assign(Object.create(screens), { maps: [entry], evenTeams: true, pause: { setup, entry, max: 24 } }).setupParts(entry, doc, controls.TODAYS_KIT);
  setCouchSeats(1);
  return p;
};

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

it('what Offline, Host online and Spectate say about themselves shows over them: Start match lies right under them', () => {
  const foot = (off: string | null) =>
    tabs.setupFoot(
      { online: false, where: { tips: { offline: 'Alone', online: 'With friends' }, off, set: none }, watch: { on: false, off: null, tip: 'Watch', set: none }, note: null, refused: null, start: { press: none, tip: '' } } as unknown as FootParts,
      '8v8',
      'Sandgate',
    ) as unknown as El;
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

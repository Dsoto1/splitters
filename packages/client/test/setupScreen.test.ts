import { getEventListeners } from 'node:events';
import { readFileSync } from 'node:fs';
import { setTeamSize, type MapDocument, type PlayerCap } from '@tiletrigger/shared';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { ArcadeMap, FootParts, FrontEnd, SetupParts } from '../src/frontend/frontEnd.ts';
import type { MatchSetupView } from '../src/frontend/design/matchSetup.ts';
import { mapDefaultSetup } from '../src/frontend/quickPlay.ts';
import { FakeElement } from './fakeDom.ts';

/** Match Setup's page beyond its looks: what it leaves behind as it goes, what it says while a map loads, how often it starts (design/matchSetup.ts, frontEnd.ts). */

/** fakeDom's element with what the page asks beyond it: ids, attributes, simple selectors, a place in the page, windows. */
class El extends FakeElement {
  id = '';
  style: Record<string, unknown> = { setProperty: (k: string, v: string) => (this.style[k] = v) };
  private attrs = new Map<string, string>();
  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
  }
  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }
  removeAttribute(k: string): void {
    this.attrs.delete(k);
  }
  querySelectorAll(s: string): El[] {
    return (this.all() as El[]).filter((e) => (s[0] === '.' ? e.classList.contains(s.slice(1)) : s[0] === '#' ? e.id === s.slice(1) : e.tagName === s));
  }
  override querySelector(s = ''): El | null {
    return this.querySelectorAll(s)[0] ?? null;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 640, height: 360 };
  }
  prepend(e: El): void {
    e.parent = this;
    this.children.unshift(e);
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  get isConnected(): boolean {
    return this.parent ? this.parent.children.includes(this) && (this.parent as El).isConnected : this === body;
  }
  showModal(): void {}
  close(): void {
    this.dispatch('close');
  }
}
const body: El = new El('div');
/** The window, and its question whether it is as narrow as a phone held upright: who listens to them can be counted. */
const win = new EventTarget();
const media = new EventTarget();
const listening = (to: EventTarget, type: string) => getEventListeners(to, type).length;
const none = () => undefined;
/** Every element made, also those not in the page (yet). */
const made: El[] = [];

vi.stubGlobal('document', { createElement: (t: string) => (made.push(new El(t)), made.at(-1)!), createElementNS: (_: string, t: string) => new El(t), getElementById: () => null, activeElement: null });
vi.stubGlobal('HTMLElement', El);
vi.stubGlobal('window', win);
vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
vi.stubGlobal('removeEventListener', win.removeEventListener.bind(win));
vi.stubGlobal('innerHeight', 900);
vi.stubGlobal('requestAnimationFrame', none);
vi.stubGlobal('matchMedia', () => media);

const map = (name: string) => ({ key: name, metadata: { id: name, name, author: 'Somebody' }, modes: ['core.tdm'] }) as unknown as ArcadeMap;
const redraw = vi.fn();
const scrolled = vi.fn();
let view: MatchSetupView;
/** The front end with what going from screen to screen touches; its Match Setup is the page's frame, without the maps and the settings. */
let front: { go(screen: 'home' | 'play'): void; screenGone: AbortController } & Pick<FrontEnd, 'mapsChanged'>;
let screens: typeof FrontEnd.prototype;
let sheetOver: typeof import('../src/frontend/design/mapSheet.ts').mapSheet;
let tabs: typeof import('../src/frontend/design/setupTabs.ts');
let parts: typeof import('../src/frontend/design/parts.ts');

beforeAll(async () => {
  const { FrontEnd } = await import('../src/frontend/frontEnd.ts');
  screens = FrontEnd.prototype;
  const { matchSetup } = await import('../src/frontend/design/matchSetup.ts');
  sheetOver = (await import('../src/frontend/design/mapSheet.ts')).mapSheet;
  tabs = await import('../src/frontend/design/setupTabs.ts');
  parts = await import('../src/frontend/design/parts.ts');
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
    scene: { setLook: none, setShot: none, setLoadBar: none },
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

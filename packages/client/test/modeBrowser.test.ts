import { existsSync, readFileSync } from 'node:fs';
import { loadMap, MENU_MODES, playableModes, type GameMode } from '@tiletrigger/shared';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { ModeBrowser, ModeBrowserOptions } from '../src/frontend/design/modeBrowser.ts';
import { modeName } from '../src/frontend/design/modeFamilies.ts';
import type { ArcadeMap } from '../src/frontend/frontEnd.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, page as doc, pageDom } from './pageDom.ts';

/** Change Mode (design/modeBrowser.ts): its table of modes, and that looking changes nothing while taking gives a match that can be played. */

pageDom();
let browser: typeof import('../src/frontend/design/modeBrowser.ts');
beforeAll(async () => {
  browser = await import('../src/frontend/design/modeBrowser.ts');
}, 60000);

const map = (key: string, ...modes: GameMode[]) => ({ key, modes, metadata: { id: key, name: key.replace(/_/g, ' '), author: '' } }) as unknown as ArcadeMap;
const MAPS = [map('sandgate', 'core.tdm', 'core.deathmatch', 'core.roulette'), map('old_quarry', 'core.ctf', 'core.tdm'), map('qasr_medina', 'core.ctf'), map('sushi_belt_sumo', 'core.discs', 'core.deathmatch')];
const take = vi.fn();
const closed = vi.fn();
let ways: ModeBrowser;
let page: El;
const open = (o: Partial<ModeBrowserOptions> = {}) => {
  ways = browser.modeBrowser({ host: body as unknown as HTMLElement, home: vi.fn(), player: { name: 'Player', level: 1, picture: Promise.resolve(''), open: vi.fn() }, mode: 'core.tdm', map: MAPS[0]!, maps: MAPS, open: () => true, lock: () => null, about: () => 'At length.', take, closed, ...o });
  page = body.querySelector('#mode-browser')!;
};
const at = (id: string) => page.querySelector(`#${id}`)!;
const tile = (mode: GameMode) => at(`arcade-mode-${mode.replace('core.', '')}`);
const shown = () => page.querySelectorAll('.d-tile').filter((t) => !t.hidden);
/** The mode lit, and what the card says about it. */
const lit = () => {
  const on = page.querySelectorAll('.d-tile').filter((t) => t.classList.contains('on'));
  expect(on.length).toBe(1);
  expect(on[0]!.getAttribute('aria-checked')).toBe('true');
  expect(at('mode-name').getAttribute('aria-label')).toBe(modeName(on[0]!.dataset.mode as GameMode));
  return on[0]!.dataset.mode;
};
const key = (k: string, target: El, repeat = false) => page.dispatch('keydown', { key: k, code: k, target, repeat, preventDefault: vi.fn() });

beforeEach(() => {
  body.replaceChildren();
  doc.activeElement = null;
  take.mockClear();
  closed.mockClear();
});

it('every mode of the menu once, each in a group that is shown, with the picture of a shipped map that plays it', () => {
  expect(browser.MODES.map((m) => m.mode).sort()).toEqual([...MENU_MODES].sort());
  for (const m of browser.MODES) {
    const file = (path: string) => new URL(`../${path}`, import.meta.url);
    const r = loadMap(JSON.parse(readFileSync(file(`../../maps/${m.map}.json`), 'utf8')));
    expect(r.ok && !r.map.metadata.testOnly && playableModes(r.map), `${m.map} plays ${m.mode}`).toContain(m.mode);
    for (const picture of [`public/maps/cards/${m.map}.webp`, `public/maps/shots/${m.map}.jpg`]) expect(existsSync(file(picture)), picture).toBe(true);
  }
  open();
  const groups = page.querySelectorAll('.d-filter').slice(1);
  const seen = groups.flatMap((g) => {
    g.click();
    expect(shown().length, g.textContent).toBeGreaterThan(0);
    return shown().map((t) => t.dataset.mode);
  });
  expect(seen.sort()).toEqual([...MENU_MODES].sort());
});

it('the map a mode is played on: the one picked, else the one on its picture, else one that is open, else one to unlock', () => {
  const ctf = browser.MODES.find((m) => m.mode === 'core.ctf')!;
  const on = (picked: ArcadeMap, open: (m: ArcadeMap) => boolean, maps = MAPS) => browser.mapFor(ctf, picked, maps, open)?.key ?? null;
  expect(on(MAPS[1]!, () => true)).toBe('old_quarry');
  expect(on(MAPS[0]!, () => true)).toBe('qasr_medina');
  expect(on(MAPS[0]!, (m) => m.key !== 'qasr_medina')).toBe('old_quarry');
  expect(on(MAPS[0]!, () => false)).toBe('old_quarry');
  expect(on(MAPS[0]!, () => true, [MAPS[0]!])).toBe(null);
});

it('opens on the setup’s mode with the focus on it; looking at others and leaving changes nothing', () => {
  open();
  expect(lit()).toBe('core.tdm');
  expect(doc.activeElement).toBe(tile('core.tdm'));
  tile('core.roulette').click();
  expect(lit()).toBe('core.roulette');
  key('ArrowRight', tile('core.roulette'));
  expect(lit()).toBe('core.discs');
  key('ArrowRight', tile('core.discs'));
  expect(lit()).toBe('core.deathmatch');
  ways.pad(PAD.b);
  expect([take.mock.calls.length, closed.mock.calls.length, body.querySelector('#mode-browser')]).toEqual([0, 1, null]);
  // (Gone: the controller has the page under it again.)
  expect(ways.pad(PAD.b)).toBe(false);
});

it('the mode lit is taken by the main button, by Enter on it and by a controller’s A: on the map picked where that one plays it', () => {
  for (const press of [() => at('mode-take').click(), () => key('Enter', tile('core.deathmatch')), () => ways.pad(PAD.a), () => at('mode-peek-take').click()]) {
    open();
    tile('core.deathmatch').focus();
    press();
    expect(take.mock.calls).toEqual([['core.deathmatch', MAPS[0]]]);
    expect(body.querySelector('#mode-browser')).toBe(null);
    take.mockClear();
  }
  // The Enter that opened the page, still held down, takes nothing; the mode the setup has already changes nothing.
  open();
  key('Enter', tile('core.tdm'), true);
  expect(page.isConnected).toBe(true);
  key('Enter', tile('core.tdm'));
  expect(page.isConnected).toBe(false);
  expect(take).not.toHaveBeenCalled();
});

it('a mode the map picked can’t play says so, and where the match goes', () => {
  open();
  tile('core.ctf').click();
  expect(at('mode-words').textContent).toContain('sandgate doesn’t play it. The match moves to qasr medina');
  expect(at('mode-take').getAttribute('aria-label')).toBe('Match setup with Capture the Flag on qasr medina');
  at('mode-take').click();
  expect(take.mock.calls).toEqual([['core.ctf', MAPS[2]]]);
  // None here plays it: it can't be taken.
  open();
  tile('core.zombies').click();
  expect(at('mode-words').textContent).toContain('No map here plays it.');
  take.mockClear();
  at('mode-take').click();
  expect([take.mock.calls.length, page.isConnected]).toEqual([0, true]);
});

it('a mode still to unlock says how it opens and can’t be taken, but the one the setup has can be kept', () => {
  const lock = (m: GameMode) => (m === 'core.discs' ? 'Reach level 5 to unlock Disc Arena.' : null);
  open({ lock });
  tile('core.discs').click();
  expect(tile('core.discs').getAttribute('aria-label')).toBe('Disc Arena, locked');
  expect(at('mode-words').textContent).toContain('Reach level 5 to unlock Disc Arena. Joining a match playing it works.');
  expect([at('mode-take').getAttribute('aria-disabled'), at('mode-take').getAttribute('aria-describedby')]).toEqual(['true', 'mode-words']);
  at('mode-take').click();
  key('Enter', tile('core.discs'));
  expect([take.mock.calls.length, page.isConnected]).toEqual([0, true]);
  page.close();
  open({ lock, mode: 'core.discs', map: MAPS[3]! });
  expect(at('mode-take').getAttribute('aria-disabled')).toBe('false');
  at('mode-take').click();
  expect([take.mock.calls.length, page.isConnected]).toEqual([0, false]);
});

it('a group without the mode lit looks at its first; with it, it stays: what is lit is always in view', () => {
  open();
  for (const [press, group, mode] of [[PAD.rb, 'combat', 'core.tdm'], [PAD.rb, 'objectives', 'core.ctf'], [PAD.lb, 'combat', 'core.deathmatch'], [PAD.lb, 'all', 'core.deathmatch'], [PAD.lb, 'arcade', 'core.roulette']] as const) {
    ways.pad(press);
    expect(page.querySelectorAll('.d-filter').filter((f) => f.getAttribute('aria-pressed') === 'true').map((f) => f.id)).toEqual([`mode-group-${group}`]);
    expect(lit()).toBe(mode);
    expect(shown().map((t) => t.dataset.mode)).toContain(mode);
    expect(doc.activeElement).toBe(tile(mode));
  }
});

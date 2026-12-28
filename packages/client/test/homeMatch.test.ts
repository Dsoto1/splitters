import { existsSync } from 'node:fs';
import { getLook } from '@tiletrigger/shared';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DirectMatch, HomeArt, HomePage } from '../src/frontend/design/home.ts';
import { CHARACTER_ART } from '../src/frontend/design/characterArt.generated.ts';
import { HOME_ART } from '../src/frontend/design/homeArt.generated.ts';
import type { ArcadeMap } from '../src/frontend/frontEnd.ts';
import { El, pageDom } from './pageDom.ts';

/**
 * Home's match one press away (frontEnd.ts `directMatch`): "Label a direct start with actual mode, opponents, size and map. Use Play Again only for a valid
 * replay." (the owner's master list on the redesign). What it says is what it starts.
 */
const kept = new Map<string, string>();
const map = (key: string, name: string, modes: string[], players = 16): ArcadeMap =>
  ({ key, metadata: { id: key, name, author: 'Tile Trigger', recommendedPlayers: { min: 2, max: players } }, modes, recommended: Object.fromEntries(modes.map((m) => [m, players])) }) as unknown as ArcadeMap;
const MAPS = [map('canyon', 'Canyon', ['core.tdm', 'core.deathmatch']), map('sandgate', 'Sandgate', ['core.tdm', 'core.ctf', 'core.koth']), map('disc_arena', 'Disc Arena', ['core.discs'], 8)];
const start = vi.fn();
const go = vi.fn();
const pick = vi.fn();
let locked: string | null = null;
let front: { maps: ArcadeMap[]; look: string; directMatch(): DirectMatch; homeArt(): HomeArt; home(): HTMLElement };

beforeAll(async () => {
  pageDom();
  vi.stubGlobal('__APP_VERSION__', '0.0.0');
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  const { FrontEnd } = await import('../src/frontend/frontEnd.ts');
  front = Object.assign(Object.create(FrontEnd.prototype) as typeof front, { maps: MAPS, hostLock: (m: ArcadeMap) => (m.key === locked ? 'Win it in Story first' : null), startQuick: start, pickMap: pick, go });
}, 60000);
beforeEach(() => {
  kept.clear();
  locked = null;
  front.maps = MAPS;
  for (const f of [start, go, pick]) f.mockClear();
});
const played = (o: object): void => void kept.set('tiletrigger.quickPlay', JSON.stringify(o));

describe('the match one press away', () => {
  it('before anything was played: the featured map in its first quick mode, against easy bots as a new player’s first matches are', () => {
    const m = front.directMatch();
    expect([m.id, m.tag, m.map, m.start, m.about]).toEqual(['featured-play', 'Featured map', 'Sandgate', 'Start Team Deathmatch', '8v8 · vs easy bots']);
    expect(m.tip).toBe('Team Deathmatch on Sandgate, 8v8 · vs easy bots');
    m.act();
    expect(start).toHaveBeenCalledWith('core.tdm', 'sandgate', false);
  });

  it('after a match: that one again, its mode, map and size as they were, the bots as good as they will be', () => {
    played({ mode: 'core.deathmatch', last: 'canyon', plays: 5, size: { players: 12 } });
    const m = front.directMatch();
    expect([m.id, m.tag, m.map, m.start, m.about]).toEqual(['home-again', 'Play again', 'Canyon', 'Start Deathmatch', '12 players · vs bots']);
    m.act();
    expect(start).toHaveBeenCalledWith('core.deathmatch', 'canyon', true);
  });

  it('a setup of one’s own again: its size and its bots, or that there are none', () => {
    const setup = { map: 'sandgate', mode: 'core.ctf', bots: 5, skill: 'hard', teams: [3, 3] };
    played({ mode: 'core.ctf', last: 'sandgate', plays: 5, size: { players: 6, teams: [3, 3] }, setup });
    expect(front.directMatch().about).toBe('3v3 · vs hard bots');
    played({ mode: 'core.ctf', last: 'sandgate', plays: 5, size: { players: 6, teams: [3, 3] }, setup: { ...setup, bots: 0 } });
    expect(front.directMatch().about).toBe('3v3 · no bots');
  });

  it('never says Play again of a match that can’t be: the map gone, without that mode now, or still locked', () => {
    for (const [last, mode] of [['a_map_gone', 'core.tdm'], ['canyon', 'core.ctf']]) {
      played({ mode, last, plays: 5 });
      expect([front.directMatch().id, front.directMatch().map]).toEqual(['featured-play', 'Sandgate']);
    }
    played({ mode: 'core.tdm', last: 'canyon', plays: 5 });
    expect(front.directMatch().id).toBe('home-again');
    locked = 'canyon';
    expect([front.directMatch().id, front.directMatch().about]).toEqual(['featured-play', '8v8 · vs bots']);
  });

  it('a map with none of the quick modes: it says so and opens Custom Match on it', () => {
    front.maps = [MAPS[2]!];
    const m = front.directMatch();
    expect([m.map, m.start, m.about]).toEqual(['Disc Arena', 'Set up a match', 'Your mode, bots and rules']);
    m.act();
    expect(start).not.toHaveBeenCalled();
    expect(pick).toHaveBeenCalledWith('disc_arena');
    expect(go).toHaveBeenCalledWith('play');
  });
});

describe('Quick Match’s choices on Home', () => {
  it('say whom a match is against as it is when they open: a new player’s first three against easy bots, then no more', () => {
    const page = Object.assign(Object.create(front) as { home(): HTMLElement; homePage: HomePage }, {
      look: 'core.tactical', homeEntries: [{ id: 'nav-go', label: 'Quick Match', sign: 'play', tip: '', group: 'play', act: () => undefined }], homeKept: { at: 0 }, quickOpen: false,
      accountState: () => ({ text: 'Guest', cls: 'guest' }), player: () => ({ name: 'Player 1', level: 1, picture: Promise.resolve('me.webp'), open: () => undefined }), quickChoices: () => [], homeNote: () => null,
    });
    const root = page.home() as unknown as El;
    const said = () => (page.homePage.quick(true), String(root.querySelector('#qp-sub')!.textContent));
    played({ mode: 'core.tdm', last: 'canyon', plays: 2 });
    expect(said()).toBe('A match against bots, on a map picked for you. Your first three are against Easy bots.');
    page.homePage.quick(false);
    played({ mode: 'core.tdm', last: 'canyon', plays: 3 });
    expect(said()).toBe('A match against bots, on a map picked for you.');
  });
});

describe('the painting Home stands on', () => {
  it('is the one of the character you play as, where they have one, else Balam’s; every one of them is there', () => {
    front.look = 'core.tactical';
    const balam = front.homeArt();
    expect(balam.name).toMatch(/^Balam/);
    const seen = new Set<string>();
    for (const look of Object.keys(CHARACTER_ART)) {
      front.look = look;
      const { src, name, face, beside } = front.homeArt();
      expect([face, beside]).toEqual([HOME_ART[look]!.face, HOME_ART[look]!.beside]);
      // (The same address as behind them in Characters: fetched once.)
      expect(src).toBe(`/art/characters/${CHARACTER_ART[look]!.backdrop}`);
      expect(name).toBe(getLook(look).name);
      expect(existsSync(new URL(`../public/${src.replace(/^\//, '')}`, import.meta.url)), src).toBe(true);
      seen.add(src);
    }
    expect(seen.size).toBe(Object.keys(CHARACTER_ART).length);
    expect(seen).toContain(balam.src);
  });

  it('is Balam’s while theirs doesn’t come: opened again, Home asks for theirs again, and you play as whom you picked all along', () => {
    const PICKED = 'core.medicautomaton';
    const asked: El[] = [];
    vi.stubGlobal('Image', class extends El {
      constructor() {
        super('img');
        asked.push(this);
      }
    });
    const portrait = vi.fn(() => Promise.resolve(''));
    Object.assign(front, { look: PICKED, homeEntries: [{ id: 'nav-go', label: 'Quick Match', sign: 'grid', tip: '', act: go, group: 'play' }], homeKept: { at: 0 }, quickOpen: false, accountState: () => ({ text: 'Guest', cls: 'guest' }), homeNote: () => null, portrait });
    kept.set('cs.look', PICKED);
    const src = (e: El) => (e as unknown as HTMLImageElement).src;
    const stands = (root: HTMLElement) => src((root as unknown as El).querySelector('.h-art img')!);
    const theirs = front.homeArt().src;
    const first = front.home();
    expect(stands(first)).toBe(theirs);
    (first as unknown as El).querySelector('.h-art img')!.dispatch('error');
    expect(stands(first)).toContain('core.aztecjaguar');
    for (const times of [1, 2]) {
      expect(stands(front.home())).toContain('core.aztecjaguar');
      expect(asked.map(src)).toEqual(Array(times).fill(theirs));
    }
    expect([front.look, kept.get('cs.look'), front.homeArt().src]).toEqual([PICKED, PICKED, theirs]);
    expect(portrait.mock.calls).toEqual(Array(3).fill([PICKED]));
    asked[1]!.dispatch('load');
    expect(stands(front.home())).toBe(theirs);
  });
});

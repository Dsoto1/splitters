/** The lead's look at Last Man Standing's pictures: the strip counts rounds, the death card goes while you watch, the feed's words stand apart, a phone's hint names its buttons, and whoever you watch wears no friend's marker. */
import { describe, expect, it, vi } from 'vitest';
import type { ScoreEntry } from '@tiletrigger/shared';
import { Hud } from '../src/game/hud.ts';
import { friendMarked } from '../src/game/ffaParty.ts';
import { CARD_WATCH_SECONDS, CardStay, watchHint } from '../src/game/spectatorCam.ts';

describe('the strip where the views meet', () => {
  it('counts rounds won where a match has more than one, kills otherwise', () => {
    const hud = Object.create(Hud.prototype, { rosterName: { value: () => 'Player 2' }, alive: { value: new Map([[1, true]]) } }) as Hud;
    const scores = [{ s: 1, k: 3, d: 0, o: 1 }] as unknown as ScoreEntry[];
    expect(hud.stripSeat(1, scores, '#fff', true).kills).toBe(1);
    expect(hud.stripSeat(1, scores, '#fff').kills).toBe(3);
    expect(hud.stripSeat(4, scores, '#fff', true).kills).toBe(0);
  });
});

describe('the death card in a mode of one life', () => {
  it('goes after a few seconds of watching, not counting the kill cam, and once a death', () => {
    const c = new CardStay();
    c.shown();
    for (let i = 0; i < 100; i++) expect(c.over(0.1, false)).toBe(false);
    let s = 0;
    while (!c.over(0.1, true)) s += 0.1;
    expect(s).toBeGreaterThan(CARD_WATCH_SECONDS - 0.3);
    expect(s).toBeLessThan(CARD_WATCH_SECONDS + 0.3);
    expect(c.over(10, true)).toBe(false);
    c.shown();
    expect(c.over(0.1, true)).toBe(false);
    expect(c.over(CARD_WATCH_SECONDS, true)).toBe(true);
  });
});

describe('the kill feed', () => {
  it('keeps the name and "fell" apart, where the line is laid out as boxes (a box drops a space it starts with)', () => {
    let html = '';
    const line = { set innerHTML(v: string) { html = v; }, get innerHTML() { return html; }, querySelector: () => null, style: {}, remove: () => {} };
    vi.stubGlobal('document', { createElement: () => line });
    vi.stubGlobal('window', { setTimeout: () => 0 });
    try {
      const hud = Object.create(Hud.prototype, { nameColor: { value: () => '#fff' }, feedName: { value: () => 'Goblina' }, feed: { value: { prepend: () => {} } }, trimFeed: { value: () => {} } }) as Hud;
      hud.kill(null, 1, 'core.fall', 0);
      expect(html).toContain('</span>\u00a0fell');
      hud.kill(null, 1, 'core.nothing', 0);
      expect(html).toContain('</span>\u00a0blew themselves up');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('the line under whom you watch', () => {
  const key = (a: string) => ({ specPrev: '←', specNext: '→', specCamera: 'Space', joinGame: 'J' })[a] ?? a;
  const s = { free: false, more: true, freeCam: true, joins: false, touch: false, key, move: 'WASD' };
  it('names the keys at a keyboard, and the buttons that are there on a phone', () => {
    expect(watchHint(s)).toBe('Click or ←/→: next player · Space: free camera');
    expect(watchHint({ ...s, touch: true })).toBe('◀ ▶: next player · Camera: free camera');
    expect(watchHint({ ...s, touch: true, free: true })).toBe('Camera: follow players');
    expect(watchHint({ ...s, touch: true, joins: true, more: false })).toBe('Camera: free camera · Join: join the game');
    expect(watchHint({ ...s, freeCam: false, more: false })).toBe('');
  });
});

describe("a friend's marker in a free-for-all", () => {
  it('is left out over whoever this screen watches, unless another of its players still plays', () => {
    const seat = (slot: number, plays: boolean, watches = -1) => ({ slot, plays, watches });
    expect(friendMarked(1, [seat(0, true)])).toBe(true);
    expect(friendMarked(1, [seat(0, false, 1)])).toBe(false);
    expect(friendMarked(1, [seat(0, false, 5)])).toBe(true);
    // Two and three views: the friend's own view never shows it, and the third may still need it.
    expect(friendMarked(1, [seat(0, false, 1), seat(1, true)])).toBe(false);
    expect(friendMarked(1, [seat(0, false, 1), seat(1, true), seat(2, true)])).toBe(true);
    expect(friendMarked(1, [seat(0, false, 1), seat(1, true), seat(2, false, 4)])).toBe(false);
  });
});

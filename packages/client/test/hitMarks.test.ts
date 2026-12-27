/**
 * Hit markers (GUNPLAY_SPEC §21, HIT-FEEDBACK 2026-12-27): a hit shows at once while the last kill's X still fades, only
 * the killing shot's own mark is left out, and every player on a shared screen has the same marks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FX_PROTECTED, POWERUP_DAMAGE_BIT, POWERUP_OVERDRIVE_BIT, type GameEvent } from '@tiletrigger/shared';
import { HitMarks, blockedSlots, protectedSlots } from '../src/game/hitMarks.ts';
import { Hud } from '../src/game/hud.ts';

const [ME, A, B, C] = [0, 3, 4, 5];
type Of<E extends GameEvent['e']> = Partial<Extract<GameEvent, { e: E }>>;
const shot = (hit: (number | null)[], more: Of<'shot'> = {}): GameEvent => ({ e: 'shot', s: ME, w: 'core.pistol', from: [0, 1, 0], to: hit.map(() => [0, 1, 5] as [number, number, number]), hit, ...more });
const late = (hit: number, more: Of<'impact'> = {}): GameEvent => ({ e: 'impact', s: ME, w: 'core.pistol', from: [0, 1, 0], to: [0, 1, 5], hit, ...more });
const kill = (victim: number, killer: number | null = ME, more: Of<'kill'> = {}): GameEvent => ({ e: 'kill', killer, victim, weapon: 'core.pistol', ...more });
const broke = (s: number): GameEvent => ({ e: 'hurt', a: 'armor', s, p: [0, 1, 5] });

const mark = () => {
  const on = new Set<string>();
  return { on, offsetWidth: 0, dataset: {} as Record<string, string>, classList: { add: (...c: string[]) => c.forEach((x) => on.add(x)), remove: (...c: string[]) => c.forEach((x) => on.delete(x)), contains: (c: string) => on.has(c) } };
};
const hud = () => {
  const [hit, kill, broke] = [mark(), mark(), mark()];
  const h = Object.create(Hud.prototype) as Hud;
  Object.defineProperty(h, 'marks', { value: new HitMarks() });
  for (const [k, value] of Object.entries({ hitmarker: hit, killmarker: kill, breakmarker: broke, emp: { out: false } })) Object.defineProperty(h, k, { value, writable: true });
  return { h, hit, kill, broke };
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a kill, then a hit on another', () => {
  it('120 ms later: the hit shows at once, and the kill still fades', () => {
    const { h, hit, kill } = hud();
    h.killConfirm(1);
    vi.advanceTimersByTime(120);
    h.hit('body');
    expect(hit.on.has('on')).toBe(true);
    expect([...hit.on]).not.toContain('kill');
    expect(kill.on.has('on')).toBe(true);
    vi.advanceTimersByTime(150);
    expect(hit.on.has('on')).toBe(false);
    expect(kill.on.has('on')).toBe(true);
    vi.advanceTimersByTime(150);
    expect(kill.on.has('on')).toBe(false);
  });
});

/** What each message puts on the crosshair of the player in slot `me`. */
function told(messages: GameEvent[][], { me = ME, guarded = [] as number[], step = 100 } = {}) {
  const m = new HitMarks();
  return messages.map((msg, i) => {
    for (const ev of msg) m.event(ev, me, (s) => guarded.includes(s));
    return m.take(i * step);
  });
}
const only = (hit: string | null) => ({ hit, broke: false, kill: 0 });

describe('what a message shows', () => {
  it('each kind of hit has its own mark', () => {
    expect(told([[shot([A])], [shot([A], { z: [1] })], [shot([A], { ar: 1 })], [shot([A], { z: [4] })], [shot([null])]])).toEqual([only('body'), only('head'), only('armor'), only('shield'), null]);
    expect(told([[shot([A])]], { guarded: [A] })).toEqual([only('shield')]);
  });

  it('the killing shot is told by the kill alone, whichever the match says first, a head too', () => {
    const dead = [{ hit: null, broke: false, kill: 1 }];
    for (const msg of [[shot([A], { z: [1] }), kill(A)], [kill(A), shot([A], { z: [1] })], [broke(A), kill(A), shot([A], { ar: 1 })]]) expect(told([msg])).toEqual(dead);
  });

  it('a hit on somebody else shows with the kill, or right after it', () => {
    expect(told([[shot([A], { q: 1 }), kill(A), shot([B], { q: 2 })]])).toEqual([{ hit: 'body', broke: false, kill: 1 }]);
    expect(told([[shot([A], { q: 1 }), kill(A)], [shot([B], { q: 2, z: [1] })]])).toEqual([{ hit: null, broke: false, kill: 1 }, only('head')]);
  });

  it('mixed pellets: one mark for the most that was hit; later ones only if they struck more', () => {
    expect(told([[shot([A, B, null, A], { z: [0, 1, 0, 2], ar: 1 })]])).toEqual([only('head')]);
    expect(told([[shot([A], { q: 7 })], [late(A, { q: 7 })], [late(A, { q: 7, z: 1 })], [late(A, { q: 7 })], [shot([A], { q: 8 })]])).toEqual([only('body'), null, only('head'), null, only('body')]);
    // One of two targets under spawn protection: what got past it is said.
    expect(told([[shot([A, B])]], { guarded: [A] })).toEqual([only('body')]);
  });

  it('a burst: every round its mark', () => {
    expect(told(Array.from({ length: 6 }, (_, i) => [shot([A], { q: i })]), { step: 67 })).toEqual(Array(6).fill(only('body')));
  });

  it('armour broken by a round of theirs, not by another\'s', () => {
    expect(told([[broke(A), shot([A], { ar: 1 })]])).toEqual([{ hit: 'armor', broke: true, kill: 0 }]);
    expect(told([[broke(B), shot([A], { ar: 1 })]])).toEqual([only('armor')]);
    // (A break is paired within its own message.)
    expect(told([[broke(A)], [shot([A], { ar: 1 })]])).toEqual([null, only('armor')]);
  });

  it('a blow, a blocked blow and a knock', () => {
    expect(told([[{ e: 'melee', s: ME, hit: A }], [{ e: 'melee', s: ME, hit: A, bl: 1 }], [{ e: 'knock', s: ME, t: A }], [{ e: 'melee', s: ME, hit: null }]])).toEqual([only('body'), only('shield'), only('body'), null]);
  });

  it('kills in a row count up for 4 s; a team kill, one\'s own death and another\'s kill are none', () => {
    expect(told([[kill(A)], [kill(B), kill(C)], [kill(A)]], { step: 3000 }).map((m) => m?.kill)).toEqual([1, 3, 3]);
    expect(told([[kill(A, ME, { tk: 1 })], [kill(ME)], [kill(A, B)], [kill(A, null)]])).toEqual([null, null, null, null]);
  });

  it('two, three and four on a screen: each sees their own, by the same rule', () => {
    const msg = [shot([A]), { ...shot([B], { ar: 1 }), s: 1 } as GameEvent, broke(B), kill(C, 2), { e: 'knock', s: 6, t: A } as GameEvent];
    expect([ME, 1, 2, 6].map((me) => told([msg], { me })[0])).toEqual([only('body'), { hit: 'armor', broke: true, kill: 0 }, { hit: null, broke: false, kill: 1 }, only('body')]);
  });
});

describe('on the crosshair', () => {
  it('broken armour: the brackets part, none whole under them; a head keeps its own', () => {
    const { h, hit, broke: part } = hud();
    h.hitEvent(broke(A), ME, () => false);
    h.hitEvent(shot([A], { ar: 1 }), ME, () => false);
    h.settleHits(0);
    expect([hit.on.has('on'), part.on.has('on')]).toEqual([false, true]);
    h.hitEvent(broke(B), ME, () => false);
    h.hitEvent(shot([B], { ar: 1, z: [1] }), ME, () => false);
    h.settleHits(100);
    expect([hit.on.has('on'), hit.on.has('head'), part.on.has('on')]).toEqual([true, true, true]);
    vi.advanceTimersByTime(500);
    expect([hit.on.has('on'), part.on.has('on')]).toEqual([false, false]);
  });

  it('a mark fades as what it was', () => {
    const { h, hit } = hud();
    h.hit('armor');
    vi.advanceTimersByTime(200);
    expect([...hit.on]).toEqual(['armor']);
    h.hit();
    expect([...hit.on]).toEqual(['on']);
  });
});

describe('spawn protection on a shared screen', () => {
  it('the first player is protected like anyone else: another player of the screen who shoots them sees the ring', () => {
    const slots = protectedSlots([{ s: 0, fx: FX_PROTECTED }, { s: 1 }, { s: 2, fx: FX_PROTECTED | 1 }, { s: 3, fx: 1 }]);
    expect([...slots]).toEqual([0, 2]);
    const { h, hit } = hud();
    h.hitEvent({ ...(shot([0]) as Extract<GameEvent, { e: 'shot' }>), s: 1 }, 1, (s) => slots.has(s));
    h.settleHits(0);
    expect([...hit.on].sort()).toEqual(['on', 'shield']);
  });
});

describe('a hit that Overdrive blocks (owner, 2026-12-27)', () => {
  const players = [{ s: 0, pu: POWERUP_OVERDRIVE_BIT }, { s: 1, pu: 0 }, { s: 2, pu: POWERUP_DAMAGE_BIT }, { s: 3, pu: POWERUP_OVERDRIVE_BIT | POWERUP_DAMAGE_BIT }, { s: 4, pu: 0, fx: FX_PROTECTED }];
  it('is on the list of those who take nothing, with the protected; other power-ups are not', () => {
    expect([...blockedSlots(players)].sort()).toEqual([0, 3, 4]);
    expect([...protectedSlots(players)], 'who is protected is as it was').toEqual([4]);
  });
  it('shows the ring to whoever fired, in any seat; one that hurts shows ticks; pellets on both say what got past', () => {
    const blocked = blockedSlots(players);
    for (const seat of [1, 2]) for (const [on, shown] of [[[0], 'shield'], [[3], 'shield'], [[5], 'body'], [[3, 5], 'body']] as const) {
      const { h, hit } = hud();
      h.hitEvent({ ...(shot([...on]) as Extract<GameEvent, { e: 'shot' }>), s: seat }, seat, (s) => blocked.has(s));
      h.settleHits(0);
      expect(hit.on.has('shield'), `${on} from ${seat}`).toBe(shown === 'shield');
      expect(hit.on.has('on')).toBe(true);
    }
  });
});

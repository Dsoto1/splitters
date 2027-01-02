import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FX_PROTECTED, POWERUP_OVERDRIVE_BIT, PROJECTILE_VISUALS, SHIELD_ZONE, type GameEvent } from '@tiletrigger/shared';

// PROTECTED-HIT: the session's own handler over whole messages. A hit is drawn by the protected of the message that tells
// it, though the drawing comes later: protection that has ended or begun by then changes nothing.
const doc = Object.assign(new EventTarget(), { hidden: false, pointerLockElement: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] });
Object.assign(globalThis, { document: doc, window: Object.assign(new EventTarget(), { performance, matchMedia: () => ({ matches: false, addEventListener: () => undefined }), setTimeout: (run: () => void, ms: number) => setTimeout(run, ms) }) });
const { GameSession } = await import('../src/game/session.ts');

/** Stands in for whatever else the handler talks to: any call answers nothing, any list is empty. */
const nothing: unknown = new Proxy(() => undefined, {
  get: (_, key) => (key === Symbol.iterator ? () => [][Symbol.iterator]() : key === Symbol.toPrimitive ? () => 0 : nothing),
  apply: () => undefined,
  has: () => true,
});

/** The page of the player in slot 0, with `others` on the same screen: what the view is asked to draw. */
function page(others: number[] = []) {
  const drawn: { on: number | null; shield: boolean }[] = [];
  const blood = vi.fn();
  const waiting: (() => void)[] = [];
  /** Asked for each seat's crosshair as a hit is told: did it do nothing to the player in slot 3? */
  const ring: boolean[] = [];
  const hud = new Proxy({ hitEvent: (_: unknown, __: number, blocked: (slot: number) => boolean) => void ring.push(blocked(3)) } as Record<string | symbol, unknown>, { get: (t, key) => (key in t ? t[key] : nothing) });
  const round = (o: { victim: number | null; zone: number }) => void drawn.push({ on: o.victim, shield: o.zone === SHIELD_ZONE });
  const known: Record<string | symbol, unknown> = {
    slot: 0, seat: null, spectator: false, local: null, rouletteHud: null, playerCard: null, classesOn: false, closed: false, scores: [],
    onMessage: (GameSession.prototype as unknown as { onMessage: unknown }).onMessage,
    guarded: (slot: number) => (known.shieldedSlots as Set<number>).has(slot),
    blocked: (slot: number) => (known.blockedHits as Set<number>).has(slot),
    shieldedSlots: new Set<number>(), blockedHits: new Set<number>(), hud, hp: new Map(), npcInfo: new Map(),
    others: others.map((slot) => ({ slot, index: 1, ownRounds: { shot: () => [], impact: () => [] }, event: () => undefined, snapshot: () => undefined, seat: { hud } })),
    ownRounds: { shot: () => [], impact: () => [] },
    eventFx: { add: (run: () => void) => void waiting.push(run) },
    interp: { push: () => undefined, sample: () => new Map() },
    view: new Proxy({ scenario: { liquids: { fx: { shots: () => [] } } }, landRound: round, shotVisual: round, projectileLand: (o: { victim: number | null; shield?: boolean }) => void drawn.push({ on: o.victim, shield: !!o.shield }),
      chestOf: () => ({ x: 0, y: 1, z: 5 }), bleed: blood, bloodKind: () => null } as Record<string | symbol, unknown>, { get: (t, key) => (key in t ? t[key] : nothing) }),
  };
  const session = new Proxy(known, { get: (t, key) => (key in t ? t[key] : nothing) }) as unknown as { onMessage(m: unknown): void };
  let tick = 100;
  return {
    drawn, blood, ring,
    say(guarded: number[], ev: GameEvent[], overdrive: number[] = []) {
      const players = [0, 1, 2, 3].map((s) => ({ s, alive: 1, hp: 100, fx: guarded.includes(s) ? FX_PROTECTED : 0, pu: overdrive.includes(s) ? POWERUP_OVERDRIVE_BIT : 0 }));
      session.onMessage({ t: 'snapshot', tick: tick++, ack: 0, phase: 'playing', timeLeft: 60, players, np: [], pr: [], pk: [], ev, score: [], me: null, md: null });
    },
    /** The rounds in the air arrive, and the next frame draws. */
    later() {
      vi.advanceTimersByTime(2000);
      for (const run of waiting.splice(0)) run();
    },
  };
}
const from: [number, number, number] = [0, 1.6, 0];
const to: [number, number, number] = [0, 1.6, 60];
const shot = (s: number, hit: (number | null)[], z = hit.map(() => 0)) => ({ e: 'shot', s, w: 'core.smg', from, to: hit.map(() => to), hit, z, q: 1, v: 300 }) as unknown as GameEvent;
const impact = (s: number, hit: number) => ({ e: 'impact', s, w: 'core.smg', from, to, hit, z: 0, q: 1 }) as unknown as GameEvent;
const land = (s: number, hit: number) => ({ e: 'land', s, w: 'core.nailgun', v: PROJECTILE_VISUALS.indexOf('nail'), from, to, hit }) as unknown as GameEvent;
const blow = (s: number, hit: number, over: object = {}) => ({ e: 'melee', s, hit, ...over }) as unknown as GameEvent;

describe('a hit is drawn by the message that tells it', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  // Your own round, somebody else's, one that was in flight, a projectile's landing.
  const told: [string, GameEvent][] = [['your round', shot(0, [3])], ["another's round", shot(2, [3])], ['a round in flight', impact(2, 3)], ['your round in flight', impact(0, 3)], ['a nail', land(2, 3)]];
  for (const [what, ev] of told) {
    it(`${what}: protection that ends before it is drawn still took it`, () => {
      const p = page();
      p.say([3], [ev]);
      expect(p.drawn).toEqual([]);
      p.say([], []);
      p.later();
      expect(p.drawn).toEqual([{ on: 3, shield: true }]);
    });
    it(`${what}: protection that begins before it is drawn took nothing`, () => {
      const p = page();
      p.say([], [ev]);
      p.say([3], []);
      p.later();
      expect(p.drawn).toEqual([{ on: 3, shield: false }]);
    });
  }
  it('Overdrive: the ring in every seat, and drawn as ever; protection: the ring too', () => {
    const p = page([1]);
    p.say([], [shot(1, [3])], [3]);
    p.say([3], [shot(1, [3])]);
    p.say([], [shot(1, [3])]);
    expect(p.ring).toEqual([true, true, true, true, false, false]);
    p.later();
    expect(p.drawn.map((d) => d.shield)).toEqual([false, true, false]);
  });
  it('mixed pellets, on a protected player, an open one and a raised shield', () => {
    const p = page();
    p.say([3], [shot(2, [3, 1, 1], [0, 0, SHIELD_ZONE])]);
    p.later();
    expect(p.drawn).toEqual([{ on: 3, shield: true }, { on: 1, shield: false }, { on: 1, shield: true }]);
  });
  it('split screen: a neighbour shoots the first player of the screen, protected', () => {
    const p = page([1]);
    p.say([0], [shot(1, [0])]);
    p.later();
    expect(p.drawn).toEqual([{ on: 0, shield: true }]);
  });
  it('a blade: blood on an open player, none on a protected one, as the message told it', () => {
    const p = page();
    p.say([3], [blow(2, 3)]);
    p.say([], []);
    p.later();
    expect(p.blood).not.toHaveBeenCalled();
    p.say([], [blow(2, 3)]);
    p.say([3], []);
    p.later();
    expect(p.blood).toHaveBeenCalledTimes(1);
  });
});

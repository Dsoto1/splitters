// Bot review 2026-12-11, fix 5: snipers that pick good spots and stay while it pays (docs/bots/2026-12-11-review.md;
// docs/bots/2026-12-11-fixes3.md).
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, createRng, type Vec3 } from '../src/index.ts';
import { BOT_SWITCHES, BotBrain } from '../src/match.ts';
import { VantageBoard, offTheEdge, type VantageSpot } from '../src/bots/vantage.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const spot = (x: number, z: number, height: number, score = 2, extra: Partial<VantageSpot> = {}): VantageSpot => ({ pos: at(x, z, height), kind: 'sniper', yaw: 0, reach: 90, height, score, ...extra });

// A 300 m × 200 m map's walkable places (its bounds are what count).
const places: Vec3[] = [];
for (let x = -150; x <= 150; x += 10) for (let z = -100; z <= 100; z += 10) places.push(at(x, z));

describe('sniper spots (fix 5)', () => {
  it('drops ground-level spots at the map’s edge, keeps high ones there and ground ones inside', () => {
    const list = [
      spot(148, 0, 0.5), // east edge, on the ground: dropped
      spot(0, -99, 2.4), // south edge, a low bank: dropped
      spot(-149, 40, 8), // west edge, 8 m up: kept
      spot(140, 60, 0.3, 2, { parkour: true }), // a ledge only parkour reaches: kept
      ...Array.from({ length: 8 }, (_, i) => spot(-80 + i * 20, 10, 0.5)), // inside, on the ground: kept
    ];
    const kept = offTheEdge(list, places);
    expect(kept.some((s) => s.pos.x === 148)).toBe(false);
    expect(kept.some((s) => s.pos.z === -99)).toBe(false);
    expect(kept.some((s) => s.pos.x === -149)).toBe(true);
    expect(kept.some((s) => s.parkour)).toBe(true);
    expect(kept.length).toBe(list.length - 2);
  });

  it('a small or flat map keeps at least eight spots (the best of the dropped ones back)', () => {
    const list = [spot(-149, 0, 0, 1.5), spot(149, 0, 0, 2.5), spot(0, 99, 0, 2), spot(0, -99, 0, 1), spot(0, 0, 0, 1)];
    expect(offTheEdge(list, places).length).toBe(list.length);
    const many = [...Array.from({ length: 10 }, (_, i) => spot(-149, -90 + i * 20, 0.2, 1 + i / 10)), ...Array.from({ length: 4 }, (_, i) => spot(i * 20, 0, 0.5))];
    const kept = offTheEdge(many, places);
    expect(kept.length).toBe(8);
    // The four inside, and the four best-scored of the edge ones.
    expect(kept.filter((s) => s.pos.x === -149).map((s) => s.score)).toEqual([1.9, 1.8, 1.7, 1.6]);
  });

  it('a side’s snipers keep 35 m apart', () => {
    const board = new VantageBoard([spot(0, 0, 6), spot(32, 0, 6, 3), spot(40, 0, 6, 1)]);
    board.claim(0, 1, 10_000, 'tide');
    const rng = createRng(3);
    // The best spot is 32 m from the teammate's: never picked; the one 40 m off is.
    expect(board.pick('sniper', at(30, 0), 0, 200, rng, undefined, -1, 'tide')).toBe(2);
    // Another side's sniper doesn't count.
    expect(board.pick('sniper', at(30, 0), 0, 200, rng, undefined, -1, 'embers')).toBe(1);
  });
});

describe('a sniper stays while it pays (fix 5)', () => {
  function posted(lanes = 0, role = 'sniper'): { b: Any; board: VantageBoard; view: (tick: number) => Any } {
    const board = new VantageBoard([spot(0, 0, 6)]);
    board.bonus[0] = lanes * 0.8;
    const b = new BotBrain(3, { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, 42) as Any;
    const plan = { role, arms: false, side: 'tide', vantage: board };
    // On the spot already: arriving sets the wait.
    b.post = { board, spot: 0, kind: 'sniper', arrived: -1, hold: TICK_RATE * 30, until: TICK_RATE * 40, shots: 0, moving: false };
    const view = (tick: number) => ({ tick, self: { slot: 3, pos: at(0, 0, 6), alive: true }, plan, physics: {}, nav: {}, others: [], inventory: [] });
    b.actPost({ ...view(0), held: 0 });
    return { b, board, view };
  }

  it('with nothing seen it leaves after its wait: shorter on a spot that covers no route, longer on one that does', () => {
    const none = posted(0).b;
    const lanes = posted(1).b;
    expect(none.post.until).toBe(Math.round(TICK_RATE * 30 * 0.6));
    expect(lanes.post.until).toBe(TICK_RATE * 30);
  });

  it('an enemy in sight, or a fresh sighting in its view, starts the wait again, up to its most on the spot', () => {
    const { b, view } = posted(0);
    const quiet = b.post.quiet;
    // Seen at 10 s: the wait runs from there.
    b.visibleSince.set(9, TICK_RATE * 10);
    b.sniperStay(view(TICK_RATE * 10), b.post, false);
    b.visibleSince.clear();
    expect(b.post.until).toBe(TICK_RATE * 10 + quiet);
    // A teammate's callout in its view (ahead, +z) counts; one behind it doesn't.
    b.enemies.note(-1, at(0, 60), TICK_RATE * 15, 'callout');
    b.sniperStay(view(TICK_RATE * 15), b.post, false);
    expect(b.post.until).toBe(TICK_RATE * 15 + quiet);
    b.enemies.clear();
    b.enemies.note(-1, at(0, -60), TICK_RATE * 20, 'callout');
    b.sniperStay(view(TICK_RATE * 20), b.post, false);
    expect(b.post.until).toBe(TICK_RATE * 15 + quiet);
    // Seeing enemies all along: 90 s at most (a natural sniper).
    for (let s = 20; s < 120; s += 5) b.sniperStay(view(TICK_RATE * s), b.post, true);
    expect(b.post.until).toBe(TICK_RATE * 90);
    expect(b.postKept).toBeGreaterThan(2);
  });

  it('recon by its gun stays 50 s at most; a kill or relocating still moves it on', () => {
    const { b, view } = posted(0, 'squad');
    b.post.most = TICK_RATE * 50;
    for (let s = 0; s < 80; s += 5) b.sniperStay(view(TICK_RATE * s), b.post, true);
    expect(b.post.until).toBe(TICK_RATE * 50);
    const k = posted(0);
    k.b.sniperStay(k.view(TICK_RATE * 5), k.b.post, true);
    k.b.onKill(TICK_RATE * 6);
    const left = k.b.post.until;
    expect(left).toBeLessThan(TICK_RATE * 8);
    expect(k.b.post.done).toBe(true);
  });

  it('switches off for measuring (BOT_OFF=sniperStay): the fixed hold as before', () => {
    BOT_SWITCHES.sniperStay = false;
    try {
      const { b } = posted(0);
      expect(b.post.until).toBe(TICK_RATE * 30);
      expect(b.post.quiet).toBeUndefined();
    } finally {
      BOT_SWITCHES.sniperStay = true;
    }
  });
});

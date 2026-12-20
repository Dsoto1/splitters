// Teammates close ahead push a fighting bot back along its own way (BotBrain.separate): it waits, rather than taking a
// way that swings round with every centimetre (docs/BOTS.md, "Pushed back by its own side"). Sky Islands' west bridge
// head, seed 1 (tools/bots/stuckSpots.ts): three teammates on the bridge's end in front of a fourth whose route led
// through them; their pushes summed to its way's opposite, the sum's direction turned with each tick's centimetres,
// its eased moves averaged to standing still, and its stuck checks threw away its route and goals a minute on end.
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, type Vec3 } from '../src/index.ts';
import { BotBrain } from '../src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const v3 = (x: number, z: number): Vec3 => ({ x, y: 3, z });
const brain = (): Any => new BotBrain(6, { ...CORE_BOT_PROFILES[3]!, tags: [] }, BOT_DIFFICULTIES.normal, 42);
const view = (self: Vec3, allies: { slot: number; pos: Vec3; yaw: number }[], tick = 1000): Any => ({ tick, self: { slot: 6, pos: self }, allies: [{ slot: 6, pos: self, yaw: 0 }, ...allies] });
/** The recorded moment (seed 1, tick 20100): its way 1.15 rad, toward the bridge; teammates 2, 4 and 8 round it. */
const crowd = [
  { slot: 2, pos: v3(-31.75, -0.24), yaw: 1.62 },
  { slot: 4, pos: v3(-33.09, 0.54), yaw: 1.71 },
  { slot: 8, pos: v3(-31.46, -1.63), yaw: 1.49 },
];
const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('pushed back by its own side (BotBrain.separate)', () => {
  it('fighting, with its teammates\' push against its way: it waits, the same from one centimetre to the next', () => {
    const b = brain();
    const ways: (number | null)[] = [];
    for (let i = 0; i < 25; i++) {
      const dx = ((i % 5) - 2) * 0.01;
      const dz = (Math.floor(i / 5) - 2) * 0.01;
      ways.push(b.separate(view(v3(-33.01 + dx, -1.5 + dz), crowd, 1000 + i), 1.15, false));
    }
    const yaws = ways.filter((w): w is number => w !== null);
    const spread = yaws.length ? Math.max(...yaws.map((a) => Math.max(...yaws.map((c) => angle(a, c))))) : 0;
    // (Before: a way in every direction, up to π apart.)
    expect(spread, `ways ${JSON.stringify(ways.map((w) => w && Math.round(w * 100) / 100))}`).toBeLessThan(0.5);
  });

  it('it waits a second at most, then keeps to its own way (the stuck checks see it as before); a wait starts afresh', () => {
    const b = brain();
    const at = (tick: number) => b.separate(view(v3(-33.01, -1.5), crowd, tick), 1.15, false);
    for (let t = 0; t < TICK_RATE; t++) expect(at(5000 + t), `tick ${t}`).toBeNull();
    expect(at(5000 + TICK_RATE)).toBe(1.15);
    expect(at(5000 + TICK_RATE + 1)).toBe(1.15);
    // Its way clear (nobody near) for a tick: the next push against it is a new wait.
    expect(b.separate(view(v3(0, 50), crowd, 5100), 1.15, false)).toBe(1.15);
    expect(at(5101)).toBeNull();
    // Two bots each with the other on its way (Sky Islands seed 3: two waits of 71 s before the bound).
    expect(b.crowdWaits).toBe(TICK_RATE + 1);
  });

  it('a teammate beside it still bends its way off, as before; one pressing on it with no way of its own still moves it', () => {
    const b = brain();
    const beside = b.separate(view(v3(0, 0), [{ slot: 2, pos: v3(1, 0), yaw: 0 }]), 0, false);
    expect(beside).not.toBeNull();
    expect(beside).toBeLessThan(-0.3);
    expect(beside).toBeGreaterThan(-1.2);
    const shoved = b.separate(view(v3(0, 0), [{ slot: 2, pos: v3(0.3, 0), yaw: 0 }]), null, false);
    expect(shoved).not.toBeNull();
    expect(angle(shoved, -Math.PI / 2)).toBeLessThan(0.01);
    // Travelling: its way's backward part is dropped first, so a crowd only turns it aside.
    const walking = b.separate(view(v3(0, 0), [{ slot: 2, pos: v3(0, 1.2), yaw: Math.PI }]), 0, true);
    expect(walking).not.toBeNull();
  });
});

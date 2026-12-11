import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CHARACTER_PROFILES, CORE_BOT_PROFILES, TICK_RATE, createRng, horizontalDistance, type Vec3 } from '../src/index.ts';
import { BotBrain } from '../src/bots/brain.ts';
import { HIGH_GROUND, climbDistance, groundNear, highValue } from '../src/bots/height.ts';
import { RegionMap, regionLayout } from '../src/bots/regions.ts';
import { VantageBoard, type VantageSpot } from '../src/bots/vantage.ts';

// Fix 6 of docs/bots/2026-12-11-review.md: height in goal choice.

/**
 * A 200 m square of street (places 6 m apart) with a block of buildings in the middle of its east half whose roofs
 * (12 m up) are walkable, and a second roof far out in the west corner.
 */
function town(): { places: Vec3[]; roof: (p: Vec3) => boolean; farRoof: (p: Vec3) => boolean } {
  const roof = (p: Vec3) => p.x >= 120 && p.x < 168 && p.z >= 72 && p.z < 120;
  const farRoof = (p: Vec3) => p.x < 24 && p.z < 24;
  const places: Vec3[] = [];
  for (let x = 0; x < 200; x += 6) for (let z = 0; z < 200; z += 6) places.push({ x, y: roof({ x, y: 0, z }) || farRoof({ x, y: 0, z }) ? 12 : 0, z });
  return { places, roof, farRoof };
}

describe('height over the ground round about', () => {
  it('reads a roof as high and the street as level, and values it up to a 3rd floor, no more', () => {
    const { places } = town();
    const ground = groundNear(places);
    expect(12 - ground({ x: 144, y: 12, z: 96 })).toBeGreaterThan(10);
    expect(ground({ x: 60, y: 0, z: 180 })).toBe(0);
    expect(highValue(HIGH_GROUND - 0.1)).toBe(0);
    expect(highValue(HIGH_GROUND)).toBeGreaterThan(0.3);
    expect(highValue(10)).toBe(1);
    expect(highValue(20)).toBe(1);
    // Up costs more than down.
    expect(climbDistance(10, { x: 0, y: 0, z: 0 }, { x: 0, y: 12, z: 0 }, 2, 1)).toBe(34);
    expect(climbDistance(10, { x: 0, y: 12, z: 0 }, { x: 0, y: 0, z: 0 }, 2, 1)).toBe(22);
  });
});

describe('region picks with a taste for high ground', () => {
  const pick = (regions: RegionMap, from: Vec3, high: number, seed: number, towards: Vec3[], n = 200) => {
    const rng = createRng(seed);
    return Array.from({ length: n }, () => regions.pick({ from, tick: 100 * TICK_RATE, rng, ideal: 50, novelty: 1, crowd: 0.8, towards, push: 1, high })!);
  };

  it('go up to roofs over the fight much more often, and to the far corner roof hardly ever', () => {
    const { places, roof, farRoof } = town();
    const layout = regionLayout(places);
    expect(layout.high.length).toBeGreaterThan(0);
    for (const i of layout.high) expect(layout.heights[i]).toBeGreaterThanOrEqual(HIGH_GROUND);
    const towards = [{ x: 190, y: 0, z: 96 }];
    const from = { x: 90, y: 0, z: 96 };
    const none = pick(new RegionMap(layout), from, 0, 3, towards).filter((p) => roof(p.pos)).length;
    const some = pick(new RegionMap(layout), from, 1, 3, towards).filter((p) => roof(p.pos)).length;
    expect(some).toBeGreaterThan(none * 2 + 10);
    // A plain bot's small taste moves it a little, not like a lone wolf's.
    const plain = pick(new RegionMap(layout), from, 0.25, 3, towards).filter((p) => roof(p.pos)).length;
    expect(plain).toBeGreaterThanOrEqual(none);
    expect(plain).toBeLessThan(some);
    // Not for its own sake: a roof the side has just been all over is picked far less (the map still gets used).
    const visited = new RegionMap(layout);
    visited.update(places.filter(roof), 100 * TICK_RATE);
    const again = pick(visited, from, 1, 3, towards).filter((p) => roof(p.pos)).length;
    expect(again).toBeLessThan(some * 0.6);
    // The roof far from the enemy's side (a dead end behind the lines) gains little.
    const far = pick(new RegionMap(layout), from, 1, 3, towards).filter((p) => farRoof(p.pos)).length;
    expect(far).toBeLessThan(some / 4);
  });

  it('leave a teammate\'s perch to it', () => {
    const { places, roof } = town();
    const regions = new RegionMap(regionLayout(places));
    const towards = [{ x: 190, y: 0, z: 96 }];
    const from = { x: 90, y: 0, z: 96 };
    const first = pick(regions, from, 1, 9, towards, 1)[0]!;
    // Find a pick that went up, then claim it as a perch: the side's next picks go elsewhere far more often.
    const ups = pick(regions, from, 1, 9, towards).filter((p) => roof(p.pos));
    expect(ups.length).toBeGreaterThan(0);
    void first;
    const target = ups[0]!.region;
    const before = pick(regions, from, 1, 11, towards).filter((p) => p.region === target).length;
    regions.perch(target, 200 * TICK_RATE);
    const after = pick(regions, from, 1, 11, towards).filter((p) => p.region === target).length;
    expect(after).toBeLessThan(before);
  });
});

describe('going straight for a perch (RegionMap.pickPerch)', () => {
  it('picks free high ground over the fight, not the far corner roof, and spreads a side over the perches', () => {
    const { places, roof } = town();
    const regions = new RegionMap(regionLayout(places));
    const towards = [{ x: 190, y: 0, z: 96 }];
    const from = { x: 90, y: 0, z: 96 };
    const rng = createRng(5);
    const o = { from, tick: 100 * TICK_RATE, rng, ideal: 50, novelty: 1, crowd: 0.8, towards, push: 1, high: 1 };
    const taken = new Set<number>();
    // (The block's roof is four regions.)
    for (let k = 0; k < 4; k++) {
      const p = regions.pickPerch(o)!;
      expect(p).not.toBeNull();
      expect(roof(p.pos)).toBe(true);
      expect(taken.has(p.region)).toBe(false);
      taken.add(p.region);
      regions.perch(p.region, 200 * TICK_RATE);
    }
    // Out of reach: none.
    expect(regions.pickPerch({ ...o, from: { x: 0, y: 0, z: 199 } }, 40)).toBeNull();
  });
});

describe('a bot\'s taste for high ground', () => {
  const brain = (p = CORE_BOT_PROFILES[0]!) => new BotBrain(0, p, BOT_DIFFICULTIES.hard, 1);
  it('lone wolves, snipers and campers most, tactical bots next, berserkers none', () => {
    const plain = brain(CORE_BOT_PROFILES[3]!);
    const tactical = brain(Object.values(CHARACTER_PROFILES).find((p) => p.tags.includes('TACTICAL') && !p.tags.includes('SNIPER') && !p.tags.includes('CAMPER'))!);
    const berserker = brain(CORE_BOT_PROFILES[0]!);
    expect(berserker.highTaste('lone_wolf')).toBe(0);
    expect(plain.highTaste('lone_wolf')).toBeGreaterThan(plain.highTaste('squad'));
    expect(tactical.highTaste('squad')).toBeGreaterThan(plain.highTaste('squad'));
    expect(plain.highTaste('squad')).toBeLessThan(0.3);
    expect(plain.highTaste('sniper')).toBeGreaterThanOrEqual(0.5);
  });
});

describe('vantage picks', () => {
  const spot = (x: number, y: number, z: number, score = 1): VantageSpot => ({ pos: { x, y, z }, kind: 'sniper', yaw: 0, reach: 80, height: y, score });

  it('pay for the climb, but no longer twice over: a high spot beats a level one of the same score a little further', () => {
    // From the street: a level spot 40 m off, a 12 m roof spot 25 m off (39.4 m with its climb; height counted double
    // made it 49 m).
    const board = new VantageBoard([spot(40, 0, 0), spot(25, 12, 0)]);
    const rng = () => 0.5;
    expect(board.pick('sniper', { x: 0, y: 0, z: 0 }, 0, 110, rng)).toBe(1);
  });

  it('spread a side\'s holders: a spot near a teammate\'s counts for less, not near an enemy\'s', () => {
    const board = new VantageBoard([spot(0, 8, 0), spot(10, 8, 0, 1.1), spot(80, 8, 0)]);
    const rng = () => 0.5;
    const from = { x: 40, y: 8, z: 0 };
    // The best (index 1) is taken by side a; the next best for a is the far one, not the one beside it.
    board.claim(1, 1, 1000, 'a');
    expect(board.pick('sniper', from, 10, 110, rng, undefined, -1, 'a')).toBe(2);
    expect(board.pick('sniper', from, 10, 110, rng, undefined, -1, 'b')).toBe(0);
    expect(horizontalDistance(board.spots[0]!.pos, board.spots[1]!.pos)).toBeLessThan(30);
  });
});

import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, PLAYER, initPhysics, loadMap, rulesForMode, type GameMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

/**
 * SPAWN-DOUBLE: with every point a side may use taken, and no room beside the one chosen, a player was put on top of
 * the one standing there. Pantry Raid's Capture the Flag did it at every start: three of the upper shelf's six points
 * are too near its own flag to use, and one of the three left stands in a corner of the shelf.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const far = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Every start of a match: who, where, and how far the nearest player already in was. `filled`: players let in past the sizes. */
function starts(id: string, mode: GameMode, size: number, seed: number, filled = size * 2) {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  const m = new Match(r.map, { ...rulesForMode(r.map, mode), teamSizes: [size, size] }, seed);
  const out: { side: string | null; pos: Vec3; near: number }[] = [];
  const spawn = (m as Any).spawn.bind(m);
  (m as Any).spawn = (c: Combatant) => {
    spawn(c);
    const others = m.combatants().filter((o) => o !== c && o.alive);
    out.push({ side: c.faction, pos: { ...c.move.pos }, near: Math.min(Infinity, ...others.map((o) => far(o.move.pos, c.move.pos))) });
  };
  for (let i = 0; i < filled; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 60 && out.length < filled; i++) m.step();
  return { m, out };
}

describe('nobody starts on top of another player', () => {
  // (Team Deathmatch and Diamond Park: the place beside a teammate, with somebody on every place round them.)
  it.each([
    ['pantry_raid', 'core.ctf', 6, [1, 2, 3, 4, 5, 6]],
    ['pantry_raid', 'core.ctf', 12, [1, 2, 3, 4, 5, 6]],
    ['pantry_raid', 'core.tdm', 12, [1, 2]],
    ['diamond_park', 'core.tdm', 12, [1, 2]],
    ['diamond_park', 'core.ctf', 12, [1, 2]],
  ] as const)('%s, %s, %i a side: a body apart, each side on its own floor', (id, mode, size, seeds) => {
    for (const seed of seeds) {
      const { m, out } = starts(id, mode, size, seed);
      expect(out).toHaveLength(size * 2);
      for (const s of out) {
        const at = `seed ${seed}, ${s.side} at ${s.pos.x.toFixed(1)}, ${s.pos.y.toFixed(1)}, ${s.pos.z.toFixed(1)}`;
        expect(s.near, at).toBeGreaterThanOrEqual(PLAYER.radius * 2);
        const own = m.spawnPoints.filter((p) => p.team === s.side);
        expect(Math.min(...own.map((p) => Math.abs(p.pos.y - s.pos.y))), at).toBeLessThan(1);
        expect(m.inPlay(s.pos), at).toBe(true);
      }
    }
  });

  // A host may let in more players than the map's teams are sized for: the points made up for a big match were counted
  // for the sizes, not for who is there, so a full server had none and put people inside each other.
  // (Skyward: the made-up points stood on small islands nobody gets back from. M3 Vault and the Arena: every point as safe
  // as the chosen one is full, and only less safe ones have room.)
  it.each([
    ['diamond_park', 'core.ctf', 72],
    ['pantry_raid', 'core.ctf', 40],
    ['skyward', 'core.tdm', 32],
    ['m3_vault', 'core.tdm', 32],
    ['phase0_arena', 'core.tdm', 72],
  ] as const)('%s, %s, 12 a side filled to %i: a body apart', (id, mode, filled) => {
    const { m, out } = starts(id, mode, 12, 1, filled);
    expect(out).toHaveLength(filled);
    expect(out.filter((s) => s.near < PLAYER.radius * 2).map((s) => s.pos)).toEqual([]);
    for (const s of out) expect(m.inPlay(s.pos)).toBe(true);
  });
});

/**
 * The place beside a point as it was first written: every ring place gets the full look (headroom, floor, sight, the
 * navmesh, the play area), and only then is anyone standing there noticed. The search must give the same places.
 */
function plainSearch(m: Any, at: Vec3, yaw: number, occupants: readonly Vec3[], apart: number): Vec3 | null {
  for (const [r, sight] of [[3, true], [1.6, true], [4.5, true], [3, false], [4.5, false], [6, false]] as const) {
    for (let k = 0; k < 8; k++) {
      const a = yaw + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 4);
      const pos = { x: at.x + Math.sin(a) * r, y: at.y, z: at.z + Math.cos(a) * r };
      if (!m.physics.headroom({ x: pos.x, y: pos.y + 0.05, z: pos.z }, PLAYER.height)) continue;
      const floor = m.physics.raycastWorld({ x: pos.x, y: pos.y + 0.5, z: pos.z }, { x: 0, y: -1, z: 0 }, 1.5);
      if (floor === null) continue;
      if (sight && !m.physics.lineOfSight({ x: at.x, y: at.y + 1, z: at.z }, { x: pos.x, y: pos.y + 1, z: pos.z })) continue;
      const spot = { x: pos.x, y: pos.y + 0.5 - floor, z: pos.z };
      const q = m.nav.closestPoint({ x: spot.x, y: spot.y + 0.5, z: spot.z }, { x: 0.6, y: 1.2, z: 0.6 });
      if (!q || Math.abs(q.y - spot.y) >= 1 || !m.inPlay(spot)) continue;
      if (occupants.some((o) => Math.abs(o.y - spot.y) <= 2 && Math.hypot(o.x - spot.x, o.z - spot.z) < apart)) continue;
      return spot;
    }
  }
  return null;
}

describe('the search for a place beside a taken point', () => {
  // (Full starts: a flat map, one with a side on a shelf, one filled past its sizes, one with floors over each other.)
  it.each([
    ['diamond_park', 'core.ctf', 12, 24],
    ['diamond_park', 'core.ctf', 12, 72],
    ['pantry_raid', 'core.ctf', 12, 24],
    ['st_johns', 'core.tdm', 12, 72],
    ['cedar_lane', 'core.tdm', 12, 48],
  ] as const)('%s, %s, %i a side, %i in: the same places, looked at once and only where nobody stands', (id, mode, size, filled) => {
    const proto = Match.prototype as Any;
    const search = proto.besideSpot;
    const spawn = proto.spawn;
    let searches = 0;
    let looks = 0;
    let taken = 0;
    let again = 0;
    let seen = new Set<string>();
    proto.spawn = function (this: Any, c: Combatant) {
      seen = new Set();
      spawn.call(this, c);
    };
    proto.besideSpot = function (this: Any, at: Vec3, yaw: number, occupants: readonly Vec3[], apart: number) {
      searches++;
      const key = `${at.x},${at.y},${at.z},${apart}`;
      if (seen.has(key)) again++;
      seen.add(key);
      const plain = plainSearch(this, at, yaw, occupants, apart);
      const headroom = this.physics.headroom;
      this.physics.headroom = (p: Vec3, h: number) => {
        looks++;
        if (occupants.some((o) => Math.abs(o.y - p.y) < 0.9 && Math.hypot(o.x - p.x, o.z - p.z) < apart)) taken++;
        return headroom.call(this.physics, p, h);
      };
      const found = search.call(this, at, yaw, occupants, apart);
      this.physics.headroom = headroom;
      expect(found).toEqual(plain);
      return found;
    };
    try {
      expect(starts(id, mode, size, 1, filled).out).toHaveLength(filled);
    } finally {
      proto.besideSpot = search;
      proto.spawn = spawn;
    }
    // The searches are there to compare, none is made twice for one start, and no look goes to a place somebody is on.
    expect(searches).toBeGreaterThan(5);
    expect(looks).toBeGreaterThan(0);
    expect({ again, taken }).toEqual({ again: 0, taken: 0 });
  });
});

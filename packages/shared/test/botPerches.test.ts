// Bots off their map (the navmesh) with it near all the same: over what they stand on, or under it. A route can't start
// there, and the way straight down leads through the floor they stand on (NAV-ESCAPE-BELOW).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, rulesForMode, type MapDocument } from '../src/index.ts';
import { Match, dropOptions, fallsFrom, initNavigation, mapNavigation, validateMapNavigation } from '../src/match.ts';
import { crossable } from '../src/nav/crossable.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = (away: [number, number, number] = [16, 0, 16], deep = 3): MapDocument => {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < deep; z++) tiles.push({ id: `y${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  return makeMap(tiles, [[0, 0, 0], away]);
};
const block = (id: string, [x, y, z]: readonly [number, number, number], size: readonly [number, number, number]) =>
  ({ id, kind: 'block', position: [x, y, z], size, yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100 }) as unknown as MapDocument['entities'][number];

/** A landing 4 m up, too small for the bots' map, with room to walk under it. */
const landing = (): MapDocument => {
  const map = yard();
  map.entities.push(block('landing', [10, 3.7, 10], [1.2, 0.3, 1.2]));
  return map;
};
/** A gap 1 m wide between a deck 2.6 m high and a wall, open at its south end: too narrow for the bots' map. */
const gap = (): MapDocument => {
  const map = yard();
  map.entities.push(block('deck', [6, 0, 8], [6, 2.6, 8]), block('wall', [10.3, 0, 8], [0.6, 5, 8]), block('end', [9.5, 0, 12.2], [2.2, 5, 0.4]));
  return map;
};

/**
 * A court nobody gets out of (walls 5 m high, 3 m on its west side), a slab too small for the bots' map 2 m over its middle.
 * On the west wall's top the court's floor is nearer than the yard's, with a heap of rubble at the wall's other foot.
 */
const pit = (): MapDocument => {
  const map = yard();
  map.entities.push(
    block('north', [16, 0, 4.2], [9, 5, 0.4]),
    block('south', [16, 0, -3.8], [9, 5, 0.4]),
    block('east', [19.8, 0, 0], [0.4, 5, 8]),
    block('west', [12, 0, 0], [1, 3, 8]),
    block('rubble', [10.7, 0, 0], [1.6, 1.2, 8]),
    block('slab', [16, 1.8, 0], [1.2, 0.2, 1.2]),
  );
  return map;
};

/** A shelf 2 m up in the middle of a small closed room: the room's floor is one polygon of the bots' map, right under it. */
const shelf = (): MapDocument => {
  const map = yard();
  map.entities.push(
    block('north', [8, 0, 11.2], [6.8, 3, 0.4]),
    block('south', [8, 0, 4.8], [6.8, 3, 0.4]),
    block('east', [11.2, 0, 8], [0.4, 3, 6]),
    block('west', [4.8, 0, 8], [0.4, 3, 6]),
    block('shelf', [8, 1.8, 8], [1.2, 0.2, 1.2]),
  );
  return map;
};

/** An alley 1 m wide beside a deck 2.6 m high, shut at its end; its way out turns a corner: nothing of the bots' map in a straight line. */
const deadEnd = (): MapDocument => {
  const map = yard();
  map.entities.push(
    block('deck', [6.5, 0, 8], [5, 2.6, 8]),
    block('wall', [10.3, 0, 8.2], [0.6, 5, 8.4]),
    block('end', [9.5, 0, 12.2], [2.2, 5, 0.4]),
    block('turn', [12.3, 0, 4.3], [3.4, 5, 0.6]),
    block('south', [11.2, 0, 2.7], [5.6, 5, 0.6]),
    block('corner', [8.7, 0, 3.2], [0.6, 5, 1.6]),
  );
  return map;
};

/** The same alley in a building: a ceiling 3.5 m up over all of it, so that 4 m over a body's feet is inside the storey above. */
const deadEndIndoors = (): MapDocument => {
  const map = deadEnd();
  map.entities.push(block('ceiling', [9, 3.5, 8], [14, 0.6, 16]));
  return map;
};

/** A shelf 3 m up between two walls, open at its ends, a beam 1.4 m over it at the east one, where the ground is nearer: a line gets through under it, a head doesn't. */
const lintel = (): MapDocument => {
  const map = yard();
  map.entities.push(
    block('shelf', [7.1, 0, 8], [3, 3, 1.2]),
    block('wall_n', [7.1, 0, 8.8], [3, 5, 0.4]),
    block('wall_s', [7.1, 0, 7.2], [3, 5, 0.4]),
    block('beam', [10.4, 4.4, 8], [3.4, 0.3, 6]),
  );
  return map;
};

/** A ditch 1.4 m wide and 1.5 m deep beside a deck, too narrow for the bots' map, shut at both ends; the wall on the deck's edge has one gap, 1.4 m wide. */
const ditch = (): MapDocument => {
  const map = yard();
  map.entities.push(
    block('deck', [4, 0, 8], [8, 1.5, 12]),
    block('parapet_s', [7.8, 1.5, 5.75], [0.4, 3, 7.5]),
    block('parapet_n', [7.8, 1.5, 12.45], [0.4, 3, 3.1]),
    block('wall', [9.7, 0, 8], [0.6, 5, 12.8]),
    block('end_s', [8.7, 0, 1.8], [2, 5, 0.4]),
    block('end_n', [8.7, 0, 14.2], [2, 5, 0.4]),
  );
  return map;
};

/** A roof 3.5 m up over open ground, a curb 0.4 m high all round: too high to walk over, a hop for a body. */
const curbed = (): MapDocument => {
  const map = yard();
  map.entities.push(block('roof', [8, 3.2, 8], [10, 0.3, 10]));
  for (const [id, x, z, w, d] of [['n', 8, 12.85, 10, 0.3], ['s', 8, 3.15, 10, 0.3], ['e', 12.85, 8, 0.3, 9.4], ['w', 3.15, 8, 0.3, 9.4]] as const) map.entities.push(block(`curb_${id}`, [x, 3.5, z], [w, 0.4, d]));
  return map;
};

/** The same roof with a wall a metre away on every side, open under it: further out than that nobody comes down. */
const shaft = (): MapDocument => {
  const map = curbed();
  for (const [id, x, z, w, d] of [['n', 8, 14.2, 12.8, 0.4], ['s', 8, 1.8, 12.8, 0.4], ['e', 14.2, 8, 0.4, 12.8], ['w', 1.8, 8, 0.4, 12.8]] as const) map.entities.push(block(`wall_${id}`, [x, 2.6, z], [w, 4.4, d]));
  return map;
};

/**
 * A platform 5 m up at the head of a stair, and 2.6 m lower beside it a deck with walls round its other sides, over ground
 * one walks on: whoever falls onto the deck stays there.
 */
const walledDeck = (): MapDocument => {
  const map = yard([16, 0, 0]);
  for (let i = 0; i < 20; i++) map.entities.push(block(`step_${i}`, [7.5 + i * 0.225, 0, 15], [9 - i * 0.45, 0.25 * (i + 1), 3]));
  map.entities.push(
    block('platform', [15, 0, 15], [6, 5, 6]),
    block('deck', [15, 2.1, 9], [6, 0.3, 6]),
    block('wall_e', [18.2, 2.1, 9], [0.4, 2.7, 6]),
    block('wall_w', [11.8, 2.1, 9], [0.4, 2.7, 6]),
    block('wall_s', [15, 2.1, 5.8], [6.8, 2.7, 0.4]),
  );
  return map;
};

/** A lift that goes up 6 m beside a deck with a gun on it and comes down again, a metre a second. */
const lift = (): MapDocument => {
  const map = yard();
  map.entities.push(block('deck', [5, 0, 8], [6, 6.3, 6]), block('cage', [9.3, 0, 8], [2.4, 0.3, 2.4]), { id: 'mover_1', kind: 'mover', position: [9.3, 0, 8], yaw: 0, blocks: ['cage'], points: [[0, 0, 0], [0, 6, 0]], mode: 'pingpong', speed: 1, turnSpeed: 45, wait: 2, startActive: true } as unknown as MapDocument['entities'][number], { id: 'gun_1', kind: 'pickup', position: [4, 6.3, 8], item: 'core.weapon_shotgun', respawnSeconds: null } as unknown as MapDocument['entities'][number]);
  return map;
};

/** A deck 6 m up with the ground going on under it, and a lift 3 m wide beside it: its landing lies 2.6 m from the platform's middle (Neon Spire's three). */
const landingLift = (): MapDocument => {
  const map = yard();
  map.entities.push(block('deck', [5, 6, 8], [6, 0.3, 6]), block('cage', [9.8, 0, 8], [3, 0.3, 3]), { id: 'mover_1', kind: 'mover', position: [9.8, 0, 8], yaw: 0, blocks: ['cage'], points: [[0, 0, 0], [0, 6, 0]], mode: 'pingpong', speed: 2.5, turnSpeed: 45, wait: 2.5, startActive: true });
  return map;
};

/** A deck 14 m up over open ground (nobody drops that far by choice), and beside it a lift 3 m wide that comes by every so often: the only way up or down. */
const highLift = (): MapDocument => {
  const map = yard();
  map.physics = { gravity: 1, fallDamage: true };
  map.entities.push(block('deck', [5, 14, 8], [6, 0.3, 6]), block('cage', [9.5, 0, 8], [3, 0.3, 3]), { id: 'mover_1', kind: 'mover', position: [9.5, 0, 8], yaw: 0, blocks: ['cage'], points: [[0, 0, 0], [0, 14, 0]], mode: 'pingpong', speed: 5, turnSpeed: 45, wait: 1.5, startActive: true });
  return map;
};

/** A deck 6 m up whose one way down is a ladder, a balustrade 0.9 m high between it and the deck (Express Lobby's twelve). */
const railed = (): MapDocument => {
  const map = yard();
  map.entities.push(block('deck', [5, 0, 8], [6, 6, 6]), block('rail', [7.9, 6, 8], [0.2, 0.9, 6]), { id: 'ladder_1', kind: 'ladder', position: [8.05, 0, 8], yaw: Math.PI / 2, height: 6.1, width: 1 });
  return map;
};

/**
 * An upper floor 3.6 m up over a hall full of posts, a stair up to its east side; the room on its west side opens onto it
 * over a sill 0.45 m high (too high to walk over, a hop for a body), with a screen wall behind: of the floor beyond, only
 * the strip behind the sill is in sight. The posts cut the hall's floor into many small polygons, all of them nearer. The
 * sill's middle is at `z`.
 */
const mezzanine = (z = 6): MapDocument => {
  const map = yard([0, 0, 18]);
  for (let i = 0; i < 15; i++) map.entities.push(block(`step_${i}`, [8.25 + i * 0.25, 0, 15], [7.5 - i * 0.5, 0.24 * (i + 1), 3]));
  for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) map.entities.push(block(`post_${i}${k}`, [4.6 + i * 3, 0, 2.6 + k * 2.9], [0.5, 3.3, 0.5]));
  map.entities.push(
    block('floor_w', [8, 3.3, 6], [8, 0.3, 8]),
    block('floor_e', [15, 3.3, 9.5], [6, 0.3, 15]),
    block('sill', [12, 3.6, z], [0.3, 0.45, 2]),
    block('jamb_n', [12, 3.6, (z + 11) / 2], [0.3, 3, 9 - z]),
    block('jamb_s', [12, 3.6, (z + 1) / 2], [0.3, 3, z - 3]),
    block('screen', [14.7, 3.6, 6], [0.3, 3, 8]),
    block('wall_n', [8, 3.6, 10.2], [8.4, 3, 0.4]),
    block('wall_s', [8, 3.6, 1.8], [8.4, 3, 0.4]),
    block('wall_w', [3.8, 3.6, 6], [0.4, 3, 8]),
  );
  return map;
};

/** The same room with a gallery round two sides of it on its own level, shut off by the walls between and full of posts: its floor is nearer than the strip. */
const gallery = (): MapDocument => {
  const map = mezzanine(3.4);
  map.entities = map.entities.filter((e) => !e.id.startsWith('post_'));
  map.entities.push(block('floor_s', [4, 3.3, -1.2], [16, 0.3, 5.6]), block('floor_nw', [-0.2, 3.3, 6], [7.6, 0.3, 8.8]));
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) if (i < 3 || k < 2) map.entities.push(block(`stud_${i}${k}`, [-2 + i * 2.4, 3.6, -2.2 + k * 2.4], [0.4, 3, 0.4]));
  return map;
};

/**
 * A nook 2 m wide beside a stair, walls round its other three sides: too narrow for the bots' map, and its only way out is
 * a hop onto the lowest steps. The stair leads up to a long deck, so the way to its far end runs along the stair's side.
 */
const nook = (): MapDocument => {
  const map = yard([16, 0, 0], 5);
  for (let i = 0; i < 16; i++) map.entities.push(block(`step_${i}`, [6, 0, 4.25 + i * 0.5], [4, 0.25 * (i + 1), 0.5]));
  map.entities.push(block('deck', [7, 0, 23], [10, 4, 22]), block('east', [10.2, 0, 8], [0.4, 5, 8.8]), block('south', [9.2, 0, 3.8], [2.4, 5, 0.4]));
  return map;
};

/** The match's bots' map made anew, as Fort Wars does with every piece built: without the jumps found as the map loads. */
const rebuilt = (m: Match) => expect((m as unknown as { rebuildNav(extra: readonly unknown[]): boolean }).rebuildNav([])).toBe(true);

/** The bot stands at `at` now, with no way in hand. */
function setDown(c: { move: { pos: Vec3; velY: number }; bot?: unknown }, at: Vec3): void {
  c.move.pos = { ...at };
  c.move.velY = 0;
  Object.assign(c.bot as object, { path: [], pathIndex: 0, link: null, lastPathTick: -1000 });
}

/** How long (s) a bot set down at `at` takes to stand on the bots' map; Infinity when not within `seconds`. `plan`: it still has the way it was on. */
function getsOff(map: MapDocument, at: Vec3, seconds: number, plan = false): number {
  const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
  try {
    const c = m.addBot('b', CORE_BOT_PROFILES[0]!)!;
    for (let i = 0; i < 60; i++) m.step();
    if (plan) Object.assign(c.move, { pos: { ...at }, velY: 0 });
    else setDown(c, at);
    const nav = (m as unknown as { nav: { nearestPoly(p: Vec3, e: Vec3): unknown } }).nav;
    const on = () => !!nav.nearestPoly(c.move.pos, { x: 0.3, y: 0.6, z: 0.3 });
    expect(on()).toBe(false);
    for (let i = 1; i <= seconds * 60; i++) {
      m.step();
      if (c.move.grounded && on()) return i / 60;
    }
    return Infinity;
  } finally {
    m.destroy();
  }
}

/** How long (s) a bot set down at `at` takes to get off it, down onto the ground; Infinity when not within `seconds`. `anew`: on a bots' map made anew. */
function getsDown(map: MapDocument, at: Vec3, seconds: number, anew = false): number {
  const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
  try {
    const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
    for (let i = 0; i < 60; i++) m.step();
    if (anew) rebuilt(m);
    setDown(c, at);
    for (let i = 1; i <= seconds * 60; i++) {
      m.step();
      if (c.move.grounded && c.move.pos.y < 0.5) return i / 60;
    }
    return Infinity;
  } finally {
    m.destroy();
  }
}

describe('a bot off its map', () => {
  it('steps off a small landing over walkable ground instead of hopping on it', () => {
    expect(getsOff(landing(), { x: 10, y: 4, z: 10 }, 12)).toBeLessThan(3);
  }, 60000);

  it('walks out of a narrow gap beside a deck instead of planning its routes from the top of the deck', () => {
    for (const plan of [true, false]) expect(getsOff(gap(), { x: 9.5, y: 0, z: 10 }, 12, plan), `with its old plan: ${plan}`).toBeLessThan(6);
  }, 60000);

  it('steps off a shelf over the only floor there is instead of making for the point right under itself', () => {
    expect(getsOff(shelf(), { x: 8, y: 2, z: 8 }, 12)).toBeLessThan(3);
  }, 60000);

  it('finds its way out of a dead end round a corner, though a deck beside it is near on the map', () => {
    expect(getsOff(deadEnd(), { x: 9.5, y: 0, z: 10 }, 15)).toBeLessThan(8);
  }, 60000);

  it('finds it under a ceiling too, where the ground cannot be felt for from 4 m up', () => {
    expect(getsOff(deadEndIndoors(), { x: 9.5, y: 0, z: 10 }, 15)).toBeLessThan(8);
  }, 60000);

  it('steps clear of a corner its edge stands on, the ground it wants down to right under its middle', () => {
    expect(getsOff(landing(), { x: 10.7, y: 4, z: 9.3 }, 12)).toBeLessThan(3);
  }, 60000);

  it('leaves a shelf where its head gets through too, not only a line', () => {
    expect(getsOff(lintel(), { x: 8.2, y: 3, z: 8 }, 12)).toBeLessThan(4);
  }, 60000);

  it('climbs out of a ditch by the gap in the wall over it', () => {
    expect(getsOff(ditch(), { x: 8.7, y: 0, z: 4 }, 12)).toBeLessThan(5);
  }, 60000);
});

describe('a roof no route leads off', () => {
  it('is left over its curb, which a fall off it must clear: on the curb over the place it lands on, a bot stands for good', () => {
    for (const anew of [false, true]) expect(getsDown(curbed(), { x: 8, y: 3.5, z: 8 }, 20, anew), `bots' map made anew: ${anew}`).toBeLessThan(6);
  }, 60000);

  it('is left between it and a wall a metre away too, where only the nearest landing can be had', () => {
    for (const anew of [false, true]) expect(getsDown(shaft(), { x: 8, y: 3.5, z: 8 }, 20, anew), `bots' map made anew: ${anew}`).toBeLessThan(6);
  }, 60000);

  it('is never left for the floor behind a wall, however near that lies on the bots\' map', () => {
    // Between the roof and two walls higher than it a strip too narrow to land clear of the curb: past its rim the map's
    // next floor is the one behind the slanting wall.
    const map = curbed();
    map.entities.push(block('wall', [14.1, 0, 8.5], [0.3, 7, 4.5]), { ...block('slant', [14.4, 0, 10.5], [0.3, 7, 9]), yaw: -0.4 } as never);
    const { nav, physics, geometry, phys } = mapNavigation(map);
    const opts = dropOptions(map, physics, geometry, phys);
    const falls = Array.from({ length: nav.graph().count }, (_, i) => fallsFrom(nav, physics, i, opts)).flat().filter((f) => f.at.y > 3);
    expect(falls.length).toBeGreaterThan(15);
    const behind = falls.filter(({ at, land }) => {
      const far = Math.hypot(land.x - at.x, land.z - at.z);
      return physics.raycastWorld({ x: at.x, y: 1, z: at.z }, { x: (land.x - at.x) / far, y: 0, z: (land.z - at.z) / far }, far) !== null;
    });
    expect(behind.map(({ at, land }) => [at, land])).toEqual([]);
  }, 60000);

  it('is a trap when the only ground near lies under its floor', () => {
    const { issues } = validateMapNavigation(walledDeck(), false);
    const traps = issues.filter((i) => i.code === 'nav.trap');
    expect(traps).toHaveLength(1);
    expect(traps[0]!.message).toContain('nobody gets out');
  }, 60000);
});

describe('a room cut off from its own floor by a sill', () => {
  it.each([
    ['the hall under it', mezzanine(), { x: 5, y: 3.6, z: 6 }],
    ['a gallery beside it, behind a wall,', gallery(), { x: 5, y: 3.6, z: 3.4 }],
  ])('is left over the sill, though %s is full of nearer places', (_what, map, at) => {
    const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    try {
      const c = m.addBot('b', CORE_BOT_PROFILES[0]!)!;
      for (let i = 0; i < 60; i++) m.step();
      rebuilt(m);
      const nav = (m as unknown as { nav: { stranded(p: Vec3): boolean } }).nav;
      setDown(c, at);
      expect(nav.stranded(c.move.pos)).toBe(true);
      let i = 0;
      while (i < 600 && (!c.move.grounded || nav.stranded(c.move.pos))) {
        m.step();
        i++;
      }
      expect(i / 60).toBeLessThan(4);
      expect(c.move.pos.y).toBeGreaterThan(3.5);
    } finally {
      m.destroy();
    }
  }, 60000);
});

describe('a nook beside a stair, off the bots\' map', () => {
  it('is left by the hop onto the steps: planned anew in mid-hop, the way starts on the stair, not beside it', () => {
    const map = nook();
    const goal = { x: 6.6, y: 4, z: 32 };
    const took = Array.from({ length: 10 }, (_, seed) => {
      const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, seed + 1);
      try {
        const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
        for (let i = 0; i < 60; i++) m.step();
        setDown(c, { x: 9, y: 0, z: 9 });
        expect((m as unknown as { nav: { nearestPoly(p: Vec3, e: Vec3): unknown } }).nav.nearestPoly(c.move.pos, { x: 0.3, y: 0.6, z: 0.3 })).toBeFalsy();
        // (Sent there and nowhere else.)
        (m as unknown as { botGoal(): unknown }).botGoal = () => ({ pos: goal, radius: 1.2 });
        for (let i = 1; i <= 900; i++) {
          m.step();
          if (c.move.grounded && c.move.pos.y > 3.8 && c.move.pos.z > 13) return i / 60;
        }
        return Infinity;
      } finally {
        m.destroy();
      }
    });
    // (Before: some took over 20 s, and others were still in there after 40, hopping onto the steps and running off their side.)
    expect(Math.max(...took)).toBeLessThan(8);
  }, 60000);
});

describe('a bot on a lift on its way', () => {
  it('stays aboard when it plans its way anew over the ground, and gets off at the top', () => {
    const map = lift();
    const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
    const top = () => m.scenario.liftViews()[0]!.top.y;
    for (let i = 0; i < 1200 && top() > 0.4; i++) m.step();
    for (let i = 0; i < 1200 && top() < 3.4; i++) m.step();
    // On the platform on its way up, over 3 m from the ground and from the deck, with a goal on the deck and no way in hand.
    c.move.pos = { x: 9.3, y: top(), z: 8 };
    c.move.velY = 0;
    Object.assign(c.bot!, { goal: { x: 4, y: 6.3, z: 8 }, path: [], pathIndex: 0, link: null, lastPathTick: -1000 });
    let least = Infinity;
    for (let i = 0; i < 600 && !(c.move.grounded && c.move.pos.x < 7.9); i++) {
      m.step();
      least = Math.min(least, c.move.pos.y);
    }
    expect(least).toBeGreaterThan(3);
    expect(c.move.pos.y).toBeCloseTo(6.3, 1);
    m.destroy();
  }, 60000);
});

describe('a lift whose landing lies off its platform', () => {
  /** A match with one bot at `at`, its goal always `goal.pos`. */
  const one = (map: MapDocument, at: Vec3, goal: { pos: Vec3 }) => {
    const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
    (m as unknown as { botGoal: () => { pos: Vec3; radius: number } }).botGoal = () => ({ pos: goal.pos, radius: 1.2 });
    c.move.pos = { ...at };
    c.move.velY = 0;
    return { m, c };
  };

  it('is ridden up, not walked over to stand under the landing', () => {
    const { m, c } = one(landingLift(), { x: 14, y: 0, z: 12 }, { pos: { x: 4, y: 6.3, z: 8 } });
    let up = -1;
    for (let i = 0; i < 60 * 30 && up < 0; i++) {
      m.step();
      if (c.move.grounded && c.move.pos.y > 6.2 && c.move.pos.x < 7.8) up = i;
    }
    expect(up).toBeGreaterThan(0);
    m.destroy();
  }, 60000);

  it('is not left between its ends when the goal moves on', () => {
    const goal = { pos: { x: 4, y: 6.3, z: 8 } };
    const { m, c } = one(landingLift(), { x: 14, y: 0, z: 12 }, goal);
    const top = () => m.scenario.liftViews()[0]!.top.y;
    const aboard = () => Math.abs(c.move.pos.y - top()) < 0.4 && Math.hypot(c.move.pos.x - 9.8, c.move.pos.z - 8) < 2.2;
    for (let i = 0; i < 60 * 30 && !(aboard() && top() > 2.5); i++) m.step();
    expect(aboard()).toBe(true);
    goal.pos = { x: 20, y: 0, z: 20 };
    while (top() < 5.6) {
      m.step();
      expect(aboard()).toBe(true);
    }
    m.destroy();
  }, 60000);
});

describe('a lift that is somewhere else', () => {
  /** A match on the high lift's map with one bot at `at`, its goal always `goal`; `open()`: the furthest it has been over its platform inside the shaft (m). */
  const one = (map: MapDocument, at: Vec3, goal: Vec3) => {
    const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
    (m as unknown as { botGoal: () => { pos: Vec3; radius: number } }).botGoal = () => ({ pos: goal, radius: 1.2 });
    const top = () => m.scenario.liftViews()[0]!.top.y;
    let open = 0;
    const step = () => {
      m.step();
      const p = c.move.pos;
      if (Math.abs(p.x - 9.5) < 1.3 && Math.abs(p.z - 8) < 1.3) open = Math.max(open, p.y - top());
    };
    /** Ticks with the body put back to `where` each time, as long as `when()` holds. */
    const held = (where: Vec3, when: () => boolean) => {
      while (when()) {
        c.move.pos = { ...where };
        c.move.velY = 0;
        m.step();
      }
    };
    c.move.pos = { ...at };
    return { m, c, step, held, top, open: () => open };
  };
  const deck: Vec3 = { x: 4, y: 14.3, z: 8 };
  const ground: Vec3 = { x: 17, y: 0, z: 17 };

  it('is waited for on the landing above: nobody walks on into the open shaft', () => {
    // Wherever the platform is when it sets out.
    for (const wait of [60, 180, 300, 420]) {
      const { m, c, step, held, open } = one(highLift(), deck, ground);
      const until = m.tick + wait;
      held(deck, () => m.tick < until);
      for (let i = 0; i < 60 * 30 && c.move.pos.y > 1; i++) step();
      expect(c.move.pos.y).toBeLessThan(1);
      expect(open()).toBeLessThan(1);
      expect(c.health).toBe(100);
      m.destroy();
    }
  }, 60000);

  it('is boarded when it comes, whichever of its blocks comes first: a cab whose sill does', () => {
    // Express Lobby's cabs: a sill 0.6 m wide on the landing's side is the first block, the floor the second. Their bots
    // took the sill for the platform, and the landing's edge for a place on it: they stood there while cab after cab left.
    const map = highLift();
    map.entities = map.entities.filter((e) => e.id !== 'cage');
    map.entities.push(block('sill', [8.3, 0, 8], [0.6, 0.3, 3]), block('cage', [9.8, 0, 8], [2.4, 0.3, 3]));
    (map.entities.find((e) => e.kind === 'mover') as unknown as { blocks: string[] }).blocks = ['sill', 'cage'];
    for (const wait of [60, 180, 300, 420]) {
      const { m, c, step, held } = one(map, deck, ground);
      const until = m.tick + wait;
      held(deck, () => m.tick < until);
      for (let k = 0; k < 60 * 30 && c.move.pos.y > 1; k++) step();
      expect(c.move.pos.y).toBeLessThan(1);
      expect(c.health).toBe(100);
      m.destroy();
    }
  }, 60000);

  it('is as wide as its floor on Express Lobby, and ends before the landings', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/express_lobby.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('express_lobby');
    const { map } = r;
    const m = new Match(map, { ...rulesForMode(map, 'core.koth'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const lifts = m.scenario.liftViews();
    expect(lifts.length).toBe(12);
    for (const l of lifts) {
      // The cabs' shafts are round x -6, 0 and 6, z 3 and -3; a cab is 3.2 m square, sill and floor together.
      expect(Math.min(...[-6, 0, 6].map((x) => Math.abs(l.top.x - x)))).toBeLessThan(0.05);
      expect(Math.abs(Math.abs(l.top.z) - 3)).toBeLessThan(0.05);
      expect(l.half).toBeCloseTo(1.6, 5);
    }
    m.destroy();
  }, 60000);

  it('is passed by whoever isn\'t going with it', () => {
    // A wall beside the lift: the way round its end comes by the foot of the shaft.
    const map = highLift();
    map.entities.push(block('wall', [15.5, 0, 9.8], [9, 3, 0.4]));
    const goal = { x: 17, y: 0, z: 6 };
    const { m, c, step, held, top } = one(map, { x: 17, y: 0, z: 14 }, goal);
    held({ x: 17, y: 0, z: 14 }, () => top() < 3);
    let there = -1;
    for (let i = 0; i < 60 * 20 && there < 0; i++) {
      step();
      if (Math.hypot(c.move.pos.x - goal.x, c.move.pos.z - goal.z) < 1.5) there = i / 60;
    }
    expect(there).toBeGreaterThan(0);
    // (16 m at a run; it stood 6 s before the shaft.)
    expect(there).toBeLessThan(5.5);
    m.destroy();
  }, 60000);
});

describe('a ladder behind a balustrade', () => {
  it('is gone down on its rungs: over the balustrade at once, and caught by them, not past them', () => {
    const map = railed();
    map.physics = { gravity: 1, fallDamage: true };
    const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
    (m as unknown as { botGoal: () => { pos: Vec3; radius: number } }).botGoal = () => ({ pos: { x: 20, y: 0, z: 14 }, radius: 1.2 });
    c.move.pos = { x: 4, y: 6, z: 8 };
    c.move.velY = 0;
    let at = -1;
    let over = -1;
    let down = -1;
    let rungs = 0;
    for (let i = 0; i < 60 * 15 && down < 0; i++) {
      m.step();
      if (at < 0 && c.move.pos.x > 7.2) at = i;
      if (over < 0 && c.move.pos.x > 7.9) over = i;
      if (c.move.climb) rungs++;
      if (c.move.grounded && c.move.pos.y < 0.3) down = i;
    }
    expect(at).toBeGreaterThan(0);
    expect(over - at).toBeLessThan(45);
    // (6 m at 3.2 m a second.)
    expect(rungs).toBeGreaterThan(80);
    expect(down).toBeGreaterThan(0);
    expect(c.health).toBe(100);
    m.destroy();
  }, 60000);
});

describe('the way onto the bots\' map', () => {
  it('is beside what a body stands on, not right through it; and a place overhead is not its own', () => {
    for (const [map, at] of [
      [landing(), { x: 10, y: 4, z: 10 }],
      [gap(), { x: 9.5, y: 0, z: 10 }],
      [shelf(), { x: 8, y: 2, z: 8 }],
    ] as const) {
      const { nav, physics } = mapNavigation(map);
      const clear = (a: Vec3, b: Vec3) => crossable((c, d) => physics.lineOfSight(c, d), a, b, [0.5, 1.2]);
      expect(nav.stands(at, clear)).toBe(false);
      const to = nav.wayOnto(at, clear)!;
      expect(to).not.toBeNull();
      expect(Math.hypot(to.x - at.x, to.z - at.z)).toBeGreaterThan(0.6);
      expect(to.y).toBeLessThan(0.5);
      expect(clear(at, to)).toBe(true);
      expect(nav.stands(to, clear)).toBe(true);
      physics.free();
      nav.destroy();
    }
  });

  it('leads back to the main area where there is such a way, though a pit is nearer; into the pit only where there is none', () => {
    const { nav, physics } = mapNavigation(pit());
    const clear = (a: Vec3, b: Vec3) => crossable((c, d) => physics.lineOfSight(c, d), a, b, [0.5, 1.2]);
    expect(nav.stranded({ x: 16, y: 0, z: 0 })).toBe(true);
    const off = nav.wayOnto({ x: 12, y: 3, z: 0 }, clear)!;
    expect(off.x).toBeLessThan(9.9);
    expect(nav.stranded(off)).toBe(false);
    const down = nav.wayOnto({ x: 16, y: 2, z: 0 }, clear)!;
    expect(down.x).toBeGreaterThan(12.5);
    expect(down.y).toBeLessThan(0.5);
    physics.free();
    nav.destroy();
  });
});

describe('a route that starts beside the bot, not under it', () => {
  it("is begun at its start from a ladder's landing on Express Lobby, not cut across the landing's open side", () => {
    // The landing (1.8 by 1.4 m) is behind a rail from the walkway its routes start on. Their first corner counted as where
    // the bot stood: it walked straight for the walkway's far end, off the landing's side, 16 m up.
    const r = loadMap(readFileSync(new URL('../../../maps/express_lobby.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('express_lobby');
    for (const x of [11.4, 11.8, 12.2]) {
      const m = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
      const c = m.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 100 })!;
      const goal = { x: -11, y: 16, z: -8.1 };
      (m as unknown as { botGoal: () => { pos: Vec3; radius: number } }).botGoal = () => ({ pos: goal, radius: 1.2 });
      for (let i = 0; i < 90; i++) {
        c.move.pos = { x, y: 16.02, z: -5.9 };
        c.move.velY = 0;
        m.step();
      }
      let low = Infinity;
      let there = false;
      for (let i = 0; i < 60 * 15 && !there; i++) {
        m.step();
        low = Math.min(low, c.move.pos.y);
        there = Math.hypot(c.move.pos.x - goal.x, c.move.pos.z - goal.z) < 2;
      }
      expect(low).toBeGreaterThan(15.5);
      expect(there).toBe(true);
      m.destroy();
    }
  }, 60000);
});

// The wall a front drawn from models puts over its roof line is as solid as it looks (map/parapets.ts; owner, 2026-12-23,
// PARAPET-SOLID: rounds went through it and a body lying flat slid off the roof), and it is open, in the picture and for
// whoever walks there alike, where a way comes onto the roof. St. Jasper's own stone is the control: facadeCover.test.ts.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  BOT_DIFFICULTIES,
  BUTTON_FIRE,
  CORE_BOT_PROFILES,
  DEFAULT_DEATHMATCH_RULES,
  FACADES,
  MODEL_FACADES,
  MapEntity,
  PLAYER,
  PhysicsWorld,
  buildFacades,
  buildMapDecor,
  buildMapGeometry,
  getWeapon,
  initPhysics,
  isDrawnBox,
  loadMap,
  rulesForMode,
  weaponCode,
  type Facade,
  type FacadePiece,
  type MapDocument,
  type WorldBox,
} from '../src/index.ts';
import { underCover } from '../src/map/indoors.ts';
import { Match, initNavigation, mapNavigation, type Combatant } from '../src/match.ts';
import { parkourInput, type ParkourLink } from '../src/nav/parkour.ts';
import { emptyInput, mapLadders, stepMovement } from '../src/sim/movement.ts';
import { mergeBoxes } from '../src/sim/physics.ts';
import { drawn, reach, type P3 } from './facadeTriangles.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const FRONTS = [...MODEL_FACADES];
type Tile = MapDocument['classicStructure']['tiles'][number];
type Side = 'N' | 'E' | 'S' | 'W';
const room = (facade: Facade): Tile => ({ id: 'hall', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, options: { facade, ceiling: 'roof' } });
/** A room with this front, its roof line at 4 m, and what stands beside it. */
const hall = (facade: Facade, entities: object[] = [], tiles: Tile[] = []): MapDocument => {
  const map = makeMap([room(facade), ...tiles]);
  return { ...map, entities: [...map.entities, ...entities.map((e) => MapEntity.parse(e))] };
};
const block = (id: string, position: P3, size: P3, more: object = {}) => ({ id, kind: 'block', position, size, yaw: 0, behaviour: 'solid', ...more });
const ROOF = 4;
/** Where the fronts' faces stand, out from the room's middle, and how high each one's parapet goes over the roof line. */
const FACE = 4.32;
const TALL: Partial<Record<Facade, number>> = { brick: 1.333, storefront: 1.333, plaster: 1.331, hull: 0.45, glass: 0.6, neon: 0.7 };
const OUT: Record<Side, readonly [number, number]> = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
/** A place seen from the front on one side: along its wall, out from the room's middle, up from the roof line. */
const place = (side: Side, u: number, v: number, y: number): P3 => {
  const [ox, oz] = OUT[side];
  return [ox * v + Math.abs(oz) * u, ROOF + y, oz * v + Math.abs(ox) * u];
};

/** A map as one looks at it (the fronts' models, the boxes that are drawn) and as a round meets it. */
function both(map: MapDocument) {
  const geometry = buildMapGeometry(map);
  // (Only what stands over the roof line is looked at here.)
  const triangles = drawn(map).filter((t) => t.some((p) => p[1] > ROOF - 0.05));
  const shown = new PhysicsWorld([...geometry.filter(isDrawnBox), ...buildMapDecor(map)], null);
  const solid = new PhysicsWorld(geometry, null);
  const v = ([x, y, z]: P3) => ({ x, y, z });
  return {
    solid,
    sees: (from: P3, dir: P3) => Math.min(reach(triangles, from, dir), shown.raycastWorld(v(from), v(dir), 30) ?? Infinity),
    meets: (from: P3, dir: P3) => solid.raycastWorld(v(from), v(dir), 30) ?? Infinity,
    free: () => (shown.free(), solid.free()),
  };
}

/**
 * How far apart a look and a round may end on a front, and how near to an outline they may differ. (The shop front and
 * the plaster are mouldings, told by a few boxes: seen askew, a hand's or two between them. The plaster's brackets,
 * between 0.25 and 0.86 m, are only drawn: they hang under what is solid.)
 */
const loose = (facade: Facade) => ({
  far: facade === 'plaster' ? 0.38 : facade === 'storefront' ? 0.23 : 0.08,
  edge: facade === 'plaster' ? 0.14 : 0.02,
  bracket: (y: number) => facade === 'plaster' && y > 0.25 && y < 0.86,
});

/**
 * Looks at the parapets on these sides, from outside and from the roof, straight on and askew, all along them and round
 * their corners: where a look ends and a round flies on, or the other way round, or the two end apart.
 */
function apart(map: MapDocument, facade: Facade, sides: readonly Side[], step: readonly [number, number]): { looks: number; stopped: number; off: string[] } {
  const w = both(map);
  const off: string[] = [];
  let [looks, stopped] = [0, 0];
  const { far, edge, bracket } = loose(facade);
  for (const side of sides) {
    const [ox, oz] = OUT[side];
    for (const from of [FACE + 3.2, 1]) {
      for (const turn of [0, 35, -50]) {
        const s = from > FACE ? -1 : 1;
        const [c, n] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
        const dir: P3 = [s * (ox * c - oz * n), 0, s * (oz * c + ox * n)];
        // (Each look crosses the line of the front's face at u.)
        const back = Math.abs(from - FACE) / c;
        const start = (u: number, y: number): P3 => {
          const p = place(side, u, FACE, y);
          return [p[0] - dir[0] * back, p[1], p[2] - dir[2] * back];
        };
        const look = (u: number, y: number) => {
          const [a, b] = [w.sees(start(u, y), dir), w.meets(start(u, y), dir)];
          return [a > back + 1.2 ? Infinity : a, b > back + 1.2 ? Infinity : b] as const;
        };
        const same = (u: number, y: number) => {
          const [a, b] = look(u, y);
          return a === b || Math.abs(a - b) <= far;
        };
        for (let y = 0.04; y < 1.6; y += step[1]) {
          for (let u = -4.7; u <= 4.7; u += step[0]) {
            const at = start(u, y);
            if (from < FACE && Math.max(Math.abs(at[0]), Math.abs(at[2])) > 3.4) continue;
            const [a, b] = look(u, y);
            looks++;
            if (b < Infinity) stopped++;
            if (a === b || Math.abs(a - b) <= far || (bracket(y) && a < b)) continue;
            // (Right at an outline a look and a round may differ.)
            if ([[-edge, 0], [edge, 0], [0, -0.02], [0, 0.02]].some(([du, dy]) => same(u + du!, y + dy!))) continue;
            off.push(`side ${side} from ${from.toFixed(1)} turned ${turn}, ${u.toFixed(2)} along, ${y.toFixed(2)} up: seen ${a.toFixed(2)}, met ${b.toFixed(2)}`);
          }
        }
      }
    }
  }
  w.free();
  return { looks, stopped, off };
}

describe('a drawn parapet stops what it looks as if it stops', () => {
  it.each(FRONTS)('%s: looks and rounds end at the same place, from outside and from the roof, all along it and round its corners', (facade) => {
    const { looks, stopped, off } = apart(hall(facade), facade, ['N', 'E', 'S', 'W'], [0.29, 0.13]);
    expect(off).toEqual([]);
    expect(looks).toBeGreaterThan(6000);
    // (Its share of the 1.6 m looked at.)
    expect(stopped / looks).toBeGreaterThan(TALL[facade]! / 1.6 - 0.12);
  });

  it.each(FRONTS)('%s: a body lying flat stays on the roof, wherever it crawls to', (facade) => {
    const physics = new PhysicsWorld(buildMapGeometry(hall(facade)), null);
    const body = physics.createPlayerCollider();
    for (const side of ['N', 'E', 'S', 'W'] as const) {
      const [ox, oz] = OUT[side];
      for (let u = -3.5; u <= 3.5; u += 0.7) {
        const [x, y, z] = place(side, u, 2.5, 0.02);
        let pos = { x, y, z };
        for (let i = 0; i < 60; i++) pos = physics.moveCharacter(body, pos, { x: ox * 0.05, y: -0.05, z: oz * 0.05 }, 0.8, 0.4).feet;
        expect(pos.y, `${side} ${u.toFixed(1)}`).toBeGreaterThan(ROOF - 0.1);
        expect(ox * pos.x + oz * pos.z, `${side} ${u.toFixed(1)}`).toBeLessThan(FACE);
      }
    }
    physics.free();
  });

  // A skin is a few centimetres of model: a round takes it for the wall it stands for (WorldBox.thick).
  describe('in a match', () => {
    const arm = (c: Combatant, id: string) => {
      const def = getWeapon(id);
      c.weapons.set(weaponCode(def), { def, mag: 1000, reserve: 0, alt: 0 });
      c.current = weaponCode(def);
      c.raiseTicks = 0;
      c.fireCooldown = 0;
    };
    /** Damage one level round, `h` over the roof line, does to somebody standing on the roof behind the parapet. */
    function hit(map: MapDocument, h: number, gun: string): number {
      const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
      const a = match.addHuman('a')!;
      const b = match.addHuman('b')!;
      a.move = { pos: { x: 0.3, y: ROOF + h - PLAYER.eyeHeight, z: 13 }, velY: 0, grounded: true };
      b.move = { pos: { x: 0.3, y: ROOF, z: 3 }, velY: 0, grounded: true };
      arm(a, gun);
      match.queueInputs(a.slot, [{ seq: 1, forward: 0, right: 0, yaw: Math.PI, pitch: 0, buttons: BUTTON_FIRE }]);
      for (let i = 0; i < 9; i++) match.step();
      const lost = 100 - b.health;
      match.destroy();
      return lost;
    }
    it.each(FRONTS)('%s: it stops the pistol, the SMG and the rifle; the precision rifle gets through, weakened (but not through the neon block\'s concrete)', (facade) => {
      const h = Math.min(0.73, TALL[facade]! * 0.6);
      const stand = block('stand', [0, 0, 13], [4, ROOF + h - PLAYER.eyeHeight, 4]);
      const shut = hall(facade, [stand]);
      const open = hall('none', [stand]);
      for (const gun of ['core.pistol', 'core.smg', 'core.rifle']) {
        expect(hit(open, h, gun), `${gun}, no front`).toBeGreaterThan(0);
        expect(hit(shut, h, gun), gun).toBe(0);
      }
      const through = hit(shut, h, 'core.sniper');
      if (facade === 'neon') return expect(through).toBe(0);
      expect(through).toBeGreaterThan(0);
      expect(through).toBeLessThan(hit(open, h, 'core.sniper') * 0.8);
    });
  });
});

/** Walks somebody in over the front's line from 1.2 m outside: where they end, in from there and over the roof line. */
function walkIn(boxes: WorldBox[], side: Side, u: number, scale = 1, ladders: Parameters<typeof stepMovement>[7] = {}): { in: number; up: number } {
  const physics = new PhysicsWorld(boxes, null);
  const [ox, oz] = OUT[side];
  const [x, , z] = place(side, u, FACE + 1.2, 0);
  const ground = 1.2 - (physics.raycastWorld({ x, y: ROOF + 1.2, z }, { x: 0, y: -1, z: 0 }, 3) ?? 1.2);
  const body = physics.createPlayerCollider();
  let me: ReturnType<typeof stepMovement> = { pos: { x, y: ROOF + ground + 0.02, z }, velY: 0, grounded: true };
  for (let i = 0; i < 70; i++) {
    me = stepMovement(physics, body, me, { ...emptyInput(i), forward: 1, yaw: Math.atan2(-ox, -oz) }, 1, 1 / 60, 1, { ...ladders, scale });
    if (ox * me.pos.x + oz * me.pos.z < 2.5) break;
  }
  physics.free();
  return { in: ox * me.pos.x + oz * me.pos.z, up: me.pos.y - ROOF };
}

describe('a way onto the roof opens the parapet, in the picture and for whoever walks there alike', () => {
  interface Way {
    side: Side;
    /** Its middle along the wall, and how high it comes in over the roof line. */
    at: number;
    rise: number;
    entities?: object[];
    tiles?: Tile[];
    /** What the way is made of while it is there (a mover at its stop, a block that is no part of the level). */
    there?: object[];
  }
  const ride = (y: number) => block('cabin', [1, y, 6.1], [2.4, 0.3, 3.2]);
  const WAYS: Record<string, Way> = {
    'a bridge': { side: 'N', at: 0, rise: 0, tiles: [{ id: 'deck', tile: 'core.bridge', x: 0, y: 1, z: 1, rotation: 0 }] },
    'open stairs': { side: 'W', at: 0, rise: 0, tiles: [{ id: 'steps', tile: 'core.stairs_open', x: -1, y: 0, z: 0, rotation: 0 }] },
    'a plank a step up': { side: 'E', at: -1.5, rise: 0.2, entities: [block('plank', [6.2, 3.9, -1.5], [4, 0.3, 1.4])] },
    'a plank a step down': { side: 'E', at: 1, rise: -0.2, entities: [block('plank', [6.2, 3.5, 1], [4, 0.3, 1.4])] },
    'a plank that breaks': { side: 'S', at: 0.5, rise: 0, entities: [block('plank', [0.5, 3.7, -6.2], [1.4, 0.3, 4], { behaviour: 'breakable' })], there: [block('plank', [0.5, 3.7, -6.2], [1.4, 0.3, 4])] },
    'a block ramp': { side: 'S', at: 0, rise: -0.05, entities: [block('ramp', [0, 2.52, -6.5], [2, 0.3, 5], { pitch: 0.5 })] },
    'a lift’s stop': { side: 'N', at: 1, rise: 0, entities: [ride(-0.3), { id: 'lift', kind: 'mover', position: [1, 0, 6.1], yaw: 0, blocks: ['cabin'], points: [[0, 0, 0], [0, 4, 0]] }], there: [ride(3.7)] },
  };
  const NAMES = Object.keys(WAYS);
  const mapOf = (facade: Facade, w: Way) => hall(facade, w.entities, w.tiles);

  describe.each(NAMES)('%s', (name) => {
    const way = WAYS[name]!;
    it.each(FRONTS)('%s: people of every size walk in, and nothing is seen across it', (facade) => {
      const map = mapOf(facade, way);
      const there = way.there ? buildMapGeometry({ ...makeMap([]), entities: way.there.map((e) => MapEntity.parse(e)) }) : [];
      for (const scale of [1, BODY_SIZES.large.scale]) {
        const end = walkIn([...buildMapGeometry(map), ...there], way.side, way.at, scale);
        expect(end.in, `${scale} of a body, ends ${JSON.stringify(end)}`).toBeLessThan(3);
        expect(end.up).toBeCloseTo(0, 1);
      }
      const w = both(map);
      const [ox, oz] = OUT[way.side];
      for (const u of [-0.42, 0, 0.42]) {
        for (let y = Math.max(way.rise, 0) + 0.06; y < 1.5; y += 0.12) {
          const from = place(way.side, way.at + u, FACE + 0.9, y);
          expect(Math.min(w.sees(from, [-ox, 0, -oz]), 2), `seen ${u} along, ${y.toFixed(2)} up`).toBe(2);
          expect(Math.min(w.meets(from, [-ox, 0, -oz]), 2), `met ${u} along, ${y.toFixed(2)} up`).toBe(2);
        }
      }
      w.free();
    });

    it.each(FRONTS)('%s: beside it the parapet stands as it did, and is as solid as it looks', (facade) => {
      const map = mapOf(facade, way);
      const w = both(map);
      const [ox, oz] = OUT[way.side];
      const beside = way.at > 0 ? way.at - 2.6 : way.at + 2.6;
      for (const u of [beside, beside - 0.2, beside + 0.2]) {
        const from = place(way.side, u, 1, TALL[facade]! * 0.5);
        expect(w.sees(from, [ox, 0, oz]), `seen at ${u}`).toBeLessThan(3.6);
        expect(w.meets(from, [ox, 0, oz]), `met at ${u}`).toBeLessThan(3.6);
      }
      w.free();
      expect(apart(map, facade, [way.side], [0.13, 0.13]).off).toEqual([]);
      // The other three sides: what was drawn before, piece for piece.
      const on = (pieces: readonly FacadePiece[]) => pieces.filter((p) => ox * p.at[0] + oz * p.at[2] < 3.9).map((p) => JSON.stringify(p));
      expect(on(buildFacades(map))).toEqual(on(buildFacades(hall(facade))));
    });
  });

  it.each(FRONTS)('%s: the ends beside a way are closed: along the wall, from in the opening, a look and a round end at the same place', (facade) => {
    const way = WAYS['a plank a step down']!;
    const w = both(mapOf(facade, way));
    const { edge } = loose(facade);
    let [stopped, off] = [0, [] as string[]];
    for (const s of [1, -1]) {
      const look = (v: number, y: number) => {
        const from = place(way.side, way.at, FACE + v, y);
        const [a, b] = [w.sees(from, [0, 0, s]), w.meets(from, [0, 0, s])];
        return [a > 1.2 ? Infinity : a, b > 1.2 ? Infinity : b] as const;
      };
      const same = (v: number, y: number) => {
        const [a, b] = look(v, y);
        return a === b || Math.abs(a - b) <= 0.08;
      };
      for (let v = -0.6; v < 0.8; v += 0.045) {
        for (let y = 0.03; y < 1.5; y += 0.06) {
          const [a, b] = look(v, y);
          if (b < Infinity) stopped++;
          // (The plaster's brackets stand out from the wall.)
          if (same(v, y) || (facade === 'plaster' && v > 0.08 && y < 0.86 && a < b) || [[-edge, 0], [edge, 0], [0, -0.02], [0, 0.02]].some(([dv, dy]) => same(v + dv!, y + dy!))) continue;
          off.push(`${s > 0 ? 'one' : 'the other'} end, ${v.toFixed(2)} out, ${y.toFixed(2)} up: seen ${a.toFixed(2)}, met ${b.toFixed(2)}`);
        }
      }
    }
    w.free();
    expect(off).toEqual([]);
    expect(stopped).toBeGreaterThan(30);
  });

  /**
   * Climbs the ladder at `u` along the north front from every place a body can hang on it, in all three sizes: right at the
   * wall, behind the front's face (who walked along the wall, was pushed in or comes out of a window hangs there: on a
   * ladder one keeps the distance one took hold at), out to where one lets go; off its middle to both sides. Who doesn't get up?
   */
  function climbs(map: MapDocument, u: number): string[] {
    const physics = new PhysicsWorld(buildMapGeometry(map), null);
    const ladders = mapLadders(map.entities as Parameters<typeof mapLadders>[0]);
    const stuck: string[] = [];
    let tried = 0;
    for (const { scale } of Object.values(BODY_SIZES)) {
      const collider = physics.createPlayerCollider();
      for (const height of [0.5, 1.6]) for (const out of [-0.3, -0.15, 0, 0.15, 0.4, 0.7]) for (const side of [-0.6, -0.3, 0, 0.3, 0.6]) {
        const from = { x: u + side, y: height, z: ladders[0]!.pos.z + out };
        if (!physics.headroom(from, 1.8 * scale, PLAYER.radius * scale)) continue;
        tried++;
        let me: ReturnType<typeof stepMovement> = { pos: { ...from }, velY: 0, grounded: false };
        const up = () => me.pos.z < 3.4 && me.pos.y > ROOF - 0.1;
        for (let i = 0; i < 200 && !up(); i++) me = stepMovement(physics, collider, me, { ...emptyInput(i), forward: 1, yaw: Math.PI }, 1, 1 / 60, 1, { ladders, scale });
        if (!up()) stuck.push(`${scale} of a body from ${side} along, ${out} out, ${height} up ends ${Object.values(me.pos).map((n) => n.toFixed(2))}`);
      }
    }
    physics.free();
    expect(tried).toBeGreaterThan(80);
    return stuck;
  }

  it.each(FRONTS)('a ladder up the front: %s: whoever climbs it steps onto the roof, and nothing is drawn across its top', (facade) => {
    // Against the front's face, its top a little over the roof line, as the maps have them.
    const ladder = { id: 'ladder', kind: 'ladder', position: [-1, 0, FACE + 0.08], yaw: 0, height: 4.1, width: 0.9 };
    const map = hall(facade, [ladder]);
    const physics = new PhysicsWorld(buildMapGeometry(map), null);
    const ladders = mapLadders(map.entities as Parameters<typeof mapLadders>[0]);
    for (const scale of [1, BODY_SIZES.large.scale]) {
      const body = physics.createPlayerCollider();
      let me: ReturnType<typeof stepMovement> = { pos: { x: -1, y: 0.02, z: FACE + 0.9 }, velY: 0, grounded: true };
      for (let i = 0; i < 240 && me.pos.z > 1; i++) me = stepMovement(physics, body, me, { ...emptyInput(i), forward: 1, yaw: Math.PI }, 1, 1 / 60, 1, { ladders, scale });
      expect(me.pos.z, `${scale} of a body ends ${JSON.stringify(me.pos)}`).toBeLessThan(1.1);
      expect(me.pos.y).toBeCloseTo(ROOF, 1);
    }
    physics.free();
    expect(climbs(map, -1)).toEqual([]);
    const w = both(map);
    for (let y = 0.06; y < 1.5; y += 0.12) for (const u of [-1.45, -1, -0.55]) expect(Math.min(w.sees(place('N', u, FACE + 0.9, y), [0, 0, -1]), w.meets(place('N', u, FACE + 0.9, y), [0, 0, -1]), 2), `${u} along, ${y.toFixed(2)} up`).toBe(2);
    w.free();
    expect(apart(map, facade, ['N'], [0.13, 0.13]).off).toEqual([]);
    // One that goes on past the roof opens it as well (its top leans out over whoever climbs); one with its back to it doesn't.
    const past = hall(facade, [{ ...ladder, height: 4 + TALL[facade]! + 0.3 }]);
    expect(climbs(past, -1)).toEqual([]);
    expect(buildFacades(past)).toEqual(buildFacades(map));
    expect(buildFacades(hall(facade, [{ ...ladder, yaw: Math.PI }]))).toEqual(buildFacades(hall(facade)));
    // Beside a corner the column ends at the roof line, and whoever comes up right under it gets past it too.
    expect(climbs(hall(facade, [{ ...ladder, position: [3.6, 0, FACE + 0.08] }]), 3.6)).toEqual([]);
  });

  it.each(FRONTS)('at a corner: %s: the column stops at the roof line where it would leave too little room, else it stays beside the way', (facade) => {
    const plank = (x: number) => [block('plank', [x, 3.7, 6.2], [1.4, 0.3, 4])];
    const columns = (map: MapDocument) => buildFacades(map).filter((f) => f.at[1] >= 0 && f.at[1] < 0.1 && Math.abs(f.at[0]) > 4.1 && Math.abs(f.at[2]) > 4.1 && f.yaw === 0 && f.sx === 1 && !/Cornice/.test(f.piece));
    const tops = (map: MapDocument) => columns(map).map((f) => `${Math.sign(f.at[0])} ${Math.sign(f.at[2])}: ${(f.at[1] + f.sy * 4).toFixed(2)}`).sort();
    const plain = tops(hall(facade));
    expect(plain).toHaveLength(4);
    // Up to the corner: less than a large body's width would be left beside the column.
    const near = hall(facade, plank(3.7));
    const cut = tops(near).filter((c) => !plain.includes(c));
    expect(cut).toEqual(['1 1: 4.00']);
    expect(walkIn(buildMapGeometry(near), 'N', 3.7).in).toBeLessThan(3);
    expect(apart(near, facade, ['N', 'E'], [0.13, 0.13]).off).toEqual([]);
    // Further along: the column stays, and the way beside it is as wide as the plank leaves it.
    const far = hall(facade, plank(2.2));
    expect(tops(far)).toEqual(plain);
    expect(walkIn(buildMapGeometry(far), 'N', 2.2).in).toBeLessThan(3);
    expect(apart(far, facade, ['N', 'E'], [0.13, 0.13]).off).toEqual([]);
  });

  it('stays shut where nobody walks in: past a rail, behind a crate, at a floor half a storey off, at a ledge', () => {
    const shut = buildFacades(hall('brick'));
    const deck = block('deck', [0, 3.5, 7.4], [8, 0.5, 6]);
    expect(buildFacades(hall('brick', [deck]))).not.toEqual(shut);
    expect(walkIn(buildMapGeometry(hall('brick', [deck])), 'N', 0).in).toBeLessThan(3);
    const rail = block('rail', [0, 4, 4.7], [8, 1.1, 0.1]);
    expect(buildFacades(hall('brick', [deck, rail]))).toEqual(shut);
    expect(buildFacades(hall('brick', [deck, block('crate', [0, 4, 4.7], [7.2, 1.2, 0.8])]))).toEqual(shut);
    expect(buildFacades(hall('brick', [{ ...deck, position: [0, 1.7, 7.4] }]))).toEqual(shut);
    expect(buildFacades(hall('brick', [block('ledge', [0, 3.8, 4.5], [8, 0.2, 0.35])]))).toEqual(shut);
    // The top of a yard's wall, level with the roof of the house beside it (as in Glasswork Office), and two yards' walls
    // back to back, running out from the front (as in Serene City).
    const tile = (id: string, name: string, x: number, y: number, options = {}): Tile => ({ id, tile: name, x, y, z: 0, rotation: 0, options });
    const open = (map: MapDocument, a: number, b: number): string[] => {
      const physics = new PhysicsWorld(buildMapGeometry(map), null);
      const through: string[] = [];
      for (let x = a; x <= b; x += 0.1) if ((physics.raycastWorld({ x, y: ROOF + 0.6, z: -9 }, { x: 0, y: 0, z: 1 }, 9) ?? 9) > 4.6) through.push(x.toFixed(2));
      physics.free();
      return through;
    };
    const yard = tile('yard', 'core.yard', 0, -1);
    const one = hall('brick', [], [yard, tile('next', 'core.room', -1, -1, { ceiling: 'roof' })]);
    expect(buildMapGeometry(one).some((b) => b.kind === 'wall' && b.sourceId === 'yard' && b.max[1] === ROOF && b.min[0] === -4 && b.max[0] === -3.5), "the yard's own wall beside the next house").toBe(true);
    expect(open(one, -3.95, 3.95)).toEqual([]);
    const two = hall('brick', [], [yard, tile('wing', 'core.room', 1, 0, { facade: 'brick', ceiling: 'roof' }), tile('other', 'core.yard', 1, -1)]);
    expect(open(two, -3.95, 11.95)).toEqual([]);
    // A crate that leaves room beside it: the way goes round it.
    const past = hall('brick', [deck, block('crate', [1.5, 4, 4.7], [2, 1.2, 0.8])]);
    expect(walkIn(buildMapGeometry(past), 'N', -1.5).in).toBeLessThan(3);
    expect(apart(past, 'brick', ['N'], [0.13, 0.13]).off).toEqual([]);
  });
});

describe('a roof no way leads onto keeps its way down: over the parapet, as a player climbs it', () => {
  /** The hall on a lawn, everybody starting out there: its roof is out of anybody's way, and one gets there only through the air. */
  const alone = (facade: Facade, more: object[] = []): MapDocument => {
    const map = hall(facade, [block('lawn', [0, -0.5, 0], [40, 0.5, 40]), ...more]);
    return { ...map, entities: map.entities.map((e) => (e.kind === 'spawn' ? { ...e, position: [10, 0, 0] } : e)) };
  };
  const over = (l: ParkourLink): boolean => l.kind === 'drop' && l.takeoff >= 0;
  const BODIES = [{ scale: 1, speed: 1 }, { scale: 0.78, speed: 1.06 }, { scale: 1.18, speed: 0.94 }];
  /** The built fronts whose battlements shut a roof in as well (St. Jasper's terrace over the carriageway: whoever landed there stayed). */
  const BATTLEMENTS: Facade[] = ['gothic_stone', 'collegiate_stone', 'collegiate_red', 'collegiate_fieldstone', 'desert_ashlar', 'desert_plaster'];

  it.each([...FRONTS, ...BATTLEMENTS])('%s: there are ways over it, and every body lands behind it that jumps at the wall', (facade) => {
    const { nav, physics } = mapNavigation(alone(facade));
    expect(nav.stranded({ x: 0, y: ROOF, z: 0 })).toBe(false);
    const ways = nav.parkour.filter(over);
    expect(ways.length).toBeGreaterThan(1);
    const collider = physics.createPlayerCollider();
    for (const l of ways) {
      for (const { scale, speed } of BODIES) {
        for (const early of [0, 0.1, -0.07]) {
          let me: ReturnType<typeof stepMovement> = { pos: { ...l.start, y: l.start.y + 0.1 }, velY: 0, grounded: false };
          const env = { scale, autoChute: true };
          for (let i = 0; i < 12 && !me.grounded; i++) me = stepMovement(physics, collider, me, { ...emptyInput(i), yaw: l.yaw }, speed, 1 / 60, 1, env);
          let jumped = false;
          for (let i = 0; i < 240 && !(me.grounded && me.pos.y < 0.5); i++) {
            const c = parkourInput({ ...l, takeoff: Math.max(0, l.takeoff - early) }, me.pos, me.grounded, jumped, scale);
            jumped ||= c.jump;
            me = stepMovement(physics, collider, me, { ...emptyInput(i), forward: c.forward, yaw: c.yaw, buttons: c.buttons }, speed, 1 / 60, 1, env);
          }
          const what = `body ${scale}, ${early} m early, ended ${JSON.stringify(me.pos)}`;
          expect(me.pos.y, what).toBeLessThan(0.5);
          expect(Math.hypot(me.pos.x - l.end.x, me.pos.z - l.end.z), what).toBeLessThan(4);
        }
      }
    }
    nav.destroy();
    physics.free();
  });

  it('none where another way leads off the roof: a ladder, a ramp', () => {
    const ladder = { id: 'ladder', kind: 'ladder', position: [0, 0, 4.45], yaw: 0, height: 4.1 };
    const ramp = block('ramp', [0, 1.7, -8.44], [2, 0.3, 9.2], { pitch: 0.45 });
    for (const more of [ladder, ramp]) {
      const { nav, physics } = mapNavigation(alone('brick', [more]));
      const [lawn, roof] = [{ x: 10, y: 0, z: 0 }, { x: 0, y: ROOF, z: 0 }];
      expect(nav.findPath(lawn, roof), `${more.kind}: up`).not.toBeNull();
      expect(nav.findPath(roof, lawn), `${more.kind}: down`).not.toBeNull();
      expect(nav.parkour.filter(over), more.kind).toEqual([]);
      nav.destroy();
      physics.free();
    }
  });

  it('every front there is lets whoever stands on its roof get down', () => {
    for (const facade of FACADES) {
      const { nav, physics } = mapNavigation(alone(facade));
      expect(nav.stranded({ x: 0, y: ROOF, z: 0 }), facade).toBe(false);
      nav.destroy();
      physics.free();
    }
  });

  it.each([...FRONTS, ...BATTLEMENTS])('%s: a bot that lands up there is down again soon, and whoever stands there is in play', (facade) => {
    const map = alone(facade);
    const match = new Match(map, { ...rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
    const me = match.addHuman('me')!;
    match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true);
    for (let i = 0; i < 700; i++) match.step();
    expect(match.inPlay({ x: 0, y: ROOF, z: 0 }, true)).toBe(true);
    const bot = match.combatants().find((c) => c.kind !== 'human')!;
    bot.move = { pos: { x: 0, y: ROOF + 0.1, z: 0 }, velY: 0, grounded: false };
    // (Somebody to go for, out on the lawn.)
    me.move = { pos: { x: 14, y: 0.05, z: 14 }, velY: 0, grounded: true };
    let ticks = 0;
    while (ticks < 60 * 15 && bot.move.pos.y > 1) {
      match.step();
      ticks++;
    }
    expect(bot.move.pos.y, `after ${ticks} ticks at ${JSON.stringify(bot.move.pos)}`).toBeLessThan(1);
    expect(bot.alive).toBe(true);
    match.destroy();
  });
});

describe('what else the parapets stand beside', () => {
  it('the roof goes on to the front in the look of what lies beside it: the roof, a yard\'s wall, a block laid there', () => {
    const yard: Tile = { id: 'yard', tile: 'core.yard', x: 1, y: 0, z: 0, rotation: 0, options: {} };
    const slab = block('slab', [0, ROOF - 0.1, 3.5], [2, 0.1, 1], { material: 'core.pbr_steel', tint: '#445566' });
    const strips = buildMapDecor(hall('brick', [slab], [yard])).filter((b) => b.kind === 'trim' && b.paint);
    const at = (x: number, z: number) => strips.filter((b) => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2]).map(({ sourceId, paint, surface }) => [sourceId, paint, surface?.material]);
    expect(at(-3, 4.1)).toEqual([['hall', 'roof', undefined]]);
    expect(at(0, 4.1)).toEqual([['slab', 'floor', 'core.pbr_steel']]);
    expect(at(-4.1, 0)).toEqual([['hall', 'roof', undefined]]);
    // (The yard builds the wall between the two: the front stands before that.)
    expect(at(4.6, 0)).toEqual([['yard', 'walls', undefined]]);
    expect(at(4.25, 4.1)).toEqual([['yard', 'walls', undefined]]);
    // All round, no gap and nothing twice (the two fronts beside the yard go on over its wall, half a metre each).
    const length = strips.reduce((sum, b) => sum + Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]), 0);
    expect(length).toBeCloseTo(4 * 8 + 2 * 0.5, 2);
  });

  it('a floor that goes on over the slit, level with the roof: the strip lies on it, or the front below shows through', () => {
    const tops = (map: MapDocument) =>
      buildMapDecor(map)
        .filter((b) => b.kind === 'trim' && b.paint && b.max[2] > 4 + 0.3 && b.min[2] < 4.02)
        .map((b) => [+b.min[0].toFixed(2), +b.max[0].toFixed(2), +(b.max[1] - ROOF).toFixed(3)])
        .sort((p, q) => p[0]! - q[0]!);
    const bridge: Tile = { id: 'deck', tile: 'core.bridge', x: 0, y: 1, z: 1, rotation: 0 };
    // (The bridge is 3 m wide, its rails stand on its last 12 cm: over the opening, and only there.)
    for (const facade of ['brick', 'neon'] as const) {
      const found = tops(hall(facade, [], [bridge]));
      const over = found.filter(([, , y]) => y! > 0);
      expect(new Set(over.map(([, , y]) => y)), facade).toEqual(new Set([0.02]));
      expect(over[0]![0], facade).toBeGreaterThan(-1.51);
      expect(over[over.length - 1]![1], facade).toBeLessThan(1.51);
      expect(over.reduce((sum, [a, b]) => sum + b! - a!, 0), facade).toBeGreaterThan(2.5);
      expect(found.filter(([a, b]) => b! < -1.51 || a! > 1.51).every(([, , y]) => y === -0.01), facade).toBe(true);
    }
    // A ladder's opening, a deck a step lower and one that ends at the front's face leave it under the roof line.
    const ladder = { id: 'ladder', kind: 'ladder', position: [0, 0, 4.45], yaw: 0, height: 4.1 };
    const low = block('deck', [0, 3.4, 6], [3, 0.5, 4]);
    const outside = block('deck', [0, 3.5, 6.33], [3, 0.5, 4]);
    for (const more of [ladder, low, outside]) expect(tops(hall('brick', [more])).every(([, , y]) => y === -0.01), more.kind + String(more.position)).toBe(true);
  });

  it('boxes joined for physics keep how thick a round takes them for', () => {
    const at = (x: number, more: Partial<WorldBox> = {}): WorldBox => ({ min: [x, 4, 0], max: [x + 1, 5, 0.04], kind: 'prop', sourceId: 'hall', ...more });
    expect(mergeBoxes([at(0, { thick: 0.32 }), at(1, { thick: 0.32 })])).toMatchObject([{ min: [0, 4, 0], max: [2, 5, 0.04], thick: 0.32 }]);
    expect(mergeBoxes([at(0, { thick: 0.32 }), at(1)])).toHaveLength(2);
    expect(mergeBoxes([at(0, { thick: 0.32 }), at(1, { thick: 0.27 })])).toHaveLength(2);
  });

  it.each(FRONTS)('%s: a lamp on the front hangs in the open: the parapet over it is no roof', (facade) => {
    const map = hall(facade);
    const under = underCover(map, buildMapGeometry(map));
    for (const x of [-3, 0, 2.5]) for (const y of [1, 2.5, 3.5]) expect(under([x, y, FACE + 0.3]), `${x} ${y}`).toBe(false);
    expect(under([0, 2, 0]), 'in the hall').toBe(true);
  });

  // Every shipped map with such fronts and a ladder.
  it('the shipped maps: every ladder still brings whoever climbs it up and off at its top', () => {
    const dir = new URL('../../../maps/', import.meta.url);
    const climbed: Record<string, number> = {};
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const text = readFileSync(new URL(file, dir), 'utf8');
      if (!text.includes('"kind": "ladder"') || !FRONTS.some((f) => text.includes(`"facade": "${f}"`))) continue;
      const r = loadMap(text);
      if (!r.ok) continue;
      const crowns = buildFacades(r.map).filter((f) => /Cornice/.test(f.piece));
      const ladders = mapLadders(r.map.entities as Parameters<typeof mapLadders>[0]);
      const atRoof = ladders.filter((l) => crowns.some((c) => Math.abs(l.pos.y + l.height - c.at[1]) < 0.4 && Math.hypot(l.pos.x - c.at[0], l.pos.z - c.at[2]) < 3));
      if (!atRoof.length) continue;
      const physics = new PhysicsWorld(buildMapGeometry(r.map), null);
      for (const l of atRoof) {
        const [ox, oz] = [Math.sin(l.yaw), Math.cos(l.yaw)];
        const body = physics.createPlayerCollider();
        let me: ReturnType<typeof stepMovement> = { pos: { x: l.pos.x + ox * 0.7, y: l.pos.y + 0.3, z: l.pos.z + oz * 0.7 }, velY: 0, grounded: false };
        const inward = () => (l.pos.x - me.pos.x) * ox + (l.pos.z - me.pos.z) * oz;
        for (let i = 0; i < 700 && inward() < 0.9; i++) me = stepMovement(physics, body, me, { ...emptyInput(i), forward: 1, yaw: l.yaw + Math.PI }, 1, 1 / 60, 1, { ladders });
        expect(inward(), `${file}: ladder at ${JSON.stringify(l.pos)} ends ${JSON.stringify(me.pos)}`).toBeGreaterThan(0.85);
        expect(me.pos.y).toBeGreaterThan(l.pos.y + l.height - 0.5);
        climbed[file] = (climbed[file] ?? 0) + 1;
      }
      physics.free();
    }
    // Every one of them, by name: a ladder that no longer counts as one at a roof shows here.
    expect(climbed).toEqual({ 'riot_junction.json': 5 });
  });
});

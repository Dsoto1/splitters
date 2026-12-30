// The Roof Lookout (setpiece.roof_lookout, one tile): a stone screen with a shallow platform for a hall's flat roof. It
// stands on the roof without taking the room below its roof away, players of every size and bots walk up its steps and
// along it, and nobody gets from it onto what stands behind it.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES, PhysicsWorld, buildMapDecor, buildMapGeometry, emptyInput, initPhysics, loadMap, mapTerrainMesh, navLinks, newTerrain, serializeMap, stepMovement,
  type MapDocument, type MoveState, type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ROOF = 4;
/** Nine rooms under one flat roof, 24 m square, with a parapet; the lookout stands on its north edge, its steps to the south (-z). */
function hall(lookout: boolean): MapDocument {
  const rooms = [-1, 0, 1].flatMap((x) => [-2, -1, 0].map((y) => ({ id: `room_${x + 1}${y + 2}`, tile: 'core.room', x, y, z: 0, rotation: 0 as const, options: { facade: 'collegiate_fieldstone' as const, ceiling: 'roof' as const } })));
  const map = { ...makeMap(rooms, [[-60, 0, -60]]), terrain: newTerrain(160, 2, [0, 0], 'grass') };
  const r = loadMap(serializeMap(lookout ? { ...map, setPieces: [{ id: 'look', piece: 'setpiece.roof_lookout', x: 0, y: 0, z: 1, rotation: 0, mirror: false, pack: 'gothic' }] } : map));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const V = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const key = (b: { min: readonly number[]; max: readonly number[] }) => [...b.min, ...b.max].map((v) => v.toFixed(3)).join(' ');

describe('setpiece.roof_lookout', () => {
  it('is one tile that takes nothing of the roof it stands on away, and stays under a storey high', () => {
    const [bare, built] = [hall(false), hall(true)];
    expect(built.classicStructure.tiles).toHaveLength(bare.classicStructure.tiles.length + 1);
    expect(built.entities).toHaveLength(bare.entities.length);
    for (const of of [buildMapGeometry, buildMapDecor]) {
      const now = new Set(of(built).map(key));
      expect(of(bare).filter((b) => !now.has(key(b)))).toEqual([]);
    }
    const was = new Set(buildMapGeometry(bare).map(key));
    const own = buildMapGeometry(built).filter((b) => !was.has(key(b)));
    expect(own.length).toBeGreaterThan(20);
    expect(Math.min(...own.map((b) => b.min[1]))).toBeGreaterThan(ROOF - 0.01);
    expect(Math.max(...own.map((b) => b.max[1]))).toBeLessThan(ROOF + 3.9);
  });

  it('players of every size walk up its front and both ends and past the arches without a jump, and so do bots', () => {
    const map = hall(true);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
    const [front, west, east] = [V(0, ROOF, -4), V(-6, ROOF, 2.2), V(6, ROOF, 2.2)];
    const [mid, left, right] = [V(0, ROOF + 0.6, 2.1), V(-2.6, ROOF + 0.6, 2.1), V(2.6, ROOF + 0.6, 2.1)];
    for (const [a, b] of [[front, mid], [west, left], [east, right], [left, right], [mid, front]] as const) {
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const collider = physics.createPlayerCollider();
        let s: MoveState = { pos: V(a.x, a.y + 0.02, a.z), velY: 0, grounded: true };
        for (let i = 0; i < 360 && Math.hypot(b.x - s.pos.x, b.z - s.pos.z) > 0.3; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(b.x - s.pos.x, b.z - s.pos.z) }, 1, undefined, 1, { scale });
        expect(Math.hypot(b.x - s.pos.x, b.z - s.pos.z), `${size}: ${JSON.stringify(a)} to ${JSON.stringify(b)}`).toBeLessThan(0.35);
        expect(s.pos.y).toBeCloseTo(b.y, 1);
        const path = nav.findPath(a, b, 0, false, 0, false, scale > 1.1);
        const end = path?.at(-1);
        expect(end && Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z), `a bot's way, ${size}`).toBeLessThan(0.6);
      }
    }
  });

  it('covers whoever crouches behind its low battlement from the front, and nobody from the sides', () => {
    const physics = new PhysicsWorld(buildMapGeometry(hall(true)));
    const open = (from: Vec3, to: Vec3) => {
      const d = V(to.x - from.x, to.y - from.y, to.z - from.z);
      const len = Math.hypot(d.x, d.y, d.z);
      return physics.raycastWorld(from, V(d.x / len, d.y / len, d.z / len), len - 0.01) === null;
    };
    for (const side of [-1, 1]) {
      const chest = V(side * 2.4, ROOF + 0.6 + 0.4, 1.35);
      expect(open(V(side * 2.4, ROOF + 1.6, -10), chest)).toBe(false);
      expect(open(V(side * 11, ROOF + 1.6, 1.35), chest)).toBe(true);
      expect(open(V(side * 2.4, ROOF + 1.6, -10), V(side * 2.4, ROOF + 0.6 + 1.6, 1.35))).toBe(true);
    }
  });
});

// Its sister on a lawn (St. Jasper's Heritage Court, 29 December 2026): the same wall two steps up.
describe('setpiece.honors_wall', () => {
  const lawn = (): MapDocument => {
    const map = { ...makeMap([], [[-60, 0, -60]]), terrain: newTerrain(160, 2, [0, 0], 'grass') };
    const r = loadMap(serializeMap({ ...map, setPieces: [{ id: 'wall', piece: 'setpiece.honors_wall', x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'gothic' }] }));
    if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
    return r.map;
  };

  it('players of every size and bots walk up its two steps from the front and both ends, along it and down again', () => {
    const map = lawn();
    const own = buildMapGeometry(map).filter((b) => b.sourceId?.includes('wall'));
    expect(own.length).toBeGreaterThan(20);
    expect(Math.max(...own.map((b) => b.max[1]))).toBeLessThan(5);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
    const [front, west, east] = [V(0, 0, -4), V(-6, 0, 2.2), V(6, 0, 2.2)];
    const [mid, left, right] = [V(0, 0.4, 2.1), V(-2.6, 0.4, 2.1), V(2.6, 0.4, 2.1)];
    for (const [a, b] of [[front, mid], [west, left], [east, right], [left, right], [mid, front]] as const) {
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const collider = physics.createPlayerCollider();
        let s: MoveState = { pos: V(a.x, a.y + 0.02, a.z), velY: 0, grounded: true };
        for (let i = 0; i < 360 && Math.hypot(b.x - s.pos.x, b.z - s.pos.z) > 0.3; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(b.x - s.pos.x, b.z - s.pos.z) }, 1, undefined, 1, { scale });
        expect(Math.hypot(b.x - s.pos.x, b.z - s.pos.z), `${size}: ${JSON.stringify(a)} to ${JSON.stringify(b)}`).toBeLessThan(0.35);
        expect(Math.abs(s.pos.y - b.y), size).toBeLessThan(0.1);
        const end = nav.findPath(a, b, 0, false, 0, false, scale > 1.1)?.at(-1);
        expect(end && Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z), `a bot's way, ${size}`).toBeLessThan(0.6);
      }
    }
  });
});

// The Roof Tower Room (setpiece.roof_tower, one tile): a tower's three other walls on a hall's flat roof, behind the
// front that stands before the hall. It takes nothing of the roof away, players of every size and bots walk in by the
// broad doorway and out by the side one, its walls stop shots, and nobody climbs onto its battlement.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES, PhysicsWorld, buildMapDecor, buildMapGeometry, emptyInput, initPhysics, loadMap, mapTerrainMesh, navLinks, newTerrain, serializeMap, stepMovement,
  type MapDocument, type MoveState, type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { ROOF_TOWER } from '../src/map/packTiles2.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ROOF = 4;
/** Nine rooms under one flat roof, 24 m square, with a parapet; the tower's room in the middle, its broad doorway to the south (-z), its side one to the east (+x). */
function hall(tower: boolean): MapDocument {
  const rooms = [-1, 0, 1].flatMap((x) => [-2, -1, 0].map((y) => ({ id: `room_${x + 1}${y + 2}`, tile: 'core.room', x, y, z: 0, rotation: 0 as const, options: { facade: 'collegiate_fieldstone' as const, ceiling: 'roof' as const } })));
  const map = { ...makeMap(rooms, [[-60, 0, -60]]), terrain: newTerrain(160, 2, [0, 0], 'grass') };
  const r = loadMap(serializeMap(tower ? { ...map, setPieces: [{ id: 'tower', piece: 'setpiece.roof_tower', x: 0, y: 0, z: 1, rotation: 0, mirror: false, pack: 'gothic' }] } : map));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const V = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const key = (b: { min: readonly number[]; max: readonly number[] }) => [...b.min, ...b.max].map((v) => v.toFixed(3)).join(' ');
const { door, side, half, face, band, merlon } = ROOF_TOWER;

describe('setpiece.roof_tower', () => {
  it('is one tile that takes nothing of the roof it stands on away', () => {
    const [bare, built] = [hall(false), hall(true)];
    expect(built.classicStructure.tiles).toHaveLength(bare.classicStructure.tiles.length + 1);
    expect(built.entities).toHaveLength(bare.entities.length);
    for (const of of [buildMapGeometry, buildMapDecor]) {
      const now = new Set(of(built).map(key));
      expect(of(bare).filter((b) => !now.has(key(b)))).toEqual([]);
    }
    const was = new Set(buildMapGeometry(bare).map(key));
    const own = buildMapGeometry(built).filter((b) => !was.has(key(b)));
    expect(Math.min(...own.map((b) => b.min[1]))).toBeGreaterThan(ROOF - 0.01);
    expect(Math.max(...own.map((b) => b.max[1]))).toBeCloseTo(ROOF + merlon, 2);
  });

  it('players of every size walk in by one doorway and out by the other without a jump, and so do bots', () => {
    const map = hall(true);
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
    const [front, room, east] = [V(0, ROOF, face - 3), V(0, ROOF, side.at), V(half + 2.5, ROOF, side.at)];
    for (const [a, b] of [[front, room], [room, east], [east, room], [room, front]] as const) {
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const collider = physics.createPlayerCollider();
        let s: MoveState = { pos: V(a.x, a.y + 0.02, a.z), velY: 0, grounded: true };
        for (let i = 0; i < 360 && Math.hypot(b.x - s.pos.x, b.z - s.pos.z) > 0.3; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(b.x - s.pos.x, b.z - s.pos.z) }, 1, undefined, scale);
        expect(Math.hypot(b.x - s.pos.x, b.z - s.pos.z), `${size}: ${JSON.stringify(a)} to ${JSON.stringify(b)}`).toBeLessThan(0.35);
        const path = nav.findPath(a, b, 0, false, 0, false, scale > 1.1);
        const end = path?.at(-1);
        expect(end && Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z), `a bot's way, ${size}`).toBeLessThan(0.6);
        expect(path!.reduce((n, p, i) => n + (i ? Math.hypot(p.x - path![i - 1]!.x, p.z - path![i - 1]!.z) : 0), 0), `straight through, ${size}`).toBeLessThan(Math.hypot(a.x - b.x, a.z - b.z) + 1);
      }
    }
  });

  it('stops shots everywhere but through its two doorways', () => {
    const physics = new PhysicsWorld(buildMapGeometry(hall(true)));
    const open = (from: Vec3, to: Vec3) => {
      const d = V(to.x - from.x, to.y - from.y, to.z - from.z);
      const len = Math.hypot(d.x, d.y, d.z);
      return physics.raycastWorld(from, V(d.x / len, d.y / len, d.z / len), len - 0.01) === null;
    };
    for (let x = -3; x <= 3; x += 0.25) {
      const through = Math.abs(x) < door.w;
      if (Math.abs(Math.abs(x) - door.w) > 0.1) expect(open(V(x, ROOF + 1.4, face - 1), V(x, ROOF + 1.4, 0)), `roof side, x ${x}`).toBe(through);
    }
    for (let z = -1; z <= 3; z += 0.25) {
      expect(open(V(-half - 1, ROOF + 1.4, z), V(0, ROOF + 1.4, z)), `closed side, z ${z}`).toBe(false);
      if (Math.abs(Math.abs(z - side.at) - side.w) > 0.1) expect(open(V(half + 1, ROOF + 1.4, z), V(0, ROOF + 1.4, z)), `open side, z ${z}`).toBe(Math.abs(z - side.at) < side.w);
    }
    // Over the springing the arch's stone is solid, not only drawn.
    expect(open(V(door.w - 0.12, ROOF + door.y + door.h * 0.8, face - 1), V(door.w - 0.12, ROOF + door.y + door.h * 0.8, 0))).toBe(false);
  });

  it('has no ledge a player could climb from under its band', () => {
    const outside = buildMapGeometry(hall(true)).filter((b) => b.sourceId.includes('tower') && b.max[1] < ROOF + band - 0.5 && b.max[1] > ROOF + 0.9 && (b.min[2] < face || Math.abs((b.min[0] + b.max[0]) / 2) > half));
    expect(outside).toEqual([]);
  });
});

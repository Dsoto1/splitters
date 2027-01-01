// The Stair End Bay with Tower's front "Porch between turret and tower" (one tile, St. Jasper's Aldergrove Hall) and the Arched Window
// Heads for a dorm hall: the way in for bots and players of every size, nobody held on the tower's cap, the porch's roof or the turret, and
// the window heads looks only.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES, PhysicsWorld, buildMapDecor, buildMapGeometry, emptyInput, initPhysics, loadMap, mapTerrainMesh, navLinks, newTerrain, serializeMap, stepMovement,
  type MapDocument, type MoveState, type SetPiecePlacement, type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const V = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const key = (b: { min: readonly number[]; max: readonly number[] }) => [...b.min, ...b.max].map((v) => v.toFixed(3)).join(' ');
const placed = (id: string, piece: string, at: [number, number, number], options: Record<string, string>): SetPiecePlacement =>
  ({ id, piece, x: at[0], y: at[1], z: at[2], rotation: 0, mirror: false, pack: 'collegiate', overrides: { options } }) as SetPiecePlacement;
function lawn(setPieces: SetPiecePlacement[]): MapDocument {
  const r = loadMap(serializeMap({ ...makeMap([], [[-60, 0, -60]]), terrain: newTerrain(160, 2, [0, 0], 'grass'), setPieces }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const front = () => lawn([placed('tower', 'setpiece.stair_end_bay_tower', [0, 0, 0], { front: 'framed', rails: 'metal' })]);

describe('the hall front with its porch between turret and tower', () => {
  it('lets bots and players of every size in at its door and out again', () => {
    const map = front();
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
    const [out, lobby] = [V(-8, 0, 6.8), V(-0.5, 0, 6.8)];
    for (const [a, b] of [[out, lobby], [lobby, out]] as const)
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const collider = physics.createPlayerCollider();
        let s: MoveState = { pos: V(a.x, a.y + 0.02, a.z), velY: 0, grounded: true };
        for (let i = 0; i < 300 && Math.hypot(b.x - s.pos.x, b.z - s.pos.z) > 0.3; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(b.x - s.pos.x, b.z - s.pos.z) }, 1, undefined, 1, { scale });
        expect(Math.hypot(b.x - s.pos.x, b.z - s.pos.z), size).toBeLessThan(0.35);
        const end = nav.findPath(a, b, 0, false, 0, false, scale > 1.1)?.at(-1);
        expect(end && Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z), `a bot's way, ${size}`).toBeLessThan(0.6);
      }
  });

  it("holds nobody: whoever lands on the tower's cap, the porch's roof or the turret walks off again", { timeout: 60_000 }, () => {
    const map = front();
    const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    for (const [where, x, z, y, low] of [['cap', -1.8, -1.9, 11.4, 8.6], ['cap', 1.7, 2, 11.4, 8.6], ['porch roof', -2.2, 5, 6, 3], ['porch roof', -2.2, 8.7, 6, 3], ['turret', -3.45, 11.55, 12.5, 9]] as const)
      for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
        const collider = physics.createPlayerCollider();
        let s: MoveState = { pos: V(x, y, z), velY: 0, grounded: false };
        for (let i = 0; i < 80; i++) s = stepMovement(physics, collider, s, emptyInput(i), 1, undefined, 1, { scale });
        expect(s.pos.y, `${where}, ${size}: it stands there`).toBeGreaterThan(low);
        const off = Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).some((yaw) => {
          let t = { ...s, pos: { ...s.pos } };
          for (let i = 0; i < 240 && t.pos.y >= low; i++) t = stepMovement(physics, collider, t, { ...emptyInput(80 + i), forward: 1, yaw }, 1, undefined, 1, { scale });
          return t.pos.y < low;
        });
        expect(off, `${where}, ${size}: off again`).toBe(true);
      }
  });
});

describe('setpiece.window_heads', () => {
  it('stands over a two-floor dorm bay, both floors, and adds looks only', () => {
    const bays = [0, 1].map((z) => placed(`bay_${z}`, 'setpiece.dorm_bay', [0, 0, z], {}));
    for (const [sides, count] of [['both', 4], ['lower_south', 3], ['north', 2], ['upper_south', 3]] as const) {
      const [bare, dressed] = [lawn(bays), lawn([...bays, placed('heads', 'setpiece.window_heads', [0, 0, 2], { sides })])];
      expect(buildMapGeometry(dressed).map(key).sort(), sides).toEqual(buildMapGeometry(bare).map(key).sort());
      const was = new Set(buildMapDecor(bare).map(key));
      const own = buildMapDecor(dressed).filter((b) => !was.has(key(b)));
      // Two windows a side and floor, fifteen boxes each.
      expect(own, sides).toHaveLength(count * 2 * 15);
      expect(Math.max(...own.map((b) => b.max[1])), sides).toBeLessThan(7.6);
      // (Over a way in, nothing hangs on its floor.)
      if (sides === 'upper_south') expect(own.filter((b) => b.max[1] < 4 && b.max[2] < 0)).toEqual([]);
    }
  });
});

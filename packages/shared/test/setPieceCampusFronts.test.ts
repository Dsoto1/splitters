// The campus fronts family (content/setpieces/campus_fronts.json; St. Jasper's, 2026-12): the Broad Porch. Its one double
// door fills the way in behind the arch from side to side (the porch it was made to replace had a 1.5 m door loose in a
// 2 m arch, and light came through beside it), nothing shows through the front but the arch, and players of every size and
// bots go through it both ways in every turn, mirrored too.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES, PhysicsWorld, buildMapGeometry, builtInSetPieces, emptyInput, getProp, initPhysics, loadMap, mapTerrainMesh, mirrorWidth, navLinks, newTerrain, rotateXZ, serializeMap, stepMovement,
  type MapDocument, type MoveState, type Rotation, type Vec3,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const def = builtInSetPieces().pieces.get('setpiece.broad_porch')!;

function porch(rotation: Rotation = 0, mirror = false): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const r = loadMap(serializeMap({ ...map, setPieces: [{ id: 'piece', piece: def.id, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate' }], terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const blocks = (map: MapDocument) => map.entities.filter((e) => e.kind === 'block');
const doors = (map: MapDocument) => map.entities.filter((e) => e.kind === 'prop');
const named = (name: string) => def.parts.filter((p) => p.kind === 'block' && p.name === name) as { position: number[]; size: number[] }[];

describe('setpiece.broad_porch', () => {
  it('one double door fills the way in from side to side, its head under the transom', () => {
    const map = porch();
    expect(doors(map)).toHaveLength(2);
    const edges = doors(map).flatMap((d) => (d.kind === 'prop' ? [d.position[0] - (getProp(d.model)!.size[0] * d.scale) / 2, d.position[0] + (getProp(d.model)!.size[0] * d.scale) / 2] : [])).sort((a, b) => a - b);
    const inner = Math.min(...named('Side').map((s) => Math.abs(s.position[0]!) - s.size[0]! / 2));
    expect(edges[0]).toBeCloseTo(-inner, 2);
    expect(edges[1]).toBeCloseTo(edges[2]!, 2);
    expect(edges[3]).toBeCloseTo(inner, 2);
    const [transom] = named('Transom');
    const head = 2.6 * (doors(map)[0] as { scale: number }).scale;
    expect(head - transom!.position[1]!).toBeGreaterThanOrEqual(0);
    expect(head - transom!.position[1]!).toBeLessThan(0.02);
    expect(blocks(map).length).toBeLessThanOrEqual(35);
  });

  it('nothing shows through the front but the arch', () => {
    const physics = new PhysicsWorld(buildMapGeometry(porch()));
    const through = (x: number, y: number) => {
      const hit = physics.raycastWorld({ x, y, z: -1 }, { x: 0, y: 0, z: 1 }, 3.4) as number | { distance: number } | null;
      return hit === null || (typeof hit === 'number' ? hit : hit.distance) > 3.2;
    };
    const open: string[] = [];
    for (let x = -2.75; x <= 2.76; x += 0.05) {
      for (let y = 0.05; y <= 3.65; y += 0.05) {
        // (The arch: 1.15 m either side up to 1.8 m, then two arcs of 1.35 m struck 0.2 m beyond the middle; 5 cm for the stones' flats.)
        const inArch = Math.abs(x) < 1.15 + 0.05 && (y < 1.8 || Math.hypot(Math.abs(x) + 0.2, y - 1.8) < 1.35 + 0.05);
        if (!inArch && through(x, y)) open.push(`${x.toFixed(2)},${y.toFixed(2)}`);
      }
    }
    expect(open).toEqual([]);
    for (const [x, y] of [[0, 1], [1, 1], [-1, 1.7], [0, 2.1]] as const) expect(through(x, y), `the way in at ${x},${y}`).toBe(true);
    physics.free();
  });

  it('every size of player and bots go through it both ways, in every turn and mirrored', { timeout: 60_000 }, () => {
    const W = mirrorWidth(def);
    for (const rotation of [0, 1, 2, 3] as Rotation[]) {
      for (const mirror of [false, true]) {
        const map = porch(rotation, mirror);
        const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
        const nav = NavWorld.build(buildMapGeometry(map), mapTerrainMesh(map), navLinks(map.entities, physics));
        const at = (p: Vec3): Vec3 => {
          const [x, z] = rotateXZ(mirror ? W * 8 - p.x : p.x, p.z, rotation);
          return { x, y: p.y, z };
        };
        const [out, hall] = [at({ x: 0, y: 0, z: -3 }), at({ x: 0, y: 0, z: 3.7 })];
        for (const [a, b] of [[out, hall], [hall, out]] as const) {
          const end = nav.findPath(a, b)?.at(-1);
          expect(end && Math.hypot(end.x - b.x, end.z - b.z), `bots, turned ${rotation}${mirror ? ' mirrored' : ''}`).toBeLessThan(0.6);
          for (const [name, { scale }] of Object.entries(BODY_SIZES)) {
            const collider = physics.createPlayerCollider();
            let s: MoveState = { pos: { ...a, y: 0.05 }, velY: 0, grounded: true };
            for (let i = 0; i < 180 && Math.hypot(b.x - s.pos.x, b.z - s.pos.z) > 0.3; i++) s = stepMovement(physics, collider, s, { ...emptyInput(i), forward: 1, yaw: Math.atan2(b.x - s.pos.x, b.z - s.pos.z) }, 1, undefined, 1, { scale });
            expect(Math.hypot(b.x - s.pos.x, b.z - s.pos.z), `${name}, turned ${rotation}${mirror ? ' mirrored' : ''}`).toBeLessThan(0.3);
            physics.removeCollider(collider);
          }
        }
        nav.destroy();
        physics.free();
      }
    }
  });
});

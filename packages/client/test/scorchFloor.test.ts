/**
 * A blast's marks stay in the storey it went off in (owner, 2026-12-29: dark streaks high on both walls of a corridor after an
 * explosion upstairs): a wall runs on through a floor, and the scorch on it is taller than the room is high over it.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BlastMarks } from '../src/game/blastMarks.ts';
import { Splats } from '../src/game/splatDecals.ts';

type V3 = { x: number; y: number; z: number };
type Block = { min: [number, number, number]; max: [number, number, number] };

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** The first block a ray meets, as the page's physics answers (from inside one: at once). */
function rays(blocks: readonly Block[]) {
  let asked = 0;
  const cast = (from: V3, dir: V3, max: number): { dist: number; normal: V3 } | null => {
    asked++;
    let best: { dist: number; normal: V3 } | null = null;
    for (const b of blocks) {
      const [p, d] = [[from.x, from.y, from.z], [dir.x, dir.y, dir.z]];
      let near = -Infinity;
      let far = Infinity;
      let axis = 0;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]!) < 1e-9) {
          if (p[a]! < b.min[a]! || p[a]! > b.max[a]!) near = Infinity;
          continue;
        }
        const [t0, t1] = [(b.min[a]! - p[a]!) / d[a]!, (b.max[a]! - p[a]!) / d[a]!];
        const lo = Math.min(t0, t1);
        if (lo > near) [near, axis] = [lo, a];
        far = Math.min(far, Math.max(t0, t1));
      }
      if (near > far || far < 0) continue;
      const dist = Math.max(0, near);
      if (dist > max || (best && best.dist <= dist)) continue;
      const normal = near < 0 ? { x: 0, y: 0, z: 0 } : { x: axis === 0 ? -Math.sign(d[0]!) : 0, y: axis === 1 ? -Math.sign(d[1]!) : 0, z: axis === 2 ? -Math.sign(d[2]!) : 0 };
      best = { dist, normal };
    }
    return best;
  };
  return { cast, asked: () => asked };
}

/**
 * A corridor 2.4 m wide along z over another: storeys 3 m high with slabs of 0.3 m (floors at 0, 3.3 and 6.6), its two walls
 * running through all of it. `more`: what else stands there; `slab`: the floors over the lowest, in pieces;
 * `uncut`: the marks as tall and wide as they come.
 */
function house(o: { more?: Block[]; slab?: (y: number) => Block[]; uncut?: boolean } = {}) {
  const whole = (y: number): Block[] => [{ min: [-1.2, y - 0.3, -8], max: [1.2, y, 8] }];
  const blocks: Block[] = [
    { min: [-6, -0.5, -8], max: [6, 0, 8] },
    { min: [-1.5, 0, -8], max: [-1.2, 9.9, 8] },
    { min: [1.2, 0, -8], max: [1.5, 9.9, 8] },
    ...[3.3, 6.6, 9.9].flatMap(o.slab ?? whole),
    ...(o.more ?? []),
  ];
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 5, -4), scene);
  const mat = new StandardMaterial('m', scene);
  blocks.forEach((b, i) => {
    const m = CreateBox(`map_${i}`, { width: b.max[0] - b.min[0], height: b.max[1] - b.min[1], depth: b.max[2] - b.min[2] }, scene);
    m.material = mat;
    m.position.set((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
    m.freezeWorldMatrix();
  });
  const { cast, asked } = rays(blocks);
  const splats = new Splats(scene, () => null);
  const marks = new BlastMarks({
    raycast: cast,
    surface: () => null,
    scorch: (at, normal, size, from, _when, within) => splats.land('scorch', at, normal, size, { from, wall: false, within: o.uncut ? null : within }),
    burn: () => {},
    drift: () => {},
    debris: () => {},
    puff: () => {},
    grass: () => {},
    oilNear: () => false,
    room: () => true,
  });
  /** Every corner of the marks on walls, in the world. */
  const onWalls = (): V3[] =>
    (scene.meshes as Mesh[]).filter((m) => m.name === 'splat_scorch').flatMap((m) => {
      const p = m.getVerticesData(VertexBuffer.PositionKind)!;
      const n = m.getVerticesData(VertexBuffer.NormalKind)!;
      const w = m.computeWorldMatrix(true);
      return Array.from({ length: p.length / 3 }, (_, i) => ({ at: Vector3.TransformCoordinatesFromFloatsToRef(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!, w, new Vector3()), n: Vector3.TransformNormalFromFloatsToRef(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!, w, new Vector3()) }));
    }).filter((c) => Math.abs(c.n.y) < 0.5).map((c) => ({ x: c.at.x, y: c.at.y, z: c.at.z }));
  return { marks, onWalls, asked };
}
const low = (c: readonly V3[]) => Math.min(...c.map((p) => p.y));
const high = (c: readonly V3[]) => Math.max(...c.map((p) => p.y));

describe("a blast's marks on walls that run through a floor", () => {
  it('leave the storey below and the one above alone', () => {
    const h = house();
    h.marks.blast({ x: 0, y: 3.4, z: 0 }, 4, { incendiary: false });
    const on = h.onWalls();
    expect(on.some((c) => c.x < 0) && on.some((c) => c.x > 0), 'both walls').toBe(true);
    // Its own room from the floor up (3.3 to 6.3), not under the slab (3.0) nor over the next (6.6).
    expect(low(on)).toBeLessThan(3.35);
    expect(high(on)).toBeGreaterThan(4.5);
    expect(low(on)).toBeGreaterThanOrEqual(3 - 1e-3);
    expect(high(on)).toBeLessThanOrEqual(6.6 + 1e-3);
  });

  it('leave the storey above alone from downstairs', () => {
    const h = house();
    h.marks.blast({ x: 0, y: 2.25, z: 0 }, 5, { incendiary: false });
    const on = h.onWalls();
    expect(high(on)).toBeGreaterThan(2.9);
    expect(high(on)).toBeLessThanOrEqual(3.3 + 1e-3);
  });

  it('go on down through a stairwell, and only there', () => {
    // The floor of the middle storey is open from z -1 on.
    const h = house({ slab: (y) => (y === 3.3 ? [{ min: [-1.2, 3, -8], max: [1.2, 3.3, -1] }] : [{ min: [-1.2, y - 0.3, -8], max: [1.2, y, 8] }]) });
    h.marks.blast({ x: 0, y: 3.4, z: -1.2 }, 4, { incendiary: false });
    const on = h.onWalls();
    expect(low(on.filter((c) => c.z > -0.4))).toBeLessThan(2.6);
    expect(low(on.filter((c) => c.z < -1.7))).toBeGreaterThanOrEqual(3 - 1e-3);
  });

  it('go through a floor that is gone', () => {
    const h = house({ slab: (y) => (y === 3.3 ? [] : [{ min: [-1.2, y - 0.3, -8], max: [1.2, y, 8] }]) });
    h.marks.blast({ x: 0, y: 3.4, z: 0 }, 4, { incendiary: false });
    expect(low(h.onWalls())).toBeLessThan(2.5);
  });

  it('are the same as ever on their own floor, by a shelf, a table and a crate too', () => {
    const more: Block[] = [
      { min: [0.9, 4.2, -0.6], max: [1.2, 4.25, 0.6] },
      { min: [-1.2, 4.0, 0.2], max: [-0.6, 4.06, 1.4] },
      { min: [0.7, 3.3, 0.9], max: [1.2, 3.8, 1.4] },
    ];
    const h = house({ more });
    h.marks.blast({ x: 0, y: 3.4, z: 0 }, 4, { incendiary: false });
    const on = h.onWalls();
    for (const side of [-1, 1]) for (const z of [-0.4, 0, 0.4, 0.8]) expect(low(on.filter((c) => c.x * side > 1.19)), `wall ${side}, z ${z}`).toBeLessThan(3.35);
    // (The crate's own face toward the corridor.)
    expect(on.some((c) => Math.abs(c.x - 0.7) < 0.01 && c.y < 3.6)).toBe(true);
    expect(low(on)).toBeGreaterThanOrEqual(3 - 1e-3);
  });

  it('are cut in the corner of a room too, where the wall goes on into the next one', () => {
    // A cross wall through both storeys, its corner within the mark.
    const h = house({ more: [{ min: [-1.2, 0, 1.1], max: [1.2, 9.9, 1.6] }] });
    for (const z of [0.2, 0.4, 0.6]) h.marks.blast({ x: 0, y: 3.4, z }, 4, { incendiary: false });
    expect(low(h.onWalls())).toBeGreaterThanOrEqual(3 - 1e-3);
  });

  /** How far along z the marks on the corridor's two walls go. */
  const along = (h: ReturnType<typeof house>, z = 0) => {
    h.marks.blast({ x: 0, y: 3.4, z }, 4, { incendiary: false });
    const on = h.onWalls().filter((c) => Math.abs(Math.abs(c.x) - 1.2) < 0.01).map((c) => c.z);
    return { min: Math.min(...on), max: Math.max(...on) };
  };
  /** A cross wall 0.3 m thick from z 1.1 on, open between `x0` and `x1` and over `top`. */
  const cross = (x0 = 0, x1 = 0, top = 9.9): Block[] => [
    { min: [-1.2, 0, 1.1], max: [x0, top, 1.4] },
    { min: [x1, 0, 1.1], max: [1.2, top, 1.4] },
  ];

  it('leave the next room alone, past a cross wall', () => {
    const [open, shut] = [along(house({ more: cross(), uncut: true })), along(house({ more: cross() }))];
    expect(open.max).toBeGreaterThan(2);
    expect(shut.max).toBeLessThanOrEqual(1.4 + 1e-3);
    // Up to the corner, and the other way, as ever.
    expect(shut.max).toBeGreaterThan(1.05);
    expect(shut.min).toBeCloseTo(open.min, 5);
  });

  it('go on where the blast sees the wall beyond: a doorway, a half wall, a pillar, a wardrobe', () => {
    const through: Record<string, Block[]> = {
      doorway: cross(-0.95, 0.95),
      'half wall': cross(0, 0, 4.2),
      pillar: [{ min: [0.9, 0, 0.9], max: [1.2, 9.9, 1.2] }, { min: [-1.2, 0, 0.9], max: [-0.9, 9.9, 1.2] }],
      wardrobe: [{ min: [0.6, 3.3, 0.8], max: [1.2, 5.3, 1.3] }],
    };
    for (const [name, more] of Object.entries(through)) {
      const [cut, uncut] = [along(house({ more })), along(house({ more, uncut: true }))];
      expect(uncut.max, name).toBeGreaterThan(2);
      expect(cut.max, name).toBeCloseTo(uncut.max, 5);
    }
  });

  it('ask the physics little', () => {
    const h = house();
    h.marks.blast({ x: 0, y: 3.4, z: 0 }, 4, { incendiary: false });
    expect(h.asked()).toBeLessThan(700);
  });
});

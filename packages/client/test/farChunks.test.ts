import { beforeAll, describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { EffectsWorld, initPhysics, type WorldBox } from '@tiletrigger/shared';
import { ChunkArc, ChunkRays, chunkPixels, type ChunkView } from '../src/game/farChunks.ts';

beforeAll(() => initPhysics());

const Q = { x: 0, y: 0, z: 0, w: 1 };
/** Ground at y 0, a table (1.0 m) at x 10 and a breakable floor (3 m up) at x 20. */
function world(): EffectsWorld {
  return new EffectsWorld([
    { min: [-50, -1, -50], max: [50, 0, 50], kind: 'solid', sourceId: 'ground' } as WorldBox,
    { min: [9, 0, -1], max: [11, 1, 1], kind: 'solid', sourceId: 'table' } as WorldBox,
    { min: [18, 2.8, -2], max: [22, 3, 2], kind: 'solid', sourceId: 'floor', breakWall: 7 } as WorldBox,
  ]);
}
/** One picture: the world's step, the rays, the arcs. */
function picture(w: EffectsWorld, rays: ChunkRays, list: { arc: ChunkArc; at: Vector3 }[], dt = 1 / 45): void {
  w.step(dt);
  rays.update(w, list);
  const q = new Quaternion();
  for (const c of list) c.arc.step(dt, w.gravity, c.at, q);
}
const chunk = (rays: ChunkRays, x: number, y: number, v: [number, number, number], floor: number) => {
  const arc = new ChunkArc(x, y, 0, ...v, { x: 5, y: 3, z: 1 }, 0.04, floor);
  rays.add(arc);
  return { arc, at: new Vector3(x, y, 0) };
};

describe('small far chunks fly along an arc, with no body', () => {
  it('fly as a body does until it lands, and lie on what is there', () => {
    const w = world();
    const rays = new ChunkRays();
    const c = chunk(rays, 0, 0.5, [2, 5, 1], 0);
    const body = w.addBody({ kind: 'box', half: { x: 0.04, y: 0.04, z: 0.04 } }, { x: 0, y: 0.5, z: 0 }, Q, 'debris', { vel: { x: 2, y: 5, z: 1 } });
    let worst = 0;
    // (Up and down again takes 0.6 s.)
    for (let i = 0; i < 32; i++) {
      picture(w, rays, [c], 1 / 60 + 1e-9);
      const t = body.translation();
      if (i < 30) worst = Math.max(worst, Math.hypot(t.x - c.at.x, t.y - c.at.y, t.z - c.at.z));
    }
    // (A body is slowed a tenth a second by the air.)
    expect(worst).toBeLessThan(0.15);
    for (let i = 0; i < 40; i++) picture(w, rays, [c]);
    expect(c.arc.lying).toBe(true);
    expect(c.at.y).toBeCloseTo(0.04, 3);
    // On a table, told of the ground beside it; and off a ledge, told of the ledge.
    const up = chunk(rays, 9, 0.5, [1.5, 6, 0], 0);
    const off = chunk(rays, 21, 3.5, [4, 3, 0], 3);
    for (let i = 0; i < 90; i++) picture(w, rays, [up, off]);
    expect(up.at.y).toBeCloseTo(1.04, 2);
    expect(off.at.y).toBeCloseTo(0.04, 2);
    w.free();
  });

  it('do not hang in the air when the floor under them breaks', () => {
    const w = world();
    const rays = new ChunkRays();
    const list = Array.from({ length: 12 }, (_, i) => chunk(rays, 19 + i * 0.15, 3.4, [0.2, 1, 0], 3));
    const stays = chunk(rays, 10, 1.4, [0, 0, 0], 1);
    const all = [...list, stays];
    for (let i = 0; i < 90; i++) picture(w, rays, all);
    for (const c of list) expect(c.at.y).toBeCloseTo(3.04, 2);
    w.setWallStanding(7, false);
    // (The ray query knows of it only once the world has stepped: a picture too short for a step first.)
    picture(w, rays, all, 0.0001);
    for (let i = 0; i < 12; i++) picture(w, rays, all);
    expect(list.every((c) => c.at.y < 3)).toBe(true);
    for (let i = 0; i < 60; i++) picture(w, rays, all);
    for (const c of list) {
      expect(c.at.y).toBeCloseTo(0.04, 2);
      expect(c.arc.lying).toBe(true);
    }
    expect(stays.at.y).toBeCloseTo(1.04, 2);
    expect(rays.size).toBe(0);
    w.free();
  });

  it('cast their rays over the pictures after the burst, all within a dozen or so', () => {
    const w = world();
    const rays = new ChunkRays();
    const list = Array.from({ length: 40 }, (_, i) => chunk(rays, -20 + i, 0.3, [0, 5, 0], 0));
    let cast = 0;
    const ray = w.raycast.bind(w);
    w.raycast = (...a) => (cast++, ray(...a));
    let most = 0;
    let pictures = 0;
    while (rays.size) {
      const before = cast;
      picture(w, rays, list);
      most = Math.max(most, cast - before);
      pictures++;
    }
    expect(cast).toBe(40);
    expect(most).toBeLessThanOrEqual(7);
    expect(pictures).toBeLessThanOrEqual(14);
    // None had come down by then.
    expect(list.every((c) => !c.arc.lying)).toBe(true);
    w.free();
  });

  it('are judged by the view that shows them largest, at its zoom now', () => {
    const at = { x: 0, y: 0, z: 40 };
    const hip: ChunkView = { x: 0, y: 0, z: 0, height: 1350, fov: 1.35 };
    const px = chunkPixels(at, 0.08, [hip]);
    expect(px).toBeCloseTo((0.08 * 1350) / (80 * Math.tan(0.675)), 6);
    expect(chunkPixels(at, 0.08, [hip, { ...hip, height: 675 }])).toBe(px);
    expect(chunkPixels(at, 0.08, [hip, { ...hip, fov: 0.35 }])).toBeGreaterThan(px * 4);
    expect(chunkPixels(at, 0.08, [hip, { ...hip, z: 35, height: 675 }])).toBeCloseTo(px * 4, 6);
  });
});

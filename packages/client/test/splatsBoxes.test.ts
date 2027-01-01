/**
 * What stands for good is found by boxes kept side by side (splatSurfaces.ts FixedBoxes; docs/perf/2026-12-29-under-a-mark):
 * the same triangles under every mark, and what moves, breaks or is hidden gone from them in the same picture.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Splats } from '../src/game/splatDecals.ts';
import { CopyCells, FixedBoxes, copiesNear, type Box3, type Soup } from '../src/game/splatSurfaces.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const UP = { x: 0, y: 1, z: 0 };
type Inside = {
  keptBoxes: boolean;
  receiverIndex: { fixed: FixedBoxes<unknown> } | null;
  gather(pl: object, depth: number): readonly { g: Soup; bias: { factor: number; units: number } }[];
};

/** A map of `n` slabs and crates, all frozen but every seventh, and Splats over it. */
function map(n: number, keptBoxes: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mat = new StandardMaterial('m', scene);
  const all: Mesh[] = [];
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, freeze = true) => {
    const m = CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.material = mat;
    m.position.set(x, y, z);
    m.rotation.y = rnd() * 3;
    if (freeze) m.freezeWorldMatrix();
    else m.computeWorldMatrix(true);
    all.push(m);
    return m;
  };
  box('map_ground', 400, 0.2, 400, 0, -0.1, 0);
  for (let i = 0; i < n; i++) box(`crate_${i}`, 0.4 + rnd() * 6, 0.2 + rnd(), 0.4 + rnd() * 6, rnd() * 120 - 60, rnd() * 0.6, rnd() * 120 - 60, i % 7 !== 0);
  const splats = new Splats(scene, () => null);
  const inside = splats as unknown as Inside;
  inside.keptBoxes = keptBoxes;
  /** The triangles under a mark, in any order. */
  const under = (x: number, z: number, size: number): string[] =>
    inside.gather({ at: { x, y: 0.5, z }, normal: UP, size, form: 'pool' }, 1.4).flatMap(({ g, bias }) => {
      const p = g.positions;
      return Array.from({ length: g.count }, (_, t) => `${bias.factor}/${bias.units}:${p.slice(t * 9, t * 9 + 9).join()}`);
    }).sort();
  return { scene, all, box, inside, splats, under, rnd };
}

describe('the boxes of what stands for good', () => {
  it('find what a look at every box finds, narrow and wide, over cell edges, each once', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const boxOf = (span: number): Box3 => {
      const [x, y, z] = [rnd() * 600 - 300, rnd() * 20, rnd() * 600 - 300];
      return { min: [x, y, z], max: [x + rnd() * span, y + rnd() * 5, z + rnd() * span] };
    };
    const f = new FixedBoxes<number>();
    const boxes = Array.from({ length: 900 }, (_, i) => boxOf(i % 20 ? 12 : 300));
    boxes.forEach((b, i) => f.put(i, b));
    for (const i of [3, 40, 41]) expect(f.drop(i)).toBe(true);
    expect(f.drop(3)).toBe(false);
    expect(f.size).toBe(897);
    let found = 0;
    for (let k = 0; k < 300; k++) {
      const b = boxOf(k % 3 ? 2 : 30);
      const out: number[] = [];
      f.near(b, out);
      const want = boxes.flatMap((q, i) => (![3, 40, 41].includes(i) && [0, 1, 2].every((a) => q.min[a]! <= b.max[a]! && q.max[a]! >= b.min[a]!) ? [i] : []));
      expect([...out].sort((a, c) => a - c)).toEqual(want);
      found += want.length;
    }
    expect(found).toBeGreaterThan(150);
  });

  it('lay every mark on the same triangles as asking each mesh', () => {
    const [kept, asked] = [map(500, true), map(500, false)];
    let triangles = 0;
    for (let i = 0; i < 200; i++) {
      const [x, z, size] = [kept.rnd() * 130 - 65, kept.rnd() * 130 - 65, [0.2, 1.5, 7][i % 3]!];
      const a = kept.under(x, z, size);
      expect(a).toEqual(asked.under(x, z, size));
      triangles += a.length;
    }
    expect(triangles).toBeGreaterThan(1000);
    expect(kept.inside.receiverIndex!.fixed.size).toBeGreaterThan(400);
    expect(asked.inside.receiverIndex!.fixed.size).toBe(0);
  });

  it('forget in the same picture what moves, breaks or is hidden, and find it where it is now', () => {
    for (const keptBoxes of [true, false]) {
      const m = map(0, keptBoxes);
      const [door, crate, plank] = [m.box('door', 2, 0.6, 2, 10, 0.3, 0), m.box('crate', 2, 0.6, 2, 20, 0.3, 0), m.box('plank', 2, 0.6, 2, 30, 0.3, 0)];
      const [bare, on] = [m.under(50, 0, 1).length, (x: number) => m.under(x, 0, 1).length];
      for (const x of [10, 20, 30]) expect(on(x)).toBeGreaterThan(bare);
      // Moved, frozen again where it is now.
      door.unfreezeWorldMatrix();
      door.position.x = 40;
      door.freezeWorldMatrix();
      expect(on(10)).toBe(bare);
      // (Asked each itself, it was looked for only in the 16 m squares it stood in, until they are gone through again.)
      if (keptBoxes) expect(on(40)).toBeGreaterThan(bare);
      crate.setEnabled(false);
      expect(on(20)).toBe(bare);
      crate.setEnabled(true);
      expect(on(20)).toBeGreaterThan(bare);
      plank.dispose();
      expect(on(30)).toBe(bare);
    }
  });

  it('ask a batch that had no copies when it was listed, once it has some', () => {
    const m = map(0, true);
    const batch = m.box('level', 1, 0.6, 1, 0, 0, 0);
    batch.rotation.y = 0;
    batch.freezeWorldMatrix();
    const data = new Float32Array(32);
    batch.thinInstanceSetBuffer('matrix', data, 16, false);
    batch.thinInstanceCount = 0;
    const bare = m.under(50, 0, 1).length;
    expect(m.under(5, 0, 1).length).toBe(bare);
    [5, 12].forEach((x, i) => Matrix.Translation(x, 0.3, 0).copyToArray(data, i * 16));
    batch.thinInstanceCount = 2;
    batch.thinInstanceBufferUpdated('matrix');
    batch.thinInstanceRefreshBoundingInfo(true);
    expect(m.under(5, 0, 1).length).toBeGreaterThan(bare);
    expect(m.under(12, 0, 1).length).toBeGreaterThan(bare);
  });

  it("follow a batch as its copies come and go, and never list what is carried or drawn without light", () => {
    const m = map(0, true);
    const batch = m.box('props', 1, 0.6, 1, 0, 0, 0);
    batch.rotation.y = 0;
    batch.freezeWorldMatrix();
    const put = (...xs: number[]) => {
      const b = new Float32Array(xs.length * 16);
      xs.forEach((x, i) => Matrix.Translation(x, 0.3, 0).copyToArray(b, i * 16));
      batch.thinInstanceSetBuffer('matrix', b, 16, false);
      batch.thinInstanceRefreshBoundingInfo(true);
    };
    put(5);
    const bare = m.under(50, 0, 1).length;
    expect(m.under(5, 0, 1).length).toBeGreaterThan(bare);
    put(5, 12);
    expect(m.under(12, 0, 1).length).toBeGreaterThan(bare);
    put(5);
    expect(m.under(12, 0, 1).length).toBe(bare);
    const tracer = m.box('tracer', 1, 0.6, 1, 60, 0.3, 0, false);
    const glow = new StandardMaterial('glow', m.scene);
    glow.disableLighting = true;
    tracer.material = glow;
    (m.inside as unknown as { added: Mesh[] }).added.push(tracer);
    expect(m.under(60, 0, 1).length).toBe(bare);
    const loose = (m.inside.receiverIndex as unknown as { loose: Mesh[] }).loose;
    expect(loose).not.toContain(tracer);
  });
});

describe("a big batch's copies by the squares they stand on", () => {
  it('are those a look through all of them finds, in the same order', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = 700;
    const at = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) Matrix.Compose(new Vector3(0.3 + rnd() * (i % 50 ? 2 : 30), 1, 0.5 + rnd()), Quaternion.RotationYawPitchRoll(rnd() * 6, rnd(), 0), new Vector3(rnd() * 200 - 100, rnd() * 9, rnd() * 200 - 100)).copyToArray(at, i * 16);
    for (const world of [null, Matrix.Compose(new Vector3(1.5, 1, 1), Quaternion.RotationYawPitchRoll(0.6, 0, 0), new Vector3(9, 0, -4)).m]) {
      const cells = new CopyCells(at, n, world, [0.2, 0.5, 0], 0.9);
      let found = 0;
      for (let k = 0; k < 400; k++) {
        const [x, y, z, w] = [rnd() * 220 - 110, rnd() * 9, rnd() * 220 - 110, k % 4 ? 0.3 : 12];
        const box: Box3 = { min: [x, y, z], max: [x + w, y + 1, z + w] };
        const want = [...copiesNear(at, n, world, [0.2, 0.5, 0], 0.9, box, [])];
        expect(cells.near(box, [])).toEqual(want);
        found += want.length;
      }
      expect(found).toBeGreaterThan(200);
    }
  });

  it('are looked for anew in the same picture when one breaks, moves or comes back', () => {
    const m = map(0, true);
    const batch = m.box('props', 1, 0.6, 1, 0, 0, 0);
    batch.rotation.y = 0;
    batch.freezeWorldMatrix();
    const n = 100;
    const data = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) Matrix.Translation((i % 10) * 6 - 27, 0.3, Math.floor(i / 10) * 6 - 27).copyToArray(data, i * 16);
    batch.thinInstanceSetBuffer('matrix', data, 16, false);
    batch.thinInstanceRefreshBoundingInfo(false);
    const bare = m.under(70, 70, 1).length;
    const on = (x: number, z: number) => m.under(x, z, 1).length > bare;
    for (let i = 0; i < 6; i++) expect(on(-27, -27)).toBe(true);
    const kept = (m.inside as unknown as { batches: WeakMap<Mesh, { cells: CopyCells | null }> }).batches;
    expect(kept.get(batch)!.cells).not.toBeNull();
    // Broken: written small where it stood.
    const whole = data.slice(0, 16);
    data.fill(0, 0, 16);
    batch.thinInstanceBufferUpdated('matrix');
    expect(on(-27, -27)).toBe(false);
    for (let i = 0; i < 6; i++) on(-27, -27);
    // Back again; then moved.
    data.set(whole);
    batch.thinInstanceBufferUpdated('matrix');
    expect(on(-27, -27)).toBe(true);
    for (let i = 0; i < 6; i++) on(-27, -27);
    data[12] = -24;
    batch.thinInstanceBufferUpdated('matrix');
    expect(on(-27, -27)).toBe(false);
    expect(on(-24, -27)).toBe(true);
    // Fewer of them.
    for (let i = 0; i < 6; i++) expect(on(27, 27)).toBe(true);
    batch.thinInstanceCount = 90;
    expect(on(27, 27)).toBe(false);
  });
});

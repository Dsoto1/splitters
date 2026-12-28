import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Ray } from '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Culling/ray';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { dropPointCaches } from '../src/content/pointCache.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const points = (m: object): unknown[] | null => (m as { _internalAbstractMeshDataInfo: { _positions: unknown[] | null } })._internalAbstractMeshDataInfo._positions;

describe('the bodies’ picking points (Flavius Rule memory, 2026-11-16)', () => {
  it('drops the per-vertex points a bounds refresh leaves on a mesh, bounds kept, and a pick still hits', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const box = CreateBox('b', { size: 2 }, scene);
    box.refreshBoundingInfo({ applySkeleton: true, applyMorph: false });
    expect(points(box)?.length).toBe(24);
    const before = box.getBoundingInfo().boundingBox.extendSize.clone();
    const pre = scene.pickWithRay(new Ray(new Vector3(0, 0, -10), new Vector3(0, 0, 1), 100), (m) => m === box);
    expect(dropPointCaches([box])).toBe(24);
    expect(points(box)).toBeNull();
    expect(dropPointCaches([box])).toBe(0);
    expect(box.getBoundingInfo().boundingBox.extendSize.equals(before)).toBe(true);
    const hit = scene.pickWithRay(new Ray(new Vector3(0, 0, -10), new Vector3(0, 0, 1), 100), (m) => m === box);
    expect(hit?.hit).toBe(true);
    expect(hit?.distance).toBeCloseTo(pre!.distance, 5);
  });
});

describe('bodies cloned without picking points', () => {
  it('clones a mesh with the same bounds and no point cache inside withoutPointCaches, and as before outside it', async () => {
    const { withoutPointCaches } = await import('../src/content/pointCache.ts');
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const box = CreateBox('src', { width: 1, height: 3, depth: 2 }, scene);
    const plain = box.clone('plain');
    const quiet = withoutPointCaches(() => box.clone('quiet'));
    expect(points(plain)?.length).toBe(24);
    expect(points(quiet)).toBeNull();
    expect(quiet.getBoundingInfo().boundingBox.extendSize.equals(plain.getBoundingInfo().boundingBox.extendSize)).toBe(true);
    // Outside it, and for a call with options, the original behaviour.
    const after = box.clone('after');
    expect(points(after)?.length).toBe(24);
    withoutPointCaches(() => after.refreshBoundingInfo({ applySkeleton: false }));
    expect(points(after)?.length).toBe(24);
  });
});

describe("a skinned body part's bounds kept from its first clone (big battles step 4)", () => {
  it('gives every clone the bounds Babylon computes through the skeleton, skinning once while the pose is the same', async () => {
    const { withoutPointCaches, skinnedBoundsStats } = await import('../src/content/pointCache.ts');
    const { Skeleton } = await import('@babylonjs/core/Bones/skeleton');
    const { Bone } = await import('@babylonjs/core/Bones/bone');
    const { Matrix } = await import('@babylonjs/core/Maths/math.vector');
    const { VertexBuffer } = await import('@babylonjs/core/Buffers/buffer');
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const src = CreateBox('part', { width: 1, height: 2, depth: 0.5 }, scene);
    const skeleton = new Skeleton('rig', 'rig', scene);
    const root = new Bone('root', skeleton, null, Matrix.Identity());
    const arm = new Bone('arm', skeleton, root, Matrix.Translation(0, 1, 0));
    // Half the box follows the arm (moved 3 m out), half the root.
    const n = src.getTotalVertices();
    const idx: number[] = [];
    const w: number[] = [];
    const pos = src.getVerticesData(VertexBuffer.PositionKind)!;
    for (let i = 0; i < n; i++) {
      idx.push(pos[i * 3 + 1]! > 0 ? 1 : 0, 0, 0, 0);
      w.push(1, 0, 0, 0);
    }
    src.setVerticesData(VertexBuffer.MatricesIndicesKind, idx);
    src.setVerticesData(VertexBuffer.MatricesWeightsKind, w);
    src.skeleton = skeleton;
    arm.setPosition(new Vector3(3, 1, 0));
    skeleton.prepare(true);
    const ext = (m: { getBoundingInfo(): { boundingBox: { minimum: Vector3; maximum: Vector3 } }; subMeshes: { getBoundingInfo(): { boundingBox: { minimum: Vector3; maximum: Vector3 } } }[] }) => {
      const b = m.getBoundingInfo().boundingBox;
      const s = m.subMeshes[0]!.getBoundingInfo().boundingBox;
      return [b.minimum.asArray(), b.maximum.asArray(), s.minimum.asArray(), s.maximum.asArray()].flat().map((x) => Math.round(x * 1e5) / 1e5);
    };
    const plain = src.clone('plain');
    // Skinned: the arm's half stands 3 m out.
    expect(plain.getBoundingInfo().boundingBox.maximum.x).toBeGreaterThan(3);
    const r0 = skinnedBoundsStats.reused;
    const c0 = skinnedBoundsStats.computed;
    const a = withoutPointCaches(() => src.clone('a'));
    const b = withoutPointCaches(() => src.clone('b'));
    expect(skinnedBoundsStats.computed - c0).toBe(1);
    expect(skinnedBoundsStats.reused - r0).toBe(1);
    expect(ext(a)).toEqual(ext(plain));
    expect(ext(b)).toEqual(ext(plain));
    expect(points(b)).toBeNull();
    // Another pose: skinned again, and right.
    arm.setPosition(new Vector3(-4, 1, 0));
    skeleton.prepare(true);
    const plain2 = src.clone('plain2');
    const c = withoutPointCaches(() => src.clone('c'));
    expect(skinnedBoundsStats.computed - c0).toBe(2);
    expect(ext(c)).toEqual(ext(plain2));
    expect(ext(c)).not.toEqual(ext(plain));
  });

  it('measures copies that stand alike once, each with a skeleton of its own, and one that stands otherwise anew', async () => {
    const { measureSkinned, skinnedBoundsStats, withoutBounds } = await import('../src/content/pointCache.ts');
    const { Skeleton } = await import('@babylonjs/core/Bones/skeleton');
    const { Bone } = await import('@babylonjs/core/Bones/bone');
    const { Matrix } = await import('@babylonjs/core/Maths/math.vector');
    const { VertexBuffer } = await import('@babylonjs/core/Buffers/buffer');
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const src = CreateBox('sheep', { width: 1, height: 2, depth: 0.5 }, scene);
    const n = src.getTotalVertices();
    src.setVerticesData(VertexBuffer.MatricesIndicesKind, new Array<number>(n * 4).fill(0));
    src.setVerticesData(VertexBuffer.MatricesWeightsKind, Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)));
    src.skeleton = new Skeleton('source', 'source', scene);
    new Bone('root', src.skeleton, null, Matrix.Identity());
    const copy = (name: string, x: number) => {
      // (Not measured while it is cloned: it is posed first.)
      const m = withoutBounds(() => src.clone(name));
      expect(skinnedBoundsStats.computed, name).toBe(before);
      expect(points(m)).toBeNull();
      m.skeleton = new Skeleton(name, name, scene);
      const bone = new Bone('root', m.skeleton, null, Matrix.Identity());
      bone.setPosition(new Vector3(x, 0, 0));
      m.skeleton.prepare(true);
      return m;
    };
    const box = (m: { getBoundingInfo(): { boundingBox: { minimum: Vector3; maximum: Vector3 } } }) => [m.getBoundingInfo().boundingBox.minimum.asArray(), m.getBoundingInfo().boundingBox.maximum.asArray()].flat();
    const c0 = skinnedBoundsStats.computed;
    let before = c0;
    for (const [name, x, computed] of [['a', 3, 1], ['b', 3, 1], ['c', -4, 2]] as const) {
      const m = copy(name, x);
      measureSkinned(m);
      const got = box(m);
      before = skinnedBoundsStats.computed;
      expect(skinnedBoundsStats.computed - c0, name).toBe(computed);
      m.refreshBoundingInfo({ applySkeleton: true, applyMorph: false });
      expect(got, name).toEqual(box(m));
      expect(m.subMeshes[0]!.getBoundingInfo().boundingBox.maximum.x, name).toBeCloseTo(x + 0.5, 5);
      expect(got[3], name).toBeCloseTo(x + 0.5, 5);
    }
  });
});

describe("a still model's copies take the original's bounds (withSourceBounds)", () => {
  it('the same bounds as measured, without reading a point; what moves or comes in parts is measured as before', async () => {
    const { withSourceBounds } = await import('../src/content/pointCache.ts');
    const { SubMesh } = await import('@babylonjs/core/Meshes/subMesh');
    const { Mesh } = await import('@babylonjs/core/Meshes/mesh');
    const { Matrix } = await import('@babylonjs/core/Maths/math.vector');
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const src = CreateBox('gun', { width: 1, height: 3, depth: 2 }, scene);
    src.bakeTransformIntoVertices(Matrix.Translation(0.5, 1, -2));
    src.position.set(4, 5, 6);
    src.scaling.setAll(2);
    let read = 0;
    const proto = Mesh.prototype as unknown as { _getData(...x: unknown[]): unknown };
    const data = proto._getData;
    proto._getData = function (...x: unknown[]) {
      read++;
      return data.apply(this, x);
    };
    const box = (m: { getBoundingInfo(): { boundingBox: { minimum: Vector3; maximum: Vector3; minimumWorld: Vector3; maximumWorld: Vector3 }; boundingSphere: { radiusWorld: number } } }) => {
      const { boundingBox: b, boundingSphere } = m.getBoundingInfo();
      return [b.minimum, b.maximum, b.minimumWorld, b.maximumWorld].flatMap((v) => v.asArray()).concat(boundingSphere.radiusWorld);
    };
    try {
      const plain = src.clone('plain');
      expect(read).toBe(1);
      const quick = withSourceBounds(() => src.clone('quick'));
      expect(read).toBe(1);
      expect(box(quick)).toEqual(box(plain));
      // Its own copy of them: one moved on leaves the original's alone.
      const was = box(src);
      quick.position.x += 10;
      quick.computeWorldMatrix(true);
      quick.getBoundingInfo().boundingBox.minimum.x = -99;
      expect(box(src)).toEqual(was);
      // In two parts, each with bounds of its own: measured.
      src.subMeshes = [];
      new SubMesh(0, 0, 24, 0, 18, src);
      new SubMesh(0, 0, 24, 18, 18, src);
      withSourceBounds(() => src.clone('parts'));
      expect(read).toBe(2);
      // Outside it, as ever.
      src.clone('after');
      expect(read).toBe(3);
    } finally {
      proto._getData = data;
    }
  });
});

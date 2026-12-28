import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Material } from '@babylonjs/core/Materials/material';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { getProp, PROP_FENCES, type MapDocument } from '@tiletrigger/shared';

/**
 * City-kit fronts show their outside (FACADE-SIDES). A model file's transform mirrors its meshes; drawn as thin copies
 * with that transform in each copy's matrix, the engine doesn't turn their faces, and every front was drawn inside out:
 * no sun on it, black under the ambient shading on High, one-sided pieces seen from within (since October 2026).
 */

// The library's files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});
// The map's fronts are the test's: every piece a file has, turned and stretched a few ways.
type Front = { piece: string; file: string; at: [number, number, number]; yaw: number; sx: number; sy: number };
vi.mock('@tiletrigger/shared', async (orig) => ({
  ...((await orig()) as object),
  buildFacades: (doc: { fronts: Front[] }) => doc.fronts,
  tileModels: () => [],
}));
const { ModelLibrary } = await import('../src/content/models.ts');
const { CityVisuals } = await import('../src/game/cityVisuals.ts');
const { proxyable, sortIntoCells, shadowProxyMaterial } = await import('../src/game/shadowProxy.ts');
const { stillable } = await import('../src/game/shadowCache.ts');
const { copiesOf: toldCopies } = await import('../src/game/sideCopies.ts');
const { thinCopies } = await import('../src/content/thinCopies.ts');
const { splitThin, thinFacades, thinModel } = await import('../src/borderVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  return { scene, models: new ModelLibrary(scene) };
}

type Faces = { positions: ArrayLike<number>; normals: ArrayLike<number>; indices: ArrayLike<number> };
/** Of these faces at `world`: how many wind clockwise seen from the side their normals point to. */
function windings(f: Faces, world: Matrix): { right: number; left: number } {
  const at = (i: number) => Vector3.TransformCoordinates(new Vector3(f.positions[i * 3]!, f.positions[i * 3 + 1]!, f.positions[i * 3 + 2]!), world);
  const normal = (i: number) => Vector3.TransformNormal(new Vector3(f.normals[i * 3]!, f.normals[i * 3 + 1]!, f.normals[i * 3 + 2]!), world);
  const n = { right: 0, left: 0 };
  for (let t = 0; t + 2 < f.indices.length; t += 3) {
    const [a, b, c] = [f.indices[t]!, f.indices[t + 1]!, f.indices[t + 2]!];
    const face = Vector3.Cross(at(b).subtract(at(a)), at(c).subtract(at(a)));
    if (face.length() < 1e-9) continue;
    if (Vector3.Dot(face, normal(a).add(normal(b)).add(normal(c))) > 0) n.right++;
    else n.left++;
  }
  return n;
}
const facesOf = (m: Mesh): Faces => ({ positions: m.getVerticesData(VertexBuffer.PositionKind)!, normals: m.getVerticesData(VertexBuffer.NormalKind)!, indices: m.getIndices()! });
const copiesOf = (m: Mesh): Matrix[] => (m.hasThinInstances ? m.thinInstanceGetWorldMatrices() : [Matrix.Identity()]).map((t) => t.multiply(m.computeWorldMatrix(true)));
/** The side the engine draws as this mesh's front: the material's or the mesh's own, turned for a mirrored mesh (never for a mirrored copy). */
const drawnSide = (m: Mesh): number => {
  const side = (m.material as Material & { _getEffectiveOrientation(m: Mesh): number })._getEffectiveOrientation(m);
  return m.computeWorldMatrix(true).determinant() < 0 ? 1 - side : side;
};
/** The winding a front of `side` has, off a plain box, whose outside anyone can see. */
function winds(scene: Scene): (side: number) => 'right' | 'left' {
  const box = CreateBox('plain', { size: 1 }, scene);
  const w = windings(facesOf(box), Matrix.Identity());
  expect(w.right === 0 || w.left === 0).toBe(true);
  const front = w.right ? 'right' : 'left';
  const side = box.sideOrientation;
  box.dispose();
  return (s) => (s === side ? front : front === 'right' ? 'left' : 'right');
}
/** Share of a mesh's faces, over all its copies, whose drawn front is their outside. */
function outside(m: Mesh, front: 'right' | 'left'): number {
  let out = 0;
  let all = 0;
  for (const world of copiesOf(m)) {
    const w = windings(facesOf(m), world);
    out += w[front];
    all += w.right + w.left;
  }
  return out / all;
}

/** A mesh as a glTF file gives it: its own transform a mirror under the import root. */
function fromFile(scene: Scene, name: string, oneSided = true): Mesh {
  const root = CreateBox(`${name}_root`, { size: 1 }, scene);
  root.setEnabled(false);
  root.scaling.set(1, 1, -1);
  const m = CreateBox(name, { width: 2, height: 1, depth: 0.5 }, scene);
  const flip = (kind: string) => m.setVerticesData(kind, Float32Array.from(m.getVerticesData(kind)!, (v, i) => (i % 3 === 2 ? -v : v)));
  flip(VertexBuffer.PositionKind);
  flip(VertexBuffer.NormalKind);
  m.sideOrientation = 0;
  m.material = shadowProxyMaterial(scene, oneSided ? 'cull' : 'both', 0).clone(`${name}_mat`);
  m.material.sideOrientation = null;
  m.parent = root;
  return m;
}
const place = (x: number, yaw: number, sx = 1, sy = 1) => Matrix.Compose(new Vector3(sx, sy, 1), Quaternion.RotationAxis(Vector3.Up(), yaw), new Vector3(x, 0, 3));

describe('the city kit in a map', () => {
  for (const file of ['packs/facades_city.glb', 'city/facades.glb', 'packs/facades_neon.glb', 'packs/facades_orbital.glb']) {
    it(`${file}: every piece shows its outside at every bay`, async () => {
      const { scene, models } = setup();
      const winding = winds(scene);
      // Every piece the file has (a node under the import root), as the file itself draws it: all outside.
      const container = await models.load(file);
      const pieces = (container.rootNodes[0] as TransformNode).getChildTransformNodes(true).map((n) => n.name);
      expect(pieces.length).toBeGreaterThan(3);
      const fronts = pieces.flatMap((piece, i): Front[] => [
        { piece, file, at: [i * 4, 0, 0], yaw: 0, sx: 1, sy: 1 },
        { piece, file, at: [i * 4, 4, 9], yaw: Math.PI / 2, sx: 1.5, sy: 0.75 },
        { piece, file, at: [i * 4, 0, -9], yaw: Math.PI, sx: 0.5, sy: 1 },
      ]);
      const before = new Set(scene.meshes);
      const city = new CityVisuals(models);
      await city.setMap({ fronts } as unknown as MapDocument);
      const made = scene.meshes.filter((m) => !before.has(m) && (m as Mesh).hasThinInstances) as Mesh[];
      expect(made.length).toBeGreaterThan(3);
      for (const m of made) {
        expect(m.thinInstanceCount).toBe(3);
        expect(outside(m, winding(drawnSide(m))), m.name).toBeGreaterThan(0.99);
      }
      city.dispose();
    });
  }
});

/** The fronts were cast anew in every picture: 9 draws a view at St. Jasper's, 27 at most (docs/perf/2026-12-28-stj-frames, `frontshadows`). */
describe("a map's fronts never move", () => {
  const FILE = 'packs/facades_city.glb';
  async function town(at: [number, number, number][]) {
    const { scene, models } = setup();
    const pieces = ((await models.load(FILE)).rootNodes[0] as TransformNode).getChildTransformNodes(true).map((n) => n.name);
    const before = new Set(scene.meshes);
    const city = new CityVisuals(models);
    await city.setMap({ fronts: pieces.flatMap((piece) => at.map((p, i): Front => ({ piece, file: FILE, at: p, yaw: i, sx: 1, sy: 1 }))) } as unknown as MapDocument);
    return { city, made: scene.meshes.filter((m) => !before.has(m) && (m as Mesh).hasThinInstances) as Mesh[] };
  }

  it("so their shadow is merged with the level's, and every triangle of theirs is in it", async () => {
    const { city, made } = await town([[0, 0, 0], [60, 0, 5], [-60, 4, 40]]);
    expect(made.length).toBeGreaterThan(3);
    // (See-through ones cast nothing, merged or not.)
    const solid = made.filter((m) => (m.material as Material).alpha > 0.99);
    expect(solid.length).toBeGreaterThan(3);
    expect(solid.filter((m) => !proxyable(m)).map((m) => m.name)).toEqual([]);
    const { cells, merged } = sortIntoCells(solid);
    expect(merged).toBe(solid.length);
    expect([...cells.values()].reduce((n, c) => n + c.indices.length, 0)).toBe(solid.reduce((n, m) => n + m.getTotalIndices() * 3, 0));
    city.dispose();
  });

  it('and of a piece with too many copies to merge, it is kept while nothing changes', async () => {
    const { city, made } = await town(Array.from({ length: 1500 }, (_, i): [number, number, number] => [(i % 40) * 4, 0, Math.floor(i / 40) * 4]));
    const many = made.filter((m) => m.thinInstanceCount * m.getTotalVertices() > 120_000);
    expect(many.length).toBeGreaterThan(0);
    for (const m of many) {
      expect(proxyable(m), m.name).toBe(false);
      expect(stillable(m), m.name).toBe(true);
    }
    city.dispose();
  });

  it("and the sun's shafts and the water's depth map know where each stands", async () => {
    const { city, made } = await town([[0, 0, 0], [60, 0, 5]]);
    for (const m of made) {
      const b = toldCopies(m)!.now;
      expect(b.length, m.name).toBe(12);
      // (Its own size: far less than the 60 m between the two.)
      expect(b[3]! - b[0]!, m.name).toBeLessThan(8);
      expect(b[6]!, m.name).toBeGreaterThan(50);
    }
    city.dispose();
  });
});

describe('outside the map', () => {
  it("the skyline's fronts and a border's wall panels show their outside", async () => {
    const { scene, models } = setup();
    const winding = winds(scene);
    const pieces = ((await models.load('city/facades.glb')).rootNodes[0] as TransformNode).getChildTransformNodes(true).map((n) => n.name);
    const sky = await thinFacades(models, pieces.flatMap((piece, i) => [{ piece, at: [i * 4, 0, 0] as [number, number, number], yaw: 0.4, sx: 1.2, sy: 1 }, { piece, at: [i * 4, 4, 0] as [number, number, number], yaw: 2, sx: 1, sy: 1 }]), 'sky');
    // Every wall and fence a border can be made of (PROP_FENCES).
    const files = Object.values(PROP_FENCES).flatMap((f) => [f.panel, ...(f.post ? [f.post] : [])]).map((id) => getProp(`prop.${id}`)!.file);
    const walls = await Promise.all(files.map((file) => thinModel(models, file, 'wall', [place(0, 0), place(4, 1.2, 1.1)])));
    expect(files.length).toBe(10);
    expect(walls.every((w) => w.length > 0)).toBe(true);
    for (const m of [...sky, ...walls.flat()]) {
      expect(m.thinInstanceCount).toBe(2);
      expect(outside(m, winding(drawnSide(m))), m.name).toBeGreaterThan(0.99);
    }
  });
});

describe('thin copies of a model file', () => {
  it('still show their outside split into squares, every copy in one of them', async () => {
    const { scene, models } = setup();
    const winding = winds(scene);
    const pieces = ((await models.load('city/facades.glb')).rootNodes[0] as TransformNode).getChildTransformNodes(true).map((n) => n.name);
    // Eight copies of every piece, four in each of two squares (240 m apart).
    const drawn = await thinFacades(models, pieces.flatMap((piece) => [0, 1, 2, 3, 240, 241, 242, 243].map((x, i) => ({ piece, at: [x + 10, 0, 10] as [number, number, number], yaw: i * 0.8, sx: 1.1, sy: 1 }))), 'sky');
    let split = 0;
    for (const m of drawn) {
      const places = (parts: Mesh[]) => parts.flatMap(copiesOf).map((w) => Array.from(w.m).map((v) => v.toFixed(3)).join()).sort();
      const before = places([m]);
      const parts = splitThin(m);
      expect(places(parts)).toEqual(before);
      if (parts.length === 1) continue;
      split++;
      expect(parts.map((p) => p.thinInstanceCount)).toEqual([4, 4]);
      for (const p of parts) expect(outside(p, winding(drawnSide(p))), p.name).toBeGreaterThan(0.99);
    }
    expect(split).toBeGreaterThan(0);
  });

  it('stand where the file has them, their outside drawn, mirrored by the file or not', () => {
    const { scene } = setup();
    const winding = winds(scene);
    const mirrored = fromFile(scene, 'mirrored');
    const plain = CreateBox('plain_wall', { width: 2, height: 1, depth: 0.5 }, scene);
    plain.material = shadowProxyMaterial(scene, 'cull', 1).clone('plain_mat');
    plain.material.sideOrientation = null;
    for (const m of [mirrored, plain]) {
      const [own] = copiesOf(m);
      expect(outside(m, winding(drawnSide(m)))).toBe(1);
      const at = [place(0, 0), place(5, 1.2, 1.4, 0.6)];
      thinCopies(m, at);
      expect(m.parent).toBeNull();
      expect(m.thinInstanceCount).toBe(2);
      copiesOf(m).forEach((w, i) => expect(Array.from(w.m).every((v, k) => Math.abs(v - own!.multiply(at[i]!).m[k]!) < 1e-5)).toBe(true));
      expect(outside(m, winding(drawnSide(m))), m.name).toBe(1);
    }
  });

  it('cast through the merged shadows with the same faces as they are drawn with', () => {
    const { scene } = setup();
    const winding = winds(scene);
    const m = fromFile(scene, 'panel');
    thinCopies(m, [place(0, 0), place(5, 1.2)]);
    m.freezeWorldMatrix();
    const { cells } = sortIntoCells([m]);
    let faces = 0;
    for (const [key, cell] of cells) {
      const [cull, side] = key.split(':');
      expect(cull).toBe('cull');
      const w = windings(cell, Matrix.Identity());
      expect(w[winding(Number(side))]).toBe(cell.indices.length / 3);
      faces += cell.indices.length / 3;
    }
    expect(faces).toBe(24);
  });
});

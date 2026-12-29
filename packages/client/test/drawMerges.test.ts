import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { mergeRigidParts } from '../src/game/scenarioVisuals.ts';
import { mergePathMeshes, pathLightLimit, PATH_LIGHT_TRIANGLES, PATH_MERGE_SQUARE } from '../src/pathMeshes.ts';
import { LIGHT_TRIANGLES_LOW } from '../src/lightSquares.ts';
import { copiesOf } from '../src/game/sideCopies.ts';
import { coversSun, sunInView } from '../src/game/skyEffects.ts';
import { sectorSize } from '../src/environment/environmentVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

/** World-space corners of every mesh under `root` (sorted), to compare a look before and after merging. */
function corners(meshes: readonly Mesh[]): string[] {
  const out: string[] = [];
  for (const m of meshes) {
    m.computeWorldMatrix(true);
    const pos = m.getVerticesData('position')!;
    for (let i = 0; i < pos.length; i += 3) {
      const p = Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), m.getWorldMatrix());
      out.push(`${m.material?.name}:${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`);
    }
  }
  return out.sort();
}

describe('draw merges', () => {
  it("merges a door's parts that move together and share a material, under their node, where they were", () => {
    const s = scene();
    const oak = new StandardMaterial('oak', s);
    const iron = new StandardMaterial('iron', s);
    const root = new TransformNode('door', s);
    root.position.set(10, 0, -4);
    root.rotation.y = 0.7;
    const hinge = new TransformNode('hinge', s);
    hinge.parent = root;
    hinge.position.set(1, 0, 0);
    const box = (name: string, parent: TransformNode, x: number, mat: StandardMaterial) => {
      const b = CreateBox(name, { width: 0.3, height: 2, depth: 0.1 }, s);
      b.parent = parent;
      b.position.set(x, 1, 0);
      b.material = mat;
      return b;
    };
    for (let k = 0; k < 4; k++) box(`plank${k}`, hinge, -0.2 - k * 0.3, oak);
    box('strap', hinge, -0.5, iron);
    box('post0', root, -1, oak);
    box('post1', root, 1, oak);
    const before = corners(root.getChildMeshes(false) as Mesh[]);
    mergeRigidParts(root);
    const after = root.getChildMeshes(false) as Mesh[];
    // Planks (hinge, oak) one mesh, the strap alone, the posts (frame, oak) one mesh.
    expect(after.length).toBe(3);
    expect(after.filter((m) => m.parent === hinge).length).toBe(2);
    expect(corners(after)).toEqual(before);
    // Swinging the hinge still swings the planks.
    hinge.rotation.y = 1;
    const planks = after.find((m) => m.parent === hinge && m.material === oak)!;
    planks.computeWorldMatrix(true);
    expect(planks.getWorldMatrix().equalsWithEpsilon(hinge.computeWorldMatrix(true), 1e-6)).toBe(true);
  });

  it('merges path ribbons by material and square, and keeps each square apart', () => {
    const s = scene();
    const cobble = new StandardMaterial('cobble', s);
    const paint = new StandardMaterial('paint', s);
    const strip = (name: string, x: number, mat: StandardMaterial) => {
      const b = CreateBox(name, { width: 4, height: 0.05, depth: 20 }, s);
      b.position.set(x, 0, 0);
      b.material = mat;
      b.freezeWorldMatrix();
      return b;
    };
    const list = [strip('a', 10, cobble), strip('b', 30, cobble), strip('c', 20, paint), strip('d', PATH_MERGE_SQUARE + 10, cobble)];
    const before = corners(list);
    const out = mergePathMeshes(list);
    expect(out.length).toBe(3);
    expect(corners(out)).toEqual(before);
  });

  it('a kind of path there is little of is one mesh wherever it runs; a heavy one, and one in two squares, keep theirs', () => {
    const s = scene();
    const mats = ['cobble', 'gravel', 'asphalt'].map((n) => new StandardMaterial(n, s));
    const strip = (x: number, mat: StandardMaterial, parts = 1) => {
      const b = CreateBox(`${mat.name}${x}`, { width: 4, height: 0.05, depth: 20 }, s);
      if (parts > 1) b.setIndices(Array.from({ length: parts }, () => [...b.getIndices()!]).flat());
      b.position.set(x, 0, 0);
      b.material = mat;
      b.freezeWorldMatrix();
      return b;
    };
    const at = [10, 30, PATH_MERGE_SQUARE + 10, 2 * PATH_MERGE_SQUARE + 10];
    const list = () => [...at.map((x) => strip(x, mats[0]!)), ...at.slice(0, 3).map((x) => strip(x, mats[1]!)), ...at.map((x) => strip(x, mats[2]!, 10))];
    const count = (out: Mesh[]) => mats.map((m) => out.filter((x) => x.material === m).length);
    const [plain, few] = [list(), list()];
    const before = corners(few);
    // (12 triangles a strip: 48 of cobble, 480 of asphalt.)
    const out = mergePathMeshes(few, 100);
    expect(count(out)).toEqual([1, 2, 3]);
    expect(corners(out)).toEqual(before);
    expect(count(mergePathMeshes(plain))).toEqual([3, 2, 3]);
    // Each ribbon's own place is known, for the sun's shafts and the water's depth map.
    const one = out.find((m) => m.material === mats[0])!;
    expect([...copiesOf(one)!.now].filter((_, i) => i % 6 === 0)).toEqual(at.map((x) => x - 2));
  });
  it('how light a path is by setting', () => {
    expect([pathLightLimit('high'), pathLightLimit('medium'), pathLightLimit('low')]).toEqual([PATH_LIGHT_TRIANGLES, PATH_LIGHT_TRIANGLES, LIGHT_TRIANGLES_LOW]);
  });

  it('counts the sun in view only within the corner of the view and a margin', () => {
    const s = scene();
    const cam = new FreeCamera('c', new Vector3(0, 0, 0), s);
    cam.fov = 1.35;
    cam.setTarget(new Vector3(0, 0, 10));
    expect(sunInView(cam, new Vector3(0, 0, 1))).toBe(true);
    expect(sunInView(cam, new Vector3(0, 0, -1))).toBe(false);
    expect(sunInView(cam, new Vector3(0, 1, 0))).toBe(false);
    expect(sunInView(cam, new Vector3(0, Math.sin(0.5), Math.cos(0.5)))).toBe(true);
  });

  it('batches far environment copies by wider squares', () => {
    expect([0, 1, 2, 3, 4].map((l) => sectorSize(64, l))).toEqual([64, 128, 256, 512, 512]);
    expect([0, 1, 2, 3, 4].map((l) => sectorSize(64, l, true))).toEqual([64, 128, 512, 512, 512]);
  });
  it('lets only what reaches the cone toward the sun hide its disc', () => {
    const s = scene();
    const eye = new Vector3(0, 2, 0);
    const toSun = new Vector3(0, 1, 1).normalize();
    const at = (x: number, y: number, z: number, size: number) => {
      const b = CreateBox('b', { size }, s);
      b.position.set(x, y, z);
      b.computeWorldMatrix(true);
      return b;
    };
    // In the way (a tower 20 m along the sun's line), beside it, behind the camera, and around the camera.
    expect(coversSun(at(0, 2 + 20 * toSun.y, 20 * toSun.z, 4), eye, toSun)).toBe(true);
    expect(coversSun(at(30, 2 + 20 * toSun.y, 20 * toSun.z, 4), eye, toSun)).toBe(false);
    expect(coversSun(at(0, 2, -30, 4), eye, toSun)).toBe(false);
    expect(coversSun(at(0, 2, 0, 400), eye, toSun)).toBe(true);
  });
  it('does not count flat ground, paths and meadows under the sun\'s line, whose spheres reach it', () => {
    const s = scene();
    const eye = new Vector3(0, 2, 0);
    const toSun = new Vector3(0, 1, 1).normalize();
    const slab = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      const b = CreateBox('b', { width: w, height: h, depth: d }, s);
      b.position.set(x, y, z);
      b.computeWorldMatrix(true);
      return b;
    };
    // The ground's square you stand on, a path ahead toward the sun, a meadow sector 0.6 m tall: all below the line.
    expect(coversSun(slab(0, -0.1, 0, 128, 0.2, 128), eye, toSun)).toBe(false);
    expect(coversSun(slab(0, 0.02, 40, 4, 0.04, 80), eye, toSun)).toBe(false);
    expect(coversSun(slab(10, 0.3, 30, 64, 0.6, 64), eye, toSun)).toBe(false);
    // A hall 30 m ahead, 40 m tall: the line (at 32 m up there) passes through it.
    expect(coversSun(slab(0, 20, 30, 30, 40, 10), eye, toSun)).toBe(true);
    // The same hall only 20 m tall: the line clears its roof by 7 m; but one whose roof is just under the line still
    // counts (the cone's width there, about a metre and a half).
    expect(coversSun(slab(0, 10, 30, 30, 20, 10), eye, toSun)).toBe(false);
    expect(coversSun(slab(0, 13, 30, 30, 26, 2), eye, toSun)).toBe(false);
    expect(coversSun(slab(0, 15.4, 30, 30, 30.8, 2), eye, toSun)).toBe(true);
    // Lying down under a canopy you are inside of: it counts.
    expect(coversSun(slab(0, 3, 0, 20, 6, 20), eye, toSun)).toBe(true);
  });
});

// What stands behind the level's walls isn't drawn (game/behindWalls.ts, game/hiddenMeshes.ts): nothing that shows may be left out.
import { describe, expect, it, vi } from 'vitest';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { NullEngine, type NullEngineOptions } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { buildMapGeometry, newMapDocument, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import { BehindWalls, BEHIND, BESIDE, SHIFT_ROUND, SHOWS } from '../src/game/behindWalls.ts';
import { OneWall, type LevelFaces } from '../src/game/oneWall.ts';
import { HiddenMeshes, HOLD, joinBoxes } from '../src/game/hiddenMeshes.ts';
import { BodyCull, selectLiveCandidates } from '../src/game/meshSelection.ts';
import { tellThinCopies } from '../src/game/sideCopies.ts';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  constructor(
    public width = 1,
    public height = 1,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
}
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), getElementById: () => null });
vi.stubGlobal('window', { devicePixelRatio: 1, location: { search: '' }, addEventListener: () => undefined });

/** Upright rectangles across the way (at z, from x0 to x1 and y0 to y1), seen from smaller z; `back`: from larger. */
function wall(z: number, rects: [number, number, number, number][], back = false): LevelFaces {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x0, y0, x1, y1] of rects) {
    const at = positions.length / 3;
    positions.push(...(back ? [x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z] : [x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z]));
    indices.push(at, at + 2, at + 1, at, at + 3, at + 2);
  }
  return { positions, indices };
}

/** A camera at the origin of a scene two times as wide as high, looking along +z (turned by `yaw`). */
function viewer(at = Vector3.Zero(), yaw = 0) {
  const scene = new Scene(new NullEngine({ renderWidth: 1024, renderHeight: 512, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 } as NullEngineOptions));
  const camera = new FreeCamera('eye', at, scene);
  camera.fov = 1;
  camera.minZ = 0.1;
  camera.maxZ = 500;
  camera.rotation.y = yaw;
  const transform = () => {
    camera.computeWorldMatrix();
    return camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true)).m;
  };
  return { scene, camera, transform };
}

const gathered = (level: LevelFaces[]) => {
  const walls = new OneWall(level);
  while (!walls.ready) walls.gather(5);
  return walls;
};
const picture = (level: LevelFaces[]) => new BehindWalls(gathered(level).squares);
const box = (x: number, y: number, z: number, half = 0.5) => [x - half, y - half, z - half, x + half, y + half, z + half];
/** What eight pictures in a row say of a box. */
function answers(p: BehindWalls, m: ArrayLike<number>, b: number[]): number[] {
  return Array.from({ length: SHIFT_ROUND }, () => (p.look(m), p.sees(b)));
}
const all = (v: number) => Array.from({ length: SHIFT_ROUND }, () => v);

describe('what stands behind the level', () => {
  it('is hidden wholly behind a wall; not before it, beside its end, over its top, nor from the side it is not drawn from', () => {
    const { transform } = viewer();
    const m = transform();
    const p = picture([wall(10, [[-6, -3, 6, 3]])]);
    expect(answers(p, m, box(0, 0, 15))).toEqual(all(BEHIND));
    expect(answers(p, m, box(3, 1, 30))).toEqual(all(BEHIND));
    expect(answers(p, m, box(0, 0, 5))).toEqual(all(SHOWS));
    // Standing in the wall, its front looks out.
    expect(answers(p, m, box(0, 0, 10.2))).toEqual(all(SHOWS));
    // Half past the wall's end, and half over its top (seen from here at 9 and 4.5 m, 15 m away).
    expect(answers(p, m, box(9, 0, 15))).toEqual(all(SHOWS));
    expect(answers(p, m, box(0, 4.5, 15))).toEqual(all(SHOWS));
    // Beside the view, and behind the camera.
    expect(answers(p, m, box(40, 0, 15))).toEqual(all(BESIDE));
    expect(answers(p, m, box(0, 0, -15))).toEqual(all(BESIDE));
    expect(answers(picture([wall(10, [[-6, -3, 6, 3]], true)]), m, box(0, 0, 15))).toEqual(all(SHOWS));
  });

  it('shows through a window, and through a slit no wider than two points, in a picture or two out of eight at least', () => {
    const { transform } = viewer();
    const m = transform();
    const window: [number, number, number, number][] = [[-6, -3, -0.5, 3], [0.5, -3, 6, 3], [-0.5, -3, 0.5, -0.5], [-0.5, 0.5, 0.5, 3]];
    const p = picture([wall(10, window)]);
    expect(answers(p, m, box(0, 0, 15))).toEqual(all(SHOWS));
    expect(answers(p, m, box(3, 0, 15))).toEqual(all(BEHIND));
    // One point is 2 · tan(0.5) · 2 · 10 / 128 = 0.17 m wide on the wall: gaps of a quarter of that, wherever they lie.
    for (const gap of [0.34, 0.12, 0.06]) {
      for (let k = 0; k < 9; k++) {
        const x = 0.4 * Math.sin(k * 2.4);
        const slit = picture([wall(10, [[-6, -3, x, 3], [x + gap, -3, 6, 3]])]);
        expect(answers(slit, m, box(0, 0, 15)), `a slit of ${gap} m at ${x.toFixed(3)}`).toContain(SHOWS);
      }
    }
  });

  it('is hidden by floors and slanting roofs too, and by a face just before the camera, but not by one its near plane cuts away', () => {
    const { transform } = viewer(new Vector3(0, 0, 0));
    const m = transform();
    const roof: LevelFaces = { positions: [20, -1, 2, -20, -1, 2, -20, 9, 22, 20, 9, 22], indices: [0, 2, 1, 0, 3, 2] };
    expect(answers(picture([roof]), m, box(0, 0, 25))).toEqual(all(BEHIND));
    const gable: LevelFaces = { positions: [8, -4, 10, -8, -4, 10, 0, 8, 10], indices: [0, 2, 1] };
    // (A gable's slanting end is left out: only level rectangles hide, oneWall.ts.)
    expect(answers(picture([gable]), m, box(0, 1, 25))).toEqual(all(SHOWS));
    const close = picture([wall(0.25, [[-3, -3, 3, 3]])]);
    expect(answers(close, m, box(0, 0, 15))).toEqual(all(BEHIND));
    close.look(m, 0.3);
    expect(close.sees(box(0, 0, 15))).toBe(SHOWS);
  });

  it('is worked out from the level as it is drawn: a block hides what is behind it from every side', async () => {
    const { MapStyler } = await import('../src/mapMeshes.ts');
    const doc: MapDocument = { ...newMapDocument(), entities: [{ id: 'hall', kind: 'block', position: [0, 0, 0], size: [8, 6, 8], material: 'core.concrete' } as unknown as MapEntity] };
    const styler = new MapStyler(new Scene(new NullEngine()));
    styler.build(doc, buildMapGeometry(doc), 'map');
    const p = picture(styler.wallFaces());
    for (let q = 0; q < 4; q++) {
      const yaw = (q * Math.PI) / 2;
      const way = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const { transform } = viewer(way.scale(-14).add(new Vector3(0, 2, 0)), yaw);
      expect(answers(p, transform(), box(way.x * 6, 2, way.z * 6)), `turned ${q} times`).toEqual(all(BEHIND));
      // (Inside it too: it is its front that hides, the side it is drawn from.)
      expect(answers(p, transform(), box(0, 2, 0)), `turned ${q} times, inside it`).toEqual(all(BEHIND));
      expect(answers(p, transform(), box(way.x * -6, 2, way.z * -6)), `turned ${q} times, before it`).toEqual(all(SHOWS));
    }
  });
});

describe('meshes a camera leaves out', () => {
  /** A wall 10 m ahead, a camera, and the picking of a match (meshSelection.ts); `drawn`: one picture's meshes. */
  function match(level: LevelFaces[] = [wall(10, [[-6, -3, 6, 3]])], bodies?: BodyCull) {
    const v = viewer();
    const walls = gathered(level);
    const hidden = new HiddenMeshes(walls);
    selectLiveCandidates(v.scene, true, bodies, () => walls, () => hidden);
    const drawn = () => {
      v.scene.render();
      const a = v.scene.getActiveMeshes();
      return a.data.slice(0, a.length).map((m) => m.name).sort();
    };
    const rest = () => (Array.from({ length: HOLD }, drawn), drawn());
    return { ...v, hidden, drawn, rest };
  }
  const still = (scene: Scene, name: string, x: number, z: number): Mesh => {
    const m = CreateBox(name, { size: 1 }, scene);
    m.position.set(x, 0, z);
    m.computeWorldMatrix(true);
    m.freezeWorldMatrix();
    return m;
  };
  const free = (scene: Scene, name: string, x: number, z: number): Mesh => {
    const m = CreateBox(name, { size: 1 }, scene);
    m.position.set(x, 0, z);
    return m;
  };

  it('are those behind the wall, still or not, by themselves or on something; not what is always drawn or shows through walls', () => {
    const { scene, rest } = match();
    still(scene, 'before', 0, 6);
    still(scene, 'behind', 0, 14);
    still(scene, 'beside', 40, 14);
    free(scene, 'free', 0, 14);
    free(scene, 'child', 0, 14).parent = new TransformNode('group', scene);
    still(scene, 'always', 1, 14).alwaysSelectAsActiveMesh = true;
    still(scene, 'over', 1, 14).renderingGroupId = 1;
    const mark = free(scene, 'mark', 1, 14);
    mark.material = new StandardMaterial('mark', scene);
    mark.material.depthFunction = 519;
    const batch = free(scene, 'untold', 0, 14);
    batch.thinInstanceSetBuffer('matrix', Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 16, false);
    expect(rest()).toEqual(['always', 'before', 'mark', 'over', 'untold']);
  });

  it('show in the very picture in which they step out, and stay a few pictures after', () => {
    const { scene, camera, drawn, rest } = match();
    const m = still(scene, 'crate', 0, 14);
    const walker = free(scene, 'walker', 0, 14);
    expect(rest()).toEqual([]);
    // The camera steps out past the wall's end: in the very first picture both are there.
    camera.position.x = 30;
    camera.setTarget(m.position);
    expect(drawn()).toEqual(['crate', 'walker']);
    camera.position.x = 0;
    camera.setTarget(m.position);
    expect(Array.from({ length: HOLD + 2 }, () => drawn().length)).toEqual([...Array.from({ length: HOLD - 1 }, () => 2), 0, 0, 0]);
    // Something that walks out from behind the wall, in the picture in which it does.
    walker.position.set(10, 0, 14);
    expect(drawn()).toEqual(['walker']);
    walker.position.set(0, 0, 14);
    expect(rest()).toEqual([]);
    // The crate carried before the wall.
    m.unfreezeWorldMatrix();
    m.position.z = 5;
    m.computeWorldMatrix(true);
    m.freezeWorldMatrix();
    expect(drawn()).toEqual(['crate']);
  });

  it('are drawn for a few pictures when they are switched on, wherever they are: a flash can only come early', () => {
    const { scene, drawn, rest } = match();
    const flash = free(scene, 'flash', 0, 14);
    expect(rest()).toEqual([]);
    for (let round = 0; round < 2; round++) {
      flash.setEnabled(false);
      expect([drawn(), drawn()]).toEqual([[], []]);
      flash.setEnabled(true);
      expect(Array.from({ length: HOLD + 1 }, () => drawn().length)).toEqual([...Array.from({ length: HOLD }, () => 1), 0]);
    }
  });

  it('batches go by where their copies stand: left out if all are hidden or beside the view, asked anew when copies change', () => {
    const { scene, drawn, rest } = match();
    const batch = CreateBox('batch', { size: 1 }, scene);
    const place = (...at: [number, number][]) => {
      const matrices = new Float32Array(16 * at.length);
      at.forEach(([x, z], i) => matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1], 16 * i));
      batch.thinInstanceSetBuffer('matrix', matrices, 16, false);
      batch.thinInstanceRefreshBoundingInfo();
      return matrices;
    };
    // One behind the wall, one far at the side: its bounds reach across the view.
    const told = place([0, 14], [60, 14]);
    batch.freezeWorldMatrix();
    expect(rest()).toEqual(['batch']);
    tellThinCopies(batch, told);
    expect(rest()).toEqual([]);
    tellThinCopies(batch, place([0, 14], [60, 14], [0, 5]));
    expect(drawn()).toEqual(['batch']);
  });

  it("what a fighter wears or holds goes with them: drawn while two walls hide them only together", () => {
    const cull = new BodyCull();
    // Two walls on two planes, one a little further back: together they hide what neither hides alone.
    const { scene, drawn } = match([wall(10, [[-6, -3, 0.2, 3]]), wall(10.5, [[-0.2, -3, 6, 3]])], cull);
    const root = new TransformNode('bot', scene);
    free(scene, 'gun', 0, 0).parent = root;
    free(scene, 'crate', 0, 14);
    const at = (x: number, z: number) => {
      cull.clear();
      root.position.set(x, 0, z);
      cull.place(root, x, 0, z, { top: 1.8, bottom: 0, reach: 0.9 });
      return drawn();
    };
    for (let i = 0; i < HOLD; i++) at(0, 14);
    expect(at(0, 14)).toEqual(['gun']);
  });

  it('are none before the walls are gathered', () => {
    const walls = new OneWall([wall(10, [[-6, -3, 6, 3]])]);
    const early = new HiddenMeshes(walls);
    const other = viewer();
    selectLiveCandidates(other.scene, true, undefined, () => walls, () => early);
    still(other.scene, 'behind', 0, 14);
    for (let i = 0; i < HOLD + 2; i++) other.scene.render();
    expect(other.scene.getActiveMeshes().length).toBe(1);
    while (!walls.ready) walls.gather(5);
    for (let i = 0; i < HOLD + 1; i++) other.scene.render();
    expect(other.scene.getActiveMeshes().length).toBe(0);
  });

  it('many boxes are asked as a few that hold them all', () => {
    const boxes = Float32Array.from(Array.from({ length: 40 }, (_, i) => box((i % 10) * 3, 0, Math.floor(i / 10) * 3)).flat());
    const joined = joinBoxes(boxes);
    expect(joined.length).toBeLessThan(boxes.length / 3);
    for (let i = 0; i < boxes.length; i += 6) {
      let held = false;
      for (let k = 0; k < joined.length; k += 6) held ||= [0, 1, 2].every((a) => joined[k + a]! <= boxes[i + a]! && joined[k + 3 + a]! >= boxes[i + 3 + a]!);
      expect(held).toBe(true);
    }
    expect(joinBoxes(boxes.subarray(0, 12))).toHaveLength(12);
  });
});

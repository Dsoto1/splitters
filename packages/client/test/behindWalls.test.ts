// What stands behind the level's walls isn't drawn (game/behindWalls.ts, game/hiddenMeshes.ts): nothing that shows may be left out.
import { describe, expect, it, vi } from 'vitest';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { NullEngine, type NullEngineOptions } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { buildMapGeometry, newMapDocument, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import { BehindWalls, BEHIND, BESIDE, flatPieces, SHIFT_ROUND, SHOWS, wallSquares, type LevelFaces } from '../src/game/behindWalls.ts';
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

const picture = (level: LevelFaces[]) => new BehindWalls(wallSquares(flatPieces(level)));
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
    // One point is 2 · tan(0.5) · 2 · 10 / 256 = 0.085 m wide on the wall: gaps of a quarter of that, wherever they lie.
    for (const gap of [0.17, 0.06, 0.03]) {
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
    expect(answers(picture([gable]), m, box(0, 1, 25))).toEqual(all(BEHIND));
    expect(answers(picture([gable]), m, box(15, 8, 25))).toEqual(all(SHOWS));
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
    const hidden = new HiddenMeshes(level);
    while (!hidden.ready) hidden.gather(5);
    selectLiveCandidates(v.scene, true, bodies, () => ({ meshes: hidden, width: 256 }));
    const drawn = () => {
      v.scene.render();
      const a = v.scene.getActiveMeshes();
      return a.data.slice(0, a.length).map((m) => m.name).sort();
    };
    return { ...v, hidden, drawn };
  }
  const still = (scene: Scene, name: string, x: number, z: number): Mesh => {
    const m = CreateBox(name, { size: 1 }, scene);
    m.position.set(x, 0, z);
    m.computeWorldMatrix(true);
    m.freezeWorldMatrix();
    return m;
  };

  it('are the still ones behind the wall; what can move, says it is always drawn, or hangs on something is drawn as before', () => {
    const { scene, drawn } = match();
    still(scene, 'before', 0, 6);
    still(scene, 'behind', 0, 14);
    still(scene, 'beside', 40, 14);
    const free = CreateBox('free', { size: 1 }, scene);
    free.position.z = 14;
    still(scene, 'always', 1, 14).alwaysSelectAsActiveMesh = true;
    const child = still(scene, 'child', 0, 14);
    child.parent = new TransformNode('group', scene);
    expect(drawn()).toEqual(['always', 'before', 'child', 'free']);
  });

  it('come back at once when they show, stay a few pictures after, and are asked where they stand now', () => {
    const { scene, camera, drawn } = match();
    const m = still(scene, 'crate', 0, 14);
    expect(drawn()).toEqual([]);
    // The camera steps out past the wall's end: in the very first picture it is there.
    camera.position.x = 30;
    camera.setTarget(m.position);
    expect(drawn()).toEqual(['crate']);
    camera.position.x = 0;
    camera.setTarget(m.position);
    const after = Array.from({ length: HOLD + 2 }, () => drawn().length);
    expect(after).toEqual([...Array.from({ length: HOLD - 1 }, () => 1), 0, 0, 0]);
    // Moved before the wall and frozen again; then set free.
    m.unfreezeWorldMatrix();
    m.position.z = 5;
    m.computeWorldMatrix(true);
    m.freezeWorldMatrix();
    expect(drawn()).toEqual(['crate']);
    m.unfreezeWorldMatrix();
    m.position.z = 14;
    expect(Array.from({ length: HOLD + 2 }, () => drawn().length)).toEqual(Array.from({ length: HOLD + 2 }, () => 1));
  });

  it('batches go by where their copies stand: left out if all are hidden or beside the view, asked anew when copies change', () => {
    const { scene, drawn } = match();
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
    expect(drawn()).toEqual(['batch']);
    tellThinCopies(batch, told);
    expect(Array.from({ length: HOLD + 1 }, () => drawn().length).at(-1)).toBe(0);
    tellThinCopies(batch, place([0, 14], [60, 14], [0, 5]));
    expect(drawn()).toEqual(['batch']);
  });

  it('are bodies too, by the room a body can take up; and nothing is left out before the walls are gathered', () => {
    const cull = new BodyCull();
    const { scene, drawn } = match(undefined, cull);
    const root = new TransformNode('bot', scene);
    const skin = CreateBox('skin', { size: 1 }, scene);
    skin.skeleton = new Skeleton('bones', 'bones', scene);
    skin.parent = root;
    skin.alwaysSelectAsActiveMesh = true;
    const at = (x: number, z: number) => {
      cull.clear();
      root.position.set(x, 0, z);
      cull.place(root, x, 0, z, { top: 1.8, bottom: 0, reach: 0.9 });
      return drawn();
    };
    expect(at(0, 14)).toEqual([]);
    expect(at(0, 8)).toEqual(['skin']);
    // An arm's length past the wall's end is enough (it ends at 9.6 m, seen from here at 16 m).
    expect(at(10.6, 16)).toEqual(['skin']);
    expect(Array.from({ length: HOLD }, () => at(0, 14).length)).toEqual([...Array.from({ length: HOLD - 1 }, () => 1), 0]);

    const early = new HiddenMeshes([wall(10, [[-6, -3, 6, 3]])]);
    const other = viewer();
    selectLiveCandidates(other.scene, true, undefined, () => ({ meshes: early, width: 256 }));
    still(other.scene, 'behind', 0, 14);
    other.scene.render();
    expect(other.scene.getActiveMeshes().length).toBe(1);
    while (!early.ready) early.gather(5);
    other.scene.render();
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

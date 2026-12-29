/**
 * SPLAT-SEARCH: what a mark costs. Laying one (a blast's scorch, a kill's blood) looked at every copy in the merged batches
 * near it and made five new matrices and vectors for each, near or not: on Market Town most of a blast's 9 to 18 ms, and of
 * the first one's 31, which ran it all cold.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Splats } from '../src/game/splatDecals.ts';
import { GRID_STEP, boxInto, copiesNear, gatherTriangles, triangleGrid, triangleGridSteps, Soup, type Box3 } from '../src/game/splatSurfaces.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;

/** A floor of slabs drawn as one batch: `side` × `side` of them, a metre each, round the middle; `only`: those alone. */
function slabs(side: number, only?: (x: number, z: number) => boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
  const slab = CreateBox('map_slab', { width: 0.98, height: 0.2, depth: 0.98 }, scene);
  slab.material = new StandardMaterial('slab', scene);
  const at: Matrix[] = [];
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) if (!only || only(i - side / 2, j - side / 2)) at.push(Matrix.Translation(i - side / 2, -0.1, j - side / 2));
  const buffer = new Float32Array(at.length * 16);
  at.forEach((m, i) => m.copyToArray(buffer, i * 16));
  slab.thinInstanceSetBuffer('matrix', buffer, 16, true);
  slab.thinInstanceRefreshBoundingInfo(false);
  slab.computeWorldMatrix(true);
  return { scene, splats: new Splats(scene, () => null) };
}
const UP = { x: 0, y: 1, z: 0 };

describe('what a mark looks at', () => {
  it('makes nothing for a copy that is not near: forty by forty slabs cost what the few under the mark do', () => {
    const { splats } = slabs(40);
    const made = [vi.spyOn(Matrix.prototype, 'multiply'), vi.spyOn(Matrix, 'Invert'), vi.spyOn(Vector3, 'TransformCoordinates')];
    expect(splats.land('scorch', { x: 3.2, y: 0, z: -5.1 }, UP, 2)).toBeGreaterThan(0);
    // (Babylon's own decal makes a few; 1,600 copies made three each.)
    expect(made.reduce((n, f) => n + f.mock.calls.length, 0)).toBeLessThan(100);
  });

  it('lays the same mark as when the slabs under it are all there are', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    const p = { x: 3.2, y: 0, z: -5.1 };
    const [all, few] = [slabs(40), slabs(40, (x, z) => Math.hypot(x - p.x, z - p.z) < 4)];
    const mark = (s: Splats) => s.surface(s.land('scorch', p, UP, 2))!.pieces.map((q) => ({ n: q.indices.length, at: Array.from(q.positions, (v) => +v.toFixed(3)) }));
    expect(mark(all.splats)).toEqual(mark(few.splats));
  });

  it('finds the copies whose ball meets the box, turned, scaled and moved ones too, and with a mesh of its own', () => {
    const rnd = seeded(5);
    const count = 400;
    const matrices = new Float32Array(count * 16);
    for (let i = 0; i < count; i++) Matrix.Compose(new Vector3(0.4 + rnd() * 2, 0.4 + rnd() * 2, 0.4 + rnd() * 2), Quaternion.FromEulerAngles(rnd() * 6, rnd() * 6, rnd() * 6), new Vector3(rnd() * 40 - 20, rnd() * 6 - 3, rnd() * 40 - 20)).copyToArray(matrices, i * 16);
    const c: [number, number, number] = [0.2, 0.5, -0.1];
    const box: Box3 = { min: [-3, -1, 2], max: [4, 1.5, 9] };
    for (const world of [Matrix.Identity(), Matrix.Compose(new Vector3(1.4, 0.8, 1.1), Quaternion.FromEulerAngles(0.3, 1.1, -0.2), new Vector3(2, 0.5, -3))]) {
      const want: number[] = [];
      for (let i = 0; i < count; i++) {
        const m = Matrix.FromArray(matrices, i * 16).multiply(world);
        const at = Vector3.TransformCoordinates(new Vector3(...c), m);
        const r = 0.9 * Math.max(...[0, 4, 8].map((k) => Math.hypot(m.m[k]!, m.m[k + 1]!, m.m[k + 2]!)));
        if (at.x + r >= box.min[0] && at.x - r <= box.max[0] && at.y + r >= box.min[1] && at.y - r <= box.max[1] && at.z + r >= box.min[2] && at.z - r <= box.max[2]) want.push(i);
      }
      expect(want.length).toBeGreaterThan(10);
      expect(want.length).toBeLessThan(count / 2);
      expect(copiesNear(matrices, count, world.isIdentity() ? null : world.m, c, 0.9, box, [])).toEqual(want);
    }
  });
});

describe('the triangles near a mark', () => {
  const rnd = seeded(11);
  /** Loose triangles of every slant in a box 6 m wide, their corners' normals to one side or the other. */
  const soup = (n: number) => {
    const positions: number[] = [];
    const normals: number[] = [];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [rnd() * 6 - 3, rnd() * 2 - 1, rnd() * 6 - 3];
      const c = [0, 1, 2].map(() => new Vector3(x + rnd() * 0.6, y + rnd() * 0.6, z + rnd() * 0.6));
      const f = Vector3.Cross(c[1]!.subtract(c[0]!), c[2]!.subtract(c[0]!)).normalize().scale(rnd() < 0.5 ? 1 : -1);
      for (const v of c) {
        positions.push(v.x, v.y, v.z);
        normals.push(f.x, f.y, f.z);
      }
    }
    return { positions, normals, indices: positions.slice(0, n * 3).map((_, i) => i) };
  };
  const all: Box3 = { min: [-99, -99, -99], max: [99, 99, 99] };

  it('are those that face its way, whatever their placement: turned, stretched, mirrored', () => {
    const mesh = soup(400);
    const n = new Vector3(0.2, 0.95, -0.1).normalize();
    for (const [scale, turn] of [[new Vector3(1, 1, 1), 0], [new Vector3(2, 0.5, 1.3), 0.7], [new Vector3(-1, 1, 1.4), -1.2]] as const) {
      const world = Matrix.Compose(scale, Quaternion.FromEulerAngles(turn, turn * 2, 0.1), new Vector3(3, 1, -2));
      const want: number[] = [];
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const at = (k: number) => Vector3.TransformCoordinates(Vector3.FromArray(mesh.positions, (t + k) * 3), world);
        const f = Vector3.Cross(at(1).subtract(at(0)), at(2).subtract(at(0))).normalize();
        if (Vector3.Dot(f, Vector3.TransformNormal(Vector3.FromArray(mesh.normals, t * 3), world)) < 0) f.scaleInPlace(-1);
        if (Vector3.Dot(f, n) >= 0.3) want.push(t);
      }
      const got = new Soup();
      expect(gatherTriangles(got, { ...mesh, world: world.m }, boxInto(all, Matrix.Invert(world).m), 4000, { n: [n.x, n.y, n.z], min: 0.3 })).toBe(want.length);
      const first = want.map((t) => Vector3.TransformCoordinates(Vector3.FromArray(mesh.positions, t * 3), world).x.toFixed(4));
      expect(got.positions.filter((_, i) => i % 9 === 0).map((x) => x.toFixed(4))).toEqual(first);
    }
  });

  it('that lie across it are passed over before their corners are placed (a floor mark beside walls and furniture)', () => {
    // A wall of a thousand triangles through the mark's box.
    const positions: number[] = [];
    for (let i = 0; i < 1000; i++) positions.push(1, 0, i * 0.01, 1, 2, i * 0.01, 1, 0, i * 0.01 + 0.5);
    let read = 0;
    const normals = new Proxy(positions.map((_, i) => (i % 3 === 0 ? -1 : 0)), { get: (o, k) => (read++, o[k as unknown as number]) });
    const got = new Soup();
    expect(gatherTriangles(got, { positions, normals, indices: positions.slice(0, 3000).map((_, i) => i), world: Matrix.Translation(4, 0, 0).m }, all, 4000, { n: [0, 1, 0], min: 0.3 })).toBe(0);
    expect(read).toBe(0);
  });
});

describe('while a match loads', () => {
  it('the big meshes that came while it loaded get their grid ahead of the first mark on them, a little at a time', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { scene, splats } = slabs(4);
      splats.warm();
      const late = CreateGround('map_late', { width: 20, height: 20, subdivisions: 80 }, scene);
      late.material = new StandardMaterial('late', scene);
      late.computeWorldMatrix(true);
      splats.rehearse({ x: 0, y: 0, z: 0 });
      vi.advanceTimersByTime(60_000);
      const grids = (splats as unknown as { grids: WeakMap<object, unknown> }).grids;
      const made = vi.spyOn(grids, 'set');
      splats.land('scorch', { x: 5, y: 0, z: 5 }, UP, 2);
      expect(splats.stats.triangles).toBeGreaterThan(0);
      expect(made.mock.calls.filter(([, g]) => g !== null)).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a grid made in steps is the one made at once, and no step is long', () => {
    const g = CreateGround('g', { width: 200, height: 200, subdivisions: 90 }, slabs(1).scene);
    const [positions, indices] = [g.getVerticesData('position')!, g.getIndices()!];
    let steps = 0;
    const by = triangleGridSteps(positions, indices);
    for (let s = by.next(); ; s = by.next()) {
      if (s.done) {
        expect(s.value).toEqual(triangleGrid(positions, indices));
        break;
      }
      steps++;
    }
    expect(steps).toBeGreaterThanOrEqual((2 * indices.length) / 3 / GRID_STEP);
  });

  it('one mark is laid and taken away again, so that the first in a fight finds its search ready', () => {
    const { scene, splats } = slabs(12);
    const before = scene.meshes.length;
    splats.rehearse({ x: 0, y: 0, z: 0 });
    expect(splats.stats.gatherMs).toBeGreaterThan(0);
    expect(splats.drawn).toBe(0);
    expect(scene.meshes.length).toBe(before);
    expect(splats.stats.built).toBe(0);
    // Its material is what the next one like it wears.
    const mats = scene.materials.length;
    vi.spyOn(Math, 'random').mockReturnValue(0);
    splats.rehearse({ x: 0, y: 0, z: 0 });
    splats.rehearse({ x: 1, y: 0, z: 0 });
    expect(scene.materials.length).toBeLessThanOrEqual(mats + 1);
  });
});

describe('where a mark looks for triangles', () => {
  it('takes the whole of what lies under it, from as many meshes as there are (it stopped at half its limit)', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
    // Four fields of 800 triangles round the mark's middle.
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const f = CreateGround(`map_field${x}${z}`, { width: 2, height: 2, subdivisions: 20 }, scene);
      f.material = new StandardMaterial('field', scene);
      f.position.set(x, 0, z);
      f.computeWorldMatrix(true);
    }
    const splats = new Splats(scene, () => null);
    splats.land('scorch', { x: 0, y: 0, z: 0 }, UP, 3.8);
    expect(splats.stats.triangles).toBe(3200);
  });

  /** Boxes of every size and tilt piled in a room 10 m wide: under the mark, beside it, over it and below. */
  function pile() {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
    const rnd = seeded(23);
    const mat = new StandardMaterial('crate', scene);
    for (let i = 0; i < 300; i++) {
      const b = CreateBox(`map_crate${i}`, { size: 0.3 + rnd() * 1.4 }, scene);
      b.material = mat;
      b.position.set(rnd() * 10 - 5, rnd() * 10 - 5, rnd() * 10 - 5);
      b.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      b.computeWorldMatrix(true);
    }
    return new Splats(scene, () => null);
  }

  it('is one mesh whatever it lies on: the corners of all its parts, at the strongest depth offset among them', () => {
    const engine = new NullEngine();
    const stencil = vi.spyOn(engine, 'isStencilEnable', 'get').mockReturnValue(true);
    engines.push(engine);
    const scene = new Scene(engine);
    scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
    // Ground, a road over half of it, its line, and a step the mark doesn't reach with an offset stronger still.
    for (const [name, x, y, w, factor, units] of [['ground', 0, 0, 20, 1, 2], ['road', 2, 0.03, 4, 0, -2], ['line', 2, 0.032, 0.4, -0.5, -10], ['step', 1.9, 0, 0.1, -3, -30]] as const) {
      const g = CreateGround(`map_${name}`, { width: w, height: name === 'step' ? 0.1 : 20 }, scene);
      const m = new StandardMaterial(name, scene);
      m.zOffset = factor;
      m.zOffsetUnits = units;
      g.material = m;
      g.position.set(x, y, name === 'step' ? 1.9 : 0);
      g.computeWorldMatrix(true);
    }
    const splats = new Splats(scene, () => null);
    // (A mark spreads in by the clock: both at the same moment.)
    vi.spyOn(performance, 'now').mockReturnValue(5000);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const lay = (one: boolean) => {
      splats.oneMesh = one;
      splats.land('scorch', { x: 0.6, y: 0, z: 0 }, UP, 3);
      const got = scene.meshes.filter((m) => m.metadata?.splat).map((m) => {
        const mat = m.material as StandardMaterial;
        const w = m.getWorldMatrix();
        const p = m.getVerticesData('position')!;
        return { stencil: mat.stencil.enabled ? mat.stencil.funcRef : 0, func: mat.stencil.func, bias: [mat.zOffset, mat.zOffsetUnits], corners: Array.from({ length: p.length / 3 }, (_, i) => Vector3.TransformCoordinates(Vector3.FromArray(p, i * 3), w).asArray().map((v) => v.toFixed(4)).join()), uv: Array.from(m.getVerticesData('uv')!, (v) => v.toFixed(4)) };
      });
      splats.clear();
      return got;
    };
    const [one, parts] = [lay(true), lay(false)];
    expect(parts).toHaveLength(3);
    expect(one).toHaveLength(1);
    // (Its parts one after the other; which comes first is the search's business.)
    const corners = (l: typeof parts) => l.flatMap((x) => x.corners.map((c, i) => `${c} ${x.uv[i * 2]},${x.uv[i * 2 + 1]}`)).sort();
    expect(corners(one)).toEqual(corners(parts));
    // (The line's; the step's isn't counted, as nothing of the mark is on it.)
    expect(one[0]!.bias).toEqual([Math.min(...parts.map((x) => x.bias[0]!)), Math.min(...parts.map((x) => x.bias[1]!))]);
    expect(one[0]!.bias).toEqual([-2.5, -18]);
    // Drawn once a pixel: a number of its own in the stencil, the uppermost surface (the line) first. Parts need none.
    expect(one[0]!.stencil).toBeGreaterThan(0);
    expect(one[0]!.func).toBe(517);
    expect(one[0]!.corners[0]!.split(',')[1]).toBe('0.0320');
    expect(parts.map((x) => x.stencil)).toEqual([0, 0, 0]);
    expect(lay(true)[0]!.stencil).not.toBe(one[0]!.stencil);
    // No stencil to draw it by (WebGPU): in parts, as before.
    stencil.mockReturnValue(false);
    expect(lay(true)).toHaveLength(3);
  });

  it("cut out here or by Babylon's own decal: the same mesh, bounds and all, and no array made for a triangle", () => {
    const splats = pile();
    const scene = (splats as unknown as { scene: Scene }).scene;
    // (A mark spreads in by the clock: both at the same moment.)
    vi.spyOn(performance, 'now').mockReturnValue(5000);
    const rnd = seeded(41);
    let laid = 0;
    for (let i = 0; i < 40; i++) {
      const n = new Vector3(rnd() * 2 - 1, i % 3 ? rnd() + 0.2 : 0, rnd() * 2 - 1).normalize();
      const p = { x: rnd() * 6 - 3, y: rnd() * 6 - 3, z: rnd() * 6 - 3 };
      const size = 0.3 + rnd() * 4;
      vi.spyOn(Math, 'random').mockReturnValue(rnd());
      const mark = (own: boolean) => {
        splats.ownCut = own;
        splats.land('blood', p, n, size);
        const got = scene.meshes.filter((m) => m.metadata?.splat).map((m) => {
          const b = m.getBoundingInfo();
          return {
            name: m.name, frozen: m.isWorldMatrixFrozen, at: Array.from(m.getWorldMatrix().m), indices: Array.from(m.getIndices()!),
            // (As the graphics card gets them; Babylon's own keeps the page's copy in doubles.)
            data: ['position', 'normal', 'uv'].map((k) => Array.from(Float32Array.from(m.getVerticesData(k)!))), updatable: ['position', 'normal', 'uv'].map((k) => (m as Mesh).isVertexBufferUpdatable(k)),
            box: [b.boundingBox.minimumWorld.asArray(), b.boundingBox.maximumWorld.asArray(), b.boundingSphere.centerWorld.asArray(), [b.boundingSphere.radiusWorld]].map((x) => x.map((v) => +v.toFixed(5))),
          };
        });
        splats.clear();
        return got;
      };
      const [a, b] = [mark(true), mark(false)];
      expect(a).toEqual(b);
      laid += a.length;
    }
    expect(laid).toBeGreaterThan(25);
  });

  it('is only where it is cut from: the very same mark, whichever way it faces and is turned, from far fewer', () => {
    const splats = pile();
    const rnd = seeded(31);
    let laid = 0;
    let [close, wide] = [0, 0];
    for (let i = 0; i < 60; i++) {
      // Floors, slopes and walls (a wall's mark is a drip).
      const n = new Vector3(rnd() * 2 - 1, i % 3 ? rnd() + 0.2 : 0, rnd() * 2 - 1).normalize();
      const p = { x: rnd() * 6 - 3, y: rnd() * 6 - 3, z: rnd() * 6 - 3 };
      const size = 0.3 + rnd() * 4;
      vi.spyOn(Math, 'random').mockReturnValue(i % 5 === 0 ? 0.999 : rnd());
      const mark = (fitted: boolean) => {
        splats.fitted = fitted;
        const was = splats.stats.triangles;
        const id = splats.land('scorch', p, n, size);
        const at = splats.surface(id)?.pieces.map((q) => Array.from(q.positions)) ?? null;
        splats.clear();
        return { at, took: splats.stats.triangles - was };
      };
      const [a, b] = [mark(true), mark(false)];
      expect(a.at).toEqual(b.at);
      if (a.at) laid++;
      close += a.took;
      wide += b.took;
    }
    expect(laid).toBeGreaterThan(40);
    expect(close).toBeLessThan(wide / 2);
  });
});

describe('a burning mark', () => {
  it('sends its texture coordinates while it spreads in, then rests, though its glow changes every picture', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.spyOn(Math, 'random').mockReturnValue(0.4);
    const run = (rests: boolean) => {
      const { scene, splats } = slabs(10);
      splats.rests = rests;
      const id = splats.land('oil', { x: 0, y: 0, z: 0 }, UP, 3, { pinned: true });
      const mesh = scene.meshes.find((m) => m.metadata?.splat) as Mesh;
      const sent = vi.spyOn(mesh.getVertexBuffer('uv')!, 'update');
      const by: number[] = [];
      for (let i = 0; i < 60; i++) {
        now += 16;
        splats.burn(id, { mask: null, glow: Math.sin(i), char: i / 60 });
        const was = sent.mock.calls.length;
        splats.update();
        by.push(sent.mock.calls.length - was);
      }
      const uv = Array.from(mesh.getVerticesData('uv')!);
      // Out: it goes on as a scorch, the same shape.
      splats.toScorch(id);
      splats.update();
      return { by, uv, after: Array.from(mesh.getVerticesData('uv')!) };
    };
    const [now1, before] = [run(true), run(false)];
    const spreading = Math.ceil((0.25 * 1000) / 16);
    expect(now1.by.slice(0, spreading - 1).every((n) => n === 1)).toBe(true);
    expect(now1.by.slice(spreading + 1).reduce((a, b) => a + b, 0)).toBe(0);
    expect(before.by.reduce((a, b) => a + b, 0)).toBe(60);
    expect(now1.uv).toEqual(before.uv);
    expect(now1.after).toEqual(before.after);
  });
});

describe("a mark's number in the stencil", () => {
  it('is never that of another mark still lying, however many come after it', () => {
    const engine = new NullEngine();
    engines.push(engine);
    vi.spyOn(engine, 'isStencilEnable', 'get').mockReturnValue(true);
    const scene = new Scene(engine);
    scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
    for (const [name, y, units] of [['ground', 0, 0], ['road', 0.03, -2]] as const) {
      const g = CreateGround(`map_${name}`, { width: 20, height: 20 }, scene);
      const m = new StandardMaterial(name, scene);
      m.zOffsetUnits = units;
      g.material = m;
      g.position.y = y;
      g.computeWorldMatrix(true);
    }
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const splats = new Splats(scene, () => null);
    // One that stays (a hazard's, burning: its glow has a number of its own), and a long match's worth after it.
    const mask = new RawTexture(new Uint8Array(4), 1, 1, 5, scene);
    const stays = splats.land('oil', { x: 0, y: 0, z: 0 }, UP, 3, { pinned: true });
    splats.burn(stays, { mask, glow: 1, char: 0 });
    splats.update();
    const lying = () => scene.meshes.filter((m) => m.metadata?.splat).map((m) => (m.material as StandardMaterial).stencil).map((x) => (x.enabled ? x.funcRef : 0));
    const own = lying();
    expect(own).toHaveLength(2);
    const seen = new Set<number>();
    for (let i = 0; i < 700; i++) {
      now += 150;
      splats.land(i % 2 ? 'scorch' : 'blood', { x: (i % 9) - 4, y: 0, z: (i % 7) - 3 }, UP, 2, { wall: false });
      splats.update();
      const n = lying();
      expect(n.every((x) => x > 0 && x <= 255)).toBe(true);
      expect(new Set(n).size).toBe(n.length);
      for (const x of n) seen.add(x);
    }
    // Round and round, past the two that stay.
    expect(seen.size).toBe(255);
    expect(lying()).toEqual(expect.arrayContaining(own));
    splats.clear();
    expect((splats as unknown as { numbers: Set<number> }).numbers.size).toBe(0);
  });
});

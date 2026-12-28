/**
 * The sun's shafts and the water's depth map ask each copy a batch draws, not the batch's bounds
 * (docs/perf/2026-12-26-coi01-draws). They may leave out only what can't show: checked against plain, slow answers.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { DepthRenderer } from '@babylonjs/core/Rendering/depthRenderer';
import '@babylonjs/core/Meshes/meshLODLevel';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { MapDocument, TerrainData, WaterEntity } from '@tiletrigger/shared';
import { copiesChanged, copiesOf, tellThinCopies, tellTriangles } from '../src/game/sideCopies.ts';
import { wetGround } from '../src/game/wetGround.ts';
import { SunCopies, coversSun } from '../src/game/skyEffects.ts';
import { WaterVisuals } from '../src/game/waterVisuals.ts';
import { PropBatches } from '../src/game/propBatches.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}
/** The same numbers each run. */
function dice(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** A batch of 2 m boxes, told of. */
function batch(s: Scene, name: string, places: readonly (readonly [number, number, number])[]): Mesh {
  const m = CreateBox(name, { size: 2 }, s);
  const buffer = new Float32Array(places.length * 16);
  places.forEach(([x, y, z], i) => Matrix.Translation(x, y, z).copyToArray(buffer, 16 * i));
  m.thinInstanceSetBuffer('matrix', buffer, 16, false);
  m.thinInstanceRefreshBoundingInfo(false);
  tellThinCopies(m, buffer);
  return m;
}

describe("a batch before the sun: one of its copies must be", () => {
  const toSun = new Vector3(0, 1, 1).normalize();

  it('is left out when its bounds reach the sun\'s line and none of its copies does', () => {
    const s = scene();
    const eye = new Vector3(0, 2, 0);
    // Two far apart, the line passing between them; then a third on the line.
    const apart = batch(s, 'apart', [[-40, 20, 20], [40, 20, 20]]);
    const on = batch(s, 'on', [[-40, 20, 20], [40, 20, 20], [0, 22, 20]]);
    expect(coversSun(apart, eye, toSun)).toBe(true);
    const sun = new SunCopies();
    sun.from(eye, toSun);
    expect(sun.covers(apart)).toBe(false);
    expect(sun.covers(on)).toBe(true);
    // One thing nobody told of (a door swinging, a copy halfway through its fade): its bounds alone decide.
    expect(sun.covers(CreateBox('door', { size: 2 }, s))).toBe(true);
  });

  it('is asked again only when it, the eye or the sun changed, and at once when a copy joins or leaves', () => {
    const s = scene();
    const eye = new Vector3(0, 2, 0);
    const m = batch(s, 'm', [[-40, 20, 20], [0, 22, 20]]);
    const sun = new SunCopies();
    for (let i = 0; i < 50; i++) {
      sun.from(new Vector3(0.01 * i, 2, 0), toSun);
      expect(sun.covers(m)).toBe(true);
    }
    expect(sun.asked).toBe(1);
    // The one before the sun breaks: it is out of the buffer.
    m.thinInstanceCount = 1;
    copiesChanged(m);
    expect(sun.covers(m)).toBe(false);
    m.thinInstanceCount = 2;
    copiesChanged(m);
    expect(sun.covers(m)).toBe(true);
    expect(sun.asked).toBe(3);
    // Off, as a batch without a copy at its level is.
    m.setEnabled(false);
    copiesChanged(m);
    expect(sun.covers(m)).toBe(false);
  });

  it('never leaves out a copy that covers it, however the eye and the sun drift between two askings (a thousand random places)', () => {
    const s = scene();
    const r = dice(7);
    const one = CreateBox('one', { size: 2 }, s);
    const sun = new SunCopies();
    let covering = 0;
    let left = 0;
    for (let n = 0; n < 1000; n++) {
      const dir = new Vector3(r() - 0.5, 0.2 + r(), r() - 0.5).normalize();
      const eye = new Vector3(r() * 60 - 30, 1 + r() * 4, r() * 60 - 30);
      // A copy near the line, far or close, and two others anywhere.
      const t = r() * 160;
      const near = eye.add(dir.scale(t)).add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).scale(4 + t * 0.2));
      const m = batch(s, 'm', [[near.x, near.y, near.z], [r() * 200 - 100, 5, r() * 200 - 100], [r() * 200 - 100, 5, r() * 200 - 100]]);
      sun.from(eye, dir);
      const said = sun.covers(m);
      // Drifted within what an answer holds for: the slow answer there, copy by copy.
      const later = eye.add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().scale(0.95));
      const turned = dir.add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().scale(0.0035)).normalize();
      let truth = false;
      const c = copiesOf(m)!.now;
      for (let i = 0; i < c.length; i += 6) {
        one.position.set((c[i]! + c[i + 3]!) / 2, (c[i + 1]! + c[i + 4]!) / 2, (c[i + 2]! + c[i + 5]!) / 2);
        one.computeWorldMatrix(true);
        truth ||= coversSun(one, later, turned);
      }
      sun.from(later, turned);
      if (truth) covering++;
      else if (!said) left++;
      if (truth) expect(said, `place ${n}`).toBe(true);
      m.dispose();
    }
    expect(covering).toBeGreaterThan(100);
    expect(left).toBeGreaterThan(300);
  });
});

describe('where water is wet', () => {
  /** A sheet of 2 m cells over (0, 0) to (w, w). */
  const sheet = (w: number) => {
    const n = w / 2;
    const p: number[] = [];
    const t: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i * 2, 0, j * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t.push(j * (n + 1) + i, (j + 1) * (n + 1) + i, j * (n + 1) + i + 1, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1);
    return { p, t };
  };

  it('never calls a box dry that has water in it or within a step (random shores, slow answers)', () => {
    const r = dice(11);
    let dry = 0;
    for (const w of [60, 400]) {
      const { p, t } = sheet(w);
      for (let shore = 0; shore < 4; shore++) {
        const a = r() * 0.1 + 0.02;
        const b = r() * 6;
        const land = (x: number, z: number) => Math.sin(x * a + b) + Math.cos(z * a * 0.7) > -0.6;
        const g = wetGround(p, t, 2, land);
        for (let n = 0; n < 300; n++) {
          const x = r() * (w + 40) - 20;
          const z = r() * (w + 40) - 20;
          const half = r() * 3;
          let wet = false;
          for (let i = 0; i <= 20 && !wet; i++) for (let k = 0; k <= 20 && !wet; k++) {
            const px = x - half - 2 + ((half * 2 + 4) * i) / 20;
            const pz = z - half - 2 + ((half * 2 + 4) * k) / 20;
            wet = px >= 0 && pz >= 0 && px <= w && pz <= w && !land(px, pz);
          }
          const said = g.touches(x - half, z - half, x + half, z + half);
          if (wet) expect(said, `${w} m, ${x}, ${z}`).toBe(true);
          else if (!said) dry++;
        }
      }
    }
    expect(dry).toBeGreaterThan(500);
  });

  it('counts a floor under land, and where the ground is cut away: water may show there', () => {
    const { p, t } = sheet(60);
    const shut = wetGround(p, t, 2, () => true);
    const open = wetGround(p, t, 2, () => true, [[20, 20, 26, 26]]);
    expect(shut.touches(21, 21, 22, 22)).toBe(false);
    expect(open.touches(21, 21, 22, 22)).toBe(true);
    expect(open.touches(50, 50, 52, 52)).toBe(false);
  });
});

describe("the water's depth map", () => {
  /** A sea at y = 0 under a whole 120 m map, open west of x = -20; dry ground 1 m over it elsewhere. */
  function shore() {
    const s = scene();
    const cam = new FreeCamera('camera', new Vector3(0, 6, -160), s);
    cam.setTarget(new Vector3(0, 0, 0));
    s.activeCamera = cam;
    const cols = 61;
    const terrain: TerrainData = { origin: [-60, -60], spacing: 2, cols, rows: cols, baseY: 0, heights: Array.from({ length: cols * cols }, (_, i) => (-60 + (i % cols) * 2 < -20 ? -300 : 100)), materials: new Array((cols - 1) ** 2).fill(0), boundary: false, foliage: [] };
    const water = new WaterVisuals(s, 'high');
    water.map = { terrain } as unknown as MapDocument;
    water.levelBoxes = [];
    water.surface('sea', { id: 'sea', kind: 'water', position: [0, -5, 0], size: [120, 5, 120], liquid: 'water' } as unknown as WaterEntity, '#2e5a66');
    const surface = s.getMeshByName('sea_surface')!;
    // (Placed by its caller: scenarioVisuals.ts.)
    surface.position.y = -5;
    const things = {
      wading: batch(s, 'wading', [[40, 1, 0], [-40, 0, 10]]),
      dry: batch(s, 'dry', [[40, 1, 0], [10, 1, 10]]),
      edge: batch(s, 'edge', [[40, 1, 0], [-18, 1, 10]]),
      fence: CreateBox('fence', { width: 20, height: 1, depth: 0.2 }, s),
      pier: CreateBox('pier', { width: 4, height: 1, depth: 4 }, s),
    };
    things.fence.position.set(30, 1, 5);
    things.pier.position.set(-30, 0, 5);
    // (The water has lain still for a while, as behind the loading screen.)
    for (let i = 0; i < 40; i++) s.render();
    const depth = Object.values((s as unknown as { _depthRenderer: Record<string, DepthRenderer> })._depthRenderer)[0]!;
    const drawn = () => {
      s.render();
      const all = s.meshes as AbstractMesh[];
      return (depth.getDepthMap().getCustomRenderList!(0, all, all.length) ?? all).filter((m) => m !== surface).map((m) => m.name).sort();
    };
    return { s, cam, water, surface, things, drawn };
  }

  it('draws what stands in the water or a step from it, not what stands on dry land over the same sheet', () => {
    const h = shore();
    expect(h.drawn()).toEqual(['edge', 'pier', 'wading']);
  });

  it('follows a copy that joins, breaks or comes back, and a thing that moves', () => {
    const h = shore();
    const m = h.things.wading;
    m.thinInstanceCount = 1;
    copiesChanged(m);
    expect(h.drawn()).toEqual(['edge', 'pier']);
    m.thinInstanceCount = 2;
    copiesChanged(m);
    expect(h.drawn()).toEqual(['edge', 'pier', 'wading']);
    h.things.fence.position.x = -40;
    expect(h.drawn()).toEqual(['edge', 'fence', 'pier', 'wading']);
  });

  it("from under the water, in any view, and while the warm-up runs: all of the water's box, as before", () => {
    const h = shore();
    const all = ['dry', 'edge', 'fence', 'pier', 'wading'];
    h.cam.position.y = -1;
    expect(h.drawn()).toEqual(all);
    h.cam.position.y = 6;
    expect(h.drawn()).toEqual(['edge', 'pier', 'wading']);
    const end = h.water.warmDraw();
    expect(h.drawn()).toEqual(all);
    end();
    expect(h.drawn()).toEqual(['edge', 'pier', 'wading']);
    const two = new FreeCamera('camera2', new Vector3(0, -1, -160), h.s);
    two.setTarget(new Vector3(0, 0, 0));
    h.s.activeCameras = [h.cam, two];
    expect(h.drawn()).toEqual(all);
  });

  it('a surface that rises is gone by its box until it has lain still, and then by where it is wet now', () => {
    const h = shore();
    h.surface.position.y += 2;
    expect(h.drawn()).toContain('fence');
    for (let i = 0; i < 40; i++) h.s.render();
    // (Two metres higher it stands over the land.)
    expect(h.drawn()).toEqual(['dry', 'edge', 'fence', 'pier', 'wading']);
    h.surface.position.y -= 2;
    expect(h.drawn()).toContain('fence');
    for (let i = 0; i < 40; i++) h.drawn();
    expect(h.drawn()).toEqual(['edge', 'pier', 'wading']);
  });
});

describe('one piece that lies here and there', () => {
  /** Lamps merged into one mesh, as the map's fixed fittings are. */
  function fittings(s: Scene, places: readonly (readonly [number, number, number])[]): Mesh {
    const all = places.map(([x, y, z], i) => {
      const m = CreateBox(`lamp${i}`, { width: 1, height: 0.4, depth: 2 }, s);
      m.position.set(x, y, z);
      m.rotation.y = i;
      return m;
    });
    const one = Mesh.MergeMeshes(all, true, true)!;
    one.name = 'fittings';
    one.freezeWorldMatrix();
    return one;
  }

  it('is asked square by square: each of its points lies in a box, and no box is wider than what stands there', () => {
    const s = scene();
    const roll = dice(11);
    const m = fittings(s, Array.from({ length: 60 }, () => [roll() * 200 - 100, roll() * 12, roll() * 200 - 100] as const));
    tellTriangles(m);
    const b = copiesOf(m)!.now;
    expect(b.length / 6).toBeGreaterThan(30);
    const p = m.getVerticesData('position')!;
    for (let i = 0; i < p.length; i += 3) {
      let held = false;
      for (let k = 0; k < b.length && !held; k += 6) held = [0, 1, 2].every((a) => p[i + a]! >= b[k + a]! && p[i + a]! <= b[k + 3 + a]!);
      expect(held).toBe(true);
    }
    for (let k = 0; k < b.length; k += 6) for (const a of [0, 2]) expect(b[k + 3 + a]! - b[k + a]!).toBeLessThan(16 + 2 * 2.3);
  });

  it('a mesh moved or turned as a whole is asked where it stands', () => {
    const s = scene();
    const m = CreateBox('land', { size: 4 }, s);
    m.position.set(100, 3, -50);
    tellTriangles(m, 1000);
    const b = Array.from(copiesOf(m)!.now, (v) => Math.round(v));
    expect(b).toEqual([98, 1, -52, 102, 5, -48]);
  });
});

describe('props tell of the copies they draw', () => {
  it('merged in a square and in a batch: at their level of detail, less the broken and those halfway through a fade', async () => {
    for (const merge of [true, false]) {
      const s = scene();
      const mat = new StandardMaterial('m', s);
      const full = CreateBox('full', { size: 1 }, s);
      const low = CreateBox('low', { size: 1 }, s);
      full.material = low.material = mat;
      full.addLODLevel(30, low);
      const batches = new PropBatches(s, async () => [full], 15, false, merge, false, false);
      const roots = [2, 6, 60].map((x) => {
        const n = new TransformNode(`p${x}`, s);
        n.position.set(x, 0, 4);
        n.rotationQuaternion = Quaternion.Identity();
        return n;
      });
      await Promise.all(roots.map((n) => batches.add('crate', n, false, null, false, true)));
      batches.update(new Vector3(0, 0, 0));
      const middles = () => s.meshes.filter((m) => m.isEnabled() && copiesOf(m)).flatMap((m) => {
        const c = copiesOf(m)!.now;
        return Array.from({ length: c.length / 6 }, (_, i) => Math.round(((c[6 * i]! + c[6 * i + 3]!) / 2) * 100) / 100);
      }).sort((a, b) => a - b);
      expect(middles(), `merged ${merge}`).toEqual([2, 6, 60]);
      roots[1]!.setEnabled(false);
      batches.shown(roots[1]!);
      batches.update(new Vector3(0, 0, 0));
      expect(middles(), `merged ${merge}, one broken`).toEqual([2, 60]);
      roots[1]!.setEnabled(true);
      batches.shown(roots[1]!);
      batches.update(new Vector3(40, 0, 0));
      expect(middles(), `merged ${merge}, back and seen from elsewhere`).toEqual([2, 6, 60]);
      batches.restored();
      expect(middles(), `merged ${merge}, the graphics context came back`).toEqual([2, 6, 60]);
    }
  });
});

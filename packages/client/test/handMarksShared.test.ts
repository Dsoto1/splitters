import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import type { CharacterLibrary } from '../src/content/characters.ts';
import { handMarks, handMarksAhead, handMarksWork, markAt, measureHandMarks, setPalmRule, skinHandFrame } from '../src/game/handProbe.ts';
import { drawnInto, handMesh } from '../src/game/skinGuard.ts';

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

/**
 * HAND-MARKS (R03/R04; docs/perf/2026-12-22-jasper-chrome): the first pistol a body held measured its hand on its whole
 * skin, in the fight, and every newly built body of the same character did it again (5 to 16 times a usual frame's
 * character time on St. Jasper's). Measured once a character model and hand; each body then reads the marks on its own
 * joints, in the same places to the last digit.
 */
describe("a hand's marks", () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  beforeAll(async () => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(function (this: BaseTexture) {
      return /skin_/.test(this.name) ? { width: 1024, height: 1024 } : /hair_/.test(this.name) ? { width: 512, height: 512 } : { width: 256, height: 256 };
    });
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(function (this: BaseTexture) {
      const { width, height } = this.getSize();
      return Promise.resolve(new Uint8Array(width * height * 4));
    });
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    lib = new CharacterLibrary(scene, { atlas: true });
  }, 120000);
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  type Body = { meshes: AbstractMesh[]; joints: Map<string, TransformNode>; dispose(): void };
  const body = (look: string, n: number) => lib.create({ look }, `marks_${look}_${n}`) as unknown as Promise<Body>;
  /** The hand's joints turned a little, each its own way: a pose the marks must follow. */
  const pose = (b: Body, by: number) => {
    let i = 0;
    for (const [name, j] of b.joints) if (/_r$/.test(name) && /hand|index|middle|ring|pinky|thumb|arm/.test(name)) ((j.rotationQuaternion = Quaternion.RotationYawPitchRoll(by * 0.1 * ((i++ % 3) - 1), by * 0.07, by * 0.13)), j.markAsDirty());
  };

  // A Meshy body, one whose index finger has skin of its own (Dale), a low-poly one.
  for (const look of ['core.patton', 'core.dale', 'core.femalepirate'])
    it(`${look}: measured once for all its bodies, each reading its own hand, to the last digit`, async () => {
      const [a, b] = [await body(look, 1), await body(look, 2)];
      const jointOf = (x: Body) => (n: string) => x.joints.get(n);
      const m0 = handMarksWork.measured;
      const first = handMarks(a.meshes, jointOf(a), 'r');
      const second = handMarks(b.meshes, jointOf(b), 'r');
      expect(handMarksWork.measured - m0).toBe(1);
      expect(first).not.toBeNull();
      // Its own joints and its own room to work in: one body's reading never lands in the other's.
      const own = new Set(b.joints.values());
      expect(second!.set.joints.every((j) => own.has(j))).toBe(true);
      expect(second!.set.drawn).not.toBe(first!.set.drawn);
      pose(a, 1);
      pose(b, -2);
      const kept = Array.from(drawnInto(second!.set));
      drawnInto(first!.set);
      expect(Array.from(second!.set.drawn)).toEqual(kept);
      // As if this body had been measured itself.
      const fresh = measureHandMarks(handMesh(b.meshes, 'r')!, jointOf(b), 'r')!;
      expect(second!.at).toEqual(fresh.at);
      expect(second!.indexOwn).toBe(fresh.indexOwn);
      if (look === 'core.dale') expect(fresh.indexOwn).toBe(true);
      expect(Array.from(drawnInto(second!.set))).toEqual(Array.from(drawnInto(fresh.set)));
      for (let i = 0; i < 7; i++) expect(markAt(second!, i).asArray()).toEqual(markAt(fresh, i).asArray());
      // Asked again: kept.
      const m1 = handMarksWork.measured;
      expect(handMarks(b.meshes, jointOf(b), 'r')).toBe(second);
      expect(handMarksWork.measured).toBe(m1);
      a.dispose();
      b.dispose();
    }, 120000);

  it('two characters are measured apart, and each hand', async () => {
    const [a, b] = [await body('core.anubis', 1), await body('core.shiba', 1)];
    const m0 = handMarksWork.measured;
    handMarks(a.meshes, (n) => a.joints.get(n), 'r');
    handMarks(b.meshes, (n) => b.joints.get(n), 'r');
    expect(handMarksWork.measured - m0).toBe(2);
    handMarks(a.meshes, (n) => a.joints.get(n), 'l');
    expect(handMarksWork.measured - m0).toBe(3);
    a.dispose();
    b.dispose();
  }, 120000);

  it('of new bodies are measured ahead of the first pistol, one character at a time, and are the same', async () => {
    const bodies = [await body('core.patton', 7), await body('core.anubis', 7), await body('core.anubis', 8), await body('core.shiba', 7), await body('core.dale', 7)];
    // (Other tests have measured some of them: new ones to the marks by their geometry's own copy.)
    for (const b of bodies.slice(0, 1).concat(bodies.slice(3))) (handMesh(b.meshes, 'r') as unknown as { makeGeometryUnique(): void }).makeGeometryUnique();
    const jointOf = (x: Body) => (n: string) => x.joints.get(n);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const m0 = handMarksWork.measured;
      for (const b of bodies) handMarksAhead(b.meshes, jointOf(b));
      bodies[4]!.dispose();
      expect(handMarksWork.measured).toBe(m0);
      const seen: number[] = [];
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(60);
        seen.push(handMarksWork.measured - m0);
      }
      // Never two in one go, and what's gone isn't measured.
      expect(seen.every((n, i) => n - (seen[i - 1] ?? 0) <= 1)).toBe(true);
      expect(seen.at(-1)).toBeGreaterThanOrEqual(2);
      expect(seen.at(-1)).toBeLessThanOrEqual(3);
      const m1 = handMarksWork.measured;
      const b = bodies[3]!;
      const got = handMarks(b.meshes, jointOf(b), 'r')!;
      expect(handMarksWork.measured).toBe(m1);
      const fresh = measureHandMarks(handMesh(b.meshes, 'r')!, jointOf(b), 'r')!;
      expect(got.at).toEqual(fresh.at);
      pose(b, 1.5);
      expect(Array.from(drawnInto(got.set))).toEqual(Array.from(drawnInto(fresh.set)));
    } finally {
      vi.useRealTimers();
    }
    for (const b of bodies.slice(0, 4)) b.dispose();
  }, 120000);

  it("a hand's frame is read once for all bodies of a character, each with its own vectors, and as a body's own would be", async () => {
    for (const look of ['core.patton', 'core.dale', 'core.femalepirate']) {
      for (const side of ['l', 'r'] as const) {
        const [a, b] = [await body(look, 21), await body(look, 22)];
        const jointOf = (x: Body) => (n: string) => x.joints.get(n);
        const first = skinHandFrame(a.meshes, jointOf(a), side)!;
        const was = handMarksWork.frames;
        // One body's change is not the next one's.
        const kept = first.along.asArray();
        first.along.scaleInPlace(3);
        first.votes.old = 77;
        const second = skinHandFrame(b.meshes, jointOf(b), side)!;
        expect(handMarksWork.frames, `${look} ${side}`).toBe(was);
        expect(second.along.asArray()).toEqual(kept);
        // As read off this body itself.
        (handMesh(b.meshes, side) as unknown as { makeGeometryUnique(): void }).makeGeometryUnique();
        const own = skinHandFrame(b.meshes, jointOf(b), side)!;
        expect(handMarksWork.frames).toBe(was + 1);
        expect({ ...second, along: second.along.asArray(), palm: second.palm.asArray(), centre: second.centre.asArray() }).toEqual({ ...own, along: own.along.asArray(), palm: own.palm.asArray(), centre: own.centre.asArray() });
        // Another measured palm, or the old rule: read apart.
        expect(skinHandFrame(b.meshes, jointOf(b), side, [0, 0, 1])!.votes.measured).not.toBeNull();
        expect(skinHandFrame(b.meshes, jointOf(b), side)!.votes.measured).toBeNull();
        setPalmRule('old');
        expect(skinHandFrame(b.meshes, jointOf(b), side)!.by).toBe('old');
        setPalmRule('joints');
        expect(skinHandFrame(b.meshes, jointOf(b), side)!.by).toBe(own.by);
        a.dispose();
        b.dispose();
      }
    }
  }, 120000);
});

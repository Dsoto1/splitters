import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { attachQuietly, detachQuietly } from '../src/game/quietPass.ts';
import { HeatHaze } from '../src/game/heatHaze.ts';

/** STJ-FIGHT: every start and end of the heat haze had each material ask again for its shader (High's pre-pass marked as changed). */
function world() {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const camera = new FreeCamera('c', Vector3.Zero(), scene);
  scene.activeCamera = camera;
  // (The pre-pass renderer as Babylon marks it: `_isDirty` has the next picture work it out and mark every material.)
  const pre = { _isDirty: false, asked: 0, markAsDirty() { this._isDirty = true; this.asked++; } };
  Object.defineProperty(scene, 'prePassRenderer', { value: pre, configurable: true, writable: true });
  const pass = (name: string) => new PostProcess(name, name, [], [], 1, null, 1, engine, false);
  const on = () => (camera as unknown as { _postProcesses: (PostProcess | null)[] })._postProcesses.map((p) => p?.name ?? null);
  return { engine, scene, camera, pre, pass, on };
}

describe('a screen pass that comes and goes', () => {
  it('is attached and detached without the pre-pass marked as changed, in its own place', () => {
    const { camera, pre, pass, on } = world();
    const [a, b, c] = ['a', 'b', 'c'].map(pass) as [PostProcess, PostProcess, PostProcess];
    for (const p of [a, b, c]) attachQuietly(camera, p);
    detachQuietly(camera, b);
    expect(on()).toEqual(['a', null, 'c']);
    attachQuietly(camera, b, 1);
    expect(on()).toEqual(['a', 'b', 'c']);
    expect(pre._isDirty).toBe(false);
    // (Babylon did ask: the test would hold for nothing if it stopped doing so.)
    expect(pre.asked).toBe(5);
  });

  it('leaves a change somebody else asked for standing', () => {
    const { camera, pre, pass } = world();
    pre._isDirty = true;
    attachQuietly(camera, pass('a'));
    expect(pre._isDirty).toBe(true);
  });

  it('works where there is no pre-pass (Medium)', () => {
    const { scene, camera, pass, on } = world();
    Object.defineProperty(scene, 'prePassRenderer', { value: null });
    attachQuietly(camera, pass('a'));
    expect(on()).toEqual(['a']);
  });

  it('is how the heat haze starts and ends', () => {
    const { scene, camera, pre, pass, on } = world();
    const haze = new HeatHaze(scene, 'high', () => null, () => false);
    const inner = haze as unknown as { attach(c: FreeCamera | null): void; pass(): PostProcess };
    inner.pass().isReady = () => true;
    inner.attach(camera);
    expect(on()).toEqual(['heatHaze']);
    inner.attach(null);
    expect(on()).toEqual([null]);
    // Again and again: always the same place, last of all.
    for (let i = 0; i < 5; i++) {
      inner.attach(camera);
      expect(on()).toEqual(['heatHaze']);
      inner.attach(null);
    }
    camera.attachPostProcess(pass('later'));
    pre._isDirty = false;
    inner.attach(camera);
    expect(on()).toEqual([null, 'later', 'heatHaze']);
    inner.attach(null);
    expect(pre._isDirty).toBe(false);
  });
});

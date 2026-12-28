import { describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CALM_TURN_MS, PassCompare, ROUNDS, SETTLE_MS, TURN_MS, highParts, resultsOf, turnOf, type Part } from '../src/game/passCompare.ts';
// @ts-expect-error a plain .mjs tool
import { passLines } from '../../../tools/perf/compare.mjs';

/** STJ-FIGHT step 1 (docs/PERF_TOOLS.md, "Comparing High's passes"). */

const CHAIN = ['highlights', 'horizontal blur', 'vertical blur', 'bloomMerge', 'imageProcessing', 'SSAOOriginalSceneColor', 'ssao', 'BlurH', 'BlurV', 'ssaoCombine', 'heightFog', 'sunRays'];
function high() {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const camera = new FreeCamera('c', Vector3.Zero(), scene);
  scene.activeCamera = camera;
  for (const n of CHAIN) camera.attachPostProcess(new PostProcess(n, n, [], [], 1, null, 1, engine, false));
  const shafts = new RenderTargetTexture('volumetricLightScatteringMap', 64, scene);
  scene.customRenderTargets.push(shafts);
  const shadows = new ShadowGenerator(64, new DirectionalLight('sun', new Vector3(0, -1, 0), scene)).getShadowMap()!;
  const effects = [new StandardMaterial('fx1', scene), new StandardMaterial('fx2', scene)];
  const passes = () => (camera as unknown as { _postProcesses: (PostProcess | null)[] })._postProcesses.map((p) => p?.name ?? null);
  const state = () => JSON.stringify([passes(), shafts.refreshRate, shadows.refreshRate, effects.map((m) => Object.keys(m).filter((k) => /^isReady/.test(k)))]);
  return { scene, camera, effects, passes, state, parts: highParts(scene, () => effects) };
}

describe("High's parts left out and put back", () => {
  it('each leaves only itself out, and comes back into its own places', () => {
    const w = high();
    const before = w.state();
    const gone = Object.fromEntries(
      w.parts.map((p) => {
        const back = p.off()!;
        const off = CHAIN.filter((n) => !w.passes().includes(n));
        expect(w.state(), p.name).not.toBe(before);
        back();
        expect(w.state(), p.name).toBe(before);
        return [p.name, off.length];
      }),
    );
    expect(gone).toEqual({ 'ambient occlusion': 5, bloom: 4, 'fog and sun shafts': 2, 'drawing the shadow maps': 0, 'combat effects': 0, 'all of these': 11 });
    expect(w.passes()).toContain('imageProcessing');
  });

  it('the effects are not drawn, one made meanwhile neither, and all are after', () => {
    const w = high();
    const back = w.parts.find((p) => p.name === 'combat effects')!.off()!;
    const late = new StandardMaterial('fx3', w.scene);
    w.effects.push(late);
    w.scene.onBeforeRenderObservable.notifyObservers(w.scene);
    expect(w.effects.map((m) => m.isReady())).toEqual([false, false, false]);
    back();
    expect(Object.hasOwn(late, 'isReady')).toBe(false);
    expect(w.scene.onBeforeRenderObservable.observers.filter((o) => !o._willBeUnregistered)).toHaveLength(0);
  });

  it("doesn't put a pass back over one built anew meanwhile", () => {
    const w = high();
    const chain = (w.camera as unknown as { _postProcesses: (PostProcess | null)[] })._postProcesses;
    const back = w.parts[1]!.off()!;
    const anew = new PostProcess('new', 'new', [], [], 1, null, 1, w.scene.getEngine(), false);
    chain[0] = anew;
    back();
    expect(chain[0]).toBe(anew);
    expect(w.passes().filter((n) => n === 'highlights')).toHaveLength(0);
  });
});

/** Runs a comparison picture by picture; `cost`: what a picture takes with these parts on. */
function run(c: PassCompare, cost: (off: string | null, i: number) => number, off: () => string | null, until = Infinity) {
  let now = 0;
  let i = 0;
  while (now < until && c.step(now)) {
    const ms = cost(off(), i++);
    c.note({ at: now, dt: ms, work: ms / 2, gpu: ms - 2 });
    now += ms;
  }
  return now;
}

describe('the comparison', () => {
  const fake = () => {
    let out: string | null = null;
    const changes: string[] = [];
    const part = (name: string): Part => ({ name, off: () => (changes.push(`-${name}`), (out = name), () => void (changes.push(`+${name}`), (out = null))) });
    return { parts: ['a', 'b', 'c'].map(part), out: () => out, changes };
  };

  it('finds what each part costs through a fight that gets heavier', () => {
    const f = fake();
    const c = new PassCompare(f.parts);
    const took = run(c, (off, i) => 40 + i / 200 - (off === 'a' ? 10 : off === 'b' ? 3 : 0), f.out);
    expect(took / 1000).toBeCloseTo((ROUNDS * 6 + 1) * (TURN_MS / 1000), -1);
    const r = c.report();
    expect(r.whole).toBe(true);
    const of = Object.fromEntries(r.parts.map((p) => [p.name, p]));
    expect(of.a!.turns).toBe(ROUNDS);
    expect(of.a!.gpu[0]).toBeCloseTo(10, 0);
    expect(of.b!.dt[0]).toBeCloseTo(3, 0);
    expect(Math.abs(of.c!.gpu[0])).toBeLessThan(0.3);
    expect(of.a!.gpu[1]).toBeLessThan(0.5);
  });

  it('changes at most once a second, less often with Reduce flashing, and lasts as long', () => {
    const f = fake();
    expect(Math.abs(1 - new PassCompare(f.parts).lasts / new PassCompare(f.parts, true).lasts)).toBeLessThan(0.15);
    expect(TURN_MS).toBeGreaterThanOrEqual(1000);
    expect(new PassCompare(f.parts, true).turnMs).toBe(CALM_TURN_MS);
    expect(new PassCompare(highParts(high().scene, () => [])).lasts).toBeLessThan(95_000);
  });

  it('puts everything back wherever it is stopped, and says it was cut short', () => {
    for (const at of [100, 1500, 4000, 11_000]) {
      const f = fake();
      const c = new PassCompare(f.parts);
      run(c, () => 40, f.out, at);
      c.stop();
      expect(f.out(), `${at} ms`).toBeNull();
      expect(f.changes.filter((x) => x[0] === '-')).toHaveLength(f.changes.filter((x) => x[0] === '+').length);
      expect(c.report().whole).toBe(false);
      expect(c.step(at + 9999)).toBe(false);
    }
  });

  it('leaves the start of a turn out, and a part that isn’t there', () => {
    const c = new PassCompare([{ name: 'gone', off: () => null }]);
    run(c, () => 50, () => null);
    const r = c.report();
    expect(r.parts).toEqual([]);
    expect(r.turns.every((t) => t.part === null && t.n <= (TURN_MS - SETTLE_MS) / 50)).toBe(true);
  });

  it('holds a turn only against ordinary ones on both sides', () => {
    const t = (part: string | null, ms: number) => turnOf(part, [{ at: 0, dt: ms, work: ms, gpu: -1 }]);
    const [r] = resultsOf([t(null, 30), t('a', 20), t(null, 34), t('a', 25)]);
    expect(r).toMatchObject({ name: 'a', turns: 1 });
    expect(r!.dt[0]).toBe(12);
    expect(r!.gpu[0]).toBeNaN();
  });
});

describe('compare.mjs prints it', () => {
  it('says what is told apart from nothing and what is not', () => {
    const lines: string[] = passLines({ match: { map: 'M', mode: 'x', weaponSet: 'chaos' }, app: 'a', machine: { gpu: 'g' }, view: { renderSize: [2, 1] }, rounds: 6, turnMs: 1250, whole: false, stoodStill: false, movedM: 4, chipTimed: true, ordinary: { dt: 35, work: 31, gpu: 32 }, parts: [{ name: 'bloom', turns: 6, gpu: [3, 0.5], work: [0.8, 0.4], dt: [null, null] }] });
    const text = lines.join('\n');
    expect(text).toMatch(/stopped early/);
    expect(text).toMatch(/moved 4\.0 m/);
    expect(text).toMatch(/bloom +chip 3\.0 ± 0\.5; own work 0\.8 ± 0\.4 \(not told apart from nothing\); length – ± –/);
  });
});
vi.setConfig({ testTimeout: 30_000 });

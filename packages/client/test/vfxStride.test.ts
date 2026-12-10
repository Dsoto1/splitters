import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GodotVfx, seedVfxDraws } from '../src/game/godotVfx.ts';
import { GOVERN_FAR, GOVERN_NEAR, governedStride, governor } from '../src/game/frameGovernor.ts';

/**
 * Big battles step 5 (docs/perf/2026-12-07-big-battles.md): while the frame governor cuts, effects far off or out of
 * view step every second or third frame with the missed time summed. Near ones in view look exactly the same, far ones
 * keep their timing (the same time reached, the same end), and with nothing cut every effect steps every frame.
 */

const PACKS = ['hit_fx', 'explosion_fx', 'smoke_fx', 'fire_vfx'];
const realFetch = globalThis.fetch;

beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const name = String(url).split('/').pop()!.split('?')[0]!;
    const file = new URL(`../public/vfx/${name}`, import.meta.url);
    if (!existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
    return { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } as unknown as Response;
  }) as typeof fetch;
  await GodotVfx.preload(...PACKS);
});
afterAll(() => {
  globalThis.fetch = realFetch;
  seedVfxDraws(null);
  governor.held = 0;
  governor.reset();
});

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  governor.held = 0;
  governor.reset();
});

/** A scene whose camera at the origin looks down +Z. */
function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const cam = new FreeCamera('cam', new Vector3(0, 1.7, 0), s);
  cam.setTarget(new Vector3(0, 1.7, 10));
  s.activeCamera = cam;
  return s;
}

function hold(level: number): void {
  governor.held = level;
  governor.reset();
}

interface PlayingView {
  t: number;
  emitters: Map<string, { mesh: { thinInstanceCount: number }; matrices: Float32Array; colors: Float32Array }>;
  props: { matrix: Float32Array }[];
}
const playingOf = (fx: GodotVfx) => (fx as unknown as { playing: PlayingView[] }).playing;

/** Everything the first playing effect hands the GPU this frame. */
function frameOf(fx: GodotVfx): number[] {
  const p = playingOf(fx)[0];
  if (!p) return [];
  const out: number[] = [];
  for (const [, e] of p.emitters) {
    const n = e.mesh.thinInstanceCount;
    out.push(n, ...e.matrices.subarray(0, n * 16), ...e.colors.subarray(0, n * 4));
  }
  for (const pr of p.props) out.push(...pr.matrix);
  return out;
}

/** One effect played at `at` and run `frames` frames of 33 ms at the held `level`: each frame's numbers, its time, the frame it ended. */
function run(level: number, at: Vector3, effect = 'explosion_fx/vfx_ground_explosion_01', frames = 120, opts: { lasting?: boolean; moveEvery?: boolean } = {}) {
  hold(level);
  const s = scene();
  const fx = new GodotVfx(s);
  fx.quality = 'high';
  seedVfxDraws(77);
  const [pack, name] = effect.split('/') as [string, string];
  const handle = opts.lasting ? fx.start(pack, name, at, { scale: 1 }) : null;
  if (!opts.lasting) expect(fx.play(pack, name, at, {})).toBe(true);
  const out: number[][] = [];
  const times: number[] = [];
  let ended = -1;
  for (let f = 0; f < frames; f++) {
    if (opts.moveEvery) handle!.move(at.add(new Vector3(f * 0.1, 0, 0)));
    if (f === 40) handle?.stop();
    fx.update(33);
    out.push(frameOf(fx));
    const p = playingOf(fx)[0];
    times.push(p ? p.t : -1);
    if (ended < 0 && !fx.count) ended = f;
  }
  const result = { out, times, ended, stepped: fx.stepped, skipped: fx.skipped };
  fx.dispose();
  return result;
}

function effectNames(pack: string): string[] {
  const p = JSON.parse(readFileSync(new URL(`../public/vfx/${pack}.json`, import.meta.url), 'utf8')) as { effects: Record<string, unknown> };
  return Object.keys(p.effects).sort();
}

describe('far effects at a lower rate (big battles step 5)', () => {
  it('the stride rule: every frame with nothing cut or near in view; 2 far; 3 very far or off screen from half the level', () => {
    const near = (GOVERN_NEAR - 1) ** 2;
    const mid = (GOVERN_NEAR + 1) ** 2;
    const far = (GOVERN_FAR + 1) ** 2;
    for (const d2 of [near, mid, far]) for (const on of [true, false]) expect(governedStride(d2, on, 0)).toBe(1);
    expect(governedStride(near, true, 1)).toBe(1);
    expect(governedStride(mid, true, 0.25)).toBe(2);
    expect(governedStride(mid, true, 1)).toBe(2);
    expect(governedStride(far, true, 0.25)).toBe(2);
    expect(governedStride(far, true, 0.5)).toBe(3);
    expect(governedStride(near, false, 0.25)).toBe(2);
    expect(governedStride(near, false, 1)).toBe(3);
  });

  it('near effects in view draw exactly the same at the full level as with nothing cut', () => {
    const at = new Vector3(0, 0, 8);
    let compared = 0;
    for (const pack of PACKS)
      for (const name of effectNames(pack).slice(0, 4)) {
        const a = run(0, at, `${pack}/${name}`, 60);
        const b = run(1, at, `${pack}/${name}`, 60);
        expect(b.skipped, name).toBe(0);
        expect(b.out, `${pack}/${name}`).toEqual(a.out);
        expect(b.ended).toBe(a.ended);
        compared += a.out.length;
      }
    expect(compared).toBeGreaterThan(300);
  });

  it('with nothing cut every effect steps every frame, wherever it is', () => {
    for (const at of [new Vector3(0, 0, 80), new Vector3(0, 0, -20)]) {
      const r = run(0, at);
      expect(r.skipped).toBe(0);
    }
  });

  it('a far effect steps less often but keeps its timing: the same time on its step frames and the same end', () => {
    const at = new Vector3(0, 0, 80);
    const a = run(0, at);
    const b = run(1, at);
    expect(b.skipped).toBeGreaterThan(b.stepped);
    // Every frame it stepped on, it is at the time the every-frame one is at.
    let stepFrames = 0;
    for (let f = 0; f < a.times.length; f++)
      if (b.times[f]! >= 0 && a.times[f]! >= 0 && Math.abs(b.times[f]! - a.times[f]!) < 1e-9) stepFrames++;
      else if (b.times[f]! >= 0) expect(a.times[f]! - b.times[f]!).toBeLessThan(3 * 0.033 + 1e-9);
    expect(stepFrames).toBeGreaterThan(20);
    // It ends on the same frame, or within the stride after.
    expect(b.ended).toBeGreaterThanOrEqual(a.ended);
    expect(b.ended - a.ended).toBeLessThan(3);
  });

  it('an effect behind the camera steps less often; one in view at middle distance every second frame', () => {
    const behind = run(1, new Vector3(0, 0, -12));
    expect(behind.skipped).toBeGreaterThan(behind.stepped);
    const mid = run(0.25, new Vector3(0, 0, 30));
    expect(mid.skipped).toBeGreaterThan(0);
    expect(Math.abs(mid.skipped - mid.stepped)).toBeLessThanOrEqual(2);
  });

  it('a lasting effect moved by its handle steps every frame, far or not', () => {
    const r = run(1, new Vector3(0, 0, 80), 'fire_vfx/' + effectNames('fire_vfx')[0]!, 30, { lasting: true, moveEvery: true });
    expect(r.stepped).toBeGreaterThan(0);
    expect(r.skipped).toBe(0);
  });
});

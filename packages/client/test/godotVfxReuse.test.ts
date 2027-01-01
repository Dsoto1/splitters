import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GodotVfx, seedVfxDraws } from '../src/game/godotVfx.ts';

/**
 * The effects' particles are simulated in place (big battles step 4, docs/perf/2026-12-07-big-battles.md: no new
 * vectors, matrices or arrays a particle a frame, particles kept for the next effect). This plays every effect of every
 * pack with the same seeded draws and compares what each frame hands the GPU (every particle's matrix, colour and
 * extras, every moved prop's matrix) with what the code before the change drew (`fixtures/godotVfxFrames.json`,
 * written with GODOT_VFX_GOLDEN=write on that code): the same pieces in the same places, frame after frame.
 */

const PACKS = ['hit_fx', 'explosion_fx', 'electric_fx', 'fire_vfx', 'flame_fx', 'loot_fx', 'magic_area_fx', 'poison_fx', 'portal_fx', 'smoke_fx', 'status_fx'];
const GOLDEN = new URL('./fixtures/godotVfxFrames.json', import.meta.url);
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
});

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const cam = new FreeCamera('cam', new Vector3(2, 3, -8), s);
  cam.setTarget(Vector3.Zero());
  s.activeCamera = cam;
  return s;
}

interface EmitterView {
  mesh: { thinInstanceCount: number };
  matrices: Float32Array;
  colors: Float32Array;
  extras: Float32Array;
  /** How far apart its pieces lie in them (one buffer or three: `?perfoff=fxonebuffer`). */
  piece: { step: { matrix: number; rest: number } };
}
interface PlayingView {
  emitters: Map<string, EmitterView>;
  props: { name: string; matrix: Float32Array; extraBuf: Float32Array }[];
}

/** A frame's numbers, rounded (float32 sums differ in the last bits between equal sums done in another order). */
function digest(fx: GodotVfx): number[] {
  const playing = (fx as unknown as { playing: PlayingView[] }).playing;
  const out: number[] = [];
  const sum = (a: Float32Array, n: number) => {
    let s = 0;
    let w = 0;
    for (let i = 0; i < n; i++) {
      s += a[i]!;
      w += Math.abs(a[i]!) * ((i % 7) + 1);
    }
    out.push(Math.round(s * 1000) / 1000, Math.round(w * 1000) / 1000);
  };
  /** The first `n` pieces' numbers, `width` each, side by side. */
  const packed = (a: Float32Array, n: number, width: number, step: number): Float32Array => {
    const got = new Float32Array(n * width);
    for (let i = 0; i < n; i++) got.set(a.subarray(i * step, i * step + width), i * width);
    return got;
  };
  for (const p of playing) {
    for (const [, e] of p.emitters) {
      const n = e.mesh.thinInstanceCount;
      out.push(n);
      const { matrix, rest } = e.piece.step;
      sum(packed(e.matrices, n, 16, matrix), n * 16);
      sum(packed(e.colors, n, 4, rest), n * 4);
      sum(packed(e.extras, n, 4, rest), n * 4);
    }
    for (const pr of p.props) {
      sum(pr.matrix, 16);
      sum(pr.extraBuf, 4);
    }
  }
  return out;
}

function effectsOf(pack: string): string[] {
  const p = JSON.parse(readFileSync(new URL(`../public/vfx/${pack}.json`, import.meta.url), 'utf8')) as { effects: Record<string, unknown> };
  return Object.keys(p.effects).sort();
}

/** Every effect played once (and lasting, run then stopped), 40 frames of 33 ms, each frame's digest. */
function runAll(): Record<string, number[][]> {
  const s = scene();
  const fx = new GodotVfx(s);
  fx.quality = 'high';
  const out: Record<string, number[][]> = {};
  for (const pack of PACKS) {
    for (const effect of effectsOf(pack)) {
      for (const lasting of [false, true]) {
        seedVfxDraws(1207 + effect.length);
        const at = new Vector3(1, 0.5, 2);
        let handle = null;
        if (lasting) handle = fx.start(pack, effect, at, { scale: 1.3, up: new Vector3(0.2, 1, 0.1), prefill: true });
        else if (!fx.play(pack, effect, at, { scale: 0.8, up: new Vector3(0, 1, 0.3), yaw: 0.7 })) continue;
        if (lasting && !handle) continue;
        const frames: number[][] = [];
        for (let f = 0; f < 40; f++) {
          if (f === 25) handle?.stop();
          fx.update(33);
          frames.push(digest(fx));
        }
        // Played out (a lasting one fades and ends after its stop).
        for (let f = 0; f < 200; f++) fx.update(33);
        out[`${pack}/${effect}${lasting ? '#lasting' : ''}`] = frames;
      }
    }
  }
  fx.dispose();
  return out;
}

describe('GodotVfx particles in place', () => {
  it("draws every effect's particles as before, frame after frame", () => {
    const now = runAll();
    if (process.env.GODOT_VFX_GOLDEN === 'write') {
      writeFileSync(GOLDEN, JSON.stringify(now));
      return;
    }
    const golden = JSON.parse(readFileSync(GOLDEN, 'utf8')) as Record<string, number[][]>;
    expect(Object.keys(now).sort()).toEqual(Object.keys(golden).sort());
    let compared = 0;
    for (const [k, frames] of Object.entries(golden)) {
      const got = now[k]!;
      expect(got.length, k).toBe(frames.length);
      for (let f = 0; f < frames.length; f++) {
        const a = got[f]!;
        const b = frames[f]!;
        expect(a.length, `${k} frame ${f}`).toBe(b.length);
        for (let i = 0; i < a.length; i++) {
          // Same up to float rounding (a sum of thousands of float32s).
          const tol = 2e-3 * Math.max(1, Math.abs(b[i]!));
          if (Math.abs(a[i]! - b[i]!) > tol) expect(a[i], `${k} frame ${f} value ${i}`).toBeCloseTo(b[i]!, 2);
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(10000);
  });
});

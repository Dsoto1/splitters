import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { GodotVfx, seedVfxDraws } from '../src/game/godotVfx.ts';
import { FAR_BLAST_BURST_S, FAR_BLAST_FROM, FAR_BLAST_GROW, FAR_BLAST_MIN, FAR_BLAST_SHARE, FAR_BLAST_TO, GOVERN_FAR, GOVERN_NEAR, farBlastAmount, farBlastShare, governedStride, governor } from '../src/game/frameGovernor.ts';

/**
 * Far explosions (owner, 2026-12-11: "explosions seem like they stutter far away"; docs/perf/2026-12-07-big-battles.md,
 * step 6): an explosion in view steps every frame through its burst at any distance while the governor cuts, and far off starts with
 * fewer, a little larger particles, so it costs no more than its skipped frames saved; after its burst it steps every
 * second frame (its smoke rising slowly).
 */

const realFetch = globalThis.fetch;
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const name = String(url).split('/').pop()!.split('?')[0]!;
    const file = new URL(`../public/vfx/${name}`, import.meta.url);
    if (!existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
    return { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } as unknown as Response;
  }) as typeof fetch;
  await GodotVfx.preload('explosion_fx');
});
afterAll(() => {
  globalThis.fetch = realFetch;
  seedVfxDraws(null);
});
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  governor.held = 0;
  governor.reset();
});

function hold(level: number): void {
  governor.held = level;
  governor.reset();
}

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

interface EmitterView {
  amount: number;
  size: number;
  live: number;
}
const emittersOf = (fx: GodotVfx) => [...((fx as unknown as { playing: { emitters: Map<string, EmitterView> }[] }).playing[0]?.emitters ?? new Map<string, EmitterView>())];

/** An explosion at `at` with the governor held at `level`, run `frames` frames of 33 ms. */
function blast(level: number, at: Vector3, o: { blast?: boolean; farBlast?: boolean; frames?: number } = {}) {
  hold(level);
  const fx = new GodotVfx(scene());
  fx.quality = 'high';
  if (o.farBlast === false) fx.farBlast = false;
  seedVfxDraws(91);
  expect(fx.play('explosion_fx', 'vfx_ground_explosion_01', at, { blast: o.blast ?? true })).toBe(true);
  const emitters = Object.fromEntries(emittersOf(fx).map(([k, e]) => [k, { amount: e.amount, size: e.size }]));
  let peak = 0;
  for (let f = 0; f < (o.frames ?? 60); f++) {
    fx.update(33);
    peak = Math.max(peak, fx.particles);
  }
  const r = { emitters, peak, stepped: fx.stepped, skipped: fx.skipped };
  fx.dispose();
  return r;
}

describe('far explosions (step 6)', () => {
  it('an explosion in view steps every frame through its burst at any distance, every second frame after; off screen it may still stride', () => {
    for (const d of [GOVERN_NEAR + 1, GOVERN_FAR + 1, 200])
      for (const level of [0.25, 0.5, 1]) {
        expect(governedStride(d * d, true, level, 0)).toBe(1);
        expect(governedStride(d * d, true, level, FAR_BLAST_BURST_S - 0.01)).toBe(1);
        expect(governedStride(d * d, true, level, FAR_BLAST_BURST_S)).toBe(2);
        expect(governedStride(d * d, true, level, 2.5)).toBe(2);
      }
    // Near, every frame whatever its age; with nothing cut, every frame.
    expect(governedStride((GOVERN_NEAR - 1) ** 2, true, 1, 2)).toBe(1);
    expect(governedStride(200 ** 2, true, 0, 2)).toBe(1);
    expect(governedStride((GOVERN_FAR + 1) ** 2, false, 1, 0)).toBe(3);
    expect(governedStride((GOVERN_FAR + 1) ** 2, true, 1)).toBe(3);
  });

  it('a marked explosion 55 m off in view is never put off through its burst at the full level; unmarked (or perfoff=farblast) it is', () => {
    const at = new Vector3(0, 0, 55);
    const burstFrames = Math.floor(FAR_BLAST_BURST_S / 0.033);
    const burst = blast(1, at, { frames: burstFrames });
    expect(burst.stepped).toBe(burstFrames);
    expect(burst.skipped).toBe(0);
    expect(blast(1, at, { blast: false, frames: burstFrames }).skipped).toBeGreaterThan(burstFrames / 2);
    expect(blast(1, at, { farBlast: false, frames: burstFrames }).skipped).toBeGreaterThan(burstFrames / 2);
    // After its burst, every second frame (an unmarked one every third).
    const whole = blast(1, at, { frames: 60 });
    const after = 60 - burstFrames;
    expect(Math.abs(whole.skipped - after / 2)).toBeLessThanOrEqual(1);
    // Behind the camera it strides like any effect.
    expect(blast(1, new Vector3(0, 0, -55), { frames: burstFrames }).skipped).toBeGreaterThan(burstFrames / 2);
  });

  it('the share: all within FAR_BLAST_FROM or with nothing cut, a smooth ramp to FAR_BLAST_SHARE at FAR_BLAST_TO, by the level up to half', () => {
    for (const d of [0, 10, FAR_BLAST_FROM]) expect(farBlastShare(d, 1)).toBe(1);
    for (const d of [30, 60, 200]) expect(farBlastShare(d, 0)).toBe(1);
    expect(farBlastShare(FAR_BLAST_TO, 1)).toBeCloseTo(FAR_BLAST_SHARE);
    expect(farBlastShare(200, 0.5)).toBeCloseTo(FAR_BLAST_SHARE);
    expect(farBlastShare(200, 0.25)).toBeCloseTo(1 - (1 - FAR_BLAST_SHARE) / 2);
    let last = 1;
    for (let d = FAR_BLAST_FROM; d <= FAR_BLAST_TO + 5; d += 1) {
      const s = farBlastShare(d, 1);
      expect(s).toBeLessThanOrEqual(last + 1e-12);
      expect(last - s).toBeLessThan(0.04);
      last = s;
    }
  });

  it('the count and size: half as many, each 2^0.25 as large; small emitters keep theirs', () => {
    const grow = 2 ** FAR_BLAST_GROW;
    expect(grow).toBeGreaterThan(1.1);
    expect(grow).toBeLessThan(Math.SQRT2);
    expect(farBlastAmount(32, 0.5)).toEqual({ amount: 16, size: grow });
    expect(farBlastAmount(128, 0.5)).toEqual({ amount: 64, size: grow });
    for (const n of [1, 2, FAR_BLAST_MIN - 1]) expect(farBlastAmount(n, 0.5)).toEqual({ amount: n, size: 1 });
    expect(farBlastAmount(32, 1)).toEqual({ amount: 32, size: 1 });
    for (const [n, s] of [[16, 0.7], [40, 0.6], [5, 0.5]] as const) {
      const r = farBlastAmount(n, s);
      // Never larger in all than the pack's, never less than the count's share of it.
      expect(r.amount * r.size * r.size).toBeLessThanOrEqual(n + 1e-9);
      expect(r.size).toBeCloseTo((n / r.amount) ** FAR_BLAST_GROW);
    }
  });

  it('a far explosion at the full level puts out about half its particles, a little larger; near, or with nothing cut, all of them as made', () => {
    const near = blast(1, new Vector3(0, 0, 12));
    const calm = blast(0, new Vector3(0, 0, 70));
    const far = blast(1, new Vector3(0, 0, 70));
    const old = blast(1, new Vector3(0, 0, 70), { farBlast: false });
    expect(calm.emitters).toEqual(near.emitters);
    expect(old.emitters).toEqual(near.emitters);
    expect(near.emitters.Smoke).toEqual({ amount: 32, size: 1 });
    expect(far.emitters.Smoke).toEqual({ amount: 16, size: 2 ** FAR_BLAST_GROW });
    expect(far.emitters.Shrapnel).toEqual({ amount: 8, size: 2 ** FAR_BLAST_GROW });
    // The core, its rings and the single flashes are left whole.
    for (const k of ['Core', 'Rings', 'Impact1', 'Impact2']) expect(far.emitters[k]).toEqual(near.emitters[k]);
    expect(far.peak).toBeGreaterThan(calm.peak * 0.4);
    expect(far.peak).toBeLessThan(calm.peak * 0.6);
  });
});

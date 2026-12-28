import { createHash } from 'node:crypto';
/**
 * Burning patches (owner, 2026-12-05; docs/LOOK.md, "Burning patches"): the fire stands in the patch's own shape and on
 * its wrapped decal, catches from where it was lit and runs across over ~0.3-0.5 s, dies down unevenly, and its glow
 * and light vary slowly (Reduce flashing: under 1 Hz and a few per cent).
 */
import { describe, expect, it } from 'vitest';
import { FX_MAP } from '../src/game/fxMap.generated.ts';
import { splatShape } from '../src/game/splatShapes.ts';
import {
  SITE_MIN_THICK,
  burningShare,
  catchLevel,
  dyingLevel,
  emberHeat,
  emberTexels,
  firesDrawn,
  flameShare,
  ignitionDelays,
  ignitionPoint,
  outAt,
  shapeSites,
  surfacePoint,
  swell,
  type DecalSurface,
} from '../src/game/fireSpread.ts';

const FIRE = (FX_MAP as unknown as { fire: { spread: number; die: number; lod: { full: number; thin: number; far: number; range: number }; cap: Record<string, number>; light: { pool: Record<string, number> } } }).fire;

/** A decal piece as CreateDecal makes one over flat ground at height `y`: a grid over `size` m, texture 0..1 across it. */
function flatDecal(size: number, y: number, n = 8, cx = 0, cz = 0): DecalSurface {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      positions.push(cx + (i / n - 0.5) * size, y, cz + (j / n - 0.5) * size);
      uvs.push(i / n, j / n);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  }
  return { positions, uvs, indices };
}

describe('where a patch burns', () => {
  it('picks flame sites only inside the shape, more where it is thick', () => {
    for (let v = 0; v < 4; v++) {
      const shape = splatShape('pool', v);
      const sites = shapeSites(shape, 40, 7 + v);
      expect(sites.length).toBe(40);
      for (const s of sites) {
        const row = Math.floor((1 - s.v) * shape.size);
        const col = Math.floor(s.u * shape.size);
        expect(shape.thick[row * shape.size + col]).toBeGreaterThanOrEqual(SITE_MIN_THICK);
      }
      // Thicker on average than the shape's own burning texels (weighted toward the thick middle).
      let sum = 0;
      let n = 0;
      for (const t of shape.thick) if (t >= SITE_MIN_THICK) (sum += t), n++;
      const meanSite = sites.reduce((a, s) => a + s.thick, 0) / sites.length;
      expect(meanSite).toBeGreaterThan(sum / n);
      // The same patch picks the same sites.
      expect(shapeSites(shape, 40, 7 + v)).toEqual(sites);
    }
  });

  it('puts none outside the shape: no site lies where the decal shows nothing', () => {
    const shape = splatShape('pool', 2);
    const share = burningShare(shape);
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.9);
    const outside = shapeSites(shape, 200, 3).filter((s) => Math.hypot(s.u - 0.5, s.v - 0.5) > 0.5);
    expect(outside.length).toBe(0);
  });

  it('stands each flame on the wrapped decal: the road\'s top over the ground under it, a slope\'s height', () => {
    const ground = flatDecal(4, 0);
    const road = flatDecal(4, 0.06);
    const p = surfacePoint([ground, road], 0.3, 0.6)!;
    expect(p.y).toBeCloseTo(0.06, 5);
    expect(p.x).toBeCloseTo((0.3 - 0.5) * 4, 5);
    expect(p.z).toBeCloseTo((0.6 - 0.5) * 4, 5);
    // A slope: its height follows the decal's triangles.
    const slope = flatDecal(4, 0);
    for (let i = 0; i < slope.positions.length; i += 3) (slope.positions as number[])[i + 1] = (slope.positions[i] as number) * 0.25;
    const q = surfacePoint([slope], 0.75, 0.5)!;
    expect(q.y).toBeCloseTo(q.x * 0.25, 5);
    // Where the decal was clipped away (nothing drawn there), no point.
    const half = flatDecal(4, 0);
    half.indices = Array.from(half.indices).slice(0, half.indices.length / 2);
    expect(surfacePoint([half], 0.95, 0.5)).toBeNull();
  });
});

describe('how a patch catches and goes out', () => {
  it('runs across from where it caught over ~0.3-0.5 s, not all at once', () => {
    expect(FIRE.spread).toBeGreaterThanOrEqual(0.3);
    expect(FIRE.spread).toBeLessThanOrEqual(0.5);
    const sites = Array.from({ length: 30 }, (_, i) => ({ x: (i % 6) - 2.5, z: Math.floor(i / 6) - 2 }));
    const from = { x: -2.5, z: 0 };
    const d = ignitionDelays(sites, from, FIRE.spread, 5);
    const near = d[sites.findIndex((s) => s.x === -2.5 && s.z === 0)]!;
    const far = Math.max(...d);
    expect(near).toBeLessThan(0.05);
    expect(far).toBeGreaterThan(FIRE.spread * 0.8);
    expect(far).toBeLessThanOrEqual(FIRE.spread + 0.03);
    // Farther sites catch later (on average, by distance band).
    const band = (lo: number, hi: number) => {
      const xs = d.filter((_, i) => {
        const r = Math.hypot(sites[i]!.x - from.x, sites[i]!.z - from.z);
        return r >= lo && r < hi;
      });
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(band(0, 2)).toBeLessThan(band(2, 4));
    expect(band(2, 4)).toBeLessThan(band(4, 9));
    // A spot eases up after its delay (no pop).
    expect(catchLevel(0.1, 0.2)).toBe(0);
    expect(catchLevel(0.25, 0.2)).toBeGreaterThan(0);
    expect(catchLevel(0.25, 0.2)).toBeLessThan(0.5);
    expect(catchLevel(1, 0.2)).toBe(1);
  });

  it('catches where the flame or blast reached it, brought inside the patch; its middle with none', () => {
    expect(ignitionPoint({ x: 0, z: 0 }, 2, [])).toEqual({ x: 0, z: 0 });
    const p = ignitionPoint({ x: 0, z: 0 }, 2, [{ x: 5, z: 0 }, { x: 0, z: 9 }]);
    expect(p.x).toBeCloseTo(1.8, 5);
    expect(p.z).toBeCloseTo(0, 5);
    expect(ignitionPoint({ x: 0, z: 0 }, 2, [{ x: 0.5, z: -0.5 }])).toEqual({ x: 0.5, z: -0.5 });
  });

  it('dies down unevenly: thin edges first, spots out at their own moments over its last seconds', () => {
    const outs = Array.from({ length: 50 }, (_, i) => outAt((i % 10) / 10, ((i * 37) % 50) / 50));
    expect(Math.min(...outs)).toBeGreaterThanOrEqual(0.15);
    expect(Math.max(...outs)).toBeLessThanOrEqual(1);
    expect(new Set(outs.map((o) => o.toFixed(2))).size).toBeGreaterThan(10);
    // Thin spots go out before thick ones (same noise).
    expect(outAt(0.2, 0.5)).toBeLessThan(outAt(0.9, 0.5));
    // Burning until the dying starts; at half way some are out and some still burn.
    expect(dyingLevel(FIRE.die + 1, FIRE.die, 0.5)).toBe(1);
    const half = outs.map((o) => dyingLevel(FIRE.die * 0.5, FIRE.die, o));
    expect(half.some((l) => l === 0)).toBe(true);
    expect(half.some((l) => l === 1)).toBe(true);
    expect(outs.every((o) => dyingLevel(0, FIRE.die, o) === 0)).toBe(true);
  });

  it('its ember glow follows the shape and the front: dark outside the shape, lit near where it caught first', () => {
    const shape = splatShape('pool', 1);
    const size = 48;
    const heat = emberHeat(shape, size, 9);
    const thick = (i: number) => shape.thick[Math.floor(((Math.floor(i / size) + 0.5) / size) * shape.size) * shape.size + Math.floor((((i % size) + 0.5) / size) * shape.size)]!;
    const out = new Uint8Array(size * size * 4);
    const at = (u: number, v: number) => out[((Math.floor(v * size)) * size + Math.floor(u * size)) * 4]!;
    emberTexels(heat, thick, size, { age: 0.12, spread: 0.42, from: { u: 0.25, v: 0.5 }, mix: 0, dying: 0 }, out);
    // Early: the side it caught on glows, the far side not yet.
    let nearSum = 0;
    let farSum = 0;
    for (let k = 0; k < 20; k++) {
      nearSum += at(0.27 + (k % 4) * 0.02, 0.45 + Math.floor(k / 4) * 0.02);
      farSum += at(0.68 + (k % 4) * 0.02, 0.45 + Math.floor(k / 4) * 0.02);
    }
    expect(nearSum).toBeGreaterThan(farSum);
    // Burning: every texel outside the shape stays dark; the thick middle glows.
    emberTexels(heat, thick, size, { age: 3, spread: 0.42, from: { u: 0.25, v: 0.5 }, mix: 0.5, dying: 0 }, out);
    for (let i = 0; i < size * size; i++) if (thick(i) === 0) expect(out[((size - 1 - Math.floor(i / size)) * size + (i % size)) * 4]).toBe(0);
    let lit = 0;
    for (let i = 0; i < size * size; i++) if (out[i * 4]! > 20) lit++;
    expect(lit).toBeGreaterThan(size * size * 0.1);
    // Out: nothing glows.
    emberTexels(heat, thick, size, { age: 7, spread: 0.42, from: { u: 0.25, v: 0.5 }, mix: 0.5, dying: 1 }, out);
    for (let i = 0; i < size * size; i++) expect(out[i * 4]).toBe(0);
  });
});

describe('Reduce flashing and cost', () => {
  /** The highest rate (Hz) the swell's level turns round at, over 20 s at 240 samples a second. */
  function turnsPerSecond(calm: boolean): { hz: number; amp: number; step: number } {
    let turns = 0;
    let prev = swell(0, 1.3, 1, calm);
    let dir = 0;
    let lo = Infinity;
    let hi = -Infinity;
    let step = 0;
    for (let i = 1; i <= 20 * 240; i++) {
      const v = swell(i / 240, 1.3, 1, calm);
      const d = Math.sign(v - prev);
      if (d && dir && d !== dir) turns++;
      if (d) dir = d;
      step = Math.max(step, Math.abs(v - prev));
      prev = v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return { hz: turns / 2 / 20, amp: (hi - lo) / 2, step };
  }

  it('the glow and light swell slowly: under 3 Hz off, under 1 Hz with Reduce flashing on, never a flicker', () => {
    const off = turnsPerSecond(false);
    const calm = turnsPerSecond(true);
    expect(off.hz).toBeLessThan(3);
    expect(calm.hz).toBeLessThan(1);
    expect(off.amp).toBeLessThanOrEqual(1.01);
    // At the data's amplitudes, a frame at 60 fps changes the light by a few per cent at most.
    const data = FX_MAP as unknown as { fire: { light: { vary: number; calm: number }; glow: { vary: number } } };
    expect(off.step * 4 * data.fire.light.vary).toBeLessThan(0.03);
    expect(calm.step * 4 * data.fire.light.calm).toBeLessThan(0.005);
    expect(data.fire.light.calm).toBeLessThanOrEqual(0.05);
  });

  it('caps the fires drawn with flames (the nearest) and thins them with distance', () => {
    expect(FIRE.cap.low!).toBeLessThanOrEqual(FIRE.cap.medium!);
    expect(FIRE.cap.medium!).toBeLessThanOrEqual(FIRE.cap.high!);
    expect(FIRE.light.pool.low).toBe(0);
    expect(firesDrawn([30, 5, 80, 12, 9], 2, FIRE.lod.range)).toEqual([1, 4]);
    expect(firesDrawn([90, 100], 4, FIRE.lod.range)).toEqual([]);
    // A fire drawn last frame keeps its place until another is clearly nearer (no trading back and forth: smoke and
    // flames popping in and out as the camera moves).
    expect(firesDrawn([10, 11], 1, FIRE.lod.range, (i) => i === 1)).toEqual([1]);
    expect(firesDrawn([8, 11], 1, FIRE.lod.range, (i) => i === 1)).toEqual([0]);
    expect(flameShare(5, FIRE.lod)).toBe(1);
    expect(flameShare(FIRE.lod.thin, FIRE.lod)).toBeCloseTo(FIRE.lod.far, 5);
    expect(flameShare((FIRE.lod.full + FIRE.lod.thin) / 2, FIRE.lod)).toBeLessThan(1);
    expect(flameShare(FIRE.lod.range + 1, FIRE.lod)).toBe(0);
  });
});

it("the embers' heat is the very one it was, texel by texel (sums that come to nothing left out)", () => {
  const size = 64;
  const thick = new Float32Array(size * size);
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) thick[r * size + c] = Math.max(0, 1 - Math.hypot(r - 32, c - 30) / 26);
  const prints = [1, 7, 99].map((seed) => {
    const h = emberHeat({ size, thick } as unknown as Parameters<typeof emberHeat>[0], 48, seed);
    const sum = createHash('sha1');
    for (const f of [h.a, h.b, h.noise]) sum.update(Buffer.from(f.buffer));
    return sum.digest('hex').slice(0, 16);
  });
  expect(prints).toEqual(['d6d4ac74086835c0', 'd5f2989433507362', 'cae05638be9f3330']);
});

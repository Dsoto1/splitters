import { describe, expect, it } from 'vitest';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/lightProxy.vertex';
import { exactLampBounds, lampProxyShader, lampSpan } from '../src/game/clusteredLights.ts';

// The dark band along the edge of the view (clusteredLights.ts, "The dark band"): each lamp's span of screen tiles on
// an axis must hold every point of its reach that is in front of the camera.

/** A 75° view's screen position of a point `a` across at `depth` ahead. */
const F = 1 / Math.tan((75 * Math.PI) / 360);
const ndc = (a: number, depth: number) => (a * F) / depth;

/** The span by brute force: every point of the lamp's circle at least 0.1 m ahead (the camera's near plane). */
function sampled(a: number, depth: number, r: number): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  const n = 160;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const u = -r + (2 * r * i) / n;
      const v = -r + (2 * r * j) / n;
      if (u * u + v * v > r * r || depth + v < 0.1) continue;
      const s = Math.max(-1, Math.min(1, ndc(a + u, depth + v)));
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
  }
  return hi > lo ? [lo, hi] : null;
}

/** Babylon 9.32's span (the light proxy's touching lines, before the fix), for the case that showed the band. */
function babylonSpan(a: number, depth: number, r: number): [number, number] {
  const sinSq = (r * r) / (a * a + depth * depth);
  const cosSq = Math.max(1 - sinSq, 0.01);
  if (!(cosSq > 0.01)) return [-1, 1];
  const ends = [-1, 1].map((s) => {
    const sc = s * Math.sqrt(sinSq * cosSq);
    const ra = cosSq * a + sc * depth;
    const rz = -sc * a + cosSq * depth;
    return Math.max(-1, Math.min(1, (ra * F) / Math.max(rz, 0.01)));
  });
  return [Math.min(...ends), Math.max(...ends)];
}

/** A small seeded random (the same cases every run). */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe('lamp spans for the tile mask', () => {
  it('Babylon\'s span misses the edge of the view for a lamp behind and beside the camera; the exact one holds it', () => {
    // A lamp 2.7 m up and 0.8 m behind, reaching 2.7 m: the camera is just outside its reach; its light falls on the
    // top edge of the view (on the floor at the feet when the lamp is below the view's middle).
    const [a, depth, r] = [2.71, -0.77, 2.71];
    const truth = sampled(a, depth, r)!;
    expect(truth[1]).toBe(1);
    expect(babylonSpan(a, depth, r)[1]).toBeLessThan(0.9);
    const [lo, hi] = lampSpan(a, depth, r, ndc);
    expect(lo).toBeLessThanOrEqual(truth[0] + 1e-3);
    expect(hi).toBe(1);
  });

  it('never misses a part of a lamp\'s reach in front of the camera', () => {
    const rand = rng(20261214);
    let visible = 0;
    for (let k = 0; k < 1500; k++) {
      const r = 0.5 + rand() * 8;
      const a = (rand() * 2 - 1) * 12;
      const depth = (rand() * 2 - 1) * 12;
      const truth = sampled(a, depth, r);
      const [lo, hi] = lampSpan(a, depth, r, ndc);
      if (!truth) continue;
      visible++;
      expect(lo, `lamp ${a}, ${depth}, ${r}`).toBeLessThanOrEqual(truth[0] + 0.02);
      expect(hi, `lamp ${a}, ${depth}, ${r}`).toBeGreaterThanOrEqual(truth[1] - 0.02);
    }
    expect(visible).toBeGreaterThan(500);
  });

  it('keeps a lamp all ahead tight, a camera inside its reach whole, and one all behind off the screen', () => {
    const [lo, hi] = lampSpan(-1.5, 3, 2, ndc);
    const truth = sampled(-1.5, 3, 2)!;
    expect(lo).toBeCloseTo(truth[0], 1);
    expect(hi).toBeCloseTo(truth[1], 1);
    expect(lampSpan(0.5, 0.5, 2, ndc)).toEqual([-1, 1]);
    expect(lampSpan(0.5, -6, 2, ndc)).toEqual([2, 2]);
  });

  it('patches Babylon\'s light proxy shader (the part it replaces is still there)', () => {
    const src = ShaderStore.ShadersStore['lightProxyVertexShader']!;
    expect(src).toContain('vec4 viewPositionSq=');
    expect(src).toContain('projPosition=mix(position.xy,projPosition,greaterThan(cosSq,vec2(0.01)));');
    const fixed = lampProxyShader(src);
    expect(fixed).not.toContain('cosSq');
    expect(fixed).toContain('vec2 lampSpan(float a,float depth,float r,int axis)');
    expect(fixed.indexOf('vec2 lampSpan(')).toBeLessThan(fixed.indexOf('void main(void)'));
    expect(fixed).toMatch(/\n#ifdef RIGHT_HANDED\n/);
    expect(lampProxyShader(fixed)).toBe(fixed);
    expect(lampProxyShader('void main(void) {}')).toBe('void main(void) {}');
    exactLampBounds(ShaderStore.ShadersStore);
    expect(ShaderStore.ShadersStore['lightProxyVertexShader']).toBe(fixed);
  });
});

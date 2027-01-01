import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer';
import { volumetricLightScatteringPixelShader } from '@babylonjs/core/Shaders/volumetricLightScattering.fragment';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SHAFT_SHADER, registerShafts, sunReach } from '../src/game/shaftReach.ts';

/** The sun's shafts: the walk towards the sun begun where it can first find light, the same sum as the engine's 64 steps. */

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const RADIUS = Math.asin(18 / 900);
const W = 256;
const H = 128;
const N = 64;
const DENSITY = 0.9;
const DECAY = 0.965;
const WEIGHT = 0.5;

/** A view looking along `yaw`, `pitch`; the shafts' map of a sun along `toSun` in it (1 on the disc, 0 elsewhere), and where its middle is. */
function view(fov: number, yaw: number, pitch: number, toSun: Vector3) {
  const engine = new NullEngine({ renderWidth: W * 2, renderHeight: H * 2, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
  engines.push(engine);
  const camera = new FreeCamera('c', Vector3.Zero(), new Scene(engine));
  camera.fov = fov;
  camera.rotation.set(pitch, yaw, 0);
  camera.computeWorldMatrix();
  const vp = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix());
  const back = Matrix.Invert(vp);
  const map = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = Vector3.TransformCoordinates(new Vector3(((x + 0.5) / W) * 2 - 1, ((y + 0.5) / H) * 2 - 1, 0.5), back).normalize();
      if (Math.acos(Math.min(1, Vector3.Dot(p, toSun))) <= RADIUS) map[y * W + x] = 1;
    }
  const s = Vector3.TransformCoordinates(toSun.scale(900), vp);
  return { camera, map, sun: { x: s.x * 0.5 + 0.5, y: s.y * 0.5 + 0.5 } };
}
/** The map read as the graphics card does: smoothed, clamped at its edges. */
function read(map: Float32Array, u: number, v: number): number {
  const x = u * W - 0.5;
  const y = v * H - 0.5;
  const at = (i: number, j: number) => map[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))]!;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const f = x - i;
  const g = y - j;
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}
/** The engine's sum (its shader's loop), and the map's reads. */
function engines64(map: Float32Array, u: number, v: number, sun: { x: number; y: number }): [number, number] {
  const dx = ((u - sun.x) / N) * DENSITY;
  const dy = ((v - sun.y) / N) * DENSITY;
  let light = read(map, u, v) * 0.4;
  let fade = 1;
  for (let i = 1; i <= N; i++) {
    light += read(map, u - dx * i, v - dy * i) * 0.4 * fade * WEIGHT;
    fade *= DECAY;
  }
  return [light, N + 1];
}
/** Ours (SHAFT_SHADER's). */
function ours(map: Float32Array, u: number, v: number, sun: { x: number; y: number }, reach: { x: number; y: number }): [number, number] {
  if (!(reach.x > 0)) return [0, 0];
  const px = u - sun.x;
  const py = v - sun.y;
  const away = Math.hypot(px / reach.x, py / reach.y);
  let k = away > 1 ? Math.max(1, Math.ceil(((1 - 1 / away) * N) / DENSITY)) : 0;
  let light = 0;
  let reads = 0;
  if (k < 1) {
    light = read(map, u, v) * 0.4;
    reads++;
    k = 1;
  }
  let fade = DECAY ** (k - 1) * WEIGHT * 0.4;
  for (; k <= N; k++) {
    light += read(map, u - ((px * DENSITY) / N) * k, v - ((py * DENSITY) / N) * k) * fade;
    fade *= DECAY;
    reads++;
  }
  return [light, reads];
}

describe("the sun's shafts, read only where light can be", () => {
  const toSun = new Vector3(0.3, 0.7, 0.6).normalize();
  const yaw = Math.atan2(toSun.x, toSun.z);
  const pitch = -Math.asin(toSun.y);

  it('add up to the same light as 64 reads everywhere, wherever the sun is in the picture', () => {
    let before = 0;
    let after = 0;
    let lit = 0;
    for (const fov of [0.35, 0.9, 1.35])
      for (const [a, b] of [[0, 0], [0.3, 0.1], [-0.6, 0.2], [0.05, 0.55], [0.9, -0.4], [1.02, 0], [0.75, 0.7], [0, 0.47], [0.2, 1.1]] as const) {
        const { camera, map, sun } = view(fov, yaw + a, pitch + b, toSun);
        const reach = sunReach(camera, toSun, RADIUS, H);
        for (let v = 0.5 / 45; v < 1; v += 1 / 45)
          for (let u = 0.5 / 80; u < 1; u += 1 / 80) {
            const [x, n] = engines64(map, u, v, sun);
            const [y, m] = ours(map, u, v, sun, reach);
            expect(Math.abs(x - y), `fov ${fov} view ${a},${b} at ${u.toFixed(3)},${v.toFixed(3)}`).toBeLessThan(1e-6);
            before += n;
            after += m;
            if (x > 0) lit++;
          }
      }
    expect(lit).toBeGreaterThan(5000);
    // (These views have the sun in the picture or beside it.)
    expect(after / before).toBeLessThan(0.2);
  });

  it('read nothing with the sun out of the picture', () => {
    for (const [a, b] of [[Math.PI, 0], [2, 0], [0, 1.9]] as const) expect(sunReach(view(1.2, yaw + a, pitch + b, toSun).camera, toSun, RADIUS, H)).toEqual({ x: 0, y: 0 });
  });

  it("keep everything else the engine's pass does, by its own names", () => {
    const theirs = volumetricLightScatteringPixelShader.shader;
    for (const name of [...theirs.matchAll(/uniform \w+ (\w+);/g)].map((m) => m[1]!)) expect(SHAFT_SHADER, name).toMatch(new RegExp(`uniform \\w+ ${name};`));
    // The picture itself, a tenth brighter, as it always was; the light's own share and its alpha.
    expect(theirs).toContain('(realColor*(1.5-0.4))');
    expect(SHAFT_SHADER).toContain('realColor * (1.5 - 0.4)');
    expect(theirs).toContain('*exposure),realColor.a)');
    expect(SHAFT_SHADER).toContain('vec4(light * exposure, realColor.a)');
    expect(theirs.match(/lightScatteringSampler,tc\)\*0\.4/g)).toHaveLength(2);
  });

  it("stand in for the engine's pass of that name only, and step aside when off", () => {
    const code = () => (EffectWrapper as unknown as { _GetShaderCodeProcessing(n: string): { processCodeAfterIncludes?(n: string, type: string, code: string): string } | undefined })._GetShaderCodeProcessing('sunRays');
    registerShafts('sunRays', true);
    expect(code()!.processCodeAfterIncludes!('sunRays', 'fragment', 'x')).toBe(SHAFT_SHADER);
    expect(code()!.processCodeAfterIncludes!('sunRays', 'vertex', 'x')).toBe('x');
    registerShafts('sunRays', false);
    expect(code()).toBeUndefined();
  });
});

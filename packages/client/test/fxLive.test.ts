import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { frameWay, type FrameWay } from '../src/game/frameFit.ts';
import { GodotVfx, seedVfxDraws, type VfxHandle } from '../src/game/godotVfx.ts';

/**
 * Only the materials of effects that play are brought up to date (EFFECTS-LEFT, docs/perf/2026-12-29-effects-left): at
 * every moment a picture could be drawn, what each visible part's shader is given is what it would be if all of them had
 * been brought up to date that instant: in the very picture an effect begins, wakes, changes its brightness, or the sun,
 * the eye or the graphics change.
 */

const PACKS = ['explosion_fx', 'hit_fx', 'fire_vfx', 'status_fx', 'smoke_fx'];
const realFetch = globalThis.fetch;
let clock = 0;
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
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
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

const effects = (pack: string): string[] => Object.keys((JSON.parse(readFileSync(new URL(`../public/vfx/${pack}.json`, import.meta.url), 'utf8')) as { effects: Record<string, unknown> }).effects).sort();
const ALL = PACKS.flatMap((p) => effects(p).map((e) => [p, e] as const));

function stage(live: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const cam = new FreeCamera('cam', new Vector3(2, 3, -8), scene);
  scene.activeCamera = cam;
  const fx = new GodotVfx(scene);
  fx.quality = 'high';
  (fx as unknown as { live: boolean }).live = live;
  // As the loading screen does: every effect played once out of sight.
  for (const [p, e] of ALL) fx.warm(p, e);
  return { scene, cam, fx, handles: [] as VfxHandle[], set: 0 };
}
type Stage = ReturnType<typeof stage>;

/** What the shader of every part of every playing effect would be given if a picture were drawn now. */
function given(s: Stage): unknown[] {
  const playing = (s.fx as unknown as { playing: { emitters: Map<string, { mesh: { material: ShaderMaterial } }>; props: { mesh: { material: ShaderMaterial } }[] }[] }).playing;
  return playing.flatMap((p) => [...p.emitters.values(), ...p.props].map(({ mesh: { material } }) => {
    const m = material as unknown as { name: string; _floats: Record<string, number>; _vectors3: Record<string, Vector3>; _colors3: Record<string, Color3>; _matrices?: object; _vectors4?: object; _floatsArrays?: object };
    return JSON.stringify([m.name, m._floats, m._vectors3, m._colors3, m._matrices, m._vectors4, m._floatsArrays]);
  }));
}

describe('settings for the effects that play', () => {
  it('are right for all that is drawn, at every moment a picture could be drawn', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const [a, b] = [stage(true), stage(false)];
    let looked = 0;
    const inside = b.fx as unknown as { materials: Map<string, ShaderMaterial>; clock(): number; litNow(): boolean; settle(m: ShaderMaterial, now: number, lit: boolean, way: FrameWay): void };
    const same = (what: string) => {
      for (const m of inside.materials.values()) inside.settle(m, inside.clock(), inside.litNow(), frameWay(b.scene));
      const [x, y] = [given(a), given(b)];
      expect(x.length, what).toBe(y.length);
      x.forEach((v, i) => expect(v, what).toBe(y[i]));
      looked += x.length;
    };
    const both = (what: string, f: (s: Stage) => void) => {
      for (const s of [a, b]) {
        seedVfxDraws(11);
        f(s);
      }
      same(what);
    };
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const picture = () => {
      clock += 16 + rnd() * 20;
      const eye = [rnd() * 40, 2, rnd() * 40] as const;
      both('a picture', (s) => {
        s.cam.position.set(...eye);
        s.cam.computeWorldMatrix();
        s.fx.update(30);
      });
    };
    for (let i = 0; i < 6; i++) picture();
    for (let n = 0; n < 700; n++) {
      const [pack, effect] = ALL[Math.floor(rnd() * ALL.length)]!;
      const at = new Vector3(rnd() * 20, 0, rnd() * 20);
      const [k, gain] = [rnd(), rnd()];
      // Begun before the picture's update or after it: looked at at once, before anything is brought up to date.
      if (k < 0.3) both(`${effect} begins`, (s) => void s.fx.play(pack, effect, at));
      else if (k < 0.4) both(`${effect} dimmed`, (s) => void s.fx.play(pack, effect, at, { gain, fadeIn: 0.3 }));
      else if (k < 0.5) both(`${effect} lasting`, (s) => { const h = s.fx.start(pack, effect, at, gain < 0.3 ? { slow: 0.4 } : gain < 0.6 ? { steady: true } : {}); if (h) s.handles.push(h); });
      else if (k < 0.6) both('one stops', (s) => s.handles.shift()?.stop());
      else if (k < 0.64) both('the sun moves', (s) => (s.fx.setLight(new Vector3(gain, -1, 0.2), new Color3(1, gain, 0.5), new Color3(gain, 0.2, 0.3)), s.fx.update(0)));
      else if (k < 0.68) both('the sun moves, then one begins', (s) => (s.fx.update(0), s.fx.setLight(new Vector3(gain, -1, 0.7), new Color3(gain, 1, 0.5), new Color3(0.1, gain, 0.3)), s.fx.update(0), void s.fx.play(pack, effect, at)));
      else if (k < 0.72) both('the graphics change', (s) => { const c = s.scene.imageProcessingConfiguration; c.exposure = 0.5 + gain; c.contrast = 1 + gain; c.toneMappingEnabled = gain > 0.5; c.applyByPostProcess = gain > 0.25; s.fx.update(0); });
      else picture();
      // Now and then nothing plays for a while.
      if (n % 90 === 89) for (let i = 0; i < 250; i++) for (const s of [a, b]) { if (!i) s.handles.splice(0).forEach((h) => h.stop()); s.fx.update(50); }
    }
    expect(looked).toBeGreaterThan(20000);
  });

  it('are set for those alone', () => {
    const s = stage(true);
    const count = (s.fx as unknown as { materials: Map<string, unknown> }).materials.size;
    expect(count).toBeGreaterThan(100);
    s.fx.play('explosion_fx', effects('explosion_fx')[0]!, Vector3.Zero());
    const parts = given(s).length;
    const settle = vi.spyOn(s.fx as unknown as { settle(): void }, 'settle');
    s.fx.update(30);
    expect(settle.mock.calls.length).toBeLessThanOrEqual(parts);
  });
});

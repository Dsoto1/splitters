import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { AlphaState } from '@babylonjs/core/States/alphaCullingState';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ZONE_KINDS, type ZoneSnapshot } from '@tiletrigger/shared';
import { GodotVfx } from '../src/game/godotVfx.ts';
import { ImpactVisuals, VEHICLE_SMOKE } from '../src/game/impactVisuals.ts';
import { PatchFires } from '../src/game/patchFire.ts';
import type { Splats } from '../src/game/splatDecals.ts';
import { ZoneVisuals } from '../src/game/arsenalVisuals.ts';
import { type BlendState, SMOKE_EFFECTS, hidesShading, isFireEffect, isHidingShading, registerCombineShader, shadesPictureOf } from '../src/game/shadingVeil.ts';

/** SMOKE-SEE-THROUGH: which effects take what they cover out of High's corner shading, and that nothing else does. */

type Pick = { pack: string; effect: string };
const picks = new Map<string, Pick>();
const walk = (v: unknown): void => {
  if (!v || typeof v !== 'object') return;
  const p = v as Partial<Pick>;
  if (typeof p.pack === 'string' && typeof p.effect === 'string') picks.set(`${p.pack}/${p.effect}`, p as Pick);
  for (const x of Object.values(v)) walk(x);
};
walk(JSON.parse(readFileSync(new URL('../../../content/vfx.json', import.meta.url), 'utf8')).map);

const realFetch = globalThis.fetch;
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    if (!existsSync(file)) return { ok: false, json: async () => null } as unknown as Response;
    return { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } as unknown as Response;
  }) as typeof fetch;
  await GodotVfx.preload(...new Set([...picks.values()].map((p) => p.pack)));
});
afterAll(() => {
  globalThis.fetch = realFetch;
});

// The soft picture is drawn on a canvas: a do-nothing one under Node.
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function world(): { engine: NullEngine; scene: Scene; camera: FreeCamera } {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 1, -5), scene);
  scene.activeCamera = camera;
  return { engine, scene, camera };
}
const markedIn = (scene: Scene): string[] => scene.materials.filter((m) => isHidingShading(m)).map((m) => m.name);

describe('what hides the corner shading behind it (SMOKE-SEE-THROUGH)', () => {
  it("of the pack effects, only the smoke column's and the poison cloud's: no fire, no blast", () => {
    const played: string[] = [];
    const effects = new Set<string>();
    for (const [key, p] of picks) {
      // (A world each: only so many effects play at once.)
      const { scene } = world();
      if (!new GodotVfx(scene).play(p.pack, p.effect, Vector3.Zero(), { scale: 1 })) continue;
      played.push(key);
      for (const n of markedIn(scene)) effects.add(n.replace(/^gv_/, '').split('/', 2).join('/'));
    }
    // (Every kind of blast and fire was really made.)
    expect(played).toEqual(expect.arrayContaining(['explosion_fx/vfx_ground_explosion_04', 'explosion_fx/vfx_nuke_explosion_01', 'fire_vfx/fire_09', 'fire_vfx/fire_05', 'flame_fx/vfx_basic_bonfire', 'smoke_fx/smoke_thin_vfx_01', 'poison_fx/poison_cloud_vfx_01']));
    expect([...effects].sort()).toEqual(['poison_fx/poison_cloud_vfx_01', 'smoke_fx/smoke_thin_vfx_01']);
  });

  it('with the trial on (?perfon=fireshade), every blast and fire too: their blended parts, and burning patches', () => {
    const g = globalThis as { location?: unknown };
    const had = Object.getOwnPropertyDescriptor(globalThis, 'location');
    Object.defineProperty(globalThis, 'location', { value: { search: '?test=1&perfon=fireshade' }, configurable: true });
    try {
      expect(g.location).toBeTruthy();
      for (const p of picks.values()) {
        const { scene } = world();
        if (!new GodotVfx(scene).play(p.pack, p.effect, Vector3.Zero(), { scale: 1 })) continue;
        const own = scene.materials.filter((m) => m.name.startsWith(`gv_${p.pack}/${p.effect}/`));
        expect(own.length, p.effect).toBeGreaterThan(0);
        const fire = isFireEffect(`${p.pack}/${p.effect}`);
        const smoke = SMOKE_EFFECTS.has(`${p.pack}/${p.effect}`);
        expect([p.effect, own.every((m) => isHidingShading(m))]).toEqual([p.effect, fire || smoke]);
      }
      const { scene } = world();
      (new PatchFires(scene, { burn: () => {} } as unknown as Splats) as unknown as { makeCards(): void }).makeCards();
      expect(markedIn(scene).sort()).toEqual(['patchCoreMat', 'patchEmberMat', 'patchFlameMat', 'patchSmokeMat']);
    } finally {
      if (had) Object.defineProperty(globalThis, 'location', had);
      else delete g.location;
    }
  });

  it("of the ground hazards, the smoke grenade's cloud and the toxic cloud", () => {
    for (const [i, kind] of ZONE_KINDS.entries()) {
      const { scene } = world();
      const zones = new ZoneVisuals(scene);
      zones.apply([[i, 0, 0, 0, 4, 10] as unknown as ZoneSnapshot], 0);
      expect([kind, markedIn(scene).length > 0]).toEqual([kind, kind === 'smoke' || kind === 'toxic']);
    }
  });

  it("a damaged vehicle's light smoke, not dust or sparks", () => {
    const { scene } = world();
    const impacts = new ImpactVisuals(scene, () => null);
    impacts.puff({ x: 0, y: 1, z: 0 }, '#8c8884', 1, 1, 1);
    impacts.smoke({ x: 0, y: 2, z: 0 }, VEHICLE_SMOKE, 1, 1.8, 1.6);
    expect(markedIn(scene)).toEqual([`smoke_${VEHICLE_SMOKE}`]);
  });
});

describe('how it is taken out', () => {
  /** A marked material drawn once: the blend rule the graphics card gets (source, target; colour then alpha). */
  function drawn(setUp: (w: ReturnType<typeof world>, m: StandardMaterial) => void): unknown[] {
    const w = world();
    const state = new AlphaState(false);
    const blend = w.engine as unknown as BlendState & { _alphaState: AlphaState };
    blend._alphaState = state as never;
    const m = hidesShading(new StandardMaterial('smoke', w.scene));
    m.alphaMode = Constants.ALPHA_COMBINE;
    shadesPictureOf(w.scene, w.camera);
    w.engine.currentRenderPassId = w.camera.renderPassId;
    setUp(w, m);
    state.setAlphaBlendFunctionParameters(770, 771, 1, 1);
    (m as Material).onBindObservable.notifyObservers(null as never);
    return (state as unknown as { _blendFunctionParameters: unknown[] })._blendFunctionParameters.slice(0, 4);
  }
  const AS_EVER = [770, 771, 1, 1];

  it('its colour mixed as ever, its cover out of the alpha', () => {
    expect(drawn(() => {})).toEqual([770, 771, 0, 771]);
  });
  it('as ever where no corner shading is drawn (Low, Medium, a split screen), in a mirror and in added light', () => {
    expect(drawn(({ scene }) => shadesPictureOf(scene, null))).toEqual(AS_EVER);
    expect(drawn(({ engine }) => (engine.currentRenderPassId += 1000))).toEqual(AS_EVER);
    expect(drawn(({ scene }) => (scene.activeCamera = new FreeCamera('scope', Vector3.Zero(), scene)))).toEqual(AS_EVER);
    expect(drawn((_w, m) => (m.alphaMode = Constants.ALPHA_ADD))).toEqual(AS_EVER);
  });
  it("the last step's shader is ours, and Babylon's own does not take its place", async () => {
    registerCombineShader();
    await import('@babylonjs/core/Shaders/ssaoCombine.fragment');
    expect(ShaderStore.ShadersStore.ssaoCombinePixelShader).toContain('clamp(scene.a, 0.0, 1.0)');
  });
});

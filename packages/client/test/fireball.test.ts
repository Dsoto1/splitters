import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { GodotVfx } from '../src/game/godotVfx.ts';
import { explosionFor, fireballColors } from '../src/game/fxMap.ts';
import { GameView } from '../src/game/view.ts';
import { isHidingShading } from '../src/game/shadingVeil.ts';

/**
 * A vehicle's blast (docs/LOOK.md, "A vehicle's blast"): its core is a ball of fire, not the pack's one flat white, which
 * covered 44 % of the screen nearly white from 5 m away with Reduce flashing off.
 */
const realFetch = globalThis.fetch;
const engine = new NullEngine();
beforeAll(async () => {
  globalThis.fetch = (async (url: string) => {
    const file = new URL(`../public/vfx/${String(url).split('/').pop()!.split('?')[0]!}`, import.meta.url);
    return existsSync(file) ? { ok: true, json: async () => JSON.parse(readFileSync(file, 'utf8')) } : { ok: false, json: async () => null };
  }) as unknown as typeof fetch;
  await GodotVfx.preload('explosion_fx');
});
afterAll(() => {
  globalThis.fetch = realFetch;
  engine.dispose();
});

function world() {
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('cam', new Vector3(0, 2, -4), scene);
  const vfx = new GodotVfx(scene);
  const materials = (vfx as unknown as { materials: Map<string, ShaderMaterial> }).materials;
  return { vfx, materials, core: () => [...materials].filter(([k]) => k.includes('/Core')).map(([, m]) => (m.shaderPath as { fragment: string }).fragment) };
}
const blast = (vfx: GodotVfx, fx: ReturnType<typeof explosionFor>) => vfx.play(fx.pack, fx.effect, Vector3.Zero(), { blast: true, ...(fx.colors ? { colors: fx.colors } : {}) });
const vehicle = explosionFor(undefined, 'vehicle', () => undefined);

describe("a vehicle's blast", () => {
  it('has a ball of fire for its core, and none of it lets corner shading through', () => {
    const { vfx, materials, core } = world();
    expect(blast(vfx, vehicle)).toBe(true);
    expect(core()).toEqual(['gv_explosion_fireball']);
    const covering = [...materials.values()].filter((m) => m.alphaMode === 2);
    expect(covering.length).toBeGreaterThan(2);
    for (const m of covering) expect(isHidingShading(m), m.name).toBe(true);
  });

  it('draws as many pieces as the pack’s', () => {
    const count = (fx: typeof vehicle) => {
      const { vfx, materials } = world();
      blast(vfx, fx);
      return materials.size;
    };
    expect(count(vehicle)).toBe(count({ ...vehicle, colors: undefined }));
  });

  it('and the tank’s shell are the only ones: a grenade and a rocket keep theirs', () => {
    const shell = world();
    blast(shell.vfx, explosionFor('core.tank_cannon', null, () => undefined));
    expect(shell.core()).toEqual(['gv_explosion_fireball']);
    const { vfx, core } = world();
    blast(vfx, explosionFor(undefined, null, () => undefined));
    blast(vfx, explosionFor(undefined, 'rocket', () => undefined));
    expect(new Set(core())).toEqual(new Set(['gv_explosion_core']));
  });

  it('is built while the match loads, not by the first wreck', () => {
    const { vfx, materials, core } = world();
    expect(fireballColors(vehicle.pack, vehicle.effect)).toEqual(vehicle.colors);
    const end = vfx.warm(vehicle.pack, vehicle.effect, true);
    expect(core().sort()).toEqual(['gv_explosion_core', 'gv_explosion_fireball']);
    expect([...materials.values()].map((m) => (m.shaderPath as { fragment: string }).fragment)).toContain('gv_smoke_trail_soft');
    end!();
    expect(vfx.count).toBe(0);
  });

  it('has its embers trail their smoke: none stands on the spot in a grey clump', () => {
    const { vfx, materials } = world();
    blast(vfx, vehicle);
    const p = (vfx as unknown as { playing: { emitters: Map<string, { sub?: { emitter: unknown } }>; started: Set<string> }[] }).playing[0]!;
    expect(p.emitters.get('Bits')!.sub?.emitter).toBe(p.emitters.get('BitsTrail'));
    expect(p.started.has('BitsTrail')).toBe(false);
    const trail = [...materials].find(([k]) => k.includes('/BitsTrail'))![1];
    expect((trail.shaderPath as { fragment: string }).fragment).toBe('gv_smoke_trail_soft');
  });

  it('and so do the embers of every other blast, in no more pieces', () => {
    const effects = new Map(['grenade', 'rocket', 'orb', 'disc', 'barrel', 'trap', 'air'].map((k) => [k, explosionFor(undefined, k, () => undefined)] as const));
    for (const [kind, fx] of effects) {
      const { vfx, materials } = world();
      blast(vfx, fx);
      const p = (vfx as unknown as { playing: { emitters: Map<string, { sub?: { emitter: unknown } }>; started: Set<string> }[] }).playing[0]!;
      expect(p.emitters.has('BitsTrail'), kind).toBe(true);
      expect(p.emitters.get('Bits')!.sub?.emitter, kind).toBe(p.emitters.get('BitsTrail'));
      expect(p.started.has('BitsTrail'), kind).toBe(false);
      // Soft, not cut out: hard grey flakes flew behind the embers.
      expect(([...materials].find(([k]) => k.includes('/BitsTrail'))![1].shaderPath as { fragment: string }).fragment, kind).toBe('gv_smoke_trail_soft');
    }
  });

  it('has no plain glowing balls over it, and has them where the pack does not play', () => {
    // They hid the fire behind flat white and yellow: 30 % of the screen nearly white from 5 m away on Medium.
    const balls = (played: boolean) => {
      const nothing = () => undefined;
      const view = {
        scene: new Scene(engine),
        effects: [] as { mesh: { name: string } }[],
        blastFx: () => played,
        blastStrength: () => 1,
        eyeTo: () => 5,
        softDust: nothing,
        debris: nothing,
        blastMarks: { blast: nothing },
        flashLights: { blast: nothing },
        impacts: { sparkBurst: nothing, puff: nothing, smoke: nothing },
      };
      GameView.prototype.vehicleExplosion.call(view as unknown as GameView, { x: 0, y: 0, z: 0 }, 5);
      return view.effects.map((e) => e.mesh.name).filter((n) => n !== 'boomRing');
    };
    expect(balls(true)).toEqual([]);
    expect(balls(false).length).toBeGreaterThanOrEqual(7);
  });
});

import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/pbrClusteredLightingFunctions';
import { RailLights, patchLamps, railFunctions, railLamps, railLightOn, railSources } from '../src/game/railLight.ts';
import { LAMP_INCLUDES, lampsPerView } from '../src/game/clusteredLights.ts';

describe('RAIL-LIGHT in the lamps\' shaders', () => {
  it('both lamp functions ask for the rail light of every lamp they read, once, and keep the views\' own tiles', () => {
    const store = Object.fromEntries(['clusteredLightingFunctions', ...LAMP_INCLUDES].map((n) => [n, ShaderStore.IncludesShadersStore[n]!]));
    const fns = railFunctions(store.clusteredLightingFunctions!);
    expect(fns.match(/ClusteredLight railLit\(/g)?.length).toBe(1);
    expect(railFunctions(fns)).toBe(fns);
    const std = railLamps(store.lightsFragmentFunctions!, 'vPositionW');
    const pbr = railLamps(store.pbrClusteredLightingFunctions!, 'posW');
    for (const [s, p] of [[std, 'vPositionW'], [pbr, 'posW']] as const) {
      expect(s.match(/railLit\(/g)?.length).toBe(1);
      expect(s).toContain(`),${p});`);
      expect(railLamps(s, p)).toBe(s);
    }
    // PBR's own falloff is left out for them, and their mark off before the roughness reads it.
    expect(pbr).toContain('if(light.vLightSpecular.a<0.){preInfo.attenuation=1.;light.vLightSpecular.a=0.;}');
    expect(pbr.indexOf('preInfo.attenuation=1.;light')).toBeGreaterThan(pbr.lastIndexOf('computeDirectionalLightFalloff('));
    lampsPerView(store);
    expect(railLamps(store.lightsFragmentFunctions!, 'vPositionW')).toContain('railLit(');
    patchLamps();
    expect(ShaderStore.IncludesShadersStore.clusteredLightingFunctions).toContain('railSeen(');
  });
});

describe('RAIL-LIGHT without lamps (Low on a phone): a sheet on what the light falls on', () => {
  const setUp = () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const gun = new TransformNode('gun', scene);
    gun.position.set(0, 1.4, 0);
    railLightOn(gun, 0.05, false);
    const lights = new RailLights(scene);
    // A wall 5 m ahead, the ground at 0.
    lights.cast = (o, d, max) => {
      const wall = d.z > 0 ? (5 - o.z) / d.z : Infinity;
      const ground = d.y < 0 ? -o.y / d.y : Infinity;
      const t = Math.min(wall, ground);
      return t <= max ? t : null;
    };
    return { engine, scene, gun, lights };
  };

  it('it lies on the wall and the ground just this side of them, brightest in the middle, and goes with the gun', () => {
    const { engine, scene, gun, lights } = setUp();
    for (let k = 0; k < 40; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
    const sheet = scene.meshes.find((m) => m.name === 'rail_sheet')!;
    expect(sheet.isEnabled()).toBe(true);
    const pos = sheet.getVerticesData('position')!;
    const col = sheet.getVerticesData('color')!;
    let most = 0;
    let at = 0;
    for (let i = 0; i < pos.length / 3; i++) {
      if (col[i * 4 + 3]! > most) [most, at] = [col[i * 4 + 3]!, i];
      if (col[i * 4 + 3]! <= 0) continue;
      expect(pos[i * 3 + 2]! < 5 && pos[i * 3 + 1]! > 0).toBe(true);
      expect(Math.min(5 - pos[i * 3 + 2]!, pos[i * 3 + 1]!)).toBeLessThan(0.05);
    }
    expect(Math.hypot(pos[at * 3]!, pos[at * 3 + 1]! - 1.4)).toBeLessThan(0.5);
    expect(lights.stats.lit).toBe(1);
    // The gun is put away: the light goes out over a moment.
    gun.setEnabled(false);
    lights.update([{ x: 0, y: 1.6, z: 0 }], 41 / 60);
    expect(sheet.isEnabled()).toBe(true);
    for (let k = 42; k < 80; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
    expect(sheet.isEnabled()).toBe(false);
    lights.dispose();
    gun.dispose();
    expect(railSources.size).toBe(0);
    engine.dispose();
  });

  it('in clear air no beam is seen, in smoke a cone, no longer than to the wall; somebody else\'s lens is a steady point', () => {
    const { engine, scene, gun, lights } = setUp();
    for (let k = 0; k < 60; k++) lights.update([{ x: 0.5, y: 1.6, z: 4 }], k / 60);
    const cone = scene.meshes.find((m) => m.name === 'rail_cone')!;
    const lens = scene.meshes.find((m) => m.name === 'rail_lens')!;
    expect([cone.isEnabled(), lens.isEnabled()]).toEqual([false, true]);
    lights.haze = () => 1;
    lights.update([{ x: 0.5, y: 1.6, z: 4 }], 61 / 60);
    expect(cone.isEnabled()).toBe(true);
    expect(cone.scaling.z).toBeLessThanOrEqual(5);
    lights.dispose();
    gun.dispose();
    engine.dispose();
  });
});

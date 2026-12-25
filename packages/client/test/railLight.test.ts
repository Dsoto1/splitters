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
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { LAMP_INCLUDES, lampsPerView } from '../src/game/clusteredLights.ts';
import { RAIL, RAIL_CELLS, RAIL_ROWS, RAIL_TEXELS } from '../src/game/railLightPlan.ts';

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

describe('RAIL-LIGHT in the map\'s lamps', () => {
  it('its place in the lamps\' table: a spotlight marked with its beam, and the rays in the rows after the lamps\'', () => {
    const engine = new NullEngine();
    // (Babylon asks for WebGL 2 with float targets; the null engine has neither, and only the table matters here.)
    (ClusteredLightContainer as unknown as { _GetEngineBatchSize: () => number })._GetEngineBatchSize = () => 8;
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const lights = new RailLights(scene);
    const lamps = new ClusteredLightContainer('lamps', [], scene);
    const table = lamps as unknown as { _lightDataBuffer: Float32Array; railBuffer?: Float32Array; railBase?: number };
    expect(table._lightDataBuffer).toBe(table.railBuffer);
    expect(table._lightDataBuffer.length).toBe(20 * (8 + RAIL_ROWS));
    const gun = new TransformNode('gun', scene);
    gun.position.set(0, 1.4, 0);
    railLightOn(gun, 0.05, true);
    lights.host = () => lamps;
    lights.room = () => 4;
    lights.cast = (o, d, max, n) => (n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (5 - o.z) / d.z <= max ? (5 - o.z) / d.z : null);
    for (let k = 0; k < 40; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
    expect(lights.stats.lit).toBe(1);
    const mine = lamps.lights.filter((l) => l.radius < 0);
    expect(mine.map((l) => l.radius)).toEqual([-1]);
    expect(mine[0]!.intensity).toBeGreaterThan(0.5);
    // The rays: 1 / 5 m all over the first beam's part, after the lamps' own rows.
    expect(table.railBase).toBe(160);
    expect(table._lightDataBuffer[160 + (5 * RAIL.grid + 5) * RAIL_TEXELS * 4]).toBeCloseTo(1 / 4.95, 2);
    expect(scene.meshes.some((m) => m.name === 'rail_sheet')).toBe(false);
    // A door shuts a metre ahead of a gun held still: a second later the light has turned itself down (Reduce flashing is on
    // here: it takes its time), though its rays go out only every sixth frame.
    let k = 40;
    const run = (frames: number) => {
      for (const end = k + frames; k < end; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
      return mine[0]!.intensity;
    };
    const open = run(1);
    lights.cast = (o, d, max, n) => (n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (1 - o.z) / d.z <= max ? (1 - o.z) / d.z : null);
    const soon = run(75);
    const last = run(200);
    expect(last).toBeLessThan(open * 0.8);
    expect(soon - last).toBeLessThan(0.1 * (open - last));
    gun.dispose();
    for (const end = k + 40; k < end; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
    expect(lamps.lights.every((l) => l.intensity === 0 && l.radius === 0)).toBe(true);
    lights.dispose();
    engine.dispose();
  });
});

describe('RAIL-LIGHT: rays in turns', () => {
  it('four lights on one page: no more than a few beams\' rays in a frame, every beam soon its turn, and each looks where its gun looks at once', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const guns = [0, 1, 2, 3].map((x) => {
      const gun = new TransformNode(`gun${x}`, scene);
      gun.position.set(x, 1.4, 0);
      railLightOn(gun, 0.05, true);
      return gun;
    });
    const lights = new RailLights(scene);
    let from = new Set<number>();
    lights.cast = (o, d, max, n) => (from.add(Math.round(o.x)), n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (5 - o.z) / d.z <= max ? (5 - o.z) / d.z : null);
    const eyes = guns.map((g) => ({ x: g.position.x, y: 1.6, z: 0 }));
    for (let k = 0; k < 30; k++) lights.update(eyes, k / 60);
    expect(lights.stats.lit).toBe(4);
    const turns: number[][] = [];
    for (let k = 30; k < 38; k++) {
      from = new Set();
      guns.forEach((g) => (g.position.y += 0.03));
      lights.update(eyes, k / 60);
      turns.push([...from]);
      expect(lights.stats.rays).toBeLessThanOrEqual(RAIL.casts.high * (RAIL_CELLS + RAIL.edges));
    }
    expect(Math.max(...turns.map((t) => t.length))).toBeLessThanOrEqual(RAIL.casts.high);
    for (let k = 0; k + 4 <= turns.length; k += 4) expect(new Set(turns.slice(k, k + 4).flat()).size).toBe(4);
    // Held still, each only now and then, and one that turns on the spot shines where it looks before its rays are out again.
    let sent = 0;
    for (let k = 38; k < 62; k++) {
      from = new Set();
      lights.update(eyes, k / 60);
      sent += from.size;
    }
    expect(sent).toBeLessThanOrEqual(4 * (24 / RAIL.waits.still + 1));
    lights.dispose();
    guns.forEach((g) => g.dispose());
    engine.dispose();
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
    lights.cast = (o, d, max, n) => {
      const wall = d.z > 0 ? (5 - o.z) / d.z : Infinity;
      const ground = d.y < 0 ? -o.y / d.y : Infinity;
      const t = Math.min(wall, ground);
      if (n) Object.assign(n, wall < ground ? { x: 0, y: 0, z: -1 } : { x: 0, y: 1, z: 0 });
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
    for (const i of new Set(Array.from(sheet.getIndices()!).filter((_, k, all) => all.slice(k - (k % 3), k - (k % 3) + 3).some((v) => v > 0)))) {
      if (col[i * 4]! > most) [most, at] = [col[i * 4]!, i];
      if (col[i * 4]! <= 0) continue;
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

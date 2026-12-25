import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/pbrClusteredLightingFunctions';
import { RAIL_DEFINE, RailLights, patchLamps, railFunctions, railLamps } from '../src/game/railLight.ts';
import { railLightAt, railSources, type RailOwner } from '../src/game/railSources.ts';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { LAMP_INCLUDES, lampsPerView } from '../src/game/clusteredLights.ts';
import { loadGraphicsQuality } from '../src/game/graphicsSettings.ts';
import { RAIL, RAIL_CELLS, RAIL_ROWS, RAIL_TEXELS } from '../src/game/railLightPlan.ts';

/** Fighter `slot`'s. */
const of = (slot: number, more: Partial<RailOwner> = {}): RailOwner => ({ slot: () => slot, ...more });
/** `source` as GLSL reads it with `defined` set: the other branches gone. */
const read = (source: string, defined: string[]): string => {
  const on: boolean[] = [true];
  return source
    .split('\n')
    .filter((l) => {
      const m = /^#(ifdef|else|endif)\s*(\w*)/.exec(l);
      if (m?.[1] === 'ifdef' && m[2] === RAIL_DEFINE) return (on.push(defined.includes(RAIL_DEFINE)), false);
      if (on.length > 1 && m?.[1] === 'else') return ((on[on.length - 1] = !on[on.length - 1]), false);
      if (on.length > 1 && m?.[1] === 'endif') return (on.pop(), false);
      return on.every(Boolean);
    })
    .join('');
};

describe('RAIL-LIGHT in the lamps\' shaders', () => {
  it('both lamp functions ask for the rail light of every lamp they read, once, and keep the views\' own tiles', () => {
    const store = Object.fromEntries(['clusteredLightingFunctions', ...LAMP_INCLUDES].map((n) => [n, ShaderStore.IncludesShadersStore[n]!]));
    const fns = railFunctions(store.clusteredLightingFunctions!);
    expect(fns.match(/ClusteredLight railLit\(/g)?.length).toBe(1);
    expect(railFunctions(fns)).toBe(fns);
    const std = railLamps(store.lightsFragmentFunctions!, 'vPositionW', 'viewDirectionW');
    const pbr = railLamps(store.pbrClusteredLightingFunctions!, 'posW', 'V');
    for (const [s, p, v] of [[std, 'vPositionW', 'viewDirectionW'], [pbr, 'posW', 'V']] as const) {
      expect(s.match(/railLit\(/g)?.length).toBe(1);
      expect(s).toContain(`),${p},${v});`);
      expect(railLamps(s, p, v)).toBe(s);
    }
    // PBR's own falloff is left out for them, and their mark off before the roughness reads it.
    expect(pbr).toContain('if(light.vLightSpecular.a<0.){preInfo.attenuation=1.;light.vLightSpecular.a=0.;}');
    expect(pbr.indexOf('preInfo.attenuation=1.;light')).toBeGreaterThan(pbr.lastIndexOf('computeDirectionalLightFalloff('));
    // Nobody in the match carries one: letter for letter the shaders there were. With one, every lamp read goes through it.
    for (const [was, now] of [[store.clusteredLightingFunctions, fns], [store.lightsFragmentFunctions, std], [store.pbrClusteredLightingFunctions, pbr]] as const) {
      expect(read(now, [])).toBe(was!.split('\n').join(''));
      expect(read(now, [RAIL_DEFINE])).toContain('railLit(');
    }
    lampsPerView(store);
    expect(railLamps(store.lightsFragmentFunctions!, 'vPositionW', 'viewDirectionW')).toContain('railLit(');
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
    const table = lamps as unknown as { _lightDataBuffer: Float32Array; railBuffer?: Float32Array; railBase?: number; prepareLightSpecificDefines(d: Record<string, unknown>, i: number): void };
    const defined = () => {
      const d: Record<string, unknown> = {};
      table.prepareLightSpecificDefines(d, 0);
      return d[RAIL_DEFINE];
    };
    const gun = new TransformNode('gun', scene);
    gun.position.set(0, 1.4, 0);
    railLightAt(gun, 0.05, true, of(0));
    lights.host = () => lamps;
    lights.room = () => 4;
    // Nobody in the match carries one: the table and the shaders are as ever, no lamp more.
    expect([table._lightDataBuffer.length, table.railBuffer, defined(), lamps.lights.length, lights.reserved]).toEqual([20 * 8, undefined, undefined, 0, 0]);
    lights.join();
    expect(table._lightDataBuffer).toBe(table.railBuffer);
    expect(table._lightDataBuffer.length).toBe(20 * (8 + RAIL_ROWS));
    expect([defined(), lamps.lights.length, lights.reserved]).toEqual([true, 4, 4]);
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
    // The next map, which nobody brings one to: as if none had been.
    lights.leave();
    expect([defined(), lamps.lights.length, lights.reserved]).toEqual([undefined, 0, 0]);
    lights.dispose();
    engine.dispose();
  });

  it('a material that knew the lamps before somebody brought one is told, and told again when they are gone', () => {
    const engine = new NullEngine();
    (ClusteredLightContainer as unknown as { _GetEngineBatchSize: () => number })._GetEngineBatchSize = () => 8;
    const scene = new Scene(engine);
    const lights = new RailLights(scene);
    const lamps = new ClusteredLightContainer('lamps', [], scene);
    lights.host = () => lamps;
    lights.room = () => 4;
    const d = new MaterialDefines() as MaterialDefines & Record<string, unknown>;
    const says = () => {
      lamps.prepareLightSpecificDefines(d, 0);
      return d.toString().includes(`#define ${RAIL_DEFINE}\n`);
    };
    says();
    d.rebuild();
    expect([says(), RAIL_DEFINE in d]).toEqual([false, false]);
    lights.join();
    expect(says()).toBe(true);
    lights.leave();
    expect(says()).toBe(false);
    lights.dispose();
    engine.dispose();
  });

  it('a map without lamps gets a container for it, for it alone; without room for a lamp more, or where none can be made, it is drawn as a sheet', () => {
    const engine = new NullEngine();
    (ClusteredLightContainer as unknown as { _GetEngineBatchSize: () => number })._GetEngineBatchSize = () => 8;
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const gun = new TransformNode('gun', scene);
    gun.position.set(0, 1.4, 0);
    railLightAt(gun, 0.05, true, of(0));
    const seen = (o: { lamps?: boolean; room?: number; can?: boolean }) => {
      const lights = new RailLights(scene);
      let made = o.lamps ? new ClusteredLightContainer('lamps', [], scene) : null;
      let asked = 0;
      lights.host = () => made;
      lights.make = () => (asked++, o.can === false ? null : (made = new ClusteredLightContainer('lamps', [], scene)));
      lights.room = () => o.room ?? 4;
      lights.cast = (at, d, max, n) => (n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (5 - at.z) / d.z <= max ? (5 - at.z) / d.z : null);
      lights.join();
      for (let k = 0; k < 40; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
      const out = { asked, alone: lights.alone, lamp: made?.lights.some((l) => l.intensity > 0) ?? false, sheet: scene.meshes.some((m) => m.name === 'rail_sheet' && m.isEnabled()) };
      lights.leave();
      expect(lights.alone).toBe(false);
      lights.dispose();
      made?.dispose();
      return out;
    };
    expect(seen({ lamps: true })).toEqual({ asked: 0, alone: false, lamp: true, sheet: false });
    expect(seen({})).toEqual({ asked: 1, alone: true, lamp: true, sheet: false });
    expect(seen({ can: false })).toEqual({ asked: 1, alone: false, lamp: false, sheet: true });
    expect(seen({ lamps: true, room: 0 })).toEqual({ asked: 0, alone: false, lamp: false, sheet: true });
    gun.dispose();
    engine.dispose();
  });

  it('Options → Room lights puts the map\'s lamps out, not this: a sheet until they shine again', () => {
    const engine = new NullEngine();
    (ClusteredLightContainer as unknown as { _GetEngineBatchSize: () => number })._GetEngineBatchSize = () => 8;
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const gun = new TransformNode('gun', scene);
    gun.position.set(0, 1.4, 0);
    railLightAt(gun, 0.05, true, of(0));
    const lamps = new ClusteredLightContainer('lamps', [], scene);
    const lights = new RailLights(scene);
    lights.host = () => lamps;
    lights.room = () => 4;
    lights.cast = (at, d, max, n) => (n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (5 - at.z) / d.z <= max ? (5 - at.z) / d.z : null);
    lights.join();
    let k = 0;
    const seen = () => {
      for (const end = k + 40; k < end; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
      return { lit: lights.stats.lit, lamp: lamps.lights.filter((l) => l.intensity > 0).length, sheet: scene.meshes.some((m) => m.name === 'rail_sheet' && m.isEnabled()) };
    };
    expect(seen()).toEqual({ lit: 1, lamp: 1, sheet: false });
    lamps.setEnabled(false);
    expect(seen()).toEqual({ lit: 1, lamp: 0, sheet: true });
    lamps.setEnabled(true);
    expect(seen()).toEqual({ lit: 1, lamp: 1, sheet: false });
    lights.dispose();
    gun.dispose();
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
      railLightAt(gun, 0.05, true, of(x));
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
  const setUp = (owner = of(1)) => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const gun = new TransformNode('gun', scene);
    gun.position.set(0, 1.4, 0);
    railLightAt(gun, 0.05, false, owner);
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
    for (let k = 42; k < 120; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
    expect(sheet.isEnabled()).toBe(false);
    lights.dispose();
    gun.dispose();
    expect(railSources.size).toBe(0);
    engine.dispose();
  });

  it('in clear air no beam is seen, in smoke a cone, no longer than to the wall; somebody else\'s lens is a steady point', () => {
    const { engine, scene, gun, lights } = setUp();
    for (let k = 0; k < 60; k++) lights.update([{ x: 0.5, y: 1.6, z: 4 }], k / 60);
    const lens = scene.meshes.find((m) => m.name === 'rail_lens')!;
    expect([scene.meshes.some((m) => m.name === 'rail_cone'), lens.isEnabled()]).toEqual([false, true]);
    const clear = lens.visibility;
    lights.haze = () => 1;
    lights.update([{ x: 0.5, y: 1.6, z: 4 }], 61 / 60);
    const cone = scene.meshes.find((m) => m.name === 'rail_cone')!;
    expect(cone.isEnabled()).toBe(true);
    expect(lens.visibility).toBeLessThan(clear);
    expect(cone.scaling.z).toBeLessThanOrEqual(5);
    lights.dispose();
    gun.dispose();
    engine.dispose();
  });

  it('where a lamp of the map shines already, or a phone\'s brighter sky, it adds less (it can only multiply what it finds); a lamp behind a wall counts for nothing', () => {
    const brightest = (lamp: { x: number; z: number } | null, fill = 0) => {
      const { engine, scene, gun, lights } = setUp();
      const lamps: PointLight[] = [];
      if (lamp) {
        const l = new PointLight('lamp', new Vector3(lamp.x, 2, lamp.z), scene);
        l.intensity = 1;
        l.range = 8;
        lamps.push(l);
      }
      // (A map with lamps, and a light that turned up in the middle of the match: nobody told the lamps.)
      lights.host = () => ({ lights: lamps, isDisposed: () => false, isEnabled: () => true }) as unknown as ClusteredLightContainer;
      lights.fill = () => fill;
      for (let k = 0; k < 90; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 60);
      const sheet = scene.meshes.find((m) => m.name === 'rail_sheet')!;
      const col = sheet.getVerticesData('color')!;
      const most = Math.max(...Array.from(new Set(Array.from(sheet.getIndices()!))).filter((i) => i > 0).map((i) => col[i * 4]!));
      lights.dispose();
      gun.dispose();
      engine.dispose();
      return most;
    };
    const dark = brightest(null);
    expect(brightest({ x: 1, z: 3 })).toBeLessThan(dark * 0.6);
    expect(brightest({ x: 1, z: 7 })).toBeCloseTo(dark, 5);
    expect(brightest(null, 1)).toBeLessThan(dark * 0.6);
  });

  it('switched off it goes out for everybody, light, lens and the haze in smoke together, from that frame on and over a moment; and on again', () => {
    const { engine, scene, gun, lights } = setUp(of(7));
    const parts = ['rail_sheet', 'rail_lens', 'rail_cone'];
    let k = 0;
    const run = (seconds: number) => {
      for (const end = k + seconds * 60; k < end; k++) lights.update([{ x: 0.5, y: 1.6, z: 4 }], k / 60);
      return parts.map((n) => scene.meshes.find((m) => m.name === n)!.isEnabled());
    };
    const strength = () => {
      const sheet = scene.meshes.find((m) => m.name === 'rail_sheet')!;
      const col = sheet.getVerticesData('color')!;
      return [Math.max(...Array.from(new Set(sheet.getIndices()!)).filter((i) => i > 0).map((i) => col[i * 4]!)), ...parts.slice(1).map((n) => scene.meshes.find((m) => m.name === n)!.visibility)];
    };
    const asked: number[] = [];
    let on = true;
    lights.on = (slot) => (asked.push(slot), on);
    lights.haze = () => 0.6;
    expect(run(2)).toEqual([true, true, true]);
    const full = strength();
    on = false;
    run(1 / 60);
    strength().forEach((x, i) => expect(x, parts[i]).toBeLessThan(full[i]!));
    expect(run(0.1)).toEqual([true, true, true]);
    expect(run(0.5)).toEqual([false, false, false]);
    on = true;
    expect(run(1.5)).toEqual([true, true, true]);
    expect(new Set(asked)).toEqual(new Set([7]));
    lights.dispose();
    gun.dispose();
    engine.dispose();
  });

  it('a switch pressed as fast as one can: neither the light nor the lens comes on more than twice in a second and a half', () => {
    const { engine, scene, gun, lights } = setUp(of(7));
    let on = true;
    lights.on = () => on;
    const last = { lens: 0, light: 0 };
    const up = { lens: false, light: false };
    const came = { lens: 0, light: 0 };
    for (let k = 0; k < 90; k++) {
      if (k % 5 === 0) on = !on;
      lights.update([{ x: 0.5, y: 1.6, z: 4 }], k / 60);
      const now = { lens: railSources.values().next().value!.glow, light: (lights as unknown as { places: { places: { level: number }[] } }).places.places[0]?.level ?? 0 };
      for (const w of ['lens', 'light'] as const) {
        if (now[w] > last[w] && !up[w]) came[w]++;
        if (now[w] !== last[w]) up[w] = now[w] > last[w];
        last[w] = now[w];
      }
    }
    expect(came.lens).toBeLessThanOrEqual(2);
    expect(came.light).toBeLessThanOrEqual(2);
    expect(scene.meshes.some((m) => m.name === 'rail_lens')).toBe(true);
    lights.dispose();
    gun.dispose();
    engine.dispose();
  });

  it('nobody has a light any more: the last lens goes with the last gun', () => {
    const { engine, scene, gun, lights } = setUp();
    for (let k = 0; k < 60; k++) lights.update([{ x: 0.5, y: 1.6, z: 4 }], k / 60);
    gun.dispose();
    for (let k = 60; k < 130; k++) lights.update([{ x: 0.5, y: 1.6, z: 4 }], k / 60);
    expect(scene.meshes.filter((m) => m.name.startsWith('rail_') && m.isEnabled())).toEqual([]);
    lights.dispose();
    engine.dispose();
  });
});

describe('RAIL-LIGHT: whose light it is', () => {
  const setUp = () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const lights = new RailLights(scene);
    lights.cast = (o, d, max, n) => (n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (5 - o.z) / d.z <= max ? (5 - o.z) / d.z : null);
    const gun = (x: number, own: boolean, owner: RailOwner, at = scene) => {
      const g = new TransformNode('gun', at);
      g.position.set(x, 1.4, 0);
      railLightAt(g, 0.05, own, owner);
      return g;
    };
    let k = 0;
    const run = (seconds: number, eyes = [{ x: 0, y: 1.6, z: 0 }]) => {
      for (const end = k + seconds * 60; k < end; k++) lights.update(eyes, k / 60);
      return { asked: lights.stats.asked, lit: lights.stats.lit, lenses: lights.stats.lenses };
    };
    const done = () => {
      lights.dispose();
      for (const s of [...railSources]) s.node.parent!.dispose();
      engine.dispose();
    };
    return { engine, scene, lights, gun, run, done };
  };

  it('on a shared screen a gun is drawn in its player\'s hands and again for the others: one light, and its lens where the others see it, not in its player\'s own view', () => {
    const { scene, lights, gun, run, done } = setUp();
    const masks = new Map([[0, 0x1], [1, 0x2]]);
    lights.layers = (slot) => masks.get(slot) ?? 0;
    for (const slot of [0, 1]) for (const own of [false, true]) gun(slot * 3 + (own ? 0 : 0.2), own, of(slot));
    // (Each stands before the other's lamp.)
    expect(run(1, [{ x: 0, y: 1.6, z: 3 }, { x: 3, y: 1.6, z: 3 }])).toEqual({ asked: 2, lit: 2, lenses: 2 });
    expect(new Set(scene.meshes.filter((m) => m.name === 'rail_lens' && m.isEnabled()).map((m) => m.layerMask))).toEqual(new Set([1, 2]));
    done();
  });

  it('goes on as a gun is built anew in the same hands', () => {
    const { lights, gun, run, done } = setUp();
    const first = gun(0, true, of(0));
    run(1);
    const light = (lights as unknown as { places: { places: { level: number }[] } }).places.places[0]!;
    first.dispose();
    gun(0, true, of(0));
    for (let i = 0; i < 6; i++) {
      run(1 / 60);
      expect(light.level).toBe(1);
    }
    done();
  });

  it('at a scope, where the gun isn\'t drawn, it goes from the eye; a fallen fighter\'s is out; one in another scene (the Armory) is not ours', () => {
    const { engine, lights, gun, run, done } = setUp();
    let scoped: ReturnType<NonNullable<RailOwner['stand']>> = null;
    let stands = true;
    const mine = gun(0, true, of(0, { stand: () => scoped }));
    const his = gun(2, false, of(1, { lit: () => stands }));
    const armory = new Scene(engine);
    gun(1, false, of(-1), armory);
    expect(run(1).lit).toBe(2);
    mine.setEnabled(false);
    expect(run(1).lit).toBe(1);
    scoped = { at: { x: 0, y: 1.6, z: 0.4 }, way: { x: 0, y: 0, z: 1 } };
    expect(run(1).lit).toBe(2);
    stands = false;
    expect(run(1).lit).toBe(1);
    expect(his.isEnabled()).toBe(true);
    expect(lights.stats.asked).toBe(1);
    armory.dispose();
    done();
  });

  it('a gun poked into a wall lights this side of it, and one that sways at a door frame doesn\'t throw its light to and fro', () => {
    const { lights, gun, run, done } = setUp();
    const mine = gun(0, true, of(0));
    // A wall 4 m on; and a door frame that the gun's tip touches in every other look at it.
    let touched = false;
    lights.cast = (o, d, max, n) => {
      if (n) Object.assign(n, { x: 0, y: 0, z: -1 });
      const frame = touched && d.z > 0 && o.z < -0.2 ? (-0.2 - o.z) / d.z : Infinity;
      const t = Math.min(frame, d.z > 0 ? (4 - o.z) / d.z : Infinity);
      return t <= max ? t : null;
    };
    const start = () => (lights as unknown as { beams: { frame: { o: { z: number } } }[] }).beams[0]!.frame.o.z;
    run(1);
    expect(start()).toBeCloseTo(0.05, 5);
    touched = true;
    mine.position.x += 0.1;
    run(0.1);
    // (On this side of the frame, by a hand.)
    expect(start()).toBeLessThan(-0.2);
    const held = start();
    for (let i = 0; i < 60; i++) {
      touched = i % 2 === 0;
      mine.position.x += i % 2 ? 0.03 : -0.03;
      run(3 / 60);
      expect(start()).toBeCloseTo(held, 2);
    }
    // Clear of it, the light comes forward again.
    touched = false;
    run(2);
    expect(start()).toBeCloseTo(0.05, 5);
    done();
  });

  it('more lights than places: the nearest light the world, the others show their lens', () => {
    const { gun, run, done } = setUp();
    for (let i = 0; i < 7; i++) gun(i * 2, false, of(i));
    const at = run(1, [{ x: 0, y: 1.6, z: 4 }]);
    expect(at.lit).toBe(RAIL.pool[loadGraphicsQuality()]);
    expect(at.lenses).toBe(7);
    done();
  });
});

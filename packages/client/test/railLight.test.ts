import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error (the browser flows' own measure, plain JavaScript)
import { fieldPerSecond } from '../../../e2e/flicker.mjs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Constants } from '@babylonjs/core/Engines/constants';
import { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/pbrClusteredLightingFunctions';
import { RAIL_DEFINE, RailLights, patchLamps, railFunctions, railLamps } from '../src/game/railLight.ts';
import type { WeaponDefinition } from '@tiletrigger/shared';
import { attachmentKey, attachmentsOn } from '@tiletrigger/shared/attachments';
import { attachAttachments } from '../src/game/attachments.ts';
import { railLightAt, railSources, type RailOwner } from '../src/game/railSources.ts';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { LAMP_INCLUDES, lampsPerView } from '../src/game/clusteredLights.ts';
import { loadGraphicsQuality, saveGraphicsQuality } from '../src/game/graphicsSettings.ts';
import { reduceFlashing, saveReduceFlashing } from '../src/game/reduceFlashing.ts';
import { RAIL, RAIL_CELLS, RAIL_ROWS, RAIL_TEXELS, SHEET_TIMES, beamAcross, beamAlong, beamFrame } from '../src/game/railLightPlan.ts';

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

describe('RAIL-LIGHT on a gun', () => {
  it('in somebody\'s hands it is a light and no cone; on a gun nobody holds, and with `?rail=cone` on every gun, the pale cone it was, which lights nothing', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const carried = attachmentsOn('core.rifle', { [attachmentKey('core.rifle', 'side')]: 'raillight' });
    const build = (owner?: RailOwner) => {
      const gun = new TransformNode('gun', scene);
      attachAttachments(gun, { id: 'core.rifle' } as WeaponDefinition, false, carried, () => new Promise(() => {}), owner);
      const seen = { cone: scene.meshes.some((m) => m.name === 'beam_light'), lights: railSources.size };
      gun.dispose();
      return seen;
    };
    expect(build(of(1))).toEqual({ cone: false, lights: 1 });
    expect(build()).toEqual({ cone: true, lights: 0 });
    vi.stubGlobal('window', { location: { search: '?rail=cone' } });
    try {
      expect(build(of(1))).toEqual({ cone: true, lights: 0 });
      expect(new RailLights(scene).look).toBe('off');
    } finally {
      vi.unstubAllGlobals();
    }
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

  it('its three draws, and another light\'s, each have a mark of their own, so pieces that lie over each other brighten a spot once a draw; none shows from behind', () => {
    const { engine, scene, gun, lights } = setUp();
    const mine = new TransformNode('mine', scene);
    mine.position.set(0, 1.4, 0);
    railLightAt(mine, 0.05, true, of(0));
    for (let k = 0; k < 6; k++) lights.update([{ x: 0, y: 1.6, z: 0 }], k / 30);
    const sheets = scene.meshes.filter((m) => m.name.startsWith('rail_sheet') && m.isEnabled());
    expect(sheets.length).toBe(2 * SHEET_TIMES);
    const marks = sheets.map((m) => (m.metadata as { mark: number }).mark);
    expect(new Set(marks).size).toBe(marks.length);
    // (Nor the bit Babylon draws outlines with, nor nought, which is what a cleared picture has.)
    for (const m of marks) expect([m & 4, m > 0]).toEqual([0, true]);
    const { stencil, backFaceCulling } = sheets[0]!.material as StandardMaterial;
    expect([stencil.func, stencil.backFunc, stencil.opStencilDepthPass, stencil.mask & 4, stencil.funcMask & 4, backFaceCulling]).toEqual([Constants.NOTEQUAL, Constants.NOTEQUAL, Constants.REPLACE, 0, 0, true]);
    // The same pieces each time.
    expect(new Set(sheets.map((m) => (m as Mesh).geometry)).size).toBe(2);
    lights.dispose();
    gun.dispose();
    mine.dispose();
    engine.dispose();
  });

  it('shaken faster than its rays go out it keeps its round edge (cut off there, half of it would come and go)', () => {
    const calm = reduceFlashing();
    saveReduceFlashing(false);
    try {
      const { engine, scene, gun, lights } = setUp();
      const mine = new TransformNode('mine', scene);
      mine.position.set(0, 1.4, 0);
      railLightAt(mine, 0.05, true, of(0));
      let rays = 0;
      const cast = lights.cast!;
      lights.cast = (o, d, max, n) => (rays++, cast(o, d, max, n));
      let worst = 0;
      let late = 0;
      // A phone at 30 frames a second, yours and somebody else's light, both swung to and fro four times a second.
      for (let k = 0; k < 100; k++) {
        const now = (k / 30) * 4 * 2 * Math.PI;
        const yaw = 0.5 * Math.sin(now);
        gun.rotation.y = mine.rotation.y = yaw;
        rays = 0;
        lights.update([{ x: 0, y: 1.6, z: 0 }], k / 30);
        if (k < 50) continue;
        // (One light's rays a frame, in turns: never none while they swing.)
        if (Math.abs(Math.cos(now)) > 0.5) expect(rays).toBeGreaterThan(RAIL_CELLS * 0.8);
        // Your own has the first place, so the first sheet: how bright its outermost pieces are beside its brightest, and whether its middle is where you look.
        const [own] = scene.meshes.filter((m) => m.name === 'rail_sheet' && m.isEnabled()).map((m) => {
          const [pos, col] = [m.getVerticesData('position')!, m.getVerticesData('color')!];
          const seen = [...new Set(Array.from(m.getIndices()!))].filter((i) => col[i * 4]! > 0).map((i) => [Math.atan2(pos[i * 3]!, pos[i * 3 + 2]!), col[i * 4]!] as const);
          const [left, right] = [Math.min(...seen.map((p) => p[0])), Math.max(...seen.map((p) => p[0]))];
          return { most: Math.max(...seen.map((p) => p[1])), at: seen.reduce((s, p) => s + p[0] * p[1], 0) / seen.reduce((s, p) => s + p[1], 0), edge: Math.max(...seen.filter((p) => p[0] < left + 0.01 || p[0] > right - 0.01).map((p) => p[1])) };
        });
        worst = Math.max(worst, own!.edge / own!.most);
        if (Math.abs(own!.at - yaw) > 0.17) late++;
      }
      expect(worst).toBeLessThan(0.35);
      // (Yours goes first: it is on the whole of your screen. The other one's rays go out now and then all the same.)
      expect(late).toBeLessThan(10);
      lights.dispose();
      gun.dispose();
      mine.dispose();
      engine.dispose();
    } finally {
      saveReduceFlashing(calm);
    }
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
    const brightest = (lamp: { x: number; z: number } | null, fill = 0, day = 0, roof = false) => {
      const { engine, scene, gun, lights } = setUp();
      const open = lights.cast!;
      lights.cast = (o, d, max, n) => (roof && d.y > 0.99 ? 3 - o.y : open(o, d, max, n));
      lights.day = () => day;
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
    // A phone's room with twice the sky's light is 3.2 times as bright on the screen; the lit wall in it is no brighter than elsewhere.
    const lit = (3.2 * (1 + brightest(null, 1)) ** SHEET_TIMES) / (1 + dark) ** SHEET_TIMES;
    expect(lit).toBeGreaterThan(0.7);
    expect(lit).toBeLessThan(1.2);
    // In full sun it shows less, least of all in the open; and on Low, which has no shadows, no more in a room than there.
    const quality = loadGraphicsQuality();
    for (const [q, room] of [['medium', 1.5], ['low', 1]] as const) {
      saveGraphicsQuality(q);
      const [out, under] = [brightest(null, 0, 1), brightest(null, 0, 1, true)];
      expect(out).toBeLessThan(dark * 0.5);
      expect(under / out, q).toBeGreaterThan(room - 0.01);
      if (room === 1) expect(under / out, q).toBeLessThan(1.01);
    }
    saveGraphicsQuality(quality);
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
    for (const slot of [0, 1]) for (const own of [false, true]) gun(own ? 0 : 0.2, own, of(slot)).position.z = slot * 20;
    // (20 m apart, the second looking away: each eye is right behind its own gun, and nearest to it.)
    const eyes = [{ x: 0, y: 1.6, z: -0.4, slot: 0 }, { x: 0, y: 1.6, z: 19.6, slot: 1 }];
    expect(run(1, eyes)).toEqual({ asked: 2, lit: 2, lenses: 1 });
    expect(scene.meshes.filter((m) => m.name === 'rail_lens' && m.isEnabled()).map((m) => m.layerMask)).toEqual([1]);
    for (const n of scene.transformNodes) if (n.name === 'gun' && n.position.z > 1) n.rotation.y = Math.PI;
    eyes[1]!.z = 20.4;
    expect(run(1, eyes)).toEqual({ asked: 2, lit: 2, lenses: 2 });
    expect(new Set(scene.meshes.filter((m) => m.name === 'rail_lens' && m.isEnabled()).map((m) => m.layerMask))).toEqual(new Set([1, 2]));
    done();
  });

  it('LIGHT-IN-FOG: your own beam is the thin one, in third person too, and stays thin as it goes out; others\' are the thick ones', () => {
    const was = reduceFlashing();
    for (const calm of [false, true]) {
      saveReduceFlashing(calm);
      for (const third of [false, true]) {
        const { scene, lights, gun, run, done } = setUp();
        let on = true;
        lights.on = (slot) => slot !== 0 || on;
        lights.haze = () => 0.6;
        lights.mine = (slot) => slot === 0;
        // (Third person: your gun is drawn as anybody's, and the view says of nobody that they are its own.)
        gun(0, !third, of(0));
        gun(0.4, false, of(1));
        const eyes = [{ x: 0, y: 1.6, z: third ? -2.5 : 0, slot: third ? -1 : 0 }];
        run(3, eyes);
        const cones = () => scene.meshes.filter((m) => m.name === 'rail_cone').sort((a, b) => a.position.x - b.position.x);
        const [mine, theirs] = cones();
        const full = mine!.visibility;
        expect(full / theirs!.visibility, `calm ${calm}, third ${third}`).toBeCloseTo(0.06 / 0.22, 2);
        on = false;
        let last = full;
        for (let i = 0; i < 60; i++) {
          run(1 / 60, eyes);
          const now = mine!.isEnabled() ? mine!.visibility : 0;
          expect(now, `calm ${calm}, third ${third}, frame ${i}`).toBeLessThanOrEqual(last);
          last = now;
        }
        expect(last).toBe(0);
        expect(theirs!.isEnabled()).toBe(true);
        done();
      }
    }
    saveReduceFlashing(was);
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

describe('RAIL-LIGHT on a white wall that fills the view: at most six changes a second in any ten degrees', () => {
  const quality = loadGraphicsQuality();
  const calm = reduceFlashing();
  afterEach(() => {
    saveGraphicsQuality(quality);
    saveReduceFlashing(calm);
  });

  /** Dozens of clips a test, every frame worked out (ms allowed). */
  const SLOW = 60_000;
  type Move = (t: number) => number;
  /** Somebody at `x`, `back` metres behind the line you stand on, who looks `yaw(t)`; `sees`: their view is on this page. */
  interface Who {
    x: number;
    back: number;
    yaw: Move;
    sees?: boolean;
    light?: false | ((t: number) => boolean);
  }
  const [WALL, W, H] = [2.6, 48, 27];
  /** How bright the wall is where `lit` falls on it, as High draws it in a dark house (from clips: 0.005 without, 0.36 your own light's middle, 0.38 another's, 0.45 both). */
  const shown = (lit: number): number => {
    const v = 0.63 * Math.min(1, 0.241 + 1.335 * lit) ** 2.2;
    const y = Math.max(0, (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)) ** (1 / 2.2);
    return (y + (y * y * (3 - 2 * y) - y) * 0.15) ** 2.2;
  };

  /** The worst ten degrees of any view on the page over two seconds, after one in which everybody holds still. */
  const worst = (people: readonly Who[], seconds = 2): number => {
    const engine = new NullEngine();
    (ClusteredLightContainer as unknown as { _GetEngineBatchSize: () => number })._GetEngineBatchSize = () => 8;
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const lamps = new ClusteredLightContainer('lamps', [], scene);
    const lights = new RailLights(scene);
    lights.host = () => lamps;
    lights.room = () => 4;
    lights.cast = (o, d, max, n) => (n && Object.assign(n, { x: 0, y: 0, z: -1 }), d.z > 0 && (WALL - o.z) / d.z <= max ? (WALL - o.z) / d.z : null);
    let now = 0;
    lights.on = (slot) => people[slot]!.light !== false && ((people[slot]!.light as Exclude<Who['light'], false>)?.(now) ?? true);
    const guns = people.map((p, slot) => {
      const gun = new TransformNode('gun', scene);
      gun.position.set(p.x + 0.2, 1.4, -p.back);
      railLightAt(gun, 0.05, !!p.sees, of(slot));
      return gun;
    });
    lights.join();
    const eyes = people.filter((p) => p.sees);
    const clips = eyes.map((): unknown[] => []);
    for (let k = -60; k < seconds * 60; k++) {
      now = Math.max(0, k / 60);
      people.forEach((p, i) => (guns[i]!.rotation.y = p.yaw(now)));
      lights.update(eyes.map((p) => ({ x: p.x, y: 1.6, z: -p.back, way: { x: Math.sin(p.yaw(now)), y: 0, z: Math.cos(p.yaw(now)) } })), 10 + k / 60);
      if (k < 0 || k % 2) continue;
      const beams = lamps.lights.filter((l) => l.intensity > 0).map((l) => ({ level: l.intensity / RAIL.intensity, f: beamFrame((l as unknown as { position: Vector3 }).position, (l as unknown as { direction: Vector3 }).direction) }));
      eyes.forEach((e, i) => {
        const [sin, cos] = [Math.sin(e.yaw(now)), Math.cos(e.yaw(now))];
        const L = new Float32Array(W * H);
        for (let j = 0; j < L.length; j++) {
          const [a, b] = [((j % W) / (W - 1) - 0.5) * 2.85, (0.5 - Math.floor(j / W) / (H - 1)) * 1.6];
          const [dx, dz] = [sin + a * cos, cos - a * sin];
          const far = (WALL + e.back) / dz;
          const at = { x: e.x + dx * far, y: 1.6 + b * far, z: WALL };
          if (dz <= 0.05 || at.y < 0 || at.y > 3.2) continue;
          let lit = 0;
          for (const { f, level } of beams) {
            const q = { x: at.x - f.o.x, y: at.y - f.o.y, z: at.z - f.o.z };
            const z = q.x * f.d.x + q.y * f.d.y + q.z * f.d.z;
            if (z < 0.05) continue;
            const r = Math.hypot(q.x * f.r.x + q.z * f.r.z, q.x * f.u.x + q.y * f.u.y + q.z * f.u.z) / (z * Math.tan(RAIL.half));
            lit += level * beamAcross(r) * beamAlong(z) * (q.z / Math.hypot(q.x, q.y, q.z));
          }
          L[j] = shown(lit);
        }
        clips[i]!.push({ L, red: new Float32Array(W * H), w: W, h: H, meanL: 0, redArea: 0 });
      });
    }
    lights.dispose();
    guns.forEach((g) => g.dispose());
    engine.dispose();
    return Math.max(...clips.map((c) => fieldPerSecond(c, 30) as number));
  };

  /** `far` radians to each side, `often` times a second, begun `from` of the way through. */
  const sway = (far: number, often: number, from = 0): Move => (t) => far * Math.sin(2 * Math.PI * (often * t + from));
  const still: Move = () => 0;
  const you = (yaw: Move = still): Who => ({ x: 0, back: 0, yaw, sees: true });
  const other = (yaw: Move, x = -1.8, back = 1.6): Who => ({ x, back, yaw: (t) => 0.4 + yaw(t) });
  const dark = (p: Who): Who => ({ ...p, light: false });
  const from = [0, 0.13, 0.25, 0.4, 0.6, 0.8];

  it('the picture is bright enough to flash: without the brake a shaken light does', () => {
    saveReduceFlashing(false);
    const { floor } = RAIL.sway;
    RAIL.sway.floor = 1;
    expect(worst([dark(you()), other(sway(0.6, 4))])).toBeGreaterThan(10);
    RAIL.sway.floor = floor;
  }, SLOW);

  it('somebody else shakes theirs, turns round and round, or presses the switch', () => {
    saveReduceFlashing(false);
    for (const p of from) for (const [far, often] of [[0.6, 4], [0.6, 3], [0.6, 2.2], [0.2, 6], [0.9, 1.5], [0.9, 1.2], [0.45, 1]] as const) expect(worst([dark(you()), other(sway(far, often, p))]), `${far} rad ${often} times a second from ${p}`).toBeLessThanOrEqual(6);
    for (const often of [1, 2, 3]) expect(worst([dark(you()), other((t) => t * 2 * Math.PI * often)]), `round ${often} times a second`).toBeLessThanOrEqual(6);
    for (const press of [2, 5, 9]) for (const far of [0, 0.6]) expect(worst([dark(you()), { ...other(sway(far, 4)), light: (t) => Math.floor(t * press) % 2 === 0 }]), `switched ${press} times a second, shaken by ${far}`).toBeLessThanOrEqual(6);
  }, SLOW);

  it('you shake yours, by yourself and while somebody else shakes theirs over the same wall', () => {
    saveReduceFlashing(false);
    expect(worst([you(sway(0.5, 4))])).toBeLessThanOrEqual(1);
    for (const p of from) for (const [mine, theirs] of [[4, 3.3], [2.4, 2.1], [3, 1.6], [1.2, 1.1], [4, 4], [5, 2], [6, 3], [2, 5]] as const) expect(worst([you(sway(0.5, mine)), other(sway(0.6, theirs, p))]), `yours ${mine}, theirs ${theirs} times a second from ${p}`).toBeLessThanOrEqual(6);
  }, SLOW);

  it('two and three others at once, all the lights High has', () => {
    saveReduceFlashing(false);
    saveGraphicsQuality('high');
    for (const p of from) {
      expect(worst([dark(you()), other(sway(0.6, 4)), other(sway(0.6, 3.3, p), 1.8, 1)]), `two from ${p}`).toBeLessThanOrEqual(6);
      expect(worst([dark(you()), other(sway(0.6, 4)), other(sway(0.6, 3.3, p), 1.8, 1), other(sway(0.5, 2.7, p / 2), 0.4, 2)]), `three from ${p}`).toBeLessThanOrEqual(6);
    }
  }, SLOW);

  it('two players on one screen, each shaking theirs beside the other', () => {
    for (const setting of [false, true]) {
      saveReduceFlashing(setting);
      for (const p of from) expect(worst([you(sway(0.5, 4)), { ...you(sway(0.6, 3.3, p)), x: 1.4 }]), `from ${p}, Reduce flashing ${setting}`).toBeLessThanOrEqual(6);
    }
  }, SLOW);

  it('with Reduce flashing on', () => {
    saveReduceFlashing(true);
    for (const p of from) {
      expect(worst([dark(you()), other(sway(0.6, 4, p))])).toBeLessThanOrEqual(6);
      expect(worst([dark(you()), other(sway(0.6, 2.2, p))])).toBeLessThanOrEqual(6);
      expect(worst([you(sway(0.5, 4)), other(sway(0.6, 3.3, p))])).toBeLessThanOrEqual(6);
    }
  }, SLOW);
});

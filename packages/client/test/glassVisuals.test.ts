import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { MapDocument, MapEntity } from '@tiletrigger/shared';
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { GLASS_ALPHA, GLASS_LOOK, GlassVisuals, glassMaterial } from '../src/game/glassVisuals.ts';
import { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';
import { isHidingShading } from '../src/game/shadingVeil.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

const pane = (id: string, x: number, z: number): MapEntity => ({ id, kind: 'destructible', model: 'glass', position: [x, 0, z], yaw: 0 }) as MapEntity;
const block = (id: string, x: number, glass: 'breakable' | 'reinforced'): MapEntity =>
  ({ id, kind: 'block', position: [x, 0, 0], size: [2, 2, 0.06], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'logic', delaySeconds: 0.8, respawnSeconds: null, health: 120, glass }) as MapEntity;

/** A room with a glazed window, two Window panes far apart and two glass blocks. */
function glassMap(): MapDocument {
  const map = makeMap([{ id: 'west', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'window' }, glass: { '0,0,0:E': 'reinforced' } }]);
  return { ...map, entities: [...map.entities, pane('p1', 10, 10), pane('p2', 90, 10), block('b1', 12, 'breakable'), block('b2', 14, 'reinforced')] };
}

/** A pane's instance buffers (its chunk's matrices and colours, and its slot in them). */
type Inside = { panes: { index: number; slot: number; chunk: { matrices: Float32Array; colors: Float32Array } }[] };
const instance = (g: GlassVisuals, index: number) => {
  const p = (g as unknown as Inside).panes.find((q) => q.index === index)!;
  const m = p.chunk.matrices;
  return { alpha: p.chunk.colors[p.slot * 4 + 3]!, scale: Math.hypot(m[p.slot * 16]!, m[p.slot * 16 + 1]!, m[p.slot * 16 + 2]!) };
};

describe('glass visuals', () => {
  it("leaves behind a pane are not frosted on High: the corner shading stays off the pane's own light, and it adds less where the picture is toned after it", () => {
    const made: Uint8Array[] = [];
    const real = NullEngine.prototype.createRawTexture;
    const spy = vi.spyOn(NullEngine.prototype, 'createRawTexture').mockImplementation(function (this: NullEngine, ...a: Parameters<typeof real>) {
      made.push(a[0] as Uint8Array);
      return real.apply(this, a);
    });
    const s = scene();
    s.imageProcessingConfiguration.applyByPostProcess = true;
    const [low, high] = [glassMaterial(scene()), glassMaterial(s)];
    spy.mockRestore();
    expect([isHidingShading(low), isHidingShading(high)]).toEqual([true, true]);
    const cover = (k: number, x: number) => (made[k]![(32 * 64 + x) * 4 + 3]! / 255) * [low, high][k]!.alpha;
    // Its middle and seen along it: Low and Medium as the owner approved, High less.
    expect(cover(0, 32)).toBeCloseTo(0.054, 2);
    expect(cover(1, 32)).toBeLessThan(0.02);
    expect(low.opacityFresnelParameters!.leftColor.r).toBeCloseTo(0.42);
    expect(high.opacityFresnelParameters!.leftColor.r).toBeLessThan(0.1);
    // The rim as ever.
    expect(cover(1, 0)).toBeCloseTo(cover(0, 0), 2);
  });

  it('instances every pane in a few meshes, one per 32 m square, with one shared material', () => {
    const s = scene();
    const g = new GlassVisuals(s);
    g.build(glassMap());
    const meshes = s.meshes.filter((m) => m.name.startsWith('glass_panes_')) as Mesh[];
    // The window, p1 and the blocks share the first square; p2 is 80 m away.
    expect(g.counts.panes).toBe(5);
    expect(meshes.length).toBe(2);
    expect(new Set(meshes.map((m) => m.material)).size).toBe(1);
    expect(meshes.reduce((n, m) => n + m.thinInstanceCount, 0)).toBe(5);
    // Window panes have a cross frame (one mesh for all of them).
    expect((s.meshes.find((m) => m.name === 'glass_frames') as Mesh | undefined)?.thinInstanceCount).toBe(4);
    // MapMaker draws the entities itself: only the window glass here.
    g.build(glassMap(), { windowsOnly: true });
    expect(g.counts.panes).toBe(1);
  });

  it('is nearly clear in its middle, so one sees who stands behind it, and keeps its rim; bulletproof glass still turns white as it cracks', () => {
    const s = scene();
    const made: Uint8Array[] = [];
    const real = NullEngine.prototype.createRawTexture;
    const spy = vi.spyOn(NullEngine.prototype, 'createRawTexture').mockImplementation(function (this: NullEngine, ...a: Parameters<typeof real>) {
      made.push(a[0] as Uint8Array);
      return real.apply(this, a);
    });
    const m = glassMaterial(s);
    spy.mockRestore();
    expect((m.diffuseTexture as RawTexture).name).toBe('glassEdgeTex');
    const at = (x: number, y: number) => (made[0]![(y * 64 + x) * 4 + 3]! / 255) * m.alpha;
    expect(at(32, 32)).toBeGreaterThan(0.05);
    expect(at(32, 32)).toBeLessThan(0.06);
    expect(at(0, 32)).toBeGreaterThan(0.26);
    const g = new GlassVisuals(s);
    const map = glassMap();
    g.build(map);
    const b2 = map.entities.findIndex((e) => e.id === 'b2');
    g.apply(new Map([[b2, [1, 0]]]));
    expect(instance(g, b2).alpha * at(32, 32)).toBeGreaterThan(0.3);
  });

  /** The lights a map's sky makes (backdrop.ts applyLighting): sky, sun, the sun's colour. */
  const NOON = [0.68, 1.2, '#fff4e0'] as const;
  const NIGHT = [0.48, 0.48, '#9fb8ff'] as const;
  /** One bulletproof pane in this light on High or on Low: its colour and cover, cracked `c` of the way. */
  function cracked(high: boolean, light: readonly [number, number, string]) {
    const s = scene();
    if (high) s.imageProcessingConfiguration.applyByPostProcess = true;
    const [sky, sun] = [new HemisphericLight('hemi', new Vector3(0, 1, 0), s), new DirectionalLight('sun', new Vector3(0, -1, 0), s)];
    const lit = (l: readonly [number, number, string]) => ([sky.intensity, sun.intensity, sun.diffuse] = [l[0], l[1], Color3.FromHexString(l[2])]);
    lit(light);
    const map = glassMap();
    const g = new GlassVisuals(s);
    g.build(map);
    const i = map.entities.findIndex((e) => e.id === 'b2');
    const pane = (g as unknown as Inside).panes.find((q) => q.index === i)!;
    const at = (c: number) => {
      g.apply(new Map([[i, [100 - c * 99.9, 0]]]));
      return [...pane.chunk.colors.slice(pane.slot * 4, pane.slot * 4 + 4)] as [number, number, number, number];
    };
    return { at, lit, sky };
  }
  /** What Low leaves of the contrast behind a pane, whole, a quarter, half, three quarters and all over cracked: measured in pictures (docs/verify/2026-12-31-cracked-glass), the mean of three views at noon and at night. */
  const STEPS = [0, 0.25, 0.5, 0.75, 1] as const;
  const LOW_LEAVES = [0.79, 0.67, 0.57, 0.47, 0.39] as const;
  /** How bright linear light is on the screen (0 to 1), and back: the 2.2nd root, the bright end rolled off as the tone map does. */
  const toned = (x: number) => ((1.6 * x) / (1 + 0.6 * x)) ** (1 / 2.2);
  const linear = (d: number) => d ** 2.2 / (1.6 - 0.6 * d ** 2.2);
  /** The same on High, worked out: a pane's two faces mixed into linear light, over something dark and something light, then toned. In the pictures it is as much (within 0.08). */
  function highLeaves(light: readonly [number, number, string], c: number): number {
    const [, white, , cover] = cracked(true, light).at(c);
    const a = Math.min(1, GLASS_ALPHA * GLASS_LOOK.linear.middle * cover);
    const through = (d: number) => {
      let x = linear(d);
      for (let face = 0; face < 2; face++) x = a * (0.75 * white) ** 2.2 + (1 - a) * x;
      return toned(x);
    };
    return (through(0.8) - through(0.2)) / 0.6;
  }

  it('cracked bulletproof glass hides no more on High than on Low: at every step, by day and at night', () => {
    for (const light of [NOON, NIGHT]) {
      STEPS.forEach((c, i) => expect(Math.abs(highLeaves(light, c) - LOW_LEAVES[i]!), `${light === NOON ? 'noon' : 'night'}, cracked ${c}: ${highLeaves(light, c).toFixed(2)}`).toBeLessThan(0.11));
      // Low covers what it did: a third.
      expect(cracked(false, light).at(1)[3]).toBeCloseTo(1.02 / 0.17, 1);
    }
  });

  it("a cracked pane's white follows the hour, also while nobody shoots at it, and a room's raised sky light is no day; whole panes stay as they are", () => {
    for (const high of [false, true]) {
      const p = cracked(high, NOON);
      const day = p.at(1);
      expect(day[1]).toBeGreaterThan(0.95);
      p.lit(NIGHT);
      expect(Math.max(...p.at(1).slice(0, 3))).toBeLessThan(0.8);
      p.sky.intensity = 0.96;
      expect(Math.max(...p.at(1).slice(0, 3))).toBeLessThan(0.8);
      p.lit(NOON);
      expect(p.at(1)).toEqual(day);
      for (const light of [NOON, NIGHT]) expect(cracked(high, light).at(0)).toEqual([1, 1, 1, 1]);
      // (The dullest day is day.)
      expect(cracked(high, [0.76, 0.4, '#e8ecf0']).at(1)[1]).toBeGreaterThan(0.95);
    }
  });

  it('a glass block a mover carries cracks as every other pane does: the same material, colour and cover, by day and at night, and breakable glass not at all', () => {
    for (const high of [false, true]) {
      const s = scene();
      if (high) s.imageProcessingConfiguration.applyByPostProcess = true;
      const [sky, sun] = [new HemisphericLight('hemi', new Vector3(0, 1, 0), s), new DirectionalLight('sun', new Vector3(0, -1, 0), s)];
      const map = { ...makeMap([]), entities: [block('still', 12, 'reinforced'), block('rides', 14, 'reinforced'), block('brittle', 16, 'breakable'), { id: 'lift', kind: 'mover', blocks: ['rides', 'brittle'] } as unknown as MapEntity] };
      const sv = new ScenarioVisuals(s);
      // (The lift itself isn't drawn here.)
      sv.build(map.entities.slice(0, 3), map);
      const box = (id: string) => s.getMeshByName(`sc_${id}_body`) as Mesh;
      const corner = (id: string) => [...box(id).getVerticesData(VertexBuffer.ColorKind)!.slice(-4)];
      const instanced = (sv.glass as unknown as Inside).panes.find((p) => p.index === 0)!;
      expect((sv.glass as unknown as Inside).panes.length).toBe(1);
      expect([box('rides').material, box('rides').hasVertexAlpha]).toEqual([glassMaterial(s), true]);
      const seen: number[][] = [];
      for (const light of [NOON, NIGHT]) {
        [sky.intensity, sun.intensity, sun.diffuse] = [light[0], light[1], Color3.FromHexString(light[2])];
        for (const health of [100, 60, 1]) {
          sv.apply(new Map([0, 1, 2].map((i) => [i, [health, 0]] as const)) as never);
          expect(corner('rides')).toEqual([...instanced.chunk.colors.slice(instanced.slot * 4, instanced.slot * 4 + 4)]);
          expect(corner('brittle')).toEqual([1, 1, 1, 1]);
          seen.push(corner('rides'));
        }
      }
      expect(new Set(seen.map(String)).size).toBe(5);
      sv.apply(new Map([[1, [0, 0]]]) as never);
      expect(box('rides').isEnabled()).toBe(false);
      sv.apply(new Map([[1, [100, 0]]]) as never);
      expect([box('rides').isEnabled(), ...corner('rides')]).toEqual([true, 1, 1, 1, 1]);
    }
  });

  it('cracks where a round stops on a pane, frosts bulletproof glass, and forgets both when the pane is whole again', () => {
    const s = scene();
    const g = new GlassVisuals(s);
    const map = glassMap();
    g.build(map);
    const window = map.entities.length;
    // The window is in the room's east wall (x 3.75), from 0.9 to 2.5 m up.
    const hit = g.strike({ x: 0, y: 1.6, z: 0.3 }, { x: 3.72, y: 1.6, z: 0.3 });
    expect(hit).not.toBeNull();
    expect(hit!.normal.x).toBeCloseTo(-1);
    expect(g.counts.cracks).toBe(1);
    // A round that went on past the glass (shot through it, or missed) leaves no crack.
    expect(g.strike({ x: 0, y: 1.6, z: 0.3 }, { x: 9, y: 1.6, z: 0.3 })).toBeNull();
    g.apply(new Map([[window, [40, 0]]]));
    // Frosted: whiter and more opaque.
    expect(instance(g, window).alpha).toBeGreaterThan(1.5);
    g.apply(new Map([[window, [100, 0]]]));
    expect(instance(g, window).alpha).toBeCloseTo(1);
    expect(g.counts.cracks).toBe(0);
  });

  it("the sheet of cracks is off while there is none: Babylon would draw the sheet itself, a crack in the air at the map's middle", () => {
    const s = scene();
    const g = new GlassVisuals(s);
    const map = glassMap();
    g.build(map);
    const end = g.warmDraw();
    const sheet = s.getMeshByName('glass_cracks') as Mesh;
    expect([sheet.thinInstanceCount, sheet.isVisible]).toEqual([1, true]);
    end();
    expect([sheet.thinInstanceCount, sheet.isVisible]).toEqual([0, false]);
    g.strike({ x: 0, y: 1.6, z: 0.3 }, { x: 3.72, y: 1.6, z: 0.3 });
    expect([sheet.thinInstanceCount, sheet.isVisible]).toEqual([1, true]);
    // The pane whole again: no crack left.
    const window = map.entities.length;
    g.apply(new Map([[window, [40, 0]]]));
    g.apply(new Map([[window, [100, 0]]]));
    expect([sheet.thinInstanceCount, sheet.isVisible]).toEqual([0, false]);
  });

  it('drops broken panes out of their instances', () => {
    const s = scene();
    const g = new GlassVisuals(s);
    const map = glassMap();
    g.build(map);
    const p1 = map.entities.findIndex((e) => e.id === 'p1');
    expect(g.standing()).toBe(5);
    g.apply(new Map([[p1, [0, 0]]]));
    expect(g.standing()).toBe(4);
    expect(g.paneAt(p1)!.framed).toBe(true);
    expect(instance(g, p1).scale).toBe(0);
    g.apply(new Map([[p1, [100, 0]]]));
    expect(instance(g, p1).scale).toBeGreaterThan(1);
    g.apply(new Map([[p1, [0, 0]]]));
    expect(g.strike({ x: 10, y: 1.7, z: 5 }, { x: 10, y: 1.7, z: 9.96 })).toBeNull();
  });
});

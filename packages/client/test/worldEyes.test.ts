import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import type { Light } from '@babylonjs/core/Lights/light';
import type { PointLight } from '@babylonjs/core/Lights/pointLight';
import { FIRE, PatchFires } from '../src/game/patchFire.ts';
import { PropFlames } from '../src/game/propFlames.ts';
import { LastingFx } from '../src/game/lastingFx.ts';
import type { GodotVfx } from '../src/game/godotVfx.ts';
import { FlashLightPlan } from '../src/game/flashLightPlan.ts';
import { GLOW_LIGHT, GlowLightPlan } from '../src/game/glowLightPlan.ts';
import { eyeDistance } from '../src/game/viewSeats.ts';
import type { Splats } from '../src/game/splatDecals.ts';

/**
 * A split screen's fires, flames, lasting effects and lamps are measured from the nearest player's eye. They were measured
 * from player 1's: a fire beside player 2 wasn't drawn at all with player 1 more than 70 m off.
 */
const FAR = { x: 200, y: 1.7, z: 0 };
const NEAR = { x: 5, y: 1.7, z: 0 };
const AT = { x: 0, y: 0, z: 0 };
/** Seen when any player is beside it, whichever that is; not when all are far off. */
const CASES = [
  { name: 'player 1 beside it', eyes: [NEAR, FAR], seen: true },
  { name: 'player 2 beside it', eyes: [FAR, NEAR], seen: true },
  { name: 'both beside it', eyes: [NEAR, { ...NEAR, z: 2 }], seen: true },
  { name: 'player 3 of 3 beside it', eyes: [FAR, { ...FAR, z: 90 }, NEAR], seen: true },
  { name: 'player 4 of 4 beside it', eyes: [FAR, { ...FAR, z: 90 }, { ...FAR, z: -90 }, NEAR], seen: true },
  { name: 'both far off', eyes: [FAR, { ...FAR, z: 30 }], seen: false },
];
const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  engines.splice(0).forEach((e) => e.dispose());
});
const newScene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};

describe.each(CASES)('what is near any player on the screen is near ($name)', ({ eyes, seen }) => {
  it('burning patches', () => {
    const fires = new PatchFires(newScene(), { burn: () => {} } as unknown as Splats);
    fires.quality = 'medium';
    fires.start('a', { splat: 0, middle: AT, radius: 1, from: AT, left: 60 });
    fires.update(eyes);
    expect(fires.stats.drawn).toBe(seen ? 1 : 0);
  });

  it('prop flames', () => {
    const asked: string[] = [];
    const flames = new PropFlames({ want: (id: string) => void asked.push(id), drawn: () => false } as unknown as LastingFx, true);
    flames.add('p', new TransformNode('p', newScene()), { fx: 'torch', at: [0, 1, 0], size: 0.3 }, 1, false);
    flames.want(eyes);
    expect(asked).toHaveLength(seen ? 1 : 0);
  });

  it('lasting effects', () => {
    const h = { move() {}, setLevel() {}, setOpen() {}, stop() {}, done: false };
    const fx = new LastingFx({ loopRoom: 4, start: () => h } as unknown as GodotVfx);
    fx.want('a', 'fire.zone', AT);
    fx.update(eyes);
    expect(fx.drawn('a')).toBe(seen);
  });

  it("shots' lamps", () => {
    const plan = new FlashLightPlan();
    plan.blast(0, 0, 0, 4, 0);
    expect(plan.update(eyes, 0.02, 0.02, 2, false)).toBe(seen ? 1 : 0);
  });

  it("glowing surfaces' lamps", () => {
    const plan = new GlowLightPlan();
    plan.setPieces([{ x: 0, y: 0, z: 0, r: 1, g: 1, b: 1, intensity: 1.5, reach: 4, outdoor: false }]);
    let lit = 0;
    for (let i = 0; i < 10; i++) lit = plan.update(eyes, i / 10, 0.1, 2, false);
    expect(lit).toBe(seen ? 1 : 0);
  });
});

/**
 * Players far apart, each by fires of their own: player 1 among many, the others with one each, a little farther from them.
 * The places are as many as ever; one player's many don't take them all.
 */
describe.each([2, 3, 4])('places are shared between %i players', (n) => {
  const eyes = Array.from({ length: n }, (_, i) => ({ x: i * 300, y: 1.7, z: 0 }));
  const many = Array.from({ length: 12 }, (_, i) => ({ x: Math.sin(i) * 3, y: 0, z: Math.cos(i) * 3 }));
  const own = eyes.slice(1).map((e) => ({ x: e.x + 9, y: 0, z: 0 }));
  const all = [...many, ...own];
  /** The things given a place, by index: the count is `cap`, and everyone's own is in it. */
  const fair = (got: readonly number[], cap: number) => {
    expect(new Set(got).size).toBe(got.length);
    expect(got).toHaveLength(cap);
    for (let i = 0; i < own.length; i++) expect(got).toContain(many.length + i);
    expect(got.some((i) => i < many.length)).toBe(true);
  };

  it('burning patches and their lights', () => {
    const quality = n === 2 ? 'high' : 'medium';
    const fires = new PatchFires(newScene(), { burn: () => {} } as unknown as Splats);
    fires.quality = quality;
    all.forEach((at, i) => fires.start(`${i}`, { splat: 0, middle: at, radius: 1, from: at, left: 60 }));
    fires.update(eyes);
    const drawn = [...(fires as unknown as { drawnLast: Set<string> }).drawnLast].map(Number);
    fair(drawn, FIRE.cap[quality]);
  });

  it('lasting effects', () => {
    const h = { move() {}, setLevel() {}, setOpen() {}, stop() {}, done: false };
    let live = 0;
    const fx = new LastingFx({ get loopRoom() { return 4 - live; }, start: () => (live++, h) } as unknown as GodotVfx);
    all.forEach((at, i) => fx.want(`${i}`, 'flame.torch', at));
    fx.update(eyes);
    fair(all.map((_, i) => i).filter((i) => fx.drawn(`${i}`)), 4);
  });

  it("shots' lamps", () => {
    const plan = new FlashLightPlan();
    for (const at of all) plan.blast(at.x, at.y, at.z, 4, 0);
    plan.update(eyes, 0.02, 0.02, 4, false);
    fair(plan.lamps.filter((l) => l.source).map((l) => all.findIndex((at) => at.x === l.x && at.z === l.z)), 4);
  });

  it("glowing surfaces' lamps", () => {
    const plan = new GlowLightPlan();
    plan.setPieces(all.map((at) => ({ ...at, r: 1, g: 1, b: 1, intensity: 1.5, reach: 4, outdoor: false })));
    fair([...plan.nearest(eyes, 4)], 4);
  });
});

it('two players by the same fires: the nearest to either, each once, as many as before', () => {
  const eyes = [NEAR, { ...NEAR, z: 1 }];
  const plan = new GlowLightPlan();
  plan.setPieces([1, 2, 3, 4, 5, 6].map((d) => ({ x: NEAR.x + d, y: 1.7, z: 0.4, r: 1, g: 1, b: 1, intensity: 1.5, reach: 4, outdoor: false })));
  expect([...plan.nearest(eyes, 4)].sort()).toEqual([0, 1, 2, 3]);
});

it('on High two players by different fires far apart have a light each', () => {
  vi.spyOn(ClusteredLightContainer, 'IsLightSupported').mockReturnValue(true);
  const scene = newScene();
  const fires = new PatchFires(scene, { burn: () => {} } as unknown as Splats);
  fires.quality = 'high';
  const held: Light[] = [];
  const host = { isDisposed: () => false, addLight: (l: Light) => void held.push(l) } as unknown as ClusteredLightContainer;
  fires.lightHost = () => host;
  for (let i = 0; i < 6; i++) fires.start(`a${i}`, { splat: 0, middle: { x: 2 + i * 0.1, y: 0, z: 0 }, radius: 1, from: AT, left: 60 });
  fires.start('b', { splat: 0, middle: { x: 209, y: 0, z: 0 }, radius: 1, from: AT, left: 60 });
  fires.update([{ x: 0, y: 1.7, z: 0 }, FAR]);
  expect(held.map((l) => Math.round((l as PointLight).position.x)).sort((a, b) => a - b)).toEqual([2, 209]);
});

it('one player alone: nearest first, as ever', () => {
  const plan = new GlowLightPlan();
  plan.setPieces([9, 3, 6, 1].map((x) => ({ x, y: 0, z: 0, r: 1, g: 1, b: 1, intensity: 1.5, reach: 4, outdoor: false })));
  expect([...plan.nearest(AT, 3)]).toEqual([3, 1, 2]);
});

it('glow lamps choose again as soon as any player has moved', () => {
  const plan = new GlowLightPlan();
  plan.setPieces([{ x: 0, y: 0, z: 0, r: 1, g: 1, b: 1, intensity: 1.5, reach: 4, outdoor: false }]);
  const second = { ...FAR };
  plan.update([FAR, second], 0, 0.01, 2, false);
  second.x = 3;
  plan.update([FAR, second], GLOW_LIGHT.every / 10, 0.01, 2, false);
  expect(plan.lamps.some((l) => l.piece === 0)).toBe(true);
});

it('one eye alone measures as it did', () => {
  expect(eyeDistance({ x: 3, y: 4, z: 0 }, AT)).toBe(5);
  expect(eyeDistance([{ x: 3, y: 4, z: 0 }], AT)).toBe(5);
  expect(FIRE.lod.range).toBe(70);
});

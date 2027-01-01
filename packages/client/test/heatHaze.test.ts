import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HEAT_HAZE, HeatHaze, blastColumn, blastHeat, exhaustHeat, fireColumn, fireHeat, lastingHeat, nearFade, pickColumns, rippleBeats, rippleMotion, screenColumn, type FireCalls } from '../src/game/heatHaze.ts';

describe('heat haze: the heat', () => {
  it('a blast is hot at once, holds, then cools away by its life', () => {
    const b = HEAT_HAZE.blast;
    expect(blastHeat(-0.1)).toBe(0);
    expect(blastHeat(b.rise / 2)).toBeCloseTo(0.5);
    expect(blastHeat(b.hold - 0.01)).toBe(1);
    expect(blastHeat((b.hold + b.life) / 2)).toBeGreaterThan(0);
    expect(blastHeat((b.hold + b.life) / 2)).toBeLessThan(0.5);
    expect(blastHeat(b.life)).toBe(0);
  });

  it('a fire eases in as it catches and out as it dies', () => {
    expect(fireHeat(0, null)).toBe(0);
    expect(fireHeat(HEAT_HAZE.fire.rise, null)).toBe(1);
    expect(fireHeat(60, HEAT_HAZE.fire.fade / 2)).toBeCloseTo(0.5);
    expect(fireHeat(60, HEAT_HAZE.fire.fade)).toBe(0);
  });

  it('an exhaust idles low and grows with speed', () => {
    expect(exhaustHeat(0)).toBe(HEAT_HAZE.exhaust.idle);
    expect(exhaustHeat(-40)).toBe(HEAT_HAZE.exhaust.full);
    expect(exhaustHeat(HEAT_HAZE.exhaust.fullSpeed / 2)).toBeGreaterThan(HEAT_HAZE.exhaust.idle);
  });

  it('flames and fires have columns; candles, glows and charge balls none', () => {
    expect(lastingHeat('flame.candle')).toBeNull();
    expect(lastingHeat('loot.weapon')).toBeNull();
    expect(lastingHeat('charge.sentry_arc')).toBeNull();
    expect(lastingHeat('portal')).toBeNull();
    const camp = lastingHeat('flame.campfire')!;
    expect(lastingHeat('flame.campfire', 2)!.h).toBeCloseTo(camp.h * 2);
    expect(lastingHeat('fire.vehicle')!.w).toBeGreaterThan(lastingHeat('flame.torch')!.w);
    expect(lastingHeat('status.burn')!.drop).toBeGreaterThan(0);
    expect(lastingHeat('flame.something_new')).not.toBeNull();
  });

  it('columns grow with a fire or a blast, within bounds', () => {
    expect(fireColumn(0.1).w).toBe(0.4);
    expect(fireColumn(3).h).toBeGreaterThan(fireColumn(1).h);
    expect(fireColumn(100).h).toBe(6);
    expect(blastColumn(6).w).toBeGreaterThan(blastColumn(2).w);
    expect(blastColumn(100).h).toBe(10);
  });
});

describe('heat haze: Reduce flashing', () => {
  it('with the setting on, the ripple beats under once a second, and is smaller', () => {
    expect(rippleBeats(true)).toBeLessThan(1);
    expect(rippleBeats(false)).toBeGreaterThan(rippleBeats(true));
    expect(rippleMotion(true).amp).toBeLessThan(rippleMotion(false).amp);
  });

  it('no column bends more than a few pixels, so it never sweeps a bright edge across the view', () => {
    expect(HEAT_HAZE.ampPx).toBeLessThanOrEqual(4);
  });
});

describe('heat haze: on the screen', () => {
  const engine = new NullEngine({ renderWidth: 800, renderHeight: 450, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
  const scene = new Scene(engine);
  const camera = new FreeCamera('cam', new Vector3(0, 1.7, 0), scene);
  camera.setTarget(new Vector3(0, 1.7, 10));
  camera.minZ = 0.1;
  scene.activeCamera = camera;
  const vp = () => {
    camera.getViewMatrix(true);
    const p5 = camera.getProjectionMatrix(true).m[5]!;
    return { vp: camera.getTransformationMatrix().m, p5 };
  };

  it('a column ahead lands in the middle of the screen; behind the camera it is left out', () => {
    const { vp: m, p5 } = vp();
    const ahead = screenColumn({ x: 0, y: 0, z: 10, w: 1, h: 3, s: 1 }, m, p5, 16 / 9, 450)!;
    expect(ahead).not.toBeNull();
    expect(ahead.bx / (16 / 9)).toBeCloseTo(0.5, 2);
    expect(ahead.ty).toBeGreaterThan(ahead.by);
    expect(ahead.ampPx).toBeGreaterThanOrEqual(HEAT_HAZE.minAmpPx);
    expect(ahead.ampPx).toBeLessThanOrEqual(HEAT_HAZE.ampPx);
    expect(screenColumn({ x: 0, y: 0, z: -10, w: 1, h: 3, s: 1 }, m, p5, 16 / 9, 450)).toBeNull();
    // Far off, a smaller column on the screen with no finer grain than minWavePx a ripple.
    const far = screenColumn({ x: 0, y: 0, z: 55, w: 1, h: 3, s: 1 }, m, p5, 16 / 9, 450)!;
    expect(far.halfW).toBeLessThan(ahead.halfW);
    const farPx = Math.hypot(far.tx - far.bx, far.ty - far.by) * 450;
    expect(farPx / (far.k / (2 * Math.PI))).toBeGreaterThanOrEqual(HEAT_HAZE.minWavePx - 1e-6);
  });

  it('the heaviest columns are kept, up to the most the pass takes', () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ weight: i }));
    const kept = pickColumns(list);
    expect(kept.length).toBe(HEAT_HAZE.max);
    expect(kept[0]!.weight).toBe(11);
  });

  it('standing in the hot air, its column is gone (the view would swim); a few metres off it is whole', () => {
    expect(nearFade(0.2, 1.6, { w: 1, h: 3 })).toBe(0);
    expect(nearFade(8, 1.6, { w: 1, h: 3 })).toBe(1);
    expect(nearFade(2, 1.6, { w: 1, h: 3 })).toBeGreaterThan(0);
  });

  let haze: HeatHaze | null = null;
  afterEach(() => {
    haze?.dispose();
    haze = null;
  });

  const fakeFires = () => {
    const calls: string[] = [];
    const fires: FireCalls = {
      start: (key) => void calls.push(`start ${key}`),
      set: (key) => void calls.push(`set ${key}`),
      end: (key) => void calls.push(`end ${key}`),
      clear: () => void calls.push('clear'),
    };
    return { fires, calls };
  };

  it('reads fires through their own calls (which still run), attaches the pass (once its shader is ready) while heat is in view and lets go after', () => {
    haze = new HeatHaze(scene, 'medium', () => null, () => false);
    const { fires, calls } = fakeFires();
    haze.watchFires(fires);
    // (The page's own clock: a fire notes when it caught by that one, and a slow start had it catch after the test's.)
    let t = performance.now();
    haze.update(t);
    expect(haze.columns).toBe(0);
    expect(haze.stats.attached).toBe(false);
    // The pass is made on the first frame, unattached; it attaches only once its shader is ready (NullEngine never
    // compiles one: say it is).
    const pass = (haze as unknown as { pp: { isReady(): boolean } }).pp;
    expect(pass).toBeTruthy();
    pass.isReady = () => false;
    fires.start('early', { middle: { x: 0, y: 0, z: 8 }, radius: 1, left: 30 });
    for (let i = 0; i < 120; i++) haze.update((t += 1000 / 60));
    expect(haze.columns).toBe(1);
    expect(haze.stats.attached).toBe(false);
    fires.end('early');
    calls.length = 0;
    for (let i = 0; i < 60 * (HEAT_HAZE.fire.fade + 0.5); i++) haze.update((t += 1000 / 60));
    pass.isReady = () => true;
    fires.start('a', { middle: { x: 0, y: 0, z: 8 }, radius: 1, left: 30 });
    expect(calls).toEqual(['start a']);
    for (let i = 0; i < 120; i++) haze.update((t += 1000 / 60));
    expect(haze.columns).toBe(1);
    expect(haze.stats.attached).toBe(true);
    expect(camera._postProcesses.filter(Boolean).length).toBe(1);
    fires.end('a');
    expect(calls).toEqual(['start a', 'end a']);
    for (let i = 0; i < 60 * (HEAT_HAZE.fire.fade + HEAT_HAZE.linger + 0.5); i++) haze.update((t += 1000 / 60));
    expect(haze.columns).toBe(0);
    expect(haze.stats.attached).toBe(false);
    expect(camera._postProcesses.filter(Boolean).length).toBe(0);
  });

  it('a fire behind a wall makes no haze (the occlusion ray), nor one past its range', () => {
    haze = new HeatHaze(scene, 'medium', () => ({ dist: 1 }), () => false);
    const { fires } = fakeFires();
    haze.watchFires(fires);
    fires.start('hid', { middle: { x: 0, y: 0, z: 8 }, radius: 1, left: 30 });
    fires.start('far', { middle: { x: 0, y: 0, z: HEAT_HAZE.range + 5 }, radius: 1, left: 30 });
    let t = 1000;
    for (let i = 0; i < 120; i++) haze.update((t += 1000 / 60));
    expect(haze.columns).toBe(0);
    expect(haze.stats.sources).toBe(2);
  });

  it('a blast shows at once and is gone after its life; an exhaust only while asked for', () => {
    haze = new HeatHaze(scene, 'medium', () => null, () => true);
    let t = performance.now();
    haze.blast({ x: 0, y: 0.5, z: 12 }, 4);
    haze.update((t += 50));
    haze.update((t += 50));
    expect(haze.columns).toBe(1);
    for (let i = 0; i < 60 * (HEAT_HAZE.blast.life + 0.2); i++) haze.update((t += 1000 / 60));
    expect(haze.columns).toBe(0);
    const node = new TransformNode('car', scene);
    node.position.set(2, 0, 9);
    const now = performance.now();
    haze.exhaust('car', node, [0.5, 0.4, -2], exhaustHeat(0));
    haze.update(now + 16);
    expect(haze.columns).toBe(1);
    haze.update(now + 400);
    expect(haze.columns).toBe(0);
    node.dispose();
  });

  it('lasting flames are read every frame; candles left out', () => {
    haze = new HeatHaze(scene, 'medium', () => null, () => false);
    const wants = [
      { key: 'flame.brazier', at: { x: 1, y: 1, z: 9 } },
      { key: 'flame.candle', at: { x: -1, y: 1, z: 9 } },
    ];
    haze.watchLasting({ forEachWanted: (fn) => wants.forEach((w) => fn(w.key, w.at, {})) });
    haze.update(1000);
    haze.update(1016);
    expect(haze.stats.sources).toBe(1);
    expect(haze.columns).toBe(1);
    haze.hold = true;
    haze.update(1032);
    expect(haze.stats.attached).toBe(false);
  });
});

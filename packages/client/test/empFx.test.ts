/** The EMP's broken ring (game/empFx.ts): what it says by its shape, and when. */
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { THROWABLE_DEFS } from '@tiletrigger/shared';
import { BURST, EmpFx, OffTimes, arcSpans, burstAt, dashSpans, dashesLeft, empMaterial, mineOffSeconds, mountOffSeconds } from '../src/game/empFx.ts';

const TURN = Math.PI * 2;
const open = (spans: [number, number][]) => TURN - spans.reduce((s, [a, b]) => s + (b - a), 0);

describe('the shapes', () => {
  it('before the muzzle: three arcs with gaps, one closed ring at full charge, closing all the way in between', () => {
    expect(arcSpans(0)).toHaveLength(3);
    expect(open(arcSpans(0))).toBeGreaterThan(2);
    expect(open(arcSpans(1))).toBeCloseTo(0, 6);
    for (let i = 0; i < 10; i++) expect(open(arcSpans((i + 1) / 10))).toBeLessThan(open(arcSpans(i / 10)));
  });

  it('dashes go round clockwise from the top', () => {
    const s = dashSpans(12, 0.7);
    expect(s[0]![1]).toBeCloseTo(Math.PI / 2, 6);
    for (let i = 1; i < 12; i++) expect(s[i]![1]).toBeLessThan(s[i - 1]![0]);
  });

  it('a halo goes out dash by dash, never comes back, and the last stands to the very end', () => {
    expect([1, 0.99, 0.5, 0.05, 0.001, 0].map((v) => dashesLeft(v))).toEqual([12, 12, 6, 1, 1, 0]);
  });
});

describe('the burst', () => {
  it('eases out to its true reach in half a second, stands, and goes; never brighter than its cap, never brighter again once it fades', () => {
    expect(burstAt(0)).toEqual({ out: 0, alpha: 0 });
    expect(burstAt(500).out).toBe(1);
    const all = Array.from({ length: 120 }, (_, i) => burstAt(i * 10));
    const top = Math.max(...all.map((b) => b.alpha));
    expect(top).toBeLessThanOrEqual(0.8);
    let turns = 0;
    for (let i = 2; i < all.length; i++) if (Math.sign(all[i]!.alpha - all[i - 1]!.alpha) < 0 && all[i - 1]!.alpha === top) turns++;
    expect(turns).toBe(1);
    expect(all.at(-1)!.alpha).toBe(0);
    // Eased in: no more than a quarter of it in a 60th of a second.
    expect(burstAt(17).alpha).toBeLessThan(0.2);
  });

  it('is drawn once, at its reach, and leaves nothing behind', () => {
    const scene = new Scene(new NullEngine());
    const fx = new EmpFx(scene);
    fx.burst({ x: 1, y: 2, z: 3 }, 6, 1000);
    fx.update(1000 + BURST.spread);
    const ring = scene.meshes.find((m) => m.name === 'empBurst')!;
    expect(ring.scaling.x).toBeCloseTo(6, 5);
    expect(ring.scaling.y).toBe(ring.scaling.x);
    fx.update(1000 + BURST.spread + BURST.stand + BURST.fade);
    expect(fx.active).toBe(0);
    expect(scene.meshes.filter((m) => m.name === 'empBurst')).toHaveLength(0);
  });

  it('has no white in it, and the brightest channel well under full', () => {
    const c = empMaterial(new Scene(new NullEngine()), 'line').emissiveColor;
    expect(Math.max(c.r, c.g, c.b)).toBeLessThan(0.65);
    expect(c.r).toBeLessThan(c.b / 2);
  });
});

describe('what is off', () => {
  it('vehicles 4 s, turrets 6 s, a mine until it is armed again', () => {
    expect(mountOffSeconds('vehicle')).toBe(4);
    expect(mountOffSeconds('turret')).toBe(6);
    expect(mountOffSeconds('sentry')).toBe(6);
    expect(mineOffSeconds('mine')).toBe(4 + THROWABLE_DEFS.mine.projectile.mine!.armSeconds);
  });

  it('hit again its time starts anew, and one nobody told of stays whole', () => {
    const t = new OffTimes();
    t.hit('m1', 4, 0);
    expect(t.share('m1', 3000)).toBeCloseTo(0.25);
    t.hit('m1', 4, 3000);
    expect(t.share('m1', 3000)).toBe(1);
    expect(t.share('m1', 5000)).toBeCloseTo(0.5);
    expect(t.on('m1', 6999)).toBe(true);
    expect(t.on('m1', 7000)).toBe(false);
    expect(t.share('m2', 5000)).toBe(1);
    expect(t.on('m2', 0)).toBe(false);
  });

  it('wears a halo while asked for, with fewer dashes as its time runs, and none the frame after', () => {
    const scene = new Scene(new NullEngine());
    const fx = new EmpFx(scene);
    fx.times.hit('m1', 4, 0);
    fx.halo('m1', { x: 0, y: 2, z: 0 }, 0.4, 0);
    fx.update(0);
    const mesh = scene.meshes.find((m) => m.name === 'empHalo_m1')!;
    const whole = mesh.subMeshes![0]!.indexCount;
    fx.halo('m1', { x: 0, y: 2, z: 0 }, 0.4, 2000);
    fx.update(2000);
    expect(mesh.subMeshes![0]!.indexCount).toBe(whole / 2);
    expect(mesh.subMeshes![0]!.indexStart).toBe(whole / 2);
    fx.times.hit('m1', 4, 2100);
    fx.halo('m1', { x: 0, y: 2, z: 0 }, 0.4, 2100);
    fx.update(2100);
    expect(mesh.subMeshes![0]!.indexCount).toBe(whole);
    fx.update(2116);
    expect(fx.halosShown).toBe(0);
    expect(scene.meshes).toHaveLength(0);
  });
});

it('the ring before a gun goes with the gun', () => {
  const scene = new Scene(new NullEngine());
  const fx = new EmpFx(scene);
  const gun = new TransformNode('gun', scene);
  fx.muzzle(gun, { x: 0, y: 0, z: 0.4 }, 0, 0);
  fx.muzzle(gun, { x: 0, y: 0, z: 0.4 }, 1, 16);
  expect(scene.meshes).toHaveLength(2);
  gun.dispose();
  expect(scene.meshes).toHaveLength(0);
  const next = new TransformNode('gun', scene);
  fx.muzzle(next, { x: 0, y: 0, z: 0.4 }, 0, 32);
  expect(scene.meshes).toHaveLength(2);
});

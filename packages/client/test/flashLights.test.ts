/**
 * Muzzle flashes and explosions light the world (docs/LOOK.md, "Light from shots and blasts"): a few short-lived
 * lamps, nearest first, capped by tier and by the light mask's room; with Reduce flashing a gun firing is one steady,
 * eased glow (never a strobe at its rate of fire) and nothing jumps between frames.
 */
import { describe, expect, it } from 'vitest';
import { FLASH_LIGHT, FlashLightPlan, lampsWanted, maskRoom, sharpLevel } from '../src/game/flashLightPlan.ts';

const cam = { x: 0, y: 1.6, z: 0 };
const DT = 1 / 60;

/** Fires `key` every `interval` s for `seconds`, stepping frames; the brightest lamp's intensity each frame. */
function fire(plan: FlashLightPlan, calm: boolean, interval: number, seconds: number, cap = 4, from = 0): number[] {
  const out: number[] = [];
  let next = from;
  for (let t = from; t < from + seconds; t += DT) {
    if (t >= next - 1e-9) {
      plan.muzzle('me', 0, 1.4, -1, t);
      next += interval;
    }
    plan.update(cam, t, DT, cap, calm);
    out.push(Math.max(0, ...plan.lamps.map((l) => l.intensity)));
  }
  return out;
}

describe('flash lights', () => {
  it('caps the lamps by tier and by the mask room', () => {
    expect(lampsWanted('low', 99)).toBe(FLASH_LIGHT.pool.low);
    expect(lampsWanted('high', 99)).toBe(8);
    expect(lampsWanted('medium', 4)).toBeLessThanOrEqual(4);
    expect(lampsWanted('high', 3)).toBe(3);
    expect(lampsWanted('high', 0)).toBe(0);
    for (const q of ['low', 'medium', 'high'] as const) expect(FLASH_LIGHT.pool[q]).toBeLessThanOrEqual(8);
  });

  it("counts the mask's room beyond its lamps and the fire's reserve", () => {
    // A desktop: 32 lamps a layer, 64 rows of tiles in a 4096 texture: 64 layers.
    expect(maskRoom({ lamps: 40, perLayer: 32, verticalTiles: 64, maxTexture: 4096 }, 2)).toBe(64 * 32 - 42);
    // A phone with a full mask: no room, so no flash lamp can put the map's lamps out.
    expect(maskRoom({ lamps: 254, perLayer: 4, verticalTiles: 64, maxTexture: 4096 }, 2)).toBe(0);
    expect(maskRoom({ lamps: 250, perLayer: 4, verticalTiles: 64, maxTexture: 4096 }, 2)).toBe(4);
    expect(maskRoom(null, 2)).toBe(0);
    expect(maskRoom({ lamps: 3, perLayer: 0, verticalTiles: 0, maxTexture: 0 }, 2)).toBe(0);
  });

  it('a shot is a quick flare; a blast flares and dies away over its life', () => {
    expect(sharpLevel('muzzle', 0, 0)).toBe(1);
    expect(sharpLevel('muzzle', 0.15, 0)).toBeLessThan(0.05);
    expect(sharpLevel('blast', FLASH_LIGHT.blast.rise, 0.5)).toBeCloseTo(1);
    expect(sharpLevel('blast', 0.3, 0.5)).toBeLessThan(0.5);
    expect(sharpLevel('blast', 0.6, 0.5)).toBe(0);
  });

  it('gives lamps to the nearest sources first, at most the cap', () => {
    const plan = new FlashLightPlan();
    for (let i = 0; i < 6; i++) plan.muzzle(`p${i}`, 0, 1, -2 - 5 * i, 0);
    plan.update(cam, 0, DT, 3, false);
    const lit = plan.lamps.filter((l) => l.intensity > 0);
    expect(lit).toHaveLength(3);
    expect(lit.map((l) => l.source).sort()).toEqual(['p0', 'p1', 'p2']);
    // Beyond range: no lamp.
    const far = new FlashLightPlan();
    far.muzzle('x', 0, 1, -FLASH_LIGHT.range - 5, 0);
    expect(far.update(cam, 0, DT, 4, false)).toBe(0);
  });

  it('sources go once dark, and the lamps are free again', () => {
    const plan = new FlashLightPlan();
    plan.blast(0, 1, -4, 2, 0);
    for (let t = 0; t < 2; t += DT) plan.update(cam, t, DT, 4, false);
    expect(plan.sources.size).toBe(0);
    expect(plan.lamps.every((l) => l.intensity === 0 && l.source === null)).toBe(true);
  });

  it('Reduce flashing: a gun firing 10 rounds a second is one steady, dimmer glow, never jumping', () => {
    const sharp = fire(new FlashLightPlan(), false, 0.1, 2);
    const calm = fire(new FlashLightPlan(), true, 0.1, 2);
    // Off: it flickers with each round (full, then nearly dark before the next).
    const sharpTail = sharp.slice(30);
    expect(Math.max(...sharpTail)).toBeCloseTo(FLASH_LIGHT.muzzle.intensity);
    expect(Math.min(...sharpTail)).toBeLessThan(0.3 * FLASH_LIGHT.muzzle.intensity);
    // On: no frame changes by more than the eased rate, it holds steady while firing and it is dimmer.
    const step = Math.max(...calm.slice(1).map((v, i) => Math.abs(v - calm[i]!)));
    const peak = FLASH_LIGHT.muzzle.intensity * FLASH_LIGHT.calm.muzzle;
    expect(step).toBeLessThanOrEqual(peak * FLASH_LIGHT.calm.rise * DT * 1.05);
    const tail = calm.slice(30);
    expect(Math.min(...tail)).toBeGreaterThan(0.95 * peak);
    expect(Math.max(...calm)).toBeLessThanOrEqual(peak + 1e-9);
  });

  it('Reduce flashing: a blast eases up and down, dimmer, never a blink', () => {
    const plan = new FlashLightPlan();
    plan.blast(0, 1, -5, 4.5, 0, 0.8);
    const seen: number[] = [];
    for (let t = 0; t < 3; t += DT) {
      plan.update(cam, t, DT, 4, true);
      seen.push(Math.max(0, ...plan.lamps.map((l) => l.intensity)));
    }
    const peak = FLASH_LIGHT.blast.intensity * FLASH_LIGHT.calm.blast * 0.8;
    expect(Math.max(...seen)).toBeLessThanOrEqual(peak + 1e-9);
    expect(Math.max(...seen)).toBeGreaterThan(0.5 * peak);
    // Up over at least a fifth of a second, no frame-to-frame jump above the eased rate.
    expect(seen.findIndex((v) => v >= 0.9 * Math.max(...seen))).toBeGreaterThanOrEqual(12);
    const step = Math.max(...seen.slice(1).map((v, i) => Math.abs(v - seen[i]!)));
    expect(step).toBeLessThanOrEqual(peak * FLASH_LIGHT.calm.rise * DT * 1.05);
    expect(seen[seen.length - 1]).toBe(0);
  });

  it('Reduce flashing: a lamp losing its source fades where it is before lighting another', () => {
    const plan = new FlashLightPlan();
    plan.muzzle('a', 0, 1, -2, 0);
    let t = 0;
    for (; t < 0.5; t += DT) {
      plan.muzzle('a', 0, 1, -2, t);
      plan.update(cam, t, DT, 1, true);
    }
    const lamp = plan.lamps[0]!;
    expect(lamp.source).toBe('a');
    // A nearer source takes the one lamp: the lamp lets 'a' go, fading at its spot, then lights 'b'.
    let before = lamp.intensity;
    let jumped = false;
    for (let k = 0; k < 60; k++, t += DT) {
      plan.muzzle('b', 0, 1, -1, t);
      plan.update(cam, t, DT, 1, true);
      if (Math.abs(lamp.intensity - before) > before * 0 + 0.2) jumped = true;
      before = lamp.intensity;
    }
    expect(jumped).toBe(false);
    expect(lamp.source).toBe('b');
    expect(lamp.z).toBe(-1);
  });
});

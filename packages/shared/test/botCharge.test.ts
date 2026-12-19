// Charge weapons (the Hyper Lumen Rifle X, docs/weapons/2026-12-14-group1-plan.md): a bot holds the trigger to charge
// and lets go to fire, a short charge up close and a full one far off (bots/aim.ts AimModel.trigger).
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, createRng, getWeapon } from '../src/index.ts';
import { AimModel, type AimContext } from '../src/bots/aim.ts';
import { fireReach } from '../src/bots/weaponBands.ts';

/** A Normal bot lined up on a still target `dist` m off for `seconds`: the lengths of its holds (each let go fires). */
function holds(dist: number, seconds: number): number[] {
  const def = getWeapon('core.lumen');
  const aim = new AimModel(createRng(11), BOT_DIFFICULTIES.normal, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(12));
  const out: number[] = [];
  let run = 0;
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    const ctx: AimContext = { tick: t, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: true, weapon: def, reach: fireReach(def) };
    const target = { slot: 1, pos: { x: 0, y: 0, z: dist } };
    aim.track(ctx, target);
    const sol = aim.solve(ctx, target);
    if (aim.trigger(ctx, sol, sol.yaw, sol.pitch, true)) run++;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  return out;
}

describe('a bot with a charge weapon', () => {
  it('holds and lets go: short charges up close, full ones far off', () => {
    const max = getWeapon('core.lumen').charge!.maxTicks;
    const near = holds(10, 6);
    const far = holds(70, 6);
    expect(near.length).toBeGreaterThanOrEqual(4);
    expect(far.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...near)).toBeLessThan(max / 2);
    expect(Math.min(...far)).toBeGreaterThanOrEqual(max);
    expect(fireReach(getWeapon('core.lumen'))).toBe(null);
  });

  it('lets go only with a clear line to them, and keeps its charge through a moment out of sight', () => {
    // (Before, the line was asked only as the charge started, and a target out of sight a tick let it go: in bot
    // matches most charged shots went into the cover they had stepped behind, 4 hits in 113.)
    const def = getWeapon('core.lumen');
    const aim = new AimModel(createRng(11), BOT_DIFFICULTIES.normal, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(12));
    const target = { slot: 1, pos: { x: 0, y: 0, z: 30 } };
    const ctxAt = (t: number): AimContext => ({ tick: t, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: true, weapon: def, reach: fireReach(def) });
    // Ticks 0-9 in the clear: it starts charging. 10-24 behind cover (its fire held: the brain's forced let-go),
    // 25-44 back in sight with the line blocked, then clear again.
    let released = -1;
    let started = false;
    for (let t = 0; t < 120 && released < 0; t++) {
      const ctx = ctxAt(t);
      aim.track(ctx, target);
      const sol = aim.solve(ctx, target);
      const pull = t >= 10 && t < 25
        ? aim.trigger(ctx, { yaw: sol.yaw + 9, pitch: 0, dist: 1, halfAngle: 0 }, sol.yaw, sol.pitch, false)
        : aim.trigger(ctx, sol, sol.yaw, sol.pitch, true, () => t < 10 || t >= 45);
      if (pull) started = true;
      else if (started) released = t;
    }
    expect(started).toBe(true);
    expect(released).toBeGreaterThanOrEqual(45);
  });
});

describe('a bot with the Repulsion Cannon', () => {
  /** Ticks a Normal bot holds the trigger, lined up on a still target `dist` m off for 3 s. */
  function held(dist: number): number {
    const def = getWeapon('core.repulsion');
    const aim = new AimModel(createRng(21), BOT_DIFFICULTIES.normal, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(22));
    let n = 0;
    for (let t = 0; t < 3 * TICK_RATE; t++) {
      const ctx: AimContext = { tick: t, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: true, weapon: def, reach: fireReach(def) };
      const target = { slot: 1, pos: { x: 0, y: 0, z: dist } };
      aim.track(ctx, target);
      const sol = aim.solve(ctx, target);
      if (aim.trigger(ctx, sol, sol.yaw, sol.pitch, true)) n++;
    }
    return n;
  }

  it('winds it up only with them close, and holds through the wind-up', () => {
    const wind = getWeapon('core.repulsion').windupTicks!;
    expect(held(4)).toBeGreaterThan(wind);
    expect(held(15)).toBe(0);
  });
});

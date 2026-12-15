// Long shots (core-feel review 2026-12-11, B4: rifle fire at 35-60 m hit 6-9 % and was a quarter to a third of all
// rounds on St. Jasper's; docs/BOTS.md "Long shots"): past its gun's reach a bot fires single aimed shots, past the
// gun's far end none unless it is being shot at; inside the reach nothing changes.
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, createRng, getWeapon } from '../src/index.ts';
import { AimModel, type AimContext } from '../src/bots/aim.ts';
import { FAR_SHOTS, botBand, fireReach } from '../src/bots/weaponBands.ts';

/**
 * A Normal bot standing still with `gun`, its aim held dead on a still target `dist` m off for `seconds`: the rounds
 * it would fire (ticks it pulls, at most one per the gun's interval) and the longest run of pulls in a row.
 */
function fire(gun: string, dist: number, seconds: number, opts: { pressed?: boolean; reach?: boolean } = {}) {
  const def = getWeapon(gun);
  const aim = new AimModel(createRng(11), BOT_DIFFICULTIES.normal, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(12));
  let rounds = 0;
  let next = 0;
  let run = 0;
  let longest = 0;
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    const ctx: AimContext = { tick: t, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: !!def.view.zoomFov, weapon: def, reach: opts.reach === false ? null : fireReach(def), pressed: opts.pressed };
    const target = { slot: 1, pos: { x: 0, y: 0, z: dist } };
    aim.track(ctx, target);
    const sol = aim.solve(ctx, target);
    // (Its crosshair exactly where it means it: lined up every tick.)
    const pull = aim.trigger(ctx, sol, sol.yaw, sol.pitch, true);
    if (pull && t >= next) {
      rounds++;
      next = t + def.fireIntervalTicks;
    }
    run = pull ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return { rounds, longest };
}

describe("a gun's reach", () => {
  it('is its hand-set range for everyday guns, its measured band for scoped ones; none for launchers and melee', () => {
    const rifle = getWeapon('core.rifle');
    expect(fireReach(rifle)![0]).toBe(rifle.botRange[1]);
    expect(fireReach(rifle)![1]).toBeGreaterThanOrEqual(rifle.botRange[1] * FAR_SHOTS.k);
    expect(fireReach(rifle)![1]).toBeGreaterThanOrEqual(botBand(rifle)[1]);
    const smg = getWeapon('core.smg');
    expect(fireReach(smg)![0]).toBe(smg.botRange[1]);
    expect(fireReach(smg)![0]).toBeLessThan(fireReach(rifle)![0]);
    const sniper = getWeapon('core.sniper');
    expect(fireReach(sniper)![0]).toBe(Math.max(sniper.botRange[1], botBand(sniper)[1]));
    expect(fireReach(getWeapon('core.rockets'))).toBe(null);
    expect(fireReach(getWeapon('core.knife'))).toBe(null);
  });
});

describe('long shots', () => {
  const rifle = getWeapon('core.rifle');
  const [reach, far] = fireReach(rifle)!;

  it('inside its reach a rifle fires as before: bursts', () => {
    const inside = fire('core.rifle', reach - 10, 10);
    const before = fire('core.rifle', reach - 10, 10, { reach: false });
    expect(inside).toEqual(before);
    expect(inside.longest).toBeGreaterThan(rifle.fireIntervalTicks * 2);
  });

  it('past its reach it taps: single rounds, a fraction of the rounds a burst puts out, never two pulls in a row', () => {
    const d = (reach + far) / 2;
    const taps = fire('core.rifle', d, 10);
    const bursts = fire('core.rifle', d, 10, { reach: false });
    console.log(`rifle at ${d.toFixed(0)} m, 10 s: ${taps.rounds} rounds tapped, ${bursts.rounds} in bursts before`);
    expect(taps.longest).toBe(1);
    expect(taps.rounds).toBeGreaterThanOrEqual(8);
    expect(taps.rounds).toBeLessThan(bursts.rounds * 0.5);
    // (About one every 0.55 to 0.9 s on Normal.)
    expect(taps.rounds).toBeLessThanOrEqual(20);
  });

  it('past its far end it holds its fire, unless it is being shot at: then it answers with taps', () => {
    expect(fire('core.rifle', far + 10, 10).rounds).toBe(0);
    const answer = fire('core.rifle', far + 10, 10, { pressed: true });
    expect(answer.rounds).toBeGreaterThan(0);
    expect(answer.longest).toBe(1);
  });

  it('an SMG taps where a rifle still bursts, and a sniper rifle is not held back at its own range', () => {
    const smg = getWeapon('core.smg');
    const [r, f] = fireReach(smg)!;
    expect(f).toBeLessThan(reach + 1);
    expect(fire('core.smg', (r + f) / 2, 10).longest).toBe(1);
    expect(fire('core.smg', f + 5, 10).rounds).toBe(0);
    expect(fire('core.rifle', (r + f) / 2, 10).longest).toBeGreaterThan(1);
    expect(fire('core.sniper', 100, 10)).toEqual(fire('core.sniper', 100, 10, { reach: false }));
  });

  it('covering fire at a spot is sprayed whatever the range', () => {
    const aim = new AimModel(createRng(11), BOT_DIFFICULTIES.normal, { ...CORE_BOT_PROFILES[3]!, accuracy: 50 }, createRng(12));
    let longest = 0;
    let run = 0;
    for (let t = 0; t < TICK_RATE * 5; t++) {
      const ctx: AimContext = { tick: t, eye: { x: 0, y: 1.6, z: 0 }, speed: 0, airborne: false, stance: 0, steady: false, weapon: rifle, reach: fireReach(rifle) };
      const pull = aim.trigger(ctx, { yaw: 0, pitch: 0, dist: reach + 10, halfAngle: 0.08, spray: true }, 0, 0, true);
      run = pull ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    expect(longest).toBeGreaterThan(rifle.fireIntervalTicks * 2);
  });
});

/**
 * A paced shot is a true one (owner, 2026-12-11; GUNPLAY_SPEC §14, "A semi-automatic's spray recovers from 0.1 s"):
 * a semi-automatic's or a burst trigger's spray starts to recover 6 ticks after a round instead of after a whole fire
 * interval, and the revolver family's recovery brings a Heavy Revolver's hip shot back true about 0.6 s after the last.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, SEMI_RECOVERY_DELAY_TICKS, TICK_DT, TICK_RATE, firingOf, getWeapon, gunplayOf, initPhysics, newGunState, recoilIdle, recoilShot, sprayHold, spreadOf, weaponCode, type GameEvent } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const still = { run: 0, airborne: false, stance: 1 };

/** The share of a cone (half-angle `cone`, uniform over its disc) that lands on a chest (0.68 x 0.62 m) at `dist` m. */
function chest(cone: number, dist: number): number {
  if (cone <= 0) return 1;
  const R = cone * dist;
  const N = 20000;
  let n = 0;
  for (let i = 0; i < N; i++) {
    const a = ((i * 0.61803398875) % 1) * 2 * Math.PI;
    const r = Math.sqrt((i + 0.5) / N) * R;
    if (Math.abs(Math.cos(a) * r) <= 0.34 && Math.abs(Math.sin(a) * r) <= 0.31) n++;
  }
  return n / N;
}

/** The cones of `n` hip shots fired `gap` ticks apart, the spray held `hold` ticks after each before it recovers. */
function paced(id: string, n: number, gap: number, hold: number, recovery?: number): number[] {
  const gp = gunplayOf(getWeapon(id));
  const a = recovery === undefined ? gp.accuracy! : { ...gp.accuracy!, recovery };
  const g = newGunState();
  const out: number[] = [];
  for (let s = 0; s < n; s++) {
    out.push(spreadOf(a, g, still));
    recoilShot(g, null);
    // (The tick a round leaves on is not an idle one: gap - 1 idle inputs between two rounds.)
    for (let t = 1; t < gap; t++) recoilIdle(g, null, a, hold);
  }
  return out;
}

describe('how long a trigger holds its spray (sprayHold)', () => {
  it('an automatic: its fire interval, as before; a semi-automatic or a burst trigger: 6 ticks, or its interval when shorter', () => {
    expect(SEMI_RECOVERY_DELAY_TICKS).toBe(6);
    expect(sprayHold({ mode: 'auto', interval: 4 })).toBe(4);
    expect(sprayHold({ mode: 'auto', interval: 50 })).toBe(50);
    expect(sprayHold({ mode: 'semi', interval: 40 })).toBe(6);
    expect(sprayHold({ mode: 'burst', interval: 24 })).toBe(6);
    expect(sprayHold({ mode: 'semi', interval: 4 })).toBe(4);
  });

  it('every automatic in the arsenal keeps its hold; every semi and burst trigger gets the short one', () => {
    for (const def of Object.values(CORE_WEAPONS)) {
      const f = firingOf(def);
      if (f.mode === 'auto') expect(sprayHold(f), def.id).toBe(f.interval);
      else expect(sprayHold(f), def.id).toBe(Math.min(6, f.interval));
    }
  });

  it('an automatic\'s spray is untouched: nothing recovers between the rounds of a held SMG', () => {
    const def = getWeapon('core.smg');
    const f = firingOf(def);
    const cones = paced('core.smg', 12, f.interval, sprayHold(f));
    const a = gunplayOf(def).accuracy!;
    for (let i = 0; i < 12; i++) expect(cones[i]).toBeCloseTo(Math.min(a.max, a.base + Math.max(0, i - a.tight) * a.perShot), 12);
  });
});

describe('the Heavy Revolver: paced shots are true', () => {
  const def = getWeapon('core.revolver');
  const f = firingOf(def);
  const a = gunplayOf(def).accuracy!;

  it('at its own top rate the second and third hip shots are as true as the first (before: 42 % and 11 % on a chest at 25 m)', () => {
    // Before: the spray held a whole cycle, and the family's recovery was 3 rounds a second.
    const before = paced('core.revolver', 3, f.interval, f.interval, 3);
    expect(before.map((c) => Math.round(c * 10000) / 10)).toEqual([0.5, 22.5, 44.5]);
    expect(before.map((c) => Math.round(chest(c, 25) * 100))).toEqual([100, 42, 11]);
    const after = paced('core.revolver', 3, f.interval, sprayHold(f));
    expect(after).toEqual([a.base, a.base, a.base]);
    expect(after.map((c) => Math.round(chest(c, 25) * 100))).toEqual([100, 100, 100]);
  });

  it('a hip shot is true again about 0.6 s after the last (and not much sooner)', () => {
    const g = newGunState();
    recoilShot(g, null);
    let ticks = 0;
    while (g.spray > 0 && ticks < 600) {
      recoilIdle(g, null, a, sprayHold(f));
      ticks++;
    }
    expect(ticks * TICK_DT).toBeGreaterThan(0.55);
    expect(ticks * TICK_DT).toBeLessThan(0.66);
    expect(ticks).toBeLessThan(f.interval);
    // A fifth of a second after the shot the cone is still wide: a round that soon (Rapid Fire) is a gamble.
    const soon = newGunState();
    recoilShot(soon, null);
    for (let t = 0; t < TICK_RATE / 5; t++) recoilIdle(soon, null, a, sprayHold(f));
    expect(chest(spreadOf(a, soon, still), 25)).toBeLessThan(0.75);
  });

  it('the family\'s quicker guns keep a little of the rhythm: the Hand Cannon at its own rate opens, but stays on a chest at 25 m', () => {
    const hc = getWeapon('core.hand_cannon');
    const hf = firingOf(hc);
    expect(hf.interval).toBeLessThan(f.interval);
    const cones = paced('core.hand_cannon', 3, hf.interval, sprayHold(hf));
    expect(cones[1]!).toBeGreaterThan(cones[0]! * 5);
    expect(cones[2]!).toBeGreaterThan(cones[1]!);
    expect(chest(cones[2]!, 25)).toBeGreaterThan(0.95);
    // Before: 42 % and 11 %, as the Heavy Revolver.
    const before = paced('core.hand_cannon', 3, hf.interval, hf.interval, 3);
    expect(before.map((c) => Math.round(chest(c, 25) * 100))).toEqual([100, 42, 11]);
  });

  it('in the match: the Heavy Revolver fired at its own pace has no spray left when each round leaves', () => {
    const tiles = [];
    for (let x = -2; x <= 4; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
    const match = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
    me.current = weaponCode(def);
    me.raiseTicks = 0;
    match.step();
    let seq = me.lastSeq;
    const sprays: number[] = [];
    let shots = 0;
    for (let t = 0; t < f.interval * 3 + 5 && shots < 3; t++) {
      // A click each time the gun is ready (held two ticks, then let go).
      const before = me.gun.spray;
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: t % f.interval < 2 ? BUTTON_FIRE : 0 }]);
      for (const e of match.step() as GameEvent[]) {
        if (e.e === 'shot' && e.s === me.slot) {
          sprays.push(before);
          shots++;
        }
      }
    }
    match.destroy();
    expect(sprays).toEqual([0, 0, 0]);
  });
});

describe('the other semi-automatics', () => {
  it('none is less accurate than before at its own top rate, and a Marksman\'s follow-up is tighter', () => {
    for (const def of Object.values(CORE_WEAPONS)) {
      const fm = firingOf(def);
      const acc = gunplayOf(def).accuracy;
      if (fm.mode === 'auto' || !acc || fm.burst) continue;
      const before = paced(def.id, 4, fm.interval, fm.interval, gunplayOf(def).family === 'revolver' ? 3 : undefined);
      const after = paced(def.id, 4, fm.interval, sprayHold(fm));
      for (let i = 0; i < 4; i++) expect(after[i]!, `${def.id} shot ${i + 1}`).toBeLessThanOrEqual(before[i]! + 1e-12);
    }
    const mk = firingOf(getWeapon('core.marksman'));
    const before = paced('core.marksman', 3, mk.interval, mk.interval);
    const after = paced('core.marksman', 3, mk.interval, sprayHold(mk));
    expect(after[1]!).toBeLessThan(before[1]! / 2);
    expect(after[2]!).toBeLessThan(before[2]! / 2);
  });
});

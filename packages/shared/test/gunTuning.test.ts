/**
 * The gun tuning of 2026-12-12 (owner; docs/core-feel/2026-12-12-gun-tuning.md, from the review's G3, G4 and
 * decision 6a). The numbers live in content/weapons/; these tests hold what they were tuned to do:
 *
 *  - G3: the SMG family's cone. At 25 m the Submachine Gun kills well inside its magazine with real spread (it took
 *    31 to 33 of its 32 rounds), still far behind the Assault Rifle there, and is as strong as ever at 10 m.
 *  - G4: the Assault Rifle's uncountered climb tapers (about 60 mrad after 10 rounds, 120 after 30; it was 86 and 257),
 *    and the two slow SMGs whose every round settled fully (APC9, Woodland SMG) have a small climb of their own.
 *  - 6a: the Squad Rifle, the M1 Garand and the Laser Blaster sit beside the benchmark guns.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_FIRE,
  DEFAULT_DEATHMATCH_RULES,
  FAMILY_DEFAULTS,
  PLAYER,
  TICK_RATE,
  falloffAt,
  firingOf,
  getWeapon,
  gunplayOf,
  initPhysics,
  kickOf,
  lookAngles,
  newGunState,
  recoilIdle,
  recoilShot,
  spreadOf,
  sprayHold,
  weaponCode,
  type MapDocument,
  type MatchRules,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap, wearPick } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 };
const still = { run: 0, airborne: false, stance: 1 };
const eye = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z });
const chest = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y + 1.1, z: p.z });
const mrad = (rad: number) => rad * 1000;

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x < 12; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0]]);
}

function give(c: Combatant, id: string): void {
  const def = getWeapon(id);
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
  c.fireCooldown = 0;
}

/**
 * The climb (rad) after each round of a held trigger nobody pulls down: a round every fire interval, the recoil
 * settling on the inputs between, as the match and the prediction step it (the sim check below holds the two together).
 */
function climb(id: string, rounds: number): number[] {
  const def = getWeapon(id);
  const firing = firingOf(def);
  const accuracy = gunplayOf(def).accuracy;
  const g = newGunState();
  const after: number[] = [];
  for (let n = 0; n < rounds; n++) {
    recoilShot(g, firing.kick);
    after.push(g.rp);
    for (let i = 1; i < firing.interval; i++) recoilIdle(g, firing.kick, accuracy, sprayHold(firing));
  }
  return after;
}

/** The cone (rad) each round of a held trigger leaves in, standing still, from the hip. */
function cones(id: string, rounds: number): number[] {
  const gp = gunplayOf(getWeapon(id));
  const g = newGunState();
  const out: number[] = [];
  for (let n = 0; n < rounds; n++) {
    out.push(spreadOf(gp.accuracy!, g, still));
    recoilShot(g, gp.kick);
  }
  return out;
}

/**
 * One fight in the match, as the gun report's lab fights it: the shooter at the origin, a still target `dist` m away,
 * the trigger held on the chest from the hip and the recoil pulled down in full; one magazine. A person's rounds are
 * rolled from their inputs' numbers, so `firstSeq` is the trial. Seconds from the first round to the kill and the
 * rounds fired by then; null when the magazine ran dry first.
 */
function fight(id: string, dist: number, firstSeq: number): { seconds: number; rounds: number } | null {
  const match = new Match(deck(), rules);
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  wearPick(match, b);
  a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  b.move = { pos: { x: dist, y: 0, z: 0 }, velY: 0, grounded: true };
  give(a, id);
  const def = getWeapon(id);
  const held = a.weapons.get(a.current)!;
  const aim = lookAngles(eye(a.move.pos), chest(b.move.pos));
  let seq = firstSeq;
  let first = -1;
  let out: { seconds: number; rounds: number } | null = null;
  for (let t = 0; t < 600; t++) {
    const fire = held.mag > 0;
    match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, ...aim, buttons: fire ? BUTTON_FIRE : 0, rc: [Math.max(0, a.gun.rp), a.gun.ry] }]);
    match.queueInputs(b.slot, [{ seq, forward: 0, right: 0, yaw: b.yaw, pitch: b.pitch, buttons: 0 }]);
    match.step();
    if (first < 0 && held.mag < def.magazine) first = t;
    if (!b.alive) {
      out = { seconds: (t - first) / TICK_RATE, rounds: def.magazine - held.mag };
      break;
    }
    // Dry, and the last rounds have landed: no kill this magazine.
    if (held.mag === 0 && t - first > def.magazine * def.fireIntervalTicks + TICK_RATE) break;
  }
  match.destroy();
  return out;
}

const median = (xs: number[]): number => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)]!;

/** `trials` fights: the share that killed inside the magazine, and the median time and rounds of those. */
function fights(id: string, dist: number, trials: number): { inMagazine: number; seconds: number; rounds: number } {
  const kills = Array.from({ length: trials }, (_, n) => fight(id, dist, 1 + n * 7919)).filter((k): k is { seconds: number; rounds: number } => k !== null);
  return { inMagazine: kills.length / trials, seconds: median(kills.map((k) => k.seconds)), rounds: median(kills.map((k) => k.rounds)) };
}

describe('G3: the SMG family\'s cone', () => {
  const SHARED = ['core.smg', 'core.apc9', 'core.p90', 'core.scorpion_evo', 'core.woodland_smg'];

  it('is steady for six rounds, then opens and stops at 50 mrad on the fifteenth (it was 90 on the nineteenth)', () => {
    const a = FAMILY_DEFAULTS.smg.accuracy;
    expect(a.max).toBeCloseTo(0.05, 10);
    expect(a.perShot).toBeCloseTo(0.005, 10);
    const c = cones('core.smg', 32);
    for (let i = 0; i <= 5; i++) expect(c[i], `round ${i + 1}`).toBe(a.base);
    for (let i = 6; i < 14; i++) expect(c[i]!, `round ${i + 1}`).toBeGreaterThan(c[i - 1]!);
    expect(c[13]!).toBeLessThan(a.max);
    for (let i = 14; i < 32; i++) expect(c[i], `round ${i + 1}`).toBe(a.max);
    // Still the family's character: steady, then increasingly wild (more than five times the settled cone by the
    // eleventh round, more than eight times at its widest).
    expect(c[10]!).toBeGreaterThan(a.base * 5);
    expect(a.max).toBeGreaterThan(a.base * 8);
  });

  it('is shared by the five SMGs without numbers of their own; the Compact Carbine (tighter: decision 19a) and the Amarillo keep theirs', () => {
    for (const id of SHARED) expect(gunplayOf(getWeapon(id)).accuracy, id).toEqual(FAMILY_DEFAULTS.smg.accuracy);
    expect(gunplayOf(getWeapon('core.compact_carbine')).accuracy).toMatchObject({ perShot: 0.004, max: 0.04 });
    expect(gunplayOf(getWeapon('core.amarillo')).accuracy).toMatchObject({ perShot: 0.004, max: 0.11 });
  });

  it('at 25 m the Submachine Gun kills well inside its magazine, still far slower than the Assault Rifle', () => {
    const smg = fights('core.smg', 25, 40);
    const rifle = fights('core.rifle', 25, 8);
    // Before the tune: 3.4 s and 33 rounds at the median, and only two fights in five ended inside the magazine.
    expect(smg.inMagazine).toBeGreaterThanOrEqual(0.9);
    expect(smg.seconds).toBeGreaterThanOrEqual(0.9);
    expect(smg.seconds).toBeLessThanOrEqual(1.5);
    expect(smg.rounds).toBeLessThanOrEqual(24);
    // Its ideal there is 13 rounds: the cone still costs it rounds.
    expect(smg.rounds).toBeGreaterThan(13);
    expect(rifle.inMagazine).toBe(1);
    expect(smg.seconds).toBeGreaterThan(rifle.seconds * 1.6);
  });

  it('the Compact Carbine, the SMG that reaches, stays the tighter one: a kill at 40 m inside its magazine (decision 19a)', () => {
    // 40 fights: 39 kill inside the 40 rounds, median 1.48 s and 23 rounds. With its old numbers (5, 70) 22 did
    // (1.68 s and 26 of those); with the family's (5, 50) 29 (1.55 s, 24). The Submachine Gun kills in none there.
    const carbine = fights('core.compact_carbine', 40, 40);
    expect(carbine.inMagazine).toBeGreaterThanOrEqual(0.9);
    expect(carbine.seconds).toBeLessThanOrEqual(1.55);
    expect(carbine.rounds).toBeLessThanOrEqual(24);
    expect(fights('core.smg', 40, 10).inMagazine).toBe(0);
  });

  it('at 10 m it is what it was: seven rounds, 0.4 s, quicker than the Assault Rifle', () => {
    const smg = fights('core.smg', 10, 8);
    const rifle = fights('core.rifle', 10, 4);
    expect(smg.inMagazine).toBe(1);
    expect(smg.rounds).toBe(7);
    expect(smg.seconds).toBeCloseTo(0.4, 2);
    expect(smg.seconds).toBeLessThan(rifle.seconds);
  });
});

describe('G4: climb that tapers', () => {
  it('the Assault Rifle: about 60 mrad after 10 rounds and 120 after 30, each round kicking no more than the last', () => {
    const k = gunplayOf(getWeapon('core.rifle')).kick!;
    const up = climb('core.rifle', 30);
    expect(mrad(up[9]!)).toBeGreaterThan(55);
    expect(mrad(up[9]!)).toBeLessThan(65);
    expect(mrad(up[29]!)).toBeGreaterThan(110);
    expect(mrad(up[29]!)).toBeLessThan(130);
    // The first three rounds are the old pattern's (10, 8.5, 8.5): a tap or a burst feels as it did.
    expect([0, 1, 2].map((i) => kickOf(k, i).pitch)).toEqual([0.01, 0.0085, 0.0085]);
    for (let i = 1; i < 30; i++) {
      expect(kickOf(k, i).pitch, `round ${i + 1}`).toBeLessThanOrEqual(kickOf(k, i - 1).pitch);
      expect(kickOf(k, i).pitch, `round ${i + 1}`).toBeGreaterThan(0);
    }
    // From the tenth round on it is a third of what it was (8.5 a round with no end: 257 mrad over the magazine).
    expect(kickOf(k, 29).pitch).toBeLessThanOrEqual(0.0085 / 2.5);
  });

  it('the rifle family: the Jungle Carbine climbs as the Assault Rifle does, the Burst Rifle\'s burst and the Squad Rifle are as they were', () => {
    expect(climb('core.jungle_carbine', 20)).toEqual(climb('core.rifle', 20));
    // A burst is three rounds, and the pattern starts again once the recoil has settled.
    const burst = gunplayOf(getWeapon('core.burst_rifle')).kick!;
    expect([0, 1, 2].map((i) => kickOf(burst, i).pitch)).toEqual([0.01, 0.0085, 0.0085]);
    // The Squad Rifle fires slowly enough to settle a little between rounds, so it already levelled off; it carries
    // the old pattern as its own (on the tapered one its recoil would sink back while the trigger is held).
    const squad = climb('core.squad_rifle', 20);
    expect(gunplayOf(getWeapon('core.squad_rifle')).kick!.pitch).toEqual([0.01, 0.0085]);
    expect(mrad(squad[9]!)).toBeGreaterThan(41);
    expect(mrad(squad[9]!)).toBeLessThan(43);
    expect(mrad(squad[19]!)).toBeGreaterThan(53);
    expect(mrad(squad[19]!)).toBeLessThan(55);
    for (let i = 1; i < 20; i++) expect(squad[i]!, `round ${i + 1}`).toBeGreaterThan(squad[i - 1]!);
  });

  it('the APC9 and the Woodland SMG have recoil now: a small climb that builds over the first rounds and then all but stops', () => {
    // Each fired slowly enough for the family's recoil to settle fully between rounds: 3 and 9 mrad, never more.
    const apc9 = climb('core.apc9', 30);
    const woodland = climb('core.woodland_smg', 25);
    const smg = climb('core.smg', 30);
    for (const [id, up] of [['core.apc9', apc9], ['core.woodland_smg', woodland]] as const) {
      for (let i = 1; i < 10; i++) expect(up[i]!, `${id} round ${i + 1}`).toBeGreaterThan(up[i - 1]!);
      // Small: under the Assault Rifle's 60 after 10 rounds, and under 60 over the whole magazine.
      expect(mrad(up[9]!), id).toBeGreaterThan(20);
      expect(mrad(up[9]!), id).toBeLessThan(50);
      expect(mrad(Math.max(...up)), id).toBeLessThan(60);
      // It tapers: the magazine's last ten rounds add less than half of what its first ten did.
      expect(up[up.length - 1]! - up[up.length - 11]!, id).toBeLessThan(up[9]! / 2);
    }
    // The APC9 stays the steadier SMG: under half the Submachine Gun's climb after 10 rounds, a sixth after 30.
    expect(apc9[9]!).toBeLessThan(smg[9]! / 2);
    expect(apc9[29]!).toBeLessThan(smg[29]! / 5);
    // The Woodland SMG's rounds each kick harder than the last, as its pattern was written (9, 11, 13, 15), and it
    // levels off where a round's kick and the settling between rounds meet.
    expect(mrad(woodland[24]! - woodland[19]!)).toBeLessThan(1);
  });

  it('in the match: a held, uncountered magazine climbs as the pattern says', () => {
    const held = (id: string, rounds: number): number => {
      const match = new Match(deck(), rules);
      const a = match.addHuman('a')!;
      a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
      give(a, id);
      const def = getWeapon(id);
      const gun = a.weapons.get(a.current)!;
      let seq = 0;
      let up = 0;
      for (let t = 0; t < 600 && def.magazine - gun.mag < rounds; t++) {
        match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_FIRE }]);
        match.step();
        up = a.gun.rp;
      }
      match.destroy();
      return up;
    };
    for (const [id, rounds] of [['core.rifle', 10], ['core.rifle', 30], ['core.apc9', 10], ['core.apc9', 30], ['core.woodland_smg', 10], ['core.woodland_smg', 25]] as const) {
      expect(held(id, rounds), `${id}, ${rounds} rounds`).toBeCloseTo(climb(id, rounds)[rounds - 1]!, 10);
    }
  });
});

describe('6a: the three newer guns beside the benchmark guns', () => {
  /** Ideal body kill up close: rounds, and seconds from the first round to the last. */
  const ideal = (id: string) => {
    const def = getWeapon(id);
    const rounds = Math.ceil(PLAYER.maxHealth / def.damage);
    return { rounds, seconds: ((rounds - 1) * def.fireIntervalTicks) / TICK_RATE };
  };

  it('the Squad Rifle takes five body rounds, not four: just ahead of the Assault Rifle up close instead of a third quicker', () => {
    expect(getWeapon('core.squad_rifle').damage).toBe(24);
    const squad = ideal('core.squad_rifle');
    const rifle = ideal('core.rifle');
    expect(squad.rounds).toBe(5);
    expect(squad.seconds).toBeCloseTo(0.467, 3);
    expect(rifle.seconds).toBeCloseTo(0.5, 3);
    expect(squad.seconds).toBeGreaterThan(rifle.seconds * 0.9);
    // In the match, at 10 and 25 m.
    for (const dist of [10, 25]) {
      const k = fights('core.squad_rifle', dist, 4);
      expect(k.inMagazine, `${dist} m`).toBe(1);
      expect(k.rounds, `${dist} m`).toBe(5);
    }
  });

  it('the M1 Garand fires every quarter of a second: three body rounds in 0.50 s, between the Assault Rifle and the Battle Rifle', () => {
    const def = getWeapon('core.m1_garand');
    expect(def.fireIntervalTicks).toBe(15);
    const garand = ideal('core.m1_garand');
    expect(garand.rounds).toBe(3);
    expect(garand.seconds).toBeCloseTo(0.5, 3);
    expect(garand.seconds).toBeGreaterThanOrEqual(ideal('core.rifle').seconds);
    expect(garand.seconds).toBeLessThanOrEqual(ideal('core.battle_rifle').seconds);
    expect(garand.seconds).toBeLessThanOrEqual(ideal('core.marksman').seconds);
    // Its three-round kill still holds to 50 m (its falloff only starts at 40 m).
    expect(Math.ceil(PLAYER.maxHealth / (def.damage * falloffAt(gunplayOf(def).falloff, 50)))).toBe(3);
  });

  it('the Laser Blaster overheats on the ninth quick shot, as its text says, and never at a shot every 17 ticks (decision 18a)', () => {
    /** Clicks every `every` ticks until it overheats or `clicks` run out: the shots it fired by then, and whether it overheated. */
    const clicking = (every: number, clicks: number): { shots: number; overheated: boolean } => {
      const match = new Match(deck(), rules);
      const a = match.addHuman('a')!;
      a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
      give(a, 'core.laser_blaster');
      const gun = a.weapons.get(a.current)!;
      let seq = 0;
      let shots = 0;
      let last = 0;
      for (let t = 0; t < every * clicks && !gun.overheated; t++) {
        match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: t % every === 0 ? BUTTON_FIRE : 0 }]);
        match.step();
        if ((gun.heat ?? 0) > last) shots++;
        last = gun.heat ?? 0;
      }
      const out = { shots, overheated: !!gun.overheated };
      match.destroy();
      return out;
    };
    const laser = getWeapon('core.laser_blaster');
    expect(laser.heat).toEqual({ perShot: 0.19, coolPerTick: 0.012 });
    // As fast as it cycles (a shot every 8 ticks): nine shots, 1.07 s. It was 36 (0.11 a shot).
    expect(clicking(laser.fireIntervalTicks, 100)).toEqual({ shots: 9, overheated: true });
    // A body kill (five shots) at its full rate is untouched.
    expect(clicking(laser.fireIntervalTicks, 5)).toEqual({ shots: 5, overheated: false });
    // Paced at 17 ticks (0.28 s) it cools as much as a shot heats: two hundred shots and still firing.
    expect(clicking(17, 200)).toEqual({ shots: 200, overheated: false });
  });

  it('the Laser Blaster loses damage with distance exactly as the Pulse Pistol does', () => {
    const laser = getWeapon('core.laser_blaster');
    const f = gunplayOf(laser).falloff;
    expect(f).toEqual(gunplayOf(getWeapon('core.pulse_pistol')).falloff);
    expect(f).toEqual({ start: 15, end: 45, min: 0.3, curve: 'linear' });
    const rounds = (dist: number) => Math.ceil(PLAYER.maxHealth / (laser.damage * falloffAt(f, dist)) - 1e-9);
    // Five to a body out to 15 m as before; seven at 25 m; seventeen from 45 m to its reach (it was five everywhere).
    expect([5, 10, 15, 25, 45, 50, 80].map(rounds)).toEqual([5, 5, 5, 7, 17, 17, 17]);
  });
});

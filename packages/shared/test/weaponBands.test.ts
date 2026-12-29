import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, getWeapon } from '../src/index.ts';
import { BOT_TTK, BOT_TTK_DISTANCES, BOT_TTK_HELD, BOT_TTK_UNMEASURED } from '../src/bots/weaponBands.generated.ts';
import { botBand, botEdge, edgeOf, effectiveBand, measuredBand, ttkEdge } from '../src/bots/weaponBands.ts';

const D = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100, 125, 150];

describe("bots' weapon bands (G4: from gun-report's measured TTK)", () => {
  it('takes the run of distances around the quickest kill that stay within the slack', () => {
    // An SMG-like curve: quick up close, slow past 25 m. Limit max(0.8 s, 1.6 x 0.4, 0.4 + 0.5) = 0.9 s.
    const smg = [400, 400, 400, 550, 770, 1200, 1500, 2000, 3600, null, null, null, null, null];
    expect(effectiveBand(smg, D)).toEqual([0, 27.5]);
    // A long gun slow up close: its band starts where it gets good.
    const lr = [2600, 2600, 1300, 1000, 900, 900, 900, 900, 950, 950, 1000, 1000, 1100, 1200];
    expect(effectiveBand(lr, D)).toEqual([12.5, 150]);
    // One-shot up close (0 ms): anything within 0.8 s still counts.
    expect(effectiveBand([0, 750, 2250, 6000, null, null, null, null, null, null, null, null, null, null], D)).toEqual([0, 12.5]);
    // Never kills in time: no band.
    expect(effectiveBand([null, null, 3000, ...Array<null>(11).fill(null)], D)).toBeNull();
  });

  it('measured every gun bots fire, and every band is sane', () => {
    expect(BOT_TTK_DISTANCES).toEqual(D);
    for (const [id, curve] of Object.entries(BOT_TTK)) {
      expect(curve.length, id).toBe(D.length);
      expect(CORE_WEAPONS[id], id).toBeTruthy();
    }
    for (const id of ['core.pistol', 'core.smg', 'core.rifle', 'core.shotgun', 'core.sniper', 'core.rockets', 'core.machine_pistol']) {
      const b = measuredBand(id);
      expect(b, id).toBeTruthy();
      expect(b![0], id).toBeLessThan(b![1]);
    }
  });

  it('puts each benchmark gun where it kills best: shotgun closest, SMG inside the rifle, precision rifle furthest', () => {
    const far = (id: string) => botBand(getWeapon(id))[1];
    expect(far('core.shotgun')).toBeLessThan(far('core.smg'));
    expect(far('core.smg')).toBeLessThan(far('core.rifle'));
    expect(far('core.rifle')).toBeLessThan(far('core.sniper'));
    // A launcher is never fought inside its own blast.
    const rockets = getWeapon('core.rockets');
    expect(botBand(rockets)[0]).toBeGreaterThanOrEqual((rockets.projectile?.splashRadius ?? 0) + 1);
  });

  it("finds a gun's edge: where it out-kills the benchmark guns' median, two distances in a row at least", () => {
    const median = [600, 600, 700, 800, 900, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000, 6000];
    // Flat and slowish: it only wins from 25 m on.
    const flat = [850, 850, 850, 850, 860, 860, 860, 860, 870, 880, 900, 920, 950, 970];
    expect(edgeOf(flat, D, median, [0, 150])).toEqual([22.5, 150]);
    // One winning distance alone is no edge.
    expect(edgeOf([900, 900, 900, 900, 950, 950, 1300, 1600, 2100, 2600, 3100, 4100, 5100, 6100], D, median, [0, 150])).toBeNull();
    // The Precision Rifle stays out of the range where everyday guns beat it; the SMG and the shotgun fight from the muzzle.
    expect(botEdge(getWeapon('core.sniper'))[0]).toBeGreaterThanOrEqual(20);
    expect(botEdge(getWeapon('core.smg'))[0]).toBe(0);
    expect(botEdge(getWeapon('core.shotgun'))[0]).toBe(0);
  });

  it('scores a gun at a distance against the benchmark median: the shotgun at arm\'s length, the Precision Rifle far off', () => {
    expect(ttkEdge('core.shotgun', 2)).toBeGreaterThan(ttkEdge('core.sniper', 2));
    expect(ttkEdge('core.sniper', 2)).toBeLessThan(0);
    expect(ttkEdge('core.sniper', 100)).toBeGreaterThan(ttkEdge('core.smg', 100));
    expect(ttkEdge('core.shotgun', 40)).toBe(-1);
    expect(ttkEdge('core.knife', 2)).toBe(0);
  });

  it('clearer ranges (owner, 2026-11-16): bots fight the close-range guns close, the long guns far', () => {
    const far = (id: string) => botBand(getWeapon(id))[1];
    // Measured with the 2026-11-16 ranges (before: Pistol and Pulse Pistol 45 m, SMG 27.5 m).
    for (const id of ['core.pistol', 'core.pulse_pistol', 'core.hand_cannon', 'core.revolver']) expect(far(id), id).toBeLessThanOrEqual(40);
    for (const id of ['core.smg', 'core.machine_pistol']) expect(far(id), id).toBeLessThanOrEqual(25);
    for (const id of ['core.pistol', 'core.smg', 'core.machine_pistol', 'core.pulse_pistol', 'core.hand_cannon', 'core.revolver']) {
      expect(far(id), id).toBeLessThan(far('core.rifle'));
      // The hand-set stand-off distance stays inside the gun's reach and its band.
      expect(getWeapon(id).botRange[1], id).toBeLessThanOrEqual(Math.min(getWeapon(id).range, far(id) + 5));
    }
    for (const id of ['core.battle_rifle', 'core.lmg', 'core.marksman', 'core.sniper']) expect(far(id), id).toBeGreaterThanOrEqual(45);
  });

  it('keeps the hand-set range for weapons without a measurement (melee)', () => {
    const knife = getWeapon('core.knife');
    expect(measuredBand('core.knife')).toBeUndefined();
    expect(botBand(knife)).toEqual(knife.botRange);
  });
});

/** The guns gun-report sweeps for bots (its ARSENAL): everything a player carries and fires at someone (not the Barrier Foam Cannon, which hurts nobody, nor the EMP Pulse Disruptor, which hardly does). */
const ARSENAL = Object.values(CORE_WEAPONS).filter((w) => w.category && w.category !== 'melee' && !w.heal && !w.grapple && !w.projectile?.cover && !w.projectile?.emp);

describe('measured bands for every gun (lead, 2026-12-19)', () => {
  it('has a measured curve for every gun a player fires, or names it as measured with no kill', () => {
    const unmeasured = new Set(BOT_TTK_UNMEASURED);
    const missing = ARSENAL.map((w) => w.id).filter((id) => !BOT_TTK[id] && !unmeasured.has(id));
    expect(missing, `${missing.length} of ${ARSENAL.length} guns have no bot curve`).toEqual([]);
    // A gun is one or the other, never both.
    for (const id of unmeasured) expect(BOT_TTK[id], id).toBeUndefined();
  });

  it('leaves no curve that kills nowhere (ttkEdge would be -1 at every distance for want of a measurement)', () => {
    // A gun that kills, slowly, can still score -1 everywhere (the Bubble Blaster): that is its measurement, not a gap.
    for (const [id, curve] of Object.entries(BOT_TTK)) expect(curve.some((t) => t !== null), `${id} kills at no measured distance`).toBe(true);
  });

  it('gives a gun with no measured kill no edge either way: its hand-set range decides', () => {
    for (const id of BOT_TTK_UNMEASURED) {
      for (const d of D) expect(ttkEdge(id, d), `${id} at ${d} m`).toBe(0);
      expect(botBand(getWeapon(id)), id).toEqual(getWeapon(id).botRange);
    }
  });

  it('holds back exactly one curve, the Heavy Revolver, until the owner decides (gun-report.ts HELD_BOT_CURVES)', () => {
    // Each held curve is an owner question waiting (here the 2026-11-16 range rule against G2a's paced accuracy). A new
    // one is a decision for the lead and the owner, not a quiet way round a measurement: change this list only with it.
    expect(BOT_TTK_HELD).toEqual(['core.revolver']);
    for (const id of BOT_TTK_HELD) expect(BOT_TTK[id], id).toBeTruthy();
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { THROWABLE_DEFS, initPhysics, type GameEvent, type Vec3 } from '../src/index.ts';
import { initNavigation, type Combatant, type Match } from '../src/match.ts';
import { kills, squads } from './bt04pScene.ts';

/**
 * INVERTER-2 (owner, 27 December 2026): coming down from a Gravity Inverter's lift costs up to 5 health, once, by how
 * far they really drop; nothing on a soft landing, never on top of fall damage, and traps side by side don't juggle.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT: [number, number] = [60, 0];
const lifts = (ev: GameEvent[]) => ev.filter((e) => e.e === 'float' && e.t.length).length;

function under(o: { fallDamage?: boolean; ceiling?: number; hp?: number } = {}) {
  const s = squads(undefined, { fallDamage: o.fallDamage ?? false });
  if (o.ceiling) {
    const phys = (s.match as unknown as { physics: Match['physics'] }).physics;
    phys.createBox({ x: AT[0], y: o.ceiling + 0.1, z: 0 }, { x: 5, y: 0.1, z: 5 } as Vec3);
    phys.commit();
  }
  s.plant(s.ann, AT, 'inverter');
  s.ready(s.tia, AT, o.hp);
  const ev = s.run(2);
  if (!s.tia.float) throw new Error('not lifted');
  return { ...s, ev };
}
const lost = (c: Combatant) => c.maxHealth - c.health;

describe('coming down from a Gravity Inverter', () => {
  it('in the open: 5 health, once', () => {
    const s = under();
    s.run(118);
    expect(lost(s.tia)).toBe(0);
    s.run(90);
    expect(s.tia.move.grounded).toBe(true);
    expect(lost(s.tia)).toBeCloseTo(5, 3);
    s.run(200);
    expect(lost(s.tia)).toBeCloseTo(5, 3);
  });

  it('a short drop costs less: under a low ceiling a little, under a lower one nothing', () => {
    const cost = (ceiling: number) => {
      const s = under({ ceiling });
      s.run(240);
      expect(s.tia.move.grounded).toBe(true);
      return lost(s.tia);
    };
    const [mid, low] = [cost(4.2), cost(2.8)];
    expect(mid).toBeGreaterThan(0.5);
    expect(mid).toBeLessThan(4);
    expect(low).toBe(0);
  });

  it('the fall damage a match has on is not added to it', () => {
    const s = under({ fallDamage: true });
    s.run(240);
    expect(lost(s.tia)).toBeCloseTo(5, 3);
    // Off a height that hurts more by itself: that, alone.
    const h = under({ fallDamage: true });
    h.run(117);
    h.tia.move = { ...h.tia.move, pos: { ...h.tia.move.pos, y: 9 } };
    h.run(240);
    const fell = lost(h.tia);
    const plain = squads(undefined, { fallDamage: true });
    plain.ready(plain.tia, AT);
    plain.tia.move = { pos: { x: AT[0], y: 9, z: 0 }, velY: 0, grounded: false };
    plain.run(240);
    expect(lost(plain.tia)).toBeGreaterThan(20);
    expect(Math.abs(fell - lost(plain.tia))).toBeLessThan(3.5);
  });

  it('Moon Boots, a jump pad and water land them unhurt', () => {
    const boots = under();
    boots.tia.power.moon = 1000;
    boots.run(400);
    expect(boots.tia.move.grounded).toBe(true);
    expect(lost(boots.tia)).toBe(0);
    type Inner = { trackFall(c: Combatant, before: Combatant['move'], padded: boolean): void };
    for (const soft of ['pad', 'swim', 'climb', 'chute'] as const) {
      const s = under();
      s.run(140);
      const m = s.match as unknown as Inner;
      const down = { ...s.tia.move, grounded: false };
      if (soft === 'pad') m.trackFall(s.tia, down, true);
      else {
        // (A canopy sets them down: open to the ground.)
        s.tia.move = { ...down, ...(soft === 'chute' ? { pos: { ...down.pos, y: 0.1 }, chute: 1 } : { [soft]: true }) } as Combatant['move'];
        m.trackFall(s.tia, down, false);
      }
      s.tia.move = { pos: { x: AT[0], y: 0, z: 0 }, velY: 0, grounded: true };
      m.trackFall(s.tia, down, false);
      expect(lost(s.tia), soft).toBe(0);
    }
  });

  it('kills whoever has less left, for the one who laid it', () => {
    const s = under({ hp: 3 });
    const ev = s.run(240);
    expect(kills(ev)).toEqual([expect.objectContaining({ victim: s.tia.slot, killer: s.ann.slot, weapon: 'core.inverter' })]);
  });

  it('its layer and a teammate land the same: 5 health once, friendly fire off, and a death by it is nobody\'s kill', () => {
    const s = squads(undefined, { fallDamage: false });
    s.plant(s.ann, AT, 'inverter');
    s.ready(s.ann, [AT[0] - 2, 0]);
    s.ready(s.eve, [AT[0] + 2, 0], 3);
    s.ready(s.tia, AT);
    const ev = s.run(300);
    expect(lost(s.ann)).toBeCloseTo(5, 3);
    expect(lost(s.tia)).toBeCloseTo(5, 3);
    expect(kills(ev)).toEqual([expect.objectContaining({ victim: s.eve.slot, killer: null, weapon: 'core.inverter' })]);
  });

  it('a strong or boosted layer makes no landing harder', () => {
    const s = under();
    s.ann.damageTicks = 1000;
    s.run(240);
    expect(lost(s.tia)).toBeCloseTo(5, 3);
  });

  it('a second trap beside it waits: not in the air, not at once on landing, but 1.5 s later', () => {
    const s = under();
    s.plant(s.eve, [AT[0], 0.3], 'inverter');
    let landed = -1;
    let again = -1;
    for (let t = 0; t < 420 && again < 0; t++) {
      if (lifts(s.run(1))) again = t;
      else if (landed < 0 && !s.tia.float && s.tia.move.grounded) landed = t;
    }
    expect(landed).toBeGreaterThan(100);
    expect(again - landed).toBeGreaterThanOrEqual(85);
    expect(again - landed).toBeLessThan(95);
  });

  it('starting over ends it: no landing carried into the next life', () => {
    const s = under();
    s.run(125);
    s.diesAndRespawns(s.tia, AT);
    s.tia.move = { pos: { x: AT[0], y: 3.5, z: 0 }, velY: 0, grounded: false };
    s.run(120);
    expect(s.tia.move.grounded).toBe(true);
    expect(lost(s.tia)).toBe(0);
    expect(THROWABLE_DEFS.inverter.projectile.splashDamage).toBe(0);
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_THROW, THROWABLE_DEFS, initPhysics, throwableWeaponId, type GameEvent, type Vec3 } from '../src/index.ts';
import { initNavigation, type Combatant, type Match } from '../src/match.ts';
import { squads } from './bt04pScene.ts';

/**
 * INVERTER-2 (owner, 28 December 2026): in Chaos a Gravity Inverter lies 30 s, not 90. Its time up, armed and
 * untripped, it looks once at all it would lift: an enemy in there and it goes off, else it is gone without a sign.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT: [number, number] = [60, 0];
const near = (dx: number, dz = 0): [number, number] => [AT[0] + dx, AT[1] + dz];
const floats = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'float' }> => e.e === 'float');

/** Ann throws hers in `set`; it lies armed at AT with `left` ticks to go (`left` null: as it was thrown). */
function thrown(set: string, left: number | null = 5) {
  const s = squads(undefined, { weaponSet: set });
  s.ann.throwable = { kind: 'inverter', count: 1 };
  s.ann.throwCooldown = 0;
  s.run(1, (c) => (c === s.ann ? BUTTON_THROW : 0));
  const it = s.m.projectiles.find((p) => p.spec.float)!;
  const atThrow = it.ticksLeft;
  Object.assign(it, { pos: { x: AT[0], y: 0.06, z: AT[1] }, vel: { x: 0, y: 0, z: 0 }, stuck: true, armAt: 0, ...(left === null ? {} : { ticksLeft: left }) });
  const lies = () => s.m.projectiles.includes(it);
  const box = (x: number, half: Vec3, y = 0) => {
    const phys = (s.match as unknown as { physics: Match['physics'] }).physics;
    phys.createBox({ x, y: y + half.y, z: 0 }, half);
    phys.commit();
  };
  const at = (c: Combatant, [x, z]: [number, number], y: number) => {
    s.ready(c, [x, z]);
    c.move = { ...c.move, pos: { x, y, z } };
  };
  /** Whether Ann may set another: hers no longer counts. */
  const room = () => (s.m as unknown as { setLimit(c: Combatant, spec: unknown): string | null }).setLimit(s.ann, THROWABLE_DEFS.inverter.projectile) === null;
  return { ...s, it, atThrow, lies, box, at, room };
}

describe('a Gravity Inverter\'s time', () => {
  it('30 s in Chaos, 90 s in every other set', () => {
    expect(thrown('chaos').atThrow / 60).toBeCloseTo(30, 1);
    for (const set of ['standard', 'military', 'scifi', 'medieval', 'mixed']) expect(thrown(set).atThrow / 60, set).toBeCloseTo(90, 1);
  });

  it('no other throwable of Chaos has another fuse', () => {
    for (const kind of ['sheep', 'holy', 'cluster'] as const) {
      const s = squads(undefined, { weaponSet: 'chaos' });
      s.ann.throwable = { kind, count: 1 };
      s.ann.throwCooldown = 0;
      s.run(1, (c) => (c === s.ann ? BUTTON_THROW : 0));
      const p = s.m.projectiles.find((q) => q.weapon === throwableWeaponId(kind))!;
      expect(Math.abs(p.ticksLeft - THROWABLE_DEFS[kind].projectile.fuseSeconds * 60), kind).toBeLessThan(2);
    }
  });
});

describe('its last look, in Chaos', () => {
  it('an enemy off its trigger, behind a wall on its level, a level up, a level down: the normal lift, its layer and a teammate in there too', () => {
    for (const y of [0, 4, -4]) {
      const s = thrown('chaos');
      s.box(AT[0] + 1.5, { x: 0.1, y: 1.5, z: 4 });
      if (y > 0) s.box(AT[0], { x: 5, y: 0.1, z: 5 }, y - 0.22);
      s.ready(s.ann, near(-1));
      s.ready(s.eve, near(-2, 2));
      const early = s.run(3);
      expect(floats(early), `${y} m: not before its time`).toEqual([]);
      s.at(s.tia, near(3), y + 0.02);
      const went = floats(s.run(2));
      expect(went.length, `${y} m`).toBe(1);
      expect([...went[0]!.t].sort(), `${y} m`).toEqual([s.ann, s.eve, s.tia].map((c) => c.slot).sort());
      expect(went[0]!.pop).toBeUndefined();
      expect(went[0]!.n).toBe(120);
      expect([s.lies(), s.room()]).toEqual([false, true]);
    }
  });

  it('an enemy outside, past its side or two levels up: it goes without a sign', () => {
    for (const [spot, y] of [[near(4.2), 0], [near(1), 8]] as const) {
      const s = thrown('chaos');
      if (y) s.box(AT[0], { x: 5, y: 0.1, z: 5 }, y - 0.22);
      s.at(s.tia, spot, y + 0.02);
      const ev = s.run(8);
      expect(floats(ev)).toEqual([]);
      expect([s.lies(), s.room(), s.tia.float]).toEqual([false, true, undefined]);
    }
  });

  it('nobody there, or only its layer and their side: the same', () => {
    for (const own of [false, true]) {
      const s = thrown('chaos');
      if (own) {
        s.ready(s.ann, AT);
        s.ready(s.eve, near(1));
      }
      expect(floats(s.run(8))).toEqual([]);
      expect([s.lies(), s.room(), s.ann.float, s.eve.float]).toEqual([false, true, undefined, undefined]);
    }
  });

  it('an enemy it can\'t lift (spawn protection) doesn\'t count', () => {
    const s = thrown('chaos');
    s.ready(s.tia, near(2));
    s.tia.shieldUntil = s.match.tick + 600;
    expect(floats(s.run(8))).toEqual([]);
    expect(s.lies()).toBe(false);
  });

  it('a foot on it on its very last tick: one lift, not two', () => {
    const s = thrown('chaos', 1);
    s.ready(s.tia, AT);
    const ev = s.run(200);
    expect(floats(ev).length).toBe(1);
    expect(floats(ev)[0]!.t).toEqual([s.tia.slot]);
    expect(s.lies()).toBe(false);
  });

  it('a foot on it long before: at once, as ever', () => {
    const s = thrown('chaos', 1500);
    s.ready(s.tia, near(0.4));
    expect(floats(s.run(2)).length).toBe(1);
  });

  it('switched off by an EMP, its time stands still; armed again it has what was left', () => {
    const s = thrown('chaos');
    s.ready(s.tia, near(2));
    Object.assign(s.it, { offUntil: s.match.tick + 60, armAt: s.match.tick + 60 });
    expect(floats(s.run(55))).toEqual([]);
    expect([s.lies(), s.it.ticksLeft]).toEqual([true, 5]);
    expect(floats(s.run(12)).length).toBe(1);
  });

  it('not armed when its time is up: it just goes', () => {
    const s = thrown('chaos');
    s.it.armAt = s.match.tick + 600;
    s.ready(s.tia, near(2));
    expect(floats(s.run(8))).toEqual([]);
    expect(s.lies()).toBe(false);
  });

  it('every other set: an enemy in its square off the trigger, and it still ends without a sign', () => {
    for (const set of ['standard', 'mixed']) {
      const s = thrown(set);
      s.ready(s.tia, near(2));
      expect(floats(s.run(8)), set).toEqual([]);
      expect(s.lies()).toBe(false);
    }
  });
});

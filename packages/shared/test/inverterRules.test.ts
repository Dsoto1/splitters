import { beforeAll, describe, expect, it } from 'vitest';
import { THROWABLE_DEFS, initPhysics, type GameEvent, type Vec3 } from '../src/index.ts';
import { initNavigation, type Combatant, type Match } from '../src/match.ts';
import { bt04p, ffaRules, squads } from './bt04pScene.ts';

/**
 * INVERTER-2 (owner, 27 December 2026, 23:32 UTC): who sets a Gravity Inverter off, and whom it lifts. An enemy's foot sets
 * it off, its layer's and their side's never; then everybody in a square of one MapMaker tile (8 x 8 m) round it goes up,
 * its layer and their side too, on its level, the one above and the one below, through walls and floors.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT: [number, number] = [60, 0];
const { mine, float } = THROWABLE_DEFS.inverter.projectile;
const lifted = (ev: GameEvent[]) => ev.flatMap((e) => (e.e === 'float' ? e.t : []));
const near = (dx: number, dz = 0): [number, number] => [AT[0] + dx, AT[1] + dz];

function laid() {
  const s = squads();
  const it = s.plant(s.ann, AT, 'inverter');
  const lies = () => s.m.projectiles.includes(it);
  /** A box standing on the deck, `h` m high from `y`. */
  const box = (x: number, half: Vec3, y = 0) => {
    const phys = (s.match as unknown as { physics: Match['physics'] }).physics;
    phys.createBox({ x, y: y + half.y, z: 0 }, half);
    phys.commit();
  };
  const at = (c: Combatant, [x, z]: [number, number], y: number) => {
    s.ready(c, [x, z]);
    c.move = { ...c.move, pos: { x, y, z } };
  };
  return { ...s, it, lies, box, at };
}

describe('who sets a Gravity Inverter off', () => {
  it('has a small trigger, well inside its burst of one tile', () => {
    expect(mine!.triggerRadius).toBeLessThan(1);
    expect(float!.across).toBe(8);
    expect(float).toMatchObject({ seconds: 2, height: 4 });
    expect(mine!.armSeconds).toBe(1.2);
  });

  it('its layer and a teammate stand on it, and nothing happens', () => {
    const s = laid();
    s.ready(s.ann, AT);
    s.ready(s.eve, AT);
    expect(lifted(s.run(30))).toEqual([]);
    expect([s.lies(), s.ann.float, s.eve.float]).toEqual([true, undefined, undefined]);
  });

  it('an enemy on it goes up; one beside it, inside the burst but off the trigger, sets nothing off', () => {
    const s = laid();
    s.ready(s.tia, near(1.2));
    expect(lifted(s.run(30))).toEqual([]);
    expect(s.lies()).toBe(true);
    s.ready(s.tia, near(0.4));
    expect(lifted(s.run(2))).toEqual([s.tia.slot]);
    expect(s.lies()).toBe(false);
    s.run(60);
    expect(s.tia.move.pos.y).toBeGreaterThan(3);
  });

  it('spawn protection: it waits until that is over', () => {
    const s = laid();
    s.ready(s.tia, AT);
    s.tia.shieldUntil = s.match.tick + 40;
    expect(lifted(s.run(30))).toEqual([]);
    expect(s.lies()).toBe(true);
    expect(lifted(s.run(15))).toEqual([s.tia.slot]);
  });

  it('every man for himself: anyone but its layer', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 0] }]);
    const [ann, tom] = s.who as [Combatant, Combatant];
    s.plant(ann, AT, 'inverter');
    s.ready(ann, AT);
    expect(lifted(s.run(20))).toEqual([]);
    s.ready(ann, near(-20));
    s.ready(tom, AT);
    expect(lifted(s.run(2))).toEqual([tom.slot]);
  });
});

describe('whom it lifts', () => {
  it('everybody in the square once an enemy steps on it: that enemy, another, a teammate and its layer', () => {
    const s = laid();
    s.ready(s.ann, near(-1));
    s.ready(s.eve, near(1));
    s.ready(s.tao, near(0, 3.6));
    expect(lifted(s.run(5))).toEqual([]);
    s.ready(s.tia, AT);
    expect(lifted(s.run(2)).sort()).toEqual([s.ann, s.eve, s.tao, s.tia].map((c) => c.slot).sort());
    s.run(60);
    for (const c of [s.ann, s.eve, s.tao, s.tia]) expect(c.move.pos.y).toBeGreaterThan(3);
  });

  it('every man for himself: its layer too', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 0] }]);
    const [ann, tom] = s.who as [Combatant, Combatant];
    s.plant(ann, AT, 'inverter');
    s.ready(ann, near(-2));
    s.ready(tom, AT);
    expect(lifted(s.run(2)).sort()).toEqual([ann.slot, tom.slot].sort());
  });

  it('its four corners, nobody just past them or past its sides', () => {
    for (const [dx, dz, up] of [
      [3.9, 3.9, true], [-3.9, 3.9, true], [3.9, -3.9, true], [-3.9, -3.9, true],
      [4.1, 3.9, false], [-3.9, 4.1, false], [4.1, 0, false], [0, -4.1, false],
    ] as const) {
      const s = laid();
      s.ready(s.tao, near(dx, dz));
      s.ready(s.tia, AT);
      expect(lifted(s.run(2)).includes(s.tao.slot), `${dx}, ${dz}`).toBe(up);
    }
  });

  it('through a wall', () => {
    const s = laid();
    s.box(AT[0] + 1.5, { x: 0.1, y: 1.5, z: 4 });
    s.ready(s.tao, near(3));
    s.ready(s.tia, near(-0.3));
    expect(lifted(s.run(2)).sort()).toEqual([s.tia.slot, s.tao.slot].sort());
  });

  it('one level up and one down, not two', () => {
    // (Storeys of 4 m, MapMaker's; the lower ones by where they stand: their feet are what counts.)
    for (const [y, up] of [[4, true], [-4, true], [8, false], [-8, false]] as const) {
      const s = laid();
      if (y > 0) s.box(AT[0], { x: 5, y: 0.1, z: 5 }, y - 0.22);
      s.ready(s.tia, AT);
      s.at(s.tao, near(1), y + 0.02);
      expect(lifted(s.run(1)).includes(s.tao.slot), `${y} m`).toBe(up);
    }
  });

  it('a floor over them still stops them: they go up to the ceiling and no further', () => {
    const s = laid();
    s.box(AT[0], { x: 5, y: 0.1, z: 5 }, 3);
    s.at(s.tao, near(1), 3.22);
    s.ready(s.tia, AT);
    expect(lifted(s.run(2)).sort()).toEqual([s.tia.slot, s.tao.slot].sort());
    s.run(60);
    expect(s.tia.move.pos.y).toBeLessThan(3 - 1.6);
    expect(s.tao.move.pos.y).toBeGreaterThan(6);
  });

  it('not one just back under spawn protection', () => {
    const s = laid();
    s.ready(s.tao, near(2));
    s.tao.shieldUntil = s.match.tick + 600;
    s.ready(s.tia, AT);
    expect(lifted(s.run(2))).toEqual([s.tia.slot]);
  });
});

describe('what the bots are told', () => {
  it('an enemy\'s Inverter is as near as its trigger, their own side\'s is nothing to walk round', () => {
    const s = laid();
    const told = (c: Combatant) => (s.m.minesFor(c, s.m.plantedMines()) as unknown as { reach: number; ours: boolean }[])[0]!;
    expect(told(s.tia)).toMatchObject({ ours: false, reach: mine!.triggerRadius });
    expect(told(s.eve).ours).toBe(true);
    expect(told(s.eve).reach).toBeLessThan(0);
  });
});

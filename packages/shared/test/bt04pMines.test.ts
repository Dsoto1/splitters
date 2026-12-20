import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, T, bt04p, ffaRules, kills, squads, type FF } from './bt04pScene.ts';

/**
 * BT04-P, source 1: mines (the Proximity Mine, a throwable that lies armed for up to 90 s; the Gravity Inverter for
 * the bots' view). proto/bt04p-sources: investigation only, red is expected where the defect is; the table is in
 * docs/match/2026-12-20-bt04p-sources.md.
 *
 * The rule the tests ask for is the bullets' (A3 / BT04, roundsInFlight.test.ts): a mine belongs to whoever laid it,
 * on the side they laid it for. Once they have left it goes off for nobody (no kill, point or streak for whoever has
 * their slot), and it still treats people as it would have: their former teammates as teammates, their enemies as
 * enemies. Today a mine knows only a slot number (Projectile.owner), read again each tick (Match.actor).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT: [number, number] = [60, 0];
/** Beside the mine: inside its blast (4 m) and inside its trigger (2.2 m to the chest). */
const BESIDE: [number, number] = [61.2, 0];

/** Ann (Embers) has laid a mine at AT; it is armed. `steps`: `c` walks onto it with `hp` health; 5 ticks pass. */
function mined(ff?: FF) {
  const s = squads(ff);
  const mine = s.plant(s.ann, AT);
  const lying = () => s.m.projectiles.includes(mine);
  const steps = (c: Combatant, hp = 20) => {
    s.ready(c, AT, hp);
    return s.run(5);
  };
  return { ...s, mine, lying, steps };
}

describe('BT04-P mines: controls (right today)', () => {
  it('control: the one who laid it is still there: an enemy on it is their kill and their team\'s point', () => {
    const { ann, tia, steps, lying, match } = mined();
    const ev = steps(tia);
    expect(lying()).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tia.slot, weapon: 'core.mine' })]);
    expect({ kills: ann.kills, embers: match.teamScores().get(E.id), tide: match.teamScores().get(T.id) }).toEqual({ kills: 1, embers: 1, tide: 0 });
  });

  it('control: the one who laid it is still there, friendly fire off: a teammate on it does not set it off', () => {
    const { eve, steps, lying } = mined();
    const ev = steps(eve);
    expect(lying()).toBe(true);
    expect(kills(ev)).toEqual([]);
    expect(eve.health).toBe(20);
  });

  it('control: friendly fire off, an enemy sets it off beside a teammate of the one who laid it: the teammate is unhurt', () => {
    const { ann, eve, tia, ready, steps } = mined();
    ready(eve, BESIDE, 20);
    const ev = steps(tia);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tia.slot })]);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 20 });
  });

  it('case a: the one who laid it died and respawned in their slot: the mine is still theirs', () => {
    const { ann, eve, tia, diesAndRespawns, steps, lying, ready } = mined();
    diesAndRespawns(ann, [0, 0]);
    // Still their team's: a teammate on it does nothing.
    ready(eve, AT, 20);
    expect(kills(steps(eve))).toEqual([]);
    expect(lying()).toBe(true);
    ready(eve, [0, 20]);
    const ev = steps(tia);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tia.slot })]);
    expect(ann.kills).toBe(1);
  });

  it('case a: the one who laid it is dead (not yet back): an enemy on it is still their kill', () => {
    const { m, ann, tia, steps } = mined();
    m.kill(ann, null, 'core.fall');
    expect(kills(steps(tia)).filter((k) => k.victim === tia.slot)).toEqual([expect.objectContaining({ killer: ann.slot })]);
  });

  it('case d: the slot left empty: an enemy on it dies with no killer and nobody scores', () => {
    const { ann, tia, leaves, steps, points } = mined();
    leaves(ann);
    const ev = steps(tia);
    expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: tia.slot, weapon: 'core.mine' }]);
    expect(points()).toBe(0);
  });

  it('free-for-all, case d: the slot left empty: anyone on it dies with no killer', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 0] }]);
    const [ann, tom] = s.who as [Combatant, Combatant];
    s.plant(ann, AT);
    s.leaves(ann);
    s.ready(tom, AT, 20);
    expect(kills(s.run(5))).toEqual([{ e: 'kill', killer: null, victim: tom.slot, weapon: 'core.mine' }]);
  });
});

describe('BT04-P mines, case b: the one who laid it left and someone new has their slot', () => {
  it('free-for-all: the newcomer gets no kill for a mine laid before they came', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 0] }]);
    const [ann, tom] = s.who as [Combatant, Combatant];
    s.plant(ann, AT);
    const cid = s.joins('Cid', undefined, s.leaves(ann));
    s.ready(tom, AT, 20);
    const ev = s.run(5);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect({ kills: cid.kills, streak: cid.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
  });

  it('free-for-all: the newcomer walks onto the mine left in "their" slot: it goes off under them like anyone else', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 0] }]);
    const [ann] = s.who as [Combatant, Combatant];
    const mine = s.plant(ann, AT);
    const cid = s.joins('Cid', undefined, s.leaves(ann));
    s.ready(cid, AT, 20);
    const ev = s.run(5);
    expect(s.m.projectiles.includes(mine)).toBe(false);
    expect(cid.alive).toBe(false);
    // Not a death by their own hand either (a self kill takes a kill away in some modes): nobody's.
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: cid.slot })]);
  });

  it('the newcomer is on the same team: an enemy on the mine dies with no killer, no kill for the newcomer, no team point', () => {
    const { ann, tia, leaves, joins, steps, points } = mined();
    const cid = joins('Cid', E.id, leaves(ann));
    const ev = steps(tia);
    expect(tia.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
    expect({ kills: cid.kills, streak: cid.streak ?? 0, points: points() }).toEqual({ kills: 0, streak: 0, points: 0 });
  });

  it('the newcomer is on the other team, friendly fire off: a former teammate on the mine does not set it off', () => {
    const { ann, eve, leaves, joins, steps, lying, points } = mined();
    const cid = joins('Cid', T.id, leaves(ann));
    const ev = steps(eve);
    expect(lying()).toBe(true);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
    expect({ kills: cid.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('the newcomer is on the other team: the mine still goes off under the enemy it was laid for', () => {
    const { ann, tia, leaves, joins, steps, lying } = mined();
    joins('Cid', T.id, leaves(ann));
    const ev = steps(tia);
    expect(lying()).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
  });

  it('the newcomer is on the other team and walks onto it: an enemy mine, it goes off under them', () => {
    const { ann, leaves, joins, ready, run, lying } = mined();
    const cid = joins('Cid', T.id, leaves(ann));
    ready(cid, AT, 20);
    const ev = run(5);
    expect(lying()).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: cid.slot })]);
  });
});

describe('BT04-P mines, case d: the slot left empty', () => {
  it('friendly fire off: a former teammate on the mine does not set it off', () => {
    const { ann, eve, leaves, steps, lying } = mined();
    leaves(ann);
    const ev = steps(eve);
    expect(lying()).toBe(true);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
  });

  it('friendly fire off: an enemy sets it off beside a former teammate, who is unhurt', () => {
    const { ann, eve, tia, leaves, ready, steps } = mined();
    leaves(ann);
    ready(eve, BESIDE, 20);
    const ev = steps(tia);
    expect(kills(ev).map((k) => k.victim)).toEqual([tia.slot]);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 20 });
  });

  it('friendly fire on and half: the blast hurts a former teammate as much as if the one who laid it had stayed', () => {
    const hurt = (ff: FF, gone: boolean) => {
      const { ann, eve, tia, leaves, ready, steps } = mined(ff);
      if (gone) leaves(ann);
      ready(eve, BESIDE);
      steps(tia);
      return eve.maxHealth - eve.health;
    };
    const on = hurt('on', false);
    expect(on).toBeGreaterThan(0);
    expect(hurt('half', false)).toBeCloseTo(on / 2, 5);
    expect({ on: hurt('on', true), half: hurt('half', true) }).toEqual({ on: expect.closeTo(on, 5), half: expect.closeTo(on / 2, 5) });
  });
});

describe('BT04-P mines, case c: the one who laid it changed team', () => {
  it('friendly fire off: a former teammate on the mine does not set it off, and it is no kill for the other team', () => {
    const { ann, eve, changesTeam, steps, lying, points } = mined();
    changesTeam(ann, T.id);
    const ev = steps(eve);
    expect(lying()).toBe(true);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
    expect({ kills: ann.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('the mine still goes off under the enemy it was laid for (now a teammate of the one who laid it): nobody\'s kill, no team kill marked', () => {
    const { ann, tia, changesTeam, steps, lying, points } = mined();
    changesTeam(ann, T.id);
    const ev = steps(tia);
    expect(lying()).toBe(false);
    expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: tia.slot, weapon: 'core.mine' }]);
    expect({ kills: ann.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });
});

describe('BT04-P mines: the bots\' view of a Gravity Inverter (whose side it is)', () => {
  it('control: an inverter is its layer\'s side\'s while they are there', () => {
    const { m, ann, eve, tia, plant } = squads();
    plant(ann, AT, 'inverter');
    const ours = (c: Combatant) => m.minesFor(c, m.plantedMines()).map((v) => v.ours);
    expect({ ann: ours(ann), eve: ours(eve), tia: ours(tia) }).toEqual({ ann: [true], eve: [true], tia: [false] });
  });

  it('case b: after the one who laid it left, it is still their side\'s, not the side of whoever has their slot', () => {
    const { m, ann, eve, tia, plant, leaves, joins } = squads();
    plant(ann, AT, 'inverter');
    const cid = joins('Cid', T.id, leaves(ann));
    const ours = (c: Combatant) => m.minesFor(c, m.plantedMines()).map((v) => v.ours);
    expect({ eve: ours(eve), tia: ours(tia), cid: ours(cid) }).toEqual({ eve: [true], tia: [false], cid: [false] });
  });

  it('case d: the slot left empty, it is still their side\'s', () => {
    const { m, ann, eve, tia, plant, leaves } = squads();
    plant(ann, AT, 'inverter');
    leaves(ann);
    const ours = (c: Combatant) => m.minesFor(c, m.plantedMines()).map((v) => v.ours);
    expect({ eve: ours(eve), tia: ours(tia) }).toEqual({ eve: [true], tia: [false] });
  });
});

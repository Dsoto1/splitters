import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, T, kills, squads, type FF } from './bt04pScene.ts';

/**
 * BT04-P, source 5: fire zones and burning (the Incendiary: a fire 4 m across for 7 s, 14 HP/s in it, and a burn of
 * 12 HP/s that goes on for 2 s after). proto/bt04p-sources: investigation only, red is expected;
 * docs/match/2026-12-20-bt04p-sources.md. A zone keeps a slot number (Zone.owner); someone burning keeps one too
 * (Combatant.statusBy), both read again every tick.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT: [number, number] = [60, 0];
const OUT: [number, number] = [100, 20];

/** Team Deathmatch: Ann's (Embers') incendiary has gone off at AT: a fire burns there, nobody in it yet. */
function fire(ff?: FF) {
  const s = squads(ff);
  s.lob(s.ann, 'incendiary', AT, 2);
  s.run(5);
  if (s.m.zones.filter((z) => z.kind === 'fire').length !== 1) throw new Error('no fire');
  /** `c` walks into the fire with `hp` and stays `ticks`. */
  const walksIn = (c: Combatant, hp = 3, ticks = 40) => {
    s.ready(c, AT, hp);
    return s.run(ticks);
  };
  return { ...s, walksIn };
}

describe('BT04-P fire: controls (right today)', () => {
  it('control: the thrower stays: an enemy in the fire is their kill; a teammate is unhurt with friendly fire off', () => {
    const a = fire();
    expect(kills(a.walksIn(a.tia))).toEqual([expect.objectContaining({ killer: a.ann.slot, victim: a.tia.slot, weapon: 'core.incendiary' })]);
    expect(a.match.teamScores().get(E.id)).toBe(1);
    const b = fire();
    expect(kills(b.walksIn(b.eve))).toEqual([]);
    expect(b.eve.health).toBe(3);
  });

  it('case a: the thrower died and respawned in their slot: the fire is still theirs', () => {
    const { ann, tia, walksIn, diesAndRespawns } = fire();
    diesAndRespawns(ann, [0, 0]);
    expect(kills(walksIn(tia))).toEqual([expect.objectContaining({ killer: ann.slot, victim: tia.slot })]);
  });

  it('case d: the slot left empty: an enemy in the fire dies with no killer', () => {
    const { ann, tia, walksIn, leaves, points } = fire();
    leaves(ann);
    expect(kills(walksIn(tia))).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
    expect(points()).toBe(0);
  });
});

describe('BT04-P fire, case b: the thrower left and someone new has their slot', () => {
  it('the newcomer on the same team gets no kill or team point for a fire lit before they came', () => {
    const { ann, tia, walksIn, leaves, joins, points } = fire();
    const cid = joins('Cid', E.id, leaves(ann));
    const ev = walksIn(tia);
    expect(tia.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
    expect({ kills: cid.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('friendly fire off, the newcomer on the other team: a former teammate in the fire is unhurt', () => {
    const { ann, eve, walksIn, leaves, joins } = fire();
    const cid = joins('Cid', T.id, leaves(ann));
    const ev = walksIn(eve);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 3 });
    expect(kills(ev)).toEqual([]);
    expect(cid.kills).toBe(0);
  });

  it('the newcomer on the other team: the fire still burns the enemy it was lit against', () => {
    const { ann, tia, walksIn, leaves, joins } = fire();
    joins('Cid', T.id, leaves(ann));
    expect(kills(walksIn(tia))).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
  });
});

describe('BT04-P fire, case d: the slot left empty', () => {
  it('friendly fire off: a former teammate in the fire is unhurt', () => {
    const { ann, eve, walksIn, leaves } = fire();
    leaves(ann);
    const ev = walksIn(eve);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 3 });
    expect(kills(ev)).toEqual([]);
  });

  it('friendly fire half: the fire hurts a former teammate as much as if the thrower had stayed', () => {
    const hurt = (gone: boolean) => {
      const { ann, eve, walksIn, leaves } = fire('half');
      if (gone) leaves(ann);
      walksIn(eve, 100, 30);
      return 100 - eve.health;
    };
    const stays = hurt(false);
    expect(stays).toBeGreaterThan(0);
    expect(hurt(true)).toBeCloseTo(stays, 5);
  });
});

describe('BT04-P fire, case c: the thrower changed team while it burned', () => {
  it('friendly fire off: a former teammate in the fire is unhurt, and it is no kill for the other team', () => {
    const { ann, eve, walksIn, changesTeam, points } = fire();
    changesTeam(ann, T.id);
    const ev = walksIn(eve);
    expect({ alive: eve.alive, health: eve.health }).toEqual({ alive: true, health: 3 });
    expect(kills(ev)).toEqual([]);
    expect({ kills: ann.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('the fire still burns the enemy it was lit against (now the thrower\'s teammate): nobody\'s kill', () => {
    const { ann, tia, walksIn, changesTeam } = fire();
    changesTeam(ann, T.id);
    expect(kills(walksIn(tia))).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
    expect(ann.kills).toBe(0);
  });
});

describe('BT04-P burning (damage over time after leaving the fire)', () => {
  /** Tia stood in Ann's fire for 3 ticks and is out of it, alight, with 3 HP: she burns to death within a second. */
  function alight() {
    const s = fire();
    s.walksIn(s.tia, 100, 3);
    s.ready(s.tia, OUT, 3);
    if (s.tia.burnTicks <= 0 || s.tia.statusBy !== s.ann.slot) throw new Error('not alight by Ann');
    return s;
  }

  it('control: the thrower stays: the burn\'s kill is theirs', () => {
    const { ann, tia, run } = alight();
    expect(kills(run(60))).toEqual([expect.objectContaining({ killer: ann.slot, victim: tia.slot })]);
  });

  it('case d: the slot left empty: she burns to death with no killer', () => {
    const { ann, tia, run, leaves } = alight();
    leaves(ann);
    expect(kills(run(60))).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
  });

  it('case b: the thrower left and someone new has their slot: the newcomer gets no kill for the burn', () => {
    const { ann, tia, run, leaves, joins, points } = alight();
    const cid = joins('Cid', E.id, leaves(ann));
    const ev = run(60);
    expect(tia.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
    expect({ kills: cid.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('case c: the thrower changed team: the burn they started goes on, for nobody', () => {
    const { ann, tia, run, changesTeam } = alight();
    changesTeam(ann, T.id);
    expect(kills(run(60))).toEqual([expect.objectContaining({ killer: null, victim: tia.slot })]);
    expect(tia.alive).toBe(false);
  });
});

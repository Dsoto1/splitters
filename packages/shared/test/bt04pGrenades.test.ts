import { beforeAll, describe, expect, it } from 'vitest';
import { THROWABLE_DEFS, initPhysics } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, T, bt04p, ffaRules, kills, squads, type FF } from './bt04pScene.ts';

/**
 * BT04-P, source 3: grenades and other throwables (the Frag: 2.5 s fuse). From proto/bt04p-sources
 * (docs/match/2026-12-20-bt04p-sources.md), BT04-P fix 1. The rule is the bullets': a grenade is its thrower's, on the
 * side it was thrown for (Projectile.by, Projectile.side). The sticky grenade's victim side (stuckTo) is a later fix.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT: [number, number] = [60, 0];
const BESIDE: [number, number] = [61.2, 0];
const FUSE = 10;

/** Team Deathmatch: Ann's (Embers') frag lies at AT, going off in 10 ticks; `who` stands beside it with `hp`. */
function fragged(pick: 'eve' | 'tia', ff?: FF, hp = 20) {
  const s = squads(ff);
  const beside = s[pick];
  s.ready(beside, BESIDE, hp);
  s.lob(s.ann, 'frag', AT, FUSE);
  return { ...s, beside };
}

describe('BT04-P grenades: controls (right today)', () => {
  it('control: the thrower stays: an enemy beside it is their kill; a teammate is unhurt with friendly fire off', () => {
    const foe = fragged('tia');
    expect(kills(foe.run(FUSE + 5))).toEqual([expect.objectContaining({ killer: foe.ann.slot, victim: foe.beside.slot, weapon: 'core.frag' })]);
    const mate = fragged('eve');
    expect(kills(mate.run(FUSE + 5))).toEqual([]);
    expect(mate.beside.health).toBe(20);
  });

  it('case a: the thrower died and respawned before it went off: still their kill', () => {
    const { ann, beside, run, diesAndRespawns } = fragged('tia');
    diesAndRespawns(ann, [0, 0]);
    expect(kills(run(FUSE + 5))).toEqual([expect.objectContaining({ killer: ann.slot, victim: beside.slot })]);
  });

  it('case d: the slot left empty: an enemy beside it dies with no killer', () => {
    const { ann, beside, run, leaves, points } = fragged('tia');
    leaves(ann);
    expect(kills(run(FUSE + 5))).toEqual([{ e: 'kill', killer: null, victim: beside.slot, weapon: 'core.frag' }]);
    expect(points()).toBe(0);
  });
});

describe('BT04-P grenades, case b: the thrower left and someone new has their slot', () => {
  it('the newcomer on the same team gets no kill or team point for a grenade thrown before they came', () => {
    const { ann, beside, run, leaves, joins, points } = fragged('tia');
    const cid = joins('Cid', E.id, leaves(ann));
    const ev = run(FUSE + 5);
    expect(beside.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: beside.slot })]);
    expect({ kills: cid.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('friendly fire off, the newcomer on the other team: the former teammate beside it is unhurt', () => {
    const { ann, beside, run, leaves, joins } = fragged('eve');
    const cid = joins('Cid', T.id, leaves(ann));
    const ev = run(FUSE + 5);
    expect({ alive: beside.alive, health: beside.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
    expect(cid.kills).toBe(0);
  });

  it('the newcomer on the other team: the enemy it was thrown at is still hurt by it', () => {
    const { ann, beside, run, leaves, joins } = fragged('tia');
    joins('Cid', T.id, leaves(ann));
    expect(kills(run(FUSE + 5))).toEqual([expect.objectContaining({ killer: null, victim: beside.slot })]);
  });
});

describe('BT04-P grenades, case d: the slot left empty', () => {
  it('friendly fire off: the former teammate beside it is unhurt', () => {
    const { ann, beside, run, leaves } = fragged('eve');
    leaves(ann);
    const ev = run(FUSE + 5);
    expect({ alive: beside.alive, health: beside.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
  });

  it('friendly fire half: it hurts a former teammate as much as if the thrower had stayed', () => {
    const hurt = (gone: boolean) => {
      const { ann, beside, run, leaves } = fragged('eve', 'half', 100);
      if (gone) leaves(ann);
      run(FUSE + 5);
      return 100 - beside.health;
    };
    const stays = hurt(false);
    expect(stays).toBeGreaterThan(0);
    expect(hurt(true)).toBeCloseTo(stays, 5);
  });
});

describe('BT04-P grenades, case c: the thrower changed team before it went off', () => {
  it('friendly fire off: the former teammate beside it is unhurt, and it is no kill for the other team', () => {
    const { ann, beside, run, changesTeam, points } = fragged('eve');
    changesTeam(ann, T.id);
    const ev = run(FUSE + 5);
    expect({ alive: beside.alive, health: beside.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
    expect({ kills: ann.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('the enemy it was thrown at (now the thrower\'s teammate) is still downed: nobody\'s kill, no team kill marked', () => {
    const { ann, beside, run, changesTeam } = fragged('tia');
    changesTeam(ann, T.id);
    expect(kills(run(FUSE + 5))).toEqual([{ e: 'kill', killer: null, victim: beside.slot, weapon: 'core.frag' }]);
    expect(ann.kills).toBe(0);
  });
});

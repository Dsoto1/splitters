import { beforeAll, describe, expect, it } from 'vitest';
import { getWeapon, initPhysics } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { T, bt04p, ffaRules, kills, squads } from './bt04pScene.ts';

/**
 * BT04-P, source 2: rockets (the Rocket Launcher's, 30 m/s; the Guided Rocket, 17 m/s, steered by its shooter's aim).
 * proto/bt04p-sources: investigation only, red is expected; docs/match/2026-12-20-bt04p-sources.md. The rule asked
 * for is the bullets' (roundsInFlight.test.ts): a rocket in the air is its shooter's, on the side it was fired for.
 * Today it knows a slot number (Projectile.owner), read again every tick: who it can strike, whose blast it is, who
 * steers it.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ROCKET = getWeapon('core.rockets');
const GUIDED = getWeapon('core.guided');
/** The rocket is in the air at x 20, flying along +x; its target stands at x 50 (a second away). */
const FROM: [number, number] = [20, 0];
const TARGET: [number, number] = [50, 0];
const FLIGHT = 80;

function ffa() {
  const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: TARGET, hp: 20 }]);
  const [ann, tom] = s.who as [Combatant, Combatant];
  s.flying(ann, ROCKET.id, ROCKET.projectile!, FROM);
  return { ...s, ann, tom };
}
/** Team Deathmatch: Ann's (Embers') rocket flies at `at`, who stands at TARGET with 20 HP. */
function atOne(pick: 'eve' | 'tia', ff?: 'on' | 'half') {
  const s = squads(ff);
  const target = s[pick];
  s.ready(target, TARGET, 20);
  s.flying(s.ann, ROCKET.id, ROCKET.projectile!, FROM);
  return { ...s, target };
}

describe('BT04-P rockets: controls (right today)', () => {
  it('control: the shooter stays: the kill is theirs', () => {
    const { ann, tom, run } = ffa();
    expect(kills(run(FLIGHT))).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot, weapon: ROCKET.id })]);
  });

  it('case a: the shooter died before it landed: still their kill', () => {
    const { m, ann, tom, run } = ffa();
    m.kill(ann, null, 'core.fall');
    expect(kills(run(FLIGHT)).filter((k) => k.victim === tom.slot)).toEqual([expect.objectContaining({ killer: ann.slot })]);
  });

  it('case a: the shooter died and respawned in their slot: still their kill', () => {
    const { ann, tom, run, diesAndRespawns } = ffa();
    diesAndRespawns(ann, [0, 0]);
    expect(kills(run(FLIGHT))).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
  });

  it('case d: the slot left empty: the rocket lands, with no killer', () => {
    const { ann, tom, run, leaves } = ffa();
    leaves(ann);
    expect(kills(run(FLIGHT))).toEqual([{ e: 'kill', killer: null, victim: tom.slot, weapon: ROCKET.id }]);
  });

  it('control: friendly fire off, the shooter stays: the rocket passes a teammate and downs an enemy', () => {
    const mate = atOne('eve');
    expect(kills(mate.run(FLIGHT))).toEqual([]);
    expect(mate.target.health).toBe(20);
    const foe = atOne('tia');
    expect(kills(foe.run(FLIGHT))).toEqual([expect.objectContaining({ killer: foe.ann.slot, victim: foe.target.slot })]);
  });
});

describe('BT04-P rockets, case b: the shooter left and someone new has their slot', () => {
  it('free-for-all: the newcomer gets no kill for a rocket fired before they came', () => {
    const { ann, tom, run, leaves, joins } = ffa();
    const cid = joins('Cid', undefined, leaves(ann));
    const ev = run(FLIGHT);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect({ kills: cid.kills, streak: cid.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
  });

  it('friendly fire off, the newcomer on the other team: the rocket still passes the former teammate', () => {
    const { ann, target, run, leaves, joins, points } = atOne('eve');
    const cid = joins('Cid', T.id, leaves(ann));
    const ev = run(FLIGHT);
    expect({ alive: target.alive, health: target.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
    expect({ kills: cid.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('the newcomer on the other team: the rocket still downs the enemy it was fired at, for nobody', () => {
    const { ann, target, run, leaves, joins, points } = atOne('tia');
    joins('Cid', T.id, leaves(ann));
    const ev = run(FLIGHT);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: target.slot })]);
    expect(points()).toBe(0);
  });

  it('a guided rocket is not steered by whoever took its shooter\'s slot', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 20] }]);
    const [ann] = s.who as [Combatant, Combatant];
    // Ann aims straight down the deck, the way it flies: with her there it flies straight.
    s.aim(ann, { x: 200, y: 1.1, z: 0 });
    s.run(2);
    const rocket = s.flying(ann, GUIDED.id, GUIDED.projectile!, FROM);
    s.run(20);
    expect(Math.abs(rocket.vel.z)).toBeLessThan(0.05);
    const cid = s.joins('Cid', undefined, s.leaves(ann), [100, 20]);
    // The newcomer looks off to the side.
    s.aim(cid, { x: 100, y: 1.1, z: -27 });
    s.run(40);
    expect(Math.abs(rocket.vel.z)).toBeLessThan(0.05);
  });
});

describe('BT04-P rockets, case d: the slot left empty', () => {
  it('friendly fire off: the rocket passes the former teammate', () => {
    const { ann, target, run, leaves } = atOne('eve');
    leaves(ann);
    const ev = run(FLIGHT);
    expect({ alive: target.alive, health: target.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
  });

  it('friendly fire half: the rocket hurts a former teammate as much as if its shooter had stayed', () => {
    const hurt = (gone: boolean) => {
      const { ann, target, ready, run, leaves } = atOne('eve', 'half');
      ready(target, TARGET, 1000);
      target.maxHealth = 1000;
      if (gone) leaves(ann);
      run(FLIGHT);
      return 1000 - target.health;
    };
    const stays = hurt(false);
    expect(stays).toBeGreaterThan(0);
    expect(hurt(true)).toBeCloseTo(stays, 5);
  });
});

describe('BT04-P rockets, case c: the shooter changed team while it flew', () => {
  it('friendly fire off: the rocket passes the former teammate, and is no kill for the other team', () => {
    const { ann, target, run, changesTeam, points } = atOne('eve');
    changesTeam(ann, T.id);
    const ev = run(FLIGHT);
    expect({ alive: target.alive, health: target.health }).toEqual({ alive: true, health: 20 });
    expect(kills(ev)).toEqual([]);
    expect({ kills: ann.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });

  it('the rocket still downs the enemy it was fired at (now the shooter\'s teammate): nobody\'s kill, no team kill marked', () => {
    const { ann, target, run, changesTeam, points } = atOne('tia');
    changesTeam(ann, T.id);
    const ev = run(FLIGHT);
    expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: target.slot, weapon: ROCKET.id }]);
    expect({ kills: ann.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });
});

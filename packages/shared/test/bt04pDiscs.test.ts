import { beforeAll, describe, expect, it } from 'vitest';
import { getWeapon, initPhysics } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, T, bt04p, ffaRules, kills, tdm } from './bt04pScene.ts';

/**
 * BT04-P, source 4: discs (the Arena Disc: no damage, a hit shoves; a fall within 6 s of the shove is the thrower's
 * kill, Combatant.knockedBy). proto/bt04p-sources: investigation only, red is expected;
 * docs/match/2026-12-20-bt04p-sources.md. Two delayed things: the disc in the air (a slot number, as a rocket) and the
 * credit for the fall after (a slot number kept on the one shoved).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const DISC = getWeapon('core.arena_disc');

/** Ann's disc is in the air at x 20 and strikes Tom at x 30 within a few ticks; then Tom falls out of the map. */
function shoved(team: boolean) {
  const s = bt04p(team ? tdm() : ffaRules, [
    { name: 'Ann', at: [0, 0], ...(team ? { team: E.id } : {}) },
    { name: 'Tom', at: [30, 0], ...(team ? { team: T.id } : {}) },
    ...(team ? [{ name: 'Eve', at: [0, 20] as [number, number], team: E.id }, { name: 'Tao', at: [150, 20] as [number, number], team: T.id }] : []),
  ]);
  const [ann, tom] = s.who as [Combatant, Combatant];
  (tom as { spawnedAt?: number }).spawnedAt = -100_000;
  s.flying(ann, DISC.id, DISC.projectile!, [20, 0]);
  const ev = s.run(30);
  const knocked = ev.some((e) => e.e === 'knock' && e.t === tom.slot);
  if (!knocked || !tom.alive) throw new Error('the disc did not shove Tom');
  /** Tom goes over the edge (what Match does for a body under the map: fallKill). */
  const falls = () => {
    s.m.fallKill(tom);
    return s.run(1);
  };
  return { ...s, ann, tom, falls };
}

describe('BT04-P discs: the fall after a shove', () => {
  it('control: the thrower stays: the fall is their kill, with the disc', () => {
    const { ann, tom, falls } = shoved(false);
    expect(kills(falls())).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot, weapon: DISC.id })]);
  });

  it('case a: the thrower died and respawned in their slot: still their kill', () => {
    const { ann, tom, falls, diesAndRespawns } = shoved(false);
    diesAndRespawns(ann, [0, 0]);
    expect(kills(falls())).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
  });

  it('case d: the slot left empty: a fall, with no killer', () => {
    const { ann, tom, falls, leaves } = shoved(false);
    leaves(ann);
    expect(kills(falls())).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
  });

  it('case c: the thrower is on the victim\'s team by the time they fall: no kill for anyone', () => {
    const { ann, tom, falls, changesTeam } = shoved(true);
    changesTeam(ann, T.id);
    expect(kills(falls())).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect(ann.kills).toBe(0);
  });

  it('case b: the thrower left and someone new has their slot: the newcomer gets no kill for the fall', () => {
    const { ann, tom, falls, leaves, joins } = shoved(false);
    const cid = joins('Cid', undefined, leaves(ann));
    const ev = falls();
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect({ kills: cid.kills, streak: cid.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
  });

  it('case b, teams: a newcomer on the thrower\'s old team gets no kill or team point for the fall', () => {
    const { ann, tom, falls, leaves, joins, points } = shoved(true);
    const cid = joins('Cid', E.id, leaves(ann));
    const ev = falls();
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect({ kills: cid.kills, points: points() }).toEqual({ kills: 0, points: 0 });
  });
});

describe('BT04-P discs: the disc in the air', () => {
  it('case b: a disc thrown by one who left still strikes; it never passes the newcomer in their slot as "their own"', () => {
    const s = bt04p(ffaRules, [{ name: 'Ann', at: [0, 0] }, { name: 'Tom', at: [150, 20] }]);
    const [ann] = s.who as [Combatant, Combatant];
    const cid = s.joins('Cid', undefined, s.leaves(ann), [30, 0]);
    (cid as { spawnedAt?: number }).spawnedAt = -100_000;
    s.flying(ann, DISC.id, DISC.projectile!, [20, 0]);
    // (Thrown the tick before Ann left: the slot it names is now Cid's.)
    const ev = s.run(30);
    expect(ev.filter((e) => e.e === 'knock' && e.t === cid.slot)).toHaveLength(1);
  });
});

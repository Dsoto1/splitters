import { beforeAll, describe, expect, it } from 'vitest';
import { getWeapon, initPhysics } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { bt04p, ffaRules } from './bt04pScene.ts';

/**
 * BT04-P, source 4: discs (the Arena Disc: no damage, a hit shoves). From proto/bt04p-sources
 * (docs/match/2026-12-20-bt04p-sources.md), BT04-P fix 1: the disc in the air is its thrower's (Projectile.by), as a
 * rocket. The credit for a fall after the shove (Combatant.knockedBy) is a later fix and not tested here.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const DISC = getWeapon('core.arena_disc');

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

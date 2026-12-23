import type { GameEvent } from '@tiletrigger/shared';
import type { Match } from '@tiletrigger/shared/match';
import { describe, expect, it } from 'vitest';
import { Behaviour, Trail } from '../src/tools/botMeasures';

/** The least of a match the counters ask for: two bots on opposite sides and an empty map. */
const match = {
  tick: 100,
  nav: { places: () => [] },
  actor: (slot: number) => ({ slot, kind: 'bot', faction: slot === 1 ? 'team.a' : 'team.b', spawnedAt: 0 }),
} as unknown as Match;

const shot = (w: string, to: [number, number, number][], hit: (number | null)[], more: object = {}): GameEvent => ({ e: 'shot', s: 1, w, from: [0, 0, 0], to, hit, ...more });

describe('bots’ accuracy by weapon', () => {
  it('counts a round and the enemy it hit', () => {
    const b = new Behaviour(match);
    b.events(match, [shot('core.pistol', [[10, 0, 0]], [2]), shot('core.pistol', [[50, 0, 0]], [null])]);
    expect(b.weaponUse()).toEqual({ 'core.pistol': [2, 1, 10] });
  });

  it('leaves out a shot with no rounds of its own: a blast wave, a launched second trigger', () => {
    const b = new Behaviour(match);
    b.events(match, [shot('core.repulsion_cannon', [], []), shot('core.assault_rifle', [], [], { alt: 1 }), shot('core.assault_rifle', [[4, 0, 3]], [2])]);
    expect(b.weaponUse()).toEqual({ 'core.assault_rifle': [1, 1, 5] });
  });
});

describe('a match’s fingerprint', () => {
  const body = (x: number) => ({ slot: 1, move: { pos: { x, y: 0, z: 0 } }, yaw: 0, pitch: 0, alive: true, health: 100, armor: 0, kills: 0, deaths: 0 });
  const world = (x: number, next: number, projectiles: { id: number; weapon: string }[]) =>
    ({ actors: () => [body(x)], nextProjectileId: next, projectiles: projectiles.map((p) => ({ ...p, pos: { x: 0, y: 0, z: 0 } })) }) as unknown as Match;

  it('is the same for the same play and another for the least step aside', () => {
    const run = (x: number) => {
      const t = new Trail();
      for (let i = 0; i < 5; i++) t.step(world(i === 2 ? x : 1, 1, []));
      return t.print;
    };
    expect(run(1)).toBe(run(1));
    expect(run(1.0000001)).not.toBe(run(1));
  });

  it('counts each projectile once, and one that was gone within its tick', () => {
    const t = new Trail();
    t.step(world(1, 3, [{ id: 1, weapon: 'core.nailgun' }, { id: 2, weapon: 'core.nailgun' }]));
    t.step(world(1, 5, [{ id: 2, weapon: 'core.nailgun' }, { id: 4, weapon: 'core.crossbow' }]));
    expect(t.launched).toEqual({ 'core.nailgun': 2, 'core.crossbow': 1, '?': 1 });
  });
});

import { describe, expect, it } from 'vitest';
import { RAGDOLL_BUDGET, TIER_BODIES, fitBudget, screenShare, tierFor, type MovingRagdoll } from '../src/game/ragdollBudget.ts';

describe('ragdoll tiers', () => {
  it('a full ragdoll near or in view, a cheap one far in view, laid down out of view', () => {
    expect(tierFor(5, false)).toBe('full');
    expect(tierFor(20, true)).toBe('full');
    expect(tierFor(60, true)).toBe('cheap');
    expect(tierFor(20, false)).toBe('posed');
    expect(TIER_BODIES.full).toBe(10);
    expect(TIER_BODIES.cheap).toBe(3);
    expect(TIER_BODIES.posed).toBe(0);
  });

  it('in view, the tier follows the body\'s size on screen: a scope keeps far bodies full', () => {
    const fov = 1.35;
    // The usual field of view: full to about 34 m, as by distance.
    expect(tierFor(25, true, screenShare(25, fov))).toBe('full');
    expect(tierFor(50, true, screenShare(50, fov))).toBe('cheap');
    // Through a 4x scope a body 80 m off stands as tall as one 20 m off: full physics.
    const scoped = 2 * Math.atan(Math.tan(fov / 2) / 4);
    expect(tierFor(80, true, screenShare(80, scoped))).toBe('full');
    // Near is always full, out of view laid down; small in view still gets physics (it reacts to the blast).
    expect(tierFor(8, false, 0)).toBe('full');
    expect(tierFor(40, false, 1)).toBe('posed');
    expect(tierFor(150, true, screenShare(150, fov))).toBe('cheap');
    expect(RAGDOLL_BUDGET.startsPerFrame).toBeGreaterThan(0);
  });

  it('fits within the budget of awake bodies: the farthest ragdoll drops a tier first', () => {
    const moving: MovingRagdoll[] = [
      { tier: 'full', dist: 8 },
      { tier: 'full', dist: 30 },
      { tier: 'cheap', dist: 50 },
    ];
    // 23 awake; room for a full one under 40.
    expect(fitBudget('full', 5, moving, 40)).toEqual({ tier: 'full', drop: [] });
    // At 30: the cheap one at 50 m freezes (3 bodies); at 28 the full one at 30 m also goes cheap (7).
    const tight = fitBudget('full', 5, moving, 30);
    expect(tight.tier).toBe('full');
    expect(tight.drop).toEqual([2]);
    const tighter = fitBudget('full', 5, moving, 28);
    expect(tighter.drop).toEqual([2, 1]);
    expect(tighter.tier).toBe('full');
  });

  it('lowers the new body itself only when every moving ragdoll is closer', () => {
    const moving: MovingRagdoll[] = [
      { tier: 'full', dist: 3 },
      { tier: 'full', dist: 4 },
    ];
    expect(fitBudget('full', 20, moving, 23)).toEqual({ tier: 'cheap', drop: [] });
    expect(fitBudget('full', 20, moving, 20)).toEqual({ tier: 'posed', drop: [] });
  });

  it('one lying on the ground makes room first, near or not; a cheap one only just begun is never stopped', () => {
    const moving: MovingRagdoll[] = [
      { tier: 'full', dist: 6, down: true },
      { tier: 'full', dist: 30 },
      { tier: 'cheap', dist: 50, fresh: true },
    ];
    // 23 awake: the one that lies stops outright (10 bodies), whatever is farther.
    expect(fitBudget('full', 20, moving, 23)).toEqual({ tier: 'full', drop: [0] });
    // Then the full one at 30 m goes cheap (7); the cheap one that has just begun falls on.
    expect(fitBudget('full', 20, moving, 16)).toEqual({ tier: 'full', drop: [0, 1] });
    // Forty dead in one blast, all just begun: the new one is laid down, none of them is left standing.
    const blast: MovingRagdoll[] = Array.from({ length: 10 }, (_, i) => ({ tier: 'cheap' as const, dist: 10 + i, fresh: true }));
    expect(fitBudget('full', 5, blast, 30)).toEqual({ tier: 'posed', drop: [] });
  });

  it('never goes past the budget: twenty deaths at once in a crowd of moving ragdolls', () => {
    const moving: MovingRagdoll[] = [];
    let awake = 0;
    for (let i = 0; i < 60; i++) {
      const dist = 5 + ((i * 7) % 50);
      const fit = fitBudget(tierFor(dist, i % 3 !== 0), dist, moving);
      for (const d of fit.drop) moving[d] = { ...moving[d]!, tier: moving[d]!.tier === 'full' ? 'cheap' : 'posed' };
      if (fit.tier !== 'posed') moving.push({ tier: fit.tier, dist });
      awake = moving.reduce((n, r) => n + TIER_BODIES[r.tier], 0);
      expect(awake).toBeLessThanOrEqual(RAGDOLL_BUDGET.awakeBodies);
    }
    // Near deaths kept their full ragdolls (the far ones made room).
    expect(moving.filter((r) => r.dist <= RAGDOLL_BUDGET.near && r.tier === 'full').length).toBeGreaterThan(0);
  });
});

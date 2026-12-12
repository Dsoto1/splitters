// Bot review 2026-12-11, fix 4: pickups claimed per side, with a reach (docs/bots/2026-12-11-review.md;
// docs/bots/2026-12-11-fixes3.md).
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, getItem, type Vec3 } from '../src/index.ts';
import { BotBrain } from '../src/match.ts';
import { CLAIM_TICKS, CLAIMS_PER_PICKUP, PickupClaims } from '../src/bots/pickupClaims.ts';
import { pickupUrgent } from '../src/bots/brain.ts';
import type { ClusterView } from '../src/bots/director.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const armour = getItem('core.armor_large')!;
const health = getItem('core.health_large')!;
const pickup = (id: string, item = armour, pos = at(30, 0)) => ({ id, item, pos, available: true });
const cluster = (leader: number): ClusterView => ({ id: 1, leader, leaderPos: at(0, 0), goal: null, via: null, size: 4, leaderBusy: false, lagging: false, spacing: 3, route: null });

function brain(slot: number): Any {
  return new BotBrain(slot, { ...CORE_BOT_PROFILES[0]!, itemGreed: 60, tags: [] }, BOT_DIFFICULTIES.normal, 42);
}

function view(slot: number, tick: number, pickups: Any[], claims: PickupClaims | null, over: Any = {}): Any {
  return {
    tick,
    self: { slot, pos: at(0, 0), alive: true, health: 100, armor: 0, ...over.self },
    others: [],
    pickups,
    inventory: [],
    plan: claims ? { claims, cluster: over.cluster ?? null } : undefined,
    allies: [],
    // (Every pickup reachable: collectable's check.)
    nav: { standIn: () => null, inMain: () => true },
  };
}

describe('pickup claims (fix 4)', () => {
  it('a claim lasts while it is renewed, lapses after CLAIM_TICKS, and goes at once when released', () => {
    const c = new PickupClaims();
    c.claim('a', 1, 0);
    expect(c.others('a', 2, 10)).toBe(1);
    expect(c.others('a', 1, 10)).toBe(0);
    c.claim('a', 1, 100);
    expect(c.others('a', 2, 100 + CLAIM_TICKS - 1)).toBe(1);
    expect(c.others('a', 2, 100 + CLAIM_TICKS)).toBe(0);
    c.claim('a', 1, 200);
    c.claim('a', 3, 200);
    c.release('a', 1);
    expect(c.live(201).get('a')).toEqual([3]);
  });

  it(`at most ${CLAIMS_PER_PICKUP} of a side go for one pickup; the next takes another`, () => {
    const claims = new PickupClaims();
    const items = [pickup('big', armour, at(30, 0)), pickup('small', getItem('core.armor_small')!, at(40, 5))];
    const goals: string[] = [];
    for (let slot = 1; slot <= 5; slot++) {
      const b = brain(slot);
      const v = view(slot, 10, items, claims);
      const pos = b.pickupGoal(v);
      goals.push(!pos ? 'none' : pos.x === 30 ? 'big' : 'small');
      if (!pos) continue;
      b.pickupAt = b.roamGoal = pos;
      b.keepClaim(v, true);
    }
    // The big armour twice (two claims), then the small one (a second claimant there only while it is still worth the
    // trip at half its worth), and nothing for the fifth: both are claimed full or not worth it.
    expect(goals.slice(0, 2)).toEqual(['big', 'big']);
    expect(goals[2]).toBe('small');
    expect(goals.filter((g) => g === 'big').length).toBe(2);
    expect(goals.filter((g) => g === 'small').length).toBeLessThanOrEqual(2);
    expect(goals[4]).toBe('none');
    expect(claims.skipped).toBeGreaterThan(0);
    // Once the first two stop renewing (they took it, or died), the pickup is free again.
    const late = brain(9).pickupGoal(view(9, 10 + CLAIM_TICKS + 1, items, claims));
    expect(late.x).toBe(30);
  });

  it('a bot that dies or turns to something else drops its claim at once', () => {
    const claims = new PickupClaims();
    const b = brain(1);
    const items = [pickup('big')];
    const v = view(1, 5, items, claims);
    b.pickupAt = b.roamGoal = b.pickupGoal(v);
    b.keepClaim(v, true);
    expect(claims.others('big', 2, 6)).toBe(1);
    b.keepClaim(v, false);
    expect(claims.others('big', 2, 6)).toBe(0);
    b.pickupAt = b.roamGoal = b.pickupGoal(v);
    b.keepClaim(v, true);
    b.think({ ...view(1, 7, items, claims), self: { slot: 1, pos: at(0, 0), alive: false, health: 0, armor: 0 } });
    expect(claims.others('big', 2, 8)).toBe(0);
  });

  it('what it merely wants has a reach (less in a squad); what it really needs has none', () => {
    const far = [pickup('far', armour, at(70, 0))];
    expect(brain(1).pickupGoal(view(1, 0, far, new PickupClaims()), undefined, Infinity, undefined, brain(1).pickupReach(view(1, 0, far, new PickupClaims())))).toBeNull();
    // Hurt to half: a health pack 70 m off is still worth the trip.
    const med = [pickup('med', health, at(70, 0))];
    const hurt = view(1, 0, med, new PickupClaims(), { self: { health: 40 } });
    expect(brain(1).pickupGoal(hurt, undefined, Infinity, undefined, brain(1).pickupReach(hurt))).not.toBeNull();
    // A squad member keeps with its squad: 25 m is past its reach, not its leader's.
    const near = [pickup('near', armour, at(25, 0))];
    const member = view(2, 0, near, new PickupClaims(), { cluster: cluster(1) });
    const leader = view(1, 0, near, new PickupClaims(), { cluster: cluster(1) });
    expect(brain(2).pickupGoal(member, undefined, Infinity, undefined, brain(2).pickupReach(member))).toBeNull();
    expect(brain(1).pickupGoal(leader, undefined, Infinity, undefined, brain(1).pickupReach(leader))).not.toBeNull();
  });

  it('the reach lapses after 30 s in this life with no enemy in its sights, and comes back with one', () => {
    const far = [pickup('far', armour, at(70, 0))];
    const b = brain(1);
    const v = (tick: number) => view(1, tick, far, new PickupClaims());
    expect(b.pickupReach(v(100))).toBe(55);
    expect(b.pickupReach(v(100 + 29 * TICK_RATE))).toBe(55);
    expect(b.pickupReach(v(100 + 31 * TICK_RATE))).toBe(Infinity);
    expect(b.pickupGoal(v(100 + 31 * TICK_RATE), undefined, Infinity, undefined, b.pickupReach(v(100 + 31 * TICK_RATE)))).not.toBeNull();
    b.lastTargetTick = 100 + 40 * TICK_RATE;
    expect(b.pickupReach(v(100 + 41 * TICK_RATE))).toBe(55);
    // A new life starts its own count.
    b.think({ ...v(100 + 80 * TICK_RATE), self: { slot: 1, pos: at(0, 0), alive: false, health: 0, armor: 0 } });
    expect(b.pickupReach(v(100 + 90 * TICK_RATE))).toBe(55);
  });

  it('a pickup teammates have claimed full is still taken close by when it is really needed', () => {
    const claims = new PickupClaims();
    claims.claim('med', 5, 0);
    claims.claim('med', 6, 0);
    const close = [pickup('med', health, at(8, 0))];
    expect(brain(1).pickupGoal(view(1, 1, close, claims, { self: { health: 30 } }))).not.toBeNull();
    expect(brain(1).pickupGoal(view(1, 1, close, claims, { self: { health: 80 } }))).toBeNull();
  });

  it('pickupUrgent: half health, only a sidearm, an empty gun', () => {
    const me = (health: number) => ({ slot: 1, pos: at(0, 0), alive: true, health, armor: 0 }) as Any;
    expect(pickupUrgent(health.effect, 1, me(50), 1)).toBe(true);
    expect(pickupUrgent(health.effect, 0.5, me(70), 1)).toBe(false);
    expect(pickupUrgent(armour.effect, 1, me(100), 1)).toBe(false);
    expect(pickupUrgent({ kind: 'weapon', weapon: 'core.rifle' } as Any, 1, me(100), 0.3)).toBe(true);
    expect(pickupUrgent({ kind: 'weapon', weapon: 'core.rifle' } as Any, 1, me(100), 0.8)).toBe(false);
    expect(TICK_RATE).toBe(60);
  });
});

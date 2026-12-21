import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_TEAMS, initPhysics, type Faction } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, T, bt04p, ffaRules, kills, squads, tdm, type FF, type FireZone } from './bt04pScene.ts';

/**
 * BT04-P fix 2, the reviewer's zone cases: a fire keeps the side it was lit for (Zone.side). A new splash of the same
 * kind tops up a zone only when it is for the same side (and the zone is then the newer shooter's); one for another
 * side lays its own, so opposing pools can overlap. In free-for-all nobody has a side: every splash tops up.
 * Fire: 14 HP/s in the zone (FIRE_ZONE_DPS) plus a burn of 12 HP/s (BURN_DPS, one burn however many fires).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const V = DEFAULT_TEAMS[2] as Faction;
const AT: [number, number] = [60, 0];
const FAR: [number, number] = [100, -20];
const FIRE_ZONE_DPS = 14;
/** Ticks someone stands in the fire when damage is measured. */
const STAY = 30;

const fires = (s: { m: { zones: FireZone[] } }): FireZone[] => s.m.zones.filter((z) => z.kind === 'fire');

/** `by` throws an incendiary that goes off at AT (nobody near). */
function light(s: ReturnType<typeof squads> | ReturnType<typeof three>, by: Combatant): void {
  s.lob(by, 'incendiary', AT, 2);
  s.run(5);
}

/** `c` walks into the fire at AT with `hp` and stays `ticks`; the damage taken and the events. */
function stand(s: ReturnType<typeof squads> | ReturnType<typeof three>, c: Combatant, hp = 100, ticks = STAY) {
  s.ready(c, AT, hp);
  const ev = s.run(ticks);
  return { took: hp - c.health, ev };
}

/** Three-team Team Deathmatch: Ann and Eve (Embers), Tia and Tao (Tide), Vic (Verdant), far apart; slots 0..4. */
function three(ff?: FF) {
  const s = bt04p(tdm(ff, { teamSizes: [2, 2, 1] }), [
    { name: 'Ann', team: E.id, at: [0, 0] },
    { name: 'Eve', team: E.id, at: [0, 20] },
    { name: 'Tia', team: T.id, at: [150, 0] },
    { name: 'Tao', team: T.id, at: [150, 20] },
    { name: 'Vic', team: V.id, at: FAR },
  ]);
  const [ann, eve, tia, tao, vic] = s.who as [Combatant, Combatant, Combatant, Combatant, Combatant];
  if (vic.faction !== V.id) throw new Error('Vic is not on the third team');
  return { ...s, ann, eve, tia, tao, vic };
}

describe('BT04-P zones: opposing pools overlap', () => {
  it('a target hostile to both makers, standing in both fires, takes both fires\' damage (one burn)', () => {
    const one = three();
    light(one, one.ann);
    expect(fires(one)).toHaveLength(1);
    const single = stand(one, one.vic).took;

    const both = three();
    light(both, both.ann);
    light(both, both.tia);
    expect(fires(both).map((z) => z.side).sort()).toEqual([E.id, T.id].sort());
    const double = stand(both, both.vic).took;

    expect(single).toBeGreaterThan(0);
    // The second fire adds its own zone damage (14 HP/s over STAY ticks); the burn does not stack.
    expect(double - single).toBeCloseTo((FIRE_ZONE_DPS * STAY) / 60, 1);
    expect(double / single).toBeGreaterThan(1.4);
  });

  it('the same pair of fires, a target hostile to only one maker (friendly fire off): a single effect', () => {
    const one = squads();
    light(one, one.tia);
    const single = stand(one, one.eve).took;

    const both = squads();
    light(both, both.ann);
    light(both, both.tia);
    expect(fires(both)).toHaveLength(2);
    const r = stand(both, both.eve);
    expect(single).toBeGreaterThan(0);
    expect(r.took).toBeCloseTo(single, 5);
  });

  it('three teams: the target on a team hostile to only one fire is hurt by that one alone', () => {
    const one = three();
    light(one, one.tia);
    const single = stand(one, one.eve).took;
    const both = three();
    light(both, both.ann);
    light(both, both.tia);
    expect(stand(both, both.eve).took).toBeCloseTo(single, 5);
  });
});

describe('BT04-P zones: a same-side top-up', () => {
  /** Ann lights a fire at AT, then Eve (her teammate) throws one on top of it. */
  function toppedUp(ff?: FF) {
    const s = squads(ff);
    light(s, s.ann);
    const first = fires(s)[0]!;
    const end = first.endTick;
    s.run(30);
    light(s, s.eve);
    if (fires(s).length !== 1) throw new Error('not topped up');
    return { ...s, zone: s.m.zones.find((z) => z.kind === 'fire')!, end };
  }

  it('one fire, made longer, now the newer shooter\'s: her kill', () => {
    const s = toppedUp();
    expect(s.zone.endTick).toBeGreaterThan(s.end);
    expect({ by: s.zone.by, owner: s.zone.owner, side: s.zone.side }).toEqual({ by: s.eve, owner: s.eve.slot, side: E.id });
    expect(kills(stand(s, s.tia, 3, 40).ev)).toEqual([expect.objectContaining({ killer: s.eve.slot, victim: s.tia.slot, weapon: 'core.incendiary' })]);
    expect({ ann: s.ann.kills, eve: s.eve.kills }).toEqual({ ann: 0, eve: 1 });
  });

  it('the first shooter changes team: the fire stays Embers\' and still the newer shooter\'s kill', () => {
    const s = toppedUp();
    s.changesTeam(s.ann, T.id);
    expect(kills(stand(s, s.tia, 3, 40).ev)).toEqual([expect.objectContaining({ killer: s.eve.slot, victim: s.tia.slot })]);
    expect(s.zone.side).toBe(E.id);
    expect(s.eve.kills).toBe(1);
  });

  it('the newer shooter changes team: the fire stays Embers\' (burns Tide, spares Embers with friendly fire off) and is nobody\'s kill', () => {
    const s = toppedUp();
    s.changesTeam(s.eve, T.id);
    // A teammate of the side it was lit for is unhurt.
    expect(stand(s, s.ann, 3, 40).took).toBe(0);
    s.ready(s.ann, [0, 0]);
    expect(kills(stand(s, s.tia, 3, 40).ev)).toEqual([expect.objectContaining({ killer: null, victim: s.tia.slot })]);
    expect(s.zone.side).toBe(E.id);
    expect(s.eve.kills).toBe(0);
    // A fresh splash by her, now for Tide, lays its own fire; one by an Embers player still tops up the old one.
    light(s, s.eve);
    expect(fires(s).map((z) => z.side).sort()).toEqual([E.id, T.id].sort());
    light(s, s.ann);
    expect(fires(s)).toHaveLength(2);
  });
});

describe.each<[FF]>([['off'], ['half'], ['on']])('BT04-P zones: the shooter departs (friendly fire %s)', (ff) => {
  type How = 'stays' | 'leaves' | 'replaced by a teammate' | 'replaced by an enemy';
  /** Ann's fire at AT; then Ann `how`. */
  function after(how: How) {
    const s = squads(ff);
    light(s, s.ann);
    let cid: Combatant | null = null;
    if (how !== 'stays') {
      const slot = s.leaves(s.ann);
      if (how === 'replaced by a teammate') cid = s.joins('Cid', E.id, slot);
      if (how === 'replaced by an enemy') cid = s.joins('Cid', T.id, slot);
    }
    return { ...s, cid };
  }
  const hurt = (how: How, who: 'eve' | 'tia') => {
    const s = after(how);
    return stand(s, s[who]).took;
  };

  it.each<[How]>([['leaves'], ['replaced by a teammate'], ['replaced by an enemy']])('damage: %s: as if the thrower had stayed', (how) => {
    const enemy = hurt('stays', 'tia');
    const mate = hurt('stays', 'eve');
    expect(enemy).toBeGreaterThan(0);
    expect(mate).toBeCloseTo(ff === 'off' ? 0 : ff === 'half' ? enemy / 2 : enemy, 5);
    expect(hurt(how, 'tia')).toBeCloseTo(enemy, 5);
    expect(hurt(how, 'eve')).toBeCloseTo(mate, 5);
  });

  it.each<[How]>([['leaves'], ['replaced by a teammate'], ['replaced by an enemy']])('credit: %s: nobody\'s (never the newcomer\'s)', (how) => {
    const s = after(how);
    const ev = stand(s, s.tia, 3, 40).ev;
    expect(s.tia.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: s.tia.slot })]);
    if (ff !== 'off') {
      s.ready(s.tia, [150, 0]);
      const ev2 = stand(s, s.eve, 3, 40).ev;
      expect(s.eve.alive).toBe(false);
      expect(kills(ev2)).toEqual([expect.objectContaining({ killer: null, victim: s.eve.slot })]);
    }
    expect(s.cid?.kills ?? 0).toBe(0);
    expect(s.points()).toBe(0);
    // Nor any hit credited to the slot: no heavy-hit or kill event names it.
    expect(ev.filter((e) => 'k' in e && (e as { k?: number }).k === s.ann.slot)).toEqual([]);
  });
});

describe('BT04-P zones: free-for-all (nobody has a side)', () => {
  function ffa() {
    const s = bt04p(ffaRules, [
      { name: 'Ann', at: [0, 0] },
      { name: 'Bo', at: [0, 20] },
      { name: 'Cy', at: [150, 0] },
    ]);
    const [ann, bo, cy] = s.who as [Combatant, Combatant, Combatant];
    return { ...s, ann, bo, cy };
  }

  it('any splash tops up the fire, and the newest shooter gets the kill', () => {
    const s = ffa();
    s.lob(s.ann, 'incendiary', AT, 2);
    s.run(5);
    const zone = s.m.zones.find((z) => z.kind === 'fire')!;
    const end = zone.endTick;
    s.run(30);
    s.lob(s.bo, 'incendiary', AT, 2);
    s.run(5);
    expect(fires(s)).toHaveLength(1);
    expect(zone.endTick).toBeGreaterThan(end);
    expect({ by: zone.by, owner: zone.owner, side: zone.side }).toEqual({ by: s.bo, owner: s.bo.slot, side: null });
    s.ready(s.cy, AT, 3);
    expect(kills(s.run(40))).toEqual([expect.objectContaining({ killer: s.bo.slot, victim: s.cy.slot })]);
    expect({ ann: s.ann.kills, bo: s.bo.kills }).toEqual({ ann: 0, bo: 1 });
  });

  it('the first thrower walks into the topped-up fire: it hurts them (the newer shooter\'s fire)', () => {
    const s = ffa();
    s.lob(s.ann, 'incendiary', AT, 2);
    s.run(5);
    s.lob(s.bo, 'incendiary', AT, 2);
    s.run(5);
    s.ready(s.ann, AT, 3);
    expect(kills(s.run(40))).toEqual([expect.objectContaining({ killer: s.bo.slot, victim: s.ann.slot })]);
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, SnapshotBinaryDecoder, SnapshotBinaryEncoder, initPhysics, type GameEvent, type SnapshotMessage } from '../src/index.ts';
import { BotFiller, initNavigation, type Combatant, type Match } from '../src/match.ts';
import { FIRE, WATCH, ffa, head, impacts, inner, kills, scene, shots } from './roundsInFlightScene.ts';

/**
 * Audit A3 / BT04, the reviewer's three checks before the fix lands (roundsInFlight.test.ts has the rule itself):
 * 1. everything that reads who fired a round or who made a kill, for a round whose shooter has gone (`impact` with
 *    `s` -1, a kill with no killer): the events as sent, the snapshot's encoding, the recap, damage numbers, assists,
 *    Revenge and the end-of-match awards;
 * 2. who is in the shooter's slot by then: a person, a fresh bot, a bot in the shooter's own body, the shooter back;
 * 3. two rounds landing in the same tick, in both slot orders.
 * The client's readers (sounds, the armour-break marker, the career, the feed) are in
 * packages/client/test/roundsInFlightConsumers.test.ts.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const of = <K extends GameEvent['e']>(ev: readonly GameEvent[], kind: K) => ev.filter((e): e is Extract<GameEvent, { e: K }> => e.e === kind);
type Hurts = { assistHits: { hurt(attacker: number, victim: number, tick: number): void } };
const awardsAtEnd = (m: Match) => {
  m.endMatch();
  const ev = m.step().find((e) => e.e === 'awards');
  return ev && ev.e === 'awards' ? ev.aw : [];
};

describe('what the match says about a round whose shooter has gone (A3 / BT04: every reader of the shooter)', () => {
  /** The 100 m pistol fixture, the target with a little armour (the round breaks it and downs them). */
  const armoured = () => {
    const s = ffa();
    s.tom.armor = 5;
    return s;
  };

  it('control: the shooter stays, and the impact, the recap, the damage number and the snapshot all name them', () => {
    const { match, ann, tom, run } = armoured();
    const ev = run(WATCH);
    expect(impacts(ev)).toEqual([expect.objectContaining({ s: ann.slot, hit: tom.slot, ar: 1, q: expect.any(Number) })]);
    expect(of(ev, 'recap')).toEqual([expect.objectContaining({ s: tom.slot, k: ann.slot, d: [[ann.slot, 'core.pistol', expect.any(Number), 1, expect.any(Number)]] })]);
    expect(ann.dealt?.length).toBe(1);
    expect(tom.selfKills).toBe(0);
    const back = new SnapshotBinaryDecoder().decode(new SnapshotBinaryEncoder().encode({ t: 'snapshot', ack: 0, ...match.snapshot(ev) } as SnapshotMessage)!)!;
    expect(impacts(back.ev)[0]!.s).toBe(ann.slot);
    expect(kills(back.ev)[0]!.killer).toBe(ann.slot);
  });

  it('someone new in the slot: no event names the slot as shooter, killer, heavy hitter or assister, and they get no damage number', () => {
    const { match, filler, ann, tom, run } = armoured();
    const slot = ann.slot;
    filler.leave(slot, 1);
    const cid = filler.join('Cid', undefined, 2)!;
    expect(cid.slot).toBe(slot);
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    // The round as everyone's page gets it: nobody's, with no input of anyone's to settle (`q`), on armour all the same.
    const hit = impacts(ev);
    expect(hit).toEqual([expect.objectContaining({ s: -1, hit: tom.slot, ar: 1 })]);
    expect('q' in hit[0]!).toBe(false);
    expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: tom.slot, weapon: 'core.pistol' }]);
    // The victim's recap: downed by nobody, the damage with no player beside it.
    expect(of(ev, 'recap')).toEqual([{ e: 'recap', s: tom.slot, k: -1, w: 'core.pistol', d: [[-1, 'core.pistol', expect.any(Number), 1, expect.any(Number)]] }]);
    expect(of(ev, 'hurt').filter((e) => e.a === 'big' && e.k === slot)).toEqual([]);
    expect(of(ev, 'callout')).toEqual([]);
    // The newcomer's own page: no damage number (privateState `dd`), nothing healed, no assist.
    expect(cid.dealt ?? []).toEqual([]);
    expect({ kills: cid.kills, assists: cid.assists, streak: cid.streak ?? 0 }).toEqual({ kills: 0, assists: 0, streak: 0 });
    // Nothing was counted for a slot -1 (the awards' tally is by slot).
    expect([...inner(match).awards.tally.keys()].filter((k) => k < 0)).toEqual([]);
    expect(awardsAtEnd(match).filter((a) => a[1] === slot)).toEqual([]);
  });

  it('the snapshot carries it as it is: -1 and null come back from the binary encoding', () => {
    const { match, filler, ann, tom, run } = armoured();
    filler.leave(ann.slot, 0);
    const ev = run(WATCH);
    const msg = { t: 'snapshot', ack: 0, ...match.snapshot(ev) } as SnapshotMessage;
    const back = new SnapshotBinaryDecoder().decode(new SnapshotBinaryEncoder().encode(msg)!)!;
    expect(impacts(back.ev)).toEqual([expect.objectContaining({ s: -1, hit: tom.slot })]);
    expect(kills(back.ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect(of(back.ev, 'recap')).toEqual([expect.objectContaining({ k: -1 })]);
    expect(back.ev).toEqual(JSON.parse(JSON.stringify(ev)));
  });

  it('an assist is not handed on with the slot: the shooter hurt someone, left, and the newcomer assists nothing', () => {
    const s = scene(DEFAULT_DEATHMATCH_RULES, [
      { name: 'Ann', at: [0, 0] },
      { name: 'Bob', at: [0, 6] },
      { name: 'Tia', at: [100, 0] },
    ]);
    const [ann, bob, tia] = s.who as [Combatant, Combatant, Combatant];
    (s.match as unknown as Hurts).assistHits.hurt(ann.slot, tia.slot, s.match.tick);
    const slot = ann.slot;
    s.filler.leave(slot, 0);
    const cid = s.filler.join('Cid', undefined, 0)!;
    expect(cid.slot).toBe(slot);
    inner(s.match).kill(tia, bob, 'core.pistol');
    expect(kills(s.run(1))).toEqual([{ e: 'kill', killer: bob.slot, victim: tia.slot, weapon: 'core.pistol' }]);
    expect(cid.assists).toBe(0);
  });

  it('someone who hurt the victim earlier gets no assist on a death nobody scored (as for a fall)', () => {
    const s = scene(DEFAULT_DEATHMATCH_RULES, [
      { name: 'Ann', at: [0, 0] },
      { name: 'Bob', at: [0, 6] },
      { name: 'Tia', at: [100, 0], hp: 1 },
    ]);
    const [ann, bob, tia] = s.who as [Combatant, Combatant, Combatant];
    s.aim(ann, head(tia.move.pos));
    s.run(FIRE - s.match.tick);
    s.run(1, (c) => c === ann);
    (s.match as unknown as Hurts).assistHits.hurt(bob.slot, tia.slot, s.match.tick);
    s.filler.leave(ann.slot, 0);
    const ev = s.run(WATCH);
    expect(kills(ev)).toEqual([{ e: 'kill', killer: null, victim: tia.slot, weapon: 'core.pistol' }]);
    expect(bob.assists).toBe(0);
  });
});

describe('who has the shooter\'s slot when the round lands (A3 / BT04: Revenge, awards, bots)', () => {
  /** The fixture with a score to settle: Tom downed Ann last (as Match.kill tells the awards), so her kill of him is a Revenge. */
  const owed = () => {
    const s = ffa();
    s.match.awards.kill(s.tom.slot, s.ann.slot);
    return s;
  };
  const revenge = (ev: readonly GameEvent[]) => of(ev, 'callout').filter((c) => c.a === 'revenge');

  it('control: the shooter stays and gets her Revenge', () => {
    const { match, ann, tom, run } = owed();
    expect(revenge(run(WATCH))).toEqual([{ e: 'callout', a: 'revenge', s: ann.slot, t: tom.slot }]);
    expect(match.awards.stats(ann.slot)).toMatchObject({ hits: 1, revenge: 1 });
  });

  it('a person new in the slot gets no Revenge for it, then or later, and no award at the end', () => {
    const { match, filler, ann, tom, run } = owed();
    const slot = ann.slot;
    filler.leave(slot, 1);
    const cid = filler.join('Cid', undefined, 2)!;
    expect(cid.slot).toBe(slot);
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(of(ev, 'callout')).toEqual([]);
    expect(match.awards.stats(slot)).toBeNull();
    // Tom was downed by nobody, not by the slot: his downing Cid later is no Revenge.
    expect(match.awards.kill(tom.slot, slot)).toEqual([]);
    expect(awardsAtEnd(match).filter((a) => a[0] === 'revenge')).toEqual([]);
  });

  it('a fresh bot in the slot (the fill\'s) gets no kill, streak, hit or Revenge for it', () => {
    const { match, filler, ann, tom, run } = owed();
    const slot = ann.slot;
    filler.leave(slot, 2);
    const bot = match.slots[slot]!;
    expect({ kind: bot.kind, same: bot === ann }).toEqual({ kind: 'bot', same: false });
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect(impacts(ev).filter((e) => e.hit === tom.slot)).toEqual([expect.objectContaining({ s: -1 })]);
    expect(of(ev, 'callout')).toEqual([]);
    expect({ kills: bot.kills, streak: bot.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
    expect(match.awards.stats(slot) ?? { hits: 0, best: 0, revenge: 0 }).toMatchObject({ hits: 0, best: 0, revenge: 0 });
  });

  it('the shooter back in her held body keeps the hit, the kill and her Revenge', () => {
    const { match, filler, ann, tom, run } = owed();
    expect(filler.hold(ann.slot, 'dropped', 'key-ann', 2)).toBe(true);
    run(4);
    expect(filler.reclaim('key-ann', 'Ann')).toBe(ann);
    const ev = run(WATCH);
    expect(impacts(ev)).toEqual([expect.objectContaining({ s: ann.slot, hit: tom.slot, q: expect.any(Number) })]);
    expect(revenge(ev)).toEqual([{ e: 'callout', a: 'revenge', s: ann.slot, t: tom.slot }]);
    expect(match.awards.stats(ann.slot)).toMatchObject({ shots: 1, hits: 1, best: 1, revenge: 1 });
  });

  it('her place still held when it lands (a bot plays her body): the kill is the body\'s, kept for when she is back', () => {
    const { match, filler, ann, tom, run } = owed();
    expect(filler.hold(ann.slot, 'dropped', 'key-ann', 2)).toBe(true);
    const ev = run(WATCH);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
    expect(filler.reclaim('key-ann', 'Ann')).toBe(ann);
    expect(ann.kills).toBe(1);
    expect(match.awards.stats(ann.slot)).toMatchObject({ hits: 1, best: 1 });
  });

  /** Hosts that hand a leaver's body to a bot where it stood (BotFiller's `takeBack`: Match.handToBot, the same body and score). */
  const handedOn = () => {
    const s = owed();
    const filler = new BotFiller(s.match, undefined, { takeBack: true });
    filler.leave(s.ann.slot, 2);
    expect({ same: s.match.slots[s.ann.slot] === s.ann, kind: s.ann.kind }).toEqual({ same: true, kind: 'bot' });
    return { ...s, filler };
  };

  it('a bot that took over the shooter\'s body where it stood is still its shooter: the kill is the body\'s', () => {
    const { ann, tom, run } = handedOn();
    const ev = run(WATCH);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
    expect(ann.kills).toBe(1);
  });

  it('a person who then joins in that bot\'s place is new: nothing of the round is theirs', () => {
    const { match, filler, ann, tom, run } = handedOn();
    const slot = ann.slot;
    const cid = filler.join('Cid', undefined, 2)!;
    expect({ slot: cid.slot, same: cid === ann }).toEqual({ slot, same: false });
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
    expect(impacts(ev)).toEqual([expect.objectContaining({ s: -1, hit: tom.slot })]);
    expect(of(ev, 'callout')).toEqual([]);
    expect({ kills: cid.kills, streak: cid.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
    expect(match.awards.stats(slot)).toBeNull();
  });
});

describe('two rounds landing in the same tick, in both slot orders (A3 / BT04: shot order)', () => {
  /**
   * Free-for-all: Ann and Bob, side by side, each fire one pistol round on tick 61 at Tia's head 100 m off (1 HP); both
   * rounds arrive in the same tick. `order`: the slots they sit in. `ann`: she stays, leaves (the slot empty), or is
   * replaced by Cid before they land.
   */
  const at: Record<string, [number, number]> = { Ann: [0, -3], Bob: [0, 3], Tia: [100, 0] };
  function pair(order: readonly string[], annDoes: 'stays' | 'leaves' | 'replaced') {
    const s = scene(DEFAULT_DEATHMATCH_RULES, order.map((name) => ({ name, at: at[name]!, ...(name === 'Tia' ? { hp: 1 } : {}) })));
    const who = (name: string) => s.who[order.indexOf(name)]!;
    const [ann, bob, tia] = [who('Ann'), who('Bob'), who('Tia')];
    s.aim(ann, head(tia.move.pos));
    s.aim(bob, head(tia.move.pos));
    s.run(FIRE - s.match.tick);
    expect(shots(s.run(1, (c) => c === ann || c === bob)).map((e) => e.fl)).toEqual([[0], [0]]);
    const slot = ann.slot;
    let cid: Combatant | null = null;
    if (annDoes !== 'stays') s.filler.leave(slot, 0);
    if (annDoes === 'replaced') {
      cid = s.filler.join('Cid', undefined, 0)!;
      expect(cid.slot).toBe(slot);
    }
    const ev = s.run(WATCH);
    const k = kills(ev);
    return { ...s, ann, bob, tia, cid, slot, ev, k, killer: k[0]?.killer === bob.slot ? 'Bob' : k[0]?.killer === slot ? 'Ann' : 'nobody' };
  }
  const ORDERS = [['Ann', 'Bob', 'Tia'], ['Bob', 'Ann', 'Tia'], ['Tia', 'Bob', 'Ann']] as const;

  for (const order of ORDERS) {
    for (const annDoes of ['stays', 'leaves', 'replaced'] as const) {
      it(`slots ${order.join(', ')}; Ann ${annDoes}: one death, at most one kill, one round passes on, and nothing for whoever has her slot`, () => {
        const r = pair(order, annDoes);
        expect({ alive: r.tia.alive, deaths: r.tia.deaths }).toEqual({ alive: false, deaths: 1 });
        expect(r.k).toHaveLength(1);
        expect(r.match.combatants().reduce((n, c) => n + c.kills, 0)).toBe(r.killer === 'nobody' ? 0 : 1);
        // The round that came second met nobody (she was down): it is no second hit for anyone.
        expect(impacts(r.ev).map((e) => e.hit).sort()).toEqual([r.tia.slot, null].sort());
        if (annDoes !== 'stays') {
          expect(r.killer).not.toBe('Ann');
          expect(impacts(r.ev).filter((e) => e.s === r.slot)).toEqual([]);
          expect({ kills: r.cid?.kills ?? 0, streak: r.cid?.streak ?? 0 }).toEqual({ kills: 0, streak: 0 });
          expect(r.match.awards.stats(r.slot)).toBeNull();
        }
      });
    }
  }

  it('as it stands: the round fired from the lower slot lands first (the tie between two shooters who both stay goes to the lower slot)', () => {
    expect(ORDERS.map((order) => pair(order, 'stays').killer)).toEqual(['Ann', 'Bob', 'Bob']);
  });

  // OPEN (reported, not fixed here): with the departed shooter in the lower slot her round lands first and the death is
  // nobody's; in the higher slot, Bob's lands first and the kill is his. Whether a player still in the match gets a
  // kill they fired for depends on which slot the one who left had.
  it.fails('OPEN: whether the shooter who stayed gets the kill does not depend on the slot of the one who left', () => {
    for (const annDoes of ['leaves', 'replaced'] as const) {
      const got = ORDERS.map((order) => pair(order, annDoes).killer);
      expect(new Set(got).size).toBe(1);
    }
  });

  /** Two people 100 m apart, 1 HP each, each firing at the other's head on the same tick: both rounds land in the same tick. */
  function duel(order: readonly string[]) {
    const spot: Record<string, [number, number]> = { Ann: [0, 0], Tia: [100, 0] };
    const s = scene(DEFAULT_DEATHMATCH_RULES, order.map((name) => ({ name, at: spot[name]!, hp: 1 })));
    const [ann, tia] = [s.who[order.indexOf('Ann')]!, s.who[order.indexOf('Tia')]!];
    s.aim(ann, head(tia.move.pos));
    s.aim(tia, head(ann.move.pos));
    s.run(FIRE - s.match.tick);
    s.run(1, () => true);
    const ev = s.run(WATCH);
    const row = (c: Combatant) => ({ kills: c.kills, deaths: c.deaths, alive: c.alive, streak: c.streak ?? 0 });
    const award = (c: Combatant) => ({ ...s.match.awards.stats(c.slot), running: s.tallyOf(c.slot)?.streak, revenge: of(ev, 'callout').filter((x) => x.a === 'revenge' && x.s === c.slot).length });
    return { ann: row(ann), tia: row(tia), annAward: award(ann), tiaAward: award(tia) };
  }

  it('two shooters who down each other in the same tick: both get the kill and the death, in either slot order', () => {
    for (const order of [['Ann', 'Tia'], ['Tia', 'Ann']]) {
      const r = duel(order);
      expect(r.ann).toEqual({ kills: 1, deaths: 1, alive: false, streak: 0 });
      expect(r.tia).toEqual(r.ann);
    }
  });

  // OPEN (reported, not fixed here; older than BT04): the awards treat the two differently by slot. The one in the
  // higher slot, already down when their round lands, is given a Revenge (callout and tally) on the one who downed
  // them a moment before in the same tick, and keeps a running streak of 1 while dead; the lower slot gets neither.
  it.fails('OPEN: the awards of two shooters who down each other in the same tick are the same in either slot order', () => {
    for (const order of [['Ann', 'Tia'], ['Tia', 'Ann']]) {
      const r = duel(order);
      expect(r.annAward).toEqual(r.tiaAward);
    }
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, getWeapon, initPhysics, lookAngles, type GameEvent } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { FIRE, WATCH, ffa, give, impacts, inner, kills, scene } from './roundsInFlightScene.ts';

/**
 * GPT audit A3 / BT04, 18-19 Dec 2026 (docs/audits/gpt/FINDINGS.md on wip/gpt-engine-audit): a round in flight
 * belongs to whoever fired it, on the side they fired it for, whatever happens to their place before it lands.
 *
 * The 100 m pistol fixture (ballistics.test.ts, "a round aimed at a still target far off"): seed 1, a still target
 * with 1 HP 100 m off, one round fired on tick 61, in the air for about 18 ticks. Before it lands the shooter's place
 * changes hands (BotFiller.leave and join, as a host does for a guest who leaves, a seat that is replaced or a
 * keyless guest who drops).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('a round in flight is its shooter\'s, not their slot\'s (A3 / BT04)', () => {
  it('control: the shooter stays, and the kill, streak, hit and feed line are theirs', () => {
    const { ann, tom, run, tallyOf } = ffa();
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
    expect(impacts(ev)).toEqual([expect.objectContaining({ s: ann.slot, hit: tom.slot })]);
    expect({ kills: ann.kills, streak: ann.streak, deaths: tom.deaths }).toEqual({ kills: 1, streak: 1, deaths: 1 });
    expect(tallyOf(ann.slot)).toMatchObject({ shots: 1, hits: 1, streak: 1, best: 1 });
  });

  for (const after of [0, 8, 16]) {
    it(`someone new in the shooter's slot ${after} ticks after the shot gets no kill, streak or hit for it`, () => {
      const { match, filler, ann, tom, run, tallyOf } = ffa();
      run(after);
      const slot = ann.slot;
      filler.leave(slot, 1);
      const cid = filler.join('Cid', undefined, 2)!;
      expect(cid.slot).toBe(slot);
      expect(cid).not.toBe(ann);
      const ev = run(WATCH - after);
      // The round still lands (free-for-all: it was fired at an enemy), and the death counts once, to nobody.
      expect(tom.alive).toBe(false);
      expect(tom.deaths).toBe(1);
      expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
      expect({ kills: cid.kills, streak: cid.streak ?? 0, assists: cid.assists }).toEqual({ kills: 0, streak: 0, assists: 0 });
      // No hit on zero shots (Most Accurate, and a person's career: both count impacts by their slot).
      expect(impacts(ev).filter((e) => e.s === slot)).toEqual([]);
      const t = tallyOf(slot);
      expect({ shots: t?.shots ?? 0, hits: t?.hits ?? 0, best: t?.best ?? 0 }).toEqual({ shots: 0, hits: 0, best: 0 });
      // The scoreboard as the clients get it.
      expect(match.roster().find((r) => r.slot === slot)).toMatchObject({ name: 'Cid' });
      expect(match.combatants().reduce((n, c) => n + c.kills, 0)).toBe(0);
    });
  }

  it('the slot left empty: the round lands, with no killer', () => {
    const { match, filler, ann, tom, run } = ffa();
    filler.leave(ann.slot, 0);
    expect(match.slots[ann.slot]).toBeNull();
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
  });

  it('control: someone new after it landed starts at zero, and the shooter\'s kill stays counted once', () => {
    const { filler, ann, tom, run } = ffa();
    const ev = run(WATCH);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot })]);
    filler.leave(ann.slot, 1);
    const cid = filler.join('Cid', undefined, 2)!;
    expect(kills(run(10))).toEqual([]);
    expect({ kills: cid.kills, deaths: tom.deaths }).toEqual({ kills: 0, deaths: 1 });
  });

  it('control: a shooter whose place is held and taken back (the same body) keeps the kill', () => {
    const { filler, ann, tom, run, tallyOf } = ffa();
    expect(filler.hold(ann.slot, 'dropped', 'key-ann', 2)).toBe(true);
    run(4);
    expect(filler.reclaim('key-ann', 'Ann')).toBe(ann);
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tom.slot })]);
    expect(ann.kills).toBe(1);
    expect(tallyOf(ann.slot)).toMatchObject({ hits: 1, best: 1 });
  });

  it('control: a shooter who died before it landed still gets the kill', () => {
    const { match, ann, tom, run } = ffa();
    inner(match).kill(ann, null, 'core.fall');
    expect(ann.alive).toBe(false);
    const ev = run(WATCH);
    expect(tom.alive).toBe(false);
    expect(kills(ev).filter((k) => k.victim === tom.slot)).toEqual([expect.objectContaining({ killer: ann.slot })]);
    expect(ann.kills).toBe(1);
  });

  it('control: a bot\'s round in flight is the bot\'s kill', () => {
    const s = scene(DEFAULT_DEATHMATCH_RULES, [{ name: 'Tom', at: [40, 0], hp: 1 }]);
    const tom = s.who[0]!;
    s.filler.rebalance(2);
    const bot = s.match.combatants().find((c) => c.kind === 'bot')!;
    s.run(FIRE - s.match.tick);
    // Standing still at the origin, its pistol settled, aimed at the chest from its own eye height.
    bot.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    bot.moveSpeed = 0;
    give(bot, 'core.pistol');
    const m = s.match as unknown as { fireNow(c: Combatant, def: ReturnType<typeof getWeapon>, viewTick: number): void; eyeOf(c: Combatant): { x: number; y: number; z: number } };
    Object.assign(bot, lookAngles(m.eyeOf(bot), { x: 40, y: tom.move.pos.y + 1.1, z: 0 }));
    tom.health = 1;
    m.fireNow(bot, { ...getWeapon('core.pistol'), alt: undefined }, 0);
    const ev: GameEvent[] = [];
    for (let i = 0; i < WATCH && tom.alive; i++) ev.push(...s.run(1));
    // (In flight: it landed by an impact, not at once.)
    expect(impacts(ev).some((e) => e.s === bot.slot && e.hit === tom.slot)).toBe(true);
    expect(tom.alive).toBe(false);
    expect(kills(ev)).toEqual([expect.objectContaining({ killer: bot.slot, victim: tom.slot })]);
    expect(bot.kills).toBe(1);
  });
});

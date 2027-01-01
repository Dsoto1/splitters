import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_THROW, CORE_BOT_PROFILES, THROWABLE_DEFS, getItem, initPhysics, type GameEvent } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { E, T, bt04p, ffaRules, inner, squads, tdm } from './bt04pScene.ts';

/**
 * INVERTER-2 (owner, 27 December 2026): one Gravity Inverter carried and one set per player, two set per team, four in
 * the match, bots alike. At a limit the throw is refused: it stays in the hand, and a person reads why.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type S = ReturnType<typeof bt04p>;
const load = (c: Combatant) => {
  c.throwable = { kind: 'inverter', count: 1 };
  c.throwCooldown = 0;
};
/** `c`, an Inverter in hand, throws: whether it left the hand, and what they were told. */
const throws = (s: S, c: Combatant) => {
  load(c);
  const ev = s.run(1, (who) => (who === c ? BUTTON_THROW : 0));
  return { left: c.throwable === null, told: ev.flatMap((e: GameEvent) => (e.e === 'msg' && e.s === c.slot ? [e.text] : [])) };
};
const set = (s: S) => s.m.projectiles.filter((p) => p.spec.float).length;

describe('how many Gravity Inverters', () => {
  it('one carried, from a pickup too', () => {
    expect(THROWABLE_DEFS.inverter.max).toBe(1);
    expect(getItem('core.inverter_mines')!.effect).toMatchObject({ kind: 'throwable', count: 1 });
  });

  it('one set per player, in the air or lying: the second stays in the hand and says why; shot, there is room again', () => {
    const s = squads();
    expect(throws(s, s.ann)).toEqual({ left: true, told: [] });
    const again = throws(s, s.ann);
    expect(again.left).toBe(false);
    expect(again.told).toEqual([expect.stringMatching(/^Your Gravity Inverter is still set/)]);
    expect(set(s)).toBe(1);
    s.run(120);
    expect(throws(s, s.ann).left).toBe(false);
    s.m.projectiles.length = 0;
    expect(throws(s, s.ann).left).toBe(true);
  });

  it('dead and back, theirs still counts; a newcomer in the slot of who left has none of their own', () => {
    const s = squads();
    s.plant(s.ann, [60, 0], 'inverter');
    s.diesAndRespawns(s.ann, [0, 0]);
    expect(throws(s, s.ann).left).toBe(false);
    const slot = s.leaves(s.ann);
    const zed = s.joins('Zed', E.id, slot);
    expect(throws(s, zed).left).toBe(true);
  });

  it('two set per team, whoever laid them', () => {
    const s = bt04p(tdm(undefined, { teamSizes: [3, 3] }), [
      { name: 'Ann', team: E.id, at: [0, 0] }, { name: 'Eve', team: E.id, at: [0, 20] }, { name: 'Una', team: E.id, at: [0, -20] }, { name: 'Tia', team: T.id, at: [150, 0] },
    ]);
    const [ann, eve, una, tia] = s.who as [Combatant, Combatant, Combatant, Combatant];
    s.plant(ann, [60, 0], 'inverter');
    s.plant(eve, [70, 0], 'inverter');
    const third = throws(s, una);
    expect(third.left).toBe(false);
    expect(third.told).toEqual([expect.stringMatching(/^Your team has 2 Gravity Inverters set/)]);
    expect(throws(s, tia).left).toBe(true);
  });

  it('four set in the match, everyone for themselves', () => {
    const s = bt04p(ffaRules, ['A', 'B', 'C', 'D', 'F'].map((name, i) => ({ name, at: [i * 30, 0] as [number, number] })));
    for (let i = 0; i < 4; i++) expect(throws(s, s.who[i]!).left, `number ${i + 1}`).toBe(true);
    const fifth = throws(s, s.who[4]!);
    expect(fifth.left).toBe(false);
    expect(fifth.told).toEqual([expect.stringMatching(/^4 Gravity Inverters are set/)]);
  });

  it('other throwables have no such limit', () => {
    const s = squads();
    s.plant(s.ann, [60, 0], 'mine');
    s.ann.throwable = { kind: 'mine', count: 1 };
    s.run(1, (c) => (c === s.ann ? BUTTON_THROW : 0));
    expect(s.ann.throwable).toBeNull();
  });

  it('a bot carrying one it can\'t set is told it has nothing to throw, and is sent after no second one', () => {
    const s = squads(undefined, { teamSizes: [3, 3] });
    const views = new Map<number, { throwables?: number; throwable?: string | null; pickups?: { item: { id: string } }[] }>();
    const bot = s.match.addBot('Bo', { ...CORE_BOT_PROFILES[3]!, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: E.id })!;
    const brain = bot.bot as unknown as { act(v: unknown, ...r: unknown[]): unknown };
    const act = brain.act;
    brain.act = function (v: unknown, ...r: unknown[]) {
      views.set(bot.slot, v as never);
      return act.call(this, v, ...r);
    };
    load(bot);
    s.run(4);
    expect(views.get(bot.slot)).toMatchObject({ throwable: 'inverter', throwables: 1 });
    s.plant(bot, [60, 0], 'inverter');
    load(bot);
    s.run(20);
    expect(views.get(bot.slot)).toMatchObject({ throwable: 'inverter', throwables: 0 });
    const inv = getItem('core.inverter_mines')!, frags = getItem('core.grenades')!;
    const offered = (inner(s.match) as unknown as { withoutFull(p: unknown[], c: Combatant): { item: { id: string } }[] }).withoutFull([{ item: inv }, { item: frags }], bot);
    expect(offered.map((p) => p.item.id)).toEqual(['core.grenades']);
  });
});

// Pressing a fight (docs/BOTS.md, "One table"): the mark a bot carries while it closes in (its option is OPT_PRESS: out
// of its cover, no new one sought) ends the moment any other rule settles what it does, and with its life. A bot that
// pressed and is then hurt retreats as any other bot does (to cover, when there is some), and one that fell pressing
// starts its next life with nothing to press. (Seen in a match before the rule: a bot hurt in one burst while pressing
// retreated still marked, so it looked for no cover.)
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, PLAYER, type Vec3 } from '../src/index.ts';
import { OPT_FIGHT, OPT_PRESS } from '../src/bots/choices.ts';
import { BotBrain } from '../src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
// Careful of its own skin: it calls itself hurt below 54 % health, which is above the half health a press needs, so
// one burst can take it from pressing straight to hurt. Not a berserker or a coward.
const keen = { ...CORE_BOT_PROFILES[0]!, selfPreservation: 90, tacticalAwareness: 50, aggression: 70, teamLoyalty: 50, tags: [] };
const rifle = { def: { magazine: 30, kind: 'gun', botRange: [5, 60], view: {} }, mag: 30, reserve: 90 };
/** An enemy 20 m off, nearly down and busy healing: two reasons to press. */
const enemy = { slot: 50, pos: at(20, 0), alive: true, health: 20, armor: 0, holding: 'heal' } as Any;

const brain = (): Any => new BotBrain(1, keen, BOT_DIFFICULTIES.normal, 42);

/** The bot at the origin on its feet, alone, the enemy in sight for half a second, at `health` (a share of full). */
function view(b: Any, tick: number, health: number): Any {
  b.visibleSince.clear();
  b.visibleSince.set(enemy.slot, tick - 30);
  return { tick, self: { slot: 1, pos: at(0, 0), alive: true, health: PLAYER.maxHealth * health, grounded: true }, allies: [], others: [], inventory: [rifle], held: 0 };
}

/** One decision in the fight, as decideNow makes it: the fight read, then the table (pick). */
function decide(b: Any, v: Any): void {
  b.pick(v, enemy, null, b.hurt(v), false, b.readFight(v, enemy, false), true);
}

describe('pressing a fight', () => {
  it('a bot with reasons presses, and keeps to it while they last', () => {
    const b = brain();
    decide(b, view(b, 100, 1));
    expect(b.option).toBe(OPT_PRESS);
    expect(b.state).toBe('engage');
    decide(b, view(b, 106, 0.8));
    expect(b.option).toBe(OPT_PRESS);
    expect(b.presses).toBe(1);
  });

  it('ends when another rule takes over: hurt in one burst, it retreats and is no longer marked as pressing', () => {
    const b = brain();
    decide(b, view(b, 100, 1));
    expect(b.option).toBe(OPT_PRESS);
    // 52 % health: still above the half a press needs, below what this bot calls hurt.
    const v = view(b, 106, 0.52);
    expect(b.hurt(v)).toBe(true);
    decide(b, v);
    expect(b.state).toBe('retreat');
    expect(b.option).toBe(OPT_FIGHT);
    // Back on its feet with the same reasons, it presses again: a new press, counted as one.
    decide(b, view(b, 112, 1));
    expect(b.option).toBe(OPT_PRESS);
    expect(b.presses).toBe(2);
  });

  it('ends with its life: fallen while pressing, it starts the next with nothing to press', () => {
    const b = brain();
    decide(b, view(b, 100, 1));
    expect(b.option).toBe(OPT_PRESS);
    b.think({ tick: 101, self: { slot: 1, pos: at(0, 0), alive: false, health: 0 } });
    expect(b.state).toBe('dead');
    expect(b.option).toBe(OPT_FIGHT);
  });
});

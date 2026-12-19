import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, MATCH_PLAY, MatchAwards, awardText, initPhysics, type GameEvent } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

const A = MATCH_PLAY.awards;
const all = () => true;
const rounds = (w: string) => w !== 'core.launcher';
/** Slots 0-9; 0-4 one team and 5-9 another when `teams`. */
const enemies = (teams: boolean) => (a: number, b: number) => a !== b && (!teams || a < 5 !== b < 5);
const shot = (s: number, hits: (number | null)[], w = 'core.rifle', fl?: number[]): GameEvent => ({ e: 'shot', s, w, from: [0, 0, 0], to: hits.map(() => [0, 0, 1] as [number, number, number]), hit: hits, ...(fl ? { fl } : {}) });

describe('end-of-match awards (sim/awards.ts)', () => {
  it('Most Accurate: hits on enemies over rounds fired, pellets each, in-flight rounds counted at their impact; launchers and teammates left out', () => {
    const aw = new MatchAwards();
    // Slot 1: 30 rounds, 15 on an enemy. Slot 2: 30 rounds, 24 on an enemy but 10 of those on a teammate.
    const ev: GameEvent[] = [];
    for (let i = 0; i < 30; i++) ev.push(shot(1, [i < 15 ? 6 : null]));
    for (let i = 0; i < 30; i++) ev.push(shot(2, [i < 14 ? 7 : i < 24 ? 3 : null]));
    // Slot 3: a shotgun's 10 pellets, 8 on target, one still flying (its impact hits later); and rockets, not counted.
    for (let i = 0; i < 3; i++) ev.push(shot(3, [8, 8, 8, 8, 8, 8, 8, 8, null, null], 'core.shotgun', [0]));
    ev.push({ e: 'impact', s: 3, w: 'core.shotgun', from: [0, 0, 0], to: [0, 0, 1], hit: 8 });
    for (let i = 0; i < 50; i++) ev.push(shot(3, [null], 'core.launcher'));
    aw.events(ev, all, enemies(true), rounds);
    expect(aw.stats(1)).toMatchObject({ shots: 30, hits: 15 });
    expect(aw.stats(2)).toMatchObject({ shots: 30, hits: 14 });
    expect(aw.stats(3)).toMatchObject({ shots: 30, hits: 22 });
    const out = aw.awards([1, 2, 3]);
    expect(out).toContainEqual(['accurate', 3, 73, 30]);
    // Under accuracyMinShots: no award at all.
    const few = new MatchAwards();
    few.events([shot(1, [6]), shot(1, [6])], all, enemies(false), rounds);
    expect(few.awards([1]).some((a) => a[0] === 'accurate')).toBe(false);
    expect(A.accuracyMinShots).toBeGreaterThan(2);
  });

  it('Longest Streak, Nemesis and Most Revenge Kills; ties to the lower slot; nobody below the thresholds', () => {
    const aw = new MatchAwards();
    // 4 kills a life for slot 2 (3 of them slot 5), then down; slot 1 three in a life.
    for (const v of [5, 5, 6, 5]) aw.kill(2, v);
    aw.kill(5, 2);
    for (const v of [6, 7, 8]) aw.kill(1, v);
    // Slot 5 got 2 back on slot 2? No: slot 2's revenge on 5.
    const calls = aw.kill(2, 5);
    expect(calls).toContainEqual({ a: 'revenge', s: 2, t: 5 });
    const out = aw.awards([1, 2, 5, 6, 7, 8]);
    expect(out).toContainEqual(['streak', 2, 4]);
    expect(out).toContainEqual(['nemesis', 2, 4, 5]);
    expect(out).toContainEqual(['revenge', 2, 1]);
    // A tie for the longest streak goes to the lower slot.
    const tie = new MatchAwards();
    for (const v of [5, 6, 7]) tie.kill(3, v);
    for (const v of [5, 6, 7]) tie.kill(1, v);
    expect(tie.awards([1, 3, 5, 6, 7])).toContainEqual(['streak', 1, 3]);
    // Two kills in a life, two of one player: no streak or nemesis award.
    const short = new MatchAwards();
    short.kill(1, 5);
    short.kill(1, 5);
    expect(short.awards([1, 5])).toEqual([]);
    // A player who left isn't given one.
    expect(tie.awards([3, 5, 6, 7]).find((a) => a[0] === 'streak')?.[1]).toBe(3);
  });

  it('callouts: revenge once for each time they downed you; nemesis at the run, which a kill back ends', () => {
    const aw = new MatchAwards();
    expect(aw.kill(1, 2)).toEqual([]);
    expect(aw.kill(2, 1)).toEqual([{ a: 'revenge', s: 2, t: 1 }]);
    // Only once.
    expect(aw.kill(2, 1)).toEqual([]);
    // 2 has now downed 1 twice in a row; the third makes 2 the nemesis.
    expect(aw.kill(2, 1)).toEqual([{ a: 'nemesis', s: 2, t: 1, n: MATCH_PLAY.callouts.nemesis }]);
    expect(aw.kill(2, 1)).toEqual([]);
    // 1 gets one back (revenge), ending the run: two more from 2 make no callout.
    expect(aw.kill(1, 2)).toEqual([{ a: 'revenge', s: 1, t: 2 }]);
    aw.kill(2, 1);
    expect(aw.kill(2, 1).some((c) => c.a === 'nemesis')).toBe(false);
    // A death with no killer just ends the streak.
    aw.kill(null, 2);
  });

  it('every award has a title and a line', () => {
    const name = (s: number) => `P${s}`;
    expect(awardText(['accurate', 1, 61, 40], name)).toEqual({ title: 'Most Accurate', line: 'P1: 61% of 40 rounds on target' });
    expect(awardText(['streak', 2, 7], name).title).toBe('Longest Streak');
    expect(awardText(['nemesis', 2, 5, 4], name).line).toBe('P2: downed P4 5 times');
    expect(awardText(['revenge', 3, 2], name).line).toBe('P3: 2 paybacks');
    expect(awardText(['shapeshifter', 1, 4], name).title).toBe('Shapeshifter');
  });
});

/**
 * GPT audit BT04 (docs/audits/gpt/BOT-TRANSITIONS.md): the awards and callouts follow the person, not the slot. A bot
 * downs Ann five times in one life; Cid joins in the bot's place (BotFiller.join: the bot gives way, Cid gets its slot).
 * Cid starts with a fresh tally: no Longest Streak or Nemesis for the bot's kills, and Ann downing Cid is no revenge.
 * A person taking back their own held body keeps theirs.
 */
describe('awards follow the person, not the slot (BT04)', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

  const yard = () => {
    const tiles = [];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
  };
  type Inner = { kill(v: Combatant, k: Combatant | null, w: string): Combatant };
  /** A kill as the match scores one (its own kill path), with the events it makes. */
  const kill = (m: Match, victim: Combatant, killer: Combatant): GameEvent[] => {
    (m as unknown as Inner).kill(victim, killer, 'core.rifle');
    victim.respawnTick = m.tick;
    const out: GameEvent[] = [];
    for (let i = 0; i < 2; i++) out.push(...m.step());
    return out;
  };
  const awardsAtEnd = (m: Match) => {
    m.endMatch();
    // (No awards event when nobody earned one.)
    const ev = m.step().find((e) => e.e === 'awards');
    return ev && ev.e === 'awards' ? ev.aw : [];
  };

  it("a newcomer in a bot's place has none of the bot's streak, nemesis or revenge", () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0 }, 5);
    const filler = new BotFiller(m);
    const ann = filler.join('Ann', undefined, 2)!;
    const bot = m.combatants().find((c) => c.kind === 'bot')!;
    m.step();
    for (let i = 0; i < 5; i++) kill(m, ann, bot);
    expect(m.awards.stats(bot.slot)?.best).toBe(5);
    const cid = filler.join('Cid', undefined, 2)!;
    expect(cid.slot).toBe(bot.slot);
    expect(cid.kills).toBe(0);
    expect(m.awards.stats(cid.slot)).toBeNull();
    // Ann downs Cid: Cid never downed her, so no revenge.
    const calls = kill(m, cid, ann).filter((e) => e.e === 'callout');
    expect(calls).toEqual([]);
    const aw = awardsAtEnd(m);
    expect(aw.filter((a) => a[1] === cid.slot)).toEqual([]);
    expect(aw.some((a) => a[0] === 'nemesis' && a[3] === cid.slot)).toBe(false);
  });

  it('a person taking back their own held body keeps their streak, nemesis and revenge', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0 }, 5);
    const filler = new BotFiller(m);
    const ann = filler.join('Ann', undefined, 2)!;
    const bot = m.combatants().find((c) => c.kind === 'bot')!;
    m.step();
    kill(m, ann, bot);
    for (let i = 0; i < 4; i++) kill(m, bot, ann);
    expect(filler.hold(ann.slot, 'dropped', 'pk:ann', 2)).toBe(true);
    m.step();
    const back = filler.reclaim('pk:ann', 'Ann')!;
    expect(back.slot).toBe(ann.slot);
    expect(m.awards.stats(ann.slot)).toMatchObject({ best: 4, revenge: 1 });
    const aw = awardsAtEnd(m);
    expect(aw).toContainEqual(['streak', ann.slot, 4]);
    expect(aw).toContainEqual(['nemesis', ann.slot, 4, bot.slot]);
    expect(aw).toContainEqual(['revenge', ann.slot, 1]);
  });
});

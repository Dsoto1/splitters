import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, DEFAULT_RULES, TICK_RATE, handoffKey, initPhysics, parseCheckpoint, type GameEvent, type MapDocument, type MatchCheckpoint } from '@tiletrigger/shared';
import { BotFiller, Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost, type MatchHostSink } from '../src/game/matchHost.ts';

/**
 * Host continuity (GPT audit, docs/audits/gpt/HOST-CONTINUITY.md HC01, HC02, HC04): a match handed on to a successor
 * carries on as it would have with the old host. The old host's real checkpoint (MatchHost.checkpoint), through JSON
 * and the successor's parser (parseCheckpoint), restored on a fresh Match the way the host restores one (MatchHost.start),
 * then both matches play on through the same real events and must agree on the score and the winner.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const SEED = 5;

const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const roundEnd = (evs: GameEvent[]) => evs.filter((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void };
const kill = (m: Match, victim: Combatant, killer: Combatant | null) => (m as unknown as Inner).kill(victim, killer, 'core.rifle');
const scores = (m: Match) => {
  const s = m.teamScores();
  return m.teams!.map((t) => s.get(t.id) ?? 0);
};

const sink: MatchHostSink = { local: () => undefined, send: () => undefined } as unknown as MatchHostSink;

/**
 * The old host as it stands: a MatchHost around `m` (the first person its own player), the other people as friends
 * with browser keys (pk:<name>). Returns the checkpoint it would send `successor`, as the successor parses it.
 */
function checkpointOf(map: MapDocument, m: Match, filler: BotFiller, fill: number, successor: number): MatchCheckpoint {
  const people = m.combatants().filter((c) => c.kind === 'human');
  const host = new MatchHost(map, { name: people[0]!.name, botFill: fill, difficulty: 'normal', selfKey: `pk:${people[0]!.name}` } as ConstructorParameters<typeof MatchHost>[1], sink);
  const remotes = new Map(people.slice(1).map((c, i) => [i + 1, { id: i + 1, slot: c.slot, early: null, pk: c.name }]));
  Object.assign(host as unknown as Record<string, unknown>, { match: m, control: { fill }, bots: filler, me: people[0], remotes });
  const cp = host.checkpoint(successor);
  expect(cp).not.toBeNull();
  const parsed = parseCheckpoint(JSON.stringify(cp));
  expect(parsed).not.toBeNull();
  return parsed!;
}

/**
 * The successor's match from a checkpoint, `age` seconds old: the clock moved on as the page does (main.ts takeOver),
 * restored as MatchHost.start restores, and everyone else back in their place by their key (their reconnection).
 */
function successorOf(map: MapDocument, cp: MatchCheckpoint, age = 0): { m: Match; bySlot: (slotWas: number, was: Match) => Combatant } {
  const restore: MatchCheckpoint = { ...cp, timeLeft: cp.timeLeft > 0 ? Math.max(1, Math.round(cp.timeLeft - age)) : 0 };
  const m = new Match(map, restore.rules, SEED, { startGate: true });
  const bots = new BotFiller(m, BOT_DIFFICULTIES[restore.skill]);
  const placed = new Map<number, Combatant>();
  const me = restore.players.find((p) => p.succ === 1)!;
  bots.restore(restore, restore.fill, { name: me.name, look: me.look }, placed);
  m.resume(restore.phase, restore.timeLeft, restore.teams, restore.carry, restore.tl === 1);
  for (const p of restore.players) if (p.key && !p.succ) expect(bots.reclaim(p.key, p.name)).not.toBeNull();
  // The same person in both matches, by name.
  const bySlot = (slotWas: number, was: Match) => m.combatants().find((c) => c.name === was.slots[slotWas]!.name)!;
  return { m, bySlot };
}

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
};

describe('HC02: Team Deathmatch points survive a handoff after a team switch', () => {
  /** Embers, Tide, Embers with 1, 6 and 6 points; the third moves to Tide (an accepted switch, a respawn) before the lock. */
  function switched() {
    const map = yard();
    const m = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, SEED);
    const [E, T] = m.teams!.map((t) => t.id) as [string, string];
    const a = m.addHuman('Ann', undefined, E)!;
    const b = m.addHuman('Ben', undefined, T)!;
    const c = m.addHuman('Cid', undefined, E)!;
    const filler = new BotFiller(m);
    run(m, 1);
    for (let i = 0; i < 1; i++) kill(m, b, a);
    for (let i = 0; i < 6; i++) kill(m, c, b);
    for (let i = 0; i < 6; i++) kill(m, b, c);
    expect(scores(m)).toEqual([7, 6]);
    expect(m.switchTeam(c.slot, 1)).toBe(true);
    c.alive = false;
    c.respawnTick = m.tick;
    run(m, 2);
    expect(c.faction).toBe(T);
    expect(scores(m)).toEqual([7, 6]);
    return { map, m, a, b, c, filler, E, T };
  }

  it('the successor has 7-6 too, and both end on the same totals and winner after the same kills', () => {
    const { map, m, a, b, c, filler } = switched();
    const cp = checkpointOf(map, m, filler, 3, b.slot);
    expect(cp.phase).toBe('playing');
    const next = successorOf(map, cp);
    expect(scores(next.m)).toEqual([7, 6]);
    expect([...next.m.combatants()].map((x) => [x.name, x.faction, x.kills])).toEqual([...m.combatants()].map((x) => [x.name, x.faction, x.kills]));
    // The same real kills on both: Cid (now Tide) downs Ann twice, Ann downs Ben once.
    for (const [mm, who] of [[m, (s: number) => m.slots[s]!], [next.m, (s: number) => next.bySlot(s, m)]] as const) {
      kill(mm, who(a.slot), who(c.slot));
      kill(mm, who(a.slot), who(c.slot));
      kill(mm, who(b.slot), who(a.slot));
    }
    expect(scores(next.m)).toEqual(scores(m));
    expect(scores(m)).toEqual([8, 8]);
    kill(m, m.slots[a.slot]!, m.slots[c.slot]!);
    kill(next.m, next.bySlot(a.slot, m), next.bySlot(c.slot, m));
    m.endMatch();
    next.m.endMatch();
    const [w1] = roundEnd(run(m, 1));
    const [w2] = roundEnd(run(next.m, 1));
    expect(w1?.team).toBe(m.teams![1]!.id);
    expect(w2?.team).toBe(w1?.team);
    expect(scores(next.m)).toEqual(scores(m));
  });
});

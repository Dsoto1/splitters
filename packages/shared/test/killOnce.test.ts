import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, type GameEvent, type MatchRules } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

// Match integrity: a death counts once. A kill that reaches a body already down (a squadmate's hit took a low-health
// foe, then the player's kill struck it again; seen in e2e fireteams as 10 + 10 = 20 points) credits nobody again.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const T = TICK_RATE;
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 10; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [70, 0, 4], [10, 0, 10], [60, 0, 10], [4, 0, 16], [66, 0, 16]]);
};
type Kill = (v: Combatant, k: Combatant | null, w: string) => void;
type Damage = (v: Combatant, amount: number, a: Combatant | null, w: string) => void;

/** A match of bots that hold still, playing, with its private kill, damage, fall kill and every event it raises. */
function playing(rules: MatchRules, bots: number) {
  const match = new Match(yard(), rules, 7);
  for (let i = 0; i < bots; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!);
  for (const c of match.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0 });
  for (let i = 0; i < T * 10 && match.phase !== 'playing'; i++) match.step();
  match.step();
  const pending = (match as unknown as { pendingEvents: GameEvent[] }).pendingEvents;
  pending.length = 0;
  const priv = match as unknown as { kill: Kill; damage: Damage; fallKill: (c: Combatant) => void };
  return {
    match,
    pending,
    kill: priv.kill.bind(match),
    damage: priv.damage.bind(match),
    fallKill: priv.fallKill.bind(match),
    kills: () => pending.filter((e) => e.e === 'kill').length,
    callouts: () => pending.filter((e) => e.e === 'callout').length,
  };
}

describe('a death counts once (match integrity)', () => {
  it('Fireteams: a second kill on a body a squadmate already downed adds no kill, death, score, squad points, feed line or callout', () => {
    const { match, kill, damage, kills, callouts } = playing({ ...DEFAULT_RULES['core.tdm'], teamSizes: [4, 4], fireteams: 4, scoreLimit: 0, timeLimitSeconds: 0 }, 8);
    const ft = match.fireteams!;
    ft.scores.reset();
    const me = match.combatants()[0]!;
    const mate = match.combatants().find((c) => c !== me && c.faction === me.faction)!;
    const foe = match.combatants().find((c) => c.faction !== me.faction)!;
    // The squadmate's hit takes the foe's last health: the foe is down, credited to the squadmate.
    foe.health = 5;
    damage(foe, 50, mate, 'core.rifle');
    expect(foe.alive).toBe(false);
    expect(mate.kills).toBe(1);
    expect(foe.deaths).toBe(1);
    const team = new Map(match.teamScores());
    const squad = [ft.scores.player(me.slot), ft.scores.player(mate.slot)].map((p) => ({ ...p }));
    const feed = kills();
    const calls = callouts();
    const streak = me.streak ?? 0;
    // The player's kill strikes the body a second time.
    kill(foe, me, 'core.rifle');
    expect(me.kills).toBe(0);
    expect(mate.kills).toBe(1);
    expect(foe.deaths).toBe(1);
    expect(me.streak ?? 0).toBe(streak);
    expect(new Map(match.teamScores())).toEqual(team);
    expect([ft.scores.player(me.slot), ft.scores.player(mate.slot)]).toEqual(squad);
    expect(kills()).toBe(feed);
    expect(callouts()).toBe(calls);
    expect(match.scores().find((e) => e.s === me.slot)?.k ?? 0).toBe(0);
  });

  it('a fall below the map of a body already down is no second death; after the respawn a kill counts again', () => {
    const { match, kill, fallKill, kills } = playing({ ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0 }, 2);
    const [a, b] = match.combatants() as [Combatant, Combatant];
    kill(b, a, 'core.rifle');
    expect([a.kills, b.deaths, b.selfKills, kills()]).toEqual([1, 1, 0, 1]);
    fallKill(b);
    kill(b, null, 'core.respawn');
    expect([a.kills, b.deaths, b.selfKills, kills()]).toEqual([1, 1, 0, 1]);
    // Back in play: the next kill is a new death and counts.
    (match as unknown as { spawn: (c: Combatant) => void }).spawn(b);
    expect(b.alive).toBe(true);
    kill(b, a, 'core.rifle');
    expect([a.kills, b.deaths, kills()]).toEqual([2, 2, 2]);
  });
});

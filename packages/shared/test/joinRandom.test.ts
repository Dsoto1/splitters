import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, breakthroughToSend, handoffKey, initPhysics, parseCheckpoint, type Faction, type MapDocument } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type BreakthroughMode, type Combatant, type Spectator } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/*
 * docs/GAME_MODES.md, "Joining while it plays", played at random in the modes where a life is short. People die, watch,
 * join again, lose their link, come back to the place held for them or after it ran out, join for the first time, change
 * team and take over as host; one of these a tick, and in every other game now and then several in one tick.
 *
 * What must hold after every tick: coming and going gives a side no life and costs it none, as long as it has as many
 * players as before and a place for each of its people; the match stays at its size, nobody is there twice, whoever is
 * back is on their side; Breakthrough's list of the fallen is exact, its reinforcements never grow and nobody is paid for
 * with ones it hasn't got; and the next round or wave has everybody in it. A third of the games have no bots: in Zombies
 * every life is somebody's own there, however they come and go. (With nobody on one side a round is a warm-up: another
 * rule, left alone here.)
 *
 * A longer trial by hand, or one game again by its number:
 *   JOIN_GAMES=400 JOIN_FROM=1000 node_modules/.bin/vitest run packages/shared/test/joinRandom.test.ts
 */
const GAMES = Number(process.env.JOIN_GAMES ?? 20);
const FROM = Number(process.env.JOIN_FROM ?? 1);
const TURNS = 60;

const MODES = ['core.breakthrough', 'core.elim', 'core.bomb', 'core.zombies'] as const;
type Mode = (typeof MODES)[number];
const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function mapFor(mode: Mode): MapDocument {
  const push = mode === 'core.breakthrough';
  const map = push
    ? makeMap(Array.from({ length: 5 }, (_, y) => ({ id: `yard_${y}`, tile: 'core.yard', x: 0, y, z: 0, rotation: 0 as const })), [])
    : makeMap([0, 1, 2].map((x) => ({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 as const })), [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]]);
  map.metadata.supportedModes = [mode];
  const add = (e: object) => map.entities.push(e as MapDocument['entities'][number]);
  if (push) {
    add({ id: 'sector_1', kind: 'sector', position: [0, 0, 0], yaw: 0, order: 1, name: 'One' });
    add({ id: 'zone_1', kind: 'objective', objective: 'zone', sector: 1, label: 'A', position: [0, 0, 16], yaw: 0, radius: 2, seconds: 60 });
    for (const x of [-2, 2]) {
      add({ id: `attack_${x + 2}`, kind: 'spawn', position: [x, 0, 0], yaw: 0, faction: null, sector: 1, side: 'attack' });
      add({ id: `defend_${x + 2}`, kind: 'spawn', position: [x, 0, 32], yaw: Math.PI, faction: null, sector: 1, side: 'defend' });
    }
  } else map.entities.forEach((e, i) => e.kind === 'spawn' && (e.faction = i < 2 ? A.id : B.id));
  if (mode === 'core.bomb') add({ id: 'site_a', kind: 'bombsite', position: [8, 0, 0], label: 'A', radius: 3 });
  return map;
}

/** The same numbers for the same seed. */
function random(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 2 ** 32;
  };
}

interface Person {
  name: string;
  slot: number;
  at: 'in' | 'watching' | 'gone';
  /** Their side as they left play, as long as the match knows it. */
  side?: string | null | undefined;
}

/** One game: the first thing that went against the rules, with what led to it, else null. */
function play(mode: Mode, seed: number): string | null {
  const r = random(seed * 7919 + mode.length);
  const pick = <T,>(l: readonly T[]): T | undefined => l[Math.floor(r() * l.length)];
  const size = 2 + Math.floor(r() * 3);
  const places = size * 2;
  const map = mapFor(mode);
  const rules = { ...DEFAULT_RULES[mode], timeLimitSeconds: 600, teamSizes: [size, size] };
  let m = new Match(map, rules, seed);
  let filler = new BotFiller(m);
  const people: Person[] = [];
  const several = seed % 2 === 0;
  const waves = mode === 'core.zombies';
  const rounds = mode === 'core.elim' || mode === 'core.bomb';
  const alone = seed % 3 === 0;
  /** What the match is filled up to with bots. */
  const FILL = alone ? 1 : places;

  const keyOf = (name: string) => `pk:${name}`;
  const first = (name: string) => {
    const c = filler.join(name, undefined, FILL, undefined, [keyOf(name)]);
    if (c) people.push({ name, slot: c.slot, at: 'in' });
    return c;
  };
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      for (const c of m.combatants()) {
        if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
        if (alone) c.invulnerable = true;
      }
      m.step();
      if (m.tick % 30 === 0) filler.watch(FILL, new Set(), 0);
    }
  };
  const kill = (c: Combatant) => {
    c.invulnerable = false;
    (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');
  };

  const push = () => m.mode as unknown as BreakthroughMode;
  const kept = () => {
    const x = m as unknown as { spectators: Map<number, Spectator>; leavers: Map<string, Spectator> };
    return [...x.spectators.values(), ...x.leavers.values()];
  };
  const team = (side: string | null) => m.combatants().filter((c) => c.faction === side);
  /** The sides whose lives are counted: Breakthrough's defenders always come back. */
  const sides = (): (string | null)[] => (waves ? [m.combatants()[0]!.faction] : mode === 'core.breakthrough' ? [push().attackers] : [A.id, B.id]);
  /** What `side` has: who stands or has a respawn coming, the reinforcements, and the lives that wait for whoever left with one. */
  const lives = (side: string | null) =>
    team(side).filter((c) => m.hasLife(c)).length
    + (mode === 'core.breakthrough' ? Math.max(0, push().pool) : 0)
    + (rounds ? 0 : kept().filter((s) => s.due && (s.team === undefined || s.team === side)).length);
  /** The people of `side`, there or not. */
  const belong = (side: string | null) => people.filter((p) => (p.at === 'in' ? m.slots[p.slot]?.faction : p.side) === side).length;
  /** The round or wave in play: what is counted starts anew with the next. */
  const now = () => (waves ? `${m.zombies!.fought}` : rounds ? `${m.mode!.roundToPlay?.()} ${[...m.teamScores().values()]}` : `${push().round} ${push().sector} ${push().outcome}`);
  const look = () =>
    m.combatants().map((c) => `${c.name} ${c.kind} ${c.faction} ${c.alive ? 'up' : c.respawnTick < Infinity ? 'coming' : 'OUT'}`).join(' · ')
    + (mode === 'core.breakthrough' ? ` · pool ${push().pool}, fallen ${push().fallen}` : '')
    + ` · lives waiting ${kept().filter((s) => s.due).length} · tick ${m.tick}`;

  /** The match goes to another player's page, by the record a host sends (game/matchHost.ts, checkpoint). */
  const handOver = (to: Person) => {
    const keys = new Map(people.filter((p) => p.at !== 'gone').map((p) => [p.slot, handoffKey(keyOf(p.name))]));
    const mm = m.mode as unknown as Partial<BreakthroughMode> | null;
    const bt = mm?.btState?.();
    const zo = m.zombies?.zoState();
    const rn = m.mode?.roundToPlay?.();
    const lf = m.checkpointLeavers((slot) => keys.get(slot) ?? null, to.slot);
    const cp = parseCheckpoint(JSON.stringify({
      v: 1, map: m.map.metadata.id, rules: m.rules, phase: m.phase, timeLeft: m.timeLeftSeconds() || 100, fill: FILL, skill: 'normal',
      ...(m.teams ? { teams: [...m.teamScores()] } : {}),
      players: m.checkpointPlayers((c) => keys.get(c.slot) ?? (c.away?.key ? handoffKey(c.away.key) : null), to.slot),
      ...(bt ? { bt: breakthroughToSend(bt, m.combatants().map((c) => c.slot)) } : {}),
      ...(zo ? { zo } : {}), ...(rn ? { rn } : {}), ...(lf.length ? { lf } : {}),
    }))!;
    for (const p of people) {
      // (Whoever isn't in it is new to the next host if they had neither a score nor a wait: the record doesn't name them.)
      p.side = p.at === 'in' ? m.slots[p.slot]!.faction : cp.lf?.find((l) => l.key === handoffKey(keyOf(p.name)))?.team;
      p.at = 'gone';
    }
    const next = new Match(map, rules, seed + 1);
    filler = new BotFiller(next);
    const me = filler.restore(cp, FILL, { name: to.name })!;
    next.resume(cp.phase, cp.timeLeft, cp.teams);
    m.destroy();
    m = next;
    Object.assign(to, { slot: me.slot, at: 'in' });
    m.step();
  };

  /** One thing that happens: what it was (null: nobody could), and what it does to the count. */
  type Deed = { say: string; kind: 'death' | 'time' | 'first' | 'back' | 'switch' | 'host' | 'leaves' };
  const something = (only: boolean): Deed | null => {
    const x = r();
    /** (With no bots, somebody of each side is there and stands at all times: else the round or the match is lost, or a bot comes.) */
    const last = (c?: Combatant | null) => alone && !!c?.alive && !team(c.faction).some((o) => o !== c && o.alive && !o.away);
    const who = (...at: Person['at'][]) => pick(people.filter((p) => at.includes(p.at)));
    if (x < 0.3) {
      const c = pick(m.combatants().filter((o) => o.alive));
      if (!c || last(c)) return null;
      kill(c);
      return { say: `${c.name} dies`, kind: 'death' };
    }
    if (x < 0.42) {
      const p = who('in');
      const side = p && m.slots[p.slot]?.faction;
      if (!p || last(m.slots[p.slot]) || !filler.spectate(p.slot, FILL)) return null;
      Object.assign(p, { at: 'watching', side });
      return { say: `${p.name} watches`, kind: 'leaves' };
    }
    if (x < 0.56) {
      const p = who('watching');
      const c = p && filler.rejoin(p.slot, FILL);
      if (!c) return null;
      Object.assign(p, { at: 'in', slot: c.slot });
      return { say: `${p.name} joins again`, kind: 'back' };
    }
    if (x < 0.68) {
      const p = who('in', 'watching');
      if (!p || last(m.slots[p.slot])) return null;
      const secs = pick([0.05, 0.05, 20])!;
      if (p.at === 'in') p.side = m.slots[p.slot]?.faction;
      filler.hold(p.slot, 'dropped', keyOf(p.name), FILL, secs);
      p.at = 'gone';
      return { say: `${p.name}'s link is gone, their place held ${secs} s`, kind: 'leaves' };
    }
    if (x < 0.82) {
      const p = who('gone');
      if (!p) return null;
      const keys = [keyOf(p.name), handoffKey(keyOf(p.name))];
      const held = filler.reclaim(keys[0]!, p.name) ?? filler.reclaim(keys[1]!, p.name);
      const c = held ?? filler.join(p.name, undefined, FILL, undefined, keys);
      if (!c) return null;
      Object.assign(p, { at: 'in', slot: c.slot });
      return { say: `${p.name} is back${held ? ' in the place held for them' : ''}`, kind: 'back' };
    }
    if (x < 0.86) {
      if (people.length >= places - 1) return null;
      return first(`N${people.length}`) ? { say: `N${people.length - 1} joins for the first time`, kind: 'first' } : null;
    }
    if (x < 0.9) {
      const p = who('in');
      return p && m.switchTeam(p.slot) ? { say: `${p.name} changes team`, kind: 'switch' } : null;
    }
    if (!only) return null;
    if (x < 0.94) {
      const p = who('in');
      if (p) handOver(p);
      return p ? { say: `${p.name} takes over as host`, kind: 'host' } : null;
    }
    const n = 1 + Math.floor(r() * 260);
    step(n);
    return { say: `${n} ticks pass`, kind: 'time' };
  };

  const trail: string[] = [];
  const wrong = (what: string) => `${mode}, game ${seed}: ${what}\n  ${trail.slice(-9).join('\n  ')}`;

  for (let i = 0; i < (alone ? 3 : 1) + Math.floor(r() * Math.min(3, places - 2)); i++) first(`P${i}`);
  // (A second player at the host's own screen has no key: a bot has their place at the next host.)
  if (r() < 0.5 && !alone) filler.join('Seat', undefined, FILL);
  filler.rebalance(FILL);
  step(TICK_RATE);
  for (const c of m.combatants()) c.invulnerable = waves;
  for (let t = 0; waves && t < 60 * TICK_RATE && m.zombies!.fought === null; t++) step(1);
  if (mode === 'core.breakthrough') push().pool = Math.floor(r() * 5);

  /** The round somebody has won already: it waits for the next. */
  let won = '';
  /** With no bots: the lives in this wave, one each less whoever fell. */
  let own = { at: '', lives: 0 };
  for (let turn = 0; turn < TURNS && m.phase === 'playing'; turn++) {
    const before = new Map(sides().map((s) => [s, lives(s)]));
    step(1);
    if (m.phase !== 'playing') break;
    const at = now();
    if (rounds && sides().some((s) => !lives(s))) won = at;
    if (own.at !== at) own = { at, lives: people.length };
    // (With no bots: a held place that ran out in this step is still there for whoever comes in the same tick.)
    const was = new Map(sides().map((s) => [s, { lives: Math.max(lives(s), alone ? (before.get(s) ?? 0) : 0), many: team(s).length, crowded: belong(s) > (waves ? places : size) }]));
    const everyone = () => waves || m.teams!.every((x) => team(x.id).length > 0);
    const both = everyone();
    const pool = mode === 'core.breakthrough' ? push().pool : 0;
    const n = several && r() < 0.5 ? 2 + Math.floor(r() * 3) : 1;
    const deeds: Deed[] = [];
    for (let i = 0; i < n; i++) {
      const d = something(n === 1);
      if (!d) continue;
      deeds.push(d);
      trail.push(`${i ? '  in the same tick ' : ''}${d.say} -> ${look()}`);
      if (d.kind === 'back') {
        const p = people.find((q) => d.say.startsWith(`${q.name} `))!;
        const side = m.slots[p.slot]!.faction;
        if (p.side !== undefined && side !== p.side) return wrong(`${p.name} left ${p.side} and is back on ${side}`);
      }
      if (m.phase === 'playing' && !alone && m.combatants().length !== FILL) return wrong(`${m.combatants().length} in a match for ${FILL}`);
    }
    if (m.phase !== 'playing') break;
    const did = (kind: Deed['kind']) => deeds.filter((d) => d.kind === kind).length;

    const names = m.combatants().map((c) => c.name);
    if (new Set(names).size !== names.length) return wrong('two of one name');
    if (mode === 'core.breakthrough' && push().outcome === 0) {
      const out = team(push().attackers).filter((c) => !m.hasLife(c)).map((c) => c.slot).sort((a, b) => a - b);
      if (push().pool < 0) return wrong(`${push().pool} reinforcements`);
      if (push().pool > 0 && out.length) return wrong('out, though there are reinforcements');
      if (push().pool <= 0 && String([...push().fallen].sort((a, b) => a - b)) !== String(out)) return wrong(`on the list of the fallen: ${push().fallen}, out: ${out}`);
    }
    // (With a new host a round starts again, everybody in it.)
    if (now() !== at || won === at || (rounds && did('host'))) continue;
    if (!both || !everyone()) continue;
    if (mode === 'core.breakthrough' && push().pool > pool) return wrong(`${push().pool - pool} more reinforcements`);
    // (With no bots whoever comes to Breakthrough's attack is a life more, as long as it has reinforcements.)
    if (alone && pool > 0) continue;
    if (alone && waves) {
      own.lives += did('first') - did('death');
      const up = m.combatants().filter((c) => c.alive).length;
      if (m.zombies!.fought !== null && (up > own.lives || (up < own.lives && people.every((p) => p.at === 'in')))) return wrong(`${up} stand, of ${own.lives} who have a life`);
      continue;
    }
    for (const [side, w] of was) {
      const more = lives(side) - w.lives;
      // (Whoever joins a wave for the first time plays at once.)
      if (more > (waves ? did('first') : 0)) return wrong(`${more} more lives for ${side}`);
      // (More people than places: a bot with the life one of them left makes room for another, back with their own.)
      const still = !alone && !w.crowded && deeds.every((d) => ['back', 'leaves', 'first'].includes(d.kind)) && team(side).length === w.many;
      // (Whoever is back while Breakthrough has reinforcements comes for one of them, as after a death.)
      if (still && more < (pool > 0 ? -did('back') : 0)) return wrong(`${-more} fewer lives for ${side}`);
    }
  }

  // The next round or wave has everybody in it.
  if (m.phase === 'playing' && (rounds || waves)) {
    if (rounds) for (const c of team(B.id)) if (c.alive) kill(c);
    const wave = waves ? m.zombies!.wave : 0;
    const begun = () => (waves ? m.zombies!.wave > wave : m.combatants().every((c) => c.alive));
    for (let t = 0; t < (waves ? 90 : 12) * TICK_RATE && m.phase === 'playing' && !begun(); t++) {
      if (waves) for (const z of m.actors()) if (z.npc && z.alive) kill(z);
      step(1);
    }
    trail.push(`the next ${rounds ? 'round' : 'wave'} -> ${look()}`);
    if (m.phase === 'playing' && (!begun() || m.combatants().some((c) => !c.alive))) return wrong(`not everybody is in the next ${rounds ? 'round' : 'wave'}`);
  }
  m.destroy();
  return null;
}

describe('joining at random', () => {
  it.each(MODES)('%s', (mode) => {
    const wrong: string[] = [];
    for (let seed = FROM; seed < FROM + GAMES; seed++) {
      const w = play(mode, seed);
      if (w) wrong.push(w);
    }
    expect(wrong.length ? `${wrong.length} of ${GAMES} games:\n${wrong.slice(0, 3).join('\n')}` : '').toBe('');
  }, 20_000 + GAMES * 2_000);
});

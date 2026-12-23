import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, HANDOFF_HOLD_SECONDS, TICK_RATE, breakthroughToSend, handoffKey, initPhysics, parseCheckpoint, type Faction, type MapDocument } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type BreakthroughMode, type Combatant, type Spectator } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/*
 * docs/GAME_MODES.md, "Joining while it plays", played at random in the modes where a life is short. People die, watch,
 * join again, lose their link, come back to the place held for them or after it ran out, join for the first time, change
 * team and take over as host; one of these a tick, and in every other game now and then several in one tick.
 *
 * What must hold after every tick: coming and going gives a side no life and costs it none, as long as it has as many
 * players as before and a place for each of its people; the match stays at its size, nobody is there twice, whoever is
 * back is on their side, and in their own place for as long as it is kept, a change of host or not; Breakthrough's list of the fallen is exact, its reinforcements never grow and nobody is paid for
 * with ones it hasn't got; and the next round or wave has everybody in it. A third of the games have no bots: in Zombies
 * every life is somebody's own there, however they come and go. Breakthrough with no bots has a trial of its own, in
 * which its sides may be left with nobody ("Nobody on one side"): every tick against a model of the rule.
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
  /** The tick they were gone from the match altogether, if they watched before (the change of host's, if they were in it until then). */
  goneAt?: number;
  /** Their link is gone: the tick their place is kept until. */
  until?: number | undefined;
}

/** One game: the first thing that went against the rules, with what led to it, else null. `empties`: no bots, and a side may be left with nobody. */
function play(mode: Mode, seed: number, empties = false): string | null {
  const r = random(seed * 7919 + mode.length);
  const pick = <T,>(l: readonly T[]): T | undefined => l[Math.floor(r() * l.length)];
  const size = (empties ? 1 : 2) + Math.floor(r() * 3);
  const places = size * 2;
  const map = mapFor(mode);
  const rules = { ...DEFAULT_RULES[mode], timeLimitSeconds: 600, teamSizes: [size, size], ...(empties ? { timeLimitSeconds: 0, breakthroughSwap: seed % 4 < 2 } : {}) };
  let m = new Match(map, rules, seed);
  let filler = new BotFiller(m);
  const people: Person[] = [];
  const several = seed % 2 === 0;
  const waves = mode === 'core.zombies';
  const rounds = mode === 'core.elim' || mode === 'core.bomb';
  const alone = empties || seed % 3 === 0;
  /** What the match is filled up to with bots. */
  const FILL = empties ? 0 : alone ? 1 : places;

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
      const check = empties && model();
      m.step();
      if (check) amiss ||= check();
      if (empties && m.phase !== 'playing') return void (done = true);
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

  /**
   * Breakthrough's rule for a side with nobody on it, on its own: what the next tick must do to the clock, the
   * reinforcements and the round, from what there is before it.
   */
  const rule = { round: 0, begun: false, empty: 0, full: 0 };
  let amiss = '';
  /** The match of a trial with empty sides is over (the next one would start by itself while time passes). */
  let done = false;
  const model = (): (() => string) | null => {
    const mode = push();
    if (m.phase !== 'playing' || mode.outcome !== 0) return null;
    if (rule.round !== mode.round) Object.assign(rule, { round: mode.round, begun: false, empty: 0, full: 0 });
    const [attack, defence] = [mode.attackers, mode.defenders].map((x) => team(x).length > 0) as [boolean, boolean];
    const both = attack && defence;
    const starts = both && !rule.begun;
    rule.begun ||= both;
    const { pool, clockEnd } = mode;
    // (A respawn paid for, of whoever watches or has been gone for less than a minute.)
    const x = m as unknown as { spectators: Map<number, Spectator>; leavers: Map<string, Spectator> };
    const left = (p: Person) => (p.at === 'watching' ? x.spectators.get(p.slot) : p.at === 'gone' ? x.leavers.get(handoffKey(keyOf(p.name))) : undefined);
    const owed = people.some((p) => left(p)?.due && left(p)!.team === mode.attackers && (p.at === 'watching' || m.tick + 1 - p.goneAt! < 60 * TICK_RATE));
    const nothing = pool === 0 && !owed && !team(mode.attackers).some((c) => m.hasLife(c));
    rule.empty = rule.begun && nothing && defence && !attack ? rule.empty + 1 : 0;
    const lost = rule.begun && nothing && (attack || rule.empty === 10 * TICK_RATE);
    const clock = clockEnd - (m.tick + 1) + (both ? 0 : 1);
    return () => {
      const over = m.phase !== 'playing' || mode.outcome !== 0;
      if (over && !both) seen[attack ? 'joined' : 'lost']++;
      if (!over && rule.begun && !both) seen.waited++;
      if (over !== (lost || (both && clock <= 0))) return `the round is ${over ? '' : 'not '}over: ${pool} reinforcements, ${both ? 'both sides there' : attack ? 'no defender' : 'no attacker'}, for ${rule.empty} ticks`;
      if (over) return '';
      if (mode.clockEnd - m.tick !== clock) return `the clock went from ${clockEnd - m.tick + 1} to ${mode.clockEnd - m.tick}`;
      // (The warm-up fills the pool: whoever came back while it lasted took nothing from the round.)
      if (starts && pool < rule.full) return `the round begins with ${pool} reinforcements of ${rule.full}`;
      if (!rule.begun) rule.full = mode.pool;
      return mode.pool === pool || (!rule.begun && mode.pool > pool) ? '' : `${pool} reinforcements became ${mode.pool}`;
    };
  };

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
    const gone = new Map(people.filter((p) => p.at === 'gone').map((p) => [p, Math.floor((m.tick - p.goneAt!) / TICK_RATE) * TICK_RATE]));
    // What is left of the places kept (whole seconds): whoever was in it has the longer time.
    const kept = new Map(people.map((p) => [p, p.at === 'in' ? HANDOFF_HOLD_SECONDS : p.until && Math.ceil((p.until - m.tick) / TICK_RATE)]));
    for (const p of people) {
      // (Whoever isn't in it is new to the next host if they had neither a score nor a wait: the record doesn't name them.)
      const named = [...(cp.lf ?? []), ...cp.players].find((l) => l.key === handoffKey(keyOf(p.name)));
      p.side = p.at === 'in' ? m.slots[p.slot]!.faction : named?.team;
      p.at = 'gone';
    }
    const next = new Match(map, rules, seed + 1);
    filler = new BotFiller(next);
    const me = filler.restore(cp, FILL, { name: to.name })!;
    next.resume(cp.phase, cp.timeLeft, cp.teams);
    m.destroy();
    m = next;
    for (const p of people) {
      p.goneAt = m.tick - (gone.get(p) ?? 0);
      const left = kept.get(p);
      p.until = left === undefined ? undefined : m.tick + Math.max(1, left * TICK_RATE);
    }
    Object.assign(to, { slot: me.slot, at: 'in', until: undefined });
    if (empties) step(1);
    else m.step();
  };

  /** One thing that happens: what it was (null: nobody could), and what it does to the count. */
  type Deed = { say: string; kind: 'death' | 'time' | 'first' | 'back' | 'switch' | 'host' | 'leaves' };
  const something = (only: boolean): Deed | null => {
    // (Time passes more often where sides are left empty: that is when their rule works.)
    const x = empties && only && r() < 0.12 ? 1 : r();
    /** (With no bots, somebody of each side is there and stands at all times: else the round or the match is lost, or a bot comes.) */
    const last = (c?: Combatant | null) => alone && !empties && !!c?.alive && !team(c.faction).some((o) => o !== c && o.alive && !o.away);
    const who = (...at: Person['at'][]) => pick(people.filter((p) => at.includes(p.at)));
    if (x < 0.3) {
      const c = pick(m.combatants().filter((o) => o.alive));
      if (!c || last(c)) return null;
      kill(c);
      // (Between two ticks, as no death in a match is: the one it takes from a warm-up's pool is missing if the round begins right here.)
      if (empties && !rule.begun && c.faction === push().attackers) rule.full--;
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
      p.goneAt = m.tick;
      p.until = p.at === 'in' ? m.tick + Math.round(secs * TICK_RATE) : undefined;
      filler.hold(p.slot, 'dropped', keyOf(p.name), FILL, secs);
      p.at = 'gone';
      return { say: `${p.name}'s link is gone, their place held ${secs} s`, kind: 'leaves' };
    }
    if (x < 0.82) {
      const p = who('gone');
      if (!p) return null;
      const keys = [keyOf(p.name), handoffKey(keyOf(p.name))];
      const held = filler.reclaim(keys[0]!, p.name) ?? filler.reclaim(keys[1]!, p.name);
      // (It is looked at every half second here whether one has run out.)
      if (held ? !p.until || m.tick > p.until + 30 : p.until && m.tick < p.until) amiss ||= `${p.name}'s place is ${held ? 'still' : 'no longer'} kept, ${((m.tick - (p.until ?? 0)) / TICK_RATE).toFixed(1)} s after its time`;
      const c = held ?? filler.join(p.name, undefined, FILL, undefined, keys);
      if (!c) return null;
      Object.assign(p, { at: 'in', slot: c.slot, until: undefined });
      return { say: `${p.name} is back${held ? ' in the place held for them' : ''}`, kind: empties && p.side === undefined ? 'first' : 'back' };
    }
    if (x < 0.86) {
      if (people.length >= places - (empties ? 0 : 1)) return null;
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
    // (Long enough, now and then, for the ten seconds of an attack nobody is on, or for the minute a place is held.)
    const n = empties && r() < 0.5 ? pick([599, 600, 601, 3600, 4300])! : 1 + Math.floor(r() * 260);
    step(n);
    return { say: `${n} ticks pass`, kind: 'time' };
  };

  const trail: string[] = [];
  const wrong = (what: string) => `${mode}, game ${seed}: ${what}\n  ${trail.slice(-9).join('\n  ')}`;

  for (let i = 0; i < (empties ? Math.min(3, places) : (alone ? 3 : 1) + Math.floor(r() * Math.min(3, places - 2))); i++) first(`P${i}`);
  // (A second player at the host's own screen has no key: a bot has their place at the next host.)
  if (r() < 0.5 && !alone) filler.join('Seat', undefined, FILL);
  filler.rebalance(FILL);
  step(TICK_RATE);
  for (const c of m.combatants()) c.invulnerable = waves;
  for (let t = 0; waves && t < 60 * TICK_RATE && m.zombies!.fought === null; t++) step(1);
  if (mode === 'core.breakthrough' && !empties) push().pool = Math.floor(r() * 5);

  /** The round somebody has won already: it waits for the next. */
  let won = '';
  /** With no bots: the lives in this wave, one each less whoever fell. */
  let own = { at: '', lives: 0 };
  /** The round whose reinforcements are nearly spent (a trial with empty sides: once both have had somebody in it). */
  let spent = 0;
  for (let turn = 0; turn < TURNS && m.phase === 'playing' && !done; turn++) {
    if (empties && rule.begun && spent !== rule.round) {
      spent = rule.round;
      push().pool = Math.floor(r() * 4);
    }
    const before = new Map(sides().map((s) => [s, lives(s)]));
    step(1);
    if (amiss) return wrong(amiss);
    if (m.phase !== 'playing' || done) break;
    const after = new Map(sides().map((s) => [s, lives(s)]));
    const on = new Map(people.filter((p) => p.at === 'in').map((p) => [p, m.slots[p.slot]!.faction]));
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
    if (amiss) return wrong(amiss);
    if (m.phase !== 'playing' || done) break;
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
    if (empties ? !rule.begun || push().outcome !== 0 : !both || !everyone()) continue;
    if (mode === 'core.breakthrough' && push().pool > pool) return wrong(`${push().pool - pool} more reinforcements`);
    if (empties) {
      const attackers = push().attackers;
      // (Whoever comes to the attack for the first time is a life more, as long as it has reinforcements; whoever is back
      // has one of them, unless their respawn was paid for.)
      const more = lives(attackers) - was.get(attackers)!.lives;
      // (A team change asked for goes through within the next ticks.)
      const moved = [...on].filter(([p, side]) => p.at === 'in' && side !== m.slots[p.slot]!.faction).length;
      if (more > (pool > 0 ? did('first') + moved : 0)) return wrong(`${more} more lives for ${attackers}`);
      const fewer = after.get(attackers)! - lives(attackers);
      // (A place held runs out as time passes, with the life in it.)
      if (!did('time') && fewer > did('death') + did('leaves') + moved) return wrong(`${fewer} fewer lives for ${attackers}`);
      continue;
    }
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

/** What the trial with empty sides has come across: ticks a round waited, rounds lost with nobody on the attack, and those lost as somebody joined it in vain, or fell with no defender there. */
const seen = { waited: 0, lost: 0, joined: 0 };

describe('joining at random', () => {
  it.each(MODES)('%s', (mode) => {
    const wrong: string[] = [];
    for (let seed = FROM; seed < FROM + GAMES; seed++) {
      const w = play(mode, seed);
      if (w) wrong.push(w);
    }
    expect(wrong.length ? `${wrong.length} of ${GAMES} games:\n${wrong.slice(0, 3).join('\n')}` : '').toBe('');
  }, 20_000 + GAMES * 2_000);

  it('core.breakthrough, no bots, its sides left empty', () => {
    const wrong: string[] = [];
    for (let seed = FROM; seed < FROM + GAMES * 2; seed++) {
      const w = play('core.breakthrough', seed, true);
      if (w) wrong.push(w);
    }
    if (process.env.JOIN_GAMES) console.log(JSON.stringify(seen));
    expect(wrong.length ? `${wrong.length} of ${GAMES * 2} games:\n${wrong.slice(0, 3).join('\n')}` : '').toBe('');
    // (The trial has met what it is for.)
    expect(Object.values(seen).every((n) => n > 0)).toBe(true);
  }, 20_000 + GAMES * 2_000);
});

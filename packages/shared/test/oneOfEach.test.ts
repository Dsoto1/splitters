// One of each character at a time (owner, 2026-11-30 and 2026-12-30): one active copy of a base character in a match,
// its outfits counted with it, whoever plays it. docs/GAME_MODES.md, "One of each character".
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BOT_TYPES,
  CORE_BOT_PROFILES,
  CORE_LOOKS,
  DEFAULT_ROULETTE_RULES,
  DEFAULT_RULES,
  ROULETTE_SAY_PICK,
  ROULETTE_SAY_REROLL,
  RouletteDirector,
  STREAK_PICK_KILLS,
  TICK_RATE,
  castAllows,
  castLooks,
  getLook,
  handoffKey,
  initPhysics,
  lookBase,
  randomLook,
  rulesFromSetup,
  setVariant,
  validateBotSet,
  type GameEvent,
  type MapDocument,
  type MatchCheckpoint,
  type MatchRules,
  type MatchSetup,
  type RouletteBody,
} from '../src/index.ts';
import { AWAY, BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function yard(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
}

/** The characters two or more of the living play, as "character x2". */
function pairs(m: Match): string[] {
  const on = new Map<string, number>();
  for (const c of m.combatants()) if (c.alive) on.set(lookBase(c.look), (on.get(lookBase(c.look)) ?? 0) + 1);
  return [...on].filter(([, n]) => n > 1).map(([l, n]) => `${l} x${n}`);
}
const everyoneIn = (m: Match): void => {
  for (let i = 0; i < 1200 && m.combatants().some((c) => !c.alive); i++) m.step();
};
const kill = (m: Match, victim: Combatant, killer: Combatant | null): void => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(victim, killer, 'core.pistol');
/** What a player was told about their character, their client loaded. */
const told = (m: Match, c: Combatant): string[] => {
  m.ready(c.slot);
  m.ready(c.slot);
  return (m as unknown as { pendingEvents: GameEvent[] }).pendingEvents.flatMap((e) => (e.e === 'msg' && e.s === c.slot && e.text.startsWith('Somebody plays') ? [e.text] : []));
};
const spawn = (m: Match, c: Combatant): void => (m as unknown as { spawn(c: Combatant): void }).spawn(c);
/** A new round for everyone, as the round modes bring them back (modes/roundStart.ts). */
const newRound = (m: Match): void => {
  for (const c of m.combatants()) c.alive = false;
  for (const c of m.combatants()) spawn(m, c);
};

/** A match with one player and bots up to `size`. */
function filled(rules: MatchRules, size: number, seed: number, look = 'core.dale'): Match {
  const match = new Match(yard(), { ...rules, ...(rules.teamSizes ? { teamSizes: [size / 2, size / 2] } : {}) }, seed);
  new BotFiller(match).join('Host', look, size);
  everyoneIn(match);
  return match;
}
/** Team Elimination with the Lunar and Roulette bodies chips on, as Match Setup makes it. */
const lunarElim = (): MatchRules => {
  let s: MatchSetup = { map: 'test_map', mode: 'core.elim', bots: 15, skill: 'normal', scoreLimit: 5, minutes: 10 };
  for (const v of ['lunar', 'roulette']) s = setVariant(s, v, true);
  return rulesFromSetup(s, yard()).rules;
};

describe('one of each character at a time', () => {
  it('Team Elimination with Lunar and Roulette bodies: at the start and in every round', () => {
    const m = filled(lunarElim(), 16, 5);
    const seen = [pairs(m)];
    for (let r = 0; r < 12; r++) {
      newRound(m);
      seen.push(pairs(m));
    }
    expect(seen.flat()).toEqual([]);
  });

  it('bots who play another character every life have general names, kept for the match', () => {
    const m = filled(lunarElim(), 32, 5);
    const characters = new Set(CORE_LOOKS.map((l) => l.name));
    const names = m.combatants().map((c) => c.name);
    expect(names.filter((n) => characters.has(n))).toEqual([]);
    newRound(m);
    expect(m.combatants().map((c) => c.name)).toEqual(names);
  });

  it('Roulette, everyone for themselves and in teams', () => {
    for (const teams of [false, true]) {
      const m = filled({ ...DEFAULT_RULES['core.roulette'], ...(teams ? { teamSizes: [8, 8] } : {}) }, 16, 5);
      const seen = [pairs(m)];
      for (let r = 0; r < 12; r++) {
        newRound(m);
        seen.push(pairs(m));
      }
      expect(seen.flat()).toEqual([]);
    }
  });

  it("a player beside bots: no bot plays the player's character", () => {
    const plain = filled(DEFAULT_RULES['core.tdm'], 16, 5);
    for (const bot of plain.combatants().filter((c) => c.kind === 'bot')) {
      const m = filled(DEFAULT_RULES['core.tdm'], 16, 5, lookBase(bot.look));
      expect(pairs(m)).toEqual([]);
    }
  });

  it('full matches: 64 and 96 different characters, on two sides and everyone for themselves, after kills and in new rounds', () => {
    for (const [rules, size] of [
      [DEFAULT_RULES['core.tdm'], 64],
      [DEFAULT_RULES['core.tdm'], 96],
      [DEFAULT_RULES['core.deathmatch'], 64],
      [lunarElim(), 64],
      [lunarElim(), 96],
      [{ ...DEFAULT_RULES['core.roulette'], rouletteRerolls: true, rouletteSwapOnKill: true }, 96],
    ] as [MatchRules, number][]) {
      const m = filled(rules, size, 11);
      const name = `${rules.mode} ${size}`;
      const bases = (): number => new Set(m.combatants().map((c) => lookBase(c.look))).size;
      expect(m.combatants().length, name).toBe(size);
      expect(bases(), name).toBe(size);
      for (let round = 0; round < 3; round++) {
        // Every third goes down by the next one, who is back in while the others play on.
        const all = m.combatants();
        for (let k = 0; k + 1 < all.length; k += 3) {
          kill(m, all[k]!, all[k + 1]!);
          expect(pairs(m), name).toEqual([]);
        }
        for (let k = 0; k + 1 < all.length; k += 3) if (!all[k]!.alive) spawn(m, all[k]!);
        expect(pairs(m), name).toEqual([]);
        newRound(m);
        expect(bases(), name).toBe(size);
      }
    }
  });

  it('the same seed deals the same characters, another seed others', () => {
    for (const rules of [DEFAULT_RULES['core.tdm'], lunarElim(), DEFAULT_RULES['core.roulette']]) {
      const cast = (seed: number): string[] => {
        const m = filled(rules, 24, seed);
        newRound(m);
        return m.combatants().map((c) => c.look);
      };
      expect(cast(77)).toEqual(cast(77));
      expect(cast(77)).not.toEqual(cast(78));
    }
  });

  it("a player who joins as a bot's character: the bot keeps its body until it is down, then the character is the player's", () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [4, 4] }, 9);
    const bots = new BotFiller(m);
    const host = bots.join('Host', 'core.dale', 8)!;
    everyoneIn(m);
    // A bot on the host's own side: the newcomer is dealt the other.
    const bot = m.combatants().find((c) => c.kind === 'bot' && c.faction === host.faction)!;
    const want = lookBase(bot.look);
    const [body, name] = [bot.look, bot.name];
    const guest = bots.join('Guest', want, 8)!;
    expect(guest.faction).not.toBe(host.faction);
    expect(m.slots[bot.slot]).toBe(bot);
    expect([bot.look, bot.alive]).toEqual([body, true]);
    expect(lookBase(guest.look)).not.toBe(want);
    expect(guest.ownLook).toBe(want);
    expect(told(m, guest)).toHaveLength(1);
    expect(pairs(m)).toEqual([]);
    // Down and back: still the bot's.
    kill(m, guest, null);
    const meanwhile = guest.look;
    spawn(m, guest);
    expect(guest.look).toBe(meanwhile);
    kill(m, bot, null);
    spawn(m, bot);
    expect(lookBase(bot.look)).not.toBe(want);
    expect(bot.name).not.toBe(name);
    expect(guest.look).toBe(meanwhile);
    kill(m, guest, null);
    spawn(m, guest);
    expect(guest.look).toBe(want);
    expect(guest.ownLook).toBeUndefined();
    expect(pairs(m)).toEqual([]);
  });

  it('a bot that makes room for a player is the one who has their character, when it is as good as another', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'] }, 9);
    const bots = new BotFiller(m);
    bots.join('Host', 'core.dale', 8);
    everyoneIn(m);
    const want = lookBase(m.combatants().find((c) => c.kind === 'bot')!.look);
    const guest = bots.join('Guest', want, 8)!;
    expect(guest.look).toBe(want);
    expect(told(m, guest)).toEqual([]);
    expect(pairs(m)).toEqual([]);
  });

  it('two people pick the same: the first keeps it, the other plays a free one, is told, and has it once the first is gone', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'] }, 9);
    const a = m.addHuman('A', 'core.knight')!;
    const b = m.addHuman('B', 'core.knight')!;
    expect(a.look).toBe('core.knight');
    expect(lookBase(b.look)).not.toBe('core.knight');
    // One that plays the same.
    expect(b.stats).toEqual(a.stats);
    expect(told(m, a)).toEqual([]);
    expect(told(m, b)).toHaveLength(1);
    expect(told(m, b)[0]).toContain(getLook('core.knight').name);
    // Whoever is down first, the character stays with the first.
    kill(m, a, null);
    kill(m, b, null);
    spawn(m, b);
    spawn(m, a);
    expect(a.look).toBe('core.knight');
    expect(lookBase(b.look)).not.toBe('core.knight');
    m.remove(a.slot);
    kill(m, b, null);
    spawn(m, b);
    expect(b.look).toBe('core.knight');
  });

  it('two players at one screen with the same pick: the lower seat keeps it', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'] }, 9);
    const bots = new BotFiller(m);
    const first = bots.join('One', 'core.knight', 12)!;
    const second = bots.join('Two', 'core.knight', 12, undefined, [], first.faction ?? undefined)!;
    everyoneIn(m);
    for (let r = 0; r < 3; r++) {
      expect(first.look).toBe('core.knight');
      expect(lookBase(second.look)).not.toBe('core.knight');
      expect(pairs(m)).toEqual([]);
      newRound(m);
    }
  });

  it('an outfit counts as its character', () => {
    const outfit = CORE_LOOKS.find((l) => l.variantOf)!;
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'] }, 9);
    m.addHuman('A', outfit.variantOf);
    const b = m.addHuman('B', outfit.id)!;
    expect(lookBase(b.look)).not.toBe(outfit.variantOf);
  });

  it('whoever watches, is away or is back keeps their own', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'] }, 9);
    const bots = new BotFiller(m);
    const a = bots.join('A', 'core.knight', 12)!;
    const b = bots.join('B', 'core.dale', 12)!;
    // Watching: nobody is dealt it, nor does somebody who waits for it get it.
    bots.spectate(a.slot, 12);
    everyoneIn(m);
    for (let r = 0; r < 3; r++) newRound(m);
    const c = bots.join('C', 'core.knight', 12)!;
    expect(lookBase(c.look)).not.toBe('core.knight');
    expect(m.combatants().filter((x) => lookBase(x.look) === 'core.knight')).toEqual([]);
    expect(bots.rejoin(a.slot, 12)!.look).toBe('core.knight');
    // A dropped link, and back.
    bots.hold(b.slot, 'dropped', 'key-b', 12);
    newRound(m);
    expect(bots.reclaim('key-b', 'B')!.look).toBe('core.dale');
    // The place given up, a bot in the body: the bot goes when they are back.
    bots.hold(b.slot, 'dropped', 'key-b', 12);
    for (let i = 0; i < (AWAY.holdSeconds + 1) * TICK_RATE; i++) m.step();
    bots.watch(12, new Set());
    expect(m.slots[b.slot]?.away).toBeUndefined();
    const back = bots.join('B', 'core.dale', 12, undefined, ['key-b'])!;
    newRound(m);
    expect(back.look).toBe('core.dale');
    expect(pairs(m)).toEqual([]);
  });

  it('a host handoff carries the pick of whoever plays another character meanwhile, and nobody comes back as a pair', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'] }, 9);
    const bots = new BotFiller(m);
    const a = bots.join('A', 'core.knight', 12)!;
    const b = bots.join('B', 'core.knight', 12)!;
    everyoneIn(m);
    expect(lookBase(b.look)).not.toBe('core.knight');
    const cp = { phase: 'playing', players: m.checkpointPlayers((c) => handoffKey(`k${c.slot}`), a.slot) } as unknown as MatchCheckpoint;
    const next = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'] }, 10);
    const filler = new BotFiller(next);
    const me = filler.restore(cp, 12, { name: 'A', look: 'core.knight' })!;
    expect(me.look).toBe('core.knight');
    expect(pairs(next)).toEqual([]);
    // (B's pick comes with their own hello: BotFiller.reclaim.)
    const other = next.combatants().find((c) => c.away)!;
    expect(other.look).toBe(b.look);
    expect(filler.reclaim(handoffKey(`k${b.slot}`), 'B', 'core.knight')).toBe(other);
    expect([other.look, other.ownLook]).toEqual([b.look, 'core.knight']);
  });

  /** `m`'s next host, `succ` carrying it on with `look`: everybody by name, before and there; `back`: the others connect again with their picks. */
  function handOver(m: Match, succ: Combatant, look: string, picks: Map<Combatant, string>) {
    const was = new Map(m.combatants().map((c) => [c.away?.name ?? c.name, { look: c.look, alive: c.alive }]));
    const cp = { phase: 'playing', players: m.checkpointPlayers((c) => handoffKey(`k${c.slot}`), succ.slot) } as unknown as MatchCheckpoint;
    const next = new Match(yard(), { ...m.rules }, 10);
    const filler = new BotFiller(next);
    const me = filler.restore(cp, 12, { name: succ.name, look })!;
    const named = (name: string) => next.combatants().find((c) => (c.away?.name ?? c.name) === name)!;
    for (const [c, pick] of picks) expect(filler.reclaim(handoffKey(`k${c.slot}`), c.name, pick)).toBe(named(c.name));
    const changed = [...was].filter(([name, w]) => w.alive && named(name).look !== w.look).map(([name]) => name);
    return { next, me, named, changed };
  }
  /** Twelve in play with A as the dale, and somebody who came in as a living bot's character. */
  function waiting(seed: number) {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0 }, seed);
    const bots = new BotFiller(m);
    const a = bots.join('A', 'core.dale', 12)!;
    m.ready(a.slot);
    for (let i = 0; i < 1200 && m.phase !== 'playing'; i++) m.step();
    everyoneIn(m);
    // (On A's side: the newcomer is dealt the other, where another makes room.)
    const has = m.combatants().find((c) => c.kind === 'bot' && c.faction === a.faction)!;
    const g = bots.join('G', lookBase(has.look), 12)!;
    everyoneIn(m);
    expect([has.alive, lookBase(has.look), g.ownLook]).toEqual([true, g.ownLook, lookBase(has.look)]);
    return { m, bots, a, g, has, pick: g.ownLook! };
  }

  it('a change of host changes nobody in the middle of a life: a pick waited for still waits, until the bot comes in again', () => {
    for (const succeeds of ['A', 'G']) {
      for (const seed of [9, 21, 33]) {
        const { m, a, g, has, pick } = waiting(seed);
        const mine = succeeds === 'G';
        const { next, me, named, changed } = handOver(m, mine ? g : a, mine ? pick : 'core.dale', mine ? new Map([[a, 'core.dale']]) : new Map([[g, pick]]));
        expect(changed).toEqual([]);
        const [guest, bot] = [mine ? me : named('G'), named(has.name)];
        expect([guest.ownLook, lookBase(bot.look)]).toEqual([pick, pick]);
        expect(told(next, guest)).toHaveLength(1);
        // Down first, they wait on; the bot down and back is somebody else, and then it is theirs.
        kill(next, guest, null);
        spawn(next, guest);
        expect(guest.look).not.toBe(pick);
        kill(next, bot, null);
        spawn(next, bot);
        expect(lookBase(bot.look)).not.toBe(pick);
        kill(next, guest, null);
        spawn(next, guest);
        expect([guest.look, guest.ownLook]).toEqual([pick, undefined]);
        expect(pairs(next)).toEqual([]);
      }
    }
  });

  it('somebody down at a change of host leaves the character they had to whoever lives as it', () => {
    const { m, bots, a, g, pick } = waiting(9);
    kill(m, g, null);
    // (Their stand-in was nobody's while they were down.)
    const n = bots.join('N', g.look, 12)!;
    spawn(m, n);
    expect(n.look).toBe(g.look);
    const { next, named, changed } = handOver(m, a, 'core.dale', new Map([[g, pick], [n, n.look]]));
    expect(changed).toEqual([]);
    expect(named('N').look).toBe(n.look);
    spawn(next, named('G'));
    expect(pairs(next)).toEqual([]);
  });

  it('whose link was gone at a change of host has their pick again when they come back later, to a place still held or not', () => {
    for (const held of [true, false]) {
      for (const pickNow of ['the same', 'another']) {
        const { m, bots, a, g, has, pick } = waiting(9);
        bots.hold(g.slot, 'dropped', `k${g.slot}`, 12);
        const key = handoffKey(`k${g.slot}`);
        const { next, named, changed } = handOver(m, a, 'core.dale', new Map());
        expect(changed).toEqual([]);
        const filler = new BotFiller(next);
        const place = named('G');
        const stood = place.look;
        // Meanwhile their place and the bot are down and back: the place goes on as it was, not knowing the pick.
        const bot = named(has.name);
        for (const c of [place, bot]) {
          kill(next, c, null);
          spawn(next, c);
        }
        expect([place.look, place.ownLook]).toEqual([stood, undefined]);
        const want = pickNow === 'the same' ? pick : CORE_LOOKS.find((l) => l.id === lookBase(l.id) && !next.combatants().some((c) => lookBase(c.look) === l.id))!.id;
        // (Down as well, so it is nobody's when they come back.)
        for (const c of next.combatants()) if (c.kind === 'bot' && !c.away && lookBase(c.look) === want) kill(next, c, null);
        if (!held) {
          place.away!.until = next.tick;
          filler.watch(12, new Set());
          expect(filler.reclaim(key, 'G', want)).toBeNull();
        }
        const back = filler.reclaim(key, 'G', want) ?? filler.join('G', want, 12, undefined, [key])!;
        if (held) expect([back === place, back.look, back.ownLook]).toEqual([true, stood, want]);
        kill(next, back, null);
        spawn(next, back);
        expect([back.look, back.ownLook]).toEqual([want, undefined]);
        expect(pairs(next)).toEqual([]);
      }
    }
  });

  it('a living bot keeps its character at a change of host, though one who is down had it before', () => {
    const { m, a } = waiting(9);
    const [down, up] = m.combatants().filter((c) => c.kind === 'bot') as [Combatant, Combatant];
    kill(m, down, null);
    // (As when a bot set gives a character to another while its bot is down.)
    up.look = down.look;
    const { next, changed } = handOver(m, a, 'core.dale', new Map());
    expect(changed).toEqual([]);
    expect(pairs(next)).toEqual([]);
  });

  it('who comes back to a kept place with another pick has it from their next life, by the same ranks', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0 }, 9);
    const bots = new BotFiller(m);
    const b = bots.join('B', 'core.dale', 12)!;
    const other = bots.join('O', 'core.visitor', 12)!;
    everyoneIn(m);
    const again = (look?: string) => {
      bots.hold(b.slot, 'dropped', 'key-b', 12);
      const was = b.look;
      expect(bots.reclaim('key-b', 'B', look)).toBe(b);
      // Never in the middle of a life.
      expect(b.look).toBe(was);
    };
    const life = (c: Combatant) => (kill(m, c, null), spawn(m, c), c.look);
    // A free one: theirs at the next spawn, and nothing said of somebody who plays it.
    const free = CORE_LOOKS.find((l) => l.id === lookBase(l.id) && !m.combatants().some((c) => lookBase(c.look) === l.id))!.id;
    again(free);
    expect(told(m, b)).toEqual([]);
    expect(life(b)).toBe(free);
    // The same pick, or a page that says none: as it was.
    again(free);
    again();
    expect(b.ownLook).toBeUndefined();
    expect(life(b)).toBe(free);
    // A bot's: once the bot has been down and back.
    const bot = m.combatants().find((c) => c.kind === 'bot')!;
    const its = lookBase(bot.look);
    again(its);
    expect(told(m, b)).toHaveLength(1);
    expect(lookBase(life(b))).not.toBe(its);
    expect(lookBase(life(bot))).not.toBe(its);
    expect(life(b)).toBe(its);
    // A person's: theirs still, until they go.
    again('core.visitor');
    expect(life(b)).not.toBe('core.visitor');
    expect(life(other)).toBe('core.visitor');
    // Changed back to what they are: nothing waits any more.
    again(b.look);
    expect(b.ownLook).toBeUndefined();
    again('core.visitor');
    bots.leave(other.slot, 12);
    expect(life(b)).toBe('core.visitor');
    expect(pairs(m)).toEqual([]);
  });

  it('a new pick on coming back is kept while the match deals the characters', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'], randomCharacters: true }, 9);
    const bots = new BotFiller(m);
    const b = bots.join('B', 'core.dale', 8)!;
    everyoneIn(m);
    const dealt = b.look;
    bots.hold(b.slot, 'dropped', 'key-b', 8);
    bots.reclaim('key-b', 'B', 'core.knight');
    expect([b.look, b.ownLook]).toEqual([dealt, 'core.knight']);
    m.setRules({ randomCharacters: false });
    // (Whoever was dealt it gives way as ever.)
    for (const c of m.combatants()) if (c.kind === 'bot' && lookBase(c.look) === 'core.knight') kill(m, c, null);
    kill(m, b, null);
    spawn(m, b);
    expect(b.look).toBe('core.knight');
  });

  it('watching in a match that deals the characters does not lose the pick', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'], randomCharacters: true }, 9);
    const a = m.addHuman('A', 'core.knight')!;
    m.spectate(a.slot);
    const back = m.joinFromSpectating(a.slot)!;
    expect(back.ownLook ?? back.look).toBe('core.knight');
  });

  it('nobody changes body in the middle of a life, whoever comes and goes', () => {
    for (const rules of [DEFAULT_RULES['core.deathmatch'], { ...DEFAULT_RULES['core.deathmatch'], randomCharacters: true }, DEFAULT_RULES['core.roulette']]) {
      const m = filled(rules, 16, 21);
      const bots = new BotFiller(m);
      const body = new Map<Combatant, string>();
      const looks = m.combatants().map((c) => lookBase(c.look));
      let guest: Combatant | null = null;
      for (let i = 0; i < 40; i++) {
        for (const c of m.combatants()) if (c.alive) body.set(c, `${c.spawns} ${c.look}`);
        if (i % 4 === 0) guest = bots.join(`G${i}`, looks[i % looks.length], 16);
        else if (i % 4 === 2 && guest) bots.leave(guest.slot, 16);
        for (const c of m.combatants()) {
          const was = body.get(c)?.split(' ');
          if (was && Number(was[0]) === c.spawns && c.alive) expect(c.look).toBe(was[1]);
        }
        const all = m.combatants();
        kill(m, all[i % all.length]!, null);
        spawn(m, all[i % all.length]!);
        expect(pairs(m)).toEqual([]);
      }
    }
  });

  it("the host's bot set: a hand pick beside the same pick of a player, and twice in the set", () => {
    const set = validateBotSet({ name: 'Cast', entries: [{ name: 'One', look: 'core.knight' }, { name: 'Two', look: 'core.visitor' }, { name: 'Three', look: 'core.visitor' }] })!.set;
    const m = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'] }, 9);
    new BotFiller(m, undefined, { botSet: set }).join('Host', 'core.knight', 8);
    expect(m.combatants().filter((c) => c.look === 'core.knight').map((c) => c.name)).toEqual(['Host']);
    expect(m.combatants().filter((c) => c.look === 'core.visitor').map((c) => c.name)).toEqual(['Two']);
    newRound(m);
    expect(pairs(m)).toEqual([]);
  });

  describe("a map's own cast and a player who picks one of it", () => {
    const CAST = [
      { name: 'One', look: 'core.knight', style: 'arena' },
      { name: 'Two', look: 'core.visitor' },
      { name: 'Three', look: 'core.visitor' },
    ];
    const game = (rules: Partial<MatchRules> = {}, base = DEFAULT_RULES['core.deathmatch'], startGate = false) => {
      const m = new Match({ ...yard(), bots: { entries: CAST, fill: 'random' } } as MapDocument, { ...base, ...rules }, 9, { startGate });
      const bots = new BotFiller(m);
      const named = (name: string): Combatant => m.combatants().find((c) => c.name === name)!;
      return { m, bots, named };
    };
    /** No two of the living alike, but for the two the cast is written with. */
    const alike = (m: Match): string[] => pairs(m).filter((x) => x !== 'core.visitor x2');
    const again = (m: Match, c: Combatant): void => {
      kill(m, c, null);
      spawn(m, c);
    };

    it('stays as it is written, two alike too, and random bots step round it', () => {
      const { m, bots, named } = game();
      bots.join('Host', 'core.dale', 8);
      for (let r = 0; r < 3; r++) {
        newRound(m);
        expect(CAST.map((e) => named(e.name).look)).toEqual(CAST.map((e) => e.look));
        expect(alike(m)).toEqual([]);
      }
    });

    it('the player before play: theirs at once, the bot another that plays the same, with its name and style', () => {
      const { m, bots, named } = game();
      const host = bots.join('Host', 'core.knight', 8)!;
      const one = named('One');
      expect(told(m, host)).toEqual([]);
      for (let r = 0; r < 3; r++) {
        expect(host.look).toBe('core.knight');
        expect(lookBase(one.look)).not.toBe('core.knight');
        expect([one.name, one.botSet?.style, one.stats]).toEqual(['One', 'arena', host.stats]);
        expect(alike(m)).toEqual([]);
        newRound(m);
      }
      // Gone: the bot has its own again, at a spawn and not before.
      const meanwhile = one.look;
      bots.leave(host.slot, 8);
      expect(one.look).toBe(meanwhile);
      again(m, one);
      expect(one.look).toBe('core.knight');
      expect(alike(m)).toEqual([]);
    });

    it('both already there before play, the bot first: the bot gives way before it begins', () => {
      const { m, bots, named } = game({}, undefined, true);
      bots.rebalance(8);
      expect(m.phase).not.toBe('playing');
      expect(named('One').look).toBe('core.knight');
      const host = m.addHuman('Late', 'core.knight')!;
      expect(host.look).toBe('core.knight');
      expect(lookBase(named('One').look)).not.toBe('core.knight');
      expect(alike(m)).toEqual([]);
    });

    it('the player joining in play: a free one until the bot is down, then the bot changes, then the player has their pick', () => {
      const { m, bots, named } = game();
      bots.join('Host', 'core.dale', 8);
      everyoneIn(m);
      for (let i = 0; i < 1200 && m.phase !== 'playing'; i++) m.step();
      const one = named('One');
      const guest = bots.join('Guest', 'core.knight', 8)!;
      expect(m.slots[one.slot]).toBe(one);
      expect(one.look).toBe('core.knight');
      expect(lookBase(guest.look)).not.toBe('core.knight');
      expect(told(m, guest)).toHaveLength(1);
      // The player's own spawns change nothing while the bot stands.
      again(m, guest);
      expect(lookBase(guest.look)).not.toBe('core.knight');
      expect(one.look).toBe('core.knight');
      const waiting = guest.look;
      again(m, one);
      expect(lookBase(one.look)).not.toBe('core.knight');
      expect(one.name).toBe('One');
      // The player still lives as they were: nobody has it for that while.
      expect(guest.look).toBe(waiting);
      expect(alike(m)).toEqual([]);
      again(m, guest);
      expect(guest.look).toBe('core.knight');
      expect(alike(m)).toEqual([]);
    });

    it('the bot refilled beside them, and two players at one screen', () => {
      const { m, bots, named } = game({ teamSizes: [4, 4] }, DEFAULT_RULES['core.tdm']);
      const first = bots.join('Host', 'core.knight', 8)!;
      const second = bots.join('Guest', 'core.knight', 8, undefined, [], first.faction ?? undefined)!;
      everyoneIn(m);
      // The whole cast goes and comes again.
      for (const e of CAST) m.remove(named(e.name).slot);
      bots.rebalance(8);
      everyoneIn(m);
      for (let r = 0; r < 3; r++) {
        expect(first.look).toBe('core.knight');
        expect(lookBase(second.look)).not.toBe('core.knight');
        expect(lookBase(named('One').look)).not.toBe('core.knight');
        expect(alike(m)).toEqual([]);
        newRound(m);
      }
      // The second player has it next, not the bot.
      bots.leave(first.slot, 8);
      again(m, named('One'));
      again(m, second);
      expect(second.look).toBe('core.knight');
      expect(alike(m)).toEqual([]);
    });

    it('where the match deals the characters the cast is dealt them like everyone, rerolls too', () => {
      const { m, bots, named } = game({ rouletteRerolls: true }, DEFAULT_RULES['core.roulette']);
      const host = bots.join('Host', 'core.knight', 16)!;
      everyoneIn(m);
      const roulette = m.roulette!;
      for (let r = 0; r < 6; r++) {
        for (const c of [host, named('One')]) {
          (roulette as unknown as { seats: Map<number, { tokens: number }> }).seats.get(c.slot)!.tokens = 1;
          kill(m, c, null);
          roulette.input(c, ROULETTE_SAY_REROLL);
          const next = roulette.privateState(c).n;
          expect(m.combatants().filter((o) => o.alive).map((o) => lookBase(o.look))).not.toContain(next);
          spawn(m, c);
          expect(pairs(m)).toEqual([]);
        }
      }
      expect(host.ownLook).toBe('core.knight');
    });

    it("a co-op mission's cast never changes: the player stays with a free one", () => {
      const { m, named } = game({}, DEFAULT_RULES['core.coop']);
      m.addBot('One', CORE_BOT_PROFILES[0]!, undefined, true, { look: 'core.knight', mapCast: true });
      const host = m.addHuman('Host', 'core.knight')!;
      for (let r = 0; r < 3; r++) {
        expect(named('One').look).toBe('core.knight');
        expect(lookBase(host.look)).not.toBe('core.knight');
        newRound(m);
      }
    });
  });

  it('fewer characters than bots: said once, some twice, and the match goes on', () => {
    const cast = BOT_TYPES.map((t) => t.id).sort((x, y) => castLooks([x]).length - castLooks([y]).length)[0]!;
    const n = castLooks([cast]).length;
    const m = new Match({ ...yard(), botCast: [cast] }, { ...DEFAULT_RULES['core.deathmatch'] }, 9);
    new BotFiller(m).join('Host', 'core.dale', Math.min(120, n + 10));
    everyoneIn(m);
    newRound(m);
    const said = [...(m as unknown as { pendingEvents: GameEvent[] }).pendingEvents].filter((e) => e.e === 'msg' && e.text.startsWith('Fewer characters'));
    expect((m as unknown as { shortTold: boolean }).shortTold).toBe(true);
    expect(said.length).toBeLessThanOrEqual(1);
    for (const c of m.combatants()) if (c.kind === 'bot') expect(castAllows([cast], lookBase(c.look))).toBe(true);
    expect(new Set(m.combatants().filter((c) => c.kind === 'bot').map((c) => lookBase(c.look))).size).toBe(Math.min(n, m.combatants().length - 1));
  });

  it('a random draw with a pool that is taken repeats rather than hanging', () => {
    const pool = ['core.knight', 'core.dale', 'core.visitor'];
    expect(randomLook(3, 1, 1, 'core.knight', pool, new Set(['core.dale']))).toBe('core.visitor');
    expect(pool).toContain(randomLook(3, 1, 1, 'core.knight', pool, new Set(pool)));
    expect(randomLook(3, 1, 1, 'core.knight', ['core.knight'], new Set(['core.knight']))).toBe('core.knight');
  });
});

describe('one of each character: Roulette cards', () => {
  const table = () => {
    let tick = 0;
    const alive = new Map<number, string>();
    const dir = new RouletteDirector({ seed: 3, rules: { ...DEFAULT_ROULETTE_RULES, rouletteRerolls: true }, tick: () => tick, emit: () => {}, weaponSet: () => null, baseGravity: 0.4, taken: (slot) => new Set([...alive].filter(([s]) => s !== slot).map(([, l]) => l)) });
    const body = (slot: number): RouletteBody => ({ slot, kind: 'human', look: 'core.dale', alive: false, respawnTick: 0, kills: 0, size: 1, speedMul: 1, armor: 0, name: `p${slot}`, move: { grounded: true } });
    const deal = (c: RouletteBody): string => {
      c.look = dir.deal(c).look;
      c.alive = true;
      alive.set(c.slot, c.look);
      return c.look;
    };
    const down = (v: RouletteBody, k: RouletteBody): void => {
      v.alive = false;
      alive.delete(v.slot);
      dir.onKill(v, k, true);
    };
    /** `c` falls with a pick earned. */
    const offer = (c: RouletteBody, foes: RouletteBody[]): string[] => {
      for (let i = 0; i < STREAK_PICK_KILLS; i++) {
        down(foes[i % foes.length]!, c);
        deal(foes[i % foes.length]!);
      }
      down(c, foes[0]!);
      return dir.privateState(c).o!;
    };
    return { dir, body, deal, offer, alive, advance: () => (tick += 30) };
  };

  it('no card is a character in play: the next one, the pick, a reroll; whoever takes one has the others dealt again', () => {
    const { dir, body, deal, offer, alive } = table();
    const all = Array.from({ length: 40 }, (_, i) => body(i));
    for (const c of all) deal(c);
    const free = (c: RouletteBody, cards: string[]): void => {
      for (const card of cards) expect([...alive].some(([s, l]) => s !== c.slot && l === card), card).toBe(false);
      expect(new Set(cards).size).toBe(cards.length);
    };
    for (const c of all) free(c, [dir.privateState(c).n]);
    const [a, b, d] = [all[0]!, all[1]!, all[2]!];
    const foes = all.slice(5);
    const first = offer(a, foes);
    const second = offer(b, foes);
    free(a, first);
    free(b, second);
    expect(first.filter((l) => second.includes(l))).toEqual([]);
    // Somebody becomes a card on offer (a swap): that card is another now, the rest stay.
    const card = dir.privateState(a).o![1]!;
    alive.set(d.slot, card);
    dir.took(d.slot, card);
    const after = dir.privateState(a).o!;
    expect(after).toHaveLength(3);
    expect(after).not.toContain(card);
    expect(after.filter((l) => dir.privateState(b).o!.includes(l))).toEqual([]);
    // Chosen: theirs, whatever anybody is dealt until then.
    dir.input(a, ROULETTE_SAY_PICK + 2);
    for (let i = 0; i < 300; i++) expect(deal(foes[i % foes.length]!)).not.toBe(after[2]);
    expect(deal(a)).toBe(after[2]);
  });
});

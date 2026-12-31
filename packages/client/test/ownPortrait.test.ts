import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, getLook, initPhysics } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import type { ProfileCard, ProfileCardData } from '../src/game/profileCard.ts';

// The health panel's portrait is the character played: whoever joins while a bot plays their pick has another until a spawn
// finds it free (sim/oneOfEach.ts), and only the roster says so as they join. The session's own handler over a match's own messages.
const doc = Object.assign(new EventTarget(), { hidden: false, pointerLockElement: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] });
Object.assign(globalThis, { document: doc, window: Object.assign(new EventTarget(), { performance, matchMedia: () => ({ matches: false, addEventListener: () => undefined }) }) });
const { GameSession } = await import('../src/game/session.ts');
const { SeatPlayer } = await import('../src/game/seatPlayer.ts');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const nothing: unknown = new Proxy(() => undefined, {
  get: (_, key) => (key === Symbol.iterator ? () => [][Symbol.iterator]() : key === Symbol.toPrimitive ? () => 0 : nothing),
  apply: () => undefined,
  has: () => true,
});
const mostly = (own: Record<string | symbol, unknown>) => new Proxy(own, { get: (t, key) => (key in t ? t[key] : nothing) });
const map = makeMap(Array.from({ length: 4 }, (_, x) => ({ id: `y${x}`, tile: 'core.yard', x, y: 0, z: 0, rotation: 0 as const })), [[0, 0, 4], [24, 0, 4], [8, 0, 4], [16, 0, 4]]);
const settled = () => new Promise((r) => setTimeout(r, 0));

/** A match in play with a bot as the knight; `joins` come in, each with that pick or another. */
function match(joins: string[]) {
  const m = new Match(map, { ...DEFAULT_RULES['core.deathmatch']!, scoreLimit: 0 }, 5);
  const bot = m.addBot('Bot', CORE_BOT_PROFILES[0]!, undefined, false, { look: 'core.knight' })!;
  const step = (n: number) => {
    const ev = [];
    for (let i = 0; i < n; i++) {
      bot.bot!.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
      ev.push(...m.step());
    }
    return ev;
  };
  step(400);
  expect(m.phase).toBe('playing');
  const people = joins.map((look, i) => m.addHuman(`P${i}`, look)!);
  /** `c` is down, and in play again: what the match told everybody. */
  const again = (c: Combatant) => ((m as unknown as { kill(v: Combatant, k: null, w: string): void }).kill(c, null, 'core.knife'), step(600));
  return { m, bot, people, again };
}

/** The page of `me`, with further seats `others`; `pictures(slot)`: every portrait its panel was given, in order. `of`: what makes a portrait. */
function page(me: Combatant, others: Combatant[] = [], of: ((look: string) => Promise<string>) | undefined = (look) => Promise.resolve(look)) {
  const shown = new Map<number, string[]>([me, ...others].map((c) => [c.slot, []]));
  const card: string[] = [];
  const hud = (slot: number) => mostly({ setPortrait: (src: string) => void shown.get(slot)!.push(src) });
  const proto = (from: object, names: string[]) => Object.fromEntries(names.map((n) => [n, (from as Record<string, unknown>)[n]]));
  const seats = others.map((c, i) =>
    mostly({ ...proto(SeatPlayer.prototype, ['roster', 'showLook']), index: i + 1, slot: c.slot, portraitLook: null, spectator: false, seat: mostly({ hud: hud(c.slot), local: null }), host: mostly({ portraitOf: of }) }));
  const session = mostly({
    ...proto(GameSession.prototype, ['onMessage', 'relook', 'showPortrait', 'putPortrait', 'ownCard']),
    slot: me.slot, others: seats, hud: hud(me.slot), looks: new Map(), lastRoster: null, portraitLook: null, closed: false, spectator: false, local: null, rouletteHud: null, playerCard: null, scores: [],
    profileCard: { setPortrait: (src: string) => void card.push(src) }, opts: { portraitOf: of }, rules: null, peerHost: null, hp: new Map(), npcInfo: new Map(), shieldedSlots: new Set(), blockedHits: new Set(),
  }) as unknown as { onMessage(m: unknown): void; ownCard(card: ProfileCard, of: () => ProfileCardData): (final: boolean) => void };
  let tick = 100;
  return {
    card,
    /** The card as a match's screens make it, `with` what its text is made from. */
    made: (into: { setPortrait(src: string): void; update(d: ProfileCardData): void }) => session.ownCard(into as never, () => ({ name: 'P0', character: 'their pick' }) as ProfileCardData),
    pictures: (c: Combatant) => shown.get(c.slot)!,
    roster: (m: Match) => session.onMessage({ t: 'roster', players: m.roster() }),
    say: (ev: unknown[]) => session.onMessage({ t: 'snapshot', tick: tick++, ack: 0, phase: 'playing', timeLeft: 60, players: [], np: [], pr: [], pk: [], ev, score: [], me: null, md: null }),
  };
}

describe('the health panel shows the character you play', () => {
  it('a late joiner whose pick a bot plays: the stand-in at once, the pick from the spawn that gives it', async () => {
    const { m, bot, people, again } = match(['core.knight']);
    const me = people[0]!;
    const standIn = me.look;
    expect(standIn).not.toBe('core.knight');
    const p = page(me);
    p.roster(m);
    await settled();
    expect([p.pictures(me), p.card]).toEqual([[standIn], [standIn]]);
    p.say(again(bot).filter((e) => e.e === 'spawn'));
    await settled();
    expect(p.pictures(me)).toEqual([standIn]);
    p.say(again(me).filter((e) => e.e === 'spawn'));
    p.roster(m);
    await settled();
    expect(me.look).toBe('core.knight');
    expect([p.pictures(me), p.card]).toEqual([[standIn, 'core.knight'], [standIn, 'core.knight']]);
  });

  it('two on one screen with one pick: each panel shows its own character', async () => {
    const { m, bot, people, again } = match(['core.knight', 'core.knight']);
    const [a, b] = people as [Combatant, Combatant];
    const first = [a.look, b.look];
    expect(new Set([...first, 'core.knight']).size).toBe(3);
    const p = page(a, [b]);
    p.roster(m);
    await settled();
    expect([p.pictures(a), p.pictures(b)]).toEqual([[first[0]], [first[1]]]);
    again(bot);
    // The second seat's spawn is not the first's: the panel of whoever didn't change stays.
    p.say(again(a).filter((e) => e.e === 'spawn'));
    await settled();
    expect(a.look).toBe('core.knight');
    expect([p.pictures(a), p.pictures(b)]).toEqual([[first[0], 'core.knight'], [first[1]]]);
  });

  it('the profile card under the scoreboard has the face and the name of the character played, made late as well', async () => {
    const { m, people } = match(['core.knight']);
    const me = people[0]!;
    const p = page(me);
    p.roster(m);
    await settled();
    const [faces, names]: [string[], string[]] = [[], []];
    const refresh = p.made({ setPortrait: (src) => void faces.push(src), update: (d) => void names.push(d.character) });
    refresh(false);
    expect([faces, names]).toEqual([[me.look], [getLook(me.look).name]]);
  });

  it('a picture that comes late does not cover a newer one', async () => {
    const { m, bot, people, again } = match(['core.knight']);
    const me = people[0]!;
    const standIn = me.look;
    const made = new Map<string, () => void>();
    const p = page(me, [], (look) => new Promise((done) => void made.set(look, () => done(look))));
    p.roster(m);
    again(bot);
    p.say(again(me).filter((e) => e.e === 'spawn'));
    made.get('core.knight')!();
    made.get(standIn)!();
    await settled();
    expect(p.pictures(me)).toEqual(['core.knight']);
  });
});

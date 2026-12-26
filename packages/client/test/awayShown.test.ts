import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_AUTO_RELOAD, BUTTON_THIRD_PERSON, DEFAULT_RULES, initPhysics, type PlayerInput, type RosterEntry } from '@tiletrigger/shared';
import { AWAY, BotFiller, Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { awardWho } from '../src/game/awardWho.ts';
import { HandSigns } from '../src/game/handSign.ts';
import { awayLine } from '../src/game/person.ts';

/**
 * AWAY-SHOWN: whoever is idle, a bot playing for them, is still a person to everybody else (their card, Mute chat, Kick, the
 * question before a restart), and what their own page tells them to do does bring them back.
 */
const listeners = new Map<string, ((e: unknown) => void)[]>();
const page = {
  addEventListener: (type: string, on: (e: unknown) => void) => void listeners.set(type, [...(listeners.get(type) ?? []), on]),
  removeEventListener: () => undefined,
};
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), page, { performance, matchMedia: () => ({ matches: false, addEventListener: () => undefined }) }),
  document: Object.assign(new EventTarget(), { pointerLockElement: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {} }) }),
});
const { GameSession } = await import('../src/game/session.ts');
const { InputState } = await import('../src/game/input.ts');
const { LocalTransport } = await import('../src/game/localTransport.ts');

const map = makeMap(Array.from({ length: 5 }, (_, x) => ({ id: `y${x}`, tile: 'core.yard', x, y: 0, z: 0, rotation: 0 as const })), [[0, 0, 4], [30, 0, 4], [10, 0, 5], [20, 0, 5]]);
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
afterEach(() => vi.unstubAllGlobals());

const LONG = 'Somebody With A Long Name 123';

/** A match with a host, a friend who has gone quiet and one whose link dropped: its roster. */
function quiet(): { roster: RosterEntry[]; friend: number; gone: number; back(): RosterEntry[]; end(): void } {
  const match = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
  const filler = new BotFiller(match);
  filler.join('Host', undefined, 4);
  const friend = filler.join(LONG, undefined, 4)!;
  const gone = filler.join('Dora', undefined, 4)!;
  friend.account = true;
  friend.emblem = 'star.red';
  filler.hold(friend.slot, 'afk', null, 4);
  filler.hold(gone.slot, 'dropped', 'key', 4, AWAY.holdSeconds);
  return { roster: match.roster(), friend: friend.slot, gone: gone.slot, back: () => (match.comeBack(friend.slot), match.roster()), end: () => match.destroy() };
}

/** The session's own methods over a roster, on the page of slot `me`. */
function sessionOf(roster: RosterEntry[], me: number, controlling = true) {
  const rows = roster.map((p) => ({ slot: p.slot, name: p.name, cls: '', k: 1, d: 2 }));
  const muted: string[] = [];
  return {
    muted,
    s: Object.assign(Object.create(GameSession.prototype) as object, {
      seats: [{ slot: me, hud: { rosterOf: (slot: number) => roster.find((p) => p.slot === slot), boardData: () => ({ groups: [{ rows }] }) } }], scores: [], opts: {},
      mutes: { has: (n?: string) => !!n && muted.includes(n), toggle: (n: string) => void muted.push(n) }, drawPause: () => undefined, hostPanel: { controlling, kick: () => true },
    }) as unknown as {
      peopleIn(r: RosterEntry[]): { slot: number; name: string }[];
      cardSubject(slot: number): { name: string; username: string | null; kind: string; emblem: string | null } | null;
      cardActions(p: unknown): { id: string; label: string; act(): void }[];
    },
  };
}

describe('an idle player is still a person', () => {
  it('the roster says who is idle, by their whole name, until they are back; not whose link is gone', () => {
    const q = quiet();
    const of = (r: RosterEntry[], slot: number) => r.find((p) => p.slot === slot)!;
    expect(of(q.roster, q.friend)).toMatchObject({ bot: true, name: `${LONG.slice(0, 25)} (away)`, aw: LONG, acct: 1, em: 'star.red' });
    expect(of(q.roster, q.gone)).toMatchObject({ bot: true, name: 'Dora (away)' });
    expect(of(q.roster, q.gone).aw).toBeUndefined();
    expect(of(q.back(), q.friend)).toMatchObject({ bot: false, name: LONG });
    expect(of(q.back(), q.friend).aw).toBeUndefined();
    q.end();
  });

  it('their card has their name, Mute chat and Kick; a bot has none of it', () => {
    const q = quiet();
    const { s, muted } = sessionOf(q.roster, 0);
    const card = s.cardSubject(q.friend)!;
    expect(card).toMatchObject({ name: LONG, username: LONG, kind: 'acct', emblem: 'star.red' });
    const acts = s.cardActions(card);
    expect(acts.map((a) => a.label)).toEqual(['Mute chat', 'Kick']);
    acts[0]!.act();
    expect(muted).toEqual([LONG]);
    expect(s.cardActions(card)[0]!.label).toBe('Unmute');
    expect(sessionOf(q.roster, 0, false).s.cardActions(card).map((a) => a.id)).toEqual(['plc-mute']);
    const bot = q.roster.find((p) => p.bot && !p.aw && p.slot !== q.gone)!;
    expect(s.cardSubject(bot.slot)!.kind).toBe('bot');
    expect(s.cardActions(s.cardSubject(bot.slot))).toEqual([]);
    q.end();
  });

  it('the chat box opens for them too: the only other person idle is not nobody (CHAT-TO-IDLE)', () => {
    const q = quiet();
    const open = (roster: RosterEntry[]) => {
      const said: string[] = [];
      let shown = 0;
      const { s } = sessionOf(roster, 0);
      Object.assign((s as unknown as { seats: object[] }).seats[0]!, { input: { msgMenu: true }, hud: { showMessage: (t: string) => void said.push(t) } });
      Object.assign(s, { chatHost: true, lastRoster: roster, chatBox: { show: () => void shown++ } });
      (s as unknown as { openChat(): void }).openChat();
      return { shown, said };
    };
    const others = q.roster.filter((p) => p.slot !== q.friend);
    expect(open(q.roster)).toEqual({ shown: 1, said: [] });
    // Bots, and somebody whose link is gone: nobody reads it.
    expect(open(others)).toEqual({ shown: 0, said: ['Nobody else is here to chat with'] });
    q.end();
  });

  describe('they count wherever the people here are counted (IDLE-COUNT)', () => {
    // The number meant is the places people take: you and an idle friend are two, as they come back to theirs, so a map for
    // one is too small. (Somebody whose link is gone, and bots, don't count.)
    const pool = [{ map: 'here', name: 'Here', mode: 'core.tdm', max: 8 }, { map: 'solo', name: 'Solo', mode: 'core.tdm', max: 1 }, { map: 'duo', name: 'Duo', mode: 'core.tdm', max: 2 }, { map: 'big', name: 'Big', mode: 'core.tdm', max: 8 }];
    const entry = (map: string) => ({ map, mode: 'core.tdm' });
    const doc = (id: string, max: number) => ({ ...map, metadata: { ...map.metadata, id, playerCaps: { 'core.tdm': { recommended: 1, max } } } });
    const page = (roster: RosterEntry[], over: object, entries: { map: string; mode: string }[] = []) => {
      const { s } = sessionOf(roster, 0);
      let at = 0;
      const tried: string[] = [];
      const ballots: { map: string }[][] = [];
      const transport = Object.assign(Object.create(LocalTransport.prototype) as object, { openVote: (o: { map: string }[]) => void ballots.push(o), liveRules: () => null });
      const rotation = {
        list: { entries, peek: () => (entries.length ? { entry: entries[at % entries.length] } : null), advance: () => void at++, upcomingEntries: () => entries },
        pool: () => pool, load: async (id: string) => (tried.push(id), doc(id, pool.find((c) => c.map === id)!.max)), vote: { get: () => true },
      };
      Object.defineProperty(s, 'ownRotation', { value: rotation });
      return { s: Object.assign(s, { lastRoster: roster, slot: 0, closed: false, travel: null, rules: { ...DEFAULT_RULES['core.tdm'], mode: 'core.tdm' }, map: doc('here', 8), hostState: null, opts: { transport } }, over) as unknown as Record<string, (...a: unknown[]) => unknown>, tried, ballots };
    };

    it('Next map: the next of our maps that holds everybody', async () => {
      const q = quiet();
      const next = async (roster: RosterEntry[]) => {
        const went: string[] = [];
        await page(roster, { changeMap: (m: { metadata: { id: string } }) => void went.push(m.metadata.id) }).s.nextMapNow!();
        return went;
      };
      expect(await next(q.roster)).toEqual(['duo']);
      expect(await next(q.roster.filter((p) => p.slot !== q.friend))).toEqual(['solo']);
      q.end();
    });

    it("the vote's maps", () => {
      const q = quiet();
      const vote = (roster: RosterEntry[]) => {
        const p = page(roster, {});
        expect(p.s.openVote!()).toBe(true);
        return p.ballots[0]!.map((o) => o.map).sort();
      };
      expect(vote(q.roster)).toEqual(['big', 'duo']);
      expect(vote(q.roster.filter((p) => p.slot !== q.friend))).toEqual(['big', 'duo', 'solo']);
      q.end();
    });

    it("the rotation goes past a map that is too small for them", async () => {
      const q = quiet();
      const load = async (roster: RosterEntry[]) => {
        const p = page(roster, {}, [entry('solo'), entry('duo')]);
        await p.s.rotateOn!();
        return p.tried;
      };
      expect(await load(q.roster)).toEqual(['solo', 'duo']);
      expect(await load(q.roster.filter((p) => p.slot !== q.friend))).toEqual(['solo']);
      q.end();
    });

    it("the Host tab's teams, you and them", () => {
      const q = quiet();
      const team = (slot: number) => q.roster.find((p) => p.slot === slot)!.team!;
      const ids = [...new Set(q.roster.map((p) => p.team!))];
      const count = (slot: number) => page(q.roster, { teamIds: ids, slot }).s.teamPeople!(q.roster) as { others: number[]; you: number };
      expect(count(0)).toEqual({ others: ids.map((id) => +(id === team(q.friend))), you: ids.indexOf(team(0)) });
      expect(count(q.friend)).toEqual({ others: ids.map((id) => +(id === team(0))), you: ids.indexOf(team(q.friend)) });
      q.end();
    });
  });

  it('a line they wrote has their name as it is, without "(away)" (AWAY-CHAT)', () => {
    const q = quiet();
    const { s } = sessionOf(q.roster, 0);
    const said: string[] = [];
    const seat = (s as unknown as { seats: { hud: object }[] }).seats[0]!;
    Object.assign(seat.hud, { name: (slot: number) => q.roster.find((p) => p.slot === slot)!.name, nameColor: () => '#fff', team: () => null });
    const chat = Object.assign(s as unknown as { chatLine(from: number, text: string, team: boolean, quick?: boolean): void }, { chatBox: { add: (l: { name: string }) => void said.push(l.name) } });
    chat.chatLine(q.friend, 'hi', false);
    chat.chatLine(q.friend, 'Good game', false, true);
    chat.chatLine(-1, 'an answer of the host', false);
    expect(said).toEqual([LONG, LONG, '']);
    q.end();
  });

  it('they are among the people a restart asks about, and highlighted as a person', () => {
    const q = quiet();
    expect(sessionOf(q.roster, 0).s.peopleIn(q.roster)).toEqual([{ slot: q.friend, name: LONG }]);
    expect(awardWho(q.friend, [0], (slot) => q.roster.find((p) => p.slot === slot))).toBe('human');
    q.end();
  });
});

describe('what the page tells an idle player to do is a hand to the idle rule', () => {
  const fire = (type: string, e: object) => listeners.get(type)?.forEach((on) => on({ preventDefault() {}, target: null, buttons: 0, pointerType: 'mouse', ...e }));

  it('any key, a finger anywhere on the screen, in play; not while the menu is up', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    listeners.clear();
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    fire('keydown', { code: 'KeyJ' });
    fire('pointerdown', { pointerType: 'touch' });
    expect(input.takeHandLook()).toBe(false);
    input.setTouchEngaged(true);
    fire('keydown', { code: 'KeyJ' });
    expect(input.takeHandLook()).toBe(true);
    fire('keydown', { code: 'KeyJ', repeat: true });
    expect(input.takeHandLook()).toBe(false);
    fire('pointerdown', { pointerType: 'touch' });
    expect(input.takeHandLook()).toBe(true);
    input.dispose();
  });

  /** An idle player's page and its host's match: `press` after a second of nothing; the seconds until they are a player again (null: not within five). */
  function backAfter(press: (input: InstanceType<typeof InputState>) => void, before: () => void = () => undefined): number | null {
    listeners.clear();
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    before();
    // (What was pressed before is sent and done with.)
    for (let i = 0; i < 5; i++) (input.frame(1 / 60), input.sample());
    const signs = new HandSigns();
    const match = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
    const filler = new BotFiller(match);
    filler.join('Host', undefined, 4);
    const eve = filler.join('Eve', undefined, 4)!;
    input.takeHandLook();
    filler.hold(eve.slot, 'afk', null, 4);
    let at: number | null = null;
    for (let i = 0; i < 360 && at === null; i++) {
      if (i >= 60) press(input);
      input.frame(1 / 60);
      const cmd: PlayerInput = { seq: i + 1, ...input.sample(), yaw: input.yaw, pitch: input.pitch, lf: 1 };
      cmd.buttons |= BUTTON_AUTO_RELOAD | BUTTON_THIRD_PERSON;
      const hand = signs.next(input.takeHandLook());
      if (hand !== undefined) cmd.sp = hand;
      filler.input(eve.slot, [cmd]);
      match.step();
      if (!match.slots[eve.slot]!.away) at = (i - 60) / 60;
    }
    input.dispose();
    match.destroy();
    return at;
  }
  const once = (act: () => void) => { let done = false; return () => { if (!done) act(); done = true; }; };

  it('one tap brings them back within a second: keys that only the page acts on, a mouse button, the screen', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    const tapped = (press: () => void, what: string) => {
      const at = backAfter(press);
      expect(at, what).not.toBeNull();
      expect(at, what).toBeGreaterThanOrEqual(0);
      expect(at, what).toBeLessThan(1);
    };
    for (const code of ['KeyV', 'KeyJ', 'Digit9', 'KeyM', 'Tab']) tapped(once(() => fire('keydown', { code })), code);
    tapped(once(() => fire('pointerdown', { buttons: 4 })), 'middle button');
    tapped(once(() => fire('pointerdown', { pointerType: 'touch', buttons: 1 })), 'the screen');
  });

  it('a key held since before does not, nor does what the page sends by itself', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [] });
    expect(backAfter(() => fire('keydown', { code: 'KeyV', repeat: true }), () => fire('keydown', { code: 'KeyV' }))).toBeNull();
    expect(backAfter(() => undefined)).toBeNull();
  });

  it('and it names what they play with', () => {
    expect(awayLine('keys')).toBe('A bot plays for you. Move or press a key to take over.');
    expect(awayLine('pad')).toBe('A bot plays for you. Move or press a button to take over.');
    expect(awayLine('touch')).toBe('A bot plays for you.\nTouch the screen to take over.');
  });

  it("any button of a controller as it goes down, not one that stays down", () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, id: 'pad', mapping: 'standard', axes: [0, 0, 0, 0], buttons }] });
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement, { padOnly: true });
    input.padEngaged = true;
    input.frame(1 / 60);
    input.frame(1 / 60);
    expect(input.takeHandLook()).toBe(false);
    buttons[14] = { pressed: true, value: 1 };
    input.frame(1 / 60);
    expect(input.takeHandLook()).toBe(true);
    for (let i = 0; i < 30; i++) input.frame(1 / 60);
    expect(input.takeHandLook()).toBe(false);
    input.dispose();
  });
});

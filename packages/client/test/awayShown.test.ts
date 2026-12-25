import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, initPhysics, type RosterEntry } from '@tiletrigger/shared';
import { AWAY, BotFiller, Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { awardWho } from '../src/game/awardWho.ts';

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

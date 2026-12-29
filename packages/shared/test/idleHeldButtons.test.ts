import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_AUTO_RELOAD,
  BUTTON_CAMERA_ROOM,
  BUTTON_CROUCH,
  BUTTON_FIRE,
  BUTTON_PRONE,
  BUTTON_SHOULDER_CUT,
  BUTTON_SHOULDER_LEFT,
  BUTTON_STEER_LOOK,
  BUTTON_THIRD_PERSON,
  BUTTON_ZOOM,
  DEFAULT_RULES,
  OPTION_BUTTONS,
  PRESS_BUTTONS,
  STATE_BUTTONS,
  initPhysics,
  parseClientMessage,
  type PlayerInput,
} from '../src/index.ts';
import * as INPUTS from '../src/sim/inputs.ts';
import { AWAY, BotFiller, Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
};

/**
 * QUEUE's IDLE-HELD-BUTTONS: a page sends some buttons in every input for as long as an option or a state is on. They
 * counted as playing, and auto-reload is on by default: nobody alive was ever set away.
 */
describe('buttons nobody presses (Match.noteActivity)', () => {
  /** A player of a match under way, whose page goes on sending `input` once a second; when the match set them away (s). */
  const awayAfter = (input: (s: number) => Partial<PlayerInput>, seconds = AWAY.afkSeconds + 5) => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
    const filler = new BotFiller(match);
    filler.join('Host', undefined, 4);
    const eve = filler.join('Eve', undefined, 4)!;
    match.step();
    let at: number | null = null;
    for (let s = 0; s < seconds && at === null; s++) {
      filler.input(eve.slot, [{ seq: s + 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, ...input(s) }]);
      for (let i = 0; i < 60; i++) match.step();
      if (filler.watch(4, new Set([eve.slot]), AWAY.afkSeconds).away.includes(eve.slot)) at = s + 1;
    }
    match.destroy();
    return at;
  };

  it('every button says which kind it is, once: pressed, a state or an option (a new one too)', () => {
    const buttons = Object.entries(INPUTS).filter((e): e is [string, number] => /^BUTTON_/.test(e[0]) && typeof e[1] === 'number');
    expect(buttons.length).toBeGreaterThan(20);
    for (const [name, bit] of buttons) expect([name, [PRESS_BUTTONS, STATE_BUTTONS, OPTION_BUTTONS].filter((k) => k & bit).length]).toEqual([name, 1]);
    expect(buttons.reduce((all, [, bit]) => all | bit, 0)).toBe(INPUTS.ALL_BUTTONS);
  });

  it('with no button at all: away after the time', () => expect(awayAfter(() => ({}))).toBe(AWAY.afkSeconds));

  it.each([
    ['auto-reload', BUTTON_AUTO_RELOAD],
    ['third person', BUTTON_THIRD_PERSON],
    ['look-to-steer', BUTTON_STEER_LOOK],
    ['the left shoulder', BUTTON_SHOULDER_LEFT],
    ['the shoulder changed at once', BUTTON_SHOULDER_CUT],
    ["the camera's reach", BUTTON_CAMERA_ROOM],
  ])('%s, an option sent all the while, says nothing about being there', (_, buttons) => expect(awayAfter(() => ({ buttons }))).toBe(AWAY.afkSeconds));

  it.each([
    ['crouched', BUTTON_CROUCH],
    ['lying', BUTTON_PRONE],
    ['aiming (a toggle by default on a phone)', BUTTON_ZOOM],
  ])('%s, by one press of a key: going there counts, staying there does not', (_, buttons) => {
    // There from the 20th second on, and nothing more.
    expect(awayAfter((s) => ({ buttons: s < 20 ? 0 : buttons }), AWAY.afkSeconds + 30)).toBe(AWAY.afkSeconds + 20);
    // And back again counts too.
    expect(awayAfter((s) => ({ buttons: s < 20 ? buttons : 0 }), AWAY.afkSeconds + 30)).toBe(AWAY.afkSeconds + 20);
  });

  it('a hand on a button, a step, a turn or a message keeps you in, whatever options are on', () => {
    const on = BUTTON_AUTO_RELOAD | BUTTON_THIRD_PERSON;
    const now = (s: number, more: Partial<PlayerInput>) => (s % 60 === 59 ? { buttons: on, ...more } : { buttons: on });
    expect(awayAfter((s) => now(s, { buttons: on | BUTTON_FIRE }), 200)).toBeNull();
    expect(awayAfter((s) => now(s, { forward: 1 }), 200)).toBeNull();
    expect(awayAfter((s) => ({ buttons: on, yaw: Math.floor(s / 60) }), 200)).toBeNull();
    expect(awayAfter((s) => now(s, { say: 1 }), 200)).toBeNull();
  });

  /** As a page sends them: 60 inputs a second, by the input's number; when they were set away (s). */
  const sending = (input: (n: number) => Partial<PlayerInput>) => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
    const filler = new BotFiller(match);
    filler.join('Host', undefined, 4);
    const eve = filler.join('Eve', undefined, 4)!;
    let at: number | null = null;
    for (let s = 0; s < AWAY.afkSeconds + 60 && at === null; s++) {
      for (let i = 0; i < 60; i++) {
        const n = s * 60 + i;
        // Through the wire's own reading, as a host gets them.
        const sent = { seq: n + 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_AUTO_RELOAD, weapon: 0, viewTick: 0, lf: 1, ...input(n) };
        const msg = parseClientMessage(JSON.stringify({ t: 'input', inputs: [sent] })) as { inputs: PlayerInput[] };
        filler.input(eve.slot, msg.inputs);
        match.step();
      }
      if (filler.watch(4, new Set([eve.slot]), AWAY.afkSeconds).away.includes(eve.slot)) at = s + 1;
    }
    match.destroy();
    return at;
  };
  /** The page's word once a second: a hand turned the view (1) or none did (0). */
  const word = (n: number, sp: 0 | 1) => (n % 60 === 0 ? { sp } : {});

  it("a view that turns with nobody's hand on it (aim assist, the car they sit in) says nothing: the page says so", () => {
    // A car going round and round, 2.1 rad/s; an aim assist's little pulls, there and back.
    expect(sending((n) => ({ yaw: n * 0.035, ...word(n, 0) }))).toBe(AWAY.afkSeconds);
    expect(sending((n) => ({ yaw: Math.sin(n / 60) * 0.12, ...word(n, 0) }))).toBe(AWAY.afkSeconds);
  });

  it('a hand that turned it, however slowly, keeps them in', () => expect(sending((n) => ({ yaw: (n * 0.2 * Math.PI) / 180, ...word(n, 1) }))).toBeNull());

  it('an older page, which says nothing, is gone by its view, input by input, as before', () => {
    expect(sending((n) => ({ yaw: Math.floor(n / 1200) }))).toBeNull();
    expect(sending((n) => ({ yaw: n * 0.01 }))).toBe(AWAY.afkSeconds);
  });

  it('a new life turns the view by itself: not a hand, neither for somebody gone nor for the bot in their place; a turn within that life is', () => {
    // Killed and back every 20 s, facing another way each time (the page takes that facing and names the life, `lf`).
    const lives = (s: number) => ({ buttons: BUTTON_AUTO_RELOAD, lf: Math.floor(s / 20), yaw: Math.floor(s / 20) * 0.7 });
    expect(awayAfter(lives)).toBe(AWAY.afkSeconds);
    expect(awayAfter((s) => ({ ...lives(s), yaw: lives(s).yaw + (s % 20 === 10 ? 0.1 : 0) }), 200)).toBeNull();
    // An older page names no life: its turns count, as before.
    expect(awayAfter((s) => ({ ...lives(s), lf: undefined }), 200)).toBeNull();
  });

  it('set away: warned first, a bot in the place, and back at the first press, not by the options or the next life', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
    const filler = new BotFiller(match);
    filler.join('Host', undefined, 4);
    const eve = filler.join('Eve', undefined, 4)!;
    const [slot, team] = [eve.slot, eve.faction];
    match.step();
    let seq = 1;
    const second = (more: Partial<PlayerInput> = {}) => {
      const back = filler.input(slot, [{ seq: seq++, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_AUTO_RELOAD | BUTTON_THIRD_PERSON, lf: 1, ...more }]);
      for (let i = 0; i < 60; i++) match.step();
      return { back, ...filler.watch(4, new Set([slot]), AWAY.afkSeconds) };
    };
    const seen: [number, string][] = [];
    for (let s = 1; s <= AWAY.afkSeconds; s++) {
      const w = second();
      if (w.warn.includes(slot)) seen.push([s, 'warned']);
      if (w.away.includes(slot)) seen.push([s, 'away']);
    }
    expect(seen).toEqual([[AWAY.afkSeconds - AWAY.warnSeconds, 'warned'], [AWAY.afkSeconds, 'away']]);
    expect(match.slots[slot]).toMatchObject({ kind: 'bot', faction: team, away: { name: 'Eve', why: 'afk' } });
    expect(match.combatants()).toHaveLength(4);
    for (let s = 0; s < 30; s++) expect(second({ lf: 1 + Math.floor(s / 10), yaw: Math.floor(s / 10) }).back).toBe(false);
    expect(second({ lf: 3, yaw: 2, forward: 1 }).back).toBe(true);
    expect(match.slots[slot]).toMatchObject({ kind: 'human', name: 'Eve', faction: team });
    expect(match.idleSeconds(slot)).toBeLessThan(2);
    match.destroy();
  });

  it('two players at one screen: one plays, the other is gone: each for themselves', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
    const filler = new BotFiller(match);
    const one = filler.join('One', undefined, 4)!;
    const two = filler.join('Two', undefined, 4, undefined, [], one.faction ?? undefined)!;
    match.step();
    const input = (s: number, forward: number): PlayerInput => ({ seq: s, forward, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_AUTO_RELOAD });
    const away: number[] = [];
    for (let s = 1; s <= AWAY.afkSeconds + 5; s++) {
      filler.input(one.slot, [input(s, s % 20 === 0 ? 1 : 0)]);
      filler.input(two.slot, [input(s, 0)]);
      for (let i = 0; i < 60; i++) match.step();
      // (Their own machine's match asks about joined friends only, and sets neither away: matchHost.ts watchAway.)
      away.push(...filler.watch(4, new Set([one.slot, two.slot]), AWAY.afkSeconds).away);
    }
    expect(away).toEqual([two.slot]);
    match.destroy();
  });
});

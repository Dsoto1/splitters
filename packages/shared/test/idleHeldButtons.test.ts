import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_AUTO_RELOAD,
  BUTTON_CAMERA_ROOM,
  BUTTON_CROUCH,
  BUTTON_FIRE,
  BUTTON_LIGHT_OFF,
  BUTTON_PRONE,
  BUTTON_SHOULDER_CUT,
  BUTTON_SHOULDER_LEFT,
  BUTTON_STEER_LOOK,
  BUTTON_THIRD_PERSON,
  DEFAULT_RULES,
  initPhysics,
  type PlayerInput,
} from '../src/index.ts';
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

  it('with no button at all: away after the time', () => expect(awayAfter(() => ({}))).toBe(AWAY.afkSeconds));

  it.each([
    ['auto-reload', BUTTON_AUTO_RELOAD],
    ['third person', BUTTON_THIRD_PERSON],
    ['look-to-steer', BUTTON_STEER_LOOK],
    ['the left shoulder', BUTTON_SHOULDER_LEFT],
    ['the shoulder changed at once', BUTTON_SHOULDER_CUT],
    ["the camera's reach", BUTTON_CAMERA_ROOM],
    ['the light switched off', BUTTON_LIGHT_OFF],
  ])('%s, an option sent all the while, says nothing about being there', (_, buttons) => expect(awayAfter(() => ({ buttons }))).toBe(AWAY.afkSeconds));

  it.each([
    ['crouched', BUTTON_CROUCH],
    ['lying', BUTTON_PRONE],
  ])('%s (a key pressed once, by default): getting down counts, staying down does not', (_, buttons) => {
    // Down from the 20th second on, and nothing more.
    expect(awayAfter((s) => ({ buttons: s < 20 ? 0 : buttons }), AWAY.afkSeconds + 30)).toBe(AWAY.afkSeconds + 20);
    // Up again counts too.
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
});

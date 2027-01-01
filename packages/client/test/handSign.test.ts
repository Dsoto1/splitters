import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_AUTO_RELOAD, DEFAULT_RULES, MOUNT_DEFS, initPhysics, mountToWorld, cockpitEye, type PlayerInput, type Vec3 } from '@tiletrigger/shared';
import { AWAY, BotFiller, Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { HandSigns } from '../src/game/handSign.ts';
import { VehicleCamera } from '../src/game/vehicleCamera.ts';

/**
 * IDLE-HELD-BUTTONS, the page's half: the view turns by itself (aim assist, the car somebody sits in), so the page tells the
 * host when a hand turned it. The real input state, aim assist, vehicle camera and signs, 60 frames a second, into a real
 * match's idle rule.
 */
Object.assign(globalThis, {
  window: Object.assign(new EventTarget(), { performance, matchMedia: () => ({ matches: false, addEventListener: () => undefined }) }),
  document: Object.assign(new EventTarget(), { pointerLockElement: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {} }) }),
});
const { GameSession } = await import('../src/game/session.ts');
const { InputState } = await import('../src/game/input.ts');
type Input = InstanceType<typeof InputState>;

const map = makeMap(Array.from({ length: 5 }, (_, x) => ({ id: `y${x}`, tile: 'core.yard', x, y: 0, z: 0, rotation: 0 as const })), [[0, 0, 4], [30, 0, 4], [10, 0, 5], [20, 0, 5]]);

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
afterEach(() => vi.unstubAllGlobals());

const DT = 1 / 60;
const EYE: Vec3 = { x: 0, y: 1.62, z: 0 };

/** When a page that is left alone, but for `each` (frame n), is set away by its host (s; null: never within the time). */
function pageLeft(axes: () => [number, number, number, number], each: (input: Input, n: number) => void): number | null {
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, id: 'pad', mapping: 'standard', axes: axes(), buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }] });
  const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement, { padOnly: true });
  input.padEngaged = true;
  const signs = new HandSigns();
  const match = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0 }, 6);
  const filler = new BotFiller(match);
  filler.join('Host', undefined, 4);
  const eve = filler.join('Eve', undefined, 4)!;
  let at: number | null = null;
  for (let s = 0; s < AWAY.afkSeconds + 15 && at === null; s++) {
    for (let i = 0; i < 60; i++) {
      input.frame(DT);
      each(input, s * 60 + i);
      const cmd: PlayerInput = { seq: s * 60 + i + 1, ...input.sample(), yaw: input.yaw, pitch: input.pitch, lf: 1 };
      cmd.buttons |= BUTTON_AUTO_RELOAD;
      const hand = signs.next(input.takeHandLook());
      if (hand !== undefined) cmd.sp = hand;
      filler.input(eve.slot, [cmd]);
    }
    for (let i = 0; i < 60; i++) match.step();
    if (filler.watch(4, new Set([eve.slot]), AWAY.afkSeconds).away.includes(eve.slot)) at = s + 1;
  }
  input.dispose();
  match.destroy();
  return at;
}

describe('a hand on the view, by the page (handSign.ts)', () => {
  /** An enemy 10 m off who walks to and fro in front of the crosshair; the session's own aim assist, on a controller. */
  const assisted = () => {
    const people = [{ slot: 7, alive: true, stance: 0, x: 0, y: 0, z: 10 }];
    const session = Object.assign(Object.create(GameSession.prototype) as object, {
      seats: [{ slot: 0, hud: { team: () => undefined }, local: { shoulder: undefined } }], others: [], rules: null, knowsShoulder: false,
      interp: { sample: () => people }, view: { raycastLevel: () => null },
    }) as unknown as { aimAssist(input: Input, slot: number, eye: Vec3, dt: number, now: number): void };
    const turned = { by: 0 };
    return { turned, each: (input: Input, n: number) => {
      people[0]!.x = Math.sin(n / 90) * 1.5;
      const before = input.yaw;
      session.aimAssist(input, 0, EYE, DT, 0);
      turned.by += Math.abs(input.yaw - before);
    } };
  };

  it('nobody at the controller, an enemy walking to and fro in the crosshair: aim assist turns the view, and they are set away', () => {
    const { turned, each } = assisted();
    expect(pageLeft(() => [0, 0, 0, 0], each)).toBe(AWAY.afkSeconds);
    // (It did turn, or this says nothing.)
    expect(turned.by).toBeGreaterThan(1);
  });

  it('the same with the right stick a little off centre: there', () => expect(pageLeft(() => [0, 0, 0.3, 0], assisted().each)).toBeNull());

  it('a rider asleep in a car that goes round and round: set away', () => {
    const cam = new VehicleCamera();
    const def = MOUNT_DEFS.troop_buggy!;
    const start = { yaw: 0 };
    const at = pageLeft(() => [0, 0, 0, 0], (input, n) => {
      const yaw = n * 2.1 * DT;
      const pos = { x: 0, y: 0, z: 0 };
      const seat = 1;
      const feet = mountToWorld(pos, yaw, def.seats[seat]!.offset);
      cam.update(DT, { def, index: 1, seat, pos, yaw, vel: pos, tilt: { pitch: 0, roll: 0 }, cockpitEye: mountToWorld(pos, yaw, cockpitEye(def, seat)), seatEye: { ...feet, y: feet.y + 1.6 } }, input, () => null, 1.35);
      start.yaw = input.yaw;
    });
    expect(Math.abs(start.yaw)).toBeGreaterThan(10);
    expect(at).toBe(AWAY.afkSeconds);
  });

  it('a mouse or a finger, one pixel: a hand, also while ice holds the view still', () => {
    const slow = (by: 'mouse' | 'finger', held = false) => {
      vi.stubGlobal('navigator', { getGamepads: () => [] });
      const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
      input.setTouchEngaged(true);
      input.lookHeld = held;
      if (by === 'mouse') input.look.push({ dx: 1, dy: 0, t: 1000, coalesced: undefined });
      else input.addTouchLook(1, 0);
      input.frame(DT);
      const first = input.takeHandLook();
      input.frame(DT);
      const then = input.takeHandLook();
      input.dispose();
      return [first, then];
    };
    expect(slow('mouse')).toEqual([true, false]);
    expect(slow('finger')).toEqual([true, false]);
    expect(slow('mouse', true)).toEqual([true, false]);
  });

  it('is said at once, then at most once a second; and once a second that none did', () => {
    const said = (hand: (n: number) => boolean, frames: number) => {
      const signs = new HandSigns();
      return Array.from({ length: frames }, (_, n) => signs.next(hand(n))).flatMap((sp, n) => (sp === undefined ? [] : [[n, sp]]));
    };
    expect(said(() => false, 150)).toEqual([[0, 0], [60, 0], [120, 0]]);
    // A flick: with that very input.
    expect(said((n) => n === 7, 60)).toEqual([[0, 0], [7, 1]]);
    // One long turn: once a second, and no "none" between.
    expect(said(() => true, 150)).toEqual([[0, 1], [60, 1], [120, 1]]);
  });
});

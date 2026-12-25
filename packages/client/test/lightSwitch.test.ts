import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CORE_BOT_PROFILES, BUTTON_LIGHT_OFF, DEFAULT_DEATHMATCH_RULES, SnapshotDecoder, SnapshotStream, encodeSnapshots, initPhysics, sanitizeInput, type PlayerInput, type PlayerSnapshot, type ServerMessage, type SnapshotBody } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { DEFAULT_CONTROLS, guestControls } from '../src/couchGuests.ts';
import { Interpolator } from '../src/game/interpolation.ts';
import { BIND_ACTIONS, PAD_HINTS, allClashes, defaultBindings } from '../src/game/keyBindings.ts';
import { LightSwitch, loadLightOn, saveLightOn } from '../src/game/lightSwitch.ts';

/** The Rail Light's switch (docs/design/2026-12-25-rail-light-switch.md): each player's own, heard by every page, read by nothing in the match. */
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const deck = () => makeMap(Array.from({ length: 16 }, (_, i) => ({ id: `d${i}`, tile: 'core.yard', x: i % 4, y: Math.floor(i / 4), z: 0, rotation: 0 as const })), [[4, 0, 4], [28, 0, 28], [4, 0, 28], [28, 0, 4]]);
const input = (seq: number, buttons: number, more: Partial<PlayerInput> = {}): PlayerInput => ({ seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons, ...more });

describe('the host', () => {
  it('passes the switch on and keeps it through a death; without a word it is on', () => {
    expect(sanitizeInput(input(1, BUTTON_LIGHT_OFF))!.buttons).toBe(BUTTON_LIGHT_OFF);
    const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 30 });
    const me = match.addHuman('me')!;
    const mine = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    let seq = 0;
    const run = (n: number, buttons: number) => {
      for (let i = 0; i < n; i++) {
        match.queueInputs(me.slot, [input(++seq, buttons)]);
        match.step();
      }
    };
    run(3, 0);
    expect('lo' in mine()).toBe(false);
    run(1, BUTTON_LIGHT_OFF);
    expect(mine().lo).toBe(1);
    // An input that never came changes nothing.
    match.step();
    expect(mine().lo).toBe(1);
    me.health = 0;
    me.alive = false;
    run(3, BUTTON_LIGHT_OFF);
    expect(mine().lo).toBe(1);
    run(1, 0);
    expect(mine().lo).toBeUndefined();
  });

  it('changes nothing in the match: the bots play the same one, tick for tick', () => {
    const play = (buttons: number) => {
      const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES }, 7);
      const me = match.addHuman('me')!;
      for (const p of CORE_BOT_PROFILES.slice(0, 3)) match.addBot(p.displayName, p);
      const seen: string[] = [];
      for (let i = 1; i <= 600; i++) {
        match.queueInputs(me.slot, [input(i, buttons, { forward: 1, yaw: i / 50 })]);
        match.step();
        if (i % 10 === 0) seen.push(JSON.stringify(match.playerSnapshots(), (k, v) => (k === 'lo' ? undefined : v)));
      }
      return seen;
    };
    const on = play(0);
    expect(play(BUTTON_LIGHT_OFF)).toEqual(on);
    expect(new Set(on).size).toBeGreaterThan(30);
  });

  it('a light switched off is no sign that anyone is there', () => {
    const match = new Match(deck(), DEFAULT_DEATHMATCH_RULES);
    const me = match.addHuman('me')!;
    match.noteActivity(me.slot, [input(1, 0)]);
    expect(match.noteActivity(me.slot, [input(2, BUTTON_LIGHT_OFF)])).toBe(false);
    expect(match.noteActivity(me.slot, [input(3, BUTTON_LIGHT_OFF | 1)])).toBe(true);
  });
});

describe('the page', () => {
  const snap = (s: number, more: Partial<PlayerSnapshot> = {}) => ({ s, p: [0, 0, 0], vy: 0, g: 1, yaw: 0, pitch: 0, hp: 100, ar: 0, alive: 1, w: 1, pu: 0, ...more }) as PlayerSnapshot;

  it('hears it by slot; one left out of a snapshot keeps their last word; a host that says nothing: on', () => {
    const interp = new Interpolator();
    interp.push(1, [snap(0), snap(1, { lo: 1 })]);
    expect([...interp.lightsOff]).toEqual([1]);
    interp.push(2, [snap(0)], [], [1]);
    expect(interp.lightsOff.has(1)).toBe(true);
    interp.push(3, [snap(0), snap(1)]);
    expect(interp.lightsOff.size).toBe(0);
  });

  it('online: told once when it changes; whoever reconnects hears it anew, also of a player left out of that snapshot before', () => {
    const body = (tick: number, more: Partial<PlayerSnapshot>): SnapshotBody => ({ tick, phase: 'playing', timeLeft: 0, players: [snap(0), snap(1, more)], score: [], ev: [], pr: [], pk: [], np: [] });
    /** A connection: what its receiver's page then holds for off. */
    const connect = () => {
      const [stream, decoder, interp] = [new SnapshotStream(), new SnapshotDecoder(), new Interpolator()];
      return (tick: number, more: Partial<PlayerSnapshot>) => {
        const [text] = encodeSnapshots(body(tick, more), [{ slot: 0, ack: tick, stream }]);
        const sent = JSON.parse(text!) as Extract<ServerMessage, { t: 'snapshot' }>;
        const wire = JSON.stringify(sent.players.find((p) => p.s === 1));
        interp.push(tick, decoder.snapshot(sent).players);
        return [wire, interp.lightsOff.has(1)];
      };
    };
    const first = connect();
    // (An older host never says it: this page then has every light on.)
    expect(first(2, {})[1]).toBe(false);
    expect(first(4, { lo: 1 })).toEqual(['{"s":1,"lo":1}', true]);
    expect(first(6, { lo: 1 })).toEqual(['{"s":1}', true]);
    const again = connect();
    expect(again(8, { lo: 1 })[1]).toBe(true);
    expect(again(10, {})).toEqual(['{"s":1,"lo":null}', false]);
  });

  it('on by default, kept for each seat, and does nothing with a gun without one', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    expect([loadLightOn(), loadLightOn(1)]).toEqual([true, true]);
    const second = new LightSwitch(loadLightOn(1), (on) => saveLightOn(on, 1));
    expect(second.buttons).toBe(0);
    expect(second.press(false, 'Hold D-pad left')).toBeNull();
    expect(second.on).toBe(true);
    expect(second.press(true, 'Hold D-pad left')).toBe('Light off (Hold D-pad left for on)');
    expect(second.buttons).toBe(BUTTON_LIGHT_OFF);
    expect([loadLightOn(), loadLightOn(1)]).toEqual([true, false]);
    expect(second.press(true, '')).toBe('Light on');
    expect(loadLightOn(1)).toBe(true);
    second.set(false);
    expect(second.press(true, '')).toBe('Light on');
  });

  it("a guest's is kept on their record, and one without it has the seat's", () => {
    expect(guestControls({ light: false }, DEFAULT_CONTROLS).light).toBe(false);
    expect('light' in guestControls({}, DEFAULT_CONTROLS)).toBe(false);
    expect('light' in guestControls({ light: 'off' }, DEFAULT_CONTROLS)).toBe(false);
  });

  it('has a key of its own that nothing else in play uses, and a line in the controls', () => {
    expect(defaultBindings().light).toEqual(['Digit9', '']);
    expect(allClashes(defaultBindings()).filter((c) => c.includes('light'))).toEqual([]);
    expect(BIND_ACTIONS.find((a) => a.id === 'light')!.label).toMatch(/Light/);
    expect(PAD_HINTS.light).toBe('Hold D-pad left');
  });
});

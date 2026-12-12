import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, type PlayerInput, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalTransport } from '../src/game/localTransport.ts';

// Split screen (docs/SPLIT_SCREEN.md, step 2): a screen's other players are players of the match, fed by one page.
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
};

const until = async (cond: () => boolean, ms = 15000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

const open: LocalTransport[] = [];
afterEach(() => open.splice(0).forEach((t) => t.close()));

const play = async (botFill: number, teamSize = 2) => {
  const t = new LocalTransport(yard(), { name: 'One', botFill, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [teamSize, teamSize] } });
  open.push(t);
  const got: ServerMessage[] = [];
  t.start((m) => got.push(m), () => undefined);
  await until(() => got.some((m) => m.t === 'welcome'));
  const welcome = got.find((m) => m.t === 'welcome') as Extract<ServerMessage, { t: 'welcome' }>;
  return { t, got, welcome };
};

type Of<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;
const last = <T extends ServerMessage['t']>(got: ServerMessage[], t: T): Of<T> | undefined => got.filter((m): m is Of<T> => m.t === t).pop();
const idle = (seq: number): PlayerInput => ({ seq, moveX: 0, moveY: 0, yaw: 0, pitch: 0, buttons: 0 }) as unknown as PlayerInput;

describe('seats: more players on one screen', () => {
  it('a second seat takes a bot\'s place on the first player\'s team, and gets its own acks and state', async () => {
    const { t, got, welcome } = await play(4);
    t.addSeat!(1, '  Two  ');
    await until(() => got.some((m) => m.t === 'seat'));
    const seat = last(got, 'seat')!;
    expect(seat.i).toBe(1);
    expect(seat.slot).not.toBeNull();
    expect(seat.slot).not.toBe(welcome.slot);
    expect(got.some((m) => m.t === 'notice' && m.text === 'Two joined the game')).toBe(true);
    t.sendReady();
    await until(() => !!last(got, 'seats')?.s[0]?.me);
    const s = last(got, 'seats')!.s[0]!;
    expect(s).toMatchObject({ i: 1, slot: seat.slot });
    // Its inputs are its own: seat 0's ack does not move with them.
    t.sendInputs([idle(41), idle(42)], 1);
    await until(() => last(got, 'seats')!.s[0]!.ack === 42);
    // Asking again is answered with the same place.
    const before = got.length;
    t.addSeat!(1, 'Two');
    await until(() => got.slice(before).some((m) => m.t === 'seat'));
    expect(got.slice(before).find((m) => m.t === 'seat')).toEqual({ t: 'seat', i: 1, slot: seat.slot });
  });

  it('a seat that leaves gives its place back, and its part of the snapshot stops', async () => {
    const { t, got } = await play(4);
    t.addSeat!(1, 'Two');
    await until(() => got.some((m) => m.t === 'seat'));
    t.dropSeat!(1);
    await until(() => last(got, 'seat')!.slot === null);
    expect(got.some((m) => m.t === 'notice' && m.text === 'Two left the game')).toBe(true);
    const n = got.filter((m) => m.t === 'seats').length;
    await new Promise((r) => setTimeout(r, 120));
    expect(got.filter((m) => m.t === 'seats').length).toBe(n);
  });

  it('refuses a seat that does not exist', async () => {
    const { t, got } = await play(4);
    t.addSeat!(4, 'Five');
    t.addSeat!(0, 'Zero');
    await until(() => got.filter((m) => m.t === 'seat').length === 2);
    expect(got.filter((m) => m.t === 'seat').every((m) => m.t === 'seat' && m.slot === null && m.reason === 'No such seat')).toBe(true);
  });
});

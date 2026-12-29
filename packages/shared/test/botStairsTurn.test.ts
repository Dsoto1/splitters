import { expect, it } from 'vitest';
import { BOT_DIFFICULTIES } from '../src/index.ts';
import { BotBrain } from '../src/bots/brain.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';

// Going down stairs a bot leaves out its corner checks (BotBrain.act): they turn the look, and the body with it, back up the stairs. Which way it goes on
// them (`stairDown`) was kept from the flight before for as long as the next one lay close ahead: up one flight and straight down another, it still counted
// as going up until it had taken a step down, looked round a corner on the way and walked onto the first step sideways (St. Jasper's, 2026-12-29).
interface Stairs {
  stairDown: boolean;
  onStairs(view: unknown, corner: { x: number; y: number; z: number }): boolean;
}

type P = { x: number; y: number; z: number };
/** A bot led by hand: `go(y, z, corner)` is one tick at that place with that next corner. */
function led(): { b: Stairs; go: (y: number, z: number, corner: P) => boolean } {
  const b = new BotBrain(1, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, 42) as unknown as Stairs;
  let tick = 100;
  return { b, go: (y, z, corner) => b.onStairs({ tick: tick++, self: { pos: { x: 0, y, z }, grounded: true, climbing: false } }, corner) };
}
const at = (y: number, z: number): P => ({ x: 0, y, z });

it('up one flight and straight down the next: it knows it goes down before its first step', () => {
  const { b, go } = led();
  // Up a flight of a stair's slope, 2 m high.
  const head = at(2, 3.4);
  for (let i = 0; i <= 34; i++) expect(go(i / 17, i / 10, head) || i === 0).toBe(true);
  expect(b.stairDown).toBe(false);
  // On the landing, the foot of the way down close ahead: on stairs all the while, and going down now.
  const foot = at(0, 7.6);
  for (let i = 1; i <= 8; i++) {
    expect(go(2, 3.4 + i / 10, foot)).toBe(true);
    expect(b.stairDown, `${i} ticks on the landing`).toBe(true);
  }
  // A step up is a step up, whatever lies ahead.
  go(2.06, 4.3, foot);
  expect(b.stairDown).toBe(false);
});

it('up two flights with a flat landing between: it goes up all the way, so its corner checks stay', () => {
  const { b, go } = led();
  const up = (y0: number, z0: number) => { for (let i = 1; i <= 34; i++) { go(y0 + i / 17, z0 + i / 10, at(y0 + 2, z0 + 3.4)); expect(b.stairDown).toBe(false); } };
  up(0, 0);
  // Across the landing, the head of the next flight close ahead.
  for (let i = 1; i <= 8; i++) { go(2, 3.4 + i / 10, at(4, 7.6)); expect(b.stairDown, `${i} ticks on the landing`).toBe(false); }
  up(2, 4.2);
});

it('down a flight, then back up from the landing: it is not taken for going down', () => {
  const { b, go } = led();
  for (let i = 1; i <= 34; i++) go(2 - i / 17, i / 10, at(0, 3.4));
  expect(b.stairDown).toBe(true);
  // Turned round on the landing: the head of the flight it came down lies close ahead again.
  for (let i = 1; i <= 8; i++) { go(0, 3.4 + (i % 2) / 10, at(2, 0)); expect(b.stairDown, `${i} ticks after it turned`).toBe(false); }
  for (let i = 1; i <= 10; i++) { go(i / 17, 3.4 - i / 10, at(2, 0)); expect(b.stairDown).toBe(false); }
});

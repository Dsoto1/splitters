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

it('up one flight and straight down the next: it knows it goes down before its first step', () => {
  const b = new BotBrain(1, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, 42) as unknown as Stairs;
  let tick = 100;
  const at = (y: number, z: number, corner: { x: number; y: number; z: number }) => b.onStairs({ tick: tick++, self: { pos: { x: 0, y, z }, grounded: true, climbing: false } }, corner);
  // Up a flight of a stair's slope, 2 m high.
  const head = { x: 0, y: 2, z: 3.4 };
  for (let i = 0; i <= 34; i++) expect(at(i / 17, i / 10, head) || i === 0).toBe(true);
  expect(b.stairDown).toBe(false);
  // On the landing, the foot of the way down close ahead: on stairs all the while, and going down now.
  const foot = { x: 0, y: 0, z: 7.6 };
  for (let i = 1; i <= 8; i++) {
    expect(at(2, 3.4 + i / 10, foot)).toBe(true);
    expect(b.stairDown, `${i} ticks on the landing`).toBe(true);
  }
  // A step up is a step up, whatever lies ahead.
  at(2.06, 4.3, foot);
  expect(b.stairDown).toBe(false);
});

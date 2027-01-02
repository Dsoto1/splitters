import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@tiletrigger/shared';
import { blastReached } from '../src/game/blastCue.ts';
import { SeatPlayer } from '../src/game/seatPlayer.ts';

/** WATER-FIGHT (docs/coordination/2027-01-02-water-fight.md): what the red edge points at when somebody is hurt. */
type Told = { hurtFrom: { x: number; z: number } | null; lastHitBy: { slot: number; from: unknown } | null };
/** A further player of the screen (slot 6), standing at the origin, told of `ev`. */
function told(ev: GameEvent): Told {
  const seat = Object.create(SeatPlayer.prototype) as SeatPlayer;
  Object.defineProperties(seat, {
    slot: { value: 6 },
    modeHud: { value: null },
    seat: { value: { hud: {}, input: null, local: { state: { pos: { x: 0, y: 0, z: 0 } } } } },
    hurtFrom: { value: null, writable: true },
    lastHitBy: { value: null, writable: true },
    jolt: { value: () => {} },
  });
  seat.event(ev);
  return seat as unknown as Told;
}

describe('where a player was hurt from', () => {
  it('a rocket at the other end of the map says nothing to somebody running out of air', () => {
    expect(told({ e: 'explode', s: 1, p: [60, 0, 0], r: 5, w: 'core.rocket' }).hurtFrom).toBeNull();
    expect(told({ e: 'explode', s: 1, p: [0, 30, 0], r: 5, w: 'core.rocket' }).hurtFrom).toBeNull();
  });
  it('a blast that reaches them is pointed at, to its edge and a body beyond', () => {
    expect(told({ e: 'explode', s: 1, p: [5.5, 0, 0], r: 5, w: 'core.rocket' }).hurtFrom).toMatchObject({ x: 5.5, z: 0 });
    expect(blastReached({ x: 3, y: 0.9, z: 4 }, 2.6, { x: 0, y: 0, z: 0 })).toBe(true);
    expect(blastReached({ x: 3, y: 0.9, z: 4 }, 2.4, { x: 0, y: 0, z: 0 })).toBe(false);
  });
  it('a bolt or an arrow that hit them comes from somewhere, and one that hit another does not', () => {
    const bolt = (hit: number | null): GameEvent => ({ e: 'land', s: 1, w: 'core.crossbow', v: 0, from: [9, 1, 2], to: [0, 1, 0], hit });
    expect(told(bolt(6)).hurtFrom).toMatchObject({ x: 9, z: 2 });
    expect(told(bolt(2)).hurtFrom).toBeNull();
  });
  it('a round that flew for a while tells the kill cam who shot and from where', () => {
    expect(told({ e: 'impact', s: 1, w: 'core.rifle', from: [40, 1, 2], to: [0, 1, 0], hit: 6 }).lastHitBy).toMatchObject({ slot: 1, from: { x: 40, y: 1, z: 2 } });
    // (Its shooter has left: nobody's.)
    expect(told({ e: 'impact', s: -1, w: 'core.rifle', from: [40, 1, 2], to: [0, 1, 0], hit: 6 }).lastHitBy).toBeNull();
  });
});

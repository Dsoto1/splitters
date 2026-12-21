import { describe, expect, it } from 'vitest';
import { SNAPSHOT_INTERVAL_TICKS, TICK_RATE, type PlayerSnapshot } from '@tiletrigger/shared';
import { Interpolator } from '../src/game/interpolation.ts';

/**
 * LAGCOMP-ROUND (proto/lagcomp-round, never merges; docs/QUEUE.md, "GPT review requests"): a failing case kept for the
 * finding. The view draws a remote player at a fractional `drawTick`, allowed up to 5 ticks past the newest snapshot;
 * the client stamps its inputs with `Math.round(renderTick)` (session.ts), and the match judges rounds against its
 * per-tick history at that whole tick (match.ts targetsFor). Where the two differ, a round aimed at the drawn body is
 * judged against a body somewhere else.
 */
const SPEED = 5.2; // a run, m/s
const xAt = (tick: number) => (tick / TICK_RATE) * SPEED;
const snap = (tick: number): PlayerSnapshot => ({ s: 1, p: [xAt(tick), 0, 0], yaw: 0, pitch: 0, alive: 1, g: 1, w: 1, pu: 0 }) as unknown as PlayerSnapshot;

/** Worst distance, over 5 s of 60 fps frames, between where the view draws the runner and where the match judges a round fired that frame. */
function worstGap(delay: (tick: number) => number): number {
  const interp = new Interpolator();
  const arrivals: [number, number][] = [];
  for (let tick = 0; tick < TICK_RATE * 6; tick += SNAPSHOT_INTERVAL_TICKS) arrivals.push([tick, (tick / TICK_RATE) * 1000 + 20 + delay(tick)]);
  let next = 0;
  let worst = 0;
  for (let now = 500; now < 5500; now += 1000 / 60) {
    while (next < arrivals.length && arrivals[next]![1] <= now) {
      const [tick, at] = arrivals[next++]!;
      interp.push(tick, [snap(tick)], [], undefined, at);
    }
    const drawn = interp.sample(now)[0]!.x;
    const judged = xAt(Math.round(interp.renderTick(now)));
    worst = Math.max(worst, Math.abs(drawn - judged));
  }
  return worst;
}

// A head is about a quarter of a metre across: a round more than 0.1 m off the drawn head's middle can miss it.
const HALF_HEAD = 0.1;

describe('LAGCOMP-ROUND: a round is judged where the view drew the target', () => {
  it('with snapshots on time (control: passes)', () => {
    expect(worstGap(() => 0)).toBeLessThan(HALF_HEAD);
  });

  it('with a snapshot now and then 120 ms late, as on a busy page or a real network (fails: the view extrapolates, the judging does not)', () => {
    const gap = worstGap((tick) => (tick % TICK_RATE < 8 ? 120 - ((tick % TICK_RATE) / TICK_RATE) * 1000 : 0));
    expect(gap).toBeLessThan(HALF_HEAD);
  });
});

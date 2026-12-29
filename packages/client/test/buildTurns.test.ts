import { describe, expect, it } from 'vitest';
import { BuildTurns } from '../src/game/buildTurns.ts';

/**
 * GPT audit A04a–c (docs/audits/gpt/HITCHES.md): character builds after a stall. The admission rule (one build a
 * frame, one per 16 ms after a frame of 250 ms or more) was inline in GameView's constructor; it moved to
 * buildTurns.ts, then the catch-up was made to follow the page's usual frame time and retired requests stopped taking
 * permits (the audit's asks, below; they failed on the old rule).
 */
async function waiting(n: number, t: BuildTurns) {
  let done = 0;
  for (let i = 0; i < n; i++) void t.turn().then(() => done++);
  return () => done;
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('build admission', () => {
  // Before the fix (GPT reproduced): one frame of 249 ms let 1 of 96 go, 250 ms 15, 527.5 ms 32, 1,000 ms 62,
  // 1,452.6 ms 90, 5,000 ms 96, whatever the frames before it.
  it.each([16, 249, 250, 527.5, 1000, 1452.6, 5000])('in play (60 a second), one frame of %s ms lets one of 96 go', async (gap) => {
    const t = new BuildTurns(0);
    let now = 0;
    for (let i = 0; i < 30; i++) t.frame((now += 16.7));
    const done = await waiting(96, t);
    expect(t.frame(now + gap)).toBe(1);
    await flush();
    expect(done()).toBe(1);
  });

  it.each([
    [300, 18],
    [600, 37],
    [1452.6, 90],
  ])('on a page always slow (CPU-rendered), a frame of %s ms lets %s go (one per 16 ms)', async (gap, n) => {
    const t = new BuildTurns(0);
    let now = 0;
    for (let i = 0; i < 10; i++) t.frame((now += 600));
    await waiting(96, t);
    expect(t.frame(now + gap)).toBe(n);
  });

  it('every waiter is answered: built, or false once its body went', async () => {
    const t = new BuildTurns(0);
    const got: boolean[] = [];
    const gone = { live: true };
    void t.turn(() => gone.live).then((b) => got.push(b));
    void t.turn().then((b) => got.push(b));
    gone.live = false;
    t.frame(16);
    await flush();
    expect(got).toEqual([false, true]);
  });
});

describe('what the audit asks for', () => {
  it('A04a: one long frame in play lets at most a couple of builds go, not one per 16 ms it took', () => {
    const t = new BuildTurns(0);
    void waiting(96, t);
    // A page running at 60 a second, then one 1.45 s stall (Jasper's freeze).
    let now = 0;
    for (let i = 0; i < 60; i++) t.frame((now += 16.7));
    expect(t.frame((now += 1452.6))).toBeLessThanOrEqual(2);
  });

  it('a CPU-rendered page that is always slow still catches up (the reason for the rule)', () => {
    const t = new BuildTurns(0);
    void waiting(96, t);
    let now = 0;
    let n = 0;
    for (let i = 0; i < 10; i++) n += t.frame((now += 600));
    expect(n).toBeGreaterThan(10);
  });

  it('A04c: a request whose body was already retired does not take a live permit', async () => {
    const t = new BuildTurns(0);
    const order: string[] = [];
    // 15 requests retired before their turn (their avatar left), then one live one.
    const retired = { live: false };
    for (let i = 0; i < 15; i++) void t.turn(() => retired.live).then(() => order.push('retired'));
    void t.turn().then(() => order.push('live'));
    t.frame(250);
    await flush();
    // (Before: all 15 retired entries spent the 15 permits, each then built a body only to dispose it, and the live
    // one waited for the next frame.)
    expect(order).toContain('live');
    expect(order.filter((o) => o === 'live')).toHaveLength(1);
  });

  it('VEIL-DRAWS: a moment without a frame lets one go too, and the usual frame time stays what it was', () => {
    const t = new BuildTurns(0);
    void waiting(960, t);
    let now = 0;
    for (let i = 0; i < 10; i++) t.frame((now += 600));
    const left = t.size;
    expect([t.between(), t.between(), t.between()]).toEqual([1, 1, 1]);
    expect(t.size).toBe(left - 3);
    // (Still the slow page it is: the next frame lets several go.)
    expect(t.frame((now += 600))).toBeGreaterThan(1);
  });
});

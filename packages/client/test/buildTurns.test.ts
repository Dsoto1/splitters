import { describe, expect, it } from 'vitest';
import { BuildTurns } from '../src/game/buildTurns.ts';

/**
 * GPT audit A04a–c (docs/audits/gpt/HITCHES.md): character builds after a stall. The admission rule (one build a
 * frame, one per 16 ms after a frame of 250 ms or more) was inline in GameView's constructor; it moved to
 * buildTurns.ts unchanged. The first block pins today's rule (GPT's numbers); the `it.fails` tests are the behaviour
 * the audit asks for, failing until the fix lands (then they become plain `it`).
 */
async function waiting(n: number, t: BuildTurns) {
  let done = 0;
  for (let i = 0; i < n; i++) void t.turn().then(() => done++);
  return () => done;
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('build admission today (A04a: GPT reproduced)', () => {
  it.each([
    [16, 1],
    [249, 1],
    [250, 15],
    [527.5, 32],
    [1000, 62],
    [1452.6, 90],
    [5000, 96],
  ])('one frame of %s ms lets %s of 96 waiting go', async (gap, n) => {
    const t = new BuildTurns(0);
    const done = await waiting(96, t);
    expect(t.frame(gap)).toBe(n);
    await flush();
    expect(done()).toBe(n);
  });

  it('a 1 ms longer frame turns one permit into fifteen', () => {
    const a = new BuildTurns(0);
    const b = new BuildTurns(0);
    void waiting(96, a);
    void waiting(96, b);
    expect([a.frame(249), b.frame(250)]).toEqual([1, 15]);
  });
});

describe('what the audit asks for (failing until the fix)', () => {
  it.fails('A04a: one long frame in play lets at most a couple of builds go, not one per 16 ms it took', () => {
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

  it.fails('A04c: a request whose body was already retired does not take a live permit', async () => {
    const t = new BuildTurns(0);
    const order: string[] = [];
    // 15 requests retired before their turn (their avatar left), then one live one.
    const retired = { live: false };
    for (let i = 0; i < 15; i++) void (t.turn as (alive?: () => boolean) => Promise<void>)(() => retired.live).then(() => order.push('retired'));
    void t.turn().then(() => order.push('live'));
    t.frame(250);
    await flush();
    // Today all 15 retired entries spend the 15 permits (each then builds a body only to dispose it) and the live one
    // waits for the next frame.
    expect(order).toContain('live');
  });
});

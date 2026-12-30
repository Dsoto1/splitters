import { describe, expect, it } from 'vitest';
import { ANIM_SHARE_TINY, EVERY_FRAME, FIRST_GRIP_TURNS, POSES_A_PICTURE, POSE_WAIT_MAX, PoseTurns, StepClock, animStepByShare, onAimLine, outStep } from '../src/game/animLod.ts';

const FAR_STEP = animStepByShare(ANIM_SHARE_TINY / 2);
interface Who {
  d2?: number;
  first?: boolean;
  every?: number;
  turns?: number;
  /** Out of view in these pictures: not asked. */
  away?: (f: number) => boolean;
}

/** Who is posed in each picture: everybody seen long ago (their clocks' times have run out), then all in view from picture 1000 on. */
function pictures(who: Who[], n: number, turns = new PoseTurns(true), step = FAR_STEP): number[][] {
  const clocks = who.map((_, i) => {
    const c = new StepClock(turns);
    c.due(16, 1, step, (i * 37) % 100);
    return c;
  });
  const out: number[][] = [];
  const posed = new Set<number>();
  for (let f = 1000; f < 1000 + n; f++) {
    const now = f * 16;
    out.push(
      who.flatMap((w, i) => {
        if (w.away?.(f - 1000)) return [];
        // (Once in the hands, a gun is no first grip any more.)
        turns.ask(!!w.first, w.d2 ?? 1e4, w.every ?? 1, posed.has(i) ? 1 : w.turns);
        const ran = clocks[i]!.due(now, f, step, (i * 37) % 100, true);
        if (ran) posed.add(i);
        turns.done();
        return ran ? [i] : [];
      }),
    );
  }
  return out;
}

describe('at most so many characters posed in one picture (a new life in a crowd, docs/coordination/2026-12-29-draws-jump)', () => {
  it('35 due at once are posed 12 a picture, the rest in the pictures after', () => {
    const got = pictures(Array.from({ length: 35 }, () => ({})), 4);
    // (In the third one of the first may be due again already, by its own step.)
    for (const g of got) expect(g.length).toBeLessThanOrEqual(POSES_A_PICTURE);
    expect(got.slice(0, 2).map((g) => g.length)).toEqual([POSES_A_PICTURE, POSES_A_PICTURE]);
    expect(new Set(got.slice(0, 3).flat()).size).toBe(35);
  });

  it('without the switch, all in the first picture as before', () => {
    expect(pictures(Array.from({ length: 35 }, () => ({})), 1, new PoseTurns(false))[0]!.length).toBe(35);
  });

  it('whoever must go does, in the first picture and past the cap', () => {
    const got = pictures(Array.from({ length: 40 }, (_, i) => ({ first: i >= 20 })), 1);
    for (let i = 20; i < 40; i++) expect(got[0]).toContain(i);
  });

  it('of those left over the nearest go first, whatever their place in the list', () => {
    const got = pictures(Array.from({ length: 36 }, (_, i) => ({ d2: 1e4 - i })), 3);
    expect([...got[1]!].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => 24 + i));
  });

  it('the latest for its size goes first: a near one of the second-picture band before the far of the twelfth', () => {
    const got = pictures(Array.from({ length: 36 }, (_, i) => ({ d2: i, every: i >= 30 ? 2 : 12 })), 2);
    for (let i = 30; i < 36; i++) expect(got[1]).toContain(i);
  });

  it('nobody waits longer than the most, however many near ones there are in every picture', () => {
    const who = [...Array.from({ length: 20 }, () => ({ first: true })), ...Array.from({ length: 60 }, () => ({}))];
    const turns = new PoseTurns(true);
    const clocks = who.map(() => new StepClock(turns));
    const waited = who.map(() => 0);
    let most = 0;
    for (let f = 1; f < 400; f++) {
      who.forEach((w, i) => {
        turns.ask('first' in w, i, 1);
        const ran = clocks[i]!.due(f * 16, f, EVERY_FRAME);
        turns.done();
        waited[i] = ran ? 0 : waited[i]! + 1;
        most = Math.max(most, waited[i]!);
      });
    }
    expect(most).toBeLessThanOrEqual(POSE_WAIT_MAX);
  });

  it('a wait that ended out of view is forgotten: a crowd seen again later is shared out again, not all overdue', () => {
    const got = pictures(Array.from({ length: 35 }, () => ({ away: (f: number) => f > 0 && f < 50 })), 51);
    expect(got[0]!.length).toBe(POSES_A_PICTURE);
    expect(got[50]!.length).toBeLessThanOrEqual(POSES_A_PICTURE);
  });

  it('one just come out from behind a wall (every picture for once) waits its turn too, and stays due', () => {
    const got = pictures(Array.from({ length: 30 }, () => ({})), 3, new PoseTurns(true), EVERY_FRAME);
    expect(got.map((g) => g.length)).toEqual([12, 12, 12]);
    expect(new Set(got.flat()).size).toBe(30);
  });

  it('hands closing on a gun for the first time take four turns', () => {
    const got = pictures(Array.from({ length: 9 }, () => ({ turns: FIRST_GRIP_TURNS })), 3);
    expect(got.map((g) => g.length)).toEqual([3, 3, 3]);
    expect(new Set(got.flat()).size).toBe(9);
  });

  it('forty first grips at once are spread evenly over the longest wait, not left until all are overdue', () => {
    const turns = new PoseTurns(true);
    const got = pictures(Array.from({ length: 40 }, () => ({ turns: FIRST_GRIP_TURNS })), POSE_WAIT_MAX + 1, turns);
    const seen = new Set<number>();
    const firsts = got.map((g) => g.filter((i) => !seen.has(i) && seen.add(i)).length);
    expect(firsts.reduce((a, b) => a + b, 0)).toBe(40);
    // (Left until overdue, eight or more would fall in the last picture.)
    expect(Math.max(...firsts)).toBeLessThanOrEqual(5);
    expect(turns.stats.most).toBeLessThanOrEqual(2 * POSES_A_PICTURE);
  });

  it('what nobody asked a turn for (your own body, the dead) is never held up', () => {
    const turns = new PoseTurns(true);
    for (let i = 0; i < 50; i++) expect(new StepClock(turns).due(16, 1, EVERY_FRAME)).toBe(true);
  });

  it('knows whom you aim at: near the line of sight, ahead', () => {
    const eye = { x: 0, y: 1.6, z: 0, fx: 0, fy: 0, fz: 1 };
    expect(onAimLine([eye], 0.5, 1, 60)).toBe(true);
    expect(onAimLine([eye], 4, 1, 60)).toBe(false);
    expect(onAimLine([eye], 0, 1, -60)).toBe(false);
    expect(onAimLine([{ ...eye, fz: -1 }, eye], 0, 1, 60)).toBe(true);
  });

  it('out from behind a wall: at once, with the arms and the gun worked out; the fingers afresh only near or aimed at', () => {
    expect(outStep(false)).toMatchObject({ ms: 0, frames: 1, detail: 'cached', smooth: false });
    expect(outStep(true)).toBe(EVERY_FRAME);
  });
});

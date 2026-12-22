import { describe, expect, it } from 'vitest';
import { installFrameClock } from '../../../e2e/frameClock.mjs';

// The e2e page clock (e2e/frameClock.mjs) on a pretend browser: its own clock, timers and frames (one every 16 ms).
// `wait(ms)` lets the browser's time pass.
function browser() {
  let t = 1000;
  let ids = 0;
  const due = new Map();
  let frames = new Map();
  let nextFrame = 1016;
  const set = (fn, ms, repeat) => (due.set(++ids, { fn, at: t + Math.max(0, ms), ms, repeat }), ids);
  const window = {
    setTimeout: (fn, ms = 0) => set(fn, ms, false),
    setInterval: (fn, ms) => set(fn, ms, true),
    clearTimeout: (id) => void due.delete(id),
    clearInterval: (id) => void due.delete(id),
    requestAnimationFrame: (cb) => (frames.set(++ids, cb), ids),
    cancelAnimationFrame: (id) => void frames.delete(id),
  };
  const performance = { now: () => t };
  const Date = { now: () => 500000 + t };
  new Function('window', 'performance', 'Date', `(${installFrameClock})()`)(window, performance, Date);
  const wait = (ms) => {
    const to = t + ms;
    for (;;) {
      const [id, next] = [...due].sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0] ?? [];
      const at = Math.min(next?.at ?? Infinity, nextFrame);
      if (at > to) break;
      t = at;
      if (next && next.at === at) {
        if (next.repeat) next.at += next.ms;
        else due.delete(id);
        next.fn();
      } else {
        const now = frames;
        frames = new Map();
        nextFrame += 16;
        for (const cb of now.values()) cb(t);
      }
    }
    t = to;
  };
  return { window, performance, Date, wait, clock: window.__frameClock };
}

describe('the e2e frame clock', () => {
  it("passes the browser's time straight through until it is frozen, then moves only by steps", () => {
    const b = browser();
    const ran = [];
    b.window.setTimeout(() => ran.push(b.performance.now()), 30);
    b.wait(20);
    expect(b.performance.now()).toBe(1020);
    b.clock.freeze();
    b.wait(500);
    expect([b.performance.now(), b.Date.now(), ran]).toEqual([1020, 501020, []]);
    b.clock.step(10);
    expect([b.performance.now(), ran]).toEqual([1030, [1030]]);
  });

  it("resumed, the page's time carries on from where it stands, at the browser's pace", () => {
    const b = browser();
    b.clock.freeze();
    b.clock.step(100);
    b.wait(5000);
    b.clock.resume();
    expect([b.clock.frozen, b.performance.now(), b.Date.now()]).toEqual([false, 1100, 501100]);
    b.wait(40);
    expect([b.performance.now(), b.clock.now(), b.Date.now()]).toEqual([1140, 1140, 501140]);
  });

  it('resumed, a waiting timer runs after what was left of its wait, a repeating one on its own beat', () => {
    const b = browser();
    const once = [];
    const beat = [];
    b.clock.freeze();
    b.window.setTimeout(() => once.push(b.performance.now()), 50);
    b.window.setInterval(() => beat.push(b.performance.now()), 40);
    b.clock.step(30);
    b.wait(700);
    b.clock.resume();
    b.wait(100);
    expect([once, beat]).toEqual([[1050], [1040, 1080, 1120]]);
  });

  it("resumed, a waiting frame callback comes with the browser's next frame, in the page's time", () => {
    const b = browser();
    const drawn = [];
    const loop = (ts) => {
      drawn.push([ts, b.performance.now()]);
      b.window.requestAnimationFrame(loop);
    };
    b.clock.freeze();
    b.window.requestAnimationFrame(loop);
    b.clock.step(10);
    b.wait(320);
    expect(drawn).toHaveLength(1);
    b.clock.resume();
    b.wait(48);
    expect(drawn).toHaveLength(4);
    for (const [ts, now] of drawn) expect(ts).toBe(now);
  });

  it('a timer or frame cleared while frozen, or after, stays cleared; a repeating one clears itself', () => {
    const b = browser();
    const ran = [];
    b.clock.freeze();
    const [one, two] = [20, 20].map((ms, i) => b.window.setTimeout(() => ran.push(i), ms));
    const frame = b.window.requestAnimationFrame(() => ran.push('frame'));
    let beats = 0;
    const beat = b.window.setInterval(() => ++beats === 2 && b.window.clearInterval(beat), 25);
    b.clock.step(5);
    b.window.requestAnimationFrame(() => ran.push('kept'));
    const late = b.window.requestAnimationFrame(() => ran.push('late'));
    b.window.clearTimeout(one);
    b.clock.resume();
    b.window.clearTimeout(two);
    b.window.cancelAnimationFrame(late);
    b.wait(300);
    expect([ran, beats, frame > 0]).toEqual([['frame', 'kept'], 2, true]);
  });

  it('freezes again after a resume, and resumes again: no jump, no timer lost or run twice', () => {
    const b = browser();
    const beat = [];
    b.clock.freeze();
    b.window.setInterval(() => beat.push(b.performance.now()), 40);
    b.clock.step(30);
    b.clock.resume();
    b.wait(5);
    b.clock.freeze();
    b.wait(1000);
    expect([b.performance.now(), beat]).toEqual([1035, []]);
    b.clock.step(10);
    b.clock.resume();
    b.wait(40);
    expect([b.performance.now(), beat]).toEqual([1085, [1040, 1080]]);
  });

  it("keeps what the page's timers throw after a resume", () => {
    const b = browser();
    b.clock.freeze();
    b.window.setTimeout(() => { throw new Error('after'); }, 5);
    b.clock.resume();
    b.clock.resume();
    b.wait(20);
    expect(b.clock.errors).toHaveLength(1);
    expect(b.clock.errors[0]).toMatch(/after/);
  });
});

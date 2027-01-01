import { readFileSync } from 'node:fs';
// The flicker check's measure (e2e/flicker.mjs): WCAG 2.3.1's general and red flash thresholds on synthetic frames.
import { describe, expect, it } from 'vitest';
import { FLICKER_LIMITS, WHITE_AREAS, WHITE_LEVELS, WHITE_LIMITS, analyseFrames, areaChange, frameStats, luminance, mostInWindow, oneChange, oneChangeByView, redness, transitionsOf, whiteFaults, whiteLine } from '../../../e2e/flicker.mjs';

const W = 40;
const H = 20;
const FPS = 30;

/** A frame painted by `paint(x, y) → [r, g, b]`, RGBA. */
function frame(paint) {
  const px = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = paint(x, y);
      px.set([r, g, b, 255], (y * W + x) * 4);
    }
  }
  return { px, w: W, h: H };
}
/** `seconds` of frames, frame i painted by `paint(i, x, y)`. */
const clip = (seconds, paint) => Array.from({ length: Math.round(seconds * FPS) }, (_, i) => frame((x, y) => paint(i, x, y)));
const grey = (v) => [v, v, v];
/** The left `share` of the screen (by columns). */
const left = (share) => (x) => x < W * share;

describe('the flicker measure', () => {
  it('reads relative luminance and red saturation like WCAG', () => {
    expect(luminance(0, 0, 0)).toBe(0);
    expect(luminance(255, 255, 255)).toBeCloseTo(1, 6);
    expect(luminance(128, 128, 128)).toBeCloseTo(0.2158, 3);
    expect(redness(255, 0, 0)).toBeCloseTo(320, 3);
    // Orange is not saturated red; neither is a dull brick red.
    expect(redness(255, 140, 0)).toBe(0);
    expect(redness(140, 60, 50)).toBe(0);
    expect(redness(200, 0, 0)).toBeGreaterThan(FLICKER_LIMITS.redDelta);
  });

  it('takes the change a quarter of the screen made', () => {
    const a = new Float32Array(100);
    const b = new Float32Array(100).map((_, i) => (i < 30 ? 0.5 : 0));
    expect(areaChange(a, b, 0.25)).toBeCloseTo(0.5, 2);
    // Only 20 % of it changed: no quarter of the screen moved.
    const c = new Float32Array(100).map((_, i) => (i < 20 ? 0.5 : 0));
    expect(areaChange(a, c, 0.25)).toBe(0);
    expect(areaChange(b, a, 0.25)).toBeCloseTo(-0.5, 2);
  });

  it('counts a slow change as one transition, and pairs of them as flashes', () => {
    // 0.03 a frame upwards for 5 frames, then down the same way: two transitions.
    const t = transitionsOf([0.03, 0.03, 0.03, 0.03, 0.03, -0.03, -0.03, -0.03, -0.03, -0.03], 0.1, FPS);
    expect(t.map((x) => x.dir)).toEqual([1, -1]);
    expect(t[0].frames).toBe(4);
    // Noise never adds up.
    expect(transitionsOf([0.02, -0.02, 0.02, -0.02, 0.02, -0.02], 0.1, FPS)).toEqual([]);
    expect(mostInWindow([{ t: 0 }, { t: 0.2 }, { t: 0.5 }, { t: 0.99 }, { t: 1.4 }])).toBe(4);
  });

  it('a steady picture passes', () => {
    const r = analyseFrames(clip(2, () => grey(90)), FPS);
    expect(r.pass).toBe(true);
    expect(r.transitions).toEqual([]);
  });

  it('a full-screen strobe fails; the same strobe on a fifth of the screen passes', () => {
    // Black and white, swapping every 3 frames (5 flashes a second).
    const strobe = (on) => (i, x) => (on(x) && Math.floor(i / 3) % 2 ? grey(255) : grey(10));
    const full = analyseFrames(clip(2, strobe(() => true)), FPS);
    expect(full.pass).toBe(false);
    expect(full.perSecond).toBeGreaterThan(FLICKER_LIMITS.maxTransitions);
    expect(full.reasons[0]).toMatch(/luminance transitions/);
    const small = analyseFrames(clip(2, strobe(left(0.2))), FPS);
    expect(small.pass).toBe(true);
    expect(small.transitions).toEqual([]);
    const third = analyseFrames(clip(2, strobe(left(0.3))), FPS);
    expect(third.pass).toBe(false);
    // WCAG's own area (a quarter of a 10° field) sees the small strobe: reported, not judged.
    expect(small.fieldPerSecond).toBeGreaterThan(FLICKER_LIMITS.maxTransitions);
    expect(analyseFrames(clip(2, () => grey(90)), FPS).fieldPerSecond).toBe(0);
  });

  it('a slow pulse passes (two transitions a second), and so do flashes between bright states', () => {
    const pulse = analyseFrames(clip(3, (i) => grey(Math.round(110 + 90 * Math.cos((2 * Math.PI * i) / FPS)))), FPS);
    expect(pulse.perSecond).toBeLessThanOrEqual(3);
    expect(pulse.pass).toBe(true);
    // Light grey to white: the darker state is above 0.8, not a flash.
    const bright = analyseFrames(clip(2, (i) => grey(Math.floor(i / 3) % 2 ? 255 : 235)), FPS);
    expect(luminance(235, 235, 235)).toBeGreaterThan(FLICKER_LIMITS.darkMax);
    expect(bright.transitions).toEqual([]);
  });

  it('a flash eased in over a few frames still counts when it comes and goes fast', () => {
    // Up over 3 frames, down over 3, 5 times a second.
    const eased = analyseFrames(clip(2, (i) => grey(Math.round(20 + 150 * Math.min(1, (i % 6) / 3, (6 - (i % 6)) / 3)))), FPS);
    expect(eased.pass).toBe(false);
  });

  it('a quarter of the screen turning saturated red fails at once; a dull red tint or a slow red pulse does not', () => {
    const snap = analyseFrames(clip(1, (i, x) => (i >= 10 && i < 14 && left(0.4)(x) ? [210, 0, 0] : grey(30))), FPS);
    expect(snap.pass).toBe(false);
    expect(snap.red.onsets.length).toBe(1);
    expect(snap.reasons.some((r) => /red flash/.test(r))).toBe(true);
    const dull = analyseFrames(clip(1, (i, x) => (i >= 10 && i < 14 && left(0.4)(x) ? [120, 52, 46] : grey(30))), FPS);
    expect(dull.red.onsets).toEqual([]);
    expect(dull.red.maxArea).toBe(0);
    // A red room pulsing gently once a second, never far from red.
    const slow = analyseFrames(clip(3, (i) => [Math.round(150 + 50 * Math.cos((2 * Math.PI * i) / FPS)), 0, 0]), FPS);
    expect(slow.red.onsets).toEqual([]);
    expect(slow.pass).toBe(true);
  });
});

describe("one white-out's measure", () => {
  const of = (frames) => oneChange(frames.map((f) => frameStats(f.px, f.w, f.h)), FPS);
  const white = (seconds, from = 40, where = () => true) => clip(2, (i, x, y) => grey(where(x, y) && i >= 20 && i < 20 + seconds * FPS ? 255 : from));

  it('sees one of 0.1 s and one of 1 s, from day and from night, over the whole screen and over one of two views', () => {
    for (const seconds of [0.1, 1]) for (const from of [10, 120]) {
      const r = of(white(seconds, from));
      expect(r.up.by.every((b) => b.change > 0.75 && b.to > 0.99)).toBe(true);
      expect(r.up.share).toEqual(WHITE_LEVELS.map(() => 1));
      expect(r.down.share).toEqual(WHITE_LEVELS.map(() => 1));
      expect(r.up.at).toBe(20);
      const half = of(white(seconds, from, (_x, y) => y < H / 2));
      expect(half.up.share).toEqual(WHITE_LEVELS.map(() => 0.5));
      expect(half.up.by.map((b) => b.change > 0.7)).toEqual(WHITE_AREAS.map((a) => a <= 0.5));
      // The rule on flashes a second lets each of them through.
      expect(analyseFrames(white(seconds, from), FPS).pass).toBe(true);
    }
  });

  it('counts a brightening eased in within a quarter of a second whole, and a slow one only in part', () => {
    const ease = (seconds) => of(clip(2, (i) => grey(Math.round(255 * Math.min(1, Math.max(0, (i - 5) / (seconds * FPS))))))).up.by[1].change;
    expect(ease(0.2)).toBeGreaterThan(0.99);
    expect(ease(1.5)).toBeLessThan(0.5);
  });

  it('sees a white-out in one of two and of four views whole, and which view it was in no matter', () => {
    const stats = (frames) => frames.map((f) => frameStats(f.px, f.w, f.h));
    const four = [[0, 0, 20, 10], [20, 0, 20, 10], [0, 10, 20, 10], [20, 10, 20, 10]];
    for (const [x0, y0] of four) {
      const s = stats(white(0.1, 10, (x, y) => x >= x0 && x < x0 + 20 && y >= y0 && y < y0 + 10));
      expect(oneChange(s, FPS).up.by[2].change).toBe(0);
      const r = oneChangeByView(s, FPS, four);
      expect(r.up.by[2].change).toBeGreaterThan(0.95);
      expect(r.up.share).toEqual(WHITE_LEVELS.map(() => 1));
      expect(r.up.at).toBe(20);
      // Two views, one above the other: half of one.
      expect(oneChangeByView(s, FPS, [[0, 0, 40, 10], [0, 10, 40, 10]]).up.share[0]).toBe(0.5);
    }
    const s = stats(white(0.1));
    expect(oneChangeByView(s, FPS)).toMatchObject(oneChange(s, FPS));
  });

  it('a steady picture has none; the line in the log reads back', () => {
    const r = of(clip(1, () => grey(90)));
    expect(r.up.by.every((b) => b.change === 0)).toBe(true);
    const line = whiteLine('rocket', 2, true, of(white(0.1)));
    expect(line).not.toContain('\n');
    expect(JSON.parse(line.replace('FLICKER-WHITE ', ''))).toMatchObject({ name: 'rocket', seats: 2, calm: true, up: { share: WHITE_LEVELS.map(() => 1), at: 20 } });
  });
});

describe('one white-out, judged (Reduce flashing on, each player\'s own view)', () => {
  const stats = (frames) => frames.map((f) => frameStats(f.px, f.w, f.h));
  // The sRGB grey of a luminance.
  const lum = (v) => { let c = 0; while (c < 255 && luminance(c, c, c) < v) c++; return grey(c); };
  const pulse = (from, to, seconds, where = () => true) => stats(clip(2, (i, x, y) => lum(where(x, y) && i >= 20 && i < 20 + seconds * FPS ? to : from)));
  const bottom = (_x, y) => y >= H / 2;
  const views = [[0, 0, W, H / 2], [0, H / 2, W, H / 2]];

  it('a white-out of 0.1 s or 1 s fails, by day and by night, in one view and in one of two', () => {
    for (const seconds of [0.1, 1]) for (const from of [0.004, 0.2]) {
      const one = whiteFaults('made up', oneChangeByView(pulse(from, 1, seconds), FPS));
      expect(one.some((f) => f.startsWith('A:'))).toBe(true);
      expect(one[0]).toContain('made up');
      const two = whiteFaults('made up', oneChangeByView(pulse(from, 1, seconds, bottom), FPS, views));
      expect(two.some((f) => f.startsWith('A:') && f.includes('view 2'))).toBe(true);
      expect(two.some((f) => f.includes('view 1'))).toBe(false);
    }
  });

  it('A: half a view by 0.4 or more to 0.7 or brighter; less of it, or less bright, passes', () => {
    const part = (n) => (x) => x < n;
    expect(whiteFaults('m', oneChangeByView(pulse(0.1, 0.8, 0.5, part(W / 2)), FPS)).map((f) => f[0])).toEqual(['A', 'A']);
    expect(whiteFaults('m', oneChangeByView(pulse(0.1, 0.8, 0.5, part(W / 2 - 2)), FPS))).toEqual([]);
    expect(whiteFaults('m', oneChangeByView(pulse(0.1, 0.65, 0.5, part(W / 2)), FPS))).toEqual([]);
  });

  it('B: a wide fade to half brightness, never near white, fails; a narrower or a slow one passes', () => {
    const fade = (seconds, where = () => true) => stats(clip(4, (i, x, y) => lum(where(x, y) ? 0.05 + 0.45 * Math.min(1, i / (seconds * FPS)) : 0.05)));
    const quick = whiteFaults('m', oneChangeByView(fade(0.2), FPS));
    expect(quick.map((f) => f[0])).toEqual(['B']);
    expect(quick[0]).toContain('brightening');
    expect(whiteFaults('m', oneChangeByView(fade(0.2, (x) => x < W * 0.7), FPS))).toEqual([]);
    expect(whiteFaults('m', oneChangeByView(fade(3), FPS))).toEqual([]);
  });

  it('every moment of the check as measured on 26 December 2026 passes, with room', () => {
    const lines = readFileSync(new URL('./fixtures/flicker-white-20261226.txt', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l.replace('FLICKER-WHITE ', '')));
    expect(lines.length).toBe(66);
    for (const l of lines) for (const o of Object.values(l.view ?? { up: l.up, down: l.down })) {
      expect(l.calm).toBe(true);
      expect(o.share[3]).toBeLessThan(WHITE_LIMITS.a.area / 10);
      expect(o.by[2][0]).toBeLessThan(WHITE_LIMITS.b.change / 10);
    }
  });
});

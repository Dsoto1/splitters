// The flicker check's measure (e2e/flicker.mjs): WCAG 2.3.1's general and red flash thresholds on synthetic frames.
import { describe, expect, it } from 'vitest';
import { FLICKER_LIMITS, analyseFrames, areaChange, fieldStarts, luminance, mostInWindow, redness, transitionsOf } from '../../../e2e/flicker.mjs';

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

  it('a full-screen strobe fails; the same strobe on a fifth of the screen fails in its 10° field, not over the screen', () => {
    // Black and white, swapping every 3 frames (5 flashes a second).
    const strobe = (on) => (i, x) => (on(x) && Math.floor(i / 3) % 2 ? grey(255) : grey(10));
    const full = analyseFrames(clip(2, strobe(() => true)), FPS);
    expect(full.pass).toBe(false);
    expect(full.perSecond).toBeGreaterThan(FLICKER_LIMITS.maxTransitions);
    expect(full.reasons[0]).toMatch(/luminance transitions/);
    const small = analyseFrames(clip(2, strobe(left(0.2))), FPS);
    expect(small.transitions).toEqual([]);
    expect(small.perSecond).toBe(0);
    // (Until 2026-12-20 the field was reported, not judged, and this passed: FLICK-gate.)
    expect(small.pass).toBe(false);
    expect(small.reasons).toEqual([expect.stringMatching(/within a 10° field/)]);
    const third = analyseFrames(clip(2, strobe(left(0.3))), FPS);
    expect(third.pass).toBe(false);
    // WCAG's own area (a quarter of a 10° field) sees the small strobe.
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

// FLICK-gate (docs/perf/2026-12-20-flick-dim-field.md): WCAG 2.3.1 counts a flash over a quarter of any 10° field, not
// only of the screen. A fast blink confined to a small part of the screen is a flash there, white or red. Test-only
// fixtures: no shipped effect is drawn here.
describe('the flicker measure in a 10° field (a third of the screen each way)', () => {
  /** A box `[x, y, w, h]` (fractions of the screen) blinking at 10 Hz (on 2 frames, off 1, at 30 fps) over a dark scene. */
  const blink = (box, on) => (i, x, y) => (Math.floor((i * 20) / FPS) % 2 === 0 && x >= box[0] * W && x < (box[0] + box[2]) * W && y >= box[1] * H && y < (box[1] + box[3]) * H ? on : grey(20));
  /** 5 % of the screen at its top left: about half of one 10° field, under a quarter of the screen. */
  const fivePercent = [0, 0, 0.2, 0.25];

  it('a 10 Hz white blink over 5 % of the screen fails in its field', () => {
    const r = analyseFrames(clip(2, blink(fivePercent, grey(255))), FPS);
    expect(r.perSecond).toBe(0); // a quarter of the screen never changed
    expect(r.fieldPerSecond).toBeGreaterThan(FLICKER_LIMITS.maxTransitions);
    expect(r.pass).toBe(false);
    expect(r.reasons.some((x) => /10° field/.test(x) && /luminance/.test(x))).toBe(true);
  });

  it('a 10 Hz saturated-red blink over 5 % of the screen fails in its field, as red', () => {
    const r = analyseFrames(clip(2, blink(fivePercent, [255, 0, 0])), FPS);
    expect(r.red.perSecond).toBe(0); // red over a quarter of the screen: none
    expect(r.red.onsets).toEqual([]);
    expect(r.red.fieldPerSecond).toBeGreaterThan(FLICKER_LIMITS.maxTransitions);
    expect(r.pass).toBe(false);
    expect(r.reasons.some((x) => /10° field/.test(x) && /red/.test(x))).toBe(true);
  });

  it('the same box steady, blinking slowly, or too small for a quarter of any field passes', () => {
    const steady = analyseFrames(clip(2, (i, x, y) => (x < 0.2 * W && y < 0.25 * H ? grey(255) : grey(20))), FPS);
    expect(steady.pass).toBe(true);
    expect(steady.fieldPerSecond).toBe(0);
    // Once a second (two transitions a second): within the limit in any field.
    const slow = analyseFrames(clip(3, (i, x, y) => ((i % FPS) < FPS / 2 && x < 0.2 * W && y < 0.25 * H ? grey(255) : grey(20))), FPS);
    expect(slow.fieldPerSecond).toBeLessThanOrEqual(FLICKER_LIMITS.maxTransitions);
    expect(slow.pass).toBe(true);
    // One pixel in four of a field's quarter: no quarter of any field changes.
    const speck = analyseFrames(clip(2, blink([0, 0, 0.05, 0.1], grey(255))), FPS);
    expect(speck.fieldPerSecond).toBe(0);
    expect(speck.pass).toBe(true);
  });

  it('between bright states, in a field, is still not a flash', () => {
    const bright = analyseFrames(clip(2, (i, x, y) => (x < 0.2 * W && y < 0.25 * H ? grey(Math.floor((i * 20) / FPS) % 2 ? 235 : 255) : grey(20))), FPS);
    expect(bright.fieldPerSecond).toBe(0);
    expect(bright.pass).toBe(true);
  });
});

// FLICK-edge (GPT, FLICK-dim coverage gap): the capture is 160 × 90, so a field is 53 × 30 stepped by 27 and 15. Stepped
// from the left only, the fields started at 0, 27, 54 and 81 and the last 26 columns (134–159) were in none of them:
// a flash at the right edge went unseen. The last position on each axis now sits flush with the edge.
describe('the flicker measure in a 10° field reaches every edge of the capture', () => {
  const CW = 160;
  const CH = 90;
  /** `seconds` of CW × CH frames: a `pw × ph` patch at (`px`, `py`) blinking at 10 Hz in `on`, or held steady. */
  const patch = (px0, py0, pw, ph, on, steady = false) =>
    Array.from({ length: 2 * FPS }, (_, i) => {
      const lit = steady || Math.floor((i * 20) / FPS) % 2 === 0;
      const px = new Uint8Array(CW * CH * 4);
      for (let y = 0; y < CH; y++) {
        for (let x = 0; x < CW; x++) {
          const c = lit && x >= px0 && x < px0 + pw && y >= py0 && y < py0 + ph ? on : grey(20);
          px.set([c[0], c[1], c[2], 255], (y * CW + x) * 4);
        }
      }
      return { px, w: CW, h: CH };
    });

  for (const [name, on] of [['white', grey(255)], ['saturated red', [255, 0, 0]]]) {
    it(`a 10 Hz ${name} patch reads the same at the left edge, the right edge and the bottom right corner`, () => {
      const at = (x, y) => analyseFrames(patch(x, y, 24, 30, on), FPS);
      const read = (r) => (on[1] === 0 ? r.red.fieldPerSecond : r.fieldPerSecond);
      const leftEdge = at(0, 0);
      expect(read(leftEdge)).toBeGreaterThan(FLICKER_LIMITS.maxTransitions);
      expect(leftEdge.pass).toBe(false);
      for (const r of [at(CW - 24, 0), at(CW - 24, CH - 30)]) {
        expect(read(r)).toBe(read(leftEdge));
        expect(r.pass).toBe(false);
        expect(r.reasons.some((x) => /10° field/.test(x))).toBe(true);
      }
    });
  }

  it('fields start every half a field and the last one sits flush with each edge', () => {
    expect(fieldStarts(160, 53)).toEqual([0, 27, 54, 81, 107]);
    expect(fieldStarts(90, 30)).toEqual([0, 15, 30, 45, 60]);
    expect(fieldStarts(40, 13)).toEqual([0, 7, 14, 21, 27]);
  });

  it('the same patch held steady at either edge passes', () => {
    for (const x of [0, CW - 24]) {
      const r = analyseFrames(patch(x, 0, 24, 30, grey(255), true), FPS);
      expect(r.fieldPerSecond).toBe(0);
      expect(r.red.fieldPerSecond).toBe(0);
      expect(r.pass).toBe(true);
    }
  });
});

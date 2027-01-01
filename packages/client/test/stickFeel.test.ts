// The right stick's feel (game/stickFeel.ts): Classic turns exactly as before; Quick goes the way the stick points, is
// fine near the centre and turns round quicker.
import { describe, expect, it } from 'vitest';
import { QUICK, STICK_FEEL_DEFAULT, StickTurn, stickFeelOf, type StickFeel } from '../src/game/stickFeel.ts';

const DEG = 180 / Math.PI;
const DT = 1 / 60;
const once = (feel: StickFeel, x: number, y = 0, aiming = false) => {
  const r = new StickTurn().rate(feel, x, y, 0.15, DT, aiming);
  return { x: r.x * DEG, y: r.y * DEG };
};
/** Seconds of the stick held fully right until the view has turned `deg`. */
const time = (feel: StickFeel, deg: number, aiming = false) => {
  const s = new StickTurn();
  let [t, a] = [0, 0];
  for (; a < deg; t += 0.001) a += s.rate(feel, 1, 0, 0.15, 0.001, aiming).x * DEG * 0.001;
  return t;
};

describe('the stick feel', () => {
  it('Classic is today’s, and what plays for whoever has not chosen', () => {
    expect(STICK_FEEL_DEFAULT).toBe('classic');
    expect([undefined, null, 'x', 1].map(stickFeelOf)).toEqual(['classic', 'classic', 'classic', 'classic']);
    expect(stickFeelOf('quick')).toBe('quick');
    for (const [x, y] of [[1, 0], [0.5, -0.3], [-0.7, 0.7], [0.1, 1], [0.14, 0.14]] as const) {
      const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.15) / 0.85));
      const r = new StickTurn().rate('classic', x, y, 0.15, DT, false);
      expect(r.x).toBeCloseTo(dz(x) * Math.abs(dz(x)) * 3.4, 12);
      expect(r.y).toBeCloseTo(dz(y) * Math.abs(dz(y)) * 3.4 * 0.7, 12);
    }
    expect(time('classic', 180)).toBeCloseTo(0.92, 1);
  });

  it('Quick: the view goes the way the stick points, and a corner is as quick as a side', () => {
    for (const a of [5, 15, 30, 45, 60]) {
      const r = once('quick', Math.cos(a / DEG), Math.sin(a / DEG));
      // (Up and down is slower by QUICK.rise at every angle, and nothing else bends it.)
      expect(Math.atan2(r.y / QUICK.rise, r.x) * DEG).toBeCloseTo(a, 6);
    }
    const [side, corner] = [once('quick', 1).x, once('quick', Math.SQRT1_2, Math.SQRT1_2)];
    expect(Math.hypot(corner.x, corner.y / QUICK.rise)).toBeCloseTo(side, 6);
    // Nothing inside the dead zone, whichever way; and it begins from nothing at its edge.
    expect(once('quick', 0.1, 0.1)).toEqual({ x: 0, y: 0 });
    expect(once('quick', 0.16).x).toBeLessThan(0.1);
  });

  it('Quick: faster the further it is pushed, no jump, and full before the very end', () => {
    let last = 0;
    for (let v = 0.15; v <= 0.95; v += 0.01) {
      const x = once('quick', v).x;
      expect(x).toBeGreaterThanOrEqual(last);
      expect(x - last).toBeLessThan(8);
      last = x;
    }
    expect(once('quick', 0.97).x).toBeCloseTo(230, 6);
  });

  it('Quick: held at the rim it speeds up for a half turn, never while aiming, and forgets it once let go', () => {
    expect(time('quick', 180)).toBeLessThan(0.65);
    expect(time('quick', 90)).toBeLessThan(0.4);
    expect(time('quick', 180, true)).toBeCloseTo(180 / 230, 2);
    const s = new StickTurn();
    const go = (x: number, y: number, n: number, aiming = false) => {
      let r = { x: 0, y: 0 };
      for (let i = 0; i < n; i++) r = s.rate('quick', x, y, 0.15, DT, aiming);
      return Math.round(r.x * DEG);
    };
    expect(go(1, 0, 60)).toBe(360);
    expect(go(0.9, 0, 1)).toBeLessThan(230);
    expect(go(1, 0, 1)).toBe(230);
    expect(go(1, 0, 60)).toBe(360);
    expect(go(1, 0, 1, true)).toBe(230);
    // Straight up it stays as quick as it was.
    const up = new StickTurn();
    let r = { x: 0, y: 0 };
    for (let i = 0; i < 60; i++) r = up.rate('quick', 0, -1, 0.15, DT, false);
    expect(r.y * DEG).toBeCloseTo(-230 * QUICK.rise, 6);
  });
});

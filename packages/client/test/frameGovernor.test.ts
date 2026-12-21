import { describe, expect, it } from 'vitest';
import { CALM_MAX_MS, CALM_MS, FrameGovernor, LEVEL_STEP, frameBudgetMs, governed } from '../src/game/frameGovernor.ts';

/** Run `seconds` of frames `frameMs` apart (the budget 16.7 ms) from `t0`; returns the time after. */
function run(g: FrameGovernor, t0: number, seconds: number, frameMs: number | ((t: number) => number), budget = frameBudgetMs(60)): number {
  let t = t0;
  const end = t0 + seconds * 1000;
  while (t < end) {
    const dt = typeof frameMs === 'number' ? frameMs : frameMs(t);
    t += dt;
    g.frame(t, dt, budget);
  }
  return t;
}

describe('the frame governor (big battles)', () => {
  it('judges against the frame cap, at most 60 fps', () => {
    expect(frameBudgetMs(60)).toBeCloseTo(16.67, 1);
    expect(frameBudgetMs(0)).toBeCloseTo(16.67, 1);
    expect(frameBudgetMs(120)).toBeCloseTo(16.67, 1);
    expect(frameBudgetMs(30)).toBeCloseTo(33.3, 1);
  });

  it('cuts nothing while frames are on time, vsync jitter included', () => {
    const g = new FrameGovernor();
    run(g, 0, 60, (t) => 16.7 + Math.sin(t) * 2.5);
    expect(g.target).toBe(0);
    expect(g.level).toBe(0);
  });

  it('steps up a quarter after a second of late frames, and eases there', () => {
    const g = new FrameGovernor();
    let t = run(g, 0, 1.15, 33.3);
    expect(g.target).toBe(LEVEL_STEP);
    expect(g.level).toBeLessThan(LEVEL_STEP);
    t = run(g, t, 0.4, 33.3);
    expect(g.level).toBeGreaterThan(0.1);
    // Late frames go on: it climbs to the full level and no further.
    run(g, t, 10, 33.3);
    expect(g.target).toBe(1);
    expect(g.level).toBe(1);
  });

  it('a single hitch, a hidden tab or a load never moves it', () => {
    const g = new FrameGovernor();
    let t = run(g, 0, 5, 16.7);
    t += 80;
    g.frame(t, 80, frameBudgetMs(60));
    t = run(g, t, 5, 16.7);
    t += 4000;
    g.frame(t, 4000, frameBudgetMs(60));
    run(g, t, 5, 16.7);
    expect(g.target).toBe(0);
  });

  it('gives the work back after a calm spell, a step at a time', () => {
    const g = new FrameGovernor();
    let t = run(g, 0, 10, 33.3);
    expect(g.target).toBe(1);
    t = run(g, t, CALM_MS / 1000 + 1.1, 16.7);
    expect(g.target).toBe(1 - LEVEL_STEP);
    run(g, t, 30, 16.7);
    expect(g.target).toBe(0);
    expect(g.level).toBe(0);
  });

  it("doesn't swing on a machine at the edge: a step down that goes late waits longer next time", () => {
    const g = new FrameGovernor();
    // Fast at a level of 0.5 or more, late below it.
    const at = () => (g.target >= 0.5 ? 16.7 : 33.3);
    let t = run(g, 0, 3, at);
    expect(g.target).toBe(0.5);
    const swings = (seconds: number) => {
      const before = g.downs;
      t = run(g, t, seconds, at);
      return g.downs - before;
    };
    // At most one try a calm spell, the spell doubling to its cap: few tries in two minutes.
    expect(swings(120)).toBeLessThanOrEqual(Math.ceil(120000 / CALM_MAX_MS) + 3);
    // And most of the time it sits where frames are on time.
    let onTime = 0;
    let n = 0;
    t = run(g, t, 60, () => {
      n++;
      if (g.target >= 0.5) onTime++;
      return at();
    });
    expect(onTime / n).toBeGreaterThan(0.85);
  });

  it('holds a level when told to (tests, measuring)', () => {
    const g = new FrameGovernor();
    g.held = 0;
    run(g, 0, 10, 50);
    expect(g.level).toBe(0);
    g.held = 0.75;
    g.reset();
    run(g, 0, 10, 16.7);
    expect(g.level).toBe(0.75);
  });

  it('takes the knob\'s cut off in proportion to the level', () => {
    expect(governed(30, 0.4, 0)).toBe(30);
    expect(governed(30, 0.4, 1)).toBeCloseTo(18);
    expect(governed(30, 0.4, 0.5)).toBeCloseTo(24);
  });
});

describe("the governor's knobs cut only what the player can't see", () => {
  it('keeps near characters at their full animation detail, slows far ones a rung', async () => {
    const { governedShare } = await import('../src/game/frameGovernor.ts');
    const { ANIM_SHARE_FINE, animStepByShare } = await import('../src/game/animLod.ts');
    expect(governedShare(0.3, 1)).toBe(0.3);
    expect(governedShare(ANIM_SHARE_FINE, 1)).toBe(ANIM_SHARE_FINE);
    expect(governedShare(0.05, 0)).toBe(0.05);
    // 20 m (0.056): every second frame instead of every frame... never slower than two rungs.
    expect(animStepByShare(governedShare(0.056, 1)).frames).toBeGreaterThan(animStepByShare(0.056).frames);
    expect(animStepByShare(governedShare(0.056, 1)).frames).toBeLessThanOrEqual(3);
  });

  it('casts fewer far shadows, never fewer than four', async () => {
    const { governedShadowCharacters } = await import('../src/game/frameGovernor.ts');
    expect(governedShadowCharacters(12, 0)).toBe(12);
    expect(governedShadowCharacters(12, 1)).toBe(6);
    expect(governedShadowCharacters(6, 1)).toBe(4);
    expect(governedShadowCharacters(3, 1)).toBe(3);
  });

  it("throws every spark of a hit within 15 m, fewer of a far one's", async () => {
    const { governedBits, GOVERN_NEAR } = await import('../src/game/frameGovernor.ts');
    const eye = { x: 0, y: 1.6, z: 0 };
    expect(governedBits(eye, { x: GOVERN_NEAR - 1, y: 1, z: 0 }, 1)).toBe(1);
    expect(governedBits(eye, { x: 40, y: 1, z: 0 }, 0)).toBe(1);
    expect(governedBits(eye, { x: 40, y: 1, z: 0 }, 1)).toBeCloseTo(0.4);
    expect(governedBits(undefined, { x: 40, y: 1, z: 0 }, 1)).toBe(1);
  });
});

describe('configureGovernor', () => {
  it('holds 0 in driven pages and tests unless asked, and holds a level when told', async () => {
    const { configureGovernor, governor } = await import('../src/game/frameGovernor.ts');
    configureGovernor('', false);
    expect(governor.held).toBeNull();
    configureGovernor('?offline=x', true);
    expect(governor.held).toBe(0);
    configureGovernor('?govern=auto', true);
    expect(governor.held).toBeNull();
    configureGovernor('?govern=0.5', false);
    expect(governor.held).toBe(0.5);
    expect(governor.level).toBe(0.5);
    configureGovernor('?govern=7', false);
    expect(governor.held).toBe(1);
    configureGovernor('', false);
  });
});

describe('debris (big battles step 5)', () => {
  it('near bursts and nothing cut keep every chunk for its whole time; far ones down to half at the full level', async () => {
    const { governedDebris, GOVERN_NEAR } = await import('../src/game/frameGovernor.ts');
    const eye = { x: 0, y: 0, z: 0 };
    const near = { x: GOVERN_NEAR - 1, y: 0, z: 0 };
    const far = { x: GOVERN_NEAR + 1, y: 0, z: 0 };
    expect(governedDebris(eye, far, 0)).toBe(1);
    expect(governedDebris(eye, near, 1)).toBe(1);
    expect(governedDebris(undefined, far, 1)).toBe(1);
    expect(governedDebris(eye, far, 0.5)).toBeCloseTo(0.75);
    expect(governedDebris(eye, far, 1)).toBeCloseTo(0.5);
  });
});

describe('a split match starts the governor a little up (docs/perf/2026-12-13-split-baseline.md)', () => {
  it('one view: unchanged; two: a quarter; three or four: a half', async () => {
    const { splitStartLevel } = await import('../src/game/frameGovernor.ts');
    expect(splitStartLevel(1)).toBe(0);
    expect(splitStartLevel(2)).toBe(LEVEL_STEP);
    expect(splitStartLevel(3)).toBe(2 * LEVEL_STEP);
    expect(splitStartLevel(4)).toBe(2 * LEVEL_STEP);
  });

  it('eases to the start level, never jumps, and a machine with room eases back down', () => {
    const g = new FrameGovernor();
    g.startAt(1);
    expect(g.target).toBe(0);
    g.startAt(2);
    expect(g.target).toBe(LEVEL_STEP);
    expect(g.level).toBe(0);
    // On-time frames: it eases up to the quarter, then steps back down once the calm spell has passed.
    let t = run(g, 0, 0.3, 16);
    expect(g.level).toBeGreaterThan(0);
    expect(g.level).toBeLessThanOrEqual(LEVEL_STEP);
    t = run(g, t, CALM_MS / 1000 + 2, 16);
    expect(g.target).toBe(0);
    run(g, t, 2, 16);
    expect(g.level).toBe(0);
  });

  it('leaves a held level and a higher level alone', () => {
    const held = new FrameGovernor();
    held.held = 0;
    held.startAt(2);
    expect(held.target).toBe(0);
    const busy = new FrameGovernor();
    run(busy, 0, 3, 40);
    const before = busy.target;
    expect(before).toBeGreaterThan(LEVEL_STEP);
    busy.startAt(2);
    expect(busy.target).toBe(before);
  });
});

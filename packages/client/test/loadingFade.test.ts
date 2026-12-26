/**
 * The loading screen's fade into the first view (docs/LOOK.md, "Reduce flashing"): out of near black into a bright room
 * it was one brightening of the whole screen in a third of a second (FLICKER-WHITE's line B, Mercy Ward on Low). With
 * Reduce flashing on it is slow, and no quarter second of it holds most of the change. Read from the page's own style.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Hud } from '../src/game/hud.ts';
import { resetReduceFlashingCache, saveReduceFlashing, watchCalm } from '../src/game/reduceFlashing.ts';
import { LOADING_FADE_MS } from '../src/loadingScreen.ts';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The opacity transition a rule sets, by its exact selector: [ms, curve]. */
function fade(selector: string): [number, string] {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((r) => r[1]!.trim() === selector);
  const found = rules.map((r) => /transition: opacity ([\d.]+)s ([a-z-]+(?:\([^)]*\))?)/.exec(r[2]!)).filter((m) => !!m);
  expect(found, selector).toHaveLength(1);
  return [Math.round(Number(found[0]![1]) * 1000), found[0]![2]!];
}

/** A CSS curve at `t` (0..1), from its control points. */
const CURVES: Record<string, [number, number, number, number]> = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1] };
function curve(name: string, t: number): number {
  const [x1, y1, x2, y2] = CURVES[name]!;
  const at = (a: number, b: number, s: number) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (at(x1, x2, mid) < t) lo = mid;
    else hi = mid;
  }
  return at(y1, y2, lo);
}
/** The largest part of the fade that any quarter second of it holds. */
const inQuarterSecond = ([ms, name]: [number, string]) => Math.max(...Array.from({ length: 101 }, (_, i) => curve(name, Math.min(1, i / 100 + 250 / ms)) - curve(name, i / 100)));

describe('the loading screen fades out', () => {
  it('in 0.8 s with Reduce flashing on, no quarter second of it holding half the change', () => {
    const calm = fade('html.calm #loading-screen.ls-out');
    expect(calm[0]).toBeGreaterThanOrEqual(800);
    expect(inQuarterSecond(calm)).toBeLessThan(0.5);
  });

  it('in 0.35 s with it off, as always', () => {
    expect(fade('#loading-screen.ls-out')).toEqual([350, 'ease']);
  });

  it('the board under it with it, and the screen is put away as its fade ends', () => {
    expect(fade('#hud.ls-staged #loading-screen.ls-out ~ #scoreboard')).toEqual(fade('#loading-screen.ls-out'));
    expect(fade('html.calm #hud.ls-staged #loading-screen.ls-out ~ #scoreboard')).toEqual(fade('html.calm #loading-screen.ls-out'));
    expect(LOADING_FADE_MS).toEqual({ plain: fade('#loading-screen.ls-out')[0], calm: fade('html.calm #loading-screen.ls-out')[0] });
  });
});

describe('the screen as it goes', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const classes = () => {
    const on = new Set<string>();
    return { add: (c: string) => void on.add(c), remove: (c: string) => void on.delete(c), contains: (c: string) => on.has(c) };
  };
  function screen(calm: boolean) {
    vi.useFakeTimers();
    const page = classes();
    if (calm) page.add('calm');
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('document', { documentElement: { classList: page } });
    const loading = { hidden: false, classList: classes() };
    const hud = Object.create(Hud.prototype) as Hud;
    Object.assign(hud, { loading, root: { classList: classes() } });
    return { hud, loading };
  }

  it.each([[true, 800], [false, 350]] as const)('Reduce flashing %s: put away after %i ms, not before', (calm, ms) => {
    const { hud, loading } = screen(calm);
    hud.endLoading();
    vi.advanceTimersByTime(ms - 1);
    expect(loading.hidden).toBe(false);
    vi.advanceTimersByTime(1);
    expect(loading.hidden).toBe(true);
  });

  it('asked for twice it goes once; up again for another match, the old fade leaves it up', () => {
    const { hud, loading } = screen(true);
    hud.endLoading();
    vi.advanceTimersByTime(500);
    hud.endLoading();
    vi.advanceTimersByTime(300);
    expect(loading.hidden).toBe(true);
    loading.hidden = false;
    hud.endLoading();
    vi.advanceTimersByTime(400);
    loading.classList.remove('ls-out');
    vi.advanceTimersByTime(2000);
    expect(loading.hidden).toBe(false);
  });
});

it('the page says calm from its start, and follows the setting (main.ts calls it before any screen is made)', () => {
  const page = { on: false, toggle: (_: string, v: boolean) => void (page.on = v) };
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { documentElement: { classList: page } });
  resetReduceFlashingCache();
  watchCalm();
  expect(page.on).toBe(true);
  saveReduceFlashing(false);
  expect(page.on).toBe(false);
  saveReduceFlashing(true);
  expect(page.on).toBe(true);
  vi.unstubAllGlobals();
  resetReduceFlashingCache();
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  expect(main.indexOf('\nwatchCalm();')).toBeGreaterThan(0);
  expect(main.indexOf('\nwatchCalm();')).toBeLessThan(main.indexOf('new FrontEnd('));
});

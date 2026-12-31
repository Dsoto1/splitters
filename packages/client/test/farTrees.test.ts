import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { farViews } from '../src/environment/farTrees.ts';
import { ENV_FAR, ENV_FAR_VIEWS, ENV_RENDER } from '../src/content/environment.generated.ts';

const deg = Math.PI / 180;
/** How much of each view is shown, by view. */
const shown = (yaw: number, pitch: number) => {
  const m = new Map<string, number>();
  for (const v of farViews(yaw * deg, pitch * deg)) m.set(`${v.yaw}|${v.row}`, (m.get(`${v.yaw}|${v.row}`) ?? 0) + v.share);
  return m;
};

test('a far tree shows the view taken from where the eye stands, whole', () => {
  const { yaws, pitches } = ENV_FAR_VIEWS;
  for (let y = 0; y < yaws; y++) pitches.forEach((p, row) => expect(shown((360 * y) / yaws, p).get(`${y}|${row}`)).toBeCloseTo(1, 6));
  // Level or from under it: the level views.
  expect(shown(0, -20)).toEqual(shown(0, 0));
});

test('walking round and over a tree never jumps: a tenth of a degree changes no view by more than 2 %', () => {
  let worst = 0;
  const step = (a: Map<string, number>, b: Map<string, number>) => {
    for (const k of new Set([...a.keys(), ...b.keys()])) worst = Math.max(worst, Math.abs((a.get(k) ?? 0) - (b.get(k) ?? 0)));
  };
  for (const pitch of [0, 10, 29.95, 45, 64.95, 80]) for (let yaw = -400; yaw < 400; yaw += 0.1) step(shown(yaw, pitch), shown(yaw + 0.1, pitch));
  for (const yaw of [0, 10, 22.5, 44.9, 359.9]) for (let pitch = -5; pitch < 89; pitch += 0.1) step(shown(yaw, pitch), shown(yaw, pitch + 0.1));
  expect(worst).toBeLessThan(0.02);
  for (const v of [shown(20, 14), shown(26, 18), shown(200, 50)]) expect([...v.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
});

test('level with a tree at most two views are read, and one alone half the way round', () => {
  let one = 0;
  for (let yaw = 0; yaw < 360; yaw++) {
    // (Up to a quarter of the way to the next height, 7.5 degrees: a roof at a far tree's distance.)
    const n = farViews(yaw * deg, 7 * deg).filter((v) => v.share > 0).length;
    expect(n).toBeLessThanOrEqual(2);
    if (n === 1) one++;
  }
  expect(one).toBeGreaterThanOrEqual(180);
});

test('every look in the trial has its two pictures, and every look of a kind in it is there', () => {
  expect(ENV_FAR.length).toBeGreaterThan(0);
  const files = new Set(ENV_FAR.map((f) => f.file));
  for (const f of ENV_FAR) for (const p of [f.colour, f.normal]) expect(existsSync(new URL(`../public/${p}`, import.meta.url)), p).toBe(true);
  for (const s of ENV_RENDER) {
    const n = s.variants.filter((v) => files.has(v.file)).length;
    expect([0, s.variants.length], s.id).toContain(n);
  }
});

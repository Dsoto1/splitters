// HUD-SIGN (docs/coordination/2026-12-29-hud-sign): a map with signs on it was the dear one, because setting a canvas's font
// or writing on it has the browser bring the page's styles up to date, in every picture. The signs are drawn once and put down
// as pictures (signStamps.ts), so a map that is only drawn again sets no font and writes nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Minimap, type MinimapBlip } from '../src/game/minimap.ts';
import { SignStamps, type SignStyle } from '../src/game/signStamps.ts';

interface Put {
  src: unknown;
  at: number[];
}
/** A canvas whose text calls (on it or any canvas made here) are counted, and its picture calls kept. */
let text = 0;
let made = 0;
function canvas(width = 180, height = 180): HTMLCanvasElement & { puts: Put[]; wrote: [string, number, number][] } {
  const puts: Put[] = [];
  const wrote: [string, number, number][] = [];
  const own: Record<string, unknown> = {
    drawImage: (src: unknown, ...at: number[]) => void puts.push({ src, at }),
    fillText: (t: string, x: number, y: number) => (text++, void wrote.push([t, x, y])),
    strokeText: () => void text++,
    // (Letters 6 px wide whose middle stands 3 px over their base line.)
    measureText: () => ({ width: 6, actualBoundingBoxAscent: own.textBaseline === 'middle' ? 4 : 7 }),
  };
  const g = new Proxy(own, {
    get: (t, k) => t[k as string] ?? (() => undefined),
    set: (t, k, v) => {
      if (k === 'font') text++;
      t[k as string] = v;
      return true;
    },
  });
  return { width, height, hidden: false, getContext: () => g, puts, wrote } as unknown as HTMLCanvasElement & { puts: Put[]; wrote: [string, number, number][] };
}

function minimap(on = canvas()): Minimap {
  const map = new Minimap(on);
  Object.assign(map as unknown as object, { plan: { width: 1000, height: 1000 }, origin: { x: -100, z: -100, h: 1000 }, focus: { x0: -100, z0: -100, x1: 100, z1: 100 } });
  return map;
}

/** Capture the Flag's two bases and a hill's letter. */
const signs = (f: number): MinimapBlip[] => [
  { x: 10 + f * 0.6, z: 5, color: '#3fa9ff', label: '⌂' },
  { x: 90, z: -40 - f, color: '#d8263a', label: '⌂' },
  { x: -8, z: 12, color: '#ffd24a', label: 'A' },
];

beforeEach(() => {
  text = made = 0;
  vi.stubGlobal('document', { createElement: () => (made++, canvas(0, 0)) });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the maps' signs", () => {
  it('the corner map sets no font and writes nothing once its signs are drawn', () => {
    const on = canvas();
    const map = minimap(on);
    map.update(0, 0, 0, signs(0));
    expect(made).toBe(3);
    text = 0;
    on.puts.length = 0;
    for (let f = 1; f <= 200; f++) map.update(f * 0.3, f * 0.2, f * 0.03, signs(f));
    expect(text).toBe(0);
    expect(made).toBe(3);
    // (And the signs are there: the plan and three of them in every picture.)
    expect(on.puts.filter((p) => p.at.length === 8 && p.at[6]! < 60)).toHaveLength(600);
  });

  it('nor does the whole map', () => {
    const map = minimap();
    const big = canvas(960, 720);
    map.drawWhole(big, 0, 0, 0, signs(0));
    text = 0;
    for (let f = 1; f <= 100; f++) map.drawWhole(big, f, f, f * 0.1, signs(f));
    expect(text).toBe(0);
  });

  it('nor does the map three share, at any ratio of the screen', () => {
    for (const k of [1, 1.25, 2]) {
      const map = minimap();
      const shared = canvas(300 * k, 300 * k);
      const arrows = (f: number) => [1, 2, 3].map((n) => ({ x: n * 20 + f, z: n * 9, yaw: f * 0.1, color: '#fff', label: String(n) }));
      map.drawShared(shared, k, arrows(0), signs(0));
      expect(text).toBeGreaterThan(0);
      text = 0;
      for (let f = 1; f <= 100; f++) map.drawShared(shared, k, arrows(f), signs(f));
      expect(text).toBe(0);
    }
  });

  it('another ratio draws them anew, and leaving the match lets them go', () => {
    const map = minimap();
    const kept = () => (map as unknown as { signs: SignStamps }).signs.size;
    map.drawShared(canvas(300, 300), 1, [], signs(0));
    const n = kept();
    map.drawShared(canvas(600, 600), 2, [], signs(0));
    expect(kept()).toBe(n);
    map.forget();
    expect(kept()).toBe(0);
  });
});

describe('a sign put down', () => {
  const S: SignStyle = { weight: 'bold', px: 9, color: '#0b0f1a', align: 'center' };

  it('stands on whole pixels, its letters where the browser would have put them: quarters sideways, whole pixels up and down', () => {
    const on = canvas();
    const g = on.getContext('2d')!;
    let sheet: ReturnType<typeof canvas> | undefined;
    vi.stubGlobal('document', { createElement: () => (sheet = canvas(0, 0)) });
    const stamps = new SignStamps();
    for (const [x, y] of [[20, 30.5], [20.3, 30.9], [19.99, 7.13], [55.62, 101.88], [-3.4, 12.6]] as const) {
      on.puts.length = 0;
      stamps.put(g, 'A', x, y, S);
      const [sx, sy, w, h, dx, dy, dw, dh] = on.puts[0]!.at as [number, number, number, number, number, number, number, number];
      for (const v of [sx, sy, dx, dy]) expect(Number.isInteger(v)).toBe(true);
      expect([dw, dh]).toEqual([w, h]);
      // The letter written in that part of the sheet, moved to where the part is put: its left end and its base line.
      const [, lx, ly] = sheet!.wrote.find(([, a, b]) => a >= sx && a < sx + w && b >= sy && b < sy + h)!;
      expect(lx - sx + dx).toBeCloseTo(Math.round((x - 3) * 4) / 4, 9);
      expect(ly - sy + dy).toBe(Math.round(y + 3));
    }
  });

  it('with an outline (the N) it stands exactly where it was asked', () => {
    const on = canvas();
    let sheet: ReturnType<typeof canvas> | undefined;
    vi.stubGlobal('document', { createElement: () => (sheet = canvas(0, 0)) });
    new SignStamps().put(on.getContext('2d')!, 'N', 11.25, 17.5, { ...S, align: 'left', outline: { color: '#000', width: 3 } });
    const [sx, sy, , , dx, dy] = on.puts[0]!.at as [number, number, number, number, number, number];
    const [, lx, ly] = sheet!.wrote[0]!;
    expect([lx - sx + dx, ly - sy + dy]).toEqual([11.25, 17.5]);
    expect(Number.isInteger(dx) && Number.isInteger(dy)).toBe(true);
  });

  it('is kept by what it looks like, and only so many are', () => {
    const g = canvas().getContext('2d')!;
    const stamps = new SignStamps();
    for (const s of [S, S, { ...S, px: 11 }, { ...S, color: '#ffffff' }]) stamps.put(g, 'A', 5, 5, s);
    expect(stamps.size).toBe(3);
    for (let i = 0; i < 100; i++) stamps.put(g, String(i), 5, 5, S);
    expect(stamps.size).toBeLessThanOrEqual(24);
  });

  it('nothing to write puts nothing down', () => {
    const on = canvas();
    new SignStamps().put(on.getContext('2d')!, '', 5, 5, S);
    expect(on.puts).toHaveLength(0);
  });
});

// HU06 (docs/audits/gpt/HUD.md, docs/perf/2026-12-15-hu06-profile.md): the corner minimap redraws only when what it
// shows changes. Dots wholly outside its circle draw nothing there, so their moving doesn't redraw it; a dot coming
// in or going out, a dot moving inside, and an objective held at the rim (pointing the way) still do.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Minimap, inCorner, type MinimapBlip } from '../src/game/minimap.ts';

const SIZE = 180;

/** A corner minimap on a stand-in canvas; `clears` counts its redraws (each starts with clearRect). */
function corner() {
  let clears = 0;
  const noop = () => undefined;
  const g = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k === 'clearRect' ? () => void clears++ : (t[k as string] ?? noop)),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  const canvas = { width: SIZE, height: SIZE, hidden: false, getContext: () => g } as unknown as HTMLCanvasElement;
  const map = new Minimap(canvas);
  // (A drawn plan without building a map: update() only needs its size.)
  (map as unknown as { plan: { width: number; height: number } }).plan = { width: 1000, height: 1000 };
  return { map, clears: () => clears };
}

const ally = (x: number, z: number): MinimapBlip => ({ x, z, color: '#3fa9ff', sym: 0 });

describe('the corner minimap (HU06)', () => {
  // (A sign is drawn once on a canvas of its own: signStamps.ts.)
  beforeEach(() => vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ scale: () => undefined, measureText: () => ({ width: 6, actualBoundingBoxAscent: 7 }), fillText: () => undefined }) }) }));
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("doesn't redraw for dots moving wholly outside its circle", () => {
    const { map, clears } = corner();
    // 64 allies 60-124 m away, every one moving a metre a frame (GPT's case: all beyond the 26 m corner radius).
    for (let f = 0; f < 60; f++) map.update(-20, 0, 0, Array.from({ length: 64 }, (_, i) => ally(60 + i + f, 0)));
    expect(clears()).toBe(1);
  });

  it('redraws for a dot moving inside, coming in, or going out', () => {
    const { map, clears } = corner();
    map.update(0, 0, 0, [ally(10, 0)]);
    map.update(0, 0, 0, [ally(11, 0)]);
    expect(clears()).toBe(2);
    // Out (wholly past the edge), then back in.
    map.update(0, 0, 0, [ally(40, 0)]);
    expect(clears()).toBe(3);
    map.update(0, 0, 0, [ally(41, 0)]);
    expect(clears()).toBe(3);
    map.update(0, 0, 0, [ally(20, 0)]);
    expect(clears()).toBe(4);
  });

  it('redraws when only a dot\'s colour or symbol changes (new team colours, Colour vision)', () => {
    // The key holds each dot's colour and symbol, so the same teammates in new colours never keep the old drawing.
    const { map, clears } = corner();
    map.update(0, 0, 0, [ally(5, 0), ally(-5, 3)]);
    map.update(0, 0, 0, [{ ...ally(5, 0), color: '#d8263a' }, { ...ally(-5, 3), color: '#d8263a' }]);
    expect(clears()).toBe(2);
    map.update(0, 0, 0, [{ ...ally(5, 0), color: '#d8263a', sym: 1 }, { ...ally(-5, 3), color: '#d8263a', sym: 1 }]);
    expect(clears()).toBe(3);
    map.update(0, 0, 0, [{ ...ally(5, 0), color: '#d8263a', sym: 1 }, { ...ally(-5, 3), color: '#d8263a', sym: 1 }]);
    expect(clears()).toBe(3);
  });

  it('keeps a dot on the edge (part of it shows) and every objective', () => {
    // At the circle's edge a dot's half shows: kept. An objective far off is held at the rim: kept.
    expect(inCorner(ally(26, 0), 0, 0, SIZE)).toBe(true);
    expect(inCorner(ally(27, 0), 0, 0, SIZE)).toBe(true);
    expect(inCorner(ally(30, 0), 0, 0, SIZE)).toBe(false);
    expect(inCorner({ x: 500, z: 0, color: '#fff', label: 'A' }, 0, 0, SIZE)).toBe(true);
    const { map, clears } = corner();
    const flag = (x: number): MinimapBlip => ({ x, z: 0, color: '#fff', label: 'A' });
    map.update(0, 0, 0, [flag(200)]);
    // The flag goes round to the other side: the rim square moves.
    map.update(0, 0, 0, [flag(-200)]);
    expect(clears()).toBe(2);
  });

  it('redraws when you move or turn, whatever the dots do', () => {
    const { map, clears } = corner();
    const far = [ally(90, 0)];
    map.update(0, 0, 0, far);
    map.update(1, 0, 0, far);
    map.update(1, 0, 0.5, far);
    expect(clears()).toBe(3);
  });
});

// The house walkthrough (2026-12-12): a building's "⛓ Building 1/1" tag sat over the tool bar, and a building with one
// copy wore a second gold frame over the selection's own. Labels over the view keep to open view (editor/viewLabels.ts).
import { describe, expect, it } from 'vitest';
import { VIEW_COVER_IDS, labelFits, linkedCopiesShown, type ScreenRect, questionSpot } from '../src/editor/viewLabels.ts';

const rect = (left: number, top: number, right: number, bottom: number): ScreenRect => ({ left, top, right, bottom });
/** The view between the palette and the inspector, the tool bar and its hint line over its top left, the level strip bottom left. */
const area = rect(280, 44, 1040, 780);
const toolbar = rect(292, 56, 840, 104);
const hint = rect(292, 110, 700, 134);
const levels = rect(292, 470, 424, 732);
const covers = [toolbar, hint, levels];
/** A tag 120 × 22 centred over a point, standing above it (as structureOutlines.ts places one). */
const tag = (x: number, y: number) => rect(x - 60, y - 22, x + 60, y);

describe('a label over MapMaker’s view', () => {
  it('shows on open view', () => {
    expect(labelFits(tag(700, 400), area, covers)).toBe(true);
    // Right of the tool bar, level with it: open view too.
    expect(labelFits(tag(950, 90), area, covers)).toBe(true);
  });

  it('hides rather than sit over the tool bar, its hint line or the level strip', () => {
    expect(labelFits(tag(500, 100), area, covers)).toBe(false);
    expect(labelFits(tag(500, 130), area, covers)).toBe(false);
    expect(labelFits(tag(360, 600), area, covers)).toBe(false);
    // A corner of it over the bar is enough.
    expect(labelFits(tag(880, 70), area, covers)).toBe(false);
    // Just under the hint line, touching it: clear.
    expect(labelFits(tag(500, 134 + 22), area, covers)).toBe(true);
  });

  it('hides when any of it would leave the view (under a side panel, off the top)', () => {
    expect(labelFits(tag(300, 400), area, covers)).toBe(false);
    expect(labelFits(tag(1000, 400), area, covers)).toBe(false);
    expect(labelFits(tag(700, 60), area, covers)).toBe(false);
    expect(labelFits(tag(700, 790), area, covers)).toBe(false);
    // With no panels over the view, only its edges count.
    expect(labelFits(tag(500, 100), area)).toBe(true);
  });

  it('knows the panels that float over the view', () => {
    expect([...VIEW_COVER_IDS]).toEqual(['ed-toolbar', 'ed-toolhint', 'ed-levels']);
  });
});

describe('linked copies', () => {
  it('are outlined and tagged only where a structure has more than one copy', () => {
    expect(linkedCopiesShown(0)).toBe(false);
    expect(linkedCopiesShown(1)).toBe(false);
    expect(linkedCopiesShown(2)).toBe(true);
    expect(linkedCopiesShown(3)).toBe(true);
  });
});

describe('the question whom a change to a linked copy is for (copyScope.ts)', () => {
  const q = { w: 387, h: 68 };
  const lies = (at: { left: number; top: number }, r: { left: number; right: number; top: number; bottom: number }, size = q) => at.left < r.right && at.left + size.w > r.left && at.top < r.bottom && at.top + size.h > r.top;
  const inside = (at: { left: number; top: number }, win: { w: number; h: number }, size = q) => at.left >= 0 && at.top >= 0 && at.left + size.w <= win.w && at.top + size.h <= win.h;

  it('stands beside the pointer, or under the control it came from, all of it in the window', () => {
    const win = { w: 1440, h: 860 };
    expect(questionSpot(q, win, { x: 400, y: 300 }, null)).toEqual({ left: 412, top: 312 });
    expect(questionSpot(q, win, { left: 1300, right: 1430, top: 668, bottom: 698 }, null)).toEqual({ left: 1043, top: 702 });
    // (No room under it: above.)
    expect(questionSpot(q, win, { left: 1300, right: 1430, top: 790, bottom: 820 }, null)).toEqual({ left: 1043, top: 718 });
    for (const [x, y] of [[0, 0], [1439, 0], [0, 859], [1439, 859], [720, 859]]) expect(inside(questionSpot(q, win, { x: x!, y: y! }, null), win)).toBe(true);
  });

  it('never over the wall it is about, on a wide window or a phone’s', () => {
    const small = { w: 374, h: 96 };
    for (const [win, size] of [[{ w: 1440, h: 860 }, q], [{ w: 390, h: 844 }, small], [{ w: 844, h: 390 }, small]] as const)
      for (const wall of [{ left: 60, right: 330, top: 120, bottom: 300 }, { left: 10, right: 380, top: 150, bottom: 260 }, { left: -40, right: 420, top: 200, bottom: 280 }])
        for (const x of [0.05, 0.5, 0.95])
          for (const y of [0.05, 0.5, 0.95]) {
            const at = { x: Math.max(0, wall.left + (wall.right - wall.left) * x), y: wall.top + (wall.bottom - wall.top) * y };
            const spot = questionSpot(size, win, at, wall);
            expect([lies(spot, wall, size), inside(spot, win, size)], JSON.stringify({ win, wall, at, spot })).toEqual([false, true]);
          }
  });

  it('a wall that fills the view: at the edge where it hides least', () => {
    const win = { w: 390, h: 844 };
    const spot = questionSpot({ w: 374, h: 96 }, win, { x: 200, y: 400 }, { left: -500, right: 900, top: 100, bottom: 2000 });
    expect([spot.top, inside(spot, win, { w: 374, h: 96 })]).toEqual([8, true]);
  });
});

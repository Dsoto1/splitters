// The house walkthrough (2026-12-12): a building's "⛓ Building 1/1" tag sat over the tool bar, and a building with one
// copy wore a second gold frame over the selection's own. Labels over the view keep to open view (editor/viewLabels.ts).
import { describe, expect, it } from 'vitest';
import { VIEW_COVER_IDS, labelFits, linkedCopiesShown, type ScreenRect } from '../src/editor/viewLabels.ts';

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

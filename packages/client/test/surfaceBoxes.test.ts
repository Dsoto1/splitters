// Designing a floor (MapMaker 1d): a prop placed on a building's storey lands on that storey's floor, not on the
// storey above or the roof (the editor draws them see-through; tiles there aren't drawn at all).
import { describe, expect, it } from 'vitest';
import { OPENING_STYLES, applyCommand, buildMapGeometry, builtInSetPieces, expandSetPieces, newMapDocument, openingCommand, propDrop, roomCommand, stairCommand, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { SurfaceBoxes, boxLevel, boxLevels } from '../src/editor/surfaceBoxes.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);

describe('what props land on, level by level', () => {
  it('a building’s storeys above the level being edited are left out; every level shown, they count', () => {
    const blank = newMapDocument('Props');
    let doc: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, tiles: [] }, terrain: null };
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 3, y1: 2 }, 0));
    doc = run(doc, stairCommand(doc, 0, 0, 0, 'straight', 'E'));
    // Level 1: a room drawn over the stair's landing floor (a roof over it at 8 m).
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 0, x1: 3, y1: 2 }, 1));
    const view = expandSetPieces(doc, builtInSetPieces()).map;
    const boxes = buildMapGeometry(view);
    const drop = (level: number, all = false) => {
      const s = new SurfaceBoxes().get(view, boxes, level, all);
      // From high over the middle of bay (2, 0), straight down: where the stair arrives (its landing, in the room on Level 1).
      return propDrop({ x: 6, y: 40, z: -2 }, { x: 0, y: -1, z: 0 }, s, null, { model: 'kit.drum.steel', yaw: 0, scale: 1 })?.position[1];
    };
    expect(drop(0)).toBe(0);
    expect(drop(1)).toBe(4);
    expect(drop(0, true)).toBe(8);
    expect(boxLevel({ min: [0, 3.5, 0], max: [4, 4, 4], kind: 'floor', sourceId: 'x' } as never, 4)).toBe(1);
    expect(boxLevel({ min: [0, 0, 0], max: [0.5, 3.5, 4], kind: 'floor', sourceId: 'x' } as never, 4)).toBe(0);
  });
});

// (LINTEL-LEVEL: with the levels above hidden, the wall over a door or a window went with them.)
describe('the level a drawn box belongs to', () => {
  it('what an opening leaves of a wall stays on the wall’s level, whatever the opening', () => {
    const blank = newMapDocument('Openings');
    let house: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, tiles: [] }, terrain: null };
    for (const z of [0, 1]) house = run(house, roomCommand(house, { x0: 0, y0: 0, x1: 2, y1: 0 }, z));
    const astray: string[] = [];
    for (const style of OPENING_STYLES) {
      let doc = house;
      // (A wide one goes at a corner of two bays.)
      for (const z of [0, 1])
        for (const corner of [false, true]) {
          const r = openingCommand(doc, { bay: [1, 0], side: corner ? 'N' : 'S' }, z, style, corner);
          if (!('error' in r)) doc = run(doc, r);
        }
      const view = expandSetPieces(doc, builtInSetPieces()).map;
      const walls = new Map(view.entities.flatMap((e) => (e.kind === 'block' && e.doorways?.length ? [[e.id, e.position[1] / 4] as const] : [])));
      expect(walls.size, style).toBeGreaterThan(1);
      const levelOf = boxLevels(view);
      for (const b of buildMapGeometry(view)) if (walls.has(b.sourceId) && levelOf(b) !== walls.get(b.sourceId)) astray.push(`${style}: ${b.min[1]} to ${b.max[1]} m on ${levelOf(b)}`);
    }
    expect(astray).toEqual([]);
  });

  it('a strip higher than it is wide goes by its middle, but for one that lies in a floor', () => {
    // (+ 0: no minus zero.)
    const level = (from: number, to: number, across: number) => boxLevel({ kind: 'floor', min: [0, from, 0], max: [8, to, across] }, 4) + 0;
    // The wall over a dormitory's windows, a beam, a shelf's edge.
    expect([level(2.6, 3.5, 0.72), level(6.4, 7.4, 0.3), level(2.8, 2.9, 0.05)]).toEqual([0, 1, 0]);
    // A round floor cut in strips, the edge of a floor a little thicker than half a metre, the same below ground.
    expect([level(3.5, 4, 0.1), level(3.4, 4, 0.5), level(-4.6, -4, 0.5)]).toEqual([1, 1, -1]);
    // Slabs as before: by their top.
    expect([level(3.5, 4, 4), level(2.5, 2.7, 4), level(-1.5, -1, 4)]).toEqual([1, 1, 0]);
  });
});

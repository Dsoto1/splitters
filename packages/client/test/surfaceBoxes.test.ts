// Designing a floor (MapMaker 1d): a prop placed on a building's storey lands on that storey's floor, not on the
// storey above or the roof (the editor draws them see-through; tiles there aren't drawn at all).
import { describe, expect, it } from 'vitest';
import { applyCommand, buildMapGeometry, builtInSetPieces, expandSetPieces, newMapDocument, propDrop, roomCommand, stairCommand, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { SurfaceBoxes, boxLevel } from '../src/editor/surfaceBoxes.ts';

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

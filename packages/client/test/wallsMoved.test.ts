import { describe, expect, it } from 'vitest';
import { applyCommand, buildMapGeometry, invertCommand, newMapDocument, standDrop, type EditCommand, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import { SurfaceBoxes } from '../src/editor/surfaceBoxes.ts';

/** What a group stands against is the wall as it is now: MapMaker's list of what the pointer meets is a new one after every change, and the walls worked out from it with it. */
describe('a wall that moves while a group is in hand', () => {
  const wall = (x: number): MapEntity => ({ id: 'wall1', kind: 'block', position: [x, 0, 0], size: [0.3, 3, 6], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
  const surfaces = new SurfaceBoxes();
  const empty = { ...newMapDocument('Yard', new Date(0)) };
  const doc: MapDocument = { ...empty, classicStructure: { ...empty.classicStructure, tiles: [] }, entities: [wall(2)] };
  /** The map as drawn, worked out anew after an edit as the page does (EditorApp.refresh). */
  const drawn = new Map<MapDocument, ReturnType<typeof buildMapGeometry>>();
  const tilesOf = (d: MapDocument) => drawn.get(d) ?? (drawn.set(d, buildMapGeometry(d)), drawn.get(d)!);
  /** The pointer straight down beside x, as MapMaker asks. */
  const at = (d: MapDocument, x: number, all = false) => {
    const s = standDrop({ x, y: 30, z: 0 }, { x: 0, y: -1, z: 0 }, surfaces.get(d, tilesOf(d), 0, all), flat, { w: 1, d: 0.6 }, { turn: 0 });
    return s && { against: s.against, x: s.position[0] };
  };
  const flat = { origin: [-40, -40] as [number, number], spacing: 8, cols: 11, rows: 11, baseY: 0, heights: new Array(121).fill(0), materials: new Array(100).fill(0), groundTheme: 'grassland', grounds: [], boundary: true, foliage: [] } as unknown as NonNullable<MapDocument['terrain']>;

  it('moved, undone, moved again and taken away: each time the wall as it stands', () => {
    const move: EditCommand = { kind: 'updateEntities', before: [wall(2)], after: [wall(5)] };
    expect(at(doc, 1.6)).toEqual({ against: ['E'], x: 1.545 });
    expect(at(doc, 1.6)).toEqual({ against: ['E'], x: 1.545 });
    const moved = applyCommand(doc, move);
    expect(at(moved, 1.6)).toEqual({ against: [], x: 1.6 });
    expect(at(moved, 4.6)).toEqual({ against: ['E'], x: 4.545 });
    const back = applyCommand(moved, invertCommand(move));
    expect(at(back, 1.6)).toEqual({ against: ['E'], x: 1.545 });
    expect(at(back, 4.6)).toEqual({ against: [], x: 4.6 });
    expect(at(back, 1.6, true)).toEqual({ against: ['E'], x: 1.545 });
    const gone = applyCommand(back, { kind: 'removeEntities', entities: [wall(2)] });
    expect(at(gone, 1.6)).toEqual({ against: [], x: 1.6 });
  });
});

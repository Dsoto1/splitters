// Structure paint over a kit tile's box in a finish of its own (Temple Terrace's stone): the card and the status line
// say it isn't paintable, a click and a right-click change nothing and say so, and Alt+click picks that stone up. What
// is refused, for every tile kind: packages/shared/test/paintTargets.test.ts. And over a building that takes no change.
import { describe, expect, it, vi } from 'vitest';
import { applyCommand, blockBoxes, buildMapGeometry, buildingDefinition, builtInSetPieces, coreMaterials, expandSetPieces, newMapDocument, resolveSurface, roomCommand, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { PaintTools } from '../src/editor/paintTools.ts';

const SAYS = 'Temple Terrace: this part has its own finish, not paintable';
const doc = ((d: MapDocument): MapDocument => ({ ...d, classicStructure: { ...d.classicStructure, tiles: [{ id: 'terrace', tile: 'jungle.terrace', x: 0, y: 0, z: 0, rotation: 0 }] } }))(newMapDocument('Terrace'));
const boxes = buildMapGeometry(doc).filter((b) => b.sourceId === 'terrace');
const stone = boxes.find((b) => b.surface)!;
const floor = boxes.find((b) => !b.surface)!;

/** The Paint tool with the pointer on a box's top. */
function over(box: WorldBox, map = doc) {
  const library = builtInSetPieces();
  const app = {
    doc: map,
    viewDoc: map,
    expansion: expandSetPieces(map, library),
    setPieceLib: library,
    hoverFace: { box, normal: [0, 1, 0], localNormal: [0, 1, 0], distance: 5 },
    toast: vi.fn(),
    run: vi.fn(),
    palettes: { syncPaintUi: vi.fn() },
  };
  return { app, paint: new PaintTools(app as unknown as EditorApp) };
}

describe("Structure paint over a kit tile's own finish", () => {
  it('says so on the card and the status line, as over a prop', () => {
    const { paint } = over(stone);
    expect(paint.describe()).toEqual({ name: 'Temple Terrace', layers: null, click: SAYS, bad: true });
    expect(paint.label()).toBe(SAYS);
    expect(paint.card()).toMatchObject({ title: 'Temple Terrace', tone: 'bad' });
    // Its floor is painted as before.
    expect(over(floor).paint.describe()).toMatchObject({ name: 'Floor · Temple Terrace', bad: false });
  });

  it('a click and a right-click change nothing and say why, once a stroke', () => {
    for (const clear of [false, true]) {
      const { app, paint } = over(stone);
      paint.paintAtHover(clear);
      paint.paintAtHover(clear, false);
      expect(app.run).not.toHaveBeenCalled();
      expect(app.toast.mock.calls).toEqual([[SAYS, true]]);
    }
    const { app, paint } = over(floor);
    paint.paintAtHover(false);
    expect(app.run).toHaveBeenCalledTimes(1);
  });

  it('Alt+click picks up the finish one sees, not the theme\'s material it hides', () => {
    const { app, paint } = over(stone);
    paint.pickStyleAtHover();
    expect(paint.paintStyle).toEqual({ material: stone.surface!.material, tint: stone.surface!.tint });
    expect(paint.paintStyle.material).not.toBe(resolveSurface(doc, doc.classicStructure.tiles[0], 'solids').material.id);
    expect(app.toast.mock.calls).toEqual([[`Picked ${coreMaterials.get(stone.surface!.material)!.displayName}${stone.surface!.tint ? ` tinted ${stone.surface!.tint}` : ''}`]]);
    expect(app.palettes.syncPaintUi).toHaveBeenCalled();
  });
});

describe('Structure paint over a building that takes no change', () => {
  type Result = ReturnType<typeof roomCommand>;
  const run = (map: MapDocument, r: Result): MapDocument => {
    if ('error' in r) throw new Error(r.error);
    return applyCommand(map, r.command);
  };
  const bays = { x0: 20, y0: 20, x1: 21, y1: 21 };
  const room = run(newMapDocument('Room'), roomCommand(newMapDocument('Room'), bays, 0, 'room'));
  const wall = (map: MapDocument): WorldBox => blockBoxes(expandSetPieces(map, builtInSetPieces()).map).find((b) => b.sourceId.startsWith('sp_'))!;
  const says = (map: MapDocument) => {
    const said: unknown[] = [];
    for (const clear of [false, true]) {
      const { app, paint } = over(wall(map), map);
      paint.paintAtHover(clear);
      paint.paintAtHover(clear, false);
      expect(app.run).not.toHaveBeenCalled();
      said.push(app.toast.mock.calls);
    }
    return said;
  };

  it('a click and a right-click say why, once a stroke: a plinth and a basement at once (joined so before 2026-12-22)', () => {
    const dug = run(room, roomCommand(room, bays, -1, 'room'));
    const both = { ...dug, setPieceDefs: dug.setPieceDefs!.map((d) => ({ ...d, ...buildingDefinition(d.id, d.displayName, { ...d.building!, plinth: 0.5 }) })) };
    const why = [['A building on a plinth has no basement: set its Plinth to None first (the building card)', true]];
    expect(says(both)).toEqual([why, why]);
    // Before the press, its card does.
    expect(over(wall(both), both).paint.describe()).toMatchObject({ click: why[0]![0], bad: true });
  });

  it('or it stands in something else (ground raised under a Snap copy lifts it into the level above)', () => {
    const inside: MapDocument = { ...room, classicStructure: { ...room.classicStructure, tiles: [...room.classicStructure.tiles, { id: 'deck', tile: 'core.platform', x: 10, y: 10, z: 0, rotation: 0 }] } };
    const why = [["This building can't be changed where it stands: its footprint overlaps Platform on Ground: pick a free spot, or move or delete the Platform first", true]];
    expect(says(inside)).toEqual([why, why]);
    // Standing free, it is painted.
    const { app, paint } = over(wall(room), room);
    paint.paintAtHover(false);
    expect(app.toast).not.toHaveBeenCalled();
    expect(app.run).toHaveBeenCalledTimes(1);
  });
});

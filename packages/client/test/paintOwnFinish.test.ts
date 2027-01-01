// Structure paint over a kit tile's box in a finish of its own (Temple Terrace's stone): the card and the status line
// say it isn't paintable, a click and a right-click change nothing and say so, and Alt+click picks that stone up. What
// is refused, for every tile kind: packages/shared/test/paintTargets.test.ts. And over a building that takes no change, and
// over a linked copy, which asks whom the paint is for (editor/copyScope.ts).
import { describe, expect, it, vi } from 'vitest';
import { applyCommand, blockBoxes, buildMapGeometry, buildingDefinition, builtInSetPieces, coreMaterials, expandSetPieces, makeUniqueCommand, newMapDocument, resolveSurface, roomCommand, type EditCommand, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { PaintTools } from '../src/editor/paintTools.ts';
import { withCopyScope } from './withCopyScope.ts';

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
    placeLib: library,
    hoverFace: { box, normal: [0, 1, 0], localNormal: [0, 1, 0], distance: 5 },
    toast: vi.fn(),
    run: vi.fn(),
    palettes: { syncPaintUi: vi.fn() },
  };
  return { app, paint: new PaintTools(withCopyScope(app, library) as unknown as EditorApp) };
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

describe('Structure paint on a linked copy', () => {
  const bays = { x0: 20, y0: 20, x1: 21, y1: 21 };
  const start = newMapDocument('Linked');
  const drawn = roomCommand(start, bays, 0, 'room');
  if ('error' in drawn) throw new Error(drawn.error);
  const one = applyCommand(start, drawn.command);
  const first = one.setPieces![0]!;
  const linked: MapDocument = { ...one, setPieces: [{ ...first, id: 'one' }, { ...first, id: 'two', x: first.x + 5 }] };
  const wallOf = (map: MapDocument, id: string): WorldBox => blockBoxes(expandSetPieces(map, builtInSetPieces()).map).find((b) => b.sourceId.startsWith(`sp_${id}_`) && b.max[1] - b.min[1] > 2)!;
  /** Paint in hand over a wall of a copy; the question is noted, not drawn, and an edit is made. */
  const maker = () => {
    const { app, paint } = over(wallOf(linked, 'two'), linked);
    type Change = { label: string; all: (d: MapDocument) => { command: EditCommand } | { error: string } };
    const asked: (Change & { one?: string })[] = [];
    const scope = (app as unknown as EditorApp).copyScope;
    Object.assign(scope, { ask: (_id: string, _n: number, c: Change, made: { one: { command: EditCommand } | { error: string } }) => void asked.push({ ...c, ...('error' in made.one ? { one: made.one.error } : {}) }) });
    app.run.mockImplementation((_label: string, c: EditCommand | { error: string }) => {
      if ('error' in c) return false;
      Object.assign(app, { doc: applyCommand(app.doc, c) });
      Object.assign(app, { viewDoc: app.doc, expansion: expandSetPieces(app.doc, builtInSetPieces()) });
      return true;
    });
    const point = (id: string) => Object.assign(app, { hoverFace: { box: wallOf(app.doc, id), normal: [0, 1, 0], localNormal: [0, 1, 0], distance: 5 } });
    return { app, paint, asked, scope, point };
  };
  const RED = { material: 'core.pbr_brick_red', tint: null };

  it('the press asks and paints nothing; the answer that holds paints this copy alone, or all of them', () => {
    const m = maker();
    m.paint.paintStyle = RED;
    expect(m.paint.describe().click).toMatch(/^Click paints .* across this Building \(2 linked copies: it asks which\)/);
    m.paint.paintAtHover(false);
    expect([m.asked.map((c) => c.label), m.app.run.mock.calls.length]).toEqual([[expect.stringMatching(/^Paint .* across Building$/)], 0]);
    m.scope.set('two', 'one');
    expect(m.paint.describe().click).toContain('across this Building, on this copy only.');
    m.paint.paintAtHover(false);
    expect(m.app.doc.setPieces!.map((p) => p.overrides?.roles)).toEqual([undefined, { stone: RED }]);
    expect(m.app.doc.setPieceDefs).toBe(linked.setPieceDefs);
    // The look it has already: nothing, and nothing said.
    m.paint.paintAtHover(false);
    expect([m.app.run.mock.calls.length, m.app.toast.mock.calls]).toEqual([1, []]);
    // One part of it only, and Reset, which shows the paint across the copy again.
    m.paint.pieceScope = 'part';
    m.paint.paintStyle = { material: 'core.pbr_plaster_white', tint: null };
    m.paint.paintAtHover(false);
    expect(Object.keys(m.app.doc.setPieces![1]!.overrides!.paint!)).toHaveLength(1);
    m.paint.paintAtHover(true);
    expect(m.app.doc.setPieces![1]!.overrides).toEqual({ roles: { stone: RED } });
    // For all of them: the copy's own there goes, and both show it.
    m.scope.set('two', 'all');
    m.paint.pieceScope = 'piece';
    m.paint.paintAtHover(false);
    expect([m.app.doc.setPieces!.map((p) => p.overrides), m.app.doc.setPieceDefs![0]!.building!.roles]).toEqual([[undefined, undefined], { stone: m.paint.paintStyle }]);
  });

  it('a stroke that runs on to another linked copy leaves it as it is and says why, a press there asks', () => {
    const m = maker();
    m.paint.paintStyle = RED;
    m.scope.set('two', 'one');
    m.paint.paintAtHover(false);
    m.point('one');
    m.paint.paintAtHover(false, false);
    expect([m.app.run.mock.calls.length, m.app.toast.mock.calls]).toEqual([1, [['Building is linked too: click this copy by itself to say whether all of them change']]]);
    m.paint.paintAtHover(false);
    expect(m.asked).toHaveLength(1);
  });

  it('Make unique: the paint goes on the copy as it is then', () => {
    const m = maker();
    m.paint.paintStyle = RED;
    m.paint.paintAtHover(false);
    const unique = makeUniqueCommand(m.app.doc, 'two', builtInSetPieces());
    if ('error' in unique) throw new Error(unique.error);
    const after = applyCommand(m.app.doc, unique.command);
    const r = m.asked[0]!.all(after);
    if ('error' in r) throw new Error(r.error);
    const done = applyCommand(after, r.command);
    expect(done.setPieceDefs!.map((d) => d.building!.roles)).toEqual([undefined, { stone: RED }]);
  });

  it('paint all the copies have on one part can’t be reset on one of them: the press asks again, with the reason', () => {
    const m = maker();
    m.paint.pieceScope = 'part';
    m.paint.paintStyle = RED;
    m.scope.set('two', 'all');
    m.paint.paintAtHover(false);
    m.scope.set('two', 'one');
    m.paint.paintAtHover(true);
    expect([m.app.run.mock.calls.length, m.asked.map((c) => c.one)]).toEqual([1, ['The paint here is on all the copies: reset it for all of them, or Make unique']]);
    // Nothing painted there, and nothing said: the look it has.
    m.asked.length = 0;
    m.scope.set('two', 'all');
    m.paint.paintAtHover(true);
    m.paint.paintAtHover(true);
    expect([m.app.run.mock.calls.length, m.asked.length, m.app.toast.mock.calls]).toEqual([2, 0, []]);
  });
});

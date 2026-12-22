// Structure paint over a kit tile's box in a finish of its own (Temple Terrace's stone): the card and the status line
// say it isn't paintable, a click and a right-click change nothing and say so, and Alt+click picks that stone up. What
// is refused, for every tile kind: packages/shared/test/paintTargets.test.ts.
import { describe, expect, it, vi } from 'vitest';
import { buildMapGeometry, builtInSetPieces, coreMaterials, expandSetPieces, newMapDocument, resolveSurface, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { PaintTools } from '../src/editor/paintTools.ts';

const SAYS = 'Temple Terrace: this part has its own finish, not paintable';
const doc = ((d: MapDocument): MapDocument => ({ ...d, classicStructure: { ...d.classicStructure, tiles: [{ id: 'terrace', tile: 'jungle.terrace', x: 0, y: 0, z: 0, rotation: 0 }] } }))(newMapDocument('Terrace'));
const boxes = buildMapGeometry(doc).filter((b) => b.sourceId === 'terrace');
const stone = boxes.find((b) => b.surface)!;
const floor = boxes.find((b) => !b.surface)!;

/** The Paint tool with the pointer on a box's top. */
function over(box: WorldBox) {
  const library = builtInSetPieces();
  const app = {
    doc,
    viewDoc: doc,
    expansion: expandSetPieces(doc, library),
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

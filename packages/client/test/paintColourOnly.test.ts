// DYERS-TOOLS D (docs/design/art/2026-12-30-dyers-tools): choosing only a colour never changes a material. A pale stone
// block used to turn to red brick, the brush's first material. And the Material and Tint rows of what is selected.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, SetPieceDefinition, builtInSetPieces, buildMapGeometry, expandSetPieces, loadMap, newMapDocument, type EditCommand, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { PaintTools } from '../src/editor/paintTools.ts';
import { El, pageDom } from './pageDom.ts';
import { withCopyScope } from './withCopyScope.ts';

pageDom();
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
const { finishRows } = await import('../src/editor/finishRows.ts');

const library = builtInSetPieces();
const block = (id: string, x: number, o: object = {}) => ({ id, kind: 'block', position: [x, 0, 40], size: [2, 2, 2], yaw: 0, material: 'core.pbr_limestone', tint: null, ...o });
const PIECE = SetPieceDefinition.parse({ id: 'local.two', displayName: 'Two', category: 'Walls', family: 'custom', footprint: { cells: [[0, 0]], levels: [0, 1] }, parts: [0, 1, 2].map((i) => ({ kind: 'block', position: [i * 2, 0, 0], yaw: 0, size: [1, 2, 1], material: { role: 'stone' } })) });
const made = (): MapDocument => {
  const d = newMapDocument('colour', new Date(0));
  const r = loadMap({ ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [{ id: 'room', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 }, { id: 'hall', tile: 'core.yard', x: 1, y: 0, z: 0, rotation: 0, surfaces: { floor: { material: 'core.pbr_brick_red', tint: null } } }] }, setPieceDefs: [PIECE], setPieces: [{ id: 'copy', piece: PIECE.id, x: 4, y: 0, z: 0, rotation: 0, mirror: false, overrides: { paint: { 1: { material: 'core.stucco', tint: null } } } }], entities: [...d.entities, block('rock', 0), block('brick', 4, { material: 'core.pbr_brick_red', tint: '#ccbbaa' }), block('bare', 8, { material: null })] } as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
};
/** The Paint tool over a map, with the pointer on the top of a thing. */
function over(id: string, doc = made()) {
  const history = new EditHistory(doc);
  const expansion = expandSetPieces(doc, library);
  const box = buildMapGeometry(expansion.map).filter((b) => b.sourceId === id && (!id.startsWith('room') || b.kind === 'floor')).sort((a, b) => b.max[1] - a.max[1])[0]!;
  const app = {
    get doc() { return history.doc; },
    viewDoc: expansion.map, expansion, setPieceLib: library, placeLib: library,
    hoverFace: { box, normal: [0, 1, 0], localNormal: [0, 1, 0], distance: 5 },
    toast: vi.fn(),
    run: vi.fn((label: string, c: EditCommand) => (history.execute(label, c), true)),
    palettes: { syncPaintUi: vi.fn() },
  };
  return { app, history, paint: new PaintTools(withCopyScope(app, library) as unknown as EditorApp), of: (e: string) => history.doc.entities.find((x) => x.id === e) as Extract<MapEntity, { kind: 'block' }> };
}

describe('a colour chosen and no material', () => {
  it('colours a block and leaves its material', () => {
    const { paint, of } = over('rock');
    paint.pickTint('#3355aa');
    expect(paint.describe()).toMatchObject({ bad: false, click: expect.stringContaining('Click paints the colour #3355aa (its material stays) on this block') });
    paint.paintAtHover(false);
    expect([of('rock').material, of('rock').tint]).toEqual(['core.pbr_limestone', '#3355aa']);
  });

  it('on many blocks each keeps its own, and one in the theme\'s paint is left', () => {
    const { paint, of, history } = over('rock');
    paint.pickTint('#3355aa');
    paint.paintScope = 'all';
    paint.paintAtHover(false);
    expect(['rock', 'brick', 'bare'].map((e) => [of(e).material, of(e).tint])).toEqual([['core.pbr_limestone', '#3355aa'], ['core.pbr_brick_red', '#3355aa'], [null, null]]);
    history.undo();
    expect(of('brick').tint).toBe('#ccbbaa');
    const bare = over('bare');
    bare.paint.pickTint('#3355aa');
    bare.paint.paintAtHover(false);
    expect(bare.app.run).not.toHaveBeenCalled();
    expect(bare.app.toast.mock.calls[0]![0]).toContain('pick a material for it first');
  });

  it('on tiles and set pieces too, however wide it paints', () => {
    const tiles = over('room');
    tiles.paint.pickTint('#3355aa');
    const theme = tiles.paint.currentLook(tiles.paint.paintTarget() as never).material.id;
    tiles.paint.paintScope = 'all';
    tiles.paint.paintAtHover(false);
    expect(tiles.history.doc.classicStructure.tiles.map((t) => t.surfaces?.floor)).toEqual([{ material: theme, tint: '#3355aa' }, { material: 'core.pbr_brick_red', tint: '#3355aa' }]);
    // Across a piece: the part painted by hand stays in its own material.
    const piece = over('sp_copy_0');
    const was = piece.paint.currentLook(piece.paint.paintTarget() as never).material.id;
    piece.paint.pickTint('#3355aa');
    piece.paint.paintAtHover(false);
    const o = piece.history.doc.setPieces![0]!.overrides!;
    expect([o.roles, o.paint]).toEqual([{ stone: { material: was, tint: '#3355aa' } }, { 1: { material: 'core.stucco', tint: '#3355aa' } }]);
    // From that part: it alone.
    const own = over('sp_copy_1');
    own.paint.pickTint('#3355aa');
    own.paint.paintAtHover(false);
    expect(own.history.doc.setPieces![0]!.overrides).toEqual({ paint: { 1: { material: 'core.stucco', tint: '#3355aa' } } });
  });

  it('a material picked by hand takes the colour with it, and the tick lays it down again', () => {
    const { paint, of } = over('rock');
    paint.pickTint('#3355aa');
    paint.pickMaterial('core.stucco');
    paint.pickTint('#aa5533');
    expect([paint.colourOnly, paint.paintStyle]).toEqual([false, { material: 'core.stucco', tint: '#aa5533' }]);
    paint.colourOnly = true;
    paint.paintAtHover(false);
    expect([of('rock').material, of('rock').tint]).toEqual(['core.pbr_limestone', '#aa5533']);
    paint.colourOnly = false;
    paint.paintAtHover(false);
    expect([of('rock').material, of('rock').tint]).toEqual(['core.stucco', '#aa5533']);
  });
});

describe('the Material and Tint rows of what is selected', () => {
  const rows = (ids: string[], one = false) => {
    const t = over('rock');
    const el = finishRows(t.app as never, ids, one) as unknown as El;
    const at = (id: string) => el?.querySelector(`#${id}`) as (El & { value: string }) | null;
    const change = (id: string, value: string) => ((at(id)!.value = value), at(id)!.dispatch('change', { target: at(id) }));
    return { ...t, el, at, change };
  };
  it('says mixed where they differ, and changes only what is touched', () => {
    const r = rows(['rock', 'brick', 'bare']);
    expect(r.at('ed-finish-material')!.value).toBe('@mixed');
    expect(r.el.textContent).toContain('Tint (mixed)');
    r.change('ed-finish-tint', '#3355aa');
    expect(['rock', 'brick', 'bare'].map((e) => [r.of(e).material, r.of(e).tint])).toEqual([['core.pbr_limestone', '#3355aa'], ['core.pbr_brick_red', '#3355aa'], [null, null]]);
    const m = rows(['rock', 'brick']);
    m.change('ed-finish-material', 'core.stucco');
    expect(['rock', 'brick'].map((e) => [m.of(e).material, m.of(e).tint])).toEqual([['core.stucco', null], ['core.stucco', '#ccbbaa']]);
    expect(m.app.run).toHaveBeenCalledTimes(1);
    m.change('ed-finish-material', '@mixed');
    expect(m.app.run).toHaveBeenCalledTimes(1);
  });
  it("one block's card has the tint alone; the theme's paint says why it has none", () => {
    const r = rows(['brick'], true);
    expect([r.at('ed-finish-material'), r.at('ed-finish-tint')!.value]).toEqual([null, '#ccbbaa']);
    const bare = rows(['bare'], true);
    expect([bare.at('ed-finish-tint'), bare.el.textContent]).toEqual([null, expect.stringContaining('takes no tint')]);
  });
});


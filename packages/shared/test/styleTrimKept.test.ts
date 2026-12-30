// STYLE-TRIM F2a (docs/design/art/2026-12-29-style-trim/FORMAT.md): "Save as my style…" keeps the trim that is worn, on the
// building and its copies as it stood to the box. (Until then a style of your own held materials only and all of it went.)
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingsOn,
  builtInSetPieces,
  changeStyleCommand,
  dressBuildingCommand,
  expandSetPieces,
  invertCommand,
  loadMap,
  lookLossNote,
  newMapDocument,
  openingCommand,
  roomCommand,
  saveLookCommand,
  serializeMap,
  setPieceTrim,
  setRoofCommand,
  withMapLooks,
  type EditCommand,
  type MapDocument,
  type SetPieceLibrary,
  type SetPieceRolePack,
} from '../src/index.ts';

const shipped = builtInSetPieces();
/** Look D on a style of the test's own (no shipped style gives it): patterned band, damp base, cornice. */
const jade: SetPieceRolePack = { ...shipped.packs.get('imperial')!, id: 'test_jade', displayName: 'Jade', themes: [], building: { trim: { frieze: { material: 'core.jade_band' }, damp: { role: 'stone', shade: '#8a8a80' }, cornice: { role: 'trim' } } } };
const lib: SetPieceLibrary = { ...shipped, packs: new Map([...shipped.packs, [jade.id, jade]]) };

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 2 × 1-bay house of two storeys with a door and a flat roof on a new empty map; `turned`: a linked copy beside it, turned and mirrored. */
function house(turned = false, theme?: string): MapDocument {
  const d = newMapDocument('trim', new Date(0));
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: theme ?? d.classicStructure.theme }, terrain: null };
  for (const z of [0, 1]) doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 0 }, z));
  doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'door'));
  doc = run(doc, setRoofCommand(doc, buildingsOn(doc)[0]!.placement.id, 'flat', undefined));
  const p = buildingsOn(doc)[0]!.placement;
  return turned ? { ...doc, setPieces: [...doc.setPieces!, { ...p, id: `${p.id}_b`, x: p.x + 8, rotation: 1, mirror: true }] } : doc;
}
/** Every trim box as it is drawn, copy by copy. */
const trim = (doc: MapDocument) => buildingsOn(doc).flatMap((b) => setPieceTrim(b.placement, b.def, doc.classicStructure.theme, withMapLooks(doc, lib)).map((x) => JSON.stringify([x.min, x.max, x.yaw ?? 0, x.surface ?? null, x.texOrigin ?? null]))).sort();
const save = (doc: MapDocument, name = 'Mine', id = 'my_mine') => ok(saveLookCommand(doc, buildingsOn(doc)[0]!.placement.id, name, id, lib));
const reopened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
};

describe('Save as my style… keeps the trim that is worn', () => {
  it.each(['collegiate', 'imperial', 'urban', 'medieval', 'test_jade'])('%s: the same boxes in the same materials before and after, on a turned and mirrored copy too', (style) => {
    let doc = house(true);
    doc = run(doc, changeStyleCommand(doc, buildingsOn(doc)[0]!.placement.id, style, { library: lib }));
    const before = trim(doc);
    expect(before.length).toBeGreaterThan(8);
    const saved = save(doc);
    const after = applyCommand(doc, saved.command);
    expect(trim(after)).toEqual(before);
    expect(lookLossNote(doc, buildingsOn(doc)[0]!.placement.id, saved, lib) ?? '').not.toContain('trim');
    // Saved, reopened, and one step back.
    expect(trim(reopened(after))).toEqual(before);
    expect(serializeMap(applyCommand(after, invertCommand(saved.command)))).toBe(serializeMap(doc));
  });

  it("a building that follows the map's theme keeps the trim of the theme's style", () => {
    const doc = house(false, 'core.imperial');
    const before = trim(doc);
    expect(before.length).toBeGreaterThan(8);
    expect(trim(applyCommand(doc, save(doc).command))).toEqual(before);
  });

  it('a storey in a style of its own keeps its trim, and the saved style holds the building’s', () => {
    let doc = house();
    const id = buildingsOn(doc)[0]!.placement.id;
    doc = run(doc, changeStyleCommand(doc, id, 'imperial'));
    doc = run(doc, changeStyleCommand(doc, id, 'medieval', { scope: 'storey', storey: 1 }));
    const before = trim(doc);
    const saved = save(doc);
    expect(trim(applyCommand(doc, saved.command))).toEqual(before);
    expect(Object.keys(saved.look.building?.trim ?? {}).sort()).toEqual(Object.keys(shipped.packs.get('imperial')!.building!.trim!).sort());
  });

  it('the upper storeys keep their own materials (Medieval Village), but where the building’s Materials cover them', () => {
    const blocks = (doc: MapDocument) => expandSetPieces(doc, lib).map.entities.flatMap((e) => (e.kind === 'block' ? [JSON.stringify([e.id, e.position, e.size, e.material, e.tint])] : []));
    let doc = house(true);
    const id = buildingsOn(doc)[0]!.placement.id;
    doc = run(doc, changeStyleCommand(doc, id, 'medieval'));
    const saved = save(doc);
    expect(saved.look.building!.upper).toEqual(shipped.packs.get('medieval')!.building!.upper);
    const after = applyCommand(doc, saved.command);
    expect(blocks(after)).toEqual(blocks(doc));
    expect([blocks(reopened(after)), lookLossNote(doc, id, saved, lib)]).toEqual([blocks(doc), null]);
    const brick = run(doc, dressBuildingCommand(doc, id, { roles: { stone: { material: 'core.pbr_brick_old', tint: null } } }, lib));
    const own = save(brick);
    expect(own.look.building).not.toHaveProperty('upper');
    expect(blocks(applyCommand(brick, own.command))).toEqual(blocks(brick));
  });

  it('a style without trim gives none, and its file says nothing of it', () => {
    let doc = house();
    doc = run(doc, changeStyleCommand(doc, buildingsOn(doc)[0]!.placement.id, 'suburban'));
    const saved = save(doc);
    expect(trim(applyCommand(doc, saved.command))).toEqual([]);
    expect(saved.look).not.toHaveProperty('building');
  });
});

// MapMaker step 3.2, Dress (docs/MAPMAKER_DRESS.md sections 2 to 4): Change style. A click puts a building (every linked
// copy, since its style lives with the building) or a kit set piece (this copy, or every copy of it) in a style; the
// hover says what a click does; Alt-click picks a style up; paint stays on top until "Clear its paint too"; the cards
// come in three groups; and a style never changes collision.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingsOn,
  builtInSetPieces,
  changeStyleCommand,
  changeStyleHover,
  changeStyleTargets,
  clearPaintCommand,
  dressBuildingCommand,
  expandSetPieces,
  hasPaint,
  invertCommand,
  mapStyleLine,
  newMapDocument,
  openingCommand,
  roomCommand,
  styleGroups,
  styleOf,
  styleSampleBuilding,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type SetPiecePlacement,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Change style');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 3 × 2-bay house with a door, and two more linked copies of it. */
const houses = (): MapDocument => {
  let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
  doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door'));
  const p = doc.setPieces![0]!;
  return { ...doc, setPieces: [p, { ...p, id: `${p.id}_b`, x: p.x + 4 }, { ...p, id: `${p.id}_c`, x: p.x + 8 }] };
};
const kit = [...lib.pieces.values()].find((d) => !d.building && d.parts.some((x) => 'material' in x || 'tile' in x))!;
/** Three copies of one kit set piece. */
const kits = (): MapDocument => {
  const at = (id: string, x: number): SetPiecePlacement => ({ id, piece: kit.id, x, y: 0, z: 0, rotation: 0, mirror: false });
  return { ...blank(), setPieces: [at('k1', 0), at('k2', 6), at('k3', 12)] };
};
type Block = Extract<MapEntity, { kind: 'block' }>;
const shapes = (doc: MapDocument): string =>
  JSON.stringify(
    expandSetPieces(doc, lib)
      .map.entities.filter((e): e is Block => e.kind === 'block')
      .map((b) => [...b.position, ...b.size, b.rotation ?? 0].map((n) => Number(n).toFixed(2)).join())
      .sort(),
  );

describe('Change style on a building', () => {
  it('puts the building in the style: stored with it, so every linked copy wears it, in one undo step', () => {
    const doc = houses();
    const id = doc.setPieces![0]!.id;
    const t = changeStyleTargets(doc, id, 'copy');
    expect(t).toMatchObject({ building: true, copies: 3, ids: [id] });
    const r = ok(changeStyleCommand(doc, id, 'medieval'));
    const after = applyCommand(doc, r.command);
    expect(buildingsOn(after)[0]!.def.building.style).toBe('medieval');
    for (const p of after.setPieces!) expect(styleOf(after, p.id)).toBe('medieval');
    expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
  });

  it('says on hover what a click does, and that a copy already wears it', () => {
    const doc = houses();
    const id = doc.setPieces![0]!.id;
    const name = buildingsOn(doc)[0]!.def.displayName;
    const h = changeStyleHover(doc, id, 'medieval', 'copy')!;
    expect(h.same).toBe(false);
    expect(h.text).toMatch(new RegExp(`^Change style: ${name} \\(3 copies\\) → Medieval Village`));
    const after = run(doc, changeStyleCommand(doc, id, 'medieval'));
    expect(changeStyleHover(after, id, 'medieval', 'copy')).toMatchObject({ same: true });
    expect(changeStyleCommand(after, id, 'medieval')).toMatchObject({ error: expect.stringMatching(/already/) });
    expect(changeStyleHover(doc, 'nothing', 'medieval', 'copy')).toBeNull();
  });

  it("back to the map theme's ('' clears the style); never changes a wall, an opening or the roof (collision)", () => {
    const doc = houses();
    const id = doc.setPieces![0]!.id;
    const before = shapes(doc);
    // Frontier and Medieval bring timber posts (inside faces move at most 0.2 m, as the Posts row): compare a style
    // with square posts' shapes against the theme's.
    const neon = run(doc, changeStyleCommand(doc, id, 'neon'));
    expect(shapes(neon)).toBe(before);
    const back = run(neon, changeStyleCommand(neon, id, ''));
    expect(buildingsOn(back)[0]!.def.building.style).toBeUndefined();
    expect(shapes(back)).toBe(before);
  });

  it('keeps paint and Materials on top; Clear its paint too takes them off the building (one undo step)', () => {
    let doc = houses();
    const id = doc.setPieces![0]!.id;
    doc = run(doc, dressBuildingCommand(doc, id, { roles: { stone: { material: 'core.pbr_brick_red', tint: null } }, paint: [{ at: ['0:wall:h0,0'], style: { material: 'core.pbr_steel', tint: '#aa0000' } }] }));
    expect(hasPaint(doc, [id])).toBe(true);
    const styled = run(doc, changeStyleCommand(doc, id, 'medieval'));
    const b = buildingsOn(styled)[0]!.def.building;
    expect(b.style).toBe('medieval');
    expect(b.roles?.stone?.material).toBe('core.pbr_brick_red');
    expect(Object.keys(b.paint ?? {}).length).toBe(1);
    const clear = ok(clearPaintCommand(styled, [id]));
    const cleared = applyCommand(styled, clear);
    const c = buildingsOn(cleared)[0]!.def.building;
    expect([c.style, c.roles, c.paint]).toEqual(['medieval', undefined, undefined]);
    expect(hasPaint(cleared, [id])).toBe(false);
    expect(clearPaintCommand(cleared, [id])).toMatchObject({ error: expect.any(String) });
    expect(applyCommand(cleared, invertCommand(clear))).toEqual(styled);
  });
});

describe('Change style on a kit set piece', () => {
  it('changes this copy only, or every copy of it on the map (the scope)', () => {
    const doc = kits();
    expect(changeStyleTargets(doc, 'k2', 'copy')).toMatchObject({ building: false, ids: ['k2'], copies: 3 });
    expect(changeStyleTargets(doc, 'k2', 'every').ids).toEqual(['k2', 'k1', 'k3']);
    const one = run(doc, changeStyleCommand(doc, 'k2', 'medieval', { scope: 'copy' }));
    expect(one.setPieces!.map((p) => p.pack ?? '')).toEqual(['', 'medieval', '']);
    const all = run(doc, changeStyleCommand(doc, 'k2', 'medieval', { scope: 'every' }));
    expect(all.setPieces!.map((p) => p.pack)).toEqual(['medieval', 'medieval', 'medieval']);
    expect(changeStyleHover(doc, 'k2', 'medieval', 'every')!.text).toMatch(/\(3 copies\) → Medieval Village/);
    expect(changeStyleHover(doc, 'k2', 'medieval', 'copy')!.text).toMatch(/\(this copy\) → Medieval Village/);
  });

  it("Alt-click's pick-up reads the copy's own style first; Clear its paint too takes its Materials and paint", () => {
    let doc = kits();
    doc = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'k1' ? { ...p, pack: 'neon', overrides: { roles: { stone: { material: 'core.pbr_brick_red' } }, paint: { '0': { material: 'core.pbr_steel' } }, hide: [1] } } : p)) } as MapDocument;
    expect(styleOf(doc, 'k1')).toBe('neon');
    expect(styleOf(doc, 'k2')).toBe('');
    const cleared = run(doc, { command: ok(clearPaintCommand(doc, ['k1'])) });
    expect(cleared.setPieces![0]!.overrides).toEqual({ hide: [1] });
    expect(cleared.setPieces![0]!.pack).toBe('neon');
  });
});

describe('the style cards', () => {
  it("come in three groups: the map theme's styles, yours, all the rest; each style once", () => {
    const withMine = { ...lib, packs: new Map([...lib.packs, ['my_brick', { id: 'my_brick', displayName: 'Brick', themes: [], roles: {} }]]) };
    const g = styleGroups('core.medieval', withMine, new Set(['medieval']));
    expect(g.themes.map((p) => p.id)).toContain('medieval');
    expect(g.mine.map((p) => p.id)).toEqual(['my_brick']);
    const ids = [...g.themes, ...g.mine, ...g.all].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(withMine.packs.size);
  });

  it("the Styles tab's first line names the map's theme and its style", () => {
    expect(mapStyleLine('Medieval', 'core.medieval', lib)).toBe('Map theme: Medieval · its style: Medieval Village');
  });

  it('each card pictures the same sample house: two storeys, a door, windows and a gable roof, in that style', () => {
    const a = styleSampleBuilding('medieval');
    const b = styleSampleBuilding();
    expect(a.def).toBe(b.def);
    expect(a.placement.pack).toBe('medieval');
    expect(b.placement.pack).toBeUndefined();
    expect(a.def.building!.storeys.length).toBe(2);
    expect(a.def.building!.roof).toBe('gable');
  });
});

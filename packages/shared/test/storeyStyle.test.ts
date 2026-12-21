// MapMaker step 3.3, Storey styles (docs/MAPMAKER_DRESS.md sections 3 to 5): a storey in a style of its own (Change
// style with the scope on One storey, or the storey's row on the building's card), and a style's `upper` rule (its
// materials for the storeys above the ground storey: Medieval Village is stone below, timber and plaster above). The
// ladder, most specific first: paint on one part, Materials, a storey's style, the structure's style (its upper rule on
// the storeys above the ground), the map's theme. A copy's own style (old data) stays on top of the building's.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingsOn,
  builtInSetPieces,
  changeStyleCommand,
  changeStyleHover,
  changeStyleTargets,
  deriveBuilding,
  designedBuilding,
  designedStructure,
  designerMap,
  dressBuildingCommand,
  expandSetPieces,
  invertCommand,
  MapDocument as MapSchema,
  newMapDocument,
  openingCommand,
  placeStructureCommand,
  roomCommand,
  saveStructureCommand,
  setPiecePartId,
  storeyName,
  storeyOfPart,
  styleOf,
  styleSampleBuilding,
  withDesignJoined,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type SetPieceLibrary,
  type SetPieceLookDef,
  type SetPieceRolePack,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (theme = 'core.urban'): MapDocument => {
  const d = newMapDocument('Storey styles');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 3 × 2-bay house, two storeys, a door, and two more linked copies of it. */
const houses = (theme?: string): MapDocument => {
  const b = blank(theme);
  let doc = run(b, roomCommand(b, { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
  doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 2, y1: 1 }, 1));
  doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door'));
  const p = doc.setPieces![0]!;
  return { ...doc, setPieces: [p, { ...p, id: `${p.id}_b`, x: p.x + 4 }, { ...p, id: `${p.id}_c`, x: p.x + 8 }] };
};
type Block = Extract<MapEntity, { kind: 'block' }>;
const blocks = (doc: MapDocument, library: SetPieceLibrary = lib): Block[] => expandSetPieces(doc, library).map.entities.filter((e): e is Block => e.kind === 'block');
/** The materials the walls of storey `z` of the first copy are drawn in. */
const wallsAt = (doc: MapDocument, z: number, library: SetPieceLibrary = lib): Set<string> => {
  const b = buildingsOn(doc, library)[0]!;
  const d = deriveBuilding(b.def.building);
  const drawn = new Map(blocks(doc, library).map((e) => [e.id, e]));
  return new Set(d.rules.flatMap((r, i) => (r === 'wall' && d.addresses[i]![0]!.startsWith(`${z}:`) ? [String(drawn.get(setPiecePartId(b.placement.id, i))?.material)] : [])));
};
const shapes = (doc: MapDocument): string =>
  JSON.stringify(
    blocks(doc)
      .map((b) => [...b.position, ...b.size, b.yaw].map((n) => Number(n).toFixed(2)).join())
      .sort(),
  );
const stone = (id: string): string => lib.packs.get(id)!.roles.stone!.material;
/** The library with one more style: Test Upper, brick below and steel above. */
const withUpper = (): SetPieceLibrary => {
  const packs = new Map(lib.packs);
  const pack: SetPieceRolePack = { id: 'test_upper', displayName: 'Test Upper', themes: [], roles: { stone: { material: 'core.pbr_brick_red', tint: null } }, building: { upper: { stone: { material: 'core.pbr_steel', tint: null } } } };
  packs.set(pack.id, pack);
  return { ...lib, packs };
};

describe('a style’s upper rule', () => {
  it('Medieval Village is stone on the ground storey and timber and plaster above it, in one click', () => {
    const upper = lib.packs.get('medieval')!.building?.upper;
    expect(upper?.stone?.material).toBe('core.timber_frame');
    let doc = houses();
    doc = run(doc, changeStyleCommand(doc, doc.setPieces![0]!.id, 'medieval'));
    expect(wallsAt(doc, 0)).toEqual(new Set([stone('medieval')]));
    expect(wallsAt(doc, 1)).toEqual(new Set(['core.timber_frame']));
  });

  it('reaches a building that follows the map theme, and a copy in a style of its own (old data)', () => {
    const library = withUpper();
    // The map theme's style: a building with no style of its own on a Medieval Village map.
    const themed = houses('core.medieval');
    expect(wallsAt(themed, 1)).toEqual(new Set(['core.timber_frame']));
    // A copy that names its own style (a map from before v69): that style's upper rule.
    const doc = houses();
    const own: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, pack: 'test_upper' })) };
    expect(wallsAt(own, 0, library)).toEqual(new Set(['core.pbr_brick_red']));
    expect(wallsAt(own, 1, library)).toEqual(new Set(['core.pbr_steel']));
  });

  it('the upper storeys’ walls, floors and posts say their storey; a one-storey building names none, as before', () => {
    const d = deriveBuilding(buildingsOn(houses())[0]!.def.building);
    const named = d.parts.flatMap((q, i) => (q.kind === 'block' && q.material && typeof q.material === 'object' && 'storey' in q.material ? [[d.rules[i], q.material.storey, d.addresses[i]![0]!.split(':')[0]] as const] : []));
    expect(named.length).toBeGreaterThan(0);
    for (const [, storey, at] of named) expect(String(storey)).toBe(at);
    // (Its parapet stands on the top storey's walls, and goes with them.)
    expect(new Set(named.map(([rule]) => rule))).toEqual(new Set(['wall', 'floor', 'corner', 'parapet']));
    expect(named.every(([, storey]) => storey === 1)).toBe(true);
    const b = blank();
    const one = run(b, roomCommand(b, { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
    expect(JSON.stringify(deriveBuilding(buildingsOn(one)[0]!.def.building).parts)).not.toContain('"storey"');
  });

  it('the style cards show it: the sample house in Medieval Village has a timber upper storey, its gable ends too', () => {
    const { def, placement } = styleSampleBuilding('medieval');
    const doc: MapDocument = { ...blank(), setPieceDefs: [def], setPieces: [placement] };
    expect(wallsAt(doc, 1)).toEqual(new Set(['core.timber_frame']));
    expect(wallsAt(doc, 0)).toEqual(new Set([stone('medieval')]));
    // The gable ends (wall, as step 3.0 made them) are the top storey's walls carried up: timber too; the roof stays tiles.
    const d = deriveBuilding(def.building!);
    const drawn = new Map(blocks(doc).map((e) => [e.id, e]));
    const roof = d.rules.flatMap((r, i) => (r === 'roof' ? [drawn.get(setPiecePartId(placement.id, i))?.material] : []));
    expect(roof).toContain('core.timber_frame');
    expect(roof).toContain(lib.packs.get('medieval')!.roles.roof!.material);
    expect(roof).not.toContain(stone('medieval'));
  });
});

describe('the ladder with storey styles (each level wins over the ones below)', () => {
  it('theme < style < its upper rule < a storey’s style < Materials < paint; a copy’s own style stays on top', () => {
    const library = withUpper();
    let doc = houses('core.frontier');
    const id = doc.setPieces![0]!.id;
    // 5. The map's theme (through its style).
    expect(wallsAt(doc, 1, library)).toEqual(new Set([stone('frontier')]));
    // 4. The structure's style, and its upper rule above the ground storey.
    doc = run(doc, changeStyleCommand(doc, id, 'test_upper', { library }));
    expect(wallsAt(doc, 0, library)).toEqual(new Set(['core.pbr_brick_red']));
    expect(wallsAt(doc, 1, library)).toEqual(new Set(['core.pbr_steel']));
    // 3. A storey's style, over the structure's (and its upper rule).
    doc = run(doc, changeStyleCommand(doc, id, 'military', { scope: 'storey', storey: 1, library }));
    expect(wallsAt(doc, 1, library)).toEqual(new Set([stone('military')]));
    expect(wallsAt(doc, 0, library)).toEqual(new Set(['core.pbr_brick_red']));
    // A storey's style on the ground storey too.
    const ground = run(doc, changeStyleCommand(doc, id, 'collegiate', { scope: 'storey', storey: 0, library }));
    expect(wallsAt(ground, 0, library)).toEqual(new Set([stone('collegiate')]));
    // 2. Materials across the structure, over a storey's style.
    const mats = run(doc, dressBuildingCommand(doc, id, { roles: { stone: { material: 'core.pbr_floorboards', tint: null } } }, library));
    expect(wallsAt(mats, 1, library)).toEqual(new Set(['core.pbr_floorboards']));
    // 1. Paint on one part, over everything.
    const painted = run(mats, dressBuildingCommand(mats, id, { paint: [{ at: ['1:wall:h0,0'], style: { material: 'core.pbr_steel', tint: '#aa0000' } }] }, library));
    expect(wallsAt(painted, 1, library)).toEqual(new Set(['core.pbr_floorboards', 'core.pbr_steel']));
    // A copy in a style of its own (old data) wears that, storey styles and all, under Materials and paint.
    const own: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, pack: 'neon' })) };
    expect(wallsAt(own, 1, library)).toEqual(new Set([stone('neon')]));
  });
});

describe('Change style, scope One storey', () => {
  it('puts one storey in a style: stored with the building (every linked copy), one undo step, collision unchanged', () => {
    let doc = houses();
    const id = doc.setPieces![0]!.id;
    doc = run(doc, changeStyleCommand(doc, id, 'medieval'));
    expect(changeStyleTargets(doc, id, 'storey')).toMatchObject({ building: true, copies: 3, ids: [id] });
    const r = ok(changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1 }));
    const after = applyCommand(doc, r.command);
    const b = buildingsOn(after)[0]!.def.building;
    expect(b.style).toBe('medieval');
    expect(b.storeys.find((s) => s.z === 1)!.style).toBe('frontier');
    expect(b.storeys.find((s) => s.z === 0)!.style).toBeUndefined();
    expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
    // Frontier and Medieval both have timber posts: nothing moves.
    expect(shapes(after)).toBe(shapes(doc));
    // Every copy wears it.
    const drawn = blocks(after);
    for (const p of after.setPieces!) expect(drawn.some((e) => e.id.startsWith(`sp_${p.id}_`) && e.material === stone('frontier'))).toBe(true);
    expect(styleOf(after, id, lib, 1)).toBe('frontier');
    expect(styleOf(after, id, lib, 0)).toBe('medieval');
  });

  it('says on hover which storey a click changes; the building’s style back with the map theme’s card', () => {
    let doc = houses();
    const id = doc.setPieces![0]!.id;
    const name = buildingsOn(doc)[0]!.def.displayName;
    doc = run(doc, changeStyleCommand(doc, id, 'medieval'));
    const h = changeStyleHover(doc, id, 'frontier', 'storey', lib, 1)!;
    expect(h).toMatchObject({ same: false });
    expect(h.text).toBe(`Change style: ${name}, storey 2 (3 copies) → Frontier Dust (now Medieval Village)`);
    expect(changeStyleHover(doc, id, 'frontier', 'storey', lib, 0)!.text).toMatch(/, ground storey \(3 copies\) → Frontier Dust/);
    doc = run(doc, changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1 }));
    expect(changeStyleHover(doc, id, 'frontier', 'storey', lib, 1)).toMatchObject({ same: true });
    expect(changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1 })).toMatchObject({ error: expect.stringMatching(/already/) });
    // '' (the map theme's card) on a storey: it follows the building's style again.
    expect(changeStyleHover(doc, id, '', 'storey', lib, 1)!.text).toMatch(/storey 2 \(3 copies\) → the building's \(Medieval Village\)/);
    const back = run(doc, changeStyleCommand(doc, id, '', { scope: 'storey', storey: 1 }));
    expect(buildingsOn(back)[0]!.def.building.storeys.every((s) => !s.style)).toBe(true);
    expect(changeStyleCommand(back, id, '', { scope: 'storey', storey: 1 })).toMatchObject({ error: expect.stringMatching(/already/) });
    // A storey it hasn't got.
    expect(changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 4 })).toMatchObject({ error: expect.stringMatching(/storey/) });
  });

  it('a style of your own on a storey goes into the map with it, and leaves when nothing wears it', () => {
    let doc = houses();
    const id = doc.setPieces![0]!.id;
    const look: SetPieceLookDef = { id: 'my_brick_top', displayName: 'Brick top', roles: { stone: { material: 'core.pbr_brick_red', tint: '#884433' } } };
    doc = run(doc, changeStyleCommand(doc, id, 'my_brick_top', { scope: 'storey', storey: 1, look }));
    expect(doc.lookDefs?.map((l) => l.id)).toEqual(['my_brick_top']);
    expect(blocks(doc).some((e) => e.tint === '#884433')).toBe(true);
    doc = run(doc, changeStyleCommand(doc, id, '', { scope: 'storey', storey: 1 }));
    expect(doc.lookDefs).toBeUndefined();
  });

  it('on a kit set piece the scope is the copy (a set piece has no storeys of its own)', () => {
    const kit = [...lib.pieces.values()].find((d) => !d.building && d.parts.some((x) => 'material' in x || 'tile' in x))!;
    const doc: MapDocument = { ...blank(), setPieces: [{ id: 'k1', piece: kit.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }, { id: 'k2', piece: kit.id, x: 6, y: 0, z: 0, rotation: 0, mirror: false }] };
    expect(changeStyleTargets(doc, 'k1', 'storey')).toMatchObject({ building: false, ids: ['k1'] });
    const after = run(doc, changeStyleCommand(doc, 'k1', 'medieval', { scope: 'storey', storey: 1 }));
    expect(after.setPieces!.map((p) => p.pack ?? null)).toEqual(['medieval', null]);
  });

  it('the storey a click lands on: the part’s storey', () => {
    const doc = houses();
    const b = buildingsOn(doc)[0]!;
    const d = deriveBuilding(b.def.building);
    const up = d.addresses.findIndex((a) => a[0]!.startsWith('1:wall:'));
    const down = d.addresses.findIndex((a) => a[0]!.startsWith('0:wall:'));
    expect(storeyOfPart(doc, b.placement.id, up)).toBe(1);
    expect(storeyOfPart(doc, b.placement.id, down)).toBe(0);
    expect(storeyOfPart(doc, 'nothing', 0)).toBeNull();
    expect([storeyName(0), storeyName(1), storeyName(2), storeyName(-1)]).toEqual(['ground storey', 'storey 2', 'storey 3', 'basement']);
  });

  it('a storey’s style stays through an edit, and the map still loads', () => {
    let doc = houses();
    const id = doc.setPieces![0]!.id;
    doc = run(doc, changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1 }));
    doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 1, 'window'));
    doc = run(doc, openingCommand(doc, { bay: [2, 1], side: 'N' }, 0, 'window'));
    expect(buildingsOn(doc)[0]!.def.building.storeys.find((s) => s.z === 1)!.style).toBe('frontier');
    expect(wallsAt(doc, 1)).toEqual(new Set([stone('frontier')]));
    expect(() => MapSchema.parse(doc)).not.toThrow();
  });
});

describe('a saved structure keeps its storey styles', () => {
  it('designed with a storey in another style, saved and placed on a map in another theme: it stands in them', () => {
    const design = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, withDesignJoined(doc, ok(r).command, lib));
    let { doc } = designerMap(null);
    doc = design(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 'room', lib));
    doc = design(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, 1, 'room', lib));
    const id = designedBuilding(doc, lib)!.placement.id;
    doc = design(doc, changeStyleCommand(doc, id, 'collegiate', { library: lib }));
    doc = design(doc, changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1, library: lib }));
    const town = blank('core.urban');
    const s = saveStructureCommand(town, designedStructure(doc, lib)!, { id: 'local.mix', displayName: 'Mix', prev: null, moved: [0, 0] });
    expect(s.def.building.style).toBe('collegiate');
    expect(s.def.building.storeys.find((x) => x.z === 1)?.style).toBe('frontier');
    let map = applyCommand(town, s.command);
    map = applyCommand(map, ok(placeStructureCommand(map, s.def, { x: 0, y: 0, rotation: 0, seat: { mode: 'free' }, ground: 'none', datum: 0 }, lib)).command);
    expect(wallsAt(map, 0)).toEqual(new Set([stone('collegiate')]));
    expect(wallsAt(map, 1)).toEqual(new Set([stone('frontier')]));
  });
});

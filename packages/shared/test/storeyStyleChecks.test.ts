// MapMaker 3.3, Storey styles: the checks GPT's master list asks of it (UX01 and the MapMaker rows): linked copies, one
// Undo for the whole storey change on every copy, paint and Materials set elsewhere kept through a storey restyle, and
// My styles saved before 3.3 (roles only: a browser library entry, a map's `lookDefs`) loading and going on a storey.
// Also the roof slab under a styled top storey: the roof's (docs/MAPMAKER_DRESS.md section 4: a storey's style is its
// walls, floor and posts; the band under the eaves is step 3b's cornice).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingsOn,
  builtInSetPieces,
  changeStyleCommand,
  deriveBuilding,
  dressBuildingCommand,
  expandSetPieces,
  invertCommand,
  MapDocument as MapSchema,
  migrateMapDocument,
  newMapDocument,
  openingCommand,
  roomCommand,
  saveLookCommand,
  setPiecePartId,
  setRoofCommand,
  SetPieceLookDef,
  type EditCommand,
  type MapDocument,
  type MapEntity,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (theme = 'core.urban'): MapDocument => {
  const d = newMapDocument('Storey checks');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 3 × 2-bay house, two storeys, a door; then two more linked copies, one turned, one turned and mirrored. */
const houses = (base: MapDocument = blank()): MapDocument => {
  let doc = run(base, roomCommand(base, { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
  doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 2, y1: 1 }, 1));
  doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door'));
  const p = buildingsOn(doc)[0]!.placement;
  const rest = (doc.setPieces ?? []).filter((x) => x.id !== p.id);
  return { ...doc, setPieces: [...rest, p, { ...p, id: `${p.id}_b`, x: p.x + 6, rotation: 1 }, { ...p, id: `${p.id}_c`, x: p.x + 12, rotation: 2, mirror: true }] };
};
type Block = Extract<MapEntity, { kind: 'block' }>;
const drawn = (doc: MapDocument): Map<string, Block> => new Map(expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block').map((e) => [e.id, e]));
/** What copy `pid`'s parts of rule `rule` on storey `z` are drawn in (material, tint). */
const look = (doc: MapDocument, pid: string, z: number, rule = 'wall'): Set<string> => {
  const b = buildingsOn(doc).find((x) => x.placement.id === pid)!;
  const d = deriveBuilding(b.def.building);
  const all = drawn(doc);
  return new Set(d.rules.flatMap((r, i) => (r === rule && d.addresses[i]![0]!.startsWith(`${z}:`) ? [`${String(all.get(setPiecePartId(pid, i))?.material)}`] : [])));
};
/** Copy `pid`'s part at `address`, as drawn. */
const partAt = (doc: MapDocument, pid: string, address: string): Block | undefined => {
  const b = buildingsOn(doc).find((x) => x.placement.id === pid)!;
  const i = deriveBuilding(b.def.building).addresses.findIndex((a) => a.includes(address));
  return drawn(doc).get(setPiecePartId(pid, i));
};
const stone = (id: string): string => lib.packs.get(id)!.roles.stone!.material;
const copies = (doc: MapDocument): string[] => buildingsOn(doc).map((b) => b.placement.id);

describe('linked copies (UX01)', () => {
  it('a storey restyle reaches every linked copy, turned and mirrored too; the other storey and the collision stay', () => {
    let doc = houses();
    const ids = copies(doc);
    expect(ids).toHaveLength(3);
    doc = run(doc, changeStyleCommand(doc, ids[0]!, 'medieval'));
    const shape = JSON.stringify([...drawn(doc).values()].map((b) => [b.id, b.position, b.size, b.yaw]));
    // Clicked on the mirrored copy: the change is the building's, so all three wear it.
    const after = run(doc, changeStyleCommand(doc, ids[2]!, 'military', { scope: 'storey', storey: 1 }));
    expect(new Set(after.setPieces!.map((p) => p.piece)).size).toBe(1);
    for (const id of ids) {
      expect(look(after, id, 1), id).toEqual(new Set([stone('military')]));
      expect(look(after, id, 0), id).toEqual(new Set([stone('medieval')]));
      expect(look(after, id, 1, 'floor'), id).toEqual(new Set([lib.packs.get('military')!.roles.floor!.material]));
    }
    expect(JSON.stringify([...drawn(after).values()].map((b) => [b.id, b.position, b.size, b.yaw]))).toBe(shape);
    // A copy placed after the change wears it too (the style is the building's, not the copies').
    const p = after.setPieces!.find((x) => x.id === ids[0])!;
    const more: MapDocument = { ...after, setPieces: [...after.setPieces!, { ...p, id: `${p.id}_d`, x: p.x + 18 }] };
    expect(look(more, `${p.id}_d`, 1)).toEqual(new Set([stone('military')]));
  });
});

describe('one Undo for the whole storey change (UX01)', () => {
  const cases: [string, (doc: MapDocument, id: string) => { command: EditCommand } | { error: string }][] = [
    ['a shipped style', (doc, id) => changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1 })],
    ['a style of your own (it joins the map’s lookDefs)', (doc, id) => changeStyleCommand(doc, id, 'my_rust_top', { scope: 'storey', storey: 1, look: { id: 'my_rust_top', displayName: 'Rust top', roles: { stone: { material: 'core.pbr_rusted_plate', tint: '#a05030' } } } })],
    ['the ground storey', (doc, id) => changeStyleCommand(doc, id, 'collegiate', { scope: 'storey', storey: 0 })],
  ];
  for (const [what, change] of cases) {
    it(`${what}: inverting the one command gives back the map, every copy drawn as before`, () => {
      let doc = houses();
      const ids = copies(doc);
      doc = run(doc, dressBuildingCommand(doc, ids[0]!, { paint: [{ at: ['1:wall:h0,0'], style: { material: 'core.pbr_steel', tint: null } }] }));
      const before = drawn(doc);
      const r = ok(change(doc, ids[1]!));
      const after = applyCommand(doc, r.command);
      expect(JSON.stringify([...drawn(after)])).not.toBe(JSON.stringify([...before]));
      const back = applyCommand(after, invertCommand(r.command));
      expect(back).toEqual(doc);
      expect([...drawn(back)]).toEqual([...before]);
      // And redo after the undo is the change again.
      expect(applyCommand(back, r.command)).toEqual(after);
    });
  }
  it('putting a storey back in the building’s style (the map theme’s card) undoes in one step too, its own style back in the map', () => {
    let doc = houses();
    const id = copies(doc)[0]!;
    const mine = { id: 'my_rust_top', displayName: 'Rust top', roles: { stone: { material: 'core.pbr_rusted_plate', tint: '#a05030' } } };
    doc = run(doc, changeStyleCommand(doc, id, mine.id, { scope: 'storey', storey: 1, look: mine }));
    const r = ok(changeStyleCommand(doc, id, '', { scope: 'storey', storey: 1 }));
    const after = applyCommand(doc, r.command);
    expect(after.lookDefs).toBeUndefined();
    expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
  });
});

describe('paint kept through a storey restyle (UX01)', () => {
  it('paint on either storey, Materials of another role, parts left out and a copy’s own paint by part number all stay', () => {
    let doc = houses();
    const ids = copies(doc);
    const [id] = ids as [string];
    const red = { material: 'core.pbr_steel', tint: '#aa0000' };
    const blue = { material: 'core.pbr_brick_red', tint: '#2040a0' };
    doc = run(doc, dressBuildingCommand(doc, id, { paint: [{ at: ['1:wall:h0,0'], style: red }, { at: ['0:wall:v0,0'], style: blue }] }));
    doc = run(doc, dressBuildingCommand(doc, id, { roles: { floor: { material: 'core.pbr_terrazzo', tint: null } } }));
    expect(partAt(doc, id, '0:wall:v0,0')).toMatchObject(blue);
    expect(partAt(doc, id, '1:wall:v3,1')).toBeDefined();
    doc = run(doc, dressBuildingCommand(doc, id, { hide: [{ at: ['1:wall:v3,1'], hidden: true }] }));
    // Old data: a copy's own paint, by part number (a map from before v69), on its upper storey's north-west wall.
    const b = buildingsOn(doc)[0]!;
    const d = deriveBuilding(b.def.building);
    const n = d.addresses.findIndex((a) => a[0] === '1:wall:h0,2');
    expect(n).toBeGreaterThanOrEqual(0);
    const green = { material: 'core.pbr_planks', tint: '#20a040' };
    doc = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === ids[1] ? { ...p, overrides: { paint: { [n]: green } } } : p)) };
    expect(partAt(doc, ids[1]!, '1:wall:h0,2')).toMatchObject(green);
    const hiddenBefore = drawn(doc).size;
    const after = run(doc, changeStyleCommand(doc, id, 'frontier', { scope: 'storey', storey: 1 }));
    expect(drawn(after).size).toBe(hiddenBefore);
    for (const pid of ids) {
      expect(partAt(after, pid, '1:wall:h0,0'), pid).toMatchObject(red);
      expect(partAt(after, pid, '0:wall:v0,0'), pid).toMatchObject(blue);
      expect(partAt(after, pid, '1:wall:v3,1'), pid).toBeUndefined();
      // Materials across the structure (floor) win over the storey's style; its walls take the style.
      expect(look(after, pid, 1, 'floor'), pid).toEqual(new Set(['core.pbr_terrazzo']));
      expect(look(after, pid, 1), pid).toContain(stone('frontier'));
    }
    // The copy's own paint is still on the part it was put on (moved to the building by address, as any edit does).
    expect(partAt(after, ids[1]!, '1:wall:h0,2')).toMatchObject(green);
    expect(MapSchema.safeParse(after).success).toBe(true);
  });
});

describe('My styles saved before 3.3 (UX01)', () => {
  // A look as the browser library held it before 3.3 (roles only; storage.ts reads it with SetPieceLookDef).
  const stored = JSON.parse(JSON.stringify({ id: 'my_old_brick', displayName: 'Old brick', roles: { stone: { material: 'core.pbr_brick_old', tint: '#b07050' }, trim: { material: 'core.pbr_concrete', tint: null }, floor: { material: 'core.pbr_planks', tint: null }, door: 'oak', facade: 'brick', glass: 'breakable' } }));

  it('a library entry from before 3.3 still loads, and goes on one storey (and into the map with it)', () => {
    const parsed = SetPieceLookDef.safeParse(stored);
    expect(parsed.success).toBe(true);
    let doc = houses();
    const id = copies(doc)[0]!;
    doc = run(doc, changeStyleCommand(doc, id, 'my_old_brick', { scope: 'storey', storey: 1, look: parsed.data! }));
    expect(doc.lookDefs).toEqual([parsed.data]);
    for (const pid of copies(doc)) {
      expect(look(doc, pid, 1)).toEqual(new Set(['core.pbr_brick_old']));
      expect(look(doc, pid, 1, 'floor')).toEqual(new Set(['core.pbr_planks']));
      expect(look(doc, pid, 0)).not.toContain('core.pbr_brick_old');
    }
    expect([...drawn(doc).values()].some((e) => e.tint === '#b07050')).toBe(true);
  });

  it('a look saved with Save as my look… on a kit piece (the pre-3.3 path) goes on a storey from the map alone', () => {
    let doc = houses();
    const kit = [...lib.pieces.values()].find((x) => !x.building && x.parts.some((q) => 'material' in q))!;
    doc = { ...doc, setPieces: [...doc.setPieces!, { id: 'kit1', piece: kit.id, x: 40, y: 0, z: 0, rotation: 0, mirror: false, pack: 'neon' }] };
    const saved = ok(saveLookCommand(doc, 'kit1', 'Neon kit', 'my_neon_kit', lib));
    doc = applyCommand(doc, saved.command);
    const id = copies(doc)[0]!;
    // No library entry passed: the map's own copy of the look is enough.
    doc = run(doc, changeStyleCommand(doc, id, 'my_neon_kit', { scope: 'storey', storey: 1 }));
    expect(look(doc, id, 1)).toEqual(new Set([saved.look.roles.stone!.material]));
    expect(doc.lookDefs?.map((l) => l.id)).toEqual(['my_neon_kit']);
    // The kit piece leaves the look: the storey still wears it, so the map keeps it.
    doc = run(doc, changeStyleCommand(doc, 'kit1', ''));
    expect(doc.lookDefs?.map((l) => l.id)).toEqual(['my_neon_kit']);
  });

  it('the coverage map’s look (made in MapMaker before 3.3, format as saved) loads and goes on a storey of a building on it', () => {
    const raw = JSON.parse(readFileSync(new URL('../../../maps/test_coverage.json', import.meta.url), 'utf8'));
    const old = MapSchema.parse(migrateMapDocument(raw).doc);
    const look0 = old.lookDefs![0]!;
    expect(look0.id).toBe('my_coverage_rust');
    const base: MapDocument = { ...blank(), lookDefs: old.lookDefs, setPieces: old.setPieces!.filter((p) => p.pack === look0.id), setPieceDefs: old.setPieceDefs };
    let doc = houses(base);
    const id = copies(doc)[0]!;
    doc = run(doc, changeStyleCommand(doc, id, look0.id, { scope: 'storey', storey: 1 }));
    expect(look(doc, id, 1)).toEqual(new Set([look0.roles.stone!.material]));
    expect(doc.lookDefs).toEqual(old.lookDefs);
    expect(MapSchema.safeParse(doc).success).toBe(true);
  });
});

describe('the roof over a styled top storey (doc check)', () => {
  it('the roof slab and the roof stay the building’s roof; the parapet and walled gable ends go with the top storey', () => {
    let doc = houses();
    const id = copies(doc)[0]!;
    doc = run(doc, changeStyleCommand(doc, id, 'medieval'));
    const flat = run(doc, changeStyleCommand(doc, id, 'military', { scope: 'storey', storey: 1 }));
    const roof = lib.packs.get('medieval')!.roles.roof!.material;
    expect(look(flat, id, 1, 'ceiling')).toEqual(new Set([roof]));
    // (The parapet's wall and its cap: the storey's style's roles.)
    const military = new Set(Object.values(lib.packs.get('military')!.roles).flatMap((v) => (v && typeof v === 'object' ? [v.material] : [])));
    expect(look(flat, id, 1, 'parapet')).toContain(stone('military'));
    for (const m of look(flat, id, 1, 'parapet')) expect(military.has(m), m).toBe(true);
    const gable = run(doc, setRoofCommand(doc, id, 'gable'));
    const styled = run(gable, changeStyleCommand(gable, id, 'military', { scope: 'storey', storey: 1 }));
    expect(look(styled, id, 1, 'ceiling')).toEqual(new Set([roof]));
    // The gable ends (the roof's `stone`) are the storey's walls carried up; the tiles and timbers stay the building's.
    const roofs = look(styled, id, 1, 'roof');
    expect(roofs).toContain(roof);
    expect(roofs).toContain(stone('military'));
    expect(roofs).not.toContain(stone('medieval'));
    const medieval = new Set(Object.values(lib.packs.get('medieval')!.roles).flatMap((v) => (v && typeof v === 'object' ? [v.material] : [])));
    for (const m of roofs) if (m !== stone('military')) expect(medieval.has(m), m).toBe(true);
  });

  it('a storey in a style with another post look keeps the building’s posts’ shape (only their materials change)', () => {
    let doc = houses();
    const id = copies(doc)[0]!;
    doc = run(doc, changeStyleCommand(doc, id, 'medieval'));
    expect(lib.packs.get('collegiate')!.building?.posts).not.toBe(lib.packs.get('medieval')!.building?.posts);
    const shape = (d: MapDocument) => JSON.stringify([...drawn(d).values()].map((b) => [b.id, b.position, b.size, b.yaw]));
    const after = run(doc, changeStyleCommand(doc, id, 'collegiate', { scope: 'storey', storey: 1 }));
    expect(shape(after)).toBe(shape(doc));
    expect(buildingsOn(after)[0]!.def.building.posts ?? null).toEqual(buildingsOn(doc)[0]!.def.building.posts ?? null);
    // Its posts name their storey, so they wear its style's roles (Collegiate's wood is Medieval's oak too: same picture).
    const b = buildingsOn(after)[0]!;
    const d = deriveBuilding(b.def.building);
    const posts = d.parts.filter((q, i) => d.rules[i] === 'corner' && d.addresses[i]![0]!.startsWith('1:'));
    expect(posts.length).toBeGreaterThan(0);
    for (const q of posts) expect(q.kind === 'block' && q.material).toMatchObject({ storey: 1 });
  });
});

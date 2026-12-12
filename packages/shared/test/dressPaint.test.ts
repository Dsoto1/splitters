// MapMaker step 3.1, "the building keeps its look" (docs/MAPMAKER_DRESS.md; map format v69). A building's style, its
// Materials and the paint on its parts are stored with the building: paint by the part's address (its storey, what it
// is, its bay side), never its number, so it stays on its part through any edit. Before, paint was held on the copy by
// part number: a second door moved 12 of a hall's 15 painted walls' paint onto other parts.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  applyLookCommand,
  buildingPartDress,
  buildingsOn,
  builtInSetPieces,
  deriveBuilding,
  dressBuildingCommand,
  expandSetPieces,
  MapDocument as MapSchema,
  newMapDocument,
  openingCommand,
  piecePaintPlacement,
  roomCommand,
  setPiecePartId,
  setPostsCommand,
  setRoofCommand,
  structurePaintCommand,
  wallCommand,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type StructureTarget,
} from '../src/index.ts';

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Dress paint');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 4 × 4-bay hall (map bays 2..5 × 2..5) with a door in its south wall at bay (3, 2): 15 walls and a doorway. */
const hall = (): MapDocument => {
  const doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
  return run(doc, openingCommand(doc, { bay: [3, 2], side: 'S' }, 0, 'door'));
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
type Block = Extract<MapEntity, { kind: 'block' }>;
const blocks = (doc: MapDocument): Block[] => expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block');
const where = (b: { position: readonly number[]; size: readonly number[] }): string => [...b.position, ...b.size].map((n) => n.toFixed(2)).join();
/** The indices of the building's parts made by a rule. */
const partsOf = (doc: MapDocument, rule: string): number[] => {
  const d = deriveBuilding(only(doc).def.building);
  return d.rules.flatMap((r, i) => (r === rule ? [i] : []));
};
const target = (doc: MapDocument, index: number): StructureTarget => {
  const b = only(doc);
  return { kind: 'part', placement: b.placement, def: b.def, index, slot: null, drawn: blocks(doc)[0]! };
};
const tint = (i: number): string => `#${(0x101010 + i * 0x0f0f0f).toString(16).padStart(6, '0')}`;
/** The hall with each of its 15 walls painted "This surface only", each its own tint; where each painted wall stands. */
const paintedHall = (): { doc: MapDocument; walls: Map<string, string> } => {
  let doc = hall();
  const walls = new Map<string, string>();
  const idx = partsOf(doc, 'wall');
  expect(idx).toHaveLength(15);
  idx.forEach((i, n) => {
    const part = only(doc).def.parts[i] as { position: number[]; size: number[] };
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, i), { material: 'core.pbr_brick_red', tint: tint(n) }, 'surface', 'part'));
    // (In the map: the hall's parts are in its own frame, the placement turned 0.)
    const drawn = blocks(doc).find((e) => e.tint === tint(n))!;
    expect(drawn, `wall ${n} wears its paint`).toBeTruthy();
    expect(drawn.size.map((v) => v.toFixed(2))).toEqual(part.size.map((v) => v.toFixed(2)));
    walls.set(where(drawn), tint(n));
  });
  return { doc, walls };
};
/** How many of the painted walls still wear their own paint (a wall an edit took away or cut is not counted against it). */
const stillPainted = (doc: MapDocument, walls: Map<string, string>): { kept: number; moved: string[] } => {
  const now = blocks(doc);
  let kept = 0;
  const moved: string[] = [];
  for (const [at, t] of walls) {
    const here = now.find((e) => where(e) === at);
    if (here && here.tint === t) kept++;
    // The paint showing on anything that is not its wall (the same place and size) is the bug.
    const wearing = now.filter((e) => e.tint === t);
    if (wearing.some((e) => where(e) !== at) && here) moved.push(t);
  }
  return { kept, moved };
};

describe('paint on a building’s parts stays put (the bug of the Dress plan, section 1)', () => {
  it('is stored with the building, by address', () => {
    const { doc } = paintedHall();
    const b = only(doc);
    expect(Object.keys(b.def.building.paint ?? {})).toHaveLength(15);
    for (const k of Object.keys(b.def.building.paint!)) expect(k).toMatch(/^0:wall:[hv]\d+,\d+$/);
    expect(b.placement.overrides).toBeUndefined();
    expect(() => MapSchema.parse(doc)).not.toThrow();
  });

  it('through a second door, an inner wall, a room added, a posts change, a roof change and a storey added', () => {
    const { doc, walls } = paintedHall();
    const edits: [string, (d: MapDocument) => MapDocument, number][] = [
      // (The wall that becomes a doorway is no longer a plain wall of that size: 14 of 15 can keep theirs.)
      ['a second door', (d) => run(d, openingCommand(d, { bay: [5, 3], side: 'E' }, 0, 'door')), 14],
      ['an inner wall', (d) => run(d, wallCommand(d, [{ bay: [3, 3], side: 'E' }, { bay: [3, 4], side: 'E' }], 0)), 15],
      ['a posts change', (d) => run(d, setPostsCommand(d, only(d).placement.id, 'none')), 0],
      ['a roof change', (d) => run(d, setRoofCommand(d, only(d).placement.id, 'gable')), 15],
      ['a storey added', (d) => run(d, roomCommand(d, { x0: 2, y0: 2, x1: 5, y1: 5 }, 1)), 15],
    ];
    for (const [name, edit, least] of edits) {
      const after = edit(doc);
      const r = stillPainted(after, walls);
      expect(r.moved, `${name}: no paint on another part`).toEqual([]);
      // (A posts change moves every wall's ends, so none is the same size; each still wears its paint, checked below.)
      expect(r.kept, name).toBeGreaterThanOrEqual(least);
      // Every paint is still on a wall of the hall, each tint once or (a wall cut in two by a post) on that wall's blocks.
      const b = only(after);
      const d = deriveBuilding(b.def.building);
      for (const [at, style] of Object.entries(b.def.building.paint ?? {})) {
        const i = d.addresses.findIndex((a) => a[0] === at);
        if (i < 0) continue;
        expect(['wall', 'opening'], `${name}: ${at}`).toContain(d.rules[i]);
        expect((d.parts[i] as { tint?: string | null }).tint).toBe(style.tint);
      }
    }
  });

  it('a room added on one side: every wall that is still there keeps its own paint', () => {
    const { doc, walls } = paintedHall();
    // (A room against the hall's east side: they join; the hall's east walls become walls between the two.)
    const after = run(doc, roomCommand(doc, { x0: 6, y0: 2, x1: 7, y1: 5 }, 0));
    expect(buildingsOn(after)).toHaveLength(1);
    const r = stillPainted(after, walls);
    expect(r.moved).toEqual([]);
    // The walls away from the shared side stand as they stood, in their paint (the four on it are now walls between two
    // rooms, and the two that meet its ends stop at a different joint: each of those still wears its own, below).
    expect(r.kept).toBeGreaterThanOrEqual(9);
    const b = only(after);
    expect(Object.keys(b.def.building.paint ?? {})).toHaveLength(15);
    const made = deriveBuilding(b.def.building);
    for (const [at, style] of Object.entries(b.def.building.paint!)) {
      const i = made.addresses.findIndex((a) => a[0] === at);
      expect(made.rules[i], at).toBe('wall');
      expect((made.parts[i] as { tint?: string | null }).tint).toBe(style.tint);
    }
    // And nothing but a wall wears any of it (before: one paint ended on a floor).
    const tints = new Set(walls.values());
    const d = deriveBuilding(only(after).def.building);
    d.parts.forEach((p, i) => {
      if (p.kind === 'block' && p.tint && tints.has(p.tint)) expect(d.rules[i]).toBe('wall');
    });
  });

  it('every copy of the building wears it', () => {
    const { doc } = paintedHall();
    const p = only(doc).placement;
    const two: MapDocument = { ...doc, setPieces: [...(doc.setPieces ?? []), { ...p, id: 'copy_two', x: p.x + 6 }] };
    const painted = blocks(two).filter((e) => e.material === 'core.pbr_brick_red');
    expect(painted).toHaveLength(30);
  });

  it('Reset takes one part’s paint off again', () => {
    const { doc } = paintedHall();
    const i = partsOf(doc, 'wall')[3]!;
    const cleared = applyCommand(doc, structurePaintCommand(doc, target(doc, i), null, 'surface', 'part'));
    expect(Object.keys(only(cleared).def.building.paint ?? {})).toHaveLength(14);
    expect(blocks(cleared).filter((e) => e.material === 'core.pbr_brick_red')).toHaveLength(14);
  });

  it('a floor is painted a bay at a time: the slab splits only where its paint differs', () => {
    let doc = hall();
    const floor = partsOf(doc, 'floor');
    expect(floor).toHaveLength(1);
    const dress = buildingPartDress(only(doc).def, floor[0]!)!;
    expect(dress.addresses).toHaveLength(16);
    expect(dress.role).toBe('floor');
    // One bay painted: the floor is the painted bay and the rest, in as few slabs as cover it.
    doc = run(doc, dressBuildingCommand(doc, only(doc).placement.id, { paint: [{ at: ['0:floor:1,1'], style: { material: 'core.pbr_brick_red', tint: null } }] }));
    const d = deriveBuilding(only(doc).def.building);
    const slabs = d.rules.flatMap((r, i) => (r === 'floor' ? [d.parts[i] as { material: unknown; size: number[] }] : []));
    expect(slabs.filter((s) => s.material === 'core.pbr_brick_red').map((s) => s.size)).toEqual([[4, expect.any(Number), 4]]);
    expect(slabs.length).toBeGreaterThan(1);
    const area = slabs.reduce((n, s) => n + s.size[0]! * s.size[2]!, 0);
    expect(area).toBe(16 * 16);
    // Reset on the painted bay: one slab again. Then the whole floor painted in one click (the slab's every address).
    const one = partsOf(doc, 'floor').find((i) => buildingPartDress(only(doc).def, i)!.paint)!;
    expect(buildingPartDress(only(doc).def, one)!.role).toBe('floor');
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, one), null, 'surface', 'part'));
    expect(partsOf(doc, 'floor')).toHaveLength(1);
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, partsOf(doc, 'floor')[0]!), { material: 'core.pbr_floorboards', tint: '#aa8866' }, 'surface', 'part'));
    expect(partsOf(doc, 'floor')).toHaveLength(1);
    expect(Object.keys(only(doc).def.building.paint!)).toHaveLength(16);
    expect(buildingPartDress(only(doc).def, partsOf(doc, 'floor')[0]!)!.paint).toEqual({ material: 'core.pbr_floorboards', tint: '#aa8866' });
  });

  it('a part left out is left out by address', () => {
    let doc = hall();
    const before = blocks(doc).length;
    const made = deriveBuilding(only(doc).def.building);
    const WALL = made.addresses[partsOf(doc, 'wall')[5]!]![0]!;
    doc = run(doc, dressBuildingCommand(doc, only(doc).placement.id, { hide: [{ at: [WALL], hidden: true }] }));
    expect(blocks(doc)).toHaveLength(before - 1);
    // Still out after an edit that renumbers the parts.
    doc = run(doc, openingCommand(doc, { bay: [5, 3], side: 'E' }, 0, 'door'));
    expect(deriveBuilding(only(doc).def.building).addresses.flat()).not.toContain(WALL);
    doc = run(doc, dressBuildingCommand(doc, only(doc).placement.id, { hide: [{ at: [WALL], hidden: false }] }));
    expect(deriveBuilding(only(doc).def.building).addresses.flat()).toContain(WALL);
  });
});

describe('paint a copy holds by part number (maps before v69)', () => {
  /** The hall with wall `n` painted the old way: on the copy, by the part's number. */
  const oldPaint = (): { doc: MapDocument; at: string } => {
    const doc = hall();
    const b = only(doc);
    const i = partsOf(doc, 'wall')[7]!;
    const p = piecePaintPlacement(b.placement, b.def, i, null, { material: 'core.pbr_brick_red', tint: '#123456' }, 'part');
    const old = applyCommand(doc, { kind: 'updateSetPieces', before: [b.placement], after: [p] });
    return { doc: old, at: where(blocks(old).find((e) => e.tint === '#123456')!) };
  };

  it('is read as before', () => {
    const { doc } = oldPaint();
    expect(only(doc).placement.overrides?.paint).toBeTruthy();
    expect(blocks(doc).filter((e) => e.tint === '#123456')).toHaveLength(1);
    expect(() => MapSchema.parse(doc)).not.toThrow();
  });

  it('moves to the building, by address, the first time the building is edited, and stays on its wall', () => {
    const { doc, at } = oldPaint();
    const after = run(doc, openingCommand(doc, { bay: [5, 3], side: 'E' }, 0, 'door'));
    const b = only(after);
    expect(b.placement.overrides).toBeUndefined();
    expect(Object.values(b.def.building.paint ?? {})).toEqual([{ material: 'core.pbr_brick_red', tint: '#123456' }]);
    const wearing = blocks(after).filter((e) => e.tint === '#123456');
    expect(wearing.map(where)).toEqual([at]);
  });
});

describe('the ladder: paint, Materials, the style, the theme', () => {
  const stoneOf = (doc: MapDocument): (string | null)[] => {
    const drawn = new Map(blocks(doc).map((e) => [e.id, e]));
    return partsOf(doc, 'wall').map((i) => drawn.get(setPiecePartId(only(doc).placement.id, i))?.material ?? null);
  };
  const medieval = lib.packs.get('medieval')!.roles.stone!.material;
  const military = lib.packs.get('military')!.roles.stone!.material;

  it('a look put on a building is its style: stored with it, worn by every copy, kept on a map in another theme', () => {
    let doc = hall();
    doc = applyCommand(doc, ok(applyLookCommand(doc, [only(doc).placement.id], 'medieval', { library: lib })));
    const b = only(doc);
    expect(b.def.building.style).toBe('medieval');
    expect(b.placement.pack).toBeUndefined();
    expect(new Set(stoneOf(doc))).toEqual(new Set([medieval]));
    const two: MapDocument = { ...doc, setPieces: [...(doc.setPieces ?? []), { ...b.placement, id: 'copy_two', x: b.placement.x + 6 }] };
    expect(blocks(two).filter((e) => e.material === medieval).length).toBe(2 * blocks(doc).filter((e) => e.material === medieval).length);
    const frontier: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, theme: 'core.frontier' } };
    expect(new Set(stoneOf(frontier))).toEqual(new Set([medieval]));
    // '' gives it back to the map's theme.
    doc = applyCommand(doc, ok(applyLookCommand(doc, [b.placement.id], '', { library: lib })));
    expect(only(doc).def.building.style).toBeUndefined();
  });

  it('each level wins over the ones below; a copy’s own stays on top', () => {
    let doc = hall();
    const id = only(doc).placement.id;
    doc = run(doc, dressBuildingCommand(doc, id, { style: 'medieval' }));
    expect(new Set(stoneOf(doc))).toEqual(new Set([medieval]));
    // Materials across the structure over the style.
    doc = run(doc, dressBuildingCommand(doc, id, { roles: { stone: { material: 'core.pbr_floorboards', tint: null } } }));
    expect(new Set(stoneOf(doc))).toEqual(new Set(['core.pbr_floorboards']));
    // Paint on one part over Materials.
    const i = partsOf(doc, 'wall')[0]!;
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, i), { material: 'core.pbr_brick_red', tint: null }, 'surface', 'part'));
    expect(stoneOf(doc).filter((m) => m === 'core.pbr_brick_red')).toHaveLength(1);
    expect(stoneOf(doc).filter((m) => m === 'core.pbr_floorboards')).toHaveLength(14);
    // A copy in a look of its own (what maps hold today) wears that look's materials where the structure names none.
    const p = only(doc).placement;
    const own: MapDocument = { ...doc, setPieces: [{ ...p, pack: 'military', overrides: { roles: { stone: { material: military, tint: null } } } }] };
    expect(stoneOf(own).filter((m) => m === military)).toHaveLength(14);
    // Materials cleared: back to the style's.
    doc = run(doc, dressBuildingCommand(doc, id, { roles: { stone: null } }));
    expect(stoneOf(doc).filter((m) => m === medieval)).toHaveLength(14);
  });

  it('“Across the structure” paint is Materials: the role, on the building', () => {
    let doc = hall();
    const i = partsOf(doc, 'wall')[0]!;
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, i), { material: 'core.pbr_brick_red', tint: null }, 'surface', 'part'));
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, partsOf(doc, 'wall')[1]!), { material: 'core.pbr_floorboards', tint: null }, 'surface', 'piece'));
    const b = only(doc).def.building;
    expect(b.roles?.stone).toEqual({ material: 'core.pbr_floorboards', tint: null });
    // (The one wall painted by hand gives its paint up, so the whole structure shows the material.)
    expect(b.paint).toBeUndefined();
    expect(new Set(stoneOf(doc))).toEqual(new Set(['core.pbr_floorboards']));
  });

  it('a storey’s style gives that storey’s parts their roles over the structure’s', () => {
    let doc = hall();
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 5 }, 1));
    const id = only(doc).placement.id;
    doc = run(doc, dressBuildingCommand(doc, id, { style: 'medieval', storeys: { 1: 'military' } }));
    const b = only(doc).def.building;
    expect(b.storeys.find((s) => s.z === 1)!.style).toBe('military');
    const d = deriveBuilding(b);
    const drawn = new Map(blocks(doc).map((e) => [e.id, e]));
    const wallsAt = (z: number) => d.rules.flatMap((r, i) => (r === 'wall' && d.addresses[i]![0]!.startsWith(`${z}:`) ? [drawn.get(setPiecePartId(id, i))!.material] : []));
    expect(new Set(wallsAt(0))).toEqual(new Set([medieval]));
    expect(new Set(wallsAt(1))).toEqual(new Set([military]));
    // With no storey style the parts name no storey: a building without one derives as it always did.
    const plain = deriveBuilding(only(hall()).def.building);
    expect(JSON.stringify(plain.parts)).not.toContain('"storey"');
  });
});

// MapMaker's two painters (docs/MAPMAKER_PAINTING_PLAN.md Phase 1; the owner's answers 1a 2a 5a): which targets
// Structure paint takes (tile, block, thin wall, bars, set-piece part) and refuses (the ground, a prop, glass), which
// materials go where (ground materials on floors and roofs only), and set-piece paint (format v41): across the piece
// by default, one part with "This surface only", winning over the look, kept through a theme change, a mirror, a turn,
// Explode and the map file.
import { describe, expect, it } from 'vitest';
import {
  EDGE_STYLES,
  FACADES,
  GROUND_REFUSAL,
  MapActions,
  SetPieceDefinition,
  applyCommand,
  blockBoxes,
  buildMapDecor,
  buildMapGeometry,
  buildingDefinition,
  builtInSetPieces,
  changeRefusal,
  coreCatalog,
  coreMaterials,
  drawnSlots,
  emptyPaint,
  explodeSetPieceCommand,
  expandSetPieces,
  loadMap,
  materialRefusal,
  newTerrain,
  plinthCommand,
  roleTakesGround,
  roomCommand,
  seatCommand,
  serializeMap,
  structurePaintCommand,
  structurePaintTarget,
  type MapDocument,
  type MapEntity,
  type SetPiecePlacement,
  type StructureTarget,
  type SurfaceSlot,
  type TilePlacement,
  type WorldBox,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const library = builtInSetPieces();
const BRICK = { material: 'core.pbr_brick_old', tint: null };
const GOLD = { material: 'core.gold_leaf', tint: null };

const block = (id: string, extra: Partial<Extract<MapEntity, { kind: 'block' }>> = {}): MapEntity =>
  ({ id, kind: 'block', position: [40, 0, 0], size: [2, 2, 2], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...extra }) as MapEntity;

/** A room, a block, a glass pane, a crate and a Cage Block (cells 2..3, -3..-2) on the Imperial theme. */
function scene(cage: Partial<SetPiecePlacement> = {}): MapDocument {
  const map = makeMap([{ id: 'room', tile: 'core.room', x: -3, y: 0, z: 0, rotation: 0, edges: { '0,0,0:S': 'bars' } }], [[-60, 0, -60]]);
  return {
    ...map,
    classicStructure: { ...map.classicStructure, theme: 'core.imperial' },
    entities: [...map.entities, block('blok'), block('pane', { position: [44, 0, 0], size: [2, 2, 0.05], glass: 'breakable' }), { id: 'crate', kind: 'prop', model: 'prop.crate_small', position: [48, 0, 0], yaw: 0, scale: 1 } as MapEntity],
    setPieces: [{ id: 'cage', piece: 'setpiece.cage_block', x: 2, y: -3, z: 0, rotation: 0, mirror: false, ...cage }],
  };
}

const expansion = (doc: MapDocument) => expandSetPieces(doc, library);
const boxesOf = (doc: MapDocument) => buildMapGeometry(expansion(doc).map);
const target = (doc: MapDocument, box: WorldBox | null, normal: [number, number, number] = [0, 0, -1]) => structurePaintTarget(doc, expansion(doc), library, box ? { box, normal } : null);
const ok = (t: ReturnType<typeof target>): StructureTarget => {
  expect(t.kind).not.toBe('refused');
  return t as StructureTarget;
};

describe('Structure paint: what it takes', () => {
  const doc = scene();
  const boxes = boxesOf(doc);
  const find = (pred: (b: WorldBox) => boolean) => {
    const b = boxes.find(pred);
    expect(b).toBeDefined();
    return b!;
  };

  it('never the ground: it says to use Ground paint', () => {
    const t = target(doc, null);
    expect(t).toEqual({ kind: 'refused', reason: 'ground', message: GROUND_REFUSAL });
    expect(GROUND_REFUSAL).toBe("Structure paint doesn't paint the ground. Use Ground paint (Shift+B).");
  });

  it("a tile's walls, floor and bars (its Metal surface)", () => {
    expect(ok(target(doc, find((b) => b.sourceId === 'room' && b.kind === 'wall' && !b.paint)))).toMatchObject({ kind: 'tile', slot: 'walls' });
    expect(ok(target(doc, find((b) => b.sourceId === 'room' && b.kind === 'floor'), [0, 1, 0]))).toMatchObject({ kind: 'tile', slot: 'floor' });
    expect(ok(target(doc, find((b) => b.sourceId === 'room' && b.paint === 'metal')))).toMatchObject({ kind: 'tile', slot: 'metal' });
  });

  it('a free block, and a thin one; never glass or a prop', () => {
    expect(ok(target(doc, find((b) => b.sourceId === 'blok')))).toMatchObject({ kind: 'block' });
    expect(target(doc, { min: [0, 0, 0], max: [1, 1, 0.05], kind: 'solid', sourceId: 'pane' })).toMatchObject({ kind: 'refused', reason: 'glass' });
    expect(target(doc, { min: [47, 0, -1], max: [49, 1, 1], kind: 'prop', sourceId: 'crate' })).toMatchObject({ kind: 'refused', reason: 'prop', message: 'Prop: its own model, not paintable' });
  });

  it("a set piece's part: a pen's bars, the passage floor", () => {
    const bars = ok(target(doc, find((b) => b.sourceId === 'sp_cage_2' && b.paint === 'metal')));
    expect(bars).toMatchObject({ kind: 'part', index: 2, slot: 'metal' });
    const floor = ok(target(doc, find((b) => b.sourceId === 'sp_cage_0' && b.kind === 'floor' && !b.roof && b.max[1] < 0.01), [0, 1, 0]));
    expect(floor).toMatchObject({ kind: 'part', index: 0, slot: 'floor' });
  });

  it('ground materials go on floors and roofs (and blocks), never on walls, trim, pillars or metal (2a)', () => {
    const t = (slot: string): StructureTarget => ({ kind: 'tile', tile: doc.classicStructure.tiles[0]!, slot: slot as never });
    for (const slot of ['floor', 'roof']) expect(materialRefusal(t(slot), 'core.pbr_gravel')).toBeNull();
    for (const slot of ['walls', 'trim', 'solids', 'underside', 'metal']) expect(materialRefusal(t(slot), 'core.pbr_gravel')).toMatch(/is a ground: on buildings it goes on floors and roofs only/);
    for (const slot of ['walls', 'floor', 'metal']) expect(materialRefusal(t(slot), 'core.pbr_brick_old')).toBeNull();
    expect(materialRefusal({ kind: 'block', block: doc.entities.find((e) => e.id === 'blok') as never }, 'core.pbr_asphalt')).toBeNull();
    expect([roleTakesGround('paving'), roleTakesGround('floor'), roleTakesGround('roof'), roleTakesGround('stone'), roleTakesGround('metal')]).toEqual([true, true, true, false, false]);
  });
});

describe("Structure paint: a kit tile's box in a finish of its own", () => {
  const FACES: [number, number, number][] = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  const refusal = (name: string) => ({ kind: 'refused', reason: 'finish', message: `${name}: this part has its own finish, not paintable` });
  /** A tile alone on a map, and every box of it the pointer can meet (its trim too). */
  const alone = (tile: string, more: Partial<TilePlacement> = {}) => {
    const doc = makeMap([{ id: 'only', tile, x: 0, y: 0, z: 0, rotation: 0, ...more }]);
    return { doc, boxes: [...buildMapGeometry(doc), ...buildMapDecor(doc)].filter((b) => b.sourceId === 'only' && b.kind !== 'barrier') };
  };
  const targetsOf = (doc: MapDocument, boxes: readonly WorldBox[]) => boxes.flatMap((b) => FACES.map((n) => target(doc, b, n)));

  it('is refused in words, as a prop is; the rest of the tile is painted as before', () => {
    // Its floor slab wears the theme; the slabs, stubs and rubble round it their own stone.
    const terrace = alone('jungle.terrace');
    const own = terrace.boxes.filter((b) => b.surface);
    expect([own.length, terrace.boxes.length]).toEqual([9, 10]);
    for (const t of targetsOf(terrace.doc, own)) expect(t).toEqual(refusal('Temple Terrace'));
    const floor = terrace.boxes.find((b) => !b.surface)!;
    expect(target(terrace.doc, floor, [0, 1, 0])).toMatchObject({ kind: 'tile', slot: 'floor' });
    expect(target(terrace.doc, floor, [0, -1, 0])).toMatchObject({ kind: 'tile', slot: 'underside' });
    // Every box of the stair is stone.
    const stair = alone('jungle.terrace_stair');
    expect(stair.boxes).toHaveLength(39);
    for (const t of targetsOf(stair.doc, stair.boxes)) expect(t).toEqual(refusal('Terrace Stair'));
  });

  it('is refused on a part of a set piece too; a block of its own material is painted, on the map and in a piece', () => {
    const piece = SetPieceDefinition.parse({
      id: 'local.ruin',
      displayName: 'Ruin',
      family: 'test',
      category: 'Test',
      footprint: { cells: [[0, 0], [1, 0]], levels: [0, 0] },
      parts: [
        { kind: 'tile', tile: 'jungle.terrace', x: 0, y: 0, z: 0, rotation: 0, surfaces: { floor: { role: 'floor' }, trim: { role: 'trim' }, solids: { role: 'stone' } } },
        { kind: 'block', position: [8, 0, 0], size: [2, 2, 2], yaw: 0, material: 'core.red_brick', tint: null },
      ],
    });
    const doc: MapDocument = { ...makeMap([]), entities: [block('blok', { position: [40, 0, 0], material: 'core.red_brick' })], setPieceDefs: [piece], setPieces: [{ id: 'ruin', piece: piece.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }] };
    const boxes = [...boxesOf(doc), ...buildMapDecor(expansion(doc).map)];
    const terrace = boxes.filter((b) => b.sourceId === 'sp_ruin_0' && b.kind !== 'barrier');
    expect(terrace.filter((b) => b.surface)).toHaveLength(9);
    for (const b of terrace) for (const n of FACES) expect(target(doc, b, n)).toEqual(b.surface ? refusal('Temple Terrace') : expect.objectContaining({ kind: 'part', index: 0 }));
    for (const [id, kind] of [['sp_ruin_1', 'part'], ['blok', 'block']] as const) {
      const own = boxes.find((b) => b.sourceId === id)!;
      expect(own.surface?.material).toBe('core.red_brick');
      expect(target(doc, own)).toMatchObject({ kind });
    }
  });

  /** What Paint takes and refuses on a piece's boxes against what shows paint there (paintLayers.ts drawnSlots, box by box). */
  const compare = (doc: MapDocument, boxes: readonly WorldBox[]): string[] => {
    const wrong: string[] = [];
    const reached = new Set<SurfaceSlot>();
    boxes.forEach((b, i) => {
      const shows = drawnSlots(doc, [b]).get(b.sourceId);
      for (const n of FACES) {
        const t = target(doc, b, n);
        if (t.kind === 'refused' ? shows : !shows?.has((t as { slot: SurfaceSlot }).slot)) wrong.push(`box ${i} (${b.kind}): ${t.kind === 'refused' ? t.message : (t as { slot: SurfaceSlot }).slot}, shows ${[...(shows ?? [])].join()}`);
        if (t.kind === 'tile') reached.add(t.slot);
      }
      // What is refused is drawn in its own finish whatever the paint (a model's box isn't drawn at all).
      if (!shows && b.kind !== 'prop' && !coreMaterials.get(b.surface!.material)) wrong.push(`box ${i}: no material ${b.surface!.material}`);
    });
    // And nothing drawn in paint is out of reach: every surface the piece shows is taken on some box of it.
    const drawn = drawnSlots(doc, boxes).get('only') ?? new Set<SurfaceSlot>();
    for (const slot of drawn) if (!reached.has(slot)) wrong.push(`${slot} is drawn and never taken`);
    return wrong;
  };
  const first = (what: string, wrong: readonly string[]): string[] => (wrong.length ? [`${what}: ${wrong.length} wrong, the first: ${wrong[0]}`] : []);

  it('for every tile kind: refused is exactly what shows no paint', () => {
    const wrong = coreCatalog.all().flatMap((def) => {
      const { doc, boxes } = alone(def.id);
      return first(def.id, compare(doc, boxes));
    });
    expect(wrong).toEqual([]);
  });

  it("for a room with every facade and wall style: the cladding, sashes and frames of their own are refused, its walls and trim aren't", () => {
    const wrong = [...FACADES.map((facade) => ({ options: { facade }, edges: { '0,0,0:S': 'window', '0,0,0:N': 'door' } })), ...EDGE_STYLES.map((style) => ({ edges: { '0,0,0:S': style } }))].flatMap((more) => {
      const { doc, boxes } = alone('core.room', more as Partial<TilePlacement>);
      return first(JSON.stringify(more), compare(doc, boxes));
    });
    expect(wrong).toEqual([]);
    // A facade's cover (what one stands against) says so as its cladding does; a facade made of models isn't boxes.
    const { doc, boxes } = alone('core.room', { options: { facade: 'temple' } });
    const cover = boxes.filter((b) => b.kind === 'prop');
    expect(cover.length).toBeGreaterThan(0);
    for (const b of cover) expect(target(doc, b)).toEqual(refusal('Room'));
    expect(target(doc, boxes.find((b) => b.kind === 'wall')!)).toMatchObject({ kind: 'tile', slot: 'walls' });
  });

  it('a paint step by click is refused in the same words, and changes nothing', () => {
    const m = new MapActions(alone('jungle.terrace_stair').doc);
    const step = () => m.step({ op: 'paint', from: [0, 40, 0], at: [0, topAt(m.doc, 0, 0), 0], material: 'core.red_brick' });
    expect(step).toThrow("Can't paint: Terrace Stair: this part has its own finish, not paintable");
    expect(m.history).toHaveLength(0);
  });
});

/** The highest box top over (x, z). */
const topAt = (doc: MapDocument, x: number, z: number): number => Math.max(...boxesOf(doc).filter((b) => b.kind !== 'barrier' && b.min[0] < x && b.max[0] > x && b.min[2] < z && b.max[2] > z).map((b) => b.max[1]));

describe('Structure paint: what a click does', () => {
  it('a tile surface, a block, with the old scopes', () => {
    const doc = scene();
    const tile = ok(target(doc, boxesOf(doc).find((b) => b.sourceId === 'room' && b.paint === 'metal')!));
    const cmd = structurePaintCommand(doc, tile, GOLD, 'surface', 'piece');
    expect(applyCommand(doc, cmd).classicStructure.tiles.find((t) => t.id === 'room')!.surfaces).toEqual({ metal: GOLD });
    const blk = ok(target(doc, boxesOf(doc).find((b) => b.sourceId === 'blok')!));
    const painted = applyCommand(doc, structurePaintCommand(doc, blk, BRICK, 'surface', 'piece'));
    expect(painted.entities.find((e) => e.id === 'blok')).toMatchObject({ material: 'core.pbr_brick_old' });
    expect(painted.entities.find((e) => e.id === 'pane')).toMatchObject({ material: null });
    const reset = structurePaintCommand(painted, { kind: 'block', block: painted.entities.find((e) => e.id === 'blok') as never }, null, 'surface', 'piece');
    expect(applyCommand(painted, reset).entities.find((e) => e.id === 'blok')).toMatchObject({ material: null });
  });

  it('on a set piece, by default the material across the piece: its role in this placement (5a)', () => {
    const doc = scene();
    const floor = ok(target(doc, boxesOf(doc).find((b) => b.sourceId === 'sp_cage_0' && b.kind === 'floor' && !b.roof && b.max[1] < 0.01)!, [0, 1, 0]));
    const after = applyCommand(doc, structurePaintCommand(doc, floor, BRICK, 'surface', 'piece'));
    const cage = after.setPieces![0]!;
    expect(cage.overrides).toEqual({ roles: { paving: BRICK } });
    // Every part's floor that is Paving shows it.
    const floors = expansion(after).map.classicStructure.tiles.filter((t) => t.id.startsWith('sp_cage_')).map((t) => t.surfaces?.floor?.material);
    expect(floors).toEqual(['core.pbr_brick_old', 'core.pbr_brick_old', 'core.pbr_brick_old', 'core.pbr_brick_old']);
  });

  it('"This surface only": one part (the bars of one pen), winning over the look', () => {
    const doc = scene();
    const bars = ok(target(doc, boxesOf(doc).find((b) => b.sourceId === 'sp_cage_2' && b.paint === 'metal')!));
    const after = applyCommand(doc, structurePaintCommand(doc, bars, GOLD, 'surface', 'part'));
    expect(after.setPieces![0]!.overrides).toEqual({ paint: { '2': { metal: GOLD } } });
    const metal = expansion(after).map.classicStructure.tiles.filter((t) => t.id.startsWith('sp_cage_')).map((t) => t.surfaces?.metal?.material ?? null);
    // The other pen keeps the theme's metal (no surface of its own: iron in every look); the painted pen is gold.
    expect(metal).toEqual([null, null, 'core.gold_leaf', null]);
    // A role change later doesn't reach the painted part.
    const roles = applyCommand(after, { kind: 'updateSetPieces', before: after.setPieces!, after: [{ ...after.setPieces![0]!, overrides: { ...after.setPieces![0]!.overrides, roles: { metal: BRICK } } }] });
    expect(expansion(roles).map.classicStructure.tiles.find((t) => t.id === 'sp_cage_2')!.surfaces?.metal?.material).toBe('core.gold_leaf');
    // Reset (right-click) takes the part's paint off; the placement is as it was.
    const reset = applyCommand(after, structurePaintCommand(after, { ...bars, placement: after.setPieces![0]! } as StructureTarget, null, 'surface', 'part'));
    expect(reset.setPieces![0]!.overrides).toBeUndefined();
  });

  it('across the piece clears the parts it reaches, so the whole piece shows it', () => {
    const doc = scene({ overrides: { paint: { '0': { floor: GOLD }, '2': { metal: GOLD } } } });
    const floor = ok(target(doc, boxesOf(doc).find((b) => b.sourceId === 'sp_cage_1' && b.kind === 'floor' && !b.roof && b.max[1] < 0.01)!, [0, 1, 0]));
    const after = applyCommand(doc, structurePaintCommand(doc, floor, BRICK, 'surface', 'piece'));
    expect(after.setPieces![0]!.overrides).toEqual({ roles: { paving: BRICK }, paint: { '2': { metal: GOLD } } });
  });

  it("a block part with a fixed material: across the piece paints every block given the same way", () => {
    const doc = { ...scene(), setPieces: [{ id: 'dock', piece: 'setpiece.parking_deck_ramp', x: 6, y: 6, z: 0, rotation: 0, mirror: false } as SetPiecePlacement] };
    const def = library.pieces.get('setpiece.parking_deck_ramp')!;
    const asphalt = def.parts.map((p, i) => (p.kind === 'block' && p.material === 'core.pbr_asphalt' ? i : -1)).filter((i) => i >= 0);
    expect(asphalt.length).toBeGreaterThanOrEqual(2);
    const box = boxesOf(doc).find((b) => b.sourceId === `sp_dock_${asphalt[0]}`)!;
    const t = ok(target(doc, box));
    expect(t).toMatchObject({ kind: 'part', slot: null });
    const after = applyCommand(doc, structurePaintCommand(doc, t, BRICK, 'surface', 'piece'));
    expect(Object.keys(after.setPieces![0]!.overrides!.paint!).map(Number)).toEqual(asphalt);
    const drawn = expansion(after).map.entities.filter((e) => asphalt.some((i) => e.id === `sp_dock_${i}`));
    expect(drawn.every((e) => e.kind === 'block' && e.material === 'core.pbr_brick_old')).toBe(true);
  });
});

describe('Structure paint on a building that takes no change', () => {
  it('says why: a plinth and a basement at once (joined so before 2026-12-22); it changed nothing without a word', () => {
    const run = (doc: MapDocument, r: ReturnType<typeof roomCommand>): MapDocument => {
      if ('error' in r) throw new Error(r.error);
      return applyCommand(doc, r.command);
    };
    const bays = { x0: 20, y0: 20, x1: 21, y1: 21 };
    const ground = run(makeMap([]), roomCommand(makeMap([]), bays, 0, 'room', library));
    const dug = run(ground, roomCommand(ground, bays, -1, 'room', library));
    const both: MapDocument = { ...dug, setPieceDefs: dug.setPieceDefs!.map((d) => ({ ...d, ...buildingDefinition(d.id, d.displayName, { ...d.building!, plinth: 0.5 }) })) };
    const id = both.setPieces![0]!.id;
    const wall = (doc: MapDocument) => ok(target(doc, blockBoxes(expansion(doc).map).find((b) => b.sourceId.startsWith(`sp_${id}_`))!));
    const WHY = 'A building on a plinth has no basement: set its Plinth to None first (the building card)';
    expect(emptyPaint(structurePaintCommand(both, wall(both), BRICK, 'surface', 'part'))).toBe(true);
    expect(materialRefusal(wall(both), BRICK.material)).toBe(WHY);
    // (Paint and Reset alike.)
    for (const material of [BRICK.material, null]) expect(() => new MapActions(both).step({ op: 'paint', id, part: 0, material, scope: 'piece' })).toThrow(`Can't paint: ${WHY}`);
    // As told: its Plinth at None, it takes paint. So does a building with only one of the two.
    const mended = run(both, plinthCommand(both, id, null, library));
    for (const doc of [mended, dug, run(ground, plinthCommand(ground, id, 0.5, library))]) {
      expect(materialRefusal(wall(doc), BRICK.material)).toBeNull();
      expect(emptyPaint(structurePaintCommand(doc, wall(doc), BRICK, 'surface', 'part'))).toBe(false);
    }
  });

  it('says why: it stands in something else, as a Snap copy does once the ground under it is raised into the level above', () => {
    // A room that sits on the ground, a Platform on Level 1 over it, then the ground there raised by a storey.
    const m = new MapActions({ ...makeMap([]), terrain: newTerrain(128) });
    m.step({ op: 'room', rect: [10, 10, 11, 11] });
    const id = m.doc.setPieces![0]!.id;
    m.run('Seat', seatCommand(m.doc, id, { mode: 'snap', at: 'average' }));
    m.step({ op: 'tile', tile: 'core.platform', x: 5, y: 5, z: 1 });
    const paint = (material: string | null, on = id) => m.step({ op: 'paint', id: on, part: 0, material, scope: 'part' });
    paint(BRICK.material);
    const before = m.doc.setPieceDefs![0]!.building!.paint;
    expect(before).toBeDefined();
    m.step({ op: 'plateau', from: [32, 32], to: [48, 48], y: 4 });
    expect(m.doc.setPieces![0]!.z).toBe(1);
    const OVER = 'its footprint overlaps Platform on Level 1: pick a free spot, or move or delete the Platform first';
    // Paint and Reset alike (they said "nothing changed").
    for (const material of [GOLD.material, null]) expect(() => paint(material)).toThrow(`Can't paint: This building can't be changed where it stands: ${OVER}`);
    // A linked copy that stands free wears what this one does: the same words there.
    m.run('Copy', { kind: 'addSetPieces', setPieces: [{ ...m.doc.setPieces![0]!, id: 'free', x: -3 }] });
    expect(() => paint(GOLD.material, 'free')).toThrow(`This building can't be changed where its copies stand: ${OVER}`);
    // As told: the Platform moved out of the way, it takes both.
    const [tile] = m.doc.classicStructure.tiles;
    m.run('Move', { kind: 'updateTiles', before: [tile!], after: [{ ...tile!, z: 3 }] });
    expect(changeRefusal(m.doc, ok(target(m.doc, blockBoxes(expansion(m.doc).map).find((b) => b.sourceId === `sp_${id}_0`)!)))).toBeNull();
    paint(GOLD.material);
    expect(m.doc.setPieceDefs![0]!.building!.paint).not.toEqual(before);
    paint(null);
    expect(m.doc.setPieceDefs![0]!.building!.paint).toBeUndefined();
  });
});

describe('set-piece paint lasts (format v41)', () => {
  const painted = scene({ overrides: { roles: { paving: BRICK }, paint: { '2': { metal: GOLD } } } });
  const metalOf = (doc: MapDocument) =>
    expansion(doc)
      .map.classicStructure.tiles.filter((t) => t.id === 'sp_cage_2')
      .map((t) => t.surfaces?.metal?.material);

  it('through a theme change, a mirror and a turn', () => {
    expect(metalOf({ ...painted, classicStructure: { ...painted.classicStructure, theme: 'core.city' } })).toEqual(['core.gold_leaf']);
    expect(metalOf({ ...painted, setPieces: [{ ...painted.setPieces![0]!, mirror: true }] })).toEqual(['core.gold_leaf']);
    expect(metalOf({ ...painted, setPieces: [{ ...painted.setPieces![0]!, rotation: 1 }] })).toEqual(['core.gold_leaf']);
  });

  it('through Explode', () => {
    const ex = explodeSetPieceCommand(painted, 'cage', undefined, library);
    expect('error' in ex).toBe(false);
    const doc = applyCommand(painted, (ex as { command: Parameters<typeof applyCommand>[1] }).command);
    expect(doc.classicStructure.tiles.find((t) => t.id === 'sp_cage_2' || t.surfaces?.metal?.material === 'core.gold_leaf')?.surfaces?.metal?.material).toBe('core.gold_leaf');
  });

  it('through the map file', () => {
    const r = loadMap(serializeMap(painted), undefined, { forEditing: true, library });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.map.setPieces![0]!.overrides).toEqual({ roles: { paving: BRICK }, paint: { '2': { metal: GOLD } } });
  });

  it('paint on a part that has no such surface is a warning, and left alone', () => {
    const odd = scene({ overrides: { paint: { '2': GOLD, '99': { walls: GOLD } } } });
    const ex = expansion(odd);
    expect(ex.issues.some((i) => i.code === 'setpiece.paint' && /part 2, 99/.test(i.message))).toBe(true);
    expect(ex.map.classicStructure.tiles.find((t) => t.id === 'sp_cage_2')!.surfaces?.metal).toBeUndefined();
  });
});

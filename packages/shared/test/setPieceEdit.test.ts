// Set pieces in MapMaker's pure commands (editor/setPieceEdit.ts, editor/operations.ts): placement checks (a footprint
// can't overlap tiles or other set pieces; a tile can't be placed, moved or turned into one), place / move / turn /
// mirror / delete with undo, explode into ordinary parts as one undo step, save a selection as a piece, and the
// budgets counting what the pieces expand into.
import { describe, expect, it } from 'vitest';
import {
  EditHistory,
  MAP_BUDGETS,
  applyCommand,
  buildMapGeometry,
  builtInSetPieces,
  checkPlacement,
  checkSetPiecePlacement,
  deleteCommand,
  deleteSetPieceCommand,
  duplicateCommand,
  expandSetPieces,
  explodeSetPieceCommand,
  invertCommand,
  mirrorCommand,
  mirrorPoint,
  mirrorSetPiece,
  mirrorSetPieceCommand,
  placePoint,
  moveCommand,
  moveSetPieceCommand,
  placeSetPieceCommand,
  placeTileCommand,
  rotateCommand,
  rotateSetPieceCommand,
  serializeMap,
  setPieceFromSelection,
  updateTileCommand,
  validateMap,
  addSetPieceDefCommand,
  setEdgeCommand,
  setPieceMirrorRefusal,
  setPiecePortStates,
  type EdgeStyle,
  type EditCommand,
  type MapDocument,
  setPieceParts,
  type MapEntity,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const library = builtInSetPieces();

/** A yard to build on: one room far away with the spawn. */
const base = (): MapDocument => makeMap([{ id: 'home', tile: 'core.room', x: -10, y: -10, z: 0, rotation: 0 }], [[-80, 0, -80]]);
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const place = (doc: MapDocument, piece: string, x: number, y: number, z: number, rotation: 0 | 1 | 2 | 3 = 0, mirror = false) => {
  const r = ok(placeSetPieceCommand(doc, piece, x, y, z, rotation, { mirror }));
  return { doc: applyCommand(doc, r.command), placement: r.placement };
};

describe('set pieces: placement checks', () => {
  it('a footprint can not overlap a tile or another set piece, on any of its levels', () => {
    let { doc } = place(base(), 'setpiece.carriageway_2', 0, 0, 0);
    // Over the carriageway's upper floor (level 1): taken.
    const onTop = placeSetPieceCommand(doc, 'setpiece.skybridge_2', 1, -1, 1);
    expect('error' in onTop && onTop.error).toMatch(/its footprint overlaps the Wide Carriageway set piece on Level 1/);
    // Next to it: fine, and a tile next to that is fine.
    expect('command' in placeSetPieceCommand(doc, 'setpiece.skybridge_2', 2, 0, 1)).toBe(true);
    doc = applyCommand(doc, ok(placeTileCommand(doc, 'core.room', 3, 3, 0, 0)).command);
    const overTile = placeSetPieceCommand(doc, 'setpiece.skybridge_2', 3, 2, 0);
    expect('error' in overTile && overTile.error).toMatch(/its footprint overlaps Room on Ground/);
    expect(validateMap(doc).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it("a tile can't be placed, moved or turned into a footprint; it says why", () => {
    let { doc } = place(base(), 'setpiece.carriageway_1', 0, 0, 0);
    const into = placeTileCommand(doc, 'core.room', 0, 0, 1, 0);
    expect('error' in into && into.error).toMatch(/inside the Carriageway set piece on Level 1 .* explode it into its parts to build into it/);
    // Level 2 over it is free (its footprint is levels 0 and 1).
    expect('command' in placeTileCommand(doc, 'core.room', 0, 0, 2, 0)).toBe(true);
    doc = applyCommand(doc, ok(placeTileCommand(doc, 'core.room', 1, 0, 0, 0)).command);
    const tile = doc.classicStructure.tiles.find((t) => t.x === 1)!;
    expect('error' in moveCommand(doc, { tiles: [tile.id], entities: [] }, -1, 0, 0)).toBe(true);
    expect('error' in updateTileCommand(doc, tile, { ...tile, x: 0 })).toBe(true);
    // A long room turned about its anchor sweeps into the carriageway.
    doc = applyCommand(doc, ok(placeTileCommand(doc, 'core.room_long', 0, 1, 0, 0)).command);
    const long = doc.classicStructure.tiles.find((t) => t.tile === 'core.room_long')!;
    expect(checkPlacement(doc, [{ ...long, rotation: 2 }], [long.id]).ok).toBe(false);
    expect(checkPlacement(doc, [{ ...long, rotation: 1 }], [long.id]).ok).toBe(true);
  });

  it('pieces that are not there, and mirrors a piece does not allow', () => {
    expect(checkSetPiecePlacement(base(), [{ id: 'p_1234', piece: 'setpiece.nope', x: 0, y: 0, z: 0, rotation: 0, mirror: false }])).toMatchObject({ ok: false, reason: 'unknown set piece setpiece.nope' });
    const far = placeSetPieceCommand(base(), 'setpiece.skybridge_4', 0, 254, 1, 0);
    expect('error' in far && far.error).toMatch(/past the build limit/);
  });
});

describe('set pieces: commands and undo', () => {
  it('place, move, turn, mirror, delete: each one undo step, and undo puts the document back exactly', () => {
    const h = new EditHistory(base());
    const start = serializeMap(h.doc);
    const p = ok(placeSetPieceCommand(h.doc, 'setpiece.carriageway_1', 2, 2, 0));
    h.execute('Place', p.command);
    expect(h.doc.setPieces).toEqual([p.placement]);
    h.execute('Move', ok(moveSetPieceCommand(h.doc, p.placement.id, 1, 0, 0)));
    h.execute('Turn', ok(rotateSetPieceCommand(h.doc, p.placement.id)));
    h.execute('Mirror', ok(mirrorSetPieceCommand(h.doc, p.placement.id)));
    expect(h.doc.setPieces![0]).toMatchObject({ x: 3, y: 2, rotation: 1, mirror: true });
    h.execute('Delete', deleteSetPieceCommand(h.doc, [p.placement.id]));
    // No set pieces: no key (a map without them saves as it did).
    expect('setPieces' in h.doc).toBe(false);
    for (let i = 0; i < 5; i++) h.undo();
    expect(serializeMap(h.doc)).toBe(start);
    for (let i = 0; i < 5; i++) h.redo();
    expect('setPieces' in h.doc).toBe(false);
  });

  it('the generic commands take set pieces in the selection: move, turn, duplicate and delete them with tiles', () => {
    let { doc, placement } = place(base(), 'setpiece.skybridge_2', 0, 0, 1);
    doc = applyCommand(doc, ok(placeTileCommand(doc, 'core.room', 0, -1, 1, 0)).command);
    const tile = doc.classicStructure.tiles.find((t) => t.y === -1)!;
    const sel = { tiles: [tile.id], entities: [], setPieces: [placement.id] };
    const moved = applyCommand(doc, ok(moveCommand(doc, sel, 2, 0, 0)));
    expect(moved.setPieces![0]).toMatchObject({ x: 2, y: 0, z: 1 });
    expect(moved.classicStructure.tiles.find((t) => t.id === tile.id)).toMatchObject({ x: 2, y: -1 });
    const turned = applyCommand(doc, ok(rotateCommand(doc, sel)));
    expect(validateMap(turned).filter((i) => i.severity === 'error')).toEqual([]);
    expect(turned.setPieces![0]!.rotation).toBe(1);
    const dup = ok(duplicateCommand(doc, sel));
    const copied = applyCommand(doc, dup.command);
    expect(copied.setPieces).toHaveLength(2);
    expect(dup.selection.setPieces).toHaveLength(1);
    expect(validateMap(copied).filter((i) => i.severity === 'error')).toEqual([]);
    const gone = applyCommand(doc, deleteCommand(doc, sel));
    expect('setPieces' in gone).toBe(false);
    expect(gone.classicStructure.tiles.some((t) => t.id === tile.id)).toBe(false);
  });

  it('a structure half a cell off the grid turns as one with what is picked beside it (TURN-TOGETHER)', () => {
    // Where the anchors stand on the map, in metres: a turn keeps every distance.
    const at = (p: SetPiecePlacement): [number, number] => [p.x * 8 + (p.bay?.[0] ?? 0) * 4, p.y * 8 + (p.bay?.[1] ?? 0) * 4];
    const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
    for (const bay of [[1, 0], [0, 1], [1, 1], [0, 0]] as [number, number][]) {
      const doc = base();
      const p = (id: string, x: number, y: number, b?: [number, number]): SetPiecePlacement => ({ id, piece: 'setpiece.bus_shelter', x, y, z: 0, rotation: 0, mirror: false, ...(b ? { bay: b } : {}) });
      doc.setPieces = [p('hut_1', 0, 0, bay), p('hut_2', 3, 1, [1, 0])];
      doc.entities.push({ id: 'crate_1', kind: 'prop', model: 'kit.crate.wood', position: [9.5, 0, 2], yaw: 0, scale: 1 } as MapEntity);
      const crate = (d: MapDocument) => { const e = d.entities.find((x) => x.id === 'crate_1')!.position; return [e[0], e[2]]; };
      for (const setPieces of [['hut_1'], ['hut_1', 'hut_2']]) {
        const sel = { tiles: [], entities: ['crate_1'], setPieces };
        const spots = (d: MapDocument) => [crate(d), ...setPieces.map((id) => at(d.setPieces!.find((x) => x.id === id)!))];
        const before = spots(doc);
        let d = doc;
        for (let turn = 1; turn <= 4; turn++) {
          d = applyCommand(d, ok(rotateCommand(d, sel)));
          const now = spots(d);
          for (let i = 0; i < now.length; i++) for (let j = 0; j < i; j++) expect(far(now[i]!, now[j]!), `${bay} ${setPieces} turn ${turn}`).toBeCloseTo(far(before[i]!, before[j]!), 2);
        }
        // (Two of them turn about the middle between them, to a half cell: the pair may end a cell further on.)
        if (setPieces.length === 1) expect(d.setPieces).toEqual(doc.setPieces);
        // Alone, a structure stays where it stands.
        const alone = applyCommand(doc, ok(rotateCommand(doc, { tiles: [], entities: [], setPieces: ['hut_1'] }))).setPieces![0]!;
        expect([at(alone), alone.rotation]).toEqual([at(doc.setPieces![0]!), 1]);
      }
    }
  });

  it('a structure half a cell off the grid lands where its mirror image stands, over either line and through a point', () => {
    const def = library.pieces.get('setpiece.bus_shelter')!;
    for (const bay of [undefined, [0, 0], [1, 0], [0, 1], [1, 1]] as ([number, number] | undefined)[]) {
      for (const across of ['eastWest', 'northSouth', 'point'] as const) {
        for (const rotation of [0, 1, 2, 3] as const) {
          const p: SetPiecePlacement = { id: 'hut_1', piece: def.id, x: 2, y: -1, z: 0, rotation, mirror: false, ...(bay ? { bay } : {}) };
          const m = { across, at: [4, 8] as [number, number] };
          const image = ok(mirrorSetPiece(p, m, 8, library.pieces) as SetPiecePlacement | { error: string });
          for (const at of [[0, 0, 0], [2.5, 1, -1.25]] as [number, number, number][]) expect(placePoint(image, def, at), `${bay} ${across} ${rotation}`).toEqual(mirrorPoint(placePoint(p, def, at), m));
        }
      }
    }
  });

  it('a tile, structures on and off the grid and a prop picked together keep their places to each other, turned and mirrored', () => {
    const sel = { tiles: ['room_1'], entities: ['crate_1'], setPieces: ['hut_1', 'hut_2'] };
    /** Where each thing stands from the tile's middle (m), east and north. */
    const from = (d: MapDocument): [number, number][] => {
      const t = d.classicStructure.tiles.find((x) => x.id === 'room_1')!;
      const huts = sel.setPieces.map((id) => d.setPieces!.find((x) => x.id === id)!).map((p) => [p.x * 8 + (p.bay?.[0] ?? 0) * 4, p.y * 8 + (p.bay?.[1] ?? 0) * 4]);
      const crate = d.entities.find((x) => x.id === 'crate_1')!.position;
      return [...huts, [crate[0], crate[2]]].map(([x, z]) => [Math.round((x! - t.x * 8) * 1000) / 1000 + 0, Math.round((z! - t.y * 8) * 1000) / 1000 + 0]);
    };
    const flip = (x: number, z: number): [number, number] => [x + 0, z + 0];
    for (const bay of [[0, 0], [1, 0], [0, 1], [1, 1]] as [number, number][]) {
      for (const [x, y] of [[2, 0], [3, 1], [4, -2], [-3, 3]] as const) {
        const doc = applyCommand(base(), ok(placeTileCommand(base(), 'core.room', 0, 0, 0, 0)).command);
        doc.classicStructure.tiles.find((t) => t.x === 0 && t.y === 0)!.id = 'room_1';
        const hut = { piece: 'setpiece.bus_shelter', z: 0, rotation: 0 as const, mirror: false };
        doc.setPieces = [{ ...hut, id: 'hut_1', x, y, bay }, { ...hut, id: 'hut_2', x: -2, y: -3 }];
        doc.entities.push({ id: 'crate_1', kind: 'prop', model: 'kit.crate.wood', position: [9.5, 0, 13], yaw: 0, scale: 1 } as MapEntity);
        const [was, what] = [from(doc), `half cells ${bay} at ${x}, ${y}`];
        let d = doc;
        for (let turn = 1; turn <= 4; turn++) {
          const last = from(d);
          d = applyCommand(d, ok(rotateCommand(d, sel)));
          // (A quarter turn takes what lies east of the tile to its south.)
          expect(from(d), `${what}, turn ${turn}`).toEqual(last.map(([dx, dz]) => flip(dz, -dx)));
          // What takes whole cells only got no half one.
          expect(d.setPieces!.find((p) => p.id === 'hut_2')).not.toHaveProperty('bay');
        }
        for (const across of ['eastWest', 'northSouth', 'point'] as const) {
          const m = ok(mirrorCommand(doc, sel, { across, at: [3, 5] }, { copy: false }));
          expect(from(applyCommand(doc, m.command)), `${what}, mirrored ${across}`).toEqual(was.map(([dx, dz]) => flip(across === 'northSouth' ? dx : -dx, across === 'eastWest' ? dz : -dz)));
        }
      }
    }
  });

  it('explode: the placement becomes its parts, as ordinary pieces with the same ids; one undo puts it back', () => {
    const { doc, placement } = place(base(), 'setpiece.carriageway_2', 4, 4, 0, 3, true);
    const played = expandSetPieces(doc, library).map;
    const r = ok(explodeSetPieceCommand(doc, placement.id));
    const exploded = applyCommand(doc, r.command);
    expect('setPieces' in exploded).toBe(false);
    expect(serializeMap(exploded)).toBe(serializeMap(played));
    expect(r.selection.tiles.length + r.selection.entities.length).toBe(library.pieces.get('setpiece.carriageway_2')!.parts.length);
    expect(serializeMap(applyCommand(exploded, invertCommand(r.command)))).toBe(serializeMap(doc));
    // The parts are ordinary now: a tile can go where its footprint was empty (none here), they move one by one.
    const part = exploded.classicStructure.tiles.find((t) => t.id === `sp_${placement.id}_0`)!;
    expect(part).toBeDefined();
    expect(buildMapGeometry(exploded)).toEqual(buildMapGeometry(played));
  });

  it('save selection as a set piece: a door keeps the kind chosen for it, whatever style the piece is placed in', () => {
    const kinds = ['blast', 'oak', 'saloon', 'vault', undefined] as const;
    const at = (style: (typeof kinds)[number], i: number): MapEntity => ({ id: `door_${i}`, kind: 'door', position: [i * 4, 0, 0], yaw: 0, startOpen: false, locked: false, auto: false, ...(style ? { style } : {}) });
    const doc: MapDocument = { ...base(), entities: kinds.map(at) };
    const made = setPieceFromSelection(doc, { tiles: [], entities: doc.entities.map((e) => e.id) }, [0, 0, 0]);
    if ('error' in made) throw new Error(made.error);
    const placed = (def: SetPieceDefinition, pack?: string) => setPieceParts({ id: 'copy', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...(pack ? { pack } : {}) }, def, doc.classicStructure.theme, library).entities.map((e) => (e as { style?: string }).style);
    for (const pack of [undefined, 'medieval', 'military', 'frontier']) expect(placed(made.definition, pack)).toEqual([...kinds]);
    // A set piece's own door that is its style's stays its style's; one its copy has another kind of is that kind.
    const gate = (overrides?: object): SetPieceDefinition => {
      const r = setPieceFromSelection({ ...doc, entities: [], setPieces: [{ id: 'gate', piece: 'setpiece.courtyard_gate', x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'medieval', ...(overrides ? { overrides } : {}) }] }, { tiles: [], entities: [], setPieces: ['gate'] }, [0, 0, 0]);
      if ('error' in r) throw new Error(r.error);
      return r.definition;
    };
    const styles = (d: SetPieceDefinition) => [...new Set(d.parts.flatMap((q) => (q.kind === 'door' ? [JSON.stringify(q.style)] : [])))];
    expect(styles(gate())).toEqual(['{"role":"door"}']);
    expect(styles(gate({ roles: { door: 'blast' } }))).toEqual(['"blast"']);
  });

  it('save selection as a set piece: the parts of a placed piece make the same piece again, roles and all', () => {
    let { doc, placement } = place(base(), 'setpiece.carriageway_1', 6, 6, 0);
    doc = { ...doc, setPieces: [{ ...placement, pack: 'collegiate' }] };
    const exploded = applyCommand(doc, ok(explodeSetPieceCommand(doc, placement.id)).command);
    const sel = { tiles: exploded.classicStructure.tiles.filter((t) => t.id.startsWith('sp_')).map((t) => t.id), entities: exploded.entities.filter((e) => e.id.startsWith('sp_')).map((e) => e.id) };
    const made = setPieceFromSelection(exploded, sel, [6, 6, 0], { displayName: 'My Gate' });
    if ('error' in made) throw new Error(made.error);
    expect(made.problems).toEqual([]);
    expect(made.pack).toBe('collegiate');
    expect(made.definition).toMatchObject({ id: 'local.my_gate', displayName: 'My Gate', family: 'custom', mirror: 'free', footprint: { cells: [[0, 0]], levels: [0, 1] } });
    // Materials became roles where the pack gives them.
    const passage = made.definition.parts.find((p) => p.kind === 'tile' && p.z === 0);
    expect(passage && passage.kind === 'tile' && passage.surfaces).toEqual({ floor: { role: 'paving' }, walls: { role: 'stone' }, solids: { role: 'stone' }, trim: { role: 'trim' } });
    expect(made.definition.ports.filter((p) => p.level === 0).map((p) => `${p.side}:${p.kind}`).sort()).toEqual(['E:door', 'N:opening', 'S:opening', 'W:door']);
    // The map carries it; placed (themed by its pack) it builds what the shipped piece built.
    let mine = applyCommand(base(), ok(addSetPieceDefCommand(base(), made.definition)));
    const p = ok(placeSetPieceCommand(mine, 'local.my_gate', 6, 6, 0, 0, { pack: 'collegiate' }));
    mine = applyCommand(mine, p.command);
    expect(validateMap(mine).filter((i) => i.severity === 'error')).toEqual([]);
    const strip = (m: MapDocument) => buildMapGeometry(m).map((b) => ({ ...b, sourceId: b.sourceId.replace(/^sp_[^_]+_[a-z0-9]+_/, 'sp_') }));
    expect(strip(expandSetPieces(mine, library).map)).toEqual(strip(expandSetPieces(doc, library).map));
    // A local piece needs a local id.
    expect('error' in addSetPieceDefCommand(base(), { ...made.definition, id: 'setpiece.mine' })).toBe(true);
    // Exploded (or deleted), its last placement takes the map's copy of the definition with it; undo brings both back.
    const placementId = mine.setPieces![0]!.id;
    const ex = ok(explodeSetPieceCommand(mine, placementId));
    const flat = applyCommand(mine, ex.command);
    expect(flat.setPieceDefs).toBeUndefined();
    expect(flat.setPieces ?? []).toEqual([]);
    expect(applyCommand(flat, invertCommand(ex.command)).setPieceDefs?.map((d) => d.id)).toEqual(['local.my_gate']);
    expect(applyCommand(mine, deleteCommand(mine, { tiles: [], entities: [], setPieces: [placementId] })).setPieceDefs).toBeUndefined();
    expect(applyCommand(mine, deleteSetPieceCommand(mine, [placementId])).setPieceDefs).toBeUndefined();
  });

  it('save selection: only tiles, blocks, props, doors, ladders and lights; nothing selected says so', () => {
    const map = base();
    expect(setPieceFromSelection(map, { tiles: [], entities: [] }, [0, 0, 0])).toMatchObject({ error: expect.stringMatching(/nothing selected/) });
    expect(setPieceFromSelection(map, { tiles: [], entities: ['spawn_0'] }, [0, 0, 0])).toMatchObject({ error: expect.stringMatching(/leave out the spawn/) });
  });
});

describe('set pieces: budgets count the parts', () => {
  it('lights, active pieces and tiles of the expansion count; the expansion has a hard cap', () => {
    let doc = base();
    // 40 skybridges of 4 cells: 160 tiles, 80 doors, 160 lights.
    for (let i = 0; i < 40; i++) doc = applyCommand(doc, ok(placeSetPieceCommand(doc, 'setpiece.skybridge_4', (i % 20) * 2, Math.floor(i / 20) * 5, 1)).command);
    expect(doc.entities).toHaveLength(1);
    const issues = validateMap(doc);
    expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
    const lights = 40 * 4;
    expect(lights).toBeLessThan(MAP_BUDGETS.lights);
    // Over the lights' budget with more of them: warned about, from the parts.
    for (let i = 0; i < 30; i++) doc = applyCommand(doc, ok(placeSetPieceCommand(doc, 'setpiece.skybridge_4', (i % 20) * 2, 12 + Math.floor(i / 20) * 5, 1)).command);
    expect(validateMap(doc).some((i) => i.code === 'budget.lights')).toBe(true);
    // A map whose set pieces expand past the hard cap is refused (1024 placements, each 4 tiles and 17 entities).
    const many: SetPiecePlacement[] = Array.from({ length: 1024 }, (_, i) => ({ id: `gate_${i}`, piece: 'setpiece.carriageway_2', x: (i % 32) * 3 - 100, y: Math.floor(i / 32) * 2 - 100, z: 0, rotation: 0, mirror: false }));
    const huge = expandSetPieces({ ...base(), setPieces: many }, library);
    expect(huge.issues.some((i) => i.code === 'budget.setpieces' && i.severity === 'error')).toBe(true);
    // The cap is on the map as played (what the schema takes again when a joining player loads it): pieces placed by
    // hand and parts together. 8,186 lights by hand and one wide carriageway (17 entities) is too many; the file alone is not.
    const lamps = Array.from({ length: 8186 }, (_, i) => ({ id: `lamp_${i}`, kind: 'light' as const, position: [-200 + (i % 128), 2, -200 + Math.floor(i / 128)] as [number, number, number], yaw: 0, fixture: 'none' as const, color: '#ffffff', intensity: 1, range: 4 }));
    const full: MapDocument = { ...base(), entities: [...base().entities, ...lamps] as MapDocument['entities'], setPieces: [{ id: 'gate_one', piece: 'setpiece.carriageway_2', x: 0, y: 0, z: 0, rotation: 0, mirror: false }] };
    expect(full.entities.length).toBeLessThanOrEqual(8192);
    const over = expandSetPieces(full, library).issues.find((i) => i.code === 'budget.setpieces');
    expect(over?.severity).toBe('error');
    expect(over?.message).toMatch(/as played the map has 5 tiles and 8204 entities \(its set pieces add 4 and 17\): at most 4096 and 8192/);
  });

  it('placement ids are unique among themselves and with tiles and entities', () => {
    const { doc, placement } = place(base(), 'setpiece.skybridge_2', 0, 0, 1);
    const twice = { ...doc, setPieces: [placement, { ...placement, x: 4 }] };
    expect(validateMap(twice).some((i) => i.code === 'id.duplicate' && i.severity === 'error')).toBe(true);
    const asTile = { ...doc, setPieces: [{ ...placement, id: 'home' }] };
    expect(validateMap(asTile).some((i) => i.code === 'id.duplicate')).toBe(true);
  });

  it('a command that touches nothing is empty', () => {
    const empty: EditCommand = { kind: 'removeSetPieces', setPieces: [] };
    const h = new EditHistory(base());
    h.execute('nothing', empty);
    expect(h.canUndo).toBe(false);
  });
});

describe('set pieces in MapMaker: ports facing walls, and mirror', () => {
  const portsOf = (doc: MapDocument, p: SetPiecePlacement) => setPiecePortStates(p, library.pieces.get(p.piece)!, buildMapGeometry(expandSetPieces(doc, library).map));
  /** The carriageway at (2, 1) and a room west of it, against its ground-floor west door. */
  const withRoom = () => {
    const { doc, placement } = place(base(), 'setpiece.carriageway_1', 2, 1, 0);
    const next = applyCommand(doc, ok(placeTileCommand(doc, 'core.room', 1, 1, 0, 0)).command);
    return { doc: next, placement, room: next.classicStructure.tiles.find((t) => t.x === 1 && t.y === 1)! };
  };
  const westDoor = (doc: MapDocument, p: SetPiecePlacement) => portsOf(doc, p).find((s) => s.side === 'W' && s.z === 0)!;
  const roomSide = (doc: MapDocument, style: EdgeStyle) => applyCommand(doc, ok(setEdgeCommand(doc, { cell: [1, 1, 0], side: 'E' }, style)));

  it('every port of a piece in the open is clear; its own parts never count; its own wall closes an automatic side', () => {
    const { doc, placement } = place(base(), 'setpiece.carriageway_1', 2, 1, 0);
    const states = portsOf(doc, placement);
    expect(states.map((s) => `${s.side}${s.z}:${s.kind}`)).toEqual(['N0:opening', 'S0:opening', 'W0:door', 'E0:door', 'W1:door', 'E1:door']);
    expect(states.every((s) => s.blockedBy === null)).toBe(true);
    // The room over the arch leaves its sides to the automatic wall: with nothing built against them they are walls.
    expect(states.map((s) => s.closed)).toEqual([false, false, false, false, true, true]);
    // A room against it on Level 1 meets those ports: a doorway (open), and its wall in the way is a warning again.
    const upstairs = applyCommand(doc, ok(placeTileCommand(doc, 'core.room', 1, 1, 1, 0)).command);
    expect(portsOf(upstairs, placement).find((s) => s.side === 'W' && s.z === 1)).toMatchObject({ closed: false, blockedBy: null });
    // Without its own parts in the boxes (a ghost not yet placed), every port counts as open.
    expect(setPiecePortStates(placement, library.pieces.get(placement.piece)!, []).every((s) => !s.closed && !s.blockedBy)).toBe(true);
  });

  it('a room built against a door: its side a doorway (ports meeting) is clear; a wall, a window or a half wall is not', () => {
    const { doc, placement, room } = withRoom();
    expect(westDoor(doc, placement).blockedBy).toBeNull();
    expect(westDoor(roomSide(doc, 'door'), placement).blockedBy).toBeNull();
    expect(westDoor(roomSide(doc, 'arch'), placement).blockedBy).toBeNull();
    for (const style of ['wall', 'window', 'half'] as const) expect(westDoor(roomSide(doc, style), placement), style).toMatchObject({ kind: 'door', blockedBy: room.id });
    // Only that port: the door over it (level 1) and the others stay clear.
    expect(portsOf(roomSide(doc, 'wall'), placement).filter((s) => s.blockedBy)).toHaveLength(1);
  });

  it("a free block in a port blocks it (turned blocks too); one over the opening's head, a step or one aside doesn't", () => {
    const { doc, placement } = place(base(), 'setpiece.carriageway_1', 2, 1, 0);
    // The north opening's middle is at (16, 0, 12): just beyond it, z 12.25.
    const block = (id: string, position: [number, number, number], size: [number, number, number], yaw = 0): MapEntity => ({ id, kind: 'block', position, size, yaw, material: null, tint: null, behaviour: 'solid' }) as MapEntity;
    const north = (e: MapEntity) => portsOf(applyCommand(doc, { kind: 'addEntities', entities: [e] }), placement).find((s) => s.side === 'N')!.blockedBy;
    expect(north(block('wall_b', [16, 0, 12.6], [6, 3, 0.8]))).toBe('wall_b');
    expect(north(block('turned_b', [16, 0, 13], [0.6, 3, 3], Math.PI / 5))).toBe('turned_b');
    expect(north(block('lintel_b', [16, 3, 12.6], [6, 0.6, 0.8]))).toBeNull();
    expect(north(block('step_b', [16, 0, 12.6], [6, 0.25, 0.8]))).toBeNull();
    expect(north(block('aside_b', [21, 0, 12.6], [2, 3, 0.8]))).toBeNull();
  });

  it('ports follow the turn and the mirror', () => {
    const turned = place(base(), 'setpiece.carriageway_1', 2, 1, 0, 1);
    expect(portsOf(turned.doc, turned.placement).filter((s) => s.z === 0).map((s) => `${s.side}:${s.kind}`).sort()).toEqual(['E:opening', 'N:door', 'S:door', 'W:opening']);
    const bridge = place(base(), 'setpiece.skybridge_3', 0, 0, 1, 0, true);
    expect(portsOf(bridge.doc, bridge.placement)).toHaveLength(library.pieces.get('setpiece.skybridge_3')!.ports.length);
  });

  it("why M can't mirror a piece: a tile that isn't its own mirror image, or the piece saying so", () => {
    expect(setPieceMirrorRefusal(library.pieces.get('setpiece.carriageway_1')!)).toBeNull();
    expect(setPieceMirrorRefusal(library.pieces.get('setpiece.trench_bend')!)).toBe("Trench Bend can't be mirrored: Sunken Trench Bend (core.trench_sunk_corner) isn't its own mirror image. Turn it (R) instead");
    const said = { ...library.pieces.get('setpiece.carriageway_1')!, mirror: 'none' as const };
    expect(setPieceMirrorRefusal(said)).toMatch(/the piece says mirror: none/);
    for (const def of library.pieces.values()) expect(!!setPieceMirrorRefusal(def), def.id).toBe(def.mirror === 'none');
  });
});

// MapMaker step 1.5 part A, structures' data and placing (docs/STRUCTURE_DESIGNER.md sections 4 to 9; map format v61):
// `lift`, `seat` and `ground` on a copy, `things` on a building, v61 migrate and the parts-only reader, Snap (average,
// lowest) and Free, re-seating on a terrain edit, the ground step (Fit, Cut, Leave; basements always cut; a moved copy takes
// its pad), Bake into the ground, linked edits, and a Room on the map against a copy not joining it.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  applyCommand,
  bakeGroundCommand,
  buildMapGeometry,
  buildingDefinition,
  buildingsOn,
  expandSetPieces,
  groundCommand,
  isStructureCopy,
  loadMap,
  mapGroundBores,
  mapTerrainMesh,
  migrateMapDocument,
  newMapDocument,
  newTerrain,
  openingCommand,
  placeStructureCommand,
  reseatCommand,
  roomCommand,
  seatAt,
  seatCommand,
  serializeMap,
  snapHeight,
  standsAtAnyHeight,
  structureCopyRows,
  structureDatum,
  structureIssues,
  terrainHeightAt,
  toMap,
  withStructureGround,
  withStructuresReseated,
  builtInSetPieces,
  piecesFor,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type TerrainData,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const lib = builtInSetPieces();

/** A hillside: 128 m square, rising 1 m every 10 m eastward (x), 10 m high at x = 0. */
function hill(): TerrainData {
  const t = newTerrain(128, 2);
  const heights = t.heights.map((_, i) => Math.round((10 + 0.1 * (t.origin[0] + (i % t.cols) * t.spacing)) * 100));
  return { ...t, heights };
}

/** The Gatehouse: a 3 × 2 bay ground storey with a door, a 2 × 2 bay basement under it, a crate and a lamp inside. */
const GATEHOUSE: BuildingData = {
  roof: 'flat',
  storeys: [
    { z: -1, bays: ['0,0', '1,0', '0,1', '1,1'] },
    { z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } },
  ],
  things: [
    { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [2, 0, -2], yaw: 0, scale: 1 } as never,
    { kind: 'light', position: [-2, 3.2, -2], yaw: 0, color: '#ffd98a', range: 8, intensity: 1 } as never,
  ],
};
const gatehouse = (): SetPieceDefinition => ({ ...buildingDefinition('local.gatehouse', 'Gatehouse', GATEHOUSE), category: 'My structures' });

function hillMap(): MapDocument {
  const d = newMapDocument('Structures');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: hill(), setPieceDefs: [gatehouse()] };
}
const place = (doc: MapDocument, at: Partial<Parameters<typeof placeStructureCommand>[2]> = {}): { doc: MapDocument; p: SetPiecePlacement } => {
  const def = doc.setPieceDefs!.find((d) => d.id === 'local.gatehouse')!;
  const r = ok(placeStructureCommand(doc, def, { x: 0, y: 0, rotation: 0, seat: { mode: 'snap', at: 'average' }, ground: 'fit', ...at }, lib));
  return { doc: applyCommand(doc, r.command), p: r.placement };
};
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};

describe('format v61', () => {
  it('migrates v60 maps as they are', () => {
    const doc = { ...JSON.parse(serializeMap(hillMap())), formatVersion: 60 };
    const { doc: out, fromVersion } = migrateMapDocument(doc);
    expect(fromVersion).toBe(60);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(61);
    expect({ ...out, formatVersion: 60 }).toEqual(doc);
  });

  it('a copy keeps lift, seat and ground through a save and load; a building keeps things, rev and thumb', () => {
    let { doc } = place(hillMap());
    doc = { ...doc, setPieceDefs: doc.setPieceDefs!.map((d) => ({ ...d, building: { ...d.building!, rev: 3, thumb: { yaw: 0.6, pitch: -0.5 } } })) };
    const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = r.map.setPieces![0]!;
    expect(p.seat).toEqual({ mode: 'snap', at: 'average' });
    expect(p.ground).toBe('fit');
    expect(p.lift).toBeGreaterThan(0);
    const b = r.map.setPieceDefs![0]!.building!;
    expect([b.rev, b.thumb, b.things?.length]).toEqual([3, { yaw: 0.6, pitch: -0.5 }, 2]);
  });

  it('a reader that knows only parts plays a lifted copy and its things the same', () => {
    const { doc } = place(hillMap(), { ground: 'none' });
    const asPlayed = buildMapGeometry(played(doc));
    const partsOnly: MapDocument = { ...doc, setPieceDefs: doc.setPieceDefs!.map(({ building: _b, ...d }) => d) };
    expect(buildMapGeometry(played(partsOnly))).toEqual(asPlayed);
    expect(played(partsOnly).entities.filter((e) => e.kind === 'prop' || e.kind === 'light')).toHaveLength(2);
  });
});

describe('placing: Snap and Free', () => {
  it('Snap · average sits the datum on the mean of the ground storey’s bay corners; lowest on the lowest', () => {
    const doc = hillMap();
    const def = gatehouse() as SetPieceDefinition & { building: BuildingData };
    const at: SetPiecePlacement = { id: 'g1', piece: def.id, x: 2, y: 1, z: 0, rotation: 0, mirror: false };
    const avg = snapHeight(doc.terrain!, at, def, 'average')!;
    const low = snapHeight(doc.terrain!, at, def, 'lowest')!;
    // Ground storey x from 16 − 4 to 16 + 8 (3 bays from the anchor cell's centre at x 16): the hill 11.2 … 12.4 m.
    expect([avg.low, avg.high]).toEqual([11.2, 12.4]);
    expect(avg.datum).toBeCloseTo(11.8, 5);
    expect(low.datum).toBeCloseTo(11.2, 5);
    const p = ok(placeStructureCommand(doc, def, { x: 2, y: 1, rotation: 0, seat: { mode: 'snap', at: 'lowest' }, ground: 'fit' }, lib)).placement;
    expect([p.z, p.lift]).toEqual([2, 3.2]);
    expect(structureDatum(p)).toBeCloseTo(11.2, 5);
  });

  it('a lift is written to 0.05 m, under 4 m (a whole level is z)', () => {
    const p = { z: 0 } as SetPiecePlacement;
    expect(seatAt(p, 5.234)).toEqual({ z: 1, lift: 1.25 });
    expect(seatAt(p, 7.99)).toEqual({ z: 2 });
    expect(seatAt(p, -1.5)).toEqual({ z: -1, lift: 2.5 });
    expect(seatAt({ z: 3, lift: 1 } as SetPiecePlacement, 8)).toEqual({ z: 2 });
  });

  it('expansion raises every part by the lift; things go with the copy, turned and lifted', () => {
    const { doc, p } = place(hillMap(), { x: 1, y: 2, rotation: 1, ground: 'none' });
    const parts = (d: MapDocument) => expandSetPieces(d, lib).map.entities.filter((e) => e.id.startsWith('sp_'));
    const lifted = parts(doc);
    const flat = parts({ ...doc, setPieces: [{ ...p, lift: undefined, z: 0 }] });
    const dy = structureDatum(p);
    expect(lifted).toHaveLength(flat.length);
    lifted.forEach((e, i) => {
      const f = flat[i]!;
      expect(e.position[0]).toBeCloseTo(f.position[0], 5);
      expect(e.position[1]).toBeCloseTo(f.position[1] + dy, 5);
    });
    // The crate at (2, 0, −2) in the frame, turned a quarter (x, z) → (z, −x) about the anchor cell (8, 16).
    const crate = lifted.find((e) => e.kind === 'prop')!;
    expect(crate.position.map((v) => Math.round(v * 100) / 100)).toEqual([8 - 2, Math.round(dy * 100) / 100, 16 - 2]);
  });

  it('a Snap copy is re-seated when the terrain under it changes (one step with the edit); a Free copy stays', () => {
    let { doc, p } = place(hillMap());
    const free = place(doc, { x: 5, y: 0, seat: { mode: 'free' }, datum: 9.5 });
    doc = free.doc;
    expect(structureDatum(free.p)).toBe(9.5);
    const raised = { ...doc.terrain!, heights: doc.terrain!.heights.map((h) => h + 200) };
    const cmd: EditCommand = withStructuresReseated(doc, { kind: 'setTerrain', before: doc.terrain, after: raised }, lib);
    expect(cmd.kind).toBe('batch');
    const after = applyCommand(doc, cmd);
    const snap = after.setPieces!.find((q) => q.id === p.id)!;
    expect(structureDatum(snap)).toBeCloseTo(structureDatum(p) + 2, 5);
    expect(structureDatum(after.setPieces!.find((q) => q.id === free.p.id)!)).toBe(9.5);
    expect(reseatCommand(after, lib)).toBeNull();
  });

  it('the seat can change to Free and back to Snap; Free keeps its height', () => {
    let { doc, p } = place(hillMap(), { seat: { mode: 'snap', at: 'lowest' } });
    doc = applyCommand(doc, ok(seatCommand(doc, p.id, { mode: 'free' }, 20, lib)));
    expect(structureDatum(doc.setPieces![0]!)).toBe(20);
    doc = applyCommand(doc, ok(seatCommand(doc, p.id, { mode: 'snap', at: 'average' }, undefined, lib)));
    expect(structureDatum(doc.setPieces![0]!)).toBeCloseTo(snapHeight(doc.terrain!, doc.setPieces![0]!, gatehouse() as never, 'average')!.datum, 1);
  });
});

describe('a placed piece that is no building, at a height of its own', () => {
  const at = (piece: string): MapDocument => ({ ...newMapDocument('Heights'), setPieces: [{ id: 'placed_1', piece, x: 2, y: 2, z: 0, rotation: 1, mirror: false }] });
  const parts = (doc: MapDocument) => {
    const x = expandSetPieces(doc, lib);
    const mine = (q: { id: string }) => x.partOf.get(q.id) === 'placed_1';
    return { tiles: x.map.classicStructure.tiles.filter(mine), entities: x.map.entities.filter(mine) };
  };

  it('every shipped piece without a tile rises whole: each part by the same, on a slope or in a dip', () => {
    const whole = [...lib.pieces.values()].filter(standsAtAnyHeight);
    expect(whole.map((d) => d.id)).toEqual(expect.arrayContaining(['setpiece.porch', 'setpiece.bandstand', 'setpiece.corner_tower_square']));
    for (const def of whole)
      for (const y of [-1.1, 0.35, 6.2]) {
        const doc = at(def.id);
        const after = applyCommand(doc, ok(seatCommand(doc, 'placed_1', { mode: 'free' }, y, lib)));
        expect(structureDatum(after.setPieces![0]!)).toBeCloseTo(y, 6);
        const [was, now] = [parts(doc), parts(after)];
        expect(was.tiles).toEqual([]);
        expect(now.entities.map((e) => [e.id, Math.round((e.position[1] - y) * 1e4) / 1e4 + 0])).toEqual(was.entities.map((e) => [e.id, Math.round(e.position[1] * 1e4) / 1e4 + 0]));
      }
  });

  it('one with rooms or stairs stays on its level (its tiles would stay behind), and only a building snaps to the ground', () => {
    const tiled = [...lib.pieces.values()].filter((d) => !standsAtAnyHeight(d));
    expect(tiled.length).toBeGreaterThan(50);
    for (const def of tiled.slice(0, 8)) expect(seatCommand(at(def.id), 'placed_1', { mode: 'free' }, 0.35, lib)).toEqual({ error: expect.stringContaining('whole levels') });
    for (const how of ['average', 'lowest'] as const) expect(seatCommand({ ...at('setpiece.porch'), terrain: hill() }, 'placed_1', { mode: 'snap', at: how }, undefined, lib)).toEqual({ error: expect.stringContaining('only a building') });
  });
});

describe('the ground step', () => {
  const near = (t: TerrainData, x: number, z: number) => terrainHeightAt(t, x, z)!;

  it('Fit brings the footprint to just under the datum and eases it into the hill; the document keeps the ground as made', () => {
    const { doc, p } = place(hillMap(), { x: 0, y: 0 });
    const datum = structureDatum(p);
    const shaped = expandSetPieces(doc, lib).map.terrain!;
    expect(doc.terrain!.heights).toEqual(hill().heights);
    // Inside the ground storey (x −4 … 8, z −4 … 4): just under the datum, uphill and downhill alike.
    expect(near(shaped, -2, 0)).toBeCloseTo(datum - 0.05, 1);
    expect(near(shaped, 6, 2)).toBeCloseTo(datum - 0.05, 1);
    // Far out: the hill as made.
    expect(near(shaped, 60, 50)).toBeCloseTo(near(doc.terrain!, 60, 50), 5);
    // Fit raises downhill too (the plinth filled).
    expect(near(shaped, -6, 0)).toBeGreaterThan(near(doc.terrain!, -6, 0));
  });

  it('Cut only lowers inside the footprint; outside the hill stays', () => {
    const { doc, p } = place(hillMap(), { ground: 'cut' });
    const datum = structureDatum(p);
    const shaped = expandSetPieces(doc, lib).map.terrain!;
    expect(near(shaped, 6, 0)).toBeCloseTo(datum - 0.05, 1);
    // Downhill inside stays below the datum (not raised); outside nothing changes.
    expect(near(shaped, -4, 0)).toBeLessThan(datum - 0.05);
    expect(near(shaped, 10, 0)).toBeCloseTo(near(doc.terrain!, 10, 0), 5);
    expect(near(shaped, -6, 0)).toBeCloseTo(near(doc.terrain!, -6, 0), 5);
  });

  it('Leave changes nothing and says where the ground comes up through the floor', () => {
    const { doc, p } = place(hillMap(), { ground: 'none', seat: { mode: 'snap', at: 'lowest' } });
    expect(expandSetPieces(doc, lib).map.terrain).toBe(doc.terrain);
    const issues = structureIssues(doc, piecesFor(doc, lib));
    expect(issues.map((i) => i.code)).toEqual(['structure.ground']);
    expect(issues[0]!.targetId).toBe(p.id);
    // An old map's building (no seat, no ground) is left as it was: no issue.
    const old = { ...doc, setPieces: doc.setPieces!.map(({ seat: _s, ground: _g, ...q }) => q) };
    expect(structureIssues(old, piecesFor(old, lib))).toEqual([]);
  });

  it('basements are cut out of the ground whatever the copy\'s ground (Fit, Cut, Leave), so the surface crosses no basement room', () => {
    for (const ground of ['fit', 'cut', 'none'] as const) {
      const { doc, p } = place(hillMap(), { ground });
      const map = played(doc);
      const cuts = mapGroundBores(map).cuts;
      const datum = structureDatum(p);
      // (The basement's cut first, then the ground storey's room: no ground crosses a room over the datum either.)
      expect(cuts).toHaveLength(2);
      // The basement's two bays a side (x −4 … 4, z −4 … 4), from under its floor to just under the datum.
      expect(cuts[0]!.min.map((v) => Math.round(v * 100) / 100)).toEqual([-4, Math.round((datum - 4.55) * 100) / 100, -4]);
      expect(cuts[0]!.max.map((v) => Math.round(v * 100) / 100)).toEqual([4, Math.round((datum - 0.01) * 100) / 100, 4]);
    }
  });

  it('the basement cuts go with the map as played: a structured clone (a worker), JSON, a filtered tile list keep them', () => {
    const { doc } = place(hillMap(), { ground: 'none' });
    const map = played(doc);
    const cuts = mapGroundBores(map).cuts;
    expect(cuts).toHaveLength(2);
    // A copy of the map sent to a worker (MapMaker's Test and navigation check, a browser host's match).
    expect(mapGroundBores(structuredClone(map)).cuts).toEqual(cuts);
    expect(mapGroundBores(JSON.parse(JSON.stringify(map)) as MapDocument).cuts).toEqual(cuts);
    // A reader that rebuilds the tile list (MapMaker's per-level views) or spreads the map.
    const filtered = { ...map, classicStructure: { ...map.classicStructure, tiles: map.classicStructure.tiles.filter(() => true) } };
    expect(mapGroundBores(filtered).cuts).toEqual(cuts);
    // Physics and the navmesh go by the same cuts: the clone's terrain collision has the basement's hole too.
    const solid = (m: MapDocument) => mapTerrainMesh(m)!.indices.length;
    expect(solid(structuredClone(map))).toBe(solid(map));
    expect(solid(map)).toBeLessThan(solid({ ...map, basementCuts: undefined } as MapDocument));
    // Expanded again (a map as played has no set pieces): the same cuts; a document carrying stale ones loses them.
    expect(mapGroundBores(expandSetPieces(map, lib).map).cuts).toEqual(cuts);
    const stale = { ...doc, setPieces: [], basementCuts: cuts } as MapDocument;
    expect(mapGroundBores(expandSetPieces(stale, lib).map).cuts).toEqual([]);
  });

  it('a copy moved takes its pad with it: the ground where it stood comes back as made', () => {
    const { doc, p } = place(hillMap(), { ground: 'fit' });
    const moved = applyCommand(doc, { kind: 'updateSetPieces', before: [p], after: [{ ...p, x: 5 }] });
    const shaped = expandSetPieces(moved, lib).map.terrain!;
    expect(terrainHeightAt(shaped, 0, 0)).toBeCloseTo(terrainHeightAt(moved.terrain!, 0, 0)!, 5);
    expect(terrainHeightAt(shaped, 42, 0)).not.toBeCloseTo(terrainHeightAt(moved.terrain!, 42, 0)!, 1);
  });

  it('the same pads give the same terrain object back (MapMaker keeps its ground mesh)', () => {
    const { doc } = place(hillMap());
    const pieces = piecesFor(doc, lib);
    const a = withStructureGround(doc.terrain!, doc.setPieces!, pieces);
    const b = withStructureGround(doc.terrain!, doc.setPieces!.map((q) => ({ ...q })), pieces);
    expect(b.terrain).toBe(a.terrain);
  });

  it('Bake into the ground writes the Fit pad into the terrain and sets the copy to Leave, one undo step; its basement stays cut', () => {
    const { doc, p } = place(hillMap(), { ground: 'fit' });
    const fitted = expandSetPieces(doc, lib).map.terrain!;
    const baked = applyCommand(doc, ok(bakeGroundCommand(doc, p.id, lib)));
    expect(baked.setPieces![0]!.ground).toBe('none');
    expect(baked.terrain!.heights).toEqual(fitted.heights);
    expect(expandSetPieces(baked, lib).map.terrain).toBe(baked.terrain);
    // The basement still sinks: the same cut as under Fit (no ground sheet across the basement, none for physics).
    expect(mapGroundBores(played(baked)).cuts).toEqual(mapGroundBores(played(doc)).cuts);
    expect(mapGroundBores(played(baked)).cuts).toHaveLength(2);
    // And the ground choice back to Cut: one step.
    expect(applyCommand(baked, ok(groundCommand(baked, p.id, 'cut', lib))).setPieces![0]!.ground).toBe('cut');
  });

  it('30 copies with Fit: the ground step stays inside its share of a load (20 ms on a dev box, 40 on CI)', () => {
    let doc = hillMap();
    for (let i = 0; i < 30; i++) doc = place(doc, { x: -6 + (i % 6) * 2, y: -6 + Math.floor(i / 6) * 3 }).doc;
    const pieces = piecesFor(doc, lib);
    // (Fresh placements each round, so no cache is hit; one warm-up round, then the best of seven, so a busy machine
    // running the suite in parallel doesn't fail it: the real gate is `pnpm perf:mapmaker`.)
    withStructureGround(doc.terrain!, doc.setPieces!.map((q) => ({ ...q })), pieces);
    const times: number[] = [];
    for (let k = 0; k < 7; k++) {
      const ps = doc.setPieces!.map((q) => ({ ...q }));
      const t0 = performance.now();
      withStructureGround(doc.terrain!, ps, pieces);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    expect(times[0]).toBeLessThan(40);
  });
});

describe('linked copies', () => {
  const two = () => {
    const a = place(hillMap(), { x: 0, y: 0 });
    const b = place(a.doc, { x: 4, y: 0, rotation: 1 });
    return { doc: b.doc, a: a.p, b: b.p };
  };

  it('an edit to one copy (in place) changes every copy: one definition, every copy re-expanded', () => {
    const { doc, a, b } = two();
    expect(structureCopyRows(doc, 'local.gatehouse').map((r) => r.id)).toEqual([a.id, b.id]);
    // A window on copy B's ground storey, its frame bay (0, 1) north side, on the map.
    const [mx, my] = toMap(b, 0, 1);
    const side = (['N', 'E', 'S', 'W'] as const)[(0 + b.rotation) % 4]!;
    const after = applyCommand(doc, ok(openingCommand(doc, { bay: [mx, my], side }, b.z, 'window', false, lib)).command);
    expect(after.setPieceDefs!.map((d) => d.id)).toEqual(['local.gatehouse']);
    expect(after.setPieces!.map((p) => p.piece)).toEqual(['local.gatehouse', 'local.gatehouse']);
    expect(after.setPieceDefs![0]!.building!.storeys.find((s) => s.z === 0)!.edges).toMatchObject({ '0,1:N': 'window' });
    // Both copies re-expand with it: one more doorway-cut block's parts in each (the definition's part count, twice).
    const ex = expandSetPieces(after, lib);
    const per = after.setPieceDefs![0]!.parts.length;
    expect([...ex.partOf.values()].filter((id) => id === a.id)).toHaveLength(per);
    expect([...ex.partOf.values()].filter((id) => id === b.id)).toHaveLength(per);
  });

  it('a Room drawn on the map against a copy stays its own building; edited in place it joins the structure', () => {
    const { doc, p: a } = place(hillMap(), { x: 0, y: 0, seat: { mode: 'free' }, datum: 0, ground: 'none' });
    // Ground storey bays on the map: frame x 0..2 → map bays; a room just east of it.
    const [ex, ey] = toMap(a, 0, 2); // just north of the ground storey (bays y 0..1: the anchor cell)
    const r = ok(roomCommand(doc, { x0: ex, y0: ey, x1: ex + 1, y1: ey + 1 }, 0, 'room', lib));
    const after = applyCommand(doc, r.command);
    expect(buildingsOn(after, lib)).toHaveLength(2);
    expect(after.setPieceDefs!.find((d) => d.id === 'local.gatehouse')!.building!.storeys.find((s) => s.z === 0)!.bays).toHaveLength(6);
    const inPlace = applyCommand(doc, ok(roomCommand(doc, { x0: ex, y0: ey, x1: ex + 1, y1: ey + 1 }, 0, 'room', lib, { inPlace: a.id })).command);
    expect(buildingsOn(inPlace, lib)).toHaveLength(1);
    expect(inPlace.setPieceDefs!.find((d) => d.id === 'local.gatehouse')!.building!.storeys.find((s) => s.z === 0)!.bays.length).toBeGreaterThan(6);
  });

  // IN-PLACE-JOIN: a room between a copy edited in place and a building drawn by hand makes one building of them, and which
  // of the two stayed was the map's order: with the drawn building first the copy went into it and was gone from the map,
  // the structure unchanged on the others.
  describe.each([
    ['the building drawn by hand', true],
    ['the copy', false],
  ])('edited in place beside a building drawn by hand, %s first in the map', (_first, drawnFirst) => {
    const flat = { seat: { mode: 'free' }, datum: 0, ground: 'none' } as const;
    /** Two Gatehouses, and north of the first, two bays off, a building drawn by hand. */
    const beside = () => {
      const a = place(hillMap(), { x: 0, y: 0, ...flat });
      const b = place(a.doc, { x: 6, y: 6, ...flat });
      const [x, y] = toMap(a.p, 0, 2);
      const drawn = ok(roomCommand(b.doc, { x0: x, y0: y + 2, x1: x + 1, y1: y + 3 }, 0, 'room', lib));
      const map = applyCommand(b.doc, drawn.command);
      const own = map.setPieces!.find((p) => p.id === drawn.placement)!;
      return { map: { ...map, setPieces: drawnFirst ? [own, a.p, b.p] : [a.p, b.p, own] }, a: a.p, b: b.p, own, x, y };
    };
    const ground = (doc: MapDocument, piece: string) => doc.setPieceDefs!.find((d) => d.id === piece)!.building!.storeys.find((s) => s.z === 0)!.bays.length;

    it.each(['room', 'floor'] as const)('a %s touching both goes into the structure with that building, on every copy', (kind) => {
      const { map, a, b, x, y } = beside();
      const r = ok(roomCommand(map, { x0: x, y0: y, x1: x + 1, y1: y + 1 }, 0, kind, lib, { inPlace: a.id }));
      const after = applyCommand(map, r.command);
      expect(r.placement).toBe(a.id);
      expect(after.setPieces!.map((p) => [p.id, p.piece])).toEqual([[a.id, 'local.gatehouse'], [b.id, 'local.gatehouse']]);
      expect([ground(map, 'local.gatehouse'), ground(after, 'local.gatehouse')]).toEqual([6, 6 + 4 + 4]);
      expect(after.setPieceDefs!.map((d) => d.id)).toEqual(['local.gatehouse']);
    });

    it('what touches only that building joins it, as on the map', () => {
      const { map, a, own, x, y } = beside();
      const r = ok(roomCommand(map, { x0: x, y0: y + 4, x1: x + 1, y1: y + 4 }, 0, 'room', lib, { inPlace: a.id }));
      expect(r.placement).toBe(own.id);
      expect(ground(applyCommand(map, r.command), 'local.gatehouse')).toBe(6);
    });
  });

  it('a building drawn by hand is not a placed copy (it joins as before); one placed or shared is', () => {
    const blank = { ...hillMap(), terrain: null, setPieceDefs: undefined };
    const r = ok(roomCommand(blank, { x0: 1, y0: 1, x1: 2, y1: 2 }, 0, 'room', lib));
    const doc = applyCommand(blank, r.command);
    const [b] = buildingsOn(doc, lib);
    expect(isStructureCopy(doc, b!)).toBe(false);
    const twice: MapDocument = { ...doc, setPieces: [...doc.setPieces!, { ...doc.setPieces![0]!, id: 'copy2', x: 6 }] };
    expect(isStructureCopy(twice, buildingsOn(twice, lib)[0]!)).toBe(true);
    const placed = place(hillMap());
    expect(isStructureCopy(placed.doc, buildingsOn(placed.doc, lib)[0]!)).toBe(true);
  });
});

describe('Snap on flat ground', () => {
  it('a datum within LEVEL_CATCH of a whole level is caught on it (a new map’s ground lies 0.15 m under Ground)', () => {
    const t = newTerrain(128, 2);
    const flat: TerrainData = { ...t, heights: t.heights.map(() => -15) };
    const def = gatehouse() as SetPieceDefinition & { building: BuildingData };
    const at: SetPiecePlacement = { id: 'g1', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false };
    expect(snapHeight(flat, at, def, 'average')!.datum).toBe(0);
    const low: TerrainData = { ...t, heights: t.heights.map(() => -30) };
    expect(snapHeight(low, at, def, 'average')!.datum).toBeCloseTo(-0.3, 5);
  });
});

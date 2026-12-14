// MapMaker: decks and steps (docs/MAPMAKER_BUILD_TOOL.md "Decks and steps"; map format v75). A Deck is a bay's own
// floor raised to a height over its storey's floor: a slab on thin legs, railed where nobody passes. Steps are a flight
// across a bay from one height to another, arriving on the bay beyond.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  MapDocument as MapSchema,
  applyCommand,
  buildMapGeometry,
  migrateMapDocument,
  buildingsOn,
  convertTileCommand,
  convertibleTile,
  coreCatalog,
  rotateXZ,
  isCoveredTile,
  placePresetCommand,
  presetTiles,
  deckAt,
  deckCommand,
  deriveBuilding,
  eraseCommand,
  invertCommand,
  loadMap,
  newMapDocument,
  roomCommand,
  serializeMap,
  setRuleCommand,
  stepsCommand,
  type EditCommand,
  type MapDocument,
  type Rotation,
  type TilePlacement,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Decks');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
type Block = { kind: string; position: number[]; size: number[] };
const parts = (doc: MapDocument, rule: string): Block[] => {
  const d = deriveBuilding(only(doc).def.building);
  return d.parts.filter((_, i) => d.rules[i] === rule) as Block[];
};
const tops = (bs: Block[]) => bs.map((p) => Math.round((p.position[1]! + p.size[1]!) * 100) / 100);

describe('decks and steps (v75)', () => {
  it('a map of the format before migrates as it is', () => {
    const doc = run(blank(), deckCommand(blank(), { x0: 2, y0: 2, x1: 2, y1: 2 }, 0, 1.5));
    const up = migrateMapDocument({ ...structuredClone(blank()), formatVersion: MAP_FORMAT_VERSION - 1 });
    expect(up.doc.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(MapSchema.safeParse(doc).success).toBe(true);
  });

  it('a deck on open ground: one slab at its height, four legs, a rail on each open side, no floor under it', () => {
    const doc = run(blank(), deckCommand(blank(), { x0: 2, y0: 2, x1: 3, y1: 2 }, 0, 1.5));
    expect(buildingsOn(doc)).toHaveLength(1);
    const st = only(doc).def.building.storeys[0]!;
    expect(st.decks).toHaveLength(2);
    expect(st.noFloor).toHaveLength(2);
    const floor = parts(doc, 'floor');
    expect(floor).toHaveLength(1);
    expect(floor[0]!.size).toEqual([8, 0.25, 4]);
    expect(tops(floor)).toEqual([1.5]);
    expect(parts(doc, 'support')).toHaveLength(4);
    // Two bays in a row: 6 open sides.
    expect(parts(doc, 'rail')).toHaveLength(6);
    expect(deckAt(doc, 2, 2, 0)?.height).toBe(1.5);
    expect(loadMap(serializeMap(doc)).ok).toBe(true);
  });

  it('one undo step, and the same deck again says so', () => {
    const start = blank();
    const first = ok(deckCommand(start, { x0: 2, y0: 2, x1: 2, y1: 2 }, 0, 2));
    const doc = applyCommand(start, first.command);
    expect(applyCommand(doc, invertCommand(first.command))).toEqual(start);
    expect(deckCommand(doc, { x0: 2, y0: 2, x1: 2, y1: 2 }, 0, 2)).toEqual({ error: 'A deck this high stands here already' });
    // Another height: the deck takes it.
    const taller = run(doc, deckCommand(doc, { x0: 2, y0: 2, x1: 2, y1: 2 }, 0, 3));
    expect(only(taller).def.building.storeys[0]!.decks).toEqual([{ bay: only(taller).def.building.storeys[0]!.decks![0]!.bay, height: 3 }]);
    expect(deckCommand(doc, { x0: 2, y0: 2, x1: 2, y1: 2 }, 0, 1.25)).toHaveProperty('error');
  });

  it('steps climb to the deck: 6 risers to 1.5 m, the top one against the deck, and no rail where they arrive', () => {
    let doc = run(blank(), deckCommand(blank(), { x0: 3, y0: 2, x1: 3, y1: 2 }, 0, 1.5));
    doc = run(doc, stepsCommand(doc, 2, 2, 0, 'E', 1.5));
    expect(buildingsOn(doc)).toHaveLength(1);
    const steps = parts(doc, 'stair');
    expect(tops(steps)).toEqual([0.25, 0.5, 0.75, 1, 1.25, 1.5]);
    // Map bay 2 spans x 4..8: 0.5 m treads, the top one ending at 8 (the deck's edge).
    const b = only(doc);
    const xs = steps.map((p) => p.position[0]! + b.placement.x * 8).map((x) => Math.round(x * 100) / 100);
    expect(Math.max(...xs) + 0.25).toBeCloseTo(Math.min(...xs) - 0.25 + 3, 5);
    // The deck: 4 sides, one met by the steps.
    expect(parts(doc, 'rail')).toHaveLength(3);
    expect(deckAt(doc, 2, 2, 0)?.steps).toEqual({ from: 0, dir: 'E' });
    // Steps facing away leave the deck railed all round.
    const away = run(doc, stepsCommand(doc, 2, 2, 0, 'W', 1.5));
    expect(parts(away, 'rail')).toHaveLength(4);
    expect(loadMap(serializeMap(doc)).ok).toBe(true);
  });

  it('a second flight leaves a 2 m deck for the level above: open treads, no rail where it leaves', () => {
    let doc = run(blank(), deckCommand(blank(), { x0: 3, y0: 2, x1: 3, y1: 2 }, 0, 2));
    doc = run(doc, stepsCommand(doc, 2, 2, 0, 'E', 2));
    doc = run(doc, stepsCommand(doc, 3, 3, 0, 'N', 4, 2));
    const d = deckAt(doc, 3, 3, 0)!;
    expect(d.height).toBe(4);
    expect(d.steps?.from).toBe(2);
    const treads = parts(doc, 'stair').filter((p) => p.size[1] === 0.25 && p.position[1]! >= 2);
    expect(treads).toHaveLength(8);
    expect(stepsCommand(doc, 5, 5, 0, 'E', 3)).toHaveProperty('error');
  });

  it('in a room the floor stays under the deck, a wall side gets no rail, and the rules turn legs and rails off', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 4, y1: 3 }, 0));
    const before = parts(doc, 'floor').length;
    doc = run(doc, deckCommand(doc, { x0: 2, y0: 2, x1: 2, y1: 3 }, 0, 1));
    expect(only(doc).def.building.storeys[0]!.noFloor ?? []).toEqual([]);
    expect(parts(doc, 'floor')).toHaveLength(before + 1);
    // Two bays against the west wall: railed only on the two sides facing the room.
    const railsBefore = 0;
    expect(parts(doc, 'rail').length - railsBefore).toBe(2);
    const id = only(doc).placement.id;
    const bare = run(run(doc, setRuleCommand(doc, id, 'rails', false)), setRuleCommand(run(doc, setRuleCommand(doc, id, 'rails', false)), id, 'supports', false));
    expect(parts(bare, 'rail')).toHaveLength(0);
    expect(parts(bare, 'support')).toHaveLength(0);
  });

  it('Erase takes the deck and leaves its bay; erasing a deck standing alone takes the structure', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 2, y0: 2, x1: 3, y1: 2 }, 0));
    doc = run(doc, deckCommand(doc, { x0: 2, y0: 2, x1: 2, y1: 2 }, 0, 1.5));
    const gone = run(doc, eraseCommand(doc, { kind: 'deck', bay: [2, 2] }, 0));
    expect(only(gone).def.building.storeys[0]!.decks).toBeUndefined();
    expect(only(gone).def.building.storeys[0]!.bays).toHaveLength(2);
    const alone = run(blank(), deckCommand(blank(), { x0: 6, y0: 6, x1: 6, y1: 6 }, 0, 1.5));
    expect(buildingsOn(run(alone, eraseCommand(alone, { kind: 'bay', bay: [6, 6] }, 0)))).toHaveLength(0);
  });

  for (const rotation of [0, 1, 2, 3] as Rotation[])
    it(`the Watchtower turned ${rotation} converts: its lookout two bays of deck 1.5 m up, its steps a flight; one undo step`, () => {
      const base = blank();
      const t: TilePlacement = { id: 'tower1', tile: 'core.tower', x: 2, y: 1, z: 0, rotation };
      const doc: MapDocument = { ...base, classicStructure: { ...base.classicStructure, tiles: [t] } };
      expect(convertibleTile(t)).toBeNull();
      const r = ok(convertTileCommand(doc, t.id));
      const after = applyCommand(doc, r.command);
      expect(after.classicStructure.tiles).toHaveLength(0);
      const st = only(after).def.building.storeys[0]!;
      expect(st.decks).toHaveLength(3);
      expect(st.decks!.filter((d) => d.steps)).toHaveLength(1);
      expect(loadMap(serializeMap(after)).ok).toBe(true);
      expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
      // As played: something to stand on 1.5 m up where the tile's lookout was (its middle, 2.4 m east of the cell's, turned).
      const [ox, oz] = rotateXZ(2.4, 0, rotation);
      const at = [t.x * 8 + ox, t.y * 8 + oz] as const;
      const top = (d: MapDocument) => Math.max(...buildMapGeometry(played(d)).filter((b) => b.kind !== 'trim' && b.min[0] <= at[0] && b.max[0] >= at[0] && b.min[2] <= at[1] && b.max[2] >= at[1] && b.max[1] < 1.6).map((b) => b.max[1]));
      expect(top(doc)).toBeCloseTo(1.5, 5);
      expect(top(after)).toBeCloseTo(1.5, 5);
    });

  it('the Watchtower is a preset, out of the Tiles tab', () => {
    expect(isCoveredTile(coreCatalog.get('core.tower'))).toBe(true);
    expect(presetTiles().map((d) => d.id)).toContain('core.tower');
    const r = ok(placePresetCommand(blank(), 'core.tower', 3, 3, 0, 1));
    const after = applyCommand(blank(), r.command);
    expect(after.classicStructure.tiles).toHaveLength(0);
    expect(only(after).def.building.storeys[0]!.decks).toHaveLength(3);
  });
});

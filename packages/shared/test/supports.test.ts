// Add supports… (MapMaker's selection menu; editor/supports.ts): posts, beams, braces and footings under hanging floors.
import { describe, expect, it } from 'vitest';
import {
  MapEntity,
  SetPieceDefinition,
  SUPPORT_NAMES,
  addSupportsCommand,
  applyCommand,
  boxCorners,
  blockBox,
  builtInSetPieces,
  invertCommand,
  newMapDocument,
  newTerrain,
  terrainHeightAt,
  withGroups,
  type MapDocument,
  type SetPieceDefinitionInput,
  type SetPieceLibrary,
} from '../src/index.ts';

/** Ground flat at 0 west of x = 4, falling 1 m in every metre east to -10 at x = 14, then flat (a cliff edge). */
function cliff(): MapDocument {
  const doc = newMapDocument('Supports');
  const t = newTerrain(96);
  t.heights = t.heights.map((_, i) => {
    const x = t.origin[0] + (i % t.cols) * t.spacing;
    return Math.round(-Math.max(0, Math.min(10, x - 4)) * 100);
  });
  return { ...doc, terrain: t };
}
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
type Block = Extract<MapEntity, { kind: 'block' }>;
const added = (d: MapDocument, before: MapDocument): Block[] => d.entities.filter((e): e is Block => e.kind === 'block' && !before.entities.some((b) => b.id === e.id));
const named = (bs: Block[], name: string) => bs.filter((b) => b.name === name);
const ground = (d: MapDocument, x: number, z: number) => terrainHeightAt(d.terrain!, x, z)!;

/** Two rooms in a row at level 0: the west one (x -4..4) on the ground, the east one (x 4..12) out over the cliff. */
function house(): MapDocument {
  const d = cliff();
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [
    { id: 'w', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
    { id: 'e', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
  ] } };
}

describe('Add supports', () => {
  it('puts posts on the overhang\'s outer edge, each reaching the ground within 2 cm, a footing at each foot', () => {
    const d = house();
    const r = ok(addSupportsCommand(d, { tiles: ['w', 'e'], entities: [] }));
    const after = applyCommand(d, r.command);
    const blocks = added(after, d);
    const posts = named(blocks, SUPPORT_NAMES.post);
    expect(posts.length).toBe(r.posts);
    expect(r.posts).toBeGreaterThanOrEqual(4);
    for (const p of posts) {
      const [x, y, z] = p.position;
      // Under the east room (it hangs), on its outer edge (within the post's width of it), never under the west room.
      expect(x).toBeGreaterThan(4);
      const edge = Math.min(Math.abs(x - 12), Math.abs(z + 4), Math.abs(z - 4));
      expect(edge, `post at ${x},${z}`).toBeLessThan(0.4);
      // Its foot on the ground as made, its top at the floor's underside.
      expect(Math.abs(y - ground(after, x, z)), `post at ${x},${z}`).toBeLessThan(0.02);
      expect(y + p.size[1]).toBeCloseTo(-0.5, 2);
    }
    expect(named(blocks, SUPPORT_NAMES.footing).length).toBe(posts.length);
    for (const f of named(blocks, SUPPORT_NAMES.footing)) expect(posts.some((p) => Math.hypot(p.position[0] - f.position[0], p.position[2] - f.position[2]) < 0.01)).toBe(true);
    expect(r.deepest).toBeGreaterThan(7);
  });

  it('spaces posts every bay (4 m) or every two (8 m) along an edge', () => {
    const d = house();
    const at = (spacing: number) => named(added(applyCommand(d, ok(addSupportsCommand(d, { tiles: ['w', 'e'], entities: [] }, { spacing })).command), d), SUPPORT_NAMES.post);
    const gaps = (posts: Block[]) => {
      // The east edge (x = 12): posts along z.
      const zs = posts.filter((p) => Math.abs(p.position[0] - 12) < 0.4).map((p) => p.position[2]).sort((a, b) => a - b);
      return zs.slice(1).map((z, i) => z - zs[i]!);
    };
    const four = gaps(at(4));
    const eight = gaps(at(8));
    expect(four.length).toBe(2);
    for (const g of four) expect(g).toBeLessThanOrEqual(4.01);
    expect(eight.length).toBe(1);
    expect(eight[0]!).toBeGreaterThan(7);
    expect(at(8).length).toBeLessThan(at(4).length);
  });

  it('beams under the floor edge between posts; knee braces over 3 m and cross bracing on tall runs, all clear of anyone walking under; none with braces off', () => {
    const d = house();
    const r = ok(addSupportsCommand(d, { tiles: ['w', 'e'], entities: [] }, { style: 'steel' }));
    const blocks = added(applyCommand(d, r.command), d);
    const beams = named(blocks, SUPPORT_NAMES.beam);
    expect(beams.length).toBe(r.beams);
    expect(beams.length).toBeGreaterThan(0);
    for (const b of beams) expect(b.position[1] + b.size[1]).toBeCloseTo(-0.5, 2);
    const braces = named(blocks, SUPPORT_NAMES.brace);
    expect(braces.length).toBe(r.braces);
    expect(braces.length).toBeGreaterThan(4);
    for (const b of braces) {
      expect(b.material).toBe('core.pbr_steel');
      // Tilted by 45° at most, and its lowest corner at least 2.2 m over the ground under it.
      const tilt = Math.abs(b.pitch ?? 0) + Math.abs(b.roll ?? 0);
      expect(tilt).toBeGreaterThan(0.1);
      expect(tilt).toBeLessThanOrEqual(Math.PI / 4 + 1e-6);
      const corners = boxCorners(blockBox(b));
      const low = corners.reduce((a, c) => (c[1] < a[1] ? c : a));
      expect(low[1] - ground(d, low[0], low[2]), `brace at ${b.position}`).toBeGreaterThanOrEqual(2.2);
      // Its top end meets the beam or the knee band under the floor, never above the floor's underside.
      expect(Math.max(...corners.map((c) => c[1]))).toBeLessThan(-0.5 + 0.2);
    }
    const none = added(applyCommand(d, ok(addSupportsCommand(d, { tiles: ['w', 'e'], entities: [] }, { braces: false })).command), d);
    expect(named(none, SUPPORT_NAMES.brace)).toHaveLength(0);
    expect(named(none, SUPPORT_NAMES.beam).length).toBe(beams.length);
  });

  it('is one group and one undo step; a click on any part picks it all; a second Add supports says it has some', () => {
    const d = house();
    const r = ok(addSupportsCommand(d, { tiles: ['w', 'e'], entities: [] }, { style: 'stone' }));
    expect(r.command.kind).toBe('batch');
    const after = applyCommand(d, r.command);
    const blocks = added(after, d);
    expect(after.groups).toHaveLength(1);
    expect(after.groups![0]!.name).toBe('Supports');
    expect(new Set(after.groups![0]!.members)).toEqual(new Set(blocks.map((b) => b.id)));
    expect(withGroups(after, { tiles: [], entities: [blocks[0]!.id] }).entities).toHaveLength(blocks.length);
    const undone = applyCommand(after, invertCommand(r.command));
    expect(undone.entities).toEqual(d.entities);
    expect(undone.groups ?? null).toEqual(d.groups ?? null);
    const again = addSupportsCommand(after, { tiles: ['w', 'e'], entities: [] });
    expect('error' in again && again.error).toMatch(/supports already/);
  });

  it('nothing hangs on flat ground, or where a storey is built under the floor', () => {
    const d = house();
    expect('error' in addSupportsCommand(d, { tiles: ['w'], entities: [] })).toBe(true);
    // A room under the east one (on the cliff's foot, two levels down... here: a storey under it): it carries it.
    const stacked = { ...d, classicStructure: { ...d.classicStructure, tiles: [...d.classicStructure.tiles, { id: 'under', tile: 'core.room', x: 1, y: 0, z: -1, rotation: 0 as const }] } };
    const r = addSupportsCommand(stacked, { tiles: ['e'], entities: [] });
    expect('error' in r).toBe(true);
  });

  it('works on blocks: a slab out over the cliff; posts stop on a floor below', () => {
    const d = cliff();
    const slab = MapEntity.parse({ id: 'slab', kind: 'block', position: [6, 2, 0], size: [10, 0.5, 6] });
    const deck = MapEntity.parse({ id: 'deck', kind: 'block', position: [10, -4, 0], size: [4, 0.4, 8] });
    const doc = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [slab, deck] };
    const after = applyCommand(doc, ok(addSupportsCommand(doc, { tiles: [], entities: ['slab'] }, { style: 'concrete' })).command);
    const posts = named(added(after, doc), SUPPORT_NAMES.post);
    expect(posts.length).toBeGreaterThan(0);
    for (const p of posts) {
      const [x, y, z] = p.position;
      expect(y + p.size[1]).toBeCloseTo(2, 2);
      // Over the deck (x 8..12): on its top; else on the ground.
      const want = x > 8 && x < 12 && Math.abs(z) < 4 ? -3.6 : ground(doc, x, z);
      expect(Math.abs(y - want), `post at ${x},${z}`).toBeLessThan(0.02);
      expect(p.material).toBe('core.pbr_concrete');
    }
  });

  it('works on a set piece', () => {
    const def: SetPieceDefinitionInput = {
      id: 'setpiece.test_hut',
      displayName: 'Hut',
      family: 'test',
      category: 'Test',
      footprint: { cells: [[0, 0], [1, 0]], levels: [0, 0] },
      mirror: 'none',
      parts: [
        { kind: 'tile', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
        { kind: 'tile', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      ],
    };
    const shipped = builtInSetPieces();
    const lib: SetPieceLibrary = { pieces: new Map([...shipped.pieces, [def.id, SetPieceDefinition.parse(def)]]), packs: shipped.packs };
    const d = cliff();
    const doc = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, setPieces: [{ id: 'hut', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }] } as MapDocument;
    const r = ok(addSupportsCommand(doc, { tiles: [], entities: [], setPieces: ['hut'] }, {}, undefined, lib));
    const posts = named(added(applyCommand(doc, r.command), doc), SUPPORT_NAMES.post);
    expect(posts.length).toBeGreaterThanOrEqual(4);
    for (const p of posts) expect(p.position[0]).toBeGreaterThan(4);
  });
});

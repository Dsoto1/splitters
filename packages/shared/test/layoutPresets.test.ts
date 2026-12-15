// Tiles tab phase 4, step 3: layout tiles whose own shapes are a few plain boxes (a corridor's cover, a courtyard's low
// walls and crates, a crossroads' pillars) are parts presets and Convert to parts takes them: the room as a building of
// parts, each cover box a Block where it stood (the same step), a pillar a storey high by a bay corner that corner's post.
import { describe, expect, it } from 'vitest';
import {
  BlockEntity,
  MAP_FORMAT_VERSION,
  applyCommand,
  blockBox,
  buildMapGeometry,
  coreMaterials,
  buildingsOn,
  convertTileCommand,
  convertibleTile,
  coreCatalog,
  invertCommand,
  isCoveredTile,
  loadMap,
  newMapDocument,
  placePresetCommand,
  presetTiles,
  serializeMap,
  type MapDocument,
  type Rotation,
  type TilePlacement,
  type WorldBox,
} from '../src/index.ts';

/** The layout tiles step 3 takes, and what their boxes become. */
const LAYOUTS: Record<string, { blocks: number; posts: number }> = {
  'core.corridor': { blocks: 1, posts: 0 },
  'core.dead_end': { blocks: 1, posts: 0 },
  'core.corridor_long': { blocks: 1, posts: 0 },
  'core.yard_crates': { blocks: 2, posts: 0 },
  'core.yard_wall': { blocks: 2, posts: 0 },
  'core.yard_ruins': { blocks: 4, posts: 0 },
  'core.junction_x': { blocks: 0, posts: 4 },
};
const ROTS: Rotation[] = [0, 1, 2, 3];

const blank = (): MapDocument => {
  const d = newMapDocument('Layout presets');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const solids = (boxes: readonly WorldBox[]) => boxes.filter((b) => b.kind !== 'trim' && b.kind !== 'barrier');
const inside = (boxes: readonly WorldBox[], p: readonly number[]) => boxes.some((b) => p[0]! > b.min[0] + 1e-4 && p[0]! < b.max[0] - 1e-4 && p[1]! > b.min[1] + 1e-4 && p[1]! < b.max[1] - 1e-4 && p[2]! > b.min[2] + 1e-4 && p[2]! < b.max[2] - 1e-4);
/** The sample points (every 0.25 m) where one set of boxes is solid and the other is not. */
const differ = (a: readonly WorldBox[], b: readonly WorldBox[], lo: number[], hi: number[], step = 0.25) => {
  const diff: number[][] = [];
  for (let x = lo[0]! + step / 2; x < hi[0]!; x += step) for (let y = lo[1]! + step / 2; y < hi[1]!; y += step) for (let z = lo[2]! + step / 2; z < hi[2]!; z += step) if (inside(a, [x, y, z]) !== inside(b, [x, y, z])) diff.push([x, y, z]);
  return diff;
};
const converted = (tile: string, rotation: Rotation, z = 0) => {
  const t: TilePlacement = { id: 'tile1', tile, x: 2, y: -1, z, rotation };
  const d0 = blank();
  const doc: MapDocument = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [t] } };
  const r = convertTileCommand(doc, t.id);
  if ('error' in r) throw new Error(`${tile} r${rotation}: ${r.error}`);
  return { t, doc, r, after: applyCommand(doc, r.command) };
};

describe('layout tiles with boxes of their own as parts presets', () => {
  it('all seven are presets, out of the Tiles tab; a building of boxes, a ground slab and a tile with floors of its own stay tiles', () => {
    const ids = presetTiles().map((d) => d.id);
    for (const tile of Object.keys(LAYOUTS)) {
      expect(isCoveredTile(coreCatalog.get(tile)), tile).toBe(true);
      expect(ids.includes(tile), tile).toBe(true);
      expect(convertibleTile({ id: 'p', tile, x: 0, y: 0, z: 0, rotation: 0 }), tile).toBeNull();
    }
    for (const tile of ['snow.frozen_lake', 'core.terrace', 'core.room_ledge', 'core.room_split', 'core.bridge', 'core.catwalk', 'military.wall', 'core.room_tall'])
      expect(convertibleTile({ id: 'p', tile, x: 0, y: 0, z: 0, rotation: 0 }), tile).not.toBeNull();
  });

  for (const [tile, want] of Object.entries(LAYOUTS))
    for (const rotation of ROTS) {
      it(`${tile} turned ${rotation}: a building, its cover as Blocks, its pillars as posts; one undo step`, () => {
        const { doc, r, after } = converted(tile, rotation, 1);
        expect(after.classicStructure.tiles).toHaveLength(0);
        const blocks = after.entities.filter((e) => e.kind === 'block');
        expect(blocks).toHaveLength(want.blocks);
        // (v74) Cover keeps the tile's cover paint: no material, `paint: 'solids'`, built as solid boxes as the tile's are.
        for (const e of blocks) expect(e.kind === 'block' && e.material === null && e.paint, e.id).toBe('solids');
        const ids = new Set(blocks.map((e) => e.id));
        expect(buildMapGeometry(played(after)).filter((x) => x.sourceId && ids.has(x.sourceId)).map((x) => x.kind)).toEqual(blocks.map(() => 'solid'));
        const b = buildingsOn(after).find((x) => x.placement.id === r.placement)!;
        const posts = Object.values(b.def.building.storeys[0]!.posts ?? {});
        expect(posts).toHaveLength(want.posts);
        expect(loadMap(serializeMap(after)).ok).toBe(true);
        expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
      });
      if (!want.posts)
        it(`${tile} turned ${rotation}: collides exactly as the tile did`, () => {
          const { t, doc, after } = converted(tile, rotation);
          const def = coreCatalog.get(tile)!;
          const far = 8 * Math.max(...def.cells.map((c) => Math.max(Math.abs(c[0]), Math.abs(c[1])) + 1));
          const [cx, cz] = [t.x * 8, t.y * 8];
          expect(differ(solids(buildMapGeometry(played(doc))), solids(buildMapGeometry(played(after))), [cx - far - 0.5, -1, cz - far - 0.5], [cx + far + 0.5, 4.5, cz + far + 0.5])).toEqual([]);
        });
    }

  it('the Crossroads\' pillars stand on its four corners, as posts', () => {
    const { after, r } = converted('core.junction_x', 0);
    const b = buildingsOn(after).find((x) => x.placement.id === r.placement)!;
    expect(Object.keys(b.def.building.storeys[0]!.posts!).sort()).toEqual(['0,0', '0,2', '2,0', '2,2']);
    expect(new Set(Object.values(b.def.building.storeys[0]!.posts!))).toEqual(new Set(['pillar']));
  });

  it('a block takes the floor\'s paint unless it says cover, and a material wins over both (v74)', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(74);
    const base = { id: 'blk_paint', kind: 'block' as const, position: [0, 0, 0] as [number, number, number], size: [2, 1, 2] as [number, number, number] };
    const plain = BlockEntity.parse(base);
    expect(plain.paint).toBeUndefined();
    expect(blockBox(plain).kind).toBe('floor');
    expect(blockBox(BlockEntity.parse({ ...base, paint: 'solids' })).kind).toBe('solid');
    const brick = blockBox(BlockEntity.parse({ ...base, paint: 'solids', material: coreMaterials.all()[0]!.id }));
    expect(brick.kind).toBe('floor');
    expect(brick.surface?.material).toBe(coreMaterials.all()[0]!.id);
  });

  it('a preset places the building and its Blocks in one step, and leaves no tile', () => {
    const doc = blank();
    const r = placePresetCommand(doc, 'core.yard_wall', 3, 3, 0, 1);
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(doc, r.command);
    expect(after.classicStructure.tiles).toHaveLength(0);
    expect(after.entities.filter((e) => e.kind === 'block')).toHaveLength(2);
    expect(buildingsOn(after)).toHaveLength(1);
    // Turned a quarter: the low walls run north-south through the cell's middle (x 24).
    for (const e of after.entities) if (e.kind === 'block') expect([e.position[0], e.size[0], e.size[1]]).toEqual([24, 0.5, 1.1]);
  });
});

// MapMaker 1.5 part B2b (docs/STRUCTURE_DESIGNER.md section 18; QUEUE plan item 1.5, "Part B also" 5-7; map format
// v63): posts where walls meet (corners, T and X joins, free ends) in the building's look, turned off per building or
// changed per corner; capped wall tops (a half wall's cap, a railing's rail, a parapet's coping) joined at corners; the
// Post part anywhere. Every look stays inside the piece's footprint and draws no two faces on one plane.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  buildingsOn,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deriveBuilding,
  eraseCommand,
  invertCommand,
  loadMap,
  migrateMapDocument,
  newMapDocument,
  openingCommand,
  postAt,
  postCommand,
  roomCommand,
  serializeMap,
  setPostsCommand,
  shiftBuilding,
  tileStairLinks,
  wellAt,
  visibleFaces,
  wallCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type PostLook,
  type SetPiecePart,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Posts');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
type Block = Extract<SetPiecePart, { kind: 'block' }>;
const role = (p: SetPiecePart) => (p.kind === 'block' && p.material && typeof p.material === 'object' ? p.material.role : undefined);
const blocksOf = (b: BuildingData) => deriveBuilding(b).parts.filter((p): p is Block => p.kind === 'block');
/** Every definition valid, the map loads, and no two drawn faces share a plane (geometry and decor). */
const valid = (doc: MapDocument) => {
  for (const d of doc.setPieceDefs ?? []) expect(checkSetPieceDefinition(d)).toEqual([]);
  const map = played(doc);
  const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
  expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
};
const autoPosts = (b: BuildingData, z = 0) => deriveBuilding(b).posts.filter((p) => p.z === z && p.look);

/** A house: a 3 × 2 room with a wall across it (a T at each end) and a door; on the level above nothing. */
const house = (style?: string, posts?: BuildingData['posts']): MapDocument => {
  let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 1 }, 0));
  doc = run(doc, wallCommand(doc, [{ bay: [0, 0], side: 'E' }, { bay: [0, 1], side: 'E' }], 0));
  doc = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door'));
  if (style || posts) {
    const b = buildingsOn(doc)[0]!;
    const building = { ...b.def.building, ...(style ? { style } : {}), ...(posts ? { posts } : {}) };
    doc = run(doc, setPostsCommand(doc, b.placement.id, posts));
    if (style) {
      const def = { ...doc.setPieceDefs![0]!, building };
      doc = { ...doc, setPieceDefs: [def] };
    }
  }
  return doc;
};

describe('posts where walls meet (v63)', () => {
  it('come by themselves at outside corners, T and X joins and free ends; not at an inside corner or along a straight wall', () => {
    // A 3 × 2 room with a wall across: 4 outside corners and 2 T joins; the middle of each long side is a straight wall.
    const b = buildingsOn(house())[0]!.def.building;
    const posts = autoPosts(b);
    expect(posts.map((p) => p.key).sort()).toEqual(['0,0', '0,2', '1,0', '1,2', '3,0', '3,2'].sort());
    expect(posts.every((p) => p.look === 'square' && p.auto && p.joint)).toBe(true);
    // A straight run's middle corner is a joint with no post of its own.
    expect(deriveBuilding(b).posts.find((p) => p.key === '2,0')).toMatchObject({ joint: true, auto: false, look: null });
    // An L-shaped room's inside corner (three of its four bays inside) has none; its outside corners do.
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    doc = run(doc, eraseCommand(doc, { kind: 'bay', bay: [1, 1] }, 0));
    const l = autoPosts(buildingsOn(doc)[0]!.def.building).map((p) => p.key);
    expect(l).not.toContain('1,1');
    expect(l).toEqual(expect.arrayContaining(['0,0', '2,0', '0,2', '2,1', '1,2']));
    // Two walls crossing on open ground: an X in the middle, four free ends.
    let x = run(blank(), wallCommand(blank(), [{ bay: [2, 2], side: 'S' }, { bay: [3, 2], side: 'S' }], 0));
    x = run(x, wallCommand(x, [{ bay: [3, 1], side: 'W' }, { bay: [3, 2], side: 'W' }], 0));
    const all = buildingsOn(x);
    expect(all).toHaveLength(1);
    const xs = autoPosts(all[0]!.def.building);
    expect(xs).toHaveLength(5);
    valid(x);
  });

  it('stand flush with the outline outside and out from the walls inside; the walls stop at them; every look validates and draws no shared plane', () => {
    for (const look of ['square', 'timber', 'pillar', 'round', 'quoin'] as PostLook[]) {
      const doc = house(undefined, look);
      const b = buildingsOn(doc)[0]!.def.building;
      expect(b.posts).toBe(look);
      valid(doc);
      // The south-west corner's post (bay 0 spans −4 … 0 m): flush with the outline at −4, never past it.
      const corner = blocksOf(b).filter((p) => role(p) !== 'floor' && role(p) !== 'roof' && p.position[0] - p.size[0] / 2 < -3.99 && p.position[2] - p.size[2] / 2 < -3.99 && p.position[1] < 1);
      expect(corner.length, look).toBeGreaterThan(0);
      for (const p of corner) {
        expect(p.position[0] - p.size[0] / 2, look).toBeGreaterThanOrEqual(-4 - 1e-6);
        expect(p.position[2] - p.size[2] / 2, look).toBeGreaterThanOrEqual(-4 - 1e-6);
      }
    }
    // A square post stands 0.1 m out from the walls inside: the south wall starts at it (0.6 m), not at the corner.
    const sq = blocksOf(buildingsOn(house())[0]!.def.building);
    const south = sq.find((p) => role(p) === 'stone' && p.size[1] > 3 && p.size[2] === 0.5 && Math.abs(p.position[2] + 3.75) < 1e-6)!;
    expect(south.position[0] - south.size[0] / 2).toBeCloseTo(-3.4, 3);
  });

  it('take the building’s style (v69: the style names its post look; Collegiate quoins, Medieval timber), can be turned off for the building, and changed per corner', () => {
    const stone = buildingsOn(house('collegiate'))[0]!.def.building;
    expect(deriveBuilding(stone).posts.filter((p) => p.look).every((p) => p.look === 'quoin')).toBe(true);
    const timber = buildingsOn(house('medieval'))[0]!.def.building;
    expect(deriveBuilding(timber).posts.filter((p) => p.look).every((p) => p.look === 'timber')).toBe(true);
    // Posts: none: no posts, the walls run to the corners as before (the south wall from 0 to 12).
    const none = buildingsOn(house(undefined, 'none'))[0]!.def.building;
    expect(autoPosts(none)).toEqual([]);
    expect(blocksOf(none).filter((p) => role(p) === 'trim' && p.position[1] < 4)).toEqual([]);
    // Per corner: the south-west one round (on the outline a column has no room: it is drawn square), one taken out.
    let doc = house();
    doc = run(doc, postCommand(doc, 0, 0, 0, 'pillar'));
    doc = run(doc, eraseCommand(doc, { kind: 'post', corner: [3, 0] }, 0));
    const b = buildingsOn(doc)[0]!.def.building;
    expect(b.storeys[0]!.posts).toEqual({ '0,0': 'pillar', '3,0': 'none' });
    expect(postAt(doc, 0, 0, 0)).toMatchObject({ look: 'pillar', auto: true });
    expect(postAt(doc, 3, 0, 0)).toMatchObject({ look: null, auto: true });
    valid(doc);
    // A round column where it has room all round: a post inside a room, on a corner of its floor.
    let big = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    big = run(big, postCommand(big, 1, 1, 0, 'round'));
    const rb = buildingsOn(big)[0]!.def.building;
    expect(blocksOf(rb).filter((p) => p.yaw)).toHaveLength(3);
    valid(big);
  });

  it('keep within what a piece may hold: many joints in a look of many pieces fall back to square posts', () => {
    // Ten by six one-bay rooms (77 joints): quoins would be far over the budget; square posts it is.
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 9, y1: 5 }, 0));
    const edges = [];
    for (let x = 0; x < 9; x++) for (let y = 0; y < 6; y++) edges.push({ bay: [x, y] as [number, number], side: 'E' as const });
    for (let x = 0; x < 10; x++) for (let y = 0; y < 5; y++) edges.push({ bay: [x, y] as [number, number], side: 'N' as const });
    doc = run(doc, wallCommand(doc, edges, 0));
    doc = run(doc, setPostsCommand(doc, buildingsOn(doc)[0]!.placement.id, 'quoin'));
    const d = deriveBuilding(buildingsOn(doc)[0]!.def.building);
    expect(d.parts.length).toBeLessThanOrEqual(1024);
    const trims = d.parts.filter((p) => role(p) === 'trim' && p.kind === 'block' && p.position[1] < 4);
    expect(trims.length).toBe(77);
    valid(doc);
  });
});

describe('capped wall tops (v63)', () => {
  it('a half wall’s cap and a railing’s rail run the side’s length: no full-height sliver at a corner, no roof over a yard', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 'floor'));
    for (const [bay, side] of [[[0, 0], 'S'], [[1, 0], 'S'], [[1, 0], 'E'], [[1, 1], 'E'], [[1, 1], 'N'], [[0, 1], 'N'], [[0, 1], 'W'], [[0, 0], 'W']] as const) {
      doc = run(doc, openingCommand(doc, { bay: [bay[0], bay[1]], side }, 0, 'half'));
    }
    const b = buildingsOn(doc)[0]!.def.building;
    const parts = blocksOf(b);
    // No roof over a yard of half walls.
    expect(parts.filter((p) => role(p) === 'roof')).toEqual([]);
    // Each half-wall block is laid out along its own length (no plain full-height piece beside it).
    for (const p of parts.filter((q) => q.doorways?.length)) expect(p.doorways![0]!.half).toBeCloseTo(Math.max(p.size[0], p.size[2]) / 2, 3);
    // Its posts stand over the caps at its corners (along a straight side, none).
    expect(autoPosts(b).map((p) => p.key).sort()).toEqual(['0,0', '0,2', '2,0', '2,2']);
    const post = parts.find((p) => role(p) === 'trim' && p.position[1] < 4)!;
    expect(post.size[1]).toBeCloseTo(1.18 + 0.14, 3);
    valid(doc);
    // With no posts, the caps meet at the corners: one runs through, the other stops at its cap (`ends`).
    const bare = run(doc, setPostsCommand(doc, buildingsOn(doc)[0]!.placement.id, 'none'));
    const caps = blocksOf(buildingsOn(bare)[0]!.def.building).filter((p) => p.doorways?.[0]?.ends);
    expect(caps.length).toBeGreaterThan(0);
    valid(bare);
  });

  it('a flat roof’s parapet wears a coping, out from its inner face, flush with the outline outside', () => {
    const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    const parts = blocksOf(buildingsOn(doc)[0]!.def.building);
    const copings = parts.filter((p) => role(p) === 'trim' && Math.abs(p.position[1] - 5) < 1e-6);
    expect(copings).toHaveLength(4);
    for (const c of copings) expect(c.size[1]).toBeCloseTo(0.1, 6);
    valid(doc);
  });
});

describe('the Post part (v63)', () => {
  it('on open ground starts a small structure of one bay, no floor; Erase takes it (and the structure) out; one undo step each', () => {
    const doc0 = blank();
    const r = ok(postCommand(doc0, 3, 3, 0, 'pillar', undefined, { bay: [2, 2] }));
    const doc = applyCommand(doc0, r.command);
    const [b] = buildingsOn(doc);
    expect(buildingsOn(doc)).toHaveLength(1);
    const st = b!.def.building.storeys[0]!;
    expect(st.bays).toEqual(['0,0']);
    expect(st.noFloor).toEqual(['0,0']);
    expect(st.posts).toEqual({ '1,1': 'pillar' });
    expect(postAt(doc, 3, 3, 0)).toMatchObject({ look: 'pillar', joint: false });
    // Its pieces in the north-east corner of its bay (map x 4..8 → piece 0..4: the corner at 4, 4).
    const trims = blocksOf(b!.def.building).filter((p) => role(p) === 'trim' || role(p) === 'stone');
    expect(trims).toHaveLength(3);
    valid(doc);
    expect(applyCommand(doc, invertCommand(r.command))).toEqual(doc0);
    const gone = run(doc, eraseCommand(doc, { kind: 'post', corner: [3, 3] }, 0));
    expect(buildingsOn(gone)).toHaveLength(0);
    expect(eraseCommand(gone, { kind: 'post', corner: [3, 3] }, 0)).toEqual({ error: 'No post here' });
  });

  it('beside a building joins it; a Room drawn over its bay keeps it; it turns with a turned building and moves with the designer’s shift', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    doc = run(doc, postCommand(doc, 3, 1, 0, 'square', undefined, { bay: [2, 0] }));
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(postAt(doc, 3, 1, 0)).toMatchObject({ look: 'square', joint: false });
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 0, x1: 3, y1: 0 }, 0));
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(postAt(doc, 3, 1, 0)).toMatchObject({ look: 'square' });
    valid(doc);
    // Turned a quarter: the same map corner is still that post.
    const b = buildingsOn(doc)[0]!;
    const turned = { ...b.placement, rotation: 1 as const };
    const t = applyCommand(doc, { kind: 'updateSetPieces', before: [b.placement], after: [turned] });
    const keys = Object.keys(buildingsOn(t)[0]!.def.building.storeys[0]!.posts ?? {});
    expect(keys).toHaveLength(1);
    const shifted = shiftBuilding(b.def.building, 2, 3);
    const [k0] = Object.keys(b.def.building.storeys[0]!.posts!);
    const [x0, y0] = k0!.split(',').map(Number);
    expect(Object.keys(shifted.storeys[0]!.posts!)).toEqual([`${x0! + 2},${y0! + 3}`]);
  });
});

describe('format v63 and the open points of 1d', () => {
  it('a v62 map migrates as it is: no posts stored, its buildings re-derived when next edited', () => {
    const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const old = { ...JSON.parse(serializeMap(doc)), formatVersion: 62 };
    const { doc: out, fromVersion } = migrateMapDocument(old);
    const m = out as unknown as MapDocument;
    expect(fromVersion).toBe(62);
    expect(m.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(63);
    expect(m.setPieceDefs![0]!.building!.storeys[0]!.posts).toBeUndefined();
  });

  it('(e) a Wall on a roof with no storey there joins the building as its storey above, standing on the roof; it validates', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    doc = run(doc, wallCommand(doc, [{ bay: [0, 1], side: 'E' }], 1));
    const all = buildingsOn(doc);
    expect(all).toHaveLength(1);
    const up = all[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(up.noFloor?.length).toBe(up.bays.length);
    valid(doc);
  });

  it('(c) an old tile’s stair shows where it arrives: its levels, stairwell bays, the way it climbs and its top step', () => {
    // Open stairs (one level up, climbing east: 16 steps of 0.25 by 0.5 m from x −4), as a tile.
    const map = makeMap([{ id: 'st', tile: 'core.stairs_open', x: 0, y: 0, z: 0, rotation: 0 }], [[-8, 0, 0]]);
    const links = tileStairLinks(buildMapGeometry(map), map.classicStructure.levelHeight);
    expect(links).toHaveLength(1);
    const [l] = links;
    expect(l).toMatchObject({ placement: 'st', from: 0, to: 1, dir: 'E', kind: 'straight' });
    expect(l!.top.max[1]).toBeCloseTo(4, 3);
    // Its bays (x −4 … 4 m is map bays 0 and 1): a stairwell on level 1, not on level 0.
    expect(wellAt(links, 1, l!.bays[0]![1], 1)).toBe(l);
    expect(wellAt(links, 1, l!.bays[0]![1], 0)).toBeNull();
  });
});


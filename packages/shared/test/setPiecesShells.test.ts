// What a set piece's shell owes the player, whichever way it is looked at (St. Jasper's requests to lane A,
// docs/map-briefs/st_johns/MAPMAKER_REQUESTS.md on the campus branch): a roof over every stair, no corner column over
// air, no patch of another brick on a brick hall, no plaster out of doors, a floor from wall to wall.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  PLAYER,
  PhysicsWorld,
  boxQuat,
  buildFacades,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  coreCatalog,
  faceSlot,
  getProp,
  initPhysics,
  loadMap,
  mapTerrainMesh,
  newTerrain,
  quatRotate,
  resolveSurface,
  serializeMap,
  visibleFaces,
  type MapDocument,
  type Rotation,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());

const library = builtInSetPieces();
type P3 = [number, number, number];
type Options = Record<string, string>;

function mapOf(placements: SetPiecePlacement[]): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const r = loadMap(serializeMap({ ...map, setPieces: placements, terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}
const withPiece = (piece: string, options?: Options, rotation: Rotation = 0): MapDocument => mapOf([{ id: 'piece', piece, x: 0, y: 0, z: 0, rotation, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) }]);
/** The piece as it comes, then with each other choice of each of its options. */
const variants = (def: SetPieceDefinition): (Options | undefined)[] => [undefined, ...(def.options ?? []).flatMap((o) => o.choices.slice(1).map((c) => ({ [o.name]: c.value })))];
const pieces = [...library.pieces.values()].filter((d) => d.family === 'campus' || d.family === 'academy');
const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => from + i * step);

/** Something a look along a line met: a drawn box's face or a facade model's piece, in what material, how far off, facing which way. */
interface Seen {
  dist: number;
  material: string;
  tint: string | null;
  id: string;
  faces: P3;
}
/**
 * What the eye meets first along a line, of what the level itself draws: the faces the client draws of its boxes
 * (map/faces.ts visibleFaces, which settles whose face shows where two share a plane), each in its own material, a tile's
 * by its surface, and the kit facade's panels and corner columns (models: `facade`). Props and glass are looked through.
 */
function eyeOf(map: MapDocument): (from: P3, dir: P3) => Seen | null {
  const tiles = new Map(map.classicStructure.tiles.map((t) => [t.id, t]));
  const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
  const faces = visibleFaces(boxes)
    .filter((f) => boxes[f.box]!.kind !== 'prop' && boxes[f.box]!.kind !== 'barrier')
    .map((f) => {
      const n = f.normal;
      const [i, j] = Math.abs(n[0]) > 0.5 && Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? [1, 2] : Math.abs(n[1]) >= Math.abs(n[2]) ? [0, 2] : [0, 1];
      const poly = f.corners.map((c) => [c[i!]!, c[j!]!] as const);
      const us = poly.map((p) => p[0]);
      const vs = poly.map((p) => p[1]);
      return { box: boxes[f.box]!, n, d: n[0] * f.corners[0]![0] + n[1] * f.corners[0]![1] + n[2] * f.corners[0]![2], i: i!, j: j!, poly, u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
    });
  // The city kit's facade (map/geometry.ts buildFacades): 8/3 m bays 4 m tall, bands and cornices 4/3 m, 0.32 m deep
  // behind their face; corner columns 0.9 m square.
  const models = buildFacades(map).map((f) => {
    const column = /Column/.test(f.piece);
    const tall = (/Cornice|Plain_1$/.test(f.piece) ? 4 / 3 : 4) * f.sy;
    const h: P3 = [column ? 0.45 : (4 / 3) * f.sx, tall / 2, column ? 0.45 : 0.16];
    const [ox, , oz] = column ? [0, 0, 0] : quatRotate(boxQuat(f.yaw), 0, 0, -0.16);
    const q = boxQuat(f.yaw);
    return { q, back: { x: -q.x, y: -q.y, z: -q.z, w: q.w }, c: [f.at[0] + ox!, f.at[1] + tall / 2, f.at[2] + oz!] as P3, h, piece: f.piece };
  });
  // Many looks from one spot: the faces that turn their back to it are left out from the second look on.
  let spot: P3 = [NaN, NaN, NaN];
  let turned: typeof faces | null = null;
  return (from, dir) => {
    if (from[0] !== spot[0] || from[1] !== spot[1] || from[2] !== spot[2]) [spot, turned] = [[...from], null];
    else turned ??= faces.filter((f) => f.n[0] * from[0] + f.n[1] * from[1] + f.n[2] * from[2] > f.d);
    let dist = Infinity;
    let face: (typeof faces)[number] | null = null;
    for (const f of turned ?? faces) {
      // Seen from its front only.
      const toward = f.n[0] * dir[0] + f.n[1] * dir[1] + f.n[2] * dir[2];
      if (toward > -1e-6) continue;
      const t = (f.d - f.n[0] * from[0] - f.n[1] * from[1] - f.n[2] * from[2]) / toward;
      if (t < 1e-4 || t >= dist) continue;
      const u = from[f.i]! + dir[f.i]! * t;
      const v = from[f.j]! + dir[f.j]! * t;
      if (u < f.u0 || u > f.u1 || v < f.v0 || v > f.v1) continue;
      let left = 0;
      let right = 0;
      f.poly.forEach((p, k) => {
        const q = f.poly[(k + 1) % f.poly.length]!;
        const side = (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]);
        if (side > 1e-9) left++;
        else if (side < -1e-9) right++;
      });
      if (left && right) continue;
      dist = t;
      face = f;
    }
    let model: { piece: string; faces: P3 } | null = null;
    for (const m of models) {
      const o = quatRotate(m.back, from[0] - m.c[0], from[1] - m.c[1], from[2] - m.c[2]);
      const d = quatRotate(m.back, ...dir);
      let t0 = -Infinity;
      let t1 = Infinity;
      let k = 0;
      for (const i of [0, 1, 2]) {
        if (Math.abs(d[i]!) < 1e-9) {
          if (Math.abs(o[i]!) > m.h[i]!) t1 = -Infinity;
          continue;
        }
        const a = (-Math.sign(d[i]!) * m.h[i]! - o[i]!) / d[i]!;
        if (a > t0) [t0, k] = [a, i];
        t1 = Math.min(t1, (Math.sign(d[i]!) * m.h[i]! - o[i]!) / d[i]!);
      }
      if (t0 < 1e-4 || t0 >= t1 || t0 >= dist) continue;
      dist = t0;
      model = { piece: m.piece, faces: quatRotate(m.q, ...([0, 1, 2].map((i) => (i === k ? -Math.sign(d[k]!) : 0)) as P3)) };
    }
    if (model) return { dist, material: 'facade', tint: null, id: model.piece, faces: model.faces };
    if (!face) return null;
    const b = face.box;
    if (b.surface) return { dist, material: b.surface.material, tint: b.surface.tint ?? null, id: b.sourceId, faces: face.n };
    const look = resolveSurface(map, tiles.get(b.sourceId), faceSlot(b, face.n));
    return { dist, material: look.material.id, tint: look.tint, id: b.sourceId, faces: face.n };
  };
}
/** Offending looks, gathered by what was met: one line each, with how many and where the first was. */
function told(bad: { seen: Seen; at: P3 }[]): string[] {
  const by = new Map<string, { n: number; at: P3 }>();
  for (const { seen, at } of bad) {
    const key = `${seen.id} (${seen.material})`;
    const g = by.get(key) ?? { n: 0, at };
    g.n++;
    by.set(key, g);
  }
  return [...by].map(([k, g]) => `${k}: ${g.n} looks, the first at ${g.at.map((n) => n.toFixed(2)).join(', ')}`);
}

describe('every stair of the academy and campus pieces has a roof over it', () => {
  /**
   * Choices that leave a stair open on purpose: a bay that stands under a hall's own bay, and the roof stair's low head
   * (St. Jasper's step 108; owner, 2026-12-28: the exit low, behind the parapet), whose last flight comes up into a well.
   */
  const OPEN_ON_PURPOSE = new Set(['setpiece.stair_down_bay {"top":"open"}', 'setpiece.stair_end_bay_roof {"head":"open"}']);
  const STAIR = /stair/;
  const levelsOf = (tile: string) => 1 + Math.max(...coreCatalog.get(tile)!.cells.map(([, , z]) => z));
  for (const def of pieces.filter((d) => d.parts.some((p) => p.kind === 'tile' && STAIR.test(p.tile) && levelsOf(p.tile) > 1))) {
    it(def.id, () => {
      let looks = 0;
      for (const options of variants(def)) {
        const name = `${def.id} ${JSON.stringify(options ?? {})}`;
        const map = withPiece(def.id, options);
        const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
        let open = 0;
        for (const t of map.classicStructure.tiles) {
          if (!STAIR.test(t.tile) || levelsOf(t.tile) < 2) continue;
          const alone = new PhysicsWorld(buildMapGeometry({ ...map, entities: [], classicStructure: { ...map.classicStructure, tiles: [t] } }), null);
          // Straight down onto the cell from high above: something stops the look before it reaches the stair's own
          // walls and floors, whose tops stand at the storey's top or lower.
          const top = (t.z + levelsOf(t.tile)) * 4;
          // (The Side Stair's third storey is empty but for a rail: a low room may stand on its last flight's head, its
          // ceiling 1.6 m and more over the steps.)
          const under = t.tile === 'core.stairs_side' ? t.z * 4 + 9.6 : top - 1;
          for (const dx of range(-2.8, 2.8, 1.4)) {
            for (const dz of range(-2.8, 2.8, 1.4)) {
              looks++;
              const x = t.x * 8 + dx, z = t.y * 8 + dz;
              // (An eight-sided stair tower leaves its cell's corners free: nothing of the tile lies under a look there, so
              // it falls beside the tower, not on a stair.)
              if (physics.shotLine({ x, y: top + 24, z }, { x, y: under, z }) && !alone.shotLine({ x, y: top + 24, z }, { x, y: t.z * 4 + 0.05, z })) open++;
            }
          }
          alone.free();
        }
        physics.free();
        if (OPEN_ON_PURPOSE.has(name)) expect(open, `${name}: open on purpose`).toBeGreaterThan(0);
        else expect(open, `${name}: points over its stairs open to the sky`).toBe(0);
      }
      expect(looks).toBeGreaterThan(0);
    });
  }

  it('and a round stair ends well inside that roof: level with its top, the wall would show through as a thin light ring', () => {
    // The game draws a slanted face a little further back than it stands (map/propFaces.ts, LEVEL_DEPTH_BIAS), so the
    // last centimetres of an upright wall under it can win the pixel: 8 cm are enough from 30 m off.
    let walls = 0;
    const rings: string[] = [];
    for (const def of pieces.filter((d) => d.parts.some((p) => p.kind === 'tile' && STAIR.test(p.tile)))) {
      for (const options of variants(def)) {
        const map = withPiece(def.id, options);
        const stairs = new Set(map.classicStructure.tiles.filter((t) => STAIR.test(t.tile)).map((t) => t.id));
        const boxes = buildMapGeometry(map);
        for (const w of boxes) {
          if (w.kind !== 'wall' || !stairs.has(w.sourceId) || Math.abs(Math.sin(2 * (w.yaw ?? 0))) < 0.01) continue;
          walls++;
          const [x, z] = [(w.min[0] + w.max[0]) / 2, (w.min[2] + w.max[2]) / 2];
          for (const r of boxes) {
            if (r.yaw || stairs.has(r.sourceId) || r.min[0] > x || r.max[0] < x || r.min[2] > z || r.max[2] < z) continue;
            const over = r.max[1] - w.max[1];
            if (r.min[1] < w.max[1] && over > -0.001 && over < 0.08) rings.push(`${def.id} ${JSON.stringify(options ?? {})}: ${(over * 100).toFixed(1)} cm of ${r.sourceId} over the wall at ${x.toFixed(2)}, ${z.toFixed(2)}`);
          }
        }
      }
    }
    expect(walls).toBeGreaterThan(0);
    expect(rings.slice(0, 5), `${rings.length} parts of a round stair's wall end level with the roof over them`).toEqual([]);
  });
});

describe('no corner column of a facade hangs in the air', () => {
  // The kit facade sets a column on each corner a room's two outside walls make, a storey at a time: under one that
  // starts above the ground there is the storey below's column, or something built (a pier).
  for (const def of pieces.filter((d) => d.parts.some((p) => p.kind === 'tile' && p.options?.facade === 'brick'))) {
    it(def.id, () => {
      for (const options of variants(def)) {
        const map = withPiece(def.id, options);
        const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)].filter((b) => !b.yaw && !b.pitch && !b.roll);
        const columns = buildFacades(map).filter((f) => /Column/.test(f.piece));
        for (const { at } of columns) {
          if (at[1] < 0.05 || columns.some((c) => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < 0.05 && Math.abs(c.at[1] - at[1] + 4) < 0.05)) continue;
          for (const [i, k] of [[0, 0], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]] as const) {
            // All the way down to the ground, within the column's own outline.
            for (const y of range(0.1, at[1] - 0.1, 0.6)) {
              const x = at[0] + i;
              const z = at[2] + k;
              const stands = boxes.some((b) => b.min[0] <= x && b.max[0] >= x && b.min[1] <= y && b.max[1] >= y && b.min[2] <= z && b.max[2] >= z);
              expect(stands, `${def.id} ${JSON.stringify(options ?? {})}: the column at ${at.map((n) => n.toFixed(2)).join(', ')} over air at ${x.toFixed(2)}, ${y.toFixed(1)}, ${z.toFixed(2)}`).toBe(true);
            }
          }
        }
      }
    });
  }
});

describe("the gym wing's and gym front's outside walls are the hall's brick", () => {
  // `core.pbr_brick_old` is a bright orange brick kept for indoors (the gym, the locker rooms, the round stair): on the
  // outside, from the slab's edge under the floor to the eaves, looked at square on and slantwise along every side that
  // stands in the open, none of it faces out. (The sides of a doorway or a window, seen slantwise into it, are the
  // room's: not counted.)
  const OPEN_SIDES: Record<string, { side: 'N' | 'E' | 'S' | 'W'; from: number; to: number }[]> = {
    // The wing between the gym (west) and the pool (east): its ends, and its stair's bay, which stands north of both.
    'setpiece.pool_locker_wing': [{ side: 'N', from: -4.5, to: 4.5 }, { side: 'S', from: -4, to: 4 }, { side: 'W', from: 20.01, to: 28.5 }, { side: 'E', from: 20.01, to: 28.5 }],
    // The front before the gym's west end: everything but its east side, where the court begins.
    'setpiece.gym_front': [{ side: 'N', from: -4.5, to: 4 }, { side: 'S', from: -4.5, to: 4 }, { side: 'W', from: -4.5, to: 20.5 }],
  };
  for (const [id, sides] of Object.entries(OPEN_SIDES)) {
    it(id, () => {
      const def = library.pieces.get(id)!;
      const zs = def.footprint.cells.map((c) => c[1] * 8);
      const edge = { N: Math.max(...zs) + 4, S: Math.min(...zs) - 4, E: 4, W: -4 };
      for (const options of variants(def)) {
        const eye = eyeOf(withPiece(id, options));
        const bad: { seen: Seen; at: P3 }[] = [];
        for (const { side, from, to } of sides) {
          // Its stair bay shared with the pool: that side is the pool's own inside wall, with the door to its deck (the next test), as the locker rooms' is.
          if (id === 'setpiece.pool_locker_wing' && side === 'E' && options?.bay === 'shared') continue;
          const n: P3 = side === 'N' ? [0, 0, 1] : side === 'S' ? [0, 0, -1] : side === 'E' ? [1, 0, 0] : [-1, 0, 0];
          for (const u of range(from, to, 0.13)) {
            for (const y of range(-0.4, 9.2, 0.35)) {
              for (const slant of [0, -1, 1]) {
                const at: P3 = n[0] ? [edge[side], y, u] : [u, y, edge[side]];
                const len = Math.hypot(1, slant);
                const dir: P3 = n[0] ? [-n[0] / len, 0, slant / len] : [slant / len, 0, -n[2] / len];
                const seen = eye([at[0] - dir[0] * 6, y, at[2] - dir[2] * 6], dir);
                if (seen?.material !== 'core.pbr_brick_old') continue;
                const hit: P3 = [at[0] + dir[0] * (seen.dist - 6), y, at[2] + dir[2] * (seen.dist - 6)];
                const out = n[0] ? (hit[0] - edge[side]) * n[0] : (hit[2] - edge[side]) * n[2];
                const along = n[0] ? hit[2] : hit[0];
                if (out > -0.1 && along >= from && along <= to && seen.faces[0] * n[0] + seen.faces[2] * n[2] > 0.9) bad.push({ seen, at: hit });
              }
            }
          }
        }
        expect(told(bad), `${id} ${JSON.stringify(options ?? {})}`).toEqual([]);
      }
    });
  }

  it("the walls either side of the way in to the wing's stair are brick, the one under the stair too", () => {
    const eye = eyeOf(withPiece('setpiece.pool_locker_wing'));
    const seen = new Set<string>();
    // From the middle of the way in, as far as the stair's own pillar (terrazzo like its steps), over the skirting.
    for (const x of range(-3.4, -0.4, 0.3)) for (const y of [0.4, 1.2, 2, 2.6]) for (const dz of [1, -1]) seen.add(`${dz > 0 ? 'north' : 'south'} ${eye([x, y, 21.8], [0, 0, dz])?.material}`);
    expect([...seen].sort()).toEqual(['north core.pbr_brick_old', 'south core.pbr_brick_old']);
  });

  it("indoors the gym front's side walls keep the gym's own brick, in one line with the court's", () => {
    const eye = eyeOf(withPiece('setpiece.gym_front'));
    for (const y of [5, 7.3]) {
      for (const [x, z, dz] of [[-3, 14, 1], [0, 14, 1], [3, 14, 1], [1.5, 2, -1], [3, 2, -1]] as const) {
        expect(eye([x, y, z], [0, 0, dz])?.material, `from ${x}, ${y}, ${z}`).toBe('core.pbr_brick_old');
      }
    }
  });
});

describe('the library: no roof shingles indoors', () => {
  // Its upper storey is hung with shingles outside; inside, the room is plaster from floor to roof.
  const SHINGLE = 'core.pbr_roof';
  const PLASTER = 'core.pbr_plaster_white';
  /** The room between the walls' inner faces. */
  type Room = { x: [number, number]; z: [number, number]; slants?: boolean };
  type Look = [x: number, z: number, dx: number, dz: number];
  const rows = (xs: number[], zs: number[], dirs: [number, number][]): Look[] => xs.flatMap((x) => zs.flatMap((z) => dirs.map(([dx, dz]): Look => [x, z, dx, dz])));
  const fan = (x: number, z: number, from: number, to: number): Look[] => range(from, to, 5).map((a) => [x, z, Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]);
  const step = (a: number, b: number) => range(a, b, 0.21);
  /** Whether a point is behind a leaded window's frame (a model, solid through the wall's thickness, which the looks pass through), or in the opening it frames. */
  const framedIn = (map: MapDocument) => {
    const windows = map.entities.flatMap((e) => (e.kind === 'prop' && e.model.startsWith('kit.window.leaded') ? [{ at: e.position, back: boxQuat(-e.yaw), half: getProp(e.model)!.size.map((n) => (n * e.scale) / 2) }] : []));
    return (p: P3) => windows.some(({ at, back, half }) => {
      const [u, y, v] = quatRotate(back, p[0] - at[0], p[1] - at[1], p[2] - at[2]);
      return Math.abs(u) < half[0]! && y > 0 && y < 2 * half[1]! && Math.abs(v) < half[2]! + 0.01;
    });
  };
  /** Where a player can stand upstairs, every `step` metres: nothing within their radius between their shins and the top of their head. */
  const standing = (map: MapDocument, room: Room, step: number): [x: number, z: number][] => {
    const solids = buildMapGeometry(map).filter((b) => b.max[1] > 4.3 && b.min[1] < 5.8);
    const free = (x: number, z: number) => solids.every((b) => {
      const c = [0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2) as P3;
      const [lx, , lz] = quatRotate(boxQuat(-(b.yaw ?? 0)), x - c[0], 0, z - c[2]);
      return Math.hypot(Math.max(0, Math.abs(lx) - (b.max[0] - c[0])), Math.max(0, Math.abs(lz) - (b.max[2] - c[2]))) > PLAYER.radius;
    });
    return range(room.x[0] + 0.45, room.x[1] - 0.4, step).flatMap((x) =>
      range(room.z[0] + 0.45, room.z[1] - 0.4, step).filter((z) => free(x, z) && !(room.slants && z > Math.min(x, 8 - x) + 10.6)).map((z): [number, number] => [x, z]),
    );
  };
  /** From behind the End Bay's stair drum (3.25 m round 0, -0.25) out to its south wall. */
  const pocket = step(0.3, 3.9).map((x): Look => [x, -0.26 - Math.sqrt(Math.max(0, 3.25 ** 2 - x * x)), 0, -1]);
  /** The Faceted End's slanting walls, square on from 1.5 m off. */
  const slants = step(-3, 3).flatMap((t): Look[] => {
    const d = Math.SQRT1_2;
    const [x, z] = [-1.3 + (t + 1.5) * d, 9.3 + (t - 1.5) * d];
    return [[x, z, -d, d], [8 - x, z, d, d]];
  });
  /** Each piece and plan: lines to look along square to its walls, and the room between the walls' inner faces. */
  const PLANS: { id: string; options: Options; looks: Look[]; room: Room }[] = [
    { id: 'setpiece.library_bay_2', options: {}, looks: rows(step(-3.9, 3.9), [4], [[0, 1], [0, -1]]), room: { x: [-4, 4], z: [-3.5, 11.5] } },
    { id: 'setpiece.library_end_bay_2', options: { plan: 'square' }, looks: [...rows(step(-3.3, 3.9), [6], [[0, 1]]), ...rows([1], step(4.2, 11.3), [[-1, 0]]), ...pocket], room: { x: [-3.5, 4], z: [-3.5, 11.5] } },
    { id: 'setpiece.library_end_bay_2', options: { plan: 'rounded' }, looks: [...rows(step(0.1, 3.9), [6], [[0, 1]]), ...rows([1], step(3.8, 7.9), [[-1, 0]]), ...fan(0, 8, 90, 180), ...pocket], room: { x: [-3.5, 4], z: [-3.5, 11.5] } },
    // (Its spiral stair in the middle too: treads and post in the drum's own stone.)
    { id: 'setpiece.library_faceted_end', options: { plan: 'faceted' }, looks: [...rows([4], step(-3.9, 5.6), [[1, 0], [-1, 0]]), ...rows(step(1, 7), [9], [[0, 1]]), ...slants], room: { x: [-3.5, 11.5], z: [-4, 11.5], slants: true } },
    { id: 'setpiece.library_faceted_end', options: { plan: 'rounded' }, looks: [...rows([4], step(-3.9, 7.9), [[1, 0], [-1, 0]]), ...rows(step(0.1, 7.9), [6], [[0, 1]]), ...fan(0, 8, 90, 180), ...fan(8, 8, 0, 90)], room: { x: [-3.5, 11.5], z: [-4, 11.5] } },
    { id: 'setpiece.library_faceted_end', options: { plan: 'rounded', door: 'west', annex: 'north', bench: 'east' }, looks: rows([4], step(-3.9, 7.9), [[1, 0], [-1, 0]]), room: { x: [-3.5, 11.5], z: [-4, 11.5] } },
  ];
  for (const { id, options, looks, room } of PLANS) {
    it(`${id} ${JSON.stringify(options)}: square to each wall, plaster from floor to roof but for the windows`, () => {
      const map = withPiece(id, options);
      const eye = eyeOf(map);
      const framed = framedIn(map);
      const bad: { seen: Seen; at: P3 }[] = [];
      let met = 0;
      for (const y of range(4.1, 7.9, 0.1)) {
        for (const [x, z, dx, dz] of looks) {
          const seen = eye([x, y, z], [dx, 0, dz]);
          if (seen) met++;
          if (seen?.material !== SHINGLE) continue;
          const at: P3 = [x + dx * seen.dist, y, z + dz * seen.dist];
          if (!framed(at)) bad.push({ seen, at });
        }
      }
      expect(met).toBeGreaterThan(500);
      expect(told(bad)).toEqual([]);
    });

    it(`${id} ${JSON.stringify(options)}: nor from anywhere a player can stand, whichever way they look`, { timeout: 60_000 }, () => {
      const map = withPiece(id, options);
      const eye = eyeOf(map);
      const framed = framedIn(map);
      const bad: { seen: Seen; at: P3 }[] = [];
      const places = standing(map, room, 0.7);
      for (const [x, z] of places) {
        for (const turn of range(0, 355, 5)) {
          for (const pitch of [-0.5, -0.2, 0, 0.2, 0.4]) {
            const a = (turn * Math.PI) / 180;
            const dir: P3 = [Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)];
            const seen = eye([x, 5.65, z], dir);
            if (seen?.material !== SHINGLE) continue;
            const at: P3 = [x + dir[0] * seen.dist, 5.65 + dir[1] * seen.dist, z + dir[2] * seen.dist];
            if (!framed(at)) bad.push({ seen, at });
          }
        }
      }
      expect(places.length).toBeGreaterThan(20);
      expect(told(bad)).toEqual([]);
    });

    // The level's faces are drawn pushed back by their slope over a pixel (LEVEL_DEPTH_BIAS): 20 cm and more, for a wall
    // seen along its length from 10 m. Whatever looks squarely at the viewer from nearer than that behind the plaster is
    // drawn over it: the ends of the round corner's wall pieces stood there as thin dark lines from floor to roof
    // (St. Jasper's Lantern Hall, 2026-12-22).
    it(`${id} ${JSON.stringify(options)}: nor through the plaster, seen along a wall from across the room`, { timeout: 60_000 }, () => {
      const map = withPiece(id, options);
      const [eye, beyond] = [eyeOf(map), eyeOf(map)];
      const framed = framedIn(map);
      // A pixel of a picture 600 high, and the slope up to twice as steep as it is: what the game's own pictures show.
      const PUSH = (2 * 2 * Math.tan(0.95 / 2)) / 600;
      const drawnAt = (dist: number, faces: P3, dir: P3) => {
        const square = Math.min(1, -(dir[0] * faces[0] + dir[1] * faces[1] + dir[2] * faces[2]));
        return dist * (1 + (PUSH * Math.sqrt(1 - square * square)) / square);
      };
      const bad: { seen: Seen; at: P3 }[] = [];
      let looks = 0;
      for (const [x, z] of standing(map, room, 2.1)) {
        for (const turn of range(0, 359.75, 0.25)) {
          // (A little down: under the windows, all round.)
          const pitch = -0.08;
          const a = (turn * Math.PI) / 180;
          const dir: P3 = [Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)];
          const along = (t: number): P3 => [x + dir[0] * t, 5.65 + dir[1] * t, z + dir[2] * t];
          const wall = eye(along(0), dir);
          if (wall?.material !== PLASTER || framed(along(wall.dist))) continue;
          looks++;
          let shows = wall;
          let drawn = drawnAt(wall.dist, wall.faces, dir);
          for (let t = wall.dist; t < drawn; ) {
            const next = beyond(along(t + 0.0005), dir);
            if (!next) break;
            t += 0.0005 + next.dist;
            const d = drawnAt(t, next.faces, dir);
            if (d < drawn) [shows, drawn] = [next, d];
          }
          if (shows.material === SHINGLE) bad.push({ seen: shows, at: along(wall.dist) });
        }
      }
      expect(looks).toBeGreaterThan(2000);
      // One look of these thousands may still find the ring of shingle past the round corner: the end of a plaster board
      // hidden in the next one used to stand before it by chance, and hidden ends aren't drawn any more (map/faces.ts,
      // clipInOthers). Counted from all of the room: 866 such looks of 409,505 before, one now.
      expect(bad.length, told(bad).join('; ')).toBeLessThanOrEqual(1);
    });
  }

  // Where two parts of the lining only touch, a strip of the wall as thin as a hair stays drawn behind the joint
  // (map/faces.ts, SEAM): from about 10 m it shows through as a row of dark dashes (St. Jasper's Lantern Hall,
  // 2026-12-22). So the lining's joints lie on the wall's own, or its parts overlap.
  const LINED = ['setpiece.library_bay_2', 'setpiece.library_end_bay_2', 'setpiece.library_faceted_end'].map((id) => library.pieces.get(id)!);
  for (const def of LINED) {
    const plans = def.options?.find((o) => o.name === 'plan')?.choices.map((c) => c.value) ?? [undefined];
    for (const plan of plans) {
      it(`${def.id}${plan ? `, ${plan}` : ''}: nor a strip of them between two parts of the plaster, with any choice`, () => {
        const strips: string[] = [];
        for (const v of variants(def)) {
          if (v?.plan) continue;
          const options = { ...v, ...(plan ? { plan } : {}) };
          const map = withPiece(def.id, options);
          const tiles = new Map(map.classicStructure.tiles.map((t) => [t.id, t]));
          const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
          for (const f of visibleFaces(boxes)) {
            const b = boxes[f.box]!;
            const at = [0, 1, 2].map((k) => f.corners.reduce((sum, c) => sum + c[k]!, 0) / f.corners.length) as P3;
            if (at[1] < 4.05 || at[1] > 7.95 || Math.abs(f.normal[1]) > 0.5) continue;
            const width = Math.min(...f.corners.map((c, k) => Math.hypot(...c.map((n, j) => n - f.corners[(k + 1) % f.corners.length]![j]!))));
            // Its front to the middle of the room.
            const inward = f.normal[0] * ((def.id === 'setpiece.library_faceted_end' ? 4 : 0) - at[0]) + f.normal[2] * (4 - at[2]);
            if (width > 0.003 || inward < 0) continue;
            if ((b.surface?.material ?? resolveSurface(map, tiles.get(b.sourceId), faceSlot(b, f.normal)).material.id) !== SHINGLE) continue;
            strips.push(`${JSON.stringify(options)}: ${(width * 1000).toFixed(1)} mm of shingle at ${at.map((n) => n.toFixed(2)).join(' ')}`);
          }
        }
        expect(strips).toEqual([]);
      });
    }
  }

  // The level's faces are drawn pushed back by up to a pixel's slope (LEVEL_DEPTH_BIAS): centimetres, for a wall
  // looked at slantwise from far off. What ends nearer than that behind a wall's outer face shows through it: the End
  // Bay's lining came out of its round corner as a pale line, seen from the lawn.
  it("the lining's ends keep 10 cm of wall over them, looked at from outside", () => {
    const shallow = new Map<string, string>();
    let looks = 0;
    for (const { id, options } of PLANS) {
      const map = withPiece(id, options);
      const eye = eyeOf(map);
      for (const b of map.entities) {
        if (b.kind !== 'block' || b.material !== PLASTER || b.position[1] < 4) continue;
        // (Over or under the windows.)
        const y = b.position[1] > 5 ? 7.5 : 4.5;
        for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
          const [ox, , oz] = quatRotate(boxQuat(b.yaw), sx * (b.size[0] / 2 - 0.01), 0, sz * (b.size[2] / 2 - 0.01));
          for (const turn of range(0, 345, 15)) {
            const a = (turn * Math.PI) / 180;
            const dir: P3 = [Math.cos(a), 0, Math.sin(a)];
            const along = (t: number): P3 => [b.position[0] + ox + dir[0] * (t - 30), y, b.position[2] + oz + dir[2] * (t - 30)];
            const wall = eye(along(0), dir);
            // (Its shingles: anything else is seen through the side where the next piece joins on.)
            if (wall?.material !== SHINGLE) continue;
            looks++;
            const square = -(dir[0] * wall.faces[0] + dir[2] * wall.faces[2]);
            for (let t = wall.dist; ; ) {
              const next = eye(along(t + 0.0005), dir);
              if (!next) break;
              t += 0.0005 + next.dist;
              const over = (t - wall.dist) * square;
              if (over > 0.1) break;
              if (next.material !== PLASTER) continue;
              shallow.set(`${id} ${JSON.stringify(options)}: ${next.id}`, `${(over * 100).toFixed(1)} cm under ${wall.id}'s face at ${along(t).map((n) => n.toFixed(2)).join(' ')}`);
              break;
            }
          }
        }
      }
    }
    expect(looks).toBeGreaterThan(1000);
    expect(Object.fromEntries(shallow)).toEqual({});
  });

  it("the lining stops short of every window's light, at its corners too", () => {
    for (const { id, options } of PLANS) {
      const map = withPiece(id, options);
      const eye = eyeOf(map);
      // (The frames round real openings, their third look; the others are windows to look at, set on the wall.)
      const windows = map.entities.filter((e) => e.kind === 'prop' && e.model.startsWith('kit.window.leaded') && e.variant === 2 && e.position[1] > 4);
      if (options.plan === 'rounded') expect(windows.length, id).toBeGreaterThan(1);
      for (const w of windows) {
        if (w.kind !== 'prop') continue;
        const [wide, high] = getProp(w.model)!.size;
        const frame = w.model === 'kit.window.leaded' ? 0.18 : 0.14;
        const sill = w.model === 'kit.window.leaded' ? 0.07 : 0;
        // Straight through from 1.5 m into the room.
        const [nx, , nz] = quatRotate(boxQuat(w.yaw), 0, 0, 1);
        const into = nx * ((id === 'setpiece.library_faceted_end' ? 4 : 0) - w.position[0]) + nz * (4 - w.position[2]) > 0 ? 1 : -1;
        const [ux, , uz] = quatRotate(boxQuat(w.yaw), 1, 0, 0);
        for (const u of [-1, 0, 1].map((k) => k * (wide! / 2 - frame - 0.01))) {
          for (const y of [w.position[1] + sill + frame + 0.01, w.position[1] + high! - frame - 0.01]) {
            const from: P3 = [w.position[0] + ux * u + nx * into * 1.5, y, w.position[2] + uz * u + nz * into * 1.5];
            const seen = eye(from, [-nx * into, 0, -nz * into]);
            expect(!seen || seen.dist > 1.76, `${id} ${JSON.stringify(options)}: ${seen?.material} ${seen?.dist.toFixed(3)} m off, from ${from.map((n) => n.toFixed(2)).join(' ')}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the Gable Annex's west wall: plain, a blind arch or the east wall's window", () => {
  const ANNEX = 'setpiece.gable_annex';
  const count = (map: MapDocument, kind: 'block' | 'prop') => map.entities.filter((e) => e.kind === kind).length;

  it('is shut to sight and shots from end to end, whichever it is; the arch is a recess 15 cm deep under a ring of stones', () => {
    for (const west of ['plain', 'arch', 'window']) {
      const map = withPiece(ANNEX, { west });
      const physics = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
      const eye = eyeOf(map);
      const open: string[] = [];
      let recess = 0;
      let stones = 0;
      for (const z of range(-3.95, 1.95, 0.1)) {
        for (const y of range(0.65, 3.75, 0.1)) {
          if (physics.shotLine({ x: 0, y, z }, { x: 1.85, y, z })) open.push(`${y.toFixed(2)}, ${z.toFixed(2)}`);
          const seen = eye([0, y, z], [1, 0, 0]);
          const x = seen?.dist ?? 99;
          expect(x, `${west} at ${y.toFixed(2)}, ${z.toFixed(2)}`).toBeLessThan(1.66);
          if (Math.abs(x - 1.65) < 1e-3) {
            recess++;
            expect(Math.abs(z + 1) < 1.6 && y < 3, `${west}: a recess at ${y.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
          } else if (x < 1.49) stones++;
        }
      }
      physics.free();
      expect(open, west).toEqual([]);
      // (0.1 m apart both ways: the opening is some 6.4 m² above the base, its ring of stones some 2.4 m².)
      if (west === 'arch') expect([recess > 500, stones > 150], `${recess} looks into the recess, ${stones} on its stones`).toEqual([true, true]);
      else expect([recess, stones], west).toEqual([0, 0]);
      // Indoors it is the same stucco wall, in the same place.
      const inside = eyeOf(map)([3, 3, 0.5], [-1, 0, 0]);
      expect([inside?.material, Math.round(inside!.dist * 100) / 100], west).toEqual(['core.pbr_plaster_white', 1.2]);
    }
  });

  it("the arch's lowest stones stand on stone, down to the ground", () => {
    const map = withPiece(ANNEX, { west: 'arch' });
    const solid = buildMapGeometry(map);
    const ring = buildMapDecor(map).filter((b) => b.kind === 'trim' && b.max[0] < 1.8 && b.min[0] > 1.3 && !b.pitch);
    const foot = Math.min(...ring.map((b) => b.min[1]));
    const lowest = ring.filter((b) => b.min[1] < foot + 0.01);
    // One each side of the opening, in the wall's face and at the back of it.
    expect(lowest.length).toBe(4);
    const over: string[] = [];
    for (const stone of lowest) {
      for (const x of [stone.min[0] + 0.01, stone.max[0] - 0.01]) {
        for (const z of [stone.min[2] + 0.02, stone.max[2] - 0.02]) {
          for (const y of range(0.02, foot - 0.01, 0.1)) if (!solid.some((b) => [x, y, z].every((v, k) => v > b.min[k]! && v < b.max[k]!))) over.push(`${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`);
        }
      }
    }
    expect(over.slice(0, 6), `${over.length} places with nothing under a stone`).toEqual([]);
  });

  it('costs no more solid blocks than the plain annex had (18), the arch one more for its feet, the window none at all', () => {
    const plain = withPiece(ANNEX);
    expect(count(plain, 'block')).toBe(17);
    expect(count(withPiece(ANNEX, { west: 'arch' }), 'block')).toBe(19);
    const window = withPiece(ANNEX, { west: 'window' });
    expect([count(window, 'block'), count(window, 'prop')]).toEqual([17, count(plain, 'prop') + 2]);
  });
});

describe("a hall's stone end: the Basement Stair Bay with End: Stone wall", () => {
  it('stone under a stone band, on the lawn\'s side and the hall\'s, with no plaster in it; open only at its doorway', () => {
    for (const top of ['roof', 'open']) {
      const eye = eyeOf(withPiece('setpiece.stair_down_bay', { end: 'stone', top }));
      const bad: { seen: Seen; at: P3 }[] = [];
      const through: string[] = [];
      let wall = 0;
      for (const y of range(0.05, 3.95, 0.15)) {
        for (const z of range(-3.4, 11.4, 0.2)) {
          for (const side of [1, -1]) {
            // From 6 m out on the lawn, and from the hall's side (under the ceiling, whose edge hides the band).
            if (side < 0 && y > 3.4) continue;
            const from = side > 0 ? 10 : 3.2;
            const seen = eye([from, y, z], [-side, 0, 0]);
            const x = seen ? from - side * seen.dist : side * -99;
            const doorway = Math.abs(z - 4) < 1.6 && y < 3;
            if (!seen || (side > 0 ? x < 3.4 : x > 4.1)) {
              if (!doorway) through.push(`${y.toFixed(2)}, ${z.toFixed(2)}`);
              continue;
            }
            wall++;
            // (The arch's own stones are the map's trim: this test map's `core.proto_trim`, pale stone on a campus.)
            if (!['core.pbr_collegiate_rubble', 'core.collegiate_trim', 'core.proto_trim'].includes(seen.material)) bad.push({ seen, at: [x, y, z] });
          }
        }
      }
      expect(wall, top).toBeGreaterThan(2000);
      expect(through, `${top}: open beside its doorway`).toEqual([]);
      expect(told(bad), top).toEqual([]);
    }
  });
});

describe('a window drawn on a wall shows its panes, not the wall', () => {
  // The Leaded Windows are drawn on both faces of the wall they stand in: their panes lie 0.259 of the model's metres out
  // from its middle, so a scaled one needs a wall less than that thick each way (the annex's small windows, 2026-12-22:
  // stucco between the bars, and glass now and then, as the light and the angle had it).
  const PANES = 0.259;
  const has = (d: SetPieceDefinition) => d.parts.some((p) => p.kind === 'prop' && p.model.startsWith('kit.window.leaded'));
  it.each(pieces.filter(has).map((d) => d.id))('%s', (id) => {
    const behind: string[] = [];
    let looked = 0;
    for (const options of variants(library.pieces.get(id)!)) {
      const map = withPiece(id, options);
      const walls = buildMapGeometry(map).filter((b) => !b.pitch && !b.roll);
      const inside = (b: (typeof walls)[number], [x, y, z]: P3) => {
        const [cx, cz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
        const [dx, , dz] = quatRotate(boxQuat(-(b.yaw ?? 0)), x - cx, 0, z - cz);
        return Math.abs(dx) < (b.max[0] - b.min[0]) / 2 && Math.abs(dz) < (b.max[2] - b.min[2]) / 2 && y > b.min[1] && y < b.max[1];
      };
      for (const w of map.entities) {
        // (Variant 2, "open", has no panes.)
        if (w.kind !== 'prop' || !w.model.startsWith('kit.window.leaded') || w.variant === 2) continue;
        looked++;
        const size = w.scale ?? 1;
        const [wide, high] = getProp(w.model)!.size;
        for (const u of [-0.25, 0.25]) {
          for (const v of [0.3, 0.7]) {
            const at = (out: number): P3 => {
              const [dx, , dz] = quatRotate(boxQuat(w.yaw), u * wide! * size, 0, out * size);
              return [w.position[0] + dx, w.position[1] + v * high! * size, w.position[2] + dz];
            };
            // The wall it stands in reaches past the panes' own plane.
            for (const side of [1, -1]) if (walls.some((b) => inside(b, at(0)) && inside(b, at(side * PANES)))) behind.push(`${w.id} ${side > 0 ? 'front' : 'back'} ${JSON.stringify(options ?? {})}`);
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(0);
    expect([...new Set(behind)]).toEqual([]);
  });
});

describe("a stair end bay's ground floor runs from wall to wall", () => {
  // (Grass at the foot of DeVarne's south stair was the lawn standing over this floor, not a gap in it: the map's
  // ground, 0.4 m up against the outside of the wall.)
  for (const id of ['setpiece.stair_end_bay', 'setpiece.stair_end_bay_3', 'setpiece.stair_end_bay_roof', 'setpiece.stair_end_bay_arched', 'setpiece.stair_end_bay_bridge']) {
    it(id, () => {
      const def = library.pieces.get(id)!;
      for (const options of variants(def)) {
        const map = withPiece(id, options);
        const eye = eyeOf(map);
        const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
        const open: string[] = [];
        let looks = 0;
        // Straight down from a metre up, everywhere there is air, right up to the walls' faces and the doors' frames.
        for (const x of range(-3.95, 3.95, 0.1)) {
          for (const z of range(-3.95, 11.95, 0.1)) {
            if (boxes.some((b) => !b.yaw && b.min[0] <= x && b.max[0] >= x && b.min[1] <= 1 && b.max[1] >= 1 && b.min[2] <= z && b.max[2] >= z)) continue;
            looks++;
            const seen = eye([x, 1, z], [0, -1, 0]);
            if (!seen || seen.dist > 1.001) open.push(`${x.toFixed(2)}, ${z.toFixed(2)}`);
          }
        }
        expect(looks).toBeGreaterThan(5000);
        expect(open, `${id} ${JSON.stringify(options ?? {})}: no floor at`).toEqual([]);
      }
    });
  }
});

describe("the pool locker wing's shared stair bay", () => {
  it('leads from the outside door through its lobby onto the deck of the Pool Hall beside it, step by step, with room overhead', () => {
    const map = mapOf([
      { id: 'wing', piece: 'setpiece.pool_locker_wing', x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options: { ways: 'doors', bay: 'shared' } } },
      { id: 'pool', piece: 'setpiece.pool_hall', x: 1, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options: { entry: 'street' } } },
    ]);
    const eye = eyeOf(map);
    let floor = 0;
    for (const x of range(-3.4, 5.5, 0.1)) {
      const down = eye([x, floor + 1, 21.45], [0, -1, 0]);
      expect(down, `a floor at ${x.toFixed(1)}`).toBeTruthy();
      const next = floor + 1 - down!.dist;
      expect(Math.abs(next - floor), `the step at ${x.toFixed(1)}`).toBeLessThanOrEqual(PLAYER.maxStepHeight + 1e-6);
      floor = next;
      const up = eye([x, floor + 1, 21.45], [0, 1, 0]);
      expect(up ? up.dist + 1 : 9, `headroom at ${x.toFixed(1)}`).toBeGreaterThan(2.1);
    }
    expect(floor).toBeCloseTo(1.5, 1);
  });
});

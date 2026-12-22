// What a set piece's shell owes the player, whichever way it is looked at (St. Jasper's requests to lane A,
// docs/map-briefs/st_johns/MAPMAKER_REQUESTS.md on the campus branch): a roof over every stair, no corner column over
// air, no patch of another brick on a brick hall, no plaster out of doors, a floor from wall to wall.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  PhysicsWorld,
  boxQuat,
  buildFacades,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  coreCatalog,
  faceSlot,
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
  return (from, dir) => {
    let dist = Infinity;
    let face: (typeof faces)[number] | null = null;
    for (const f of faces) {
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
  /** Choices that leave a stair open on purpose: the bay stands under a hall's own bay. */
  const OPEN_ON_PURPOSE = new Set(['setpiece.stair_down_bay {"top":"open"}']);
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
          // Straight down onto the cell from high above: something stops the look before it reaches the stair's own
          // walls and floors, whose tops stand at the storey's top or lower.
          const top = (t.z + levelsOf(t.tile)) * 4;
          for (const dx of range(-2.8, 2.8, 1.4)) {
            for (const dz of range(-2.8, 2.8, 1.4)) {
              looks++;
              if (physics.shotLine({ x: t.x * 8 + dx, y: top + 24, z: t.y * 8 + dz }, { x: t.x * 8 + dx, y: top - 1, z: t.y * 8 + dz })) open++;
            }
          }
        }
        physics.free();
        if (OPEN_ON_PURPOSE.has(name)) expect(open, `${name}: open on purpose`).toBeGreaterThan(0);
        else expect(open, `${name}: points over its stairs open to the sky`).toBe(0);
      }
      expect(looks).toBeGreaterThan(0);
    });
  }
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

  it("indoors the gym front's side walls keep the gym's own brick, in one line with the court's", () => {
    const eye = eyeOf(withPiece('setpiece.gym_front'));
    for (const y of [5, 7.3]) {
      for (const [x, z, dz] of [[-3, 14, 1], [0, 14, 1], [3, 14, 1], [1.5, 2, -1], [3, 2, -1]] as const) {
        expect(eye([x, y, z], [0, 0, dz])?.material, `from ${x}, ${y}, ${z}`).toBe('core.pbr_brick_old');
      }
    }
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
            if (!['core.pbr_collegiate_rubble', 'core.stone_trim', 'core.proto_trim'].includes(seen.material)) bad.push({ seen, at: [x, y, z] });
          }
        }
      }
      expect(wall, top).toBeGreaterThan(2000);
      expect(through, `${top}: open beside its doorway`).toEqual([]);
      expect(told(bad), top).toEqual([]);
    }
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

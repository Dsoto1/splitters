// What a set piece's shell owes the player, whichever way it is looked at (St. Jasper's requests to lane A,
// docs/map-briefs/st_johns/MAPMAKER_REQUESTS.md on the campus branch): a roof over every stair, no corner column over
// air, no patch of another brick on a brick hall.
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
 * What the eye meets first along a line, of what the level itself draws: boxes (each face in its own material, a tile's
 * by its surface) and the kit facade's panels and corner columns (models: `facade`). Props and glass are looked through.
 */
function eyeOf(map: MapDocument): (from: P3, dir: P3) => Seen | null {
  const tiles = new Map(map.classicStructure.tiles.map((t) => [t.id, t]));
  const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)]
    .filter((b) => b.kind !== 'prop' && b.kind !== 'barrier')
    .map((b) => {
      const q = boxQuat(b.yaw, b.pitch, b.roll);
      return { b, back: { x: -q.x, y: -q.y, z: -q.z, w: q.w }, c: [0, 1, 2].map((k) => (b.min[k]! + b.max[k]!) / 2) as P3, h: [0, 1, 2].map((k) => (b.max[k]! - b.min[k]!) / 2) as P3, piece: '' };
    });
  // The city kit's facade (map/geometry.ts buildFacades): 8/3 m bays 4 m tall, bands and cornices 4/3 m, 0.32 m deep
  // behind their face; corner columns 0.9 m square.
  const models = buildFacades(map).map((f) => {
    const column = /Column/.test(f.piece);
    const tall = (/Cornice|Plain_1$/.test(f.piece) ? 4 / 3 : 4) * f.sy;
    const h: P3 = [column ? 0.45 : (4 / 3) * f.sx, tall / 2, column ? 0.45 : 0.16];
    const [ox, , oz] = column ? [0, 0, 0] : quatRotate(boxQuat(f.yaw), 0, 0, -0.16);
    const q = boxQuat(f.yaw);
    return { b: null, back: { x: -q.x, y: -q.y, z: -q.z, w: q.w }, c: [f.at[0] + ox!, f.at[1] + tall / 2, f.at[2] + oz!] as P3, h, piece: f.piece };
  });
  return (from, dir) => {
    let best: { t: number; k: number; s: number; at: (typeof boxes)[number] | (typeof models)[number] } | null = null;
    for (const at of [...boxes, ...models]) {
      const o = quatRotate(at.back, from[0] - at.c[0], from[1] - at.c[1], from[2] - at.c[2]);
      const d = quatRotate(at.back, ...dir);
      let t0 = -Infinity;
      let t1 = Infinity;
      let k = 0;
      for (const i of [0, 1, 2]) {
        if (Math.abs(d[i]!) < 1e-9) {
          if (Math.abs(o[i]!) > at.h[i]!) t1 = -Infinity;
          continue;
        }
        const a = (-Math.sign(d[i]!) * at.h[i]! - o[i]!) / d[i]!;
        const b = (Math.sign(d[i]!) * at.h[i]! - o[i]!) / d[i]!;
        if (a > t0) [t0, k] = [a, i];
        t1 = Math.min(t1, b);
      }
      if (t0 > 1e-4 && t0 < t1 && (!best || t0 < best.t)) best = { t: t0, k, s: -Math.sign(d[k]!), at };
    }
    if (!best) return null;
    const { t: dist, k, s, at } = best;
    const own = [0, 1, 2].map((i) => (i === k ? s : 0)) as P3;
    const faces = quatRotate({ x: -at.back.x, y: -at.back.y, z: -at.back.z, w: at.back.w }, ...own);
    if (!at.b) return { dist, material: 'facade', tint: null, id: at.piece, faces };
    if (at.b.surface) return { dist, material: at.b.surface.material, tint: at.b.surface.tint ?? null, id: at.b.sourceId, faces };
    const look = resolveSurface(map, tiles.get(at.b.sourceId), faceSlot(at.b, own));
    return { dist, material: look.material.id, tint: look.tint, id: at.b.sourceId, faces };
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

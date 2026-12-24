import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { SKIES, presetDirection, sunAt, type RenderFace } from '@tiletrigger/shared';
import { shadowProxyMaterial } from './shadowProxy.ts';

/**
 * TRIM-SUN-SLIT: the lines of sun that came in through solid walls on High and Medium.
 *
 * The shadow map draws every face pulled inwards along its normal (atmosphere.ts normalBias, so a face doesn't shade
 * itself). The level's faces are cut where boxes meet (map/faces.ts), so at an inside corner, a ledge's top against a
 * wall, the two faces end on the same line, each is pulled away from it, and the sun shines through the gap between them
 * into the room behind.
 *
 * A skirt is a strip of each such face carried on past the line, inside the other box, where nothing draws: with both, the
 * pulled faces still cross (it begins a little inside its face, LAP). Only the shadow map gets them (merged into shadowProxy.ts' meshes); what the camera draws
 * and the pull itself are as they were. Only where two faces meet in an inside corner: never past a box's own outer edge,
 * where a strip would stick out and cast. And only where the sun or moon lights both faces at one and the same hour: a
 * face it never reaches isn't in the shadow map, and beside one the light would have to come through the other box first
 * (it always comes from the southern half of the sky, which spares a third of the strips).
 */

/** How far a skirt runs on (m): past the most a face is pulled (atmosphere.ts SHADOW_NORMAL_BIAS), with a little over. */
export const SKIRT = 0.02;
/**
 * And how far it laps back over its face (m), in the same plane. One strip lies along several faces, their corners don't
 * meet its own, and edges that only touch leave hair cracks a point of the shadow map falls through: dots of sun indoors.
 */
export const LAP = 0.005;
/**
 * Two edges this near (m) are the same line. A cut face reaches half a millimetre past its cut (map/faces.ts SEAM), and
 * 0.4 mm more where the surface goes on (its JOIN): 0.9 mm each, away from each other, so up to 1.8 mm apart.
 */
const NEAR = 1.9e-3;
/** Lines are found by cells of this size (m): an odd one, so that round measures don't lie on the cells' edges. */
const GRID = 0.01171;
/** Meetings shorter than this (m) are left: the line that comes through is a speck. */
const SHORT = 0.1;
/** Edges are kept by stretches of this length (m) along their line, and what lies under a corner by squares of it. */
const REACH = 8;

type V = readonly [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Every way the light travels in a match: each half hour of the day, and each sky's own when a map has no hour. */
export function sunDirections(): V[] {
  const out: V[] = [];
  for (let h = 0; h < 24; h += 0.5) out.push(sunAt(h, 'clear').direction);
  for (const sky of SKIES.values()) out.push(presetDirection(sky));
  return out;
}

/** Which of the light's ways reach a face with this normal. */
const reached = (n: V, ways: readonly V[]): boolean[] => ways.map((d) => dot(n, d) < -1e-3);

interface Edge {
  face: number;
  /** Its normal's number (sunSkirts `lit`). */
  side: number;
  /** Along the line (its sign made one way), where the line passes nearest the origin, and the ends along it. */
  dir: V;
  foot: V;
  t0: number;
  t1: number;
  /** In the face's plane, away from it. */
  out: V;
  /** Where other faces meet it in an inside corner, along the line. */
  met: [number, number][] | null;
}

export interface Skirts {
  positions: number[];
  normals: number[];
  indices: number[];
}

/**
 * How far a strip from `a` to `b` along `e` can lap back over the faces it lies on, and from where to where: never out over
 * the other edge of a narrow face, nor past a slanted end (it would cast a line into the open).
 */
function lapOver(e: Edge, faces: readonly (readonly V[])[], a: number, b: number): { back: number; from: number; to: number } {
  // Each face in the strip's own measures: along the line, and across it (below 0: over the face).
  const flat = faces
    .map((c) => c.map((p) => [dot(p, e.dir), dot([p[0] - e.foot[0], p[1] - e.foot[1], p[2] - e.foot[2]], e.out)] as const))
    .filter((c) => c.some((p) => p[0] > a) && c.some((p) => p[0] < b));
  let back = LAP;
  for (const c of flat) back = Math.min(back, -Math.min(...c.map((p) => p[1])));
  let [from, to] = [Infinity, -Infinity];
  if (back > 0)
    for (const c of flat)
      for (let i = 0; i < c.length; i++) {
        const [p, q] = [c[i]!, c[(i + 1) % c.length]!];
        const [u, v] = [p[1] + back, q[1] + back];
        if (u * v > 0) continue;
        for (const t of u === v ? [p[0], q[0]] : [p[0] + ((q[0] - p[0]) * u) / (u - v)]) (from = Math.min(from, t)), (to = Math.max(to, t));
      }
  from = Math.max(from, a);
  to = Math.min(to, b);
  return from < to ? { back, from, to } : { back: 0, from: a, to: b };
}

/** The skirts of a level's faces (`corners` clockwise from outside), in world space. `ground`: the terrain's vertices. */
export function sunSkirts(faces: readonly Pick<RenderFace, 'corners' | 'normal'>[], ground: Iterable<V> = []): Skirts {
  const edges: Edge[] = [];
  // By a hash of the line and the stretch of it (two lines on one number are told apart when they are compared).
  const cells = new Map<number, Edge[]>();
  const mix = (h: number, v: number) => Math.imul(h ^ (v | 0), 0x9e3779b1) ^ (h >>> 15);
  const key = (d: V, x: number, y: number, z: number, t: number) => mix(mix(mix(mix(mix(mix(mix(17, Math.round(d[0] * 50)), Math.round(d[1] * 50)), Math.round(d[2] * 50)), x), y), z), t);
  // The cells a coordinate may match in: its own, and the next one when it is within NEAR of it (0: none).
  const next = (v: number): number => {
    const r = v - Math.floor(v / GRID) * GRID;
    return r < NEAR ? -1 : r > GRID - NEAR ? 1 : 0;
  };
  // The lowest thing to see round each square: the sun comes in downwards, so a corner with nothing under it (a wall's
  // foot on the ground) lights nothing.
  const low = new Map<number, number>();
  const square = (x: number, z: number) => mix(mix(29, x), z);
  // (Set off by an odd bit: tiles meet on whole metres, and a hair's breadth there must not change the square.)
  const sq = (v: number) => Math.floor((v + 0.37) / REACH);
  for (const [x, y, z] of ground)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const k = square(sq(x) + i, sq(z) + j);
        if (y < (low.get(k) ?? Infinity)) low.set(k, y);
      }
  for (const f of faces) {
    let [x0, x1, z0, z1, y0] = [Infinity, -Infinity, Infinity, -Infinity, Infinity];
    for (const p of f.corners) (x0 = Math.min(x0, p[0])), (x1 = Math.max(x1, p[0])), (z0 = Math.min(z0, p[2])), (z1 = Math.max(z1, p[2])), (y0 = Math.min(y0, p[1]));
    // (An underside shows nothing of the sun, and a wall is lit down to the floor it stands on.)
    if (f.normal[1] < 0.01) continue;
    for (let x = sq(x0) - 1; x <= sq(x1) + 1; x++)
      for (let z = sq(z0) - 1; z <= sq(z1) + 1; z++) {
        const k = square(x, z);
        if (y0 < (low.get(k) ?? Infinity)) low.set(k, y0);
      }
  }
  // The faces' normals (few), each with the ways the light reaches it, and which pairs it ever reaches at once.
  const ways = sunDirections();
  const sides = new Map<string, number>();
  const lit: boolean[][] = [];
  const pairs = new Map<number, boolean>();
  const together = (a: number, b: number): boolean => {
    const id = a * 65536 + b;
    let is = pairs.get(id);
    if (is === undefined) pairs.set(id, (is = lit[a]!.some((x, i) => x && lit[b]![i]!)));
    return is;
  };
  faces.forEach((f, face) => {
    const id = `${Math.round(f.normal[0] * 1e3)},${Math.round(f.normal[1] * 1e3)},${Math.round(f.normal[2] * 1e3)}`;
    let side = sides.get(id);
    if (side === undefined) {
      sides.set(id, (side = lit.length));
      lit.push(reached(f.normal, ways));
    }
    // (A ceiling, or a wall to the north, never catches the sun.)
    if (!lit[side]!.includes(true)) return;
    const n = f.corners.length;
    let c: V | null = null;
    for (let i = 0; i < n; i++) {
      const p = f.corners[i]!;
      const q = f.corners[(i + 1) % n]!;
      let d: V = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const len = Math.hypot(d[0], d[1], d[2]);
      if (len < SHORT) continue;
      const mx = (p[0] + q[0]) / 2;
      const mz = (p[2] + q[2]) / 2;
      if (Math.max(p[1], q[1]) - 0.05 < (low.get(square(sq(mx), sq(mz))) ?? Infinity)) continue;
      d = [d[0] / len, d[1] / len, d[2] / len];
      const lead = Math.abs(d[0]) > 1e-3 ? d[0] : Math.abs(d[1]) > 1e-3 ? d[1] : d[2];
      if (lead < 0) d = [-d[0], -d[1], -d[2]];
      const a = dot(p, d);
      const b = dot(q, d);
      const foot: V = [p[0] - d[0] * a, p[1] - d[1] * a, p[2] - d[2] * a];
      const m = f.normal;
      let out: V = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]];
      c ??= [0, 1, 2].map((k) => f.corners.reduce((sum, v) => sum + v[k]!, 0) / n) as unknown as V;
      if (dot(out, [c[0] - p[0], c[1] - p[1], c[2] - p[2]]) > 0) out = [-out[0], -out[1], -out[2]];
      const e: Edge = { face, side, dir: d, foot, t0: Math.min(a, b), t1: Math.max(a, b), out, met: null };
      edges.push(e);
      const [fx, fy, fz] = [Math.floor(foot[0] / GRID), Math.floor(foot[1] / GRID), Math.floor(foot[2] / GRID)];
      const [nx, ny, nz] = [next(foot[0]), next(foot[1]), next(foot[2])];
      for (let t = Math.floor(e.t0 / REACH); t <= Math.floor(e.t1 / REACH); t++) {
        for (let w = 0; w < 8; w++) {
          if ((w & 1 && !nx) || (w & 2 && !ny) || (w & 4 && !nz)) continue;
          for (const o of cells.get(key(d, w & 1 ? fx + nx : fx, w & 2 ? fy + ny : fy, w & 4 ? fz + nz : fz, t)) ?? []) {
            const t0 = Math.max(e.t0, o.t0);
            const t1 = Math.min(e.t1, o.t1);
            if (t1 - t0 < SHORT || o.face === face || !together(side, o.side)) continue;
            // An inside corner: each face stands in front of the other.
            if (-dot(o.out, m) < 0.05 || -dot(out, faces[o.face]!.normal) < 0.05) continue;
            if (Math.hypot(o.foot[0] - foot[0], o.foot[1] - foot[1], o.foot[2] - foot[2]) > NEAR || dot(o.dir, d) < 0.99999) continue;
            (e.met ??= []).push([t0, t1]);
            (o.met ??= []).push([t0, t1]);
          }
        }
        const own = key(d, fx, fy, fz, t);
        const cell = cells.get(own);
        if (cell) cell.push(e);
        else cells.set(own, [e]);
      }
    }
  });
  const s: Skirts = { positions: [], normals: [], indices: [] };
  // Faces side by side on one line, facing one way (a long wall is cut into many), share a strip.
  const runs = new Map<number, { e: Edge; n: V; met: [number, number][]; on: number[] }[]>();
  const all: { e: Edge; met: [number, number][]; on: number[] }[] = [];
  const near = (a: V, b: V, by: number) => Math.abs(a[0] - b[0]) < by && Math.abs(a[1] - b[1]) < by && Math.abs(a[2] - b[2]) < by;
  for (const e of edges) {
    if (!e.met) continue;
    const n = faces[e.face]!.normal;
    const id = key(e.dir, Math.floor(e.foot[0] / GRID), Math.floor(e.foot[1] / GRID), Math.floor(e.foot[2] / GRID), 0);
    let list = runs.get(id);
    if (!list) runs.set(id, (list = []));
    const run = list.find((r) => near(r.n, n, 1e-4) && near(r.e.dir, e.dir, 1e-4) && near(r.e.out, e.out, 1e-4) && near(r.e.foot, e.foot, NEAR));
    if (run) {
      for (const m of e.met) run.met.push(m);
      run.on.push(e.face);
    } else {
      const made = { e, n, met: e.met, on: [e.face] };
      list.push(made);
      all.push(made);
    }
  }
  for (const { e, met, on } of all) {
    const f = faces[e.face]!;
    met.sort((a, b) => a[0] - b[0]);
    const spans: [number, number][] = [];
    for (const [a, b] of met) {
      const last = spans[spans.length - 1];
      if (last && a <= last[1] + NEAR) last[1] = Math.max(last[1], b);
      else spans.push([a, b]);
    }
    // Wound as the level's meshes wind the face (mapMeshes.ts FaceBuffer: against its corners' order), so the shadow map
    // culls it alike.
    const [p, q, r] = [f.corners[0]!, f.corners[1]!, f.corners[2]!];
    const turn = (a: V, b: V, c: V) => dot(f.normal, [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]);
    const way = turn(p, q, r) > 0;
    for (const [a, b] of spans) {
      const at = (t: number, w: number): V => [e.foot[0] + e.dir[0] * t + e.out[0] * w, e.foot[1] + e.dir[1] * t + e.out[1] * w, e.foot[2] + e.dir[2] * t + e.out[2] * w];
      const { back, from, to } = lapOver(e, on.map((k) => faces[k]!.corners), a, b);
      const quad = [at(from, -back), at(to, -back), at(b, SKIRT), at(a, SKIRT)] as const;
      const i = s.positions.length / 3;
      for (const v of quad) s.positions.push(...v), s.normals.push(...f.normal);
      if (turn(quad[0], quad[1], quad[2]) > 0 === way) s.indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
      else s.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  return s;
}

/** The skirts as a mesh only the shadow map draws (atmosphere.ts sorts it in with the level); null when there are none. `like`: a level mesh, for which winding is its front. */
export function sunSkirtMesh(scene: Scene, faces: readonly RenderFace[], name: string, like: Mesh, ground: Iterable<V> = []): Mesh | null {
  const t = performance.now();
  const s = sunSkirts(faces, ground);
  if (!s.indices.length) return null;
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = s.positions;
  vd.normals = s.normals;
  vd.indices = s.positions.length / 3 > 65535 ? new Uint32Array(s.indices) : s.indices;
  vd.applyToMesh(mesh);
  const front = (like.material as { _getEffectiveOrientation?: (mesh: Mesh) => number } | null)?._getEffectiveOrientation?.(like) ?? 0;
  mesh.material = shadowProxyMaterial(scene, 'cull', front);
  mesh.isPickable = false;
  mesh.layerMask = 0;
  mesh.freezeWorldMatrix();
  // (`ms`: how long they took to find, for the perf tools.)
  mesh.metadata = { shadowOnly: true, ms: performance.now() - t };
  return mesh;
}

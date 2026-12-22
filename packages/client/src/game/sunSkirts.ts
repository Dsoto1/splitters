import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { RenderFace } from '@tiletrigger/shared';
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
 * pulled faces still cross. Only the shadow map gets them (merged into shadowProxy.ts' meshes); what the camera draws
 * and the pull itself are as they were. Only where two faces meet in an inside corner: never past a box's own outer edge,
 * where a strip would stick out and cast.
 */

/** How far a skirt runs on (m): past the most a face is pulled (atmosphere.ts SHADOW_NORMAL_BIAS), with a little over. */
export const SKIRT = 0.02;
/** Two edges this near (m) are the same line: a cut face reaches half a millimetre past its cut (map/faces.ts SEAM). */
const NEAR = 1.2e-3;
const GRID = 0.01;
/** Shorter meetings than this (m) are left. */
const SHORT = 0.01;

type V = readonly [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

interface Edge {
  face: number;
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

/** The skirts of a level's faces (`corners` clockwise from outside), in world space. */
export function sunSkirts(faces: readonly Pick<RenderFace, 'corners' | 'normal'>[]): Skirts {
  const edges: Edge[] = [];
  const cells = new Map<string, Edge[]>();
  const key = (d: V, x: number, y: number, z: number) => `${Math.round(d[0] * 50)},${Math.round(d[1] * 50)},${Math.round(d[2] * 50)}:${x},${y},${z}`;
  // The cells a coordinate may match in: its own, and the next one when it is within NEAR of it.
  const around = (v: number): number[] => {
    const c = Math.floor(v / GRID);
    const r = v - c * GRID;
    return r < NEAR ? [c, c - 1] : r > GRID - NEAR ? [c, c + 1] : [c];
  };
  const meet = (e: Edge, t0: number, t1: number) => void (e.met ??= []).push([t0, t1]);
  faces.forEach((f, face) => {
    // (A ceiling, or anything facing down, never catches the sun.)
    if (f.normal[1] < -0.01) return;
    const n = f.corners.length;
    const c: V = [0, 1, 2].map((i) => f.corners.reduce((s, p) => s + p[i]!, 0) / n) as unknown as V;
    for (let i = 0; i < n; i++) {
      const p = f.corners[i]!;
      const q = f.corners[(i + 1) % n]!;
      let d: V = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const len = Math.hypot(...d);
      if (len < SHORT) continue;
      d = [d[0] / len, d[1] / len, d[2] / len];
      const lead = Math.abs(d[0]) > 1e-3 ? d[0] : Math.abs(d[1]) > 1e-3 ? d[1] : d[2];
      if (lead < 0) d = [-d[0], -d[1], -d[2]];
      const [a, b] = [dot(p, d), dot(q, d)];
      const foot: V = [p[0] - d[0] * a, p[1] - d[1] * a, p[2] - d[2] * a];
      const m = f.normal;
      let out: V = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]];
      if (dot(out, [c[0] - p[0], c[1] - p[1], c[2] - p[2]]) > 0) out = [-out[0], -out[1], -out[2]];
      const e: Edge = { face, dir: d, foot, t0: Math.min(a, b), t1: Math.max(a, b), out, met: null };
      for (const x of around(foot[0]))
        for (const y of around(foot[1]))
          for (const z of around(foot[2]))
            for (const o of cells.get(key(d, x, y, z)) ?? []) {
              if (o.face === face || Math.hypot(o.foot[0] - foot[0], o.foot[1] - foot[1], o.foot[2] - foot[2]) > NEAR || dot(o.dir, d) < 0.99999) continue;
              const [t0, t1] = [Math.max(e.t0, o.t0), Math.min(e.t1, o.t1)];
              if (t1 - t0 < SHORT) continue;
              // An inside corner: each face stands in front of the other.
              if (-dot(o.out, m) < 0.05 || -dot(out, faces[o.face]!.normal) < 0.05) continue;
              meet(e, t0, t1);
              meet(o, t0, t1);
            }
      edges.push(e);
      const own = key(d, Math.floor(foot[0] / GRID), Math.floor(foot[1] / GRID), Math.floor(foot[2] / GRID));
      const cell = cells.get(own);
      if (cell) cell.push(e);
      else cells.set(own, [e]);
    }
  });
  const s: Skirts = { positions: [], normals: [], indices: [] };
  for (const e of edges) {
    if (!e.met) continue;
    const f = faces[e.face]!;
    e.met.sort((a, b) => a[0] - b[0]);
    const spans: [number, number][] = [];
    for (const [a, b] of e.met) {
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
      const quad = [at(a, 0), at(b, 0), at(b, SKIRT), at(a, SKIRT)] as const;
      const i = s.positions.length / 3;
      for (const v of quad) s.positions.push(...v), s.normals.push(...f.normal);
      if (turn(quad[0], quad[1], quad[2]) > 0 === way) s.indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
      else s.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  return s;
}

/** The skirts as a mesh only the shadow map draws (atmosphere.ts sorts it in with the level); null when there are none. `like`: a level mesh, for which winding is its front. */
export function sunSkirtMesh(scene: Scene, faces: readonly RenderFace[], name: string, like: Mesh): Mesh | null {
  const s = sunSkirts(faces);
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
  mesh.metadata = { shadowOnly: true };
  return mesh;
}

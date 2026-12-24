// What a facade drawn from models looks like from any place: the models' own triangles (public/city/facades.glb and the
// packs' own files), each piece placed as the game places it. facadeCorners.test.ts and parapets.test.ts look at them.
import { readFileSync } from 'node:fs';
import { FACADE_FILES, buildFacades, type FacadePiece, type MapDocument } from '../src/index.ts';

export type P3 = readonly [number, number, number];
export type Triangle = readonly [P3, P3, P3];

/** Every facade piece's triangles, as its file has them (each node stands at the origin), by the piece's name. */
export const MESHES = new Map<string, Triangle[]>();
interface Gltf {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { attributes: { POSITION: number }; indices: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
}
for (const file of Object.keys(FACADE_FILES)) {
  const glb = readFileSync(new URL(`../../client/public/${file}`, import.meta.url));
  const json = glb.readUInt32LE(12);
  const { nodes, meshes, accessors, bufferViews } = JSON.parse(glb.subarray(20, 20 + json).toString('utf8')) as Gltf;
  const start = (a: Gltf['accessors'][number]) => 28 + json + (bufferViews[a.bufferView]!.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (const node of nodes) {
    if (node.mesh === undefined) continue;
    MESHES.set(
      node.name,
      meshes[node.mesh]!.primitives.flatMap(({ attributes, indices }) => {
        const p = accessors[attributes.POSITION]!;
        const stride = bufferViews[p.bufferView]!.byteStride ?? 12;
        const point = (i: number): P3 => [0, 4, 8].map((o) => glb.readFloatLE(start(p) + i * stride + o)) as unknown as P3;
        const ix = accessors[indices]!;
        const index = (i: number) => (ix.componentType === 5125 ? glb.readUInt32LE(start(ix) + i * 4) : glb.readUInt16LE(start(ix) + i * 2));
        return Array.from({ length: ix.count / 3 }, (_, t): Triangle => [point(index(t * 3)), point(index(t * 3 + 1)), point(index(t * 3 + 2))]);
      }),
    );
  }
}

/** A map's facades as triangles, each piece placed as the game places it (client game/cityVisuals.ts: turned to face out, x mirrored). */
export function drawn(map: MapDocument, pieces: readonly FacadePiece[] = buildFacades(map)): Triangle[] {
  return pieces.flatMap((f) => {
    const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
    const at = ([x, y, z]: P3): P3 => [f.at[0] - x * f.sx * c + z * s, f.at[1] + y * f.sy, f.at[2] + x * f.sx * s + z * c];
    return MESHES.get(f.piece)!.map(([p, q, r]): Triangle => [at(p), at(q), at(r)]);
  });
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** How far a ray goes until it meets a triangle, from either side of it (the kit's materials are drawn from both). */
export function reach(triangles: readonly Triangle[], from: P3, dir: P3): number {
  let best = Infinity;
  for (const [a, b, c] of triangles) {
    const [e, f] = [sub(b, a), sub(c, a)];
    const p = cross(dir, f);
    const det = dot(e, p);
    if (Math.abs(det) < 1e-9) continue;
    const t = sub(from, a);
    const u = dot(t, p) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(t, e);
    const v = dot(dir, q) / det;
    if (v < 0 || u + v > 1) continue;
    const d = dot(f, q) / det;
    if (d > 0 && d < best) best = d;
  }
  return best;
}
/** The triangles with a corner within `r` of a place. */
export const near = (triangles: readonly Triangle[], [x, , z]: P3, r: number) => triangles.filter((t) => t.some((p) => Math.hypot(p[0] - x, p[2] - z) < r));

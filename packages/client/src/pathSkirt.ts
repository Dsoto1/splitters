import { terrainHeightAt, type TerrainData } from '@tiletrigger/shared';
import type { RibbonMesh } from './underFloors.ts';

/**
 * A walk's or a road's sides go down to the grass (docs/LOOK.md, "No flicker: walks and roads"). Its paving lies a few
 * centimetres over the ground, so that the ground never comes through; from low down one looked in under its edge, at the
 * grass in its shadow: a dark gap along it. So from every edge that only one of its triangles has, a side goes straight
 * down into the ground, in the same mesh, lit as the paving is and with its picture turned over at the edge. Seen from
 * above there is nothing new, and the ribbon itself is the very one it was: its heights, its joins, what hides what.
 */

/** A side ends this far in the ground (m), so that no hair of light is left under it. */
const INTO = 0.004;
/** For each metre down a side shows this much of the paving's picture: about as squeezed as the paving beside it, seen from low down. */
const PICTURE = 3;
/** An edge this near to the ground (m) needs none; one this far over it doesn't lie on it (a tunnel's mouth). */
const LOW = 0.002;
const HIGH = 0.3;

/** The ribbon (its triangles facing up) with its sides. */
export function withSides(ribbon: RibbonMesh, terrain: TerrainData): RibbonMesh {
  const { positions: p, normals: n, uvs, indices } = ribbon;
  const count = p.length / 3;
  // Corners in one place are one (a ribbon's rows have their points twice).
  const places = new Map<string, number>();
  const place = new Int32Array(count);
  for (let v = 0; v < count; v++) {
    const key = `${p[v * 3]},${p[v * 3 + 1]},${p[v * 3 + 2]}`;
    const at = places.get(key) ?? v;
    if (at === v) places.set(key, v);
    place[v] = at;
  }
  // The edges only one triangle has: its corners as that one goes round, and its third.
  const edges = new Map<number, [number, number, number] | null>();
  for (let i = 0; i < indices.length; i += 3) {
    if (Math.abs(area(p, indices[i]!, indices[i + 1]!, indices[i + 2]!)) < 1e-9) continue;
    for (let k = 0; k < 3; k++) {
      const [a, b, c] = [indices[i + k]!, indices[i + ((k + 1) % 3)]!, indices[i + ((k + 2) % 3)]!];
      const [u, w] = [place[a]!, place[b]!];
      if (u === w) continue;
      const key = Math.min(u, w) * count + Math.max(u, w);
      edges.set(key, edges.has(key) ? null : [a, b, c]);
    }
  }
  const out: RibbonMesh = { positions: p.slice(), normals: n.slice(), uvs: uvs.slice(), indices: indices.slice() };
  /** How far a corner's side goes down (0: none, it doesn't lie on the ground). */
  const deep = (v: number): number => {
    const over = p[v * 3 + 1]! - (terrainHeightAt(terrain, p[v * 3]!, p[v * 3 + 2]!) ?? Infinity);
    return over > LOW && over < HIGH ? over + INTO : 0;
  };
  for (const e of edges.values()) {
    if (!e) continue;
    const [a, b, c] = e;
    const [da, db] = [deep(a), deep(b)];
    if (!da || !db) continue;
    const base = out.positions.length / 3;
    const whole = area(p, a, b, c);
    const [ax, az, bx, bz, cx, cz] = [p[a * 3]!, p[a * 3 + 2]!, p[b * 3]!, p[b * 3 + 2]!, p[c * 3]!, p[c * 3 + 2]!];
    const long = (Math.hypot(bx - ax, bz - az) * Math.sign(whole)) / PICTURE;
    const [inX, inZ] = [(az - bz) / long, (bx - ax) / long];
    for (const [v, down] of [[a, 0], [b, 0], [b, db], [a, da]] as const) {
      out.positions.push(p[v * 3]!, p[v * 3 + 1]! - down, p[v * 3 + 2]!);
      out.normals.push(n[v * 3]!, n[v * 3 + 1]!, n[v * 3 + 2]!);
      // (As far in as PICTURE says: that place of the triangle's picture, by its three corners' shares.)
      const [x, z] = [p[v * 3]! + inX * down, p[v * 3 + 2]! + inZ * down];
      const wa = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / whole;
      const wb = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / whole;
      for (const k of [0, 1]) out.uvs.push(down ? wa * uvs[a * 2 + k]! + wb * uvs[b * 2 + k]! + (1 - wa - wb) * uvs[c * 2 + k]! : uvs[v * 2 + k]!);
    }
    // (Going round so that it faces out, as the ribbon's own go round to face up.)
    out.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  return out;
}

/** Twice a triangle's area seen from above, by which way it goes round. */
const area = (p: ArrayLike<number>, a: number, b: number, c: number): number =>
  (p[b * 3]! - p[a * 3]!) * (p[c * 3 + 2]! - p[a * 3 + 2]!) - (p[c * 3]! - p[a * 3]!) * (p[b * 3 + 2]! - p[a * 3 + 2]!);

/** How many of a ribbon's triangles lie: without its sides, whose few and small ones don't decide how paths are put together (pathMeshes.ts `PATH_LIGHT_TRIANGLES`). */
export function lyingTriangles(p: ArrayLike<number>, indices: ArrayLike<number>): number {
  let n = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    // (A side's triangle has two of its corners one over the other.)
    const over = (u: number, w: number) => p[u * 3] === p[w * 3] && p[u * 3 + 2] === p[w * 3 + 2] && p[u * 3 + 1] !== p[w * 3 + 1];
    if (!over(a, b) && !over(b, c) && !over(c, a)) n++;
  }
  return n;
}

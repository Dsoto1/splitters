import { buildMapDecor, coreMaterials, faceSlot, isDrawnBox, resolveSurface, styleKey, vertexY, visibleFaces, type Curve, type MapDocument, type RenderFace, type ResolvedStyle, type TilePlacement, type WorldBox } from '@tiletrigger/shared';
import { sunSkirts } from './game/sunSkirts.ts';

/**
 * The level as numbers: every mesh of its boxes, and the strips that keep the sun out at its corners (game/sunSkirts.ts),
 * without the engine that draws them. So MapMaker's check can work them out on its own core (editor/mapTestWorkerCore.ts)
 * and hand them to a Test of that very map (handLevel); a match draws from them (mapMeshes.ts), or works them out itself
 * where none were handed over. On St. Jasper's that was up to a second of a Test's start, on the page
 * (docs/perf/2026-12-24-test-start.md).
 */

/** Vertices as a mesh takes them. */
export interface FaceArrays {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/** One mesh of the level: every face drawn in one material with one tint. */
export interface LevelPart extends FaceArrays {
  material: string;
  tint: string | null;
}

/** The strips, drawn into the shadow map alone: nothing on them. */
export type SkirtArrays = Omit<FaceArrays, 'uvs'>;

export interface LevelDrawing {
  parts: LevelPart[];
  /** Null: not asked for (nothing casts a shadow on Low). */
  skirts: SkirtArrays | null;
}

/**
 * The vertices of a list of faces, written straight into arrays of the right size: MapMaker makes the meshes an edit
 * touched again (a hundred of them after a structure's Save), and lists grown a number at a time took several times as long
 * and left as much again for the next garbage collection. UVs in world metres times `uvScale`; `wrap`: upright faces lay
 * the texture along x + z, unbroken round corners (MaterialDefinition.wrap).
 */
export function faceArrays(faces: readonly RenderFace[], uvScale: number, wrap = false): FaceArrays {
  let n = 0;
  for (const f of faces) n += f.corners.length;
  const positions = new Float32Array(n * 3);
  const normals = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  const indices = new Uint32Array((n - 2 * faces.length) * 3);
  let v = 0;
  let o = 0;
  for (const face of faces) {
    const { corners, normal: own, flat, flatNormal: fn, lit } = face;
    const round = face.curve ? roundFace(face, face.curve, 1 / uvScale, wrap) : null;
    const normal = lit ?? own;
    const base = v;
    for (let i = 0; i < corners.length; i++, v++) {
      const c = corners[i]!;
      const f = flat[i]!;
      positions[v * 3] = c[0];
      positions[v * 3 + 1] = c[1];
      positions[v * 3 + 2] = c[2];
      normals[v * 3] = normal[0];
      normals[v * 3 + 1] = normal[1];
      normals[v * 3 + 2] = normal[2];
      uvs[v * 2] = (wrap && fn[1] === 0 ? f[0] + f[2] : fn[0] !== 0 ? f[2] : f[0]) * uvScale;
      uvs[v * 2 + 1] = (fn[1] !== 0 ? f[2] : f[1]) * uvScale;
      if (round) {
        const p = round(c);
        normals[v * 3] = p.n[0];
        normals[v * 3 + 1] = p.n[1];
        normals[v * 3 + 2] = p.n[2];
        uvs[v * 2] = p.u * uvScale;
        uvs[v * 2 + 1] = p.v * uvScale;
      }
    }
    for (let k = 1; k < corners.length - 1; k++) {
      indices[o++] = base;
      indices[o++] = base + k + 1;
      indices[o++] = base + k;
    }
  }
  return { positions, normals, uvs, indices };
}

/** How far a texture may be stretched or squeezed round a curve to end where the straight wall after it begins. */
const ROUND_STRETCH = 0.25;

/**
 * A curved wall's pieces drawn as one round face: at each corner the light falls as on the round itself, and the texture is
 * laid by the angle there, so it runs on over the joints (laid piece by piece as before, every piece began it again: bands
 * of the same stones, and a step of light at every joint). It starts where the straight wall before the curve ends, and is
 * stretched by up to a quarter to end where the next one begins: `scale`, the metres after which it repeats. Null: the
 * flat end of a piece, at an opening.
 */
function roundFace(face: RenderFace, curve: Curve, scale: number, wrap: boolean): ((p: readonly number[]) => { n: readonly [number, number, number]; u: number; v: number }) | null {
  const [cx, cz] = curve.centre;
  const [a0, a1] = curve.angles;
  const middle = (a0 + a1) / 2;
  const at = (p: readonly number[]): number => {
    const d = Math.atan2(p[2]! - cz, p[0]! - cx) - middle;
    return middle + d - 2 * Math.PI * Math.round(d / (2 * Math.PI));
  };
  const n = face.normal;
  const upright = Math.abs(n[1]) < 0.5;
  const first = face.corners[0]!;
  const mid = face.corners.reduce((s, p) => s + at(p), 0) / face.corners.length;
  const side = n[0] * Math.cos(mid) + n[2] * Math.sin(mid);
  if (upright && Math.abs(side) < 0.7) return null;
  const r = upright ? Math.abs(n[0] * (first[0] - cx) + n[2] * (first[2] - cz)) / curve.flat : Math.hypot(first[0] - cx, first[2] - cz);
  // Where the texture of a straight wall is at one end of the curve, and which way it runs as the angle grows.
  const end = (a: number): { u: number; way: number } => {
    const [x, z] = [Math.cos(a), Math.sin(a)];
    if (upright && wrap) return { u: cx + r * x + cz + r * z, way: z < x ? 1 : -1 };
    return Math.abs(x) > Math.abs(z) ? { u: cz + r * z, way: x < 0 ? -1 : 1 } : { u: cx + r * x, way: z < 0 ? 1 : -1 };
  };
  const [from, to] = [end(a0), end(a1)];
  const long = r * (a1 - a0);
  let run = from.way * long;
  let off = ROUND_STRETCH * Math.abs(long);
  if (upright) {
    for (const way of [from.way, to.way]) {
      const gap = to.u - from.u;
      const u = gap + scale * Math.round((way * long - gap) / scale);
      if (Math.abs(u - way * long) < off - 1e-6) [run, off] = [u, Math.abs(u - way * long)];
    }
  }
  const across = Math.abs(Math.cos(a0)) > Math.abs(Math.sin(a0));
  return (p) => {
    const a = at(p);
    const u = from.u + (run * (a - a0)) / (a1 - a0);
    if (upright) return { n: [Math.cos(a) * Math.sign(side), 0, Math.sin(a) * Math.sign(side)], u, v: p[1]! };
    const d = Math.hypot(p[0]! - cx, p[2]! - cz);
    return across ? { n, u: cx + d * Math.sign(Math.cos(a0)), v: u } : { n, u, v: cz + d * Math.sign(Math.sin(a0)) };
  };
}

/** What a face is drawn in: a free block's own material on every face, else what its tile or the map's theme says. */
export function faceStyle(doc: MapDocument, tile: TilePlacement | undefined, box: WorldBox, normal: RenderFace['normal']): ResolvedStyle {
  const own = box.surface ? coreMaterials.get(box.surface.material) : undefined;
  return own ? { material: own, tint: box.surface!.tint } : resolveSurface(doc, tile, faceSlot(box, normal));
}

/** The terrain's vertices, in world space (none without terrain). */
function* groundPoints(doc: MapDocument): Iterable<[number, number, number]> {
  const t = doc.terrain;
  if (!t) return;
  for (let j = 0; j < t.rows; j++) for (let i = 0; i < t.cols; i++) yield [t.origin[0] + i * t.spacing, vertexY(t, i, j), t.origin[1] + j * t.spacing];
}

/** The boxes a level is drawn from: the map's, and their trim (baseboards, cornices, frames), which never collides. `apart`: those drawn elsewhere. */
export function levelBoxes(doc: MapDocument, boxes: readonly WorldBox[], apart?: (b: WorldBox) => boolean): WorldBox[] {
  const all = [...boxes, ...buildMapDecor(doc)];
  return apart ? all.filter((b) => !apart(b)) : all;
}

/** Play's breakable walls are drawn apart, so they can go (game/breakWallVisuals.ts): which boxes those are, for a map that has some. */
export const breakableApart = (walls: readonly unknown[]): ((b: WorldBox) => boolean) | undefined => (walls.length ? (b) => b.breakWall !== undefined : undefined);

/** `boxes` drawn as `doc` styles them. `faces`: theirs, already worked out. `sun`: with the strips for its shadows. */
export function drawLevel(doc: MapDocument, boxes: readonly WorldBox[], faces: readonly RenderFace[] = visibleFaces(boxes), sun = true): LevelDrawing {
  const tiles = new Map(doc.classicStructure.tiles.map((t) => [t.id, t]));
  const groups = new Map<string, { style: ResolvedStyle; faces: RenderFace[] }>();
  for (const f of faces) {
    const b = boxes[f.box]!;
    const style = faceStyle(doc, tiles.get(b.sourceId), b, f.normal);
    const key = styleKey(style);
    const g = groups.get(key);
    if (g) g.faces.push(f);
    else groups.set(key, { style, faces: [f] });
  }
  const parts: LevelPart[] = [];
  for (const { style, faces } of groups.values()) parts.push({ material: style.material.id, tint: style.tint ?? null, ...faceArrays(faces, 1 / style.material.scale, style.material.wrap) });
  return { parts, skirts: sun ? skirtsOf([...groups.values()].flatMap((g) => g.faces), doc) : null };
}

function skirtsOf(faces: readonly RenderFace[], doc: MapDocument): SkirtArrays {
  const s = sunSkirts(faces, groundPoints(doc));
  return { positions: new Float32Array(s.positions), normals: new Float32Array(s.normals), indices: new Uint32Array(s.indices) };
}

/**
 * What a level is drawn from, as a number: its drawn boxes, what they and their tiles are painted, and the lie of the land
 * under them. The same map gives the same on every thread, so a drawing with this print is of this map.
 */
export function levelPrint(doc: MapDocument, boxes: readonly WorldBox[]): number {
  let h = 17;
  const mix = (v: number) => void (h = Math.imul(h ^ v, 0x9e3779b1) ^ (h >>> 15));
  /** A length (m) or an angle. */
  const at = (v = 0) => mix(Math.round(v * 1e5));
  // (Few words, many boxes: each is read once, and is its number from then on.)
  const words = new Map<string, number>();
  const say = (s: string | null | undefined) => {
    if (!s) return mix(0);
    let n = words.get(s);
    if (n === undefined) {
      words.set(s, (n = words.size + 1));
      for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i));
    }
    mix(n);
  };
  for (const b of boxes) {
    if (!isDrawnBox(b)) continue;
    say(b.sourceId), say(b.kind), say(b.paint), say(b.surface?.material), say(b.surface?.tint), mix(b.roof ? 1 : 0);
    b.min.forEach(at), b.max.forEach(at), at(b.yaw), at(b.pitch), at(b.roll), at(b.tex);
    b.texOrigin?.forEach(at), at(b.texStretch);
    b.lit?.forEach(at);
    b.curve?.centre.forEach(at), b.curve?.angles.forEach(at);
    for (const c of b.cuts ?? []) c.at.forEach(at), c.n.forEach(at);
  }
  say(doc.classicStructure.theme);
  for (const { id, surfaces } of doc.classicStructure.tiles) {
    // (In one order: a map that was saved and read again has its slots in the schema's.)
    const painted = Object.entries(surfaces ?? {}).filter(([, s]) => s).sort(([a], [b]) => (a < b ? -1 : 1));
    if (painted.length) say(id);
    for (const [slot, s] of painted) say(slot), say(s!.material), say(s!.tint);
  }
  const t = doc.terrain;
  if (t) {
    for (const v of [t.origin[0], t.origin[1], t.cols, t.rows, t.spacing, t.baseY]) at(v);
    for (let i = 0; i < t.heights.length; i++) mix(t.heights[i]!);
  }
  return h >>> 0;
}

/** The arrays of a drawing, to hand them to another thread without a copy. */
export const levelBuffers = (level: LevelDrawing): ArrayBuffer[] =>
  [...level.parts, ...(level.skirts ? [level.skirts] : [])].flatMap((p) => Object.values(p).flatMap((a) => (ArrayBuffer.isView(a) ? [a.buffer as ArrayBuffer] : [])));

/** The drawing MapMaker's check made of the map it is about to test, with its print. */
let handed: { print: number; level: LevelDrawing } | null = null;

/** Leave (or with null, drop) a drawing for the match about to start. */
export function handLevel(of: { print: number; level: LevelDrawing } | null): void {
  handed = of;
}

/** The drawing left for `doc` and these boxes, once; one of another map stays for whom it is meant. */
export function takeLevel(doc: MapDocument, boxes: readonly WorldBox[]): LevelDrawing | null {
  if (!handed || handed.print !== levelPrint(doc, boxes)) return null;
  const { level } = handed;
  handed = null;
  return level;
}

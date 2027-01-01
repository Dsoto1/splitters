import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { LAWN, LAWN_SCALE, lawnAt, lawnColour, ragged } from './groundGrass.ts';
import { TERRAIN_MATERIALS, TERRAIN_SURFACES, cellGround, groundStyle, cutGroundPolygon, mapGroundBores, type GroundCut, type P3, axisFaces, boxQuat, quatRotate, coreMaterials, coreThemes, vertexY, yawXZ, resolveSurface, styleKey, type MapDocument, type MaterialDefinition, type ResolvedStyle, type RenderFace, type TilePlacement, type WorldBox, visibleFaces, facesFromHanded, LEVEL_DEPTH_BIAS } from '@tiletrigger/shared';
import { materialPixels, patternSize } from './materials/patterns.ts';
import { versioned } from './assetUrl.ts';
import { jpegPixels, mergeLevel, readWorld, type MergeSource } from './levelMerge.ts';
import { shadeAside, type Shaded, type ShadeTask } from './bakedShade.ts';
import { hollowLayer, lookName, surfaceLook } from './surfaceLook.ts';
import { drawLevel, faceArrays, faceStyle, levelBoxes, takeLevel, type FaceArrays } from './levelDrawing.ts';
import { sunSkirtMesh } from './game/sunSkirtMesh.ts';
import { perfOn } from './game/perfSwitches.ts';

/**
 * The level is drawn a hair behind whatever lies in its planes (docs/LOOK.md, "No flicker: props"): a rug's cloth on a
 * floor, the bottom board of open shelving, a crate's double-sided base, a sign flush with a wall. Those faces share a
 * plane with the floor or wall and fought it (the texture flicker), worst on a phone's depth buffer; with this depth
 * bias (polygon offset, in depth-buffer steps) the prop always wins, at any range. Level faces never share a plane with
 * each other (visibleFaces), so the bias changes nothing else.
 */
export function levelDepthBias(mat: { zOffset: number; zOffsetUnits: number }): void {
  mat.zOffset = LEVEL_DEPTH_BIAS.factor;
  mat.zOffsetUnits = LEVEL_DEPTH_BIAS.units;
}

/** Faces of a box: corners (clockwise from outside), outward normal, and the same before any turn (texture coordinates are laid out on those). */
type Face = [corners: number[][], normal: readonly [number, number, number], flat: number[][], flatNormal: readonly [number, number, number]];
function boxFaces(b: WorldBox): Face[] {
  const faces = axisFaces(b.min, b.max);
  if (b.pitch || b.roll) {
    // Pitched blocks (ramps, roofs): turn and tilt about the box centre.
    const q = boxQuat(b.yaw, b.pitch, b.roll);
    const cx = (b.min[0] + b.max[0]) / 2;
    const cy = (b.min[1] + b.max[1]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const tilt = (p: number[]) => {
      const [x, y, z] = quatRotate(q, p[0]! - cx, p[1]! - cy, p[2]! - cz);
      return [cx + x, cy + y, cz + z];
    };
    return faces.map(([c, n]) => [c.map(tilt), quatRotate(q, n[0], n[1], n[2]), c, n]);
  }
  if (!b.yaw) return faces.map(([c, n]) => [c, n, c, n]);
  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  const turn = (p: number[]) => {
    const [x, z] = yawXZ(p[0]! - cx, p[2]! - cz, b.yaw!);
    return [cx + x, p[1]!, cz + z];
  };
  return faces.map(([c, n]) => {
    const [nx, nz] = yawXZ(n[0], n[2], b.yaw!);
    return [c.map(turn), [nx, n[1], nz], c, n];
  });
}

class FaceBuffer {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  indices: number[] = [];

  /** Add one face (a convex polygon) with UVs in world metres divided by the material's repeat size. */
  /** `flat`/`fn`: the face before any turn, whose two axes perpendicular to the normal lay out the texture. */
  /** `wrap`: upright faces lay the texture along x + z, unbroken round corners (MaterialDefinition.wrap). */
  add(corners: number[][], n: readonly [number, number, number], uvScale: number, flat: number[][] = corners, fn: readonly [number, number, number] = n, wrap = false): void {
    const base = this.positions.length / 3;
    corners.forEach((c, i) => {
      const f = flat[i]!;
      this.positions.push(c[0]!, c[1]!, c[2]!);
      this.normals.push(n[0], n[1], n[2]);
      const u = wrap && fn[1] === 0 ? f[0]! + f[2]! : fn[0] !== 0 ? f[2]! : f[0]!;
      const v = fn[1] !== 0 ? f[2]! : f[1]!;
      this.uvs.push(u * uvScale, v * uvScale);
    });
    // A fan: faces are convex (rectangles, or pieces of one cut by a turned box).
    for (let k = 1; k < corners.length - 1; k++) this.indices.push(base, base + k + 1, base + k);
  }

  toVertexData(): VertexData {
    const vd = new VertexData();
    vd.positions = this.positions;
    vd.normals = this.normals;
    vd.uvs = this.uvs;
    vd.indices = this.indices;
    return vd;
  }
}

/** Plain vertex data for a set of boxes (ghost previews, outlines). */
export function boxVertexData(boxes: readonly WorldBox[]): VertexData {
  const buf = new FaceBuffer();
  for (const b of boxes) for (const [corners, n, flat, fn] of boxFaces(b)) buf.add(corners, n, 0.5, flat, fn);
  return buf.toVertexData();
}

/** A library material with a tint as a look (null: the theme's solids). */
const surfaceStyle = (doc: MapDocument, material: string | null, tint: string | null): ResolvedStyle => {
  const def = material ? coreMaterials.get(material) : undefined;
  return def ? { material: def, tint } : resolveSurface(doc, undefined, 'solids');
};

/**
 * Builds painted map meshes: every box face is assigned its tile's surface
 * style (override or theme default), and faces sharing a style merge into one
 * mesh, so draw calls scale with the number of distinct looks, not tiles.
 * Textures and materials are cached per scene.
 */
/**
 * How the terrain sorts its grounds (map format v45: a cell is the base or a painted ground, terrain.ts cellGround):
 * one number a drawn material, the old layer's index for the eight grounds the terrain had before v45 (so their meshes,
 * names and the soft borders' order are as they were), past them the material's palette index. With its mesh name.
 */
const OLD_LAYER_SURFACES: readonly string[] = TERRAIN_MATERIALS.map((m) => TERRAIN_SURFACES[m]);
const groundKeys = new Map<string, { key: number; name: string; style: ResolvedStyle }>();
function groundDraw(id: string): { key: number; name: string; style: ResolvedStyle } {
  let g = groundKeys.get(id);
  if (!g) {
    // groundStyle: the material and its ground tint (Gravel's photo is near white in daylight, so it is darkened).
    const style = groundStyle(id);
    const old = OLD_LAYER_SURFACES.indexOf(style.material.id);
    g = old >= 0 ? { key: old, name: TERRAIN_MATERIALS[old]!, style } : { key: TERRAIN_MATERIALS.length + coreMaterials.all().findIndex((m) => m.id === style.material.id), name: style.material.id, style };
    groundKeys.set(id, g);
  }
  return g;
}

/** Each cell's draw key (groundDraw), worked out once per ground index. */
function cellDrawKeys(t: NonNullable<MapDocument['terrain']>): Int32Array {
  const byIndex = new Map<number, number>();
  const out = new Int32Array(t.materials.length);
  for (let i = 0; i < out.length; i++) {
    const m = t.materials[i]!;
    let k = byIndex.get(m);
    if (k === undefined) byIndex.set(m, (k = groundDraw(cellGround(t, i)).key));
    out[i] = k;
  }
  return out;
}

/** The ground drawn for a draw key. */
function keyGround(t: NonNullable<MapDocument['terrain']>, keys: Int32Array, key: number): { name: string; style: ResolvedStyle } {
  const i = keys.indexOf(key);
  return groundDraw(cellGround(t, Math.max(0, i)));
}

/**
 * Soft paint borders (buildTerrainBlend): how fast a paint fades past its border (1: over a whole cell each way;
 * 1.5: over two thirds of one. Owner, 2026-11-10: a whole cell was "a tad too soft"), and how finely a border cell
 * is cut so the fade can end inside it (BLEND_CUTS / (2 × BLEND_SHARPNESS) must be a whole number of cuts).
 */
const BLEND_SHARPNESS = 1.5;
/** Under every other see-through thing in the order they are drawn in (a draw key, added to this, stays under -1). */
const BORDERS_FIRST = -10000;
const BLEND_CUTS = 3;
/** How far a border wanders on a lawn (a share of the cover, at the most). */
const BLEND_RAGGED = 0.7;

/** MapMaker's level meshes are cut into ground squares this wide (m), so an edit rebuilds only the squares it touched. */
const KEEP_SQUARE = 48;

/** What a face is styled as (its mesh's key: style and ground square) and adds to its mesh's signature. */
interface FaceInfo {
  key: string;
  style: ResolvedStyle;
  a: number;
  c: number;
}

/** One box mesh's faces, style and signature (the sums of its faces' two numbers). */
interface BoxGroup {
  style: ResolvedStyle;
  faces: RenderFace[];
  h1: number;
  h2: number;
}

/**
 * What buildTerrain keeps for patchTerrainHeights (MapStyler.terrainKeep): the terrain drawn, its heights and normals by
 * vertex, and each mesh's arrays. Kept, a ground's mesh has a square for every one of its cells, those a cut goes through
 * too (their triangles shut, nothing drawn), and what is left of those is drawn apart (`pieces`): a cut that comes or
 * goes (a structure's basement, a buried tunnel) then opens and shuts squares and draws a few dozen cells' pieces, not
 * the whole ground.
 */
interface TerrainKept {
  t: NonNullable<MapDocument['terrain']>;
  name: string;
  hy: Float32Array;
  nrm: Float32Array;
  /** Each cell's ground (cellDrawKeys). */
  keys: Int32Array;
  /** The buried tunnels' and basements' cuts the ground was drawn with, and the cells their footprints touch (cellsUnderCuts). */
  cuts: string;
  under: ReadonlyMap<number, readonly GroundCut[]>;
  /** A mesh a ground: its cells in the order of its squares. */
  ground: (KeptMesh & { cells: readonly number[] })[];
  /** The soft paint borders: `list` is each cell's column and row. */
  blend: (KeptMesh & { list: readonly number[] })[];
  /** What is left of the cells the cuts go through, a mesh a ground. */
  pieces: Mesh[];
  /** The looks lent to the grounds whose own wasn't ready (standIn), by draw key. */
  lent: Map<number, Material>;
  /** Some mesh's bounds were grown with room to spare (growBounds): the next exact patch works them out again. */
  roomy: boolean;
}

/** One kept ground mesh's arrays (the mesh's own), and where each cell's square is in it (worked out when a cut first asks). */
interface KeptMesh {
  mesh: Mesh;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  squareOf?: Map<number, number>;
}

/** Two of a terrain's fields hold the same (arrays by their items, the rest by their JSON). */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const list = (v: unknown): v is ArrayLike<unknown> => Array.isArray(v) || ArrayBuffer.isView(v);
  if (list(a) && list(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !(typeof a[i] === 'object' && sameValue(a[i], b[i]))) return false;
    return true;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Vertices a terrain mesh's upload may run on over unchanged ones, rather than start another (a stroke's rows go up as one run). */
const UPLOAD_GAP = 2048;

/** The runs of vertices changed in a mesh's arrays, joined where little lies between them. */
class VertexRuns {
  readonly runs: [first: number, last: number][] = [];
  add(first: number, last: number): void {
    const r = this.runs[this.runs.length - 1];
    if (r && first - r[1] <= UPLOAD_GAP) r[1] = last;
    else this.runs.push([first, last]);
  }
}

/**
 * Send a terrain mesh's changed vertices (changed in its kept arrays, which are the mesh's own) to the graphics card:
 * those runs alone, not the whole mesh. Whether there were any.
 */
function sendVertices(g: KeptMesh, { runs }: VertexRuns): boolean {
  if (!runs.length) return false;
  // (Straight to the engine: the buffers keep the arrays they were made from, which already hold the change.)
  const engine = g.mesh.getEngine();
  for (const [kind, data] of [[VertexBuffer.PositionKind, g.positions], [VertexBuffer.NormalKind, g.normals]] as const) {
    const buffer = g.mesh.getVertexBuffer(kind)?.getBuffer();
    if (!buffer) continue;
    for (const [first, last] of runs) engine.updateDynamicVertexBuffer(buffer, data.subarray(first * 3, (last + 1) * 3), first * 3 * Float32Array.BYTES_PER_ELEMENT);
  }
  return true;
}

/**
 * A terrain mesh's bounds grown where the ground left them (`yMin`, `yMax`: the changed heights), with room to spare so
 * a stroke rarely grows them twice; true when they grew (the patch after the stroke makes them exact).
 */
function growBounds(g: KeptMesh, yMin: number, yMax: number): boolean {
  const box = g.mesh.getBoundingInfo().boundingBox;
  if (yMin >= box.minimum.y && yMax <= box.maximum.y) return false;
  const min = box.minimum.clone();
  const max = box.maximum.clone();
  if (yMin < min.y) min.y = yMin - TERRAIN_BOUNDS_ROOM;
  if (yMax > max.y) max.y = yMax + TERRAIN_BOUNDS_ROOM;
  g.mesh.setBoundingInfo(new BoundingInfo(min, max));
  return true;
}
/** How far past a sculpted height a terrain mesh's bounds are grown (m). */
const TERRAIN_BOUNDS_ROOM = 8;

/** A cell's square in a kept mesh: its two triangles (wound to face up, the collision mesh's diagonal 00-11), or shut (nothing drawn). */
function setSquare(indices: Uint32Array, square: number, open: boolean): void {
  const at = square * 6;
  const base = square * 4;
  indices[at] = base;
  indices[at + 1] = open ? base + 1 : base;
  indices[at + 2] = open ? base + 2 : base;
  indices[at + 3] = base;
  indices[at + 4] = open ? base + 2 : base;
  indices[at + 5] = open ? base + 3 : base;
}

/** The same for a soft border's cell (BLEND_CUTS × BLEND_CUTS squares, the ground's diagonal and winding in each). */
function setBlendSquare(indices: Uint32Array, square: number, open: boolean): void {
  const N = BLEND_CUTS;
  const side = N + 1;
  const first = square * side * side;
  let o = square * N * N * 6;
  for (let b = 0; b < N; b++) {
    for (let a = 0; a < N; a++) {
      const p = open ? first + b * side + a : first;
      indices[o++] = p;
      indices[o++] = open ? p + 1 : p;
      indices[o++] = open ? p + side + 1 : p;
      indices[o++] = p;
      indices[o++] = open ? p + side + 1 : p;
      indices[o++] = open ? p + side : p;
    }
  }
}

/** The drawn cells (row × drawn columns + column) the cuts' footprints touch, each with its cuts (`ci`, `ri`: the vertex columns and rows drawn). */
function cellsUnderCuts(t: NonNullable<MapDocument['terrain']>, cuts: readonly GroundCut[], ci: readonly number[], ri: readonly number[]): Map<number, GroundCut[]> {
  const s = t.spacing;
  const dc = ci.length - 1;
  const cutBy = new Map<number, GroundCut[]>();
  const firstPast = (list: readonly number[], v: number) => {
    let i = 0;
    while (i < list.length - 1 && list[i + 1]! <= v) i++;
    return i;
  };
  for (const cut of cuts) {
    const fx0 = (cut.min[0] - t.origin[0]) / s;
    const fx1 = (cut.max[0] - t.origin[0]) / s;
    const fz0 = (cut.min[2] - t.origin[1]) / s;
    const fz1 = (cut.max[2] - t.origin[1]) / s;
    if (fx1 <= 0 || fz1 <= 0 || fx0 >= t.cols - 1 || fz0 >= t.rows - 1) continue;
    const c1 = Math.min(dc - 1, firstPast(ci, Math.ceil(fx1) - 1));
    const r1 = Math.min(ri.length - 2, firstPast(ri, Math.ceil(fz1) - 1));
    for (let r = firstPast(ri, Math.max(0, Math.floor(fz0))); r <= r1; r++) {
      for (let c = firstPast(ci, Math.max(0, Math.floor(fx0))); c <= c1; c++) {
        const list = cutBy.get(r * dc + c);
        if (list) list.push(cut);
        else cutBy.set(r * dc + c, [cut]);
      }
    }
  }
  return cutBy;
}

/** The pieces left of cut cells: vertices of their own (a mesh's, or after a mesh's whole cells). */
interface CutPieces {
  pos: number[];
  nrm: number[];
  idx: number[];
}

/**
 * What `cuts` leave of a drawn cell (its vertex columns `c0` to `c1` and rows `r0` to `r1`), added to `out` as pieces of
 * its two triangles; false, and nothing added, where they pass it by and it is drawn whole.
 */
function cutCell(t: NonNullable<MapDocument['terrain']>, hy: Float32Array, nrm: Float32Array, c0: number, c1: number, r0: number, r1: number, cuts: readonly GroundCut[], out: () => CutPieces): boolean {
  const cols = t.cols;
  const s = t.spacing;
  const x0 = t.origin[0] + c0 * s;
  const z0 = t.origin[1] + r0 * s;
  const x1 = t.origin[0] + c1 * s;
  const z1 = t.origin[1] + r1 * s;
  const p00: P3 = [x0, hy[r0 * cols + c0]!, z0];
  const p10: P3 = [x1, hy[r0 * cols + c1]!, z0];
  const p01: P3 = [x0, hy[r1 * cols + c0]!, z1];
  const p11: P3 = [x1, hy[r1 * cols + c1]!, z1];
  // The collision mesh's two triangles (terrain.ts terrainTriangles), wound to face up here.
  const ta: P3[] = [p00, p11, p01];
  const tb: P3[] = [p00, p10, p11];
  const pa = cutGroundPolygon(ta, cuts);
  const pb = cutGroundPolygon(tb, cuts);
  if (pa.length === 1 && pa[0] === ta && pb.length === 1 && pb[0] === tb) return false;
  const { pos, nrm: normals, idx } = out();
  const n4 = [r0 * cols + c0, r0 * cols + c1, r1 * cols + c0, r1 * cols + c1];
  for (const poly of [...pa, ...pb]) {
    const first = pos.length / 3;
    for (const p of poly) {
      pos.push(p[0], p[1], p[2]);
      const u = (p[0] - x0) / (x1 - x0);
      const v = (p[2] - z0) / (z1 - z0);
      for (let d = 0; d < 3; d++) normals.push(nrm[n4[0]! * 3 + d]! * (1 - u) * (1 - v) + nrm[n4[1]! * 3 + d]! * u * (1 - v) + nrm[n4[2]! * 3 + d]! * (1 - u) * v + nrm[n4[3]! * 3 + d]! * u * v);
    }
    for (let j = 1; j < poly.length - 1; j++) idx.push(first, first + j, first + j + 1);
  }
  return true;
}

/**
 * The heights and normals of one soft-border cell's vertices (BLEND_CUTS × BLEND_CUTS squares, from `first`): on the
 * ground's own two triangles (its diagonal runs 00-11), not the curved sheet between the corners.
 */
function blendCellSurface(positions: Float32Array, normals: Float32Array, first: number, hy: Float32Array, nrm: Float32Array, v00: number, v10: number, v01: number, v11: number): void {
  const N = BLEND_CUTS;
  for (let b = 0; b <= N; b++) {
    for (let a = 0; a <= N; a++) {
      const u = a / N;
      const v = b / N;
      const at = first + b * (N + 1) + a;
      positions[at * 3 + 1] = u >= v ? hy[v00]! + u * (hy[v10]! - hy[v00]!) + v * (hy[v11]! - hy[v10]!) : hy[v00]! + u * (hy[v11]! - hy[v01]!) + v * (hy[v01]! - hy[v00]!);
      for (let d = 0; d < 3; d++) normals[at * 3 + d] = nrm[v00 * 3 + d]! * (1 - u) * (1 - v) + nrm[v10 * 3 + d]! * u * (1 - v) + nrm[v01 * 3 + d]! * (1 - u) * v + nrm[v11 * 3 + d]! * u * v;
    }
  }
}

export class MapStyler {
  private readonly textures: Map<string, RawTexture>;
  private readonly materials: Map<string, StandardMaterial>;
  private readonly images: Map<string, Texture>;
  private meshes: Mesh[] = [];
  private terrainMeshes: Mesh[] = [];
  /** The lawn's shares of its colour, three a corner (groundGrass.ts): the merged ground carries them. */
  private readonly shades = new WeakMap<Mesh, Float32Array>();
  /** The surface style each level and terrain mesh is drawn in (for merging, levelMerge.ts). */
  private readonly styleOf = new Map<Mesh, ResolvedStyle>();

  /** A level or terrain mesh thrown away: out of `styleOf` too, or it stays in memory (every edit in MapMaker throws some away). */
  private drop(m: Mesh): void {
    this.styleOf.delete(m);
    this.standInGoes(m);
    m.dispose();
  }

  /** `share`: reuse another styler's textures and materials (a second mesh set in the same scene, e.g. MapMaker's ghosted levels). */
  constructor(
    private readonly scene: Scene,
    share?: MapStyler,
  ) {
    this.textures = share?.textures ?? new Map();
    this.materials = share?.materials ?? new Map();
    this.images = share?.images ?? new Map();
  }

  /** `apart`: boxes drawn elsewhere (play's breakable walls, game/breakWallVisuals.ts), left out here with their trim. */
  build(doc: MapDocument, boxes: readonly WorldBox[], name = 'map', apart?: (b: WorldBox) => boolean): Mesh[] {
    const list = levelBoxes(doc, boxes, apart);
    this.shadeBy = this.bakedShade ? { boxes: list.map(({ min, max, yaw, pitch, roll }) => ({ min, max, yaw, pitch, roll })), terrain: doc.terrain, strength: this.bakedShade } : null;
    const sun = !!this.scene.getLightByName('sun')?.getShadowGenerator() && perfOn('sunskirts');
    // (A Test from MapMaker: as its check drew it, else from the faces MapMaker drew last.)
    const level = takeLevel(doc, list) ?? drawLevel(doc, list, facesFromHanded(list), sun);
    const old = this.meshes;
    this.meshes = level.parts.map((p) => this.levelMesh(name, { material: coreMaterials.get(p.material)!, tint: p.tint }, p));
    for (const m of old) this.drop(m);
    this.boxMeshes = new Map();
    this.groups = null;
    this.skirts?.dispose();
    const like = this.meshes[0];
    this.skirts = sun && like && level.skirts ? sunSkirtMesh(this.scene, level.skirts, `${name}_skirts`, like) : null;
    this.buildTerrain(doc, name);
    return this.meshes;
  }

  /** The level's sun skirts (game/sunSkirts.ts), where the sun casts shadows (Medium and High). */
  private skirts: Mesh | null = null;

  /**
   * Style exactly these boxes (no trim, no terrain), replacing this styler's previous box meshes.
   * Each face draws only where it can be seen and no other face shares its plane (visibleFaces:
   * the build-time pass that ended the z-fighting flicker). `faces`: those faces, already worked
   * out (MapMaker clips every level against all of them, then draws them in two sets).
   */
  buildBoxes(doc: MapDocument, boxes: readonly WorldBox[], name = 'map', faces: readonly RenderFace[] = visibleFaces(boxes), keep: string | false = false): Mesh[] {
    // (Made only if a face is styled anew: after an edit, most are kept.)
    let tileMap: Map<string, TilePlacement> | null = null;
    const tiles = { get: (id: string) => (tileMap ??= new Map(doc.classicStructure.tiles.map((t) => [t.id, t]))).get(id) };
    // `keep` (MapMaker, which builds again after every edit): a mesh whose faces are the ones it was built from
    // stays; only what an edit touched is built and sent to the graphics card again. The meshes are cut by style and
    // by ground square (KEEP_SQUARE m), so an edit to one block of a town's thousand rebuilds a street's worth.
    // What each face is styled as and adds to its mesh's signature is kept with the face (faces an edit leaves alone
    // keep their corners: map/facesUpdate.ts), for as long as the map is styled the same (`keep`: what MapMaker
    // styles it by, its theme and painted surfaces, as text).
    if (keep !== false && this.faceInfoFor !== keep) {
      this.faceInfoFor = keep;
      this.faceInfo = new WeakMap();
    }
    const groups = new Map<string, BoxGroup>();
    for (const f of faces) {
      const info = this.infoOf(f, boxes, tiles, doc, keep);
      let g = groups.get(info.key);
      if (!g) groups.set(info.key, (g = { style: info.style, faces: [], h1: 0, h2: 0 }));
      g.faces.push(f);
      g.h1 = (g.h1 + info.a) | 0;
      g.h2 = (g.h2 + info.c) | 0;
    }
    const kept = new Map<string, { mesh: Mesh; sig: string }>();
    const old = this.meshes;
    this.meshes = [...groups.entries()].map(([key, g]) => this.groupMesh(key, g, name, keep, kept));
    const staying = new Set(this.meshes);
    for (const m of old) if (!staying.has(m)) this.drop(m);
    this.boxMeshes = kept;
    this.groups = keep !== false ? groups : null;
    return this.meshes;
  }

  /**
   * MapMaker after an edit (MapMaker phase 1 step 2): the faces the edit took away and the ones it added
   * (map/facesUpdate.ts), in place of every face: only the meshes (style and ground square) they are in are built
   * again. Null when this styler holds no build to patch (built without `keep`, or styled otherwise since): build it whole.
   */
  patchBoxes(doc: MapDocument, boxes: readonly WorldBox[], name: string, removed: readonly RenderFace[], added: readonly RenderFace[], keep: string): Mesh[] | null {
    if (!this.groups || this.faceInfoFor !== keep) return null;
    for (const x of this.boxMeshes.values()) if (x.mesh.isDisposed()) return null;
    let tileMap: Map<string, TilePlacement> | null = null;
    const tiles = { get: (id: string) => (tileMap ??= new Map(doc.classicStructure.tiles.map((t) => [t.id, t]))).get(id) };
    const touched = new Map<string, { gone: Set<object>; plus: RenderFace[]; style: ResolvedStyle; da: number; dc: number }>();
    const at = (info: FaceInfo) => {
      let t = touched.get(info.key);
      if (!t) touched.set(info.key, (t = { gone: new Set(), plus: [], style: info.style, da: 0, dc: 0 }));
      return t;
    };
    for (const f of removed) {
      const info = this.faceInfo.get(f.corners);
      if (!info) return null;
      const t = at(info);
      t.gone.add(f.corners);
      t.da = (t.da - info.a) | 0;
      t.dc = (t.dc - info.c) | 0;
    }
    for (const f of added) {
      const info = this.infoOf(f, boxes, tiles, doc, keep);
      const t = at(info);
      t.plus.push(f);
      t.da = (t.da + info.a) | 0;
      t.dc = (t.dc + info.c) | 0;
    }
    if (!touched.size) return this.meshes;
    const groups = this.groups;
    for (const [key, t] of touched) {
      const had = groups.get(key);
      const faces = [...(had?.faces.filter((f) => !t.gone.has(f.corners)) ?? []), ...t.plus];
      const old = this.boxMeshes.get(key);
      if (!faces.length) {
        groups.delete(key);
        if (old) this.drop(old.mesh);
        this.boxMeshes.delete(key);
        continue;
      }
      const g: BoxGroup = { style: had?.style ?? t.style, faces, h1: ((had?.h1 ?? 0) + t.da) | 0, h2: ((had?.h2 ?? 0) + t.dc) | 0 };
      groups.set(key, g);
      const mesh = this.groupMesh(key, g, name, keep, this.boxMeshes);
      if (old && old.mesh !== mesh) this.drop(old.mesh);
    }
    this.meshes = [...this.boxMeshes.values()].map((x) => x.mesh);
    return this.meshes;
  }

  /** Whether this styler drew the face with these corners last (MapMaker's two sets: the level edited, the others). */
  drew(corners: object): boolean {
    return this.faceInfo.has(corners);
  }

  /** What a face is styled as and adds to its mesh's signature (kept with its corners while `keep` is the same). */
  private infoOf(f: RenderFace, boxes: readonly WorldBox[], tiles: { get(id: string): TilePlacement | undefined }, doc: MapDocument, keep: string | false): FaceInfo {
    let info = keep !== false ? this.faceInfo.get(f.corners) : undefined;
    if (info) return info;
    const b = boxes[f.box]!;
    const style = faceStyle(doc, tiles.get(b.sourceId), b, f.normal);
    let key = styleKey(style);
    let a = 0x811c9dc5;
    let c = 0x01000193;
    if (keep !== false) {
      key += `@${Math.floor((b.min[0] + b.max[0]) / 2 / KEEP_SQUARE)},${Math.floor((b.min[2] + b.max[2]) / 2 / KEEP_SQUARE)}`;
      // The face as two numbers, added up over the mesh's faces (whatever order they come in).
      const mix = (n: number) => {
        const v = Math.round(n * 1000) | 0;
        a = Math.imul(a ^ v, 16777619);
        c = (Math.imul(c + v, 2246822519) ^ (c >>> 13)) | 0;
      };
      for (const p of f.corners) mix(p[0]), mix(p[1]), mix(p[2]);
      for (const p of f.flat) mix(p[0]), mix(p[1]), mix(p[2]);
      mix(f.normal[0]), mix(f.normal[1]), mix(f.normal[2]);
      mix(f.flatNormal[0]), mix(f.flatNormal[1]), mix(f.flatNormal[2]);
      if (f.lit) mix(f.lit[0]), mix(f.lit[2]);
    }
    info = { key, style, a, c };
    if (keep !== false) this.faceInfo.set(f.corners, info);
    return info;
  }

  /** A group's mesh: the one it had when its faces are the same (`keep`), else built (and put in `into`). */
  private groupMesh(key: string, g: BoxGroup, name: string, keep: string | false, into: Map<string, { mesh: Mesh; sig: string }>): Mesh {
    const sig = `${g.faces.length}:${g.h1}:${g.h2}`;
    const had = keep !== false ? this.boxMeshes.get(key) : undefined;
    if (had && had.sig === sig && !had.mesh.isDisposed()) {
      into.set(key, had);
      return had.mesh;
    }
    const mesh = this.levelMesh(name, g.style, faceArrays(g.faces, 1 / g.style.material.scale, g.style.material.wrap), key);
    into.set(key, { mesh, sig });
    return mesh;
  }

  /** A mesh of the level: vertices worked out before (levelDrawing.ts), in one style. */
  private levelMesh(name: string, style: ResolvedStyle, { positions, normals, uvs, indices }: FaceArrays, key = styleKey(style)): Mesh {
    const mesh = new Mesh(`${name}_${key}`, this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.normals = normals;
    vd.uvs = uvs;
    vd.indices = indices;
    vd.applyToMesh(mesh);
    mesh.material = this.material(style);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    this.styleOf.set(mesh, style);
    return mesh;
  }

  /** The faces of each box mesh by its key, as last built with `keep` (what patchBoxes changes). */
  private groups: Map<string, BoxGroup> | null = null;

  /** The box meshes by style (and ground square), and what each was built from (buildBoxes with `keep`). */
  private boxMeshes = new Map<string, { mesh: Mesh; sig: string }>();
  // (Keyed on the face's corners: a face an edit leaves alone keeps them when the boxes before it in the list change
  // and it is copied under its box's new index, map/facesUpdate.ts.)
  private faceInfo = new WeakMap<object, FaceInfo>();
  private faceInfoFor: string | null = null;

  /**
   * Terrain: one mesh per ground material holding that material's cells, with
   * normals taken from the height grid so lighting runs smoothly across
   * material borders. Rebuilt on its own while MapMaker brushes are dragged.
   */
  /**
   * Draw a terrain finer than 2 m (map format v32, Change grid) at every `terrainDrawStep`-th vertex: the game sets 2 on
   * Low graphics (phones start there), a quarter of the vertices to draw. Collision and the navmesh always use every
   * vertex; the drawn surface leaves them only between the skipped vertices (on a grid made finer from a coarser one,
   * hardly at all).
   */
  terrainDrawStep = 1;
  /** The drawn cells a buried tunnel cut into (buildTerrain), for the soft paint borders to leave alone. */
  private readonly cutCells = new Set<number>();

  /**
   * MapMaker sets this: buildTerrain then keeps what a sculpt stroke needs to move the ground's vertices where they
   * are (patchTerrainHeights) instead of making every terrain mesh again each frame. Off in the game.
   */
  terrainKeep = false;
  private terrainKept: TerrainKept | null = null;

  buildTerrain(doc: MapDocument, name = 'map'): void {
    const was = this.terrainKept;
    for (const m of this.terrainMeshes) this.drop(m);
    this.terrainMeshes = [];
    this.terrainKept = null;
    const t = doc.terrain;
    if (!t) return;
    const s = t.spacing;
    const cols = t.cols;
    const rows = t.rows;
    const step = s < 2 && this.terrainDrawStep > 1 ? Math.round(this.terrainDrawStep) : 1;
    // The vertex columns and rows drawn (every one, or every step-th and always the last).
    const take = (n: number) => {
      const out: number[] = [];
      for (let i = 0; i < n - 1; i += step) out.push(i);
      out.push(n - 1);
      return out;
    };
    const ci = take(cols);
    const ri = take(rows);
    // Heights and normals once per vertex (they were worked out again for each of up to four cells sharing a vertex).
    const hy = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) hy[r * cols + c] = vertexY(t, c, r);
    const at = (c: number, r: number) => hy[Math.max(0, Math.min(rows - 1, r)) * cols + Math.max(0, Math.min(cols - 1, c))]!;
    const nrm = new Float32Array(cols * rows * 3);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = -(at(c + 1, r) - at(c - 1, r)) / (2 * s);
        const nz = -(at(c, r + 1) - at(c, r - 1)) / (2 * s);
        const l = Math.hypot(nx, 1, nz);
        const i = (r * cols + c) * 3;
        nrm[i] = nx / l;
        nrm[i + 1] = 1 / l;
        nrm[i + 2] = nz / l;
      }
    }
    // Drawn cells (k = row of drawn cells × drawn columns + column), each the ground of its first fine cell.
    const byMaterial = new Map<number, number[]>();
    const keys = cellDrawKeys(t);
    const dc = ci.length - 1;
    // Buried tunnels cut their bores out of the ground (shared groundBore.ts), and basements theirs: the drawn cells a
    // cut's footprint touches, each with its cuts; what is left of such a cell is drawn in pieces (below).
    const cuts = mapGroundBores(doc).cuts;
    const cutBy = cellsUnderCuts(t, cuts, ci, ri);
    this.cutCells.clear();
    const kept: TerrainKept | null = this.terrainKeep && step === 1 ? { t, name, hy, nrm, keys, cuts: JSON.stringify(cuts), under: cutBy, ground: [], blend: [], pieces: [], lent: new Map(), roomy: false } : null;
    // What a cell wore until now (MapMaker, the same grid): lent to a ground whose own look isn't ready yet (standIn).
    const wore = (cell: number): Material | null => {
      if (!was || was.t.cols !== cols || was.t.rows !== rows) return null;
      return was.lent.get(was.keys[cell]!) ?? this.material(groundDraw(cellGround(was.t, cell)).style);
    };
    for (let r = 0; r < ri.length - 1; r++) {
      for (let c = 0; c < dc; c++) {
        const m = keys[ri[r]! * (cols - 1) + ci[c]!]!;
        let list = byMaterial.get(m);
        if (!list) byMaterial.set(m, (list = []));
        list.push(r * dc + c);
      }
    }
    for (const [m, cells] of byMaterial) {
      const { name: material, style } = keyGround(t, keys, m);
      const def = style.material;
      const n = cells.length;
      const positions = new Float32Array(n * 12);
      const normals = new Float32Array(n * 12);
      const uvs = new Float32Array(n * 8);
      const indices = new Uint32Array(n * 6);
      const lawn = def.id === LAWN && this.softLawn;
      const inv = 1 / (lawn ? LAWN_SCALE : def.scale);
      let k = 0;
      // The pieces left of cut cells: vertices of their own, after the whole cells' (kept for MapMaker: a mesh of their
      // own, TerrainKept `pieces`, the cell's square in this one shut).
      const pieces: CutPieces = { pos: [], nrm: [], idx: [] };
      const into = () => (kept ? { pos: [], nrm: [], idx: [] } : pieces);
      for (const i of cells) {
        const cc = i % dc;
        const rr = (i - cc) / dc;
        const under = cutBy.get(i);
        const cut = !!under && cutCell(t, hy, nrm, ci[cc]!, ci[cc + 1]!, ri[rr]!, ri[rr + 1]!, under, into);
        if (cut) {
          this.cutCells.add(i);
          if (!kept) continue;
        }
        for (let q = 0; q < 4; q++) {
          // Corners 00, 10, 11, 01.
          const vc = ci[cc + (q === 1 || q === 2 ? 1 : 0)]!;
          const vr = ri[rr + (q >= 2 ? 1 : 0)]!;
          const vi = vr * cols + vc;
          const x = t.origin[0] + vc * s;
          const z = t.origin[1] + vr * s;
          const p = (k * 4 + q) * 3;
          positions[p] = x;
          positions[p + 1] = hy[vi]!;
          positions[p + 2] = z;
          normals[p] = nrm[vi * 3]!;
          normals[p + 1] = nrm[vi * 3 + 1]!;
          normals[p + 2] = nrm[vi * 3 + 2]!;
          const [u, v] = lawn ? lawnAt(x, z) : [x, z];
          uvs[(k * 4 + q) * 2] = u * inv;
          uvs[(k * 4 + q) * 2 + 1] = v * inv;
        }
        setSquare(indices, k, !cut);
        k++;
      }
      const vd = new VertexData();
      if (k === n) {
        vd.positions = positions;
        vd.normals = normals;
        vd.uvs = uvs;
        vd.indices = indices;
      } else {
        // Some cells were cut: the whole cells' quads, then the cut cells' pieces.
        const { pos: cutPos, nrm: cutNrm, idx: cutIdx } = pieces;
        const whole = k * 4;
        const extra = cutPos.length / 3;
        const pos = new Float32Array((whole + extra) * 3);
        pos.set(positions.subarray(0, whole * 3));
        pos.set(cutPos, whole * 3);
        const nor = new Float32Array((whole + extra) * 3);
        nor.set(normals.subarray(0, whole * 3));
        nor.set(cutNrm, whole * 3);
        const uv = new Float32Array((whole + extra) * 2);
        uv.set(uvs.subarray(0, whole * 2));
        for (let j = 0; j < extra; j++) {
          const [u, v] = lawn ? lawnAt(cutPos[j * 3]!, cutPos[j * 3 + 2]!) : [cutPos[j * 3]!, cutPos[j * 3 + 2]!];
          uv[(whole + j) * 2] = u * inv;
          uv[(whole + j) * 2 + 1] = v * inv;
        }
        const idx = new Uint32Array(k * 6 + cutIdx.length);
        idx.set(indices.subarray(0, k * 6));
        for (let j = 0; j < cutIdx.length; j++) idx[k * 6 + j] = whole + cutIdx[j]!;
        if (!idx.length) continue;
        vd.positions = pos;
        vd.normals = nor;
        vd.uvs = uv;
        vd.indices = idx;
      }
      const mesh = this.terrainMesh(`${name}_terrain_${material}`, vd, style, !!kept);
      if (lawn) {
        const at = vd.positions as ArrayLike<number>;
        const shades = new Float32Array(at.length);
        for (let j = 0; j < at.length; j += 3) lawnColour(t, at[j]!, at[j + 2]!, shades, j);
        this.shades.set(mesh, shades);
      }
      kept?.ground.push({ mesh, positions, normals, indices, cells });
      const lent = kept && this.standIn(mesh, wore(cells[0]!));
      if (lent) kept.lent.set(m, lent);
    }
    if (this.terrainBlend && byMaterial.size > 1) this.buildTerrainBlend(t, keys, name, ci, ri, hy, nrm, kept);
    this.terrainKept = kept;
    if (kept) this.drawCutPieces(kept);
  }

  /** One of the ground's meshes (`updatable`: MapMaker moves its vertices and shuts its squares in place). */
  private terrainMesh(name: string, vd: VertexData, style: ResolvedStyle, updatable: boolean): Mesh {
    const mesh = new Mesh(name, this.scene);
    vd.applyToMesh(mesh, updatable);
    mesh.material = this.material(style);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    this.styleOf.set(mesh, style);
    this.terrainMeshes.push(mesh);
    return mesh;
  }

  /** The doubles standing in for ground meshes that can't be drawn yet, by those meshes (standIn). */
  private readonly standIns = new Map<Mesh, Mesh>();
  private standInWatch: Observer<Scene> | null = null;

  /**
   * MapMaker: a ground the map had none of (the slopes of the first deep dig turn to rock, a new paint's first stroke)
   * can't be drawn until its pictures are loaded and its shader is built, and a mesh that can't be drawn is a hole to the
   * sky, for up to a second. Until it can, a double of it on the same vertices wears the look that lay there (`wore`), and
   * goes before the first frame the ground itself is drawn in. Returns the look lent, null where none was needed or known.
   * (A mesh beside it, not the ground in another material: the see-through ground, editor/groundGlass.ts, puts its own on
   * and back whatever it finds.)
   */
  private standIn(mesh: Mesh, wore: Material | null): Material | null {
    if (!wore || wore === mesh.material || mesh.isReady(true)) return null;
    const double = new Mesh(mesh.name.replace('_terrain_', '_terrainwait_'), this.scene);
    mesh.geometry!.applyToMesh(double);
    double.material = wore;
    double.isPickable = false;
    double.freezeWorldMatrix();
    // (A stroke moves the shared vertices; the double's own bounds would stay behind.)
    double.alwaysSelectAsActiveMesh = true;
    this.standIns.set(mesh, double);
    this.standInWatch ??= this.scene.onBeforeRenderObservable.add(() => {
      for (const m of this.standIns.keys()) if (m.isReady(true)) this.standInGoes(m);
      if (this.standIns.size) return;
      this.standInWatch?.remove();
      this.standInWatch = null;
    });
    return wore;
  }

  private standInGoes(mesh: Mesh): void {
    this.standIns.get(mesh)?.dispose();
    this.standIns.delete(mesh);
  }

  /**
   * MapMaker's ground: what is left of the cells the cuts go through, a small mesh a ground, made again whenever a cut
   * comes, goes or the ground at one moves. `cutCells` is worked out again with them.
   */
  private drawCutPieces(k: TerrainKept): void {
    if (k.pieces.length) {
      const gone = new Set(k.pieces);
      for (const m of k.pieces) this.drop(m);
      this.terrainMeshes = this.terrainMeshes.filter((m) => !gone.has(m));
      k.pieces = [];
    }
    this.cutCells.clear();
    const { t, hy, nrm, keys, under } = k;
    if (!under.size) return;
    const dc = t.cols - 1;
    const byKey = new Map<number, CutPieces>();
    for (const i of [...under.keys()].sort((a, b) => a - b)) {
      const c = i % dc;
      const r = (i - c) / dc;
      const key = keys[i]!;
      const out = () => {
        let p = byKey.get(key);
        if (!p) byKey.set(key, (p = { pos: [], nrm: [], idx: [] }));
        return p;
      };
      if (cutCell(t, hy, nrm, c, c + 1, r, r + 1, under.get(i)!, out)) this.cutCells.add(i);
    }
    for (const [key, { pos, nrm: normals, idx }] of byKey) {
      if (!idx.length) continue;
      const { name: material, style } = keyGround(t, keys, key);
      const inv = 1 / style.material.scale;
      const vd = new VertexData();
      vd.positions = pos;
      vd.normals = normals;
      vd.uvs = Array.from({ length: (pos.length / 3) * 2 }, (_, j) => pos[(j >> 1) * 3 + (j % 2 ? 2 : 0)]! * inv);
      vd.indices = idx;
      const mesh = this.terrainMesh(`${k.name}_terrain_${material}_cut`, vd, style, false);
      k.pieces.push(mesh);
      this.standIn(mesh, k.lent.get(key) ?? null);
    }
  }

  /**
   * The ground as `doc` has it, drawn on the meshes as they are: the vertices whose heights changed since the terrain was
   * last built or patched are moved (and the normals round them), and where a cut (a structure's basement, a buried
   * tunnel) came or went the cell's square is shut or opened and what is left of the cut cells drawn again. True when
   * that was enough; false when the terrain must be built again (buildTerrain): anything else changed (the grid, a
   * ground painted), or nothing was kept (`terrainKeep`). The result is the meshes buildTerrain would make, to the bit.
   * `exact`: their bounds too (an edit); a sculpt stroke's frames leave them with room to spare.
   */
  patchTerrainHeights(doc: MapDocument, exact = false): boolean {
    const k = this.terrainKept;
    const t = doc.terrain;
    if (!k || !t) return false;
    const old = k.t;
    if (t !== old) {
      for (const key of new Set([...Object.keys(old), ...Object.keys(t)]) as Set<keyof typeof t>) {
        if (key !== 'heights' && !sameValue(old[key], t[key])) return false;
      }
    }
    if (t.heights.length !== old.heights.length) return false;
    if ([...k.ground, ...k.blend].some((g) => g.mesh.isDisposed())) return false;
    const cols = t.cols;
    const rows = t.rows;
    const dc = cols - 1;
    const { hy, nrm } = k;
    // The vertices whose height changed, and those whose normal does with them (a vertex away): 1.
    const near = new Uint8Array(cols * rows);
    let moved = false;
    let yMin = Infinity;
    let yMax = -Infinity;
    if (t.heights !== old.heights) {
      for (let i = 0; i < near.length; i++) {
        if (t.heights[i] === old.heights[i]) continue;
        moved = true;
        const c = i % cols;
        const r = (i - c) / cols;
        const y = (hy[i] = vertexY(t, c, r));
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
        near[i] = 1;
        if (c > 0) near[i - 1] = 1;
        if (c < cols - 1) near[i + 1] = 1;
        if (r > 0) near[i - cols] = 1;
        if (r < rows - 1) near[i + cols] = 1;
      }
    }
    k.t = t;
    const sent = new Set<KeptMesh>();
    const cellMoved = (c: number, r: number) => {
      const v = r * cols + c;
      return !!(near[v]! | near[v + 1]! | near[v + cols]! | near[v + cols + 1]!);
    };
    if (moved) {
      const s = t.spacing;
      const at = (c: number, r: number) => hy[Math.max(0, Math.min(rows - 1, r)) * cols + Math.max(0, Math.min(cols - 1, c))]!;
      for (let v = 0; v < near.length; v++) {
        if (!near[v]) continue;
        const c = v % cols;
        const r = (v - c) / cols;
        const nx = -(at(c + 1, r) - at(c - 1, r)) / (2 * s);
        const nz = -(at(c, r + 1) - at(c, r - 1)) / (2 * s);
        const l = Math.hypot(nx, 1, nz);
        nrm[v * 3] = nx / l;
        nrm[v * 3 + 1] = 1 / l;
        nrm[v * 3 + 2] = nz / l;
      }
      for (const g of k.ground) {
        const runs = new VertexRuns();
        const { cells, positions, normals } = g;
        for (let q = 0; q < cells.length; q++) {
          const cc = cells[q]! % dc;
          const rr = (cells[q]! - cc) / dc;
          if (!cellMoved(cc, rr)) continue;
          for (let e = 0; e < 4; e++) {
            // Corners 00, 10, 11, 01.
            const vi = (rr + (e >= 2 ? 1 : 0)) * cols + cc + (e === 1 || e === 2 ? 1 : 0);
            const p = (q * 4 + e) * 3;
            positions[p + 1] = hy[vi]!;
            normals[p] = nrm[vi * 3]!;
            normals[p + 1] = nrm[vi * 3 + 1]!;
            normals[p + 2] = nrm[vi * 3 + 2]!;
          }
          runs.add(q * 4, q * 4 + 3);
        }
        if (sendVertices(g, runs)) sent.add(g);
      }
      const perCell = (BLEND_CUTS + 1) * (BLEND_CUTS + 1);
      for (const g of k.blend) {
        const runs = new VertexRuns();
        const { list, positions, normals } = g;
        for (let q = 0; q < list.length / 2; q++) {
          const cc = list[q * 2]!;
          const rr = list[q * 2 + 1]!;
          if (!cellMoved(cc, rr)) continue;
          blendCellSurface(positions, normals, q * perCell, hy, nrm, rr * cols + cc, rr * cols + cc + 1, (rr + 1) * cols + cc, (rr + 1) * cols + cc + 1);
          runs.add(q * perCell, (q + 1) * perCell - 1);
        }
        if (sendVertices(g, runs)) sent.add(g);
      }
    }
    this.patchCuts(k, mapGroundBores(doc).cuts, (i) => cellMoved(i % dc, Math.floor(i / dc)));
    // (Their bounds: exact after an edit, so what is drawn is what a build draws; grown with room while a stroke goes on.)
    if (exact) {
      // (No picking points: the ground is never picked by its triangles, and they are a Vector3 a vertex.)
      for (const g of k.roomy ? [...k.ground, ...k.blend] : sent) g.mesh.refreshBoundingInfo({ updatePositionsArray: false });
      k.roomy = false;
    } else for (const g of sent) if (growBounds(g, yMin, yMax)) k.roomy = true;
    return true;
  }

  /**
   * The cuts through the kept ground as `cuts` has them: the squares they newly pass through shut, those they left
   * opened, and what is left of the cut cells drawn again; only when a cut changed or the ground moved over one
   * (`moved`: anywhere on its footprint, for ground dug down into a tunnel that lay under it, or filled back).
   */
  private patchCuts(k: TerrainKept, cuts: readonly GroundCut[], moved: (cell: number) => boolean): void {
    const key = JSON.stringify(cuts);
    if (key === k.cuts && ![...k.under.keys()].some(moved)) return;
    const { t } = k;
    const every = (n: number) => Array.from({ length: n }, (_, i) => i);
    if (key !== k.cuts) k.under = cellsUnderCuts(t, cuts, every(t.cols), every(t.rows));
    k.cuts = key;
    const was = new Set(this.cutCells);
    this.drawCutPieces(k);
    const flip = [...was].filter((i) => !this.cutCells.has(i));
    for (const i of this.cutCells) if (!was.has(i)) flip.push(i);
    if (!flip.length) return;
    const dc = t.cols - 1;
    const turn = (g: KeptMesh, set: typeof setSquare) => {
      let any = false;
      for (const i of flip) {
        const q = g.squareOf!.get(i);
        if (q === undefined) continue;
        set(g.indices, q, !this.cutCells.has(i));
        any = true;
      }
      // (The arrays are the geometry's own: only the graphics card's copy is behind.)
      if (any) g.mesh.geometry?.updateIndices(g.indices, 0, true);
    };
    for (const g of k.ground) {
      g.squareOf ??= new Map(g.cells.map((i, q) => [i, q]));
      turn(g, setSquare);
    }
    for (const g of k.blend) {
      g.squareOf ??= new Map(every(g.list.length / 2).map((q) => [g.list[q * 2 + 1]! * dc + g.list[q * 2]!, q]));
      turn(g, setBlendSquare);
    }
  }

  /**
   * Blend the terrain's paint across cell borders (owner, 2026-11-10: painted paths read as chunky squares): the game
   * sets it off on Low graphics. Drawing only; the cells' materials (footsteps, bullets, the plan) are as painted.
   */
  terrainBlend = true;
  /** The lawn varied, its painted borders ragged (groundGrass.ts): the game sets it on the campus. */
  softLawn = false;
  /** St. Jasper's materials on trial (`?looks=materials`, surfaceLook.ts). */
  richSurfaces = false;
  /** St. Jasper's baked shade on trial (`?looks=shade`, bakedShade.ts): how much of it, 0 for none. */
  bakedShade = 0;
  private shadeBy: Omit<ShadeTask, 'meshes'> | null = null;

  /**
   * Soft paint borders: over each cell, every other material painted on a neighbouring cell is drawn again, fading
   * from its share of the cells round each corner (half along a straight border, a quarter or three quarters at a
   * corner) to nothing at the corners it doesn't touch. Both sides of a border fade into each other, so the mix is
   * the same on either side of the cell edge: a path is a band that fades over a cell each way, not a row of squares.
   * One see-through mesh a material, on the very triangles of the ground under it (the same vertices and diagonal).
   */
  private buildTerrainBlend(t: NonNullable<MapDocument['terrain']>, keys: Int32Array, name: string, ci: number[], ri: number[], hy: Float32Array, nrm: Float32Array, kept: TerrainKept | null = null): void {
    const cols = t.cols;
    const dc = ci.length - 1;
    const dr = ri.length - 1;
    const cell = (c: number, r: number): number => (c < 0 || r < 0 || c >= dc || r >= dr ? -1 : keys[ri[r]! * (cols - 1) + ci[c]!]!);
    // A material's share of the (up to four) cells round a drawn vertex.
    const share = (m: number, vc: number, vr: number): number => {
      let has = 0;
      let all = 0;
      for (let dz = -1; dz <= 0; dz++) {
        for (let dx = -1; dx <= 0; dx++) {
          const at = cell(vc + dx, vr + dz);
          if (at < 0) continue;
          all++;
          if (at === m) has++;
        }
      }
      return all ? has / all : 0;
    };
    const quads = new Map<number, number[]>();
    const others = new Set<number>();
    for (let r = 0; r < dr; r++) {
      for (let c = 0; c < dc; c++) {
        const own = cell(c, r);
        others.clear();
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) others.add(cell(c + dx, r + dz));
        others.delete(own);
        others.delete(-1);
        // A cell a buried tunnel cuts is drawn in pieces (buildTerrain): no fade is laid over the hole. (Kept for
        // MapMaker it has its square all the same, shut below: the cut may go.)
        if (!kept && this.cutCells.has(r * dc + c)) continue;
        for (const m of others) {
          let list = quads.get(m);
          if (!list) quads.set(m, (list = []));
          list.push(c, r);
        }
      }
    }
    // Each border cell is cut into BLEND_CUTS × BLEND_CUTS, so the fade can end inside it (below).
    const soft = this.softLawn;
    const base = soft ? groundDraw(LAWN).key : -1;
    const corner = [0, 0, 0, 0].map(() => ({ at: [0, 0] as [number, number], by: [1, 1, 1] }));
    const N = BLEND_CUTS;
    const side = N + 1;
    const perCell = side * side;
    for (const [m, list] of quads) {
      const { name: material, style } = keyGround(t, keys, m);
      const lawn = soft && style.material.id === LAWN;
      const inv = 1 / (lawn ? LAWN_SCALE : style.material.scale);
      const n = list.length / 2;
      const positions = new Float32Array(n * perCell * 3);
      const normals = new Float32Array(n * perCell * 3);
      const uvs = new Float32Array(n * perCell * 2);
      const colors = new Float32Array(n * perCell * 4);
      const indices = new Uint32Array(n * N * N * 6);
      for (let k = 0; k < n; k++) {
        const cc = list[k * 2]!;
        const rr = list[k * 2 + 1]!;
        // The cell's corners 00, 10, 01, 11: the ground's own vertices, and the material's share at each.
        const v00 = ri[rr]! * cols + ci[cc]!;
        const v10 = ri[rr]! * cols + ci[cc + 1]!;
        const v01 = ri[rr + 1]! * cols + ci[cc]!;
        const v11 = ri[rr + 1]! * cols + ci[cc + 1]!;
        const w00 = share(m, cc, rr);
        const w10 = share(m, cc + 1, rr);
        const w01 = share(m, cc, rr + 1);
        const w11 = share(m, cc + 1, rr + 1);
        const x0 = t.origin[0] + ci[cc]! * t.spacing;
        const z0 = t.origin[1] + ri[rr]! * t.spacing;
        const dx = (ci[cc + 1]! - ci[cc]!) * t.spacing;
        const dz = (ri[rr + 1]! - ri[rr]!) * t.spacing;
        const first = k * perCell;
        // (The lawn's picture and colour run straight between a cell's corners, here as in the ground.)
        if (lawn) corner.forEach((c, i) => {
          const [x, z] = [x0 + (i % 2) * dx, z0 + (i >> 1) * dz];
          c.at = lawnAt(x, z);
          lawnColour(t, x, z, c.by);
        });
        for (let b = 0; b <= N; b++) {
          for (let a = 0; a <= N; a++) {
            const u = a / N;
            const v = b / N;
            const at = first + b * side + a;
            const bil = (p00: number, p10: number, p01: number, p11: number) => p00 * (1 - u) * (1 - v) + p10 * u * (1 - v) + p01 * (1 - u) * v + p11 * u * v;
            positions[at * 3] = x0 + u * dx;
            positions[at * 3 + 2] = z0 + v * dz;
            uvs[at * 2] = (x0 + u * dx) * inv;
            uvs[at * 2 + 1] = (z0 + v * dz) * inv;
            colors[at * 4] = colors[at * 4 + 1] = colors[at * 4 + 2] = 1;
            // The share, steepened about a half: the two sides still add up to one on the border, and each paint
            // is gone 1 / BLEND_SHARPNESS of a cell from it.
            const has = bil(w00, w10, w01, w11);
            let cover = (has - 0.5) * BLEND_SHARPNESS + 0.5;
            if (soft) {
              // Ragged, the lawn giving where the other takes: the two still add up to one on the border, and none reaches past its cells.
              const [x, z] = [positions[at * 3]!, positions[at * 3 + 2]!];
              cover += (m === base ? 1 : -1) * ragged(x, z) * BLEND_RAGGED * 4 * has * (1 - has);
              if (lawn) {
                const mix = (f: (c: (typeof corner)[number]) => number) => bil(f(corner[0]!), f(corner[1]!), f(corner[2]!), f(corner[3]!));
                uvs[at * 2] = mix((c) => c.at[0]) * inv;
                uvs[at * 2 + 1] = mix((c) => c.at[1]) * inv;
                for (let i = 0; i < 3; i++) colors[at * 4 + i] = mix((c) => c.by[i]!);
              }
            }
            colors[at * 4 + 3] = Math.max(0, Math.min(1, cover));
          }
        }
        blendCellSurface(positions, normals, first, hy, nrm, v00, v10, v01, v11);
        // The ground's diagonal and winding in every small square.
        setBlendSquare(indices, k, !this.cutCells.has(rr * dc + cc));
      }
      const vd = new VertexData();
      vd.positions = positions;
      vd.normals = normals;
      vd.uvs = uvs;
      vd.colors = colors;
      vd.indices = indices;
      const mesh = new Mesh(`${name}_terrainblend_${material}`, this.scene);
      vd.applyToMesh(mesh, !!kept);
      kept?.blend.push({ mesh, positions, normals, indices, list });
      mesh.hasVertexAlpha = true;
      mesh.material = this.blendMaterial(style);
      // Where three paints meet they are laid in the same order from every side; all of them before whatever lies on the
      // ground see-through: a dirt trail (pathMeshes.ts, -1), then blood and scorch (splatDecals.ts, 0 and 1).
      mesh.alphaIndex = BORDERS_FIRST + m;
      mesh.isPickable = false;
      // The ground under it casts the shadow.
      mesh.metadata = { castsNoShadow: true };
      mesh.freezeWorldMatrix();
      this.terrainMeshes.push(mesh);
    }
  }

  /** A style's material for the soft paint borders: the same look, drawn just in front of the ground it lies on. */
  private blendMaterial(style: ResolvedStyle): StandardMaterial {
    const key = `blend:${styleKey(style)}`;
    let mat = this.materials.get(key);
    if (!mat) {
      // (Not a clone: Babylon's copy of a pattern's texture doesn't repeat, so the border was the pattern's edge pixel alone.)
      mat = this.styled(style, `mat_${key}`);
      // Half the level's depth bias: in front of the ground (merged or not), still behind what lies on it (a rug, a crate's base).
      mat.zOffset = LEVEL_DEPTH_BIAS.factor / 2;
      mat.zOffsetUnits = LEVEL_DEPTH_BIAS.units / 2;
      this.materials.set(key, mat);
    }
    return mat;
  }

  /**
   * Level draw merging (levelMerge.ts, WebGL2): the level's and terrain's per-style meshes of every opaque, non-glowing
   * style become a few meshes over shared array textures, and the per-style meshes, and the materials and textures
   * nothing else uses, go. Resolves with how many draws the level was and is (null: nothing merged, all left as built).
   */
  async merge(name = 'map', mipBias = 0): Promise<{ before: number; after: number; merged: string[] } | null> {
    const all = [...this.meshes, ...this.terrainMeshes].filter((m) => !m.isDisposed());
    const sources = this.mergeSources();
    let shading: Promise<Map<Mesh, Shaded>> | null = null;
    if (this.shadeBy) {
      // (Not the ground: its corners stand metres apart.)
      const ground = new Set<unknown>(this.terrainMeshes);
      const faces = sources.flatMap(({ mesh }) => {
        const g = ground.has(mesh) ? null : readWorld(mesh);
        return g ? [{ mesh, g }] : [];
      });
      shading = shadeAside({ ...this.shadeBy, meshes: faces.map((f) => f.g) }).then((made) => new Map(made.map((m, i) => [faces[i]!.mesh, m])));
      this.shadeBy = null;
    }
    const result = await mergeLevel(this.scene, sources, name, mipBias, shading);
    if (!result || this.scene.isDisposed) return null;
    const names = result.merged.map((m) => m.name);
    // The merged styles' meshes go (a style alone at its texture size stays as it was).
    for (const m of result.merged) this.drop(m);
    this.meshes = [...this.meshes.filter((m) => !m.isDisposed()), ...result.meshes];
    this.terrainMeshes = this.terrainMeshes.filter((m) => !m.isDisposed());
    this.dropUnused();
    return { before: all.length, after: this.meshes.length + this.terrainMeshes.length, merged: names };
  }

  /**
   * The walls, floors and roofs just built (not the ground, not what glows), for who stands behind them (game/oneWall.ts).
   * Asked before `merge`; the numbers stay with whoever asked.
   */
  wallFaces(): { positions: ArrayLike<number>; indices: ArrayLike<number> }[] {
    const ground = new Set<unknown>(this.terrainMeshes);
    return this.mergeSources()
      .filter((s) => !ground.has(s.mesh))
      .map(({ mesh }) => ({ positions: mesh.getVerticesData(VertexBuffer.PositionKind) ?? [], indices: mesh.getIndices() ?? [] }));
  }

  /** The level's and terrain's per-style meshes that can merge (opaque, not glowing), with their surfaces' textures. */
  mergeSources(): MergeSource[] {
    const all = [...this.meshes, ...this.terrainMeshes].filter((m) => !m.isDisposed());
    const sources: MergeSource[] = [];
    for (const mesh of all) {
      const style = this.styleOf.get(mesh);
      if (!style) continue;
      const def = style.material;
      if (def.emissive) continue;
      const tint = style.tint ? Color3.FromHexString(style.tint) : Color3.White();
      const specular = def.shine * 0.6;
      const power = 16 + def.shine * 96;
      const lift = def.shadeLift ?? 0;
      const picture = (id: string, map: string) => () => jpegPixels(versioned(`${import.meta.env.BASE_URL}textures/${id}_${map}.jpg`), 512, () => !this.scene.isDisposed);
      const look = this.richSurfaces ? surfaceLook(def) : null;
      if (def.texture) {
        const key = `img:${def.texture}`;
        const normal = picture(def.texture, 'normal');
        // Finishes with one picture between them may have looks of their own.
        const rich = this.richSurfaces && { hollow: true, normalKey: `${key}:${lookName(look)}`, normal: async () => hollowLayer(look, 512, null, await normal()) };
        sources.push({ mesh, key, size: 512, color: picture(def.texture, 'color'), normal, tint, specular, power, lift, shades: this.shades.get(mesh), ...rich });
      } else if (look) {
        const size = patternSize(def);
        const color = async () => materialPixels(def, size);
        sources.push({ mesh, key: `pat:${def.id}`, size, color, normal: async () => hollowLayer(look, size, await color(), null), hollow: true, tint, specular, power, lift, shades: this.shades.get(mesh) });
      } else {
        const size = patternSize(def);
        sources.push({ mesh, key: `pat:${def.id}`, size, color: async () => materialPixels(def, size), normal: null, tint, specular, power, lift, shades: this.shades.get(mesh) });
      }
    }
    return sources;
  }

  /** Materials and textures of this styler that nothing draws with any more (after a merge, or with a map gone): freed, and made again if asked for. */
  dropUnused(): void {
    const used = new Set<unknown>();
    for (const [key, mat] of this.materials) {
      if (mat.getBindedMeshes().length) {
        for (const t of mat.getActiveTextures()) used.add(t);
        continue;
      }
      mat.dispose(false, false);
      this.materials.delete(key);
    }
    for (const mat of this.scene.materials) for (const t of mat.getActiveTextures()) used.add(t);
    for (const [key, t] of this.images) {
      if (used.has(t)) continue;
      t.dispose();
      this.images.delete(key);
    }
    for (const [key, t] of this.textures) {
      if (used.has(t)) continue;
      t.dispose();
      this.textures.delete(key);
    }
  }

  /** A library material with a tint (null: the theme's solids), for blocks drawn outside the level mesh. */
  surfaceMaterial(doc: MapDocument, material: string | null, tint: string | null): StandardMaterial {
    return this.material(surfaceStyle(doc, material, tint));
  }

  /**
   * The same look as a material of its own on the shared pictures, for a path's ribbon with its own depth bias: whoever
   * asks for it throws it away. (Not a clone: Babylon copies a material's textures with it, and those stayed in the
   * scene when the material went, two for every change to a road in MapMaker.)
   */
  ownSurfaceMaterial(doc: MapDocument, material: string | null, tint: string | null, name: string): StandardMaterial {
    return this.styled(surfaceStyle(doc, material, tint), name);
  }

  /** The material a ground (a material id) is drawn in on the terrain (the backdrop's ground past the border uses it too). */
  groundMaterial(ground: string): StandardMaterial {
    return this.material(groundStyle(ground));
  }

  /** Metres per repeat of that ground's texture. */
  groundScale(ground: string): number {
    return groundStyle(ground).material.scale;
  }

  /** Sky colour of the map's theme. */
  static skyColor(doc: MapDocument): Color3 {
    return Color3.FromHexString(coreThemes.get(doc.classicStructure.theme)?.sky ?? '#85a0b8');
  }

  private texture(def: MaterialDefinition): RawTexture {
    let tex = this.textures.get(def.id);
    if (!tex) {
      // Raw pixel upload (no canvas) keeps WebGPU on a plain buffer write.
      const size = patternSize(def);
      tex = RawTexture.CreateRGBATexture(materialPixels(def, size), size, size, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
      tex.wrapU = Texture.WRAP_ADDRESSMODE;
      tex.wrapV = Texture.WRAP_ADDRESSMODE;
      tex.anisotropicFilteringLevel = 8;
      this.textures.set(def.id, tex);
    }
    return tex;
  }

  /** A scanned texture map (shared JPEG), cached per scene. */
  private image(id: string, map: 'color' | 'normal' | 'emission'): Texture {
    const key = `${id}_${map}`;
    let tex = this.images.get(key);
    if (!tex) {
      tex = new Texture(versioned(`${import.meta.env.BASE_URL}textures/${key}.jpg`), this.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      tex.anisotropicFilteringLevel = 8;
      this.images.set(key, tex);
    }
    return tex;
  }

  private material(style: ResolvedStyle): StandardMaterial {
    const key = styleKey(style);
    let mat = this.materials.get(key);
    if (!mat) this.materials.set(key, (mat = this.styled(style, `mat_${key}`)));
    return mat;
  }

  /** A material of its own in a style's look, on the styler's shared textures. */
  private styled(style: ResolvedStyle, name: string): StandardMaterial {
    const def = style.material;
    const mat = new StandardMaterial(name, this.scene);
    levelDepthBias(mat);
    if (def.texture) {
      mat.diffuseTexture = this.image(def.texture, 'color');
      mat.bumpTexture = this.image(def.texture, 'normal');
      // OpenGL-convention normal maps in Babylon's left-handed space.
      mat.invertNormalMapY = true;
    } else mat.diffuseTexture = this.texture(def);
    mat.diffuseColor = style.tint ? Color3.FromHexString(style.tint) : Color3.White();
    mat.specularColor = new Color3(def.shine * 0.6, def.shine * 0.6, def.shine * 0.6);
    mat.specularPower = 16 + def.shine * 96;
    // Shade lift: emissive is added to the light before the colour texture multiplies it (StandardMaterial).
    if (def.shadeLift && !def.emissive) mat.emissiveColor = mat.diffuseColor.scale(def.shadeLift);
    if (def.emissive && def.texture) {
      mat.emissiveTexture = this.image(def.texture, 'emission');
      mat.emissiveColor = style.tint ? Color3.FromHexString(style.tint) : Color3.White();
    } else if (def.emissive) {
      mat.emissiveTexture = this.texture(def);
      mat.emissiveColor = style.tint ? Color3.FromHexString(style.tint) : Color3.White();
    }
    return mat;
  }
}

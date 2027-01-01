import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PATH_LOOKS, coreMaterials, pathBaseLift, pathDrawLevels, pathDrawn, racePath, roadStrip, roadSurfaceY, trackGeometry, type MapDocument, type TerrainData } from '@tiletrigger/shared';
import type { MapStyler } from './mapMeshes.ts';
import { withSides } from './pathSkirt.ts';
import { ribbonTriangles, type RibbonGround, type RibbonRows, type RibbonTriangles } from './ribbonTriangles.ts';
import type { FloorsOverWalks, RibbonMesh } from './underFloors.ts';

/**
 * The depth bias (polygon offset) a walk or road of this draw rank is drawn with (docs/LOOK.md, "No flicker: walks and
 * roads"); `on` it: 1 its painted lines and kerbs, 2 the start line.
 * - Along the view its height (pathDrawLevels) keeps it over the ground, and there is no slope share: pulled towards the
 *   eye, a walk shows through the floor laid over it from a few metres off; pushed away, it goes behind what lies under it
 *   where it is seen edge-on, over the brow of a slope (the share has no limit there).
 * - From high above a depth step is thicker than that height: there the units keep it over the ground, and each rank over
 *   the one below and what is painted on that.
 */
export const pathDepthBias = (rank: number, on: 0 | 1 | 2 = 0) => ({ factor: 0, units: -2 - 8 * rank - 3 * on });

/** How many metres of a path one repeat of its surface's texture covers, across it and along it. */
export const pavingRepeat = (surface: string, look: (typeof PATH_LOOKS)[keyof typeof PATH_LOOKS]): number => (coreMaterials.get(surface)?.scale ?? 4) * (look.size ?? 1);

/**
 * The race track (the map's race path) drawn: the road ribbon (in its style, laid on
 * the ground it follows), white edge lines and a dashed centre line, red and
 * white curbs, a chequered start/finish line, and an arch over every
 * checkpoint (the start/finish arch is the big one). Shared by the game and
 * MapMaker's preview; geometry comes from the shared track code, so it sits
 * exactly where the simulation's road is. Its kerbs stop where another path opens into it, its edge lines go round into
 * another street's (shared pathJoins.ts). `floors` (the game): what it runs in under, where it ends.
 */
export function buildRoadMeshes(scene: Scene, doc: MapDocument, styler: MapStyler, name = 'road', o: { arches?: boolean; floors?: FloorsOverWalks } = {}): Mesh[] {
  const g = trackGeometry(doc);
  const path = racePath(doc);
  if (!g || !path) return [];
  const t = g.track;
  const out: Mesh[] = [];
  const half = t.width / 2;
  // A race path that is also a road is drawn as a race road; one that isn't gets only its start line and arches.
  const road = pathDrawn(path);
  // Over or under the map's other drawn paths where they overlap (pathDrawLevels: a road over the paths and trails
  // that run into it); `up` is how far above a lone road's height it is drawn.
  const level = pathDrawLevels(doc.paths).get(path.id) ?? { rank: 0, lift: pathBaseLift(path) };
  const rank = level.rank;
  const up = level.lift - 0.04;
  const [bias, paint, startLine] = [pathDepthBias(rank), pathDepthBias(rank, 1), pathDepthBias(rank, 2)];
  const on = (lift: number): RibbonGround | null => (doc.terrain ? { terrain: doc.terrain, lift } : null);
  const ends = (above = 0) => endsAt(o.floors, above);
  if (road) {
    const cols = Math.max(2, Math.ceil(t.width / 3));
    // Asphalt and dirt as race tracks always were; any other path style in its own surface.
    const look = PATH_LOOKS[path.style];
    const surfaceId = path.style === 'dirt' ? 'core.pbr_forest' : path.style === 'asphalt' ? 'core.pbr_asphalt' : look.surface;
    const tint = path.style === 'dirt' ? '#b49a74' : path.style === 'asphalt' ? null : look.tint;
    const scale = pavingRepeat(surfaceId, look);
    // The ground material as the road's own, with its depth bias.
    const roadMat = styler.ownSurfaceMaterial(doc, surfaceId, tint, `${name}_surface`);
    roadMat.zOffset = bias.factor;
    roadMat.zOffsetUnits = bias.units;
    out.push(strip(scene, `${name}_surface`, roadStrip(doc, -half, half, cols, 0.04 + up), roadMat, (c, s) => [((c / cols) * t.width) / scale, s / scale], undefined, on(0.04 + up), ends()));
    if (path.style === 'asphalt') {
      const white = flat(scene, `${name}_paint`, '#e8e8e2', paint.factor, 0, paint.units);
      out.push(strip(scene, `${name}_edge_l`, roadStrip(doc, -half + 0.5, -half + 0.8, 1, 0.06 + up, 'edge'), white, undefined, undefined, on(0.06 + up), ends(0.02)));
      out.push(strip(scene, `${name}_edge_r`, roadStrip(doc, half - 0.8, half - 0.5, 1, 0.06 + up, 'edge'), white, undefined, undefined, on(0.06 + up), ends(0.02)));
      out.push(strip(scene, `${name}_centre`, roadStrip(doc, -0.15, 0.15, 1, 0.06 + up), white, undefined, (s) => Math.floor(s / 3) % 2 === 0, on(0.06 + up), ends(0.02)));
    }
  }
  if (road && t.curbs) {
    const red = flat(scene, `${name}_curb_red`, '#c8322a', paint.factor, 0, paint.units);
    const white = flat(scene, `${name}_curb_white`, '#ecebe6', paint.factor, 0, paint.units);
    for (const [side, from, to] of [['l', -half - 1.1, -half + 0.1], ['r', half - 0.1, half + 1.1]] as const) {
      const rows = roadStrip(doc, from, to, 1, 0.1 + up, 'kerb');
      out.push(strip(scene, `${name}_curb_${side}_r`, rows, red, undefined, (s) => Math.floor(s / 2) % 2 === 0, on(0.1 + up), ends()));
      out.push(strip(scene, `${name}_curb_${side}_w`, rows, white, undefined, (s) => Math.floor(s / 2) % 2 === 1, on(0.1 + up), ends()));
    }
  }
  // Chequered start/finish line: two rows of squares across the road.
  const line = g.gates[0]!;
  const finish = g.loop ? null : g.gates[g.gates.length - 1]!;
  for (const [k, gate] of [line, finish].entries()) {
    if (!gate) continue;
    const squares = Math.max(6, Math.round(t.width));
    const size = t.width / squares;
    const black = flat(scene, `${name}_chq_b`, '#141414', startLine.factor, 0, startLine.units);
    const whiteSq = flat(scene, `${name}_chq_w`, '#f2f2f2', startLine.factor, 0, startLine.units);
    for (const [colour, mat] of [[0, black], [1, whiteSq]] as const) {
      const vd = new QuadBuffer();
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < squares; i++) {
          if ((i + row) % 2 !== colour) continue;
          const a0 = -half + i * size;
          const a1 = a0 + size;
          const b0 = (row - 1) * size;
          const b1 = b0 + size;
          const pt = (lat: number, along: number): [number, number, number] => {
            const x = gate.x + gate.dz * lat + gate.dx * along;
            const z = gate.z - gate.dx * lat + gate.dz * along;
            return [x, roadSurfaceY(doc.terrain, x, z, gate.y) + 0.08 + up, z];
          };
          vd.quad(pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1));
        }
      }
      out.push(vd.mesh(scene, `${name}_chequer${k}_${colour}`, mat, ends(0.04)));
    }
  }
  if (o.arches !== false) out.push(...arches(scene, doc, name));
  for (const m of out) {
    m.isPickable = false;
    m.freezeWorldMatrix();
  }
  return out;
}

/** An arch over each checkpoint: two posts and a banner; the start/finish one bigger and chequered. */
function arches(scene: Scene, doc: MapDocument, name: string): Mesh[] {
  const g = trackGeometry(doc)!;
  const out: Mesh[] = [];
  const post = flat(scene, `${name}_post`, '#3a3f48', 0);
  const banner = flat(scene, `${name}_banner`, '#f2c14e', 0, 0.35);
  const startBanner = flat(scene, `${name}_banner_start`, '#f2f2f2', 0, 0.2);
  g.gates.forEach((gate, i) => {
    const start = i === 0 || (!g.loop && i === g.gates.length - 1);
    const reach = gate.half + 1.8;
    const h = start ? 6 : 4.5;
    const yaw = Math.atan2(gate.dx, gate.dz);
    for (const side of [-1, 1]) {
      const x = gate.x + gate.dz * reach * side;
      const z = gate.z - gate.dx * reach * side;
      const y = roadSurfaceY(doc.terrain, x, z, gate.y);
      const p = CreateBox(`${name}_gate${i}_post${side}`, { width: 0.4, depth: 0.4, height: h }, scene);
      p.position.set(x, y + h / 2, z);
      p.material = post;
      out.push(p);
    }
    const b = CreateBox(`${name}_gate${i}_banner`, { width: reach * 2 + 0.4, height: start ? 1.4 : 0.7, depth: 0.15 }, scene);
    b.position.set(gate.x, roadSurfaceY(doc.terrain, gate.x, gate.z, gate.y) + h - (start ? 0.7 : 0.35), gate.z);
    b.rotation.y = yaw;
    b.material = start ? startBanner : banner;
    out.push(b);
  });
  return out;
}

const flats = new WeakMap<Scene, Map<string, StandardMaterial>>();

export function flat(scene: Scene, name: string, hex: string, zOffset: number, glow = 0, zOffsetUnits = 0): StandardMaterial {
  let cache = flats.get(scene);
  if (!cache) flats.set(scene, (cache = new Map()));
  const key = `${hex}|${zOffset}|${glow}|${zOffsetUnits}`;
  let m = cache.get(key);
  if (!m) {
    m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.1, 0.1, 0.1);
    m.emissiveColor = Color3.FromHexString(hex).scale(glow);
    m.zOffset = zOffset;
    m.zOffsetUnits = zOffsetUnits;
    cache.set(key, m);
  }
  return m;
}

/**
 * A mesh along the road from rows of points across it (see roadStrip), optionally only the stretches `keep` accepts
 * (dashes, curb stripes); `ground`: the ground it lies on, so that it follows it between its points too (ribbonTriangles);
 * `ends`: what takes away the parts under floors (endsAt); `sides`: its edges go down to the ground (pathSkirt.ts).
 */
export function strip(scene: Scene, name: string, road: RibbonRows, material: StandardMaterial, uv?: (col: number, s: number) => [number, number], keep?: (s: number) => boolean, ground?: RibbonGround | null, ends?: Ends, sides = false): Mesh {
  const mesh = new Mesh(name, scene);
  if (layStrip(mesh, road, uv, keep, ground, ends, sides)) mesh.material = material;
  return mesh;
}

type Ends = (ribbon: RibbonMesh) => RibbonMesh;
/** A ribbon `above` its road's surface (its paint: 2 cm), ended where that runs in under a floor (underFloors.ts). */
export const endsAt = (floors: FloorsOverWalks | undefined, above = 0): Ends | undefined => floors && ((ribbon) => floors.cut(ribbon, above));

/** A strip's corners and triangles put on its mesh, new or drawn before (false: it has none). */
export function layStrip(mesh: Mesh, road: RibbonRows, uv?: (col: number, s: number) => [number, number], keep?: (s: number) => boolean, ground?: RibbonGround | null, ends?: Ends, sides = false): boolean {
  return put(mesh, ribbonTriangles(road, uv, keep, ground), ends, sides ? ground?.terrain : null);
}

/** Triangles lying on the ground put on their mesh, facing up, but for what `ends` takes away, with sides down to `terrain` (false: nothing is left). */
function put(mesh: Mesh, { positions, uvs, indices }: RibbonTriangles, ends?: Ends, terrain?: TerrainData | null): boolean {
  const whole: RibbonMesh = { positions, uvs, indices: upward(positions, indices), normals: [] };
  VertexData.ComputeNormals(positions, whole.indices, whole.normals);
  const full = terrain ? withSides(whole, terrain) : whole;
  const drawn = ends ? ends(full) : full;
  if (!drawn.indices.length) return false;
  Object.assign(new VertexData(), drawn).applyToMesh(mesh);
  return true;
}

/** Wind every triangle so it faces up (the road's sides depend on which way the track runs). */
function upward(p: number[], idx: number[]): number[] {
  const out = idx.slice();
  for (let i = 0; i < out.length; i += 3) {
    const [a, b, c] = [out[i]! * 3, out[i + 1]! * 3, out[i + 2]! * 3];
    const ux = p[b]! - p[a]!;
    const uz = p[b + 2]! - p[a + 2]!;
    const vx = p[c]! - p[a]!;
    const vz = p[c + 2]! - p[a + 2]!;
    // Same sense as the terrain's up-facing triangles (see MapStyler.buildTerrain).
    if (uz * vx - ux * vz > 0) [out[i + 1], out[i + 2]] = [out[i + 2]!, out[i + 1]!];
  }
  return out;
}

class QuadBuffer {
  readonly positions: number[] = [];
  readonly uvs: number[] = [];
  readonly indices: number[] = [];
  quad(a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]): void {
    const base = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c, ...d);
    this.uvs.push(0, 0, 0, 0, 0, 0, 0, 0);
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  mesh(scene: Scene, name: string, material: StandardMaterial, ends?: Ends): Mesh {
    const mesh = new Mesh(name, scene);
    if (put(mesh, this, ends)) mesh.material = material;
    return mesh;
  }
}

/** Dispose road meshes and the road's own surface material (the paint and curb materials are shared per scene). */
export function disposeRoadMeshes(meshes: readonly Mesh[]): void {
  for (const m of meshes) {
    if (m.name.endsWith('_surface')) m.material?.dispose();
    m.dispose();
  }
}

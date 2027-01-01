import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { perfOn } from './perfSwitches.ts';

/**
 * Shadow proxies (docs/PERF_96.md, "Market Town on an M1 Pro"): the shadow map's stand-ins for static geometry.
 * The level is one mesh per material over the whole map (64 on Market Town) and every untinted prop model is a
 * source mesh per material with instances, so each shadow cascade drew all of them: about 400 of a high-quality
 * frame's 600 shadow draws, for triangles that never move. Here their triangles are merged, in world space, into one
 * mesh per PROXY_CELL square (and face-culling mode), drawn only into the shadow map; the originals still draw and
 * catch shadows as before. Anything that moves, is see-through or alpha-tested, skinned, or has levels of detail
 * casts on its own as before, except GPU instances of a prop with levels of detail (cheaper small casters,
 * docs/PERF_SHADOW_CASTERS_2026-11-17.md; `?perfoff=smallcasters`: on its own as before): they cast through the proxies
 * at full detail, whatever level the camera draws them at.
 */

/** Static casters are merged per square of this many metres (so each cascade draws only the squares it covers). */
export const PROXY_CELL = 48;
/** A thin-instanced mesh is merged only up to this many vertices over all its copies (the proxy copies each one). */
const THIN_VERTEX_CAP = 120_000;

interface Cell {
  positions: number[];
  normals: number[];
  indices: number[];
}

/**
 * Which winding is the front of every merged square (Babylon's usual one): a mesh whose material says the other has its
 * triangles turned as they are merged, so a square is one mesh for its culled faces and one for the two-sided, not two of
 * each (`?perfoff=proxyjoin`: by winding too, as before).
 */
const FRONT = Material.CounterClockWiseSideOrientation;

/** Triangles of static geometry sorted into squares, keyed `<cull>:<orientation>:<x>:<z>`. */
export interface ProxyCells {
  cells: Map<string, Cell>;
  /** Meshes merged (each now casts through its squares instead of itself). */
  merged: number;
}

/** The mesh whose geometry and material a (possibly instanced) mesh draws with. */
const geometryOf = (m: AbstractMesh): Mesh | null => (m.isAnInstance ? (m as InstancedMesh).sourceMesh : m instanceof Mesh ? m : null);

/**
 * Whether a mesh can cast through a proxy: placed for good (its world matrix frozen), drawn, opaque without an alpha
 * test, not skinned or morphed, no levels of detail (but a GPU instance of a model with levels casts its full detail,
 * `lodInstances`, unless a level is a turning picture card or nothing at all), not a prop that can break, not a parked
 * instance source (its copies are merged instead), not hidden away out of the world (sources sit at y -10000).
 */
export function proxyable(m: AbstractMesh, lodInstances = perfOn('smallcasters')): boolean {
  if (m.isDisposed() || !m.isEnabled() || !m.isVisible || !m.isWorldMatrixFrozen || m.renderingGroupId !== 0) return false;
  // A prop that can break (propVisuals.ts marks its meshes) casts on its own: a proxy would keep its shadow once it is
  // broken (its node switched off), until the proxies were rebuilt. On its own its shadow goes with it.
  // (So does a wall that can, made again with every break: breakWallVisuals.ts, `castsAlone`.)
  const md = m.metadata as { breakable?: boolean; castsAlone?: boolean } | null;
  if (md?.breakable === true || md?.castsAlone === true) return false;
  const g = geometryOf(m);
  if (!g || g.getTotalVertices() === 0 || g.skeleton || g.morphTargetManager) return false;
  const lods = g.getLODLevels();
  if (lods.length && !(lodInstances && m.isAnInstance && lods.every((l) => !!l.mesh && l.mesh.billboardMode === Mesh.BILLBOARDMODE_NONE))) return false;
  // Thin instances only when they never change (the border's trees, rocks and facades say so); destructibles' do.
  if (g.hasThinInstances && (!(m.metadata as { staticThin?: boolean } | null)?.staticThin || g.thinInstanceCount * g.getTotalVertices() > THIN_VERTEX_CAP)) return false;
  if (!m.isAnInstance && g.hasInstances) return false;
  const mat = g.material as (StandardMaterial & { needAlphaTesting?: () => boolean; needAlphaBlending?: () => boolean }) | null;
  if (!mat || mat.alpha < 0.99 || mat.needAlphaTesting?.() || mat.needAlphaBlending?.() || mat.opacityTexture) return false;
  if (!g.getVerticesData(VertexBuffer.PositionKind) || !g.getIndices()) return false;
  return m.getBoundingInfo().boundingBox.minimumWorld.y > -1000;
}

/**
 * Sort the triangles of `meshes` (proxyable) into PROXY_CELL squares by their centre, in world space, faces turned so
 * that each square's culling (back faces culled or not, and which winding is the front) is the source's.
 */
export function sortIntoCells(meshes: readonly AbstractMesh[]): ProxyCells {
  const cells = new Map<string, Cell>();
  const p = new Vector3();
  const n = new Vector3();
  const oneFront = perfOn('proxyjoin');
  let merged = 0;
  for (const m of meshes) {
    const g = geometryOf(m);
    const pos = g?.getVerticesData(VertexBuffer.PositionKind);
    const nrm = g?.getVerticesData(VertexBuffer.NormalKind);
    const idx = g?.getIndices();
    if (!g || !pos || !idx) continue;
    merged++;
    // Each thin instance is a copy at its own matrix (then the mesh's own); a plain mesh is one copy. Faces are turned
    // for a mirrored mesh, never for a mirrored copy, as the engine draws them (content/thinCopies.ts).
    const placed = m.getWorldMatrix();
    const flip = placed.determinant() < 0;
    const thin = (g.hasThinInstances ? g.thinInstanceGetWorldMatrices() : []).map((t) => t.multiply(placed));
    for (const world of thin.length ? thin : [placed]) {
      const mat = g.material as { backFaceCulling?: boolean; _getEffectiveOrientation?: (mesh: Mesh) => number } | null;
      const cull = mat?.backFaceCulling !== false ? 'cull' : 'both';
      const own = mat?._getEffectiveOrientation?.(g) ?? 0;
      const orientation = oneFront ? FRONT : own;
      const turn = flip !== (orientation !== own);
      // Per square, this mesh's vertex index → the square's (each vertex copied once into each square that uses it).
      const remap = new Map<string, Map<number, number>>();
      for (let t = 0; t + 2 < idx.length; t += 3) {
        const a = idx[t]!;
        const b = idx[t + 1]!;
        const c = idx[t + 2]!;
        const cx = (pos[a * 3]! + pos[b * 3]! + pos[c * 3]!) / 3;
        const cy = (pos[a * 3 + 1]! + pos[b * 3 + 1]! + pos[c * 3 + 1]!) / 3;
        const cz = (pos[a * 3 + 2]! + pos[b * 3 + 2]! + pos[c * 3 + 2]!) / 3;
        Vector3.TransformCoordinatesFromFloatsToRef(cx, cy, cz, world, p);
        const key = `${cull}:${orientation}:${Math.floor(p.x / PROXY_CELL)}:${Math.floor(p.z / PROXY_CELL)}`;
        let cell = cells.get(key);
        if (!cell) cells.set(key, (cell = { positions: [], normals: [], indices: [] }));
        let map = remap.get(key);
        if (!map) remap.set(key, (map = new Map()));
        for (const v of turn ? [a, c, b] : [a, b, c]) {
          let at = map.get(v);
          if (at === undefined) {
            at = cell.positions.length / 3;
            map.set(v, at);
            Vector3.TransformCoordinatesFromFloatsToRef(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!, world, p);
            cell.positions.push(p.x, p.y, p.z);
            if (nrm) {
              Vector3.TransformNormalFromFloatsToRef(nrm[v * 3]!, nrm[v * 3 + 1]!, nrm[v * 3 + 2]!, world, n);
              n.normalize();
              cell.normals.push(n.x, n.y, n.z);
            } else cell.normals.push(0, 1, 0);
          }
          cell.indices.push(at);
        }
      }
    }
  }
  return { cells, merged };
}

/** The plain material the shadow map's stand-ins draw with (one a scene for each culling and winding). */
export function shadowProxyMaterial(scene: Scene, cull: 'cull' | 'both', orientation: number): StandardMaterial {
  const matName = `shadowProxyMat_${cull}_${orientation}`;
  let mat = scene.getMaterialByName(matName) as StandardMaterial | null;
  if (!mat) {
    mat = new StandardMaterial(matName, scene);
    mat.backFaceCulling = cull === 'cull';
    mat.sideOrientation = orientation;
    mat.disableLighting = true;
  }
  return mat;
}

/**
 * Build the proxies for `meshes` (those that aren't proxyable are left out and returned in neither list): one mesh per
 * square and culling mode, drawn by no camera (layer mask 0; the shadow map's list is set by hand, without a layer
 * check). `tag` keeps batches' names apart.
 */
export function buildShadowProxies(scene: Scene, meshes: readonly AbstractMesh[], tag = '0'): { proxies: Mesh[]; sources: AbstractMesh[] } {
  const sources = meshes.filter((m) => proxyable(m));
  if (!sources.length) return { proxies: [], sources: [] };
  const { cells } = sortIntoCells(sources);
  const proxies: Mesh[] = [];
  for (const [key, cell] of cells) {
    if (!cell.indices.length) continue;
    const [cull, orientation] = key.split(':');
    const mat = shadowProxyMaterial(scene, cull as 'cull' | 'both', Number(orientation));
    const mesh = new Mesh(`shadowProxy_${tag}_${key}`, scene);
    const vd = new VertexData();
    vd.positions = cell.positions;
    vd.normals = cell.normals;
    vd.indices = cell.positions.length / 3 > 65535 ? new Uint32Array(cell.indices) : cell.indices;
    vd.applyToMesh(mesh);
    // Its triangles are on the graphics card now, and nothing reads them back (a rebuild starts again from the
    // sources): no copy kept in the page. Kept, they were plain number arrays, eight bytes a coordinate: 220 MB of
    // Flavius Rule's 1 GB script heap (docs/PERF_FLAVIUS_MEMORY_2026-11-16.md; `?perfoff=proxydata` keeps them).
    if (perfOn('proxydata')) mesh.geometry?.clearCachedData();
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.layerMask = 0;
    mesh.receiveShadows = false;
    mesh.freezeWorldMatrix();
    mesh.metadata = { shadowProxy: true };
    proxies.push(mesh);
  }
  return { proxies, sources };
}

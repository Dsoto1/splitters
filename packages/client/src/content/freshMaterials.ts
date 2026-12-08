import { Material } from '@babylonjs/core/Materials/material';
import { UniqueIdGenerator } from '@babylonjs/core/Misc/uniqueIdGenerator';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { perfOn } from '../game/perfSwitches.ts';

/** Materials made from this id on (in freshMaterials) skip Babylon's dirty walk; Infinity outside it. */
let freshFrom = Infinity;
let freshPatched = false;

/**
 * Run `fn` (instancing a character's files, which clones their materials; content/characters.ts calls it through
 * setInstanceWrap, which GameView sets, so this stays off the menu's first load) with the new materials' dirty marks skipped
 * (Performance round 5, docs/perf/2026-12-03-perf-round5.md): each texture and mode a clone sets walks every mesh in
 * the scene looking for the material's submeshes (Material._markAllSubMeshesAsDirty), some 4,000 meshes in a big match,
 * a dozen times a material: most of a body's build time on St. Jasper's. A material made inside `fn` is on no drawn mesh
 * yet, so the walk finds nothing to mark; its first draw works its shader out afresh anyway. `?perfoff=freshmats` walks.
 */
export function freshMaterials<T>(fn: () => T): T {
  if (!perfOn('freshmats')) return fn();
  if (!freshPatched) {
    freshPatched = true;
    const proto = Material.prototype as unknown as { _markAllSubMeshesAsDirty(f: unknown): void; uniqueId: number };
    const mark = proto._markAllSubMeshesAsDirty;
    proto._markAllSubMeshesAsDirty = function (this: { uniqueId: number }, f: unknown) {
      if (this.uniqueId >= freshFrom) return;
      mark.call(this, f);
    };
  }
  const outer = freshFrom;
  freshFrom = Math.min(outer, (UniqueIdGenerator as unknown as { _UniqueIdCounter: number })._UniqueIdCounter);
  try {
    return fn();
  } finally {
    freshFrom = outer;
  }
}

interface WalkSubMesh {
  _drawWrappers: ({ defines?: { markAllAsDirty?: unknown } | null; materialContext?: unknown } | undefined)[];
  _mayRenderWithMaterial(m: unknown): boolean;
  getMaterial(getDefault: boolean, passId: number): unknown;
}
interface WalkMesh {
  subMeshes?: WalkSubMesh[];
  instances?: WalkMesh[];
}
interface WalkMaterial {
  meshMap: Record<string, WalkMesh | undefined> | null;
  _materialContext: unknown;
  _blockDirtyMechanism: boolean;
  getSubMaterial?: unknown;
  getScene(): { blockMaterialDirtyMechanism: boolean; meshes: WalkMesh[]; multiMaterials: { subMaterials: unknown[] }[]; _defaultMaterial?: unknown };
}

/**
 * Materials ever set as a mesh's material for one render pass (AbstractMesh.setMaterialForRenderPass): walked the old way.
 * (Babylon lists those in the map too, but takes a mesh out of it when its own `material` changes, even if the pass's is
 * the same one.)
 */
const passMaterials = new WeakSet<object>();
let walkInstalled = false;
/** Meshes a dirty mark looked at, by way (tests and perf runs: `walks()`). */
const walkCounts = { mapped: 0, whole: 0, meshes: 0 };
export function walks(): Readonly<typeof walkCounts> {
  return walkCounts;
}

/** Whether a material can be drawn on a mesh that doesn't list it in its own `material` (so its map can't find them all). */
function drawnElsewhere(mat: WalkMaterial): boolean {
  if (mat.getSubMaterial !== undefined || passMaterials.has(mat)) return true;
  const scene = mat.getScene();
  if (scene._defaultMaterial === mat) return true;
  for (const mm of scene.multiMaterials) if (mm.subMaterials.includes(mat)) return true;
  return false;
}

/** The inner loop of Babylon's Material._markAllSubMeshesAsDirty (9.32), for one mesh. */
function markMesh(mat: WalkMaterial, mesh: WalkMesh, func: (defines: unknown) => void): void {
  if (!mesh.subMeshes) return;
  for (const subMesh of mesh.subMeshes) {
    const drawWrappers = subMesh._drawWrappers;
    if (!drawWrappers.length || !subMesh._mayRenderWithMaterial(mat)) continue;
    for (let passId = 0; passId < drawWrappers.length; passId++) {
      const drawWrapper = drawWrappers[passId];
      if (!drawWrapper) continue;
      if (subMesh.getMaterial(true, passId) !== mat || !drawWrapper.defines || !drawWrapper.defines.markAllAsDirty) continue;
      if (mat._materialContext === drawWrapper.materialContext) func(drawWrapper.defines);
    }
  }
}

/**
 * Big battles step 3 (docs/perf/2026-12-07-big-battles.md): every material's dirty mark, not only a fresh body's, walks
 * only the meshes it can be drawn on. Babylon's walk (Material._markAllSubMeshesAsDirty) looks at every mesh in the
 * scene for each texture, mode or alpha a material changes; a new effect's or muzzle flash's material sets half a
 * dozen, and on a map of 5,000 meshes that walk was most of what starting an effect cost (net in: a remote player's
 * first muzzle flash, 1-2 ms each, 40 at once as a fight comes into view). The scene already keeps each material's
 * meshes (`material.meshMap`, Babylon's `useMaterialMeshMap`, on by default: every `mesh.material =` updates it), so
 * the walk goes over those and their instances (an instance draws with its source's material). The cases the map can't
 * see are walked as before: a multi-material and its sub-materials, a material set for one render pass, the scene's
 * default material. The same submeshes are marked (test/materialWalk.test.ts compares with Babylon's walk).
 * `?perfoff=matwalk` walks every mesh.
 */
export function installMaterialWalk(): void {
  if (walkInstalled || !perfOn('matwalk')) return;
  walkInstalled = true;
  const meshProto = AbstractMesh.prototype as unknown as { setMaterialForRenderPass(id: number, m: object | undefined): void };
  const setForPass = meshProto.setMaterialForRenderPass;
  meshProto.setMaterialForRenderPass = function (this: unknown, id: number, m: object | undefined) {
    if (m) passMaterials.add(m);
    setForPass.call(this, id, m);
  };
  const proto = Material.prototype as unknown as { _markAllSubMeshesAsDirty(f: (d: unknown) => void): void };
  // (After freshMaterials' patch, when it is in: a fresh material still skips the walk altogether.)
  const whole = proto._markAllSubMeshesAsDirty;
  babylonWalk = whole;
  proto._markAllSubMeshesAsDirty = function (this: WalkMaterial, func: (d: unknown) => void) {
    const scene = this.getScene();
    if (scene.blockMaterialDirtyMechanism || this._blockDirtyMechanism) return;
    const map = this.meshMap;
    if (!map || drawnElsewhere(this)) {
      walkCounts.whole++;
      walkCounts.meshes += scene.meshes.length;
      return whole.call(this, func);
    }
    walkCounts.mapped++;
    for (const id in map) {
      const mesh = map[id];
      // (Babylon empties a gone or re-materialled mesh's entry but keeps the key: MapMaker redraws thousands of meshes
      // with the same kit materials, so the keys are let go here or the map would only grow.)
      if (!mesh) {
        delete map[id];
        continue;
      }
      walkCounts.meshes++;
      markMesh(this, mesh, func);
      if (mesh.instances) for (const inst of mesh.instances) markMesh(this, inst, func);
    }
  };
}

/** Babylon's own walk, as it was before installMaterialWalk. */
let babylonWalk: ((f: (d: unknown) => void) => void) | null = null;

/** Babylon's own walk over every mesh (tests: the same submeshes marked). */
export function wholeWalk(mat: unknown, func: (d: unknown) => void): void {
  if (babylonWalk) return babylonWalk.call(mat, func);
  const m = mat as WalkMaterial;
  for (const mesh of m.getScene().meshes) markMesh(m, mesh, func);
}

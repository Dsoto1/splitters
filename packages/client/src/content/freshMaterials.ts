import { Material } from '@babylonjs/core/Materials/material';
import { UniqueIdGenerator } from '@babylonjs/core/Misc/uniqueIdGenerator';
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

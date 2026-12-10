import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';

/**
 * Instance sources parked out of sight (y -10000; docs/perf/2026-12-08-ipad-load-speed.md, "Parked sources"): a static
 * model's merged meshes and their levels of detail (`ModelLibrary.staticSources`, `instantiateWhole`, a held gun's
 * levels), which only their GPU instances and the prop batches draw. Babylon still walked each of them every frame
 * (ready check, world matrix, level of detail, frustum test) to find it out of view: on St. Jasper's about a third of the
 * walk's candidates. The match's candidate list (game/meshSelection.ts) leaves them out; an instance activates its
 * source (and the source's level) itself, as before.
 */
interface Parkable {
  _ttParked?: boolean;
}

/** Mark `m` as a parked source: never drawn on its own, only through its instances (or copied from). */
export function parkSource(m: AbstractMesh): void {
  (m as unknown as Parkable)._ttParked = true;
}

export function isParked(m: AbstractMesh): boolean {
  return (m as unknown as Parkable)._ttParked === true;
}

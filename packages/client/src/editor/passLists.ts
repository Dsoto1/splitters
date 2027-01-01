import { SubMesh } from '@babylonjs/core/Meshes/subMesh';

interface PassLists {
  _drawWrappers: unknown[];
  _currentMaterials: unknown[];
  _removeDrawWrapper(passId: number, disposeWrapper?: boolean, immediate?: boolean): void;
}

let installed = false;

/**
 * A render pass that goes takes nothing off a mesh it never drew. Babylon numbers every pass anew (a match's shadow maps and
 * the rest: 13 a Test on Medium) and never gives a number twice; as one goes it writes an empty place under its number on
 * every mesh of every scene, and the two lists there grow up to that number. MapMaker's scene is parked while a Test runs
 * and never drew in the Test's passes: its thousands of meshes kept a little more after every Test, for good
 * (docs/perf/2026-12-27-mapmaker-memory.md).
 */
export function installShortPassLists(): void {
  if (installed) return;
  installed = true;
  const proto = SubMesh.prototype as unknown as PassLists;
  const remove = proto._removeDrawWrapper;
  proto._removeDrawWrapper = function (this: PassLists, passId, disposeWrapper, immediate) {
    if (passId < this._drawWrappers.length || passId < this._currentMaterials.length) remove.call(this, passId, disposeWrapper, immediate);
  };
}

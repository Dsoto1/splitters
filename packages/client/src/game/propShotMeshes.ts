import { testMode } from '../testMode.ts';
import { PropShotShapes, propShotFiles, type MapDocument, type PhysicsWorld, type ShotMesh } from '@tiletrigger/shared';

/**
 * Bullets' shot shapes in the browser (shared sim/propShotShapes.ts), from the models the renderer has already loaded:
 * no file is fetched for them, and nothing waits for them. ModelLibrary hands every prop and kit model it loads here
 * (game/propShotModels.ts: the session taps the match's ModelLibrary, → `offerPropMesh`, level of detail 0, in the model's frame as drawn; a match in its
 * worker gets them by message, LocalTransport); each physics world attached to a map
 * (`attachPropShots`: the browser host's match, and your shots' prediction) adds a model's shape as it arrives and
 * tests that model's props by it from then on. Until then, and for a model that never loads, its props are boxes.
 *
 * With the match on the page, the host's match and your prediction switch a model in the same call (one listener
 * loop, between ticks). With it in its worker (the default) the host switches when the message arrives, a few
 * milliseconds after your prediction: in that moment a predicted tracer may end on a box the host already sees past,
 * or the other way; the host's impact events place the marks either way. A guest's prediction switches when its own
 * renderer has the model, with the same proviso.
 */
const meshes = new Map<string, ShotMesh>();
const listeners = new Set<(file: string, mesh: ShotMesh) => void>();

/** A prop or kit model's level-0 triangles (`file` relative to the public folder): kept, and every attached world told. */
export function offerPropMesh(file: string, mesh: ShotMesh): void {
  if (meshes.has(file) || !/^(props|kit)\//.test(file)) return;
  meshes.set(file, mesh);
  for (const l of listeners) l(file, mesh);
}

// Test mode only: how many watch the shapes (each match's prediction and the browser host's; M01d's retention check).
if (testMode()) (globalThis as unknown as { __propShotListeners: () => number }).__propShotListeners = () => listeners.size;

/** Every model offered so far, and each one offered from now on (until the returned stop): the page hands them to a match worker. */
export function watchPropMeshes(each: (file: string, mesh: ShotMesh) => void): () => void {
  for (const [f, m] of meshes) each(f, m);
  listeners.add(each);
  return () => void listeners.delete(each);
}

/**
 * Test `physics`' props by their shot shapes as their models load (those already loaded at once). Returns the detach,
 * which frees the shapes: call it before the physics world goes.
 */
export function attachPropShots(physics: PhysicsWorld, map: MapDocument): () => void {
  const wanted = new Set(propShotFiles(map));
  const shapes = new PropShotShapes();
  for (const f of wanted) {
    const m = meshes.get(f);
    if (m) shapes.add(f, m);
  }
  physics.usePropShots(shapes, map);
  const listen = (file: string, mesh: ShotMesh): void => {
    if (!wanted.has(file) || shapes.get(file)) return;
    shapes.add(file, mesh);
    physics.refreshPropShots();
  };
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
    physics.clearPropShots();
    shapes.free();
  };
}

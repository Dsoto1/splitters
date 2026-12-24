import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Effect } from '@babylonjs/core/Materials/effect';

/** Drop what an effect was built with: the callbacks and fallbacks that name its material, a mesh, and so its scene. */
function letGo(effect: Effect): void {
  const e = effect as unknown as { _processCodeAfterIncludes?: unknown; _processFinalCode?: unknown; _fallbacks?: unknown };
  e._processCodeAfterIncludes = undefined;
  e._processFinalCode = null;
  e._fallbacks = null;
  effect.onCompiled = null;
  effect.onError = null;
}

/**
 * Let go of a disposed scene that the engine's shader cache still reaches (the memory probe, fix 3c). Babylon keeps
 * each compiled effect in the engine for every later scene to reuse, and with it the callbacks it was built with:
 * the material plugin manager's code hook (`_processCodeAfterIncludes`, which holds its material and so its scene),
 * the material's `onCompiled` / `onError` and the fallbacks (which name a mesh). A Test's match scene, disposed on Back
 * to MapMaker, stayed reachable through the effects it compiled first: on Iron Maw with 15 bots each one held about
 * 200 MB. A compiled effect never runs those again (a reuse calls its own callback; a lost context rebuilds from the
 * processed code), so they are dropped from every effect that is ready. An effect still compiling needs its own until it
 * is done (or has failed) and drops them then: nobody asks again before the next match ends, and until then the match
 * that just ended stayed in memory at the menu. Returns how many it let go at once.
 */
export function scrubCompiledEffects(engine: AbstractEngine): number {
  const table = (engine as unknown as { _compiledEffects?: Record<string, Effect> })._compiledEffects;
  if (!table) return 0;
  let n = 0;
  for (const effect of Object.values(table)) {
    if (!effect) continue;
    if (effect.isReady()) {
      letGo(effect);
      n++;
    } else {
      effect.onCompileObservable.addOnce(letGo);
      effect.onErrorObservable.addOnce(letGo);
    }
  }
  return n;
}

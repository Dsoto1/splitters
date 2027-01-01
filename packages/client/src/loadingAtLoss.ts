import { Effect } from '@babylonjs/core/Materials/effect';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';

/**
 * What was still loading as the graphics context was lost comes right once it is back (docs/LOADING.md, "A lost graphics
 * context while a match loads"). Babylon makes everything again that was there; what was on its way it got wrong in three ways:
 *
 * - **A picture still on its way.** Its texture belongs to the context that is gone: the browser refuses to select it, and the
 *   one selected before takes the picture. It gets a texture of the new context here as its picture comes, and everything
 *   waiting for it goes on as usual (Babylon's own second copy takes its place later, as for every texture).
 * - **A compressed picture read again while it is drawn with.** Babylon finds it selected in its slot and doesn't see that
 *   another slot is live. Its slot is made the live one here.
 * - **A shader finished while the context was gone.** The browser knows none of its pictures then, and Babylon strikes each one
 *   it can't find off the shader's list, for good: made again, it asked for none, and the browser refused to draw with it.
 *   Its list stays whole here.
 *
 * Seen on High as a match started: the texture hit was one of those everything is drawn onto, or whole families of things
 * (every plant, or the ground and the walls) were missing, for the rest of the match.
 */
interface Uploads {
  _gl: WebGL2RenderingContext | null;
  onContextLostObservable: { add(f: () => void): unknown };
  _createHardwareTexture(): InternalTexture['_hardwareTexture'];
  _getTextureTarget(texture: InternalTexture): number;
  _bindTextureDirectly(target: number, texture: InternalTexture, forUpdate: boolean, force: boolean): unknown;
}

/** The engine's ways onto the card whose first argument is the texture: a picture's, a compressed level's, a level's bytes'. */
const WAYS = ['_prepareWebGLTexture', '_uploadCompressedDataToTextureDirectly', '_uploadDataToTextureDirectly'] as const;

/** Once, as the engine is made (engine.ts): before anything else stands in front of its uploads. */
export function installLoadingAtLoss(engine: object): void {
  const e = engine as Uploads & Record<(typeof WAYS)[number], (texture: InternalTexture, ...rest: unknown[]) => unknown>;
  let lost = false;
  e.onContextLostObservable.add(() => (lost = true));
  for (const way of WAYS) {
    const go = e[way];
    if (typeof go !== 'function') continue;
    e[way] = function (this: typeof e, texture, ...rest) {
      // (Freed meanwhile: Babylon leaves it alone. Before any loss a picture's way selects it rightly by itself.)
      if (texture._hardwareTexture && (lost || way !== '_prepareWebGLTexture')) {
        // (Asking the browser makes the page wait for the card: only once a context was lost.)
        if (lost && !e._gl!.isTexture(texture._hardwareTexture.underlyingResource as WebGLTexture)) renew(texture);
        e._bindTextureDirectly(e._getTextureTarget(texture), texture, true, lost);
      }
      return go.call(this, texture, ...rest);
    };
  }
  keepPictureLists();

  /** A texture of the context there is now, its settings to be told to it anew. */
  function renew(texture: InternalTexture): void {
    texture._hardwareTexture = e._createHardwareTexture();
    texture._cachedWrapU = texture._cachedWrapV = texture._cachedWrapR = texture._cachedAnisotropicFilteringLevel = texture._cachedCoordinatesMode = null;
  }
}

interface Finishing {
  _engine: { _gl?: WebGL2RenderingContext | null; _contextWasLost?: boolean };
  _samplerList: string[];
  _onRenderingStateCompiled(pipeline: unknown): void;
}
let listsKept = false;

function keepPictureLists(): void {
  if (listsKept) return;
  listsKept = true;
  const proto = Effect.prototype as unknown as Finishing;
  const finish = proto._onRenderingStateCompiled;
  if (typeof finish !== 'function') return;
  proto._onRenderingStateCompiled = function (this: Finishing, pipeline) {
    // (Babylon's flag stays up until it has made everything again: the browser's own goes down before that.)
    const gone = this._engine._contextWasLost || this._engine._gl?.isContextLost?.();
    const whole = gone ? this._samplerList.slice() : null;
    finish.call(this, pipeline);
    if (whole) this._samplerList = whole;
  };
}

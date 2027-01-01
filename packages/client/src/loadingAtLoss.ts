import { Effect } from '@babylonjs/core/Materials/effect';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';

/**
 * What was still loading as the graphics context was lost comes right once it is back (docs/LOADING.md, "A lost graphics
 * context while a match loads"). Babylon makes everything again that was there; what was on its way it got wrong in six ways:
 *
 * - **A picture still on its way.** Its texture belongs to the context that is gone: the browser refuses to select it, and the
 *   one selected before takes the picture. It gets a texture of the new context here as its picture comes, and everything
 *   waiting for it goes on as usual (Babylon's own second copy takes its place later, as for every texture).
 * - **A compressed picture read again while it is drawn with.** Babylon finds it selected in its slot and doesn't see that
 *   another slot is live. Its slot is made the live one here.
 * - **A shader finished while the context was gone.** The browser knows none of its pictures then, and Babylon strikes each one
 *   it can't find off the shader's list, for good: made again, it asked for none, and the browser refused to draw with it.
 *   Its list stays whole here.
 * - **A shape made while the context was gone.** Babylon makes the shapes of the scene again, and this one wasn't in it yet: its
 *   buffers are the old context's for good (the bodies bots have at a distance: nobody to be seen there). Every shape is looked at
 *   once, as it is first drawn after a loss, and made again from its own numbers where its buffers are gone.
 * - **A picture read back from the card while the context was gone.** The browser gives zeros and says nothing, and what is made of
 *   them stays (our own furniture's and roofs' surfaces black: game/kitOne.ts). Such a reading waits until the picture is back.
 * - **A picture asked for while it is made again.** It counts as on its way then, so whoever asks waits for it; Babylon puts it in
 *   its place and tells nobody. Every model that shares it waited for good (all the trees, a roof, the gun in your hands). They
 *   are told here.
 *
 * Seen on High as a match started: the texture hit was one of those everything is drawn onto, or whole families of things
 * (every plant, or the ground and the walls) were missing, for the rest of the match.
 */
interface Uploads {
  _gl: WebGL2RenderingContext | null;
  _contextWasLost?: boolean;
  onContextLostObservable: { add(f: () => void): unknown };
  onContextRestoredObservable: { add(f: () => void): unknown };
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
  e.onContextLostObservable.add(() => {
    lost = true;
    losses++;
    watchShapes();
    tellWhoWaits();
  });
  // (Whatever was drawn before all was made again says nothing: looked at anew.)
  e.onContextRestoredObservable.add(() => void losses++);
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

  // (Asked of the engine's kind at each reading: Babylon adds the way to read with a file of its own, later than this.)
  type Read = (texture: InternalTexture, ...rest: unknown[]) => Promise<unknown>;
  const kind = Object.getPrototypeOf(e) as { _readTexturePixels?: Read };
  const gone = () => !!e._contextWasLost || !!e._gl?.isContextLost?.();
  (e as unknown as { _readTexturePixels: Read })._readTexturePixels = function (this: typeof e, texture, ...rest) {
    const read = () => kind._readTexturePixels!.call(this, texture, ...rest);
    if (!gone()) return read();
    return (async () => {
      // (`isReady` goes down as Babylon makes the picture again and up once it is there; freed meanwhile: nothing to read.)
      while (texture._hardwareTexture && (gone() || !texture.isReady)) await new Promise((r) => setTimeout(r, 50));
      return texture._hardwareTexture ? read() : null;
    })();
  };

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

interface Shape {
  _engine: { _gl?: WebGL2RenderingContext | null };
  _indexBuffer: { underlyingResource: unknown } | null;
  _vertexBuffers: Record<string, { getBuffer(): { underlyingResource: unknown } | null }>;
  _rebuild(): void;
  _bind(effect: unknown, index?: unknown, ...rest: unknown[]): void;
}
let losses = 0;
let shapesWatched = false;
/** At which loss, or return, each shape was looked at last. */
const lookedAt = new WeakMap<object, number>();

/** (From the first loss on: without one nothing stands before a draw.) */
function watchShapes(): void {
  if (shapesWatched) return;
  shapesWatched = true;
  const proto = Geometry.prototype as unknown as Shape;
  const bind = proto._bind;
  proto._bind = function (this: Shape, effect, index, ...rest) {
    if (lookedAt.get(this) !== losses) {
      lookedAt.set(this, losses);
      const gl = this._engine._gl;
      const gone = (b: { underlyingResource: unknown } | null | undefined) => !!b?.underlyingResource && !gl!.isBuffer(b.underlyingResource as WebGLBuffer);
      if (gl && (gone(this._indexBuffer) || Object.values(this._vertexBuffers).some((v) => gone(v.getBuffer())))) {
        const was = this._indexBuffer;
        this._rebuild();
        if (index === was) index = this._indexBuffer;
      }
    }
    return bind.call(this, effect, index, ...rest);
  };
}

let waitersTold = false;

/** (From the first loss on.) A picture made again takes its place by `_swapAndDie`, and is ready right after. */
function tellWhoWaits(): void {
  if (waitersTold) return;
  waitersTold = true;
  const proto = InternalTexture.prototype;
  const swap = proto._swapAndDie;
  proto._swapAndDie = function (this: InternalTexture, target: InternalTexture, ...rest: [boolean?]) {
    swap.call(this, target, ...rest);
    queueMicrotask(() => {
      if (!target.isReady || !target.onLoadedObservable.hasObservers()) return;
      target.onLoadedObservable.notifyObservers(target);
      target.onLoadedObservable.clear();
    });
  };
}

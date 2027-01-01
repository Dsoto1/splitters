import { ThinEngine } from '@babylonjs/core/Engines/thinEngine';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { Observable } from '@babylonjs/core/Misc/observable';
import { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import '@babylonjs/core/Engines/Extensions/engine.readTexture';
import { expect, it, vi } from 'vitest';
import { installLoadingAtLoss } from '../src/loadingAtLoss.ts';

/**
 * A picture goes into its own texture, whatever slot is live and whichever context its texture was made in (loadingAtLoss.ts).
 * Babylon's own selecting and uploading, over a graphics context that knows its textures, its live slot and what each slot
 * holds; a texture of a lost context is refused, as a browser refuses it, and the slot keeps what it has.
 */
function engine(mended = true) {
  let context = 1;
  let live = 0;
  const slots: ({ name: string; of: number } | null)[] = [];
  const written: string[] = [];
  const gl = new Proxy({} as Record<string, unknown>, { get: (t, k) => (k in t ? t[k as string] : typeof k === 'string' && /^[A-Z]/.test(k) ? 0 : () => undefined) });
  Object.assign(gl, {
    TEXTURE0: 0,
    TEXTURE_2D: 3553,
    activeTexture: (n: number) => void (live = n),
    bindTexture: (_: number, t: { name: string; of: number } | null) => void (!t || t.of === context ? (slots[live] = t) : undefined),
    isTexture: (t: { of: number }) => t.of === context,
  });
  const write = () => void written.push(slots[live]?.name ?? 'nothing');
  let made = 0;
  const e = Object.assign(Object.create(ThinEngine.prototype), {
    _gl: gl,
    _caps: { maxTextureSize: 4096 },
    _features: {},
    _boundTexturesCache: {} as Record<number, unknown>,
    _boundUniforms: {},
    _activeChannel: 0,
    _currentTextureChannel: -1,
    onContextLostObservable: new Observable<void>(),
    onContextRestoredObservable: new Observable<void>(),
    _createHardwareTexture: () => ({ underlyingResource: { name: `new${++made}`, of: context } }),
    _uploadCompressedDataToTextureDirectly: write,
  });
  if (mended) installLoadingAtLoss(e);
  return {
    e,
    written,
    texture: (name: string) => ({ name, type: -1, format: -1, _hardwareTexture: { underlyingResource: { name, of: context } }, _associatedChannel: -1, _cachedWrapU: 1, onLoadedObservable: new Observable() }),
    draw: (slot: number, t: object) => ((e._activeChannel = slot), e._bindTextureDirectly(3553, t)),
    picture: (t: object) => e._prepareWebGLTexture(t, '.webp', null, { width: 4, height: 4 }, false, true, false, () => (write(), false), 3),
    compressed: (t: object) =>
      (KhronosTextureContainer2.prototype as unknown as { _createTexture: (this: unknown, d: object, t: object) => void })._createTexture.call({ _engine: e }, { transcodedFormat: 37808, mipmaps: [{ width: 4, height: 4, data: new Uint8Array(16) }] }, t),
    /** Lost, back, and Babylon's record of the slots wiped, as it does. */
    lose: () => {
      e.onContextLostObservable.notifyObservers();
      context++;
      slots.length = 0;
      Object.assign(e, { _boundTexturesCache: {}, _currentTextureChannel: -1 });
      e.onContextRestoredObservable.notifyObservers();
    },
  };
}

it('a picture still on its way as the context is lost goes into a texture of the new one, and who waits for it hears of it', () => {
  for (const way of ['picture', 'compressed'] as const) {
    const g = engine();
    const late = g.texture('late');
    let heard = 0;
    late.onLoadedObservable.add(() => heard++);
    g.lose();
    const depth = g.texture('depth');
    g.draw(0, depth);
    g[way](late);
    expect([way, g.written]).toEqual([way, ['new1']]);
    if (way === 'picture') expect(heard).toBe(1);
    expect(late._cachedWrapU).toBeNull();
    // (Without it: into the texture drawn with last.)
    const was = engine(false);
    const lost = was.texture('late');
    was.lose();
    was.draw(0, was.texture('depth'));
    was[way](lost);
    expect(was.written).toEqual(['depth']);
  }
});

it('a compressed picture drawn with already goes into itself while another slot is live', () => {
  const into = (mended: boolean) => {
    const g = engine(mended);
    const [map, depth] = [g.texture('map'), g.texture('depth')];
    // The map in slot 2, the depth texture in slot 7; the next draw finds the map in its slot, so slot 7 stays live.
    g.draw(2, map);
    g.draw(7, depth);
    g.draw(2, map);
    g.compressed(map);
    return g.written;
  };
  expect([into(false), into(true)]).toEqual([['depth'], ['map']]);
});

it('a picture freed while it was on its way is left alone', () => {
  const g = engine();
  const gone = { ...g.texture('gone'), _hardwareTexture: null };
  g.lose();
  g.picture(gone);
  expect([g.written, gone._hardwareTexture]).toEqual([[], null]);
});

it('a shader finished while the context is gone asks for all its pictures once it is made again', () => {
  engine();
  /** As Babylon fills a shader in: a picture the browser doesn't know goes off the list. */
  const pipeline = (known: string[]) => ({
    program: {},
    setEngine: () => undefined,
    _fillEffectInformation: (_e: unknown, _b: unknown, _n: unknown, _u: unknown, list: string[], samplers: Record<string, number>) => {
      for (let i = 0; i < list.length; i++) if (!known.includes(list[i]!)) list.splice(i--, 1);
      list.forEach((n, i) => (samplers[n] = i));
    },
  });
  const shader = (graphics: object) =>
    Object.assign(Object.create(Effect.prototype), { _engine: { bindSamplers: () => undefined, ...graphics }, _samplerList: ['albedo', 'bump', 'unused', 'bend'], _samplers: {}, _attributesNames: [], onCompileObservable: new Observable() });
  const has = ['albedo', 'bump', 'bend'];
  for (const graphics of [{ _contextWasLost: true }, { _gl: { isContextLost: () => true } }]) {
    const e = shader(graphics);
    e._onRenderingStateCompiled(pipeline([]));
    e._engine = { bindSamplers: () => undefined };
    e._onRenderingStateCompiled(pipeline(has));
    expect([e.getSamplers(), e._samplers]).toEqual([has, { albedo: 0, bump: 1, bend: 2 }]);
  }
  // (With the context there, as Babylon does it: what the shader doesn't take goes off the list.)
  const plain = shader({ _contextWasLost: false });
  plain._onRenderingStateCompiled(pipeline(has));
  expect(plain.getSamplers()).toEqual(has);
});

it('a shape made while the context was gone is made again as it is first drawn; one that is there is left as it is', () => {
  const g = engine();
  const alive = new Set<unknown>(['there', 'new']);
  let asked = 0;
  const drawn: unknown[][] = [];
  const shape = (buffer: string) => {
    let now = buffer;
    let made = 0;
    return Object.assign(Object.create(Geometry.prototype), {
      _engine: { _gl: { isBuffer: (b: unknown) => (asked++, alive.has(b)) }, bindBuffers: (_v: unknown, index: { underlyingResource: unknown }) => void drawn.push([index.underlyingResource, now]) },
      _indexBuffer: { underlyingResource: buffer },
      _vertexBuffers: { position: { getBuffer: () => ({ underlyingResource: now }) } },
      isReady: () => true,
      made: () => made,
      _rebuild(this: { _indexBuffer: unknown }) {
        made++;
        now = 'new';
        this._indexBuffer = { underlyingResource: 'new' };
      },
    });
  };
  g.lose();
  const [gone, there] = [shape('gone'), shape('there')];
  for (let i = 0; i < 3; i++) for (const s of [gone, there]) s._bind({ key: 'pbr' }, s._indexBuffer);
  expect([gone.made(), there.made()]).toEqual([1, 0]);
  expect(drawn).toEqual([['new', 'new'], ['there', 'there'], ['new', 'new'], ['there', 'there'], ['new', 'new'], ['there', 'there']]);
  // (Asked once a loss, not with every draw.)
  const before = asked;
  there._bind({ key: 'pbr' }, there._indexBuffer);
  expect(asked).toBe(before);
  g.lose();
  there._bind({ key: 'pbr' }, there._indexBuffer);
  expect(asked).toBeGreaterThan(before);
});

it('a picture read back while the context is gone is read once it is there again, and not at all if it was freed', async () => {
  vi.useFakeTimers();
  try {
    const { e, texture } = engine();
    const card = { now: 'zeros' };
    const sync = vi.spyOn(ThinEngine.prototype as unknown as { _readTexturePixelsSync(): unknown }, '_readTexturePixelsSync').mockImplementation(() => card.now);
    const read = async (t: object) => {
      let got: unknown = 'waits';
      void e._readTexturePixels(t, 4, 4).then((v: unknown) => (got = v));
      await vi.advanceTimersByTimeAsync(0);
      return () => got;
    };
    const [picture, freed] = [{ ...texture('a'), isReady: true }, { ...texture('b'), isReady: true }];
    e._contextWasLost = true;
    const [one, two] = [await read(picture), await read(freed)];
    // (Back, and the picture on its way again.)
    e._contextWasLost = false;
    picture.isReady = false;
    (freed as { _hardwareTexture: unknown })._hardwareTexture = null;
    await vi.advanceTimersByTimeAsync(500);
    expect([one(), two()]).toEqual(['waits', null]);
    picture.isReady = true;
    card.now = 'the picture';
    await vi.advanceTimersByTimeAsync(100);
    expect(one()).toBe('the picture');
    // (With the context there: at once, as ever.)
    expect((await read(picture))()).toBe('the picture');
    sync.mockRestore();
  } finally {
    vi.useRealTimers();
  }
});

it('who asks for a picture while it is made again hears of it once it is in its place', async () => {
  engine().lose();
  let arrives: (t: object) => void = () => undefined;
  const cache: object[] = [];
  const maker = { _createHardwareTexture: () => ({ setUsage: () => undefined }), getLoadedTexturesCache: () => cache, createTexture: (...a: unknown[]) => void (arrives = a[5] as typeof arrives) };
  const picture = new InternalTexture(maker as never, 1);
  Object.assign(picture, { url: 'bark.webp', isReady: true });
  // Made again: on its way, and a model asks for it now.
  picture._rebuild();
  expect(picture.isReady).toBe(false);
  let heard = 0;
  picture.onLoadedObservable.add(() => heard++);
  const again = new InternalTexture(maker as never, 1);
  again.isReady = true;
  arrives(again);
  await Promise.resolve();
  expect([picture.isReady, heard, picture.onLoadedObservable.hasObservers()]).toEqual([true, 1, false]);
});

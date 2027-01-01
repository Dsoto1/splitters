import { describe, expect, it } from 'vitest';
import { Observable } from '@babylonjs/core/Misc/observable';
import { DepthCopy, ShadowCache } from '../src/game/shadowCache.ts';

/** A WebGL2 context that records what it is asked (only what DepthCopy uses); `complete`: whether it takes the copy's framebuffers. */
function fakeGl(complete = true) {
  const calls: string[] = [];
  let fb: unknown = null;
  let able = complete;
  const C = { FRAMEBUFFER: 1, READ_FRAMEBUFFER: 2, DRAW_FRAMEBUFFER: 3, FRAMEBUFFER_BINDING: 4, READ_FRAMEBUFFER_BINDING: 5, DRAW_FRAMEBUFFER_BINDING: 6, FRAMEBUFFER_COMPLETE: 7, TEXTURE_2D: 8, TEXTURE_2D_ARRAY: 9, TEXTURE_BINDING_2D: 10, TEXTURE_BINDING_2D_ARRAY: 11, TEXTURE_MIN_FILTER: 12, TEXTURE_MAG_FILTER: 13, NEAREST: 14, DEPTH_BUFFER_BIT: 15, STENCIL_BUFFER_BIT: 16, DEPTH_ATTACHMENT: 17, DEPTH_STENCIL_ATTACHMENT: 18, NONE: 0 };
  const gl = {
    ...C,
    getParameter: (p: number) => (calls.push(`getParameter ${p}`), p === C.FRAMEBUFFER_BINDING || p === C.READ_FRAMEBUFFER_BINDING || p === C.DRAW_FRAMEBUFFER_BINDING ? fb : null),
    createTexture: () => ({ tex: true }),
    bindTexture: () => {},
    texStorage3D: () => {},
    texStorage2D: () => {},
    texParameteri: () => {},
    createFramebuffer: () => ({ fbo: calls.length }),
    bindFramebuffer: (target: number, f: unknown) => (calls.push(`bind ${target}`), (fb = f)),
    framebufferTextureLayer: () => {},
    framebufferTexture2D: () => {},
    drawBuffers: () => {},
    readBuffer: () => {},
    checkFramebufferStatus: () => (calls.push('checkFramebufferStatus'), able ? C.FRAMEBUFFER_COMPLETE : 0),
    blitFramebuffer: () => calls.push('blit'),
    deleteFramebuffer: () => {},
    deleteTexture: () => {},
  };
  return { gl, calls, bound: () => fb, setBound: (f: unknown) => (fb = f), setComplete: (on: boolean) => (able = on) };
}

describe('DepthCopy.copy (R03-DRAW)', () => {
  it("copies a layer without asking GL which framebuffer is bound, and leaves Babylon's own bound", () => {
    const g = fakeGl();
    const shadowLayer = { babylon: 'shadow map layer' };
    const engine = { _gl: g.gl, webGLVersion: 2, isWebGPU: false, _getInternalFormatFromDepthTextureFormat: () => 1, _currentFramebuffer: shadowLayer as unknown as WebGLFramebuffer };
    const rt = { _depthStencilTexture: { _hardwareTexture: {}, format: 0 }, _depthStencilTextureWithStencil: false };
    const copy = DepthCopy.create(engine as never, rt as never, 3, 1024)!;
    expect(copy).not.toBeNull();
    g.setBound(shadowLayer);
    g.calls.length = 0;
    for (let L = 0; L < 3; L++) {
      copy.copy(L, true);
      copy.copy(L, false);
    }
    expect(g.calls.filter((c) => c.startsWith('getParameter'))).toEqual([]);
    expect(g.calls.filter((c) => c === 'blit')).toHaveLength(6);
    expect(g.bound()).toBe(shadowLayer);
  });

  it('asks GL as before when the engine keeps no binding of its own', () => {
    const g = fakeGl();
    const engine = { _gl: g.gl, webGLVersion: 2, isWebGPU: false, _getInternalFormatFromDepthTextureFormat: () => 1 };
    const rt = { _depthStencilTexture: { _hardwareTexture: {}, format: 0 }, _depthStencilTextureWithStencil: false };
    const copy = DepthCopy.create(engine as never, rt as never, 1, 512)!;
    const before = { prior: true };
    g.setBound(before);
    copy.copy(0, true); // (The first also asks whether this device can.)
    expect(g.bound()).toBe(before);
    g.calls.length = 0;
    copy.copy(0, true);
    expect(g.calls.filter((c) => c.startsWith('getParameter'))).toHaveLength(2);
    expect(g.bound()).toBe(before);
  });
});

/** Medium's shadow map (one box) as far as ShadowCache looks at it, and one frame of it drawn. */
function boxShadows(g: ReturnType<typeof fakeGl>) {
  const engine = { _gl: g.gl, webGLVersion: 2, isWebGPU: false, _getInternalFormatFromDepthTextureFormat: () => 1, _currentFramebuffer: null };
  const map = {
    renderTarget: { _depthStencilTexture: { _hardwareTexture: {}, format: 0 }, _depthStencilTextureWithStencil: false },
    getSize: () => ({ width: 1024 }),
    onBeforeBindObservable: new Observable<unknown>(),
    onClearObservable: new Observable<unknown>(),
    onAfterRenderObservable: new Observable<unknown>(),
  };
  const empty = () => ({ data: [], length: 0 });
  const gen = { getShadowMap: () => map, isReady: () => true, _renderForShadowMap: (..._lists: unknown[]) => {} };
  const cache = ShadowCache.attach({ getEngine: () => engine } as never, gen as never, null)!;
  const frame = () => {
    map.onBeforeBindObservable.notifyObservers(null);
    const drawn = cache.drawsStatic(0);
    map.onClearObservable.notifyObservers(null);
    gen._renderForShadowMap(empty(), empty(), empty(), empty());
    map.onAfterRenderObservable.notifyObservers(null);
    return drawn;
  };
  return { cache, frame };
}

describe('whether this device can copy the depth', () => {
  // GL answers checkFramebufferStatus only once the graphics process has worked off everything it was given before: with
  // software rendering up to two seconds as MapMaker's Test starts, the page standing still (MM-TEST-START).
  it('is not asked as the cache is made (a match is starting), but at the first copy, once', () => {
    const g = fakeGl();
    const { cache, frame } = boxShadows(g);
    expect(cache).not.toBeNull();
    expect(g.calls).not.toContain('checkFramebufferStatus');
    expect(frame()).toBe(true);
    expect(g.calls.filter((c) => c === 'checkFramebufferStatus')).toHaveLength(1);
    // The next frames start from the kept depth: the static casters aren't drawn again, and nothing is asked again.
    expect(frame()).toBe(false);
    expect(frame()).toBe(false);
    expect(g.calls.filter((c) => c === 'checkFramebufferStatus')).toHaveLength(1);
    expect(g.calls.filter((c) => c === 'blit')).toHaveLength(3);
  });

  it("nothing is kept where it can't: every frame draws the static casters, none starts from an empty copy", () => {
    const g = fakeGl(false);
    const { frame } = boxShadows(g);
    for (let i = 0; i < 4; i++) expect(frame()).toBe(true);
    expect(g.calls).not.toContain('blit');
    expect(g.calls.filter((c) => c === 'checkFramebufferStatus')).toHaveLength(1);
  });

  it('is asked again when a lost context comes back: the "no" of a lost one, in the frames before the loss is noticed, counts for nothing', () => {
    const g = fakeGl();
    const { cache, frame } = boxShadows(g);
    g.setComplete(false);
    for (let i = 0; i < 3; i++) expect(frame()).toBe(true);
    g.setComplete(true);
    cache.restored();
    expect(frame()).toBe(true);
    // Kept again: the static casters aren't drawn every frame for the rest of the match.
    expect(frame()).toBe(false);
    expect(frame()).toBe(false);
  });
});

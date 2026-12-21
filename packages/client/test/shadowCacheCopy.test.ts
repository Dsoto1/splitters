import { describe, expect, it } from 'vitest';
import { DepthCopy } from '../src/game/shadowCache.ts';

/** A WebGL2 context that records what it is asked (only what DepthCopy uses). */
function fakeGl() {
  const calls: string[] = [];
  let fb: unknown = null;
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
    checkFramebufferStatus: () => C.FRAMEBUFFER_COMPLETE,
    blitFramebuffer: () => calls.push('blit'),
    deleteFramebuffer: () => {},
    deleteTexture: () => {},
  };
  return { gl, calls, bound: () => fb, setBound: (f: unknown) => (fb = f) };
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
    g.calls.length = 0;
    copy.copy(0, true);
    expect(g.calls.filter((c) => c.startsWith('getParameter'))).toHaveLength(2);
    expect(g.bound()).toBe(before);
  });
});

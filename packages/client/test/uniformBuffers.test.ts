import { describe, expect, it } from 'vitest';
import { ThinEngine } from '@babylonjs/core/Engines/thinEngine';
import { uniformBuffersAsked } from '../src/engine.ts';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

/** Babylon's own choice for a browser (its exception list), then ours for the page's address. */
function drawsWithBuffers(userAgent: string, search: string): boolean {
  const off = ThinEngine.ExceptionList.some((e: { key: string; capture: string | null; targets: string[] }) => !e.capture && e.targets.includes('uniformBuffer') && new RegExp(e.key).test(userAgent));
  const engine = Object.assign(Object.create(ThinEngine.prototype) as ThinEngine, { disableUniformBuffers: off, _webGLVersion: 2 });
  uniformBuffersAsked(engine, search);
  return engine.supportsUniformBuffers;
}

describe('?ubo=1', () => {
  it("leaves Babylon's choice alone without it: none in Chrome on a Mac, elsewhere yes", () => {
    for (const search of ['', '?map=st_johns', '?ubo=0', '?ubo=']) {
      expect(drawsWithBuffers(MAC, search), search).toBe(false);
      expect(drawsWithBuffers(WINDOWS, search), search).toBe(true);
    }
  });
  it('draws with uniform buffers in Chrome on a Mac too', () => {
    expect(drawsWithBuffers(MAC, '?map=st_johns&ubo=1')).toBe(true);
    expect(drawsWithBuffers(WINDOWS, '?ubo=1')).toBe(true);
  });
});

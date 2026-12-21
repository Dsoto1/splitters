import { describe, expect, it } from 'vitest';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { LAMP_INCLUDES, lampViewRect, lampsPerView, packTileCorner, viewTileShader, wholeTextureMask } from '../src/game/clusteredLights.ts';

// Split screen: clustered lamps find a pixel's tile from its own view, not the whole canvas (clusteredLights.ts,
// lampsPerView; docs/SPLIT_SCREEN.md, "Lamps in a split view").
describe('lamps in a split view', () => {
  it('patches both of Babylon\'s GLSL lamp functions (the line it replaces is still there)', () => {
    for (const name of LAMP_INCLUDES) expect(ShaderStore.IncludesShadersStore[name]).toContain('ivec2 tilePosition=ivec2(gl_FragCoord.xy*lightData.xy);');
    lampsPerView(ShaderStore.IncludesShadersStore);
    for (const name of LAMP_INCLUDES) {
      const src = ShaderStore.IncludesShadersStore[name]!;
      expect(src).not.toContain('ivec2 tilePosition=ivec2(gl_FragCoord.xy*lightData.xy);');
      expect(src).toContain('lightData.xy-vec2(floor(lightData.w/4096.)');
      expect(viewTileShader(src)).toBe(src);
    }
  });

  it('packs the view\'s corner in whole tiles: none for a full-screen view, the top half\'s 64 rows up', () => {
    // A 1280 × 720 canvas split top and bottom: each view 1280 × 360, 64 × 64 tiles.
    const h = 64 / 1280, v = 64 / 360;
    expect(packTileCorner(0, 0, h, v)).toBe(0);
    const top = packTileCorner(0, 360, h, v);
    expect(Math.floor(top / 4096)).toBe(0);
    expect(top - Math.floor(top / 4096) * 4096).toBe(64);
    const right = packTileCorner(640, 360, 64 / 640, v);
    expect([Math.floor(right / 4096), right % 4096]).toEqual([64, 64]);
  });

  it('sends the drawn viewport\'s scale and corner (WebGL), Babylon\'s own on WebGPU', () => {
    lampsPerView(ShaderStore.IncludesShadersStore);
    const sent: Record<string, number[]> = {};
    const engine = { isWebGPU: false, _viewportCached: { x: 0, y: 360, z: 1280, w: 360 }, getRenderWidth: () => 1280, getRenderHeight: () => 720 };
    const fake = {
      _horizontalTiles: 64, _verticalTiles: 64, _tileMaskBatches: 2, _sliceScale: 1, _sliceBias: 0, _sliceRanges: [0, 0], _lastBoundLightIndex: '',
      _uniformBuffer: {
        updateFloat4: (n: string, x: number, y: number, z: number, w: number) => (sent[n] = [x, y, z, w]),
        updateFloat2: (n: string, x: number, y: number) => (sent[n] = [x, y]),
        updateFloatArray: () => {},
      },
      getEngine: () => engine,
    };
    const transfer = (ClusteredLightContainer.prototype as unknown as { transferToEffect(e: unknown, i: string): unknown }).transferToEffect;
    transfer.call(fake, null, '0');
    expect(sent.vLightData).toEqual([64 / 1280, 64 / 360, 64, 64]);
    engine._viewportCached = { x: 0, y: 0, z: 1280, w: 720 };
    transfer.call(fake, null, '0');
    expect(sent.vLightData).toEqual([64 / 1280, 64 / 720, 64, 0]);
    engine.isWebGPU = true;
    transfer.call(fake, null, '0');
    expect(sent.vLightData).toEqual([64 / 1280, 64 / 720, 64, 2]);
  });

  it('never sends the mask\'s layer count as the corner when the engine has no viewport (the dark band, 2026-12-14)', () => {
    lampsPerView(ShaderStore.IncludesShadersStore);
    const sent: Record<string, number[]> = {};
    const engine: Record<string, unknown> = { isWebGPU: false, _viewportCached: { x: 0, y: 0, z: 0, w: 0 }, _currentRenderTarget: { width: 1280, height: 720 }, getRenderWidth: () => 1280, getRenderHeight: () => 720 };
    const fake = {
      _horizontalTiles: 64, _verticalTiles: 64, _tileMaskBatches: 8, _sliceScale: 1, _sliceBias: 0, _sliceRanges: [0, 0], _lastBoundLightIndex: '',
      _scene: { activeCamera: { viewport: { x: 0, y: 0.5, width: 1, height: 0.5 } } },
      _uniformBuffer: {
        updateFloat4: (n: string, x: number, y: number, z: number, w: number) => (sent[n] = [x, y, z, w]),
        updateFloat2: (n: string, x: number, y: number) => (sent[n] = [x, y]),
        updateFloatArray: () => {},
      },
      getEngine: () => engine,
    };
    const transfer = (ClusteredLightContainer.prototype as unknown as { transferToEffect(e: unknown, i: string): unknown }).transferToEffect;
    // A full-screen view drawn into its effect texture, bound before the frame's viewport is set: Babylon's fallback
    // sent the 8 layers there, and every tile moved 8 rows down.
    transfer.call(fake, null, '0');
    expect(sent.vLightData).toEqual([64 / 1280, 64 / 720, 64, 0]);
    // Straight to the canvas, no viewport yet: the camera's (the top half of a split).
    engine._currentRenderTarget = null;
    transfer.call(fake, null, '0');
    expect(sent.vLightData).toEqual([64 / 1280, 64 / 360, 64, 64]);
    expect(lampViewRect(undefined, null, undefined, 800, 600)).toEqual({ x: 0, y: 0, z: 800, w: 600 });
    expect(lampViewRect({ x: 0, y: 360, z: 1280, w: 360 }, { width: 1280, height: 720 }, undefined, 1280, 720)).toEqual({ x: 0, y: 360, z: 1280, w: 360 });
  });

  it('draws each camera\'s lamp mask over the whole mask texture, not the camera\'s half of it', () => {
    const mask = { ignoreCameraViewport: false };
    const seen: unknown[] = [];
    const update = wholeTextureMask(function (this: unknown, cam?: unknown) {
      seen.push(this, cam);
      return mask;
    });
    const self = {};
    expect(update.call(self, 'camera')).toBe(mask);
    expect(mask.ignoreCameraViewport).toBe(true);
    expect(seen).toEqual([self, 'camera']);
    expect(wholeTextureMask(() => null).call({})).toBeNull();
  });
});

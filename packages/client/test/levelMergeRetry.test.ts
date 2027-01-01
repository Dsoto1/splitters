import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { buildMapGeometry, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { cloudShadowMaterials, dressNewMaterials, enableCloudShadows } from '../src/game/cloudShadows.ts';
import { MapStyler } from '../src/mapMeshes.ts';

/**
 * The level merge fetches its walls' pictures a second time (levelMerge.ts jpegPixels), all of them or none is merged:
 * one lost request cost a whole match its merged level (PICTURE-REFUSED). It is asked for again when the wall's own
 * picture would be (pictureRetry.ts), and nobody asks once the match is left.
 */
describe('the level merge when a picture fails to load', () => {
  let doc: MapDocument;
  let boxes: readonly WorldBox[];
  let engine: NullEngine;
  let scene: Scene;
  /** The pictures asked for, in order; the next ones that fail, and how: nothing comes back, or an error page does. */
  let asked: string[] = [];
  let failing = 0;
  let how: 'lost' | 'refused' = 'lost';

  beforeAll(() => {
    doc = makeMap([{ id: 't_arch', tile: 'imperial.triumphal_arch', x: 2, y: 3, z: 0, rotation: 0 as const }], [[16, 4, 24]]);
    boxes = buildMapGeometry(doc);
  });
  beforeEach(() => {
    asked = [];
    failing = 0;
    how = 'lost';
    engine = new NullEngine();
    // (The test engine has no array textures: an empty one, the merge only hangs it on its material.)
    Object.assign(engine, { createRawTexture2DArray: () => new InternalTexture(engine, InternalTextureSource.Raw2DArray) });
    scene = new Scene(engine);
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      if (failing-- > 0) {
        if (how === 'lost') throw new TypeError('Failed to fetch');
        return { ok: false, status: 503 };
      }
      return { ok: true, status: 200, blob: async () => ({}) };
    });
    vi.stubGlobal('createImageBitmap', async () => ({ close() {} }));
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(
          readonly width: number,
          readonly height: number,
        ) {}
        getContext() {
          return { translate() {}, scale() {}, drawImage() {}, getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
        }
      },
    );
  });
  afterEach(() => {
    scene.dispose();
    engine.dispose();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /** A level built and its merge started, as a match does (game/view.ts); a merge that fails says so. */
  const merge = () => {
    const styler = new MapStyler(scene);
    styler.build(doc, boxes);
    return styler.merge('map').catch((e: unknown) => `skipped: ${String(e)}`);
  };

  it('one lost request, or one refused: merged in the same number of pieces', async () => {
    const usual = merge();
    await vi.runAllTimersAsync();
    const pieces = await usual;
    expect(pieces).toMatchObject({ before: expect.any(Number), after: expect.any(Number) });
    const pictures = asked.length;
    expect(pictures).toBeGreaterThan(0);
    for (how of ['lost', 'refused'] as const) {
      asked = [];
      failing = 1;
      const again = merge();
      await vi.runAllTimersAsync();
      expect(await again, how).toEqual(pieces);
      expect(asked, how).toHaveLength(pictures + 1);
    }
  });

  it('never served: given up as soon as the picture itself is, and the level stays as it was built, drawn once', async () => {
    failing = Infinity;
    const never = merge();
    const all = () => ({ meshes: scene.meshes.map((m) => m.name), materials: scene.materials.map((m) => m.name), textures: scene.textures.length });
    const built = all();
    let over: unknown = null;
    void never.then((r) => (over = r));
    await vi.advanceTimersByTimeAsync(3499);
    expect(over).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(over).toBe('skipped: TypeError: Failed to fetch');
    // (The patterns' texture size is merged by then, and only then the pictures' fails: nothing of it stays beside the pieces.)
    expect(all()).toEqual(built);
  });

  it("never served under moving clouds: their shade stays, which every lit material of the match waits for", async () => {
    const shade = RawTexture.CreateRGBATexture(new Uint8Array([255, 255, 255, 255]), 1, 1, scene);
    enableCloudShadows(scene, shade, new DirectionalLight('sun', new Vector3(0, -1, 0), scene));
    failing = Infinity;
    const never = merge();
    await vi.runAllTimersAsync();
    expect(await never).toBe('skipped: TypeError: Failed to fetch');
    // (As before every frame: cloudShadows.ts.)
    dressNewMaterials(scene);
    expect(cloudShadowMaterials(scene)).toBeGreaterThan(0);
    // (Thrown away with the sizes merged by then, it left the match without ground, walls, players and guns: Sandgate, 2026-12-23.)
    expect(scene.textures).toContain(shade);
    expect(shade.getInternalTexture()).not.toBeNull();
  });

  it('left while it waits: nothing is asked for any more', async () => {
    failing = Infinity;
    const left = merge();
    await vi.advanceTimersByTimeAsync(100);
    const before = asked.length;
    expect(before).toBeGreaterThan(0);
    scene.dispose();
    await vi.runAllTimersAsync();
    expect(await left).toBe('skipped: TypeError: Failed to fetch');
    expect(asked).toHaveLength(before);
  });
});

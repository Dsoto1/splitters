import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { directionAngles, portraitCamera, type PortraitFraming } from '../../../tools/content/portrait-framing.mjs';
import type { PortraitRenderer } from '../src/frontend/portraits.ts';

// The library's files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

/** The owner's framing for one look, as the generator writes it (content/characters/<id>.json `portrait`). */
const SAVED: PortraitFraming = { yaw: -30, pitch: 12, distance: 0.7, offset: [0.02, -0.05, 0.01], pose: 'idle' };
vi.mock('../src/frontend/portraitFraming.generated.ts', () => ({ PORTRAIT_FRAMING: { 'core.abe': { yaw: -30, pitch: 12, distance: 0.7, offset: [0.02, -0.05, 0.01], pose: 'idle' } } }));

/**
 * The portrait renderer draws a look with the owner's saved framing (the Character Manager's Portrait tab), so the
 * shipped pictures (tools/content/capture-portraits.mjs, renderLive) follow it; a look without one keeps the automatic
 * framing. The picture itself needs a GPU: here the camera it would be taken from is read instead.
 */
describe('portrait framing in the renderer', () => {
  let engine: NullEngine;
  let renderer: PortraitRenderer;
  let savedFraming: (look: string) => PortraitFraming | null;

  /** What the camera was last placed with (the renderer's `place`), and where that put it. */
  let placed: { base: { target: number[]; dist: number; auto: PortraitFraming }; framing: PortraitFraming; position: number[] } | null = null;

  beforeAll(async () => {
    const m = await import('../src/frontend/portraits.ts');
    savedFraming = m.savedFraming;
    await m.loadFramings(); // the framings load with the first live portrait (a dynamic import)
    type Place = (camera: { position: Vector3 }, base: { target: number[]; dist: number; auto: PortraitFraming }, framing: PortraitFraming) => void;
    const proto = m.PortraitRenderer.prototype as unknown as { place: Place; snap: () => Promise<string> };
    const place = proto.place;
    vi.spyOn(proto, 'place').mockImplementation(function (this: unknown, camera, base, framing) {
      place.call(this, camera, base, framing);
      placed = { base: structuredClone(base), framing: structuredClone(framing), position: camera.position.asArray() };
    });
    // The picture needs a GPU: the snap gives back what the camera was placed with instead.
    vi.spyOn(proto, 'snap').mockImplementation(async () => JSON.stringify(placed));
    engine = new NullEngine();
    renderer = new m.PortraitRenderer(engine);
  }, 120_000);
  afterAll(() => {
    renderer?.dispose();
    engine?.dispose();
    vi.restoreAllMocks();
  });

  const shot = async (look: string, framing?: PortraitFraming) => JSON.parse(await renderer.renderLive(look, framing)) as NonNullable<typeof placed>;

  it('renderLive uses the saved framing: the camera turned, tilted and moved as saved round the automatic aim point', async () => {
    expect(savedFraming('core.abe')).toEqual(SAVED);
    const s = await shot('core.abe');
    expect(s.framing).toEqual(SAVED);
    // Where it stands: the automatic aim point plus the offset, then the saved distance along the saved turn and tilt.
    const want = portraitCamera(s.base.target, s.base.dist, SAVED).position;
    for (let i = 0; i < 3; i++) expect(s.position[i]).toBeCloseTo(want[i]!, 5);
    const d = Vector3.FromArray(s.position).subtract(Vector3.FromArray(s.base.target).add(Vector3.FromArray(SAVED.offset)));
    expect(directionAngles([d.x, d.y, d.z]).yaw).toBeCloseTo(SAVED.yaw, 3);
    expect(directionAngles([d.x, d.y, d.z]).pitch).toBeCloseTo(SAVED.pitch, 3);
    expect(d.length() / s.base.dist).toBeCloseTo(SAVED.distance, 4);
    // Not where the automatic framing would put it.
    const auto = portraitCamera(s.base.target, s.base.dist, s.base.auto).position;
    expect(Vector3.Distance(Vector3.FromArray(auto), Vector3.FromArray(s.position))).toBeGreaterThan(0.1);
  }, 120_000);

  it('a look without one keeps the automatic framing (head and shoulders, three-quarter from the front); a framing passed in wins', async () => {
    expect(savedFraming('core.dale')).toBeNull();
    const a = await shot('core.dale');
    expect(a.framing).toEqual(a.base.auto);
    // The default view: (0.26, 0.05, 1) from the aim point (the camera looks a little below it), at the automatic distance.
    expect(a.framing.yaw).toBeCloseTo(14.6, 0);
    expect(a.framing.pitch).toBeGreaterThan(2);
    expect(a.framing.pitch).toBeLessThan(6);
    expect(a.framing.distance).toBeCloseTo(1, 1);
    const tried: PortraitFraming = { yaw: 40, pitch: -5, distance: 1.5, offset: [0, 0, 0], pose: 'idle' };
    expect((await shot('core.dale', tried)).framing).toEqual(tried);
  }, 120_000);

  it("the character page's close-ups: framed as the portrait, in a scene of their own that goes after six of them and with the page", async () => {
    const drawn = vi.spyOn(Object.getPrototypeOf(renderer) as { wide: () => Promise<Blob> }, 'wide').mockImplementation(async () => new Blob(['x']));
    const scenes = () => [...engine.scenes];
    const own = scenes();
    const still = (look: string) => renderer.still(look, () => true);
    expect(await still('core.abe')).toBeInstanceOf(Blob);
    expect(placed!.framing).toEqual(SAVED);
    const first = scenes().filter((s) => !own.includes(s));
    expect(first.length).toBe(1);
    // The next ones share it, the seventh has a new one.
    for (let i = 2; i <= 6; i++) await still('core.dale');
    expect(scenes()).toEqual([...own, ...first]);
    await still('core.dale');
    expect(first[0]!.isDisposed).toBe(true);
    expect(scenes().length).toBe(own.length + 1);
    // Nobody wants it any more: nothing drawn. The page goes, and its scene with it; the portraits' own stays.
    drawn.mockClear();
    expect(await renderer.still('core.abe', () => false)).toBeNull();
    expect(drawn).not.toHaveBeenCalled();
    renderer.rest();
    await renderer.still('core.abe', () => false);
    expect(scenes()).toEqual(own);
    expect(await still('core.abe')).toBeInstanceOf(Blob);
    renderer.rest();
  }, 120_000);
});

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS, type WeaponHold } from '@tiletrigger/shared';
import type { CharacterInstance, CharacterLibrary } from '../src/content/characters.ts';
import { holdWith } from '../src/game/attachments.ts';
import { TorsoSurface, torsoSkinAhead, torsoWork } from '../src/game/torsoSurface.ts';
import { WEAPON_ATTACHMENTS } from '@tiletrigger/shared/attachments';
import { loadWeaponTable } from '../src/weaponTableLoader.ts';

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

/**
 * HAND-SPIKE (docs/perf/2026-12-29-hand-spike.md): what is measured once for a look or a gun fell whole into one
 * frame's hand placement in the fight (9.5 to 23.2 ms in the owner's recording).
 */
describe('measurements in hand placement', () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  beforeAll(async () => {
    await loadWeaponTable();
    vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(() => ({ width: 256, height: 256 }));
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    lib = new CharacterLibrary(scene, { atlas: true });
  }, 120000);
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  const points = (t: TorsoSurface | null) => (t as unknown as { local: { asArray(): number[] }[] }).local.map((p) => p.asArray());

  it("a look's torso is read ahead, one mesh at a time, and measures the same in any pose", async () => {
    const bodies: { look: string; ch: CharacterInstance }[] = [];
    for (const look of ['core.anubis', 'core.dale']) bodies.push({ look, ch: await lib.create({ look }, `spike_${look}`) });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const r0 = torsoWork.read;
      for (const { ch, look } of bodies) torsoSkinAhead(ch.meshes, look);
      expect(torsoWork.read).toBe(r0);
      let last = r0;
      for (let i = 0; i < 40; i++) {
        vi.advanceTimersByTime(60);
        expect(torsoWork.read - last).toBeLessThanOrEqual(1);
        last = torsoWork.read;
      }
      expect(last - r0).toBeGreaterThanOrEqual(2);
      // Posed after the reading: the measurement still follows the pose.
      for (const { ch, look } of bodies) {
        let i = 0;
        for (const j of ch.joints.values()) j.rotationQuaternion = Quaternion.RotationYawPitchRoll(0.15 * ((i++ % 3) - 1), 0.1 * ((i % 5) - 2), 0).multiply(j.rotationQuaternion ?? Quaternion.Identity());
        const n = torsoWork.inMeasure;
        const got = points(TorsoSurface.measure(ch, look));
        expect(torsoWork.inMeasure).toBe(n);
        expect(got.length).toBeGreaterThan(50);
        expect(got).toEqual(points(TorsoSurface.measure(ch)));
      }
      // A look that has been measured is not read again.
      const r1 = torsoWork.read;
      for (const { ch, look } of bodies) torsoSkinAhead(ch.meshes, look);
      vi.advanceTimersByTime(600);
      expect(torsoWork.read).toBe(r1);
    } finally {
      vi.useRealTimers();
      for (const { ch } of bodies) ch.dispose();
    }
  }, 120000);

  it('a gun with a foregrip has the same hold each time it is drawn', () => {
    const def = Object.values(CORE_WEAPONS).find((d) => d.view.hold?.style === 'long' && WEAPON_ATTACHMENTS[d.id]?.underbarrel)!;
    const hold = def.view.hold as WeaponHold;
    const grip = (y: number) => ({ underbarrel: { id: 'grip', hand: [0, y, 0] } }) as unknown as Parameters<typeof holdWith>[3];
    const first = holdWith(def, hold, undefined, grip(-0.05));
    expect(first).not.toBe(hold);
    expect(holdWith(def, hold, undefined, grip(-0.05))).toBe(first);
    expect(holdWith(def, hold, undefined, grip(-0.07))).not.toBe(first);
  });
});

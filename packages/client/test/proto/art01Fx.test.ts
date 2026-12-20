/**
 * Proto (proto/art01-verify, notes only): the client end of ART01's surface chain. A terrain cell painted with each
 * ground gives that ground's surface (terrainSurfaceAt), its impact style (impactStyle) and its footstep sound
 * (footstepSoundId; the sand family plays the dirt steps, there is no footstep.sand).
 */
import { describe, expect, it } from 'vitest';
import { newTerrain, groundIndex } from '@tiletrigger/shared';
import { footstepSoundId, impactStyle, terrainSurfaceAt } from '../../src/game/fxMap.ts';

const CASES = [
  ['core.red_clay', 'dirt', 'footstep.dirt'],
  ['core.river_silt', 'sand', 'footstep.dirt'],
  ['core.rippled_sand', 'sand', 'footstep.dirt'],
] as const;

describe('ART01 grounds in play: impacts and footsteps', () => {
  for (const [id, surface, step] of CASES) {
    it(`${id}: ${surface} impacts, ${step}`, () => {
      const t0 = newTerrain(8, 2);
      const r = groundIndex(t0, id);
      expect(r).not.toBeNull();
      const t = { ...r!.terrain, materials: r!.terrain.materials.map(() => r!.value) };
      expect(terrainSurfaceAt(t, 0.5, 0.5)).toBe(surface);
      const s = impactStyle(surface);
      expect(s.surface).toBe(surface);
      expect(s.hole).toBe(true);
      expect(s.sound).toBe('soft');
      expect(footstepSoundId(terrainSurfaceAt(t, 0.5, 0.5))).toBe(step);
    });
  }
  it('Dressed Limestone path control: stone, plain hard steps', () => {
    expect(impactStyle('stone').sound).toBe('hard');
    expect(footstepSoundId('stone')).toBe('footstep');
  });
});

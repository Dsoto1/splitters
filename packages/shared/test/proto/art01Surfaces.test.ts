/**
 * Proto (proto/art01-verify, notes only, never merges): ART01's three grounds resolve to the surface type, impact,
 * ballistic class, footstep family and terrain kind GPT's checklist expects, with Dressed Limestone as the path control.
 * Chain: content/materials.json `surface` → sim/surfaceTypes.ts materialSurface → content/surface-types.json (impact,
 * ballistic, footstep family) → client game/fxMap.ts (impactStyle, footstepSoundId; see packages/client/test/proto).
 */
import { describe, expect, it } from 'vitest';
import { CORE_MATERIALS, isGroundMaterial, terrainMaterialFor } from '../../src/index.ts';
import { SURFACE_TYPES, materialBallisticOf, materialSurface } from '../../src/sim/surfaceTypes.ts';
import { surfaceMaterial } from '../../src/sim/gunplay.ts';

const CASES = [
  // id, surface, impact sound, debris, ballistic, footstep family, terrain kind
  ['core.red_clay', 'dirt', 'soft', ['dust', 'chips'], 'soil', 'dirt', 'dirt'],
  ['core.river_silt', 'sand', 'soft', ['dust', 'chips'], 'soil', 'sand', 'sand'],
  ['core.rippled_sand', 'sand', 'soft', ['dust', 'chips'], 'soil', 'sand', 'sand'],
] as const;

describe('ART01 grounds: surface, impact and footsteps', () => {
  for (const [id, surface, sound, debris, ballistic, footstep, kind] of CASES) {
    it(`${id} plays as ${surface}`, () => {
      const def = CORE_MATERIALS.find((m) => m.id === id);
      expect(def?.category).toBe('Ground');
      expect(isGroundMaterial(id)).toBe(true);
      expect(materialSurface(id)).toBe(surface);
      const t = SURFACE_TYPES[materialSurface(id)];
      expect(t.impact.sound).toBe(sound);
      expect(t.impact.decal).toBe('hole');
      expect([...t.impact.debris]).toEqual(debris);
      expect(materialBallisticOf(id)).toBe(ballistic);
      expect(surfaceMaterial(id)).toBe(ballistic);
      expect(t.footstep).toBe(footstep);
      expect(terrainMaterialFor(id)).toBe(kind);
    });
  }

  it('Dressed Limestone (the path control) stays stone, hard steps, not a ground', () => {
    expect(materialSurface('core.pbr_limestone')).toBe('stone');
    expect(SURFACE_TYPES.stone.impact.sound).toBe('hard');
    expect(SURFACE_TYPES.stone.footstep).toBe('hard');
    expect(surfaceMaterial('core.pbr_limestone')).toBe('stone');
    expect(isGroundMaterial('core.pbr_limestone')).toBe(false);
  });
});

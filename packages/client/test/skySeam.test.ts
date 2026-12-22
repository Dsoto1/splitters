import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { SKIES, buildMapGeometry, type MapDocument } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

// The sky is one picture wrapped round. Due west its two ends meet, and a pixel block across the join reads as if it
// spanned the whole picture: with an anisotropic filter it averages places all round the sky, drawn as a bright upright
// line (docs/LOOK.md, "The sky's join"). So no sky picture may have that filter, however it was made.

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function sky(id: string, hours?: number, cycling = false) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const styler = { groundMaterial: () => new StandardMaterial('g', scene), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('s', scene) } as unknown as MapStyler;
  const map = { ...makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]), timeOfDay: hours, backdrop: { sky: id, scenery: 'none', ground: 'none', haze: 0 } } as unknown as MapDocument;
  const backdrop = new BackdropVisuals(scene, styler, null);
  backdrop.cycling = cycling;
  backdrop.build(map, buildMapGeometry(map));
  return { map, backdrop, pictures: () => backdrop.skyBoxes().map((b) => (b.material as StandardMaterial).reflectionTexture as BaseTexture) };
}

describe('no bright line where the sky picture meets itself', () => {
  it('every sky with a picture, and the stars of space', () => {
    let seen = 0;
    for (const [id, s] of SKIES) {
      if (!s.file && id !== 'space') continue;
      const p = sky(id).pictures();
      expect(p, id).toHaveLength(1);
      expect(p[0]!.anisotropicFilteringLevel, id).toBe(1);
      seen++;
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('both pictures while one time of day blends into the next', () => {
    const p = sky('clear', 19.5).pictures();
    expect(p).toHaveLength(2);
    expect(p.map((t) => t.anisotropicFilteringLevel)).toEqual([1, 1]);
  });

  it('every picture a day cycle goes through', () => {
    const { map, backdrop, pictures } = sky('clear', 12, true);
    const seen = new Set<BaseTexture>();
    for (let h = 0; h < 24; h += 0.5) {
      backdrop.setTime(map, h, h);
      for (const t of pictures()) seen.add(t);
    }
    expect(seen.size).toBeGreaterThan(3);
    for (const t of seen) expect(t.anisotropicFilteringLevel).toBe(1);
  });
});

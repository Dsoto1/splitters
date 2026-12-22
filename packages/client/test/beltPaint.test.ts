import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { buildMapGeometry, coreMaterials } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

describe('the city blocks past the border', () => {
  it('ask only for paints that exist: an unknown one quietly becomes the theme\'s solid blocks', () => {
    const doc = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    doc.backdrop = { sky: 'clear', scenery: 'city', ground: 'concrete', haze: 0 };
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const asked = new Set<string | null>();
    const paint = new StandardMaterial('paint', s);
    const styler = {
      groundMaterial: () => paint,
      groundScale: () => 8,
      surfaceMaterial: (_: unknown, material: string | null) => (asked.add(material), paint),
    } as unknown as MapStyler;
    new BackdropVisuals(s, styler).build(doc, buildMapGeometry(doc));
    expect(asked.size).toBeGreaterThan(1);
    expect([...asked].filter((m) => !m || !coreMaterials.get(m))).toEqual([]);
  });
});

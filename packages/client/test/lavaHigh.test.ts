/**
 * Lava and acid on High (fix batch 2026-12-08; docs/LOOK.md, "Lava and acid on High"): they drew cream-white where
 * Medium draws a dark crust over orange seams. Three causes: High's height fog pooled in the lava pits (now kept off a
 * glowing pool's surface, mistClear.ts), the colour sent raw to the post-process clipped channel by channel (now tone
 * mapped as on Medium and passed on in linear light), and the scene depth read the opaque lava's own surface (now the
 * baked depth, as on Medium).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Effect } from '@babylonjs/core/Materials/effect';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { MapEntity, WaterEntity } from '@tiletrigger/shared';
import { WaterVisuals } from '../src/game/waterVisuals.ts';
import { MIST_CLEAR_MAX, mistClearAt, mistClearPools } from '../src/game/mistClear.ts';
import '../src/game/skyEffects.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 5, -10), s);
  return s;
}

const pool = (id: string, liquid: string, position: [number, number, number], size: [number, number, number]): MapEntity =>
  ({ id, kind: 'water', position, size, liquid }) as unknown as MapEntity;

describe('lava and acid on High', () => {
  it('a glowing pool reads no scene depth on High (water still does)', () => {
    const s = scene();
    const v = new WaterVisuals(s, 'high');
    const lava = v.surface('lava_1', pool('l', 'lava', [0, -5, 0], [10, 2.5, 10]) as WaterEntity, '#ff5a1a');
    const water = v.surface('water_1', pool('w', 'water', [30, 0, 0], [10, 2, 10]) as WaterEntity, '#3f8fb0');
    const defines = (m: { material: unknown }) => ((m.material as { options: { defines: string[] } }).options.defines ?? []).join(' ');
    expect(defines(lava)).toContain('EMISSIVE');
    expect(defines(lava)).not.toContain('SCENE_DEPTH');
    expect(defines(water)).toContain('SCENE_DEPTH');
  });

  it("the glowing branch tone maps itself and hands High's post-process linear light under 1", () => {
    const src = Effect.ShadersStore.ttLiquidFragmentShader!;
    const glow = src.slice(src.indexOf('#ifdef EMISSIVE'), src.indexOf('#else'));
    expect(glow).toMatch(/col = aces\(col\);\s*\n\s*if \(toneMap < 0\.5\) col = pow\(col, vec3\(2\.2\)\) \* 0\.7;/);
    // (aces is at most 1: the post-process's pre-pass target can't clip the hue.)
    expect(src).toContain('#if defined(SCENE_DEPTH) && !defined(EMISSIVE)');
  });

  it('the height fog keeps off glowing pools: their surfaces, the biggest eight', () => {
    const ents: MapEntity[] = [
      pool('lava', 'lava', [-15.5, -5, 0], [25, 2.5, 32]),
      pool('acid', 'acid', [40, 0, 0], [4, 1, 4]),
      pool('water', 'water', [80, 0, 0], [20, 2, 20]),
    ];
    const p = mistClearPools(ents);
    expect(p.count).toBe(2);
    // On the lava's surface (top -2.5), inside its edge and just over it.
    expect(mistClearAt(p, -15.5, -2.5, 0)).toBe(1);
    expect(mistClearAt(p, -27.5, -2.3, 15.5)).toBe(1);
    // Off it: beside it, well above it (the mist over a walkway stays), and on plain water.
    expect(mistClearAt(p, -30, -2.5, 0)).toBe(0);
    expect(mistClearAt(p, -15.5, 0, 0)).toBe(0);
    expect(mistClearAt(p, 80, 2, 0)).toBe(0);
    expect(mistClearAt(p, 40, 1, 0)).toBe(1);
    const many = mistClearPools(Array.from({ length: 12 }, (_, i) => pool(`l${i}`, 'lava', [i * 20, 0, 0], [2 + i, 1, 2 + i])));
    expect(many.count).toBe(MIST_CLEAR_MAX);
    // The biggest kept: the 2 m one (i = 0) is dropped, the 13 m one (i = 11) kept.
    expect(mistClearAt(many, 0, 1, 0)).toBe(0);
    expect(mistClearAt(many, 220, 1, 0)).toBe(1);
  });

  it('the fog pass knows the pools', () => {
    const src = Effect.ShadersStore.heightFogFragmentShader!;
    expect(src).toContain('uniform vec4 glowRect[8];');
    expect(src).toContain('float t = (glowTop[i] - camPos.y) / dir.y;');
    expect(src).toMatch(/\(none \|\| t <= dist \+ 0\.6\)\) \{\s*f \*= 0\.15;/);
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { fogFragment } from '@babylonjs/core/Shaders/ShadersInclude/fogFragment';
import { fogFragmentWGSL } from '@babylonjs/core/ShadersWGSL/ShadersInclude/fogFragment';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { loadMap, mapTimeOfDay, resolveBackdrop, sunAt } from '@tiletrigger/shared';
import { skyFor } from '../src/backdrop.ts';
import { ENV_TIERS, EnvMaterials, LAND_HAZE } from '../src/environment/envMaterials.ts';

// A far tree takes the haze as the hill it stands on does (docs/LOOK.md, "Far trees in their hill's haze"). The engine
// mixes the haze into land and walls as display values and into every model in linear light, with the share put to
// the power 2.2 first: on something dark, seven times as much at 300 m. Here the engine's own haze lines, as each
// material's plugins leave them, are run as numbers, in both shader languages.

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const scene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};

const LANGS = [
  ['GLSL', 0, fogFragment.shader],
  ['WGSL', 1, fogFragmentWGSL.shader],
] as const;

/** The engine's haze lines in a model's shader, with the material's plugins' text put in by the engine itself (it skips an empty one). */
function hazeLines(mat: PBRMaterial | null, language: number, engineText: string): string {
  const code = engineText.replaceAll('color', 'finalColor');
  const manager = mat?.pluginManager as unknown as { _material: object; _plugins: { getCustomCode(type: string, language: number): object | null }[]; _collectPointNames(type: string, code: object | null): void; _injectCustomCode(event: object): (type: string, code: string) => string } | undefined;
  if (!manager) return code;
  Object.defineProperty(manager._material, 'shaderLanguage', { value: language, configurable: true });
  for (const p of manager._plugins) manager._collectPointNames('fragment', p.getCustomCode('fragment', language));
  return manager._injectCustomCode({})('fragment', code);
}

const toLinear = (v: number) => v ** 2.2;
const toDisplay = (v: number) => Math.max(0, v) ** (1 / 2.2);

/** Those lines run for one colour channel: the colour, the haze's and the result as display values (0 to 1). */
const compiled = new Map<string, (colour: number, haze: number, density: number, metres: number) => number>();
function run(lines: string) {
  const known = compiled.get(lines);
  if (known) return known;
  const js = lines
    .replace(/#ifdef PBR|#ifdef FOG|#endif/g, '')
    .replace(/uniforms\.|scene\./g, '')
    .replace(/CalcFogFactor\(\)/g, 'share')
    .replace(/finalColor\s*=\s*vec4f\((.*),finalColor\.a\);/g, 'finalColor=$1;')
    .replace(/\b(?:float|vec3) (\w+)\s*=/g, 'let $1=')
    .replace(/\b(?:var|let) (\w+)\s*:\s*\w+\s*=/g, 'let $1=')
    .replace(/\bvec3f?\(/g, '(')
    .replace(/vFogInfos\.w/g, 'density')
    .replace(/\.rgb/g, '');
  const fn = new Function('finalColor', 'vFogColor', 'density', 'share', 'mix', 'sqrt', 'max', 'smoothstep', 'toLinearSpace', `${js}\nreturn finalColor;`) as (...a: unknown[]) => number;
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const made = (colour: number, haze: number, density: number, metres: number) => toDisplay(fn(toLinear(colour), toLinear(haze), density, Math.exp(-((metres * density) ** 2)), (a: number, b: number, t: number) => a * (1 - t) + b * t, Math.sqrt, Math.max, smooth, toLinear));
  compiled.set(lines, made);
  return made;
}
const drawn = (lines: string, colour: number, haze: number, density: number, metres: number) => run(lines)(colour, haze, density, metres);
/** The land's own mixing (Babylon's plain material): display values, the share as it is. */
const land = (colour: number, haze: number, density: number, metres: number) => haze + (colour - haze) * Math.exp(-((metres * density) ** 2));

const HAZE = (percent: number) => 0.0002 + (percent / 100) * 0.0014; // backdrop.ts applyHaze
const THINGS = { leaf: [44, 58, 34], bark: [70, 56, 44], rock: [128, 122, 112], straw: [176, 158, 104], snow: [236, 240, 244] };
const LEAF = 24 / 255;
const SKYLINE = 178 / 255;

describe.each(LANGS)("a far tree in its hill's haze, %s", (_, language, engineText) => {
  it.each(['env.leaf', 'env.bark', 'env.rock', 'env.rock.tall', 'env.grass', 'env.impostor.oak'])('%s at 300 m is hazed as the hill behind it, near and far looks alike', (name) => {
    for (const tier of ['low', 'high']) {
      const lines = hazeLines(new EnvMaterials(scene(), ENV_TIERS[tier]!).get(name), language, engineText);
      for (const m of [0, 25, 50, 100, 200, 300, 600]) expect(Math.abs(drawn(lines, LEAF, SKYLINE, HAZE(40), m) - land(LEAF, SKYLINE, HAZE(40), m)) * 255, `${tier}, ${m} m`).toBeLessThan(5);
    }
  });

  it('on every shipped map a leaf, bark, a rock, straw and snow stay within 5 of 255 of the land', () => {
    const lines = hazeLines(new EnvMaterials(scene(), ENV_TIERS['low']!).get('env.leaf'), language, engineText);
    const dir = new URL('../../../maps/', import.meta.url);
    let maps = 0;
    let most = { gap: 0, at: '' };
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const read = loadMap(readFileSync(new URL(f, dir), 'utf8'));
      if (!read.ok) continue;
      maps++;
      const backdrop = resolveBackdrop(read.map);
      const base = skyFor(backdrop, read.map);
      const hours = mapTimeOfDay(read.map, backdrop.sky);
      const sky = hours === null ? base : sunAt(hours, backdrop.sky, base.id === 'plain' ? base.horizon : undefined).sky;
      const haze = Color3.FromHexString(sky.horizon).asArray();
      const density = backdrop.haze > 0 && sky.id !== 'space' ? 0.0002 + backdrop.haze * 0.0014 : 0;
      for (const [thing, colour] of Object.entries(THINGS)) for (let m = 0; m <= 800; m += 50) for (const i of [0, 1, 2]) {
        const c = colour[i]! / 255;
        const gap = Math.abs(run(lines)(c, haze[i]!, density, m) - land(c, haze[i]!, density, m)) * 255;
        if (gap > most.gap) most = { gap, at: `${f}, ${thing}, ${m} m` };
      }
    }
    expect(maps).toBeGreaterThan(50);
    expect(most.gap, most.at).toBeLessThan(5);
  }, 60_000); // (It opens every map: 7 s alone, over 20 s once beside a whole run.)

  it('a person or a vehicle keeps the engine’s own haze, line for line', () => {
    expect(hazeLines(new PBRMaterial('someone', scene()), language, engineText)).toBe(hazeLines(null, language, engineText));
  });

  it('inside smoke and under water a tree is drawn as before: nothing is seen further', () => {
    const lines = hazeLines(new EnvMaterials(scene(), ENV_TIERS['low']!).get('env.leaf'), language, engineText);
    const engine = hazeLines(null, language, engineText);
    for (const density of [LAND_HAZE.none, 0.09, 0.42, 0.5]) for (const m of [1, 3, 5, 10, 20]) expect(drawn(lines, LEAF, SKYLINE, density, m)).toBeCloseTo(drawn(engine, LEAF, SKYLINE, density, m), 9);
  });
});

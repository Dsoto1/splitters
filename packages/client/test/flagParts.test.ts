/**
 * A flag and its stand in two draws (partColors.ts, flagVisuals.ts): six parts were six meshes in six materials. The parts in one mesh are
 * the same shapes in the same places, each corner with its part's colour and glow, and the shader takes both where it took the material's.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/default.fragment.js';
import '@babylonjs/core/Shaders/default.vertex.js';
import '@babylonjs/core/ShadersWGSL/default.vertex.js';
import '@babylonjs/core/ShadersWGSL/default.fragment.js';
import { FLAG_CARRIED, FLAG_DROPPED, type Faction, type ModeSnapshot } from '@tiletrigger/shared';
import { ModeVisuals, createFlagBase, createFlagModel } from '../src/game/flagVisuals.ts';
import { partsMaterial } from '../src/game/partColors.ts';
import type { RemotePose } from '../src/game/interpolation.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const off = vi.hoisted(() => new Set<string>());
vi.mock('../src/game/perfSwitches.ts', async (orig) => ({ ...(await orig<object>()), perfOn: (n: string) => !off.has(n) }));

const engines: NullEngine[] = [];
afterEach(() => {
  off.clear();
  for (const e of engines.splice(0)) e.dispose();
});
const newScene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};

/** What each part is drawn as, by its colour, its glow and whose it is: its triangles' corners in order, where they are and which way they face. */
function drawnAs(meshes: readonly AbstractMesh[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const m of meshes) {
    if (!m.isEnabled() || !m.getTotalVertices()) continue;
    const w = m.computeWorldMatrix(true);
    const [p, n, c] = [m.getVerticesData('position')!, m.getVerticesData('normal')!, m.getVerticesData('color')];
    const mat = m.material as StandardMaterial;
    for (const i of m.getIndices()!) {
      const [color, glow] = c ? [[c[4 * i]!, c[4 * i + 1]!, c[4 * i + 2]!], [0, 1, 2].map((k) => c[4 * i + k]! * c[4 * i + 3]!)] : [mat.diffuseColor.asArray(), mat.emissiveColor.asArray()];
      const part = [...color, ...glow, ...mat.specularColor.asArray(), mat.specularPower].map((v) => v.toFixed(4)).join(' ') + (/_(embers|tide)/.exec(m.name)?.[0] ?? '');
      let list = out.get(part);
      if (!list) out.set(part, (list = []));
      list.push(...Vector3.TransformCoordinates(Vector3.FromArray(p, 3 * i), w).asArray(), ...Vector3.TransformNormal(Vector3.FromArray(n, 3 * i), w).asArray());
    }
  }
  return out;
}
/** The same parts, corner by corner, to a fiftieth of a millimetre. */
function expectSame(a: Map<string, number[]>, b: Map<string, number[]>): void {
  expect([...a.keys()].sort()).toEqual([...b.keys()].sort());
  for (const [part, x] of a) {
    const y = b.get(part)!;
    expect(x.length).toBe(y.length);
    let most = 0;
    for (let i = 0; i < x.length; i++) most = Math.max(most, Math.abs(x[i]! - y[i]!));
    expect(most, part).toBeLessThan(2e-5);
  }
}
const under = (root: TransformNode) => root.getChildMeshes(false);

describe('a flag and its stand', () => {
  it('are the same shapes in the same colours and glows, in a third of the draws, in any team colour', () => {
    for (const color of ['#ff6b3d', '#3d8bff', '#12ff9a']) {
      const make = () => {
        const s = newScene();
        const [flag, base] = [createFlagModel(s, color, 'flag_x'), createFlagBase(s, color, 'flagbase_x')];
        flag.position.set(3, 1, -2);
        flag.rotation.set(0, 0.7, 1.1);
        flag.scaling.setAll(0.75);
        flag.getChildTransformNodes(false).find((n) => n.name.endsWith('_hinge'))!.rotation.y = 0.2;
        return [...under(flag), ...under(base)];
      };
      const now = make();
      off.add('flagparts');
      const before = make();
      off.clear();
      expect([now.length, before.length]).toEqual([3, 6]);
      const parts = drawnAs(now);
      expect(parts.size).toBe(6);
      expectSame(parts, drawnAs(before));
    }
  });

  it('at home the pole is drawn with the stand; taken, lying about or not quite home, each by itself: always the same triangles', () => {
    const teams = [{ id: 'embers', name: 'Embers', color: '#ff6b3d' }, { id: 'tide', name: 'Tide', color: '#3d8bff' }] as unknown as Faction[];
    const map = makeMap([{ id: 'r', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }] as Parameters<typeof makeMap>[0]);
    map.entities.push({ id: 'a', kind: 'flag', position: [2, 0.5, 3], yaw: 0, team: 'embers' } as never, { id: 'b', kind: 'flag', position: [-7.25, 0, 40.125], yaw: 0, team: 'tide' } as never);
    const play = () => {
      const s = newScene();
      const v = new ModeVisuals(s, map, teams, 'core.ctf');
      return (fl: unknown[] | null) => {
        if (fl) v.update({ fl } as unknown as ModeSnapshot, [{ slot: 4, x: 9, y: 1, z: 2, yaw: 0.6 }] as unknown as RemotePose[], 0, { x: 0, y: 0, z: 0 }, 1234);
        const drawn = s.meshes.filter((m) => m.isEnabled());
        return { draws: drawn.length, parts: drawnAs(drawn) };
      };
    };
    const now = play();
    off.add('flagparts');
    const before = play();
    off.clear();
    const homes = [[0, 0, 2, 0.5, 3, -1], [1, 0, -7.25, 0, 40.125, -1]];
    for (const [fl, draws] of [
      // Before the match says anything; both home; one carried by another, one by yourself (not seen); one fallen; one beside its stand;
      // home as a match says it, in whole centimetres.
      [null, 6], [homes, 4],
      [[[0, FLAG_CARRIED, 9, 1, 2, 4], homes[1]], 5],
      [[[0, FLAG_CARRIED, 0, 0, 0, 0], homes[1]], 3],
      [[homes[0], [1, FLAG_DROPPED, 5, 0, 5, -1]], 5],
      [[homes[0], [1, 0, -7.25, 0, 40.3, -1]], 5],
      [[homes[0], [1, 0, -7.25, 0, 40.13, -1]], 4], [homes, 4],
    ] as [unknown[] | null, number][]) {
      const [a, b] = [now(fl), before(fl)];
      expectSame(a.parts, b.parts);
      expect(a.draws).toBe(draws);
    }
  });

  it('the shader takes colour and glow from the corners, on WebGL and WebGPU alike, before it caps the light', () => {
    const s = newScene();
    const m = partsMaterial(s);
    expect(partsMaterial(s)).toBe(m);
    const plugin = m.pluginManager!.getPlugin('PartColor')!;
    for (const [lang, store] of [[ShaderLanguage.GLSL, ShaderStore.ShadersStore], [ShaderLanguage.WGSL, ShaderStore.ShadersStoreWGSL]] as const) {
      // (The engine leaves the fourth number out on a mesh that isn't see-through, so the glow has to be handed on after that.)
      const vertex = store['defaultVertexShader']!;
      expect(vertex.indexOf('#define CUSTOM_VERTEX_MAIN_END')).toBeGreaterThan(vertex.indexOf('#include<vertexColorMixing>'));
      expect(plugin.getCustomCode('vertex', lang)!['CUSTOM_VERTEX_MAIN_END']).toMatch(/vColor.*color\.a/);
      const code = plugin.getCustomCode('fragment', lang)!;
      const source = store['defaultPixelShader']!;
      const [, glow] = Object.keys(code) as [string, string];
      // Both places are there, once, and in this order: colour, then light, then glow, then the cap.
      const glowAt = [...source.matchAll(new RegExp(glow.slice(1), 'g'))].map((q) => q.index);
      expect(glowAt).toHaveLength(1);
      const colorAt = source.indexOf('#define CUSTOM_FRAGMENT_BEFORE_LIGHTS');
      expect(colorAt).toBeGreaterThan(source.search(/baseColor(\.rgb)?\*?=.*vColor/));
      expect(glowAt[0]).toBeGreaterThan(colorAt);
      expect(source.search(/finalDiffuse(: vec3f)?=clamp\(diffuseBase\*diffuseColor\+emissiveColor/)).toBeGreaterThan(glowAt[0]!);
      expect(code[glow]).toMatch(/^\$0\n/);
    }
  });
});

// SHADERS-LATE (docs/perf/2026-12-25-shaders-late): Babylon writes into a material's shader whether the mesh's indices
// are 16 or 32 bits wide. Only WebGPU reads it; on WebGL the same shader was built twice, one of them often in play.
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { ignoreIndexSize } from '../src/indexSize.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A small and a large mesh in one material, drawn: the material's programs, and each mesh's own. */
async function drawn(prepare: (e: NullEngine) => void): Promise<{ keys: string[]; small: unknown; large: unknown }> {
  const engine = new NullEngine();
  engines.push(engine);
  prepare(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 0, -6), s);
  const wood = new StandardMaterial('wood', s);
  const [small, large] = [CreateBox('crate', { size: 1 }, s), CreateBox('level', { size: 1 }, s)] as [Mesh, Mesh];
  small.material = large.material = wood;
  // (What the engine notes for a mesh of more than 65,535 corners.)
  large.geometry!.getIndexBuffer()!.is32Bits = true;
  for (let i = 0; i < 100 && !s.isReady(false); i++) await new Promise((r) => setTimeout(r, 1));
  s.render();
  const keys = Object.keys((engine as unknown as { _compiledEffects: object })._compiledEffects).filter((k) => k.startsWith('default+'));
  return { keys, small: small.subMeshes[0]!.effect, large: large.subMeshes[0]!.effect };
}

describe('one shader for a small and a large mesh of a material', () => {
  it('Babylon by itself builds two, with one line between them that WebGL never reads', async () => {
    const { keys } = await drawn(() => undefined);
    expect(keys.length).toBe(2);
    const [a, b] = keys.map((k) => k.split('\n')) as [string[], string[]];
    expect([...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))]).toEqual(['#define VERTEX_PULLING_INDEX_BUFFER_32BITS']);
  });

  it('here one, drawn with by both', async () => {
    const { keys, small, large } = await drawn(ignoreIndexSize);
    expect(keys.length).toBe(1);
    expect(keys[0]).not.toContain('32BITS');
    expect(small).not.toBeNull();
    expect(large).toBe(small);
  });

  it("the rest of a shader's lines stay as they were, and one without the line is left alone", () => {
    const engine = new NullEngine();
    engines.push(engine);
    const seen: { defines: string; whole: unknown }[] = [];
    engine.createEffect = ((_name: unknown, options: { defines: string }) => void seen.push({ defines: options.defines, whole: options })) as unknown as NullEngine['createEffect'];
    ignoreIndexSize(engine);
    const plain = { attributes: [], uniformsNames: [], uniformBuffersNames: [], samplers: [], defines: '#define A\n#define FOG', fallbacks: null, onCompiled: null, onError: null };
    const large = { ...plain, defines: '#define A\n#define VERTEX_PULLING_USE_INDEX_BUFFER\n#define VERTEX_PULLING_INDEX_BUFFER_32BITS\n#define FOG\n' };
    engine.createEffect('default', plain, engine);
    engine.createEffect('default', large, engine);
    expect(seen[0]!.whole).toBe(plain);
    expect(seen[1]!.defines).toBe('#define A\n#define VERTEX_PULLING_USE_INDEX_BUFFER\n#define FOG\n');
    // (The material's own text is its own: it compares it with the next one.)
    expect(large.defines).toContain('32BITS');
  });
});

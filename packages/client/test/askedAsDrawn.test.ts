// SHADERS-LATE (docs/perf/2026-12-25-shaders-late): while a match loads, the scene asks every mesh whether its shaders
// are built, and asking builds them. Babylon asks each mesh as it stands at that moment, so an effect with no particle
// out yet, a hidden template or a shape that only casts a shadow got a shader nobody ever sees, and the one it needs was
// built when it was first drawn, in the fight.
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { CORE_PROPS } from '@tiletrigger/shared';
import { askAsDrawn } from '../src/game/askedAsDrawn.ts';
import { FoliageVisuals } from '../src/foliage.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(asDrawn = true): Scene {
  const engine = new NullEngine();
  // (As every device players use: WebGL 2 draws instances.)
  engine.getCaps().instancedArrays = true;
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, -6), s);
  if (asDrawn) askAsDrawn(s);
  return s;
}

/** The loading screen's wait (scene.whenReadyAsync asks until everything is built). */
async function wait(s: Scene): Promise<void> {
  for (let i = 0; i < 100 && !s.isReady(false); i++) await new Promise((r) => setTimeout(r, 1));
  expect(s.isReady(false)).toBe(true);
}

/** The programs built so far: the shader's name, and whether it draws thin instances. */
function programs(s: Scene): string[] {
  const made = (s.getEngine() as unknown as { _compiledEffects: Record<string, unknown> })._compiledEffects;
  return Object.keys(made)
    .map((key) => {
      const at = key.indexOf('@');
      return `${key.slice(0, at).split('+')[0]}${key.slice(at).includes('#define THIN_INSTANCES') ? ' instanced' : ''}`;
    })
    .filter((n) => !/^(postprocess|pass|rgbd|kernel|depthBoxBlur)/i.test(n))
    .sort();
}

/** A box drawn by thin instances, `n` of them out. */
function batch(s: Scene, name: string, n = 0): Mesh {
  const mesh = CreateBox(name, { size: 1 }, s);
  mesh.material = new StandardMaterial(`${name}Mat`, s);
  mesh.thinInstanceSetBuffer('matrix', new Float32Array(16 * 4), 16, false);
  mesh.thinInstanceCount = n;
  return mesh;
}

describe('the loading screen asks each mesh for the shader it is drawn with', () => {
  it('an effect with no particle out yet: the instanced shader, once, and play builds nothing more', async () => {
    // (Babylon by itself: a plain shader that never draws, and the right one only when the first particle is out.)
    const by = scene(false);
    const theirs = batch(by, 'sparks');
    await wait(by);
    expect(programs(by)).toEqual(['default']);
    theirs.thinInstanceCount = 1;
    theirs.alwaysSelectAsActiveMesh = true;
    by.render();
    expect(programs(by)).toEqual(['default', 'default instanced']);

    const s = scene();
    const sparks = batch(s, 'sparks');
    await wait(s);
    expect(programs(s)).toEqual(['default instanced']);
    // Nothing stays of the asking: none is out, and none is drawn.
    expect(sparks.thinInstanceCount).toBe(0);
    expect(sparks.hasThinInstances).toBe(false);
    sparks.thinInstanceCount = 1;
    sparks.alwaysSelectAsActiveMesh = true;
    s.render();
    expect(programs(s)).toEqual(['default instanced']);
  });

  it('an effect with a shader of its own, hidden until it plays: the same', async () => {
    Effect.ShadersStore.askedVertexShader = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
    Effect.ShadersStore.askedPixelShader = 'void main(){ gl_FragColor = vec4(1.0); }';
    const s = scene();
    const card = batch(s, 'flame');
    card.material = new ShaderMaterial('flameMat', s, { vertex: 'asked', fragment: 'asked' }, { attributes: ['position', 'pcolor'], uniforms: ['viewProjection'] });
    card.thinInstanceSetBuffer('pcolor', new Float32Array(4 * 4), 4, false);
    card.thinInstanceCount = 0;
    card.setEnabled(false);
    await wait(s);
    expect(programs(s)).toEqual(['asked instanced']);
  });

  it('a hidden template of the woods, only ever copied: the shader its copies are drawn with, also those made in play', async () => {
    const s = scene();
    const template = CreateBox('env_tpl_oak', { size: 1 }, s);
    template.material = new StandardMaterial('bark', s);
    template.metadata = { castsNoShadow: true, envTemplate: true };
    template.setEnabled(false);
    await wait(s);
    expect(programs(s)).toEqual(['default instanced']);
    expect(template.hasThinInstances).toBe(false);
    // A batch of it, made when the first tree is that far away (EnvironmentVisuals.batch), and drawn: nothing new.
    const copy = template.clone('env_oak_l2_p0_0:0', null, true)!;
    copy.makeGeometryUnique();
    copy.setEnabled(true);
    copy.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, false);
    copy.alwaysSelectAsActiveMesh = true;
    s.render();
    expect(programs(s)).toEqual(['default instanced']);
  });

  it("the ground's plants: every model's hidden template is known for one, also a painted or an ordinary prop's", async () => {
    const s = scene();
    const f = new FoliageVisuals(s, null as never) as unknown as { bake: () => Promise<Mesh[]>; bakeOnce: (model: string) => Promise<Mesh[]> };
    // (Its file isn't loaded here: a box as FoliageVisuals.bake leaves a model's meshes.)
    f.bake = async () => {
      const m = CreateBox('foliage_fern_lod', { size: 1 }, s);
      m.material = new StandardMaterial('foliage_fern_painted', s);
      m.metadata = { gltf: 'its own' };
      m.setEnabled(false);
      return [m];
    };
    const prop = CORE_PROPS.find((p) => !p.id.startsWith('env.'))!.id;
    const [template] = await f.bakeOnce(prop);
    expect(template!.metadata).toEqual({ gltf: 'its own', envTemplate: true });
    await wait(s);
    expect(programs(s)).toEqual(['default instanced']);
  });

  it('a shape that only casts a shadow: the shadow\'s shader and no other; one that casts none is asked as ever', async () => {
    const s = scene();
    const sun = new DirectionalLight('sun', new Vector3(0, -1, 0), s);
    const shadows = new ShadowGenerator(64, sun);
    const caster = batch(s, 'props_shadow', 2);
    caster.layerMask = 0;
    shadows.getShadowMap()!.renderList = [caster];
    await wait(s);
    expect(programs(s)).toEqual(['shadowMap instanced']);
    // The sky's own little room is drawn into its cube, past the cameras' masks (skyEnvironment.ts).
    const room = CreateBox('skyEnvironment_box0', { size: 1 }, s);
    room.material = new StandardMaterial('skyEnvironment_boxMat0', s);
    room.layerMask = 0;
    await wait(s);
    expect(programs(s)).toEqual(['default', 'shadowMap instanced']);
  });

  it('a shadow\'s shape whose shader is still being built holds the loading screen as it did', async () => {
    const s = scene();
    const sun = new DirectionalLight('sun', new Vector3(0, -1, 0), s);
    const shadows = new ShadowGenerator(64, sun);
    const caster = batch(s, 'props_shadow', 2);
    caster.layerMask = 0;
    shadows.getShadowMap()!.renderList = [caster];
    const ready = shadows.isReady.bind(shadows);
    let built = true;
    shadows.isReady = (...a: Parameters<ShadowGenerator['isReady']>) => ready(...a) && built;
    await wait(s);
    built = false;
    expect(s.isReady(false)).toBe(false);
  });

  it('what has only just come in is dressed first, as the next frame would: a body waited for its shadows in between', async () => {
    const s = scene(false);
    const shadows = new ShadowGenerator(64, new DirectionalLight('sun', new Vector3(0, -1, 0), s));
    const casters = (shadows.getShadowMap()!.renderList = [] as Mesh[]);
    const fresh: Mesh[] = [];
    // (What Atmosphere.sortNew does with a mesh it hasn't seen: it catches shadows, and casts one.)
    askAsDrawn(s, {
      dress: () => {
        for (const m of fresh.splice(0)) {
          m.receiveShadows = true;
          casters.push(m);
        }
      },
    });
    const body = CreateBox('meshy_dale', { size: 1 }, s);
    body.material = new StandardMaterial('dale', s);
    fresh.push(body);
    await wait(s);
    const made = (s.getEngine() as unknown as { _compiledEffects: Record<string, unknown> })._compiledEffects;
    const bodies = Object.keys(made).filter((k) => k.startsWith('default+'));
    expect(bodies.length).toBe(1);
    expect(bodies[0]).toContain('#define SHADOWS\n');
  });

  it('a gun held in hands now, one of a batch once it lies there as a pickup: both shaders, the gun as it was', async () => {
    const s = scene(false);
    const batched = new Set<Mesh>();
    askAsDrawn(s, { batched });
    const molotov = CreateBox('whole_guns/molotov.glb', { size: 1 }, s);
    molotov.material = new StandardMaterial('Bottle', s);
    molotov.createInstance('held');
    await wait(s);
    expect(programs(s)).toEqual(['default']);
    batched.add(molotov);
    await wait(s);
    expect(programs(s)).toEqual(['default', 'default instanced']);
    expect([molotov.hasThinInstances, molotov.instances.length]).toEqual([false, 1]);
    // (Gone meanwhile: not asked any more.)
    molotov.dispose();
    await wait(s);
  });

  it('your gun, stretched at the hip and not at full aim: both shaders, also in a frame that has just drawn it', async () => {
    const s = scene(false);
    const stretched = new Map<Mesh, boolean>();
    const batched = new Set<Mesh>();
    askAsDrawn(s, { stretched, batched });
    const lens = new TransformNode('opticRoot', s);
    lens.scaling.set(1.35, 1.35, 1);
    const gun = CreateBox('view_core.pistol', { size: 1 }, s);
    gun.material = new StandardMaterial('meshy', s);
    gun.parent = lens;
    gun.alwaysSelectAsActiveMesh = true;
    s.render();
    await wait(s);
    const built = () => Object.keys((s.getEngine() as unknown as { _compiledEffects: object })._compiledEffects).filter((k) => k.startsWith('default+'));
    expect(built().map((k) => k.includes('#define NONUNIFORMSCALING\n'))).toEqual([true]);
    s.render();
    stretched.set(gun, false);
    // (Asked right after a frame that drew it: its material would answer for that one.)
    await wait(s);
    expect(built().map((k) => k.includes('#define NONUNIFORMSCALING\n')).sort()).toEqual([false, true]);
    expect(gun.nonUniformScaling).toBe(true);
    stretched.clear();
    const before = built().length;
    s.render();
    lens.scaling.setAll(1);
    s.render();
    expect(gun.nonUniformScaling).toBe(false);
    expect(built().length).toBe(before);
    // The same for a pickup to be, asked in a frame that has just drawn it.
    const pile = CreateBox('whole_guns/ak.glb', { size: 1 }, s);
    pile.material = new StandardMaterial('steel', s);
    pile.alwaysSelectAsActiveMesh = true;
    s.render();
    batched.add(pile);
    await wait(s);
    expect(programs(s)).toContain('default instanced');
  });

  it('a gun whose lens is not on yet (nothing in your hands: you start in the plane): both shaders; one no lens stretches, its own alone', async () => {
    const s = scene(false);
    const stretched = new Map<Mesh, boolean>();
    askAsDrawn(s, { stretched });
    const hold = (name: string) => {
      const m = CreateBox(name, { size: 1 }, s);
      m.material = new StandardMaterial(name, s);
      m.alwaysSelectAsActiveMesh = true;
      return m;
    };
    const ways = () => Object.keys((s.getEngine() as unknown as { _compiledEffects: object })._compiledEffects).filter((k) => k.startsWith('default+')).map((k) => k.includes('#define NONUNIFORMSCALING\n')).sort();
    stretched.set(hold('view_core.knife'), false);
    s.render();
    await wait(s);
    expect(ways()).toEqual([false]);
    const gun = hold('view_core.plasma');
    stretched.set(gun, true);
    s.render();
    await wait(s);
    expect(ways()).toEqual([false, true]);
    expect(gun.nonUniformScaling).toBe(false);
    // At the hip in play: nothing to build.
    gun.scaling.set(1.35, 1.35, 1);
    s.render();
    expect(gun.nonUniformScaling).toBe(true);
    expect(ways()).toEqual([false, true]);
  });

  it('a gun whose sharper copy has more points than 16 bits count: its shaders too, at the hip and at full aim, the gun as it was', async () => {
    const s = scene(false);
    const stretched = new Map<Mesh, boolean>();
    const sharper = new Set<Mesh>();
    askAsDrawn(s, { stretched, sharper });
    const gun = CreateBox('view_core.plasma', { size: 1 }, s);
    gun.material = new StandardMaterial('meshy', s);
    gun.alwaysSelectAsActiveMesh = true;
    stretched.set(gun, true);
    sharper.add(gun);
    s.render();
    await wait(s);
    const made = () => Object.keys((s.getEngine() as unknown as { _compiledEffects: object })._compiledEffects).filter((k) => k.startsWith('default+'));
    const ways = () => made().map((k) => [k.includes('#define NONUNIFORMSCALING\n'), k.includes('#define VERTEX_PULLING_INDEX_BUFFER_32BITS\n')].map(Number).join('')).sort();
    expect(ways()).toEqual(['00', '01', '10', '11']);
    expect([gun.nonUniformScaling, gun.geometry!.getIndexBuffer()!.is32Bits]).toEqual([false, false]);
    s.render();
    // The sharper copy itself, in your hands: nothing to build, at the hip or at full aim.
    // (The test engine doesn't count its indices' bits, a real one says so of a mesh this large.)
    const sharp = CreateBox('view_core.plasma_held', { size: 1 }, s);
    sharp.geometry!.getIndexBuffer()!.is32Bits = true;
    sharp.material = new StandardMaterial('meshy', s);
    sharp.alwaysSelectAsActiveMesh = true;
    for (const [x, y] of [[1.35, 1.35], [1, 1]] as const) {
      sharp.scaling.set(x, y, 1);
      s.render();
    }
    expect(made().length).toBe(4);
  });

  it('everything else is asked as it stands, a hidden plain mesh too (it may be shown any moment)', async () => {
    const s = scene();
    const flash = CreateBox('muzzleFlash', { size: 1 }, s);
    flash.material = new StandardMaterial('flashMat', s);
    flash.setEnabled(false);
    await wait(s);
    expect(programs(s)).toEqual(['default']);
    const more = batch(s, 'crates', 3);
    await wait(s);
    expect(programs(s)).toEqual(['default', 'default instanced']);
    expect(more.thinInstanceCount).toBe(3);
  });

  it("the scene's list of meshes is its own again, with what came and went meanwhile", () => {
    const s = scene();
    const shadows = new ShadowGenerator(64, new DirectionalLight('sun', new Vector3(0, -1, 0), s));
    const caster = batch(s, 'props_shadow', 2);
    caster.layerMask = 0;
    shadows.getShadowMap()!.renderList = [caster];
    const going = CreateBox('going', { size: 1 }, s);
    const list = s.meshes;
    const mat = new StandardMaterial('bark', s);
    let come: Mesh | null = null;
    // (Asked for the first time, a material makes a mesh and takes one away: nothing does today.)
    const ask = mat.isReadyForSubMesh.bind(mat);
    mat.isReadyForSubMesh = (...a: Parameters<StandardMaterial['isReadyForSubMesh']>) => {
      if (!come) {
        come = CreateBox('come', { size: 1 }, s);
        going.dispose();
      }
      return ask(...a);
    };
    const tree = CreateBox('tree', { size: 1 }, s);
    tree.material = mat;
    s.isReady(false);
    expect(s.meshes).toBe(list);
    expect(s.meshes.map((m) => m.name).sort()).toEqual(['come', 'props_shadow', 'tree']);
  });

  it('a mistake while asking leaves the scene as it was', () => {
    const s = scene();
    const sparks = batch(s, 'sparks');
    const list = s.meshes;
    (sparks.material as StandardMaterial).isReadyForSubMesh = () => {
      throw new Error('no');
    };
    expect(() => s.isReady(false)).toThrow('no');
    expect(s.meshes).toBe(list);
    expect(sparks.hasThinInstances).toBe(false);
  });
});

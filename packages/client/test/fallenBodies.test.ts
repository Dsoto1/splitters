/**
 * Fallen bodies left out of the views that can't see them (fallenBodies.ts). Every camera drew every one of them, up to 32, because their
 * root stays where they died. They go by where their pelvis lies now, by a room no bent or flung limb gets out of.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { BODY_SIZES, bodySizeOf } from '@tiletrigger/shared';
import { layFallen, layThing, type Fallen } from '../src/game/fallenBodies.ts';
import { BodyCull, fallenReach, measureBody, selectLiveCandidates, type BodyExtents } from '../src/game/meshSelection.ts';
import type { OneWall } from '../src/game/oneWall.ts';
import { GameView } from '../src/game/view.ts';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';
import { CharacterLibrary } from '../src/content/characters.ts';
import { ModelLibrary } from '../src/content/models.ts';
import { PickupBatch } from '../src/game/pickupBatch.ts';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';

const off = vi.hoisted(() => new Set<string>());
vi.mock('../src/game/perfSwitches.ts', async (orig) => ({ ...(await orig<object>()), perfOn: (n: string) => !off.has(n) }));
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = await orig<typeof import('@babylonjs/core/Loading/sceneLoader')>();
  return { ...real, LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts) };
});

const engines: NullEngine[] = [];
afterEach(() => {
  off.clear();
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

/** A scene with a camera at eye height looking along +z, whose candidates go by `cull`. */
function world(walls: () => OneWall | null = () => null) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const cull = new BodyCull();
  selectLiveCandidates(scene, false, cull, walls);
  const camera = new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
  camera.fov = 0.9;
  camera.minZ = 0.05;
  camera.setTarget(new Vector3(0, 1.6, 10));
  /** A body `s` times a player's size that died at x, z (its root stays there) and whose pelvis lies at `at`. */
  const fallen = (name: string, [x, z]: [number, number], at: [number, number, number], s = 1, ragdoll: Fallen['ragdoll'] | null = { tier: 'full', frozen: false }) => {
    const root = new TransformNode(name, scene);
    root.position.set(x, 0, z);
    root.scaling.setAll(s);
    const skin = CreateBox(`${name}_body`, { width: 1.8, height: 1.8, depth: 0.4 }, scene);
    skin.parent = root;
    skin.position.y = 0.9;
    skin.skeleton = new Skeleton(`${name}_s`, `${name}_s`, scene);
    skin.alwaysSelectAsActiveMesh = true;
    const joint = new TransformNode(`${name}_root`, scene);
    joint.parent = root;
    const pelvis = new TransformNode(`${name}_pelvis`, scene);
    pelvis.parent = joint;
    pelvis.position.set((at[0] - x) / s, at[1] / s, (at[2] - z) / s);
    const body: Fallen = { root, ragdoll: ragdoll ?? undefined };
    return { body, joint, pelvis, skin };
  };
  const drawn = (bodies: { body: Fallen; pelvis: TransformNode }[]) => {
    cull.clear();
    for (const b of bodies) layFallen(cull, b.body, b.pelvis);
    scene.render();
    const active = scene.getActiveMeshes();
    return active.data.slice(0, active.length).map((m) => m.name).filter((n) => n.endsWith('_body')).map((n) => n.slice(0, -5)).sort();
  };
  return { scene, cull, camera, fallen, drawn };
}

describe('a fallen body', () => {
  it('goes by where it lies, not by where it died: flung 6 m into the view, or out of it', () => {
    const { fallen, drawn } = world();
    const into = fallen('into', [0, -4], [0, 0.3, 2]);
    const outOf = fallen('outOf', [0, 3], [0, 0.3, -3]);
    const aside = fallen('aside', [2, 10], [16, 0.3, 10]);
    expect(drawn([into, outOf, aside])).toEqual(['into']);
    // Physics goes on: it is asked anew each picture, by the joints as they are.
    into.joint.position.z -= 8;
    outOf.joint.position.z += 8;
    expect(drawn([into, outOf, aside])).toEqual(['outOf']);
  });

  it('come to rest, it is looked for once, until physics takes it up again', () => {
    const { fallen, drawn } = world();
    const ragdoll = { tier: 'full', frozen: false };
    const b = fallen('b', [0, -4], [0, 0.3, 4], 1, ragdoll);
    const worked = vi.fn();
    b.pelvis.onAfterWorldMatrixUpdateObservable.add(worked);
    const look = vi.spyOn(b.pelvis, 'absolutePosition', 'get');
    expect(drawn([b])).toEqual(['b']);
    // It rests where this very picture's physics step left it.
    b.joint.position.z += 2;
    ragdoll.frozen = true;
    expect(drawn([b])).toEqual(['b']);
    expect(look).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 5; i++) expect(drawn([b])).toEqual(['b']);
    expect(look).toHaveBeenCalledTimes(2);
    // Hit again: other bones, from where it lies.
    b.body.ragdoll = { tier: 'cheap', frozen: false };
    b.joint.position.z -= 12;
    expect(drawn([b])).toEqual([]);
    expect(look).toHaveBeenCalledTimes(3);
  });

  it('is drawn while any of it can be in the picture, over each of its edges, at every size', () => {
    for (const s of [BODY_SIZES.small.scale, 1, BODY_SIZES.large.scale, 2]) {
      const { scene, camera, fallen, drawn } = world();
      const up = (z: number) => Math.tan(camera.fov / 2) * z;
      const side = (z: number) => up(z) * scene.getEngine().getAspectRatio(camera);
      // Its limbs reach as far as it is tall from the pelvis, at the most: that far outside, a hand can be in the picture.
      const far = 1.8 * s;
      const at = (name: string, x: number, y: number, z: number) => fallen(name, [0, -20], [x, y, z], s);
      const z = 12;
      const half = [at('left', -side(z) - far * 0.95, 1.6, z), at('right', side(z) + far * 0.95, 1.6, z), at('over', 0, 1.6 + up(z) + far * 0.95, z), at('under', 0, 1.6 - up(z) - far * 0.95, z), at('beside', 0.5, 0.3, -far * 0.95)];
      expect(drawn(half)).toEqual(['beside', 'left', 'over', 'right', 'under']);
      for (const b of half) b.skin.dispose();
      const clear = 3.2 * far + 2;
      expect(drawn([at('a', -side(z) - clear, 1.6, z), at('b', side(z) + clear, 1.6, z), at('c', 0, 1.6 + up(z) + clear, z), at('d', 0, 0.3, -clear)])).toEqual([]);
    }
  });

  it('is asked of each view by itself', () => {
    const { scene, cull, camera, fallen } = world();
    const other = new FreeCamera('other', new Vector3(0, 1.6, 0), scene);
    other.fov = 0.9;
    other.setTarget(new Vector3(0, 1.6, -10));
    const bodies = [fallen('ahead', [0, -30], [0, 0.3, 8]), fallen('behind', [0, 30], [0, 0.3, -8])];
    const seen: string[][] = [];
    scene.onAfterCameraRenderObservable.add(() => seen.push(scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).map((m) => m.name)));
    scene.activeCameras = [camera, other];
    cull.clear();
    for (const b of bodies) layFallen(cull, b.body, b.pelvis);
    scene.render();
    expect(seen).toEqual([['ahead_body'], ['behind_body']]);
  });

  it('is left out behind one wall too, but its pose never waits for that', () => {
    const hides = vi.fn(() => true);
    const { cull, fallen, drawn } = world(() => ({ ready: true, look: () => true, hides }) as unknown as OneWall);
    const dead = fallen('dead', [0, 20], [0, 0.3, 8]);
    expect(drawn([dead])).toEqual([]);
    expect(hides).toHaveBeenCalled();
    cull.clear();
    expect(cull.behind.has(dead.body.root)).toBe(false);
    // (A living one there is posed less often.)
    const alive = new TransformNode('alive', dead.body.root.getScene());
    cull.place(alive, 0, 0, 8, { top: 1.8, bottom: 0, reach: 0.9 });
    dead.body.root.getScene().render();
    cull.clear();
    expect(cull.behind.has(alive)).toBe(true);
  });

  it('is drawn as ever while it is laid down, and once it is put away nobody asks for it', () => {
    const { cull, fallen, drawn } = world();
    const laid = fallen('laid', [0, -5], [0, 0.3, -5], 1, { tier: 'posed', frozen: false });
    expect(drawn([laid])).toEqual(['laid']);
    laid.body.ragdoll = { tier: 'posed', frozen: true };
    expect(drawn([laid])).toEqual([]);
    laid.body.root.setEnabled(false);
    cull.clear();
    expect(layFallen(cull, laid.body, laid.pelvis)).toBe(false);
    laid.body.root.dispose();
    expect(layFallen(cull, laid.body, laid.pelvis)).toBe(false);
  });

  it('dying by its clip has room for all of the way down', () => {
    const { cull, fallen } = world();
    const f = fallen('falling', [0, 10], [0.4, 1, 9.5], 1, null);
    f.body.fall = {};
    layFallen(cull, f.body, f.pelvis);
    const b = cull.bodies.get(f.body.root)!;
    // From its feet and from its pelvis as far as it is tall, each way.
    for (const c of [f.body.root.position, f.pelvis.absolutePosition]) {
      expect(b.x - b.half).toBeLessThanOrEqual(c.x - 1.8);
      expect(b.x + b.half).toBeGreaterThanOrEqual(c.x + 1.8);
      expect(b.z - b.half).toBeLessThanOrEqual(c.z - 1.8);
      expect(b.z + b.half).toBeGreaterThanOrEqual(c.z + 1.8);
      expect(b.y - b.down).toBeLessThanOrEqual(c.y - 1.8);
      expect(b.y + b.up).toBeGreaterThanOrEqual(c.y + 1.8);
    }
  });
});

describe('the view', () => {
  it('asks for all of them each picture, after the physics and before it draws; not with the switch off', () => {
    const { scene, cull, fallen } = world();
    const as = (f: ReturnType<typeof fallen>) => ({ ...f.body, anim: Object.assign(Object.create(CharacterAnimator.prototype) as object, { ch: { joints: new Map([['pelvis', f.pelvis]]) } }) });
    const corpse = as(fallen('corpse', [0, 4], [0, 0.3, -9]));
    const falling = { ...as(fallen('falling', [3, 4], [3, 1, 4], 1, null)), fall: {} };
    // (A creature lies where its clip leaves it, and has no pelvis of ours: drawn as ever.)
    const creature = { ...fallen('creature', [0, 4], [0, 0.3, 4]).body, anim: {} };
    const at: number[][] = [];
    vi.spyOn(scene, 'render').mockImplementation(() => void at.push([...cull.bodies.values()].map((b) => Math.round(b.z))));
    const view = Object.assign(Object.create(GameView.prototype) as object, {
      scene, seats: [{}], effects: [], shardBatches: new Map(), rewinds: { update: () => undefined }, empFx: { update: () => undefined }, scenario: {}, atmosphere: {},
      veilDraws: { due: () => true, draws: () => undefined }, bodyCull: cull, corpses: [{ a: corpse }, { a: creature }], fallingDead: [falling],
    }) as unknown as GameView;
    view.render();
    expect(at).toEqual([[-9, 4]]);
    cull.clear();
    off.add('corpsecull');
    view.render();
    expect(at[1]).toEqual([]);
  });
});

describe('the room it is given', () => {
  // The smallest and the biggest, a wide one, a long-armed one, the mannequin.
  const LOOKS = ['core.fennec', 'core.frostvalkyrie', 'core.penguinking', 'core.trex', null] as const;

  it('holds every point of real characters, however their joints are bent', async () => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 });
    engines.push(engine);
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1, -5), scene);
    const lib = new CharacterLibrary(scene, { atlas: true });
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (const look of LOOKS) {
      const ch = await lib.create(look ? { look } : { npc: { color: '#d04a3a', scale: 1 } }, 'b');
      const root = new TransformNode('avatar', scene);
      ch.root.parent = root;
      root.scaling.setAll(look ? BODY_SIZES[bodySizeOf(look)].scale : 1);
      const e: BodyExtents = measureBody(root.getChildMeshes(false), root)!;
      const pelvis = ch.joints.get('pelvis')!;
      const skins = (ch.meshes as Mesh[]).filter((m) => m.skeleton && m.getTotalVertices() > 0);
      // (What physics turns: the skeleton's root and all under it.)
      const top = ch.joints.get('root')!;
      const rest = new Map([...ch.joints.values()].filter((j) => j === top || j.isDescendantOf(top)).map((j) => [j, (j.rotationQuaternion ?? Quaternion.FromEulerVector(j.rotation)).clone()]));
      // (Parents before their children.)
      const depth = (n: TransformNode): number => (n.parent ? 1 + depth(n.parent as TransformNode) : 0);
      const joints = [...ch.joints.values()].sort((a, b) => depth(a) - depth(b));
      let most = 0;
      for (let pose = 0; pose < 12; pose++) {
        // From a little to any way at all; and all one way, which stretches it out longest.
        for (const [j, q] of rest) j.rotationQuaternion = pose === 0 ? q.clone() : q.multiply(new Quaternion(rnd(), rnd(), rnd(), pose < 6 ? 6 / pose : 0.5).normalize());
        for (const j of joints) j.computeWorldMatrix(true);
        const c = pelvis.getAbsolutePosition();
        for (const m of skins) {
          m.skeleton!.prepare(true);
          const w = m.computeWorldMatrix(true);
          const p = m.getPositionData(true)!;
          for (let i = 0; i < p.length; i += 3) most = Math.max(most, Vector3.Distance(Vector3.TransformCoordinates(new Vector3(p[i]!, p[i + 1]!, p[i + 2]!), w), c));
        }
      }
      expect(most, look ?? 'mannequin').toBeGreaterThan(0.5);
      expect(most, look ?? 'mannequin').toBeLessThan(fallenReach(e) - 0.2);
      ch.dispose();
      root.dispose();
    }
  }, 120_000);
});

describe('a sheep grenade', () => {
  const sheep = async (scene: Scene) => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
    return new ModelLibrary(scene).instantiateWhole('guns/sheep.glb', 'thrown_1');
  };

  it('has room for every step it takes, at any size', async () => {
    const { scene, cull } = world();
    const model = await sheep(scene);
    const node = new TransformNode('proj_1', scene);
    model.parent = node;
    const walk = (model.metadata as { clips: AnimationGroup[] }).clips[0]!;
    walk.start(true);
    const skins = model.getChildMeshes(false).filter((m) => m.skeleton) as Mesh[];
    expect(skins.length).toBeGreaterThan(0);
    for (const size of [1, 0.5, 1.6]) {
      node.scaling.setAll(size);
      let most = 0;
      for (let k = 0; k <= 24; k++) {
        node.position.set(3 + k * 0.05, 0.4, 7);
        node.rotation.y = k * 0.3;
        walk.goToFrame(walk.from + ((walk.to - walk.from) * k) / 24);
        scene.render();
        cull.clear();
        expect(layThing(cull, model)).toBe(true);
        const room = cull.bodies.get(model)!;
        expect(room.x).toBeCloseTo(node.position.x, 2);
        for (const m of skins) {
          m.skeleton!.prepare(true);
          const w = m.computeWorldMatrix(true);
          const p = m.getPositionData(true)!;
          for (let i = 0; i < p.length; i += 3) {
            const v = Vector3.TransformCoordinates(new Vector3(p[i]!, p[i + 1]!, p[i + 2]!), w);
            most = Math.max(most, Math.abs(v.x - room.x) / room.half, Math.abs(v.z - room.z) / room.half, Math.abs(v.y - room.y) / room.up);
          }
        }
      }
      // (All of it well inside, and the room not many times its size.)
      expect(most, `size ${size}`).toBeGreaterThan(0.2);
      expect(most, `size ${size}`).toBeLessThan(0.8);
    }
  });

  it('is drawn only in the views that can see it: on its way, and held out as a pickup', async () => {
    const { scene, cull, camera } = world();
    const [thrown, held] = [await sheep(scene), await sheep(scene)];
    thrown.position.set(0, 0.4, 5);
    held.position.set(0, 0.6, -5);
    const batch = new PickupBatch(scene);
    batch.adopt(held);
    batch.update([camera.globalPosition], 1);
    expect([...batch.skinned]).toEqual([held]);
    const view = Object.assign(Object.create(GameView.prototype) as object, { bodyCull: cull, corpses: [], fallingDead: [], skinnedThrown: new Set([thrown]), pickupBatch: batch }) as unknown as { placeFallen(): void; skinnedThrown: Set<TransformNode> };
    const drawn = () => {
      cull.clear();
      view.placeFallen();
      scene.render();
      const active = scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length);
      return [thrown, held].map((r) => !r.isDisposed() && active.some((m) => m.isDescendantOf(r)));
    };
    expect(drawn()).toEqual([true, false]);
    camera.setTarget(new Vector3(0, 1.6, -10));
    expect(drawn()).toEqual([false, true]);
    off.add('sheepbounds');
    expect(drawn()).toEqual([true, true]);
    off.delete('sheepbounds');
    // Gone: nobody asks for it any more.
    thrown.dispose();
    expect(drawn()).toEqual([false, true]);
    expect(view.skinnedThrown.size).toBe(0);
  });
});

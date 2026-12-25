// SHADERS-LATE (docs/perf/2026-12-25-shaders-late): on a phone the loading screen's warm-up is over before play begins,
// and still one to five shaders were built in the fight, each for a thing the warm-up never drew the way play does. Here
// each of them is warmed as the loading screen does it, then drawn as play draws it: nothing new may be built.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { CHUTE_GLIDER, CHUTE_PARACHUTE, CORE_WEAPONS, NPC_LOOKS, NPC_ROLE_SPECS, PICKABLE_LOOKS, STATUS_BURN, STATUS_FROZEN, THROWABLE_DEFS, armsLookFor, getWeapon, throwableModel, type ProjectileVisual } from '@tiletrigger/shared';
import { GameView } from '../src/game/view.ts';
import { FirstPersonBodyRig } from '../src/game/firstPersonBody.ts';
import type { CharacterAnimator } from '../src/game/characterAnimator.ts';
import type { CharacterInstance } from '../src/content/characters.ts';
import { ImpactVisuals } from '../src/game/impactVisuals.ts';
import { Splats } from '../src/game/splatDecals.ts';
import { createCanopy, placeCanopy } from '../src/game/canopyVisuals.ts';
import { createAura, setAura, warmAuras } from '../src/game/arsenalVisuals.ts';
import { Atmosphere } from '../src/game/atmosphere.ts';
import { ModelLibrary } from '../src/content/models.ts';

// (A match keeps every shader it has built: GameView's constructor.)
beforeAll(() => void (Effect.PersistentMode = true));
afterAll(() => void (Effect.PersistentMode = false));

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

// The holes', smoke's and splats' textures are drawn on a canvas: a do-nothing one under Node.
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};

function scene(): Scene {
  const engine = new NullEngine();
  // (As every device players use: WebGL 2 draws instances.)
  engine.getCaps().instancedArrays = true;
  // (And a picture is on the card as soon as it is made.)
  engine.updateDynamicTexture = (texture) => void (texture && (texture.isReady = true));
  const raw = engine.createRawTexture.bind(engine);
  engine.createRawTexture = (...a) => {
    const t = raw(...a);
    t.isReady = true;
    return t;
  };
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, -6), s);
  return s;
}

/** Every program built so far. */
const programs = (s: Scene): string[] => Object.keys((s.getEngine() as unknown as { _compiledEffects: object })._compiledEffects);

/** A few frames, the shaders asked for coming in between. */
async function frames(s: Scene, n: number, each: () => void = () => undefined): Promise<void> {
  for (let i = 0; i < n; i++) {
    each();
    s.render();
    await new Promise((r) => setTimeout(r, 1));
  }
}

/** What `now` holds that `before` didn't: each program by its name, with the lines that set it apart from the nearest one. */
function late(before: readonly string[], now: readonly string[]): string[] {
  return now
    .filter((k) => !before.includes(k))
    .map((k) => {
      const lines = k.split('\n');
      const near = before
        .filter((b) => b.split('@')[0] === k.split('@')[0])
        .map((b) => b.split('\n'))
        .map((b) => [...lines.filter((l) => !b.includes(l)).map((l) => `+${l}`), ...b.filter((l) => !lines.includes(l)).map((l) => `-${l}`)])
        .sort((a, b) => a.length - b.length)[0];
      return `${k.split('+')[0]} ${near ? near.join(' ').replace(/#define /g, '') : 'new'}`;
    });
}

describe('what a fight draws first is what the loading screen drew', () => {
  it("a bullet's streak: tinted from its second frame on", async () => {
    const s = scene();
    const fx = new ImpactVisuals(s, () => null);
    // (As the map is built, and as the warm-up runs: GameView.buildMap and prewarm.)
    fx.warm();
    const end = fx.warmDraw();
    await frames(s, 4);
    end();
    const warmed = programs(s);
    fx.fire({ x: 0, y: 2, z: 0 }, { x: 0, y: 2, z: 900 }, '#ff8844');
    await frames(s, 3, () => fx.update(1 / 60));
    expect(late(warmed, programs(s))).toEqual([]);
    // (The first round takes the one that was warmed.)
    expect(s.meshes.filter((m) => m.name === 'bullet').length).toBe(1);
  });

  it('the outline of a burning fighter and the ice round a frozen one', async () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const meshes = () => s.meshes.filter((m) => !m.name.endsWith('_shape')).length;
    const end = warmAuras(s, stage);
    for (const m of stage.getChildMeshes()) expect(m.isPickable).toBe(false);
    await frames(s, 3);
    end();
    expect(meshes()).toBe(0);
    const warmed = programs(s);
    const body = new TransformNode('avatar_1', s);
    const aura = createAura(s, body);
    for (const bits of [STATUS_BURN, STATUS_FROZEN, 0, STATUS_BURN])
      await frames(s, 3, () => {
        setAura(s, aura, bits, 0);
        for (const m of [aura, ...aura.getChildMeshes()]) m.alwaysSelectAsActiveMesh = true;
      });
    expect(late(warmed, programs(s))).toEqual([]);
  });

  it('a parachute that sways and breathes over its wearer, and a glider', async () => {
    const s = scene();
    const kinds = [CHUTE_PARACHUTE, CHUTE_GLIDER];
    // As the warm-up has them (GameView.prewarm): as built, in front of the camera.
    const warm = kinds.map((kind, i) => createCanopy(s, `prewarm_canopy_${i}`, kind));
    const always = (n: TransformNode) => n.getChildMeshes().forEach((m) => (m.alwaysSelectAsActiveMesh = true));
    warm.forEach(always);
    await frames(s, 3);
    const warmed = programs(s);
    const worn = kinds.map((kind, i) => createCanopy(s, `canopy_${i}`, kind, 5));
    worn.forEach(always);
    let now = 0;
    await frames(s, 20, () => worn.forEach((n, i) => placeCanopy(n, { x: 0, y: 3, z: 0 }, 1, (now += 97), i)));
    expect(late(warmed, programs(s))).toEqual([]);
    // (It does breathe.)
    const rig = (worn[0]!.metadata as { rig: TransformNode }).rig;
    expect(rig.scaling.x).not.toBe(rig.scaling.y);
  });

  it('your own arms, where first person shows the arms alone: over the world and in no shadow, as they are built for you', async () => {
    const s = scene();
    const made: { spec: unknown; name: string; ch: { root: TransformNode; meshes: Mesh[]; gone: boolean; dispose(): void } }[] = [];
    const create = async (spec: unknown, name: string) => {
      const root = new TransformNode(name, s);
      const mesh = CreateBox('Male_Ranger_Arms_primitive0', { size: 1 }, s);
      mesh.parent = root;
      mesh.receiveShadows = true;
      const ch = { root, meshes: [mesh], gone: false, dispose: () => void ((ch.gone = true), root.dispose()) };
      made.push({ spec, name, ch });
      return ch;
    };
    const stage = new TransformNode('stage', s);
    const warm = (fpMode: 'arms' | 'body', look?: string) => {
      const v = Object.defineProperties(Object.create(GameView.prototype), { fpMode: { value: fpMode }, characters: { value: { create } } }) as { warmArms(look: string | undefined, stage: TransformNode): Promise<unknown> };
      return v.warmArms(look, stage);
    };
    // Your whole body in first person: their file isn't loaded for nothing. Nobody's look (a spectator's): none either.
    const look = PICKABLE_LOOKS.find((l) => l.whole?.body !== false)!.id;
    expect(await warm('body', look)).toBeUndefined();
    expect(await warm('arms')).toBeUndefined();
    expect(made.length).toBe(0);
    // A creature's skin has no body to look down on: its arms, whatever you chose.
    const creature = NPC_LOOKS.find((l) => NPC_ROLE_SPECS[l.role].creature)!.id;
    expect(await warm('body', creature)).toBe(made.pop()!.ch);
    expect(await warm('arms', look)).toBe(made[0]!.ch);
    // The same arms the game makes for that look.
    expect(made[0]!.spec).toEqual({ look: armsLookFor(look), armsOnly: true });
    const [arm] = made[0]!.ch.meshes;
    expect([arm!.renderingGroupId, arm!.receiveShadows]).toEqual([1, false]);
    expect(made[0]!.ch.root.parent).toBe(stage);
    // The match left meanwhile: nothing stays.
    stage.dispose();
    expect(await warm('arms', look)).toBeUndefined();
    expect(made[1]!.ch.gone).toBe(true);
  });

  it('the arms a seat or a shield will show: fetched and drawn out of sight once play is under way, only where a match has one', async () => {
    vi.useFakeTimers();
    try {
      const s = scene();
      const made: { spec: unknown; at: number; mesh: Mesh; gone: boolean }[] = [];
      const create = async (spec: unknown, name: string) => {
        const root = new TransformNode(name, s);
        const mesh = CreateBox(`${name}_arms`, { size: 1 }, s);
        mesh.parent = root;
        const m = { spec, at: performance.now(), mesh, gone: false };
        made.push(m);
        return { root, meshes: [mesh], dispose: () => void ((m.gone = true), root.dispose()) };
      };
      const look = PICKABLE_LOOKS.find((l) => l.whole?.body !== false)!.id;
      const proto = GameView.prototype as unknown as { armsBehind(look: string | undefined, guns: readonly string[]): Promise<void> };
      const behind = async (o: { fpMode?: 'arms' | 'body'; seats?: boolean; guns?: string[]; leave?: boolean; shown?: boolean }) => {
        const v = Object.assign(Object.create(GameView.prototype), { seatsHere: !!o.seats, afterFrames: async () => undefined });
        Object.defineProperties(v, { fpMode: { value: o.fpMode ?? 'body' }, scene: { value: o.leave ? { isDisposed: true } : s }, characters: { value: { create } }, fpArms: { value: o.shown ? {} : undefined } });
        const from = performance.now();
        const done = proto.armsBehind.call(v, look, o.guns ?? []);
        await vi.runAllTimersAsync();
        await done;
        return made.splice(0).map((m) => ({ ...m, after: m.at - from }));
      };
      // On foot, no shield in the match: never fetched. Nor again where the warm-up has them already (Arms only).
      expect(await behind({ guns: ['guns/ak47_modular.glb'] })).toEqual([]);
      expect(await behind({ seats: true, fpMode: 'arms' })).toEqual([]);
      // A vehicle on the map, or a shield among the guns: once, a few seconds in, and nothing of it stays.
      const shield = Object.values(CORE_WEAPONS).find((w) => w.guard)!.view.model;
      for (const o of [{ seats: true }, { guns: [shield] }]) {
        const [arms, ...more] = await behind(o);
        expect(more).toEqual([]);
        expect(arms!.spec).toEqual({ look: armsLookFor(look), armsOnly: true });
        expect(arms!.after).toBeGreaterThanOrEqual(3000);
        expect([arms!.mesh.renderingGroupId, arms!.mesh.alwaysSelectAsActiveMesh, arms!.gone]).toEqual([1, true, true]);
      }
      // The match left meanwhile, or the arms shown already: nothing is fetched.
      expect(await behind({ seats: true, leave: true })).toEqual([]);
      expect(await behind({ seats: true, shown: true })).toEqual([]);
      expect(s.transformNodes.filter((n) => n.name.startsWith('prewarm'))).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("the ball that casts your own head's shadow: no camera draws it, so it has no shader but the shadow's", async () => {
    const s = scene();
    const ch = { root: new TransformNode('char_0', s), joints: new Map(), meshes: [] } as unknown as CharacterInstance;
    const rig = new FirstPersonBodyRig(s, ch, { setFirstPerson: () => undefined } as unknown as CharacterAnimator, new TransformNode('avatar_0', s));
    const ball = s.getMeshByName('char_0_fpHead')!;
    ball.alwaysSelectAsActiveMesh = true;
    await frames(s, 3);
    expect(ball.isEnabled()).toBe(true);
    expect(programs(s)).toEqual([]);
    rig.dispose();
    expect(s.getMeshByName('char_0_fpHead')).toBeNull();
  });

  it('an oil patch that has burnt out lies there as a scorch', async () => {
    const s = scene();
    // (The map's sky picture, which wet oil reflects.)
    const sky = new StandardMaterial('backdrop_skyMat', s);
    sky.reflectionTexture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, s, false, false);
    const floor = CreateBox('map_floor', { width: 8, height: 0.2, depth: 8 }, s);
    floor.position.y = -0.1;
    floor.material = new StandardMaterial('floorMat', s);
    const splats = new Splats(s, () => null);
    const stage = new TransformNode('stage', s);
    const end = splats.warmDraw(stage);
    await frames(s, 3);
    end();
    const id = splats.land('oil', { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 2, { pinned: true });
    expect(id).toBeGreaterThan(0);
    const always = () => {
      splats.update();
      for (const m of s.meshes) if (m.name.startsWith('splat_')) m.alwaysSelectAsActiveMesh = true;
    };
    await frames(s, 3, always);
    const warmed = programs(s);
    // (Wet oil shows the sky.)
    expect(warmed.some((k) => k.includes('#define REFLECTIONMAP_EQUIRECTANGULAR\n'))).toBe(true);
    splats.toScorch(id);
    await frames(s, 3, always);
    expect(late(warmed, programs(s))).toEqual([]);
    expect((s.meshes.find((m) => m.name.startsWith('splat_')) as Mesh).material).toBeTruthy();
  });

  // (docs/perf/2026-12-25-shaders-late: on High the first grenade anybody threw built a shader for each of its materials.)
  describe('what flies is drawn as the same thing is in a hand or on the ground', () => {
    /** Each model as its file brings it: two parts, each with a material of its own. */
    function library(s: Scene): ModelLibrary {
      const models = new ModelLibrary(s);
      const files = new Map<string, AssetContainer>();
      models.load = async (path) => {
        let c = files.get(path);
        if (!c) {
          files.set(path, (c = new AssetContainer(s)));
          // (As the loader does it: what a file holds isn't in the scene, only its copies are.)
          const held = s as unknown as { _blockEntityCollection: boolean };
          held._blockEntityCollection = true;
          for (const [i, part] of ['body', 'cap'].entries()) {
            const m = CreateBox(`${path}_${part}`, { size: 0.2 }, s);
            const mat = new StandardMaterial(`${path}_${part}Mat`, s);
            // (A shader of its own, so one part's can't pass for the other's.)
            if (i) mat.useSpecularOverAlpha = true;
            m.material = mat;
            c.meshes.push(m);
            c.materials.push(mat);
          }
          held._blockEntityCollection = false;
        }
        return c;
      };
      return models;
    }
    const thrown = Object.values(THROWABLE_DEFS).filter((t) => t.view && !t.view.handOnly && t.kind !== 'mine');
    const flying: [ProjectileVisual, string][] = [...thrown.map((t): [ProjectileVisual, string] => [t.projectile.visual, throwableModel(t.kind)!]), ['spear', getWeapon('core.spear').view.model]];
    it.each(flying)('%s (%s)', async (look, path) => {
      const s = scene();
      const cam = s.activeCamera as FreeCamera;
      const viewRoot = new TransformNode('view', s);
      const atmosphere = new Atmosphere(s, cam, new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), s), viewRoot, 'medium');
      const v = Object.defineProperties(Object.create(GameView.prototype), { scene: { value: s }, models: { value: library(s) }, viewRoot: { value: viewRoot }, projMats: { value: new Map() } }) as {
        warmGuns(guns: readonly string[], stage: TransformNode, spot: () => void): Promise<TransformNode | undefined>[];
        createProjectile(id: number, look: ProjectileVisual): TransformNode;
      };
      const always = () => {
        for (const m of s.meshes) if (m.isEnabled() && !m.name.startsWith('static_') && !m.name.startsWith('whole_')) m.alwaysSelectAsActiveMesh = true;
      };
      // As the loading screen has it, one of the match's guns and grenades.
      const stage = new TransformNode('stage', s);
      const copies = await Promise.all(v.warmGuns([path], stage, () => undefined));
      await frames(s, 4, always);
      for (const c of copies) c?.dispose();
      const warmed = programs(s);
      expect(warmed.some((k) => k.includes('#define INSTANCES\n'))).toBe(true);
      const node = v.createProjectile(7, look);
      await frames(s, 4, always);
      const drawn = node.getChildMeshes().filter((m) => m.isAnInstance && m.isEnabled());
      expect(drawn.length).toBeGreaterThan(0);
      expect(late(warmed, programs(s)).filter((l) => l.includes('INSTANCES'))).toEqual([]);
      atmosphere.dispose();
    });
  });
});

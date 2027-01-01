import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ErrorCodes, RuntimeError } from '@babylonjs/core/Misc/error';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { AMMO_BOX_MODEL, getMountDef, getProp, getWeapon, throwableModel, weaponCode, type MapDocument, type PhysicsWorld, type PropEntity, type WeaponDefinition } from '@tiletrigger/shared';
import type { GameView as View } from '../src/game/view.ts';

// Every model comes in as one box. `refuse`: how many more times a file is refused, as Babylon's loader says it;
// `asked`: every request; `waits`: the pauses asked for (none is waited out, but the later ones while `late.held`).
const { refuse, asked, waits, late } = vi.hoisted(() => ({ refuse: new Map<string, number>(), asked: [] as string[], waits: [] as number[], late: { held: false, all: false, go: [] as (() => void)[] } }));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => ({
  ...((await orig()) as object),
  LoadAssetContainerAsync: async (src: string, scene: Scene) => {
    const file = src.replace(/\?.*$/, '').replace(/^\//, '').replace(/^models\//, '');
    asked.push(file);
    await Promise.resolve();
    const left = refuse.get(file) ?? 0;
    if (left > 0) {
      refuse.set(file, left - 1);
      throw new RuntimeError(`Unable to load from ${file}`, ErrorCodes.SceneLoaderError);
    }
    const c = new AssetContainer(scene);
    const box = CreateBox(file, { size: 1 }, scene);
    scene.removeMesh(box);
    c.meshes.push(box);
    return c;
  },
}));
vi.mock('../src/content/retryLoad.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/content/retryLoad.ts');
  const wait = async (ms: number) => {
    waits.push(ms);
    if ((ms >= 10_000 || late.all) && late.held) await new Promise<void>((r) => late.go.push(r));
  };
  return {
    ...real,
    retrying: <T>(start: () => Promise<T>, alive: () => boolean, delays = real.RETRY_DELAYS_MS) => real.retrying(start, alive, delays, wait),
    madeLater: <T>(make: (n: number) => Promise<T>, wanted: () => boolean) => real.madeLater(make, wanted, real.LATE_MS, wait),
  };
});
// The sharper copy's magazine is cut over several pictures: how its meshes stand in the scene when that wait begins.
const { waiting } = vi.hoisted(() => ({ waiting: [] as number[][] }));
vi.mock('../src/game/magazinePart.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/game/magazinePart.ts');
  return {
    ...real,
    cutMagazineAhead: (gun: TransformNode, ...rest: [string, () => boolean]) => {
      waiting.push(gun.getChildMeshes(false).map((c) => c.renderingGroupId));
      return real.cutMagazineAhead(gun, ...rest);
    },
  };
});
vi.mock('@tiletrigger/shared', async (orig) => ({
  ...((await orig()) as object),
  buildFacades: () => [],
  tileModels: (doc: { tiles: unknown[] }) => doc.tiles,
}));

/**
 * A stand-in (a weapon's or a vehicle's `fallback`) is there until the right file is: once drawn, it used to stay for
 * the whole match, kept under the right file's name, even with the line long back (docs/coordination,
 * 2026-12-25-backup-models). Now the right file is asked for again at madeLater's times, once for everybody, and each
 * copy drawn is swapped where it is.
 */
describe('a stand-in goes once the right model is in', () => {
  /** A file's own tries (retryLoad.ts). */
  const ROUND = 3;
  let engine: NullEngine;
  let scene: Scene;
  let m: typeof import('../src/content/models.ts');
  let models: InstanceType<typeof import('../src/content/models.ts').ModelLibrary>;
  const unhandled: unknown[] = [];
  const onUnhandled = (e: unknown) => void unhandled.push(e);
  let n = 0;

  /** Let every load, pause and the process's own look for unhandled errors run. */
  const settle = async (until: () => boolean) => {
    for (let i = 0; i < 400 && !until(); i++) await new Promise((r) => setTimeout(r, 1));
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
  };
  /** The later tries wait from here on; `lineBack`: they go ahead. */
  const holdLate = () => void (late.held = true);
  const lineBack = () => {
    late.held = late.all = false;
    for (const go of late.go.splice(0)) go();
  };
  /** How many meshes with a shape hang on it. */
  const drawn = (node: TransformNode) => node.getChildMeshes(false).filter((c) => c.getTotalVertices() > 0).length;
  const times = (file: string) => asked.filter((f) => f === file).length;

  beforeAll(async () => {
    process.on('unhandledRejection', onUnhandled);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    m = await import('../src/content/models.ts');
  }, 120000);
  afterAll(() => {
    process.off('unhandledRejection', onUnhandled);
    vi.restoreAllMocks();
  });
  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    models = new m.ModelLibrary(scene);
    asked.length = waits.length = unhandled.length = 0;
  });
  afterEach(() => {
    lineBack();
    refuse.clear();
    scene.dispose();
    engine.dispose();
  });


  const RIFLE = 'core.rifle', SHOTGUN = 'core.shotgun';
  const right = (id: string) => getWeapon(id).view.model;
  let standIn: (file: string) => string;
  /** The files drawn under `node`, each once (a file is one box by its name; a weapon's stand-in, several made in code). */
  const files = (node: TransformNode | undefined) => [
    ...new Set(
      (node?.getChildMeshes(false) ?? [])
        .filter((c) => c.getTotalVertices() > 0)
        .map((c) => /(?:guns|vehicles|turrets)\/[\w.]+glb|procedural\/(?:shape\/core\.[a-z0-9]+(?:_(?:shield|rockets))?|hull\/\w+?(?=_(?:hull|nose|skirt|lamp|tail|fin|turretBody|gun$))|\w+)/.exec(`${c.name} ${(c as { sourceMesh?: { name: string } }).sourceMesh?.name ?? ''}`)?.[0] ?? '')
        .filter(Boolean),
    ),
  ];
  const nodes = (start: string) => scene.transformNodes.filter((t) => t.name.startsWith(start) && !t.parent?.name.startsWith(start)).length;
  beforeAll(async () => {
    const backups = { ...(await m.mountModelFallbacks()), ...(await (await import('../src/weaponTableLoader.ts')).loadWeaponTable()).MODEL_FALLBACKS };
    standIn = (file) => backups[file]!;
  });

  it('a vehicle: one body, the right one, in its team paint; nothing of the old one left, its wheels and interior made anew', async () => {
    const { createMountNode, wheelsOf } = await import('../src/game/mountVisuals.ts');
    const file = getMountDef('gun_jeep')!.model;
    refuse.set(file, ROUND);
    holdLate();
    const root = createMountNode(scene, models, 'gun_jeep', 'jeep', '#2244cc');
    await settle(() => files(root).includes(standIn(file)));
    expect(files(root)).toContain(standIn(file));
    const wheels = wheelsOf(root).length;
    lineBack();
    await settle(() => files(root).includes(file));
    expect(files(root).filter((f) => f === file || f === standIn(file))).toEqual([file]);
    expect(waits).toEqual([1500, 5000, 10_000]);
    expect(wheelsOf(root).length).toBe(wheels);
    expect(scene.materials.filter((x) => /_#2244cc$/.test(x.name)).length).toBeLessThanOrEqual(1);
    expect(unhandled).toEqual([]);
  });

  it('one that comes in on a slope stands where it would have on the flat', async () => {
    const { createMountNode } = await import('../src/game/mountVisuals.ts');
    const flat = createMountNode(scene, models, 'gun_jeep', 'flat');
    await settle(() => files(flat).length > 0);
    const file = getMountDef('gun_jeep')!.model;
    models = new m.ModelLibrary(scene);
    refuse.set(file, ROUND);
    const root = createMountNode(scene, models, 'gun_jeep', 'hill');
    root.position.set(40, 7, 3);
    root.rotation.set(0.4, 1, 0.2);
    await settle(() => files(root).includes(file));
    const at = (r: TransformNode) => r.getChildTransformNodes(false).find((t) => t.name.endsWith('_model'))!.position.y;
    expect(at(root)).toBeCloseTo(at(flat), 6);
  });

  it('a gun, a medkit and a grenade waiting on the map, instanced as in a match', async () => {
    const { createPickupVisual } = await import('../src/game/pickupVisuals.ts');
    const gun = right('core.rockets'), nade = throwableModel('frag')!;
    refuse.set(gun, ROUND);
    refuse.set(nade, ROUND);
    refuse.set('guns/medkit.glb', ROUND);
    holdLate();
    const a = createPickupVisual(scene, models, 'core.weapon_rockets', 'pickA', true), b = createPickupVisual(scene, models, 'core.weapon_rockets', 'pickB', true), c = createPickupVisual(scene, models, 'core.frag', 'pickC'), d = createPickupVisual(scene, models, 'core.health_small', 'pickD', true);
    await settle(() => files(a).includes(standIn(gun)) && files(b).includes(standIn(gun)) && files(c).includes(standIn(nade)));
    expect([files(a), files(b)]).toEqual([[standIn(gun)], [standIn(gun)]]);
    lineBack();
    await settle(() => files(a).includes(gun) && files(b).includes(gun) && files(c).includes(nade) && files(d).includes('guns/medkit.glb'));
    expect([files(a), files(b)]).toEqual([[gun], [gun]]);
    expect(files(c).filter((f) => f !== nade)).toEqual([]);
    expect(files(d)).toEqual(['guns/medkit.glb']);
    // Once for both.
    expect(times(gun)).toBe(ROUND + 1);
    expect(unhandled).toEqual([]);
  });

  it('nobody asks once it is taken down or the match is left; a set number of times if it never comes', async () => {
    const { createMountNode } = await import('../src/game/mountVisuals.ts');
    const file = getMountDef('gun_jeep')!.model;
    refuse.set(file, Infinity);
    holdLate();
    const gone = createMountNode(scene, models, 'gun_jeep', 'gone');
    await settle(() => files(gone).length > 0 && late.go.length > 0);
    gone.dispose();
    lineBack();
    await settle(() => false);
    expect(times(file)).toBe(ROUND);
    // Left for the menu while it waits.
    holdLate();
    models = new m.ModelLibrary(scene);
    const left = createMountNode(scene, models, 'gun_jeep', 'left');
    await settle(() => files(left).length > 0 && late.go.length > 0);
    scene.dispose();
    lineBack();
    await settle(() => false);
    expect(times(file)).toBe(2 * ROUND);
    scene = new Scene(engine);
    models = new m.ModelLibrary(scene);
    asked.length = waits.length = 0;
    const never = createMountNode(scene, models, 'gun_jeep', 'never');
    await settle(() => times(file) >= 4 * ROUND);
    await settle(() => false);
    expect(times(file)).toBe(4 * ROUND);
    expect(waits.filter((w) => w >= 10_000)).toEqual([10_000, 30_000, 60_000]);
    expect(files(never)).toContain(standIn(file));
    // The next one drawn: its stand-in at once, no wait for the file's own tries, and the file asked for again for all.
    refuse.clear();
    const next = createMountNode(scene, models, 'gun_jeep', 'next');
    await settle(() => files(next).includes(file) && files(never).includes(file));
    expect([files(next), files(never)].map((f) => f.filter((x) => x === standIn(file)))).toEqual([[], []]);
    expect(unhandled).toEqual([]);
  });

  describe('in play, one made in code shows after the first failed try', () => {
    /** The file's own later tries wait from here on, till `lineBack`. */
    const holdAll = () => void (late.held = late.all = true);
    const jeep = getMountDef('gun_jeep')!.model;
    const loads = (node: TransformNode) => files(node).filter((f) => f === jeep || f === standIn(jeep));

    it.each([[1], [2], [3]])('refused %i times: the box, then the right one, once; asked for no oftener than without it', async (failures) => {
      const { createMountNode } = await import('../src/game/mountVisuals.ts');
      models.inPlay = true;
      refuse.set(jeep, failures);
      holdAll();
      const root = createMountNode(scene, models, 'gun_jeep', 'jeep');
      await settle(() => loads(root).length > 0);
      expect(loads(root)).toEqual([standIn(jeep)]);
      expect(times(jeep)).toBe(1);
      // Another one that comes meanwhile: the box at once, and nothing asked for twice.
      const other = createMountNode(scene, models, 'gun_jeep', 'other');
      await settle(() => loads(other).length > 0);
      expect(loads(other)).toEqual([standIn(jeep)]);
      expect(times(jeep)).toBe(1);
      const seen: string[] = [];
      const watch = scene.onNewTransformNodeAddedObservable.add((t) => void (/_model$/.test(t.name) && seen.push(t.name)));
      lineBack();
      await settle(() => loads(root).includes(jeep) && loads(other).includes(jeep));
      scene.onNewTransformNodeAddedObservable.remove(watch);
      expect([loads(root), loads(other)]).toEqual([[jeep], [jeep]]);
      expect(times(jeep)).toBe(failures + 1);
      expect(waits).toEqual([1500, 5000, 10_000].slice(0, failures));
      expect(seen.filter((x) => x === 'jeep_model').length).toBe(1);
      // From then on the right one, for good.
      const next = createMountNode(scene, models, 'gun_jeep', 'next');
      await settle(() => loads(next).length > 0);
      expect(loads(next)).toEqual([jeep]);
      expect(times(jeep)).toBe(failures + 1);
      expect(models.loadStats.recovered).toEqual([jeep]);
      expect(unhandled).toEqual([]);
    });

    it('behind the loading screen the file has its three tries first; one that fails again after it is up shows the box', async () => {
      const { createMountNode } = await import('../src/game/mountVisuals.ts');
      refuse.set(jeep, 2);
      holdAll();
      const root = createMountNode(scene, models, 'gun_jeep', 'jeep');
      await settle(() => late.go.length > 0);
      expect(loads(root)).toEqual([]);
      models.inPlay = true;
      late.go.shift()!();
      await settle(() => loads(root).length > 0);
      expect(loads(root)).toEqual([standIn(jeep)]);
      expect(times(jeep)).toBe(2);
      lineBack();
      await settle(() => loads(root).includes(jeep));
      expect(times(jeep)).toBe(3);
    });

    it('a piece with no stand-in made in code keeps its tries; one that nobody waits for any more is kept for the next', async () => {
      models.inPlay = true;
      refuse.set('props/none.glb', 1);
      holdAll();
      let came = false;
      void models.load('props/none.glb').then(() => (came = true));
      await settle(() => late.go.length > 0);
      expect(came).toBe(false);
      refuse.set(jeep, 1);
      const { createMountNode } = await import('../src/game/mountVisuals.ts');
      const root = createMountNode(scene, models, 'gun_jeep', 'jeep');
      await settle(() => loads(root).length > 0);
      root.dispose();
      lineBack();
      await settle(() => came && times(jeep) === 2);
      const next = createMountNode(scene, models, 'gun_jeep', 'next');
      await settle(() => loads(next).includes(jeep));
      expect(loads(next)).toEqual([jeep]);
      expect(times(jeep)).toBe(2);
      expect(unhandled).toEqual([]);
    });
  });

  it('nothing failed: no pause, each file asked for once, no stand-in', async () => {
    const { createMountNode } = await import('../src/game/mountVisuals.ts');
    const file = getMountDef('gun_jeep')!.model;
    const root = createMountNode(scene, models, 'gun_jeep', 'fine');
    await settle(() => files(root).includes(file));
    expect(waits).toEqual([]);
    expect(times(file)).toBe(1);
    expect(asked).not.toContain(standIn(file));
  });

  describe('in a hand', () => {
    let view: View;
    type Held = { slot: number; root: TransformNode; placeholder: TransformNode; weaponSlot: number; weaponNode?: TransformNode; muzzle?: unknown; anim?: object; pair?: { muzzle?: unknown }; shieldNode?: unknown; shieldCode?: number };
    let v: {
      setAvatarWeapon(a: Held, code: number): void;
      setAvatarPair(a: Held, p: object, now: number): void;
      setAvatarShield(a: Held, p: object): void;
      setViewmodel(def: WeaponDefinition | undefined): void;
      setThrowHold(kind: string | null): void;
      throwHoldShown(): string | null;
      createProjectile(id: number, look: string): TransformNode;
      viewmodel?: TransformNode;
    };
    const code = (id: string) => weaponCode(getWeapon(id));

    beforeEach(async () => {
      const { GameView } = await import('../src/game/view.ts');
      const at = (name: string) => new TransformNode(name, scene);
      const seat = { gone: false, index: 0, viewLoad: 0, viewmodels: new Map(), viewmodelPaths: new Map(), viewmodels2: new Map(), fpHolds: new Map(), throwModels: new Map(), throwHold: null, throwRoot: null, viewRoot: at('viewRoot'), camera: at('eye') };
      view = Object.create(GameView.prototype) as View;
      Object.assign(view, { scene, models, atmosphere: { quality: 'low' }, seat, seats: [seat], seatSlots: [0], crowd: false, projMats: new Map(), spentViews: new Map(), spentUntil: new Map(), opticModels: (path: string) => models.instantiate(path, 'opticScope') });
      v = view as unknown as typeof v;
    });
    /** A player with the real hands: what they hold is a node of their own. */
    const player = async (): Promise<Held & { anim: InstanceType<typeof import('../src/game/characterAnimator.ts').CharacterAnimator> }> => {
      const { CharacterAnimator } = await import('../src/game/characterAnimator.ts');
      const root = new TransformNode('avatar', scene);
      const pose = () => ({ node: null });
      const anim = Object.assign(Object.create(CharacterAnimator.prototype) as object, { ch: { root }, weapon: null, weapon2: null, shield: null, grip: null, external: null, arms: null, skelRoot: null, spine: [], inHand: {}, inHands: { r: {}, l: {} }, gunPose: pose(), gunPose2: pose(), pair: {} });
      return { slot: 3, root, placeholder: new TransformNode('cap', scene), weaponSlot: -1, anim } as never;
    };

    it.each([['alone', false], ['in a crowd', true]] as const)("another player's gun, their second one and their shield, %s: swapped where they are held", async (_, crowd) => {
      Object.assign(view, { crowd });
      const a = await player();
      const held = () => (a.anim as unknown as { weapon: TransformNode | null }).weapon ?? undefined;
      refuse.set(right(RIFLE), ROUND);
      holdLate();
      v.setAvatarWeapon(a, code(RIFLE));
      await settle(() => files(held()).includes(standIn(right(RIFLE))));
      expect(files(held())).toEqual([standIn(right(RIFLE))]);
      // Where the hands have it by then, and shown.
      held()!.position.set(0.1, 1.3, 0.4);
      held()!.setEnabled(true);
      v.setAvatarPair(a, { weapon: code(RIFLE), pair: true, alive: true }, performance.now());
      await settle(() => !!a.anim.pairWeapon);
      expect(files(a.anim.pairWeapon ?? undefined)).toEqual([standIn(right(RIFLE))]);
      lineBack();
      await settle(() => files(held()).includes(right(RIFLE)) && files(a.anim.pairWeapon ?? undefined).includes(right(RIFLE)));
      expect(files(held())).toEqual([right(RIFLE)]);
      expect(files(a.anim.pairWeapon ?? undefined)).toEqual([right(RIFLE)]);
      expect(held()!.position.asArray()).toEqual([0.1, 1.3, 0.4]);
      expect(held()!.isEnabled(false)).toBe(true);
      expect((a.muzzle as { node: TransformNode }).node).toBe(held());
      expect([nodes('held_'), nodes('held2_')]).toEqual([1, 1]);
      const guard = await player(), shield = 'core.riot_shield';
      refuse.set(right(shield), ROUND);
      v.setAvatarShield(guard, { weapon: code(shield), alive: true });
      await settle(() => files(guard.anim.shieldNode ?? undefined).includes(right(shield)));
      expect(files(guard.anim.shieldNode ?? undefined)).toEqual([right(shield)]);
      expect(guard.shieldNode).toBe(guard.anim.shieldNode);
      expect(nodes('shield_')).toBe(1);
      expect(unhandled).toEqual([]);
    });

    it('your own: measured anew, the kept one too while you hold another; none left behind', async () => {
      refuse.set(right(RIFLE), ROUND);
      holdLate();
      v.setViewmodel(getWeapon(RIFLE));
      await settle(() => !!v.viewmodel);
      expect(files(v.viewmodel)).toEqual([standIn(right(RIFLE))]);
      const first = v.viewmodel!;
      v.setViewmodel(getWeapon(SHOTGUN));
      lineBack();
      await settle(() => first.isDisposed() && files(v.viewmodel).includes(right(SHOTGUN)));
      expect(files(v.viewmodel)).toEqual([right(SHOTGUN)]);
      v.setViewmodel(getWeapon(RIFLE));
      expect(files(v.viewmodel)).toEqual([right(RIFLE)]);
      expect(nodes(`view_${RIFLE}`)).toBe(1);
      expect(times(right(RIFLE))).toBe(ROUND + 1);
      expect(unhandled).toEqual([]);
    });

    it('the sharper copy is marked as in your hands before its magazine is cut: never taken for a thing in the world, with its shadows', async () => {
      Object.assign(view, { atmosphere: { quality: 'high' } });
      waiting.length = 0;
      v.setViewmodel(getWeapon(RIFLE));
      await settle(() => nodes(`view_${RIFLE}_held`) === 1 && waiting.length > 0);
      expect(waiting.length).toBe(1);
      expect(waiting[0]!.length).toBeGreaterThan(0);
      expect(new Set(waiting[0])).toEqual(new Set([1]));
    });

    it('two copies of one gun on the way: the one in your hands stays, whichever comes last', async () => {
      const make = models.instantiate.bind(models);
      const go: (() => void)[] = [];
      vi.spyOn(models, 'instantiate').mockImplementation(async (path, name) => (name === `view_${RIFLE}` ? await new Promise<void>((r) => go.push(r)) : undefined, make(path, name)));
      for (const id of [RIFLE, SHOTGUN, RIFLE]) v.setViewmodel(getWeapon(id));
      await settle(() => go.length === 2);
      go[1]!();
      await settle(() => !!v.viewmodel);
      go[0]!();
      await settle(() => false);
      expect(files(v.viewmodel)).toEqual([right(RIFLE)]);
      expect(v.viewmodel!.isEnabled(false)).toBe(true);
      expect(nodes(`view_${RIFLE}`)).toBe(1);
    });

    it('two views on one screen: each has its own swapped, the file asked for once', async () => {
      refuse.set(right(RIFLE), ROUND);
      holdLate();
      const one = (view as unknown as { seat: object }).seat;
      const two = { ...one, index: 1, viewmodels: new Map(), viewmodelPaths: new Map(), viewmodels2: new Map(), fpHolds: new Map(), throwModels: new Map(), viewRoot: new TransformNode('viewRoot2p', scene) };
      Object.assign(view, { seats: [one, two] });
      v.setViewmodel(getWeapon(RIFLE));
      Object.assign(view, { seat: two });
      v.setViewmodel(getWeapon(RIFLE));
      const gun = (s: object) => (s as { viewmodel?: TransformNode }).viewmodel;
      await settle(() => !!gun(one) && !!gun(two));
      expect([files(gun(one)), files(gun(two))]).toEqual([[standIn(right(RIFLE))], [standIn(right(RIFLE))]]);
      lineBack();
      await settle(() => files(gun(one)).includes(right(RIFLE)) && files(gun(two)).includes(right(RIFLE)));
      expect([files(gun(one)), files(gun(two))]).toEqual([[right(RIFLE)], [right(RIFLE)]]);
      expect(gun(one)!.parent!.name).toBe('viewRoot');
      expect(gun(two)!.parent!.name).toBe('viewRoot2p');
      expect(times(right(RIFLE))).toBe(ROUND + 1);
      expect(unhandled).toEqual([]);
    });
  });
});

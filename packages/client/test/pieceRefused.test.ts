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
// `asked`: every request; `waits`: the pauses asked for (none is waited out).
const { refuse, asked, waits } = vi.hoisted(() => ({ refuse: new Map<string, number>(), asked: [] as string[], waits: [] as number[] }));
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
    const box = CreateBox('box', { size: 1 }, scene);
    scene.removeMesh(box);
    c.meshes.push(box);
    return c;
  },
}));
vi.mock('../src/content/retryLoad.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/content/retryLoad.ts');
  const wait = async (ms: number) => void waits.push(ms);
  return {
    ...real,
    retrying: <T>(start: () => Promise<T>, alive: () => boolean, delays = real.RETRY_DELAYS_MS) => real.retrying(start, alive, delays, wait),
    madeLater: <T>(make: (n: number) => Promise<T>, wanted: () => boolean) => real.madeLater(make, wanted, real.LATE_MS, wait),
  };
});
vi.mock('@tiletrigger/shared', async (orig) => ({
  ...((await orig()) as object),
  buildFacades: () => [],
  tileModels: (doc: { tiles: unknown[] }) => doc.tiles,
}));

/**
 * What stands on a map or lies in a hand is made once: a piece of the map whose model couldn't be fetched for some
 * seconds stayed a hole you couldn't walk through until the match ended, a vehicle, a turret or a gun wasn't there to
 * be seen, and the errors nobody caught offered the player a crash report (PIECE-REFUSED, 2026-12-23). Each is made
 * again later now, as a character is (characterRefused.test.ts), as long as it is wanted.
 */
describe('a model that is refused comes later', () => {
  /** A file's own tries (retryLoad.ts), and with them the first of the later ones. */
  const ROUND = 3;
  const FIRST_LATE = [1500, 5000, 10_000];
  const PROP = 'prop.crate_large';
  const FILE = getProp(PROP)!.file;

  let engine: NullEngine;
  let scene: Scene;
  let m: typeof import('../src/content/models.ts');
  let props: typeof import('../src/game/propVisuals.ts');
  let batching: typeof import('../src/game/propBatches.ts');
  let models: InstanceType<typeof import('../src/content/models.ts').ModelLibrary>;
  const unhandled: unknown[] = [];
  const onUnhandled = (e: unknown) => void unhandled.push(e);
  let n = 0;

  /** Let every load, pause and the process's own look for unhandled errors run. */
  const settle = async (until: () => boolean) => {
    for (let i = 0; i < 400 && !until(); i++) await new Promise((r) => setTimeout(r, 1));
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
  };
  /** How many meshes with a shape hang on it. */
  const drawn = (node: TransformNode) => node.getChildMeshes(false).filter((c) => c.getTotalVertices() > 0).length;
  const times = (file: string) => asked.filter((f) => f === file).length;

  beforeAll(async () => {
    process.on('unhandledRejection', onUnhandled);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    m = await import('../src/content/models.ts');
    props = await import('../src/game/propVisuals.ts');
    batching = await import('../src/game/propBatches.ts');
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
    refuse.clear();
    scene.dispose();
    engine.dispose();
  });

  describe('a piece of the map', () => {
    const piece = (instanced: boolean, batches: InstanceType<typeof batching.PropBatches> | null = null, copies = 1) =>
      props.createPropNode(scene, models, { id: `p${n}`, kind: 'prop', position: [n * 3, 0, 0], model: PROP, yaw: 0, scale: 1, solid: true } as unknown as PropEntity, `prop${n++}`, true, instanced, null, batches, false, false, copies);

    it.each([['its own copy', false], ['an instance', true]] as const)('%s: there once its file is, and nobody waited for it at the start gate', async (_, instanced) => {
      refuse.set(FILE, ROUND);
      const root = piece(instanced);
      const gate = props.propLoaded(root).then(() => 'in', () => 'not yet');
      await settle(() => drawn(root) > 0);
      expect(drawn(root)).toBe(1);
      expect(await gate).toBe('not yet');
      expect(waits).toEqual(FIRST_LATE);
      expect(unhandled).toEqual([]);
    });

    it.each([['a batch', false, 40], ['a merged square', true, 1]] as const)('in %s: every copy joins it, one request for all of them', async (_, merge, copies) => {
      const batches = new batching.PropBatches(scene, (path) => models.staticSources(path), 0, false, merge, false, false);
      refuse.set(FILE, ROUND);
      const roots = [piece(true, batches, copies), piece(true, batches, copies)];
      await settle(() => roots.every((r) => batches.copyState(r)));
      expect(roots.map((r) => !!batches.copyState(r))).toEqual([true, true]);
      expect(times(FILE)).toBe(ROUND + 1);
      batches.update(roots[0]!.position);
      expect(roots.map((r) => batches.copyState(r)!.drawn > 0)).toEqual([true, true]);
      expect(unhandled).toEqual([]);
      batches.dispose();
    });

    it('is asked for no more once it is taken down, and a set number of times if it never comes', async () => {
      refuse.set(FILE, Infinity);
      const gone = piece(true);
      props.disposePropNode(gone);
      await settle(() => times(FILE) > ROUND);
      expect(times(FILE)).toBe(ROUND);
      asked.length = waits.length = 0;
      const never = piece(true);
      await settle(() => times(FILE) > 4 * ROUND);
      expect(times(FILE)).toBe(4 * ROUND);
      expect(waits.filter((w) => w >= 10_000)).toEqual([10_000, 30_000, 60_000]);
      expect(drawn(never)).toBe(0);
      expect(unhandled).toEqual([]);
    });
  });

  it('a vehicle, with its wheels; a turret', async () => {
    const { createMountNode } = await import('../src/game/mountVisuals.ts');
    const jeep = getMountDef('gun_jeep')!, gun = getMountDef('turret_mg')!;
    const backups = { ...(await m.mountModelFallbacks()), ...(await (await import('../src/weaponTableLoader.ts')).loadWeaponTable()).MODEL_FALLBACKS };
    for (const f of [jeep.model, backups[jeep.model], jeep.wheels?.model, gun.model, backups[gun.model]]) if (f) refuse.set(f, ROUND);
    const roots = [createMountNode(scene, models, 'gun_jeep', 'jeep'), createMountNode(scene, models, 'turret_mg', 'turret')];
    const all = [1 + (jeep.wheels?.at.length ?? 0), 1];
    await settle(() => roots.every((r, i) => drawn(r) === all[i]));
    expect(roots.map(drawn)).toEqual(all);
    expect(unhandled).toEqual([]);
  });

  it('a gun waiting on the map', async () => {
    const { createPickupVisual } = await import('../src/game/pickupVisuals.ts');
    const { MODEL_FALLBACKS } = await (await import('../src/weaponTableLoader.ts')).loadWeaponTable();
    const file = getWeapon('core.rockets').view.model;
    for (const f of [file, MODEL_FALLBACKS[file]!]) refuse.set(f, ROUND);
    const root = createPickupVisual(scene, models, 'core.weapon_rockets', `pick${n++}`, true);
    // (Its ring alone until then.)
    const ring = drawn(root);
    await settle(() => drawn(root) > ring);
    expect(drawn(root)).toBe(ring + 1);
    expect(waits).toContain(10_000);
    expect(unhandled).toEqual([]);
  });

  it('an ammo box somebody put down', async () => {
    const { AmmoBoxState } = await import('../src/game/ammoBoxState.ts');
    refuse.set(AMMO_BOX_MODEL, ROUND);
    const boxes = new AmmoBoxState(scene, { createBox: () => ({}), removeCollider: () => {}, commit: () => {} } as unknown as PhysicsWorld, models);
    boxes.apply([[7, 0, 0, 0, 0, 0, 3, 1]]);
    const node = scene.transformNodes.find((t) => t.name === 'ammobox_7')!;
    await settle(() => drawn(node) > 0);
    expect(drawn(node)).toBe(1);
    expect(unhandled).toEqual([]);
  });

  it("the city's fronts and streets, all at once", async () => {
    const { CityVisuals } = await import('../src/game/cityVisuals.ts');
    const city = new CityVisuals(models);
    const doc = { tiles: ['city/a.glb', 'city/b.glb'].map((file, i) => ({ id: file, file, at: [i * 8, 0, 0], yaw: 0 })) } as unknown as MapDocument;
    refuse.set('city/b.glb', ROUND);
    const there = () => scene.transformNodes.filter((t) => t.name.startsWith('city_') && !t.parent && t.isEnabled()).length;
    await city.setMap(doc);
    // (The loading screen moves on with what there is.)
    expect(there()).toBe(0);
    await settle(() => there() === 2);
    expect(there()).toBe(2);
    expect(city.error).toBeNull();
    expect(unhandled).toEqual([]);
    // Another map meanwhile: the old one's isn't asked for again.
    refuse.set('city/c.glb', ROUND);
    void city.setMap({ tiles: [{ id: 'c', file: 'city/c.glb', at: [0, 0, 0], yaw: 0 }] } as unknown as MapDocument);
    await city.setMap(doc);
    await settle(() => times('city/c.glb') > ROUND);
    expect(times('city/c.glb')).toBeLessThanOrEqual(ROUND);
    expect(there()).toBe(2);
    city.dispose();
  });

  describe('in a hand', () => {
    const RIFLE = 'core.rifle', SHOTGUN = 'core.shotgun';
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
    let without: (id: string) => void;

    beforeEach(async () => {
      const { GameView } = await import('../src/game/view.ts');
      const { MODEL_FALLBACKS } = await (await import('../src/weaponTableLoader.ts')).loadWeaponTable();
      without = (id) => {
        for (const f of [getWeapon(id).view.model, MODEL_FALLBACKS[getWeapon(id).view.model]]) if (f) refuse.set(f, ROUND);
      };
      const at = (name: string) => new TransformNode(name, scene);
      const seat = { gone: false, index: 0, viewLoad: 0, viewmodels: new Map(), viewmodelPaths: new Map(), viewmodels2: new Map(), fpHolds: new Map(), throwModels: new Map(), throwHold: null, throwRoot: null, viewRoot: at('viewRoot'), camera: at('eye') };
      view = Object.create(GameView.prototype) as View;
      Object.assign(view, { scene, models, atmosphere: { quality: 'low' }, seat, seats: [seat], seatSlots: [0], crowd: false, projMats: new Map(), spentViews: new Map(), spentUntil: new Map(), opticModels: (path: string) => models.instantiate(path, 'opticScope') });
      v = view as unknown as typeof v;
    });
    const player = async (): Promise<Held> => {
      const { CharacterAnimator } = await import('../src/game/characterAnimator.ts');
      const anim = Object.assign(Object.create(CharacterAnimator.prototype) as object, { hold: vi.fn(function (this: { held?: TransformNode | null }, node: TransformNode | null) {
        this.held?.dispose();
        this.held = node;
      }), holdPair: vi.fn(), pairPose: vi.fn(), holdShield: vi.fn() });
      return { slot: 3, root: new TransformNode('avatar', scene), placeholder: new TransformNode('cap', scene), weaponSlot: -1, anim };
    };

    it("another player's gun, their second one and their shield", async () => {
      without(RIFLE);
      const a = await player();
      v.setAvatarWeapon(a, code(RIFLE));
      await settle(() => !!a.muzzle);
      expect(unhandled).toEqual([]);
      expect(a.muzzle).toBeTruthy();
      const pose = { weapon: code(RIFLE), pair: true, alive: true };
      models = new m.ModelLibrary(scene);
      Object.assign(view, { models });
      without(RIFLE);
      v.setAvatarPair(a, pose, performance.now());
      await settle(() => !!a.pair?.muzzle);
      expect(a.pair?.muzzle).toBeTruthy();
      without('core.riot_shield');
      const guard = await player();
      v.setAvatarShield(guard, { weapon: code('core.riot_shield'), alive: true });
      await settle(() => !!guard.shieldNode);
      expect(guard.shieldNode).toBeTruthy();
      expect(unhandled).toEqual([]);
    });

    it('one gun, the one held now, however often it was put away while its file was missing', async () => {
      without(RIFLE);
      const a = await player();
      const hold = (a.anim as { hold: ReturnType<typeof vi.fn> }).hold;
      v.setAvatarWeapon(a, code(RIFLE));
      v.setAvatarWeapon(a, code(SHOTGUN));
      v.setAvatarWeapon(a, code(RIFLE));
      await settle(() => !!a.muzzle);
      expect(a.muzzle).toBeTruthy();
      // Its shape made in code at once, then the gun itself (standInBack.test.ts): one at a time.
      const held = () => scene.transformNodes.filter((t) => t.name.startsWith('held_') && !t.parent?.name.startsWith('held_'));
      await settle(() => held().some((t) => !models.drawnAs(t)));
      expect(hold.mock.calls.filter(([node]) => node).length).toBe(2);
      expect(held().map((t) => models.drawnAs(t))).toEqual([null]);
      expect(unhandled).toEqual([]);
    });

    it('your own; one whose file never comes is its shape, whichever you hold by then', async () => {
      without(RIFLE);
      v.setViewmodel(getWeapon(RIFLE));
      await settle(() => !!v.viewmodel);
      expect(v.viewmodel?.name.replace('_held', '')).toBe(`view_${RIFLE}`);
      expect(waits.filter((w) => w >= 10_000)).toEqual([10_000]);
      refuse.set(getWeapon(SHOTGUN).view.model, Infinity);
      asked.length = waits.length = 0;
      v.setViewmodel(getWeapon(SHOTGUN));
      v.setViewmodel(getWeapon(RIFLE));
      expect(v.viewmodel?.name.replace('_held', '')).toBe(`view_${RIFLE}`);
      v.setViewmodel(getWeapon(SHOTGUN));
      await settle(() => !!v.viewmodel?.name.startsWith(`view_${SHOTGUN}`));
      expect(v.viewmodel?.name.replace('_held', '')).toBe(`view_${SHOTGUN}`);
      expect(models.drawnAs(v.viewmodel!)).toBe(`procedural/shape/${SHOTGUN}`);
      expect(unhandled).toEqual([]);
    });

    it('a grenade lined up again after its file came back; a 40 mm round whose file is missing is no crash', async () => {
      refuse.set(throwableModel('frag')!, ROUND);
      v.setThrowHold('frag');
      await settle(() => waits.length >= 2);
      v.setThrowHold(null);
      v.setThrowHold('frag');
      await settle(() => !!v.throwHoldShown());
      expect(v.throwHoldShown()).toBe(throwableModel('frag'));
      refuse.set('guns/round_40mm.glb', Infinity);
      v.createProjectile(1, 'grenade');
      await settle(() => times('guns/round_40mm.glb') > ROUND);
      expect(times('guns/round_40mm.glb')).toBe(ROUND);
      expect(unhandled).toEqual([]);
    });
  });
});

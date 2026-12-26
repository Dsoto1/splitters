import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { getWeapon } from '@tiletrigger/shared';
import { attachmentKey } from '@tiletrigger/shared/attachments';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeaponModels, WeaponOnShow } from '../src/frontend/weaponModels.ts';
import { replaceMyOptics } from '../src/opticPrefs.ts';

// The models' files come from public/ on disk; those whose name is in here don't come.
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const missing = new Set<string>();
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: async (src: string, scene: Scene, opts: object) => {
      const file = src.replace(/\?.*$/, '').replace(/^\//, '');
      if ([...missing].some((m) => file.includes(m))) throw new Error(`${file}: 404`);
      return real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + file)), scene, opts);
    },
  };
});

// (Their finish is painted on a canvas.)
vi.mock('../src/game/weaponFinish.ts', () => ({ finishWeapons: () => undefined }));

const RIFLE = getWeapon('core.rifle');
const MUZZLE = attachmentKey(RIFLE.id, 'muzzle');

/** The weapon on the Armory's stage carries what the loadout has fitted on it, no more and no less: what one sees there is what one has in a match. */
describe('what is fitted on a weapon to look at', () => {
  let engine: NullEngine;
  let scene: Scene;
  let models: WeaponModels;
  const on: WeaponOnShow[] = [];
  /** The files of the parts drawn on it, and whether its sight of our own making is there. */
  const drawn = () => {
    const nodes = on.at(-1)!.node.getDescendants();
    return {
      parts: nodes.filter((n) => n.name.startsWith('armoryPart_') && !n.parent!.name.startsWith('armoryPart_')).map((n) => `${n.parent!.name}: ${n.name.slice(11)}`).sort(),
      sight: nodes.some((n) => n.name === 'opticBody'),
    };
  };
  const show = async () => {
    const w = await models.get(RIFLE);
    on.push(w!);
    return w!;
  };

  beforeAll(async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    engine = new NullEngine();
    scene = new Scene(engine);
    models = new (await import('../src/frontend/weaponModels.ts')).WeaponModels(scene, () => null);
  }, 60_000);
  beforeEach(() => {
    for (const w of on.splice(0)) w.free();
    missing.clear();
    replaceMyOptics({ [RIFLE.id]: 'reddot', [MUZZLE]: 'suppressor' });
  });
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.unstubAllGlobals();
  });

  it('is on it already when it comes', async () => {
    const w = await show();
    expect(drawn()).toEqual({ parts: ['attachment_muzzle: guns/att_suppressor.glb'], sight: true });
    expect(await w.dressed).toBe(true);
    // (Which makes it reach further than itself.)
    const long = w.reach();
    replaceMyOptics({});
    expect(await w.dress()).toBe(true);
    expect(drawn()).toEqual({ parts: [], sight: false });
    expect(w.reach()).toBeLessThan(long);
  }, 60_000);

  it('is the last pick of two in a hurry, whichever file comes first', async () => {
    const w = await show();
    replaceMyOptics({ [MUZZLE]: 'compensator' });
    const first = w.dress();
    replaceMyOptics({ [MUZZLE]: 'flashhider' });
    await Promise.all([first, w.dress()]);
    expect(drawn()).toEqual({ parts: ['attachment_muzzle: guns/att_flash_hider.glb'], sight: false });
  }, 60_000);

  it('a part that can not be had: the weapon comes without it and says so, and has it once it can', async () => {
    missing.add('att_suppressor');
    const w = await show();
    expect(drawn()).toEqual({ parts: [], sight: true });
    expect(await w.dressed).toBe(false);
    missing.clear();
    expect(await w.dress()).toBe(true);
    expect(drawn()).toEqual({ parts: ['attachment_muzzle: guns/att_suppressor.glb'], sight: true });
  }, 60_000);

  it('the weapon itself can not be had: nothing, and nothing of it is left', async () => {
    const before = scene.meshes.length + scene.transformNodes.length;
    missing.add('guns/');
    expect(await models.get(RIFLE)).toBeNull();
    expect(scene.meshes.length + scene.transformNodes.length).toBe(before);
  }, 60_000);
});

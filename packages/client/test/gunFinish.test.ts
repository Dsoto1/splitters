import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { FINISH_GUNS, GUN_GLASS } from '@tiletrigger/shared/gunPieceSeats';
import { attachPieces, pickedPieces } from '../src/game/gunPieces.ts';
import { seeThrough, solidOf } from '../src/game/seeThrough.ts';
import { weaponEnvironment } from '../src/game/weaponFinish.ts';
import { setRosterOptics } from '../src/game/optics.ts';
import { resetOpticPrefsCache } from '../src/opticPrefs.ts';

/** A painted gun shares its own gun's pictures: the paint's material brings none that stay when it goes (lane A's find, 28 December). */
describe("a painted gun's pictures", () => {
  const engines: NullEngine[] = [];
  afterEach(() => engines.splice(0).forEach((e) => e.dispose()));

  function gun(weapon = Object.keys(FINISH_GUNS)[0]!) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const picture = () => RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene);
    const mat = new PBRMaterial('gun', scene);
    mat.albedoTexture = picture();
    mat.bumpTexture = picture();
    mat.metallicTexture = picture();
    const root = new TransformNode('gun', scene);
    const mesh = CreateBox('body', { size: 1 }, scene);
    mesh.parent = root;
    mesh.material = mat;
    const paint = (finish: string) => attachPieces(root, weapon, true, { finish }, () => Promise.reject(new Error('no model needed')));
    return { scene, mat, mesh, paint };
  }

  it('are the gun\'s own, and none is left when the gun goes', async () => {
    const { scene, mat, paint } = gun();
    await paint('sand'); // (The shared pattern and the engine's own light table come with the first finish and stay.)
    const before = scene.textures.length;
    await paint('forest');
    const painted = scene.materials.find((m) => m.name === 'gun_forest') as PBRMaterial;
    expect(painted.albedoTexture).toBe(mat.albedoTexture);
    expect(painted.bumpTexture).toBe(mat.bumpTexture);
    expect(painted.metallicTexture).toBe(mat.metallicTexture);
    expect(scene.textures.length).toBe(before);
    mat.dispose(true, true);
    expect(scene.materials.filter((m) => m.name.startsWith('gun'))).toEqual([]);
    expect(scene.textures.length).toBe(before - 3);
  });

  type Paint = { a: { r: number }; amount: number; tex: unknown; glass: unknown[] };
  const paintOf = (m: { material: unknown }) => (m.material as PBRMaterial).pluginManager?.getPlugin('GunFinish') as unknown as Paint | undefined;

  it('are drawn see-through with the pictures and the drawn reflection of the gun itself, painted or plain', () => {
    const { scene, mesh, mat } = gun();
    mat.transparencyMode = 0;
    mat.reflectionTexture = weaponEnvironment(scene);
    const before = scene.textures.length;
    seeThrough(mesh, true);
    const ghost = mesh.material as PBRMaterial;
    expect(ghost).not.toBe(mat);
    expect(ghost.albedoTexture).toBe(mat.albedoTexture);
    expect(ghost.reflectionTexture).toBe(mat.reflectionTexture);
    expect(scene.textures.length).toBe(before);
    mat.dispose(false, false);
    expect(scene.materials).not.toContain(ghost);
    expect(scene.textures.length).toBe(before);
  });

  it('stay painted while their player is see-through, and are the paint again after', async () => {
    const { mesh, mat, paint } = gun('core.blaster_x42');
    mat.transparencyMode = 0;
    await paint('forest');
    const solid = mesh.material as PBRMaterial;
    seeThrough(mesh, true);
    expect(mesh.material).not.toBe(solid);
    expect((mesh.material as PBRMaterial).transparencyMode).toBe(2);
    const [a, b] = [paintOf(mesh)!, paintOf({ material: solid })!];
    expect(a).not.toBe(b);
    expect([a.a.r, a.amount, a.tex, a.glass]).toEqual([b.a.r, b.amount, b.tex, b.glass]);
    seeThrough(mesh, false);
    expect(mesh.material).toBe(solid);
  });

  it('are painted too when the paint gets ready while their player is see-through', async () => {
    const { mesh, mat, paint } = gun();
    mat.transparencyMode = 0;
    const done = paint('sand');
    seeThrough(mesh, true);
    await done;
    expect(mesh.material!.name).toBe('gun_sand_ghost');
    expect(solidOf(mesh.material!).name).toBe('gun_sand');
    seeThrough(mesh, false);
    expect(mesh.material!.name).toBe('gun_sand');
  });

  it('are asked for once for each gun and set of pieces somebody carries, before the match', () => {
    const [a, b] = [{ id: 'core.rifle' }, { id: 'core.shotgun' }];
    const store = new Map([['tiletrigger.gunitems', 'all'], ['tiletrigger.optics', JSON.stringify({ 'core.rifle-fi': 'forest', 'core.pistol-fi': 'sand' })]]);
    const had = (globalThis as { localStorage?: unknown }).localStorage;
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: () => {}, removeItem: () => {} } });
    resetOpticPrefsCache();
    try {
      setRosterOptics([{ slot: 0 }, { slot: 1, op: { 'core.rifle-fi': 'forest' } }, { slot: 2, op: { 'core.shotgun-fi': 'snow' } }, { slot: 3 }], 0);
      expect(pickedPieces([a, b], (s) => s === 3)).toEqual([
        { def: a, pieces: { finish: 'forest' }, mine: true },
        { def: b, pieces: { finish: 'snow' }, mine: false },
      ]);
      expect(pickedPieces([b], (s) => s === 2)[0]!.mine).toBe(true);
      store.delete('tiletrigger.gunitems');
      resetOpticPrefsCache();
      expect(pickedPieces([a, b])).toEqual([]);
    } finally {
      setRosterOptics([], -1);
      Object.assign(globalThis, { localStorage: had });
      resetOpticPrefsCache();
    }
  });

  it("leave the gun's own lenses alone, on the mirrored and scaled mesh the loader makes", async () => {
    const weapon = 'core.blaster_x42';
    const { scene, mesh, paint } = gun(weapon);
    mesh.scaling.set(-0.36, 0.36, 0.36);
    await paint('sand');
    const plugin = scene.materials.find((m) => m.name === 'gun_sand')!.pluginManager!.getPlugin('GunFinish') as unknown as { glass: { at: number[]; half: number[]; round?: boolean }[] };
    const lens = GUN_GLASS[weapon]!;
    expect(plugin.glass.length).toBe(lens.length);
    lens.forEach((g, i) => {
      const own = plugin.glass[i]!;
      expect(own.round).toBe(true);
      [-1, 1, 1].forEach((sign, k) => {
        expect(own.at[k]).toBeCloseTo((sign * g.at[k]!) / 0.36, 5);
        expect(own.half[k]).toBeCloseTo(g.half[k]! / 0.36, 5);
      });
    });
  });
});

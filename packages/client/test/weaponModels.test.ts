import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Node } from '@babylonjs/core/node';
import { Scene } from '@babylonjs/core/scene';
import { getWeapon } from '@tiletrigger/shared';
import { attachmentKey, attachmentsOn } from '@tiletrigger/shared/attachments';
import { gunPieceKey } from '@tiletrigger/shared/gunPieces';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeaponModels, WeaponOnShow } from '../src/frontend/weaponModels.ts';
import { replaceMyOptics, resetOpticPrefsCache } from '../src/opticPrefs.ts';

// The models' files come from public/ on disk; those whose name is in here don't come.
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const missing = new Set<string>();
/** Every file read, as often as it was. */
const read: string[] = [];
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: async (src: string, scene: Scene, opts: object) => {
      const file = src.replace(/\?.*$/, '').replace(/^\//, '');
      if ([...missing].some((m) => file.includes(m))) throw new Error(`${file}: 404`);
      read.push(file.replace(/^.*\//, ''));
      return real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + file)), scene, opts);
    },
  };
});

// (Their finish is painted on a canvas.)
vi.mock('../src/game/weaponFinish.ts', () => ({ finishWeapons: () => undefined }));

const RIFLE = getWeapon('core.rifle');
const [MUZZLE, SIDE] = [attachmentKey(RIFLE.id, 'muzzle'), attachmentKey(RIFLE.id, 'side')];

/** The weapon on the Armory's stage carries what the loadout has fitted on it, no more and no less: what one sees there is what one has in a match. */
describe('what is fitted on a weapon to look at', () => {
  let engine: NullEngine;
  let scene: Scene;
  let models: WeaponModels;
  const on: WeaponOnShow[] = [];
  /** Not on a copy that waits, hidden, for its parts (the weapon's own node is hidden here, as nobody stands it on a stage). */
  const seen = (n: Node): boolean => n === on.at(-1)!.node || (n.isEnabled(false) && (!n.parent || seen(n.parent)));
  /** The files of the parts drawn on it, and whether its sight of our own making is there. */
  const drawn = () => {
    const nodes = on.at(-1)!.node.getDescendants().filter(seen);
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
    // (Every gun item open: what is drawn is asked here, not whose it is.)
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tiletrigger.gunitems' ? 'all' : null), setItem: () => undefined, removeItem: () => undefined });
    engine = new NullEngine();
    scene = new Scene(engine);
    models = new (await import('../src/frontend/weaponModels.ts')).WeaponModels(scene, () => null);
  }, 60_000);
  beforeEach(() => {
    for (const w of on.splice(0)) w.free();
    models.letGo();
    missing.clear();
    resetOpticPrefsCache();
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

  it('a light and a laser are on it without what they cast: the weapon stays as large in the picture as it is bare', async () => {
    replaceMyOptics({});
    const w = await show();
    await w.dressed;
    const bare = w.reach();
    const told: Record<string, { parts: string[]; cast: string[]; further: number }> = {};
    for (const kind of ['raillight', 'laser', 'raillight', '']) {
      replaceMyOptics(kind ? { [SIDE]: kind } : {});
      expect(await w.dress()).toBe(true);
      told[kind] = { parts: drawn().parts, cast: w.node.getChildMeshes().map((m) => m.name).filter((n) => /beam/.test(n)), further: w.reach() - bare };
    }
    expect(told.raillight!.parts).toEqual(['attachment_side: guns/att_rail_light.glb']);
    expect(told.laser!.parts).toEqual(['attachment_side: guns/att_laser.glb']);
    for (const [kind, t] of Object.entries(told)) {
      // (The part itself may stand out by a hair. With their light they reached metres.)
      expect(t.further, `${kind || 'bare again'}: how much further it reaches (m)`).toBeLessThan(0.02);
      expect(t.cast, kind).toEqual([]);
    }
    expect(told['']!.further).toBe(0);
  }, 60_000);

  it('is measured without what is only light on it', async () => {
    replaceMyOptics({});
    const w = await show();
    await w.dressed;
    const bare = w.reach();
    const glow = CreateBox('glow', { size: 6 }, scene);
    glow.metadata = { effect: true };
    glow.parent = w.node.getChildren()[0]!;
    expect(w.reach()).toBe(bare);
  }, 60_000);

  it('in a match they still cast it: the laser for you and for others, the light for others', async () => {
    const { attachAttachments } = await import('../src/game/attachments.ts');
    const cast = (kind: string, own: boolean) => {
      const gun = new TransformNode('gun', scene);
      attachAttachments(gun, RIFLE, own, attachmentsOn(RIFLE.id, { [SIDE]: kind }), async () => new TransformNode('part', scene));
      const names = gun.getChildMeshes().map((m) => m.name);
      gun.dispose();
      return names;
    };
    expect([cast('laser', true), cast('laser', false), cast('raillight', false), cast('raillight', true)]).toEqual([['beam_laser'], ['beam_laser'], ['beam_light'], []]);
  });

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

  describe('stocks, charms, finishes and the compact scope', () => {
    const [STOCK, FINISH] = [gunPieceKey(RIFLE.id, 'stock'), gunPieceKey(RIFLE.id, 'finish')];
    /** The triangles of the weapon's own and of the pieces on it, the paint on it, and whether what they are drawn with is still there. */
    const looks = () => {
      const meshes = on.at(-1)!.node.getChildMeshes().filter((m) => m.getTotalVertices() && seen(m));
      const pieces = meshes.filter((m) => m.name.startsWith('gun_pieces') && !m.name.endsWith('_far'));
      const own = meshes.filter((m) => !/^(gun_pieces|attachment|armoryPart_|optic)/.test(m.name));
      const kept = scene.materials.concat();
      return {
        own: own.reduce((n, m) => n + m.getTotalIndices() / 3, 0),
        pieces: pieces.reduce((n, m) => n + m.getTotalIndices() / 3, 0),
        paint: [...new Set(own.map((m) => /_(sand|forest|lacquer|slate|snow)$/.exec(m.material?.name ?? '')?.[1] ?? ''))],
        whole: meshes.every((m) => !!m.material && kept.includes(m.material)),
      };
    };
    const painted = (paint: string) => vi.waitFor(() => expect(looks().paint).toEqual([paint]), 5000);

    it('are on it, a stock in place of its own, and off it again without a trace', async () => {
      replaceMyOptics({});
      const w = await show();
      await w.dressed;
      const [bare, far] = [looks(), w.reach()];
      expect(bare).toMatchObject({ pieces: 0, paint: [''], whole: true });
      replaceMyOptics({ [STOCK]: 'lightstock' });
      expect(await w.dress()).toBe(true);
      const light = looks();
      expect(light.own).toBeLessThan(bare.own);
      // (The stock at full detail and the plate behind the receiver: neither their far level nor the weapon's own stock.)
      expect(light).toMatchObject({ pieces: 1608 + 120, whole: true });
      replaceMyOptics({ [STOCK]: 'heavystock', [RIFLE.id]: 'compact', [FINISH]: 'sand', [MUZZLE]: 'suppressor' });
      expect(await w.dress()).toBe(true);
      await painted('sand');
      expect(looks()).toMatchObject({ own: light.own, whole: true });
      expect(looks().pieces).toBeGreaterThan(light.pieces);
      expect(drawn()).toEqual({ parts: ['attachment_muzzle: guns/att_suppressor.glb'], sight: false });
      replaceMyOptics({});
      expect(await w.dress()).toBe(true);
      expect(looks()).toEqual(bare);
      expect(w.reach()).toBe(far);
    }, 60_000);

    it('are the last ones of two in a hurry, and nothing is left of any', async () => {
      // (But for the scene's one pattern and one light table, made with the first weapon that asks for them.)
      const pictures = () => scene.textures.filter((t) => t.name && !t.name.startsWith('data:')).length;
      const all = () => [scene.meshes.length, scene.materials.length, pictures(), scene.geometries.length];
      models.letGo();
      await new Promise((r) => setTimeout(r));
      const before = all();
      const w = await show();
      replaceMyOptics({ [STOCK]: 'heavystock', [FINISH]: 'snow' });
      const first = w.dress();
      replaceMyOptics({ [STOCK]: 'lightstock', [FINISH]: 'slate' });
      await Promise.all([first, w.dress()]);
      await painted('slate');
      expect(looks()).toMatchObject({ pieces: 1608 + 120, whole: true });
      for (const x of on.splice(0)) x.free();
      models.letGo();
      await new Promise((r) => setTimeout(r));
      expect(all()).toEqual(before);
    }, 60_000);

    it('stay on it while the next ones come: nothing goes off and on again', async () => {
      replaceMyOptics({ [RIFLE.id]: 'compact', [STOCK]: 'lightstock', [MUZZLE]: 'suppressor' });
      const w = await show();
      await w.dressed;
      const [was, far, parts] = [looks(), w.reach(), drawn()];
      replaceMyOptics({ [RIFLE.id]: 'compact', [STOCK]: 'heavystock', [MUZZLE]: 'suppressor', [FINISH]: 'sand' });
      const [told, coming] = [[] as unknown[], w.dress()];
      let there = false;
      void coming.then(() => (there = true));
      while (!there) {
        told.push([{ ...looks(), paint: 0 }, w.reach(), drawn()]);
        await new Promise((r) => setTimeout(r));
      }
      expect(told.length).toBeGreaterThan(1);
      for (const t of told) expect(t).toEqual([{ ...was, paint: 0 }, far, parts]);
      await painted('sand');
      expect(looks().own).toBe(was.own);
      expect(looks().pieces).not.toBe(was.pieces);
    }, 60_000);

    it('are read once, however often one picks: a paint worn before is there with the pick', async () => {
      const picks = { [RIFLE.id]: 'compact', [STOCK]: 'lightstock', [MUZZLE]: 'suppressor' };
      replaceMyOptics(picks);
      const w = await show();
      await w.dressed;
      const again: Record<string, string[]> = {};
      const pick = async (what: string, more: Record<string, string>) => {
        read.length = 0;
        replaceMyOptics({ ...picks, ...more });
        expect(await w.dress()).toBe(true);
        again[what] = read.splice(0);
      };
      await pick('sand', { [FINISH]: 'sand' });
      await painted('sand');
      await pick('forest', { [FINISH]: 'forest' });
      await painted('forest');
      await pick('sand again', { [FINISH]: 'sand' });
      expect(looks().paint).toEqual(['sand']);
      await pick('the other stock', { [FINISH]: 'sand', [STOCK]: 'heavystock' });
      await pick('the first one again', { [FINISH]: 'sand' });
      expect(again).toEqual({ sand: [], forest: [], 'sand again': [], 'the other stock': ['stock_heavy.glb'], 'the first one again': [] });
    }, 60_000);

    it('ten finishes one after another take no more pictures than one, nor does coming back to the page', async () => {
      const PAINTS = ['sand', 'forest', 'lacquer', 'slate', 'snow'];
      // (A file's own pictures aren't in the scene's list: what a paint copies of them is, beside the scene's one pattern and one light table.)
      const count = () => scene.textures.length;
      const visit = async () => {
        const picks = { [RIFLE.id]: 'compact', [STOCK]: 'lightstock' };
        replaceMyOptics({ ...picks, [FINISH]: 'snow' });
        const w = await show();
        await w.dressed;
        await painted('snow');
        const one = count();
        for (const paint of [...PAINTS, ...PAINTS]) {
          replaceMyOptics({ ...picks, [FINISH]: paint });
          await w.dress();
          await painted(paint);
        }
        const ten = count();
        on.splice(0).forEach((x) => x.free());
        models.letGo();
        await new Promise((r) => setTimeout(r));
        return { one, ten, left: count() };
      };
      const first = await visit();
      expect(first).toEqual({ one: first.one, ten: first.one, left: first.one });
      // Back on the page, and away again.
      expect(await visit()).toEqual(first);
    }, 60_000);

    it('one that can not be had is said, the weapon keeping its own', async () => {
      replaceMyOptics({});
      const w = await show();
      await w.dressed;
      const bare = looks();
      missing.add('stock_light');
      replaceMyOptics({ [STOCK]: 'lightstock' });
      expect(await w.dress()).toBe(false);
      expect(looks()).toEqual(bare);
      missing.clear();
      expect(await w.dress()).toBe(true);
      expect(looks().pieces).toBe(1608 + 120);
    }, 60_000);
  });

  it('the weapon itself can not be had: nothing, and nothing of it is left', async () => {
    const before = scene.meshes.length + scene.transformNodes.length;
    missing.add('guns/');
    expect(await models.get(RIFLE)).toBeNull();
    expect(scene.meshes.length + scene.transformNodes.length).toBe(before);
  }, 60_000);
});

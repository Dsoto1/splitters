import { createHash } from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, MODEL_FALLBACKS, THROWABLE_DEFS, THROWABLES, heldModel, throwableModel } from '../src/index.ts';

/**
 * Every weapon and throwable has a model (the weapons intake of 2026-11-06 put models on the grenades and gave the
 * guns sharper copies for your own hands): the files are there, held copies are the same mesh as everyone's copy,
 * and the throwables still drawn in code are the ones listed here (no model fits them yet: docs/ARSENAL.md).
 */
const PUBLIC = join(__dirname, '../../client/public/models');
// (A prop under public/props: the Ammo Box Kit's crate, `props/…`, as the model loader and tools/content/weapons.mjs take it.)
const exists = (path: string) => path.startsWith('procedural/') || existsSync(path.startsWith('props/') ? join(PUBLIC, '..', path) : join(PUBLIC, path));
const lock = JSON.parse(readFileSync(join(__dirname, '../../../content/guns.lock.json'), 'utf8')) as { files: { file: string; triangles: number; tier?: string; heldOf?: string; budget?: string; bytes: number; sha256?: string }[] };
const locked = new Map(lock.files.map((f) => [f.file, f]));
/** Throwables drawn in code (arsenalVisuals.ts): no model for them in the intake. */
const DRAWN_IN_CODE = new Set(['airstrike']);

describe('weapon models', () => {
  it('every weapon has its model, its fallback and its held copies on disk', () => {
    const missing: string[] = [];
    for (const w of Object.values(CORE_WEAPONS)) {
      for (const m of [w.view.model, w.view.fallback, w.view.held?.medium, w.view.held?.high]) if (m && !exists(m)) missing.push(`${w.id}: ${m}`);
    }
    expect(missing).toEqual([]);
  });

  it("a held copy is the same mesh as everyone's copy (or a finer cut of it), with bigger maps, and falls back to it", () => {
    const held = Object.values(CORE_WEAPONS).filter((w) => w.view.held);
    expect(held.length).toBeGreaterThanOrEqual(12);
    for (const w of held) {
      const world = locked.get(`models/${w.view.model}`)!;
      const medium = locked.get(`models/${w.view.held!.medium}`)!;
      const high = locked.get(`models/${w.view.held!.high}`)!;
      expect(world, w.id).toBeDefined();
      expect([medium.tier, high.tier], w.id).toEqual(['medium', 'high']);
      expect([medium.heldOf, high.heldOf], w.id).toEqual([`models/${w.view.model}`, `models/${w.view.model}`]);
      // The same mesh, or (`heldTriangles`, budget `heldHero`: the Battle Rifle) a finer cut of the same download in
      // the same frame: more triangles than everyone's copy, the same in both tiers.
      if (medium.budget === 'heldHero') {
        expect(medium.triangles, w.id).toBe(high.triangles);
        expect(medium.triangles, w.id).toBeGreaterThan(world.triangles);
      } else expect([medium.triangles, high.triangles], w.id).toEqual([world.triangles, world.triangles]);
      expect(high.bytes, w.id).toBeGreaterThan(medium.bytes);
      expect(MODEL_FALLBACKS[w.view.held!.high], w.id).toBe(w.view.model);
      expect(heldModel(w, 'low'), w.id).toBeNull();
      expect(heldModel(w, 'high'), w.id).toBe(w.view.held!.high);
    }
  });

  it('the Medkit and the Medi-Beam have held copies, and the model they share with the small health pickup is unchanged', async () => {
    // QUEUE "Sharper guns in your hands": the last two handhelds without held tiers. Their world copy is also the
    // small health pickup, which stays exactly as built on 2026-11-27 (guns.json `plainWorld`; lane A kept the
    // walk-over pickups as they were, owner 2026-12-13): its vertices, triangles and pictures are that build's, to the
    // byte. A rebuild that changes them fails here. (Since 2026-12-28 the file has a lighter model for far off beside it.)
    for (const id of ['core.medkit', 'core.medi_beam']) {
      const w = CORE_WEAPONS[id]!;
      expect(w.view.model, id).toBe('guns/medkit.glb');
      expect(w.view.held, id).toEqual({ medium: 'guns/medkit.medium.glb', high: 'guns/medkit.high.glb' });
    }
    const doc = await new NodeIO().registerExtensions([KHRMeshQuantization]).read(join(PUBLIC, 'guns/medkit.glb'));
    const [full, far] = [false, true].map((lod) => doc.getRoot().listNodes().filter((n) => n.getMesh() && !!n.getExtras().lod === lod));
    expect([full!.length, far!.length]).toEqual([1, 1]);
    const hash = createHash('sha256');
    const add = (a: { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }) => hash.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    const [prim] = full![0]!.getMesh()!.listPrimitives();
    for (const sem of prim!.listSemantics().sort()) add(prim!.getAttribute(sem)!.getArray()!);
    add(prim!.getIndices()!.getArray()!);
    for (const t of doc.getRoot().listTextures().sort((a, b) => a.getName().localeCompare(b.getName()) || a.getImage()!.byteLength - b.getImage()!.byteLength)) add(t.getImage()!);
    expect(hash.digest('hex').slice(0, 16)).toBe('3d6a447ca0a79193');
    expect(locked.get('models/guns/medkit.glb')).toMatchObject({ triangles: 7400 });
  });

  it('every throwable has a model, or is one of the few still drawn in code', () => {
    const bare = THROWABLES.filter((k) => !THROWABLE_DEFS[k].view && !DRAWN_IN_CODE.has(k));
    expect(bare).toEqual([]);
    const missing: string[] = [];
    for (const k of THROWABLES) {
      const v = THROWABLE_DEFS[k].view;
      for (const m of [v?.model, v?.fallback, ...Object.values(v?.looks ?? {})]) if (m && !exists(m)) missing.push(`${k}: ${m}`);
    }
    expect(missing).toEqual([]);
    // The same model in the hand, in flight and on a pickup; the weapon sets' looks where a set has one.
    // The owner's MK2 and AN-M8 (weapon replacements batch 4).
    expect(throwableModel('frag')).toBe('guns/mk2_frag.glb');
    expect(throwableModel('frag', 'military')).toBe('guns/frag_m67.glb');
    expect(throwableModel('smoke', 'scifi')).toBe('guns/smoke_scifi.glb');
    expect(throwableModel('smoke', 'medieval')).toBe('guns/an_m8_smoke.glb');
    expect(throwableModel('holy')).toBe('guns/holy_bomb.glb');
    expect(throwableModel('dynamite')).toBe('guns/dynamite.glb');
  });
});

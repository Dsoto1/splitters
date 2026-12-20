/**
 * A gun's or prop's KTX2 map after a lost WebGL context, and in play behind a stream of character maps
 * (content/ktx2Uploads.ts, content/characterTextures.ts; the KTX2 fixture probe, docs/perf/2026-12-20-ktx2-feasibility.md).
 *
 * Babylon's restore (AbstractEngine._restoreEngineAfterContextLost) rebuilds every texture and clears `_contextWasLost`
 * in the same tick; a KTX2 map's upload comes back later, asynchronously, when the flag already reads false. So the
 * rebuild is known by the maps alive at the loss (RestoreList), not by the flag.
 */
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2';
import { describe, expect, it } from 'vitest';
import { uploadSpread } from '../src/game/charWarmup.ts';
import { installCharacterUploads, ktx2ContextLost, ktx2ContextRestored } from '../src/content/characterTextures.ts';
import { RESTORE_SETTLE_MS, RestoreList } from '../src/content/ktx2Uploads.ts';

const flush = async (n = 5) => {
  for (let i = 0; i < n; i++) await new Promise<void>((r) => setTimeout(r, 0));
};

describe('the real order of a restore: the flag is cleared before the map comes back (characterTextures.ts)', () => {
  it("a gun's map rebuilt after the loss goes at once, though `_contextWasLost` already reads false and a character decode waits", async () => {
    installCharacterUploads();
    uploadSpread.setActive(true);
    const made: string[] = [];
    const charData = new Uint8Array([1]);
    const engine = { _contextWasLost: false, getLoadedTexturesCache: () => live };
    const self = {
      _engine: engine,
      _decodeAsync: (d: Uint8Array) => (d === charData ? new Promise<never>(() => {}) : Promise.resolve({})),
      _createTexture: (_d: unknown, tex: { url: string }) => made.push(tex.url),
    };
    const up = (KhronosTextureContainer2.prototype as unknown as { _uploadAsync: (this: unknown, d: Uint8Array, t: unknown) => Promise<void> })._uploadAsync;
    const gun = { url: 'data:/models/guns/ak.glb#image0', _hardwareTexture: {} };
    let live: { url: string }[] = [gun];
    // Loaded in play with nothing else waiting: on the card.
    await up.call(self, new Uint8Array([9]), gun);
    expect(made).toEqual([gun.url]);
    // The context is lost; a character's decode starts and waits.
    ktx2ContextLost(engine);
    void up.call(self, charData, { url: 'data:/characters/meshy_abe.glb#image0', _hardwareTexture: {} });
    // Babylon's rebuild: textures started again, the flag cleared, then the restored event, all in one tick.
    engine._contextWasLost = false;
    ktx2ContextRestored(engine);
    // The gun's map comes back afterwards: a restore, so it waits for nothing.
    const back = { url: gun.url, _hardwareTexture: {} };
    live = [back];
    void up.call(self, new Uint8Array([9]), back);
    await flush();
    expect(made).toEqual([gun.url, gun.url]);
    uploadSpread.setActive(false);
  });
});

describe('the maps a restore waits for (RestoreList)', () => {
  it('only maps alive at the loss: one disposed before it is an ordinary load afterwards', () => {
    const r = new RestoreList();
    r.lost(['data:/models/guns/a.glb#image0']);
    r.restored(['data:/models/guns/a.glb#image0'], 0);
    expect(r.take('data:/models/guns/b.glb#image0', 10)).toBe(false);
    expect(r.take('data:/models/guns/a.glb#image0', 10)).toBe(true);
    expect(r.take('data:/models/guns/a.glb#image0', 20)).toBe(false);
  });
  it('a URL two textures share counts twice', () => {
    const r = new RestoreList();
    const u = 'data:/models/props/crate.glb#image0';
    r.lost([u, u]);
    r.restored([u, u], 0);
    expect([r.take(u, 1), r.take(u, 2), r.take(u, 3)]).toEqual([true, true, false]);
  });
  it('a map disposed while the context was away is not waited for', () => {
    const r = new RestoreList();
    r.lost(['a', 'b']);
    r.restored(['a'], 0);
    expect(r.size).toBe(1);
    expect(r.take('b', 1)).toBe(false);
  });
  it(`what never comes back is dropped once the restore has settled (all back, or ${RESTORE_SETTLE_MS / 1000} s after it)`, () => {
    const r = new RestoreList();
    r.lost(['a', 'b']);
    r.restored(['a', 'b'], 1000);
    expect(r.take('a', 2000)).toBe(true);
    expect(r.size).toBe(1);
    expect(r.take('b', 1000 + RESTORE_SETTLE_MS + 1)).toBe(false);
    expect(r.size).toBe(0);
  });
  it('nothing counts as a restore before the context is back, and a second loss in a row works', () => {
    const r = new RestoreList();
    r.lost(['a']);
    expect(r.take('a', 0)).toBe(false);
    r.restored(['a'], 0);
    // Lost again before the map came back: the list is the maps alive now.
    r.lost(['a', 'c']);
    r.restored(['a', 'c'], 500);
    expect([r.take('c', 600), r.take('a', 700), r.take('a', 800)]).toEqual([true, true, false]);
  });
});

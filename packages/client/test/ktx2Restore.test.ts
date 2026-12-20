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
import { UploadSpread, uploadSpread } from '../src/game/charWarmup.ts';
import { LateImages } from '../src/game/lateUploads.ts';
import { installCharacterUploads, ktx2ContextLost, ktx2ContextRestored } from '../src/content/characterTextures.ts';
import { Ktx2Gate, OTHER_WAIT_MS, RESTORE_SETTLE_MS, RestoreList, uploadOther, type OtherUpload } from '../src/content/ktx2Uploads.ts';

const flush = async (n = 5) => {
  for (let i = 0; i < n; i++) await new Promise<void>((r) => setTimeout(r, 0));
};

/** A clock the test moves by hand, with the timers the gate sets on it. */
function handClock() {
  let t = 0;
  const timers: { at: number; fn: () => void }[] = [];
  return {
    now: () => t,
    later: (fn: () => void, ms: number) => void timers.push({ at: t + ms, fn }),
    async to(at: number) {
      t = at;
      for (const x of timers.splice(0).sort((a, b) => a.at - b.at)) {
        if (x.at <= t) x.fn();
        else timers.push(x);
      }
      await flush();
    },
  };
}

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

describe(`in play, a gun's map waits at most ${OTHER_WAIT_MS / 1000} s of real time for character decodes (Ktx2Gate)`, () => {
  /** In play: a stream of character decodes that never ends (one always in flight). */
  function stream(gate: Ktx2Gate) {
    let end = gate.character();
    return () => {
      const next = gate.character();
      end();
      end = next;
    };
  }
  it('a held gun reaches the card within the bound plus one decode, however many character decodes keep coming', async () => {
    const c = handClock();
    const spread = new UploadSpread();
    spread.setActive(true);
    const gate = new Ktx2Gate(() => true, c);
    const more = stream(gate);
    const late = new LateImages(spread, () => 0, () => c.now());
    const DECODE = 300;
    const made: number[] = [];
    let decoded!: () => void;
    const u: OtherUpload = { decode: () => new Promise((r) => (decoded = () => r({}))), create: () => made.push(c.now()), freed: () => false, restore: false, late, held: true };
    void uploadOther(gate, new Uint8Array(), u);
    for (let t = 100; t < OTHER_WAIT_MS; t += 100) {
      more();
      await c.to(t);
    }
    expect(made).toEqual([]);
    more();
    await c.to(OTHER_WAIT_MS);
    // Its turn came: one decode later it is on the card (the late queue's frame is the next one).
    await c.to(OTHER_WAIT_MS + DECODE);
    decoded();
    await flush();
    late.frame();
    await flush();
    expect(made.length).toBe(1);
    expect(made[0]).toBeLessThanOrEqual(OTHER_WAIT_MS + DECODE);
  });
  it('after the bound still one at a time, your own held gun first', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => true, c);
    stream(gate);
    const order: string[] = [];
    const releases: (() => void)[] = [];
    void gate.other(false, false).then((r) => (order.push('world'), releases.push(r)));
    void gate.other(false, true).then((r) => (order.push('held'), releases.push(r)));
    await c.to(OTHER_WAIT_MS);
    expect(order).toEqual(['held']);
    releases[0]!();
    await flush();
    expect(order).toEqual(['held', 'world']);
  });
  it('with no character decode pending nothing changes: at once, one at a time', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => true, c);
    const got: string[] = [];
    const a = gate.other(false, false).then((r) => (got.push('a'), r));
    void gate.other(false, false).then(() => got.push('b'));
    await flush();
    expect(got).toEqual(['a']);
    (await a)();
    await flush();
    expect(got).toEqual(['a', 'b']);
  });
  it('off the match (the loading screen) there is no bound: maps wait for every character', async () => {
    const c = handClock();
    const gate = new Ktx2Gate(() => false, c);
    const end = gate.character();
    const got: string[] = [];
    void gate.other(false, true).then(() => got.push('held'));
    await c.to(OTHER_WAIT_MS * 10);
    expect(got).toEqual([]);
    end();
    await flush();
    expect(got).toEqual(['held']);
  });
});

import { describe, expect, it } from 'vitest';
import { UploadSpread } from '../src/game/charWarmup.ts';
import { LateImages } from '../src/game/lateUploads.ts';
import { Ktx2Gate, isHeldGunMap, ktx2Trim, uploadOther, type OtherUpload } from '../src/content/ktx2Uploads.ts';

/** Lets pending promise callbacks run. */
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

/** A KTX2 file's header and level index (no payload): `levels` levels from `side` px down, supercompression `scheme`. */
function ktx2(side: number, levels: number, scheme = 0): Uint8Array {
  const out = new Uint8Array(80 + levels * 24 + 16);
  out.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]);
  const dv = new DataView(out.buffer);
  dv.setUint32(20, side, true);
  dv.setUint32(24, side, true);
  dv.setUint32(36, 1, true);
  dv.setUint32(40, levels, true);
  dv.setUint32(44, scheme, true);
  for (let i = 0; i < levels; i++) dv.setBigUint64(80 + i * 24, BigInt(1000 + i), true);
  return out;
}
const sideOf = (f: Uint8Array) => new DataView(f.buffer, f.byteOffset).getUint32(20, true);
const levelsOf = (f: Uint8Array) => new DataView(f.buffer, f.byteOffset).getUint32(40, true);

/** A page in play: the characters' spreader on, late pictures behind it, a clock that moves 5 ms each read. */
function inPlay() {
  const spread = new UploadSpread();
  spread.setActive(true);
  let t = 0;
  const late = new LateImages(spread, () => 0, () => (t += 5));
  const gate = new Ktx2Gate(() => spread.active);
  return { spread, late, gate };
}

function upload(over: Partial<OtherUpload> & { made: string[]; name: string }): OtherUpload {
  return { decode: async () => over.name, create: () => over.made.push(over.name), freed: () => false, restore: false, late: null, held: false, ...over };
}

describe("a gun's or prop's KTX2 map going to the card (ktx2Uploads.ts)", () => {
  it('in play waits for the late pictures\' turn, behind a character map that waits', async () => {
    const { spread, late, gate } = inPlay();
    await spread.turn(); // this frame's character upload
    void spread.turn(); // the next one waits
    const made: string[] = [];
    const done = uploadOther(gate, ktx2(512, 10), upload({ made, name: 'gun', late }));
    await flush();
    expect(made).toEqual([]);
    late.frame();
    await flush();
    expect(made).toEqual([]); // a character map still waits: none of ours
    spread.frame();
    late.frame();
    await done;
    expect(made).toEqual(['gun']);
  });

  it('your own held gun goes ahead of world pictures already waiting', async () => {
    const { late, gate } = inPlay();
    const made: string[] = [];
    late.put(() => made.push('world'));
    const held = uploadOther(gate, ktx2(1024, 11), upload({ made, name: 'held', late, held: true }));
    await flush();
    late.frame();
    await held;
    expect(made[0]).toBe('held');
    expect(isHeldGunMap('data:/models/guns/scrapfire.high.glb?v=1#image0')).toBe(true);
    expect(isHeldGunMap('data:/models/guns/medkit.medium.glb#image2')).toBe(true);
    expect(isHeldGunMap('data:/models/guns/scrapfire.glb#image0')).toBe(false);
    expect(isHeldGunMap('data:/props/weapons_cache.glb#image0')).toBe(false);
  });

  it('a lost context\'s rebuild goes to the card at once, past the late queue', async () => {
    const { spread, late, gate } = inPlay();
    void spread.turn();
    void spread.turn();
    const char = await gate.character();
    const made: string[] = [];
    await uploadOther(gate, ktx2(512, 10), upload({ made, name: 'restored', late, restore: true }));
    expect(made).toEqual(['restored']);
    char();
  });

  it('a texture freed while it waited is not uploaded', async () => {
    const { late, gate } = inPlay();
    const made: string[] = [];
    const done = uploadOther(gate, ktx2(512, 10), upload({ made, name: 'gone', late, freed: () => true }));
    await flush();
    late.frame();
    await done;
    expect(made).toEqual([]);
  });
});

describe('the transcoder workers: characters first, at most the pool\'s workers at once (Ktx2Gate)', () => {
  it('a gun map waits while a character decode waits for its turn, before the gate too', async () => {
    const gate = new Ktx2Gate(() => false, undefined, 1);
    const first = await gate.character();
    const got: string[] = [];
    const second = gate.character().then((r) => (got.push('character'), r));
    const turn = gate.other(false).then((r) => (got.push('gun'), r));
    await flush();
    expect(got).toEqual([]);
    first();
    (await second)();
    (await turn)();
    expect(got).toEqual(['character', 'gun']);
  });

  it('never more handed over than the pool has workers, on the loading screen and in play', async () => {
    let playing = false;
    const gate = new Ktx2Gate(() => playing, undefined, 2);
    for (const p of [false, true]) {
      playing = p;
      const a = await gate.other(false);
      const b = await gate.character();
      let third = false;
      const c = gate.other(false).then((r) => ((third = true), r));
      await flush();
      expect(third).toBe(false);
      expect(gate.waiting).toBe(1);
      a();
      (await c)();
      b();
    }
  });

  it('a rebuild goes right after the characters, and a failed decode gives its turn back', async () => {
    const gate = new Ktx2Gate(() => true, undefined, 1);
    const char = await gate.character();
    let rebuilt = false;
    const rebuild = gate.other(true).then((r) => ((rebuilt = true), r));
    await flush();
    expect(rebuilt).toBe(false);
    char();
    (await rebuild)();
    const made: string[] = [];
    await expect(uploadOther(gate, ktx2(256, 9), upload({ made, name: 'bad', decode: async () => { throw new Error('bad file'); } }))).rejects.toThrow('bad file');
    const next = await Promise.race([gate.other(false), flush().then(() => null)]);
    expect(next).not.toBeNull();
    next!();
  });
});

describe('KTX2 levels over the device cap are dropped before the transcoder (ktx2Trim)', () => {
  it("a prop's 2048 map under an iPad's 1024 cap", () => {
    const t = ktx2Trim(ktx2(2048, 12), 'data:/props/weapons_cache.glb#image0', { inMatch: true, cap: 1024 });
    expect(sideOf(t.data)).toBe(1024);
    expect(levelsOf(t.data)).toBe(11);
    expect(t).toMatchObject({ character: 0, device: 1 });
  });

  it('nothing on a desktop (no cap), and nothing that is not KTX2', () => {
    const f = ktx2(2048, 12);
    expect(ktx2Trim(f, 'data:/props/a.glb#image0', { inMatch: true, cap: null }).data).toBe(f);
    const jpeg = new Uint8Array(200);
    expect(ktx2Trim(jpeg, 'data:/props/a.glb#image0', { inMatch: true, cap: 512 }).data).toBe(jpeg);
  });

  it("a character's map: 1024 in a match as before, and further under a lower device cap", () => {
    const url = 'data:/characters/meshy_gorgle.glb?v=1#image0';
    expect(ktx2Trim(ktx2(2048, 12), url, { inMatch: true, cap: null })).toMatchObject({ character: 1, device: 0 });
    const t = ktx2Trim(ktx2(2048, 12), url, { inMatch: true, cap: 512 });
    expect(sideOf(t.data)).toBe(512);
    expect(t).toMatchObject({ character: 1, device: 2 });
    expect(ktx2Trim(ktx2(2048, 12), url, { inMatch: false, cap: null }).character).toBe(0);
  });
});

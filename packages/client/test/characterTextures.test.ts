/**
 * Characters' maps by distance (content/characterTextures.ts; Performance round 5): which maps come in at 1024, which
 * bodies are sharpened, when a swap would show, and reading a map back out of its character file.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_TEXTURE_FAR, SAME_MIPS, SHARP_IN, SHARP_OUT, dropKtx2Levels, ktx2LevelsOver, sameMips, glbImage, glbImageOf, imageSource, levelsToDrop, swapShows, wantsSharp } from '../src/content/characterTextures.ts';

const mips = (top: number) => {
  const out: { width: number; height: number }[] = [];
  for (let s = top; s >= 1; s >>= 1) out.push({ width: s, height: s });
  return out;
};

describe('maps brought down for distance', () => {
  it('a 2048 map drops its sharpest level; 1024 and smaller are left alone', () => {
    expect(levelsToDrop(mips(2048))).toBe(1);
    expect(levelsToDrop(mips(4096))).toBe(2);
    expect(levelsToDrop(mips(1024))).toBe(0);
    expect(levelsToDrop(mips(512))).toBe(0);
    expect(mips(2048)[levelsToDrop(mips(2048))]!.width).toBe(CHARACTER_TEXTURE_FAR);
  });
  it('only a character file\'s embedded images (the glTF loader\'s data: names)', () => {
    expect(imageSource('data:/characters/meshy_abe.glb?v=1a2b#image0')).toEqual({ file: '/characters/meshy_abe.glb?v=1a2b', image: 0 });
    expect(imageSource('data:/characters/meshy_abe.glb#image1')).toEqual({ file: '/characters/meshy_abe.glb', image: 1 });
    expect(imageSource('data:/models/guns/ak.glb#image0')).toBeNull();
    expect(imageSource('/characters/textures/skin_m.jpg')).toBeNull();
    expect(imageSource('data:/characters/meshy_abe.glb#image0#sharp')).toBeNull();
  });
});

describe('which bodies are sharp', () => {
  it('your own always; others within SHARP_IN, kept until SHARP_OUT', () => {
    expect(wantsSharp(100, true, false)).toBe(true);
    expect(wantsSharp(SHARP_IN - 1, false, false)).toBe(true);
    expect(wantsSharp(SHARP_IN + 1, false, false)).toBe(false);
    expect(wantsSharp(SHARP_IN + 1, false, true)).toBe(true);
    expect(wantsSharp(SHARP_OUT + 1, false, true)).toBe(false);
  });
  it('a taller picture reads the sharp level further off: swaps wait further out, and bodies sharpen sooner', () => {
    expect(sameMips(1440)).toBe(SAME_MIPS);
    expect(sameMips(720)).toBe(SAME_MIPS);
    expect(sameMips(2880)).toBe(SAME_MIPS * 2);
    expect(wantsSharp(SHARP_IN + 2, false, false, sameMips(2880))).toBe(true);
    expect(swapShows(SAME_MIPS + 1, true, false, sameMips(2880))).toBe(true);
  });
  it('a swap waits only while the body is drawn near (inside SAME_MIPS) and was drawn before', () => {
    expect(SAME_MIPS).toBeLessThan(SHARP_IN);
    expect(swapShows(SAME_MIPS - 1, true, false)).toBe(true);
    expect(swapShows(SAME_MIPS + 1, true, false)).toBe(false);
    expect(swapShows(SAME_MIPS - 1, false, false)).toBe(false);
    expect(swapShows(SAME_MIPS - 1, true, true)).toBe(false);
  });
});

describe('the sharp map read back from its file', () => {
  it("a Meshy character's base colour is its first image, a 2048 KTX2", () => {
    const f = readFileSync(new URL('../public/characters/meshy_abe.glb', import.meta.url));
    const buf = f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength);
    const img = glbImage(buf, 0)!;
    expect(img).not.toBeNull();
    // KTX2's identifier, then its width at byte 20.
    expect([...img.subarray(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('KTX');
    expect(new DataView(img.buffer, img.byteOffset).getUint32(20, true)).toBe(2048);
    expect(glbImage(buf, 9)).toBeNull();
  });

  it('reads only that picture out of the file (the whole of it is never copied into the page), and the second time not even its list', async () => {
    const f = readFileSync(new URL('../public/characters/meshy_abe.glb', import.meta.url));
    const buf = f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength);
    let read = 0;
    const part = (b: ArrayBuffer): Blob =>
      ({ size: b.byteLength, slice: (x = 0, y = b.byteLength) => part(b.slice(x, y)), arrayBuffer: async () => ((read += b.byteLength), b) }) as unknown as Blob;
    const places = new Map<string, readonly [number, number] | null>();
    const img = (await glbImageOf(part(buf), 0, 'abe', places))!;
    const whole = glbImage(buf, 0)!;
    expect(Buffer.compare(Buffer.from(img), Buffer.from(whole))).toBe(0);
    const jsonLen = new DataView(buf).getUint32(12, true);
    expect(read).toBe(20 + jsonLen + whole.byteLength);
    expect(read).toBeLessThan(buf.byteLength);
    read = 0;
    expect((await glbImageOf(part(buf), 0, 'abe', places))!.byteLength).toBe(whole.byteLength);
    expect(read).toBe(whole.byteLength);
    // Not there, not a GLB, cut short: none, as before.
    expect(await glbImageOf(part(buf), 9, 'abe', places)).toBeNull();
    expect(await glbImageOf(part(new ArrayBuffer(8)), 0, 'short', places)).toBeNull();
    expect(await glbImageOf(part(new ArrayBuffer(64)), 0, 'zeros', places)).toBeNull();
    expect(await glbImageOf(part(buf.slice(0, 40000)), 0, 'cut', new Map())).toBeNull();
  });

  it("a real character's colour map loses its 2048 level whole: the 1024 level and the Basis-LZ tables carried over", () => {
    const f = readFileSync(new URL('../public/characters/meshy_abe.glb', import.meta.url));
    const img = glbImage(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength), 0)!;
    const d = (x: Uint8Array) => new DataView(x.buffer, x.byteOffset, x.byteLength);
    expect(ktx2LevelsOver(img)).toBe(1);
    const g = dropKtx2Levels(img, 1)!;
    const levels = d(img).getUint32(40, true);
    expect(d(g).getUint32(20, true)).toBe(1024);
    expect(d(g).getUint32(40, true)).toBe(levels - 1);
    expect(d(g).getBigUint64(80, true)).toBe(d(img).getBigUint64(104, true));
    if (d(img).getUint32(44, true) === 1) {
      const at = Number(d(img).getBigUint64(64, true));
      const len = Number(d(img).getBigUint64(72, true));
      // The codebooks and tables after the descriptions, byte for byte.
      expect([...g.subarray(at + 20 + (levels - 1) * 20, at + len - 20)]).toEqual([...img.subarray(at + 20 + levels * 20, at + len)]);
    }
  });
});

describe('a KTX2 file without its sharpest levels (before the transcoder)', () => {
  /** A small KTX2 file: `levels` levels of `w` × `h`, Basis-LZ (scheme 1) or not, its level data and global data. */
  function ktx2(w: number, h: number, levels: number, scheme: number): Uint8Array {
    const index = 80 + levels * 24;
    const sgdLen = scheme === 1 ? 20 + levels * 20 + 8 : 0;
    const dataAt = index + sgdLen;
    const sizes = Array.from({ length: levels }, (_, i) => 100 - i);
    const out = new Uint8Array(dataAt + sizes.reduce((a, b) => a + b, 0));
    out.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]);
    const dv = new DataView(out.buffer);
    dv.setUint32(20, w, true);
    dv.setUint32(24, h, true);
    dv.setUint32(36, 1, true);
    dv.setUint32(40, levels, true);
    dv.setUint32(44, scheme, true);
    dv.setBigUint64(64, BigInt(scheme === 1 ? index : 0), true);
    dv.setBigUint64(72, BigInt(sgdLen), true);
    let at = dataAt;
    sizes.forEach((n, i) => {
      dv.setBigUint64(80 + i * 24, BigInt(at), true);
      dv.setBigUint64(88 + i * 24, BigInt(n), true);
      if (scheme === 1) dv.setUint32(index + 20 + i * 20 + 8, n, true);
      out.fill(i + 1, at, at + n);
      at += n;
    });
    if (scheme === 1) out.fill(0xcd, index + 20 + levels * 20, index + sgdLen);
    return out;
  }
  const u32 = (f: Uint8Array, at: number) => new DataView(f.buffer, f.byteOffset).getUint32(at, true);
  const u64 = (f: Uint8Array, at: number) => Number(new DataView(f.buffer, f.byteOffset).getBigUint64(at, true));

  it('drops the 2048 level of a 2048 map, leaving its 1024 level first', () => {
    const f = ktx2(2048, 2048, 12, 1);
    expect(ktx2LevelsOver(f)).toBe(1);
    const g = dropKtx2Levels(f, 1)!;
    expect(u32(g, 20)).toBe(1024);
    expect(u32(g, 24)).toBe(1024);
    expect(u32(g, 40)).toBe(11);
    // Level 0 is now the old level 1: same offset, same bytes.
    expect(u64(g, 80)).toBe(u64(f, 80 + 24));
    expect(g[u64(g, 80)]).toBe(2);
    for (let i = 0; i < 11; i++) expect([u64(g, 80 + i * 24), u64(g, 88 + i * 24)]).toEqual([u64(f, 80 + (i + 1) * 24), u64(f, 88 + (i + 1) * 24)]);
    // Basis-LZ's image descriptions shift by one, its codebooks after them.
    const sgd = u64(g, 64);
    expect(u64(g, 72)).toBe(u64(f, 72) - 20);
    expect(u32(g, sgd + 20 + 8)).toBe(99);
    expect(g[sgd + 20 + 11 * 20]).toBe(0xcd);
    // The file it came from is untouched.
    expect(u32(f, 20)).toBe(2048);
  });

  it('leaves a 1024 map and anything not KTX2 alone', () => {
    expect(ktx2LevelsOver(ktx2(1024, 1024, 11, 2))).toBe(0);
    expect(ktx2LevelsOver(new Uint8Array(100))).toBe(0);
    expect(dropKtx2Levels(new Uint8Array(100), 1)).toBeNull();
    expect(dropKtx2Levels(ktx2(2048, 2048, 1, 2), 1)).toBeNull();
  });

  it('works on a zstd (UASTC) file too: only the header and level index change', () => {
    const f = ktx2(4096, 2048, 13, 2);
    expect(ktx2LevelsOver(f)).toBe(2);
    const g = dropKtx2Levels(f, 2)!;
    expect([u32(g, 20), u32(g, 24), u32(g, 40)]).toEqual([1024, 512, 11]);
    expect(g[u64(g, 80)]).toBe(3);
  });
});

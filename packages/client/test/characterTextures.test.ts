/**
 * Characters' maps by distance (content/characterTextures.ts; Performance round 5): which maps come in at 1024, which
 * bodies are sharpened, when a swap would show, and reading a map back out of its character file.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_TEXTURE_FAR, SAME_MIPS, SHARP_IN, SHARP_OUT, sameMips, glbImage, imageSource, levelsToDrop, swapShows, wantsSharp } from '../src/content/characterTextures.ts';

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
});

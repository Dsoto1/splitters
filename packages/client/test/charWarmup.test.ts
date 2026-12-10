import { describe, expect, it } from 'vitest';
import { UPLOADS_PER_FRAME, UploadSpread, WARMUP_BODIES, warmupList } from '../src/game/charWarmup.ts';

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('the warm-up list', () => {
  const kind = (s: string) => s.split(':')[0]!;

  it('takes every look when they fit', () => {
    expect(warmupList(['a:1', 'b:2', 'a:3'], kind, 32)).toEqual(['a:1', 'b:2', 'a:3']);
  });

  it('covers every kind of surface before repeating one, when there are more looks than bodies', () => {
    const looks = ['a:1', 'a:2', 'a:3', 'b:4', 'a:5', 'c:6'];
    const list = warmupList(looks, kind, 3);
    expect(list).toEqual(['a:1', 'b:4', 'c:6']);
    expect(new Set(list.map(kind)).size).toBe(3);
  });

  it('puts your own look first, and counts its kind as covered', () => {
    expect(warmupList(['a:1', 'b:2', 'a:3', 'c:4'], kind, 3, (s) => s === 'a:3')).toEqual(['a:3', 'b:2', 'c:4']);
  });

  it('fills the rest in order up to the most bodies', () => {
    const looks = Array.from({ length: 50 }, (_, i) => `${i % 4 === 0 ? 'x' : 'y'}:${i}`);
    const list = warmupList(looks, kind);
    expect(list).toHaveLength(WARMUP_BODIES);
    expect(list.slice(0, 2)).toEqual(['x:0', 'y:1']);
    expect(new Set(list).size).toBe(WARMUP_BODIES);
  });

  it('treats an unknown kind as its own', () => {
    expect(warmupList(['a:1', '?:2', '?:3', 'a:4'], (s) => (s.startsWith('?') ? null : kind(s)), 3)).toEqual(['a:1', '?:2', '?:3']);
  });
});

describe('uploads spread over frames', () => {
  it('lets everything go at once while off (the load)', async () => {
    const s = new UploadSpread();
    const went: number[] = [];
    for (let i = 0; i < 5; i++) void s.turn().then(() => went.push(i));
    await flush();
    expect(went).toEqual([0, 1, 2, 3, 4]);
  });

  it('in play, lets one upload a frame through, in order', async () => {
    const s = new UploadSpread();
    s.setActive(true);
    s.frame();
    const went: number[] = [];
    for (let i = 0; i < 4; i++) void s.turn().then(() => went.push(i));
    await flush();
    expect(went).toEqual([0]);
    for (let f = 1; f <= 3; f++) {
      s.frame();
      await flush();
      expect(went).toHaveLength(1 + f * UPLOADS_PER_FRAME);
    }
    expect(went).toEqual([0, 1, 2, 3]);
    expect(s.pending).toBe(0);
    expect(s.stats.spread).toBe(3);
    expect(s.stats.mostWaiting).toBe(3);
  });

  it('never lets two through in one frame, however many come in', async () => {
    const s = new UploadSpread();
    s.setActive(true);
    let inFrame = 0;
    let most = 0;
    for (let i = 0; i < 20; i++)
      void s.turn().then(() => {
        inFrame++;
        most = Math.max(most, inFrame);
      });
    // (The first went at once, in the frame it asked in.)
    await flush();
    for (let f = 0; f < 25; f++) {
      inFrame = 0;
      s.frame();
      await flush();
    }
    expect(most).toBe(UPLOADS_PER_FRAME);
    expect(s.pending).toBe(0);
  });

  it('lets every waiting upload go when turned off (the match ends)', async () => {
    const s = new UploadSpread();
    s.setActive(true);
    let n = 0;
    for (let i = 0; i < 6; i++) void s.turn().then(() => n++);
    await flush();
    expect(n).toBe(1);
    s.setActive(false);
    await flush();
    expect(n).toBe(6);
    expect(s.active).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { UPLOADS_PER_FRAME, UploadSpread, WARMUP_BODIES, warmupList, warmupPlaces } from '../src/game/charWarmup.ts';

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

describe('the warm-up\'s places', () => {
  const kind = (s: string) => s.split(':')[0]!;
  /** Each kind's rows: near (its full meshes) and far (past the low-detail distance: its low-detail meshes). */
  const rows = (places: { spec: string; far: boolean }[]) => {
    const by = new Map<string, Set<string>>();
    for (const p of places) by.set(kind(p.spec), (by.get(kind(p.spec)) ?? new Set()).add(p.far ? 'far' : 'near'));
    return Object.fromEntries([...by].map(([k, r]) => [k, [...r].sort().join(',')]));
  };

  it('draws every kind of surface near and far, a kind with one body twice (its low-detail programs: e2e warmvariants, a far NPC)', () => {
    // A training range: three whole-body looks, one NPC mannequin. Every other body far left the mannequin near only.
    const places = warmupPlaces(['whole:a', 'npc:m', 'whole:b', 'whole:c'], kind);
    expect(rows(places)).toEqual({ whole: 'far,near', npc: 'far,near' });
    // Every body is still warmed, in its order.
    expect(places.map((p) => p.spec).filter((s, i, a) => a.indexOf(s) === i)).toEqual(['whole:a', 'npc:m', 'whole:b', 'whole:c']);
  });

  it('adds nothing when every kind already has a body in each row', () => {
    const list = ['whole:a', 'whole:b', 'npc:m', 'npc:n'];
    const places = warmupPlaces(list, kind);
    expect(places.map((p) => p.spec)).toEqual(list);
    expect(rows(places)).toEqual({ whole: 'far,near', npc: 'far,near' });
  });

  it('a lone body of its kind, your own look first among them', () => {
    const places = warmupPlaces(['whole:mine'], kind);
    expect(places).toEqual([
      { spec: 'whole:mine', far: false },
      { spec: 'whole:mine', far: true },
    ]);
  });
});

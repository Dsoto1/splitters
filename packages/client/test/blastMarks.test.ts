import { describe, expect, it } from 'vitest';
import { BLAST, BlastMarks, patchCount, patchSpots, scorchSize, wallProbes, patchesNow, type BlastHost } from '../src/game/blastMarks.ts';

type V3 = { x: number; y: number; z: number };

/** Flat ground at y 0 and, if `wallAt`, a wall across x = wallAt facing -x. */
function host(wallAt: number | null, oil = false) {
  const calls = { scorch: [] as { at: V3; normal: V3; size: number; when?: string; kind?: string }[], burn: [] as string[], drift: [] as { key: string; kind: string }[], debris: 0, puffs: 0, grass: [] as number[] };
  /** Whether the picture's time for marks isn't spent. */
  const room = { now: true };
  const h: BlastHost = {
    raycast(from, dir, max) {
      if (dir.y < -0.5) return from.y >= 0 && from.y <= max ? { dist: from.y, normal: { x: 0, y: 1, z: 0 } } : null;
      if (wallAt !== null && dir.x > 0.01) {
        const d = (wallAt - from.x) / dir.x;
        if (d >= 0 && d <= max) return { dist: d, normal: { x: -1, y: 0, z: 0 } };
      }
      return null;
    },
    surface: () => ({ chip: '#6b5a44', dust: '#9a8a70', glass: false }),
    scorch: (at, normal, size, _from, when, _within, on) => (calls.scorch.push({ at, normal, size, when, ...(on ? { kind: on.kind } : {}) }), calls.scorch.length),
    burn: (key) => void calls.burn.push(key),
    drift: (key, o) => void calls.drift.push({ key, kind: o.kind }),
    debris: (_at, _c, _s, count) => void (calls.debris += count),
    puff: () => void calls.puffs++,
    grass: (_x, _z, reach) => void calls.grass.push(reach),
    oilNear: () => oil,
    room: () => room.now,
  };
  return { h, calls, room };
}

describe('blast marks', () => {
  it('scorch sized to the blast, within its bounds', () => {
    expect(scorchSize(0.1)).toBe(BLAST.scorch.min);
    expect(scorchSize(100)).toBe(BLAST.scorch.max);
    expect(scorchSize(3)).toBeCloseTo(6 * BLAST.scorch.perRadius);
    expect(scorchSize(4)).toBeGreaterThan(scorchSize(2));
  });

  it('says what went off and what it lies on for its own marks, not for a burning patch\'s', () => {
    const { h, calls } = host(2);
    const m = new BlastMarks(h);
    m.blast({ x: 0, y: 0.5, z: 0 }, 3, { incendiary: false, kind: 'rocket' });
    expect(calls.scorch.length).toBeGreaterThan(1);
    expect(calls.scorch.every((c) => c.kind === 'rocket')).toBe(true);
    calls.scorch.length = 0;
    m.blast({ x: 0, y: 0.5, z: 0 }, 3, { incendiary: true });
    expect(calls.scorch[0]!.kind).toBe('burn');
    calls.scorch.length = 0;
    for (let i = 0; i < 12; i++) m.update();
    expect(calls.scorch.length).toBeGreaterThan(0);
    expect(calls.scorch.every((c) => c.kind === undefined)).toBe(true);
  });

  it('probes walls all round, level', () => {
    const d = wallProbes(6, 42);
    expect(d).toHaveLength(6);
    for (const v of d) {
      expect(Math.hypot(v.x, v.z)).toBeCloseTo(1);
      expect(v.y).toBe(0);
    }
    const sx = d.reduce((a, v) => a + v.x, 0);
    expect(Math.abs(sx)).toBeLessThan(1e-9);
  });

  it('small patches: within reach, apart, the same on every machine', () => {
    const a = patchSpots({ x: 5, z: -3 }, 3, 3, 7);
    expect(a).toEqual(patchSpots({ x: 5, z: -3 }, 3, 3, 7));
    expect(a).toHaveLength(3);
    for (const p of a) {
      expect(Math.hypot(p.x - 5, p.z + 3)).toBeLessThanOrEqual(3 * BLAST.patches.spread + 1e-9);
      expect(p.radius).toBeGreaterThanOrEqual(BLAST.patches.radius[0]);
      expect(p.seconds).toBeLessThanOrEqual(BLAST.patches.seconds[1]);
    }
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) expect(Math.hypot(a[i]!.x - a[j]!.x, a[i]!.z - a[j]!.z)).toBeGreaterThanOrEqual(a[i]!.radius + a[j]!.radius);
    expect(patchCount(true, false)).toBe(BLAST.patches.incendiary);
    expect(patchCount(false, true)).toBe(BLAST.patches.nearOil);
    expect(patchCount(false, false)).toBe(0);
  });

  it('a grenade on open ground: a scorch under it, smoke, a dust ring, debris, bent grass; no fire', () => {
    const { h, calls } = host(null);
    const m = new BlastMarks(h);
    m.blast({ x: 0, y: 0.3, z: 0 }, 3, { incendiary: false });
    expect(calls.scorch).toHaveLength(1);
    expect(calls.scorch[0]!.normal.y).toBe(1);
    expect(calls.scorch[0]!.size).toBeCloseTo(scorchSize(3));
    expect(calls.burn).toHaveLength(0);
    expect(calls.drift.map((d) => d.kind).sort()).toEqual(['plume', 'ring']);
    expect(calls.debris).toBeGreaterThan(0);
    expect(calls.puffs).toBe(BLAST.debris.dust);
    expect(calls.grass[0]).toBeCloseTo(3 * BLAST.grass.reach);
    expect(m.last).toMatchObject({ walls: 0, patches: 0 });
  });

  it('by a wall: a smaller scorch on the wall too', () => {
    const { h, calls } = host(1.5);
    const m = new BlastMarks(h);
    m.blast({ x: 0, y: 0.3, z: 0 }, 3, { incendiary: false });
    const wall = calls.scorch.filter((s) => s.normal.x === -1);
    expect(wall.length).toBeGreaterThan(0);
    for (const s of wall) {
      expect(s.at.x).toBeCloseTo(1.5);
      expect(s.size).toBeLessThan(scorchSize(3));
    }
    expect(m.last!.walls).toBe(wall.length);
  });

  it('an incendiary, or a blast by oil, leaves small burning patches', () => {
    for (const [inc, oil, n] of [[true, false, BLAST.patches.incendiary], [false, true, BLAST.patches.nearOil]] as const) {
      const { h, calls } = host(null, oil);
      const m = new BlastMarks(h);
      m.blast({ x: 2, y: 0.3, z: 2 }, 3, { incendiary: inc });
      m.update();
      expect(calls.burn).toHaveLength(n);
    }
  });

  it('an air burst: smoke only, no scorch, ring or grass', () => {
    const { h, calls } = host(null);
    new BlastMarks(h).blast({ x: 0, y: 1.5, z: 0 }, 3, { incendiary: false, airborne: true });
    expect(calls.scorch).toHaveLength(0);
    expect(calls.drift.map((d) => d.kind)).toEqual(['plume']);
    expect(calls.grass).toHaveLength(0);
  });

  it('the ground\'s scorch may come a picture later, a wall\'s may be left out, burning ground is never left out', () => {
    const { h, calls } = host(1.5);
    const m = new BlastMarks(h);
    m.blast({ x: 0, y: 0.3, z: 0 }, 3, { incendiary: true });
    m.update();
    const by = (w: string | undefined) => calls.scorch.filter((c) => c.when === w);
    expect(by('later')).toHaveLength(1);
    expect(by('later')[0]!.normal.y).toBe(1);
    expect(by('optional').length).toBeGreaterThan(0);
    expect(by('optional').every((c) => c.normal.y === 0)).toBe(true);
    // Each patch that burns lies on a splat laid with it.
    expect(by(undefined)).toHaveLength(calls.burn.length);
    expect(calls.burn).toHaveLength(BLAST.patches.incendiary);
  });

  it('many incendiaries at once lay their patches over a few pictures, all within a dozen, in order', () => {
    const { h, calls, room } = host(null);
    const m = new BlastMarks(h);
    room.now = false;
    const blasts = 7;
    for (let i = 0; i < blasts; i++) m.blast({ x: i * 10, y: 0.3, z: 0 }, 3, { incendiary: true });
    const all = blasts * BLAST.patches.incendiary;
    expect(calls.burn).toHaveLength(0);
    let most = 0;
    let pictures = 0;
    while (calls.burn.length < all) {
      const before = calls.burn.length;
      m.update();
      most = Math.max(most, calls.burn.length - before);
      expect(++pictures).toBeLessThanOrEqual(12);
    }
    expect(most).toBe(patchesNow(all));
    expect(most).toBeLessThan(all / 5);
    const inOrder = calls.burn.map((k) => Number(/^blast(\d+)p/.exec(k)![1]));
    expect(inOrder).toEqual([...inOrder].sort((a, b) => a - b));
    // With time to spare, at once; and nothing after the map has gone.
    room.now = true;
    m.blast({ x: 0, y: 0.3, z: 0 }, 3, { incendiary: true });
    m.update();
    expect(calls.burn).toHaveLength(all + BLAST.patches.incendiary);
    m.blast({ x: 0, y: 0.3, z: 0 }, 3, { incendiary: true });
    m.clear();
    m.update();
    expect(calls.burn).toHaveLength(all + BLAST.patches.incendiary);
  });
});

describe('a patch laid some pictures after its blast', () => {
  it('lies on the floor that is there then: gone with the blast, nothing is laid', () => {
    const { h, calls, room } = host(null);
    const ray = h.raycast;
    let floor = true;
    h.raycast = (from, dir, max) => (floor ? ray(from, dir, max) : null);
    room.now = false;
    const m = new BlastMarks(h);
    m.blast({ x: 0, y: 0.3, z: 0 }, 3, { incendiary: true });
    m.update();
    expect(calls.burn).toHaveLength(1);
    const marks = calls.scorch.length;
    floor = false;
    for (let i = 0; i < 12; i++) m.update();
    expect(calls.burn).toHaveLength(1);
    expect(calls.scorch).toHaveLength(marks);
  });
});

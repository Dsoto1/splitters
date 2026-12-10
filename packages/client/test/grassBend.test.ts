import { describe, expect, it } from 'vitest';
import { BEND, BEND_TIERS, BendField, TREAD, treadRadius } from '../src/environment/grassBend.ts';
import { FADE, fadeKeep, fadeVisible } from '../src/environment/envMaterials.ts';
import { fadeData } from '../src/foliage.ts';

const len = (v: [number, number]) => Math.hypot(v[0], v[1]);

function field(): BendField {
  const f = new BendField(64, 0.4);
  f.follow(0, 0);
  return f;
}

describe('grass bending: the trample field (grassBend.ts)', () => {
  it('a spot flattens the grass under it, leaning away from it, and nothing outside it', () => {
    const f = field();
    // (On a texel's middle: texels are 0.4 m, their middles at 0.2 + 0.4 k.)
    f.tread(0.2, 0.2, TREAD.stand);
    expect(f.active).toBe(true);
    // East of the spot: leaning east; north (-z): leaning that way.
    const e = f.at(0.6, 0.2).tread;
    expect(e[0]).toBeGreaterThan(0.5);
    expect(Math.abs(e[1])).toBeLessThan(0.01);
    const n = f.at(0.2, -0.2).tread;
    expect(n[1]).toBeLessThan(-0.5);
    // Fully pressed at the middle, softer toward the edge, none past it.
    expect(len(f.at(0.2, 0.2).tread)).toBeGreaterThan(0.99);
    expect(len(f.at(0.6, 0.6).tread)).toBeLessThan(len(e));
    expect(len(f.at(1.4, 0.2).tread)).toBe(0);
    // A spot never touches the blast's channel.
    expect(len(f.at(0.6, 0.2).blast)).toBe(0);
  });

  it('springs back over a few seconds once nothing presses it', () => {
    const f = field();
    f.tread(0, 0, TREAD.stand);
    const start = len(f.at(0.3, 0).tread);
    const after = (s: number) => {
      for (let t = 0; t < s * 60; t++) f.step(1 / 60);
      return len(f.at(0.3, 0).tread);
    };
    const one = after(1);
    expect(one).toBeLessThan(start * 0.5);
    expect(one).toBeGreaterThan(start * 0.2);
    // Upright again within about five seconds: the field goes flat and stops needing uploads.
    after(4);
    expect(len(f.at(0.3, 0).tread)).toBe(0);
    expect(f.active).toBe(false);
  });

  it('standing still holds the grass down (a spot only deepens a bend)', () => {
    const f = field();
    for (let t = 0; t < 180; t++) {
      f.tread(0, 0, TREAD.stand);
      f.step(1 / 60);
    }
    expect(len(f.at(0.3, 0).tread)).toBeGreaterThan(0.5);
    // A weaker spot over a strong bend leaves it as it is.
    const before = f.at(0.3, 0).tread;
    f.tread(0.3, 0, 0.6, 0.1);
    expect(f.at(0.3, 0).tread).toEqual(before);
  });

  it('a walk leaves a trail that springs back behind', () => {
    const f = field();
    for (let t = 0; t <= 120; t++) {
      f.tread(-4 + t * (8 / 120), 0, TREAD.stand);
      f.step(1 / 60);
    }
    // Where you are now is pressed hardest; where you started two seconds ago has mostly come back up.
    expect(len(f.at(3.8, 0.3).tread)).toBeGreaterThan(len(f.at(-3.8, 0.3).tread) * 3);
    expect(len(f.at(-3.8, 0.3).tread)).toBeGreaterThan(0);
  });

  it("a blast's ring rolls out at its front's speed and pushes away from it, then eases back", () => {
    const f = field();
    f.blast(0, 0, 6, 0.45);
    f.step(0.25);
    // 0.25 s: the front is 1.75 m out: 1 m out is pushed (away: +x), 4 m out not yet.
    const near = f.at(1, 0.1).blast;
    expect(near[0]).toBeGreaterThan(0.2);
    expect(len(f.at(4, 0.1).blast)).toBe(0);
    for (let t = 0; t < 30; t++) f.step(1 / 60);
    expect(len(f.at(4, 0.1).blast)).toBeGreaterThan(0);
    // Weaker toward its reach; none past it; the trample channel untouched.
    expect(len(f.at(5.5, 0.1).blast)).toBeLessThan(len(f.at(4, 0.1).blast));
    expect(len(f.at(8, 0.1).blast)).toBe(0);
    expect(len(f.at(1, 0.1).tread)).toBe(0);
    // Eases back at the blast pass's rate.
    for (let t = 0; t < 180; t++) f.step(1 / 60);
    expect(len(f.at(1, 0.1).blast)).toBeLessThan(0.01);
    for (let t = 0; t < 180; t++) f.step(1 / 60);
    expect(f.active).toBe(false);
  });

  it('follows the camera by whole texels, the bends staying put in the world', () => {
    const f = field();
    f.tread(2, 3, TREAD.stand);
    const before = f.at(2.3, 3).tread;
    f.follow(5.2, -1.7);
    expect(f.at(2.3, 3).tread).toEqual(before);
    // Moved further than its width: everything left behind is gone.
    f.follow(500, 500);
    f.follow(0, 0);
    expect(len(f.at(2.3, 3).tread)).toBe(0);
    // The camera stays in the middle.
    f.follow(10, 10);
    expect(f.ox + f.span / 2).toBeCloseTo(10, 0);
    expect(f.oz + f.span / 2).toBeCloseTo(10, 0);
  });

  it('encodes 128 for no bend, so a flat field reads exactly zero in the shader', () => {
    const f = field();
    const out = new Uint8Array(f.size * f.size * 4);
    f.encode(out);
    expect(out.every((b) => b === 128)).toBe(true);
    f.tread(0, 0, 1);
    f.encode(out);
    expect(Math.max(...out)).toBeLessThanOrEqual(255);
    expect(Math.min(...out)).toBeGreaterThanOrEqual(1);
    expect(f.dirty).toBe(false);
  });

  it('Low skips players and wheels (blasts only); a crouch and prone press wider', () => {
    expect(BEND_TIERS.low!.treads).toBe(false);
    expect(BEND_TIERS.high!.treads).toBe(true);
    expect(treadRadius(2)).toBeGreaterThan(treadRadius(1));
    expect(treadRadius(1)).toBeGreaterThan(treadRadius(0));
    expect(BEND.springBack * 3).toBeLessThan(3);
  });
});

describe('grass fading at its range (envMaterials fadeKeep, foliage.ts)', () => {
  it('keeps the tier density near, thins toward the range and has dissolved everything at it', () => {
    expect(fadeKeep(5, 60, 0.75, 0.3)).toBeCloseTo(0.75);
    expect(fadeKeep(40, 60, 0.75, 0.3)).toBeLessThan(0.75);
    expect(fadeKeep(60, 60, 0.75, 0.3)).toBeCloseTo(-FADE.band);
    expect(fadeKeep(80, 60, 0.75, 0.3)).toBeCloseTo(-FADE.band);
    // Falls smoothly: no step bigger than a fraction of the band over 10 cm anywhere.
    let worst = 0;
    for (let d = 0; d < 60; d += 0.1) worst = Math.max(worst, fadeKeep(d, 60, 1, 0.35) - fadeKeep(d + 0.1, 60, 1, 0.35));
    expect(worst).toBeLessThan(FADE.band / 4);
  });

  it('near you every drawn plant is whole, at every tier: none half dissolved', () => {
    for (const density of [0.35, 0.75, 1]) {
      const keep = fadeKeep(3, 60, density, 0.35);
      for (let rank = 0.0005; rank < 1; rank += 0.001) {
        const v = fadeVisible(rank, keep, density);
        expect(v === 0 || v === 1).toBe(true);
        // The tier's share is shown whole; the rest not at all (the setting's thinning).
        expect(v).toBe(rank < density ? 1 : 0);
      }
    }
  });

  it('each plant dissolves over the band as the share kept falls past its rank, and none is left at the range', () => {
    expect(fadeVisible(0.5, 0.6, 1)).toBe(1);
    expect(fadeVisible(0.5, 0.5, 1)).toBe(1);
    const mid = fadeVisible(0.5, 0.5 - FADE.band / 2, 1);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
    expect(fadeVisible(0.5, 0.5 - FADE.band, 1)).toBe(0);
    for (let rank = 0.0005; rank < 1; rank += 0.01) expect(fadeVisible(rank, fadeKeep(60, 60, 1, 0.35), 1)).toBe(0);
  });

  it("a chunk's plants are ranked in drawing order, so drawing the first n holds every plant still visible", () => {
    const d = fadeData(40, { range: 60, density: 0.75, far: 0.3 });
    expect(d.length).toBe(160);
    const ranks = Array.from({ length: 40 }, (_, i) => d[i * 4]!);
    expect(ranks.every((r, i) => i === 0 || r > ranks[i - 1]!)).toBe(true);
    expect([d[1], d[2], d[3]].map((x) => +x!.toFixed(3))).toEqual([60, 0.75, 0.3]);
    // At any distance, the plants a chunk draws (foliage.ts: the kept share plus the band, at most the density,
    // rounded up to eighths) include every plant the shader still shows.
    for (let dist = 0; dist < 62; dist += 1.3) {
      const keep = fadeKeep(dist, 60, 0.75, 0.3);
      const drawn = Math.min(1, Math.ceil(Math.max(0, Math.min(0.75, keep + FADE.band)) * 8) / 8);
      const n = Math.round(40 * drawn);
      for (let i = n; i < 40; i++) expect(fadeVisible(ranks[i]!, keep, 0.75)).toBe(0);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { NEUTRAL_GRADE, SKY_GRADES, SKY_IDS, gradeAt, gradeOf, mixGrade, mixTint } from '../src/index.ts';

describe('the grade per sky', () => {
  it('every sky has a grade; day skies neutral, the evening warm, the night cold, the storm grey', () => {
    for (const id of SKY_IDS) {
      expect(SKY_GRADES[id], id).toBeTruthy();
    }
    expect(gradeOf('clear')).toEqual(NEUTRAL_GRADE);
    // Warm (red to yellow) highlights at sunset and dusk; blue shadows at night, less saturated.
    for (const id of ['sunset', 'dusk', 'sunrise']) expect(gradeOf(id).highlights[0], id).toBeLessThan(60);
    expect(gradeOf('night').shadows[0]).toBeGreaterThan(200);
    expect(gradeOf('night').saturation).toBeLessThan(-10);
    expect(gradeOf('storm').saturation).toBeLessThan(gradeOf('night').saturation + 1);
    expect(gradeOf('nothing')).toEqual(NEUTRAL_GRADE);
  });

  it('kept small: no tint above 70 (about 25 % in Babylon’s curves) in the shadows, 60 elsewhere, saturation within ±35', () => {
    for (const [id, g] of Object.entries(SKY_GRADES)) {
      expect(g.shadows[1], id).toBeLessThanOrEqual(70);
      expect(g.highlights[1], id).toBeLessThanOrEqual(60);
      expect(g.midtones[1], id).toBeLessThanOrEqual(60);
      expect(g.exposure, id).toBeGreaterThanOrEqual(0);
      expect(g.exposure, id).toBeLessThanOrEqual(50);
      expect(Math.abs(g.saturation), id).toBeLessThanOrEqual(35);
    }
  });

  it('tints blend as vectors: the short way round the hue circle, fading through none', () => {
    const [h, d] = mixTint([350, 10], [10, 10], 0.5);
    expect(Math.min(h, 360 - h)).toBeLessThan(2);
    expect(d).toBeGreaterThan(9.8);
    expect(mixTint([30, 20], [0, 0], 0.5)).toEqual([30, expect.closeTo(10, 6)]);
    expect(mixTint([0, 0], [0, 0], 0.3)[1]).toBe(0);
  });

  it('grades blend at the ends exactly and in between smoothly', () => {
    const a = gradeOf('sunset');
    const b = gradeOf('night');
    expect(mixGrade(a, b, 0)).toBe(a);
    expect(mixGrade(a, b, 1)).toBe(b);
    expect(mixGrade(a, b, 0.5).saturation).toBeCloseTo((a.saturation + b.saturation) / 2, 9);
  });

  it('the day cycle carries it: neutral at noon, warm at sunset, cold at midnight, no jump from one hour to the next', () => {
    expect(gradeAt(12, 'clear')).toEqual(NEUTRAL_GRADE);
    expect(gradeAt(17.75, 'clear')).toEqual(gradeOf('sunset'));
    expect(gradeAt(0, 'clear')).toEqual(gradeOf('night'));
    // A storm's own grade by day.
    expect(gradeAt(12, 'storm')).toEqual(gradeOf('storm'));
    // Over a whole day in 3-minute steps (3 real seconds at 24 min), no step changes saturation by more than 2 (of 100)
    // or a tint by more than 2 % (what Babylon makes of a density: (d / 100)² × 50 %).
    const tint = (d: number) => (d / 100) ** 2 * 50;
    let prev = gradeAt(0, 'clear');
    for (let h = 0.05; h <= 24; h += 0.05) {
      const g = gradeAt(h, 'clear');
      expect(Math.abs(g.saturation - prev.saturation), `${h}`).toBeLessThan(2);
      expect(Math.abs(tint(g.highlights[1]) - tint(prev.highlights[1])), `${h}`).toBeLessThan(2);
      expect(Math.abs(tint(g.shadows[1]) - tint(prev.shadows[1])), `${h}`).toBeLessThan(2);
      expect(Math.abs(tint(g.midtones[1]) - tint(prev.midtones[1])), `${h}`).toBeLessThan(2);
      prev = g;
    }
  });
});

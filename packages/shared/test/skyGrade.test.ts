import { describe, expect, it } from 'vitest';
import { NEUTRAL_GRADE, SKY_GRADES, SKY_GRADE_NOTES, SKY_IDS, gradeOf, mixGrade, mixTint, sunAt } from '../src/index.ts';

describe('the grade per sky', () => {
  it('every sky has a grade and a note; day skies neutral, the evening warm, the night cold, the storm grey', () => {
    for (const id of SKY_IDS) {
      expect(SKY_GRADES[id], id).toBeTruthy();
      expect(SKY_GRADE_NOTES[id], id).toBeTruthy();
    }
    expect(gradeOf('clear')).toEqual(NEUTRAL_GRADE);
    // Warm (red to yellow) highlights at sunset and dusk; blue shadows at night, less saturated.
    for (const id of ['sunset', 'dusk', 'sunrise']) expect(gradeOf(id).highlights[0], id).toBeLessThan(60);
    expect(gradeOf('night').shadows[0]).toBeGreaterThan(200);
    expect(gradeOf('night').saturation).toBeLessThan(-10);
    expect(gradeOf('storm').saturation).toBeLessThan(gradeOf('night').saturation + 1);
    expect(gradeOf('nothing')).toEqual(NEUTRAL_GRADE);
  });

  it('kept small: no tint above 25, saturation within ±25', () => {
    for (const [id, g] of Object.entries(SKY_GRADES)) {
      expect(g.shadows[1], id).toBeLessThanOrEqual(25);
      expect(g.highlights[1], id).toBeLessThanOrEqual(25);
      expect(Math.abs(g.saturation), id).toBeLessThanOrEqual(25);
    }
  });

  it('tints blend as vectors: the short way round the hue circle, fading through none', () => {
    const [h, d] = mixTint([350, 10], [10, 10], 0.5);
    expect(Math.min(h, 360 - h)).toBeLessThan(1);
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
    expect(sunAt(12, 'clear').grade).toEqual(NEUTRAL_GRADE);
    expect(sunAt(17.75, 'clear').grade).toEqual(gradeOf('sunset'));
    expect(sunAt(0, 'clear').grade).toEqual(gradeOf('night'));
    // A storm's own grade by day.
    expect(sunAt(12, 'storm').grade).toEqual(gradeOf('storm'));
    // Over a whole day in 3-minute steps, no step changes saturation by more than 1 or a tint's density by more than 1.5 (3 real seconds at 24 min).
    let prev = sunAt(0, 'clear').grade;
    for (let h = 0.05; h <= 24; h += 0.05) {
      const g = sunAt(h, 'clear').grade;
      expect(Math.abs(g.saturation - prev.saturation), `${h}`).toBeLessThan(1);
      expect(Math.abs(g.highlights[1] - prev.highlights[1]), `${h}`).toBeLessThan(1.5);
      expect(Math.abs(g.shadows[1] - prev.shadows[1]), `${h}`).toBeLessThan(1.5);
      prev = g;
    }
  });
});

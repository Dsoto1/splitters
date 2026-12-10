/**
 * The burning patch's bed (owner, 2026-12-10: "i dont like the pulsating fire mound... the pulsating and glowing mound
 * under it is moving really fast... if anything it should be really small/subtle low to the ground surface and have
 * opacity so the other texture shows"; docs/LOOK.md, "Burning patches"): small, low, see-through and slow.
 */
import { describe, expect, it } from 'vitest';
import { FIRE, bedCard } from '../src/game/patchFire.ts';

describe("a burning patch's bed under its flames", () => {
  it('is small and low: well under half a metre wide and a few centimetres tall on the biggest patch', () => {
    // The biggest patch's size factor (`flames.tall`) and its thickest spot at full level.
    const size = FIRE.bed.width * FIRE.flames.tall;
    const b = bedCard(size, 1, 1, 0, 0.3)!;
    expect(b.width).toBeLessThanOrEqual(0.75);
    expect(b.height).toBeLessThanOrEqual(0.18);
    // On an ordinary patch (size factor 1): about 45 cm wide and 11 cm tall (was 0.95 m wide and 0.76 m tall).
    const n = bedCard(FIRE.bed.width, 1, 1, 0, 0.3)!;
    expect(n.width).toBeLessThanOrEqual(0.5);
    expect(n.height).toBeLessThanOrEqual(0.12);
    expect(n.height / n.width).toBeLessThan(0.3);
  });

  it('is see-through, so the oil or scorch under it shows', () => {
    let most = 0;
    for (let t = 0; t < 20; t += 0.05) most = Math.max(most, bedCard(0.45, 1, 1, t, 0.7)!.alpha);
    expect(most).toBeLessThanOrEqual(0.35);
    expect(most).toBeGreaterThan(0.1);
  });

  it('swells by a few per cent, under 1 Hz, never pulsing', () => {
    const seen: number[] = [];
    for (let t = 0; t < 20; t += 1 / 120) seen.push(bedCard(0.45, 1, 1, t, 0.42)!.alpha);
    const lo = Math.min(...seen);
    const hi = Math.max(...seen);
    expect((hi - lo) / ((hi + lo) / 2)).toBeLessThan(0.12);
    // Turns (changes of direction) a second, halved: its fastest swing.
    let turns = 0;
    for (let i = 2; i < seen.length; i++) if (Math.sign(seen[i]! - seen[i - 1]!) !== Math.sign(seen[i - 1]! - seen[i - 2]!)) turns++;
    expect(turns / 2 / 20).toBeLessThan(1);
    // A frame at 60 fps changes it by well under a per cent.
    let step = 0;
    for (let i = 2; i < seen.length; i += 2) step = Math.max(step, Math.abs(seen[i]! - seen[i - 2]!) / seen[i]!);
    expect(step).toBeLessThan(0.01);
  });

  it('comes and goes with its spot, and is gone when the spot is out', () => {
    expect(bedCard(0.45, 0, 1, 0, 0.1)).toBeNull();
    expect(bedCard(0.45, 1, 0, 0, 0.1)).toBeNull();
    expect(bedCard(0.45, 0.3, 1, 0, 0.1)!.alpha).toBeLessThan(bedCard(0.45, 1, 1, 0, 0.1)!.alpha);
  });
});

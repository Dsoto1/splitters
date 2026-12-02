/**
 * Collectables play the synth Bubble when collected (owner, 2026-12-01): a prize bubble you walk into (game/session.ts
 * touchPrizes) plays `pickup.prize`, the in-house synth recipe `bubble` (audio/synth.ts, the Bubble Blaster's
 * "Bubble: synthesised"), heard near the bubble.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from '../src/audio/audio.ts';
import { SYNTH_RATE, SYNTH_RECIPES, synthesize } from '../src/audio/synth.ts';

describe('the prize bubble sound', () => {
  it('is the synth Bubble, near, a little higher than the Bubble Blaster', () => {
    const def = SOUNDS['pickup.prize']!;
    expect(def.synth).toBe('bubble');
    expect(SYNTH_RECIPES).toContain('bubble');
    expect(def.range).toBe('near');
    expect(def.rate).toBeGreaterThan(1);
    expect(typeof def.variants).toBe('number');
    expect(def.lazy).toBeUndefined();
    const s = synthesize('bubble', 1);
    expect(s.length).toBeGreaterThan(SYNTH_RATE * 0.05);
    expect(Math.max(...s.map(Math.abs))).toBeGreaterThan(0.05);
  });

  it('plays where you find a prize bubble', () => {
    const src = readFileSync(fileURLToPath(new URL('../src/game/session.ts', import.meta.url)), 'utf8');
    const touch = src.slice(src.indexOf('private touchPrizes(): void {'), src.indexOf('private wavesSurvived('));
    expect(touch).toContain("this.view.scenario.prizeFound(p.key);");
    expect(touch).toMatch(/this\.opts\.audio\.play\('pickup\.prize', \{ at: \{ x: p\.at\[0\], y: p\.at\[1\], z: p\.at\[2\] \} \}\);/);
  });
});

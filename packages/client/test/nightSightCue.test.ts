/**
 * Night sight you notice (owner, 2026-12-04; game/nightSightCue.ts): an "eyes adjusting" cue when night sight switches
 * on at dusk and off at dawn, a quiet eye sound by the character's type, never a flash.
 */
import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../src/audio/audio.ts';
import { SYNTH_RATE, synthesize, type SynthRecipe } from '../src/audio/synth.ts';
import { NIGHT_CUE, NIGHT_CUE_LOOKS, NIGHT_CUE_SOUNDS, NightSightCue, nightCueLevel, nightCueVoice } from '../src/game/nightSightCue.ts';

describe('the night sight cue', () => {
  it('breathes in over about a second, holds, and fades, with no step anywhere', () => {
    for (const calm of [false, true]) {
      const s = calm ? NIGHT_CUE.calm : NIGHT_CUE.full;
      expect(s.rise).toBeGreaterThanOrEqual(0.9);
      expect(nightCueLevel(0, 1, calm)).toBe(0);
      expect(nightCueLevel(s.rise, 1, calm)).toBe(1);
      expect(nightCueLevel(s.rise + s.hold + s.fall, 1, calm)).toBe(0);
      // At 60 frames a second no frame moves it more than a few hundredths (a slow breath, never a blink).
      let prev = 0;
      let most = 0;
      for (let t = 0; t < s.rise + s.hold + s.fall + 0.5; t += 1 / 60) {
        const v = nightCueLevel(t, 1, calm);
        most = Math.max(most, Math.abs(v - prev));
        prev = v;
      }
      expect(most).toBeLessThan(calm ? 0.02 : 0.03);
    }
  });

  it('is a faint, low-contrast green-blue edge, fainter with Reduce flashing on', () => {
    for (const look of Object.values(NIGHT_CUE_LOOKS)) {
      const [r, g, b] = look.color;
      expect(g).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(r);
      expect(look.alpha).toBeLessThanOrEqual(0.45);
      expect(look.inner).toBeGreaterThan(0.4);
    }
    expect(NIGHT_CUE_LOOKS.calm.alpha).toBeLessThan(NIGHT_CUE_LOOKS.full.alpha);
    expect(NIGHT_CUE.calm.rise).toBeGreaterThan(NIGHT_CUE.full.rise);
  });

  it('switches on with the dark and off with the dawn, quietly on joining and on a change of character', () => {
    const c = new NightSightCue();
    // Joining at night: on at once, no cue.
    expect(c.update(1, true, 0, false)).toBeNull();
    expect(c.on).toBe(true);
    expect(c.level).toBe(0);
    // Dawn: off, the cue (fainter than dusk's).
    expect(c.update(0.5, true, 1, false)).toBeNull();
    expect(c.update(0.02, true, 2, false)).toBe('off');
    c.update(0.01, true, 3, false);
    expect(c.level).toBeCloseTo(NIGHT_CUE.peak.off, 5);
    // Dusk: on past NIGHT_CUE_ON (not before), once.
    expect(c.update(0.1, true, 100, false)).toBeNull();
    expect(c.update(0.2, true, 101, false)).toBe('on');
    expect(c.update(0.3, true, 101.5, false)).toBeNull();
    expect(c.level).toBeGreaterThan(0.3);
    c.update(1, true, 102.2, false);
    expect(c.level).toBe(1);
    c.update(1, true, 110, false);
    expect(c.level).toBe(0);
    // Respawning at night as a character that doesn't see in the dark: off, quietly.
    expect(c.update(0, false, 120, false)).toBeNull();
    expect(c.on).toBe(false);
    expect(c.level).toBe(0);
  });

  it("sounds by the character's type, quiet interface sounds from the synthesiser", () => {
    expect(nightCueVoice('core.apexscrapper')).toBe('robot');
    expect(nightCueVoice(undefined)).toBe('robot');
    for (const id of Object.values(NIGHT_CUE_SOUNDS)) {
      const def = SOUNDS[id]!;
      expect(def, id).toBeDefined();
      expect(def.gain).toBeLessThan(0.5);
      const s = synthesize(def.synth as SynthRecipe, 0);
      expect(s.length).toBeGreaterThan(SYNTH_RATE * 0.3);
      expect(s.length).toBeLessThan(SYNTH_RATE * 1.2);
      expect(Math.max(...s.map(Math.abs))).toBeGreaterThan(0.1);
    }
  });
});

// STJ-LOOKS, the sky's light (skyTint.ts).
import { HemisphericLight, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { SKIES } from '@tiletrigger/shared';
import { SkyTint, skyTint } from '../src/game/skyTint.ts';

describe("the sky's light", () => {
  it('takes the colour of the sky and not its brightness, on every sky', () => {
    for (const s of SKIES.values()) {
      const [r, g, b] = skyTint(s.zenith);
      expect(r * 0.3 + g * 0.59 + b * 0.11).toBeCloseTo(1, 6);
      for (const v of [r, g, b]) expect(Math.abs(v - 1)).toBeLessThan(0.25);
    }
    const [r, , b] = skyTint(SKIES.get('clear')!.zenith);
    expect(r).toBeLessThan(0.95);
    expect(b).toBeGreaterThan(1.1);
    expect(skyTint('#000000')).toEqual([1, 1, 1]);
    for (const v of skyTint('#808080')) expect(v).toBeCloseTo(1, 9);
  });
  it('goes back to white under a roof, a little each frame', () => {
    const hemi = new HemisphericLight('hemi', Vector3.Up(), new Scene(new NullEngine()));
    let roof = false;
    const t = new SkyTint(hemi, () => '#657ca1', () => roof);
    t.update(1000);
    const open = hemi.diffuse.b;
    expect(open).toBeGreaterThan(1.1);
    roof = true;
    let was = open;
    let most = 0;
    for (let now = 1016; now < 3500; now += 16) {
      t.update(now);
      most = Math.max(most, was - hemi.diffuse.b);
      was = hemi.diffuse.b;
    }
    expect(was).toBe(1);
    expect(most).toBeLessThan(0.01);
  });
  it('starts as the place is, no easing in from the other', () => {
    const hemi = new HemisphericLight('hemi', Vector3.Up(), new Scene(new NullEngine()));
    new SkyTint(hemi, () => '#657ca1', () => true).update(1000);
    expect(hemi.diffuse.b).toBe(1);
  });
});

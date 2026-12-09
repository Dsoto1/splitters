import { describe, expect, it } from 'vitest';
import { AREA_FX, GRAVITY_HEAVY, LIGHT_AREA_KEY, PILLAR_CALM, areaPlace, gravityLift } from '../src/game/areaFx.ts';
import { LIGHT_AREAS } from '@tiletrigger/shared';
import { FX_MAP } from '../src/game/fxMap.generated.ts';

const lasting: Record<string, unknown> = FX_MAP.lasting;

/** Areas of light on the ground (docs/LOOK.md, "Areas of light"): one lasting effect an area, calmer with Reduce flashing. */
describe('areaFx', () => {
  it('fits an area to its radius, in its tint, held still and dimmer when calm', () => {
    expect(areaPlace('hill', 5, false, { tint: '#ff0000' })).toMatchObject({ size: 5, level: AREA_FX.hill.level, tint: '#ff0000' });
    expect(areaPlace('hill', 5, false).steady).toBeUndefined();
    expect(areaPlace('bombsite', 0.1, true)).toMatchObject({ size: 0.3, level: AREA_FX.bombsite.calmLevel, steady: true });
  });

  it('dims a pillar again with Reduce flashing on', () => {
    expect(areaPlace('light', 2, true, { pillar: true }).level).toBeCloseTo(AREA_FX.light.calmLevel * PILLAR_CALM);
    expect(areaPlace('light', 2, false, { pillar: true }).level).toBeCloseTo(AREA_FX.light.level);
    expect(areaPlace('light', 2, false, { strength: 0.5 }).level).toBeCloseTo(AREA_FX.light.level / 2);
  });

  it('lifts in light gravity and sinks from the top, warm, in heavy gravity', () => {
    const light = gravityLift(0.5, [6, 4, 4], false);
    expect(light.top).toBe(false);
    expect(light.place).toMatchObject({ size: 2, level: AREA_FX.gravity.level });
    expect(light.place.up).toBeUndefined();
    const heavy = gravityLift(1.5, [6, 4, 4], false);
    expect(heavy.top).toBe(true);
    expect(heavy.place).toMatchObject({ tint: GRAVITY_HEAVY, up: { x: 0, y: -1, z: 0 } });
    expect(heavy.place.level).toBeCloseTo(AREA_FX.gravity.level * 0.5);
    // Barely off normal: still faintly there.
    expect(gravityLift(0.95, [6, 4, 4], false).place.level).toBeCloseTo(AREA_FX.gravity.level * 0.35);
  });

  it('has a lasting effect for every look and objective', () => {
    for (const look of LIGHT_AREAS) expect(lasting[LIGHT_AREA_KEY[look]], look).toBeTruthy();
    for (const key of ['area.hill', 'area.bombsite', 'area.rescue', 'area.gravity', 'shield.spawn']) expect(lasting[key], key).toBeTruthy();
  });
});

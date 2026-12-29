import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PROJECTILE_VISUALS, THROWABLE_DEFS } from '@tiletrigger/shared';
import { FX_MAP } from '../src/game/fxMap.generated.ts';
import { SpentShots } from '../src/game/spentShots.ts';
import { GameView } from '../src/game/view.ts';

afterEach(() => vi.restoreAllMocks());

describe('a Gravity Inverter lying armed (owner, 2026-12-27)', () => {
  it('has its clods in the air from its arming on, and no ring, no light and no lasting effect', () => {
    const s = new Scene(new NullEngine());
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const wanted: string[] = [];
    const view = Object.assign(Object.create(GameView.prototype) as object, {
      scene: s,
      models: { instantiateWhole: () => new Promise(() => {}) },
      projectiles: new Map(),
      projMats: new Map(),
      spentShots: new SpentShots(),
      seats: [{}],
      lasting: { want: (_id: string, name: string) => wanted.push(name), drawn: () => false },
      empFx: { times: { on: () => false } },
    }) as unknown as GameView;
    const lying = new Map([[7, [0, 0.06, 0, PROJECTILE_VISUALS.indexOf('inverter'), -1]]]) as never;
    const clods = () => s.getMeshByName('inverter_7_chunks')!.isEnabled();
    const arm = THROWABLE_DEFS.inverter.projectile.mine!.armSeconds * 1000;
    view.updateProjectiles(lying);
    now += arm - 100;
    view.updateProjectiles(lying);
    expect(clods()).toBe(false);
    for (const later of [200, 2000, 20000]) {
      now += later;
      view.updateProjectiles(lying);
      expect(clods()).toBe(true);
      expect(s.meshes.filter((m) => /ring|column/i.test(m.name)).map((m) => m.name)).toEqual([]);
      expect(s.lights).toEqual([]);
    }
    expect(wanted).toEqual([]);
    expect(Object.keys(FX_MAP.lasting).filter((k) => k.includes('inverter'))).toEqual([]);
  });
});

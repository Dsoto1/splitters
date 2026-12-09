/**
 * A map with glowing pieces but no lamps (Grid Rings, Void Yard, Sky Islands' lava pool) gets the lamps' clustered
 * container too (fix batch 2026-12-08): only a lamp made one, so glowLights.ts had no host and the glow lit nothing.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { newMapDocument } from '@tiletrigger/shared';

// NullEngine has no clustered lighting: a stand-in container, and what it was sized for.
const made: number[] = [];
vi.mock('../src/game/clusteredLights.ts', async (orig) => {
  const real = await orig<typeof import('../src/game/clusteredLights.ts')>();
  return {
    ...real,
    makeLightContainer: (_scene: unknown, lamps: number) => {
      made.push(lamps);
      const container = { setEnabled: () => {}, isDisposed: () => false, dispose: () => {}, onDisposeObservable: { addOnce: () => {} }, verticalTiles: 64 };
      return { container, plan: { perLayer: 4, verticalTiles: 64 }, maxTexture: 4096 };
    },
  };
});

const { ScenarioVisuals } = await import('../src/game/scenarioVisuals.ts');
const { FIRE_LIGHTS_MAX } = await import('../src/game/patchFire.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  made.length = 0;
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

describe('glowing pieces get a light container on a map with no lamps', () => {
  it('none is made by the build, one (sized for the fire) when the glow asks, and only once', () => {
    const map = newMapDocument('glow', new Date(0));
    map.entities = map.entities.filter((e) => e.kind !== 'light');
    const sv = new ScenarioVisuals(scene());
    sv.build(map.entities, map);
    expect(sv.lightContainer).toBeNull();
    expect(made).toEqual([]);
    const c = sv.lightContainerForGlow();
    expect(c).not.toBeNull();
    expect(sv.lightContainer).toBe(c);
    expect(made).toEqual([FIRE_LIGHTS_MAX]);
    expect(sv.lightMask?.lamps).toBe(0);
    expect(sv.lightContainerForGlow()).toBe(c);
    expect(made.length).toBe(1);
  });

  it('the editor makes none for glow', () => {
    const map = newMapDocument('glow', new Date(0));
    map.entities = map.entities.filter((e) => e.kind !== 'light');
    const sv = new ScenarioVisuals(scene(), { editor: true });
    sv.build(map.entities, map);
    expect(sv.lightContainerForGlow()).toBeNull();
    expect(made).toEqual([]);
  });
});

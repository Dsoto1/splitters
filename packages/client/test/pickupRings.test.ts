import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CORE_ITEMS } from '@tiletrigger/shared';
import { PICKUP_BOB, PICKUP_HOVER, createPickupVisual } from '../src/game/pickupVisuals.ts';
import type { ModelLibrary } from '../src/content/models.ts';

/**
 * The ring under a waiting pickup is what shows of it on a dark floor. A placed weapon's was wholly under the floor for
 * about a fifth of every bob (RING-UNDER-FLOOR).
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

describe("a waiting pickup's ring", () => {
  it('stays above the floor at the bottom of the bob, for every kind that has one', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const models = { instantiate: () => new Promise(() => {}) } as unknown as ModelLibrary;
    const kinds = new Set<string>();
    const under: string[] = [];
    for (const item of Object.values(CORE_ITEMS)) {
      const root = createPickupVisual(scene, models, item.id, 'p');
      root.position.y = PICKUP_HOVER - PICKUP_BOB;
      for (const m of root.getChildMeshes().filter((x) => /ring$|glow$/.test(x.name))) {
        m.computeWorldMatrix(true);
        kinds.add(item.effect.kind);
        if (m.getBoundingInfo().boundingBox.minimumWorld.y <= 0) under.push(item.id);
      }
      root.dispose(false, false);
    }
    expect([...kinds].sort()).toEqual(expect.arrayContaining(['disc', 'health', 'jetpack', 'powerup', 'throwable', 'weapon']));
    expect(under).toEqual([]);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh';
import { GameView } from '../src/game/view.ts';
import * as reduce from '../src/game/reduceFlashing.ts';

/** On a split screen a pickup's glow and lightning's sparks go by the nearest player's eye (they went by player 1's). */
vi.mock('../src/game/reduceFlashing.ts', async (real) => ({ ...(await real<typeof reduce>()), reduceFlashing: vi.fn(() => true) }));
const FAR = new Vector3(200, 1.7, 0);
const NEAR = new Vector3(5, 1.7, 0);
const CASES = [
  { name: 'one player beside it', eyes: [NEAR], seen: true },
  { name: 'one player far off', eyes: [FAR], seen: false },
  { name: 'player 2 beside it, player 1 far off', eyes: [FAR, NEAR], seen: true },
  { name: 'player 4 beside it, the others far off', eyes: [FAR, FAR, FAR, NEAR], seen: true },
  { name: 'both far off', eyes: [FAR, FAR], seen: false },
];
const engines: NullEngine[] = [];
afterEach(() => {
  vi.mocked(reduce.reduceFlashing).mockReturnValue(true);
  engines.splice(0).forEach((e) => e.dispose());
});

describe.each(CASES)('$name', ({ eyes, seen }) => {
  function view(more: Record<string, unknown>) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const v = Object.create(GameView.prototype) as GameView;
    const seats = eyes.map((at) => ({ camera: { globalPosition: at } }));
    const all = { scene, seats, seat: seats[0], eyePoints: [], ...more };
    Object.defineProperties(v, Object.fromEntries(Object.entries(all).map(([k, value]) => [k, { value, writable: true }])));
    return { v, scene };
  }

  it("a pickup's glow", () => {
    const want = vi.fn();
    const pickups = new Map<string, unknown>();
    const { v, scene } = view({ pickups, lasting: { drawn: () => false, want }, pickupBatch: null, pickupsAt: 0, placeLootOutline: () => {} });
    pickups.set('p', { item: 'a', placed: 'a', glowKey: 'loot.common', glow: 0, baseY: 1, phase: 0, root: new TransformNode('p', scene) });
    v.updatePickups(new Set(), 100, null);
    expect(want).toHaveBeenCalledTimes(seen ? 1 : 0);
  });

  it("lightning's sparks", () => {
    vi.mocked(reduce.reduceFlashing).mockReturnValue(false);
    const play = vi.fn(() => true);
    const { v } = view({ vfx: { play }, effects: [], accent: () => {} });
    v.addArc([{ x: -2, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }], '#88aaff', 'default');
    expect(play).toHaveBeenCalledTimes(seen ? 1 : 0);
  });
});

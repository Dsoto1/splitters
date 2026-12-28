/**
 * Shots cast their shadow near you alone, as guns and pickups do (shadowFlags.ts castAsShot). Rockets and grenades are copies of a model,
 * and a shadow map draws all copies or none: one rocket 150 m away put every rocket on the map into all three of High's maps.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Meshes/instancedMesh';
import { PROJECTILE_VISUALS, type ProjectileVisual } from '@tiletrigger/shared';
import { GameView } from '../src/game/view.ts';
import { underSmall } from '../src/game/shadowFlags.ts';

const off = vi.hoisted(() => new Set<string>());
vi.mock('../src/game/perfSwitches.ts', async (orig) => ({ ...(await orig<object>()), perfOn: (n: string) => !off.has(n) }));

const engines: NullEngine[] = [];
afterEach(() => {
  off.clear();
  for (const e of engines.splice(0)) e.dispose();
});

/** Whether a shot of this look casts near you only: a model that comes later under its node, as the rocket's does. */
function castsSmall(look: ProjectileVisual): boolean {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const made: TransformNode[] = [];
  const view = Object.assign(Object.create(GameView.prototype) as object, {
    scene, seats: [{}], projectiles: new Map(), rewinds: { mine: () => undefined }, fires: { drop: () => undefined }, projectileRooms: null,
    createProjectile: (id: number) => {
      const n = new TransformNode(`proj_${id}`, scene);
      n.metadata = { noSplat: true };
      made.push(n);
      return n;
    },
  }) as unknown as GameView;
  try {
    view.updateProjectiles(new Map([[7, [1, 2, 3, PROJECTILE_VISUALS.indexOf(look), -1] as never]]));
  } catch {
    // (The rest of a shot's frame needs more of a view than stands here; it is made first.)
  }
  expect(made).toHaveLength(1);
  // (What it was marked with before stays.)
  expect(made[0]!.metadata).toMatchObject({ noSplat: true });
  const model = CreateBox('rocket', { size: 1 }, scene).createInstance('rocketModel_7');
  model.parent = made[0]!;
  return underSmall(model);
}

describe('a shot’s shadow', () => {
  it('is cast near you alone, whatever is shot or thrown; the sheep’s and the vortex’s as they are', () => {
    const everywhere = PROJECTILE_VISUALS.filter((look) => !castsSmall(look));
    expect(everywhere).toEqual(['vortex', 'sheep']);
    off.add('shotshadows');
    expect(castsSmall('rocket')).toBe(false);
  });
});

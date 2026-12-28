import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { STREAM_VISUALS } from '@tiletrigger/shared';
import { ARSENAL_LOOKS, animateArsenalProjectile, createArsenalProjectile } from '../src/game/arsenalVisuals.ts';
import { SPENT_KEPT, SpentShots } from '../src/game/spentShots.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const newScene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};
const looks = [...ARSENAL_LOOKS].filter((l) => STREAM_VISUALS.has(l) && !['slime', 'spear', 'pulse', 'pulseWide'].includes(l));
type Shot = ReturnType<typeof createArsenalProjectile>;
const drawn = (node: Shot) =>
  node.getChildMeshes(false).map((m) => {
    node.computeWorldMatrix(true);
    for (let p = m.parent; p; p = p.parent) p.computeWorldMatrix(true);
    return { at: [...m.computeWorldMatrix(true).asArray()], on: m.isEnabled(), look: m.material?.name, seen: m.visibility };
  });
/** One shot's life: two samples in flight, the second with a heading. */
const fly = (node: Shot, look: (typeof looks)[number], way: Vector3, born: number) => {
  const pictures = [];
  for (let i = 0; i < 3; i++) {
    const moved = i ? way : Vector3.Zero();
    node.position.addInPlace(moved);
    animateArsenalProjectile(node, look, born + i * 50, moved, born);
    pictures.push(drawn(node));
  }
  return pictures;
};

describe('the bodies of ended shots (spentShots.ts)', () => {
  it('go out again as the next shot, drawn picture for picture as one just built', () => {
    for (const look of looks) {
      const [one, two] = [newScene(), newScene()];
      const spent = new SpentShots();
      const first = createArsenalProjectile(one, 1, look);
      fly(first, look, new Vector3(3, -1, 2), 1000);
      expect(spent.keep(look, first), look).toBe(true);
      expect(first.isEnabled(), look).toBe(false);
      const meshes = one.meshes.length;
      const again = spent.take(look, 2)!;
      expect(again, look).toBe(first);
      expect(again.name).toBe('proj_2');
      again.position.set(7, 1, 7);
      const fresh = createArsenalProjectile(two, 2, look);
      fresh.position.set(7, 1, 7);
      expect(fly(again, look, new Vector3(-1, 0.5, 4), 5000), look).toEqual(fly(fresh, look, new Vector3(-1, 0.5, 4), 5000));
      expect(one.meshes.length, look).toBe(meshes);
    }
  });

  it('are kept up to a limit for each look, and never two shots in one body', () => {
    const scene = newScene();
    const spent = new SpentShots();
    const shots = Array.from({ length: SPENT_KEPT + 3 }, (_, i) => createArsenalProjectile(scene, i, 'nail'));
    expect(shots.filter((s) => spent.keep('nail', s)).length).toBe(SPENT_KEPT);
    const out = Array.from({ length: SPENT_KEPT + 3 }, (_, i) => spent.take('nail', 100 + i));
    expect(new Set(out.filter(Boolean)).size).toBe(SPENT_KEPT);
    expect(out.filter((s) => !s).length).toBe(3);
    expect(spent.take('stinger', 1)).toBeNull();
  });

  it('are not kept of what is thrown, sticks or changes, nor once gone', () => {
    const scene = newScene();
    const spent = new SpentShots();
    for (const look of ['spear', 'slime', 'sticky', 'molotov', 'sheep', 'mine', 'rewind', 'inverter'] as const) expect(spent.keep(look, createArsenalProjectile(scene, 1, 'nail')), look).toBe(false);
    const nail = createArsenalProjectile(scene, 1, 'nail');
    spent.keep('nail', nail);
    nail.dispose();
    expect(spent.take('nail', 2)).toBeNull();
  });

  it("are where the view gets its shots, and where it puts the ended ones", () => {
    const view = readFileSync(new URL('../src/game/view.ts', import.meta.url), 'utf8');
    expect(view).toContain('this.spentShots.take(visual, id) ?? this.createProjectile(id, visual)');
    expect(view).toMatch(/if \(!this\.spentShots\.keep\([^\n]+p\.node\)\) p\.node\.dispose\(\);/);
  });
});

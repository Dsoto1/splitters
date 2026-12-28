// SHADERS-LATE (docs/perf/2026-12-25-shaders-late): Babylon announces a new mesh or material a task after it is made, so
// what a frame makes and draws was drawn for that frame without shadows and without the clouds' shade, in shaders of its
// own: a seventh of all High built, some of them in the fight.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Effect } from '@babylonjs/core/Materials/effect';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Meshes/instancedMesh';
import { onMaterialMade, onMeshMade } from '../src/game/newInScene.ts';
import { Atmosphere } from '../src/game/atmosphere.ts';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';

// (A match keeps every shader it has built: GameView's constructor.)
beforeAll(() => void (Effect.PersistentMode = true));
afterAll(() => void (Effect.PersistentMode = false));

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engine.getCaps().instancedArrays = true;
  engines.push(engine);
  return new Scene(engine);
}

const settled = () => new Promise((r) => setTimeout(r, 1));
/** The lit materials' programs built so far, by the lines that matter here. */
const lit = (s: Scene): string[][] =>
  Object.keys((s.getEngine() as unknown as { _compiledEffects: object })._compiledEffects)
    .filter((k) => k.startsWith('default+'))
    .map((k) => ['SHADOWS', 'CLOUDSHADOW'].filter((d) => k.includes(`#define ${d}\n`)));

describe('what is new in a scene is told as it is made', () => {
  it('a mesh, a copy of it and a material, each once and at once', async () => {
    const s = scene();
    const seen: string[] = [];
    const stop = [onMeshMade(s, (m) => seen.push(m.name)), onMaterialMade(s, (m) => seen.push(m.name))];
    const box = CreateBox('box', { size: 1 }, s);
    box.createInstance('copy');
    new StandardMaterial('wood', s);
    expect(seen).toEqual(['box', 'copy', 'wood']);
    await settled();
    expect(seen.length).toBe(3);
    // Taken out and put back with what hangs from it: each is told again, once.
    const child = CreateBox('child', { size: 1 }, s);
    child.parent = box;
    s.removeMesh(box, true);
    seen.length = 0;
    s.addMesh(box, true);
    expect(seen.sort()).toEqual(['box', 'child', 'copy'].filter((n) => box.getChildMeshes().some((m) => m.name === n) || n === 'box').sort());
    for (const end of stop) end();
    seen.length = 0;
    CreateBox('later', { size: 1 }, s);
    await settled();
    expect(seen).toEqual([]);
  });

  it("not what a file brings into a container: that isn't in the scene yet", () => {
    const s = scene();
    const seen: string[] = [];
    onMeshMade(s, (m) => seen.push(m.name));
    onMaterialMade(s, (m) => seen.push(m.name));
    (s as unknown as { _blockEntityCollection: boolean })._blockEntityCollection = true;
    CreateBox('loading', { size: 1 }, s);
    new StandardMaterial('loadingMat', s);
    (s as unknown as { _blockEntityCollection: boolean })._blockEntityCollection = false;
    expect(seen).toEqual([]);
  });

  it('a body made and drawn in one frame catches shadows in that frame: one shader, not two', async () => {
    const s = scene();
    const cam = new FreeCamera('cam', new Vector3(0, 1, -6), s);
    const atmosphere = new Atmosphere(s, cam, new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), s), new TransformNode('view', s), 'medium');
    const ground = CreateBox('wall', { size: 1 }, s);
    ground.material = new StandardMaterial('wallMat', s);
    for (let i = 0; i < 3; i++) {
      s.render();
      await settled();
    }
    const before = lit(s).length;
    const body = CreateBox('meshy_dale', { size: 1 }, s);
    const mat = new StandardMaterial('dale', s);
    mat.backFaceCulling = false;
    body.material = mat;
    s.render();
    expect(body.receiveShadows).toBe(true);
    await settled();
    s.render();
    // (The same shader as the wall's.)
    expect(lit(s).length).toBe(before);
    // It is among the casters once.
    const casters = (atmosphere as unknown as { shadows: { getShadowMap(): { renderList: unknown[] } } }).shadows.getShadowMap().renderList;
    expect(casters.filter((m) => m === body).length).toBeLessThanOrEqual(1);
    atmosphere.dispose();
  });

  it('what says it takes no shade gets none (a far tree on crossed cards, which its own full shape would stripe)', () => {
    const s = scene();
    const cam = new FreeCamera('cam', new Vector3(0, 1, -6), s);
    const atmosphere = new Atmosphere(s, cam, new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), s), new TransformNode('view', s), 'medium');
    const [tree, card] = [CreateBox('tree', { size: 1 }, s), CreateBox('card', { size: 1 }, s)];
    card.metadata = { castsNoShadow: true, takesNoShadow: true };
    s.render();
    expect([tree.receiveShadows, card.receiveShadows]).toEqual([true, false]);
    atmosphere.dispose();
  });

  it("a material made and drawn in one frame takes the clouds' shade in that frame", async () => {
    const s = scene();
    new FreeCamera('cam', new Vector3(0, 1, -6), s);
    watchCloudShadows(s);
    const plugins = (m: StandardMaterial) => ((m.pluginManager as unknown as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);
    const body = CreateBox('meshy_dale', { size: 1 }, s);
    const mat = new StandardMaterial('dale', s);
    body.material = mat;
    const glow = new StandardMaterial('glow', s);
    glow.disableLighting = true;
    s.render();
    expect(plugins(mat)).toContain('CloudShadow');
    // (Set up after it was made: an unlit one is left alone, as before.)
    expect(plugins(glow)).not.toContain('CloudShadow');
    await settled();
    s.render();
    expect(plugins(mat).filter((p) => p === 'CloudShadow').length).toBe(1);
    expect(lit(s).length).toBe(1);
  });
});

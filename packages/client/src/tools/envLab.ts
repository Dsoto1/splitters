import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Scene } from '@babylonjs/core/scene';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PhotoDome } from '@babylonjs/core/Helpers/photoDome';
import { ENV_SPECIES, PhysicsWorld, envModelFile, environmentShapes, initPhysics, newMapDocument, type MapDocument, type PropEntity } from '@tiletrigger/shared';
import { EnvironmentVisuals } from '../environment/environmentVisuals.ts';
import { ModelLibrary } from '../content/models.ts';
import { createPropNode } from '../game/propVisuals.ts';
import { versioned } from '../assetUrl.ts';
import { ENV_RENDER } from '../content/environment.generated.ts';
import { loadEnvModel, partMesh } from '../environment/envModels.ts';
import { ENV_FADE_KIND, type EnvMaterials } from '../environment/envMaterials.ts';
import { fadeData } from '../foliage.ts';

/**
 * Environment lab (team tool, `?envlab`; docs/PROCEDURAL_ENVIRONMENT_AUDIT.md §10): every species and
 * variant in a lineup seen from a player's eye height (1.7 m), next to the Kenney and Quaternius pieces they
 * replace, with toggles for level of detail, wireframe, collider overlay, wind, graphics tier and the renderer
 * (WebGL2 by default, `&renderer=webgpu`). A row of oaks and pines going back to 170 m shows the levels of detail
 * and the far stand-in. For art review and before/after screenshots (window.__envlab drives it in tests).
 */


/** Where the "before" set stands: the same layout, this far along x (views of it use the same framing). */
const BEFORE_X = 90;

/**
 * The lineup, one entry per piece: [species, variant index, the old prop it replaces ('' for none), x, z]. Trees at the back,
 * shrubs, boulders and grass in front, a cliff wall behind; the "before" set has the old pieces in the same places.
 */
const LINEUP: [string, number, string, number, number][] = [
  ['env.broadleaf.oak', 0, 'prop.oak', -12, 4],
  ['env.broadleaf.oak', 1, 'prop.oak_autumn', -3.5, 4],
  ['env.conifer.pine_tall', 0, 'prop.pine_tall', 4.5, 4],
  ['env.conifer.pine_tall', 1, 'prop.pine_tall_b', 11, 4],
  ['env.shrub.broadleaf', 0, 'prop.bush_large', -4, -4],
  ['env.shrub.broadleaf', 1, 'prop.bush_leafy', -1.6, -4],
  ['env.rock.boulder_angular', 0, 'prop.boulder_round', 1.6, -4],
  ['env.rock.boulder_angular', 1, 'prop.boulder_jagged', 4.6, -4],
  ['env.grass.clump', 0, 'prop.grass_tall', -7.5, -5],
  ['env.grass.clump', 1, 'prop.grass_patch', -6.2, -5],
  // The plants brush's flowers and fern (foliage.ts), in front of the grass.
  ['env.flower.meadow', 0, '', -7.4, -6.9],
  ['env.flower.meadow', 3, 'prop.flower_red', -6.4, -6.6],
  ['env.flower.meadow', 1, 'prop.flower_yellow', -5.4, -6.9],
  ['env.flower.meadow', 2, 'prop.flower_purple', -4.4, -6.6],
  ['env.fern.bracken', 0, 'prop.fern', -2.9, -6.4],
  ['env.fern.bracken', 1, 'prop.plant_low', -1.5, -6.7],
  // Pebbles and eelgrass (the plants brush's stones and water plants), in front of the boulders.
  ['env.rock.pebbles', 0, 'prop.stones', 0.9, -6.5],
  ['env.rock.pebbles', 1, 'prop.stones', 2.2, -6.8],
  ['env.water.eelgrass', 0, 'prop.mn_eelgrass', 3.7, -6.5],
  ['env.water.eelgrass', 1, 'prop.mn_eelgrass', 5.0, -6.5],
];

/**
 * Environment Phase 2's species, in their own lineup behind the camera of the first (so the first's views and the visual
 * baseline don't change): trees at the back, palms and cacti in the middle, bushes and hedges in front.
 */
const LINEUP2: [string, number, string, number, number, number][] = [
  ['env.broadleaf.maple', 0, 'prop.tree_round', -15, -70, 0],
  ['env.broadleaf.maple', 1, 'prop.tree_round_autumn', -8, -70, 0],
  ['env.broadleaf.acacia', 0, 'prop.tree_plateau', 0, -68, 0],
  ['env.conifer.spruce', 0, 'prop.pine_round', 8, -70, 0],
  ['env.conifer.spruce', 1, 'prop.pine', 14, -70, 0],
  ['env.palm.coconut', 0, 'prop.palm_tall', -11, -78, 0],
  ['env.palm.leaning', 0, 'prop.palm_bent', -5, -78, 0],
  ['env.cactus.saguaro', 0, 'prop.cactus_tall', 3, -79, 0],
  ['env.cactus.saguaro', 1, 'prop.cactus', 6, -79, 0],
  ['env.shrub.laurel', 0, 'prop.bush_large', -5, -86, 0],
  ['env.shrub.laurel', 1, 'prop.bush', -2.2, -86, 0],
  ['env.hedge.privet', 0, 'prop.hedge', 1.2, -86, 1.3],
  ['env.hedge.yew', 0, 'prop.hedge_large', 5.2, -85, 1.3],
  // The other variants, behind and to the sides (every variant is drawn: the environment e2e flow checks it).
  ['env.broadleaf.acacia', 1, 'prop.tree_plateau', 22, -64, 0],
  ['env.palm.coconut', 1, 'prop.palm', -18, -80, 0],
  ['env.palm.leaning', 1, 'prop.palm_bent', 12, -80, 0],
  // The rocks and deadwood of the Rockfall Canyon refresh, in front of the bushes (beside the Kenney pieces they replace).
  ['env.rock.boulder_round', 0, 'prop.rock_large', -14, -88, 0],
  ['env.rock.boulder_round', 1, 'prop.rock_large', -10.5, -88, 0.6],
  ['env.rock.slab', 0, 'prop.rock_flat', 10, -88, 0],
  ['env.rock.slab', 1, 'prop.rock_flat', 15, -88, 0.4],
  ['env.rock.outcrop', 0, 'prop.rocks_tall', -22, -84, 0],
  ['env.rock.outcrop', 1, 'prop.rocks_tall', 22, -84, 0.8],
  ['env.deadwood.log', 0, 'prop.log', -8, -90, 1.2],
  ['env.deadwood.log', 1, 'prop.log', 8, -90, 0.3],
  ['env.hedge.privet', 1, 'prop.hedge', 1.2, -91, 1.3],
  ['env.hedge.yew', 1, 'prop.hedge_large', 5.2, -91, 1.3],
];

/**
 * Environment Phase 4's species (more variety), every variant, in a lineup of their own to the right of the second's
 * (so the earlier views and the visual baseline don't change): ground cover in front, bushes, cacti and boulders, trees
 * in two rows, then the two new cliff families. [species, variant index, x, z, yaw]. Views: variety, variety-small,
 * variety-cliffs (best with Show: new).
 */
const LINEUP4: [string, number, number, number, number][] = [
  ...(
    [['env.grass.tall', 0], ['env.grass.tall', 1], ['env.grass.tussock', 0], ['env.grass.tussock', 1], ['env.flower.alpine', 0], ['env.flower.alpine', 1], ['env.flower.alpine', 2], ['env.flower.desert', 0], ['env.flower.desert', 1], ['env.succulent.agave', 0], ['env.succulent.agave', 1]] as const
  ).map(([m, v], i): [string, number, number, number, number] => [m, v, 42 + i * 1.8, -89, i * 0.7]),
  ...(
    [['env.shrub.juniper', 0], ['env.shrub.juniper', 1], ['env.shrub.sagebrush', 0], ['env.shrub.sagebrush', 1], ['env.cactus.barrel', 0], ['env.cactus.barrel', 1], ['env.rock.boulder_shard', 0], ['env.rock.boulder_shard', 1], ['env.rock.boulder_shard', 2], ['env.rock.sandstone', 0], ['env.rock.sandstone', 1]] as const
  ).map(([m, v], i): [string, number, number, number, number] => [m, v, 39 + i * 2.4, -84.5, i * 0.9]),
  ...(
    [['env.broadleaf.birch', 0], ['env.broadleaf.olive', 0], ['env.conifer.mountain_pine', 0], ['env.conifer.larch', 0], ['env.conifer.cypress', 0], ['env.broadleaf.birch', 1], ['env.broadleaf.olive', 1], ['env.conifer.mountain_pine', 1], ['env.conifer.larch', 1], ['env.conifer.cypress', 1]] as const
  ).map(([m, v], i): [string, number, number, number, number] => [m, v, 39 + (i % 5) * 6 + (i >= 5 ? 3 : 0), i < 5 ? -77 : -69, i * 1.1]),
  ['env.cliff.sandstone', 0, 39, -48, 0],
  ['env.cliff.sandstone', 1, 47, -48, 0],
  ['env.cliff.crag', 0, 55, -48, 0],
  ['env.cliff.crag', 1, 63, -48, 0],
];

/**
 * Environment Phase 5's additions, every look, between Phase 4's trees and its cliffs (inside the lab's bounds, so the
 * shadow map's extent and the visual baseline don't change): the jungle set (the jungle tree, the tree fern,
 * the elephant ear) and the spruce's alpine look; then the nature swap's Dead Tree, sandstone shard and Sandstone
 * Spires. Views: jungle, spires.
 */
const LINEUP5: [string, number, number, number, number][] = [
  ['env.shrub.elephant_ear', 0, 41, -62, 0.4],
  ['env.shrub.elephant_ear', 1, 44, -62, 1.9],
  ['env.fern.tree_fern', 0, 48, -61, 0.3],
  ['env.fern.tree_fern', 1, 54, -61, 2.2],
  ['env.broadleaf.jungle', 0, 43, -56, 0.6],
  ['env.broadleaf.jungle', 1, 57, -56, 2.6],
  ['env.conifer.spruce', 2, 61, -62, 1.2],
  // The nature swap (2026-11-18): the Dead Tree, both looks.
  ['env.broadleaf.dead', 0, 64, -57, 0.8],
  ['env.broadleaf.dead', 1, 66, -61, 2.4],
  // The nature swap's last batch (2026-11-19): the Shard Boulder's sandstone look and the Sandstone Spires, both looks.
  ['env.rock.boulder_shard', 3, 68, -57, 1.3],
  ['env.rock.sandstone_spires', 0, 24, -62, 0],
  ['env.rock.sandstone_spires', 1, 24, -46, 0.4],
];

/**
 * The retired Meshy plants (owner, 2026-12-13: "retire the trees, make in house banana plant"): each beside the species
 * it plays as (editor/natureSwap.ts, at the swap's size), the Meshy one in the "before" set; the Banana Plant's three
 * looks. Between the first lineup's camera and the second's (behind the first's views, so the baseline doesn't change).
 * [species, variant index, the old prop, x, z, yaw, size factor]. Views: meshy-trees, meshy-banana.
 */
const LINEUP6: [string, number, string, number, number, number, number][] = [
  ['env.broadleaf.oak', 0, 'prop.mn_oak', -14, -36, 0.3, 0.8],
  ['env.broadleaf.birch', 0, 'prop.mn_birch', -4, -36, 1.1, 0.9],
  ['env.conifer.spruce', 0, 'prop.mn_fir', 4, -36, 2.0, 0.98],
  ['env.palm.banana', 0, 'prop.mn_banana', 11, -38, 0.6, 1],
  ['env.palm.banana', 1, 'prop.mn_banana', 15, -38, 2.2, 1],
  ['env.palm.banana', 2, 'prop.mn_banana', 19, -38, 4.1, 1],
];

const EYE = 1.7;

interface LabState {
  ready: boolean;
  view: string;
  stats: () => unknown;
  set: (o: { lod?: number | null; wireframe?: boolean; colliders?: boolean; wind?: boolean; tier?: string; rows?: 'both' | 'new' | 'old'; view?: string }) => Promise<void>;
  frames: () => number;
  /** The scene and its shadow generator (tests and debugging). */
  scene: Scene;
  shadows: ShadowGenerator;
}

export async function openEnvLab(engine: AbstractEngine, canvas: HTMLCanvasElement, rendererKind: string): Promise<void> {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.62, 0.72, 0.82, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0035;
  scene.fogColor = new Color3(0.66, 0.74, 0.82);
  scene.ambientColor = new Color3(0.25, 0.27, 0.3);
  const camera = new UniversalCamera('cam', new Vector3(0, EYE, -16), scene);
  camera.minZ = 0.05;
  camera.maxZ = 1500;
  camera.fov = 1.2;
  camera.speed = 0.6;
  camera.setTarget(new Vector3(0, EYE, 10));
  camera.attachControl(canvas, true);
  camera.keysUp.push(87);
  camera.keysDown.push(83);
  camera.keysLeft.push(65);
  camera.keysRight.push(68);
  const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.1), scene);
  hemi.intensity = 0.75;
  hemi.groundColor = new Color3(0.32, 0.3, 0.24);
  // From the front right, so shadows fall toward the viewer's left and the faces we look at are lit.
  const sun = new DirectionalLight('sun', new Vector3(-0.55, -0.7, 0.45), scene);
  sun.position = new Vector3(80, 110, -70);
  sun.intensity = 2.4;
  sun.diffuse = new Color3(1, 0.96, 0.88);
  const shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.001;
  shadows.normalBias = 0.02;
  shadows.darkness = 0.15;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 400;
  sun.autoCalcShadowZBounds = true;
  try {
    const dome = new PhotoDome('sky', versioned(`${import.meta.env.BASE_URL}skies/clear.jpg`), { resolution: 32, size: 1200 }, scene);
    dome.mesh.isPickable = false;
  } catch {
    // No sky picture: the clear colour stands in.
  }
  const ground = CreateGround('ground', { width: 600, height: 600, subdivisions: 2 }, scene);
  const gm = new PBRMaterial('ground_mat', scene);
  gm.albedoColor = new Color3(0.23, 0.26, 0.14);
  gm.metallic = 0;
  gm.roughness = 1;
  ground.material = gm;
  ground.receiveShadows = true;
  ground.isPickable = false;

  // ---------------------------------------------------------------- the lineup

  const entities: PropEntity[] = [];
  const oldEntities: PropEntity[] = [];
  const ent = (id: string, model: string, pos: [number, number, number], variant?: number, yaw = 0, scale = 1): PropEntity => ({ id, kind: 'prop', model, position: pos, yaw, scale, solid: true, tint: null, ...(variant !== undefined ? { variant } : {}) }) as PropEntity;
  for (const [i, [model, variant, old, x, z]] of LINEUP.entries()) {
    if (model === 'env.flower.meadow') {
      // A few plants of each colour; the old flower as one piece (Kenney had no white one).
      for (let k = 0; k < 5; k++) entities.push(ent(`flower_${i}_${k}`, model, [x + ((k % 3) - 1) * 0.3, 0, z + Math.floor(k / 3) * 0.32 + (k % 2) * 0.08], variant, k * 2.1, 0.9 + (k % 3) * 0.12));
      if (old) oldEntities.push(ent(`old_${i}`, old, [x + BEFORE_X, 0, z]));
      continue;
    }
    if (model === 'env.water.eelgrass') {
      // A small bed of clumps (as the plants brush grows it); the old eelgrass as one piece.
      for (let k = 0; k < 4; k++) entities.push(ent(`eelgrass_${i}_${k}`, model, [x + ((k % 2) - 0.5) * 0.42, 0, z + Math.floor(k / 2) * 0.38], variant, k * 1.9, 0.9 + (k % 3) * 0.15));
      oldEntities.push(ent(`old_${i}`, old, [x + BEFORE_X, 0, z]));
      continue;
    }
    if (model === 'env.grass.clump') {
      // Grass as a small patch of clumps; the old tuft as one piece.
      for (let k = 0; k < 30; k++) entities.push(ent(`grass_${i}_${k}`, model, [x + ((k % 5) - 2) * 0.28, 0, z + Math.floor(k / 5) * 0.3], variant, k * 1.3, 0.9 + (k % 3) * 0.15));
      oldEntities.push(ent(`old_${i}`, old, [x + BEFORE_X, 0, z + 0.6]));
      continue;
    }
    entities.push(ent(`lineup_${i}`, model, [x, 0, z], variant));
    oldEntities.push(ent(`old_${i}`, old, [x + BEFORE_X, 0, z]));
  }
  for (const [i, [model, variant, old, x, z, yaw]] of LINEUP2.entries()) {
    entities.push(ent(`lineup2_${i}`, model, [x, 0, z], variant, yaw));
    oldEntities.push(ent(`old2_${i}`, old, [x + BEFORE_X, 0, z], undefined, yaw));
  }
  for (const [i, [model, variant, x, z, yaw]] of LINEUP4.entries()) entities.push(ent(`lineup4_${i}`, model, [x, 0, z], variant, yaw));
  for (const [i, [model, variant, x, z, yaw]] of LINEUP5.entries()) entities.push(ent(`lineup5_${i}`, model, [x, 0, z], variant, yaw));
  for (const [i, [model, variant, old, x, z, yaw, k]] of LINEUP6.entries()) {
    entities.push(ent(`lineup6_${i}`, model, [x, 0, z], variant, yaw, k));
    oldEntities.push(ent(`old6_${i}`, old, [x + BEFORE_X, 0, z], undefined, yaw));
  }
  // A cliff wall of four panels side by side (the seams), the old cliff pieces in the "before" set.
  for (let k = 0; k < 4; k++) {
    entities.push(ent(`wall_${k}`, 'env.cliff.face', [-12 + k * 8, 0, 30], k % 2));
    for (let j = 0; j < 2; j++) oldEntities.push(ent(`old_wall_${k}_${j}`, 'prop.cliff', [-14 + k * 8 + j * 4 + BEFORE_X, 0, 30]));
  }
  // Distance rows: oaks, pines and boulders going back from 10 to 170 m (levels of detail, the far stand-in).
  for (const [i, d] of [10, 25, 40, 60, 85, 110, 140, 170].entries()) {
    entities.push(ent(`row_oak_${i}`, 'env.broadleaf.oak', [-46, 0, d], 0, i));
    entities.push(ent(`row_pine_${i}`, 'env.conifer.pine_tall', [-36, 0, d], 0, i));
    entities.push(ent(`row_rock_${i}`, 'env.rock.boulder_angular', [-29, 0, d], 1, i));
  }

  const env = new EnvironmentVisuals(scene, 'high');
  // Browser tests (?test=1) see a still picture: no wind.
  const still = new URLSearchParams(location.search).has('test');
  if (still) env.materials.setWind(0);
  await env.setPlacements(entities, null);
  await fadeStrip(scene, env.materials);
  const library = new ModelLibrary(scene);
  const oldNodes = oldEntities.map((e) => createPropNode(scene, library, e, `old_${e.id}`, true, false, null));

  // Shadows from everything near, onto everything.
  const casters = () => {
    const list = shadows.getShadowMap()!.renderList!;
    list.length = 0;
    for (const m of scene.meshes) {
      if (m === ground || !m.isEnabled() || m.name === 'sky' || m.name.startsWith('env_collider') || (m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow) continue;
      if (m.getTotalVertices() > 0) list.push(m);
      m.receiveShadows = true;
    }
  };

  // ---------------------------------------------------------------- colliders

  await initPhysics();
  const doc: MapDocument = { ...newMapDocument('Environment lab'), entities } as MapDocument;
  let colliderLines: LinesMesh | null = null;
  const showColliders = (on: boolean) => {
    colliderLines?.dispose();
    colliderLines = null;
    if (!on) return;
    const physics = new PhysicsWorld([], null, environmentShapes(doc));
    const r = physics.world.debugRender();
    const lines: Vector3[][] = [];
    for (let i = 0; i < r.vertices.length; i += 6) lines.push([new Vector3(r.vertices[i]!, r.vertices[i + 1]!, r.vertices[i + 2]!), new Vector3(r.vertices[i + 3]!, r.vertices[i + 4]!, r.vertices[i + 5]!)]);
    colliderLines = CreateLineSystem('env_colliders', { lines }, scene);
    colliderLines.color = new Color3(1, 0.25, 0.2);
    colliderLines.isPickable = false;
    physics.free();
  };

  // ---------------------------------------------------------------- views

  /** Camera position and target per view; each "before-…" view frames the old set exactly as its view frames the new. */
  const base: Record<string, [[number, number, number], [number, number, number]]> = {
    lineup: [[0, EYE, -20], [0, 3, 4]],
    trees: [[0, EYE, -12], [0, 4.5, 4]],
    small: [[0, EYE, -11], [-1, 0.6, -4]],
    plants: [[-4.6, EYE, -8.2], [-4.2, 0.5, -4]],
    rocks: [[3.2, EYE, -8.6], [3.1, 0.6, -4]],
    ground: [[3, EYE, -10], [3, 0.1, -6.6]],
    cliffs: [[2, EYE, 15], [4, 4, 30]],
    trees2: [[0, EYE, -96], [0, 4.2, -72]],
    small2: [[0, EYE, -94], [0, 0.9, -84]],
    palms: [[-3, EYE, -90], [-2, 3.8, -78]],
  };
  const VIEWS: Record<string, [Vector3, Vector3]> = {};
  for (const [k, [p, t]] of Object.entries(base)) {
    VIEWS[k] = [new Vector3(...p), new Vector3(...t)];
    VIEWS[`before-${k}`] = [new Vector3(p[0] + BEFORE_X, p[1], p[2]), new Vector3(t[0] + BEFORE_X, t[1], t[2])];
  }
  // Environment Phase 4's lineup (no "before" set: these are new species).
  VIEWS.variety = [new Vector3(51, EYE, -100), new Vector3(51, 3.2, -72)];
  VIEWS['variety-small'] = [new Vector3(51, EYE, -95), new Vector3(51, 0.4, -86)];
  VIEWS['variety-cliffs'] = [new Vector3(51, EYE, -65), new Vector3(51, 4.5, -48)];
  VIEWS.jungle = [new Vector3(51, EYE, -67), new Vector3(51, 4, -56)];
  VIEWS.spires = [new Vector3(24, EYE, -84), new Vector3(24, 4, -62)];
  VIEWS['meshy-trees'] = [new Vector3(-5, EYE, -54), new Vector3(-5, 4, -36)];
  VIEWS['meshy-banana'] = [new Vector3(15, EYE, -45), new Vector3(15, 1.4, -38)];
  for (const k of ['meshy-trees', 'meshy-banana']) VIEWS[`before-${k}`] = [VIEWS[k]![0].add(new Vector3(BEFORE_X, 0, 0)), VIEWS[k]![1].add(new Vector3(BEFORE_X, 0, 0))];
  VIEWS['lod-row'] = [new Vector3(-40, EYE, -4), new Vector3(-40, 3, 60)];
  VIEWS.overview = [new Vector3(-30, 28, -45), new Vector3(0, 0, 20)];
  // The ground's grass fading at its range (fadeStrip): standing at the strip's near end, looking along it.
  VIEWS.fade = [new Vector3(-69, EYE, -14), new Vector3(-69, 0.2, 30)];

  // ---------------------------------------------------------------- panel

  const panel = document.createElement('div');
  panel.id = 'envlab-panel';
  panel.style.cssText = 'position:fixed;left:8px;top:8px;width:300px;background:rgba(18,21,26,.88);padding:10px 12px;font:12px/1.45 system-ui;color:#e6e6e6;border-radius:6px;z-index:10';
  const opt = (id: string, label: string, values: string[]) => `<label style="display:block;margin:3px 0">${label} <select id="${id}">${values.map((v) => `<option>${v}</option>`).join('')}</select></label>`;
  const chk = (id: string, label: string, on = false) => `<label style="display:block;margin:3px 0"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;
  panel.innerHTML = `<b style="font-size:13px">Environment lab</b> <span style="color:#9ab">${rendererKind} · eye height ${EYE} m</span>
${opt('el-view', 'View', Object.keys(VIEWS))}
${opt('el-lod', 'Level of detail', ['auto', '0', '1', '2', '3'])}
${opt('el-tier', 'Tier', ['high', 'medium', 'low'])}
${opt('el-rows', 'Show', ['both', 'new', 'old'])}
${chk('el-wire', 'Wireframe')}${chk('el-coll', 'Colliders')}${chk('el-wind', 'Wind', !still)}
<div id="el-stats" style="margin-top:6px;color:#9ab;white-space:pre"></div>
<div style="color:#789;margin-top:4px">WASD + drag to look · species: ${ENV_RENDER.map((s) => s.id.slice(4)).join(', ')}</div>`;
  document.body.append(panel);
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  const state: LabState = {
    ready: false,
    view: 'lineup',
    stats: () => ({ env: env.stats(), draws: (engine as unknown as { _drawCalls?: { current: number } })._drawCalls?.current ?? null, meshes: scene.getActiveMeshes().length }),
    frames: () => frames,
    scene,
    shadows,
    set: async (o) => {
      if (o.lod !== undefined) env.forceLevel(o.lod);
      if (o.wireframe !== undefined) {
        env.materials.setWireframe(o.wireframe);
        for (const n of oldNodes) for (const m of n.getChildMeshes()) if (m.material) m.material.wireframe = o.wireframe;
      }
      if (o.colliders !== undefined) showColliders(o.colliders);
      if (o.wind !== undefined) env.materials.setWind(o.wind ? env.currentTier.wind || 1 : 0);
      if (o.tier !== undefined) env.setTier(o.tier);
      if (o.rows !== undefined) {
        for (const n of oldNodes) n.setEnabled(o.rows !== 'new');
        for (const m of scene.meshes) if (m.name.startsWith('env_') && !m.name.startsWith('env_tpl') && m.name !== 'env_colliders') m.isVisible = o.rows !== 'old';
      }
      if (o.view && VIEWS[o.view]) {
        state.view = o.view;
        $<HTMLSelectElement>('el-view').value = o.view;
        const [p, t] = VIEWS[o.view]!;
        camera.position.copyFrom(p);
        camera.setTarget(t);
      }
      env.update(camera.position);
      casters();
    },
  };
  $('el-view').onchange = () => void state.set({ view: $<HTMLSelectElement>('el-view').value });
  $('el-lod').onchange = () => {
    const v = $<HTMLSelectElement>('el-lod').value;
    void state.set({ lod: v === 'auto' ? null : Number(v) });
  };
  $('el-tier').onchange = () => void state.set({ tier: $<HTMLSelectElement>('el-tier').value });
  $('el-rows').onchange = () => void state.set({ rows: $<HTMLSelectElement>('el-rows').value as 'both' });
  $('el-wire').onchange = () => void state.set({ wireframe: $<HTMLInputElement>('el-wire').checked });
  $('el-coll').onchange = () => void state.set({ colliders: $<HTMLInputElement>('el-coll').checked });
  $('el-wind').onchange = () => void state.set({ wind: $<HTMLInputElement>('el-wind').checked });

  // Wait for the old pieces' models, then draw.
  await Promise.all(oldNodes.map((n) => new Promise<void>((done) => {
    const t0 = performance.now();
    const check = () => (n.getChildMeshes().length || performance.now() - t0 > 8000 ? done() : setTimeout(check, 50));
    check();
  })));
  const view = new URLSearchParams(location.search).get('view');
  await state.set({ view: view && VIEWS[view] ? view : 'lineup' });
  let frames = 0;
  let statsAt = 0;
  scene.onAfterRenderObservable.add(() => {
    frames++;
    env.update(camera.position);
    if (performance.now() - statsAt > 500) {
      statsAt = performance.now();
      const s = env.stats();
      $('el-stats').textContent = `copies ${s.copies} · batches ${s.drawnBatches}/${s.batches}\nper level ${s.perLevel.join(' / ')}\nenv triangles ${s.triangles}\nactive meshes ${scene.getActiveMeshes().length}`;
    }
  });
  window.addEventListener('resize', () => engine.resize());
  engine.runRenderLoop(() => scene.render());
  await scene.whenReadyAsync();
  casters();
  state.ready = true;
  (window as unknown as { __envlab: LabState }).__envlab = state;
}

/**
 * The ground's grass fading out at its range, as a match draws it (foliage.ts with the fade material; docs/LOOK.md,
 * "Grass that fades"): 2,400 clumps in a strip 6 m wide and 100 m long west of everything else (the `fade` view looks
 * along it; from the other views it is past its 50 m range, so nothing of it is drawn there). Also puts the fade's
 * shader on the lab's WebGL2 and WebGPU checks.
 */
async function fadeStrip(scene: Scene, materials: EnvMaterials): Promise<void> {
  const file = envModelFile('env.grass.clump');
  if (!file) return;
  const level = (await loadEnvModel(scene, file)).levels[0];
  if (!level) return;
  const n = 2400;
  const matrices = new Float32Array(n * 16);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const m = new Matrix();
  for (let i = 0; i < n; i++) {
    Matrix.RotationYToRef(rnd() * Math.PI * 2, m);
    m.setTranslationFromFloats(-72 + rnd() * 6, 0, -8 + rnd() * 100);
    m.copyToArray(matrices, i * 16);
  }
  // A Medium-like setting: full near, 35 % left at its 50 m range, none past it.
  const fades = fadeData(n, { range: 50, density: 1, far: 0.35 });
  level.parts.forEach((part, i) => {
    const mesh = partMesh(scene, `fadestrip_${i}`, part, materials, [], true);
    mesh.setEnabled(true);
    mesh.thinInstanceSetBuffer('matrix', matrices, 16, true);
    mesh.thinInstanceSetBuffer(ENV_FADE_KIND, fades, 4, true);
    mesh.thinInstanceRefreshBoundingInfo(false);
  });
}

import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { Scene } from '@babylonjs/core/scene';
import type { LastingFx, LastingPlace } from './lastingFx.ts';
import { ringPlace } from './fireFx.ts';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Observer } from '@babylonjs/core/Misc/observable';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Mesh as MeshClass, type Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { SMOKE, STATUS_BURN, STATUS_CHILL, STATUS_FROZEN, STATUS_POISON, STATUS_SLOW, ZONE_KINDS, type ProjectileVisual, type SmokeCloud, type Vec3, type ZoneSnapshot } from '@tiletrigger/shared';
import { indicator, reduceFlashing } from './reduceFlashing.ts';
import { perfOn } from './perfSwitches.ts';
import { hidesShading } from './shadingVeil.ts';
import { mapLight, smokeTexture } from './smokeTexture.ts';
import type { SplatLook, Splats } from './splatDecals.ts';
import type { PatchFires } from './patchFire.ts';
import { ignitionPoint } from './fireSpread.ts';
import { cloudSwell } from './chemBurst.ts';
import { cloudReady } from './cloudShadows.ts';
import { buildOrb } from './empFx.ts';
import { FOAM_COLOR } from './foamWall.ts';

/**
 * Looks for the extended arsenal, all built from simple shapes and glowing
 * materials: projectiles (bubbles, goo, discs, nails, swarm missiles…),
 * ground hazards (fire, oil, toxic clouds, goo, singularities), beams,
 * chain lightning and status auras on characters.
 */

const materials = new WeakMap<Scene, Map<string, StandardMaterial>>();

/** Shared material per look (never disposed by effects). */
function mat(scene: Scene, hex: string, emissive = 0, alpha = 1): StandardMaterial {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, (byKey = new Map()));
  const key = `${hex}|${emissive}|${alpha}`;
  let m = byKey.get(key);
  if (!m) {
    m = new StandardMaterial(`arsenal_${key}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.2, 0.2, 0.2);
    if (emissive) m.emissiveColor = Color3.FromHexString(hex).scale(emissive);
    if (alpha < 1) {
      m.alpha = alpha;
      m.backFaceCulling = false;
    }
    // WARM-CLOUD-2: made mid-match (a throwable's first look): the cloud shadow at once.
    cloudReady(m);
    byKey.set(key, m);
  }
  return m;
}

/**
 * An energy round's material, as the hitscan beams' (createBeam): unlit, its own colour, see-through by `alpha`. Shared
 * per colour; its colour is steady (nothing here pulses), under full white so High's bloom leaves it a soft glow.
 */
function beamMat(scene: Scene, hex: string, alpha: number): StandardMaterial {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, (byKey = new Map()));
  const key = `beam|${hex}|${alpha}`;
  let m = byKey.get(key);
  if (!m) {
    m = new StandardMaterial(`arsenal_${key}`, scene);
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = Color3.FromHexString(hex);
    m.disableLighting = true;
    if (alpha < 1) {
      m.alpha = alpha;
      m.backFaceCulling = false;
    }
    byKey.set(key, m);
  }
  return m;
}

/**
 * The rounds a stream fires many of (goo blobs; acid bubbles) as GPU instances of
 * one sphere per look and scene, instead of a sphere built for every round: no vertices made or freed per shot, and one
 * draw for all of a look's rounds in view. `?perfoff=streamfx`: a sphere each, as before.
 */
const SHARED_SHAPES = perfOn('streamfx');
const shapes = new WeakMap<Scene, Map<string, Mesh>>();

/** A copy (an instance) of the scene's shared sphere for `key`, under `node`. */
function sharedShape(scene: Scene, node: TransformNode, key: string, diameter: number, segments: number, material: StandardMaterial): InstancedMesh {
  let byKey = shapes.get(scene);
  if (!byKey) shapes.set(scene, (byKey = new Map()));
  let base = byKey.get(key);
  if (!base || base.isDisposed()) {
    base = CreateSphere(`arsenalShape_${key}`, { diameter, segments }, scene);
    base.material = material;
    base.isPickable = false;
    // The source itself is never seen (scaled to nothing) but always drawn, so its copies are.
    base.alwaysSelectAsActiveMesh = true;
    base.scaling.setAll(0);
    byKey.set(key, base);
  }
  const m = base.createInstance(`${key}I`);
  m.isPickable = false;
  // (Its own size: the source's is 0.)
  m.scaling.setAll(1);
  m.parent = node;
  return m;
}

const BUILD = { sphere: CreateSphere, cylinder: CreateCylinder, torus: CreateTorus, box: CreateBox };
type ShapeOf<K extends keyof typeof BUILD> = NonNullable<Parameters<(typeof BUILD)[K]>[1]>;
const kept = new WeakMap<Scene, Map<string, Mesh>>();

/**
 * A part of a shot, drawing with the scene's one shape of its kind and size: made for the first shot, kept hidden, and
 * gone with the match (docs/perf/2026-12-28-stj-lasting: every shot computed its shapes anew). A mesh of its own, not an
 * instance, so it draws with the same shader as before. `?perfoff=shotshapes`: a shape for every shot.
 */
function keptShape<K extends keyof typeof BUILD>(scene: Scene, kind: K, name: string, o: ShapeOf<K>): Mesh {
  const build = BUILD[kind] as (name: string, o: ShapeOf<K>, scene: Scene) => Mesh;
  if (!perfOn('shotshapes')) return build(name, o, scene);
  let byKey = kept.get(scene);
  if (!byKey) kept.set(scene, (byKey = new Map()));
  const key = `${kind} ${JSON.stringify(o)}`;
  let shape = byKey.get(key);
  if (!shape || shape.isDisposed()) {
    shape = build(`shotShape_${key}`, o, scene);
    shape.setEnabled(false);
    shape.isPickable = false;
    byKey.set(key, shape);
  }
  return shapeCopy(name, shape, scene);
}

/** Projectile looks this module draws; others are drawn by the view. */
/** How far a sheep's body sits above its position: its legs (0.24 m, centred 0.28 below the fleece) end at the ground. */
export const SHEEP_LIFT = 0.4;

export const ARSENAL_LOOKS: ReadonlySet<ProjectileVisual> = new Set(['pulse', 'pulseWide', 'foam', 'bubble', 'goo', 'oil', 'disc', 'nail', 'flare', 'swarm', 'vortex', 'shard', 'sticky', 'molotov', 'gas', 'bolt', 'holy', 'banana', 'sheep', 'bomblet', 'bomb', 'sandbag', 'spear', 'dynamite', 'flareShot', 'arrow', 'blasterBolt', 'stinger', 'slime', 'voltBolt']);

/** `bare`: a Swarm Launcher's rocket, whose flame is drawn with all the others' (swarmFx.ts): none of its own. */
export function createArsenalProjectile(scene: Scene, id: number, look: ProjectileVisual, bare = false): TransformNode {
  const node = new TransformNode(`proj_${id}`, scene);
  const add = (m: Mesh) => {
    m.parent = node;
    m.isPickable = false;
    return m;
  };
  const part = <K extends keyof typeof BUILD>(kind: K, name: string, o: ShapeOf<K>): Mesh => add(keptShape(scene, kind, name, o));
  switch (look) {
    case 'bubble': {
      if (SHARED_SHAPES) {
        sharedShape(scene, node, 'bubble', 0.55, 10, mat(scene, '#7dff6a', 0.5, 0.45));
        sharedShape(scene, node, 'bubbleCore', 0.18, 6, mat(scene, '#c8ff40', 1)).position.set(0.1, 0.1, 0);
        break;
      }
      add(CreateSphere(`bubble_${id}`, { diameter: 0.55, segments: 10 }, scene)).material = mat(scene, '#7dff6a', 0.5, 0.45);
      const core = add(CreateSphere(`bubbleCore_${id}`, { diameter: 0.18, segments: 6 }, scene));
      core.material = mat(scene, '#c8ff40', 1);
      core.position.set(0.1, 0.1, 0);
      break;
    }
    case 'goo':
      if (SHARED_SHAPES) sharedShape(scene, node, 'goo', 0.28, 8, mat(scene, '#ff5ac8', 0.5));
      else add(CreateSphere(`goo_${id}`, { diameter: 0.28, segments: 8 }, scene)).material = mat(scene, '#ff5ac8', 0.5);
      break;
    case 'pulse':
    case 'pulseWide':
      buildOrb(scene, node, id, look === 'pulseWide');
      break;
    case 'foam': {
      // The Barrier Foam Cannon's glob: a lumpy off-white clot, its lumps to every side (whoever fired it sees it from
      // behind, where blobs strung out along its way line up into a knob), a last drop trailing.
      const foam = mat(scene, FOAM_COLOR);
      for (const [i, d, x, y, z] of [[0, 0.27, 0, 0, 0], [1, 0.19, 0.1, 0.05, -0.05], [2, 0.2, -0.1, 0.03, -0.03], [3, 0.17, 0.03, -0.1, -0.06], [4, 0.13, -0.05, 0.11, -0.08], [5, 0.08, 0.04, 0.02, -0.3]] as const) {
        const blob = part('sphere', `foamGlob_${id}_${i}`, { diameter: d, segments: 8 });
        blob.material = foam;
        blob.position.set(x, y, z);
        blob.scaling.set(1, 0.9, 1.15);
      }
      break;
    }
    case 'oil':
      part('sphere', `oil_${id}`, { diameter: 0.26, segments: 8 }).material = mat(scene, '#2a2218', 0.05);
      break;
    case 'disc': {
      const d = part('cylinder', `disc_${id}`, { diameter: 0.5, height: 0.08, tessellation: 18 });
      d.material = mat(scene, '#7ad6ff', 0.9);
      part('torus', `discRim_${id}`, { diameter: 0.52, thickness: 0.05, tessellation: 18 }).material = mat(scene, '#e8f8ff', 1);
      break;
    }
    case 'spear': {
      // Shaft and head along the flight (the node turns to face where it's going).
      const shaft = part('cylinder', `spear_${id}`, { diameter: 0.035, height: 1.5, tessellation: 6 });
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = -0.45;
      shaft.material = mat(scene, '#8a6238');
      const head = part('cylinder', `spearHead_${id}`, { diameterTop: 0, diameterBottom: 0.07, height: 0.24, tessellation: 4 });
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.4;
      head.material = mat(scene, '#a7adb4', 0.1);
      break;
    }
    case 'arrow': {
      // The Crossbow's bolt: a dark shaft along the flight, a steel head in front, three pale vanes at the back.
      const shaft = part('cylinder', `arrow_${id}`, { diameter: 0.018, height: 0.42, tessellation: 5 });
      shaft.rotation.x = Math.PI / 2;
      shaft.material = mat(scene, '#5a3d24');
      const head = part('cylinder', `arrowHead_${id}`, { diameterTop: 0, diameterBottom: 0.04, height: 0.08, tessellation: 4 });
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.25;
      head.material = mat(scene, '#b4bac2', 0.1);
      for (let i = 0; i < 3; i++) {
        const vane = part('box', `arrowVane_${id}_${i}`, { width: 0.002, height: 0.035, depth: 0.09 });
        vane.position.z = -0.17;
        vane.rotation.z = (i * 2 * Math.PI) / 3;
        vane.material = mat(scene, '#e8e2d0');
      }
      break;
    }
    case 'slime':
      // The Heart Taser's slime before its model loads (view.ts slimeProjectile): a soft pink blob.
      part('sphere', `slime_${id}`, { diameter: 0.16, segments: 6 }).material = mat(scene, '#ff8fc8', 0.25);
      break;
    case 'stinger': {
      // The Hornet's dart: a yellow body banded black, a dark point in front.
      const body = part('cylinder', `stinger_${id}`, { diameter: 0.05, height: 0.14, tessellation: 6 });
      body.rotation.x = Math.PI / 2;
      body.material = mat(scene, '#ffd23a', 0.35);
      const band = part('cylinder', `stingerBand_${id}`, { diameter: 0.054, height: 0.03, tessellation: 6 });
      band.rotation.x = Math.PI / 2;
      band.material = mat(scene, '#1c1a14');
      const tip = part('cylinder', `stingerTip_${id}`, { diameterTop: 0, diameterBottom: 0.05, height: 0.07, tessellation: 6 });
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.1;
      tip.material = mat(scene, '#1c1a14');
      break;
    }
    case 'blasterBolt':
    case 'voltBolt': {
      // The Stormvolt's lightning bolt is the same streak, electric cyan (its tracer #7fe6ff), steady like the beams.
      const [outer, inner, head] = look === 'voltBolt' ? ['#2fc8ff', '#d4f6ff', '#7fe6ff'] : ['#ff7a12', '#ffc27a', '#ffa040'];
      // The Blaster X-42's round, in the energy beams' family (createBeam: unlit, steady, no flicker under Reduce
      // flashing), retinted the gun's orange: a long orange streak with a warm core and a round head, so it reads as
      // an orange bolt from behind (your own shots) as well as from the side. It used to be a short lit cylinder with
      // a pale core: from behind, a small pale-blue hexagon (owner, 2026-11-22: "wrong projectile look").
      const streak = part('cylinder', `blasterBolt_${id}`, { diameterTop: 0.05, diameterBottom: 0.02, height: 0.9, tessellation: 8 });
      streak.rotation.x = Math.PI / 2;
      streak.position.z = -0.4;
      streak.material = beamMat(scene, outer, 0.8);
      const core = part('cylinder', `blasterBoltCore_${id}`, { diameterTop: 0.024, diameterBottom: 0.008, height: 0.75, tessellation: 6 });
      core.rotation.x = Math.PI / 2;
      core.position.z = -0.33;
      core.material = beamMat(scene, inner, 1);
      // The streak grows out of the muzzle over its first 0.9 m (animateArsenalProjectile): never back into the gun or the eye.
      const tail = new TransformNode(`blasterBoltTail_${id}`, scene);
      tail.parent = node;
      tail.scaling.z = 0.05;
      streak.parent = tail;
      core.parent = tail;
      part('sphere', `blasterBoltHead_${id}`, { diameter: 0.075, segments: 8 }).material = beamMat(scene, head, 0.9);
      break;
    }
    case 'nail': {
      const n = part('cylinder', `nail_${id}`, { diameter: 0.03, height: 0.22, tessellation: 5 });
      n.rotation.x = Math.PI / 2;
      n.material = mat(scene, '#d8d8d8', 0.3);
      break;
    }
    case 'flare':
      part('sphere', `flare_${id}`, { diameter: 0.16, segments: 6 }).material = mat(scene, '#ff4a2a', 1.2);
      part('sphere', `flareHalo_${id}`, { diameter: 0.5, segments: 6 }).material = mat(scene, '#ff7a3a', 0.8, 0.3);
      break;
    case 'flareShot':
      // The Airstrike Flare's round: a hot core in a soft red halo, steady (Reduce flashing: it never pulses); the
      // pack's flame and smoke (view.ts, `fire.flare` and `smoke.flare`) and a few sparks come with it.
      part('sphere', `flareShot_${id}`, { diameter: 0.12, segments: 6 }).material = mat(scene, '#fff1c8', 1.4);
      part('sphere', `flareShotHalo_${id}`, { diameter: 0.55, segments: 6 }).material = mat(scene, '#ff3a1e', 0.9, 0.28);
      break;
    case 'swarm': {
      const body = part('cylinder', `swarm_${id}`, { diameter: 0.08, height: 0.32, tessellation: 8 });
      body.rotation.x = Math.PI / 2;
      body.material = mat(scene, '#d0d4c0');
      if (bare) break;
      const f = part('sphere', `swarmFlame_${id}`, { diameter: 0.14, segments: 6 });
      f.position.z = -0.2;
      f.scaling.z = 2;
      f.material = mat(scene, '#ffb347', 1);
      break;
    }
    case 'vortex':
      part('sphere', `vortex_${id}`, { diameter: 0.45, segments: 10 }).material = mat(scene, '#1a0830', 0.2);
      part('torus', `vortexRing_${id}`, { diameter: 0.75, thickness: 0.06, tessellation: 24 }).material = mat(scene, '#b07aff', 1.2);
      break;
    case 'shard':
      part('sphere', `shard_${id}`, { diameter: 0.09, segments: 4 }).material = mat(scene, '#ffcf6a', 1.2);
      break;
    case 'sticky': {
      part('sphere', `sticky_${id}`, { diameter: 0.2, segments: 8 }).material = mat(scene, '#5ad24a', 0.3);
      const l = part('sphere', `sticky_${id}_light`, { diameter: 0.07, segments: 6 });
      l.position.y = 0.1;
      l.material = mat(scene, '#ff3b3b', 1.2);
      break;
    }
    case 'dynamite': {
      // A red stick with a sparking fuse.
      const b = part('cylinder', `dynamite_${id}`, { diameter: 0.08, height: 0.28, tessellation: 8 });
      b.material = mat(scene, '#b3261e', 0.15);
      const fuse = part('cylinder', `dynamiteFuse_${id}`, { diameter: 0.012, height: 0.1, tessellation: 4 });
      fuse.position.y = 0.18;
      fuse.material = mat(scene, '#d9cfae');
      const spark = part('sphere', `dynamite_${id}_light`, { diameter: 0.06, segments: 4 });
      spark.position.y = 0.24;
      spark.material = mat(scene, '#ffd24a', 1.4);
      break;
    }
    case 'molotov': {
      const b = part('cylinder', `molotov_${id}`, { diameter: 0.1, height: 0.26, tessellation: 8 });
      b.material = mat(scene, '#7a5a2a', 0.1, 0.85);
      const f = part('sphere', `molotovRag_${id}`, { diameter: 0.1, segments: 6 });
      f.position.y = 0.17;
      f.material = mat(scene, '#ff8a2a', 1);
      break;
    }
    case 'gas': {
      const c = part('cylinder', `gas_${id}`, { diameter: 0.12, height: 0.24, tessellation: 10 });
      c.material = mat(scene, '#6a7a5a', 0.1);
      const band = part('cylinder', `gasBand_${id}`, { diameter: 0.125, height: 0.04, tessellation: 10 });
      band.material = mat(scene, '#c8ff40', 0.8);
      break;
    }
    case 'holy': {
      // A golden orb with a cross on top.
      part('sphere', `holy_${id}`, { diameter: 0.34, segments: 12 }).material = mat(scene, '#ffd24a', 0.6);
      const v = part('cylinder', `holyV_${id}`, { diameter: 0.04, height: 0.22, tessellation: 6 });
      v.position.y = 0.25;
      v.material = mat(scene, '#fff2b0', 0.8);
      const h = part('cylinder', `holyH_${id}`, { diameter: 0.04, height: 0.14, tessellation: 6 });
      h.position.y = 0.28;
      h.rotation.z = Math.PI / 2;
      h.material = mat(scene, '#fff2b0', 0.8);
      break;
    }
    case 'banana': {
      // A bunch of bombs that looks a lot like fruit.
      for (const [i, a] of [-0.5, 0, 0.5].entries()) {
        const b = part('cylinder', `banana_${id}_${i}`, { diameterTop: 0.03, diameterBottom: 0.08, height: 0.3, tessellation: 8 });
        b.rotation.z = a;
        b.position.x = a * 0.12;
        b.material = mat(scene, '#f5d33a', 0.2);
      }
      break;
    }
    case 'sheep': {
      // The sim keeps a walking sheep's position on the ground (match.ts, walk), so the body stands on its legs above
      // it: legs from the ground up to the fleece, not sunk half into the sand.
      const fleece = part('sphere', `sheep_${id}`, { diameter: 0.6, segments: 8 });
      fleece.position.y = SHEEP_LIFT;
      fleece.material = mat(scene, '#f4f2ea');
      const head = part('sphere', `sheepHead_${id}`, { diameter: 0.26, segments: 8 });
      head.position.set(0, SHEEP_LIFT + 0.12, 0.34);
      head.material = mat(scene, '#22201e');
      for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] as const) {
        const leg = part('cylinder', `sheepLeg_${id}_${x}_${z}`, { diameter: 0.06, height: 0.24, tessellation: 6 });
        leg.position.set(x, SHEEP_LIFT - 0.28, z);
        leg.material = mat(scene, '#22201e');
      }
      break;
    }
    case 'bomblet':
      part('sphere', `bomblet_${id}`, { diameter: 0.14, segments: 6 }).material = mat(scene, '#2a2d33', 0.1);
      break;
    case 'sandbag':
      part('cylinder', `sandbag_${id}`, { diameter: 0.32, height: 0.55, tessellation: 8 }).material = mat(scene, '#b39b6b');
      break;
    case 'bomb': {
      const b = part('cylinder', `bomb_${id}`, { diameterTop: 0.3, diameterBottom: 0.12, height: 0.7, tessellation: 10 });
      b.material = mat(scene, '#4a5340');
      const fin = part('cylinder', `bombFin_${id}`, { diameter: 0.34, height: 0.04, tessellation: 4 });
      fin.position.y = 0.36;
      fin.material = mat(scene, '#3a3f30');
      break;
    }
    case 'bolt':
    default:
      part('sphere', `bolt_${id}`, { diameter: 0.18, segments: 6 }).material = mat(scene, '#c69bff', 1);
  }
  return node;
}

/**
 * The yaw and pitch (Babylon's rotation.y and rotation.x, +Z forward) that turn a node's forward along `d`. Straight up
 * or down has no yaw of its own, so it keeps `prevYaw` and a bolt doesn't swing round as it passes the vertical.
 */
export function headingAngles(dx: number, dy: number, dz: number, prevYaw = 0): { yaw: number; pitch: number } {
  const flat = Math.hypot(dx, dz);
  return { yaw: flat > 1e-4 * Math.hypot(flat, dy) ? Math.atan2(dx, dz) : prevYaw, pitch: -Math.atan2(dy, flat) };
}

/** Turn `node` to face along `d`, as `headingAngles` says; false (untouched) when `d` is too small to mean a heading. */
export function pointAlong(node: TransformNode, d: Vector3): boolean {
  if (d.lengthSquared() <= 1e-6) return false;
  const { yaw, pitch } = headingAngles(d.x, d.y, d.z, node.rotation.y);
  node.rotationQuaternion = null;
  node.rotation.set(pitch, yaw, 0);
  return true;
}

/**
 * Per-frame motion for arsenal projectiles (spin, wobble, point along flight). A projectile that points along its
 * flight stays hidden until it has moved once: its first sample has no heading, and drawn then it showed sideways
 * (mesh default, world +Z) for a snapshot.
 */
export function animateArsenalProjectile(node: TransformNode, look: ProjectileVisual, now: number, moved: Vector3, born: number): void {
  const along = () => {
    const md = (node.metadata ??= {}) as { aimed?: boolean };
    if (pointAlong(node, moved)) {
      if (!md.aimed) {
        md.aimed = true;
        node.setEnabled(true);
      }
    } else if (!md.aimed) node.setEnabled(false);
  };
  switch (look) {
    case 'bubble':
      node.scaling.set(1 + Math.sin(now * 0.012) * 0.08, 1 + Math.cos(now * 0.014) * 0.08, 1);
      break;
    case 'disc':
      // Spinning in flight; turning slowly where it lies, waiting to be picked up.
      node.rotation.y += moved.lengthSquared() > 1e-6 ? 0.6 : 0.03;
      break;
    case 'vortex':
      node.rotation.y += 0.25;
      node.rotation.x = 0.4;
      break;
    case 'pulse':
    case 'pulseWide':
      // Its ring goes round it, slowly.
      node.rotation.y = (now - born) * 0.003;
      break;
    case 'foam': {
      along();
      // Soft: it wobbles as it flies, long and thin, then short and fat.
      const w = Math.sin((now - born) * 0.018) * 0.1;
      node.scaling.set(1 - w / 2, 1 - w / 2, 1 + w);
      break;
    }
    case 'blasterBolt':
    case 'voltBolt': {
      along();
      // Its streak as long as the way it has come, up to its own 0.9 m.
      const md = (node.metadata ??= {}) as { from?: Vector3 };
      md.from ??= node.position.clone();
      const tail = node.getChildren((c) => c.name.startsWith('blasterBoltTail_'), true)[0] as TransformNode | undefined;
      if (tail) tail.scaling.z = Math.max(0.05, Math.min(1, Vector3.Distance(md.from, node.position) / 0.9));
      break;
    }
    case 'nail':
    case 'arrow':
    case 'stinger':
    case 'swarm':
    // A spear points along its flight and keeps its last heading where it sticks.
    case 'spear':
      along();
      break;
    case 'sticky': {
      // Blinking (Reduce flashing: a gentle pulse, once a second at most).
      const light = node.getChildMeshes().find((m) => m.name.endsWith('_light'));
      if (light) {
        const blink = indicator(now / 1000, 1000 / 320);
        light.setEnabled(blink.on);
        light.visibility = blink.level;
      }
      break;
    }
    case 'molotov':
    case 'gas':
    case 'dynamite': {
      node.rotation.x += 0.2;
      const spark = node.getChildMeshes().find((m) => m.name.endsWith('_light'));
      spark?.scaling.setAll(0.6 + Math.abs(Math.sin(now * 0.05)) * 0.9);
      break;
    }
    case 'banana':
    case 'holy':
      node.rotation.x += 0.25;
      break;
    case 'sheep':
      // Faces the way it walks, with a bob in its step.
      const walking = moved.x * moved.x + moved.z * moved.z > 1e-6;
      if (walking) node.rotation.y = Math.atan2(moved.x, moved.z);
      // The sheep's own model plays its walk clip while it moves (models.ts keeps the clips on the model's root).
      const clips = node.getChildren((c) => !!(c.metadata as { clips?: unknown } | null)?.clips, true)[0]?.metadata?.clips as AnimationGroup[] | undefined;
      if (clips) {
        for (const g of clips) if (walking && !g.isPlaying) sheepWalks(g); else if (!walking && g.isPlaying) g.pause();
      } else node.rotation.z = Math.sin(now * 0.03) * 0.12;
      break;
    default:
      break;
  }
}

/**
 * A sheep walks on from the step it stood still in. Started anew its clip's playback was built again at every stop it made
 * (docs/perf/2026-12-28-stj-garbage). `?perfoff=sheepwalk`: from the first step, built each time.
 */
const sheepWalks = (g: AnimationGroup): void => void (perfOn('sheepwalk') ? g.play(true) : g.start(true));

interface ZoneMesh {
  /** Its key (its kind's spot): a burning patch's fire goes by it. */
  key?: string;
  root: TransformNode;
  kind: (typeof ZONE_KINDS)[number];
  radius: number;
  phase: number;
  /** Seconds left (smoke fades out over its last ones): counted down every frame, set again from the match. */
  left?: number;
  /** A smoke cloud's radius as the match last said (the drawn `radius` eases toward it every frame). */
  goal?: number;
  /** When it was last drawn (ms, performance.now). */
  at?: number;
  /** Its patch on the ground (oil, goo, a burn's scorch): a wrapped splat's id (splatDecals.ts), 0 for none. */
  splat?: number;
  /** The floor under a toxic cloud (where its area lies) or a singularity (where its portal opens), found once. */
  ground?: number;
  /** A smoke cloud's puffs: one mesh, a thin instance a puff (layPuffs writes them as Babylon's billboards were). */
  puffs?: Mesh;
  /** When this machine first drew it (ms, apply's clock): a toxic cloud swells in from its burst (chemBurst.ts). */
  born?: number;
  /** On the floor under it: a toxic cloud's rim (its reach), a singularity's dark shadow. */
  floorMark?: Mesh;
  /** Its puffs' matrices (16 floats a puff). */
  puffData?: Float32Array;
  /** The smoke's churn clock this frame (s): the puffs' breathing and turn. */
  t?: number;
}

/** A hint of where a patch caught counts this long (ms). */
const HINT_MS = 1500;

/** The splat a hazard leaves on what it lies on, by kind (content/vfx.json map.splats looks). */
const ZONE_SPLATS: Partial<Record<(typeof ZONE_KINDS)[number], SplatLook>> = { oil: 'oil', goo: 'goo', fire: 'scorch' };
/**
 * A patch's splat across (m) per metre of the hazard's radius: the splat's main blob reaches about 0.55 of its half
 * width (its droplets beyond), so the blob is about as wide as the hazard.
 */
export const ZONE_SPLAT_SIZE = 3.4;

/**
 * A smoke cloud's puffs in a cloud of radius 1 (x, y, z, size): soft camera-facing cards scattered through it (a
 * fixed scatter, the same for every cloud), a big one in the middle and more round it, so it reads as one billowing
 * mass with a ragged edge. Scaled each frame to the radius the match sends.
 */
export const SMOKE_PUFFS: readonly (readonly [number, number, number, number])[] = (() => {
  const out: [number, number, number, number][] = [[0, 0, 0, 1.7]];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 21; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.2 + 0.55 * Math.sqrt(rnd());
    out.push([Math.cos(a) * r, (rnd() - 0.4) * 0.6, Math.sin(a) * r, 1.0 + rnd() * 0.6]);
  }
  return out;
})();

const puffScratch = { local: new Matrix(), parent: new Matrix(), q: new Quaternion(), s: new Vector3(), p: new Vector3(), t: new Vector3() };

/**
 * The camera's turn undone (the inverse of its view's rotation), as Babylon's billboards use it: one a frame for
 * every puff (`smokePuffMatrix`). A right-handed scene's view is mirrored back first, as Babylon does.
 */
export function billboardTurn(camera: Camera, out: Matrix = new Matrix()): Matrix {
  const view = puffScratch.parent.copyFrom(camera.getViewMatrix());
  if (camera.getScene().useRightHandedSystem) view.multiplyToRef(Matrix.Scaling(1, 1, -1), view);
  view.setTranslationFromFloats(0, 0, 0);
  return view.invertToRef(out);
}

/**
 * Puff `i` of a smoke cloud (SMOKE_PUFFS) as a world matrix: what Babylon worked out for each puff when it was a
 * camera-facing plane (BILLBOARDMODE_ALL) parented to the cloud's root at `at` scaled `scale` (radius, squashed): its
 * own size, breath and spin, then the root's scale and place (a billboard keeps its parent's scale and place, not its
 * turn), then turned to face the camera (`turn`: billboardTurn). `t` is the cloud's churn clock (s).
 */
export function smokePuffMatrix(i: number, t: number, at: Vec3, scale: Vec3, turn: Matrix, out: Matrix): Matrix {
  const [x, y, z, size] = SMOKE_PUFFS[i]!;
  const { local, parent, q, s, p, t: keep } = puffScratch;
  const breath = 1 + Math.sin(t * 0.6 + i * 1.3) * 0.05;
  Quaternion.RotationYawPitchRollToRef(0, 0, (i % 2 ? 1 : -1) * t * 0.08 + i, q);
  Matrix.ComposeToRef(s.copyFromFloats(size * breath, size * breath, size * breath), q, p.copyFromFloats(x, y + SMOKE.rise, z), local);
  Matrix.ScalingToRef(scale.x, scale.y, scale.z, parent);
  parent.setTranslationFromFloats(at.x, at.y, at.z);
  local.multiplyToRef(parent, out);
  out.getTranslationToRef(keep);
  out.setTranslationFromFloats(0, 0, 0);
  out.multiplyToRef(turn, out);
  out.setTranslation(keep);
  return out;
}

/** How many puffs a smoke cloud is. */
export const SMOKE_PUFF_COUNT = SMOKE_PUFFS.length;

/**
 * The smoke's material: soft puffs in a steady mid grey (never white: no bright full-screen look when one fills the
 * view), unlit but as bright as the map's light, so it sits in a night map as in a day one. Seen from inside, the
 * scene's fog takes over (View.updateSmokeFog).
 */
function smokeMaterial(scene: Scene): StandardMaterial {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, (byKey = new Map()));
  let m = byKey.get('smoke');
  if (!m) {
    m = new StandardMaterial('arsenal_smoke', scene);
    const light = mapLight(scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString('#8a8e93').scale(light);
    m.diffuseTexture = smokeTexture(scene);
    m.useAlphaFromDiffuseTexture = true;
    m.backFaceCulling = false;
    // Drawn over each other in any order without cutting holes (soft cards, nothing behind them to hide).
    m.disableDepthWrite = true;
    byKey.set('smoke', hidesShading(m));
  }
  return m;
}

/**
 * A smoke cloud's radius and seconds left this frame, from the match's (`radius` 0: its last moment, keep the size):
 * the radius eased toward the match's (a tenth of a second behind it), the seconds counted down by the frame and
 * set again when the match's differ by more than their rounding.
 */
export function smoothSmoke(m: { radius: number; left?: number; goal?: number; at?: number }, radius: number, left: number, now: number): void {
  const dt = m.at === undefined ? 0 : Math.max(0, Math.min(0.1, (now - m.at) / 1000));
  m.at = now;
  if (radius > 0) m.goal = radius;
  if (m.goal !== undefined) m.radius = dt ? m.radius + (m.goal - m.radius) * (1 - Math.exp(-12 * dt)) : m.goal;
  m.left = m.left === undefined ? left : Math.max(0, m.left - dt);
  if (Math.abs(m.left - left) > 0.2) m.left = left;
}

/**
 * How a pack effect on a patch of ground (a goo puddle, a toxic area) is placed: as big as the zone (map.lasting's
 * scale is per metre of radius), as strong as the zone's fade. Reduce flashing: dimmer and slower (its bubbles drift,
 * its glow comes up gently; GROUND_CALM).
 */
export const GROUND_CALM = { level: 0.7, slow: 0.6 } as const;
export function groundPlace(radius: number, fade: number, calm = reduceFlashing()): LastingPlace {
  return { size: radius, level: fade * (calm ? GROUND_CALM.level : 1), ...(calm ? { slow: GROUND_CALM.slow } : {}) };
}

/** A singularity's portal stands upright at the well, turned to face the camera every frame. */
const UPRIGHT = { x: 0, y: 1, z: 0 } as const;
/**
 * A toxic zone's dome, while the pack's cloud and area draw: a very faint shell over them (of its own 0.22), so its
 * reach reads at 5 m where the floor area's soft edge fades into the ground.
 */
export const TOXIC_DOME_UNDER = 0.25;
/** Reduce flashing: the singularity's portal held still at this level, its void fire at this share of its speed. */
export const SINGULARITY_CALM = { level: 0.75, slow: 0.5 } as const;
/** A singularity this far or less above the floor opens its portal on the floor; higher, at the well itself. */
const SINGULARITY_FLOOR = 3;

/** Ground hazards and fields from the snapshot, kept in step every frame. */
export class ZoneVisuals {
  private readonly zones = new Map<string, ZoneMesh>();
  /** Poison clouds over toxic patches (content/vfx.json map.lasting `cloud.toxic`). */
  lasting: LastingFx | null = null;
  /** Burning patches: their fire over the patch's decal (patchFire.ts). */
  fires: PatchFires | null = null;
  /** Where something that sets oil alight was lately (a blast, a shot's end): where a patch caught, for its spread. */
  private hints: { x: number; z: number; t: number }[] = [];
  /** Where oil, goo and scorch patches are laid (wrapped decals: splatDecals.ts); none, no patch. */
  splats: Splats | null = null;
  /** The height of the first solid thing below a spot (a toxic cloud bursts in the air; its area lies on the floor). */
  floor: ((x: number, y: number, z: number) => number | null) | null = null;

  constructor(private readonly scene: Scene) {}

  /** A flame, a blast or a shot ended at `at`: a patch catching fire near it now caught there. */
  hint(at: { x: number; y: number; z: number }): void {
    const t = performance.now();
    this.hints = this.hints.filter((h) => t - h.t < HINT_MS);
    if (this.hints.length < 32) this.hints.push({ x: at.x, z: at.z, t });
  }

  /** Oil or a fire lying within `reach` of `at` (its edge): a blast there leaves small burning patches (blastMarks.ts). */
  oilNear(at: { x: number; y: number; z: number }, reach: number): boolean {
    for (const z of this.zones.values()) {
      if (z.kind !== 'oil' && z.kind !== 'fire') continue;
      const p = z.root.position;
      if (Math.hypot(p.x - at.x, p.z - at.z) <= reach + z.radius && Math.abs(p.y - at.y) < 3) return true;
    }
    return false;
  }

  /** Where a patch at `p` of `radius` caught: the latest hints near it and the patches already burning beside it. */
  private caught(p: { x: number; z: number }, radius: number): { x: number; z: number } {
    const t = performance.now();
    const near = this.hints.filter((h) => t - h.t < HINT_MS && Math.hypot(h.x - p.x, h.z - p.z) < radius + 3);
    if (!near.length) {
      for (const z of this.zones.values()) {
        const q = z.root.position;
        if (z.kind === 'fire' && Math.hypot(q.x - p.x, q.z - p.z) < radius + z.radius * 1.5) near.push({ x: q.x, z: q.z, t });
      }
    }
    return ignitionPoint(p, radius, near);
  }

  apply(list: readonly ZoneSnapshot[] | undefined, now: number): void {
    const seen = new Set<string>();
    for (const z of list ?? []) {
      const kind = ZONE_KINDS[z[0]] ?? 'fire';
      // Zones never move, so their kind and spot identify them (fire replaces oil in place).
      const key = `${z[1].toFixed(1)}:${z[2].toFixed(1)}:${z[3].toFixed(1)}`;
      seen.add(key);
      let m = this.zones.get(key);
      // Oil catching fire: the oil's own patch burns (its shape), no new one laid.
      let carried = 0;
      if (m && m.kind !== kind) {
        if (m.kind === 'oil' && kind === 'fire' && this.fires && m.splat) {
          carried = m.splat;
          m.splat = 0;
        }
        this.drop(m);
        m = undefined;
      }
      if (!m) {
        m = this.create(kind, z[4]);
        m.key = key;
        m.born = now;
        m.root.position.set(z[1], z[2], z[3]);
        // Its patch, laid once over what it lies on; it stays while the hazard does.
        const look = ZONE_SPLATS[kind];
        if (carried) m.splat = carried;
        else if (look && this.splats) m.splat = this.splats.land(look, { x: z[1], y: z[2], z: z[3] }, { x: 0, y: 1, z: 0 }, z[4] * ZONE_SPLAT_SIZE, { pinned: true });
        // A burning patch: its fire, catching from where the flame or blast reached it.
        if (kind === 'fire' && this.fires) this.fires.start(key, { splat: m.splat ?? 0, middle: { x: z[1], y: z[2], z: z[3] }, radius: z[4], from: this.caught({ x: z[1], z: z[3] }, z[4]), left: z[5] });
        this.zones.set(key, m);
      }
      if (m.kind === 'fire' && this.fires) this.fires.set(key, z[5]);
      // Its last second: the patch fades out (gloss first, then colour) as the hazard goes (a fire's is left a scorch when it goes out).
      else if (m.splat && z[5] < 1) {
        this.splats?.release(m.splat);
        m.splat = 0;
      }
      // Smoke billows out and thins (the match sends its radius now; 0 over its last moment, when it is fading out).
      // Drawn every frame, eased toward what the match last said: its radius and seconds come 30 times a second
      // (the seconds rounded to tenths), and set straight onto the cloud they made it grow and thin in steps.
      if (m.kind === 'smoke') smoothSmoke(m, z[4], z[5], performance.now());
      // Fade out over the last second.
      const fade = Math.min(1, z[5]);
      if (m.kind === 'fire') this.fireRing(key, m, fade);
      if (m.kind === 'toxic' && this.lasting) {
        // Poison VFX's cloud rolling where it burst, and its green area on the ground under it showing how far it
        // reaches (in place of the plain dome, which stands in only while neither has a place).
        // It bursts out of the acid's pop (chemBurst.ts): swelling to its full reach over its first moment.
        const id = `zone:${key}`;
        const p = m.root.position;
        const swell = cloudSwell((now - (m.born ?? 0)) / 1000);
        this.lasting.want(id, 'cloud.toxic', { x: p.x, y: p.y + 0.1, z: p.z }, { size: m.radius * swell, level: fade });
        m.ground ??= this.floor?.(p.x, p.y, p.z) ?? undefined;
        this.lasting.want(`${id}:area`, 'area.toxic', { x: p.x, y: (m.ground ?? p.y) + 0.03, z: p.z }, groundPlace(m.radius * swell, fade));
        const shown = this.lasting.drawn(id) || this.lasting.drawn(`${id}:area`);
        // (The dome stays, very faint, over the pack's cloud and area; a steady green rim on the floor marks the reach.)
        for (const c of m.root.getChildMeshes()) c.visibility = shown ? TOXIC_DOME_UNDER : 1;
        if (m.ground !== undefined) {
          m.floorMark ??= this.floorRing(m.radius);
          m.floorMark.position.set(p.x, m.ground + 0.05, p.z);
          m.floorMark.visibility = fade;
        }
      }
      if (m.kind === 'singularity' && this.lasting) {
        // The well itself is the danger, and it may be up in the air: Portal VFX's dark-rimmed round portal (11, tinted
        // a deep violet) stands at the well facing the camera, its in-house black core at the well's real middle (where
        // the pull comes from) and the faint violet 8 m sphere its reach, as before. The violet ring stands in only
        // while the portal has no place. On the floor under a low well, a soft dark shadow (one in-house disc).
        // Reduce flashing: the portal held still (no swirl, no sparks) and dimmer, the core no longer throbs.
        const id = `zone:${key}`;
        const p = m.root.position;
        const calm = reduceFlashing();
        const cam = this.scene.activeCamera?.globalPosition;
        const yaw = cam ? Math.atan2(cam.x - p.x, cam.z - p.z) : 0;
        this.lasting.want(id, 'singularity.portal', { x: p.x, y: p.y, z: p.z }, { size: m.radius, up: UPRIGHT, yaw, level: fade * (calm ? SINGULARITY_CALM.level : 1), prefill: true, ...(calm ? { steady: true } : {}) });
        const shown = this.lasting.drawn(id);
        const [core, ring] = m.root.getChildMeshes();
        if (ring) ring.isVisible = !shown;
        if (core) core.isVisible = true;
        if (m.ground === undefined) {
          const f = this.floor?.(p.x, p.y, p.z);
          if (f !== null && f !== undefined) m.ground = f;
        }
        if (m.ground !== undefined && p.y - m.ground <= SINGULARITY_FLOOR) {
          m.floorMark ??= this.floorShadow(m.radius);
          m.floorMark.position.set(p.x, m.ground + 0.04, p.z);
          m.floorMark.visibility = fade;
        }
      }
      if (m.kind === 'goo' && this.lasting) {
        // Poison VFX's purple puddle over the goo's splat (the splat stays as its shape under it): one lasting place a
        // zone, never one a hit (docs/LOOK.md, "Small splashes"); the ones with no place are their splat alone.
        const p = m.root.position;
        this.lasting.want(`zone:${key}`, 'puddle.goo', { x: p.x, y: p.y + 0.03, z: p.z }, groundPlace(m.radius, fade));
      }
      this.animate(m, now, fade);
    }
    for (const [key, m] of this.zones) {
      if (!seen.has(key)) {
        this.drop(m);
        this.zones.delete(key);
      }
    }
  }

  /**
   * A burning ring under a fire zone (Fire VFX's fire_area, map.lasting `fire.ring`; fireFx.ts): one lasting effect a
   * zone, the nearest few by graphics quality; the patch's own fire (patchFire.ts, the owner's tongue cards) is unchanged.
   */
  private fireRing(key: string, m: ZoneMesh, fade: number): void {
    if (!this.lasting) return;
    const p = m.root.position;
    this.lasting.want(`ring:${key}`, 'fire.ring', { x: p.x, y: p.y + 0.03, z: p.z }, ringPlace(m.radius, fade, reduceFlashing()));
  }

  /** A hazard gone: its meshes, and its patch fading out. */
  private drop(m: ZoneMesh): void {
    m.root.dispose();
    m.puffs?.dispose();
    m.floorMark?.dispose();
    // A burning patch's fire goes out (its patch left a scorch, a pinned splat no more).
    if (m.kind === 'fire' && this.fires && m.key) {
      this.fires.end(m.key, true);
      return;
    }
    if (m.splat) this.splats?.release(m.splat);
  }

  /** A toxic cloud's reach on the floor: a thin steady green ring at its radius. */
  private floorRing(radius: number): Mesh {
    const ring = CreateTorus('toxicRim', { diameter: radius * 2, thickness: 0.07, tessellation: 48 }, this.scene);
    ring.material = mat(this.scene, '#8dff4a', 0.9, 0.55);
    ring.isPickable = false;
    return ring;
  }

  /** A singularity's soft dark shadow on the floor under a low well. */
  private floorShadow(radius: number): Mesh {
    const disc = CreateDisc('singShadow', { radius: Math.min(radius * 0.25, 2.5), tessellation: 32 }, this.scene);
    disc.rotation.x = Math.PI / 2;
    disc.material = mat(this.scene, '#05010a', 0, 0.45);
    disc.isPickable = false;
    return disc;
  }

  private create(kind: ZoneMesh['kind'], radius: number): ZoneMesh {
    const scene = this.scene;
    const root = new TransformNode(`zone_${kind}`, scene);
    switch (kind) {
      // Oil and goo are their patch alone (a wrapped splat, laid in apply); a burn's scorch is one too, under its glow.
      case 'oil':
      case 'goo':
        break;
      // A burning patch is its patch's glow and its fire (patchFire.ts), laid in apply.
      case 'fire':
        break;
      case 'toxic': {
        const cloud = CreateSphere('toxic', { diameter: radius * 2, segments: 12 }, scene);
        cloud.scaling.y = 0.55;
        cloud.position.y = radius * 0.25;
        cloud.material = hidesShading(mat(scene, '#7dff3a', 0.35, 0.22));
        cloud.parent = root;
        cloud.isPickable = false;
        break;
      }
      case 'smoke': {
        // One mesh, a thin instance a puff: a cloud is one entry in the active-mesh walk and one draw, not 22 of each
        // (docs/perf/2026-12-08-fewer-meshes.md). Each puff's middle is SMOKE.rise of the radius above the ground it
        // lies on, turned to the camera as a billboard was (layPuffs, smokePuffMatrix). At the world's origin: the
        // instances carry the whole matrix.
        const puffs = CreatePlane('zone_smoke', { size: 1 }, scene);
        puffs.material = smokeMaterial(scene);
        puffs.isPickable = false;
        puffs.freezeWorldMatrix();
        const puffData = new Float32Array(16 * SMOKE_PUFFS.length);
        puffs.thinInstanceSetBuffer('matrix', puffData, 16, false);
        this.watchPuffs();
        return { root, kind, radius, phase: Math.random() * 10, puffs, puffData };
      }
      case 'singularity': {
        const core = CreateSphere('singularity', { diameter: 1.2, segments: 14 }, scene);
        core.material = mat(scene, '#05010a', 0);
        core.parent = root;
        const ring = CreateTorus('singRing', { diameter: radius * 0.6, thickness: 0.12, tessellation: 40 }, scene);
        ring.material = mat(scene, '#b07aff', 1.4, 0.8);
        ring.parent = root;
        const outer = CreateSphere('singField', { diameter: radius * 2, segments: 16 }, scene);
        outer.material = mat(scene, '#6a3aff', 0.4, 0.08);
        outer.parent = root;
        for (const m of root.getChildMeshes()) m.isPickable = false;
        break;
      }
    }
    return { root, kind, radius, phase: Math.random() * 10 };
  }

  private puffWatch: Observer<Scene> | null = null;
  private readonly puffTurn = new Matrix();
  private readonly puffMatrix = new Matrix();

  /** Smoke clouds' puffs are written as each frame's meshes are picked, for the camera drawing it (once a scene). */
  private watchPuffs(): void {
    this.puffWatch ??= this.scene.onBeforeActiveMeshesEvaluationObservable.add(() => this.layPuffs());
  }

  /** Every smoke cloud's puffs facing the camera now, as Babylon placed each billboard puff (smokePuffMatrix). */
  layPuffs(): void {
    const camera = this.scene.activeCamera;
    if (!camera) return;
    let turned = false;
    for (const m of this.zones.values()) {
      const mesh = m.puffs;
      if (!mesh || m.t === undefined) continue;
      if (!turned) billboardTurn(camera, this.puffTurn);
      turned = true;
      const buf = m.puffData!;
      for (let i = 0; i < SMOKE_PUFFS.length; i++) smokePuffMatrix(i, m.t, m.root.position, m.root.scaling, this.puffTurn, this.puffMatrix).copyToArray(buf, i * 16);
      mesh.thinInstanceBufferUpdated('matrix');
      mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): a smoke cloud's puff mesh as a cloud draws it (its material, a thin
   * instance a puff), so a fight's first smoke grenade doesn't build its program (docs/perf/2026-12-18-r03-shaders-
   * after-gate.md). One puff of zero size (an all-zero matrix: nothing on screen), gone at the returned end.
   */
  warmDraw(): () => void {
    const puffs = CreatePlane('zone_smoke', { size: 1 }, this.scene);
    puffs.material = smokeMaterial(this.scene);
    puffs.isPickable = false;
    puffs.alwaysSelectAsActiveMesh = true;
    puffs.freezeWorldMatrix();
    puffs.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, true);
    return () => puffs.dispose();
  }

  /** Ground hazards and fields drawn now, for the performance overlay's effect count (smoke clouds were left out: SAF01). */
  effectCount(): number {
    return this.zones.size;
  }

  /** The smoke clouds drawn now (their middles and radii), for what smoke hides on this screen (enemy markers). */
  smokeClouds(): SmokeCloud[] {
    const out: SmokeCloud[] = [];
    for (const m of this.zones.values()) {
      if (m.kind !== 'smoke' || (m.left ?? 0) <= SMOKE.clearSeconds) continue;
      const p = m.root.position;
      out.push({ x: p.x, y: p.y + m.radius * SMOKE.rise, z: p.z, radius: m.radius });
    }
    return out;
  }

  private animate(m: ZoneMesh, now: number, fade: number): void {
    const t = now * 0.001 + m.phase;
    if (m.kind === 'smoke') {
      // As big as the match says, squashed up and down; a slow churn (the puffs breathe a little, out of step), and
      // over its last seconds it thins out. Nothing flickers.
      // (Its puffs face the camera: a billboard keeps its parent's scale and place but not its turn, so the cloud's
      // turn never showed; the puffs' own spin does.) The puffs are written as the frame is drawn (layPuffs).
      m.root.scaling.set(m.radius, m.radius * SMOKE.squash, m.radius);
      m.t = t;
      if (m.puffs) m.puffs.visibility = Math.max(0, Math.min(1, (m.left ?? 3) / 2.5));
      return;
    }
    m.root.scaling.setAll(m.kind === 'singularity' ? 1 : 0.5 + 0.5 * fade);
    if (m.kind === 'toxic') {
      // (Swelling in with its cloud from the pop, chemBurst.ts; the rim on the floor marks the full reach at once.)
      const swell = cloudSwell((now - (m.born ?? 0)) / 1000);
      m.root.rotation.y = t * 0.3;
      m.root.scaling.set(swell, swell * (0.5 + 0.5 * fade) * (1 + Math.sin(t * 2) * 0.06), swell);
    } else if (m.kind === 'singularity') {
      m.root.rotation.y = t * 3;
      m.root.rotation.x = 0.35;
      const [core] = m.root.getChildMeshes();
      core?.scaling.setAll(reduceFlashing() ? 0.85 : 0.8 + Math.sin(t * 14) * 0.15);
    }
  }
}

/** A solid glowing beam (lasers, rails, freeze rays) that thins out over its short life. */
/**
 * A solid beam: a unit cylinder along Y in `color`, `width` across, laid from one point to another by `layBeam` (each
 * frame, for a beam that leaves a gun's muzzle: muzzleAnchor.ts).
 */
export function createBeam(scene: Scene, color: string, width: number): Mesh {
  const beam = CreateCylinder('beam', { diameter: width, height: 1, tessellation: 6 }, scene);
  beam.rotationQuaternion = Quaternion.Identity();
  const m = new StandardMaterial('beamMat', scene);
  m.emissiveColor = Color3.FromHexString(color);
  m.diffuseColor = Color3.Black();
  m.alpha = 0.85;
  m.disableLighting = true;
  beam.material = m;
  beam.isPickable = false;
  return beam;
}

/** Lay a `createBeam` beam from `a` to `b` (its +Y end at `b`). Keeps its width (x, z scaling) as it is. */
export function layBeam(beam: Mesh, a: Vec3, b: Vec3): void {
  const d = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
  const len = Math.max(0.01, d.length());
  beam.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  beam.scaling.y = len;
  Quaternion.FromUnitVectorsToRef(Vector3.Up(), d.scaleInPlace(1 / len), beam.rotationQuaternion ?? (beam.rotationQuaternion = Quaternion.Identity()));
}

/** Jagged lightning through a list of points. */
export function createArc(scene: Scene, pts: readonly Vec3[], color: string) {
  const points: Vector3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const steps = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.8));
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const j = s === 0 ? 0 : 0.35;
      points.push(new Vector3(a.x + (b.x - a.x) * f + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * f + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * f + (Math.random() - 0.5) * j));
    }
  }
  const last = pts[pts.length - 1]!;
  points.push(new Vector3(last.x, last.y, last.z));
  const lines = CreateLines('arc', { points }, scene);
  lines.color = Color3.FromHexString(color);
  lines.isPickable = false;
  return lines;
}

/** Colour of the strongest status (for character auras and the local screen tint), or null. */
export function statusColor(bits: number): string | null {
  if (bits & STATUS_FROZEN) return '#9fe8ff';
  if (bits & STATUS_BURN) return '#ff7a2a';
  if (bits & STATUS_POISON) return '#8aff3a';
  if (bits & STATUS_SLOW) return '#ff5ac8';
  if (bits & STATUS_CHILL) return '#c8f0ff';
  return null;
}

/**
 * A character's plain status look (game/statusFx.ts: where no pack aura is drawn, and under a poisoned or gooed one's
 * in daylight): a block of ice round a frozen one, else a glowing outline in the status' colour, a body-sized
 * ellipsoid whose rim is opaque and whose middle is clear (an opacity fresnel; one draw, no texture, no particles).
 * It holds still on every setting: a steady glow (docs/LOOK.md, "Reduce flashing").
 */
export function createAura(scene: Scene, parent: TransformNode): Mesh {
  // Every character gets one (spawn protection is a status), so a busy match built two fresh shapes with every respawn
  // (Flavius Rule's allocation profile, docs/PERF_FLAVIUS_MEMORY_2026-11-16.md): their geometry is now made once a
  // scene and shared (`?perfoff=aurashare` builds them afresh).
  const shapes = perfOn('aurashare') ? auraShapes(scene) : null;
  const shell = shapes ? shapeCopy('aura', shapes.shell, scene) : CreateCylinder('aura', { diameter: 1.0, height: 1.95, tessellation: 12 }, scene);
  shell.position.y = 0.95;
  shell.parent = parent;
  shell.isPickable = false;
  const rim = shapes ? shapeCopy('aura_rim', shapes.rim, scene) : CreateSphere('aura_rim', { diameterX: 0.95, diameterY: 2.0, diameterZ: 0.95, segments: 10 }, scene);
  rim.parent = shell;
  rim.isPickable = false;
  auraRims.set(shell, rim);
  shell.setEnabled(false);
  return shell;
}

const auraRims = new WeakMap<Mesh, Mesh>();

/** The aura's two shapes, made once a scene and kept hidden: every aura draws with their geometry. */
const shapesByScene = new WeakMap<Scene, { shell: Mesh; rim: Mesh }>();
function auraShapes(scene: Scene): { shell: Mesh; rim: Mesh } {
  let s = shapesByScene.get(scene);
  if (!s || s.shell.isDisposed() || s.rim.isDisposed()) {
    s = { shell: CreateCylinder('aura_shape', { diameter: 1.0, height: 1.95, tessellation: 12 }, scene), rim: CreateSphere('aura_rim_shape', { diameterX: 0.95, diameterY: 2.0, diameterZ: 0.95, segments: 10 }, scene) };
    for (const m of [s.shell, s.rim]) {
      m.setEnabled(false);
      m.isPickable = false;
    }
    shapesByScene.set(scene, s);
  }
  return s;
}

/** A mesh drawing with `shape`'s geometry (shared, not copied: the shape keeps it when every copy has gone). */
function shapeCopy(name: string, shape: Mesh, scene: Scene): Mesh {
  const m = new MeshClass(name, scene);
  shape.geometry!.applyToMesh(m);
  return m;
}

/** How opaque the outline's rim (seen edge-on) and its middle (seen face-on) are. */
export const AURA_RIM = { edge: 0.9, middle: 0.05, power: 0.6 } as const;

/** The outline's material for a colour (shared, never disposed by effects). */
function rimMat(scene: Scene, hex: string): StandardMaterial {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, (byKey = new Map()));
  const key = `rim|${hex}`;
  let m = byKey.get(key);
  if (!m) {
    m = new StandardMaterial(`aura_rim_${hex}`, scene);
    m.disableLighting = true;
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = Color3.FromHexString(hex);
    // The shader adds the fresnel term to the material's alpha: 0 here, so the middle is AURA_RIM.middle.
    m.alpha = 0;
    m.opacityFresnelParameters = new FresnelParameters({ leftColor: new Color3(AURA_RIM.edge, AURA_RIM.edge, AURA_RIM.edge), rightColor: new Color3(AURA_RIM.middle, AURA_RIM.middle, AURA_RIM.middle), power: AURA_RIM.power, bias: 0 });
    m.disableDepthWrite = true;
    byKey.set(key, m);
  }
  return m;
}

export function setAura(scene: Scene, aura: Mesh, bits: number, _now: number): void {
  const color = statusColor(bits);
  aura.setEnabled(!!color);
  if (!color) return;
  const frozen = (bits & STATUS_FROZEN) !== 0;
  const rim = auraRims.get(aura);
  // Frozen: the block of ice, still. Otherwise the outline, still (the old see-through slab read as a placeholder
  // beside the pack auras, and pulsed about twice a second with Reduce flashing off).
  aura.isVisible = frozen || !rim;
  if (aura.isVisible) aura.material = mat(scene, color, frozen ? 0.4 : 0.9, frozen ? 0.55 : 0.18);
  aura.scaling.set(frozen ? 1.05 : 1, 1, frozen ? 1.05 : 1);
  if (rim) {
    rim.setEnabled(!frozen);
    if (!frozen) rim.material = rimMat(scene, color);
  }
}

/**
 * The loading gate's warm-up (GameView.prewarm): a burning fighter's outline and the ice round a frozen one, specks on
 * `stage`, so the first of a match builds no shader. Gone at the returned end; what they share stays for the match's own.
 */
export function warmAuras(scene: Scene, stage: TransformNode): () => void {
  const made = [STATUS_BURN, STATUS_FROZEN].map((bits) => {
    const at = new TransformNode('prewarm_aura', scene);
    at.parent = stage;
    at.scaling.setAll(0.001);
    const aura = createAura(scene, at);
    setAura(scene, aura, bits, 0);
    for (const m of at.getChildMeshes()) m.alwaysSelectAsActiveMesh = true;
    return at;
  });
  return () => {
    for (const at of made) at.dispose();
  };
}

/** For test/cloudReadyWeapons.test.ts. */
export { mat as arsenalMaterial };

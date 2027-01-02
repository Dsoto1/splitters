import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh as MeshClass, type Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { AMMO_BOX_KIT_SCALE, THROWABLE_DEFS, getItem, getWeapon, throwableModel, type AmmoType, type DiscPower, type PowerupKind } from '@tiletrigger/shared';
import { POWERUP_LOOKS } from './powerupLook.ts';
import type { WorldBox } from '@tiletrigger/shared';
import type { ModelLibrary } from '../content/models.ts';
import { madeLater } from '../content/retryLoad.ts';
import { castSmall } from './shadowFlags.ts';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { LOOT_OUTLINE } from './lootGlow.ts';
import type { PickupBatch } from './pickupBatch.ts';
import { scaleWeaponModel } from './weaponScale.ts';
import { keepSplatsOff } from './splatPlace.ts';
import { cloudReady } from './cloudShadows.ts';

/** The small health pickup's model: the medkit (it falls back to the boxes-in-code case when it can't load). */
const HEALTH_MODEL = 'guns/medkit.glb';
/** The large health pickup's model: a medical bag (Meshy community, content/guns.json), built to its size (0.5 m long). */
const HEALTH_LARGE_MODEL = 'pickups/health_large.glb';
/**
 * A typed ammo pickup's model (owner, 2026-11-28: "colour-code"): the universal ammo box, untextured, in its ammo's
 * colour (AMMO_COLORS; the tactical box for rifle, explosive, cells, fuel and chem, the cardstock one for light, shells
 * and sniper rounds; Meshy community, content/guns.json), built to its size (0.5 m long). One file a type: the game
 * draws its pickups as GPU instances of a model, so a colour is a model.
 */
export const ammoBoxModel = (ammo: AmmoType): string => `pickups/ammo_${ammo}_box.glb`;
/** The general Ammo Box's model: the owner's ammo cache (Meshy, owned, content/guns.json), built to its size (0.5 m long). */
const AMMO_BOX_MODEL = 'pickups/ammo_cache.glb';

/**
 * Guns waiting on the map are drawn this much bigger than in the hand, so they read at a distance (owner, 2026-11-14;
 * the MapMaker lane agreed 2026-11-13), but never longer than PICKUP_GUN_MAX_LENGTH: the weapon glow's ring is 1.375 m
 * across (lootGlow.ts LOOT_RING times its scale 1.25), and a long gun turning on the spot stays inside it. Looks only:
 * a pickup's reach is unchanged.
 */
export const PICKUP_GUN_SCALE = 1.4;
export const PICKUP_GUN_MAX_LENGTH = 1.3;

/** Room kept between a turning pickup gun's tip and a wall (metres). */
const PICKUP_GUN_WALL_GAP = 0.04;

/**
 * How much bigger a gun `length` metres long (its longest side) is drawn on the map: PICKUP_GUN_SCALE, less for long
 * guns, and less where a wall stands within `room` metres of the pickup's middle (pickupRoom), so turning it never
 * passes into the wall where its own size didn't; never smaller than in the hand.
 */
export function pickupGunScale(length: number, room = Infinity): number {
  if (!(length > 0)) return PICKUP_GUN_SCALE;
  const most = Math.min(PICKUP_GUN_MAX_LENGTH, 2 * (room - PICKUP_GUN_WALL_GAP));
  return Math.max(1, Math.min(PICKUP_GUN_SCALE, most / length));
}

/**
 * How far a pickup standing at `at` (its floor point) is from the nearest solid box across, at the height its gun
 * turns at (0.35-0.8 m over the floor; PICKUP_HOVER and the bob): the room a bigger gun may take (pickupGunScale).
 */
export function pickupRoom(at: readonly [number, number, number], boxes: Iterable<WorldBox>): number {
  const [x, y, z] = at;
  let room = Infinity;
  for (const b of boxes) {
    if (b.max[1] < y + 0.35 || b.min[1] > y + 0.8) continue;
    const hx = (b.max[0] - b.min[0]) / 2;
    const hz = (b.max[2] - b.min[2]) / 2;
    let dx = x - (b.min[0] + b.max[0]) / 2;
    let dz = z - (b.min[2] + b.max[2]) / 2;
    // (An unturned box further off along either axis than the room found so far can't be nearer.)
    if (!b.yaw && (Math.abs(dx) - hx > room || Math.abs(dz) - hz > room)) continue;
    if (b.yaw) {
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
    }
    room = Math.min(room, Math.hypot(Math.max(0, Math.abs(dx) - hx), Math.max(0, Math.abs(dz) - hz)));
  }
  return room;
}

/** A loaded model's longest side (metres; read before it is parented, while it stands unturned at its own scale). */
function modelLength(model: TransformNode): number {
  const { min, max } = model.getHierarchyBoundingVectors(true);
  return Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
}

/** Height of a pickup's centre above the floor. */
export const PICKUP_HOVER = 0.55;
/** A waiting pickup bobs this far (m) up and down: its ring stays above the floor at the bottom of it (pickupRings.test.ts). */
export const PICKUP_BOB = 0.08;
/** A dropped weapon lies on its side: its centre this high above the ground. */
export const DROP_LIE_HEIGHT = 0.08;
/** A dropped weapon falls to the ground under where its owner died at this (m/s²): a short fall, a few tenths of a second. */
export const DROP_GRAVITY = 14;

/** A dropped weapon's fall as drawn: its height `y` and speed down `vy`, moved on `dt` s toward the ground at `to`. */
export function dropFall(d: { y: number; vy: number }, to: number, dt: number): void {
  if (d.y > to) {
    d.vy += DROP_GRAVITY * dt;
    d.y = Math.max(to, d.y - d.vy * dt);
  } else d.y = to;
  if (d.y <= to) d.vy = 0;
}

const materials = new WeakMap<Scene, Map<string, StandardMaterial>>();

/** Shared flat or glowing material per colour, cached per scene. */
function mat(scene: Scene, hex: string, glow = 0): StandardMaterial {
  let cache = materials.get(scene);
  if (!cache) materials.set(scene, (cache = new Map()));
  const key = `${hex}|${glow}`;
  let m = cache.get(key);
  if (!m) {
    m = new StandardMaterial(`pickup_${key}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.1, 0.1, 0.1);
    m.emissiveColor = Color3.FromHexString(hex).scale(glow);
    // WARM-CLOUD-2: made mid-match (a drop's first colour): the cloud shadow at once.
    cloudReady(m);
    cache.set(key, m);
  }
  return m;
}

/**
 * The look of a pickup, shared by the game and MapMaker so what creators
 * place is exactly what players see: models on a glowing ring for weapons
 * and health (the medkit, and the medical bag for large health), the ammo box
 * models for every ammo pickup (typed boxes in their colour, the general Ammo Box), and simple in-house shapes for armor and
 * powerups.
 * The returned root is centred on the item; place it PICKUP_HOVER above the floor.
 * `lying`: a weapon dropped by the fallen, on its side on a small ring (place it DROP_LIE_HEIGHT above the ground).
 * `look`: the match's weapon set, whose looks grenades wear (the Military frag, the Sci-fi smoke canister).
 * `room`: how far the nearest wall is (pickupRoom), which a bigger gun keeps clear of.
 * `batch`: the game's pickups drawn as thin instances (pickupBatch.ts; with `instanced`): its parts become slots there.
 */
export function createPickupVisual(scene: Scene, models: ModelLibrary, itemId: string, name: string, instanced = false, lying = false, look?: string, room = Infinity, batch?: PickupBatch): TransformNode {
  // (It spins and bobs, and is taken away: splats stay off it, splatPlace.ts NO_SPLAT.)
  const root = keepSplatsOff(new TransformNode(name, scene));
  // Small and floating: its shadow is cast only near the camera (Atmosphere).
  castSmall(root);
  const item = getItem(itemId);
  const part = (m: Mesh, material: StandardMaterial) => {
    m.material = material;
    m.parent = root;
    m.isPickable = false;
    return m;
  };
  // In the game, a model's copies are GPU instances of it merged into one mesh (ModelLibrary.instantiateWhole).
  const copy = (path: string, part: string) => (instanced ? models.instantiateWhole(path, `${name}_${part}`) : models.instantiate(path, `${name}_${part}`))
    .then((m) => {
      // (In a batch: its instance becomes a slot under the same node at the batch's next update, after the code below
      // has measured and placed the node.)
      if (batch && instanced && !root.isDisposed()) batch.adopt(m);
      return m;
    });
  // A stand-in goes once the right model is in (ModelLibrary.whenRight), which is put as the stand-in was.
  const again = (old: TransformNode, make: () => Promise<TransformNode>, put: (m: TransformNode) => void) =>
    models.whenRight(old, () => !root.isDisposed(), () => void make().then((m) => (old.dispose(), put(m)), () => undefined));
  const fx = item?.effect;
  if (!fx) {
    part(CreateBox(`${name}_unknown`, { size: 0.4 }, scene), mat(scene, '#ff00ff', 0.5));
  } else if (fx.kind === 'weapon') {
    // (A file that didn't come is asked for again later: retryLoad.ts. The other kinds have a shape drawn in code.)
    const gun = () => copy(getWeapon(fx.weapon).view.model, 'gun');
    const put = (model: TransformNode) => {
      if (root.isDisposed()) return model.dispose();
      // (Measured before it is placed: the root turns, and a turned box reads longer.)
      const length = lying ? 0 : modelLength(model);
      model.parent = root;
      model.rotation.y = Math.PI / 2;
      // Rolled onto its side about the barrel.
      if (lying) model.rotation.z = Math.PI / 2;
      // Waiting on the map, drawn bigger so it reads at a distance (dropped ones lie at their own size).
      else model.scaling.setAll(pickupGunScale(length, room));
      // At its drawn size in a hand (view.modelScale / modelScale3p: a shield grown with its hit shape, the Spear's shaft thinned).
      scaleWeaponModel(model, getWeapon(fx.weapon));
      again(model, gun, put);
    };
    void madeLater(gun, () => !root.isDisposed()).then((model) => model && put(model));
    if (lying) {
      const ring = dropRing(scene, name);
      ring.parent = root;
      ring.position.y = -DROP_LIE_HEIGHT + 0.01;
    } else part(CreateCylinder(`${name}_ring`, { diameter: 0.9, height: 0.03, tessellation: 24 }, scene), mat(scene, '#ffb03b', 0.5)).position.y = -0.45;
  } else if (fx.kind === 'health') {
    // Small health is the medkit (the owner's Meshy medkit); large health is the medical bag, or a bigger medkit
    // when the bag can't load.
    const large = fx.amount >= 50;
    const kit = () => copy(HEALTH_MODEL, 'hp');
    const attach = (s: number) => (model: TransformNode) => {
      if (root.isDisposed()) return model.dispose();
      model.parent = root;
      model.scaling.setAll(s);
      again(model, kit, attach(s));
    };
    if (large) void copy(HEALTH_LARGE_MODEL, 'hp').then(attach(1), () => kit().then(attach(1.6)));
    else void kit().then(attach(1.25));
    part(CreateCylinder(`${name}_ring`, { diameter: 0.7, height: 0.03, tessellation: 24 }, scene), mat(scene, '#3fbf5a', 0.5)).position.y = -0.4;
  } else if (fx.kind === 'armor') {
    const s = fx.amount >= 50 ? 1.25 : 1;
    part(CreateCylinder(`${name}_ar`, { diameter: 0.6 * s, height: 0.12, tessellation: 6 }, scene), mat(scene, '#3c8dff', 0.35)).rotation.x = Math.PI / 2;
  } else if (fx.kind === 'ammo') {
    // A typed box in its ammo's colour, and the general Ammo Box: their models (the striped box in code when one can't load).
    void copy(fx.ammo ? ammoBoxModel(fx.ammo) : AMMO_BOX_MODEL, 'ammo').then(
      (model) => {
        if (root.isDisposed()) return model.dispose();
        model.parent = root;
      },
      () => {
        if (!root.isDisposed()) ammoBoxes(scene, root, name, fx.ammo);
      },
    );
  } else if (fx.kind === 'throwable') {
    // The thing itself: two of its model side by side (content/throwables.json `view`), a little bigger than in the
    // hand so it reads from across a room; the code-built ones a small cluster of coloured shapes.
    // (As the match's weapon set shows it, `look`: content/throwables.json `view.looks`.)
    const model = THROWABLE_DEFS[fx.throwable] ? throwableModel(fx.throwable, look) : null;
    const shapes = () => {
      for (const [x, z] of [[-0.12, 0], [0.12, 0.04], [0, -0.13]] as const) {
        if (fx.throwable === 'mine') part(CreateCylinder(`${name}_m${x}`, { diameter: 0.26, height: 0.08, tessellation: 12 }, scene), mat(scene, '#3c4038')).position.set(x, 0, z);
        else part(CreateSphere(`${name}_g${x}`, { diameter: 0.18, segments: 8 }, scene), mat(scene, THROWABLE_COLORS[fx.throwable] ?? '#5e6a46', fx.throwable === 'frag' ? 0 : 0.35)).position.set(x, 0, z);
      }
    };
    if (model) {
      // (The Ammo Box Kit: one small crate, its model being the full-size one.)
      const kit = fx.throwable === 'ammo_box';
      // (Rewind Mines: flat discs, one lying across the other, leaning so their dials are seen from a player's height.)
      const flat = fx.throwable === 'rewind';
      const scale = kit ? AMMO_BOX_KIT_SCALE : fx.throwable === 'mine' ? 0.7 : flat ? 1.1 : 1.5;
      for (const [i, [x, z, yaw]] of ((kit ? [[0, 0, 0.3]] : [[-0.09, 0, 0.5], [0.09, 0.03, -0.7]]) as readonly (readonly [number, number, number])[]).entries()) {
        const nade = () => copy(model, `nade${i}`);
        const put = (m: TransformNode) => {
          if (root.isDisposed()) return m.dispose();
          m.parent = root;
          m.position.set(flat ? x * 0.4 : x, flat ? i * 0.09 - 0.04 : 0, z);
          m.rotation.set(flat ? -0.35 : 0, yaw, flat ? 0.12 - i * 0.2 : 0);
          m.scaling.setAll(scale);
          again(m, nade, put);
        };
        void nade().then(
          put,
          () => {
            if (i === 0 && !root.isDisposed()) shapes();
          },
        );
      }
    } else shapes();
    part(CreateCylinder(`${name}_ring`, { diameter: 0.7, height: 0.03, tessellation: 24 }, scene), mat(scene, '#ff7a3d', 0.5)).position.y = -0.3;
  } else if (fx.kind === 'jetpack') {
    // Twin tanks on a back plate, with nozzles and a glow underneath.
    part(CreateBox(`${name}_jpplate`, { width: 0.5, height: 0.55, depth: 0.08 }, scene), mat(scene, '#3a3f48')).position.z = -0.12;
    for (const x of [-0.13, 0.13]) {
      part(CreateCylinder(`${name}_jptank${x}`, { diameter: 0.2, height: 0.55, tessellation: 12 }, scene), mat(scene, '#c9ccd2')).position.set(x, 0.02, 0);
      part(CreateCylinder(`${name}_jpcap${x}`, { diameter: 0.21, height: 0.08, tessellation: 12 }, scene), mat(scene, '#ff7a2a', 0.4)).position.set(x, 0.3, 0);
      part(CreateCylinder(`${name}_jpnoz${x}`, { diameterTop: 0.1, diameterBottom: 0.16, height: 0.1, tessellation: 10 }, scene), mat(scene, '#2a2d33')).position.set(x, -0.3, 0);
    }
    part(CreateCylinder(`${name}_jpglow`, { diameter: 0.6, height: 0.03, tessellation: 24 }, scene), mat(scene, '#ff9a3d', 0.7)).position.y = -0.42;
  } else if (fx.kind === 'glider') {
    // A folded hang-glider wing: a flat delta of fabric over a pack.
    const wing = part(CreateCylinder(`${name}_glwing`, { diameter: 0.9, height: 0.03, tessellation: 3 }, scene), mat(scene, '#e2703a', 0.25));
    wing.rotation.y = Math.PI / 2;
    wing.position.y = 0.12;
    part(CreateBox(`${name}_glpack`, { width: 0.3, height: 0.2, depth: 0.16 }, scene), mat(scene, '#3a3f48')).position.y = -0.05;
    part(CreateBox(`${name}_glbar`, { width: 0.6, height: 0.03, depth: 0.03 }, scene), mat(scene, '#c9ccd2')).position.set(0, 0.06, 0.18);
  } else if (fx.kind === 'uav') {
    // A little quad drone: body, four arms and rotor discs.
    part(CreateBox(`${name}_uavbody`, { width: 0.26, height: 0.1, depth: 0.26 }, scene), mat(scene, '#3a3f48'));
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const arm = part(CreateBox(`${name}_uavarm${x}${z}`, { width: 0.04, height: 0.03, depth: 0.26 }, scene), mat(scene, '#2a2d33'));
      arm.position.set(x * 0.09, 0, z * 0.09);
      arm.rotation.y = Math.atan2(x, z);
      const rotor = part(CreateCylinder(`${name}_uavrotor${x}${z}`, { diameter: 0.22, height: 0.01, tessellation: 16 }, scene), mat(scene, '#9fe8ff', 0.6));
      rotor.position.set(x * 0.18, 0.07, z * 0.18);
    }
    part(CreateSphere(`${name}_uaveye`, { diameter: 0.08, segments: 8 }, scene), mat(scene, '#ff3b3b', 0.9)).position.set(0, -0.06, 0.1);
  } else if (fx.kind === 'disc') {
    // A power disc (Disc Arena): a glowing disc standing on edge, in its power's colour, over a ring.
    const color = DISC_COLORS[fx.power];
    const disc = part(CreateCylinder(`${name}_disc`, { diameter: 0.5, height: 0.06, tessellation: 24 }, scene), mat(scene, color, 0.9));
    disc.rotation.x = Math.PI / 2;
    part(CreateCylinder(`${name}_hub`, { diameter: 0.18, height: 0.08, tessellation: 12 }, scene), mat(scene, '#10161f')).rotation.x = Math.PI / 2;
    // Triple and split show their extra discs either side.
    if (fx.power === 'triple' || fx.power === 'split') {
      for (const x of [-0.3, 0.3]) {
        const d = part(CreateCylinder(`${name}_disc${x}`, { diameter: 0.28, height: 0.04, tessellation: 18 }, scene), mat(scene, color, 0.7));
        d.rotation.x = Math.PI / 2;
        d.position.x = x;
      }
    }
    part(CreateCylinder(`${name}_ring`, { diameter: 0.8, height: 0.03, tessellation: 24 }, scene), mat(scene, color, 0.5)).position.y = -0.45;
  } else if (fx.powerup === 'speed' || fx.powerup === 'damage') {
    part(CreateSphere(`${name}_pu`, { diameter: 0.5, segments: 12 }, scene), mat(scene, fx.powerup === 'speed' ? '#36d6ff' : '#c03cff', 0.9));
  } else powerupModel(scene, name, fx.powerup, part);
  if (instanced) instanceParts(scene, root);
  if (instanced && batch) batch.adopt(root);
  return root;
}

/**
 * The seven newer power-ups' pickups (owner, 2026-11-24), in-house shapes in each one's colour (game/powerupLook.ts),
 * about half a metre across like the Speed and Damage orbs, each with a ring under it in its colour.
 */
function powerupModel(scene: Scene, name: string, kind: Exclude<PowerupKind, 'speed' | 'damage'>, part: (m: Mesh, material: StandardMaterial) => Mesh): void {
  const color = POWERUP_LOOKS[kind].color;
  const glow = mat(scene, color, 0.85);
  const dark = mat(scene, '#22252c');
  const ring = (y: number) => (part(CreateCylinder(`${name}_puring`, { diameter: 0.7, height: 0.03, tessellation: 24 }, scene), mat(scene, color, 0.5)).position.y = y);
  const cone = (id: string, base: number, height: number, m: StandardMaterial) => part(CreateCylinder(`${name}_${id}`, { diameterTop: 0, diameterBottom: base, height, tessellation: 10 }, scene), m);
  switch (kind) {
    case 'overdrive': {
      // A gold core with eight rays standing round it like a burst, on edge to the player.
      part(CreateSphere(`${name}_odcore`, { diameter: 0.3, segments: 12 }, scene), glow);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const long = i % 2 === 0;
        const r = cone(`odray${i}`, 0.1, long ? 0.24 : 0.16, mat(scene, color, long ? 0.9 : 0.6));
        r.rotation.z = -a;
        r.position.set(Math.sin(a) * (long ? 0.24 : 0.2), Math.cos(a) * (long ? 0.24 : 0.2), 0);
      }
      ring(-0.4);
      break;
    }
    case 'regen': {
      // A green cross inside a white hoop.
      part(CreateBox(`${name}_rgv`, { width: 0.13, height: 0.42, depth: 0.13 }, scene), glow);
      part(CreateBox(`${name}_rgh`, { width: 0.42, height: 0.13, depth: 0.13 }, scene), glow);
      const hoop = part(CreateTorus(`${name}_rghoop`, { diameter: 0.56, thickness: 0.04, tessellation: 28 }, scene), mat(scene, '#e8fff0', 0.4));
      hoop.rotation.x = Math.PI / 2;
      ring(-0.4);
      break;
    }
    case 'rapid': {
      // Three rounds side by side, tips up, over an orange plate: more of them, faster.
      for (const x of [-0.13, 0, 0.13]) {
        part(CreateCylinder(`${name}_rfcase${x}`, { diameter: 0.09, height: 0.26, tessellation: 12 }, scene), mat(scene, '#d9a441', 0.15)).position.set(x, x === 0 ? 0.03 : -0.02, 0);
        cone(`rftip${x}`, 0.09, 0.1, glow).position.set(x, x === 0 ? 0.21 : 0.16, 0);
      }
      part(CreateBox(`${name}_rfplate`, { width: 0.44, height: 0.05, depth: 0.16 }, scene), glow).position.y = -0.17;
      ring(-0.4);
      break;
    }
    case 'phantom': {
      // A pale ghost: a round head over a skirt, two dark eyes.
      part(CreateSphere(`${name}_phhead`, { diameter: 0.38, segments: 12 }, scene), mat(scene, color, 0.6)).position.y = 0.06;
      part(CreateCylinder(`${name}_phskirt`, { diameterTop: 0.38, diameterBottom: 0.44, height: 0.26, tessellation: 16 }, scene), mat(scene, color, 0.6)).position.y = -0.1;
      for (const x of [-0.07, 0.07]) part(CreateSphere(`${name}_pheye${x}`, { diameter: 0.07, segments: 8 }, scene), dark).position.set(x, 0.1, 0.17);
      ring(-0.4);
      break;
    }
    case 'moon': {
      // A chunky boot on a glowing spring sole.
      part(CreateBox(`${name}_mbsole`, { width: 0.22, height: 0.07, depth: 0.42 }, scene), glow).position.set(0, -0.2, 0.04);
      part(CreateBox(`${name}_mbfoot`, { width: 0.22, height: 0.14, depth: 0.38 }, scene), mat(scene, '#dfe6f2')).position.set(0, -0.1, 0.03);
      part(CreateBox(`${name}_mbleg`, { width: 0.22, height: 0.3, depth: 0.2 }, scene), mat(scene, '#dfe6f2')).position.set(0, 0.12, -0.06);
      part(CreateBox(`${name}_mbband`, { width: 0.235, height: 0.05, depth: 0.215 }, scene), glow).position.set(0, 0.22, -0.06);
      for (const z of [-0.1, 0.14]) part(CreateCylinder(`${name}_mbspring${z}`, { diameter: 0.1, height: 0.1, tessellation: 10 }, scene), glow).position.set(0, -0.28, z);
      ring(-0.4);
      break;
    }
    case 'vampire': {
      // A drop of crimson with two white fangs under it.
      part(CreateSphere(`${name}_vpdrop`, { diameter: 0.34, segments: 12 }, scene), glow).position.y = -0.04;
      cone('vptip', 0.29, 0.26, glow).position.y = 0.2;
      for (const x of [-0.08, 0.08]) {
        const f = cone(`vpfang${x}`, 0.06, 0.13, mat(scene, '#f4f1ea', 0.2));
        f.rotation.z = Math.PI;
        f.position.set(x, -0.27, 0.06);
      }
      ring(-0.42);
      break;
    }
    case 'bottomless': {
      // A small stack of rounds lying on their sides, tips to the front (three, two, one), under a glowing ∞ standing on edge to the
      // player (owner, 2026-11-24: the magazine under two hoops read like scissors).
      const brass = mat(scene, '#d9a441', 0.15);
      for (const [row, n] of [[0, 3], [1, 2], [2, 1]] as const) {
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * BOTTOMLESS_ROUND.across;
          const y = BOTTOMLESS_ROUND.floor + row * BOTTOMLESS_ROUND.up;
          const id = `${row}_${i}`;
          const c = part(CreateCylinder(`${name}_bmcase${id}`, { diameter: BOTTOMLESS_ROUND.diameter, height: 0.2, tessellation: 12 }, scene), brass);
          c.rotation.x = Math.PI / 2;
          c.position.set(x, y, 0);
          const t = cone(`bmtip${id}`, BOTTOMLESS_ROUND.diameter, 0.09, glow);
          t.rotation.x = Math.PI / 2;
          t.position.set(x, y, 0.145);
        }
      }
      const mark = part(CreateTube(`${name}_bminf`, { path: lemniscate(BOTTOMLESS_INFINITY.width, 48), radius: BOTTOMLESS_INFINITY.thickness / 2, tessellation: 10, cap: 0 }, scene), glow);
      mark.position.y = BOTTOMLESS_INFINITY.y;
      ring(-0.4);
      break;
    }
  }
}

/** Bottomless Mag's rounds (metres): each one's thickness, the step across a row and up a row, the bottom row's height. */
export const BOTTOMLESS_ROUND = { diameter: 0.075, across: 0.085, up: 0.07, floor: -0.24 } as const;
/** Bottomless Mag's ∞: how wide, how thick its stroke, how high over the pickup's middle. */
export const BOTTOMLESS_INFINITY = { width: 0.42, thickness: 0.05, y: 0.16 } as const;

/**
 * An ∞ (the lemniscate of Bernoulli) `width` metres across, standing in the x-y plane round the origin, as a closed
 * path of `n` points (the first repeated at the end) for a tube.
 */
export function lemniscate(width: number, n: number): Vector3[] {
  const a = width / 2;
  const out: Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    out.push(new Vector3((a * Math.cos(t)) / d, (a * Math.sin(t) * Math.cos(t)) / d, 0));
  }
  return out;
}

/** The ammo box in code: an olive box with a stripe that tells the ammo type apart (general boxes are yellow). */
function ammoBoxes(scene: Scene, root: TransformNode, name: string, ammo: AmmoType | undefined, part?: (m: Mesh, material: StandardMaterial) => Mesh): void {
  const add =
    part ??
    ((m: Mesh, material: StandardMaterial) => {
      m.material = material;
      m.parent = root;
      m.isPickable = false;
      return m;
    });
  add(CreateBox(`${name}_ammo`, { width: 0.5, height: 0.3, depth: 0.32 }, scene), mat(scene, '#6b7048'));
  add(CreateBox(`${name}_stripe`, { width: 0.51, height: 0.06, depth: 0.33 }, scene), mat(scene, ammo ? AMMO_COLORS[ammo] : '#f2c14e', 0.4)).position.y = 0.05;
}

const outlineSources = new WeakMap<Scene, Map<string, Mesh>>();

/**
 * The dark outline round a pickup's floor glow (game/lootGlow.ts LOOT_OUTLINE): two thin flat black lines lying 1.5 cm
 * over the floor, one just inside the ring's `inner` edge and one just past its `outer` edge (metres), soft at their
 * edges. Its darkness is the mesh's `visibility` (set each frame from the glow's level); unlit, casts no shadow, not
 * pickable. One geometry per size, shared by its copies.
 */
export function createLootOutline(scene: Scene, inner: number, outer: number, name: string): Mesh {
  let cache = outlineSources.get(scene);
  if (!cache) outlineSources.set(scene, (cache = new Map()));
  const key = `${inner.toFixed(3)}|${outer.toFixed(3)}`;
  let src = cache.get(key);
  if (!src || src.isDisposed()) {
    const { width: w, feather: f } = LOOT_OUTLINE;
    // Each line as four rings (clear, dark, dark, clear) across its width.
    const lines = [
      [Math.max(0.01, inner - w), Math.max(0.01, inner - w) + f, inner - f, inner],
      [outer, outer + f, outer + w - f, outer + w],
    ];
    const alpha = [0, 1, 1, 0];
    const SEG = 48;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    for (const radii of lines) {
      const first = positions.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2;
        for (let k = 0; k < 4; k++) {
          positions.push(Math.cos(a) * radii[k]!, 0, Math.sin(a) * radii[k]!);
          colors.push(0, 0, 0, alpha[k]!);
        }
        if (i < SEG) for (let k = 0; k < 3; k++) {
          const v = first + i * 4 + k;
          indices.push(v, v + 1, v + 5, v, v + 5, v + 4);
        }
      }
    }
    const vd = new VertexData();
    vd.positions = positions;
    vd.colors = colors;
    vd.indices = indices;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vd.normals = normals;
    src = new MeshClass(`lootOutline_${key}`, scene);
    vd.applyToMesh(src);
    src.hasVertexAlpha = true;
    const m = new StandardMaterial(`lootOutline_${key}`, scene);
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = Color3.Black();
    m.disableLighting = true;
    m.backFaceCulling = false;
    m.zOffset = -2;
    src.material = m;
    src.isPickable = false;
    src.setEnabled(false);
    cache.set(key, src);
  }
  const mesh = src.clone(name, null, true, false)!;
  mesh.setEnabled(true);
  mesh.isPickable = false;
  mesh.receiveShadows = false;
  mesh.hasVertexAlpha = true;
  return mesh;
}

/**
 * The loading gate's warm-up (GameView.warmBatches): one outline at half its darkness, a speck on `stage` until the
 * returned end. A player who starts far from every pickup built its program at the first glow they walked up to (58 ms on
 * the owner's phone).
 */
export function warmLootOutline(scene: Scene, stage: TransformNode, [inner, outer]: readonly [number, number] = [0.35, 0.55]): () => void {
  const mesh = createLootOutline(scene, inner, outer, 'prewarm_loot_outline');
  mesh.parent = stage;
  mesh.scaling.setAll(0.002);
  mesh.visibility = LOOT_OUTLINE.alpha / 2;
  mesh.alwaysSelectAsActiveMesh = true;
  return () => mesh.dispose(false, false);
}

/** The ring under a weapon dropped by the fallen. */
function dropRing(scene: Scene, name: string): Mesh {
  const ring = CreateCylinder(`${name}_ring`, { diameter: 0.6, height: 0.02, tessellation: 20 }, scene);
  ring.material = mat(scene, '#ffb03b', 0.5);
  ring.isPickable = false;
  return ring;
}

/**
 * The loading gate's warm-up (GameView.warmBatches): the ring under a dropped weapon, made as play makes it. No map holds
 * one, so the first player to fall built its program in the middle of the fight. A speck on `stage` until the returned
 * end; the shape and its material stay for play's rings.
 */
export function warmDropRing(scene: Scene, stage: TransformNode): () => void {
  const root = new TransformNode('prewarm_drop', scene);
  root.parent = stage;
  root.scaling.setAll(0.002);
  dropRing(scene, 'prewarm_drop').parent = root;
  instanceParts(scene, root);
  for (const m of root.getChildMeshes()) m.alwaysSelectAsActiveMesh = true;
  return () => root.dispose(false, false);
}

const sources = new WeakMap<Scene, Map<string, Mesh>>();

/**
 * In the game, a pickup's shapes are GPU instances of one mesh per shape and
 * material, shared by every pickup on the map (a map's dozens of pickups were
 * a draw call per box, ring and cross, drawn again into the shadow map).
 */
function instanceParts(scene: Scene, root: TransformNode): void {
  let cache = sources.get(scene);
  if (!cache) sources.set(scene, (cache = new Map()));
  for (const m of root.getChildMeshes(false)) {
    if (!(m instanceof MeshClass) || m.isAnInstance || !m.material) continue;
    const pos = m.getVerticesData('position');
    if (!pos) continue;
    let h = pos.length;
    for (let k = 0; k < pos.length; k++) h = (Math.imul(h, 31) + Math.round(pos[k]! * 1000)) | 0;
    const key = `${m.material.uniqueId}|${pos.length}|${h}`;
    let src = cache.get(key);
    if (!src || src.isDisposed()) {
      src = m.clone(`pickupShape_${cache.size}`, null, true, false)!;
      src.parent = null;
      // Parked out of sight: only its instances draw.
      src.position.set(0, -10000, 0);
      src.rotationQuaternion = null;
      src.rotation.setAll(0);
      src.scaling.setAll(1);
      src.isPickable = false;
      // From its first frame, not a frame later (the atmosphere's sweep of new meshes): one program, not two.
      src.receiveShadows = true;
      src.freezeWorldMatrix();
      cache.set(key, src);
    }
    const inst = src.createInstance(m.name);
    inst.parent = m.parent;
    inst.position.copyFrom(m.position);
    if (m.rotationQuaternion) inst.rotationQuaternion = m.rotationQuaternion.clone();
    else inst.rotation.copyFrom(m.rotation);
    inst.scaling.copyFrom(m.scaling);
    inst.isPickable = false;
    m.dispose(false, false);
  }
}

/** Power disc colours (pickups, MapMaker icons and the HUD). */
export const DISC_COLORS: Record<DiscPower, string> = { fast: '#ffe14a', triple: '#5ff2ff', split: '#ff6ad0', freeze: '#bff0ff' };

/** Grenade colour per kind on pickups. */
const THROWABLE_COLORS: Partial<Record<string, string>> = { frag: '#5e6a46', sticky: '#5ad24a', incendiary: '#ff7a2a', toxic: '#a8ff3a', vortex: '#b07aff', holy: '#ffd24a', cluster: '#f5d33a', sheep: '#f4f2ea', airstrike: '#ff4a2a', sandbag: '#b39b6b', rewind: '#8c6fd0', dynamite: '#b3261e', smoke: '#9aa0a6' };

/** Stripe colour per ammo type (pickups and MapMaker icons). */
const AMMO_COLORS: Record<AmmoType, string> = { light: '#f2e28a', rifle: '#e8a33a', shells: '#d8483a', sniper: '#5ab4e6', explosive: '#7a8a3a', cells: '#7dffb0', fuel: '#ff7a2a', chem: '#9a5ae0' };

/** Palette swatch colour for an item (MapMaker icons). */
export function itemColor(itemId: string): string {
  const fx = getItem(itemId)?.effect;
  if (!fx) return '#ff00ff';
  switch (fx.kind) {
    case 'health':
      return '#3fbf5a';
    case 'armor':
      return '#3c8dff';
    case 'ammo':
      return fx.ammo ? AMMO_COLORS[fx.ammo] : '#c9b33a';
    case 'throwable':
      return '#ff7a3d';
    case 'weapon':
      return '#ffb03b';
    case 'powerup':
      return fx.powerup === 'speed' ? '#36d6ff' : fx.powerup === 'damage' ? '#c03cff' : POWERUP_LOOKS[fx.powerup].color;
    case 'jetpack':
      return '#ff9a3d';
    case 'glider':
      return '#e2703a';
    case 'uav':
      return '#9fe8ff';
    case 'disc':
      return DISC_COLORS[fx.power];
  }
}

/** For test/cloudReadyWeapons.test.ts. */
export { mat as pickupMaterial };

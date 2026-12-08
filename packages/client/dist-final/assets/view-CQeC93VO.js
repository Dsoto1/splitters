import { X as rayBoxLocalHit, Y as BLOCK_HOLE_SLACK, Z as governedBits, _ as ReflectionProbe, $ as skyEnvironmentTextures, a0 as ignitionPoint, a1 as FresnelParameters, a2 as FX_MAP, E as governor, a3 as freshMaterials, a4 as CreateDecal, a5 as splatShape, a6 as shapeColours, a7 as shapeNormals, a8 as skyReflection, a9 as ClusteredLightContainer, aa as GlowLightPlan, ab as glowLampsWanted, ac as GLOW_LIGHT, ad as seeded, ae as POWERUP_LOOKS, af as lastingFx, ag as markWholeSceneDepth, ah as VolumetricLightScatteringPostProcess, ai as installMaterialWalk, aj as installDeviceBudget, ak as CityVisuals, al as ScenarioVisuals, am as configureGovernor, an as FoliageVisuals, ao as PatchFires, N as impactStyle, ap as Atmosphere, aq as WeatherVisuals, ar as loadMuzzleFlashes, as as GodotVfx, at as mappedPacks, au as MuzzleFlashRig, av as buildRoadMeshes, aw as mergePathMeshes, ax as buildPathMeshes, ay as BackdropVisuals, az as BorderVisuals, d as mapLiquids, aA as surfaceMap, i as isAmmoBoxPickup, aB as pickupRoom, aC as envBatchedOn, aD as SMALL_CASTER_REACH, aE as glowPieces, aF as LIQUID_LOOKS, aG as muzzleEffectFor, aH as mappedEffects, aI as governedShare, aJ as surfaceOfFace, aK as ACCENT_RANGE, aL as farFxSize, aM as gameplayFx, aN as meleeImpact, aO as weaponImpact, aP as governed, l as liquidAt, V as heldQuality, F as AMMO_BOX_MODEL, aQ as AMMO_BOX_KIT_HAND_SCALE, aR as governedShadowCharacters, aS as castSmall, aT as createPickupVisual, aU as PICKUP_HOVER, aV as lootGlowKey, aW as lootOutlineAlpha, aX as lootOutlineRadii, aY as createLootOutline, aZ as LOOT_GLOW_RANGE, a_ as lootGlowLevel, a$ as dropFall, b0 as DROP_LIE_HEIGHT, b1 as AMMO_BOX_KIT_SCALE, b2 as explosionFor, b3 as lastingKeys, x as floatSurface, b4 as arcFx, W as currentCap, b5 as FIRE_LIGHTS_MAX, b6 as PROP_CONTACTS } from "./weatherVisuals-Cidbrl9O.js";
import { M as MapStyler, v as visibleFaces, l as levelMipBias, p as propFlushLifts } from "./mapMeshes-CYhhdBNl.js";
import { z as DEFAULT_BLOOD, l as cachedWallSections, A as wallSectionIndex, e as environmentShapes } from "./scenarioDefs-COxoFbzP.js";
import { g as getProp, al as blockBoxes, y as boxQuat, at as boxBounds, B as buildMapDecor, ak as mapTerrainMesh, a9 as propBoxes, O as isBreakableProp, z as hungPropLift } from "./settle-CKvnYytC.js";
import { b as StandardMaterial, c as Color3, C as Color4, V as Vector3, M as Matrix, d as CreateBox, f as CreateDisc, Q as Quaternion, aI as RenderTargetTexture, ae as SphericalPolynomial, b4 as ImageProcessingConfiguration, a as CreateGround, g as Mesh, T as TransformNode, n as VertexBuffer, bT as SubMesh, i as VertexData, P as PBRMaterial, bE as RawTexture, j as Texture, F as FreeCamera, k as Constants, ay as PointLight, bw as MaterialPluginBase, G as RegisterClass, E as Effect, bs as InstancedMesh, ai as PostProcess, cg as MultiMaterial, br as KhronosTextureContainer2, ch as Animatable, S as Scene, ci as AbstractMesh, H as HemisphericLight, D as DirectionalLight, R as RenderingGroup, cj as Frustum } from "./babylon-ovio-Tqh.js";
import "./groundBuilder-Dx20EJnR.js";
import { j1 as shakeScale, dl as ease, at as reduceFlashing, gi as STATUS_FROZEN, gf as STATUS_BURN, gg as STATUS_POISON, gh as STATUS_SLOW, gj as STATUS_CHILL, g2 as ZONE_KINDS, fF as SMOKE, cc as perfOn, j2 as indicator, bo as loadGraphicsQuality, j3 as SkeletonSpace, j4 as propLodEdges, j5 as pickPropLevel, ez as lookTheme, j6 as wrapHours, j7 as lightsOnAt, j8 as cycleHours, j9 as easeLevel, ja as darkAt, jb as stepHours, jc as cycleStep, jd as WORLD_GRADE, je as DAY_SHADOW_STEP_SECONDS, g7 as POWERUP_OVERDRIVE_BIT, g6 as POWERUP_DAMAGE_BIT, g5 as POWERUP_SPEED_BIT, g9 as POWERUP_VAMPIRE_BIT, g8 as POWERUP_RAPID_BIT, P as PLAYER, aH as TICK_RATE, jf as PAIR_AWAY_DROP, jg as SHIELD_FACE_YAW, jh as freshWorld, ji as SHIELD_ARM_TURN, jj as shieldWearStage, jk as PairFlashGate, i8 as loadFirstPersonMode, M as ModelLibrary, a as CharacterLibrary, hU as testMode, gM as perfProbe, gR as COUNT, d as CreatureLibrary, jl as renderRatio, gO as loadRenderScale, e as CreatureAnimator, b as CharacterAnimator, jm as SHOT_OVERLAY_REACH, fy as SHIELD_ZONE, jn as probeRoom, jo as BLAST_FADE_IN, jp as SAFE_MUZZLE, gS as SYS, s as setCharacterLodZoom, iH as heldModel, iI as throwableModel, f as armsLookFor, jq as casingSide, jr as MIRROR_X, js as stepPairUp, jt as easeUp, ju as pairPlace, jv as pairReloadDip, jw as setCharacterLodCrowd, jx as byNumber, jy as CROWD_KEEP, bk as getLook, jz as seatDrawnYaw, fX as FX_PROTECTED, fZ as FX_PHANTOM, jA as animStepByShare, jB as animStep, jC as crowdStep, jD as rankIn, jE as ANIM_LOD_FAR, jF as ANIM_LOD_NEAR, dJ as angleDelta, cG as dodgeTicks, cT as FX_CLOAK, gd as FX_JET, jG as POSE_CHECK_EVERY_MS, jH as poseCheckOn, jI as PoseWatch, jJ as recordPoseReport, jK as NPC_LOOK_PREFIX, bZ as fitPlayerSkin, jL as disposeTree, fz as PROJECTILE_VISUALS, g3 as STREAM_VISUALS, ao as THROWABLE_DEFS, jM as blastStrength, jN as blastSize, d_ as smokeBlocks, b_ as useShieldArm3p, jO as setInstanceWrap } from "./index-ooCRoUEi.js";
import { weaponsReflectSky } from "./weaponFinish-C2z_swTU.js";
import { C as CreateCapsule } from "./capsuleBuilder-B2Pnx_LJ.js";
import { c as createMountNode, m as mountGun, d as mountTurret, e as setMountGlow, w as wheelsOf, s as suspensionOf } from "./mountVisuals-xUbqbzdj.js";
import { C as CreateCylinder } from "./cylinderBuilder-BaS2IXRK.js";
import { C as CreateLineSystem, a as CreateLines } from "./linesBuilder-DUv4olfZ.js";
import { C as CHUTE_GLIDER, e as INSIGNIA_CUTS, I as INSIGNIA_SHAPES, G as PHANTOM_SHOWN, a as CHUTE_PARACHUTE } from "./insignia-BiG4vjX1.js";
import { EnvironmentVisuals } from "./environmentVisuals-CqFtUEZG.js";
import { C as CreateTorus } from "./torusBuilder-BYhb6Qri.js";
import { C as CreatePlane } from "./shaderMaterial-CD3gKqrR.js";
import { C as CreateSphere } from "./sphereBuilder.pure-BOU5xGRI.js";
import { D as DynamicTexture } from "./dynamicTexture.pure-ZsgNwIKl.js";
import { h as envColliderDesc, b as bySquare, j as smallCasts, L as LoadOrder, u as useLoadOrder, d as createPropNode } from "./shadowGenerator-TA67ojle.js";
import "./materialPluginBase-fvN_d4CM.js";
import { S as ShaderLanguage } from "./envMaterials-JhCId8W0.js";
import { Q as SURFACE_TYPES, a1 as materialSurface, g as gunplayOf, a2 as propSurface } from "./gunplay-BPBINJUg.js";
import { S as SCOPE_FEEL, W as WEAPON_OPTICS, a as OPTIC_KINDS } from "./optics.generated-CP5pKkmC.js";
import { H as HIP_FOV, e as eyepieceOf, D as DEFAULT_RELIEF, h as hasGlass, o as opticOf, q as pictureScale, c as glassCentre, t as ironsPicture, l as opticFor, u as opticsVersion } from "./optics-eTLoF_66.js";
import { S as ShaderMaterial } from "./shaderMaterial.pure-Zwg4b1cD.js";
import { s as scaleWeaponModel } from "./weaponScale-CgVsQ0oJ.js";
import { SHIELD_ARM_3P } from "./shieldArm3p-nncS4_bh.js";
import { CLIP_NAME, attachOptic } from "./opticHousing-DlQKS920.js";
import { pickedAttachmentModels, attachmentModsFor, holdWith, attachmentSig, attachAttachments, attachmentsFor, muzzleReach, setBraced } from "./attachments-j-2AvABl.js";
import { h as hitboxForSpec, B as BodyHitbox } from "./hitboxOverlay-DjRnmKhi.js";
import { g as getWeapon, W as WEAPONS_BY_SLOT, w as weaponByCode, C as CORE_WEAPONS, a as weaponCode } from "./weaponTable-qFRFmUA6.js";
import { m as mapZiplines, h as hangDepth } from "./zipline-CGpWEjBK.js";
import { N as NC } from "./rapier-BmnBVapV.js";
import { l as lookBlood } from "./blood-BC7ILvJ9.js";
import { i as MOUNT_WRECK_FADE_SECONDS, z as mountDamageState } from "./mounts-p4MYijVk.js";
const INDOOR_REACH = 5;
const INDOOR_MARGIN = 0.75;
const CELL = 8;
function underCover(doc, boxes) {
  const covered = coverIndex(doc, boxes);
  const roofs = boxes.filter((b) => b.kind === "prop" && (b.max[0] - b.min[0]) * (b.max[2] - b.min[2]) >= ROOF_PROP_AREA).map((b) => ({ ...b, kind: "solid" }));
  const roofed = roofs.length ? coverIndex(doc, roofs) : null;
  return (at) => covered(at[0], at[2], at[1], null) || !!roofed && (roofed(at[0], at[2], at[1] + 0.5, null) || roofed(at[0], at[2], at[1] + 3.5, null));
}
const ROOF_PROP_AREA = 2;
function indoorProps(doc, boxes) {
  const covered = coverIndex(doc, boxes);
  return (e) => {
    const def = getProp(e.model);
    if (!def || e.model.startsWith("env.")) return false;
    const [x, y, z] = e.position;
    const top = y + def.size[1] * e.scale;
    const mid = y + (top - y) / 2;
    const m = INDOOR_MARGIN;
    return covered(x, z, top, null) && covered(x + m, z, top, mid) && covered(x - m, z, top, mid) && covered(x, z + m, top, mid) && covered(x, z - m, top, mid);
  };
}
function coverIndex(doc, boxes) {
  const grid = /* @__PURE__ */ new Map();
  for (const b of [...boxes, ...blockBoxes(doc)]) {
    if (b.kind === "barrier" || b.kind === "prop" || b.kind === "trim" || b.pitch || b.roll) continue;
    const r = b.yaw ? Math.hypot(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2 : 0;
    const cx = (b.min[0] + b.max[0]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const x0 = b.yaw ? cx - r : b.min[0];
    const x1 = b.yaw ? cx + r : b.max[0];
    const z0 = b.yaw ? cz - r : b.min[2];
    const z1 = b.yaw ? cz + r : b.max[2];
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) {
      for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
        const k = `${gx},${gz}`;
        const list = grid.get(k);
        if (list) list.push(b);
        else grid.set(k, [b]);
      }
    }
  }
  const inside = (b, x, z) => {
    let px = x;
    let pz = z;
    if (b.yaw) {
      const cx = (b.min[0] + b.max[0]) / 2;
      const cz = (b.min[2] + b.max[2]) / 2;
      const c = Math.cos(-b.yaw);
      const s = Math.sin(-b.yaw);
      px = cx + (x - cx) * c + (z - cz) * s;
      pz = cz - (x - cx) * s + (z - cz) * c;
    }
    return px >= b.min[0] && px <= b.max[0] && pz >= b.min[2] && pz <= b.max[2];
  };
  const covered = (x, z, top, mid) => {
    for (const b of grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const bottom = b.min[1];
      if (bottom >= top - 0.05 && bottom <= top + INDOOR_REACH && inside(b, x, z)) return true;
      if (mid !== null && b.min[1] <= mid && b.max[1] >= mid && inside(b, x, z)) return true;
    }
    return false;
  };
  return covered;
}
const GROUP_STATIC = 1;
const GROUP_DEBRIS = 2;
const GROUP_RAGDOLL = 4;
const groups = (member, filter) => member << 16 | filter;
function sameShape(a, b) {
  if (a.kind !== b.kind) return false;
  const near = (x, y) => Math.abs(x - y) < 0.01;
  if (a.kind === "capsule" && b.kind === "capsule") return near(a.halfHeight, b.halfHeight) && near(a.radius, b.radius);
  if (a.kind === "ball" && b.kind === "ball") return near(a.radius, b.radius);
  if (a.kind === "box" && b.kind === "box") return near(a.half.x, b.half.x) && near(a.half.y, b.half.y) && near(a.half.z, b.half.z);
  return false;
}
const EFFECTS_FLOOR_MARGIN = 20;
function vehicleDebris(radius) {
  return [
    { size: Math.max(1, radius * 0.4), count: 16, speed: 1.8 },
    { size: Math.max(0.8, radius * 0.3), count: 6, speed: 2.2 }
  ];
}
function debrisBurst(at, size, count, speed, rnd = Math.random) {
  const out = [];
  for (let k = 0; k < count; k++) {
    const s = size * (0.15 + rnd() * 0.2);
    const vel = { x: (rnd() - 0.5) * 6 * speed, y: (2 + rnd() * 4) * speed, z: (rnd() - 0.5) * 6 * speed };
    const spin = { x: rnd() * 8, y: rnd() * 8, z: rnd() * 8 };
    const start = { x: at.x + (rnd() - 0.5) * size, y: at.y + (rnd() - 0.5) * size, z: at.z + (rnd() - 0.5) * size };
    out.push({ size: s, start, vel, spin });
  }
  return out;
}
function debrisOverCap(list, max) {
  let lying = 0;
  for (const d of list) if (!d.shared) lying++;
  const out = [];
  for (let i = 0; i < list.length && lying > max; i++) {
    if (list[i].shared) continue;
    out.push(i);
    lying--;
  }
  return out;
}
function shapeBottom(sh) {
  if (sh.kind === "capsule") return Math.min(sh.a[1], sh.b[1]) - sh.r;
  const pts = sh.kind === "hull" ? sh.points : sh.positions;
  let y = Infinity;
  for (let i = 1; i < pts.length; i += 3) y = Math.min(y, pts[i]);
  return y;
}
const quickRemovals = { count: 0 };
function removeBodyQuick(world, body) {
  const set = world.colliders;
  if (typeof set?.unmapRemovedColliders !== "function") {
    world.removeRigidBody(body);
    return;
  }
  const own = Object.prototype.hasOwnProperty.call(set, "unmapRemovedColliders");
  const saved = set.unmapRemovedColliders;
  set.unmapRemovedColliders = skipUnmap;
  try {
    world.removeRigidBody(body);
    quickRemovals.count++;
  } finally {
    if (own) set.unmapRemovedColliders = saved;
    else delete set.unmapRemovedColliders;
  }
}
const skipUnmap = () => {
};
class EffectsWorld {
  /** Gravity a multiple of the usual (Lunar's floaty ragdolls, the gravity storm). */
  setGravityScale(scale) {
    this.world.gravity = { x: 0, y: -20 * Math.max(0.05, scale), z: 0 };
  }
  world;
  acc = 0;
  /** The level box behind each static collider (the terrain has none): what a shot hit, for its impact (stone, metal, wood …). */
  boxes = /* @__PURE__ */ new Map();
  /** The environment shape behind each environment collider (trunks, limbs, boulders, cliffs): its surface. */
  envSurfaces = /* @__PURE__ */ new Map();
  /** The lowest point of the level's static shapes (terrain, boxes, environment): nothing can rest below it. */
  floor;
  constructor(boxes, terrain = null, shapes = []) {
    this.world = new NC.World({ x: 0, y: -20, z: 0 });
    let floor = Infinity;
    if (terrain) for (let i = 1; i < terrain.positions.length; i += 3) floor = Math.min(floor, terrain.positions[i]);
    for (const b of boxes) floor = Math.min(floor, b.min[1]);
    const statics = groups(GROUP_STATIC, GROUP_DEBRIS | GROUP_RAGDOLL | GROUP_STATIC);
    if (terrain) this.world.createCollider(NC.ColliderDesc.trimesh(terrain.positions, terrain.indices).setCollisionGroups(statics));
    for (const sh of shapes) {
      const desc = envColliderDesc(sh);
      if (desc) this.envSurfaces.set(this.world.createCollider(desc.setCollisionGroups(statics).setFriction(0.9)).handle, sh.surface);
    }
    for (const b of boxes) {
      if (b.kind === "barrier" && b.sourceId !== "ground") continue;
      const hx = (b.max[0] - b.min[0]) / 2;
      const hy = (b.max[1] - b.min[1]) / 2;
      const hz = (b.max[2] - b.min[2]) / 2;
      const desc = NC.ColliderDesc.cuboid(hx, hy, hz).setTranslation(b.min[0] + hx, b.min[1] + hy, b.min[2] + hz).setCollisionGroups(statics).setFriction(0.9);
      if (b.pitch || b.roll) desc.setRotation(boxQuat(b.yaw, b.pitch, b.roll));
      else if (b.yaw) desc.setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) });
      const c = this.world.createCollider(desc);
      this.boxes.set(c.handle, b);
      if (b.breakWall !== void 0) this.wallParts(b.breakWall).standing.push(c);
    }
    for (const sh of shapes) floor = Math.min(floor, shapeBottom(sh));
    this.floor = Number.isFinite(floor) ? floor : 0;
    this.world.step();
  }
  /** Breakable walls (sim/breakWalls.ts): each section's colliders while it stands, and its remains once broken. */
  walls = /* @__PURE__ */ new Map();
  wallParts(k) {
    let w = this.walls.get(k);
    if (!w) this.walls.set(k, w = { standing: [], remains: [] });
    return w;
  }
  /** A breakable wall section's remains (they stop debris and ragdolls once it is broken). */
  addWallRemains(k, remains) {
    const statics = groups(GROUP_STATIC, GROUP_DEBRIS | GROUP_RAGDOLL | GROUP_STATIC);
    for (const b of remains) {
      const hx = (b.max[0] - b.min[0]) / 2;
      const hy = (b.max[1] - b.min[1]) / 2;
      const hz = (b.max[2] - b.min[2]) / 2;
      const c = this.world.createCollider(NC.ColliderDesc.cuboid(hx, hy, hz).setTranslation(b.min[0] + hx, b.min[1] + hy, b.min[2] + hz).setCollisionGroups(statics).setFriction(0.9));
      c.setEnabled(false);
      this.boxes.set(c.handle, b);
      this.wallParts(k).remains.push(c);
    }
  }
  /** A breakable wall section standing or broken: its colliders or its remains'. */
  setWallStanding(k, standing) {
    const w = this.walls.get(k);
    if (!w) return;
    for (const c of w.standing) c.setEnabled(standing);
    for (const c of w.remains) c.setEnabled(!standing);
  }
  /** A body this far down has fallen out of the world (through it, or off its edge): nothing will stop it now. */
  belowWorld(y) {
    return y < this.floor - EFFECTS_FLOOR_MARGIN;
  }
  /**
   * Where a debris chunk of half-height `half` starting at `start` should start so it isn't under the ground or in
   * a level shape: the first static surface under the burst's centre height (`at`), straight down over the chunk,
   * with the chunk lifted onto it when it starts below. A chunk started under the terrain's surface is beneath a
   * one-sided mesh with nothing below it and falls out of the world (a vehicle blowing up centres its burst only its
   * half-height above the ground, and scatters chunks over a cube up to 2.4 m across).
   */
  clearOfGround(at, start, half) {
    const top = Math.max(at.y, start.y) + half;
    const hit = this.raycast({ x: start.x, y: top, z: start.z }, { x: 0, y: -1, z: 0 }, top - start.y + half + 0.05);
    if (!hit) return start;
    const floor = top - hit.dist;
    return start.y - half < floor + 0.02 ? { x: start.x, y: floor + half + 0.02, z: start.z } : start;
  }
  /** Fixed 60 Hz steps taken so far (simulated time, for ragdolls' settle and freeze on slow frames too). */
  steps = 0;
  /** Advance by wall-clock `dt` in fixed 60 Hz steps (at most six per call, so a hitch can't snowball). */
  step(dt) {
    this.acc = Math.min(this.acc + dt, 6 / 60);
    while (this.acc >= 1 / 60) {
      this.stepWorld();
      this.steps++;
      this.acc -= 1 / 60;
    }
  }
  /**
   * One step of the world. Rapier's World.step() then walks every body and collider handle through a JS callback, and
   * every collider again, to pick up what the step made or removed itself (docs/PERF_96.md, "Performance round 4"):
   * on a map of a few thousand level colliders that was most of a step and half a megabyte of garbage each, as the
   * game's own physics found (sim/physics.ts, commit). Ours are all made and removed through the JS API, which keeps
   * its maps itself: the pipeline runs on its own, with a full walk now and then to be safe.
   */
  stepWorld() {
    const w = this.world;
    if (typeof w.physicsPipeline?.step !== "function" || typeof w.mapNewSoftBodies !== "function" || !("softBodies" in w) || this.steps % 600 === 0) {
      this.world.step();
      return;
    }
    w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
  }
  /**
   * First static surface along a ray: distance, the surface normal and the level box it belongs to (none: the
   * terrain), or the surface type of the environment shape it hit.
   */
  raycast(from, dir, maxDist) {
    const hit = this.world.castRayAndGetNormal(new NC.Ray(from, dir), maxDist, true, void 0, groups(65535, GROUP_STATIC));
    if (!hit) return null;
    const box = this.boxes.get(hit.collider.handle);
    const surface = this.envSurfaces.get(hit.collider.handle);
    return { dist: hit.timeOfImpact, normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z }, ...box ? { box } : {}, ...surface ? { surface } : {} };
  }
  /** First ragdoll body along a ray (a corpse in the way of a shot): the body, distance and surface normal. */
  raycastRagdoll(from, dir, maxDist) {
    const live = (c) => c.parent()?.isEnabled() ?? false;
    const hit = this.world.castRayAndGetNormal(new NC.Ray(from, dir), maxDist, true, void 0, groups(65535, GROUP_RAGDOLL), void 0, void 0, live);
    const body = hit?.collider.parent();
    return hit && body ? { body, dist: hit.timeOfImpact, normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z } } : null;
  }
  /** A dynamic body. Debris bumps into debris; ragdoll parts only into the level (their joints hold them together). */
  addBody(shape, pos, rot, layer, o = {}) {
    const body = this.world.createRigidBody(
      NC.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(rot).setLinvel(o.vel?.x ?? 0, o.vel?.y ?? 0, o.vel?.z ?? 0).setAngvel(o.spin ?? { x: 0, y: 0, z: 0 }).setLinearDamping(layer === "ragdoll" ? 0.6 : 0.1).setAngularDamping(layer === "ragdoll" ? 1.6 : 0.2).setCcdEnabled(true)
    );
    const desc = shape.kind === "box" ? NC.ColliderDesc.cuboid(shape.half.x, shape.half.y, shape.half.z) : shape.kind === "capsule" ? NC.ColliderDesc.capsule(shape.halfHeight, shape.radius) : NC.ColliderDesc.ball(shape.radius);
    desc.setDensity(o.density ?? 1).setFriction(0.8).setRestitution(layer === "debris" ? 0.3 : 0.05);
    desc.setCollisionGroups(layer === "debris" ? groups(GROUP_DEBRIS, GROUP_STATIC | GROUP_DEBRIS) : groups(GROUP_RAGDOLL, GROUP_STATIC));
    this.world.createCollider(desc, body);
    return body;
  }
  /** A ball joint holding two bodies together at a shared point (anchors in each body's own frame). */
  ballJoint(a, b, anchorA, anchorB, limits) {
    const j = this.world.createImpulseJoint(NC.JointData.spherical(anchorA, anchorB), a, b, true);
    if (limits) {
      j.setLocalFrame1(anchorA, limits.frameA);
      j.setLocalFrame2(anchorB, limits.frameB);
      const raw = this.world.impulseJoints.raw;
      raw.jointSetLimits(j.handle, NC.JointAxis.AngX, limits.x[0], limits.x[1]);
      raw.jointSetLimits(j.handle, NC.JointAxis.AngY, limits.y[0], limits.y[1]);
      raw.jointSetLimits(j.handle, NC.JointAxis.AngZ, limits.z[0], limits.z[1]);
    }
    return j;
  }
  removeJoint(j) {
    this.world.removeImpulseJoint(j, true);
  }
  // Ragdoll body pool: a body that stops simulating is parked (disabled) and reused by the next death, so a
  // blast that kills ten allocates nothing. Keyed by part (a forearm comes back as a forearm, nearly its size).
  parked = /* @__PURE__ */ new Map();
  /** Bodies handed out by the pool and not yet given back. */
  pooledOut = 0;
  /** Park a few ragdolls' worth of bodies up front (key and shape for each). */
  prewarm(parts, times) {
    for (let i = 0; i < times; i++) {
      for (const p of parts) {
        const body = this.addBody(p.shape, { x: 0, y: -1e3 - i, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, "ragdoll");
        body.setEnabled(false);
        let list = this.parked.get(p.key);
        if (!list) this.parked.set(p.key, list = []);
        list.push({ body, shape: p.shape });
      }
    }
  }
  /** A ragdoll part from the pool (or a new one): placed, moving, awake. */
  takeRagdollBody(key, shape, pos, rot, o = {}) {
    this.pooledOut++;
    const p = this.parked.get(key)?.pop();
    if (!p) {
      const body2 = this.addBody(shape, pos, rot, "ragdoll", o);
      this.shapes.set(body2.handle, shape);
      return body2;
    }
    const body = p.body;
    body.setEnabled(true);
    const c = body.collider(0);
    if (!sameShape(p.shape, shape) || !c) {
      if (c) this.world.removeCollider(c, false);
      const desc = shape.kind === "box" ? NC.ColliderDesc.cuboid(shape.half.x, shape.half.y, shape.half.z) : shape.kind === "capsule" ? NC.ColliderDesc.capsule(shape.halfHeight, shape.radius) : NC.ColliderDesc.ball(shape.radius);
      desc.setDensity(o.density ?? 1).setFriction(0.8).setRestitution(0.05).setCollisionGroups(groups(GROUP_RAGDOLL, GROUP_STATIC));
      this.world.createCollider(desc, body);
    } else c.setDensity(o.density ?? 1);
    this.shapes.set(body.handle, shape);
    body.setTranslation(pos, false);
    body.setRotation(rot, false);
    body.setLinvel(o.vel ?? { x: 0, y: 0, z: 0 }, false);
    body.setAngvel(o.spin ?? { x: 0, y: 0, z: 0 }, false);
    body.setLinearDamping(0.6);
    body.setAngularDamping(1.6);
    body.wakeUp();
    return body;
  }
  /** Give a ragdoll part back to the pool (its joints must be gone). */
  parkRagdollBody(key, body) {
    this.pooledOut--;
    body.setEnabled(false);
    const shape = this.shapes.get(body.handle);
    if (!shape) {
      removeBodyQuick(this.world, body);
      return;
    }
    let list = this.parked.get(key);
    if (!list) this.parked.set(key, list = []);
    list.push({ body, shape });
  }
  shapes = /* @__PURE__ */ new Map();
  remove(body) {
    removeBodyQuick(this.world, body);
  }
  free() {
    this.world.free();
  }
}
class MeshPool {
  constructor(make, max) {
    this.make = make;
    this.max = max;
  }
  make;
  max;
  free = [];
  /** A mesh, shown (its position, scale and the like are the caller's to set). */
  take() {
    const m = this.free.pop() ?? this.make();
    m.setEnabled(true);
    return m;
  }
  /** Done with a mesh: hidden for reuse. */
  give(m) {
    if (this.free.length >= this.max) {
      m.dispose();
      return;
    }
    m.setEnabled(false);
    this.free.push(m);
  }
  /**
   * Draw one of these for a few frames while the match loads, far out of sight, so its shader is built
   * then instead of at the first hit (a stall). `pose` sets it up the way it's drawn (scale, fade).
   */
  warm(pose = () => void 0, frames = 3) {
    const m = this.take();
    m.position.set(0, -1e4, 0);
    pose(m);
    m.alwaysSelectAsActiveMesh = true;
    const scene = m.getScene();
    let left = frames;
    const obs = scene.onAfterRenderObservable.add(() => {
      if (--left > 0) return;
      scene.onAfterRenderObservable.remove(obs);
      m.alwaysSelectAsActiveMesh = false;
      this.give(m);
    });
  }
  dispose() {
    for (const m of this.free) m.dispose();
    this.free.length = 0;
  }
}
const dropStep = new Vector3();
const dropDir = { x: 0, y: 0, z: 0 };
const BLOOD_PREF_KEY = "cs.blood";
function bloodPreference() {
  try {
    return localStorage.getItem(BLOOD_PREF_KEY) !== "off";
  } catch {
    return true;
  }
}
const LIQUID = { drops: 1, splats: true, puff: "mist", wet: true };
const STYLES = {
  map: { color: null, ...LIQUID },
  red: { color: DEFAULT_BLOOD.color, ...LIQUID },
  // MapMaker's quick picks (Alien, Coolant, Oil).
  green: { color: "#3f9b1f", ...LIQUID },
  blue: { color: "#2a7fd0", ...LIQUID },
  oil: { color: "#1b1b1f", ...LIQUID, drops: 0.8, fx: "blood.oil" },
  // Bone dust: a few pale chips and a dusty cloud, no splats.
  bone: { color: "#d4c8aa", drops: 0.5, splats: false, puff: "dust", wet: false },
  // Stone dust (a statue: Bronzer; owner, 2026-11-18): bone's chips and cloud, in grey.
  stone: { color: "#a6a39b", drops: 0.5, splats: false, puff: "dust", wet: false },
  // A ghost: no drops, no splats; a white-grey wisp that rises and fades (and the pack's, tinted so; owner, 2026-11-18: softer, not a pure white burst).
  spirit: { color: "#c4c6ca", drops: 0, splats: false, puff: "wisp", fx: "blood.spirit", wet: false }
};
const bloodStyle = (kind) => STYLES[kind ?? "map"];
const PUFFS = {
  mist: { size: 0.15, grow: 2.2, rise: 0, life: 0.25, count: 1, easeIn: 0 },
  dust: { size: 0.22, grow: 1.1, rise: 0.35, life: 0.7, count: 2, easeIn: 0 },
  // Eased in over a fifth of a second (no pop, Reduce flashing or not), then fading as it rises.
  wisp: { size: 0.18, grow: 0.8, rise: 0.8, life: 0.9, count: 2, easeIn: 0.2 }
};
function puffAlpha(kind, age) {
  const p = PUFFS[kind];
  const fade = Math.max(0, 1 - age / p.life);
  return p.easeIn > 0 ? Math.min(1, age / p.easeIn) * fade : fade;
}
const GRAVITY = 16;
const DROP_LIFE = 0.9;
const MAX_DROPS = 500;
const MAX_MIST = 64;
const EFFECT$2 = { effect: true };
class BloodVisuals {
  constructor(scene, physics, splats = null) {
    this.scene = scene;
    this.physics = physics;
    this.splats = splats;
    this.dropMat = new StandardMaterial("bloodDrop", scene);
    this.mistMat = new StandardMaterial("bloodMist", scene);
    this.mistMat.alpha = 0.35;
    for (const m of [this.dropMat, this.mistMat]) m.specularColor = new Color3(0.25, 0.25, 0.25);
    this.dropMat.diffuseColor = Color3.White();
    this.dropMat.emissiveColor = new Color3(0.15, 0.15, 0.15);
    this.mistMat.diffuseColor = Color3.White();
    this.mistMat.emissiveColor = new Color3(0.2, 0.2, 0.2);
    this.dropBase = CreateSphere("bloodDropBase", { diameter: 1, segments: 3 }, scene);
    this.dropBase.material = this.dropMat;
    this.dropBase.isPickable = false;
    this.dropBase.scaling.setAll(0);
    this.dropBase.alwaysSelectAsActiveMesh = true;
    this.dropBase.metadata = EFFECT$2;
    this.dropBase.registerInstancedBuffer("color", 4);
    this.dropBase.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.dropPool = new MeshPool(() => {
      const m = this.dropBase.createInstance("bloodDrop");
      m.isPickable = false;
      m.metadata = EFFECT$2;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_DROPS);
    this.mistBase = CreateSphere("bloodMistBase", { diameter: 1, segments: 4 }, scene);
    this.mistBase.material = this.mistMat;
    this.mistBase.isPickable = false;
    this.mistBase.metadata = EFFECT$2;
    this.mistBase.registerInstancedBuffer("color", 4);
    this.mistBase.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.mistBase.hasVertexAlpha = true;
    this.mistBase.scaling.setAll(0);
    this.mistBase.alwaysSelectAsActiveMesh = true;
    this.mistPool = new MeshPool(() => {
      const m = this.mistBase.createInstance("bloodMist");
      m.isPickable = false;
      m.metadata = EFFECT$2;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_MIST);
    this.setLook(DEFAULT_BLOOD.color, DEFAULT_BLOOD.amount);
  }
  scene;
  physics;
  splats;
  drops = [];
  mist = [];
  dropBase;
  dropPool;
  /** Mist: GPU instances of one sphere, faded by their instance colour's alpha (one draw for them all). */
  mistBase;
  mistPool;
  dropMat;
  mistMat;
  amount = DEFAULT_BLOOD.amount;
  /** The map's colour: blood for anyone whose character has no `blood` of its own. */
  mapColor = Color3.FromHexString(DEFAULT_BLOOD.color);
  mapHex = DEFAULT_BLOOD.color;
  kindColors = /* @__PURE__ */ new Map();
  enabled = true;
  /** Plays a pack effect at a hit (content/vfx.json map.gameplay `blood.oil`, `blood.spirit`); View sets it (and calms it with Reduce flashing). */
  onFx = null;
  /** Build blood's shaders while the match loads (see MeshPool.warm): a drop and mist (the splats' are Splats.warm's). */
  warm() {
    this.dropPool.warm((m) => m.scaling.setAll(0.05));
    this.mistPool.warm((m) => m.scaling.setAll(0.3));
  }
  setLook(color, amount) {
    this.amount = amount;
    this.mapColor = Color3.FromHexString(color);
    this.mapHex = color;
  }
  /** The splat a style leaves: oil's own look for oil, else blood in its colour (the map's when it has none). */
  splatOf(style, kind) {
    return { look: kind === "oil" ? "oil" : "blood", color: style.color ?? this.mapHex };
  }
  /** Blood is drawn (the map allows it and the player hasn't switched it off). */
  get on() {
    return this.enabled && this.amount !== "off";
  }
  /** A kill of a character of this kind makes the wet splat sound (blood is on and it bleeds a liquid). */
  wet(kind = null) {
    return this.on && bloodStyle(kind).wet;
  }
  colorOf(style) {
    if (!style.color) return this.mapColor;
    let c = this.kindColors.get(style.color);
    if (!c) this.kindColors.set(style.color, c = Color3.FromHexString(style.color));
    return c;
  }
  /**
   * A hit at `at`, the shot travelling along `dir`; `strength` 1 for a bullet, more for big hits; `kind` what the
   * character hit bleeds (its `blood`; null: the map's).
   */
  hit(at, dir, strength = 1, kind = null) {
    if (!this.on) return;
    const style = bloodStyle(kind);
    const color = this.colorOf(style);
    const heavy = this.amount === "heavy";
    const n = Math.round((heavy ? 14 : 6) * Math.min(2.5, strength) * style.drops);
    const splats = style.splats ? this.splatOf(style, kind) : null;
    const d = new Vector3(dir.x, dir.y, dir.z).normalize();
    for (let i = 0; i < n; i++) {
      const v2 = d.scale(2 + Math.random() * 3 * strength).add(new Vector3((Math.random() - 0.5) * 3, Math.random() * 2.2, (Math.random() - 0.5) * 3));
      this.drop(new Vector3(at.x, at.y, at.z), v2, color, splats);
    }
    const puff = PUFFS[style.puff];
    for (let i = 0; i < puff.count && this.mist.length < MAX_MIST; i++) {
      const m = this.mistPool.take();
      m.scaling.setAll(puff.size);
      const c = m.instancedBuffers.color;
      c.set(color.r, color.g, color.b, puff.easeIn ? 0 : 1);
      const k = i * 0.12;
      m.position.set(at.x + d.x * k + (Math.random() - 0.5) * k, at.y + d.y * k + Math.random() * k, at.z + d.z * k + (Math.random() - 0.5) * k);
      this.mist.push({ mesh: m, age: 0, kind: style.puff });
    }
    if (style.fx) this.onFx?.(style.fx, at);
    if (!splats) return;
    const wall = this.physics()?.raycast(at, { x: d.x, y: d.y, z: d.z }, heavy ? 3 : 1.8);
    if (wall) this.splat(new Vector3(at.x + d.x * wall.dist, at.y + d.y * wall.dist, at.z + d.z * wall.dist), wall.normal, 0.25 + Math.random() * 0.2 * strength, splats, d);
  }
  /** A kill: a bigger burst, and a small pool on the ground under the body (liquids only). */
  kill(at, kind = null) {
    if (!this.on) return;
    this.hit(at, { x: 0, y: 0.4, z: 0 }, 1.6, kind);
    const style = bloodStyle(kind);
    if (!style.splats) return;
    const ground = this.physics()?.raycast(at, { x: 0, y: -1, z: 0 }, 3);
    if (ground) this.splat(new Vector3(at.x, at.y - ground.dist, at.z), ground.normal, this.amount === "heavy" ? 0.9 : 0.55, this.splatOf(style, kind), null, true);
  }
  drop(pos, vel, color, splats) {
    if (this.drops.length >= MAX_DROPS) return;
    const mesh = this.dropPool.take();
    mesh.scaling.setAll(0.03 + Math.random() * 0.05);
    mesh.position.copyFrom(pos);
    mesh.instancedBuffers.color.set(color.r, color.g, color.b, 1);
    this.drops.push({ mesh, pos, vel, age: 0, splats });
  }
  /**
   * A splat (a wrapped decal: splatDecals.ts) of `radius` at `at` on a surface facing `normal`; `from` the way the
   * fluid was going (a splash runs on to a wall that way first). A kill's pool always lands; a hit's splats and the
   * drops' specks are skipped when the frame already built a few (a spray throws many).
   */
  splat(at, normal, radius, kind, from = null, pool = false) {
    this.splats?.land(kind.look, at, normal, radius * 2.6, { color: kind.color, from, optional: !pool, wall: radius > 0.2 });
  }
  /** Splats lying now (tests). */
  get splatCount() {
    return this.splats?.count ?? 0;
  }
  /** Move drops, fade mist and old splats. Call every frame. */
  update(dt) {
    const physics = this.physics();
    const drops = this.drops;
    let kept2 = 0;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.age += dt;
      d.vel.y -= GRAVITY * dt;
      const step = d.vel.scaleToRef(dt, dropStep);
      const len2 = step.length();
      let hit = null;
      if (len2 > 0 && physics) {
        dropDir.x = step.x / len2;
        dropDir.y = step.y / len2;
        dropDir.z = step.z / len2;
        hit = physics.raycast(d.pos, dropDir, len2);
      }
      if (hit || d.age > DROP_LIFE) {
        if (hit && d.splats && Math.random() < 0.6) this.splat(d.pos.add(step.scale(hit.dist / len2)), hit.normal, 0.05 + Math.random() * 0.09, d.splats, step.clone());
        this.dropPool.give(d.mesh);
        continue;
      }
      d.pos.addInPlace(step);
      d.mesh.position.copyFrom(d.pos);
      drops[kept2++] = d;
    }
    drops.length = kept2;
    const mist = this.mist;
    kept2 = 0;
    for (let i = 0; i < mist.length; i++) {
      const m = mist[i];
      m.age += dt;
      const p = PUFFS[m.kind];
      m.mesh.scaling.setAll(p.size + m.age * p.grow);
      m.mesh.position.y += p.rise * dt;
      m.mesh.instancedBuffers.color.a = puffAlpha(m.kind, m.age);
      if (m.age < p.life) mist[kept2++] = m;
      else this.mistPool.give(m.mesh);
    }
    mist.length = kept2;
  }
  dispose() {
    for (const d of this.drops) d.mesh.dispose();
    for (const m of this.mist) m.mesh.dispose();
    for (const p of [this.dropPool, this.mistPool]) p.dispose();
    this.mistBase.dispose();
    this.dropBase.dispose();
    for (const m of [this.dropMat, this.mistMat]) m.dispose();
  }
}
const SHAKE_MS = 650;
function blastShake(near, vehicle) {
  return near > 0 ? near * (vehicle ? 0.95 : 0.6) : 0;
}
function blastReach(radius, vehicle) {
  return radius * (vehicle ? 6 : 3.5);
}
const CRASH_REACH = 12;
function crashShake(near, n) {
  return near > 0 ? near * n * 0.6 : 0;
}
function shotShake(visual) {
  return visual >= 0.8 ? Math.min(0.25, visual * 0.15) : 0;
}
function addShake(left, amount, scale = shakeScale()) {
  if (scale <= 0 || amount <= 0) return scale <= 0 ? 0 : left;
  return Math.min(scale, left + amount * scale);
}
function shakeLeft(amount, ms) {
  return amount * Math.max(0, 1 - ms / SHAKE_MS);
}
function rollScale(scale = shakeScale(), reduceMotion = prefersReducedMotion()) {
  return reduceMotion ? 0 : scale;
}
function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
const PROP_HOLE_CAP = 24;
const PROP_HOLED_MAX = 40;
const isRoundProp = (model) => /drum|barrel|keg|cask/i.test(model);
function propHoleTargets(boxes, nodeOf, surfaceOf2, roundOf = () => false) {
  const byId = /* @__PURE__ */ new Map();
  for (const b of boxes) {
    const list = byId.get(b.sourceId);
    if (list) list.push(b);
    else byId.set(b.sourceId, [b]);
  }
  const out = [];
  for (const [id, list] of byId) {
    const node = nodeOf(id);
    if (!node) continue;
    const inv = node.computeWorldMatrix(true).clone().invert();
    let lo = [Infinity, Infinity, Infinity];
    let hi = [-Infinity, -Infinity, -Infinity];
    const parts = list.map((b) => {
      const c2 = new Vector3((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
      const half = { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 };
      const r = Math.hypot(half.x, half.y, half.z);
      lo = [Math.min(lo[0], c2.x - r), Math.min(lo[1], c2.y - r), Math.min(lo[2], c2.z - r)];
      hi = [Math.max(hi[0], c2.x + r), Math.max(hi[1], c2.y + r), Math.max(hi[2], c2.z + r)];
      const world = Matrix.RotationY(b.yaw ?? 0).multiply(Matrix.Translation(c2.x, c2.y, c2.z));
      return { rel: world.multiply(inv), half };
    });
    const c = { x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2 };
    const centre = Vector3.TransformCoordinatesFromFloatsToRef(c.x, c.y, c.z, inv, new Vector3());
    out.push({ node, boxes: parts, centre: { x: centre.x, y: centre.y, z: centre.z }, radius: Math.hypot(hi[0] - c.x, hi[1] - c.y, hi[2] - c.z), surface: surfaceOf2(id), round: roundOf(id) });
  }
  return out;
}
const boxWorld = new Matrix();
const centreNow = new Vector3();
function strikeProp(targets, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const len2 = dx * dx + dy * dy + dz * dz;
  if (len2 < 1e-6) return null;
  let best = null;
  for (const t of targets) {
    if (!t.node.isEnabled() || t.node.isDisposed()) continue;
    const root = t.node.computeWorldMatrix(true);
    Vector3.TransformCoordinatesFromFloatsToRef(t.centre.x, t.centre.y, t.centre.z, root, centreNow);
    const ox = centreNow.x - from.x;
    const oy = centreNow.y - from.y;
    const oz = centreNow.z - from.z;
    const k = Math.max(0, Math.min(1, (ox * dx + oy * dy + oz * dz) / len2));
    const ex = ox - dx * k;
    const ey = oy - dy * k;
    const ez = oz - dz * k;
    if (ex * ex + ey * ey + ez * ez > t.radius * t.radius) continue;
    for (const b of t.boxes) {
      b.rel.multiplyToRef(root, boxWorld);
      let hit = rayBoxLocalHit(from, to, boxWorld, b.half);
      if (hit && t.round && hit.normal.y === 0) hit = rayCylinderLocalHit(from, to, boxWorld, b.half);
      if (hit && (!best || hit.dist < best.hit.dist)) best = { t, hit, rel: b.rel };
    }
  }
  if (!best) return null;
  const point2 = Vector3.TransformCoordinates(best.hit.point, best.rel);
  const normal = Vector3.TransformNormal(best.hit.normal, best.rel).normalize();
  const world = best.t.node.getWorldMatrix();
  const wp = Vector3.TransformCoordinates(point2, world);
  const wn = Vector3.TransformNormal(normal, world).normalize();
  return { node: best.t.node, local: { dist: best.hit.dist, point: point2, normal }, point: { x: wp.x, y: wp.y, z: wp.z }, normal: { x: wn.x, y: wn.y, z: wn.z }, surface: best.t.surface };
}
function rayCylinderLocalHit(from, to, world, half) {
  const len2 = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  if (len2 < 0.05) return null;
  const inv = world.clone().invert();
  const a = Vector3.TransformCoordinates(new Vector3(from.x, from.y, from.z), inv);
  const d = Vector3.TransformCoordinates(new Vector3(to.x, to.y, to.z), inv).subtractInPlace(a);
  const r = Math.min(half.x, half.z);
  const qa = d.x * d.x + d.z * d.z;
  if (qa < 1e-12) return null;
  const qb = 2 * (a.x * d.x + a.z * d.z);
  const qc = a.x * a.x + a.z * a.z - r * r;
  const disc = qb * qb - 4 * qa * qc;
  if (disc < 0) return null;
  const t = (-qb - Math.sqrt(disc)) / (2 * qa);
  if (t < 0) return null;
  const point2 = a.add(d.scale(t));
  if (Math.abs(point2.y) > half.y) return null;
  const dist2 = t * len2;
  if (Math.abs(dist2 - len2) > BLOCK_HOLE_SLACK) return null;
  return { dist: dist2, point: point2, normal: new Vector3(point2.x, 0, point2.z).normalize() };
}
class HoleBook {
  constructor(cap, maxProps) {
    this.cap = cap;
    this.maxProps = maxProps;
  }
  cap;
  maxProps;
  rings = /* @__PURE__ */ new Map();
  /** A hole on `key`: the slot it takes, how many holes `key` now has, and the prop given up to make room (if any). */
  add(key) {
    let r = this.rings.get(key);
    let evicted = null;
    if (r) this.rings.delete(key);
    else {
      if (this.rings.size >= this.maxProps) {
        evicted = this.rings.keys().next().value;
        this.rings.delete(evicted);
      }
      r = { count: 0, next: 0 };
    }
    this.rings.set(key, r);
    const slot = r.next;
    r.next = (r.next + 1) % this.cap;
    r.count = Math.min(this.cap, r.count + 1);
    return { slot, count: r.count, evicted };
  }
  /** `key` broke or came back: no holes. True if it had any. */
  clear(key) {
    return this.rings.delete(key);
  }
  count(key) {
    return this.rings.get(key)?.count ?? 0;
  }
  /** Props holed now. */
  get size() {
    return this.rings.size;
  }
  keys() {
    return this.rings.keys();
  }
}
const LOOKS = {
  wood: { key: "wood", tint: [1.25, 1, 0.72], scale: 1 },
  metal: { key: "metal", tint: [1.35, 1.4, 1.5], scale: 0.7 },
  stone: { key: "stone", tint: [1.05, 1.05, 1.05], scale: 1.15 },
  glass: { key: "glass", tint: [1.5, 1.65, 1.8], scale: 0.75 },
  soft: { key: "soft", tint: [0.72, 0.64, 0.55], scale: 1.25 },
  plain: { key: "plain", tint: [1, 1, 1], scale: 1 }
};
function holeLook(surface) {
  const sound = surface ? SURFACE_TYPES[surface]?.impact.sound : void 0;
  switch (sound) {
    case "wood":
      return LOOKS.wood;
    case "metal":
    case "sheet":
      return LOOKS.metal;
    case "hard":
    case "stone":
      return LOOKS.stone;
    case "glass":
    case "ice":
      return LOOKS.glass;
    case "soft":
      return LOOKS.soft;
    default:
      return LOOKS.plain;
  }
}
const BULLET_SPEED = 260;
const MAX_BLOCK_HOLES = 48;
const MAX_HOLES = 700;
let holeStamp = 0;
const STREAK_LENGTH = 2.2;
const DUST = new Color3(0.55, 0.52, 0.47);
const dustColours = /* @__PURE__ */ new Map();
function dustColour(hex) {
  if (!hex) return DUST;
  let c = dustColours.get(hex);
  if (!c) dustColours.set(hex, c = Color3.FromHexString(hex));
  return c;
}
const MAX_POOLED_STREAKS = 256;
const MAX_SPARKS = 600;
const MAX_CHIPS = 300;
const MAX_DUST = 200;
const MAX_PUFFS = 120;
const EFFECT$1 = { effect: true };
const CHIP_KINDS = {
  // Long thin slivers that spin fast.
  splinters: { sx: 1.25, sy: 0.4, sz: 0.3, fall: 9.8, drag: 1.5, spin: 14, speed: 1.1 },
  // Flat flakes that drift down slowly.
  leaves: { sx: 1.3, sy: 0.25, sz: 1.4, fall: 3.2, drag: 3.5, spin: 5, speed: 0.8 },
  // Chunky stone and brick grit that drops hard.
  grit: { sx: 0.75, sy: 1.6, sz: 1.1, fall: 12, drag: 1, spin: 8, speed: 1 },
  // Clods of earth, sand or snow thrown up and falling back.
  clods: { sx: 0.8, sy: 1.8, sz: 1.2, fall: 11, drag: 1.2, spin: 4, speed: 0.75 },
  // Thin bright slivers of glass or ice.
  shards: { sx: 1.2, sy: 0.2, sz: 0.8, fall: 10, drag: 1.2, spin: 16, speed: 1.2 }
};
function chipKind(surface) {
  const t = surface ? SURFACE_TYPES[surface] : void 0;
  if (!t) return CHIP_KINDS.grit;
  const debris = t.impact.debris;
  if (debris.includes("splinters")) return CHIP_KINDS.splinters;
  if (debris.includes("leaves")) return CHIP_KINDS.leaves;
  if (t.impact.sound === "glass" || t.impact.sound === "ice") return CHIP_KINDS.shards;
  if (t.impact.sound === "soft") return CHIP_KINDS.clods;
  return CHIP_KINDS.grit;
}
const calmSparks = (n) => n <= 0 ? 0 : Math.max(1, Math.round(n / 3));
const scratchA = new Vector3();
const scratchB = new Vector3();
class ImpactVisuals {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.streak = CreateBox("bulletStreak", { width: 0.025, height: 0.025, depth: 1 }, scene);
    this.streak.bakeTransformIntoVertices(Matrix.Translation(0, 0, -0.5));
    const streakMat = new StandardMaterial("bulletStreakMat", scene);
    streakMat.disableLighting = true;
    streakMat.emissiveColor = Color3.White();
    this.streak.material = streakMat;
    this.streak.registerInstancedBuffer("color", 4);
    this.streak.instancedBuffers.color = new Color4(1, 0.9, 0.6, 1);
    this.prepareSource(this.streak);
    this.spark = CreateSphere("impactSpark", { diameter: 1, segments: 2 }, scene);
    const sparkMat = new StandardMaterial("impactSparkMat", scene);
    sparkMat.disableLighting = true;
    sparkMat.emissiveColor = new Color3(1, 0.78, 0.35);
    this.spark.material = sparkMat;
    this.prepareSource(this.spark);
    this.sparkPool = new MeshPool(() => {
      const m = this.spark.createInstance("spark");
      m.isPickable = false;
      return m;
    }, MAX_SPARKS);
    this.chip = CreateBox("impactChip", { width: 1, height: 0.35, depth: 0.5 }, scene);
    const chipMat = new StandardMaterial("impactChipMat", scene);
    chipMat.diffuseColor = new Color3(1, 1, 1);
    chipMat.specularColor = Color3.Black();
    this.chip.material = chipMat;
    this.chip.metadata = EFFECT$1;
    this.chip.registerInstancedBuffer("color", 4);
    this.chip.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.prepareSource(this.chip);
    this.chipPool = new MeshPool(() => {
      const m = this.chip.createInstance("chip");
      m.isPickable = false;
      m.metadata = EFFECT$1;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_CHIPS);
    this.puffPool = new MeshPool(() => {
      const m = CreateSphere("puff", { diameter: 1, segments: 4 }, scene);
      m.isPickable = false;
      m.metadata = EFFECT$1;
      return m;
    }, MAX_PUFFS);
    this.dustMat = new StandardMaterial("impactDustMat", scene);
    this.dustMat.diffuseColor = new Color3(1, 1, 1);
    this.dustMat.specularColor = Color3.Black();
    this.dustMat.alpha = 0.5;
    this.dust = CreateSphere("impactDust", { diameter: 1, segments: 4 }, scene);
    this.dust.material = this.dustMat;
    this.dust.metadata = EFFECT$1;
    this.dust.registerInstancedBuffer("color", 4);
    this.dust.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.dust.hasVertexAlpha = true;
    this.prepareSource(this.dust);
    this.dustPool = new MeshPool(() => {
      const m = this.dust.createInstance("dust");
      m.isPickable = false;
      m.metadata = EFFECT$1;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_DUST);
    this.holes = CreateDisc("bulletHoles", { radius: 0.05, tessellation: 10 }, scene);
    const holeMat = new StandardMaterial("bulletHoleMat", scene);
    holeMat.diffuseTexture = holeTexture(scene);
    holeMat.diffuseTexture.hasAlpha = true;
    holeMat.useAlphaFromDiffuseTexture = true;
    holeMat.specularColor = new Color3(0.05, 0.05, 0.05);
    holeMat.zOffset = -3;
    holeMat.backFaceCulling = false;
    this.holes.material = holeMat;
    this.holes.isPickable = false;
    this.holes.alwaysSelectAsActiveMesh = true;
    this.holes.thinInstanceSetBuffer("matrix", this.holeMatrices, 16, false);
    this.holes.thinInstanceSetBuffer("color", this.holeColors, 4, false);
    this.holes.thinInstanceCount = 0;
  }
  scene;
  physics;
  bullets = [];
  streakPool = [];
  sparks = [];
  /** Splinters, leaves and grit: lit flakes tinted per instance (the surface type's chip colour), falling like sparks. */
  chips = [];
  chip;
  chipPool;
  puffs = [];
  streak;
  spark;
  sparkPool;
  /** Wall-hit dust: GPU instances of one sphere, faded by their instance colour's alpha (one draw for them all). */
  dust;
  dustPool;
  dusts = [];
  /** Dust and smoke puffs (each its own mesh: they fade one by one). */
  puffPool;
  holes;
  dustMat;
  holeCount = 0;
  holeNext = 0;
  /** Holes made since the last upload (first and last index): sent to the GPU once a frame, not the whole buffer per hit. */
  holeDirty = null;
  holeMatrices = new Float32Array(MAX_HOLES * 16);
  /** Each level hole's tint (its surface's look, propHoles.ts holeLook): wood warm, metal bright, glass and ice frosted, soft ground dark. */
  holeColors = new Float32Array(MAX_HOLES * 4).fill(1);
  /** Which hole each level slot holds now (HoleRef.stamp). */
  holeStamps = new Uint32Array(MAX_HOLES);
  /** Holes taken away again (removeHole; tests). */
  holesRemoved = 0;
  /** Spent spark and chip records, reused (automatic fire into a wall would otherwise make objects every round). */
  sparkFree = [];
  dustFree = [];
  /** Holes on blocks the scenario drives, by the block's body (holeOn); they go with the block's meshes. */
  blockHoles = /* @__PURE__ */ new WeakMap();
  /** Holes on breakable props (propHoles.ts): which props have how many (a cap each, a budget of props), and their meshes. */
  propBook = new HoleBook(PROP_HOLE_CAP, PROP_HOLED_MAX);
  propHoleMeshes = /* @__PURE__ */ new Map();
  /** The hole decal tinted for a surface (wood, metal, stone), made once each. */
  holeLookMats = /* @__PURE__ */ new Map();
  /** Sources stay enabled (instances draw only while their source does) but shrunk away. */
  prepareSource(m) {
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
    m.scaling.setAll(0);
  }
  /**
   * A round flying from `from` to `to`; `onArrive` runs when it gets there.
   * `speed` is its real velocity (bullets) and `tracer: false` flies it
   * without a streak (tracer intervals, GUNPLAY_SPEC §31): it still lands.
   */
  fire(from, to, color, onArrive, startAt = 0, opts = {}) {
    const a = new Vector3(from.x, from.y, from.z);
    const d = new Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
    const dist2 = d.length();
    if (dist2 < 0.05) {
      onArrive?.();
      return;
    }
    d.scaleInPlace(1 / dist2);
    const speed = opts.speed ?? BULLET_SPEED;
    const length = Math.min(12, STREAK_LENGTH * Math.max(1, speed / BULLET_SPEED));
    if (opts.tracer === false) {
      this.bullets.push({ mesh: null, from: a, dir: d, dist: dist2, travelled: Math.min(startAt, dist2 * 0.5), speed, length, onArrive, to: new Vector3(to.x, to.y, to.z), ...opts.start ? { start: opts.start } : {} });
      return;
    }
    const mesh = this.streakPool.pop() ?? this.streak.createInstance("bullet");
    mesh.setEnabled(true);
    mesh.scaling.set(1, 1, 0.01);
    const c = Color3.FromHexString(color);
    mesh.instancedBuffers.color = new Color4(Math.min(1, c.r * 0.6 + 0.5), Math.min(1, c.g * 0.6 + 0.5), Math.min(1, c.b * 0.6 + 0.45), 1);
    mesh.isPickable = false;
    mesh.rotationQuaternion = new Quaternion();
    Quaternion.FromUnitVectorsToRef(Vector3.Forward(), d, mesh.rotationQuaternion);
    mesh.position.copyFrom(a);
    this.bullets.push({ mesh, from: a, dir: d, dist: dist2, travelled: Math.min(startAt, dist2 * 0.5), speed, length, onArrive, to: new Vector3(to.x, to.y, to.z), ...opts.start ? { start: opts.start } : {} });
  }
  /** The last rounds' starts as settled, tracer or not (tests: the start against the muzzle as drawn that frame), newest last. */
  settled = [];
  settledCount = 0;
  /**
   * Tracers that leave a gun start on its muzzle as drawn (grips auto-fit, owner 2026-11-18: bullets out of the gun,
   * especially in third person). A shot is fired before the frame places the guns (your character's in third person
   * moves with you, everyone's with their aim), so the muzzle known then is the frame before's, up to 10 cm behind a
   * running gun. Run once the guns are placed (view.ts followMuzzles): each new tracer's start moves onto its gun's
   * muzzle, still flying to the same point (the hit comes from the aim, as before), the part already flown kept.
   */
  settleStarts(frame) {
    for (const b of this.bullets) {
      if (!b.start) continue;
      const p = b.start();
      b.start = void 0;
      if (!p) continue;
      b.from.set(p.x, p.y, p.z);
      b.to.subtractToRef(b.from, b.dir);
      const dist2 = b.dir.length();
      if (dist2 < 0.05) continue;
      b.dir.scaleInPlace(1 / dist2);
      b.dist = dist2;
      b.travelled = Math.min(b.travelled, dist2 * 0.5);
      if (b.mesh) {
        Quaternion.FromUnitVectorsToRef(Vector3.Forward(), b.dir, b.mesh.rotationQuaternion ??= new Quaternion());
        const head = Math.min(b.travelled, b.dist);
        b.mesh.position.copyFrom(b.from.add(b.dir.scale(head)));
        b.mesh.scaling.z = Math.max(0.01, head - Math.max(0, head - b.length));
      }
      this.settled.push({ from: { x: p.x, y: p.y, z: p.z }, frame, n: ++this.settledCount, tracer: !!b.mesh });
      if (this.settled.length > 32) this.settled.shift();
    }
  }
  /** Done with a streak: back to the pool (hidden), or disposed past the pool's size. */
  release(mesh) {
    if (this.streakPool.length >= MAX_POOLED_STREAKS) {
      mesh.dispose();
      return;
    }
    mesh.setEnabled(false);
    this.streakPool.push(mesh);
  }
  /** Where a shot ending at `to` (coming from `from`) hits the level, if it does: point and surface normal. */
  surfaceHit(from, to) {
    const world = this.physics();
    if (!world) return null;
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len2 = Math.hypot(d.x, d.y, d.z);
    if (len2 < 0.05) return null;
    const dir = { x: d.x / len2, y: d.y / len2, z: d.z / len2 };
    const hit = world.raycast(from, dir, len2 + 0.15);
    if (!hit || Math.abs(hit.dist - len2) > 0.35) return null;
    return { point: { x: from.x + dir.x * hit.dist, y: from.y + dir.y * hit.dist, z: from.z + dir.z * hit.dist }, normal: hit.normal, ...hit.box ? { box: hit.box } : {}, ...hit.surface ? { surface: hit.surface } : {} };
  }
  /**
   * A round hitting a wall or floor: a hole that stays (not in foliage), sparks, chips and dust, as the surface type's
   * `style` says (content/vfx.json map.impacts and content/surface-types.json, game/fxMap.ts: metal throws sparks, wood
   * and bark long splinters, foliage leaves that flutter, stone and brick grit, soil clods, glass and ice shards, each
   * its own dust; the hole tinted and sized for the surface, propHoles.ts holeLook). `calm` (Reduce flashing) thins the
   * sparks to a third, smaller and shorter-lived. No allocation per hit: records and meshes come from pools.
   */
  wallImpact(point2, normal, size = 1, style) {
    const n = scratchA.set(normal.x, normal.y, normal.z).normalize();
    const made = style?.hole !== false ? this.hole(point2, n, size, style?.surface) : null;
    this.impactBits(point2, n, size, style);
    return made;
  }
  /** A wall impact's sparks, chips and dust (wallImpact). */
  impactBits(point2, n, size, style) {
    const calm = !!style?.calm;
    const thin = governedBits(this.scene.activeCamera?.globalPosition, point2);
    const sparks = Math.round((calm ? calmSparks(style?.sparks ?? 5) : style?.sparks ?? 5) * thin);
    for (let i = 0; i < sparks && this.sparks.length < MAX_SPARKS; i++) {
      const mesh = this.sparkPool.take();
      mesh.scaling.setAll((0.025 + Math.random() * 0.02) * (calm ? 0.7 : 1));
      const s = this.sparkRecord(mesh, point2.x + n.x * 0.03, point2.y + n.y * 0.03, point2.z + n.z * 0.03, (calm ? 0.12 : 0.18) + Math.random() * (calm ? 0.08 : 0.15));
      const k = 2 + Math.random() * 3;
      s.vel.set(n.x * k + (Math.random() - 0.5) * 4, n.y * k + Math.random() * 3, n.z * k + (Math.random() - 0.5) * 4);
      mesh.position.copyFrom(s.pos);
      this.sparks.push(s);
    }
    const chips = Math.round((style?.chips ?? 0) * thin);
    if (chips > 0) {
      const chipColour = dustColour(style?.chip);
      const kind = chipKind(style?.surface);
      for (let i = 0; i < chips && this.chips.length < MAX_CHIPS; i++) {
        const mesh = this.chipPool.take();
        const c2 = (0.035 + Math.random() * 0.035) * Math.min(1.4, size);
        mesh.scaling.set(c2 * kind.sx, c2 * kind.sy, c2 * kind.sz);
        mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        mesh.instancedBuffers.color.set(chipColour.r, chipColour.g, chipColour.b, 1);
        const s = this.sparkRecord(mesh, point2.x + n.x * 0.04, point2.y + n.y * 0.04, point2.z + n.z * 0.04, 0.45 + Math.random() * 0.35);
        const k = (1.5 + Math.random() * 2.5) * kind.speed;
        s.vel.set(n.x * k + (Math.random() - 0.5) * 3 * kind.speed, n.y * k + Math.random() * 2.5 * kind.speed, n.z * k + (Math.random() - 0.5) * 3 * kind.speed);
        s.fall = kind.fall;
        s.drag = kind.drag;
        s.spinX = kind.spin * (0.6 + Math.random() * 0.8);
        s.spinZ = kind.spin * 0.6 * (Math.random() - 0.5) * 2;
        if (kind === CHIP_KINDS.leaves) s.life += 0.5;
        mesh.position.copyFrom(s.pos);
        this.chips.push(s);
      }
    }
    if (style?.dust === null || this.dusts.length >= MAX_DUST) return;
    const dust = this.dustPool.take();
    dust.position.set(point2.x + n.x * 0.12, point2.y + n.y * 0.12, point2.z + n.z * 0.12);
    dust.scaling.setAll(0.05);
    const c = dustColour(style?.dust);
    dust.instancedBuffers.color.set(c.r, c.g, c.b, 1);
    const d = this.dustFree.pop() ?? { mesh: dust, age: 0, life: 0, grow: 0 };
    d.mesh = dust;
    d.age = 0;
    d.life = 0.45;
    d.grow = 0.5 * size * (style?.dustSize ?? 1);
    this.dusts.push(d);
  }
  /** A spark or chip record from the free list (or a new one while the list fills), at x, y, z, still. */
  sparkRecord(mesh, x, y, z, life) {
    const s = this.sparkFree.pop() ?? { mesh, pos: new Vector3(), vel: new Vector3(), age: 0, life: 0, fall: 14, drag: 0, spinX: 0, spinZ: 0 };
    s.mesh = mesh;
    s.pos.set(x, y, z);
    s.vel.set(0, 0, 0);
    s.age = 0;
    s.life = life;
    s.fall = 14;
    s.drag = 0;
    s.spinX = 9;
    s.spinZ = 6;
    return s;
  }
  /** Bits of glass off a pane that stopped a round (bulletproof glass, a pane about to break): pale shards, no hot sparks. */
  glassChips(point2, normal, count = 4) {
    this.wallImpact(point2, normal, 0.8, { surface: "glass", sparks: 0, dust: null, dustSize: 0, chips: count, chip: "#e4f0f4", hole: false });
  }
  /** A bullet hole that stays for the match (the oldest reused past MAX_HOLES), tinted and sized for its surface. */
  hole(point2, n, size, surface) {
    const look = holeLook(surface);
    const slot = this.holeNext;
    holeMatrix(point2, n, size * look.scale).copyToArray(this.holeMatrices, this.holeNext * 16);
    const stamp = this.holeStamps[slot] = ++holeStamp;
    const o = this.holeNext * 4;
    this.holeColors[o] = look.tint[0];
    this.holeColors[o + 1] = look.tint[1];
    this.holeColors[o + 2] = look.tint[2];
    this.holeColors[o + 3] = 1;
    this.holeDirty = this.holeDirty ? [Math.min(this.holeDirty[0], this.holeNext), Math.max(this.holeDirty[1], this.holeNext)] : [this.holeNext, this.holeNext];
    this.holeNext = (this.holeNext + 1) % MAX_HOLES;
    this.holeCount = Math.min(MAX_HOLES, this.holeCount + 1);
    this.holes.thinInstanceCount = this.holeCount;
    return { mesh: this.holes, buf: this.holeMatrices, stamps: this.holeStamps, slot, stamp, level: true, normal: { x: n.x, y: n.y, z: n.z } };
  }
  /** Whether a hole is still the one made (its slot not reused, its block or prop still holed). */
  holeLive(ref) {
    return !ref.mesh.isDisposed() && ref.stamps[ref.slot] === ref.stamp;
  }
  /** Take a hole away (nothing if it is gone already). */
  removeHole(ref) {
    if (!this.holeLive(ref)) return;
    ref.buf.fill(0, ref.slot * 16, ref.slot * 16 + 16);
    ref.stamps[ref.slot] = 0;
    this.holesRemoved++;
    this.holeUpdated(ref);
  }
  /** Slide a level hole along its face by `by` (world metres); false when it can't (gone, not the level's, or off its face). */
  moveHole(ref, by) {
    if (!ref.level || !this.holeLive(ref)) return false;
    const n = ref.normal;
    if (Math.abs(by.x * n.x + by.y * n.y + by.z * n.z) > 0.02) return false;
    const o = ref.slot * 16;
    ref.buf[o + 12] += by.x;
    ref.buf[o + 13] += by.y;
    ref.buf[o + 14] += by.z;
    this.holeUpdated(ref);
    return true;
  }
  /** Where a hole is now (its matrix's translation: in its owner's frame for a block's or prop's), for tests. */
  holeAt(ref) {
    if (!this.holeLive(ref)) return null;
    const o = ref.slot * 16;
    return { x: ref.buf[o + 12], y: ref.buf[o + 13], z: ref.buf[o + 14] };
  }
  holeUpdated(ref) {
    if (ref.level) this.holeDirty = this.holeDirty ? [Math.min(this.holeDirty[0], ref.slot), Math.max(this.holeDirty[1], ref.slot)] : [ref.slot, ref.slot];
    else ref.mesh.thinInstanceBufferUpdated("matrix");
  }
  /**
   * A bullet hole on a block the scenario drives (blockHoles.ts): `point` and `normal` in the block body's own frame.
   * The holes are thin instances of a disc parented to the body, so they ride a mover and break away with the block;
   * up to MAX_BLOCK_HOLES a block (the oldest reused). Cleared when the block comes back (clearHolesOn).
   */
  holeOn(body, point2, normal, size, surface) {
    let h = this.blockHoles.get(body);
    const look = holeLook(surface);
    if (!h || h.mesh.isDisposed()) {
      const mesh = CreateDisc(`${body.name}_holes`, { radius: 0.05, tessellation: 10 }, this.scene);
      mesh.material = this.holeMaterial(look.key, look.tint);
      mesh.isPickable = false;
      mesh.parent = body;
      const buf = new Float32Array(MAX_BLOCK_HOLES * 16);
      mesh.thinInstanceSetBuffer("matrix", buf, 16, false);
      mesh.thinInstanceCount = 0;
      h = { mesh, buf, stamps: new Uint32Array(MAX_BLOCK_HOLES), count: 0, next: 0 };
      this.blockHoles.set(body, h);
    }
    const n = new Vector3(normal.x, normal.y, normal.z).normalize();
    holeMatrix(point2, n, size * look.scale).copyToArray(h.buf, h.next * 16);
    const slot = h.next;
    const stamp = h.stamps[slot] = ++holeStamp;
    h.next = (h.next + 1) % MAX_BLOCK_HOLES;
    h.count = Math.min(MAX_BLOCK_HOLES, h.count + 1);
    h.mesh.thinInstanceCount = h.count;
    h.mesh.thinInstanceBufferUpdated("matrix");
    return { mesh: h.mesh, buf: h.buf, stamps: h.stamps, slot, stamp, level: false, normal: { x: n.x, y: n.y, z: n.z } };
  }
  /** A block came back (respawned, shown again): it is whole, with no holes. */
  clearHolesOn(body) {
    const h = this.blockHoles.get(body);
    if (!h || h.count === 0) return;
    h.count = 0;
    h.next = 0;
    h.stamps.fill(0);
    if (!h.mesh.isDisposed()) h.mesh.thinInstanceCount = 0;
  }
  /** Bullet holes on a block the scenario drives (for tests). */
  holesOn(body) {
    return this.blockHoles.get(body)?.count ?? 0;
  }
  /**
   * A bullet hole on a breakable prop (propHoles.ts): `point` and `normal` in the prop root's own frame. Thin instances
   * of the wall decal under the root, so they ride the prop and go when it breaks (its root switched off); up to
   * PROP_HOLE_CAP a prop (the oldest reused) and PROP_HOLED_MAX props holed at once (the one holed longest ago gives
   * its holes up). The decal is tinted and sized by the prop's surface where it is known (holeLook).
   */
  holeOnProp(node, point2, normal, size, surface) {
    const { slot, count, evicted } = this.propBook.add(node);
    if (evicted) this.dropPropHoles(evicted);
    let h = this.propHoleMeshes.get(node);
    if (h && h.mesh.isDisposed()) {
      this.propHoleMeshes.delete(node);
      h = void 0;
    }
    const look = holeLook(surface);
    if (!h) {
      const mesh = CreateDisc(`${node.name}_holes`, { radius: 0.05, tessellation: 10 }, this.scene);
      mesh.material = this.holeMaterial(look.key, look.tint);
      mesh.isPickable = false;
      mesh.parent = node;
      mesh.metadata = { castsNoShadow: true, breakable: true };
      const buf = new Float32Array(PROP_HOLE_CAP * 16);
      mesh.thinInstanceSetBuffer("matrix", buf, 16, false);
      h = { mesh, buf, stamps: new Uint32Array(PROP_HOLE_CAP) };
      this.propHoleMeshes.set(node, h);
    }
    const k = 1 / (Math.abs(node.scaling.x) || 1);
    const n = new Vector3(normal.x, normal.y, normal.z).normalize();
    holeMatrix(point2, n, size * look.scale * k, 0.01 * k).copyToArray(h.buf, slot * 16);
    const stamp = h.stamps[slot] = ++holeStamp;
    h.mesh.thinInstanceCount = count;
    h.mesh.thinInstanceBufferUpdated("matrix");
    return { mesh: h.mesh, buf: h.buf, stamps: h.stamps, slot, stamp, level: false, normal: { x: n.x, y: n.y, z: n.z } };
  }
  /** A breakable prop broke or came back: no holes on it (its decal mesh goes, so the budget is free). */
  clearPropHoles(node) {
    if (this.propBook.clear(node)) this.dropPropHoles(node);
  }
  /** Bullet holes on a breakable prop (for tests). */
  propHolesOn(node) {
    return this.propBook.count(node);
  }
  /** Breakable props with holes now (for tests). */
  get holedProps() {
    return this.propBook.size;
  }
  dropPropHoles(node) {
    const h = this.propHoleMeshes.get(node);
    if (!h) return;
    this.propHoleMeshes.delete(node);
    if (!h.mesh.isDisposed()) h.mesh.dispose(false, false);
  }
  /** The wall decal's material, tinted for a surface look (shared by every prop of that look). */
  holeMaterial(key, tint) {
    const base = this.holes.material;
    if (key === "plain") return base;
    let m = this.holeLookMats.get(key);
    if (!m) {
      m = new StandardMaterial(`bulletHoleMat_${key}`, this.scene);
      m.diffuseTexture = base.diffuseTexture;
      m.useAlphaFromDiffuseTexture = true;
      m.specularColor = base.specularColor.clone();
      m.zOffset = base.zOffset;
      m.backFaceCulling = false;
      m.diffuseColor = new Color3(tint[0], tint[1], tint[2]);
      this.holeLookMats.set(key, m);
    }
    return m;
  }
  /** A spray of hot sparks from a point (a badly damaged vehicle shorting out, a crash). */
  sparkBurst(at, count, speed = 3) {
    for (let i = 0; i < count && this.sparks.length < MAX_SPARKS; i++) {
      const mesh = this.sparkPool.take();
      mesh.scaling.setAll(0.03 + Math.random() * 0.03);
      const s = this.sparkRecord(mesh, at.x, at.y, at.z, 0.25 + Math.random() * 0.3);
      s.vel.set((Math.random() - 0.5) * speed * 2, Math.random() * speed * 1.4, (Math.random() - 0.5) * speed * 2);
      mesh.position.copyFrom(s.pos);
      this.sparks.push(s);
    }
  }
  puffMats = /* @__PURE__ */ new Map();
  /** A soft puff that grows, rises and fades (vehicle smoke and fire). */
  puff(at, hex, size, life, rise, glow2 = false, drift) {
    if (this.puffs.length >= MAX_PUFFS) return;
    let mat2 = this.puffMats.get(hex);
    if (!mat2) {
      mat2 = new StandardMaterial(`puff_${hex}`, this.scene);
      mat2.diffuseColor = Color3.FromHexString(hex);
      mat2.specularColor = Color3.Black();
      if (glow2) mat2.emissiveColor = Color3.FromHexString(hex);
      mat2.alpha = glow2 ? 0.85 : 0.55;
      this.puffMats.set(hex, mat2);
    }
    const mesh = this.takePuff(mat2);
    mesh.position.set(at.x, at.y, at.z);
    mesh.scaling.setAll(size * 0.3);
    this.puffs.push({ mesh, age: 0, life, grow: size, rise, base: size * 0.3, ...drift ? { drift: new Vector3(drift.x, drift.y, drift.z) } : {} });
  }
  takePuff(mat2) {
    const m = this.puffPool.take();
    m.material = mat2;
    m.visibility = 1;
    return m;
  }
  /** Build the sparks' and dust's shaders while the match loads (see MeshPool.warm). */
  warm() {
    this.sparkPool.warm((m) => m.scaling.setAll(0.03));
    this.chipPool.warm((m) => m.scaling.setAll(0.03));
    this.dustPool.warm((m) => {
      m.scaling.setAll(0.3);
      m.instancedBuffers.color.a = 0.5;
    });
    this.puffPool.warm((m) => {
      m.material = this.dustMat;
      m.scaling.setAll(0.3);
      m.visibility = 0.5;
    });
  }
  /**
   * A lost WebGL context came back (GameView): Babylon rebuilds each buffer from the last data it was handed, and
   * for a partial update (the level's holes: update) that is only the part updated (a buffer two holes long, which
   * the next hole overflowed) or nothing at all. The holes' buffers are set again, whole.
   */
  restored() {
    if (this.holes.isDisposed()) return;
    this.holes.thinInstanceSetBuffer("matrix", this.holeMatrices, 16, false);
    this.holes.thinInstanceSetBuffer("color", this.holeColors, 4, false);
    this.holes.thinInstanceCount = this.holeCount;
    this.holeDirty = null;
  }
  /** Bullet holes currently in the level (for tests). */
  get holesInLevel() {
    return this.holeCount;
  }
  /** Sparks, chips and dust puffs alive now, and records waiting for reuse (tests, the perf probe). */
  get live() {
    return { sparks: this.sparks.length, chips: this.chips.length, dust: this.dusts.length, spare: this.sparkFree.length };
  }
  /** The tint of the level hole made `back` holes ago (0: the newest), for tests. */
  holeTint(back = 0) {
    const i = ((this.holeNext - 1 - back) % MAX_HOLES + MAX_HOLES) % MAX_HOLES;
    return [this.holeColors[i * 4], this.holeColors[i * 4 + 1], this.holeColors[i * 4 + 2]];
  }
  /** The chips alive now: their scale (shape) and how they fall (tests). */
  chipShapes() {
    return this.chips.map((c) => ({ x: c.mesh.scaling.x, y: c.mesh.scaling.y, z: c.mesh.scaling.z, fall: c.fall }));
  }
  update(dt) {
    if (this.holeDirty) {
      const [first, last] = this.holeDirty;
      this.holes.thinInstancePartialBufferUpdate("matrix", last - first + 1, first);
      this.holes.thinInstancePartialBufferUpdate("color", last - first + 1, first);
      this.holeDirty = null;
    }
    const bullets = this.bullets;
    const nb = bullets.length;
    let kept2 = 0;
    for (let i = 0; i < nb; i++) {
      const b = bullets[i];
      b.travelled += b.speed * dt;
      const head = Math.min(b.travelled, b.dist);
      const tail = Math.max(0, head - b.length);
      if (b.mesh) {
        b.mesh.position.set(b.from.x + b.dir.x * head, b.from.y + b.dir.y * head, b.from.z + b.dir.z * head);
        b.mesh.scaling.z = Math.max(0.01, head - tail);
      }
      if (b.travelled < b.dist) {
        bullets[kept2++] = b;
        continue;
      }
      if (b.mesh) this.release(b.mesh);
      b.onArrive?.();
    }
    for (let i = nb; i < bullets.length; i++) bullets[kept2++] = bullets[i];
    bullets.length = kept2;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      s.vel.y -= s.fall * dt;
      s.pos.addInPlace(s.vel.scaleToRef(dt, scratchB));
      s.mesh.position.copyFrom(s.pos);
      if (s.age < s.life) continue;
      this.sparkPool.give(s.mesh);
      this.sparks[i] = this.sparks[this.sparks.length - 1];
      this.sparks.pop();
      this.sparkFree.push(s);
    }
    for (let i = this.chips.length - 1; i >= 0; i--) {
      const s = this.chips[i];
      s.age += dt;
      s.vel.y -= s.fall * dt;
      s.vel.scaleInPlace(Math.max(0, 1 - s.drag * dt));
      s.pos.addInPlace(s.vel.scaleToRef(dt, scratchB));
      s.mesh.position.copyFrom(s.pos);
      s.mesh.rotation.x += s.spinX * dt;
      s.mesh.rotation.z += s.spinZ * dt;
      if (s.age < s.life) continue;
      this.chipPool.give(s.mesh);
      this.chips[i] = this.chips[this.chips.length - 1];
      this.chips.pop();
      this.sparkFree.push(s);
    }
    const puffs = this.puffs;
    kept2 = 0;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      p.age += dt;
      const f = p.age / p.life;
      p.mesh.scaling.setAll((p.base ?? 0.05) + p.grow * f);
      if (p.rise) p.mesh.position.y += p.rise * dt;
      if (p.drift) {
        const k = dt * (1 - f) * (1 - f);
        p.mesh.position.addInPlaceFromFloats(p.drift.x * k, p.drift.y * k, p.drift.z * k);
      }
      p.mesh.visibility = Math.max(0, 1 - f);
      if (f < 1) puffs[kept2++] = p;
      else this.puffPool.give(p.mesh);
    }
    puffs.length = kept2;
    for (let i = this.dusts.length - 1; i >= 0; i--) {
      const d = this.dusts[i];
      d.age += dt;
      const f = d.age / d.life;
      d.mesh.scaling.setAll(0.05 + d.grow * f);
      d.mesh.instancedBuffers.color.a = Math.max(0, 1 - f);
      if (f < 1) continue;
      this.dustPool.give(d.mesh);
      this.dusts[i] = this.dusts[this.dusts.length - 1];
      this.dusts.pop();
      this.dustFree.push(d);
    }
  }
  dispose() {
    for (const b of this.bullets) b.mesh?.dispose();
    for (const m of this.streakPool) m.dispose();
    for (const s of this.sparks) s.mesh.dispose();
    for (const s of this.chips) s.mesh.dispose();
    for (const p of this.puffs) p.mesh.dispose();
    for (const d of this.dusts) d.mesh.dispose();
    this.sparkPool.dispose();
    this.chipPool.dispose();
    this.chip.dispose();
    this.dustPool.dispose();
    this.dust.dispose();
    this.puffPool.dispose();
    this.streak.dispose();
    this.spark.dispose();
    for (const node of [...this.propHoleMeshes.keys()]) this.dropPropHoles(node);
    for (const m of this.holeLookMats.values()) m.dispose();
    this.holeLookMats.clear();
    this.holes.dispose();
  }
}
function holeMatrix(point2, n, size, lift = 0.01) {
  const q2 = new Quaternion();
  Quaternion.FromUnitVectorsToRef(new Vector3(0, 0, -1), n, q2);
  const twist = Quaternion.RotationAxis(new Vector3(0, 0, 1), Math.random() * Math.PI * 2);
  const s = size * (0.8 + Math.random() * 0.4);
  return Matrix.Compose(new Vector3(s, s, s), q2.multiply(twist), new Vector3(point2.x + n.x * lift, point2.y + n.y * lift, point2.z + n.z * lift));
}
function holeTexture(scene) {
  const size = 64;
  const tex = new DynamicTexture("bulletHoleTex", { width: size, height: size }, scene, true);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  const rim = ctx.createRadialGradient(c, c, 4, c, c, c);
  rim.addColorStop(0, "rgba(20,18,16,1)");
  rim.addColorStop(0.3, "rgba(35,32,28,0.95)");
  rim.addColorStop(0.55, "rgba(120,112,100,0.55)");
  rim.addColorStop(1, "rgba(120,112,100,0)");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(30,27,24,0.6)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + i * 0.7;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 7, c + Math.sin(a) * 7);
    ctx.lineTo(c + Math.cos(a) * (14 + i % 3 * 5), c + Math.sin(a) * (14 + i % 3 * 5));
    ctx.stroke();
  }
  tex.update();
  return tex;
}
class BreakWallVisuals {
  standing;
  broken;
  sections = [];
  faces = [];
  up = [];
  doc = null;
  base = 0;
  constructor(scene, share) {
    this.standing = new MapStyler(scene, share);
    this.broken = new MapStyler(scene, share);
  }
  /** `level`: the level's boxes and trim as drawn (without the walls), to clip the walls' faces against. */
  build(doc, level) {
    this.doc = doc;
    this.sections = cachedWallSections(doc);
    this.base = this.sections.length ? wallSectionIndex(doc, 0) : 0;
    this.up = this.sections.map(() => true);
    this.faces = this.sections.map((s) => ({ wall: clipped([...s.boxes, ...s.trim], level), rest: clipped([...s.remains, ...s.rubble], level) }));
    this.redraw();
  }
  /** Replicated states (scenario index → [health %, …]): a section with 0 is broken. */
  apply(states, effects) {
    if (!this.sections.length) return;
    let changed = false;
    for (let k = 0; k < this.sections.length; k++) {
      const s = states.get(this.base + k);
      const up = s ? s[0] > 0 : true;
      if (up !== this.up[k]) {
        this.up[k] = up;
        changed = true;
        effects?.setWallStanding(k, up);
      }
    }
    if (changed) this.redraw();
  }
  /** The section at a scenario index (for the break's debris and sound). */
  sectionAt(i) {
    return this.sections[i - this.base] ?? null;
  }
  redraw() {
    if (!this.doc) return;
    draw(this.standing, this.doc, "map_breakwall", this.faces.filter((_, k) => this.up[k]).map((f) => f.wall));
    draw(this.broken, this.doc, "map_breakwall_rest", this.faces.filter((_, k) => !this.up[k]).map((f) => f.rest));
  }
  dispose() {
    if (this.doc) {
      draw(this.standing, this.doc, "map_breakwall", []);
      draw(this.broken, this.doc, "map_breakwall_rest", []);
    }
    this.doc = null;
    this.sections = [];
    this.faces = [];
  }
}
function clipped(own, level) {
  if (!own.length) return { boxes: [], faces: [] };
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const b of own) {
    const { min, max } = boxBounds(b);
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], min[a] - 0.05);
      hi[a] = Math.max(hi[a], max[a] + 0.05);
    }
  }
  const near = level.filter((b) => {
    const { min, max } = boxBounds(b);
    return min[0] <= hi[0] && max[0] >= lo[0] && min[1] <= hi[1] && max[1] >= lo[1] && min[2] <= hi[2] && max[2] >= lo[2];
  });
  const boxes = [...own, ...near];
  return { boxes, faces: visibleFaces(boxes, (i) => i < own.length) };
}
function draw(styler, doc, name, sets) {
  const boxes = [];
  const faces = [];
  for (const s of sets) {
    const at = boxes.length;
    boxes.push(...s.boxes);
    for (const f of s.faces) faces.push(at ? { ...f, box: f.box + at } : f);
  }
  return styler.buildBoxes(doc, boxes, name, faces);
}
const INDOOR_FILL = {
  /** The sky light under a roof: this much more (1: twice). Flatpack Depot's showroom then reads about as bright as
   *  with its lamps on Medium. */
  boost: 1,
  /** How fast the fill comes and goes (of the whole change a second). */
  rate: 0.9,
  /** How often (s) the camera looks up for a roof. */
  every: 0.25
};
function fillLevel(level, covered, dt) {
  const want = covered ? 1 : 0;
  const step = INDOOR_FILL.rate * Math.max(0, dt);
  return want > level ? Math.min(want, level + step) : Math.max(want, level - step);
}
class IndoorFill {
  constructor(hemi, roofOver) {
    this.hemi = hemi;
    this.roofOver = roofOver;
  }
  hemi;
  roofOver;
  level = 0;
  covered = false;
  lastCheck = -Infinity;
  lastAt = 0;
  /** The sky light's own intensity (what the map's sky set), and what this last wrote over it. */
  base = 0;
  written = -1;
  update(now2) {
    const dt = this.lastAt ? Math.min(0.25, (now2 - this.lastAt) / 1e3) : 0;
    this.lastAt = now2;
    if ((now2 - this.lastCheck) / 1e3 >= INDOOR_FILL.every) {
      this.lastCheck = now2;
      this.covered = this.roofOver();
    }
    if (this.hemi.intensity !== this.written) this.base = this.hemi.intensity;
    this.level = fillLevel(this.level, this.covered, dt);
    this.written = this.base * (1 + INDOOR_FILL.boost * this.level);
    this.hemi.intensity = this.written;
  }
  /** 0 in the open, 1 fully filled (tests). */
  get fill() {
    return this.level;
  }
}
const SKY_ENVIRONMENT = {
  /** The cube's face size by graphics setting (0: none; Low keeps the guns' painted gradient, weaponFinish.ts). */
  size: { low: 0, medium: 32, high: 64 },
  /** Under a device texture cap (iPads, iPhones, small-memory browsers: deviceBudget.ts) at most this. */
  cappedSize: 32,
  /**
   * The reflections' strength in the open: above 1 because the sky pictures are plain photos (a real sky is several
   * times brighter than the ground it lights; at 1 a steel gun read duller than the painted gradient it had). With
   * Reduce flashing on a little less (a sun glint on a moving gun stays softer).
   */
  strength: 1.6,
  safeStrength: 1.4,
  /** Under a roof the reflections keep this share of their strength (rooms don't glow with sky; metal isn't black). */
  indoor: 0.35,
  /** How often (s) the camera looks up for a roof and the sky is compared with what the cube holds. */
  every: 0.25,
  /** The day cycle's blend is redrawn in steps this size (1/48: under a 2 % change per redraw, never seen as a step). */
  blendStep: 1 / 48,
  /** How fast the strength may change a second (fill and strength both eased: nothing jumps between frames). */
  rate: 0.9,
  /** The ground's bounced light below the horizon, times the sky light's strength. */
  ground: 0.55
};
function environmentSize(quality, cap) {
  const size = SKY_ENVIRONMENT.size[quality];
  return size > 0 && cap !== null ? Math.min(size, SKY_ENVIRONMENT.cappedSize) : size;
}
function environmentLevel(indoor, reduce) {
  const k = Math.max(0, Math.min(1, indoor));
  const open = reduce ? SKY_ENVIRONMENT.safeStrength : SKY_ENVIRONMENT.strength;
  return open * (1 - (1 - SKY_ENVIRONMENT.indoor) * k);
}
const q = (x, step) => Math.round(x / step);
function skySignature(layers, clear, ground) {
  const step = SKY_ENVIRONMENT.blendStep;
  const parts = layers.map((l) => `${l.texture.uniqueId}:${q(l.alpha, step)}:${q(l.level, 1 / 64)}`);
  parts.push(`${q(clear.r, 1 / 64)},${q(clear.g, 1 / 64)},${q(clear.b, 1 / 64)}`, `${q(ground, 1 / 64)}`);
  return parts.join("|");
}
class SkyEnvironment {
  constructor(scene, size, skyBoxes, roofOver, reduce) {
    this.scene = scene;
    this.skyBoxes = skyBoxes;
    this.roofOver = roofOver;
    this.reduce = reduce;
    this.probe = new ReflectionProbe("skyEnvironment", size, scene, true, false, false);
    const rtt = this.probe.cubeTexture;
    rtt.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.zeroPolynomial();
    rtt.onBeforeBindObservable.add(() => this.zeroPolynomial());
    rtt.onAfterRenderObservable.add(() => void (this.drawn = true));
    this.parts = this.makeParts();
    this.probe.renderList.push(...this.parts.boxes, this.parts.ground);
    skyEnvironmentTextures.add(rtt);
    rtt.level = 0;
    scene.environmentTexture = rtt;
    scene.customRenderTargets.push(rtt);
  }
  scene;
  skyBoxes;
  roofOver;
  reduce;
  probe;
  parts;
  signature = "";
  indoor = 0;
  covered = false;
  strength = -1;
  lastCheck = -Infinity;
  lastAt = 0;
  /** Times the sky changed and the cube was asked to draw again (tests, the perf readout). */
  redraws = 0;
  /** The cube has been drawn at least once. */
  drawn = false;
  zeroPolynomial() {
    const internal = this.probe.cubeTexture.getInternalTexture();
    if (!internal || internal._sphericalPolynomialComputed) return;
    internal._sphericalPolynomial = new SphericalPolynomial();
    internal._sphericalPolynomialComputed = true;
  }
  get texture() {
    return this.probe.cubeTexture;
  }
  /** The reflections' strength now (0 while the cube is first drawn). */
  get level() {
    return this.probe.cubeTexture.level;
  }
  makeParts() {
    const scene = this.scene;
    const raw = new ImageProcessingConfiguration();
    raw.isEnabled = false;
    const mat2 = (name) => {
      const m = new StandardMaterial(name, scene);
      m.disableLighting = true;
      m.fogEnabled = false;
      m.backFaceCulling = false;
      m.diffuseColor = Color3.Black();
      m.specularColor = Color3.Black();
      m.imageProcessingConfiguration = raw;
      return m;
    };
    const box = (order) => {
      const b = CreateBox(`skyEnvironment_box${order}`, { size: 10 - order * 0.2, sideOrientation: Mesh.BACKSIDE }, scene);
      b.material = mat2(`skyEnvironment_boxMat${order}`);
      if (order) b.alphaIndex = 1;
      return b;
    };
    const boxes = [box(0), box(1)];
    const groundMat = mat2("skyEnvironment_groundMat");
    const ground = CreateGround("skyEnvironment_ground", { width: 10, height: 10 }, scene);
    ground.position.y = -1;
    ground.material = groundMat;
    for (const m of [...boxes, ground]) {
      m.layerMask = 0;
      m.isPickable = false;
      m.applyFog = false;
      m.doNotSyncBoundingInfo = true;
      m.alwaysSelectAsActiveMesh = false;
    }
    return { boxes, ground, groundMat, materials: [boxes[0].material, boxes[1].material, groundMat] };
  }
  /** The sky's layers now, from its boxes (a hidden or see-through-at-nothing box is left out). */
  layers() {
    const out = [];
    for (const b of this.skyBoxes()) {
      if (!b.isEnabled() || !b.isVisible) continue;
      const m = b.material;
      const tex = m?.reflectionTexture;
      if (!m || !tex || m.alpha <= 1e-3) continue;
      out.push({ texture: tex, alpha: m.alpha, level: tex.level });
    }
    return out.slice(-2);
  }
  /** Once a frame: the cube follows the sky (a few times a second), its strength eases with the roof over you. */
  update(now2) {
    const dt = this.lastAt ? Math.min(0.25, (now2 - this.lastAt) / 1e3) : 0;
    this.lastAt = now2;
    if ((now2 - this.lastCheck) / 1e3 >= SKY_ENVIRONMENT.every) {
      this.lastCheck = now2;
      this.covered = this.roofOver();
      this.follow();
    }
    this.indoor = fillLevel(this.indoor, this.covered, dt);
    const rtt = this.probe.cubeTexture;
    const want = this.drawn ? environmentLevel(this.indoor, this.reduce()) : 0;
    this.strength = this.strength < 0 ? 0 : ease(this.strength, want, dt, SKY_ENVIRONMENT.rate);
    if (Math.abs(rtt.level - this.strength) > 1e-4) rtt.level = this.strength;
  }
  /** Copy the sky into the probe's boxes and draw the cube again when it changed. */
  follow() {
    const layers = this.layers();
    const hemi = this.scene.getLightByName("hemi");
    const groundLight = (hemi?.intensity ?? 0.6) * SKY_ENVIRONMENT.ground * (layers[0]?.level ?? 1);
    const clear = this.scene.clearColor;
    const sig = skySignature(layers, clear, groundLight);
    if (sig === this.signature) return;
    this.signature = sig;
    const [base, blend2] = this.parts.boxes;
    const show = (box, layer, alpha) => {
      box.setEnabled(!!layer);
      if (!layer) return;
      const m = box.material;
      if (m.reflectionTexture !== layer.texture) m.reflectionTexture = layer.texture;
      m.alpha = alpha;
    };
    const one = layers.length === 1;
    show(base, layers[0], 1);
    show(blend2, one ? void 0 : layers[1], Math.min(0.999, layers[1]?.alpha ?? 0));
    const bounce = (hemi?.groundColor ?? new Color3(0.5, 0.47, 0.43)).scale(groundLight);
    this.parts.groundMat.emissiveColor.copyFrom(bounce);
    this.probe.cubeTexture.resetRefreshCounter();
    this.redraws++;
  }
  dispose() {
    const rtt = this.probe.cubeTexture;
    const i = this.scene.customRenderTargets.indexOf(rtt);
    if (i >= 0) this.scene.customRenderTargets.splice(i, 1);
    if (this.scene.environmentTexture === rtt) this.scene.environmentTexture = null;
    for (const m of [...this.parts.boxes, this.parts.ground]) m.dispose();
    for (const m of this.parts.materials) m.dispose();
    this.probe.dispose();
  }
}
const TROOP_BUGGY = {
  hide: [
    // The cabin, inside the tub's walls: seats, floor, wheel and dash.
    [
      [-0.58, 0.4, -1.06],
      [0.58, 1.62, 1.12]
    ],
    // The cowl between the dash and the hood.
    [
      [-0.6, 0.85, 1],
      [0.6, 1.2, 1.32]
    ],
    // The cage above the tub's walls.
    [
      [-0.72, 0.98, -1.06],
      [0.72, 1.58, 1.2]
    ]
  ],
  palette: {
    cage: [0.3, 0.29, 0.26],
    sand: [0.66, 0.54, 0.41],
    seat: [0.11, 0.11, 0.115],
    bolster: [0.17, 0.17, 0.17],
    shell: [0.2, 0.2, 0.19],
    strap: [0.62, 0.18, 0.1],
    buckle: [0.72, 0.72, 0.74],
    dash: [0.15, 0.15, 0.145],
    floor: [0.3, 0.3, 0.29],
    rubber: [0.05, 0.05, 0.05],
    steel: [0.55, 0.55, 0.57],
    lamp: [0.85, 0.85, 0.8]
  },
  tubes: [
    // Rear hoop, behind the back row; the hoop behind the front seats.
    { path: [[-0.6, 0.86, -1], [-0.47, 1.47, -1], [0.47, 1.47, -1], [0.6, 0.86, -1]], r: 0.027, bend: 0.12, color: "cage", surface: "paint" },
    { path: [[-0.6, 0.9, 0.05], [-0.47, 1.47, 0.05], [0.47, 1.47, 0.05], [0.6, 0.9, 0.05]], r: 0.027, bend: 0.12, color: "cage", surface: "paint" },
    // Roof rails into the A-pillars, down to the hood.
    { path: [[-0.46, 1.47, -1.08], [-0.46, 1.47, 0.4], [-0.48, 1.42, 0.6], [-0.56, 1.05, 1.05], [-0.59, 0.94, 1.2]], r: 0.027, bend: 0.16, color: "cage", surface: "paint", mirror: true },
    // Front bar (lamps on it), the spine and the gun mount's cross bar.
    { path: [[-0.48, 1.43, 0.6], [0.48, 1.43, 0.6]], r: 0.024, color: "cage", surface: "paint" },
    { path: [[0, 1.49, -1.08], [0, 1.49, 0.6]], r: 0.022, color: "cage", surface: "paint" },
    // The brace from the front bar down the middle to the hood.
    { path: [[0, 1.45, 0.6], [0, 1.05, 1.22]], r: 0.022, color: "cage", surface: "paint" },
    { path: [[-0.46, 1.47, -0.35], [0.46, 1.47, -0.35]], r: 0.022, color: "cage", surface: "paint" },
    // Side bars along the tub's walls.
    { path: [[-0.62, 0.84, -1.06], [-0.62, 0.86, 0.05], [-0.6, 0.8, 1.05]], r: 0.022, bend: 0.2, color: "cage", surface: "paint", mirror: true },
    // Diagonals in the rear hoop and the front hoop's harness bar.
    { path: [[-0.58, 0.95, -1], [0.44, 1.45, -1]], r: 0.02, color: "cage", surface: "paint" },
    { path: [[-0.57, 1.18, 0.05], [0.57, 1.18, 0.05]], r: 0.02, color: "cage", surface: "paint" },
    // The passenger's grab handle on the dash.
    { path: [[0.12, 1.05, 1], [0.14, 1.13, 0.94], [0.46, 1.13, 0.94], [0.48, 1.05, 1]], r: 0.012, bend: 0.04, color: "cage", surface: "paint" }
  ],
  boxes: [
    // Floor pan, centre tunnel, toe boards up under the dash.
    { at: [0, 0.56, -0.1], size: [1.18, 0.04, 1.94], round: 0.015, color: "floor", surface: "metal" },
    { at: [0, 0.62, -0.1], size: [0.16, 0.12, 1.94], round: 0.03, color: "floor", surface: "metal" },
    { at: [0, 0.73, 0.98], size: [1.14, 0.04, 0.4], rot: [-0.85, 0, 0], round: 0.015, color: "floor", surface: "metal" },
    // Dash: a face panel turned up toward the driver, a sand shelf on top, the gauge pod before the wheel.
    { at: [0, 0.92, 0.97], size: [1.16, 0.2, 0.06], rot: [0.35, 0, 0], round: 0.02, color: "dash", surface: "plastic" },
    { at: [0, 1, 1.12], size: [1.18, 0.035, 0.36], rot: [0.1, 0, 0], round: 0.015, color: "sand", surface: "paint" },
    { at: [-0.32, 1, 0.95], size: [0.34, 0.12, 0.07], rot: [0.35, 0, 0], round: 0.025, color: "dash", surface: "plastic" },
    { at: [-0.32, 1.065, 0.94], size: [0.36, 0.02, 0.1], rot: [0.12, 0, 0], round: 0.01, color: "dash", surface: "plastic" },
    // Switch plate in the middle, pedals.
    { at: [0, 0.94, 0.94], size: [0.2, 0.09, 0.03], rot: [0.35, 0, 0], round: 0.01, color: "shell", surface: "plastic" },
    { at: [-0.4, 0.7, 0.88], size: [0.06, 0.1, 0.02], rot: [-0.5, 0, 0], round: 8e-3, color: "steel", surface: "metal" },
    { at: [-0.25, 0.7, 0.88], size: [0.07, 0.08, 0.02], rot: [-0.5, 0, 0], round: 8e-3, color: "steel", surface: "metal" }
  ],
  discs: [
    // Lamps on the front bar: round housings, their lenses ahead.
    { at: [-0.4, 1.47, 0.66], face: [0, 0, 1], r: 0.032, depth: 0.06, color: "cage", surface: "paint", mirror: true },
    { at: [-0.16, 1.47, 0.66], face: [0, 0, 1], r: 0.032, depth: 0.06, color: "cage", surface: "paint", mirror: true },
    { at: [-0.4, 1.47, 0.665], face: [0, 0, 1], r: 0.026, depth: 6e-3, color: "lamp", surface: "metal", mirror: true },
    { at: [-0.16, 1.47, 0.665], face: [0, 0, 1], r: 0.026, depth: 6e-3, color: "lamp", surface: "metal", mirror: true }
  ],
  seats: [
    { at: [-0.32, 0.79, 0.28], recline: 0.26, harness: true, mirror: true },
    { at: [-0.32, 0.77, -0.53], recline: 0.26, harness: true, mirror: true },
    { at: [-0.32, 0.66, -0.94], recline: 0.08, depth: 0.3, mirror: true }
  ],
  wheel: { at: [-0.32, 1, 0.78], toward: [0, 0.45, -0.9], r: 0.17, grip: 0.018, spokes: [-Math.PI / 2, Math.PI / 2, Math.PI], column: 0.36, lock: 1.6 },
  gauges: [
    { at: [-0.39, 1, 0.925], face: [0, 0.34, -0.94], r: 0.045, needle: "speed", max: 22 },
    { at: [-0.25, 1, 0.925], face: [0, 0.34, -0.94], r: 0.045, needle: "revs" },
    { at: [0.16, 0.95, 0.94], face: [0, 0.34, -0.94], r: 0.03 },
    { at: [0.26, 0.95, 0.94], face: [0, 0.34, -0.94], r: 0.03 }
  ],
  switches: [{ at: [0, 0.94, 0.925], face: [0, 0.34, -0.94], count: 4, gap: 0.04 }]
};
const SUPPLY_BUGGY = {
  hide: [
    // The cabin, inside the tub's walls: seats, floor, wheel and dash.
    [
      [-0.72, 0.4, -0.6],
      [0.72, 1.62, 0.92]
    ],
    // The cowl between the dash and the hood.
    [
      [-0.75, 0.95, 0.75],
      [0.75, 1.32, 1.08]
    ],
    // The cage above the tub's walls.
    [
      [-0.86, 1.1, -0.62],
      [0.86, 1.95, 1]
    ]
  ],
  palette: {
    cage: [0.16, 0.19, 0.2],
    sand: [0.55, 0.5, 0.4],
    seat: [0.11, 0.11, 0.115],
    bolster: [0.17, 0.17, 0.17],
    shell: [0.2, 0.2, 0.19],
    strap: [0.1, 0.55, 0.6],
    buckle: [0.72, 0.72, 0.74],
    dash: [0.13, 0.15, 0.155],
    floor: [0.25, 0.27, 0.27],
    rubber: [0.05, 0.05, 0.05],
    steel: [0.55, 0.55, 0.57],
    lamp: [0.85, 0.85, 0.8]
  },
  tubes: [
    // The hoop behind the cabin (the rear deck starts there); the hoop behind the seats.
    { path: [[-0.75, 0.92, -0.6], [-0.59, 1.65, -0.6], [0.59, 1.65, -0.6], [0.75, 0.92, -0.6]], r: 0.03, bend: 0.14, color: "cage", surface: "paint" },
    { path: [[-0.75, 0.95, -0.15], [-0.59, 1.65, -0.15], [0.59, 1.65, -0.15], [0.75, 0.95, -0.15]], r: 0.03, bend: 0.14, color: "cage", surface: "paint" },
    // Roof rails into the A-pillars, down to the hood.
    { path: [[-0.58, 1.65, -0.65], [-0.58, 1.65, 0.2], [-0.6, 1.59, 0.4], [-0.7, 1.14, 0.85], [-0.74, 1, 1]], r: 0.03, bend: 0.18, color: "cage", surface: "paint", mirror: true },
    // Front bar (lamps on it), the spine and a cross bar.
    { path: [[-0.6, 1.6, 0.4], [0.6, 1.6, 0.4]], r: 0.027, color: "cage", surface: "paint" },
    { path: [[0, 1.67, -0.65], [0, 1.67, 0.4]], r: 0.024, color: "cage", surface: "paint" },
    // The brace from the front bar down the middle to the hood.
    { path: [[0, 1.62, 0.4], [0, 1.14, 1]], r: 0.024, color: "cage", surface: "paint" },
    { path: [[-0.58, 1.65, -0.4], [0.58, 1.65, -0.4]], r: 0.024, color: "cage", surface: "paint" },
    // Side bars along the tub's walls.
    { path: [[-0.78, 0.88, -0.6], [-0.78, 0.9, -0.15], [-0.75, 0.83, 0.85]], r: 0.024, bend: 0.2, color: "cage", surface: "paint", mirror: true },
    // A diagonal in the rear hoop and the front hoop's harness bar.
    { path: [[-0.72, 1.02, -0.6], [0.55, 1.62, -0.6]], r: 0.022, color: "cage", surface: "paint" },
    { path: [[-0.71, 1.3, -0.15], [0.71, 1.3, -0.15]], r: 0.022, color: "cage", surface: "paint" },
    // The passenger's grab handle on the dash.
    { path: [[0.15, 1.14, 0.8], [0.18, 1.24, 0.74], [0.58, 1.24, 0.74], [0.6, 1.14, 0.8]], r: 0.013, bend: 0.05, color: "cage", surface: "paint" }
  ],
  boxes: [
    // Floor pan, centre tunnel, toe boards up under the dash.
    { at: [0, 0.53, 0.1], size: [1.48, 0.04, 1.3], round: 0.015, color: "floor", surface: "metal" },
    { at: [0, 0.6, 0.1], size: [0.18, 0.12, 1.3], round: 0.03, color: "floor", surface: "metal" },
    { at: [0, 0.71, 0.78], size: [1.42, 0.04, 0.4], rot: [-0.85, 0, 0], round: 0.015, color: "floor", surface: "metal" },
    // Dash: a face panel turned up toward the driver, a shelf on top, the gauge pod before the wheel.
    { at: [0, 1, 0.77], size: [1.45, 0.24, 0.06], rot: [0.35, 0, 0], round: 0.02, color: "dash", surface: "plastic" },
    { at: [0, 1.1, 0.92], size: [1.48, 0.035, 0.36], rot: [0.1, 0, 0], round: 0.015, color: "sand", surface: "paint" },
    { at: [-0.4, 1.1, 0.75], size: [0.38, 0.14, 0.07], rot: [0.35, 0, 0], round: 0.025, color: "dash", surface: "plastic" },
    { at: [-0.4, 1.175, 0.74], size: [0.4, 0.02, 0.1], rot: [0.12, 0, 0], round: 0.01, color: "dash", surface: "plastic" },
    // Switch plate in the middle, pedals.
    { at: [0, 1.03, 0.74], size: [0.22, 0.1, 0.03], rot: [0.35, 0, 0], round: 0.01, color: "shell", surface: "plastic" },
    { at: [-0.5, 0.7, 0.68], size: [0.06, 0.1, 0.02], rot: [-0.5, 0, 0], round: 8e-3, color: "steel", surface: "metal" },
    { at: [-0.31, 0.7, 0.68], size: [0.07, 0.08, 0.02], rot: [-0.5, 0, 0], round: 8e-3, color: "steel", surface: "metal" }
  ],
  discs: [
    // Lamps on the front bar: round housings, their lenses ahead.
    { at: [-0.5, 1.64, 0.46], face: [0, 0, 1], r: 0.036, depth: 0.06, color: "cage", surface: "paint", mirror: true },
    { at: [-0.2, 1.64, 0.46], face: [0, 0, 1], r: 0.036, depth: 0.06, color: "cage", surface: "paint", mirror: true },
    { at: [-0.5, 1.64, 0.465], face: [0, 0, 1], r: 0.029, depth: 6e-3, color: "lamp", surface: "metal", mirror: true },
    { at: [-0.2, 1.64, 0.465], face: [0, 0, 1], r: 0.029, depth: 6e-3, color: "lamp", surface: "metal", mirror: true }
  ],
  seats: [{ at: [-0.4, 0.82, 0.06], recline: 0.26, harness: true, mirror: true }],
  wheel: { at: [-0.4, 1.1, 0.58], toward: [0, 0.45, -0.9], r: 0.19, grip: 0.019, spokes: [-Math.PI / 2, Math.PI / 2, Math.PI], column: 0.36, lock: 1.6 },
  gauges: [
    { at: [-0.48, 1.1, 0.725], face: [0, 0.34, -0.94], r: 0.048, needle: "speed", max: 22 },
    { at: [-0.32, 1.1, 0.725], face: [0, 0.34, -0.94], r: 0.048, needle: "revs" },
    { at: [0.2, 1.04, 0.745], face: [0, 0.34, -0.94], r: 0.032 },
    { at: [0.32, 1.04, 0.745], face: [0, 0.34, -0.94], r: 0.032 }
  ],
  switches: [{ at: [0, 1.03, 0.725], face: [0, 0.34, -0.94], count: 4, gap: 0.045 }]
};
const TROOP_TRUCK = {
  hide: [
    [
      [-1.2, 1.55, 2.05],
      [1.2, 2.48, 2.7]
    ]
  ],
  palette: {},
  tubes: [],
  boxes: [],
  discs: [],
  seats: [],
  gauges: [],
  switches: []
};
const ARMORED_ROVER = {
  hide: [
    [
      [-1.15, 0.45, -1],
      [1.15, 2.1, 1.02]
    ]
  ],
  palette: {
    trim: [0.15, 0.16, 0.14],
    door: [0.3, 0.29, 0.22],
    dash: [0.11, 0.115, 0.11],
    pad: [0.2, 0.2, 0.18],
    floor: [0.2, 0.21, 0.2],
    seat: [0.12, 0.12, 0.11],
    bolster: [0.18, 0.18, 0.16],
    shell: [0.2, 0.2, 0.19],
    strap: [0.5, 0.42, 0.2],
    buckle: [0.72, 0.72, 0.74],
    rubber: [0.05, 0.05, 0.05],
    steel: [0.5, 0.5, 0.52]
  },
  tubes: [
    // A-pillars from the belt line up to the header, the header, B-pillars, the roof's side rails.
    { path: [[-1.02, 1.5, 0.98], [-0.97, 2.12, 0.62]], r: 0.05, color: "trim", surface: "paint", mirror: true },
    { path: [[-0.97, 2.12, 0.62], [0.97, 2.12, 0.62]], r: 0.045, color: "trim", surface: "paint" },
    { path: [[-1.04, 1.5, -0.55], [-1, 2.14, -0.55]], r: 0.05, color: "trim", surface: "paint", mirror: true },
    { path: [[-0.97, 2.13, 0.62], [-1, 2.15, -1]], r: 0.04, color: "trim", surface: "paint", mirror: true },
    // Grab handles: on the passenger's side of the dash, and over each door.
    { path: [[0.25, 1.5, 0.72], [0.27, 1.56, 0.66], [0.68, 1.56, 0.66], [0.7, 1.5, 0.72]], r: 0.014, bend: 0.04, color: "steel", surface: "metal" },
    { path: [[-0.93, 2.08, 0.25], [-0.9, 2.03, 0.22], [-0.9, 2.03, -0.08], [-0.93, 2.08, -0.11]], r: 0.012, bend: 0.03, color: "steel", surface: "metal", mirror: true }
  ],
  boxes: [
    // Floor, and the tunnel between the seats.
    { at: [0, 0.6, 0], size: [2.1, 0.04, 2], round: 0.015, color: "floor", surface: "metal" },
    { at: [0, 0.74, -0.1], size: [0.3, 0.26, 1.4], round: 0.04, color: "pad", surface: "plastic" },
    // The headliner under the roof (the shell's roof has no underside: the rack and the gunners' feet showed through),
    // and the cowl over the seam where the cut meets the hood.
    { at: [0, 2.16, -0.2], size: [2.04, 0.03, 1.7], round: 0.012, color: "pad", surface: "fabric" },
    { at: [0, 1.57, 1.04], size: [2.1, 0.07, 0.14], round: 0.03, color: "trim", surface: "paint" },
    // Doors up to the belt line, a padded rail on top of each, and a bulkhead behind the bench up to the roof (the
    // shell's back half is not cut: past it, its inside faces would show as shards again).
    { at: [-1.06, 1.05, 0], size: [0.06, 0.9, 2], round: 0.02, color: "door", surface: "paint", mirror: true },
    { at: [-1.03, 1.5, 0], size: [0.1, 0.06, 2], round: 0.025, color: "pad", surface: "plastic", mirror: true },
    { at: [0, 1.38, -1], size: [2.1, 1.56, 0.05], round: 0.02, color: "door", surface: "paint" },
    // The bench behind the front seats, against the back panel: a cushion and a backrest.
    { at: [0, 0.94, -0.72], size: [1.9, 0.14, 0.44], round: 0.04, color: "seat", surface: "fabric" },
    { at: [0, 1.28, -0.93], size: [1.9, 0.56, 0.08], rot: [-0.12, 0, 0], round: 0.035, color: "seat", surface: "fabric" },
    // Dash: a deep shelf under the screen at the hood's height, its face toward the seats, the gauge hood.
    { at: [0, 1.53, 0.86], size: [2.06, 0.05, 0.34], rot: [0.08, 0, 0], round: 0.02, color: "dash", surface: "plastic" },
    { at: [0, 1.36, 0.72], size: [2.06, 0.32, 0.06], rot: [0.3, 0, 0], round: 0.025, color: "dash", surface: "plastic" },
    { at: [-0.45, 1.5, 0.68], size: [0.44, 0.13, 0.08], rot: [0.3, 0, 0], round: 0.03, color: "pad", surface: "plastic" },
    // The switch plate in the middle, a radio box under it, pedals.
    { at: [0.05, 1.4, 0.69], size: [0.26, 0.1, 0.03], rot: [0.3, 0, 0], round: 0.01, color: "shell", surface: "plastic" },
    { at: [0.05, 1.24, 0.72], size: [0.3, 0.12, 0.1], round: 0.015, color: "shell", surface: "metal" },
    { at: [-0.56, 0.78, 0.66], size: [0.07, 0.11, 0.02], rot: [-0.5, 0, 0], round: 8e-3, color: "steel", surface: "metal" },
    { at: [-0.36, 0.78, 0.66], size: [0.08, 0.09, 0.02], rot: [-0.5, 0, 0], round: 8e-3, color: "steel", surface: "metal" }
  ],
  discs: [],
  seats: [{ at: [-0.45, 1.02, -0.15], recline: 0.2, width: 0.5, harness: true, mirror: true }],
  wheel: { at: [-0.45, 1.42, 0.5], toward: [0, 0.4, -0.92], r: 0.2, grip: 0.02, spokes: [-Math.PI / 2, Math.PI / 2, Math.PI], column: 0.3, lock: 1.6 },
  gauges: [
    { at: [-0.54, 1.5, 0.635], face: [0, 0.3, -0.95], r: 0.05, needle: "speed", max: 16 },
    { at: [-0.36, 1.5, 0.635], face: [0, 0.3, -0.95], r: 0.05, needle: "revs" }
  ],
  switches: [{ at: [0.05, 1.4, 0.67], face: [0, 0.3, -0.95], count: 5, gap: 0.045 }]
};
const HAULER = {
  hide: [
    [
      [-1.1, 0.4, 1.3],
      [1.1, 2.7, 3.6]
    ]
  ],
  palette: {},
  tubes: [],
  boxes: [],
  discs: [],
  seats: [],
  gauges: [],
  switches: []
};
const COCKPITS = { troop_buggy: TROOP_BUGGY, supply_buggy: SUPPLY_BUGGY, troop_truck: TROOP_TRUCK, armored_rover: ARMORED_ROVER, hauler: HAULER };
const GAUGE_SWEEP = Math.PI * 3 / 4;
function needleAngle(value) {
  return -GAUGE_SWEEP + 2 * GAUGE_SWEEP * Math.min(1, Math.max(0, value));
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => {
  const l = len(a);
  return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0];
};
const mirrorX = (a) => [-a[0], a[1], a[2]];
function eulerBasis(rot) {
  const [rx, ry, rz] = rot ?? [0, 0, 0];
  const turn = (v2) => {
    let [x, y, z] = v2;
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    [z, x] = [z * Math.cos(ry) - x * Math.sin(ry), z * Math.sin(ry) + x * Math.cos(ry)];
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    return [x, y, z];
  };
  return [turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1])];
}
function across$1(n) {
  const f = norm(n);
  let right = sub([1, 0, 0], mul(f, f[0]));
  if (len(right) < 1e-3) right = sub([0, 0, 1], mul(f, f[2]));
  right = norm(right);
  let up = norm(cross(f, right));
  if (up[1] < 0) up = mul(up, -1);
  return [right, up];
}
const srgbToLinear = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
class Builder {
  groups = {};
  geo(surface) {
    return this.groups[surface] ??= { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  }
  /** Adds vertices (position, normal, uv) and triangles given counter-clockwise seen from outside; stored the engine's way. */
  mesh(surface, color, verts, tris) {
    const g = this.geo(surface);
    const base = g.positions.length / 3;
    const rgb = color.map(srgbToLinear);
    for (const v2 of verts) {
      g.positions.push(v2.p[0], v2.p[1], v2.p[2]);
      g.normals.push(v2.n[0], v2.n[1], v2.n[2]);
      g.uvs.push(v2.uv[0], v2.uv[1]);
      g.colors.push(rgb[0], rgb[1], rgb[2], 1);
    }
    for (let i = 0; i + 2 < tris.length; i += 3) g.indices.push(base + tris[i], base + tris[i + 2], base + tris[i + 1]);
  }
  /** A round tube along `path`, its corners rounded at `bend`; `closed` joins the end to the start (a rim). */
  tube(surface, color, path, r, bend = 0.1, closed = false, sides = 12) {
    const pts = closed ? path : rounded(path, bend);
    const n = pts.length;
    if (n < 2) return;
    const tangent = (i) => {
      const prev = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
      const next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
      return norm(sub(next, prev));
    };
    let t = tangent(0);
    let u = across$1(t)[1];
    const verts = [];
    const tris = [];
    let along2 = 0;
    const rings = closed ? n + 1 : n;
    for (let i = 0; i < rings; i++) {
      const k = i % n;
      const tk = tangent(k);
      u = norm(sub(u, mul(tk, dot(u, tk))));
      t = tk;
      const v2 = cross(t, u);
      if (i > 0) along2 += len(sub(pts[k], pts[(i - 1) % n]));
      for (let s = 0; s <= sides; s++) {
        const a = s / sides * Math.PI * 2;
        const dir = add(mul(u, Math.cos(a)), mul(v2, Math.sin(a)));
        verts.push({ p: add(pts[k], mul(dir, r)), n: dir, uv: [along2 * 4, s / sides] });
      }
      if (i > 0) {
        const a0 = (i - 1) * (sides + 1);
        const a1 = i * (sides + 1);
        for (let s = 0; s < sides; s++) tris.push(a0 + s, a0 + s + 1, a1 + s, a0 + s + 1, a1 + s + 1, a1 + s);
      }
    }
    this.mesh(surface, color, verts, tris);
    if (!closed) {
      this.cap(surface, color, pts[0], mul(tangent(0), -1), r, sides);
      this.cap(surface, color, pts[n - 1], tangent(n - 1), r, sides);
    }
  }
  /** A flat round end facing `n`. */
  cap(surface, color, c, n, r, sides) {
    const [a, b] = across$1(n);
    const verts = [{ p: c, n, uv: [0.5, 0.5] }];
    const tris = [];
    for (let s = 0; s <= sides; s++) {
      const t = s / sides * Math.PI * 2;
      verts.push({ p: add(c, add(mul(a, Math.cos(t) * r), mul(b, Math.sin(t) * r))), n, uv: [0.5 + Math.cos(t) / 2, 0.5 + Math.sin(t) / 2] });
      if (s > 0) tris.push(0, s, s + 1);
    }
    if (dot(cross(a, b), n) < 0) for (let i = 0; i < tris.length; i += 3) [tris[i + 1], tris[i + 2]] = [tris[i + 2], tris[i + 1]];
    this.mesh(surface, color, verts, tris);
  }
  /** A box with rounded edges about `c`, its sides along the basis `ax` (unit vectors), `half` its half sizes. */
  box(surface, color, c, half, ax, round, seg = 2) {
    const r = Math.max(0, Math.min(round, half[0], half[1], half[2]));
    const verts = [];
    const tris = [];
    const stops = (h) => {
      if (r <= 1e-5) return [-h, h];
      const out = [-h];
      for (let k = 1; k <= seg; k++) out.push(-h + r * (1 - Math.cos(k / seg * (Math.PI / 2))));
      out.push(h - r);
      for (let k = seg - 1; k >= 0; k--) out.push(h - r * (1 - Math.cos(k / seg * (Math.PI / 2))));
      return [...new Set(out.map((v2) => Math.round(v2 * 1e6) / 1e6))];
    };
    const sx = stops(half[0]);
    const sy = stops(half[1]);
    const sz = stops(half[2]);
    const faces = [
      [0, 1, 1, 2],
      [0, -1, 2, 1],
      [1, 1, 2, 0],
      [1, -1, 0, 2],
      [2, 1, 0, 1],
      [2, -1, 1, 0]
    ];
    const S = [sx, sy, sz];
    for (const [axis, sign, ua, va] of faces) {
      const us = S[ua];
      const vs = S[va];
      const base = verts.length;
      for (const vv of vs)
        for (const uu of us) {
          const q2 = [0, 0, 0];
          q2[axis] = sign * half[axis];
          q2[ua] = uu;
          q2[va] = vv;
          const inner = [Math.max(-half[0] + r, Math.min(half[0] - r, q2[0])), Math.max(-half[1] + r, Math.min(half[1] - r, q2[1])), Math.max(-half[2] + r, Math.min(half[2] - r, q2[2]))];
          let d = sub(q2, inner);
          let local;
          if (len(d) < 1e-7) {
            d = [0, 0, 0];
            d[axis] = sign;
            local = q2;
          } else {
            d = norm(d);
            local = add(inner, mul(d, r));
          }
          const world = add(c, add(add(mul(ax[0], local[0]), mul(ax[1], local[1])), mul(ax[2], local[2])));
          const nw = norm(add(add(mul(ax[0], d[0]), mul(ax[1], d[1])), mul(ax[2], d[2])));
          verts.push({ p: world, n: nw, uv: [local[ua] * 2, local[va] * 2] });
        }
      const w = us.length;
      for (let j = 0; j + 1 < vs.length; j++)
        for (let i = 0; i + 1 < w; i++) {
          const a = base + j * w + i;
          tris.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
        }
    }
    this.mesh(surface, color, verts, tris);
  }
  /** A box from Euler angles. */
  eulerBox(surface, color, c, size, rot, round, seg = 2) {
    const half = mul(size, 0.5);
    this.box(surface, color, c, half, eulerBasis(rot), round ?? Math.min(0.03, Math.min(...size) / 4), seg);
  }
  /** A flat strap from `a` to `b`, `width` wide across, lying on a surface whose normal is `n`. */
  strap(surface, color, a, b, width, thick, n) {
    const along2 = norm(sub(b, a));
    const side = norm(cross(n, along2));
    const up = cross(along2, side);
    this.box(surface, color, mul(add(a, b), 0.5), [width / 2, thick / 2, len(sub(b, a)) / 2], [side, up, along2], 0, 1);
  }
  /** A cylinder whose round face looks along `face`, its front face at `c`. */
  disc(surface, color, c, face, r, depth, sides = 20) {
    const f = norm(face);
    const back = sub(c, mul(f, depth));
    this.tubeStraight(surface, color, back, c, r, sides);
  }
  tubeStraight(surface, color, a, b, r, sides) {
    this.tube(surface, color, [a, b], r, 0, false, sides);
  }
}
function rounded(path, bend) {
  if (path.length < 3 || bend <= 0) return path.slice();
  const out = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const p = path[i];
    const d0 = sub(p, path[i - 1]);
    const d1 = sub(path[i + 1], p);
    const l0 = len(d0);
    const l1 = len(d1);
    const u0 = mul(d0, 1 / l0);
    const u1 = mul(d1, 1 / l1);
    const turn = Math.acos(Math.max(-1, Math.min(1, dot(u0, u1))));
    if (turn < 1e-3) {
      out.push(p);
      continue;
    }
    const cut = Math.min(bend * Math.tan(turn / 2), l0 * 0.45, l1 * 0.45);
    const a = sub(p, mul(u0, cut));
    const b = add(p, mul(u1, cut));
    const steps = Math.max(2, Math.ceil(turn / (Math.PI / 14)));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      out.push(add(add(mul(a, (1 - t) * (1 - t)), mul(p, 2 * (1 - t) * t)), mul(b, t * t)));
    }
  }
  out.push(path[path.length - 1]);
  const dense = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1];
    const b = out[i];
    const parts = Math.max(1, Math.ceil(len(sub(b, a)) / 0.5));
    for (let k = 1; k <= parts; k++) dense.push(add(a, mul(sub(b, a), k / parts)));
  }
  return dense;
}
const centred = (g, o) => {
  for (const geo of Object.values(g)) for (let i = 0; i < geo.positions.length; i += 3) for (let k = 0; k < 3; k++) geo.positions[i + k] -= o[k];
  return g;
};
function buildCockpit(def) {
  const b = new Builder();
  const color = (name) => def.palette[name] ?? [1, 0, 1];
  const each = (list, fn) => {
    for (const item of list) {
      fn(item, (v2) => v2, false);
      if (item.mirror) fn(item, mirrorX, true);
    }
  };
  each(def.tubes, (t, m) => b.tube(t.surface ?? "paint", color(t.color), t.path.map(m), t.r, t.bend ?? 0.1));
  each(def.boxes, (x, m, flip) => {
    const rot = x.rot && flip ? [x.rot[0], -x.rot[1], -x.rot[2]] : x.rot;
    b.eulerBox(x.surface ?? "plastic", color(x.color), m(x.at), x.size, rot, x.round);
  });
  each(def.discs, (d, m) => b.disc(d.surface ?? "plastic", color(d.color), m(d.at), m(d.face), d.r, d.depth));
  each(def.seats, (s, m) => seat(b, color, { ...s, at: m(s.at) }));
  for (const sw of def.switches) {
    const [right, up] = across$1(sw.face);
    const f = norm(sw.face);
    for (let i = 0; i < sw.count; i++) {
      const at = add(sw.at, mul(right, (i - (sw.count - 1) / 2) * sw.gap));
      b.disc("metal", color("steel"), add(at, mul(f, 6e-3)), f, 8e-3, 6e-3, 10);
      const tip = add(add(at, mul(f, 0.03)), mul(up, i % 2 ? 0.012 : -0.012));
      b.tube("metal", color("steel"), [add(at, mul(f, 4e-3)), tip], 35e-4, 0, false, 6);
    }
  }
  const needles = [];
  each(def.gauges, (g, m) => {
    const at = m(g.at);
    const f = norm(m(g.face));
    const [right, up] = across$1(f);
    b.disc("plastic", color("dash"), add(at, mul(f, 0.012)), f, g.r * 1.18, 0.03, 24);
    b.disc("plastic", [0.02, 0.02, 0.022], add(at, mul(f, 0.014)), f, g.r, 4e-3, 24);
    const ticks = 10;
    for (let i = 0; i <= ticks; i++) {
      const ang = needleAngle(i / ticks);
      const dir = add(mul(up, Math.cos(ang)), mul(right, Math.sin(ang)));
      const major = i % 5 === 0;
      const a = add(add(at, mul(f, 0.0155)), mul(dir, g.r * (major ? 0.68 : 0.78)));
      const z = add(add(at, mul(f, 0.0155)), mul(dir, g.r * 0.92));
      b.strap("plastic", [0.92, 0.9, 0.84], a, z, major ? 5e-3 : 3e-3, 15e-4, f);
    }
    if (!g.needle) return;
    const nb = new Builder();
    const front = add(at, mul(f, 0.019));
    nb.strap("plastic", [0.95, 0.38, 0.1], sub(front, mul(up, g.r * 0.18)), add(front, mul(up, g.r * 0.85)), 4e-3, 2e-3, f);
    nb.disc("metal", color("steel"), add(front, mul(f, 3e-3)), f, g.r * 0.12, 6e-3, 12);
    needles.push({ origin: at, axis: f, groups: centred(nb.groups, at), drive: g.needle, max: g.max ?? 20 });
  });
  let wheel = null;
  const w = def.wheel;
  if (w) {
    const toward = norm(w.toward);
    const [right, up] = across$1(toward);
    const wb = new Builder();
    const rim = [];
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2;
      rim.push(add(w.at, add(mul(right, Math.cos(a) * w.r), mul(up, Math.sin(a) * w.r))));
    }
    wb.tube("plastic", color("rubber"), rim, w.grip, 0, true, 12);
    const hub = sub(w.at, mul(toward, 0.03));
    for (const a of w.spokes) {
      const dir = add(mul(up, Math.cos(a)), mul(right, Math.sin(a)));
      wb.tube("metal", color("steel"), [add(hub, mul(dir, 0.04)), add(w.at, mul(dir, w.r - w.grip * 0.5))], 9e-3, 0, false, 8);
    }
    wb.disc("plastic", color("rubber"), add(hub, mul(toward, 0.025)), toward, 0.05, 0.05, 20);
    wb.disc("metal", color("steel"), add(hub, mul(toward, 0.03)), toward, 0.022, 6e-3, 16);
    wheel = { origin: w.at, axis: toward, groups: centred(wb.groups, w.at), lock: w.lock };
    b.tube("plastic", color("dash"), [sub(hub, mul(toward, 0.02)), sub(w.at, mul(toward, w.column))], 0.022, 0, false, 12);
  }
  return { groups: b.groups, wheel, needles };
}
function seat(b, color, s) {
  const w = s.width ?? 0.46;
  const depth = s.depth ?? 0.42;
  const c = s.at;
  const bu = [0, Math.cos(s.recline), -Math.sin(s.recline)];
  const bf = [0, Math.sin(s.recline), Math.cos(s.recline)];
  const backAxes = [[1, 0, 0], bu, bf];
  const flat = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const at = (x, upBy, fwd) => add(c, add(add([x, 0, 0], mul(bu, upBy)), mul(bf, fwd)));
  const seatCol = color("seat");
  const bolster = color("bolster");
  b.box("fabric", seatCol, add(c, [0, -0.035, depth / 2]), [w / 2 - 0.04, 0.045, depth / 2], flat, 0.035);
  for (const x of [-1, 1]) b.box("fabric", bolster, add(c, [x * (w / 2 - 0.04), -0.01, depth / 2 - 0.01]), [0.045, 0.06, depth / 2 - 0.01], flat, 0.035, 1);
  b.box("fabric", seatCol, at(0, 0.27, -0.045), [w / 2 - 0.04, 0.27, 0.045], backAxes, 0.035);
  for (const x of [-1, 1]) b.box("fabric", bolster, at(x * (w / 2 - 0.045), 0.23, -0.02), [0.045, 0.23, 0.075], backAxes, 0.035, 1);
  b.box("fabric", seatCol, at(0, 0.62, -0.05), [0.14, 0.1, 0.045], backAxes, 0.04, 1);
  b.box("plastic", color("shell"), add(c, [0, -0.13, depth / 2 - 0.02]), [w / 2 - 0.06, 0.06, depth / 2 - 0.04], flat, 0.02, 1);
  if (!s.harness) return;
  const strapCol = color("strap");
  const buckle = add(c, [0, 0.03, depth * 0.38]);
  for (const x of [-1, 1]) {
    const over = at(x * 0.075, 0.54, -0.1);
    const top = at(x * 0.075, 0.54, 8e-3);
    const chest = at(x * 0.085, 0.2, 0.02);
    b.strap("fabric", strapCol, over, top, 0.045, 6e-3, bu);
    b.strap("fabric", strapCol, top, chest, 0.045, 6e-3, bf);
    b.strap("fabric", strapCol, chest, add(buckle, [x * 0.03, 0.01, -0.02]), 0.045, 6e-3, norm(add(bf, [0, 0.6, 0])));
    b.strap("fabric", strapCol, add(c, [x * (w / 2 - 0.08), 0.03, 0.05]), add(buckle, [x * 0.035, 0, 0]), 0.045, 6e-3, [0, 1, 0]);
  }
  b.strap("fabric", strapCol, add(c, [0, 0.012, depth * 0.85]), buckle, 0.04, 6e-3, [0, 1, 0]);
  b.box("metal", color("buckle"), add(buckle, [0, 8e-3, 0]), [0.035, 8e-3, 0.035], flat, 8e-3, 1);
}
function partitionByBox(indices, positions, boxes, toBox) {
  const list = typeof boxes[0][0] === "number" ? [boxes] : boxes;
  const n = positions.length / 3;
  const inside = new Uint32Array(n);
  const p = new Vector3();
  for (let v2 = 0; v2 < n; v2++) {
    p.set(positions[v2 * 3], positions[v2 * 3 + 1], positions[v2 * 3 + 2]);
    const q2 = toBox(p);
    list.forEach(([lo, hi], b) => {
      if (q2.x >= lo[0] && q2.x <= hi[0] && q2.y >= lo[1] && q2.y <= hi[1] && q2.z >= lo[2] && q2.z <= hi[2]) inside[v2] |= 1 << b;
    });
  }
  const out = [];
  const hidden = [];
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
    (inside[a] & inside[b] & inside[c] ? hidden : out).push(a, b, c);
  }
  const all = new Uint32Array(out.length + hidden.length);
  all.set(out, 0);
  all.set(hidden, out.length);
  return { indices: all, outside: out.length };
}
const GEARS = [0, 4, 8, 12, 16, 20, 40];
class CockpitInterior {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  shown = null;
  /** Built cockpits by mount id, kept (disabled) once made. */
  built = /* @__PURE__ */ new Map();
  /** Body geometry already reordered, with the index count that is outside the boxes. */
  parted = /* @__PURE__ */ new WeakMap();
  materials = null;
  last = 0;
  /** Whether a cockpit is drawn now (for tests). */
  isShown() {
    return !!this.shown?.built.root.isEnabled();
  }
  /** The cockpit drawn now, for tests: its triangles, the wheel's turn and the needles' readings (0..1). */
  state() {
    const s = this.shown;
    if (!s) return null;
    const q2 = s.built.wheel?.node.rotationQuaternion;
    return { triangles: s.built.triangles, wheel: q2 ? 2 * Math.acos(Math.min(1, Math.abs(q2.w))) : 0, needles: s.built.needles.map((n) => n.value), cut: s.cut.length > 0 };
  }
  /**
   * Called every frame: `index` / `root` / `def` are the vehicle you look out of in the cockpit view, or null;
   * `drive` turns the wheel and the needles.
   */
  update(index, root, def, drive = null) {
    const cockpit = def ? COCKPITS[def.id] : void 0;
    if (index === null || !root || !def || !cockpit) {
      this.clear();
      return;
    }
    if (this.shown && (this.shown.index !== index || this.shown.body.isDisposed())) this.clear();
    if (!this.shown) {
      const body = root.getChildTransformNodes(true, (n) => n.name === `${root.name}_gun`)[0];
      if (!body) return;
      const built = this.build(def.id, cockpit);
      built.root.parent = body;
      built.root.setEnabled(true);
      this.shown = { index, body, built, cut: [], cutDone: false };
    }
    if (!this.shown.cutDone) this.cutBody(this.shown, cockpit);
    this.animate(this.shown.built, drive);
  }
  animate(built, drive) {
    const now2 = performance.now();
    const dt = Math.min(0.1, Math.max(1e-3, (now2 - (this.last || now2)) / 1e3));
    this.last = now2;
    const steer = drive?.steer ?? 0;
    const speed = Math.abs(drive?.speed ?? 0);
    if (built.wheel) {
      const w = built.wheel;
      w.node.rotationQuaternion = Quaternion.RotationAxisToRef(w.axis, steer * w.lock, w.node.rotationQuaternion ?? new Quaternion());
    }
    for (const n of built.needles) {
      let want;
      if (n.drive === "speed") want = speed / n.max;
      else {
        let g = 1;
        while (g < GEARS.length - 1 && speed > GEARS[g]) g++;
        const lo = GEARS[g - 1];
        want = speed < 0.3 ? 0.12 : 0.25 + 0.7 * (speed - lo) / (GEARS[g] - lo);
      }
      n.value += (want - n.value) * Math.min(1, dt * 8);
      n.node.rotationQuaternion = Quaternion.RotationAxisToRef(n.axis, needleAngle(n.value), n.node.rotationQuaternion ?? new Quaternion());
    }
  }
  build(id, def) {
    const have = this.built.get(id);
    if (have && !have.root.isDisposed()) return have;
    const made = buildCockpit(def);
    const root = new TransformNode(`cockpit_${id}`, this.scene);
    let triangles = 0;
    const meshes = (groups2, parent, name) => {
      for (const [surface, g] of Object.entries(groups2)) {
        if (!g || !g.indices.length) continue;
        const mesh = new Mesh(`${name}_${surface}`, this.scene);
        const vd = new VertexData();
        vd.positions = g.positions;
        vd.normals = g.normals;
        vd.uvs = g.uvs;
        vd.colors = g.colors;
        vd.indices = g.indices;
        vd.applyToMesh(mesh);
        mesh.material = this.material(surface);
        mesh.parent = parent;
        mesh.isPickable = false;
        triangles += g.indices.length / 3;
      }
    };
    meshes(made.groups, root, `cockpit_${id}`);
    const turning = (t, name) => {
      const node = new TransformNode(name, this.scene);
      node.parent = root;
      node.position.set(t.origin[0], t.origin[1], t.origin[2]);
      node.rotationQuaternion = Quaternion.Identity();
      meshes(t.groups, node, name);
      return node;
    };
    const wheel = made.wheel ? { node: turning(made.wheel, `cockpit_${id}_wheel`), axis: new Vector3(...made.wheel.axis), lock: made.wheel.lock } : null;
    const needles = made.needles.map((n, i) => ({ node: turning(n, `cockpit_${id}_needle${i}`), axis: new Vector3(...n.axis), drive: n.drive, max: n.max, value: 0 }));
    const built = { root, wheel, needles, triangles };
    root.setEnabled(false);
    this.built.set(id, built);
    return built;
  }
  /** PBR surfaces over the parts' own (vertex) colours, with a little generated roughness variation. */
  material(surface) {
    if (!this.materials) {
      const grain = grainTexture(this.scene);
      const make = (name, roughness, metallic) => {
        const m = new PBRMaterial(`cockpit_${name}`, this.scene);
        m.albedoColor = Color3.White();
        m.roughness = roughness;
        m.metallic = metallic;
        m.metallicTexture = grain;
        m.useRoughnessFromMetallicTextureAlpha = false;
        m.useRoughnessFromMetallicTextureGreen = true;
        m.useMetallnessFromMetallicTextureBlue = true;
        return m;
      };
      this.materials = { paint: make("paint", 0.62, 0.1), fabric: make("fabric", 1, 0), plastic: make("plastic", 0.78, 0), metal: make("metal", 0.45, 0.85) };
    }
    return this.materials[surface];
  }
  cutBody(shown, def) {
    const model = shown.body.getChildTransformNodes(true).find((n) => n.name.endsWith("_model"));
    const bodies = model?.getChildMeshes(false).filter((m) => m instanceof Mesh && m.getTotalIndices() > 0 && !!m.geometry) ?? [];
    if (!bodies.length) return;
    shown.cutDone = true;
    const toMount = shown.body.computeWorldMatrix(true).clone().invert();
    const boxes = def.hide;
    for (const mesh of bodies) {
      const geometry = mesh.geometry;
      let outside = this.parted.get(geometry);
      if (outside === void 0) {
        const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
        const indices = mesh.getIndices();
        if (!positions || !indices) continue;
        const m = mesh.computeWorldMatrix(true).multiplyToRef(toMount, new Matrix());
        const q2 = new Vector3();
        const parted = partitionByBox(indices, positions, boxes, (p) => Vector3.TransformCoordinatesToRef(p, m, q2));
        geometry.setIndices(parted.indices, mesh.getTotalVertices());
        outside = parted.outside;
        this.parted.set(geometry, outside);
      }
      const subMeshes = mesh.subMeshes;
      mesh.subMeshes = [];
      new SubMesh(0, 0, mesh.getTotalVertices(), 0, outside, mesh);
      shown.cut.push({ mesh, subMeshes });
    }
  }
  clear() {
    const s = this.shown;
    if (!s) return;
    this.shown = null;
    for (const { mesh, subMeshes } of s.cut) if (!mesh.isDisposed()) mesh.subMeshes = subMeshes;
    if (!s.built.root.isDisposed()) {
      s.built.root.setEnabled(false);
      s.built.root.parent = null;
    }
  }
}
function grainTexture(scene) {
  const n = 64;
  const px = new Uint8Array(n * n * 4);
  const lattice = (x, y) => {
    const h = Math.sin(x % 8 * 127.1 + y % 8 * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const gx = x / n * 8;
      const gy = y / n * 8;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const a = lattice(ix, iy) + (lattice(ix + 1, iy) - lattice(ix, iy)) * sx;
      const b = lattice(ix, iy + 1) + (lattice(ix + 1, iy + 1) - lattice(ix, iy + 1)) * sx;
      const coarse = a + (b - a) * sy;
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const fine = h - Math.floor(h);
      const v2 = 0.78 + 0.16 * coarse + 0.06 * fine;
      const o = (y * n + x) * 4;
      px[o] = 255;
      px[o + 1] = Math.round(255 * Math.min(1, v2));
      px[o + 2] = Math.round(255 * (0.85 + 0.15 * coarse));
      px[o + 3] = 255;
    }
  const tex = RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = "cockpit_grain";
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}
function createViewCamera(name, scene) {
  const camera = new FreeCamera(name, new Vector3(0, 10, -10), scene);
  camera.updateUpVectorFromRotation = true;
  return camera;
}
function poseCamera(camera, yaw, pitch, roll = 0) {
  camera.rotation.set(-pitch, yaw, roll);
}
const spare = /* @__PURE__ */ new WeakMap();
const materials$1 = /* @__PURE__ */ new WeakMap();
const MAX_SPARE = 32;
const MAX_SPARE_SCHEME = 12;
const spareKey = (kind, scheme) => kind * 64 + scheme;
function createCanopy(scene, name, kind, slot = 0) {
  const scheme = kind === CHUTE_GLIDER ? 0 : canopySchemeOf(slot);
  const reused = spare.get(scene)?.get(spareKey(kind, scheme))?.pop();
  if (reused) {
    reused.setEnabled(true);
    return reused;
  }
  return buildCanopy(scene, name, kind, scheme);
}
function canopySchemeOf(slot) {
  return (Math.trunc(slot) % SCHEMES.length + SCHEMES.length) % SCHEMES.length;
}
function releaseCanopy(scene, node, kind) {
  let byKind = spare.get(scene);
  if (!byKind) spare.set(scene, byKind = /* @__PURE__ */ new Map());
  const scheme = node.metadata?.scheme;
  const key = spareKey(kind, scheme ?? 0);
  let list = byKind.get(key);
  if (!list) byKind.set(key, list = []);
  if (list.length >= (scheme === void 0 ? MAX_SPARE : MAX_SPARE_SCHEME) || node.isDisposed()) {
    node.dispose(false, false);
    return;
  }
  node.setEnabled(false);
  list.push(node);
}
function buildCanopy(scene, name, kind, scheme) {
  const root = new TransformNode(name, scene);
  let mats = materials$1.get(scene);
  if (!mats) materials$1.set(scene, mats = /* @__PURE__ */ new Map());
  const mat2 = (key, hex) => {
    let m = mats.get(key);
    if (m) return m;
    m = new StandardMaterial(`canopy_${key}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.1, 0.1, 0.1);
    m.backFaceCulling = false;
    mats.set(key, m);
    return m;
  };
  const rig = new Color4(0.15, 0.15, 0.15, 1);
  if (kind === CHUTE_GLIDER) {
    const wing = CreateCylinder(`${name}_wing`, { diameter: 6.4, height: 0.06, tessellation: 3 }, scene);
    wing.parent = root;
    wing.rotation.y = -Math.PI / 2;
    wing.position.set(0, 2.9, -0.4);
    wing.scaling.set(1, 1, 0.75);
    wing.material = mat2("wing", "#e2703a");
    const keel = CreateCylinder(`${name}_keel`, { diameter: 0.08, height: 3.4, tessellation: 6 }, scene);
    keel.parent = root;
    keel.rotation.x = Math.PI / 2;
    keel.position.set(0, 2.85, -0.4);
    keel.material = mat2("keel", "#2a2d33");
    const lines = CreateLineSystem(`${name}_frame`, {
      lines: [
        [new Vector3(-0.55, 1.6, 0.35), new Vector3(0.55, 1.6, 0.35)],
        [new Vector3(-0.55, 1.6, 0.35), new Vector3(0, 2.85, 0.2)],
        [new Vector3(0.55, 1.6, 0.35), new Vector3(0, 2.85, 0.2)]
      ],
      colors: [[rig, rig], [rig, rig], [rig, rig]]
    }, scene);
    lines.parent = root;
  } else {
    const hang = new TransformNode(`${name}_rig`, scene);
    hang.parent = root;
    hang.position.set(0, HARNESS.up, -HARNESS.back);
    const shape = parachuteShape();
    const fabric = new Mesh(`${name}_dome`, scene);
    parachuteFabric(scheme).applyToMesh(fabric);
    fabric.parent = hang;
    let cloth = mats.get("fabric");
    if (!cloth) {
      cloth = new StandardMaterial("canopy_fabric", scene);
      cloth.diffuseColor = Color3.White();
      cloth.specularColor = new Color3(0.06, 0.06, 0.06);
      cloth.emissiveColor = new Color3(0.16, 0.16, 0.16);
      mats.set("fabric", cloth);
    }
    fabric.material = cloth;
    const rigging = CreateLineSystem(`${name}_lines`, { lines: shape.lines, colors: shape.lines.map(() => [LINE, LINE]) }, scene);
    rigging.parent = hang;
    root.metadata = { rig: hang, scheme };
  }
  for (const m of root.getChildMeshes()) m.isPickable = false;
  return root;
}
const HARNESS = { up: 1.48, back: 0.17 };
function canopyHarness({ box, scale }) {
  const { head, torso } = box.stand;
  if (!head || !torso) return { up: HARNESS.up * scale, back: HARNESS.back * scale };
  const up = (torso.b[0] + Math.max(torso.b[0], head.y - head.r)) / 2;
  const back = torso.r + 0.05 - Math.min(torso.b[1], head.z);
  return { up: up * scale, back: Math.max(0.08, back) * scale };
}
function placeCanopy(node, pos, yaw, now2, seed, harness = HARNESS) {
  node.position.set(pos.x, pos.y, pos.z);
  const rig = node.metadata?.rig;
  if (!rig) {
    node.rotation.set(Math.sin(now2 / 900 + seed * 1.7) * 0.04, yaw, Math.sin(now2 / 700 + seed) * 0.06);
    return;
  }
  node.rotation.set(0, yaw, 0);
  rig.position.set(0, harness.up, -harness.back);
  const calm = reduceFlashing() ? 0.5 : 1;
  rig.rotation.set(Math.sin(now2 / 1400 + seed * 1.7) * 0.035 * calm, Math.sin(now2 / 2600 + seed * 0.9) * 0.05 * calm, Math.sin(now2 / 1100 + seed) * 0.05 * calm);
  const breath = Math.sin(now2 / 950 + seed * 2.3) * 0.012 * calm;
  rig.scaling.set(1 + breath, 1 - breath * 0.6, 1 + breath);
}
const LINE = new Color4(0.17, 0.17, 0.19, 1);
const GORES = 16;
const RADIUS = 2.8;
const CROWN = 1.5;
const SKIRT_UP = 3.7;
const RINGS = [0.086, 0.5, 0.88, 1.22, 1.5, 1.72];
const ACROSS = [1, 1, 1, 2, 4];
const BILLOW = [0, 0, 0, 0, 0.09, 0.15];
const SCALLOP = 0.24;
const SCHEMES = [
  // Sunset: orange-red and cream under navy.
  ["#e8552b", "#f4ecd9", "#23375c", "#3a2a26"],
  // Harbour: deep navy and white under amber.
  ["#22386b", "#f1f1ec", "#e0962e", "#141c33"],
  // Field: olive and sand under dark olive.
  ["#6b7a3a", "#dccb9c", "#39411f", "#2c3018"],
  // Hazard: yellow and black under black.
  ["#f0c22e", "#27282c", "#27282c", "#141416"],
  // Lagoon: teal and white under deep teal.
  ["#1f9a94", "#f2f4ef", "#0f5458", "#0c3a3d"],
  // Regal: purple and gold under dark purple.
  ["#6d3fa0", "#e8b93c", "#38205a", "#2a1845"],
  // Plain: white and pale grey under slate.
  ["#f4f2eb", "#d9d8d2", "#7d8792", "#8a8d93"],
  // Kite: orange and blue under cream.
  ["#ef8a2a", "#2d63b0", "#f4ecd9", "#2a2523"]
].map((hexes) => hexes.map((h) => Color3.FromHexString(h)));
const PANEL_A = 0;
const CROWN_PART = 2;
const SEAM_PART = 3;
const WEBBING_PART = 4;
const WEBBING = Color3.FromHexString("#2a2d33");
const INSIDE = 0.7;
const LINK = { x: 0.34, y: 0.85, front: 0.02, back: -0.26 };
let parachute;
const fabrics = [];
function parachuteShape() {
  if (parachute) return parachute;
  const positions = [];
  const normals = [];
  const parts = [];
  const shades = [];
  const indices = [];
  const vert = (p, n, part, shade = 1) => {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    parts.push(part);
    shades.push(shade);
    return positions.length / 3 - 1;
  };
  const tri = (a, b, c, out) => {
    const at2 = (i) => new Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    const [pa, pb, pc] = [at2(a), at2(b), at2(c)];
    const face = Vector3.Cross(pb.subtract(pa), pc.subtract(pa));
    if (Vector3.Dot(face, out) > 0) indices.push(a, c, b);
    else indices.push(a, b, c);
  };
  const seamAt = (gore, ring) => {
    const a = (gore + 0.5) / GORES * Math.PI * 2;
    const r = RADIUS * Math.sin(RINGS[ring]);
    return new Vector3(Math.sin(a) * r, SKIRT_UP + CROWN * Math.cos(RINGS[ring]), Math.cos(a) * r);
  };
  const at = (gore, ring, u) => {
    const p = Vector3.Lerp(seamAt(gore, ring), seamAt(gore + 1, ring), u);
    const bow = ring === RINGS.length - 1 ? 4 * u * (1 - u) : 1 - Math.abs(2 * u - 1);
    const out = BILLOW[ring] * bow;
    const flat = Math.hypot(p.x, p.z) || 1;
    p.x += p.x / flat * out;
    p.z += p.z / flat * out;
    if (ring === RINGS.length - 1) p.y += SCALLOP * bow;
    return p;
  };
  const key = (p) => `${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`;
  const smooth2 = /* @__PURE__ */ new Map();
  const quads = [];
  for (let gore = 0; gore < GORES; gore++) {
    for (let band = 0; band < ACROSS.length; band++) {
      const n = ACROSS[band];
      for (let k = 0; k < n; k++) {
        const corners = [at(gore, band, k / n), at(gore, band, (k + 1) / n), at(gore, band + 1, (k + 1) / n), at(gore, band + 1, k / n)];
        quads.push({ corners, gore, band });
        const up = new Vector3(corners[0].x + corners[2].x, 0.6, corners[0].z + corners[2].z);
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
          const face = Vector3.Cross(corners[b].subtract(corners[a]), corners[c].subtract(corners[a]));
          if (Vector3.Dot(face, up) < 0) face.scaleInPlace(-1);
          for (const i of [a, b, c]) {
            const sum = smooth2.get(key(corners[i]));
            if (sum) sum.addInPlace(face);
            else smooth2.set(key(corners[i]), face.clone());
          }
        }
      }
    }
  }
  for (const n of smooth2.values()) n.normalize();
  const normalAt = (p) => smooth2.get(key(p));
  for (const { corners, gore, band } of quads) {
    const color = band === 0 ? CROWN_PART : PANEL_A + gore % 2;
    for (const side of [1, -1]) {
      const v2 = corners.map((p) => vert(p, normalAt(p).scale(side), color, side > 0 ? 1 : INSIDE));
      const out = normalAt(corners[0]).add(normalAt(corners[2])).scale(side);
      tri(v2[0], v2[1], v2[2], out);
      tri(v2[0], v2[2], v2[3], out);
    }
  }
  for (let gore = 0; gore < GORES; gore++) {
    const a = (gore + 0.5) / GORES * Math.PI * 2;
    const across2 = new Vector3(Math.cos(a), 0, -Math.sin(a)).scale(0.028);
    let last;
    for (let ring = 0; ring < RINGS.length; ring++) {
      const p = seamAt(gore, ring);
      const n = normalAt(p);
      const mid = p.add(n.scale(0.012));
      const pair = [vert(mid.subtract(across2), n, SEAM_PART), vert(mid.add(across2), n, SEAM_PART)];
      if (last) {
        tri(last[0], last[1], pair[1], n);
        tri(last[0], pair[1], pair[0], n);
      }
      last = pair;
    }
  }
  const links = [-1, 1].flatMap((side) => [LINK.front, LINK.back].map((z) => new Vector3(side * LINK.x, LINK.y, z)));
  const prism = (from, to, wide, sides) => {
    const along2 = to.subtract(from).normalize();
    const u = Vector3.Cross(along2, Math.abs(along2.y) > 0.9 ? Vector3.Right() : Vector3.Up()).normalize();
    const w = Vector3.Cross(along2, u);
    const ring = (p, n) => vert(p.add(n.scale(wide)), n, WEBBING_PART);
    for (let i = 0; i < sides; i++) {
      const [a0, a1] = [i / sides * Math.PI * 2, (i + 1) / sides * Math.PI * 2];
      const [n0, n1] = [a0, a1].map((t) => u.scale(Math.cos(t)).add(w.scale(Math.sin(t))));
      const out = n0.add(n1);
      const v2 = [ring(from, n0), ring(from, n1), ring(to, n1), ring(to, n0)];
      tri(v2[0], v2[1], v2[2], out);
      tri(v2[0], v2[2], v2[3], out);
    }
  };
  for (const link of links) prism(new Vector3(Math.sign(link.x) * 0.05, 0, 0), link, 0.012, 3);
  prism(new Vector3(-0.09, 0, 0), new Vector3(0.09, 0, 0), 0.03, 4);
  const fabric = { positions, normals, indices, parts, shades };
  const lines = [];
  for (let gore = 0; gore < GORES; gore++) {
    const hem = seamAt(gore, RINGS.length - 1);
    const link = links.find((l) => Math.sign(l.x) === Math.sign(hem.x) && l.z === LINK.front === hem.z > 0);
    lines.push([link, hem]);
  }
  parachute = { fabric, lines };
  return parachute;
}
function parachuteFabric(scheme) {
  const made = fabrics[scheme];
  if (made) return made;
  const { fabric } = parachuteShape();
  const colours = SCHEMES[scheme] ?? SCHEMES[0];
  const colors = [];
  for (let i = 0; i < fabric.parts.length; i++) {
    const c = colours[fabric.parts[i]] ?? WEBBING;
    const shade = fabric.shades[i];
    colors.push(c.r * shade, c.g * shade, c.b * shade, 1);
  }
  const data = new VertexData();
  data.positions = fabric.positions;
  data.normals = fabric.normals;
  data.indices = fabric.indices;
  data.colors = colors;
  fabrics[scheme] = data;
  return data;
}
const materials = /* @__PURE__ */ new WeakMap();
function mat(scene, hex, emissive = 0, alpha = 1) {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, byKey = /* @__PURE__ */ new Map());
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
    byKey.set(key, m);
  }
  return m;
}
function beamMat(scene, hex, alpha) {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, byKey = /* @__PURE__ */ new Map());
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
const SHEEP_LIFT = 0.4;
const ARSENAL_LOOKS = /* @__PURE__ */ new Set(["bubble", "goo", "oil", "flame", "disc", "nail", "flare", "swarm", "vortex", "shard", "sticky", "molotov", "gas", "bolt", "holy", "banana", "sheep", "bomblet", "bomb", "sandbag", "spear", "dynamite", "flareShot", "arrow", "blasterBolt", "stinger", "slime"]);
function createArsenalProjectile(scene, id, look) {
  const node = new TransformNode(`proj_${id}`, scene);
  const add2 = (m) => {
    m.parent = node;
    m.isPickable = false;
    return m;
  };
  switch (look) {
    case "bubble": {
      add2(CreateSphere(`bubble_${id}`, { diameter: 0.55, segments: 10 }, scene)).material = mat(scene, "#7dff6a", 0.5, 0.45);
      const core = add2(CreateSphere(`bubbleCore_${id}`, { diameter: 0.18, segments: 6 }, scene));
      core.material = mat(scene, "#c8ff40", 1);
      core.position.set(0.1, 0.1, 0);
      break;
    }
    case "goo":
      add2(CreateSphere(`goo_${id}`, { diameter: 0.28, segments: 8 }, scene)).material = mat(scene, "#ff5ac8", 0.5);
      break;
    case "oil":
      add2(CreateSphere(`oil_${id}`, { diameter: 0.26, segments: 8 }, scene)).material = mat(scene, "#2a2218", 0.05);
      break;
    case "flame":
      add2(CreateSphere(`flame_${id}`, { diameter: 0.35, segments: 6 }, scene)).material = mat(scene, "#ff8a2a", 1, 0.7);
      break;
    case "disc": {
      const d = add2(CreateCylinder(`disc_${id}`, { diameter: 0.5, height: 0.08, tessellation: 18 }, scene));
      d.material = mat(scene, "#7ad6ff", 0.9);
      add2(CreateTorus(`discRim_${id}`, { diameter: 0.52, thickness: 0.05, tessellation: 18 }, scene)).material = mat(scene, "#e8f8ff", 1);
      break;
    }
    case "spear": {
      const shaft = add2(CreateCylinder(`spear_${id}`, { diameter: 0.035, height: 1.5, tessellation: 6 }, scene));
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = -0.45;
      shaft.material = mat(scene, "#8a6238");
      const head = add2(CreateCylinder(`spearHead_${id}`, { diameterTop: 0, diameterBottom: 0.07, height: 0.24, tessellation: 4 }, scene));
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.4;
      head.material = mat(scene, "#a7adb4", 0.1);
      break;
    }
    case "arrow": {
      const shaft = add2(CreateCylinder(`arrow_${id}`, { diameter: 0.018, height: 0.42, tessellation: 5 }, scene));
      shaft.rotation.x = Math.PI / 2;
      shaft.material = mat(scene, "#5a3d24");
      const head = add2(CreateCylinder(`arrowHead_${id}`, { diameterTop: 0, diameterBottom: 0.04, height: 0.08, tessellation: 4 }, scene));
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.25;
      head.material = mat(scene, "#b4bac2", 0.1);
      for (let i = 0; i < 3; i++) {
        const vane = add2(CreateBox(`arrowVane_${id}_${i}`, { width: 2e-3, height: 0.035, depth: 0.09 }, scene));
        vane.position.z = -0.17;
        vane.rotation.z = i * 2 * Math.PI / 3;
        vane.material = mat(scene, "#e8e2d0");
      }
      break;
    }
    case "slime":
      add2(CreateSphere(`slime_${id}`, { diameter: 0.16, segments: 6 }, scene)).material = mat(scene, "#ff8fc8", 0.25);
      break;
    case "stinger": {
      const body = add2(CreateCylinder(`stinger_${id}`, { diameter: 0.05, height: 0.14, tessellation: 6 }, scene));
      body.rotation.x = Math.PI / 2;
      body.material = mat(scene, "#ffd23a", 0.35);
      const band = add2(CreateCylinder(`stingerBand_${id}`, { diameter: 0.054, height: 0.03, tessellation: 6 }, scene));
      band.rotation.x = Math.PI / 2;
      band.material = mat(scene, "#1c1a14");
      const tip = add2(CreateCylinder(`stingerTip_${id}`, { diameterTop: 0, diameterBottom: 0.05, height: 0.07, tessellation: 6 }, scene));
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.1;
      tip.material = mat(scene, "#1c1a14");
      break;
    }
    case "blasterBolt": {
      const streak = add2(CreateCylinder(`blasterBolt_${id}`, { diameterTop: 0.05, diameterBottom: 0.02, height: 0.9, tessellation: 8 }, scene));
      streak.rotation.x = Math.PI / 2;
      streak.position.z = -0.4;
      streak.material = beamMat(scene, "#ff7a12", 0.8);
      const core = add2(CreateCylinder(`blasterBoltCore_${id}`, { diameterTop: 0.024, diameterBottom: 8e-3, height: 0.75, tessellation: 6 }, scene));
      core.rotation.x = Math.PI / 2;
      core.position.z = -0.33;
      core.material = beamMat(scene, "#ffc27a", 1);
      const tail = new TransformNode(`blasterBoltTail_${id}`, scene);
      tail.parent = node;
      tail.scaling.z = 0.05;
      streak.parent = tail;
      core.parent = tail;
      add2(CreateSphere(`blasterBoltHead_${id}`, { diameter: 0.075, segments: 8 }, scene)).material = beamMat(scene, "#ffa040", 0.9);
      break;
    }
    case "nail": {
      const n = add2(CreateCylinder(`nail_${id}`, { diameter: 0.03, height: 0.22, tessellation: 5 }, scene));
      n.rotation.x = Math.PI / 2;
      n.material = mat(scene, "#d8d8d8", 0.3);
      break;
    }
    case "flare":
      add2(CreateSphere(`flare_${id}`, { diameter: 0.16, segments: 6 }, scene)).material = mat(scene, "#ff4a2a", 1.2);
      add2(CreateSphere(`flareHalo_${id}`, { diameter: 0.5, segments: 6 }, scene)).material = mat(scene, "#ff7a3a", 0.8, 0.3);
      break;
    case "flareShot":
      add2(CreateSphere(`flareShot_${id}`, { diameter: 0.12, segments: 6 }, scene)).material = mat(scene, "#fff1c8", 1.4);
      add2(CreateSphere(`flareShotHalo_${id}`, { diameter: 0.55, segments: 6 }, scene)).material = mat(scene, "#ff3a1e", 0.9, 0.28);
      break;
    case "swarm": {
      const body = add2(CreateCylinder(`swarm_${id}`, { diameter: 0.08, height: 0.32, tessellation: 8 }, scene));
      body.rotation.x = Math.PI / 2;
      body.material = mat(scene, "#d0d4c0");
      const f = add2(CreateSphere(`swarmFlame_${id}`, { diameter: 0.14, segments: 6 }, scene));
      f.position.z = -0.2;
      f.scaling.z = 2;
      f.material = mat(scene, "#ffb347", 1);
      break;
    }
    case "vortex":
      add2(CreateSphere(`vortex_${id}`, { diameter: 0.45, segments: 10 }, scene)).material = mat(scene, "#1a0830", 0.2);
      add2(CreateTorus(`vortexRing_${id}`, { diameter: 0.75, thickness: 0.06, tessellation: 24 }, scene)).material = mat(scene, "#b07aff", 1.2);
      break;
    case "shard":
      add2(CreateSphere(`shard_${id}`, { diameter: 0.09, segments: 4 }, scene)).material = mat(scene, "#ffcf6a", 1.2);
      break;
    case "sticky": {
      add2(CreateSphere(`sticky_${id}`, { diameter: 0.2, segments: 8 }, scene)).material = mat(scene, "#5ad24a", 0.3);
      const l = add2(CreateSphere(`sticky_${id}_light`, { diameter: 0.07, segments: 6 }, scene));
      l.position.y = 0.1;
      l.material = mat(scene, "#ff3b3b", 1.2);
      break;
    }
    case "dynamite": {
      const b = add2(CreateCylinder(`dynamite_${id}`, { diameter: 0.08, height: 0.28, tessellation: 8 }, scene));
      b.material = mat(scene, "#b3261e", 0.15);
      const fuse = add2(CreateCylinder(`dynamiteFuse_${id}`, { diameter: 0.012, height: 0.1, tessellation: 4 }, scene));
      fuse.position.y = 0.18;
      fuse.material = mat(scene, "#d9cfae");
      const spark = add2(CreateSphere(`dynamite_${id}_light`, { diameter: 0.06, segments: 4 }, scene));
      spark.position.y = 0.24;
      spark.material = mat(scene, "#ffd24a", 1.4);
      break;
    }
    case "molotov": {
      const b = add2(CreateCylinder(`molotov_${id}`, { diameter: 0.1, height: 0.26, tessellation: 8 }, scene));
      b.material = mat(scene, "#7a5a2a", 0.1, 0.85);
      const f = add2(CreateSphere(`molotovRag_${id}`, { diameter: 0.1, segments: 6 }, scene));
      f.position.y = 0.17;
      f.material = mat(scene, "#ff8a2a", 1);
      break;
    }
    case "gas": {
      const c = add2(CreateCylinder(`gas_${id}`, { diameter: 0.12, height: 0.24, tessellation: 10 }, scene));
      c.material = mat(scene, "#6a7a5a", 0.1);
      const band = add2(CreateCylinder(`gasBand_${id}`, { diameter: 0.125, height: 0.04, tessellation: 10 }, scene));
      band.material = mat(scene, "#c8ff40", 0.8);
      break;
    }
    case "holy": {
      add2(CreateSphere(`holy_${id}`, { diameter: 0.34, segments: 12 }, scene)).material = mat(scene, "#ffd24a", 0.6);
      const v2 = add2(CreateCylinder(`holyV_${id}`, { diameter: 0.04, height: 0.22, tessellation: 6 }, scene));
      v2.position.y = 0.25;
      v2.material = mat(scene, "#fff2b0", 0.8);
      const h = add2(CreateCylinder(`holyH_${id}`, { diameter: 0.04, height: 0.14, tessellation: 6 }, scene));
      h.position.y = 0.28;
      h.rotation.z = Math.PI / 2;
      h.material = mat(scene, "#fff2b0", 0.8);
      break;
    }
    case "banana": {
      for (const [i, a] of [-0.5, 0, 0.5].entries()) {
        const b = add2(CreateCylinder(`banana_${id}_${i}`, { diameterTop: 0.03, diameterBottom: 0.08, height: 0.3, tessellation: 8 }, scene));
        b.rotation.z = a;
        b.position.x = a * 0.12;
        b.material = mat(scene, "#f5d33a", 0.2);
      }
      break;
    }
    case "sheep": {
      const fleece = add2(CreateSphere(`sheep_${id}`, { diameter: 0.6, segments: 8 }, scene));
      fleece.position.y = SHEEP_LIFT;
      fleece.material = mat(scene, "#f4f2ea");
      const head = add2(CreateSphere(`sheepHead_${id}`, { diameter: 0.26, segments: 8 }, scene));
      head.position.set(0, SHEEP_LIFT + 0.12, 0.34);
      head.material = mat(scene, "#22201e");
      for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
        const leg = add2(CreateCylinder(`sheepLeg_${id}_${x}_${z}`, { diameter: 0.06, height: 0.24, tessellation: 6 }, scene));
        leg.position.set(x, SHEEP_LIFT - 0.28, z);
        leg.material = mat(scene, "#22201e");
      }
      break;
    }
    case "bomblet":
      add2(CreateSphere(`bomblet_${id}`, { diameter: 0.14, segments: 6 }, scene)).material = mat(scene, "#2a2d33", 0.1);
      break;
    case "sandbag":
      add2(CreateCylinder(`sandbag_${id}`, { diameter: 0.32, height: 0.55, tessellation: 8 }, scene)).material = mat(scene, "#b39b6b");
      break;
    case "bomb": {
      const b = add2(CreateCylinder(`bomb_${id}`, { diameterTop: 0.3, diameterBottom: 0.12, height: 0.7, tessellation: 10 }, scene));
      b.material = mat(scene, "#4a5340");
      const fin = add2(CreateCylinder(`bombFin_${id}`, { diameter: 0.34, height: 0.04, tessellation: 4 }, scene));
      fin.position.y = 0.36;
      fin.material = mat(scene, "#3a3f30");
      break;
    }
    case "bolt":
    default:
      add2(CreateSphere(`bolt_${id}`, { diameter: 0.18, segments: 6 }, scene)).material = mat(scene, "#c69bff", 1);
  }
  return node;
}
function headingAngles(dx, dy, dz, prevYaw = 0) {
  const flat = Math.hypot(dx, dz);
  return { yaw: flat > 1e-4 * Math.hypot(flat, dy) ? Math.atan2(dx, dz) : prevYaw, pitch: -Math.atan2(dy, flat) };
}
function pointAlong(node, d) {
  if (d.lengthSquared() <= 1e-6) return false;
  const { yaw, pitch } = headingAngles(d.x, d.y, d.z, node.rotation.y);
  node.rotationQuaternion = null;
  node.rotation.set(pitch, yaw, 0);
  return true;
}
function animateArsenalProjectile(node, look, now2, moved, born) {
  const along2 = () => {
    const md = node.metadata ??= {};
    if (pointAlong(node, moved)) {
      if (!md.aimed) {
        md.aimed = true;
        node.setEnabled(true);
      }
    } else if (!md.aimed) node.setEnabled(false);
  };
  switch (look) {
    case "bubble":
      node.scaling.set(1 + Math.sin(now2 * 0.012) * 0.08, 1 + Math.cos(now2 * 0.014) * 0.08, 1);
      break;
    case "flame":
      node.scaling.setAll(Math.min(3, 1 + (now2 - born) / 200));
      break;
    case "disc":
      node.rotation.y += moved.lengthSquared() > 1e-6 ? 0.6 : 0.03;
      break;
    case "vortex":
      node.rotation.y += 0.25;
      node.rotation.x = 0.4;
      break;
    case "blasterBolt": {
      along2();
      const md = node.metadata ??= {};
      md.from ??= node.position.clone();
      const tail = node.getChildren((c) => c.name.startsWith("blasterBoltTail_"), true)[0];
      if (tail) tail.scaling.z = Math.max(0.05, Math.min(1, Vector3.Distance(md.from, node.position) / 0.9));
      break;
    }
    case "nail":
    case "arrow":
    case "stinger":
    case "swarm":
    // A spear points along its flight and keeps its last heading where it sticks.
    case "spear":
      along2();
      break;
    case "sticky": {
      const light = node.getChildMeshes().find((m) => m.name.endsWith("_light"));
      if (light) {
        const blink = indicator(now2 / 1e3, 1e3 / 320);
        light.setEnabled(blink.on);
        light.visibility = blink.level;
      }
      break;
    }
    case "molotov":
    case "gas":
    case "dynamite": {
      node.rotation.x += 0.2;
      const spark = node.getChildMeshes().find((m) => m.name.endsWith("_light"));
      spark?.scaling.setAll(0.6 + Math.abs(Math.sin(now2 * 0.05)) * 0.9);
      break;
    }
    case "banana":
    case "holy":
      node.rotation.x += 0.25;
      break;
    case "sheep":
      const walking = moved.x * moved.x + moved.z * moved.z > 1e-6;
      if (walking) node.rotation.y = Math.atan2(moved.x, moved.z);
      const clips = node.getChildren((c) => !!c.metadata?.clips, true)[0]?.metadata?.clips;
      if (clips) {
        for (const g of clips) if (walking && !g.isPlaying) g.start(true);
        else if (!walking && g.isPlaying) g.pause();
      } else node.rotation.z = Math.sin(now2 * 0.03) * 0.12;
      break;
  }
}
const HINT_MS = 1500;
const ZONE_SPLATS = { oil: "oil", goo: "goo", fire: "scorch" };
const ZONE_SPLAT_SIZE = 3.4;
const SMOKE_PUFFS = (() => {
  const out = [[0, 0, 0, 1.7]];
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 21; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.2 + 0.55 * Math.sqrt(rnd());
    out.push([Math.cos(a) * r, (rnd() - 0.4) * 0.6, Math.sin(a) * r, 1 + rnd() * 0.6]);
  }
  return out;
})();
function smokeTexture(scene) {
  const cached = puffTextures.get(scene);
  if (cached) return cached;
  const tex = new DynamicTexture("smokePuff", { width: 64, height: 64 }, scene, true);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, 64, 64);
  let seed = 3;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) {
    const r = i === 0 ? 30 : 10 + rnd() * 12;
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : 6 + rnd() * 14;
    const x = 32 + Math.cos(a) * d;
    const y = 32 + Math.sin(a) * d;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${i === 0 ? 0.8 : 0.45})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  tex.hasAlpha = true;
  tex.update();
  puffTextures.set(scene, tex);
  return tex;
}
const puffTextures = /* @__PURE__ */ new WeakMap();
function smokeMaterial(scene) {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, byKey = /* @__PURE__ */ new Map());
  let m = byKey.get("smoke");
  if (!m) {
    m = new StandardMaterial("arsenal_smoke", scene);
    const hemi = scene.getLightByName("hemi");
    const light = Math.max(0.35, Math.min(1, hemi?.intensity ?? 0.8));
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString("#8a8e93").scale(light);
    m.diffuseTexture = smokeTexture(scene);
    m.useAlphaFromDiffuseTexture = true;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    byKey.set("smoke", m);
  }
  return m;
}
function smoothSmoke(m, radius, left, now2) {
  const dt = m.at === void 0 ? 0 : Math.max(0, Math.min(0.1, (now2 - m.at) / 1e3));
  m.at = now2;
  if (radius > 0) m.goal = radius;
  if (m.goal !== void 0) m.radius = dt ? m.radius + (m.goal - m.radius) * (1 - Math.exp(-12 * dt)) : m.goal;
  m.left = m.left === void 0 ? left : Math.max(0, m.left - dt);
  if (Math.abs(m.left - left) > 0.2) m.left = left;
}
class ZoneVisuals {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  zones = /* @__PURE__ */ new Map();
  /** Poison clouds over toxic patches (content/vfx.json map.lasting `cloud.toxic`). */
  lasting = null;
  /** Burning patches: their fire over the patch's decal (patchFire.ts). */
  fires = null;
  /** Where something that sets oil alight was lately (a blast, a shot's end): where a patch caught, for its spread. */
  hints = [];
  /** Where oil, goo and scorch patches are laid (wrapped decals: splatDecals.ts); none, no patch. */
  splats = null;
  /** A flame, a blast or a shot ended at `at`: a patch catching fire near it now caught there. */
  hint(at) {
    const t = performance.now();
    this.hints = this.hints.filter((h) => t - h.t < HINT_MS);
    if (this.hints.length < 32) this.hints.push({ x: at.x, z: at.z, t });
  }
  /** Oil or a fire lying within `reach` of `at` (its edge): a blast there leaves small burning patches (blastMarks.ts). */
  oilNear(at, reach) {
    for (const z of this.zones.values()) {
      if (z.kind !== "oil" && z.kind !== "fire") continue;
      const p = z.root.position;
      if (Math.hypot(p.x - at.x, p.z - at.z) <= reach + z.radius && Math.abs(p.y - at.y) < 3) return true;
    }
    return false;
  }
  /** Where a patch at `p` of `radius` caught: the latest hints near it and the patches already burning beside it. */
  caught(p, radius) {
    const t = performance.now();
    const near = this.hints.filter((h) => t - h.t < HINT_MS && Math.hypot(h.x - p.x, h.z - p.z) < radius + 3);
    if (!near.length) {
      for (const z of this.zones.values()) {
        const q2 = z.root.position;
        if (z.kind === "fire" && Math.hypot(q2.x - p.x, q2.z - p.z) < radius + z.radius * 1.5) near.push({ x: q2.x, z: q2.z, t });
      }
    }
    return ignitionPoint(p, radius, near);
  }
  apply(list, now2) {
    const seen = /* @__PURE__ */ new Set();
    for (const z of list ?? []) {
      const kind = ZONE_KINDS[z[0]] ?? "fire";
      const key = `${z[1].toFixed(1)}:${z[2].toFixed(1)}:${z[3].toFixed(1)}`;
      seen.add(key);
      let m = this.zones.get(key);
      let carried = 0;
      if (m && m.kind !== kind) {
        if (m.kind === "oil" && kind === "fire" && this.fires && m.splat) {
          carried = m.splat;
          m.splat = 0;
        }
        this.drop(m);
        m = void 0;
      }
      if (!m) {
        m = this.create(kind, z[4]);
        m.key = key;
        m.root.position.set(z[1], z[2], z[3]);
        const look = ZONE_SPLATS[kind];
        if (carried) m.splat = carried;
        else if (look && this.splats) m.splat = this.splats.land(look, { x: z[1], y: z[2], z: z[3] }, { x: 0, y: 1, z: 0 }, z[4] * ZONE_SPLAT_SIZE, { pinned: true });
        if (kind === "fire" && this.fires) this.fires.start(key, { splat: m.splat ?? 0, middle: { x: z[1], y: z[2], z: z[3] }, radius: z[4], from: this.caught({ x: z[1], z: z[3] }, z[4]), left: z[5] });
        this.zones.set(key, m);
      }
      if (m.kind === "fire" && this.fires) this.fires.set(key, z[5]);
      else if (m.splat && z[5] < 1) {
        this.splats?.release(m.splat);
        m.splat = 0;
      }
      if (m.kind === "smoke") smoothSmoke(m, z[4], z[5], performance.now());
      const fade = Math.min(1, z[5]);
      if (m.kind === "toxic" && this.lasting) {
        const id = `zone:${key}`;
        const p = m.root.position;
        this.lasting.want(id, "cloud.toxic", { x: p.x, y: p.y + 0.1, z: p.z }, { size: m.radius, level: fade });
        for (const c of m.root.getChildMeshes()) c.visibility = this.lasting.drawn(id) ? 0.45 : 1;
      }
      this.animate(m, now2, fade);
    }
    for (const [key, m] of this.zones) {
      if (!seen.has(key)) {
        this.drop(m);
        this.zones.delete(key);
      }
    }
  }
  /** A hazard gone: its meshes, and its patch fading out. */
  drop(m) {
    m.root.dispose();
    if (m.kind === "fire" && this.fires && m.key) {
      this.fires.end(m.key, true);
      return;
    }
    if (m.splat) this.splats?.release(m.splat);
  }
  create(kind, radius) {
    const scene = this.scene;
    const root = new TransformNode(`zone_${kind}`, scene);
    switch (kind) {
      // Oil and goo are their patch alone (a wrapped splat, laid in apply); a burn's scorch is one too, under its glow.
      case "oil":
      case "goo":
        break;
      // A burning patch is its patch's glow and its fire (patchFire.ts), laid in apply.
      case "fire":
        break;
      case "toxic": {
        const cloud = CreateSphere("toxic", { diameter: radius * 2, segments: 12 }, scene);
        cloud.scaling.y = 0.55;
        cloud.position.y = radius * 0.25;
        cloud.material = mat(scene, "#7dff3a", 0.35, 0.22);
        cloud.parent = root;
        cloud.isPickable = false;
        break;
      }
      case "smoke": {
        const material = smokeMaterial(scene);
        for (const [i, [x, y, z, size]] of SMOKE_PUFFS.entries()) {
          const puff = CreatePlane(`smoke${i}`, { size }, scene);
          puff.billboardMode = TransformNode.BILLBOARDMODE_ALL;
          puff.position.set(x, y + SMOKE.rise, z);
          puff.material = material;
          puff.parent = root;
          puff.isPickable = false;
        }
        break;
      }
      case "singularity": {
        const core = CreateSphere("singularity", { diameter: 1.2, segments: 14 }, scene);
        core.material = mat(scene, "#05010a", 0);
        core.parent = root;
        const ring = CreateTorus("singRing", { diameter: radius * 0.6, thickness: 0.12, tessellation: 40 }, scene);
        ring.material = mat(scene, "#b07aff", 1.4, 0.8);
        ring.parent = root;
        const outer = CreateSphere("singField", { diameter: radius * 2, segments: 16 }, scene);
        outer.material = mat(scene, "#6a3aff", 0.4, 0.08);
        outer.parent = root;
        for (const m of root.getChildMeshes()) m.isPickable = false;
        break;
      }
    }
    return { root, kind, radius, phase: Math.random() * 10 };
  }
  /** The smoke clouds drawn now (their middles and radii), for what smoke hides on this screen (enemy markers). */
  smokeClouds() {
    const out = [];
    for (const m of this.zones.values()) {
      if (m.kind !== "smoke" || (m.left ?? 0) <= SMOKE.clearSeconds) continue;
      const p = m.root.position;
      out.push({ x: p.x, y: p.y + m.radius * SMOKE.rise, z: p.z, radius: m.radius });
    }
    return out;
  }
  animate(m, now2, fade) {
    const t = now2 * 1e-3 + m.phase;
    if (m.kind === "smoke") {
      m.root.scaling.set(m.radius, m.radius * SMOKE.squash, m.radius);
      m.root.rotation.y = t * 0.05;
      const thin = Math.max(0, Math.min(1, (m.left ?? 3) / 2.5));
      m.root.getChildMeshes().forEach((c, i) => {
        c.scaling.setAll(1 + Math.sin(t * 0.6 + i * 1.3) * 0.05);
        c.rotation.z = (i % 2 ? 1 : -1) * t * 0.08 + i;
        c.visibility = thin;
      });
      return;
    }
    m.root.scaling.setAll(m.kind === "singularity" ? 1 : 0.5 + 0.5 * fade);
    if (m.kind === "toxic") {
      m.root.rotation.y = t * 0.3;
      m.root.scaling.y = (0.5 + 0.5 * fade) * (1 + Math.sin(t * 2) * 0.06);
    } else if (m.kind === "singularity") {
      m.root.rotation.y = t * 3;
      m.root.rotation.x = 0.35;
      const [core] = m.root.getChildMeshes();
      core?.scaling.setAll(0.8 + Math.sin(t * 14) * 0.15);
    }
  }
}
function createBeam(scene, color, width) {
  const beam = CreateCylinder("beam", { diameter: width, height: 1, tessellation: 6 }, scene);
  beam.rotationQuaternion = Quaternion.Identity();
  const m = new StandardMaterial("beamMat", scene);
  m.emissiveColor = Color3.FromHexString(color);
  m.diffuseColor = Color3.Black();
  m.alpha = 0.85;
  m.disableLighting = true;
  beam.material = m;
  beam.isPickable = false;
  return beam;
}
function layBeam(beam, a, b) {
  const d = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
  const len2 = Math.max(0.01, d.length());
  beam.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  beam.scaling.y = len2;
  Quaternion.FromUnitVectorsToRef(Vector3.Up(), d.scaleInPlace(1 / len2), beam.rotationQuaternion ?? (beam.rotationQuaternion = Quaternion.Identity()));
}
function createArc(scene, pts, color) {
  const points = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const steps = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.8));
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const j = s === 0 ? 0 : 0.35;
      points.push(new Vector3(a.x + (b.x - a.x) * f + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * f + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * f + (Math.random() - 0.5) * j));
    }
  }
  const last = pts[pts.length - 1];
  points.push(new Vector3(last.x, last.y, last.z));
  const lines = CreateLines("arc", { points }, scene);
  lines.color = Color3.FromHexString(color);
  lines.isPickable = false;
  return lines;
}
function statusColor(bits) {
  if (bits & STATUS_FROZEN) return "#9fe8ff";
  if (bits & STATUS_BURN) return "#ff7a2a";
  if (bits & STATUS_POISON) return "#8aff3a";
  if (bits & STATUS_SLOW) return "#ff5ac8";
  if (bits & STATUS_CHILL) return "#c8f0ff";
  return null;
}
function createAura(scene, parent) {
  const shapes = perfOn("aurashare") ? auraShapes(scene) : null;
  const shell = shapes ? shapeCopy("aura", shapes.shell, scene) : CreateCylinder("aura", { diameter: 1, height: 1.95, tessellation: 12 }, scene);
  shell.position.y = 0.95;
  shell.parent = parent;
  shell.isPickable = false;
  const rim = shapes ? shapeCopy("aura_rim", shapes.rim, scene) : CreateSphere("aura_rim", { diameterX: 0.95, diameterY: 2, diameterZ: 0.95, segments: 10 }, scene);
  rim.parent = shell;
  rim.isPickable = false;
  auraRims.set(shell, rim);
  shell.setEnabled(false);
  return shell;
}
const auraRims = /* @__PURE__ */ new WeakMap();
const shapesByScene = /* @__PURE__ */ new WeakMap();
function auraShapes(scene) {
  let s = shapesByScene.get(scene);
  if (!s || s.shell.isDisposed() || s.rim.isDisposed()) {
    s = { shell: CreateCylinder("aura_shape", { diameter: 1, height: 1.95, tessellation: 12 }, scene), rim: CreateSphere("aura_rim_shape", { diameterX: 0.95, diameterY: 2, diameterZ: 0.95, segments: 10 }, scene) };
    for (const m of [s.shell, s.rim]) {
      m.setEnabled(false);
      m.isPickable = false;
    }
    shapesByScene.set(scene, s);
  }
  return s;
}
function shapeCopy(name, shape, scene) {
  const m = new Mesh(name, scene);
  shape.geometry.applyToMesh(m);
  return m;
}
const AURA_RIM = { edge: 0.9, middle: 0.05, power: 0.6 };
function rimMat(scene, hex) {
  let byKey = materials.get(scene);
  if (!byKey) materials.set(scene, byKey = /* @__PURE__ */ new Map());
  const key = `rim|${hex}`;
  let m = byKey.get(key);
  if (!m) {
    m = new StandardMaterial(`aura_rim_${hex}`, scene);
    m.disableLighting = true;
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = Color3.FromHexString(hex);
    m.alpha = 0;
    m.opacityFresnelParameters = new FresnelParameters({ leftColor: new Color3(AURA_RIM.edge, AURA_RIM.edge, AURA_RIM.edge), rightColor: new Color3(AURA_RIM.middle, AURA_RIM.middle, AURA_RIM.middle), power: AURA_RIM.power, bias: 0 });
    m.disableDepthWrite = true;
    byKey.set(key, m);
  }
  return m;
}
function setAura(scene, aura, bits, _now) {
  const color = statusColor(bits);
  aura.setEnabled(!!color);
  if (!color) return;
  const frozen = (bits & STATUS_FROZEN) !== 0;
  const rim = auraRims.get(aura);
  aura.isVisible = frozen || !rim;
  if (aura.isVisible) aura.material = mat(scene, color, frozen ? 0.4 : 0.9, frozen ? 0.55 : 0.18);
  aura.scaling.set(frozen ? 1.05 : 1, 1, frozen ? 1.05 : 1);
  if (rim) {
    rim.setEnabled(!frozen);
    if (!frozen) rim.material = rimMat(scene, color);
  }
}
function following(from, anchor) {
  if (!anchor) return () => from;
  let last = from;
  return () => last = anchor() ?? last;
}
const MUZZLE_BAND = 0.03;
function frontCentre(points) {
  const n = Math.floor(points.length / 3);
  if (!n) return null;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const z = points[i * 3 + 2];
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const band = Math.max(0.01, (maxZ - minZ) * MUZZLE_BAND);
  let x = 0;
  let y = 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (points[i * 3 + 2] < maxZ - band) continue;
    x += points[i * 3];
    y += points[i * 3 + 1];
    k++;
  }
  return [x / k, y / k, maxZ];
}
const measured = /* @__PURE__ */ new Map();
function muzzlePoint(node, at, key) {
  if (at) return new Vector3(at[0], at[1], at[2]);
  let p = measured.get(key);
  if (p === void 0) {
    node.computeWorldMatrix(true);
    const toNode = node.getWorldMatrix().clone().invert();
    const pts = [];
    const v2 = new Vector3();
    for (const m of node.getChildMeshes(false)) {
      const pos = m.getVerticesData(VertexBuffer.PositionKind);
      if (!pos) continue;
      m.computeWorldMatrix(true);
      const toLocal = m.getWorldMatrix().multiply(toNode);
      const step = Math.max(1, Math.floor(pos.length / 3 / 4e3));
      for (let i = 0; i < pos.length / 3; i += step) {
        Vector3.TransformCoordinatesFromFloatsToRef(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], toLocal, v2);
        pts.push(v2.x, v2.y, v2.z);
      }
    }
    p = frontCentre(pts);
    measured.set(key, p);
  }
  if (p) return new Vector3(p[0], p[1], p[2]);
  const { min, max } = node.getHierarchyBoundingVectors(true);
  const inv = Matrix.Invert(node.getWorldMatrix());
  const lo = Vector3.TransformCoordinates(min, inv);
  const hi = Vector3.TransformCoordinates(max, inv);
  return new Vector3(0, (lo.y + hi.y) / 2 + (hi.y - lo.y) * 0.2, Math.max(lo.z, hi.z));
}
const STREAM_BLEND_MS = 250;
function streamWeight(ageMs) {
  if (ageMs <= 0) return 1;
  if (ageMs >= STREAM_BLEND_MS) return 0;
  const t = ageMs / STREAM_BLEND_MS;
  return 1 - t * t * (3 - 2 * t);
}
function streamStart(from, anchor, born) {
  return { from: { ...from }, muzzle: following(from, anchor), born };
}
function streamPoint(s, at, now2, out = { x: 0, y: 0, z: 0 }) {
  const w = streamWeight(now2 - s.born);
  if (w <= 0) {
    out.x = at.x;
    out.y = at.y;
    out.z = at.z;
    return out;
  }
  const m = s.muzzle();
  out.x = at.x + (m.x - s.from.x) * w;
  out.y = at.y + (m.y - s.from.y) * w;
  out.z = at.z + (m.z - s.from.z) * w;
  return out;
}
const INSIGNIA_HALF = 0.16;
const RIM = 0.1;
const RIM_COLOUR = [0.03, 0.04, 0.06, 1];
function insigniaGeometry(id, half = INSIGNIA_HALF) {
  const positions = [];
  const indices = [];
  const colors = [];
  const add2 = (dx, dy, z, c, list = INSIGNIA_SHAPES[id]) => {
    for (const poly of list) {
      let cx = 0, cy = 0;
      for (const [x, y] of poly) {
        cx += x;
        cy += y;
      }
      cx /= poly.length;
      cy /= poly.length;
      const base = positions.length / 3;
      positions.push((cx + dx) * half, (cy + dy) * half, z);
      colors.push(...c);
      for (const [x, y] of poly) {
        positions.push((x + dx) * half, (y + dy) * half, z);
        colors.push(...c);
      }
      for (let i = 0; i < poly.length; i++) indices.push(base, base + 1 + i, base + 1 + (i + 1) % poly.length);
    }
  };
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    add2(Math.cos(a) * RIM, Math.sin(a) * RIM, 4e-3, RIM_COLOUR);
  }
  add2(0, 0, 0, [1, 1, 1, 1]);
  add2(0, 0, -3e-3, RIM_COLOUR, INSIGNIA_CUTS[id]);
  return { positions, indices, colors };
}
function createInsigniaMesh(name, id, color, scene) {
  const mesh = new Mesh(name, scene);
  const g = insigniaGeometry(id);
  const vd = new VertexData();
  vd.positions = g.positions;
  vd.indices = g.indices;
  vd.colors = g.colors;
  const normals = [];
  VertexData.ComputeNormals(g.positions, g.indices, normals);
  vd.normals = normals;
  vd.applyToMesh(mesh);
  const mat2 = new StandardMaterial(`${name}mat`, scene);
  mat2.emissiveColor = Color3.FromHexString(color);
  mat2.diffuseColor = Color3.Black();
  mat2.specularColor = Color3.Black();
  mat2.disableLighting = true;
  mat2.backFaceCulling = false;
  mesh.material = mat2;
  return mesh;
}
const RANK_GLOW_SECONDS = 1;
const RANK_GLOW = { normal: { swell: 0.45, glow: 0.55 }, calm: { swell: 0.2, glow: 0.3 } };
function rankGlow(t, calm) {
  if (!(t >= 0) || t >= RANK_GLOW_SECONDS) return null;
  const u = t / RANK_GLOW_SECONDS;
  const k = calm ? RANK_GLOW.calm : RANK_GLOW.normal;
  const shape = calm ? Math.sin(Math.PI * u) ** 2 : u < 0.25 ? Math.sin(u / 0.25 * (Math.PI / 2)) : Math.cos((u - 0.25) / 0.75 * (Math.PI / 2)) ** 2;
  return { scale: 1 + k.swell * shape, glow: k.glow * shape };
}
const GRID_CELL = 4;
const GRID_FROM = 256;
function triangleGrid(positions, indices, cell2 = GRID_CELL) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const nx = Math.max(1, Math.floor((x1 - x0) / cell2) + 1);
  const nz = Math.max(1, Math.floor((z1 - z0) / cell2) + 1);
  const count = new Int32Array(nx * nz + 1);
  const span = (t, out) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v2 = indices[t + k] * 3;
      const x = positions[v2], z = positions[v2 + 2];
      if (x < a) a = x;
      if (x > c) c = x;
      if (z < b) b = z;
      if (z > d) d = z;
    }
    out[0] = Math.floor((a - x0) / cell2);
    out[1] = Math.floor((b - z0) / cell2);
    out[2] = Math.min(nx - 1, Math.floor((c - x0) / cell2));
    out[3] = Math.min(nz - 1, Math.floor((d - z0) / cell2));
  };
  const r = new Int32Array(4);
  for (let t = 0; t < indices.length; t += 3) {
    span(t, r);
    for (let j = r[1]; j <= r[3]; j++) for (let i = r[0]; i <= r[2]; i++) count[j * nx + i + 1]++;
  }
  for (let k = 1; k < count.length; k++) count[k] += count[k - 1];
  const start = count.slice();
  const fill = count.slice(0, nx * nz);
  const tris = new Int32Array(start[nx * nz]);
  for (let t = 0; t < indices.length; t += 3) {
    span(t, r);
    for (let j = r[1]; j <= r[3]; j++) for (let i = r[0]; i <= r[2]; i++) tris[fill[j * nx + i]++] = t;
  }
  return { cell: cell2, x0, z0, nx, nz, start, tris, seen: new Int32Array(indices.length / 3), stamp: 0 };
}
function apply(m, x, y, z, out, at) {
  out[at] = m[0] * x + m[4] * y + m[8] * z + m[12];
  out[at + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[at + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
}
function applyDir(m, x, y, z, out, at) {
  const a = m[0] * x + m[4] * y + m[8] * z;
  const b = m[1] * x + m[5] * y + m[9] * z;
  const c = m[2] * x + m[6] * y + m[10] * z;
  const l = Math.hypot(a, b, c) || 1;
  out[at] = a / l;
  out[at + 1] = b / l;
  out[at + 2] = c / l;
}
function boxInto(box, inverse) {
  const p = [];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < 8; i++) {
    apply(inverse, i & 1 ? box.max[0] : box.min[0], i & 2 ? box.max[1] : box.min[1], i & 4 ? box.max[2] : box.min[2], p, 0);
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]);
      max[k] = Math.max(max[k], p[k]);
    }
  }
  return { min, max };
}
function gatherTriangles(into, mesh, local, limit = 4e3, facing = null) {
  const { positions, normals, indices, world, grid } = mesh;
  let added = 0;
  const take = (t) => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v2 = indices[t + k] * 3;
      const x = positions[v2], y = positions[v2 + 1], z = positions[v2 + 2];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    if (x1 < local.min[0] || x0 > local.max[0] || y1 < local.min[1] || y0 > local.max[1] || z1 < local.min[2] || z0 > local.max[2]) return;
    const base = into.positions.length / 3;
    for (let k = 0; k < 3; k++) {
      const v2 = indices[t + k] * 3;
      const at = (base + k) * 3;
      apply(world, positions[v2], positions[v2 + 1], positions[v2 + 2], into.positions, at);
      if (normals) applyDir(world, normals[v2], normals[v2 + 1], normals[v2 + 2], into.normals, at);
    }
    const p = into.positions;
    const a = base * 3;
    const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
    const vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    if (normals) {
      const q2 = into.normals;
      if (nx * (q2[a] + q2[a + 3] + q2[a + 6]) + ny * (q2[a + 1] + q2[a + 4] + q2[a + 7]) + nz * (q2[a + 2] + q2[a + 5] + q2[a + 8]) < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }
    if (facing && nx * facing.n[0] + ny * facing.n[1] + nz * facing.n[2] < facing.min) {
      p.length = a;
      into.normals.length = a;
      return;
    }
    if (!normals) for (let k = 0; k < 3; k++) into.normals.push(nx, ny, nz);
    into.indices.push(base, base + 1, base + 2);
    added++;
  };
  if (grid) {
    if (++grid.stamp >= 2147483647) {
      grid.seen.fill(0);
      grid.stamp = 1;
    }
    const stamp = grid.stamp;
    const i0 = Math.max(0, Math.floor((local.min[0] - grid.x0) / grid.cell));
    const i1 = Math.min(grid.nx - 1, Math.floor((local.max[0] - grid.x0) / grid.cell));
    const j0 = Math.max(0, Math.floor((local.min[2] - grid.z0) / grid.cell));
    const j1 = Math.min(grid.nz - 1, Math.floor((local.max[2] - grid.z0) / grid.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * grid.nx + i;
        for (let q2 = grid.start[k]; q2 < grid.start[k + 1]; q2++) {
          if (into.indices.length / 3 >= limit) return added;
          const t = grid.tris[q2];
          if (grid.seen[t / 3] === stamp) continue;
          grid.seen[t / 3] = stamp;
          take(t);
        }
      }
    }
  } else {
    for (let t = 0; t < indices.length; t += 3) {
      if (into.indices.length / 3 >= limit) break;
      take(t);
    }
  }
  return added;
}
function splatBox(at, size, depth) {
  const r = size * 0.75 + depth;
  return { min: [at.x - r, at.y - r, at.z - r], max: [at.x + r, at.y + r, at.z + r] };
}
const RECEIVER_CELL = 16;
const RECEIVER_SPAN = 128;
class ReceiverIndex {
  cells = /* @__PURE__ */ new Map();
  loose = [];
  picked = /* @__PURE__ */ new Set();
  out = [];
  /** Make it from `items`, each still (with its world box) or not. */
  constructor(items) {
    for (const { item, still } of items) {
      if (!still || !(still.max[0] - still.min[0] <= RECEIVER_SPAN) || !(still.max[2] - still.min[2] <= RECEIVER_SPAN)) {
        this.loose.push(item);
        continue;
      }
      const [i0, i1, j0, j1] = cellSpan(still);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = cellKey(i, j);
          let list = this.cells.get(k);
          if (!list) this.cells.set(k, list = []);
          list.push(item);
        }
      }
    }
  }
  /** One more, looked at whole (a mesh added since the index was made). */
  add(item) {
    this.loose.push(item);
  }
  /** The items that may meet `box`: the still ones in its cells (each once) and every loose one. Reused: copy to keep. */
  near(box) {
    const out = this.out;
    out.length = 0;
    this.picked.clear();
    const [i0, i1, j0, j1] = cellSpan(box);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const list = this.cells.get(cellKey(i, j));
        if (!list) continue;
        for (const m of list) {
          if (this.picked.has(m)) continue;
          this.picked.add(m);
          out.push(m);
        }
      }
    }
    for (const m of this.loose) out.push(m);
    return out;
  }
  /** How many are in its cells and its list (tests, tools). */
  get size() {
    const still = /* @__PURE__ */ new Set();
    for (const list of this.cells.values()) for (const m of list) still.add(m);
    return { still: still.size, loose: this.loose.length };
  }
}
function cellSpan(b) {
  return [Math.floor(b.min[0] / RECEIVER_CELL), Math.floor(b.max[0] / RECEIVER_CELL), Math.floor(b.min[2] / RECEIVER_CELL), Math.floor(b.max[2] / RECEIVER_CELL)];
}
function cellKey(i, j) {
  return (i + 32768) * 65536 + (j + 32768);
}
const WALL_NORMAL_Y = 0.5;
const formFor = (normal) => Math.abs(normal.y) < WALL_NORMAL_Y ? "drip" : "pool";
const WALL_HIGH = 0.5;
const DRIP_MAX = 1;
const RING = 8;
function wallSplash(main, raycast, from, reach = 0.45) {
  if (main.form === "drip") return null;
  const lift = 0.12;
  const start = { x: main.at.x + main.normal.x * lift, y: main.at.y + main.normal.y * lift, z: main.at.z + main.normal.z * lift };
  const max = main.size * reach;
  const dirs = [];
  const fl = from ? Math.hypot(from.x, from.z) : 0;
  if (from && fl > 1e-3) dirs.push({ x: from.x / fl, y: 0, z: from.z / fl });
  for (let i = 0; i < RING; i++) dirs.push({ x: Math.cos(i / RING * Math.PI * 2), y: 0, z: Math.sin(i / RING * Math.PI * 2) });
  let best = null;
  for (const d of dirs) {
    const hit = raycast(start, d, max);
    if (!hit || Math.abs(hit.normal.y) >= WALL_NORMAL_Y) continue;
    const high = raycast({ x: start.x, y: start.y + WALL_HIGH, z: start.z }, d, hit.dist + 0.15);
    if (!high || Math.abs(high.normal.y) >= WALL_NORMAL_Y) continue;
    if (!best || hit.dist < best.dist - 0.05) best = { d, dist: hit.dist, normal: hit.normal };
  }
  if (!best) return null;
  const size = Math.min(DRIP_MAX, main.size * (0.55 + 0.25 * (1 - best.dist / max)));
  return {
    at: { x: start.x + best.d.x * best.dist, y: main.at.y + size * 0.3, z: start.z + best.d.z * best.dist },
    normal: best.normal,
    size,
    form: "drip"
  };
}
function receives(m) {
  if (!m.enabled || !m.visible || !m.drawn || m.skinned || m.outside || m.renderingGroupId !== 0) return false;
  if (m.alpha < 0.99) return false;
  const md = m.metadata;
  if (md && (md.effect || md.splat || md.breakable || md.propFade || md.shadowProxy || md.envShadow)) return false;
  if (m.name.startsWith("foliage") || m.name.startsWith("backdrop_")) return false;
  return true;
}
function splatState(age, life, pinned = false, out = null) {
  const t = Math.max(0, Math.min(1, age / life.spread));
  const spread = 1 - (1 - t) * (1 - t) * (1 - t);
  const dryFrom = life.stay - life.dry;
  let wet = pinned ? 1 : Math.max(0, Math.min(1, 1 - (age - dryFrom) / life.dry));
  let alpha = pinned ? 1 : Math.max(0, Math.min(1, 1 - (age - life.stay) / life.fade));
  if (out !== null) {
    const k = Math.max(0, Math.min(1, out / life.fade));
    wet = Math.min(wet, Math.max(0, 1 - k * 2));
    alpha = Math.min(alpha, 1 - k);
  }
  return { spread, wet, alpha };
}
function splatGone(age, life, pinned = false, out = null) {
  if (out !== null && out >= life.fade) return true;
  return !pinned && age >= life.stay + life.fade;
}
function overCap(list, cap) {
  let lying = 0;
  for (const s of list) if (!s.going) lying++;
  const out = [];
  for (let pass = 0; pass < 2 && lying > cap; pass++) {
    for (let i = 0; i < list.length && lying > cap; i++) {
      const s = list[i];
      if (s.going || out.includes(i) || pass === 0 && s.pinned) continue;
      out.push(i);
      lying--;
    }
  }
  return out;
}
class SplatBudget {
  constructor(o = SPLAT_BUDGET) {
    this.o = o;
    this.tokens = o.burst;
  }
  o;
  tokens;
  frameMs = 0;
  /**
   * The frame governor's level (frameGovernor.ts, 0..1): at its full level half as many a second, half the frame's
   * time, and a third less reach (20 m); the near splats a fight leaves stay.
   */
  load = 0;
  /** A new frame, `dt` seconds after the last; `load` the frame governor's level. */
  frame(dt, load = 0) {
    this.load = Math.max(0, Math.min(1, load));
    this.tokens = Math.min(this.o.burst, this.tokens + Math.max(0, dt) * this.o.perSecond * (1 - 0.5 * this.load));
    this.frameMs = 0;
  }
  /** Whether an optional splat `dist` metres from the camera may be built now. */
  allows(dist2) {
    return this.tokens >= 1 && this.frameMs < this.o.frameMs * (1 - 0.5 * this.load) && dist2 <= this.o.reach * (1 - this.load / 3);
  }
  /** A splat was built, taking `ms` (`optional`: it spends a token). */
  spent(ms, optional) {
    this.frameMs += ms;
    if (optional) this.tokens -= 1;
  }
}
const SPLAT_BUDGET = { perSecond: 8, burst: 3, frameMs: 1.5, reach: 30 };
const SPLATS = FX_MAP.splats;
const splatDepth = (size) => Math.max(0.35, Math.min(2.5, size * 0.4));
const FACING = 0.3;
const BIAS = { factor: -2, units: -8 };
const hexColor = (hex) => Color3.FromHexString(hex);
const RECEIVERS_MS = 2e3;
function sameBox(a, b) {
  for (let k = 0; k < 3; k++) if (Math.abs(a.min[k] - b.min[k]) > 0.01 || Math.abs(a.max[k] - b.max[k]) > 0.01) return false;
  return true;
}
function mayReceive(m) {
  if (m.skeleton || m.infiniteDistance || m.name.startsWith("foliage") || m.name.startsWith("backdrop_")) return false;
  const md = m.metadata;
  return !(md && (md.effect || md.splat || md.shadowProxy || md.envShadow));
}
class Splats {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
  }
  scene;
  physics;
  list = [];
  nextId = 1;
  grids = /* @__PURE__ */ new WeakMap();
  bounds = /* @__PURE__ */ new WeakMap();
  shapes = /* @__PURE__ */ new Map();
  colourTex = /* @__PURE__ */ new Map();
  normalTex = /* @__PURE__ */ new Map();
  /** Materials of splats gone, kept for the next of their kind (a new one costs more than its numbers). */
  spare = /* @__PURE__ */ new Map();
  /** Which optional splats are built (splatPlace.ts SplatBudget: a few a second, whatever the frame rate). */
  budget = new SplatBudget();
  lastFrame = performance.now();
  /** Build costs (the perf note: docs/perf/SPLATS.md). */
  stats = { built: 0, skipped: 0, ms: 0, maxMs: 0, triangles: 0, maxTriangles: 0, pieces: 0, gatherMs: 0, decalMs: 0, materialMs: 0, meshes: 0, looked: 0 };
  /** The shared look data (content/vfx.json map.splats), for tests and tools. */
  looks = SPLATS;
  /** The camera's layers: a receiver must be drawn by it. */
  layerMask = 268435455;
  /** Under these nothing is a receiver (the first-person view). */
  exclude = [];
  /** Splats lying now (not already going). */
  get count() {
    let n = 0;
    for (const s of this.list) if (s.outAt === null) n++;
    return n;
  }
  /** Every splat drawn now, going ones too (tests). */
  get drawn() {
    return this.list.length;
  }
  /**
   * A splat of `look` landing at `at` on a surface facing `normal`, `size` across (m). Builds its decal (and a wall's
   * drip beside it, when a splash reaches one) now, once. Returns its id (to release a pinned one), or 0 when it was
   * skipped or nothing drawn was there to lay it on.
   */
  land(look, at, normal, size, o = {}) {
    if (o.optional) {
      const eye = this.scene.activeCamera?.globalPosition;
      const dist2 = eye ? Math.hypot(eye.x - at.x, eye.y - at.y, eye.z - at.z) : 0;
      if (!this.budget.allows(dist2) || this.list.some((s) => s.look === look && s.outAt === null && Math.hypot(s.at.x - at.x, s.at.y - at.y, s.at.z - at.z) < s.size * 0.3)) {
        this.stats.skipped++;
        return 0;
      }
    }
    const t0 = performance.now();
    const nl = Math.hypot(normal.x, normal.y, normal.z) || 1;
    const n = { x: normal.x / nl, y: normal.y / nl, z: normal.z / nl };
    const main = { at, normal: n, size, form: formFor(n) };
    const physics = this.physics();
    const wall = o.wall !== false && physics ? wallSplash(main, (f, d, m) => physics.raycast(f, d, m), o.from ?? null) : null;
    const data = SPLATS.looks[look];
    const color = hexColor(o.color ?? data.color ?? "#6a0a0a").scale(data.shade ?? 1);
    const pieces = [...this.build(main, look, color, data, true), ...wall ? this.build(wall, look, color, data, false) : []];
    const ms = performance.now() - t0;
    this.budget.spent(ms, !!o.optional);
    if (!pieces.length) return 0;
    this.stats.built++;
    this.stats.ms += ms;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
    this.stats.pieces += pieces.length;
    const id = this.nextId++;
    this.list.push({ id, look, color, data, at, size, born: performance.now(), pinned: !!o.pinned, outAt: null, pieces, last: "", burn: null });
    const now2 = performance.now();
    for (const i of overCap(this.list.map((s) => ({ pinned: s.pinned, going: s.outAt !== null })), SPLATS.cap)) this.list[i].outAt = now2;
    this.refresh();
    return id;
  }
  /** A pinned splat's hazard is over: it fades out (gloss first, then colour). */
  release(id) {
    const s = this.list.find((x) => x.id === id);
    if (s && s.outAt === null) s.outAt = performance.now();
  }
  /**
   * A splat's own placement as drawn (a burning patch stands its flames in it): its shape (form and variant) and its
   * pieces' triangles (world positions, texture coordinates as built, indices). Null when it is gone.
   */
  surface(id) {
    const s = this.list.find((x) => x.id === id);
    const main = s?.pieces.filter((p) => p.main) ?? [];
    if (!s || !main.length) return null;
    return {
      shape: this.shape(main[0].form, main[0].variant),
      at: s.at,
      size: s.size,
      pieces: main.map((p) => {
        const local = p.mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
        const w = p.mesh.computeWorldMatrix(true).m;
        const positions = new Float32Array(local.length);
        for (let i = 0; i < local.length; i += 3) {
          const x = local[i];
          const y = local[i + 1];
          const z = local[i + 2];
          positions[i] = w[0] * x + w[4] * y + w[8] * z + w[12];
          positions[i + 1] = w[1] * x + w[5] * y + w[9] * z + w[13];
          positions[i + 2] = w[2] * x + w[6] * y + w[10] * z + w[14];
        }
        return { positions, uvs: p.uv, indices: Array.from(p.mesh.getIndices() ?? []) };
      })
    };
  }
  /** A splat on fire (patchFire.ts sets it every frame it changes): its ember glow and char; null puts the fire out. */
  burn(id, b) {
    const s = this.list.find((x) => x.id === id);
    if (!s) return;
    if (!b) for (const p of s.pieces) this.unglow(p);
    s.burn = b;
    s.last = "";
  }
  /**
   * A burnt patch's fire is out: it becomes a scorch of its own shape (the look content/vfx.json map.splats gives
   * scorch), no longer pinned, so it lies its life and fades like any other splat.
   */
  toScorch(id) {
    const s = this.list.find((x) => x.id === id);
    if (!s) return;
    this.burn(id, null);
    const data = SPLATS.looks.scorch;
    s.look = "scorch";
    s.data = data;
    s.color = hexColor(data.color ?? "#22140a");
    s.pinned = false;
    s.outAt = null;
    s.born = performance.now() - SPLATS.spread * 1e3;
    for (const p of s.pieces) {
      p.mat.diffuseTexture = this.textures("scorch", data, p.form, p.variant).colour;
      p.mat.diffuseTexture.hasAlpha = true;
      p.mat.alpha = data.alpha;
      p.mat.reflectionTexture = null;
      p.mat.reflectionFresnelParameters = null;
      p.kind = p.kind.replace(/^[a-z]+\|/, "scorch|");
    }
    s.last = "";
  }
  /** Spread, dry and fade them (only the ones changing write anything). Call every frame. */
  update() {
    const now2 = performance.now();
    this.budget.frame((now2 - this.lastFrame) / 1e3, governor.level);
    this.lastFrame = now2;
    this.refresh();
  }
  refresh() {
    const now2 = performance.now();
    const life = { spread: SPLATS.spread, ...SPLATS.life };
    this.list = this.list.filter((s) => {
      const age = (now2 - s.born) / 1e3;
      const out = s.outAt === null ? null : (now2 - s.outAt) / 1e3;
      if (splatGone(age, life, s.pinned, out)) {
        this.drop(s);
        return false;
      }
      const st = splatState(age, life, s.pinned, out);
      const key = s.burn ? `burn${now2}` : `${st.spread.toFixed(3)}|${st.wet.toFixed(2)}|${st.alpha.toFixed(2)}`;
      if (key === s.last) return true;
      const spreadChanged = s.burn ? st.spread < 1 || !s.last.startsWith("burn") : !s.last.startsWith(`${st.spread.toFixed(3)}|`);
      s.last = key;
      for (const p of s.pieces) {
        if (spreadChanged) this.spread(p, st.spread);
        this.paint(p, s, st.wet, st.alpha);
      }
      return true;
    });
  }
  /** Every splat gone at once (a new map). */
  clear() {
    for (const s of this.list) this.drop(s);
    this.list = [];
  }
  /**
   * While the match loads: draw every look's shapes and textures, and build the shaders (a splat's material with a sky
   * reflection and without), so the first splats of a fight cost only their decal.
   */
  warm() {
    for (const look of Object.keys(SPLATS.looks)) {
      for (const form of ["pool", "drip"]) for (let v2 = 0; v2 < SPLATS.variants; v2++) this.textures(look, SPLATS.looks[look], form, v2);
    }
    const plane = new Mesh("splatWarm", this.scene);
    for (const look of ["oil", "blood"]) {
      const mat2 = freshMaterials(() => this.material(look, hexColor(SPLATS.looks[look].color ?? "#6a0a0a"), SPLATS.looks[look], "pool", 0, BIAS));
      void mat2.forceCompilationAsync(plane).finally(() => mat2.dispose());
    }
    const glow2 = freshMaterials(() => this.glowMaterial(this.textures("oil", SPLATS.looks.oil, "pool", 0).colour, BIAS));
    glow2.emissiveTexture = this.textures("oil", SPLATS.looks.oil, "pool", 0).normal;
    void glow2.forceCompilationAsync(plane).finally(() => glow2.dispose());
    plane.dispose();
    this.prepare();
  }
  /**
   * The big meshes' triangle grids, made ahead in idle moments (one mesh a tick, a few seconds after loading, when the
   * map's models are in), so a fight's first splat on the terrain or a merged level doesn't pay for its grid.
   */
  prepare() {
    let queue = null;
    const step = () => {
      if (this.scene.isDisposed) return;
      queue ??= this.scene.meshes.filter((m2) => m2.getTotalIndices() / 3 > GRID_FROM && receives(this.info(m2)));
      const m = queue.pop();
      if (!m) return;
      const src = m.sourceMesh ?? m;
      const g = src.geometry;
      const positions = g ? this.floatData(g, VertexBuffer.PositionKind) : null;
      const indices = g?.getIndices();
      if (g && positions && indices && !m.isDisposed()) this.gridOf(positions, indices);
      setTimeout(step, 30);
    };
    setTimeout(step, 4e3);
  }
  dispose() {
    this.clear();
    for (const list of this.spare.values()) for (const m of list) m.dispose();
    this.spare.clear();
    for (const t of [...this.colourTex.values(), ...this.normalTex.values()]) t.dispose();
    this.colourTex.clear();
    this.normalTex.clear();
  }
  drop(s) {
    for (const p of s.pieces) {
      this.unglow(p);
      p.mesh.dispose();
      let list = this.spare.get(p.kind);
      if (!list) this.spare.set(p.kind, list = []);
      if (list.length < 8) list.push(p.mat);
      else p.mat.dispose();
    }
    s.pieces = [];
  }
  /** The decal pieces of one placement: one per depth offset among what it lies on (usually one; a road and the ground under it two). */
  build(pl, look, color, data, main) {
    const depth = splatDepth(pl.size);
    let t = performance.now();
    const groups2 = this.gather(pl, depth);
    this.stats.gatherMs += performance.now() - t;
    const variant = Math.floor(Math.random() * SPLATS.variants);
    const angle = pl.form === "drip" ? 0 : Math.random() * Math.PI * 2;
    const size = pl.size * (pl.form === "drip" ? 1 : 0.85 + Math.random() * 0.3);
    const out = [];
    for (const [bias, g] of groups2) {
      if (!g.indices.length) continue;
      const tris = g.indices.length / 3;
      this.stats.triangles += tris;
      this.stats.maxTriangles = Math.max(this.stats.maxTriangles, tris);
      const source = {
        skeleton: null,
        morphTargetManager: null,
        getIndices: () => g.indices,
        getVerticesData: (kind2) => kind2 === VertexBuffer.PositionKind ? g.positions : kind2 === VertexBuffer.NormalKind ? g.normals : null,
        getWorldMatrix: () => Matrix.IdentityReadOnly,
        getScene: () => this.scene
      };
      t = performance.now();
      const mesh = CreateDecal(`splat_${look}`, source, {
        position: new Vector3(pl.at.x, pl.at.y, pl.at.z),
        normal: new Vector3(pl.normal.x, pl.normal.y, pl.normal.z),
        size: new Vector3(size, pl.form === "drip" ? size * 1.25 : size, depth),
        angle,
        cullBackFaces: true
      });
      if (!mesh.getTotalIndices()) {
        mesh.dispose();
        continue;
      }
      const uv = Float32Array.from(mesh.getVerticesData(VertexBuffer.UVKind) ?? []);
      mesh.setVerticesData(VertexBuffer.UVKind, uv.slice(), true);
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      mesh.metadata = { splat: true, castsNoShadow: true };
      mesh.alphaIndex = 0;
      mesh.freezeWorldMatrix();
      this.stats.decalMs += performance.now() - t;
      t = performance.now();
      const kind = `${look}|${pl.form}${variant}|${bias.factor}|${bias.units}`;
      const mat2 = this.spare.get(kind)?.pop() ?? freshMaterials(() => this.material(look, color, data, pl.form, variant, bias));
      mesh.material = mat2;
      this.stats.materialMs += performance.now() - t;
      out.push({ mesh, mat: mat2, kind, uv, scratch: null, form: pl.form, variant, main });
    }
    return out;
  }
  /** The drawn triangles near a placement, by their mesh's depth offset. */
  gather(pl, depth) {
    const box = splatBox(pl.at, pl.size * 1.3, depth);
    const byBias = /* @__PURE__ */ new Map();
    const facing = { n: [pl.normal.x, pl.normal.y, pl.normal.z], min: FACING };
    let total = 0;
    for (const m of this.receivers(box)) {
      if (total >= 4e3) break;
      this.stats.looked++;
      if (!this.meets(m, box) || !receives(this.info(m))) continue;
      this.stats.meshes++;
      const src = m.sourceMesh ?? m;
      const geometry = src.geometry;
      if (!geometry) continue;
      const positions = this.floatData(geometry, VertexBuffer.PositionKind);
      const indices = geometry.getIndices();
      if (!positions || !indices || !indices.length) continue;
      const normals = this.floatData(geometry, VertexBuffer.NormalKind);
      const mat2 = m.material;
      const bias = { factor: (mat2?.zOffset ?? 0) + BIAS.factor, units: (mat2?.zOffsetUnits ?? 0) + BIAS.units };
      const key = `${bias.factor}|${bias.units}`;
      let group = byBias.get(key);
      if (!group) byBias.set(key, group = { bias, g: { positions: [], normals: [], indices: [] } });
      const grid = this.gridOf(positions, indices);
      const meshWorld = m.getWorldMatrix();
      const thin = m.thinInstanceCount > 0 && !m.sourceMesh ? m._thinInstanceDataStorage.matrixData : null;
      if (thin) {
        const b = this.localBounds(geometry, positions);
        const inst = Matrix.Identity();
        const count = m.thinInstanceCount;
        for (let i = 0; i < count && total < 4e3; i++) {
          Matrix.FromArrayToRef(thin, i * 16, inst);
          const world = inst.multiply(meshWorld);
          const c = Vector3.TransformCoordinates(new Vector3(b.c[0], b.c[1], b.c[2]), world);
          const sc = Math.max(Math.hypot(world.m[0], world.m[1], world.m[2]), Math.hypot(world.m[4], world.m[5], world.m[6]), Math.hypot(world.m[8], world.m[9], world.m[10]));
          const r = b.r * sc;
          if (c.x + r < box.min[0] || c.x - r > box.max[0] || c.y + r < box.min[1] || c.y - r > box.max[1] || c.z + r < box.min[2] || c.z - r > box.max[2]) continue;
          total += gatherTriangles(group.g, { positions, normals, indices, world: world.m, grid }, boxInto(box, Matrix.Invert(world).m), 4e3 - total, facing);
        }
      } else {
        total += gatherTriangles(group.g, { positions, normals, indices, world: meshWorld.m, grid }, boxInto(box, Matrix.Invert(meshWorld).m), 4e3 - total, facing);
      }
    }
    return new Map([...byBias.values()].map((x) => [x.bias, x.g]));
  }
  /**
   * The meshes a splat could lie on (splatSurfaces.ts ReceiverIndex): the scene's, less those that never take one
   * whatever happens (characters, effects, splats, shadow stand-ins, the backdrop and the sky, foliage), kept between
   * splats: a mesh added since is looked at the next time (its metadata is set by then), one removed is passed over
   * (`meets`) until the index is made again from the scene, every RECEIVERS_MS. A map of thousands of meshes was walked
   * whole for every splat. What can change (enabled, visible, its material, breakable, fading) is still checked for
   * each splat (`meets`, `receives`).
   */
  receiverIndex = null;
  /** Each receiver's world box when the index was last made (a mesh with the same box now counts as still). */
  lastBoxes = /* @__PURE__ */ new WeakMap();
  receiversAt = 0;
  added = [];
  watching = false;
  /**
   * The receivers that may meet `box`. Still ones (a frozen world matrix, or the same world box as RECEIVERS_MS before:
   * the level, props, furniture) are found by their cells; the others (moving ones, and any mesh added since) are all
   * looked at. Cells only give candidates (every box is checked as it is now), so a still mesh that starts to move is
   * missed only if it leaves its cells before the index is made again.
   */
  receivers(box) {
    if (!this.watching) {
      this.watching = true;
      this.scene.onNewMeshAddedObservable.add((m) => {
        if (this.receiverIndex) this.added.push(m);
      });
    }
    const now2 = performance.now();
    if (!this.receiverIndex || now2 - this.receiversAt >= RECEIVERS_MS) {
      this.receiversAt = now2;
      this.added.length = 0;
      const items = [];
      for (const m of this.scene.meshes) {
        if (!mayReceive(m)) continue;
        const bb = m.getBoundingInfo().boundingBox;
        const now3 = { min: [bb.minimumWorld.x, bb.minimumWorld.y, bb.minimumWorld.z], max: [bb.maximumWorld.x, bb.maximumWorld.y, bb.maximumWorld.z] };
        const was = this.lastBoxes.get(m);
        this.lastBoxes.set(m, now3);
        const still = m.isWorldMatrixFrozen || was !== void 0 && sameBox(was, now3);
        items.push({ item: m, still: still ? now3 : null });
      }
      this.receiverIndex = new ReceiverIndex(items);
    }
    for (const m of this.added) if (!m.isDisposed() && mayReceive(m)) this.receiverIndex.add(m);
    this.added.length = 0;
    return this.receiverIndex.near(box);
  }
  /**
   * Does a mesh's drawn box meet the splat's? The box first (it rules out nearly every receiver), then whether it is
   * on (`isEnabled` walks the mesh's parents).
   */
  meets(m, box) {
    if (m.isDisposed() || !m.isVisible) return false;
    const bb = m.getBoundingInfo().boundingBox;
    const lo = bb.minimumWorld;
    const hi = bb.maximumWorld;
    if (!(lo.x <= box.max[0] && hi.x >= box.min[0] && lo.y <= box.max[1] && hi.y >= box.min[1] && lo.z <= box.max[2] && hi.z >= box.min[2])) return false;
    return m.isEnabled();
  }
  /** Floats made from a vertex buffer, kept while its data is the same (a quantized or interleaved buffer is otherwise
   * turned into floats again, vertex by vertex, for every splat that lands on it). */
  floats = /* @__PURE__ */ new WeakMap();
  floatData(geometry, kind) {
    const vb = geometry.getVertexBuffer(kind);
    if (!vb) return null;
    const data = vb.getData();
    const kept2 = this.floats.get(vb);
    if (kept2 && kept2.data === data) return kept2.floats;
    const floats = geometry.getVerticesData(kind);
    if (floats) this.floats.set(vb, { data, floats });
    return floats;
  }
  info(m) {
    const mat2 = m.material;
    let outside = false;
    for (let p = m; p; p = p.parent) if (p.name.startsWith("backdrop_")) outside = true;
    for (const e of this.exclude) if (m.isDescendantOf(e)) outside = true;
    return {
      name: m.name,
      enabled: true,
      visible: m.visibility > 0,
      drawn: (m.layerMask & this.layerMask) !== 0,
      skinned: !!m.skeleton,
      alpha: mat2?.disableLighting ? 0 : mat2?.alpha ?? 1,
      renderingGroupId: m.renderingGroupId,
      outside: outside || m.infiniteDistance,
      metadata: m.metadata ?? null
    };
  }
  /**
   * A big mesh's triangle grid (built the first time a splat lands near it; the world doesn't move), null for a small
   * one; kept by the mesh's positions as floatData keeps them (new positions, a new grid).
   */
  gridOf(positions, indices) {
    let grid = this.grids.get(positions);
    if (grid === void 0) this.grids.set(positions, grid = indices.length / 3 > GRID_FROM ? triangleGrid(positions, indices) : null);
    return grid;
  }
  /** A geometry's own middle and radius (its thin instances are culled by them). */
  localBounds(key, positions) {
    let b = this.bounds.get(key);
    if (!b) {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < positions.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], positions[i + k]);
          hi[k] = Math.max(hi[k], positions[i + k]);
        }
      }
      const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
      b = { c, r: Math.hypot(hi[0] - c[0], hi[1] - c[1], hi[2] - c[2]) };
      this.bounds.set(key, b);
    }
    return b;
  }
  /** A splat's shape, by form and variant (drawn once). */
  shape(form, variant) {
    const key = `${form}${variant}`;
    let s = this.shapes.get(key);
    if (!s) this.shapes.set(key, s = splatShape(form, variant));
    return s;
  }
  texture(bytes, size, name) {
    const t = new RawTexture(bytes, size, size, Constants.TEXTUREFORMAT_RGBA, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    t.name = name;
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    return t;
  }
  /** A look's colour texture and a shape's normal map (drawn once). */
  textures(look, data, form, variant) {
    const shape = this.shape(form, variant);
    const ck = `${look}|${form}${variant}`;
    let colour = this.colourTex.get(ck);
    if (!colour) {
      const base = data.color ? hexColor(data.color) : Color3.White();
      colour = this.texture(shapeColours(shape, { color: [base.r, base.g, base.b], rim: data.rim, sheen: data.sheen }), shape.size, `splatColour_${ck}`);
      this.colourTex.set(ck, colour);
    }
    const nk = `${form}${variant}`;
    let normal = this.normalTex.get(nk);
    if (!normal) this.normalTex.set(nk, normal = this.texture(shapeNormals(shape), shape.size, `splatNormal_${nk}`));
    return { colour, normal };
  }
  material(look, color, data, form, variant, bias) {
    const { colour, normal } = this.textures(look, data, form, variant);
    const mat2 = new StandardMaterial(`splat_${look}`, this.scene);
    mat2.diffuseTexture = colour;
    mat2.diffuseTexture.hasAlpha = true;
    mat2.useAlphaFromDiffuseTexture = true;
    mat2.bumpTexture = normal;
    mat2.transparencyMode = 2;
    mat2.alpha = data.alpha;
    mat2.zOffset = bias.factor;
    mat2.zOffsetUnits = bias.units;
    mat2.backFaceCulling = true;
    mat2.diffuseColor = data.color ? Color3.White() : color.clone();
    mat2.emissiveColor = color.scale(data.glow);
    mat2.specularPower = 96;
    if (data.reflect > 0) {
      const sky = skyReflection(this.scene);
      if (sky) {
        mat2.reflectionTexture = sky;
        mat2.reflectionFresnelParameters = new FresnelParameters({ bias: 0.05, power: 4, leftColor: Color3.White(), rightColor: Color3.Black() });
      }
    }
    return mat2;
  }
  /** A piece's look now: `wet` 1 glossy .. 0 dry (gloss goes first), `alpha` its colour's share. */
  paint(p, s, wet, alpha) {
    const mat2 = p.mat;
    const d = s.data;
    const gloss = d.gloss * wet * (1 - (s.burn?.char ?? 0));
    mat2.specularColor.set(gloss * 0.3, gloss * 0.3, gloss * 0.3);
    mat2.specularPower = 32 + 224 * wet;
    const char = s.burn?.char ?? 0;
    const dark = (1 - d.darken * (1 - wet)) * (1 - 0.55 * char);
    const base = d.color ? Color3.White() : s.color;
    mat2.diffuseColor.set(base.r * dark, base.g * dark, base.b * dark);
    mat2.emissiveColor.set(s.color.r * d.glow * dark, s.color.g * d.glow * dark, s.color.b * d.glow * dark);
    if (s.burn) this.glowOver(p, s.burn, alpha);
    const f = mat2.reflectionFresnelParameters;
    if (f) {
      const r = d.reflect * wet * (1 - (s.burn?.char ?? 0));
      f.leftColor.set(r, r, r);
      f.rightColor.set(r * 0.25, r * 0.25, r * 0.25);
    }
    p.mesh.visibility = alpha;
  }
  /** A glow's material: unlit, added over what is under it, in the shape's own alpha (its colour texture's). */
  glowMaterial(shapeTex, bias) {
    const m = new StandardMaterial("splatGlow", this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.Black();
    m.ambientColor = Color3.Black();
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.opacityTexture = shapeTex;
    m.alphaMode = Constants.ALPHA_ADD;
    m.transparencyMode = 2;
    m.backFaceCulling = true;
    m.disableDepthWrite = true;
    m.zOffset = bias.factor - 1;
    m.zOffsetUnits = bias.units - 2;
    m.fogEnabled = false;
    return m;
  }
  /** A burning piece's glow over it: an additive copy (its triangles shared), the glow's mask and colour. */
  glowOver(p, b, alpha) {
    if (!b.mask) return;
    let g = p.glow;
    if (!g) {
      g = p.mesh.clone(`${p.mesh.name}_glow`, null, true, false);
      g.isPickable = false;
      g.receiveShadows = false;
      g.metadata = { splat: true, castsNoShadow: true, effect: true };
      g.alphaIndex = 1;
      const m2 = freshMaterials(() => this.glowMaterial(p.mat.diffuseTexture, { factor: p.mat.zOffset, units: p.mat.zOffsetUnits }));
      g.material = m2;
      g.freezeWorldMatrix();
      p.glow = g;
    }
    const m = g.material;
    if (m.emissiveTexture !== b.mask) m.emissiveTexture = b.mask;
    b.mask.level = b.glow;
    g.visibility = alpha;
  }
  unglow(p) {
    if (!p.glow) return;
    p.glow.material?.dispose();
    p.glow.dispose();
    p.glow = null;
  }
  /** A piece spread to `k` of its size (its texture coordinates scaled about its middle; at 1, as built). */
  spread(p, k) {
    const s = 0.3 + 0.7 * k;
    if (s >= 0.999) {
      p.mesh.updateVerticesData(VertexBuffer.UVKind, p.uv);
      p.scratch = null;
      return;
    }
    const out = p.scratch ??= new Float32Array(p.uv.length);
    for (let i = 0; i < p.uv.length; i++) out[i] = 0.5 + (p.uv[i] - 0.5) / s;
    p.mesh.updateVerticesData(VertexBuffer.UVKind, out);
  }
}
const FLASH_LIGHT = {
  /** Lamps at once, by graphics tier (Low on a phone draws no lamp light at all: clusteredLights.ts dropLamps). */
  pool: { low: 2, medium: 4, high: 8 },
  /** No lamp for a source further than this from the camera (m). */
  range: 45,
  /** A shot: warm, small, gone in a few hundredths of a second. */
  muzzle: { color: "#ffb36b", intensity: 2.4, reach: 6, decay: 0.045 },
  /** A blast: brighter and further, its reach grown with the blast's radius, dying over half a second or so. */
  blast: { color: "#ff9442", intensity: 7, reach: 5, perRadius: 1.6, rise: 0.03, life: 0.42, perRadiusLife: 0.03 },
  /** Reduce flashing: how much of the brightness, and the eased level (per second up and down; held up `hold` s). */
  calm: { muzzle: 0.4, blast: 0.45, rise: 4, fall: 2, hold: { muzzle: 0.12, blast: 0.3 }, lampRise: 4, lampFall: 2.5 }
};
function sharpLevel(kind, t, life) {
  if (t < 0) return 0;
  if (kind === "muzzle") return Math.exp(-t / FLASH_LIGHT.muzzle.decay);
  const rise = FLASH_LIGHT.blast.rise;
  if (t < rise) return t / rise;
  const f = (t - rise) / Math.max(0.05, life - rise);
  return f >= 1 ? 0 : (1 - f) * (1 - f);
}
function lampsWanted(quality, room) {
  return Math.max(0, Math.min(FLASH_LIGHT.pool[quality], Math.floor(room)));
}
function maskRoom(mask, reserve) {
  if (!mask || mask.perLayer <= 0 || mask.verticalTiles <= 0) return 0;
  const layers = Math.floor(mask.maxTexture / mask.verticalTiles);
  return Math.max(0, layers * mask.perLayer - mask.lamps - reserve);
}
class FlashLightPlan {
  sources = /* @__PURE__ */ new Map();
  lamps = [];
  blasts = 0;
  /** A shot from `key` (a player's gun) at a point, `gain` 0..1. */
  muzzle(key, x, y, z, now2, gain = 1) {
    if (gain <= 0) return;
    const s = this.sources.get(key);
    if (s) {
      s.x = x;
      s.y = y;
      s.z = z;
      s.at = now2;
      s.gain = gain;
      return;
    }
    this.sources.set(key, { key, kind: "muzzle", x, y, z, gain, reach: FLASH_LIGHT.muzzle.reach, at: now2, life: 0, level: 0 });
  }
  /** A blast of `radius` m at a point, `gain` 0..1. */
  blast(x, y, z, radius, now2, gain = 1) {
    if (gain <= 0) return;
    const b = FLASH_LIGHT.blast;
    const key = `blast${this.blasts++}`;
    this.sources.set(key, { key, kind: "blast", x, y, z, gain, reach: b.reach + b.perRadius * radius, at: now2, life: b.life + b.perRadiusLife * radius, level: 0 });
  }
  /** Forget everything (a new match). */
  clear() {
    this.sources.clear();
    for (const l of this.lamps) {
      l.source = null;
      l.out = 0;
      l.intensity = 0;
    }
  }
  /**
   * One frame: levels moved on, the nearest sources to the camera given lamps (`cap` of them at most, the pool kept at
   * `cap` lamps at least), each lamp's brightness. Returns how many lamps light something.
   */
  update(cam, now2, dt, cap, calm) {
    const c = FLASH_LIGHT.calm;
    for (const s of this.sources.values()) {
      const t = now2 - s.at;
      if (calm) {
        const hold = s.kind === "muzzle" ? c.hold.muzzle : Math.max(c.hold.blast, s.life * 0.5);
        s.level = ease(s.level, t < hold ? 1 : 0, dt, c.rise, c.fall);
      } else s.level = sharpLevel(s.kind, t, s.life);
      const over = s.kind === "muzzle" ? t > 0.1 : t > s.life;
      if (over && s.level < 2e-3) this.sources.delete(s.key);
    }
    while (this.lamps.length < cap) this.lamps.push({ source: null, out: 0, intensity: 0, x: 0, y: -1e3, z: 0, reach: 1, kind: "muzzle" });
    const range2 = FLASH_LIGHT.range * FLASH_LIGHT.range;
    const near = [];
    for (const s of this.sources.values()) {
      if (s.level <= 2e-3) continue;
      const d = (s.x - cam.x) ** 2 + (s.y - cam.y) ** 2 + (s.z - cam.z) ** 2;
      if (d <= range2) near.push({ s, d });
    }
    near.sort((a, b) => a.d - b.d);
    const chosen = new Set(near.slice(0, cap).map((n) => n.s.key));
    for (const l of this.lamps) if (l.source && !chosen.has(l.source)) l.source = null;
    for (const key of chosen) {
      if (this.lamps.some((l) => l.source === key)) continue;
      let best = null;
      for (let i = 0; i < Math.min(cap, this.lamps.length); i++) {
        const l = this.lamps[i];
        if (l.source || calm && l.out > 0.05) continue;
        if (!best || l.out < best.out) best = l;
      }
      if (!best) continue;
      best.source = key;
      if (calm) best.out = Math.min(best.out, 0.05);
    }
    let lit = 0;
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i];
      const s = l.source ? this.sources.get(l.source) : void 0;
      if (s) {
        l.x = s.x;
        l.y = s.y;
        l.z = s.z;
        l.reach = s.reach;
        l.kind = s.kind;
      }
      const want = s && i < cap ? s.level : 0;
      l.out = calm ? ease(l.out, want, dt, c.lampRise, c.lampFall) : want;
      const peak = s ? s.gain : 1;
      const k = l.kind === "muzzle" ? FLASH_LIGHT.muzzle.intensity * (calm ? c.muzzle : 1) : FLASH_LIGHT.blast.intensity * (calm ? c.blast : 1);
      if (s) l.intensity = k * peak * l.out;
      else l.intensity = calm ? Math.min(l.intensity, k * l.out) : 0;
      if (l.intensity < 1e-3) {
        l.intensity = 0;
        if (!s) l.out = 0;
      } else lit++;
    }
    return lit;
  }
}
class FlashLights {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  plan = new FlashLightPlan();
  /** The map's clustered light container (scenarioVisuals.ts), or null. */
  host = null;
  /** Lamps the container's mask has room for (flashLightPlan.ts maskRoom). */
  room = () => 0;
  /** Lamps lighting something this frame, and the most at once (tests, the flicker check). */
  stats = { lit: 0, peak: 0, made: 0, shots: 0, blasts: 0 };
  lights = [];
  hostUsed = null;
  last = -1;
  muzzleColor = Color3.FromHexString(FLASH_LIGHT.muzzle.color);
  blastColor = Color3.FromHexString(FLASH_LIGHT.blast.color);
  get on() {
    return perfOn("flashlights");
  }
  /** A shot from `key` (a player's gun) at `at`, `gain` 0..1 (a suppressor's flash, a flash hider's none). */
  muzzle(key, at, gain = 1) {
    if (!this.on || !this.hostUsed) return;
    this.stats.shots++;
    this.plan.muzzle(key, at.x, at.y, at.z, performance.now() / 1e3, gain);
  }
  /** A blast of `radius` m at `at`, `gain` 0..1. */
  blast(at, radius, gain = 1) {
    if (!this.on || !this.hostUsed) return;
    this.stats.blasts++;
    this.plan.blast(at.x, at.y + 0.6, at.z, radius, performance.now() / 1e3, gain);
  }
  /** A new match: everything dark. */
  clear() {
    this.plan.clear();
    for (const l of this.lights) this.park(l);
    this.stats.peak = 0;
  }
  park(l) {
    l.intensity = 0;
    l.position.set(0, -1e3, 0);
  }
  /** Each frame, beside the fires' update. */
  update(cam) {
    const now2 = performance.now() / 1e3;
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, now2 - this.last));
    this.last = now2;
    const host = this.on ? this.host?.() ?? null : null;
    if (host !== this.hostUsed) {
      const old = this.hostUsed;
      for (const l of this.lights) {
        if (old && !old.isDisposed()) old.removeLight(l);
        l.dispose();
      }
      this.lights.length = 0;
      this.plan.clear();
      this.plan.lamps.length = 0;
      this.hostUsed = host && !host.isDisposed() ? host : null;
    }
    if (!this.hostUsed) return;
    const cap = lampsWanted(loadGraphicsQuality(), this.room());
    while (this.lights.length < cap) {
      const l = new PointLight(`flashLight${this.lights.length}`, new Vector3(0, -1e3, 0), this.scene, true);
      l.intensity = 0;
      l.range = FLASH_LIGHT.muzzle.reach;
      if (!ClusteredLightContainer.IsLightSupported(l)) {
        l.dispose();
        break;
      }
      this.hostUsed.addLight(l);
      this.lights.push(l);
      this.stats.made++;
    }
    if (!this.plan.sources.size && !this.stats.lit) return;
    const lit = this.plan.update(cam, now2, dt, Math.min(cap, this.lights.length), reduceFlashing());
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      const p = this.plan.lamps[i];
      if (!p || p.intensity <= 0) {
        if (l.intensity !== 0) this.park(l);
        continue;
      }
      l.position.set(p.x, p.y, p.z);
      l.range = p.reach;
      const color = p.kind === "muzzle" ? this.muzzleColor : this.blastColor;
      l.diffuse.copyFrom(color);
      l.specular.copyFrom(color).scaleInPlace(0.25);
      l.intensity = p.intensity;
    }
    this.stats.lit = lit;
    this.stats.peak = Math.max(this.stats.peak, lit);
  }
  dispose() {
    const host = this.hostUsed;
    for (const l of this.lights) {
      if (host && !host.isDisposed()) host.removeLight(l);
      l.dispose();
    }
    this.lights.length = 0;
    this.hostUsed = null;
  }
}
class GlowLights {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  plan = new GlowLightPlan();
  /** The map's clustered light container (scenarioVisuals.ts), or null. */
  host = null;
  /** Lamps the container's mask has room for (flashLightPlan.ts maskRoom). */
  room = () => 0;
  /** Lamps lighting something this frame, the most at once, and the map's pieces (tests, the perf note). */
  stats = { lit: 0, peak: 0, made: 0, pieces: 0 };
  lights = [];
  hostUsed = null;
  last = -1;
  get on() {
    return perfOn("glowlights");
  }
  /** A new map's glowing pieces (glowLightPlan.ts glowPieces). */
  setPieces(pieces) {
    this.plan.setPieces(pieces);
    this.stats.pieces = pieces.length;
    this.stats.peak = 0;
    for (const l of this.lights) this.park(l);
  }
  /** Day cycle: 0 by day, 1 at night (outdoor pieces dim by day). */
  setNight(k) {
    this.plan.night = k;
  }
  park(l) {
    l.intensity = 0;
    l.position.set(0, -1e3, 0);
  }
  /** Each frame, beside the fires' update. */
  update(cam) {
    const now2 = performance.now() / 1e3;
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, now2 - this.last));
    this.last = now2;
    const host = this.on && this.plan.pieces.length ? this.host?.() ?? null : null;
    if (host !== this.hostUsed) {
      const old = this.hostUsed;
      for (const l of this.lights) {
        if (old && !old.isDisposed()) old.removeLight(l);
        l.dispose();
      }
      this.lights.length = 0;
      this.plan.setPieces(this.plan.pieces);
      this.hostUsed = host && !host.isDisposed() ? host : null;
    }
    if (!this.hostUsed) {
      this.stats.lit = 0;
      return;
    }
    const cap = glowLampsWanted(loadGraphicsQuality(), this.room());
    while (this.lights.length < cap) {
      const l = new PointLight(`glowLight${this.lights.length}`, new Vector3(0, -1e3, 0), this.scene, true);
      l.intensity = 0;
      l.range = GLOW_LIGHT.reach.min;
      if (!ClusteredLightContainer.IsLightSupported(l)) {
        l.dispose();
        break;
      }
      this.hostUsed.addLight(l);
      this.lights.push(l);
      this.stats.made++;
    }
    const lit = this.plan.update(cam, now2, dt, Math.min(cap, this.lights.length), reduceFlashing());
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      const p = this.plan.lamps[i];
      if (!p || p.intensity <= 0) {
        if (l.intensity !== 0) this.park(l);
        continue;
      }
      l.position.set(p.x, p.y, p.z);
      l.range = p.reach;
      l.diffuse.set(p.r, p.g, p.b);
      l.specular.set(p.r * 0.2, p.g * 0.2, p.b * 0.2);
      l.intensity = p.intensity;
    }
    this.stats.lit = lit;
    this.stats.peak = Math.max(this.stats.peak, lit);
  }
  dispose() {
    const host = this.hostUsed;
    for (const l of this.lights) {
      if (host && !host.isDisposed()) host.removeLight(l);
      l.dispose();
    }
    this.lights.length = 0;
    this.hostUsed = null;
  }
}
const BLAST = FX_MAP.blast;
function scorchSize(radius, d = BLAST.scorch) {
  return Math.max(d.min, Math.min(d.max, radius * 2 * d.perRadius));
}
function wallProbes(n, seed) {
  const turn = seeded(seed)() * Math.PI * 2;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * Math.PI * 2;
    out.push({ x: Math.sin(a), y: 0, z: Math.cos(a) });
  }
  return out;
}
function patchSpots(at, radius, n, seed, d = BLAST.patches) {
  const rnd = seeded(seed);
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 8; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = radius * d.spread * (0.25 + 0.75 * Math.sqrt(rnd()));
    const pr = d.radius[0] + rnd() * (d.radius[1] - d.radius[0]);
    const p = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r, radius: pr, seconds: d.seconds[0] + rnd() * (d.seconds[1] - d.seconds[0]) };
    if (out.some((q2) => Math.hypot(q2.x - p.x, q2.z - p.z) < q2.radius + p.radius)) continue;
    out.push(p);
  }
  return out;
}
function patchCount(incendiary, byOil, d = BLAST.patches) {
  return incendiary ? d.incendiary : byOil ? d.nearOil : 0;
}
class BlastMarks {
  constructor(host) {
    this.host = host;
  }
  host;
  n = 0;
  /** What the last blast left (tests and pictures). */
  last = null;
  /** What blasts cost here (JS ms laying their marks; the perf note). */
  stats = { blasts: 0, ms: 0, maxMs: 0 };
  blast(at, radius, o) {
    const t0 = performance.now();
    this.lay(at, radius, o);
    const ms = performance.now() - t0;
    this.stats.blasts++;
    this.stats.ms += ms;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
  }
  lay(at, radius, o) {
    const h = this.host;
    const key = `blast${++this.n}`;
    const seed = Math.floor(Math.abs(at.x * 91.3 + at.z * 37.9 + at.y * 5.1) * 100) % 1e5;
    const down = h.raycast({ x: at.x, y: at.y + 0.3, z: at.z }, { x: 0, y: -1, z: 0 }, 2.5);
    const ground = down ? { x: at.x, y: at.y + 0.3 - down.dist, z: at.z } : null;
    let scorch = 0;
    let walls = 0;
    if (ground && !o.airborne) scorch = h.scorch(ground, down.normal, scorchSize(radius), at);
    const reach = radius * BLAST.scorch.wallReach;
    const mid = { x: at.x, y: (ground?.y ?? at.y) + 0.6, z: at.z };
    for (const d of wallProbes(BLAST.scorch.walls, seed)) {
      const hit = h.raycast(mid, d, reach);
      if (!hit || Math.abs(hit.normal.y) > 0.6) continue;
      const p = { x: mid.x + d.x * hit.dist, y: mid.y, z: mid.z + d.z * hit.dist };
      const near = 1 - hit.dist / Math.max(0.1, reach);
      if (h.scorch(p, hit.normal, scorchSize(radius) * BLAST.scorch.wallSize * (0.5 + 0.5 * near), at, true)) walls++;
    }
    const n = ground ? patchCount(o.incendiary, h.oilNear(at, radius + 1.5)) : 0;
    const spots = n ? patchSpots(at, radius, n, seed) : [];
    for (const [i, s] of spots.entries()) {
      const r = h.raycast({ x: s.x, y: at.y + 1.2, z: s.z }, { x: 0, y: -1, z: 0 }, 3.5);
      if (!r) continue;
      const p = { x: s.x, y: at.y + 1.2 - r.dist, z: s.z };
      const splat = h.scorch(p, r.normal, s.radius * 3.4, at);
      h.burn(`${key}p${i}`, splat, p, s.radius, { x: at.x, z: at.z }, s.seconds);
    }
    const base = ground ?? at;
    const sm = BLAST.smoke;
    const up = h.raycast({ x: at.x, y: at.y + 0.3, z: at.z }, { x: 0, y: 1, z: 0 }, 8);
    const ceiling = up ? at.y + 0.3 + up.dist : null;
    h.drift(`${key}s`, { kind: "plume", at: base, radius: Math.max(1, radius * 0.8), seconds: sm.seconds, heat: sm.heat, count: sm.puffs, size: [sm.size[0] * Math.max(0.7, radius / 3), sm.size[1] * Math.max(0.7, radius / 3)], life: sm.life, alpha: sm.alpha, color: sm.color, ceiling });
    const surf = ground ? h.surface(ground) : null;
    const dust = surf?.dust ?? null;
    if (ground && !o.airborne) {
      const rg = BLAST.ring;
      h.drift(`${key}r`, { kind: "ring", at: ground, radius: Math.max(0.8, radius * 0.6), seconds: rg.life, count: rg.puffs, size: rg.size, life: [rg.life, rg.life], alpha: rg.alpha, color: dust ?? "#8a7f70", speed: rg.speed * Math.min(1.5, Math.max(0.6, radius / 3)) });
      h.grass(at.x, at.z, radius * BLAST.grass.reach, BLAST.grass.strength);
    }
    let debris = 0;
    if (ground && surf) {
      const db = BLAST.debris;
      debris = Math.round(db.count * Math.min(1.6, Math.max(0.6, radius / 3)));
      h.debris({ x: ground.x, y: ground.y + 0.15, z: ground.z }, surf.chip, db.size * Math.min(1.4, Math.max(0.6, radius / 3)), debris, db.speed);
      if (dust) {
        const rnd = seeded(seed + 3);
        for (let i = 0; i < db.dust; i++) {
          const a = rnd() * Math.PI * 2;
          const r = radius * 0.4 * rnd();
          h.puff({ x: ground.x + Math.sin(a) * r, y: ground.y + 0.3, z: ground.z + Math.cos(a) * r }, dust, 0.8 + rnd() * radius * 0.3);
        }
      }
    }
    this.last = { scorch, walls, patches: spots.length, debris };
  }
}
const TIER_BODIES = { full: 10, cheap: 3, posed: 0 };
const RAGDOLL_BUDGET = {
  /** Awake ragdoll bodies at once. */
  awakeBodies: 300,
  /** Always a full ragdoll this close (m), in view or not (you might turn round). */
  near: 10,
  /** In view: full up to here (m), cheap beyond (when the body's size on screen isn't known). */
  fullInView: 35,
  /** In view: full while the body stands at least this share of the view's height (a 1.8 m body), cheap below. */
  fullScreen: 0.033,
  /**
   * A ragdoll stops simulating (frozen into a static pose) as soon as it comes to rest, or once it has had this long
   * (s) and is moving slower than `stillSpeed` (m/s, its torso): a body still rolling down a long hill carries on
   * (owner, 3 Nov: one stopped halfway down), up to `maxSeconds` at most.
   */
  fullSeconds: 3,
  cheapSeconds: 2,
  stillSpeed: 0.6,
  maxSeconds: 15,
  /**
   * Landed and lying still (torso slower than `restSpeed`, on the ground) for this long (s): frozen at once, whatever
   * its time (a body that has landed doesn't wait out the clock; round 3 of docs/PERF_96.md).
   */
  restSeconds: 0.35,
  restSpeed: 0.3,
  /** Fresh deaths whose bodies start in one frame at most (nearest and biggest on screen first; the rest wait a frame). */
  startsPerFrame: 6
};
function tierFor(dist2, inView2, screen) {
  if (dist2 <= RAGDOLL_BUDGET.near) return "full";
  if (!inView2) return "posed";
  if (screen !== void 0) return screen >= RAGDOLL_BUDGET.fullScreen ? "full" : "cheap";
  return dist2 <= RAGDOLL_BUDGET.fullInView ? "full" : "cheap";
}
function screenShare(dist2, fov) {
  return 1.8 / (2 * Math.max(0.1, dist2) * Math.tan(fov / 2));
}
const lower = (t) => t === "full" ? "cheap" : "posed";
function fitBudget(want, dist2, moving, budget = RAGDOLL_BUDGET.awakeBodies) {
  let awake = moving.reduce((n, r) => n + TIER_BODIES[r.tier], 0);
  const tiers = moving.map((r) => r.tier);
  const drop = [];
  let tier = want;
  const order = moving.map((r, i) => ({ i, dist: r.dist })).sort((a, b) => b.dist - a.dist);
  while (awake + TIER_BODIES[tier] > budget && tier !== "posed") {
    const far = order.find((o) => tiers[o.i] !== "posed" && o.dist > dist2);
    if (far) {
      const from = tiers[far.i];
      tiers[far.i] = lower(from);
      awake -= TIER_BODIES[from] - TIER_BODIES[tiers[far.i]];
      drop.push(far.i);
    } else tier = lower(tier);
  }
  return { tier, drop };
}
const JOINT_LIMITS = {
  neck: { x: [-0.6, 0.8], y: [-0.8, 0.8], z: [-0.5, 0.5] },
  spine: { x: [-0.4, 0.7], y: [-0.5, 0.5], z: [-0.4, 0.4] },
  shoulder: { x: [-1.55, 1.3], y: [-1, 1], z: [-1.5, 0.5] },
  elbow: { x: [-0.05, 2.6], y: [-0.5, 0.5], z: [-0.1, 0.1] },
  hip: { x: [-2, 0.45], y: [-0.5, 0.5], z: [-0.8, 0.25] },
  knee: { x: [-0.05, 2.5], y: [-0.12, 0.12], z: [-0.1, 0.1] }
};
const SLACK = 0.05;
const BENT = 0.26;
const unit = (v2, fallback) => {
  const l = v2.length();
  return l > 1e-4 ? v2.scale(1 / l) : fallback.clone();
};
const across = (v2, axis, fallback) => unit(v2.subtract(axis.scale(Vector3.Dot(v2, axis))), fallback);
const anyPerp = (v2) => across(Math.abs(v2.y) < 0.9 ? Vector3.Up() : Vector3.Right(), v2, Vector3.Forward());
function bodyFrame(pelvis, neck, rightRef, facing) {
  const up = unit(neck.subtract(pelvis), Vector3.Up());
  let right = rightRef && rightRef.length() > 0.03 ? across(rightRef, up, Vector3.Zero()) : null;
  if (right && right.length() < 0.5) right = null;
  if (!right) right = facing ? across(Vector3.Cross(up, facing), up, anyPerp(up)) : anyPerp(up);
  let forward = Vector3.Cross(right, up);
  if (facing && Vector3.Dot(forward, facing) < 0) {
    right = right.scale(-1);
    forward = forward.scale(-1);
  }
  return { right, up, forward };
}
function hingeAxis(upper, lower2, bendToward) {
  const c = Vector3.Cross(upper, lower2);
  if (c.length() > BENT && Vector3.Dot(upper, lower2) > -0.95) return c.normalize();
  const b = across(bendToward, upper, anyPerp(upper));
  return unit(Vector3.Cross(upper, b), anyPerp(upper));
}
function frameOf(x, y) {
  const Y = unit(y, Vector3.Up());
  const X = across(x, Y, anyPerp(Y));
  const Z = Vector3.Cross(X, Y);
  return Quaternion.FromRotationMatrix(Matrix.FromValues(X.x, X.y, X.z, 0, Y.x, Y.y, Y.z, 0, Z.x, Z.y, Z.z, 0, 0, 0, 0, 1));
}
function jointAngles(parent, child) {
  const r = Quaternion.Inverse(parent).multiply(child);
  const s = r.w < 0 ? -1 : 1;
  const a = (v2) => 2 * Math.asin(Math.max(-1, Math.min(1, v2 * s)));
  return new Vector3(a(r.x), a(r.y), a(r.z));
}
function jointSetup(kind, side, body, parentDir, childDir, hinge) {
  const s = side === "l" ? -1 : 1;
  let parent;
  let child;
  switch (kind) {
    case "neck":
    case "spine":
      parent = frameOf(body.right, parentDir);
      child = frameOf(body.right, childDir);
      break;
    case "shoulder": {
      parent = frameOf(body.forward.scale(s), body.right.scale(s));
      const h = hinge ?? hingeAxis(childDir, childDir, body.forward);
      child = frameOf(Vector3.Cross(h, childDir).scale(s), childDir);
      break;
    }
    case "hip":
      parent = frameOf(body.right, body.up.scale(-1));
      child = frameOf(hinge ?? body.right, childDir);
      break;
    case "elbow":
    case "knee": {
      const h = hinge ?? hingeAxis(parentDir, childDir, kind === "elbow" ? body.forward : body.forward.scale(-1));
      parent = frameOf(h, parentDir);
      child = frameOf(h, childDir);
      break;
    }
  }
  const base = JOINT_LIMITS[kind];
  const mirror = (r) => s < 0 ? [-r[1], -r[0]] : r;
  const now2 = jointAngles(parent, child);
  const widen = (r, v2) => [Math.min(r[0], v2 - SLACK), Math.max(r[1], v2 + SLACK)];
  return { parent, child, limits: { x: widen(base.x, now2.x), y: widen(base.y, now2.y), z: widen(mirror(base.z), now2.z) } };
}
const TRUNK = /* @__PURE__ */ new Set(["pelvis", "spine_02", "neck_01"]);
function planJoints(at, segments, facing) {
  const segs = segments.filter((s) => at(s.from) && at(s.to));
  const pelvis = at("pelvis") ?? Vector3.Zero();
  const hip = (s) => at(`thigh_${s}`) ?? at(`upperarm_${s}`);
  const hipL = hip("l");
  const hipR = hip("r");
  const frame = bodyFrame(pelvis, at("neck_01") ?? pelvis.add(Vector3.Up()), hipL && hipR ? hipR.subtract(hipL) : null, facing);
  const dirs = /* @__PURE__ */ new Map();
  for (const seg of segs) {
    const d = at(seg.to).subtract(at(seg.from));
    dirs.set(seg.bone, d.length() > 0.02 ? d.normalize() : TRUNK.has(seg.bone) ? frame.up.clone() : frame.up.scale(-1));
  }
  const hinges = /* @__PURE__ */ new Map();
  for (const s of ["l", "r"]) {
    for (const [upper, lower2, toward] of [
      [`upperarm_${s}`, `lowerarm_${s}`, frame.forward],
      [`thigh_${s}`, `calf_${s}`, frame.forward.scale(-1)]
    ]) {
      const u = dirs.get(upper);
      const l = dirs.get(lower2);
      if (!u) continue;
      const h = hingeAxis(u, l ?? u, toward);
      hinges.set(upper, h);
      if (l) hinges.set(lower2, h);
    }
  }
  const joints = /* @__PURE__ */ new Map();
  for (const seg of segs) {
    const p = seg.parent;
    const pd = p && dirs.get(p.segment);
    if (!p || !pd) continue;
    const out = Vector3.Dot(at(seg.from).subtract(pelvis), frame.right);
    const side = !seg.side ? null : Math.abs(out) > 0.02 ? out > 0 ? "r" : "l" : seg.side;
    joints.set(seg.bone, jointSetup(p.joint, side, frame, pd, dirs.get(seg.bone), hinges.get(seg.bone) ?? null));
  }
  return { frame, dirs, joints };
}
const FULL = [
  { bone: "pelvis", from: "pelvis", to: "neck_01", radius: 0.14 },
  { bone: "neck_01", from: "neck_01", to: "Head", radius: 0.1, extend: 0.18, parent: { segment: "pelvis", at: "neck_01", joint: "neck" } },
  ...["l", "r"].flatMap((s) => [
    { bone: `upperarm_${s}`, from: `upperarm_${s}`, to: `lowerarm_${s}`, radius: 0.055, side: s, parent: { segment: "pelvis", at: `upperarm_${s}`, joint: "shoulder" } },
    { bone: `lowerarm_${s}`, from: `lowerarm_${s}`, to: `hand_${s}`, radius: 0.05, extend: 0.1, side: s, parent: { segment: `upperarm_${s}`, at: `lowerarm_${s}`, joint: "elbow" } },
    { bone: `thigh_${s}`, from: `thigh_${s}`, to: `calf_${s}`, radius: 0.075, side: s, parent: { segment: "pelvis", at: `thigh_${s}`, joint: "hip" } },
    { bone: `calf_${s}`, from: `calf_${s}`, to: `foot_${s}`, radius: 0.06, extend: 0.08, side: s, parent: { segment: `thigh_${s}`, at: `calf_${s}`, joint: "knee" } }
  ])
];
const CHEAP = [
  { bone: "pelvis", from: "pelvis", to: "spine_02", radius: 0.15 },
  { bone: "spine_02", from: "spine_02", to: "neck_01", radius: 0.15, parent: { segment: "pelvis", at: "spine_02", joint: "spine" } },
  { bone: "neck_01", from: "neck_01", to: "Head", radius: 0.1, extend: 0.18, parent: { segment: "spine_02", at: "neck_01", joint: "neck" } }
];
const RAGDOLL_PREWARM = [
  ...FULL.map((s) => ({ key: `full:${s.bone}`, shape: { kind: "capsule", halfHeight: s.bone === "pelvis" ? 0.2 : s.bone === "neck_01" ? 0.06 : 0.12, radius: s.radius } })),
  ...CHEAP.map((s) => ({ key: `cheap:${s.bone}`, shape: { kind: "capsule", halfHeight: 0.08, radius: s.radius } }))
];
const TMP = { now: new Quaternion(), delta: new Quaternion(), q: new Quaternion(), m: new Matrix(), m2: new Matrix() };
class Ragdoll {
  constructor(world, joints, rootJoint, push2, tier = "full", facing = null) {
    this.world = world;
    this.tier = tier;
    this.born = world.steps;
    this.space = new SkeletonSpace(rootJoint);
    rootJoint.computeWorldMatrix(true);
    this.fromSpace = rootJoint.getWorldMatrix().clone().setTranslation(Vector3.Zero());
    this.toSpace = this.fromSpace.clone().invert();
    this.pelvis = joints.get("pelvis");
    this.rootJoint = rootJoint;
    this.root0 = rootJoint.position.clone();
    this.pelvis0 = this.pelvis.position.clone();
    const parentWorld = rootJoint.parent?.computeWorldMatrix(true) ?? Matrix.Identity();
    this.rootLinear = rootJoint.getWorldMatrix().multiply(Matrix.Invert(parentWorld)).setTranslation(Vector3.Zero());
    const world0 = (n) => {
      const j = joints.get(n);
      j.computeWorldMatrix(true);
      return j.getAbsolutePosition().clone();
    };
    const byName = /* @__PURE__ */ new Map();
    const plan = planJoints((n) => joints.get(n) ? world0(n) : null, tier === "full" ? FULL : CHEAP, facing ? new Vector3(facing.x, 0, facing.z) : null);
    const segs = (tier === "full" ? FULL : CHEAP).filter((seg) => joints.get(seg.bone) && plan.dirs.has(seg.bone));
    for (const seg of segs) {
      const bone = joints.get(seg.bone);
      const a = world0(seg.from);
      let b = world0(seg.to);
      const axis = plan.dirs.get(seg.bone);
      if (seg.extend) b = b.add(axis.scale(seg.extend));
      const full = Vector3.Distance(a, b);
      const rot = new Quaternion();
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), axis, rot);
      const mid = a.add(b).scale(0.5);
      const half = Math.max(0.01, full / 2 - seg.radius);
      const share = seg.bone === "pelvis" ? 1 : 0.8;
      const key = `${tier}:${seg.bone}`;
      const body = this.world.takeRagdollBody(key, { kind: "capsule", halfHeight: half, radius: seg.radius }, mid, rot, {
        vel: { x: push2.x * share + (Math.random() - 0.5) * 0.6, y: push2.y * share, z: push2.z * share + (Math.random() - 0.5) * 0.6 },
        spin: { x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: (Math.random() - 0.5) * 2 },
        density: seg.bone === "pelvis" ? 1.2 : 0.9
      });
      const part = { seg, key, bone, body, body0: rot.clone(), body0Inv: Quaternion.Inverse(rot), bone0: this.space.rot(bone) };
      this.parts.push(part);
      byName.set(seg.bone, part);
      if (seg.parent) {
        const p = byName.get(seg.parent.segment);
        const j = plan.joints.get(seg.bone);
        if (p && j) {
          const at = world0(seg.parent.at);
          const frameA = p.body0Inv.multiply(j.parent);
          const frameB = part.body0Inv.multiply(j.child);
          this.joints.push(
            this.world.ballJoint(p.body, body, this.local(p.body, at), this.local(body, at), {
              frameA: { x: frameA.x, y: frameA.y, z: frameA.z, w: frameA.w },
              frameB: { x: frameB.x, y: frameB.y, z: frameB.z, w: frameB.w },
              ...j.limits
            })
          );
        }
      }
    }
    const torso = byName.get("pelvis");
    this.pelvisLocal = this.local(torso.body, world0("pelvis"));
  }
  world;
  tier;
  parts = [];
  joints = [];
  space;
  toSpace;
  fromSpace;
  pelvis;
  rootJoint;
  /** The root's and pelvis's positions at death, and the root's local linear transform (skeleton space → its parent's). */
  root0;
  pelvis0;
  rootLinear;
  /** Pelvis joint relative to the torso capsule's centre (world, at death, in the capsule's frame). */
  pelvisLocal;
  /** The effects world's step count at death: age is simulated time, so a slow frame doesn't cut a fall short. */
  born;
  settled = false;
  /** The effects world's step count since the body has lain still on the ground (-1: moving). */
  restSince = -1;
  /** No longer simulated: the bodies went back to the pool and the pose stays as it is. */
  frozen = false;
  /** Physics bodies this ragdoll keeps awake (0 once frozen). */
  get bodies() {
    return this.frozen ? 0 : this.parts.length;
  }
  /** The torso's velocity now (a ragdoll dropping a tier hands it on). */
  get velocity() {
    const torso = this.parts[0]?.body;
    if (!torso || this.frozen) return { x: 0, y: 0, z: 0 };
    const v2 = torso.linvel();
    return { x: v2.x, y: v2.y, z: v2.z };
  }
  /** A world point in a body's own frame. */
  local(body, p) {
    const t = body.translation();
    const r = body.rotation();
    const inv = Quaternion.Inverse(new Quaternion(r.x, r.y, r.z, r.w));
    const v2 = p.subtract(new Vector3(t.x, t.y, t.z)).applyRotationQuaternion(inv);
    return { x: v2.x, y: v2.y, z: v2.z };
  }
  /**
   * Pose the skeleton from the bodies (parents before children). Call every
   * frame after the physics step. Returns true when the ragdoll has just
   * frozen (it rested, or ran out of time): the caller then stops the pose.
   */
  update() {
    if (this.frozen) return false;
    for (const part of this.parts) {
      const r = part.body.rotation();
      const now2 = TMP.now.set(r.x, r.y, r.z, r.w);
      const delta = now2.multiplyToRef(part.body0Inv, TMP.delta);
      Matrix.FromQuaternionToRef(delta, TMP.m);
      this.fromSpace.multiplyToRef(TMP.m, TMP.m2);
      TMP.m2.multiplyToRef(this.toSpace, TMP.m);
      TMP.m.decompose(void 0, TMP.q);
      this.space.setRot(part.bone, TMP.q.multiply(part.bone0), 1);
      if (part.bone === this.pelvis) {
        const t = part.body.translation();
        const at = new Vector3(this.pelvisLocal.x, this.pelvisLocal.y, this.pelvisLocal.z).applyRotationQuaternion(now2).add(new Vector3(t.x, t.y, t.z));
        const move = this.space.point(at).subtract(this.pelvis0);
        this.rootJoint.position.copyFrom(this.root0.add(Vector3.TransformNormal(move, this.rootLinear)));
        this.pelvis.position.copyFrom(this.pelvis0);
        this.rootJoint.computeWorldMatrix(true);
        this.pelvis.computeWorldMatrix(true);
      }
    }
    const age = (this.world.steps - this.born) / 60;
    const torso = this.parts[0]?.body.linvel();
    const speed = torso ? Math.hypot(torso.x, torso.y, torso.z) : 0;
    const onGround = () => {
      const t = this.parts[0]?.body.translation();
      return !t || !!this.world.raycast({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 }, 0.75);
    };
    if (!this.settled && age > 0.6 && speed < 0.8 && onGround()) {
      this.settled = true;
      for (const p of this.parts) {
        p.body.setLinearDamping(3);
        p.body.setAngularDamping(7);
      }
    } else if (this.settled && speed > 1.6) {
      this.settled = false;
      for (const p of this.parts) {
        p.body.setLinearDamping(0.6);
        p.body.setAngularDamping(1.6);
      }
    }
    const still = speed < RAGDOLL_BUDGET.stillSpeed && onGround();
    const resting = this.settled && speed < RAGDOLL_BUDGET.restSpeed && this.parts.every((p) => {
      const v2 = p.body.linvel();
      return Math.hypot(v2.x, v2.y, v2.z) < RAGDOLL_BUDGET.restSpeed * 2;
    });
    if (!resting) this.restSince = -1;
    else if (this.restSince < 0) this.restSince = this.world.steps;
    const rested = this.restSince >= 0 && (this.world.steps - this.restSince) / 60 >= RAGDOLL_BUDGET.restSeconds;
    const time = this.tier === "full" ? RAGDOLL_BUDGET.fullSeconds : RAGDOLL_BUDGET.cheapSeconds;
    if (this.parts.every((p) => p.body.isSleeping()) || rested || age > time && still || age > RAGDOLL_BUDGET.maxSeconds) {
      this.freeze();
      return true;
    }
    return false;
  }
  /** Whether `body` is one of this ragdoll's capsules. */
  owns(body) {
    return this.parts.some((p) => p.body === body);
  }
  /**
   * A round (or a blast) knocked the body about: it gets its time again, counted from now, and its
   * damping goes back to a fresh fall's, so it tumbles and settles limp instead of freezing mid-air
   * when the time it had from its death runs out.
   */
  kick() {
    if (this.frozen) return;
    this.born = this.world.steps;
    this.settled = false;
    this.restSince = -1;
    for (const p of this.parts) {
      p.body.setLinearDamping(0.6);
      p.body.setAngularDamping(1.6);
      p.body.wakeUp();
    }
  }
  /** Stop simulating: the bodies go back to the pool; the bones keep the pose they have. */
  freeze() {
    if (this.frozen) return;
    this.frozen = true;
    for (const j of this.joints) this.world.removeJoint(j);
    this.joints.length = 0;
    for (const p of this.parts) this.world.parkRagdollBody(p.key, p.body);
  }
  /** Every part has come to rest (or it is frozen): no need to re-pose the skeleton. */
  get resting() {
    return this.frozen || this.parts.every((p) => p.body.isSleeping());
  }
  dispose() {
    this.freeze();
    this.parts.length = 0;
  }
}
class PosedBody {
  tier = "posed";
  bodies = 0;
  resting = true;
  velocity = { x: 0, y: 0, z: 0 };
  frozen = false;
  frames = 0;
  update() {
    if (this.frozen || ++this.frames < 3) return false;
    this.frozen = true;
    return true;
  }
  freeze() {
    this.frozen = true;
  }
  dispose() {
  }
}
function mergeItems(items) {
  let vertices = 0;
  let indexCount = 0;
  const has = { normals: false, tangents: false, uvs: false, uvs2: false, colors: false };
  for (const it of items) {
    vertices += it.positions.length / 3;
    indexCount += it.indices.length;
    if (it.normals) has.normals = true;
    if (it.tangents) has.tangents = true;
    if (it.uvs) has.uvs = true;
    if (it.uvs2) has.uvs2 = true;
    if (it.colors || it.tint && it.tint.some((v2) => v2 !== 1)) has.colors = true;
  }
  const positions = new Float32Array(vertices * 3);
  const normals = has.normals ? new Float32Array(vertices * 3) : null;
  const tangents = has.tangents ? new Float32Array(vertices * 4) : null;
  const uvs = has.uvs ? new Float32Array(vertices * 2) : null;
  const uvs2 = has.uvs2 ? new Float32Array(vertices * 2) : null;
  const colors = has.colors ? new Float32Array(vertices * 4) : null;
  const indices = new Uint32Array(indexCount);
  const ranges = new Int32Array(items.length * 2);
  let v0 = 0;
  let i0 = 0;
  items.forEach((it, k) => {
    const m = it.matrix;
    const n = it.positions.length / 3;
    for (let v2 = 0; v2 < n; v2++) {
      const x = it.positions[v2 * 3];
      const y = it.positions[v2 * 3 + 1];
      const z = it.positions[v2 * 3 + 2];
      const o = (v0 + v2) * 3;
      positions[o] = x * m[0] + y * m[4] + z * m[8] + m[12];
      positions[o + 1] = x * m[1] + y * m[5] + z * m[9] + m[13];
      positions[o + 2] = x * m[2] + y * m[6] + z * m[10] + m[14];
      if (normals) {
        if (it.normals) {
          const nx = it.normals[v2 * 3];
          const ny = it.normals[v2 * 3 + 1];
          const nz = it.normals[v2 * 3 + 2];
          const tx = nx * m[0] + ny * m[4] + nz * m[8];
          const ty = nx * m[1] + ny * m[5] + nz * m[9];
          const tz = nx * m[2] + ny * m[6] + nz * m[10];
          const l = Math.hypot(tx, ty, tz) || 1;
          normals[o] = tx / l;
          normals[o + 1] = ty / l;
          normals[o + 2] = tz / l;
        } else normals[o + 1] = 1;
      }
      if (tangents) {
        const t = (v0 + v2) * 4;
        if (it.tangents) {
          const ax = it.tangents[v2 * 4];
          const ay = it.tangents[v2 * 4 + 1];
          const az = it.tangents[v2 * 4 + 2];
          const tx = ax * m[0] + ay * m[4] + az * m[8];
          const ty = ax * m[1] + ay * m[5] + az * m[9];
          const tz = ax * m[2] + ay * m[6] + az * m[10];
          const l = Math.hypot(tx, ty, tz) || 1;
          tangents[t] = tx / l;
          tangents[t + 1] = ty / l;
          tangents[t + 2] = tz / l;
          tangents[t + 3] = it.tangents[v2 * 4 + 3];
        } else {
          tangents[t] = 1;
          tangents[t + 3] = 1;
        }
      }
      if (uvs && it.uvs) {
        uvs[(v0 + v2) * 2] = it.uvs[v2 * 2];
        uvs[(v0 + v2) * 2 + 1] = it.uvs[v2 * 2 + 1];
      }
      if (uvs2 && it.uvs2) {
        uvs2[(v0 + v2) * 2] = it.uvs2[v2 * 2];
        uvs2[(v0 + v2) * 2 + 1] = it.uvs2[v2 * 2 + 1];
      }
      if (colors) {
        const c = (v0 + v2) * 4;
        const t = it.tint;
        for (let q2 = 0; q2 < 4; q2++) colors[c + q2] = (it.colors ? it.colors[v2 * 4 + q2] : 1) * (t ? t[q2] ?? 1 : 1);
      }
    }
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);
    const flip = det < 0;
    for (let t = 0; t + 2 < it.indices.length; t += 3) {
      const a = it.indices[t] + v0;
      const b = it.indices[t + 1] + v0;
      const c = it.indices[t + 2] + v0;
      indices[i0 + t] = a;
      indices[i0 + t + 1] = flip ? c : b;
      indices[i0 + t + 2] = flip ? b : c;
    }
    ranges[k * 2] = i0;
    ranges[k * 2 + 1] = it.indices.length;
    v0 += n;
    i0 += it.indices.length;
  });
  return { positions, normals, tangents, uvs, uvs2, colors, indices, ranges };
}
function shownIndices(all, ranges, shown, out) {
  let total = 0;
  for (let k = 0; k < ranges.length / 2; k++) if (shown(k)) total += ranges[k * 2 + 1];
  const buf = new Uint32Array(total);
  let n = 0;
  for (let k = 0; k < ranges.length / 2; k++) {
    if (!shown(k)) continue;
    const start = ranges[k * 2];
    const count = ranges[k * 2 + 1];
    buf.set(all.subarray(start, start + count), n);
    n += count;
  }
  return buf.subarray(0, n);
}
const PROP_FADE_MS = 300;
const PROP_FADE_ATTRIBUTE = "propFade";
function fadeInValue(t) {
  return Math.min(1, Math.max(0, t));
}
function fadeOutValue(t) {
  return Math.min(1, Math.max(0, t)) - 2;
}
const isFadeMesh = (mesh) => !!mesh?.metadata?.propFade;
const GLSL_BAYER = `
float propFadeB2(vec2 v) { return v.x * 2.0 + v.y * 3.0 - 4.0 * v.x * v.y; }
float propFadeBayer(vec2 p) {
  vec2 a = p - 4.0 * floor(p / 4.0);
  a = floor(a);
  vec2 f = a - 2.0 * floor(a / 2.0);
  return (4.0 * propFadeB2(f) + propFadeB2(floor(a / 2.0)) + 0.5) / 16.0;
}
`;
const WGSL_BAYER = `
fn propFadeB2(v: vec2f) -> f32 { return v.x * 2.0 + v.y * 3.0 - 4.0 * v.x * v.y; }
fn propFadeBayer(p: vec2f) -> f32 {
  let a = floor(p - 4.0 * floor(p / 4.0));
  let f = a - 2.0 * floor(a / 2.0);
  return (4.0 * propFadeB2(f) + propFadeB2(floor(a / 2.0)) + 0.5) / 16.0;
}
`;
class PropFadePlugin extends MaterialPluginBase {
  constructor(material) {
    super(material, "PropFade", 195, { PROPFADE: false });
    this._enable(true);
  }
  getClassName() {
    return "PropFadePlugin";
  }
  isCompatible(shaderLanguage) {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }
  prepareDefines(defines, _scene, mesh) {
    defines["PROPFADE"] = isFadeMesh(mesh);
  }
  getAttributes(attributes, _scene, mesh) {
    if (isFadeMesh(mesh)) attributes.push(PROP_FADE_ATTRIBUTE);
  }
  getCustomCode(shaderType, shaderLanguage = ShaderLanguage.GLSL) {
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    if (shaderType === "vertex") {
      return wgsl ? {
        CUSTOM_VERTEX_DEFINITIONS: `#ifdef PROPFADE
attribute ${PROP_FADE_ATTRIBUTE}: f32;
varying vPropFade: f32;
#endif
`,
        CUSTOM_VERTEX_MAIN_END: `#ifdef PROPFADE
vertexOutputs.vPropFade = vertexInputs.${PROP_FADE_ATTRIBUTE};
#endif
`
      } : {
        CUSTOM_VERTEX_DEFINITIONS: `#ifdef PROPFADE
attribute float ${PROP_FADE_ATTRIBUTE};
varying float vPropFade;
#endif
`,
        CUSTOM_VERTEX_MAIN_END: `#ifdef PROPFADE
vPropFade = ${PROP_FADE_ATTRIBUTE};
#endif
`
      };
    }
    if (shaderType !== "fragment") return null;
    return wgsl ? {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef PROPFADE
varying vPropFade: f32;
${WGSL_BAYER}#endif
`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `#ifdef PROPFADE
{
  let pfB = propFadeBayer(fragmentInputs.position.xy);
  let pfV = fragmentInputs.vPropFade;
  if (select(pfB < pfV + 2.0, pfB >= pfV, pfV >= 0.0)) { discard; }
}
#endif
`
    } : {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef PROPFADE
varying float vPropFade;
${GLSL_BAYER}#endif
`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `#ifdef PROPFADE
{
  float pfB = propFadeBayer(gl_FragCoord.xy);
  if (vPropFade >= 0.0 ? pfB >= vPropFade : pfB < vPropFade + 2.0) discard;
}
#endif
`
    };
  }
}
RegisterClass("BABYLON.PropFadePlugin", PropFadePlugin);
const fading = /* @__PURE__ */ new WeakSet();
function withPropFade(material) {
  if (!material) return false;
  if (fading.has(material)) return true;
  const kind = material.getClassName();
  if (kind !== "StandardMaterial" && kind !== "PBRMaterial") return false;
  new PropFadePlugin(material);
  fading.add(material);
  return true;
}
function fadeProgress(c, now2) {
  const d = (now2 - c.fadeT0) / PROP_FADE_MS;
  return Math.min(1, Math.max(0, c.fadeLowIsTarget ? c.fadeP0 + d : c.fadeP0 - d));
}
const JUMP = 12;
const MERGE_CELL = 128;
const MERGE_MODEL_VERTICES = 12e4;
function mergesModel(vertices, copies) {
  return vertices * copies <= MERGE_MODEL_VERTICES;
}
const PROP_SECTOR = 128;
function propSectorSize(level) {
  return PROP_SECTOR * Math.min(4, 2 ** Math.max(0, level));
}
const PROP_BATCH_MIN = 8;
function joinsPropBatch(copies, breakable, catalogueBreakable, breakBatched) {
  return copies >= PROP_BATCH_MIN && (breakBatched || !breakable && !catalogueBreakable);
}
class PropBatches {
  constructor(scene, sources, smallReach, shadowSets = false, merge = false, keepMergedData = false, fade = false) {
    this.scene = scene;
    this.sources = sources;
    this.smallReach = smallReach;
    this.shadowSets = shadowSets;
    this.merge = merge;
    this.keepMergedData = keepMergedData;
    this.fade = fade;
  }
  scene;
  sources;
  smallReach;
  shadowSets;
  merge;
  keepMergedData;
  fade;
  models = /* @__PURE__ */ new Map();
  groups = /* @__PURE__ */ new Map();
  near = /* @__PURE__ */ new Map();
  lastX = Infinity;
  lastY = Infinity;
  lastZ = Infinity;
  /** The camera at the last update (any frame): a jump from there swaps levels at once. */
  prevX = Infinity;
  prevY = Infinity;
  prevZ = Infinity;
  /** Each placed root's copy, for `shown` and `copyState`. */
  byRoot = /* @__PURE__ */ new Map();
  cells = /* @__PURE__ */ new Map();
  /** Copies still joining (their models loading): merged squares are made once none is. */
  joining = 0;
  seq = 0;
  disposed = false;
  /** Groups with copies fading now. */
  fadingGroups = /* @__PURE__ */ new Set();
  /** Fades begun (tests, the e2e flows). */
  fadesBegun = 0;
  /**
   * The start is past (the loading gate's wait for the props, GameView.prewarm): a copy joining from now on (its model
   * came in late) dithers in where it would have popped in.
   */
  live = false;
  /**
   * Draw the prop under `root` (placed and turned: its world matrix is the copy's) as a copy of model `path` in its
   * square's batch. Resolves false when the model can't be batched: the caller draws it as before. A `breakable` copy
   * draws only while `root` is enabled (tell `shown` when that changes). `copies`: the model's copies on the map; with
   * fewer than PROP_BATCH_MIN a copy is taken only to be merged (otherwise it resolves false: GPU instances draw it).
   */
  add(path, root, small, tint, indoor = false, breakable = false, copies = Infinity) {
    this.joining++;
    const p = this.join(path, root, small, tint, indoor, breakable, copies).finally(() => {
      if (--this.joining === 0) this.lastX = Infinity;
    });
    this.pending.push(p);
    return p;
  }
  pending = [];
  /** Every copy added so far is in its batch (or turned away). */
  async settled() {
    await Promise.allSettled(this.pending);
  }
  async join(path, root, small, tint, indoor, breakable, copies) {
    const model = await this.model(path);
    if (!model || this.disposed || root.isDisposed()) return false;
    const merged = this.merge && !breakable && model.mergeable && mergesModel(model.vertices, copies);
    if (copies < PROP_BATCH_MIN && !merged) return false;
    root.computeWorldMatrix(true);
    root.freezeWorldMatrix();
    const w = root.getWorldMatrix();
    const matrix = Float32Array.from(w.m);
    const c = Vector3.TransformCoordinates(model.center, w);
    const s = Math.max(w.getRow(0).length(), w.getRow(1).length(), w.getRow(2).length());
    const color = tint ? [...Color3.FromHexString(tint).asArray(), 1] : [1, 1, 1, 1];
    let g = this.groups.get(path);
    if (!g) this.groups.set(path, g = { model, copies: [], tinted: false, stale: false, batches: /* @__PURE__ */ new Map(), shadows: [], fades: null, fading: [] });
    const r = model.radius * s;
    const edges = propLodEdges(model.levels.map((l) => l.distance), r);
    const copy = { root, matrix, color, x: c.x, y: c.y, z: c.z, r, level: -1, edges, small, indoor, nearIn: false, quiet: small || indoor, breakable, merged, group: g, cell: null, fadeFrom: -1, fadeT0: 0, fadeP0: 0, fadeLowIsTarget: true, seen: false, late: this.live && this.fade };
    g.copies.push(copy);
    this.byRoot.set(root, { g, copy });
    if (tint && !merged) g.tinted = true;
    g.stale = true;
    if (small && !indoor) this.nearOf(model).copies.push(copy);
    this.lastX = Infinity;
    return true;
  }
  /** The model's levels for batching (null: not batchable). */
  model(path) {
    let p = this.models.get(path);
    if (!p) {
      p = this.sources(path).then(
        (src) => src ? toModel(path, src) : null,
        () => null
      );
      this.models.set(path, p);
    }
    return p;
  }
  /**
   * Each frame (cheap unless the camera moved a metre): every copy's level of detail from the camera, the batches
   * whose copies changed level rebuilt, and the small copies near the camera into the shadow-only batches.
   */
  update(camera, now2 = performance.now()) {
    if (this.fadingGroups.size) this.stepFades(now2);
    const jumped = (camera.x - this.prevX) ** 2 + (camera.y - this.prevY) ** 2 + (camera.z - this.prevZ) ** 2 > JUMP * JUMP;
    this.prevX = camera.x;
    this.prevY = camera.y;
    this.prevZ = camera.z;
    const moved = (camera.x - this.lastX) ** 2 + (camera.y - this.lastY) ** 2 + (camera.z - this.lastZ) ** 2;
    if (moved < 1) return;
    this.lastX = camera.x;
    this.lastY = camera.y;
    this.lastZ = camera.z;
    for (const g of this.groups.values()) {
      if (g.stale) {
        g.stale = false;
        for (const b of g.batches.values()) this.disposeBatch(b);
        g.batches.clear();
        const loud = /* @__PURE__ */ new Set();
        for (const k of g.copies) if (!k.small && !k.indoor) loud.add(sectorKey(k, PROP_SECTOR));
        for (const k of g.copies) {
          k.level = -1;
          k.quiet = k.indoor || !loud.has(sectorKey(k, PROP_SECTOR));
          if (k.merged) this.place(k);
        }
        for (let l = 0; l < g.model.levels.length; l++) for (const k of g.copies) if (!k.merged) this.batch(g, l, k);
        this.shadowBatches(g);
        if (this.fade && !g.fades) g.fades = this.fadeSets(g);
        for (const k of g.fading) k.fadeFrom = -1;
        g.fading = [];
        this.fadingGroups.delete(g);
        if (g.fades) for (const f of g.fades) this.fillFade(f, g, now2);
      }
      for (const c of g.copies) {
        const d = Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z);
        const level = pickPropLevel(d, c.edges, c.level);
        if (level === c.level) continue;
        if (g.fades && !jumped && !(c.breakable && !c.root.isEnabled(false))) {
          const drawnSquare = !c.merged || !!c.cell && !c.cell.stale && c.cell.meshes.length > 0;
          if (c.level >= 0 ? drawnSquare : !c.merged && c.late && !c.seen) this.beginFade(g, c, c.level >= 0 ? c.level : -2, now2);
        }
        if (!c.merged) c.seen = true;
        if (c.merged) {
          if (c.cell) c.cell.levels = true;
        } else {
          if (c.level >= 0) this.batch(g, c.level, c).dirty = true;
          this.batch(g, level, c).dirty = true;
        }
        c.level = level;
      }
      for (const b of g.batches.values()) if (b.dirty) this.fill(b);
    }
    for (const cell2 of this.cells.values()) {
      if (cell2.stale && (this.joining === 0 || this.live)) this.buildCell(cell2, now2);
      else if (cell2.levels && !cell2.stale) this.showLevels(cell2);
    }
    for (const g of this.fadingGroups) for (const f of g.fades) this.fillFade(f, g, now2);
    for (const n of this.near.values()) this.fillNear(n, camera);
  }
  /** A merged copy into the cell of its square, out of the one it was in (merged meshes cast nothing: cast or quiet alike). */
  place(k) {
    const key = sectorKey(k, MERGE_CELL);
    if (k.cell?.key === key) {
      k.cell.stale = true;
      return;
    }
    if (k.cell) {
      k.cell.copies.splice(k.cell.copies.indexOf(k), 1);
      k.cell.stale = true;
    }
    let cell2 = this.cells.get(key);
    if (!cell2) this.cells.set(key, cell2 = { key, copies: [], meshes: [], stale: true, levels: false });
    cell2.copies.push(k);
    cell2.stale = true;
    k.cell = cell2;
  }
  /**
   * A cell's meshes made again: a mesh per material (the atlas shares one between models) holding every copy at every
   * level of detail its model has, placed and tinted; its index list draws each copy at the level it is at now.
   */
  buildCell(cell2, now2 = performance.now()) {
    cell2.stale = false;
    cell2.levels = false;
    for (const k of cell2.copies) {
      if (!k.seen && k.late && k.level >= 0 && k.group.fades && k.fadeFrom === -1) this.beginFade(k.group, k, -2, now2);
      if (k.level >= 0) k.seen = true;
    }
    for (const m of cell2.meshes) m.mesh.dispose(false, false);
    cell2.meshes = [];
    const byPart = /* @__PURE__ */ new Map();
    for (const k of cell2.copies) {
      k.group.model.levels.forEach((lv, l) => {
        for (const part of lv.parts) {
          const key = `${materialId(part.material)}|${part.sideOrientation}|${part.hasVertexAlpha ? 1 : 0}`;
          let e = byPart.get(key);
          if (!e) byPart.set(key, e = { part, items: [] });
          e.items.push({ copy: k, level: l, part });
        }
      });
    }
    for (const { part, items } of byPart.values()) {
      const merged = mergeItems(
        items.map(({ copy: k, part: p }) => {
          const d = p.data;
          return { positions: d.positions, normals: d.normals, tangents: d.tangents, uvs: d.uvs, uvs2: d.uvs2, colors: d.colors, indices: d.indices, matrix: k.matrix, tint: k.color[0] === 1 && k.color[1] === 1 && k.color[2] === 1 ? null : k.color };
        })
      );
      const data = new VertexData();
      data.positions = merged.positions;
      data.normals = merged.normals;
      data.tangents = merged.tangents;
      data.uvs = merged.uvs;
      data.uvs2 = merged.uvs2;
      data.colors = merged.colors;
      data.indices = merged.indices;
      const mesh = new Mesh(`static_merged_${this.seq++}_${materialName(part.material)}_${cell2.key}`, this.scene);
      data.applyToMesh(mesh, false);
      if (!this.keepMergedData && mesh.geometry) {
        mesh.geometry.clearCachedData();
        mesh.geometry._totalIndices = void 0;
      }
      mesh.material = part.material;
      mesh.sideOrientation = part.sideOrientation;
      mesh.hasVertexAlpha = part.hasVertexAlpha;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
      mesh.metadata = { propBatch: true, propMerged: true, castsNoShadow: true };
      cell2.meshes.push({ mesh, items: items.map(({ copy, level }) => ({ copy, level })), indices: merged.indices, ranges: merged.ranges });
    }
    this.showLevels(cell2);
  }
  /** Each of a cell's meshes draws its copies at the level each is at now: their index lists made again. */
  showLevels(cell2) {
    cell2.levels = false;
    for (const m of cell2.meshes) {
      const sub2 = shownIndices(m.indices, m.ranges, (i) => m.items[i].copy.level === m.items[i].level && m.items[i].copy.fadeFrom === -1);
      m.mesh.setEnabled(sub2.length > 0);
      if (sub2.length) m.mesh.setIndices(sub2, m.mesh.getTotalVertices());
    }
  }
  /**
   * A breakable copy's root was switched on or off (broken, or back at a new round; a late joiner's snapshot): its
   * batch's buffer is filled again now, without it or with it, the batch's meshes kept (no hitch, no frame drawn with
   * the broken prop still in), and so is its model's near-shadow batch if it is small clutter.
   */
  shown(root) {
    const at = this.byRoot.get(root);
    if (!at || this.disposed) return;
    const { g, copy } = at;
    if (g.stale || copy.level < 0 || copy.merged) return;
    this.fill(this.batch(g, copy.level, copy));
    const near = copy.small && !copy.indoor && Number.isFinite(this.lastX) ? this.near.get(g.model.path) : void 0;
    if (near) this.fillNear(near, new Vector3(this.lastX, this.lastY, this.lastZ));
  }
  /** Where the copy under `root` is drawn (null: not batched). */
  copyState(root) {
    const at = this.byRoot.get(root);
    if (!at) return null;
    const { g, copy } = at;
    if (copy.merged) {
      const mine = copy.cell?.meshes.filter((q2) => q2.items.some((it) => it.copy === copy && it.level === copy.level)) ?? [];
      const drawn2 = mine[0]?.mesh.isEnabled() ? mine[0].items.filter((it) => it.copy.level === it.level && it.copy.fadeFrom === -1).length : 0;
      return { breakable: false, meshes: mine.map((q2) => q2.mesh.name), drawn: drawn2, drawnHere: drawn2 > 0 && copy.fadeFrom === -1, level: copy.level, fading: copy.fadeFrom !== -1 };
    }
    const b = !g.stale && copy.level >= 0 ? this.batch(g, copy.level, copy) : null;
    const mesh = b?.meshes[0];
    const drawn = mesh && mesh.isEnabled() ? mesh.thinInstanceCount : 0;
    let drawnHere = false;
    for (let i = 0; i < drawn && !drawnHere; i++) {
      let same = true;
      for (let k = 0; k < 16 && same; k++) same = b.matrices[16 * i + k] === copy.matrix[k];
      drawnHere = same;
    }
    return { breakable: copy.breakable, meshes: b ? b.meshes.map((m) => m.name) : [], drawn, drawnHere, level: copy.level, fading: copy.fadeFrom !== -1 };
  }
  /** The batch drawing copy `c` of group `g` at `level` (its square at that level's size, cast or quiet, breakable or not). */
  batch(g, level, c) {
    const size = propSectorSize(level);
    const sector = sectorKey(c, size);
    const key = `${level}|${sector}|${c.quiet ? 1 : 0}|${c.breakable ? 1 : 0}`;
    let b = g.batches.get(key);
    if (b) return b;
    const copies = g.copies.filter((o) => !o.merged && o.quiet === c.quiet && o.breakable === c.breakable && sectorKey(o, size) === sector);
    const n = copies.length;
    const matrices = new Float32Array(n * 16);
    const colors = g.tinted ? new Float32Array(n * 4) : null;
    const lod = g.model.levels.length > 1;
    const allSmall = c.quiet;
    const meshes = g.model.levels[level].parts.map((part, pi) => {
      const mesh = this.partMesh(`static_batch_${this.seq++}_${g.model.path}_l${level}_p${pi}_${sector}`, part);
      mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
      if (colors) mesh.thinInstanceSetBuffer("color", colors, 4, false);
      mesh.metadata = allSmall ? { castsNoShadow: true, propBatch: true, ...c.breakable ? { breakable: true } : {} } : c.breakable ? { propBatch: true, breakable: true, thinVersion: 0 } : lod ? this.shadowSets ? { propBatch: true, castsNoShadow: true } : { propBatch: true } : { staticThin: true, propBatch: true };
      return mesh;
    });
    b = { level, copies, meshes, matrices, colors, dirty: true };
    g.batches.set(key, b);
    return b;
  }
  /**
   * `shadowSets`: a model with levels of detail casts through static shadow-only batches of its full detail, one per
   * PROP_SECTOR square of its copies that cast (not quiet, not breakable: a broken prop's shadow goes with it), drawn by
   * no camera. They never change (until copies join), so they are merged into the shadow proxies (`staticThin`) and a
   * shadow no longer changes with the level the camera draws a copy at.
   */
  shadowBatches(g) {
    for (const m of g.shadows) m.dispose(false, false);
    g.shadows = [];
    const lodSets = this.shadowSets && g.model.levels.length >= 2;
    const casting = g.copies.filter((k) => !k.quiet && !k.breakable && (k.merged || lodSets));
    if (!casting.length) return;
    for (const [sector, copies] of bySquare(casting, PROP_SECTOR)) {
      const matrices = new Float32Array(copies.length * 16);
      copies.forEach((k, i) => matrices.set(k.matrix, 16 * i));
      g.model.levels[0].parts.forEach((part, pi) => {
        const mesh = this.partMesh(`static_shadow_${this.seq++}_${g.model.path}_p${pi}_${sector}`, part);
        mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
        mesh.thinInstanceRefreshBoundingInfo(false);
        mesh.layerMask = 0;
        mesh.metadata = { staticThin: true, propBatch: true, propShadow: true, thinVersion: 0 };
        g.shadows.push(mesh);
      });
    }
  }
  /** A batch mesh from a level part: its own geometry (thin instance buffers live on the geometry), placed for good. */
  partMesh(name, part) {
    const mesh = new Mesh(name, this.scene);
    part.data.applyToMesh(mesh, false);
    mesh.material = part.material;
    mesh.sideOrientation = part.sideOrientation;
    mesh.hasVertexAlpha = part.hasVertexAlpha;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    return mesh;
  }
  fill(b) {
    b.dirty = false;
    let count = 0;
    for (const c of b.copies) {
      if (c.level !== b.level || c.fadeFrom !== -1 || c.breakable && !c.root.isEnabled(false)) continue;
      b.matrices.set(c.matrix, 16 * count);
      b.colors?.set(c.color, 4 * count);
      count++;
    }
    for (const mesh of b.meshes) {
      mesh.setEnabled(count > 0);
      if (!count) continue;
      mesh.thinInstanceCount = count;
      mesh.thinInstanceBufferUpdated("matrix");
      if (b.colors) mesh.thinInstanceBufferUpdated("color");
      const meta = mesh.metadata;
      if (meta?.thinVersion !== void 0) meta.thinVersion++;
      mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }
  /**
   * A model's fade meshes, one set per level (each a mesh per part, thin-instanced, with `propFade` per copy), or null
   * when one of its materials can't take the fade (its copies swap as before). Each keeps one copy while off, so its
   * shaders are the thin-instanced ones from the first check on (the loading gate builds them).
   */
  fadeSets(g) {
    if (g.model.levels.length < 2) return null;
    for (const lv of g.model.levels) for (const part of lv.parts) if (!withPropFade(part.material)) return null;
    return g.model.levels.map((lv, level) => {
      const set = { level, meshes: [], matrices: new Float32Array(16 * 4), colors: new Float32Array(4 * 4).fill(1), values: new Float32Array(4).fill(1), shown: 0 };
      set.matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1e4, 0, 1]);
      set.meshes = lv.parts.map((part, pi) => {
        const mesh = this.partMesh(`static_fade_${this.seq++}_${g.model.path}_l${level}_p${pi}`, part);
        mesh.metadata = { propBatch: true, propFade: true, castsNoShadow: true };
        this.fadeBuffers(set, mesh);
        mesh.thinInstanceCount = 1;
        mesh.setEnabled(false);
        return mesh;
      });
      return set;
    });
  }
  fadeBuffers(set, mesh) {
    mesh.thinInstanceSetBuffer("matrix", set.matrices, 16, false);
    mesh.thinInstanceSetBuffer("color", set.colors, 4, false);
    mesh.thinInstanceSetBuffer(PROP_FADE_ATTRIBUTE, set.values, 1, false);
  }
  /** Copy `c` starts fading out of level `from` (-2: from nothing) into the level it is about to take. */
  beginFade(g, c, from, now2) {
    if (c.fadeFrom === -1) g.fading.push(c);
    const back = c.fadeFrom !== -1 && c.fadeFrom >= 0 && from >= 0;
    if (back) {
      c.fadeP0 = fadeProgress(c, now2);
      c.fadeLowIsTarget = !c.fadeLowIsTarget;
    } else {
      c.fadeP0 = 0;
      c.fadeLowIsTarget = true;
    }
    c.fadeT0 = now2;
    c.fadeFrom = from;
    this.fadingGroups.add(g);
    this.fadesBegun++;
  }
  /** Each frame while copies fade: their fades moved on, the finished ones back in their batch or square. */
  stepFades(now2) {
    for (const g of this.fadingGroups) {
      let left = 0;
      for (const c of g.fading) {
        const p = fadeProgress(c, now2);
        if (c.fadeLowIsTarget ? p < 1 : p > 0) {
          g.fading[left++] = c;
          continue;
        }
        c.fadeFrom = -1;
        if (c.merged) {
          if (c.cell) c.cell.levels = true;
        } else if (c.level >= 0) this.batch(g, c.level, c).dirty = true;
      }
      g.fading.length = left;
      if (!left) this.fadingGroups.delete(g);
      for (const b of g.batches.values()) if (b.dirty) this.fill(b);
      for (const f of g.fades) this.fillFade(f, g, now2);
    }
    for (const cell2 of this.cells.values()) if (cell2.levels && !cell2.stale) this.showLevels(cell2);
  }
  /** A level's fade meshes: the group's copies fading into it (dithering in) and out of it (dithering out). */
  fillFade(f, g, now2) {
    let count = 0;
    for (const c of g.fading) {
      const low = c.fadeLowIsTarget ? c.level : c.fadeFrom;
      const high = c.fadeLowIsTarget ? c.fadeFrom : c.level;
      if (f.level !== low && f.level !== high) continue;
      if (c.breakable && !c.root.isEnabled(false)) continue;
      if (f.values.length <= count) {
        const n = f.values.length * 2;
        const grow = (a, k) => {
          const b = new Float32Array(n * k);
          b.set(a);
          return b;
        };
        f.matrices = grow(f.matrices, 16);
        f.colors = grow(f.colors, 4);
        f.values = grow(f.values, 1);
        for (const m of f.meshes) this.fadeBuffers(f, m);
      }
      const p = fadeProgress(c, now2);
      f.matrices.set(c.matrix, 16 * count);
      f.colors.set(c.color, 4 * count);
      f.values[count] = f.level === low ? fadeInValue(p) : fadeOutValue(p);
      count++;
    }
    if (count === 0 && f.shown === 0) return;
    f.shown = count;
    for (const mesh of f.meshes) {
      mesh.setEnabled(count > 0);
      if (!count) continue;
      mesh.thinInstanceCount = count;
      mesh.thinInstanceBufferUpdated("matrix");
      mesh.thinInstanceBufferUpdated("color");
      mesh.thinInstanceBufferUpdated(PROP_FADE_ATTRIBUTE);
      mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }
  nearOf(model) {
    let n = this.near.get(model.path);
    if (n) return n;
    const level = model.levels[0];
    const matrices = new Float32Array(16);
    const meshes = level.parts.map((part, pi) => {
      const mesh = this.partMesh(`static_batch_near_${this.seq++}_${model.path}_p${pi}`, part);
      mesh.layerMask = 0;
      mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
      mesh.setEnabled(false);
      mesh.metadata = { propBatch: true, nearCaster: true, smallCaster: true };
      return mesh;
    });
    n = { model, copies: [], meshes, matrices, shown: -1 };
    this.near.set(model.path, n);
    return n;
  }
  fillNear(n, camera) {
    if (n.matrices.length < n.copies.length * 16) {
      n.matrices = new Float32Array(n.copies.length * 16);
      for (const m of n.meshes) m.thinInstanceSetBuffer("matrix", n.matrices, 16, false);
      n.shown = -1;
    }
    let count = 0;
    for (const c of n.copies) {
      const d = Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z) - c.r;
      c.nearIn = this.shadowSets ? smallCasts(d, c.nearIn) : d <= this.smallReach;
      if (!c.nearIn || !c.root.isEnabled(false)) continue;
      n.matrices.set(c.matrix, 16 * count++);
    }
    if (count === 0 && n.shown === 0) return;
    n.shown = count;
    for (const m of n.meshes) {
      m.setEnabled(count > 0);
      if (!count) continue;
      m.thinInstanceCount = count;
      m.thinInstanceBufferUpdated("matrix");
      m.thinInstanceRefreshBoundingInfo(false);
    }
  }
  disposeBatch(b) {
    for (const m of b.meshes) m.dispose(false, false);
  }
  /** Counts for tests and the perf probe. */
  stats() {
    let meshes = 0;
    let copies = 0;
    let breakable = 0;
    let hidden = 0;
    let shadows = 0;
    const models = /* @__PURE__ */ new Set();
    for (const g of this.groups.values()) {
      copies += g.copies.length;
      models.add(g.model.path);
      for (const b of g.batches.values()) meshes += b.meshes.length;
      shadows += g.shadows.length;
      for (const c of g.copies) {
        if (!c.breakable) continue;
        breakable++;
        if (!c.root.isEnabled(false)) hidden++;
      }
    }
    const out = breakable ? { meshes, copies, models: models.size, breakable, hidden } : { meshes, copies, models: models.size };
    if (shadows) out.shadows = shadows;
    if (this.fade) {
      out.fading = [...this.fadingGroups].reduce((n, g) => n + g.fading.length, 0);
      out.fades = this.fadesBegun;
    }
    if (this.cells.size) {
      out.merged = [...this.cells.values()].reduce((n, c) => n + c.copies.length, 0);
      out.mergedMeshes = [...this.cells.values()].reduce((n, c) => n + c.meshes.length, 0);
    }
    return out;
  }
  dispose() {
    this.disposed = true;
    for (const g of this.groups.values()) {
      for (const b of g.batches.values()) this.disposeBatch(b);
      for (const m of g.shadows) m.dispose(false, false);
      for (const f of g.fades ?? []) for (const m of f.meshes) m.dispose(false, false);
    }
    this.fadingGroups.clear();
    this.groups.clear();
    this.byRoot.clear();
    for (const c of this.cells.values()) for (const m of c.meshes) m.mesh.dispose(false, false);
    this.cells.clear();
    for (const n of this.near.values()) for (const m of n.meshes) m.dispose(false, false);
    this.near.clear();
  }
}
function toModel(path, sources) {
  if (!sources.length) return null;
  const part = (m) => ({ data: VertexData.ExtractFromMesh(m, true, true), material: m.material, sideOrientation: m.sideOrientation, hasVertexAlpha: m.hasVertexAlpha });
  const levels = [{ distance: 0, parts: sources.map(part) }];
  for (const l of sources[0].getLODLevels()) {
    if (l.mesh && l.mesh.billboardMode !== Mesh.BILLBOARDMODE_NONE) return null;
    const authored = l.mesh?.metadata?.lodAuthored;
    levels.push({ distance: authored ?? l.distanceOrScreenCoverage, parts: l.mesh ? [part(l.mesh)] : [] });
  }
  levels.sort((a, b) => a.distance - b.distance);
  let min = new Vector3(Infinity, Infinity, Infinity);
  let max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const m of sources) {
    const bb = m.getBoundingInfo().boundingBox;
    min = Vector3.Minimize(min, bb.minimum);
    max = Vector3.Maximize(max, bb.maximum);
  }
  const center = min.add(max).scale(0.5);
  const vertices = levels[0].parts.reduce((n, p) => n + (p.data.positions?.length ?? 0) / 3, 0);
  const mergeable = levels.every((l) => l.parts.every((p) => !!p.data.indices?.length && !!p.data.positions?.length && !p.hasVertexAlpha && opaque(p.material)));
  return { path, levels, center, radius: max.subtract(min).length() / 2, vertices, mergeable };
}
function opaque(m) {
  if (!m) return true;
  const a = m;
  return m.alpha >= 0.99 && !m.needAlphaBlending() && !a.needAlphaTesting?.() && !a.opacityTexture;
}
const materialIds = /* @__PURE__ */ new WeakMap();
let nextMaterialId = 1;
function materialId(m) {
  if (!m) return 0;
  let id = materialIds.get(m);
  if (id === void 0) materialIds.set(m, id = nextMaterialId++);
  return id;
}
function materialName(m) {
  if (!m) return "none";
  const atlas = m.metadata?.gltf?.extras?.atlas;
  return (atlas ?? m.name).replace(/[^a-z_/.-]/gi, "").slice(0, 48);
}
function sectorKey(c, size) {
  return `${Math.floor(c.x / size)}:${Math.floor(c.z / size)}`;
}
function propLoadOrder(entities, spawns) {
  const order = entities.map((_, i) => i);
  if (!spawns.length) return order;
  const near = entities.map((e) => {
    const p = e.position;
    if (!p) return Infinity;
    let best = Infinity;
    for (const s of spawns) best = Math.min(best, (p[0] - s[0]) ** 2 + (p[2] - s[2]) ** 2);
    return best;
  });
  return order.sort((a, b) => near[a] - near[b] || a - b);
}
const kept = /* @__PURE__ */ new WeakMap();
function shadowOnly(root) {
  for (const m of root.getChildMeshes(false)) {
    if (m.layerMask === 0) continue;
    kept.set(m, m.layerMask);
    m.layerMask = 0;
  }
}
function shadowOnlyEnd(root) {
  for (const m of root.getChildMeshes(false)) {
    if (m.layerMask !== 0) continue;
    const was = kept.get(m);
    if (was === void 0) continue;
    m.layerMask = was;
    kept.delete(m);
  }
}
function wantsShadowSelf(o) {
  return o.shadows && o.switchOn;
}
const MAX_DOTS = 90;
class ThrowArc {
  dot;
  bounceRing;
  area;
  dots = [];
  rings = [];
  constructor(scene) {
    const glow2 = (name, hex, alpha = 1) => {
      const m = new StandardMaterial(name, scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(hex);
      m.alpha = alpha;
      return m;
    };
    this.dot = CreateSphere("throwDot", { diameter: 0.07, segments: 4 }, scene);
    this.dot.material = glow2("throwDotMat", "#ffe27a");
    this.bounceRing = CreateTorus("throwBounce", { diameter: 0.35, thickness: 0.04, tessellation: 16 }, scene);
    this.bounceRing.material = glow2("throwBounceMat", "#ffffff");
    this.area = CreateDisc("throwArea", { radius: 1, tessellation: 40 }, scene);
    this.area.material = glow2("throwAreaMat", "#ff4a3a", 0.28);
    this.area.rotation.x = Math.PI / 2;
    for (const m of [this.dot, this.bounceRing, this.area]) m.isPickable = false;
    for (const m of [this.dot, this.bounceRing]) {
      m.scaling.setAll(0);
      m.alwaysSelectAsActiveMesh = true;
    }
    this.area.setEnabled(false);
  }
  /** Show the arc for `path`, ending in an area of `radius` metres; null hides it. */
  show(path, radius) {
    if (!path) {
      this.hide();
      return;
    }
    const step = Math.max(1, Math.ceil(path.points.length / MAX_DOTS));
    const wanted = path.points.filter((_, i) => i % step === 0 && i > 0);
    const instance = (src) => {
      const i = src.createInstance(`${src.name}I`);
      i.scaling.setAll(1);
      i.isPickable = false;
      return i;
    };
    while (this.dots.length < wanted.length) this.dots.push(instance(this.dot));
    this.dots.forEach((d, i) => {
      const p = wanted[i];
      d.setEnabled(!!p);
      if (p) d.position.set(p.x, p.y, p.z);
    });
    while (this.rings.length < path.bounces.length) this.rings.push(instance(this.bounceRing));
    this.rings.forEach((r, i) => {
      const p = path.bounces[i];
      r.setEnabled(!!p);
      if (p) r.position.set(p.x, p.y + 0.02, p.z);
    });
    this.area.setEnabled(true);
    this.area.position.set(path.end.x, path.end.y + 0.04, path.end.z);
    this.area.scaling.setAll(radius);
  }
  hide() {
    for (const d of this.dots) d.setEnabled(false);
    for (const r of this.rings) r.setEnabled(false);
    this.area.setEnabled(false);
  }
}
const textures = /* @__PURE__ */ new WeakMap();
function flashTexture(scene) {
  const cached = textures.get(scene);
  if (cached) return cached;
  const size = 128;
  const tex = new DynamicTexture("muzzleFlashTex", { width: size, height: size }, scene, true);
  const ctx = tex.getContext();
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  const glow2 = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow2.addColorStop(0, "rgba(255,255,240,1)");
  glow2.addColorStop(0.18, "rgba(255,220,120,0.95)");
  glow2.addColorStop(0.45, "rgba(255,140,40,0.45)");
  glow2.addColorStop(1, "rgba(255,90,20,0)");
  ctx.fillStyle = glow2;
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + i % 2 * 0.3;
    const len2 = c * (i % 2 ? 0.65 : 0.98);
    const w = c * 0.1;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * len2, c + Math.sin(a) * len2);
    ctx.lineTo(c + Math.cos(a + Math.PI / 2) * w, c + Math.sin(a + Math.PI / 2) * w);
    ctx.lineTo(c - Math.cos(a) * w, c - Math.sin(a) * w);
    ctx.lineTo(c + Math.cos(a - Math.PI / 2) * w, c + Math.sin(a - Math.PI / 2) * w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(c, c, c * 0.32, 0, Math.PI * 2);
  ctx.fill();
  tex.hasAlpha = true;
  tex.update();
  textures.set(scene, tex);
  return tex;
}
function createStarFlash(scene, name, size) {
  const plane = CreatePlane(name, { size }, scene);
  const mat2 = new StandardMaterial(`${name}Mat`, scene);
  mat2.diffuseTexture = flashTexture(scene);
  mat2.emissiveTexture = mat2.diffuseTexture;
  mat2.opacityTexture = mat2.diffuseTexture;
  mat2.emissiveColor = new Color3(1, 0.85, 0.6);
  mat2.disableLighting = true;
  mat2.backFaceCulling = false;
  mat2.alphaMode = Constants.ALPHA_ADD;
  plane.material = mat2;
  plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  plane.setEnabled(false);
  return plane;
}
function kickFlash(flash, scale, opacity = 1) {
  flash.scaling.setAll(scale * (0.75 + Math.random() * 0.5));
  const mat2 = flash.material;
  mat2.alpha = opacity;
  const tex = mat2.diffuseTexture;
  if (tex) tex.wAng = Math.random() * Math.PI * 2;
}
function landStyle(look, calm) {
  switch (look) {
    case "blasterBolt": {
      const splash = calm ? { hex: "#c4702e", size: 0.32, life: 0.55, rise: 0.05, glow: false } : { hex: "#b8460a", size: 0.4, life: 0.26, rise: 0.1, glow: true };
      return {
        surface: { glow: splash, sparks: calm ? 2 : 6, scorch: 2.2 },
        body: { blood: 0.4, glow: calm ? { ...splash, size: 0.26 } : { ...splash, size: 0.3 } }
      };
    }
    case "nail":
      return { surface: { round: 0.7 }, body: { blood: 0.8, glow: null } };
    case "shard":
      return { surface: { round: 0.6 }, body: { blood: 0.7, glow: null } };
    case "disc":
      return { surface: { glow: null, sparks: calm ? 3 : 6, scorch: 0 }, body: { blood: 0.9, glow: null } };
    case "arrow":
      return { surface: { round: 0.9 }, body: { blood: 1.1, glow: null } };
    case "stinger":
      return { surface: { round: 0.5 }, body: { blood: 0.6, glow: { hex: "#d8d24a", size: 0.18, life: 0.3, rise: 0.05, glow: false } } };
    case "spear":
      return { surface: { round: 1.3 }, body: { blood: 1.4, glow: null } };
    case "slime": {
      const splat = { hex: "#68d87a", size: 0.35, life: 0.45, rise: 0.05, glow: false };
      return { surface: { glow: splat, sparks: 0, scorch: 0 }, body: { blood: 0, glow: splat } };
    }
    case "frost": {
      const frost = { hex: "#cfeaff", size: 0.55, life: 0.6, rise: 0.04, glow: false };
      return { surface: { glow: frost, sparks: 0, scorch: 0 }, body: { blood: 0, glow: frost } };
    }
    default:
      return null;
  }
}
const NIGHT_CUE_LOOKS = {
  full: { inner: 0.48, color: [40, 150, 140], alpha: 0.42 },
  calm: { inner: 0.56, color: [40, 130, 125], alpha: 0.3 }
};
const NIGHT_CUE = {
  full: { rise: 1, hold: 0.35, fall: 1.4 },
  calm: { rise: 1.6, hold: 0.35, fall: 2.2 },
  /** Strength at dusk (on) and dawn (off). */
  peak: { on: 1, off: 0.6 }
};
const NIGHT_CUE_ON = 0.15;
const NIGHT_CUE_OFF = 0.05;
function nightCueVoice(look) {
  const t = lookTheme(look);
  return t === "cat" ? "cat" : t === "alien" ? "alien" : "robot";
}
const NIGHT_CUE_SOUNDS = { robot: "ui.sight.robot", cat: "ui.sight.cat", alien: "ui.sight.alien" };
const smooth$2 = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
function nightCueLevel(t, peak, calm) {
  const s = calm ? NIGHT_CUE.calm : NIGHT_CUE.full;
  if (t < 0) return 0;
  if (t < s.rise) return peak * smooth$2(t / s.rise);
  if (t < s.rise + s.hold) return peak;
  return peak * smooth$2(1 - (t - s.rise - s.hold) / s.fall);
}
class NightSightCue {
  /** Whether night sight counts as on (null before the first frame). */
  on = null;
  /** The cue's strength now (0..1). */
  level = 0;
  /** The last switch's kind and when (s, the caller's clock). */
  kind = "on";
  at = -Infinity;
  sees = null;
  update(want, sees, seconds, calm) {
    let switched = null;
    const next = this.on ? want > NIGHT_CUE_OFF : want > NIGHT_CUE_ON;
    if (this.on === null || this.sees !== sees) this.on = next;
    else if (next !== this.on) {
      this.on = next;
      switched = next ? "on" : "off";
      this.kind = switched;
      this.at = seconds;
    }
    this.sees = sees;
    this.level = nightCueLevel(seconds - this.at, NIGHT_CUE.peak[this.kind], calm);
    return switched;
  }
}
const GLIDE_SECONDS = 1.5;
const JUMP_SECONDS = 2;
const SWITCH_SECONDS = 6;
const NIGHT_SIGHT_SECONDS = { calm: 3, full: 1.5 };
const NIGHT_SIGHT_LIFT = { calm: 0.8, full: 1.1 };
function dayCycleChange(cur, next) {
  const n = next && next.minutes > 0 ? next : null;
  if (!cur) return n ? "start" : "none";
  if (!n) return "off";
  return cur.minutes === n.minutes && cur.start === n.start ? "none" : "replace";
}
class DayCycleView {
  constructor(parts, start, minutes, doc) {
    this.parts = parts;
    this.start = start;
    this.minutes = minutes;
    this.doc = doc;
    this.sunHours = this.lookHours = this.glideFrom = wrapHours(start);
    this.lights = lightsOnAt(this.sunHours);
    this.glow = this.lights ? 1 : 0;
    this.smooth = parts.smooth ?? true;
    parts.setGlow(this.glow);
    parts.holdShadows?.(true);
  }
  parts;
  start;
  minutes;
  doc;
  /** The time the sun stands at (the current step's). */
  sunHours;
  /** The time the light and sky look like (gliding to sunHours). */
  lookHours;
  step = -1;
  /** Lit windows and outdoor lamps (0-1, eased toward `lights`). */
  glow;
  /** Whether the lights are on now (from dusk to dawn). */
  lights;
  /** Night sight (0-1, eased) and whether the character you play sees in the dark. */
  nightSight = 0;
  seesInDark = false;
  /** Tests and the pictures: night sight as if the character you play did (true) or didn't (false) see in the dark. */
  testSeesInDark = null;
  /** Night sight's switch at dusk and dawn and its "eyes adjusting" cue (nightSightCue.ts; the HUD draws it). */
  sightCue = new NightSightCue();
  /** This frame's switch of night sight with the dark ('on' at dusk, 'off' at dawn), else null: the session's sound. */
  sightSwitched = null;
  /** Tests and the pictures: show the next step at once (the look, the lights, night sight), as when joining. */
  snapNext = false;
  /** A clock offset (s) tests and the pictures set: the clock reads this much later. */
  offsetSeconds = 0;
  stats = { steps: 0, stepMs: [], frameMs: [], shadowRedraws: 0 };
  /** Medium and High: the light moves every frame (DayCycleParts.smooth). */
  smooth;
  glideFrom;
  glideT = 1;
  last = 0;
  liftShown = -1;
  /** The time at a match clock (seconds since the match began), unstepped. */
  hoursAt(seconds) {
    return cycleHours(this.start, this.minutes, seconds + this.offsetSeconds);
  }
  /** Each frame: `seconds` the match clock, `now` performance.now(). */
  update(seconds, now2) {
    const dt = this.last ? Math.min(0.25, Math.max(0, (now2 - this.last) / 1e3)) : 0;
    this.last = now2;
    if (this.smooth) this.follow(seconds + this.offsetSeconds, dt);
    else this.stepped(seconds + this.offsetSeconds, dt);
    const glow2 = easeLevel(this.glow, this.lights ? 1 : 0, dt, 1 / SWITCH_SECONDS);
    if (glow2 !== this.glow) {
      this.glow = glow2;
      this.parts.setGlow(glow2);
    }
    const calm = this.parts.calm();
    const want = this.seesInDark ? darkAt(this.lookHours) : 0;
    this.nightSight = easeLevel(this.nightSight, want, dt, 1 / (calm ? NIGHT_SIGHT_SECONDS.calm : NIGHT_SIGHT_SECONDS.full));
    this.applyNightSight(calm);
    this.sightSwitched = this.sightCue.update(want, this.seesInDark, now2 / 1e3, calm);
  }
  /**
   * Medium and High: the sun, the light, the sky and the haze at the clock's time every frame; the static shadows take
   * the light's direction each DAY_SHADOW_STEP_SECONDS (and at once after a jump). A clock that jumps by more than
   * JUMP_SECONDS (a tab that slept for minutes, a test's offset) is glided to over GLIDE_SECONDS, chasing the clock.
   */
  follow(clock2, dt) {
    const t0 = performance.now();
    const hours = cycleHours(this.start, this.minutes, clock2);
    const first = this.step < 0;
    const step = cycleStep(clock2, DAY_SHADOW_STEP_SECONDS);
    const jumped = !first && Math.abs(shortWay(this.sunHours, hours)) > JUMP_SECONDS / (this.minutes * 60) * 24;
    const snap = first || this.snapNext && jumped;
    if (snap) this.snapNext = false;
    this.sunHours = hours;
    if (snap) {
      this.lookHours = this.glideFrom = hours;
      this.glideT = 1;
    } else if (jumped) {
      this.glideFrom = this.lookHours;
      this.glideT = 0;
    }
    if (this.glideT < 1) {
      this.glideT = Math.min(1, this.glideT + dt / GLIDE_SECONDS);
      const e = this.glideT * this.glideT * (3 - 2 * this.glideT);
      this.lookHours = wrapHours(this.glideFrom + shortWay(this.glideFrom, hours) * e);
    } else this.lookHours = hours;
    const sky = this.parts.setTime(this.lookHours, this.sunHours);
    if (sky) this.parts.relight(sky);
    this.lights = lightsOnAt(hours);
    const turn = first || jumped || step !== this.step;
    this.step = step;
    if (turn) {
      this.parts.sunTurned();
      this.stats.shadowRedraws++;
      this.stats.steps++;
    }
    if (snap) {
      this.glow = this.lights ? 1 : 0;
      this.parts.setGlow(this.glow);
      if (!first) this.nightSight = this.seesInDark ? darkAt(hours) : 0;
    }
    const ms = performance.now() - t0;
    push(this.stats.frameMs, ms);
    if (turn) push(this.stats.stepMs, ms);
  }
  /** Low: the sun to each step's time, the look gliding there. */
  stepped(clock2, dt) {
    const step = cycleStep(clock2);
    if (step !== this.step) this.toStep(step);
    if (this.glideT < 1) {
      const t0 = performance.now();
      this.glideT = Math.min(1, this.glideT + dt / GLIDE_SECONDS);
      const e = this.glideT * this.glideT * (3 - 2 * this.glideT);
      this.lookHours = wrapHours(this.glideFrom + shortWay(this.glideFrom, this.sunHours) * e);
      const sky = this.parts.setTime(this.lookHours, this.sunHours);
      if (sky) this.parts.relight(sky);
      push(this.stats.frameMs, performance.now() - t0);
    }
  }
  /** A new step: the sun to the step's time (one shadow redraw), the look starts gliding there. */
  toStep(step) {
    const t0 = performance.now();
    const first = this.step < 0;
    this.step = step;
    const hours = stepHours(this.start, this.minutes, step);
    if (!first && Math.abs(hours - this.sunHours) < 1e-9) return;
    this.glideFrom = this.lookHours;
    this.sunHours = hours;
    const jump = first || this.snapNext;
    this.snapNext = false;
    if (jump) {
      this.lookHours = this.glideFrom = hours;
      this.glideT = 1;
    } else this.glideT = 0;
    const sky = this.parts.setTime(this.lookHours, this.sunHours);
    if (sky) this.parts.relight(sky);
    this.parts.sunTurned();
    this.stats.shadowRedraws++;
    this.lights = lightsOnAt(hours);
    if (jump) {
      this.glow = this.lights ? 1 : 0;
      this.parts.setGlow(this.glow);
      if (!first) this.nightSight = this.seesInDark ? darkAt(hours) : 0;
    }
    this.stats.steps++;
    push(this.stats.stepMs, performance.now() - t0);
  }
  /** Night sight on the world's grade: the exposure lifted, the colours a touch cooler (never above its cap). */
  applyNightSight(calm) {
    const lift = this.nightSight * (calm ? NIGHT_SIGHT_LIFT.calm : NIGHT_SIGHT_LIFT.full);
    if (lift === this.liftShown || lift !== 0 && Math.abs(lift - this.liftShown) < 1e-4) return;
    this.liftShown = lift;
    const ip = this.parts.scene.imageProcessingConfiguration;
    setWorldExposure(ip, "night", 1 + lift);
    const c = ip.colorCurves;
    if (c) {
      c.globalHue = 160;
      c.globalDensity = Math.round(30 * this.nightSight);
    }
  }
  dispose() {
    this.parts.holdShadows?.(false);
    const ip = this.parts.scene.imageProcessingConfiguration;
    if (this.liftShown > 0) {
      setWorldExposure(ip, "night", 1);
      if (ip.colorCurves) ip.colorCurves.globalDensity = 0;
    }
  }
}
function setExposureQuietly(ip, value) {
  if (ip.exposure === value) return;
  const raw = ip;
  if (typeof raw._exposure === "number" && ip.exposure !== 1 && value !== 1) raw._exposure = value;
  else ip.exposure = value;
}
const EXPOSURE_PARTS = /* @__PURE__ */ new WeakMap();
function setWorldExposure(ip, part, lift) {
  let parts = EXPOSURE_PARTS.get(ip);
  if (!parts) EXPOSURE_PARTS.set(ip, parts = { night: 1, eye: 1 });
  parts[part] = lift;
  setExposureQuietly(ip, WORLD_GRADE.exposure * parts.night * parts.eye);
}
function shortWay(from, to) {
  return ((to - from) % 24 + 36) % 24 - 12;
}
function push(list, v2) {
  list.push(v2);
  if (list.length > 20) list.shift();
}
const EYE = {
  /** A covered surface's brightness against the open, by day (a room lit by its lamps and windows). */
  indoor: 0.3,
  /** The most the exposure is lifted: Reduce flashing off, on. */
  lift: { full: 1.45, calm: 1.25 },
  /**
   * The eye's time constants (s) toward the view's brightness: to more light (stepping out: the brightness settles) and
   * to less (a dark room opening up); Reduce flashing off, on (slower still).
   */
  toBright: { full: 0.9, calm: 1.8 },
  toDark: { full: 1.1, calm: 2.4 },
  /** And at most this many stops a second (so even a long frame never jumps). */
  maxStops: { full: 2, calm: 1 },
  /** The view's own brightness is smoothed over this long (s), so a ray's verdict never steps the picture. */
  viewSmooth: 0.25,
  /** Rays kept (one a frame), how far they look (m). */
  rays: 8,
  reach: 60,
  /** The camera moving more than this in a frame (m) is a jump: the whole view sampled again at once. */
  jump: 4,
  /** The darkest the eye reads (log2): a room never counts darker than this. */
  floor: -3
};
function adaptLevel(level, target, dt, calm) {
  if (!(dt > 0)) return level;
  const k = calm ? "calm" : "full";
  const tau = target > level ? EYE.toBright[k] : EYE.toDark[k];
  let step = (target - level) * (1 - Math.exp(-dt / tau));
  const cap = EYE.maxStops[k] * dt;
  if (step > cap) step = cap;
  else if (step < -cap) step = -cap;
  return level + step;
}
function eyeLift(level, view, calm) {
  const lift = (l) => Math.pow(2, -0.3 * Math.min(0, Math.max(EYE.floor, l)));
  const m = Math.min(lift(level), calm ? EYE.lift.calm : EYE.lift.full);
  return calm ? Math.min(m, lift(view)) : m;
}
function viewLevel(samples) {
  if (!samples.length) return 0;
  let sum = 0;
  for (const s of samples) sum += s;
  return Math.max(EYE.floor, Math.log2(Math.max(1e-3, sum / samples.length)));
}
const DIRS = [
  [0, 0, 1],
  [-0.45, 0.2, 1],
  [0.45, -0.15, 1],
  [-0.2, -0.3, 1],
  [0.25, 0.32, 1],
  [-0.55, -0.1, 1],
  [0.55, 0.12, 1],
  [0, 0.45, 1]
].map(([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
});
class EyeAdaptation {
  constructor(ip, world, perFrame = 2) {
    this.ip = ip;
    this.world = world;
    this.perFrame = perFrame;
  }
  ip;
  world;
  perFrame;
  /** The eye's level and the view's (log2, smoothed), and the lift shown (tests, the pictures). */
  level = 0;
  view = 0;
  lift = 1;
  /** Tests and the pictures: off holds the lift at 1. */
  enabled = true;
  samples = [];
  ray = 0;
  lastAt = 0;
  first = true;
  lastPos = null;
  /** Each frame, before the scene draws. */
  update(now2, camera) {
    const dt = this.lastAt ? Math.min(0.25, Math.max(0, (now2 - this.lastAt) / 1e3)) : 0;
    this.lastAt = now2;
    if (!this.enabled) {
      this.show(1);
      return;
    }
    camera.computeWorldMatrix();
    const at = camera.globalPosition;
    const jumped = this.lastPos !== null && Math.hypot(
      at.x - this.lastPos.x,
      at.y - this.lastPos.y,
      at.z - this.lastPos.z
    ) > EYE.jump;
    this.lastPos = { x: at.x, y: at.y, z: at.z };
    if (jumped) for (let i = 0; i < EYE.rays; i++) this.cast(camera);
    else for (let i = 0; i < this.perFrame; i++) this.cast(camera);
    const target = viewLevel(this.samples);
    if (jumped) this.view = target;
    if (this.first && this.samples.length >= EYE.rays) {
      this.first = false;
      this.level = this.view = target;
    }
    if (dt > 0)
      this.view += (target - this.view) * (1 - Math.exp(-dt / EYE.viewSmooth));
    const calm = this.world.calm();
    this.level = adaptLevel(this.level, this.view, dt, calm);
    this.show(
      this.first ? 1 : eyeLift(
        this.level,
        calm ? Math.max(this.view, target) : this.view,
        calm
      )
    );
  }
  /** Tests and the pictures: adapted to the view at once (the next frame's rays all cast). */
  settle(camera) {
    for (let i = 0; i < EYE.rays; i++) this.cast(camera);
    this.level = this.view = viewLevel(this.samples);
    this.first = false;
    this.show(eyeLift(this.level, this.view, this.world.calm()));
  }
  cast(camera) {
    const at = camera.globalPosition;
    const m = camera.getWorldMatrix().m;
    const [x, y, z] = DIRS[this.ray++ % DIRS.length];
    const d = {
      x: x * m[0] + y * m[4] + z * m[8],
      y: x * m[1] + y * m[5] + z * m[9],
      z: x * m[2] + y * m[6] + z * m[10]
    };
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    d.x /= l;
    d.y /= l;
    d.z /= l;
    const from = { x: at.x, y: at.y, z: at.z };
    const hit = this.world.raycast(from, d, EYE.reach);
    let bright = 1;
    if (hit) {
      const p = {
        x: from.x + d.x * (hit.dist - 0.15),
        y: from.y + d.y * (hit.dist - 0.15) + 0.2,
        z: from.z + d.z * (hit.dist - 0.15)
      };
      if (this.world.raycast(p, { x: 0, y: 1, z: 0 }, 40))
        bright = EYE.indoor + (1 - EYE.indoor) * Math.min(1, Math.max(0, this.world.dark()));
    }
    this.samples.push(bright);
    if (this.samples.length > EYE.rays) this.samples.shift();
  }
  show(lift) {
    if (Math.abs(lift - this.lift) < 1e-4 && !(lift === 1 && this.lift !== 1))
      return;
    this.lift = lift;
    setWorldExposure(this.ip, "eye", lift);
  }
  dispose() {
    setWorldExposure(this.ip, "eye", 1);
  }
}
function eyeFor(ip, world, time, quality) {
  return new EyeAdaptation(
    ip,
    {
      raycast: (from, dir, max) => world()?.raycast(from, dir, max) ?? null,
      // The day cycle's dark, else the fixed time's (night 1), else the sky's.
      dark: () => {
        const { cycle, backdrop } = time();
        return cycle ? darkAt(cycle.lookHours) : backdrop?.sun?.night ?? (backdrop?.sky?.id === "night" ? 1 : 0);
      },
      calm: reduceFlashing
    },
    quality === "low" ? 1 : 2
  );
}
const OVERDRIVE_PULSE_HZ = 0.8;
const OVERDRIVE_GLOW_LOW = 0.5;
const OVERDRIVE_GLOW_HIGH = 0.8;
const OVERDRIVE_GLOW_STEADY = 0.65;
const BASE_GLOW = 0.55;
function bodyGlowColor(pu) {
  if (pu & POWERUP_OVERDRIVE_BIT) return POWERUP_LOOKS.overdrive.color;
  if (pu & POWERUP_DAMAGE_BIT) return "#c03cff";
  if (pu & POWERUP_SPEED_BIT) return "#36d6ff";
  if (pu & POWERUP_VAMPIRE_BIT) return POWERUP_LOOKS.vampire.color;
  if (pu & POWERUP_RAPID_BIT) return POWERUP_LOOKS.rapid.color;
  return null;
}
function bodyGlowScale(pu, t, reduce) {
  if (!(pu & POWERUP_OVERDRIVE_BIT)) return BASE_GLOW;
  if (reduce) return OVERDRIVE_GLOW_STEADY;
  const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * OVERDRIVE_PULSE_HZ * t);
  return Math.round((OVERDRIVE_GLOW_LOW + (OVERDRIVE_GLOW_HIGH - OVERDRIVE_GLOW_LOW) * wave) * 20) / 20;
}
const PHANTOM_SHIMMER_HZ = 0.6;
const PHANTOM_SHIMMER = 0.04;
const PHANTOM_ALLY_SHOWN = 0.4;
function phantomShown(t, enemy, reduce) {
  if (!enemy) return PHANTOM_ALLY_SHOWN;
  if (reduce) return PHANTOM_SHOWN;
  return PHANTOM_SHOWN + PHANTOM_SHIMMER * Math.sin(2 * Math.PI * PHANTOM_SHIMMER_HZ * t);
}
function easePhantom(now2, want, dt) {
  const step = dt * 6;
  return want > now2 ? Math.min(want, now2 + step) : Math.max(want, now2 - step);
}
const HIT_KICK = {
  /** Radians of upward kick for a full hit at stopping power 1 (about 1.3 degrees), plus a floor for any hit. */
  perPower: 0.022,
  base: 2e-3,
  /** The most the kicks of several rounds add up to (radians, about 1.8 degrees). */
  max: 0.032,
  /** Sideways share of the upward kick (away from the round). */
  side: 0.5,
  /** Seconds to the peak, and the settle's time constant. */
  rise: 0.035,
  settle: 0.1,
  /** Reduce flashing: size, rise and settle. */
  calmScale: 0.55,
  calmRise: 0.09,
  calmSettle: 0.16,
  /** Gone after this long (s). */
  seconds: 0.6
};
function kickEnvelope(t, calm) {
  if (t < 0 || t >= HIT_KICK.seconds) return 0;
  const rise = calm ? HIT_KICK.calmRise : HIT_KICK.rise;
  const settle = calm ? HIT_KICK.calmSettle : HIT_KICK.settle;
  if (t < rise) {
    const u = t / rise;
    return calm ? u * u * (3 - 2 * u) : u;
  }
  return Math.exp(-(t - rise) / settle);
}
function kickAt(k, now2) {
  if (!k) return { pitch: 0, yaw: 0 };
  const e = kickEnvelope(now2 - k.t0, k.calm);
  return { pitch: k.pitch * e, yaw: k.yaw * e };
}
function addKick(prev, now2, power, side, calm, amount = 1) {
  const left = kickAt(prev, now2);
  const scale = (calm ? HIT_KICK.calmScale : 1) * Math.max(0, amount);
  const max = HIT_KICK.max * scale;
  const up = (HIT_KICK.base + HIT_KICK.perPower * Math.max(0, power)) * scale;
  const pitch = Math.min(max, left.pitch + up);
  const s = Math.max(-1, Math.min(1, side));
  const yaw = Math.max(-max * HIT_KICK.side, Math.min(max * HIT_KICK.side, left.yaw - s * up * HIT_KICK.side));
  return { pitch, yaw, t0: now2, calm };
}
const STEADY_ARC = { attack: 0.1, hold: 0.3, release: 0.35 };
const FOLLOW = 14;
const EFFECT = { effect: true };
class SteadyArcs {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  beams = /* @__PURE__ */ new Map();
  last = 0;
  /** An arc from `key` (a shooter, a turret, a stretch of fence) through `pts`, in `color`; `anchor`: it leaves this gun's muzzle. */
  hit(key, pts, color, now2 = performance.now(), anchor = null) {
    if (pts.length < 2) return;
    let beam = this.beams.get(key);
    if (!beam) {
      const c = Color3.FromHexString(color);
      const coreMat = this.material(`steadyArcCore_${key}`, Color3.Lerp(c, Color3.White(), 0.35));
      const glowMat = this.material(`steadyArcGlow_${key}`, c.scale(0.85));
      const end2 = CreateSphere(`steadyArcEnd_${key}`, { diameter: 1, segments: 8 }, this.scene);
      end2.material = glowMat;
      this.prepare(end2);
      const last = pts[pts.length - 1];
      beam = { segments: [], end: end2, endAt: new Vector3(last.x, last.y, last.z), endTo: new Vector3(last.x, last.y, last.z), last: now2, coreMat, glowMat, anchor };
      this.beams.set(key, beam);
    }
    beam.last = now2;
    beam.anchor = anchor;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      let s = beam.segments[i];
      if (!s) {
        const core = CreateCylinder(`steadyArc_${key}_${i}`, { diameter: 1, height: 1, tessellation: 6 }, this.scene);
        const glow2 = CreateCylinder(`steadyArcGlow_${key}_${i}`, { diameter: 1, height: 1, tessellation: 8 }, this.scene);
        core.material = beam.coreMat;
        glow2.material = beam.glowMat;
        this.prepare(core);
        this.prepare(glow2);
        s = { core, glow: glow2, a: new Vector3(a.x, a.y, a.z), b: new Vector3(b.x, b.y, b.z), ta: new Vector3(), tb: new Vector3(), level: 0, live: true };
        beam.segments[i] = s;
      }
      s.ta.set(a.x, a.y, a.z);
      s.tb.set(b.x, b.y, b.z);
      s.live = true;
    }
    for (let i = pts.length - 1; i < beam.segments.length; i++) beam.segments[i].live = false;
    const end = pts[pts.length - 1];
    beam.endTo.set(end.x, end.y, end.z);
  }
  /** Each frame: ends glide, beams come up, hold and fade; faded ones go. */
  update(now2 = performance.now()) {
    const dt = Math.min(0.1, Math.max(0, (now2 - (this.last || now2)) / 1e3));
    this.last = now2;
    const k = Math.min(1, dt * FOLLOW);
    for (const [key, beam] of this.beams) {
      const held = now2 - beam.last < STEADY_ARC.hold * 1e3;
      let shown = 0;
      const first = beam.segments[0];
      const muzzle = beam.anchor?.();
      if (first && muzzle) {
        first.a.set(muzzle.x, muzzle.y, muzzle.z);
        first.ta.copyFrom(first.a);
      }
      for (const s of beam.segments) {
        s.level = ease(s.level, held && s.live ? 1 : 0, dt, 1 / STEADY_ARC.attack, 1 / STEADY_ARC.release);
        s.a.addInPlace(s.ta.subtract(s.a).scaleInPlace(k));
        s.b.addInPlace(s.tb.subtract(s.b).scaleInPlace(k));
        const on = s.level > 1e-3;
        s.core.setEnabled(on);
        s.glow.setEnabled(on);
        if (!on) continue;
        shown = Math.max(shown, s.level);
        place(s.core, s.a, s.b, 0.035);
        place(s.glow, s.a, s.b, 0.16);
      }
      beam.endAt.addInPlace(beam.endTo.subtract(beam.endAt).scaleInPlace(k));
      beam.end.setEnabled(shown > 1e-3);
      beam.end.position.copyFrom(beam.endAt);
      beam.end.scaling.setAll(0.3);
      beam.coreMat.alpha = 0.9 * shown;
      beam.glowMat.alpha = 0.32 * shown;
      if (!held && shown <= 1e-3) {
        for (const s of beam.segments) {
          s.core.dispose();
          s.glow.dispose();
        }
        beam.end.dispose();
        beam.coreMat.dispose();
        beam.glowMat.dispose();
        this.beams.delete(key);
      }
    }
  }
  /** Where `key`'s beam starts as drawn now, or null (none, or faded out: tests). */
  start(key) {
    const s = this.beams.get(key)?.segments[0];
    return s && s.level > 1e-3 ? { x: s.a.x, y: s.a.y, z: s.a.z } : null;
  }
  /** Beams drawn now (tests). */
  get count() {
    return this.beams.size;
  }
  dispose() {
    for (const beam of this.beams.values()) {
      for (const s of beam.segments) {
        s.core.dispose();
        s.glow.dispose();
      }
      beam.end.dispose();
      beam.coreMat.dispose();
      beam.glowMat.dispose();
    }
    this.beams.clear();
  }
  material(name, color) {
    const m = new StandardMaterial(name, this.scene);
    m.emissiveColor = color;
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.disableLighting = true;
    m.alphaMode = Constants.ALPHA_ADD;
    m.alpha = 0;
    m.disableDepthWrite = true;
    return m;
  }
  prepare(mesh) {
    mesh.isPickable = false;
    mesh.metadata = EFFECT;
    mesh.rotationQuaternion = Quaternion.Identity();
    mesh.setEnabled(false);
  }
}
function place(mesh, a, b, width) {
  const d = b.subtract(a);
  const len2 = Math.max(0.01, d.length());
  mesh.position.copyFrom(a.add(b).scaleInPlace(0.5));
  mesh.scaling.set(width, len2, width);
  Quaternion.FromUnitVectorsToRef(Vector3.Up(), d.scaleInPlace(1 / len2), mesh.rotationQuaternion);
}
function zoomSteps(def) {
  const w = WEAPON_OPTICS[def.id];
  return w?.steps ?? (w ? OPTIC_KINDS[w.default].steps : void 0) ?? [1];
}
function stepZoom(level, wheel, steps) {
  return Math.max(0, Math.min(steps.length - 1, level + Math.sign(wheel)));
}
const freshBreath = () => ({ level: 1, spent: false, size: 1 });
function stepBreath(b, dt, wants, scoped, feel = SCOPE_FEEL) {
  const holding = scoped && wants && !b.spent;
  b.level = Math.max(0, Math.min(1, b.level + (holding ? -dt / feel.breathSeconds : dt / feel.recoverSeconds)));
  if (b.level === 0) b.spent = true;
  if (b.spent && b.level > feel.readyAt) b.spent = false;
  if (!scoped) {
    b.size = b.spent ? feel.swaySpent : 1;
    return false;
  }
  const want = holding ? feel.swayHeld : b.spent ? feel.swaySpent : 1;
  b.size = feel.settle > 0 ? want + (b.size - want) * Math.exp(-dt / feel.settle) : want;
  return holding;
}
function swayAt(t) {
  return { x: Math.sin(t * 0.9) + Math.sin(t * 2.1) * 0.3, y: Math.sin(t * 1.4) * 0.75 };
}
const EYE_BOX = {
  /** Where the shadow begins and where it is full, in glass radii from the clear picture's middle. */
  clear: 0.8,
  full: 1.08,
  normal: { turn: 1.5, kick: 2.2, sway: 0.1, decay: 0.12, smooth: 0, max: 0.5, dark: 0.94 },
  calm: { turn: 1, kick: 1.2, sway: 0.06, decay: 0.12, smooth: 0.25, max: 0.3, dark: 0.6 },
  /** Coming up to the eye: the shadow starts this far off (from below) and opens as the scope's fade comes in. */
  enter: 0.45
};
function freshEyeBox(calm = false) {
  const y = -Math.min(EYE_BOX.enter, (calm ? EYE_BOX.calm : EYE_BOX.normal).max);
  return { rx: 0, ry: y, x: 0, y };
}
function stepEyeBox(e, dt, turn, kick, fov, sway, calm) {
  const k = calm ? EYE_BOX.calm : EYE_BOX.normal;
  const f = Math.max(0.02, fov);
  const fade = Math.exp(-dt / k.decay);
  e.rx = e.rx * fade + (k.turn * turn.x - k.kick * kick.x) / f;
  e.ry = e.ry * fade + (-k.turn * turn.y + k.kick * kick.y) / f;
  const cap = (x, y) => {
    const len2 = Math.hypot(x, y);
    return len2 > k.max ? [x / len2 * k.max, y / len2 * k.max] : [x, y];
  };
  const rl = Math.hypot(e.rx, e.ry);
  if (rl > k.max * 1.5) {
    e.rx *= k.max * 1.5 / rl;
    e.ry *= k.max * 1.5 / rl;
  }
  const [wx, wy] = cap(e.rx + k.sway * sway.x, e.ry - k.sway * sway.y);
  const a = k.smooth > 0 ? 1 - Math.exp(-dt / k.smooth) : 1;
  e.x += (wx - e.x) * a;
  e.y += (wy - e.y) * a;
  return e;
}
function eyeBoxShade(r) {
  const t = Math.max(0, Math.min(1, (r - EYE_BOX.clear) / (EYE_BOX.full - EYE_BOX.clear)));
  return t * t * (3 - 2 * t);
}
const SCOPE_FADE = { normal: { out: 0.1 }, calm: { out: 0.22 } };
function stepScopeFade(level, on, dt, calm) {
  return on ? 1 : Math.max(0, level - dt / (calm ? SCOPE_FADE.calm : SCOPE_FADE.normal).out);
}
const GLINT = {
  cone: 14,
  full: 4,
  near: [18, 30],
  far: [120, 320],
  farLevel: 0.55,
  /** Its radius on screen at the hip's field of view, as the tangent of the angle it spans. */
  radius: 0.02,
  /** How far ahead of their eye, along their aim, it sits (m): at the scope's front glass. */
  ahead: 0.55,
  normal: { level: 0.85, rise: 0.15 },
  calm: { level: 0.5, rise: 0.5 },
  /** Seconds to fade away. */
  fall: 0.25
};
const smooth$1 = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
function aimDir(yaw, pitch) {
  const c = Math.cos(pitch);
  return { x: Math.sin(yaw) * c, y: Math.sin(pitch), z: Math.cos(yaw) * c };
}
function glintStrength(eye, yaw, pitch, viewer) {
  const d = { x: viewer.x - eye.x, y: viewer.y - eye.y, z: viewer.z - eye.z };
  const dist2 = Math.hypot(d.x, d.y, d.z);
  if (!(dist2 > GLINT.near[0])) return 0;
  const a = aimDir(yaw, pitch);
  const cos = (a.x * d.x + a.y * d.y + a.z * d.z) / dist2;
  const off = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  if (off >= GLINT.cone) return 0;
  const angle = 1 - smooth$1((off - GLINT.full) / (GLINT.cone - GLINT.full));
  const near = smooth$1((dist2 - GLINT.near[0]) / (GLINT.near[1] - GLINT.near[0]));
  const far = 1 - (1 - GLINT.farLevel) * smooth$1((dist2 - GLINT.far[0]) / (GLINT.far[1] - GLINT.far[0]));
  return angle * near * far;
}
function stepGlint(level, want, dt, calm) {
  const rise = calm ? GLINT.calm.rise : GLINT.normal.rise;
  return want > level ? Math.min(want, level + dt / rise) : Math.max(want, level - dt / GLINT.fall);
}
const GLINT_COLOUR = [0.8, 0.77, 0.66];
const NAME = "scopeGlint";
Effect.ShadersStore[`${NAME}VertexShader`] = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;
Effect.ShadersStore[`${NAME}FragmentShader`] = `
precision highp float;
varying vec2 vUv;
uniform float level;
uniform vec3 colour;
void main() {
  float r = length(vUv);
  float core = 1.0 - smoothstep(0.08, 0.62, r);
  float ring = smoothstep(0.35, 0.65, r) * (1.0 - smoothstep(0.72, 1.0, r)) * 0.35;
  float a = level * (core + ring * (1.0 - core));
  if (a < 0.004) discard;
  gl_FragColor = vec4(colour * core * level, a);
}`;
class ScopeGlints {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  glints = /* @__PURE__ */ new Map();
  material = null;
  levels = /* @__PURE__ */ new WeakMap();
  /** How many glints are drawn now, and the brightest one's level (tests, the flicker check). */
  get shown() {
    let level = 0;
    for (const g of this.glints.values()) level = Math.max(level, g.level);
    return { count: this.glints.size, level };
  }
  mat() {
    if (this.material) return this.material;
    const m = new ShaderMaterial(NAME, this.scene, { vertex: NAME, fragment: NAME }, { attributes: ["position", "uv"], uniforms: ["worldViewProjection", "level", "colour"], needAlphaBlending: true });
    m.alphaMode = Constants.ALPHA_PREMULTIPLIED;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.fogEnabled = false;
    m.setVector3("colour", { x: GLINT_COLOUR[0], y: GLINT_COLOUR[1], z: GLINT_COLOUR[2] });
    m.onBindObservable.add((mesh) => m.getEffect()?.setFloat("level", this.levels.get(mesh) ?? 0));
    return this.material = m;
  }
  /**
   * A frame: `sources` the players who seem to be aiming a sniper scope, `viewer` your eye (the camera), `fov` the
   * camera's field of view now (a glint grows a little through your own scope, not as much as the zoom).
   */
  update(dt, viewer, fov, sources) {
    const calm = reduceFlashing();
    const top = calm ? GLINT.calm.level : GLINT.normal.level;
    const seen = /* @__PURE__ */ new Set();
    for (const s of sources) {
      const want = glintStrength(s.eye, s.yaw, s.pitch, viewer) * top;
      let g = this.glints.get(s.slot);
      if (!g && want <= 0) continue;
      if (!g) {
        const mesh = CreatePlane(`${NAME}_${s.slot}`, { size: 2 }, this.scene);
        mesh.material = this.mat();
        mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
        mesh.isPickable = false;
        mesh.alwaysSelectAsActiveMesh = true;
        this.glints.set(s.slot, g = { mesh, level: 0 });
      }
      seen.add(s.slot);
      g.level = stepGlint(g.level, want, dt, calm);
      this.place(g.mesh, s, viewer, fov);
      this.levels.set(g.mesh, g.level);
    }
    for (const [slot, g] of this.glints) {
      if (!seen.has(slot)) g.level = stepGlint(g.level, 0, dt, calm);
      this.levels.set(g.mesh, g.level);
      if (g.level <= 0) {
        g.mesh.dispose();
        this.glints.delete(slot);
      }
    }
  }
  place(mesh, s, viewer, fov) {
    const a = aimDir(s.yaw, s.pitch);
    const p = { x: s.eye.x + a.x * GLINT.ahead, y: s.eye.y + a.y * GLINT.ahead, z: s.eye.z + a.z * GLINT.ahead };
    const d = { x: viewer.x - p.x, y: viewer.y - p.y, z: viewer.z - p.z };
    const dist2 = Math.max(1e-3, Math.hypot(d.x, d.y, d.z));
    const pull = Math.min(0.25, dist2 * 0.5) / dist2;
    mesh.position.set(p.x + d.x * pull, p.y + d.y * pull, p.z + d.z * pull);
    const zoom = Math.tan(HIP_FOV / 2) / Math.tan(Math.max(0.02, fov) / 2);
    mesh.scaling.setAll(dist2 * GLINT.radius / Math.sqrt(Math.max(1, zoom)));
  }
  dispose() {
    for (const g of this.glints.values()) g.mesh.dispose();
    this.glints.clear();
    this.material?.dispose();
    this.material = null;
  }
}
const KEEP_MS = 300;
const RANGE = 70;
const LOOT_FAR = 2.5;
const NEAR = 4;
const VIEW_RADIUS = 2;
const RANK_IN_VIEW = [0, 1, 2];
const RANK_OUT_OF_VIEW = [3, 4, 5];
const HOLD = 0.8;
const VIEW_HOLD = 1500;
const LOOT_SHARE = 0.5;
class LastingFx {
  constructor(vfx) {
    this.vfx = vfx;
  }
  vfx;
  wants = /* @__PURE__ */ new Map();
  live = /* @__PURE__ */ new Map();
  /** When `update` last ran (ms). */
  updated = 0;
  /** When each drawn effect was last in view (ms): VIEW_HOLD. */
  inViewAt = /* @__PURE__ */ new Map();
  /** Effects drawn before: one coming back (after losing its place) starts prefilled, already burning or smoking. */
  before = /* @__PURE__ */ new Set();
  /** Asked for since the last `update`, not drawn yet: whether it gets a place isn't known until then (`pending`). */
  fresh = /* @__PURE__ */ new Set();
  /** Ask for the effect `key` (`fire.zone` …) under `id` (one per thing) at `at` this frame. */
  want(id, key, at, place2 = {}) {
    const w = this.wants.get(id);
    if (w) {
      w.key = key;
      w.at = at;
      w.place = place2;
      w.seen = performance.now();
    } else {
      this.wants.set(id, { id, key, at, place: place2, seen: performance.now() });
      if (!this.live.has(id)) this.fresh.add(id);
    }
  }
  /**
   * Whether `id` was asked for since the last `update` and isn't drawn yet: its place is handed out at the next one. An
   * owner whose plain look leaves something behind (a burning vehicle's black smoke puffs, each rising for seconds)
   * waits that frame out: drawing it on the first frame, before the effect started, left one hard-edged dark puff
   * rising over the pack's smoke column, read as a dark oval in the sky.
   */
  pending(id) {
    return this.fresh.has(id) && !this.live.has(id);
  }
  /** Whether `id`'s effect is drawn now (else its owner's plain look should show). */
  drawn(id) {
    const l = this.live.get(id);
    return !!l && !l.h.done;
  }
  /**
   * Draw the nearest wanted effects, stop the rest. `inView` (the camera's frustum: a spot and a radius in metres)
   * ranks what the camera can't see after everything it can: a flame trap behind the camera or off to the side no
   * longer takes a pad's, a portal's or a pickup's place on Low (4 places). Without it everything counts as seen.
   */
  update(cam, inView2) {
    const now2 = performance.now();
    for (const [id, w] of this.wants) {
      if (now2 - w.seen > KEEP_MS && w.seen < this.updated) {
        this.wants.delete(id);
        this.inViewAt.delete(id);
        this.before.delete(id);
      }
    }
    this.updated = now2;
    this.fresh.clear();
    const order = [...this.wants.values()].map((w) => ({ w, d: Math.hypot(w.at.x - cam.x, w.at.y - cam.y, w.at.z - cam.z) })).filter((x) => x.d <= Math.min(RANGE, x.w.place.range ?? RANGE)).map((x) => {
      const ref = lastingFx(x.w.key);
      const tier = ref?.decor ? 2 : ref?.fixture ? 1 : 0;
      const live = this.live.has(x.w.id);
      let seen = !inView2 || x.d <= NEAR || inView2(x.w.at, VIEW_RADIUS * (x.w.place.size ?? 1));
      if (seen) this.inViewAt.set(x.w.id, now2);
      else if (live && now2 - (this.inViewAt.get(x.w.id) ?? -Infinity) < VIEW_HOLD) seen = true;
      const d = (x.w.key.startsWith("loot.") ? x.d * LOOT_FAR : x.d) * (live ? HOLD : 1);
      return { ...x, d, tier: seen ? RANK_IN_VIEW[tier] : RANK_OUT_OF_VIEW[tier] };
    }).sort((a, b) => a.tier - b.tier || a.d - b.d);
    const room = this.vfx.loopRoom + this.live.size;
    const lootRoom = Math.floor(room * LOOT_SHARE);
    const keep = /* @__PURE__ */ new Set();
    let loot = 0;
    for (const { w } of order) {
      if (keep.size >= room) break;
      if (w.key.startsWith("loot.") && loot++ >= lootRoom) continue;
      keep.add(w);
    }
    for (const [id, l] of this.live) {
      const w = this.wants.get(id);
      if (!w || !keep.has(w) || l.h.done || l.fx !== w.key || l.steady !== !!w.place.steady || l.slow !== (w.place.slow ?? 1) || l.tint !== (w.place.tint ?? "")) {
        l.h.stop();
        this.live.delete(id);
      }
    }
    for (const { w } of order) {
      if (!keep.has(w)) continue;
      const ref = lastingFx(w.key);
      if (!ref) continue;
      const at = new Vector3(w.at.x, w.at.y, w.at.z);
      const place2 = { scale: ref.scale * (w.place.size ?? 1), ...w.place.up ? { up: new Vector3(w.place.up.x, w.place.up.y, w.place.up.z) } : {}, ...w.place.yaw ? { yaw: w.place.yaw } : {} };
      const colour = w.place.tint ?? ref.tint;
      const tint = colour ? { tint: colour } : {};
      const id = w.id;
      let l = this.live.get(id);
      if (!l) {
        const steady = !!w.place.steady;
        const prefill = w.place.prefill || this.before.has(id);
        const h = this.vfx.start(ref.pack, ref.effect, at, { ...place2, ...tint, ...ref.skip ? { skip: ref.skip } : {}, ...steady ? { steady } : {}, ...w.place.slow !== void 0 ? { slow: w.place.slow } : {}, ...prefill ? { prefill: true } : {}, ...w.place.stretch ? { stretch: w.place.stretch } : {} });
        if (!h) continue;
        this.live.set(id, l = { h, fx: w.key, steady, tint: w.place.tint ?? "", slow: w.place.slow ?? 1 });
        this.before.add(id);
      } else l.h.move(at, place2);
      l.h.setLevel(w.place.level ?? 1);
    }
  }
  /** How many are drawn (tests and the performance report). */
  get count() {
    return this.live.size;
  }
  dispose() {
    for (const l of this.live.values()) l.h.stop();
    this.live.clear();
    this.wants.clear();
  }
}
const ASK_RANGE = 75;
class PropFlames {
  /** `enabled` false (low graphics): no pack flames, the models' own flames only. */
  constructor(lasting, enabled) {
    this.lasting = lasting;
    this.enabled = enabled;
  }
  lasting;
  enabled;
  entries = [];
  add(entityId, root, flame, scale, moving) {
    this.entries.push({
      id: `prop:${entityId}`,
      key: `flame.${flame.fx}`,
      root,
      local: new Vector3(flame.at[0], flame.at[1], flame.at[2]),
      size: flame.size * scale,
      smoke: (flame.smoke ?? 0) * scale,
      moving,
      world: null,
      hide: flame.hide ?? [],
      plain: null,
      plainShown: true
    });
  }
  get size() {
    return this.entries.length;
  }
  /** Ask for the flames near the camera (before LastingFx.update). */
  want(cam) {
    if (!this.enabled) return;
    for (const e of this.entries) {
      if (!e.root.isEnabled(false)) continue;
      const at = this.flamePoint(e);
      const dx = at.x - cam.x;
      const dy = at.y - cam.y;
      const dz = at.z - cam.z;
      if (dx * dx + dy * dy + dz * dz > ASK_RANGE * ASK_RANGE) continue;
      this.lasting.want(e.id, e.key, at, { size: e.size });
      if (e.smoke) this.lasting.want(`${e.id}:smoke`, "smoke.wreck", at, { size: e.smoke });
    }
  }
  /** Show each model's own flame where its pack flame isn't drawn (after LastingFx.update). */
  show() {
    for (const e of this.entries) {
      if (!e.hide.length) continue;
      const shown = !this.lasting.drawn(e.id);
      if (shown === e.plainShown && e.plain) continue;
      const plain = this.plainOf(e);
      if (!plain) continue;
      for (const m of plain) m.setEnabled(shown);
      e.plainShown = shown;
    }
  }
  flamePoint(e) {
    if (e.world && !e.moving) return e.world;
    const w = Vector3.TransformCoordinates(e.local, e.root.computeWorldMatrix(true));
    e.world = { x: w.x, y: w.y, z: w.z };
    return e.world;
  }
  /** The model's meshes drawn with one of the `hide` materials (null until the model is in). */
  plainOf(e) {
    if (e.plain) return e.plain;
    const meshes = e.root.getChildMeshes(false);
    if (!meshes.length) return null;
    e.plain = meshes.filter((m) => !!m.material && e.hide.some((h) => m.material.name === h || m.material.name.startsWith(`${h}_#`)));
    return e.plain;
  }
  dispose() {
    this.entries.length = 0;
  }
}
const SAME_HOLE_M = 0.3;
const KEEP_S = 6;
const ANSWER_S = 2;
const PAIR_TICKS = 30;
function landed(r, hole) {
  r.landed = true;
  r.hole = hole;
}
const v = (t) => ({ x: t[0], y: t[1], z: t[2] });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function shotStops(ev) {
  const flying = new Set(ev.fl ?? []);
  return ev.to.map((t, i) => flying.has(i) ? { kind: "flying" } : (ev.hit[i] ?? null) !== null ? { kind: "body" } : { kind: "surface", at: v(t) });
}
class OwnRounds {
  constructor(holes) {
    this.holes = holes;
  }
  holes;
  shots = [];
  /** Rounds kept, slid, dropped, and surfaces drawn from the match's word (tests and the e2e flow). */
  tally = { kept: 0, slid: 0, dropped: 0, drawn: 0 };
  /** You fired: one record per round drawn (`ends`), under the input that fired it and its trigger (SHOT_TRIGGER). */
  fired(seq, trigger, ends, now2) {
    this.expire(now2);
    const rounds = ends.map((end) => ({ end: { ...end }, landed: false, hole: null, dropped: false, settled: false }));
    this.shots.push({ seq, trigger, at: now2, rounds });
    return rounds;
  }
  /**
   * The match's `shot` event for a shot of yours: returns the surfaces to draw (ones no round of yours reached; all
   * of them for a shot this page never drew), or null with no `q` (the caller draws as before).
   */
  shot(seq, trigger, stops, marks, now2) {
    this.expire(now2);
    if (seq === void 0) return null;
    const open = this.shots.filter((s) => s.answered === void 0 && s.trigger === trigger && Math.abs(s.seq - seq) <= PAIR_TICKS);
    const shot = open.find((s) => s.seq === seq) ?? open.filter((s) => s.seq < seq).pop() ?? open.find((s) => s.seq > seq);
    const surfaces = [...marks];
    stops.forEach((s) => {
      if (s.kind === "surface") surfaces.push(s.at);
    });
    if (!shot) {
      this.tally.drawn += surfaces.length;
      return surfaces;
    }
    shot.answered = seq;
    for (const s of this.shots) if (s.answered === void 0 && s.trigger === trigger && s.seq < shot.seq) this.unanswered(s);
    const draw2 = this.settle(shot.rounds, surfaces);
    shot.rounds.forEach((r, i) => {
      if (r.settled) return;
      if (stops[i]?.kind === "flying") return;
      this.drop(r);
    });
    return draw2;
  }
  /** The match's `impact` event for a round of yours that was still flying: the surfaces to draw (null: no `q`). */
  impact(seq, stop, marks, now2) {
    this.expire(now2);
    if (seq === void 0) return null;
    const waiting = this.shots.filter((s) => s.answered === seq).flatMap((s) => s.rounds.filter((r) => !r.settled));
    const surfaces = [...marks];
    if (stop.kind === "surface") surfaces.push(stop.at);
    if (!waiting.length) {
      this.tally.drawn += surfaces.length;
      return surfaces;
    }
    const draw2 = this.settle(waiting, surfaces);
    if (!waiting.some((r) => r.settled)) {
      const end = stop.kind === "surface" ? stop.at : null;
      const r = end ? waiting.reduce((a, b) => dist(b.end, end) < dist(a.end, end) ? b : a) : waiting[0];
      this.drop(r);
    }
    return draw2;
  }
  /** Pair the match's surfaces with your rounds' ends (nearest first); returns the surfaces no round reached. */
  settle(rounds, surfaces) {
    const draw2 = [];
    for (const at of surfaces) {
      let best = null;
      let bestD = SAME_HOLE_M;
      for (const r of rounds) {
        if (r.settled) continue;
        const d = dist(r.end, at);
        if (d <= bestD) {
          best = r;
          bestD = d;
        }
      }
      if (!best) {
        draw2.push(at);
        this.tally.drawn++;
        continue;
      }
      best.settled = true;
      this.tally.kept++;
      if (bestD > 5e-3 && best.landed && best.hole && this.holes.moveHole(best.hole, { x: at.x - best.end.x, y: at.y - best.end.y, z: at.z - best.end.z })) this.tally.slid++;
    }
    return draw2;
  }
  drop(r) {
    r.settled = true;
    r.dropped = true;
    this.tally.dropped++;
    if (r.hole) {
      this.holes.removeHole(r.hole);
      r.hole = null;
    }
  }
  /** A shot the match never fired: its rounds drop (their holes go, or they land with nothing). */
  unanswered(s) {
    s.answered = -1;
    for (const r of s.rounds) if (!r.settled) this.drop(r);
  }
  /** Shots unanswered past ANSWER_S were never fired by the match; answered ones still waiting on a round are forgotten after KEEP_S. */
  expire(now2) {
    for (const s of this.shots) if (s.answered === void 0 && now2 - s.at > ANSWER_S * 1e3) this.unanswered(s);
    if (this.shots.length && now2 - this.shots[0].at > KEEP_S * 1e3) this.shots = this.shots.filter((s) => now2 - s.at <= KEEP_S * 1e3);
  }
  /** Shots waiting for the match's word (tests; `now` ages the unanswered ones first). */
  waitingAt(now2) {
    this.expire(now2);
    return this.waiting;
  }
  get waiting() {
    return this.shots.filter((s) => s.rounds.some((r) => !r.settled)).length;
  }
}
const BLAST_HAZE = { reach: 1.6, seconds: 1.6, max: 0.3, calmRise: 0.8 };
function blastHazeDepth(eye, blasts, now2) {
  let deep = 0;
  for (const b of blasts) {
    const life = (now2 - b.born) / (BLAST_HAZE.seconds * 1e3);
    if (life < 0 || life >= 1) continue;
    const thin = life < 0.5 ? 1 : 1 - (life - 0.5) * 2;
    const d = Math.hypot(eye.x - b.x, eye.y - b.y, eye.z - b.z) / b.radius;
    deep = Math.max(deep, Math.max(0, Math.min(1, (1 - d) * 2)) * thin * BLAST_HAZE.max);
  }
  return deep;
}
class PickupBatch {
  constructor(scene) {
    this.scene = scene;
  }
  scene;
  batches = /* @__PURE__ */ new Map();
  disposed = false;
  waiting = [];
  /**
   * Swap every GPU instance under `node` (its own children's too) for a slot in its source's batch, at the next
   * `update`: a model's loader callback measures and places it first (a pickup gun's size is read from its meshes).
   */
  adopt(node) {
    if (!this.disposed) this.waiting.push(node);
  }
  take(node) {
    for (const m of node.getChildMeshes(false)) {
      if (!(m instanceof InstancedMesh)) continue;
      const stand = new TransformNode(m.name, this.scene);
      stand.parent = m.parent;
      stand.position.copyFrom(m.position);
      if (m.rotationQuaternion) stand.rotationQuaternion = m.rotationQuaternion.clone();
      else stand.rotation.copyFrom(m.rotation);
      stand.scaling.copyFrom(m.scaling);
      const b = this.batchOf(m.sourceMesh);
      b.slots.push(stand);
      b.dirty = true;
      m.dispose(false, false);
    }
  }
  batchOf(source) {
    let b = this.batches.get(source);
    if (!b || b.mesh.isDisposed()) {
      const mesh = source.clone(`pickupBatch_${this.batches.size}_${source.name}`, null, true, false);
      mesh.parent = null;
      mesh.position.setAll(0);
      mesh.rotationQuaternion = null;
      mesh.rotation.setAll(0);
      mesh.scaling.setAll(1);
      mesh.unfreezeWorldMatrix();
      mesh.computeWorldMatrix(true);
      mesh.freezeWorldMatrix();
      mesh.isPickable = false;
      mesh.setEnabled(true);
      mesh.metadata = { ...mesh.metadata, smallCaster: true, pickupBatch: true };
      mesh.thinInstanceSetBuffer("matrix", new Float32Array(16), 16, false);
      mesh.thinInstanceCount = 0;
      b = { mesh, slots: [], matrices: new Float32Array(16), dirty: true };
      this.batches.set(source, b);
    }
    return b;
  }
  /** Copy every slot's place into its batch (once a frame, after the pickups have moved). */
  update() {
    for (const node of this.waiting.splice(0)) if (!node.isDisposed()) this.take(node);
    for (const b of this.batches.values()) {
      if (b.mesh.isDisposed()) continue;
      const before = b.slots.length;
      b.slots = b.slots.filter((n2) => !n2.isDisposed());
      const n = b.slots.length;
      if (n !== before) b.dirty = true;
      if (b.matrices.length < Math.max(1, n) * 16) {
        b.matrices = new Float32Array(Math.max(4, n * 2) * 16);
        b.dirty = true;
      }
      for (let i = 0; i < n; i++) {
        const node = b.slots[i];
        if (node.isEnabled()) node.computeWorldMatrix(true).copyToArray(b.matrices, i * 16);
        else b.matrices.fill(0, i * 16, i * 16 + 16);
      }
      if (b.dirty) {
        b.mesh.thinInstanceSetBuffer("matrix", b.matrices, 16, false);
        b.dirty = false;
      } else b.mesh.thinInstanceBufferUpdated("matrix");
      b.mesh.thinInstanceCount = n;
      b.mesh.setEnabled(n > 0);
      if (n) b.mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }
  /** Batch meshes and the pickup parts they draw (tests and the perf probe). */
  stats() {
    let meshes = 0;
    let parts = 0;
    for (const b of this.batches.values()) {
      if (b.mesh.isDisposed()) continue;
      meshes++;
      parts += b.slots.filter((s) => !s.isDisposed()).length;
    }
    return { meshes, parts };
  }
  /** Whether a node under `root` is a slot drawn now (tests: a pickup's gun has arrived). */
  draws(root, part = "") {
    for (const b of this.batches.values()) {
      if (b.mesh.isDisposed() || !b.mesh.getTotalVertices()) continue;
      for (const s of b.slots) if (!s.isDisposed() && s.name.startsWith(`${root.name}${part}`) && s.isDescendantOf(root) && s.isEnabled()) return true;
    }
    return false;
  }
  dispose() {
    this.disposed = true;
    this.waiting.length = 0;
    for (const b of this.batches.values()) b.mesh.dispose(false, false);
    this.batches.clear();
  }
}
const ownGlow = /* @__PURE__ */ new WeakSet();
function setGlow(mat2, color) {
  if (mat2.emissiveColor.equals(color)) return;
  if (ownGlow.has(mat2) && perfOn("glowinplace")) mat2.emissiveColor.copyFrom(color);
  else {
    mat2.emissiveColor = color.clone();
    ownGlow.add(mat2);
  }
}
const STATUS_FX_RANGE = 40;
const STATUS_FX_MAX = 3;
const STATUS_FX = {
  level: 0.8,
  calmLevel: 0.65,
  rise: 3,
  calmRise: 0.8,
  calmSlow: 0.5
};
function statusFxKind(bits) {
  if (bits & STATUS_FROZEN) return "chill";
  if (bits & STATUS_BURN) return "burn";
  if (bits & STATUS_POISON) return "poison";
  if (bits & STATUS_SLOW) return "slow";
  if (bits & STATUS_CHILL) return "chill";
  return null;
}
function plainStatus(bits, worn) {
  if (!worn) return bits;
  if (bits & STATUS_FROZEN) return STATUS_FROZEN;
  const kind = statusFxKind(bits);
  return kind === "poison" ? STATUS_POISON : kind === "slow" ? STATUS_SLOW : 0;
}
function statusFxLevel(level, drawn, dt, calm) {
  if (!drawn) return 0;
  return ease(level, calm ? STATUS_FX.calmLevel : STATUS_FX.level, dt, calm ? STATUS_FX.calmRise : STATUS_FX.rise, 4);
}
class StatusFx {
  constructor(lasting) {
    this.lasting = lasting;
  }
  lasting;
  asks = [];
  levels = /* @__PURE__ */ new Map();
  last = 0;
  /** A live character (not your own) with status `bits`, standing at `feet`, `size` times the usual height, as seen from `cam`. */
  ask(slot, bits, feet, size, cam) {
    const kind = statusFxKind(bits);
    if (!kind) return;
    const d2 = (feet.x - cam.x) ** 2 + (feet.y - cam.y) ** 2 + (feet.z - cam.z) ** 2;
    if (d2 > STATUS_FX_RANGE ** 2) return;
    this.asks.push({ slot, kind, at: { x: feet.x, y: feet.y + 0.95 * size, z: feet.z }, size, d2 });
  }
  /** Whether `slot`'s aura is drawn now (else its plain shell shows). */
  worn(slot) {
    return this.lasting.drawn(`status:${slot}`);
  }
  /** Ask for the nearest characters' auras this frame (`now` in ms; `calm`: Reduce flashing on). */
  flush(now2, calm) {
    const dt = this.last ? Math.min(0.1, Math.max(0, (now2 - this.last) / 1e3)) : 0;
    this.last = now2;
    const near = this.asks.sort((a, b) => a.d2 - b.d2).slice(0, STATUS_FX_MAX);
    this.asks = [];
    const seen = /* @__PURE__ */ new Set();
    for (const a of near) {
      seen.add(a.slot);
      const id = `status:${a.slot}`;
      const level = statusFxLevel(this.levels.get(a.slot) ?? 0, this.lasting.drawn(id), dt, calm);
      this.levels.set(a.slot, level);
      this.lasting.want(id, `status.${a.kind}`, a.at, { size: a.size, level, range: STATUS_FX_RANGE, prefill: true, ...calm ? { slow: STATUS_FX.calmSlow } : {} });
    }
    for (const slot of this.levels.keys()) if (!seen.has(slot)) this.levels.delete(slot);
  }
}
Effect.ShadersStore.heightFogFragmentShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D depthSampler;
uniform mat4 invViewProj;
uniform vec3 camPos;
uniform vec3 camForward;
uniform vec3 fogColor;
uniform float density;
uniform float baseY;
uniform float falloff;
uniform float maxFog;
void main(void) {
  vec4 color = texture2D(textureSampler, vUV);
  float viewZ = texture2D(depthSampler, vUV).r;
  vec4 far = invViewProj * vec4(vUV * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(far.xyz / far.w - camPos);
  // Nothing drawn here (the sky): fog it as if the ground went on a long way, so the horizon blends.
  float dist = viewZ > 5000.0 || viewZ <= 0.0 ? 600.0 : viewZ / max(dot(dir, camForward), 0.05);
  float dy = dir.y * dist;
  float k = falloff * dy;
  float along = abs(k) > 1e-4 ? (1.0 - exp(-k)) / k : 1.0;
  float amount = density * exp(-falloff * (camPos.y - baseY)) * dist * along;
  float f = clamp(1.0 - exp(-amount), 0.0, maxFog);
  gl_FragColor = vec4(mix(color.rgb, fogColor, f), color.a);
}`;
const PREPASS_DEPTH = 5;
function prePass(scene) {
  return scene.prePassRenderer ?? null;
}
function prePassDepth(scene) {
  const pp = prePass(scene);
  if (!pp?.enabled) return null;
  const i = pp.getIndex(PREPASS_DEPTH);
  return i >= 0 ? pp.getRenderTarget()?.textures?.[i] ?? null : null;
}
const SUNNY = /* @__PURE__ */ new Set(["clear", "cloudy", "sunrise", "sunset", "dusk", "misty", "snowy"]);
const OCCLUDER_RADIUS = 2;
const OCCLUDER_REFRESH_MS = 2e3;
const SUN_DIAMETER = 36;
const SUN_DISTANCE = 900;
const SUN_CONE = 2 * (SUN_DIAMETER / 2) / SUN_DISTANCE + 0.01;
const SUN_CONE_TAN = Math.tan(SUN_CONE);
const SUN_CONE_COS = Math.cos(SUN_CONE);
function coversSun(m, eye, toSun) {
  const b = m.getBoundingInfo().boundingSphere;
  const c = b.centerWorld;
  const r = b.radiusWorld;
  const vx = c.x - eye.x;
  const vy = c.y - eye.y;
  const vz = c.z - eye.z;
  const t = vx * toSun.x + vy * toSun.y + vz * toSun.z;
  if (t < -r) return false;
  const off = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - t * t));
  return off <= Math.max(t, 0) * SUN_CONE_TAN + r / SUN_CONE_COS;
}
const SUN_VIEW_MARGIN = 0.35;
function sunInView(camera, toSun) {
  const engine = camera.getEngine();
  const aspect = engine.getAspectRatio(camera);
  const vertical = camera.fovMode === 0 ? camera.fov : 2 * Math.atan(Math.tan(camera.fov / 2) / Math.max(aspect, 1e-3));
  const t = Math.tan(vertical / 2);
  const corner = Math.atan(t * Math.sqrt(1 + aspect * aspect));
  const forward = camera.getDirection(Vector3.Forward());
  const cos = Vector3.Dot(forward, toSun) / Math.max(forward.length(), 1e-6);
  return Math.acos(Math.max(-1, Math.min(1, cos))) <= corner + SUN_VIEW_MARGIN;
}
class SkyEffects {
  constructor(scene, camera, quality) {
    this.scene = scene;
    this.camera = camera;
    this.quality = quality;
  }
  scene;
  camera;
  quality;
  fog = null;
  depth = null;
  rays = null;
  observer = null;
  /** The mist's colour (the sky's horizon; the day cycle moves it) and how thick it is. */
  mistColor = new Color3();
  mist = 0;
  /** The sun's disc (high's shafts): its material, to colour as the day cycle moves. */
  discMat = null;
  /**
   * `cycle`: the match's day cycle is on (game/dayCycleView.ts): on High the shafts are made whatever the sky starts
   * as, and retime turns them up and down with the sun.
   */
  apply(doc, backdrop, sky, cycle = false) {
    this.dispose();
    if (this.quality === "low") return;
    const mist = backdrop.mist ?? 0;
    this.mist = 0;
    this.mistColor.copyFrom(Color3.FromHexString(sky.horizon));
    if (mist > 0 && sky.id !== "space") {
      this.mist = mist;
      if (this.quality === "high") this.addFog(doc, mist, this.mistColor);
      else this.foldMist(mist, this.mistColor.clone());
    }
    if (this.quality === "high" && sky.id !== "space" && (cycle || SUNNY.has(sky.id) && sky.light.elevation < 75)) {
      this.addRays(sky);
      if (cycle) this.retime(sky, true);
    }
  }
  /**
   * The day cycle moved the sky: the mist takes the new horizon's colour (Medium's mist goes back on the haze the
   * backdrop just set afresh), and the shafts show only while a low sun shines (as apply chooses them), in its colour.
   * `refold`: the backdrop set the haze afresh (each step), so Medium's mist is added again.
   */
  retime(sky, refold) {
    if (this.quality === "low") return;
    this.mistColor.copyFrom(Color3.FromHexString(sky.horizon));
    if (this.quality !== "high" && this.mist > 0 && refold) this.foldMist(this.mist, this.mistColor.clone());
    if (this.rays && this.discMat) {
      const shines = SUNNY.has(sky.id) && sky.light.elevation < 75;
      this.rays.exposure = shines ? 0.2 * Math.min(1, sky.light.sun / 0.6) : 0;
      this.discMat.emissiveColor = Color3.FromHexString(sky.light.sunColor);
      this.rays.mesh.setEnabled(shines);
    }
  }
  dispose() {
    this.fog?.dispose(this.camera);
    if (this.rays) {
      this.rays.mesh.material?.dispose();
      this.rays.mesh.dispose();
      this.rays.dispose(this.camera);
    }
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    if (this.depth) this.scene.disableDepthRenderer(this.camera);
    this.fog = this.rays = this.depth = null;
    this.discMat = null;
    this.observer = null;
  }
  /**
   * Medium: the mist thickens the scene's own distance fog, worked out in each material as it draws.
   * The height fog needs the scene's depth, and drawing that took a second pass over the whole scene
   * every frame (hundreds of draw calls in a city map).
   */
  foldMist(mist, color) {
    if (this.scene.fogMode !== 2 || this.scene.fogDensity === 0) {
      this.scene.fogMode = 2;
      this.scene.fogColor = color;
      this.scene.fogDensity = 0;
    }
    this.scene.fogDensity += mist * 6e-3;
  }
  addFog(doc, mist, color) {
    const shared = perfOn("fogprepass") && !!prePass(this.scene);
    if (!shared) this.wholeDepth();
    const t = doc.terrain;
    const baseY = t ? t.baseY + [...t.heights].sort((a, b) => a - b)[Math.floor(t.heights.length * 0.2)] / 100 : 0;
    const fog = new PostProcess("heightFog", "heightFog", ["invViewProj", "camPos", "camForward", "fogColor", "density", "baseY", "falloff", "maxFog"], ["depthSampler"], 1, this.camera);
    const inv = new Matrix();
    fog.onApply = (effect) => {
      this.camera.getTransformationMatrix().invertToRef(inv);
      const depth = (this.depth ? null : prePassDepth(this.scene)) ?? this.wholeDepth().getDepthMap();
      effect.setTexture("depthSampler", depth);
      effect.setMatrix("invViewProj", inv);
      effect.setVector3("camPos", this.camera.globalPosition);
      effect.setVector3("camForward", this.camera.getDirection(Vector3.Forward()));
      effect.setColor3("fogColor", color);
      effect.setFloat("density", 15e-4 + mist * 0.011);
      effect.setFloat("baseY", baseY);
      effect.setFloat("falloff", 0.32 - mist * 0.16);
      effect.setFloat("maxFog", 0.35 + mist * 0.35);
    };
    this.fog = fog;
  }
  /** The scene's depth map of the whole view (made on first use; water shares it and leaves it whole). */
  wholeDepth() {
    if (!this.depth) {
      this.depth = this.scene.enableDepthRenderer(this.camera, false, true, Texture.NEAREST_SAMPLINGMODE, true);
      markWholeSceneDepth(this.depth);
    }
    return this.depth;
  }
  addRays(sky) {
    const sun = this.scene.getLightByName("sun");
    if (!sun) return;
    const disc = CreateSphere("sunDisc", { diameter: 1, segments: 12 }, this.scene);
    disc.scaling.setAll(SUN_DIAMETER);
    disc.isPickable = false;
    const mat2 = new StandardMaterial("sunDiscMat", this.scene);
    mat2.disableLighting = true;
    mat2.emissiveColor = Color3.FromHexString(sky.light.sunColor);
    disc.material = mat2;
    this.discMat = mat2;
    const rays = new VolumetricLightScatteringPostProcess("sunRays", { postProcessRatio: 1, passRatio: 0.5 }, this.camera, disc, 64, Texture.BILINEAR_SAMPLINGMODE, this.scene.getEngine(), false, this.scene);
    rays.exposure = 0.2;
    rays.decay = 0.965;
    rays.weight = 0.5;
    rays.density = 0.9;
    const pass = rays.getPass();
    const scene = this.scene;
    const camera = this.camera;
    let occluders = [disc];
    const near = [disc];
    const sunOnly = [disc];
    const toSun = new Vector3();
    let inView2 = true;
    let nearFrame = -1;
    pass.getCustomRenderList = () => {
      if (!inView2) return sunOnly;
      const frame = scene.getFrameId();
      if (frame === nearFrame) return near;
      nearFrame = frame;
      near.length = 1;
      const p = camera.globalPosition;
      for (const m of occluders) if (m !== disc && !m.isDisposed() && coversSun(m, p, toSun)) near.push(m);
      return near;
    };
    const collect = () => {
      const list = [disc];
      for (const m of scene.meshes) {
        if (m === disc || !m.isEnabled() || m.renderingGroupId !== 0 || m.metadata?.effect) continue;
        if (m.getBoundingInfo().boundingSphere.radiusWorld >= OCCLUDER_RADIUS) list.push(m);
      }
      occluders = list;
      pass.renderList = list;
    };
    let next = 0;
    this.observer = scene.onBeforeRenderObservable.add(() => {
      sun.direction.normalizeToRef(toSun).scaleInPlace(-1);
      disc.position.copyFrom(camera.globalPosition).addInPlace(toSun.scale(SUN_DISTANCE));
      const now2 = performance.now();
      if (now2 >= next) {
        next = now2 + OCCLUDER_REFRESH_MS;
        collect();
      }
      inView2 = sunInView(camera, toSun);
    });
    this.rays = rays;
  }
}
const losses = [];
let lostAt = 0;
let restoredAt = 0;
const now = () => performance.now();
function noteContextLost() {
  losses.push({ at: Date.now() });
  lostAt = now();
}
function noteContextRestored() {
  const l = losses[losses.length - 1];
  restoredAt = now();
  if (l) l.back = Math.round(restoredAt - lostAt);
}
function noteBodiesBack(missing = 0) {
  const l = losses[losses.length - 1];
  if (l && l.bodies === void 0) {
    l.bodies = Math.round(now() - restoredAt);
    l.missing = missing;
  }
}
function contextLossCount() {
  return losses.length;
}
const clock = (t) => new Date(t).toISOString().slice(11, 19);
const sec = (ms) => `${(ms / 1e3).toFixed(1)} s`;
function contextLossLine() {
  if (!losses.length) return "WebGL context not lost";
  const each = losses.map((l) => {
    const parts = [`at ${clock(l.at)} UTC`];
    parts.push(l.back === void 0 ? "not back yet" : `back after ${sec(l.back)}`);
    if (l.back !== void 0) parts.push(l.bodies === void 0 ? "characters still coming back" : l.missing ? `${l.missing} characters still undrawn after ${sec(l.bodies)}` : `characters drawn again after ${sec(l.bodies)}`);
    return parts.join(", ");
  });
  return `WebGL context lost ${losses.length} time${losses.length === 1 ? "" : "s"}: ${each.join("; ")}`;
}
function bodyDrawable(anim) {
  const root = anim.ch?.root;
  if (!root) return true;
  for (const m of root.getChildMeshes(false)) {
    if (!m.isEnabled() || !m.isVisible || !m.material || m.getTotalVertices() === 0) continue;
    for (const t of m.material.getActiveTextures()) if (!t.isReady()) return false;
  }
  return true;
}
const CHARACTER_TEXTURE_FAR = 1024;
const SHARP_IN = 12;
const SHARP_OUT = 20;
const SAME_MIPS = 6.5;
const SAME_MIPS_HEIGHT = 1440;
function sameMips(renderHeight) {
  return SAME_MIPS * Math.max(1, renderHeight / SAME_MIPS_HEIGHT);
}
const MAX_SHARP = 8;
const SHARP_LINGER_MS = 15e3;
function levelsToDrop(sizes) {
  let k = 0;
  while (k < sizes.length - 1 && Math.max(sizes[k].width, sizes[k].height) > CHARACTER_TEXTURE_FAR) k++;
  return k;
}
function wantsSharp(effectiveDistance, own, sharpNow, same = SAME_MIPS) {
  if (own) return true;
  const into = Math.max(SHARP_IN, same + 4);
  return effectiveDistance < (sharpNow ? into + (SHARP_OUT - SHARP_IN) : into);
}
function swapShows(effectiveDistance, drawn, fresh, same = SAME_MIPS) {
  return drawn && !fresh && effectiveDistance < same;
}
function imageSource(url) {
  const m = /^data:(.*)#image(\d+)$/.exec(url);
  if (!m || !/\/characters\/[^/]+\.glb/.test(m[1])) return null;
  return { file: m[1], image: Number(m[2]) };
}
function glbImage(buf, image) {
  const dv = new DataView(buf);
  if (buf.byteLength < 20 || dv.getUint32(0, true) !== 1179937895) return null;
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const img = json.images?.[image];
  if (!img || img.bufferView === void 0 || img.mimeType !== "image/ktx2") return null;
  const view = json.bufferViews?.[img.bufferView];
  if (!view) return null;
  const bin = 20 + jsonLen + 8;
  return new Uint8Array(buf.slice(bin + (view.byteOffset ?? 0), bin + (view.byteOffset ?? 0) + view.byteLength));
}
const capped = /* @__PURE__ */ new Map();
let matches = 0;
let installed$1 = false;
function installCap() {
  if (installed$1) return;
  installed$1 = true;
  const proto = KhronosTextureContainer2.prototype;
  const create = proto._createTexture;
  proto._createTexture = function(data, tex, ...rest) {
    const url = tex?.url ?? "";
    if (matches > 0 && data.mipmaps.length > 1 && imageSource(url)) {
      const k = levelsToDrop(data.mipmaps);
      if (k > 0) {
        data.mipmaps = data.mipmaps.slice(k);
        capped.set(tex, url);
      }
    }
    return create.call(this, data, tex, ...rest);
  };
}
class CharacterTextures {
  constructor(scene, allowSharp) {
    this.scene = scene;
    this.allowSharp = allowSharp;
    installCap();
    matches++;
    globalThis.__charTexturesMgr = this;
    globalThis.__charTextures = () => ({ capped: capped.size, sharp: [...this.sharps.values()].filter((s) => s.hi).length, bodiesSharp: [...this.bodies.values()].filter((b) => b.sharp).length, ...this.stats });
  }
  scene;
  allowSharp;
  sharps = /* @__PURE__ */ new Map();
  bodies = /* @__PURE__ */ new Map();
  disposed = false;
  /** For the perf tools: sharp maps on the card, bodies sharp, swaps made and held back. */
  stats = { swaps: 0, held: 0, loads: 0, failed: 0 };
  /**
   * Each frame: `bodies` are the characters this frame (any order), `zoom` the view's magnification (1 unzoomed),
   * `renderHeight` the picture's height in pixels.
   */
  update(bodies, eye, zoom, renderHeight = SAME_MIPS_HEIGHT) {
    if (this.disposed) return;
    const now2 = performance.now();
    const k = Math.max(1, zoom);
    const allow = this.allowSharp();
    const same = sameMips(renderHeight);
    const ranked = [];
    for (const v2 of bodies) {
      const p = v2.root.getAbsolutePosition();
      ranked.push({ v: v2, d: Math.hypot(p.x - eye.x, p.z - eye.z) / k });
    }
    ranked.sort((a, b) => a.v.own === b.v.own ? a.d - b.d : a.v.own ? -1 : 1);
    const wanted = /* @__PURE__ */ new Set();
    const seen = /* @__PURE__ */ new Set();
    for (const { v: v2, d } of ranked) {
      seen.add(v2.root);
      let b = this.bodies.get(v2.root);
      if (!b) {
        b = { wrappers: wrappersOf(v2.meshes), sharp: false, shown: false };
        this.bodies.set(v2.root, b);
      }
      const fresh = !b.shown;
      if (v2.drawn) b.shown = true;
      let want = allow && wantsSharp(d, v2.own, b.sharp, same);
      if (want) {
        for (const w of b.wrappers) {
          const low = lowOf(w, this.sharps);
          if (!low) continue;
          if (!wanted.has(low) && wanted.size >= MAX_SHARP && !v2.own) want = false;
        }
      }
      if (want) for (const w of b.wrappers) {
        const low = lowOf(w, this.sharps);
        if (low) wanted.add(low);
      }
      if (want === b.sharp) continue;
      if (swapShows(d, v2.drawn, fresh, same)) {
        this.stats.held++;
        continue;
      }
      if (want) {
        let ready = true;
        for (const w of b.wrappers) {
          const low = lowOf(w, this.sharps);
          if (!low) continue;
          const s = this.sharp(low);
          if (!s.ready) ready = false;
        }
        if (!ready) continue;
        for (const w of b.wrappers) {
          const low = lowOf(w, this.sharps);
          const s = low ? this.sharps.get(low) : void 0;
          if (s?.hi && !s.failed) point(w, s.hi), s.users++;
        }
        b.sharp = true;
      } else this.dull(b);
      this.stats.swaps++;
    }
    for (const [root, b] of this.bodies) {
      if (seen.has(root)) continue;
      if (root.isDisposed()) {
        if (b.sharp) for (const w of b.wrappers) this.release(w, false);
        this.bodies.delete(root);
        continue;
      }
      const p = root.getAbsolutePosition();
      if (b.sharp && !wantsSharp(Math.hypot(p.x - eye.x, p.z - eye.z) / k, false, true, same)) this.dull(b);
      if (!b.sharp) this.bodies.delete(root);
    }
    for (const [low, s] of this.sharps) {
      if (s.users > 0 || wanted.has(low)) {
        s.idleSince = now2;
        continue;
      }
      if (now2 - s.idleSince > SHARP_LINGER_MS) {
        s.tex?.dispose();
        this.sharps.delete(low);
      }
    }
  }
  /** A body's maps back to their 1024 copies. */
  dull(b) {
    for (const w of b.wrappers) this.release(w, true);
    b.sharp = false;
  }
  /** A wrapper pointing at a sharp copy: back to its low copy (`repoint`) or only counted out (the wrapper is gone). */
  release(w, repoint) {
    for (const s of this.sharps.values()) {
      if (!s.hi || w._texture !== s.hi) continue;
      if (repoint) point(w, s.low);
      s.users = Math.max(0, s.users - 1);
      return;
    }
  }
  /** The sharp copy of a capped map (starts loading it). */
  sharp(low) {
    let s = this.sharps.get(low);
    if (s) return s;
    s = { low, tex: null, hi: null, ready: false, failed: false, users: 0, idleSince: performance.now() };
    this.sharps.set(low, s);
    const src = imageSource(capped.get(low) ?? "");
    const entry = s;
    if (!src) {
      entry.failed = entry.ready = true;
      return s;
    }
    this.stats.loads++;
    void fetch(src.file).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))).then((buf) => {
      const bytes = glbImage(buf, src.image);
      if (!bytes) throw new Error("no image");
      if (this.disposed || this.sharps.get(low) !== entry) return;
      const low_ = low;
      const tex = new Texture(null, this.scene, {
        noMipmap: false,
        invertY: false,
        samplingMode: low_.samplingMode,
        mimeType: "image/ktx2",
        useSRGBBuffer: !!low_._useSRGBBuffer,
        onLoad: () => {
          if (this.sharps.get(low) !== entry) return;
          entry.hi = tex.getInternalTexture();
          entry.ready = true;
        },
        onError: () => {
          entry.failed = entry.ready = true;
          this.stats.failed++;
        }
      });
      tex.wrapU = Texture.WRAP_ADDRESSMODE;
      entry.tex = tex;
      tex.updateURL(`${capped.get(low)}#sharp`, bytes);
    }).catch(() => {
      entry.failed = entry.ready = true;
      this.stats.failed++;
    });
    return s;
  }
  /**
   * Tools (tools/perf/chartex-check.mjs): a body's maps put on their sharp (or 1024) copies at once, whatever its
   * distance; resolves once done (false: the body has no capped map, or its sharp copy failed).
   */
  async swapForTool(meshes, sharp) {
    const wrappers = wrappersOf(meshes);
    let any = false;
    for (const w of wrappers) {
      const low = lowOf(w, this.sharps);
      if (!low) continue;
      const s = this.sharp(low);
      while (!s.ready) await new Promise((r) => setTimeout(r, 50));
      if (!s.hi) return false;
      point(w, sharp ? s.hi : s.low);
      any = true;
    }
    return any;
  }
  /** The match is over: every body back to its own copies is not needed (they go with the scene); free the sharp ones. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    matches = Math.max(0, matches - 1);
    for (const s of this.sharps.values()) s.tex?.dispose();
    this.sharps.clear();
    this.bodies.clear();
    if (matches === 0) capped.clear();
    const g = globalThis;
    if (g.__charTexturesMgr === this) {
      delete g.__charTexturesMgr;
      delete g.__charTextures;
    }
  }
}
function wrappersOf(meshes) {
  const out = /* @__PURE__ */ new Set();
  const add2 = (m) => {
    const t = m?.albedoTexture;
    if (t) out.add(t);
  };
  for (const mesh of meshes) {
    const mat2 = mesh.material;
    if (mat2 instanceof MultiMaterial) for (const s of mat2.subMaterials) add2(s);
    else add2(mat2);
  }
  return [...out];
}
function lowOf(w, sharps) {
  const t = w._texture;
  if (!t) return null;
  if (capped.has(t)) return t;
  for (const s of sharps.values()) if (s.hi === t) return s.low;
  return null;
}
function point(w, to) {
  const x = w;
  const from = x._texture;
  if (from === to) return;
  to.incrementReferences();
  x._texture = to;
  from?.dispose();
}
const BODY_POOL_PER_LOOK = 2;
const BODY_POOL_SMALL = 16;
const BODY_POOL_BIG = 32;
function bodyPoolTotal(players, on = perfOn("bodypool")) {
  const probe = globalThis.__bodyPoolTotal;
  if (on && typeof probe === "number" && probe > 0) return Math.floor(probe);
  if (!on) return BODY_POOL_SMALL;
  return Math.max(BODY_POOL_SMALL, Math.min(BODY_POOL_BIG, Math.ceil(players / 2)));
}
const bodyPoolStats = { built: 0, reused: 0, kept: 0, evicted: 0, refused: 0, size: BODY_POOL_SMALL };
globalThis.__bodyPool = bodyPoolStats;
async function sliced(items, fn, budgetMs = 8, stop = () => false, maxSlices = 10) {
  const least = Math.ceil(items.length / maxSlices);
  let t0 = performance.now();
  let inSlice = 0;
  for (let i = 0; i < items.length; i++) {
    if (stop()) return;
    fn(items[i]);
    inSlice++;
    if (i < items.length - 1 && inSlice >= least && performance.now() - t0 >= budgetMs) {
      await nextFrame();
      t0 = performance.now();
      inSlice = 0;
    }
  }
}
function nextFrame() {
  return new Promise((done) => {
    const timer = setTimeout(done, 50);
    if (typeof requestAnimationFrame === "undefined") return;
    requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(done, 0);
    });
  });
}
class FrameSpread {
  constructor(budgetMs, drainFrames = 20, clock2 = () => performance.now()) {
    this.budgetMs = budgetMs;
    this.drainFrames = drainFrames;
    this.clock = clock2;
  }
  budgetMs;
  drainFrames;
  clock;
  steps = [];
  head = 0;
  /** Steps waiting. */
  get size() {
    return this.steps.length - this.head;
  }
  /** Queue steps, to run in this order after everything queued before them. */
  push(...steps) {
    this.steps.push(...steps);
  }
  /** This frame's share: steps until the budget is used, at least its share of the queue. Returns how many ran. */
  run() {
    if (!this.size) return 0;
    const t0 = this.clock();
    const least = Math.ceil(this.size / this.drainFrames);
    let ran = 0;
    do {
      this.next();
      ran++;
    } while (this.size && (ran < least || this.clock() - t0 < this.budgetMs));
    this.compact();
    return ran;
  }
  /** Everything at once (the view is going: nothing may be left waiting). */
  flush() {
    while (this.size) this.next();
    this.compact();
  }
  next() {
    const step = this.steps[this.head];
    this.head++;
    step();
  }
  compact() {
    if (!this.size) {
      this.steps.length = 0;
      this.head = 0;
    } else if (this.head > 64) {
      this.steps.splice(0, this.head);
      this.head = 0;
    }
  }
}
let installed = false;
const animated = /* @__PURE__ */ new WeakSet();
const tracked = /* @__PURE__ */ new WeakSet();
function installAnimationPatches() {
  if (installed) return;
  installed = true;
  const proto = Animatable.prototype;
  const stop = proto.stop;
  proto.stop = function(animationName, targetMask, useGlobalSplice = false, skipOnAnimationEnd = false) {
    if (useGlobalSplice && !animationName && !targetMask) {
      const runtime = this._runtimeAnimations;
      if (!runtime.length) return;
      for (let i = 0; i < runtime.length; i++) runtime[i].dispose();
      runtime.length = 0;
      if (!skipOnAnimationEnd) this._raiseOnAnimationEnd();
      return;
    }
    return stop.call(this, animationName, targetMask, useGlobalSplice, skipOnAnimationEnd);
  };
  const append = proto.appendAnimations;
  proto.appendAnimations = function(target, animations) {
    if (target && typeof target === "object") animated.add(target);
    return append.call(this, target, animations);
  };
  const sceneProto = Scene.prototype;
  const stopAnimation = sceneProto.stopAnimation;
  sceneProto.stopAnimation = function(target, animationName, targetMask) {
    if (tracked.has(this) && target && typeof target === "object" && !animated.has(target)) return;
    return stopAnimation.call(this, target, animationName, targetMask);
  };
}
function trackAnimatedTargets(scene) {
  if (installed) tracked.add(scene);
}
function selectLiveCandidates(scene) {
  const list = [];
  const view = { data: list, length: 0 };
  let frame = -1;
  const original = scene.getActiveMeshCandidates;
  scene.getActiveMeshCandidates = () => {
    const f = scene.getFrameId();
    if (f !== frame) {
      frame = f;
      const all = scene.meshes;
      let n = 0;
      for (let i = 0; i < all.length; i++) {
        const m = all[i];
        const flags = m._nodeDataStorage;
        if (flags ? !flags._isEnabled || !flags._isParentEnabled : !m.isEnabled()) continue;
        if (m.layerMask === 0 && m.isWorldMatrixFrozen) continue;
        list[n++] = m;
      }
      list.length = n;
      view.length = n;
    }
    return view;
  };
  return () => {
    scene.getActiveMeshCandidates = original;
  };
}
const SETTLE_FRAMES = 120;
const FREEZE_EVERY = 60;
function freezeStaticMaterials(scene, isStatic) {
  const born = /* @__PURE__ */ new WeakMap();
  const frozen = /* @__PURE__ */ new Set();
  const added = scene.onNewMeshAddedObservable.add((m) => {
    born.set(m, scene.getFrameId());
    const mat2 = m.material;
    if (mat2 && frozen.has(mat2)) {
      mat2.unfreeze();
      frozen.delete(mat2);
    }
  });
  const tick = scene.onAfterRenderObservable.add(() => {
    const frame = scene.getFrameId();
    if (frame % FREEZE_EVERY !== 0) return;
    const ok = /* @__PURE__ */ new Map();
    for (const m of scene.meshes) {
      const mat2 = m.material;
      if (!mat2 || mat2.isFrozen) continue;
      const kind = mat2.getClassName();
      const fine = (kind === "StandardMaterial" || kind === "PBRMaterial") && isStatic(m) && frame - (born.get(m) ?? -Infinity) > SETTLE_FRAMES;
      ok.set(mat2, (ok.get(mat2) ?? true) && fine);
    }
    for (const [mat2, fine] of ok) {
      if (!fine) continue;
      mat2.freeze();
      frozen.add(mat2);
    }
  });
  return () => {
    added.remove();
    tick.remove();
    for (const m of frozen) m.unfreeze();
    frozen.clear();
  };
}
const FIT_Z = -0.08;
function fitFirstPersonArms(ch, parent) {
  const head = ch.joints.get("Head");
  head?.computeWorldMatrix(true);
  const headY = head ? head.getAbsolutePosition().y : PLAYER.eyeHeight;
  const scale = PLAYER.height / (headY + 0.2);
  ch.root.parent = parent;
  ch.root.scaling.setAll(scale);
  ch.root.position.set(0, -(headY + 0.07) * scale, FIT_Z);
}
const LONG_MELEE_GRIP = 0.2;
const POLE_REACH = 1.2;
const POLE_SUPPORT_AHEAD = 0.3;
const SWING_SECONDS = 0.5;
function turnTo(along2, side) {
  const z = new Vector3(...along2).normalize();
  const s = new Vector3(...side);
  const x = s.subtract(z.scale(Vector3.Dot(s, z))).normalize();
  const e = Quaternion.RotationQuaternionFromAxis(x, Vector3.Cross(z, x), z).toEulerAngles();
  return { pitch: e.x, yaw: e.y, roll: e.z };
}
const BLADE_UPRIGHT = [-0.2, 1, 0.1];
const BLADE_REST = { at: 0, hand: [0.3, -0.26, 0.45], ...turnTo(BLADE_UPRIGHT, [Math.sin(0.55), 0, Math.cos(0.55)]) };
const BLADE_SWING = [
  BLADE_REST,
  { at: 0.2, hand: [0.3, -0.24, 0.36], ...turnTo([0.15, 0.75, -0.65], [0.3, 0, 1]) },
  { at: 0.5, hand: [-0.04, -0.27, 0.46], ...turnTo([-0.85, -0.3, 0.45], [0, -0.6, 1]) },
  { ...BLADE_REST, at: 1 }
];
const BLADE_DRAW = { at: 0, hand: [0.3, -0.6, 0.36], ...turnTo([0.3, 0.5, -0.8], [0, 0, 1]) };
const POLE_REST = { at: 0, hand: [0.24, -0.19, 0.31], pitch: -0.08, yaw: -0.18, roll: 0 };
const POLE_SWING = [
  POLE_REST,
  { at: 0.25, hand: [0.27, -0.21, 0.22], pitch: -0.11, yaw: -0.15, roll: 0.05 },
  { at: 0.5, hand: [0.18, -0.19, 0.56], pitch: -0.03, yaw: -0.2, roll: 0 },
  { ...POLE_REST, at: 1 }
];
const POLE_DRAW = { at: 0, hand: [0.24, -0.5, 0.3], pitch: -0.6, yaw: 0.2, roll: 0.1 };
const GUN_REST = { at: 0, hand: [0.26, -0.26, 0.44], ...turnTo([-0.12, 0.85, 0.5], [1, 0, 0]) };
const GUN_SWING = [
  GUN_REST,
  { at: 0.25, hand: [0.24, -0.2, 0.36], ...turnTo([0.05, 0.9, -0.3], [1, 0, 0]) },
  { at: 0.5, hand: [0.06, -0.3, 0.5], ...turnTo([-0.2, -0.15, 1], [1, 0, 0]) },
  { ...GUN_REST, at: 1 }
];
function gunFirst(def) {
  return !!def.alt?.first;
}
function edgeAlongY(size) {
  return size.y > size.x;
}
function isLongMelee(def) {
  return !!def && def.kind === "melee" && -def.view.hold.grip[2] >= LONG_MELEE_GRIP;
}
function isPolearm(def, tipZ) {
  return tipZ !== void 0 && tipZ - def.view.hold.grip[2] > POLE_REACH;
}
function firstPersonHold(def, tipZ, _rearZ, edgeY = false) {
  const hold = def.view.hold;
  if (!isLongMelee(def)) return hold;
  if (!isPolearm(def, tipZ) && !gunFirst(def)) return { style: "melee", grip: hold.grip, ...edgeY ? { edge: "y" } : {} };
  const g = hold.grip;
  const support = [g[0], g[1], g[2] + POLE_SUPPORT_AHEAD];
  return { style: "long", grip: g, support };
}
function swingSeconds(def) {
  return Math.max(0.25, Math.min(SWING_SECONDS, def.fireIntervalTicks / TICK_RATE * 0.85));
}
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function blend(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const e = Quaternion.Slerp(Quaternion.RotationYawPitchRoll(a.yaw, a.pitch, a.roll), Quaternion.RotationYawPitchRoll(b.yaw, b.pitch, b.roll), t).toEulerAngles();
  return {
    at: lerp(a.at, b.at, t),
    hand: [lerp(a.hand[0], b.hand[0], t), lerp(a.hand[1], b.hand[1], t), lerp(a.hand[2], b.hand[2], t)],
    pitch: e.x,
    yaw: e.y,
    roll: e.z
  };
}
function along(keys, u) {
  const v2 = Math.max(0, Math.min(1, u));
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (v2 <= b.at) return blend(a, b, smooth((v2 - a.at) / Math.max(1e-6, b.at - a.at)));
  }
  return keys[keys.length - 1];
}
function meleePlacement(def, o = {}) {
  const pole = isPolearm(def, o.tipZ);
  const gun = !pole && gunFirst(def);
  let key = o.swing === null || o.swing === void 0 ? pole ? POLE_REST : gun ? GUN_REST : BLADE_REST : along(pole ? POLE_SWING : gun ? GUN_SWING : BLADE_SWING, o.swing);
  if (o.raise) key = blend(key, pole ? POLE_DRAW : BLADE_DRAW, smooth(Math.max(0, Math.min(1, o.raise))));
  if (o.edgeY && !pole && !gun) key = edgeOnY(key);
  if (o.level) key = blend(key, { ...key, pitch: 0, yaw: 0, roll: 0 }, Math.max(0, Math.min(1, o.level)));
  return placeByGrip(def.view.hold.grip, key);
}
function edgeOnY(key) {
  const q2 = Quaternion.RotationYawPitchRoll(key.yaw, key.pitch, key.roll).multiply(Quaternion.RotationAxis(Vector3.Forward(), -Math.PI / 2));
  const e = q2.toEulerAngles();
  return { ...key, pitch: e.x, yaw: e.y, roll: e.z };
}
function placeByGrip(grip, key) {
  const rot = Quaternion.RotationYawPitchRoll(key.yaw, key.pitch, key.roll);
  const g = new Vector3(grip[0], grip[1], grip[2]).applyRotationQuaternion(rot);
  return { x: key.hand[0] - g.x, y: key.hand[1] - g.y, z: key.hand[2] - g.z, pitch: key.pitch, yaw: key.yaw, roll: key.roll };
}
const FP_NECK_BACK = 0.1;
const FP_NECK_DROP = 0.17;
const FP_HEAD_TIP = 0.75;
const FP_HEAD_TIP_MAX = 0.9;
const PIN_ACROSS = 1.6;
const PIN_UP = 0.08;
const FOREARM = /^(lowerarm|hand|index|middle|ring|pinky|thumb)_/;
class FirstPersonBodyRig {
  constructor(scene, ch, anim, holder) {
    this.anim = anim;
    this.holder = holder;
    this.neck = ch.joints.get("neck_01") ?? ch.joints.get("Head");
    this.headSize = 0.24;
    this.forearms = forearmMeshes(ch);
    this.headless = this.neck ? cutHead(ch, this.neck) : { hidden: [], cuts: [], shrink: true };
    for (const m of this.headless.hidden) m.setEnabled(false);
    const ball = CreateSphere(`${ch.root.name}_fpHead`, { diameter: 1, segments: 6 }, scene);
    const mat2 = new StandardMaterial(`${ch.root.name}_fpHeadMat`, scene);
    mat2.disableColorWrite = true;
    mat2.disableDepthWrite = true;
    ball.material = mat2;
    ball.isPickable = false;
    ball.scaling.set(this.headSize * 0.8, this.headSize, this.headSize * 0.9);
    this.headShadow = ball;
    anim.setFirstPerson({ place: () => this.place(), shrinkHead: this.headless.shrink });
  }
  anim;
  holder;
  /** Where the feet go this frame (world), before the neck is pinned under the eye. */
  base = new Vector3();
  /** Facing (radians, the game's yaw). */
  yaw = 0;
  /** The camera's position (world) and pitch (radians, the game's: + looks up). */
  eye = new Vector3();
  pitch = 0;
  forearms;
  /** The head taken off (cutHead): meshes not drawn while seen from inside, and the headless copies drawn instead (the ball casts the head's shadow). */
  headless;
  headShadow;
  neck;
  headSize;
  enabled = true;
  /** What is drawn of the body in place of its own meshes (the headless copies), for measuring where it is drawn. */
  get drawnMeshes() {
    return this.headless.cuts;
  }
  /** The head's stand-in for shadows. */
  get shadowMesh() {
    return this.headShadow;
  }
  /** Show it (or not: arms-only first person, third person, dead). */
  setEnabled(on) {
    if (on === this.enabled) return;
    this.enabled = on;
    for (const m of this.forearms) m.setEnabled(on);
    for (const m of this.headless.cuts) m.setEnabled(on);
    this.headShadow.setEnabled(on);
  }
  /** After the clips and the aim: move the body (a little) so the base of its neck is just behind and below the eye. */
  place() {
    const h = this.holder;
    h.position.copyFrom(this.base);
    h.rotation.y = this.yaw;
    const neck = this.neck;
    if (!neck) return;
    refreshDown(neck, h);
    const at = neck.getAbsolutePosition();
    const look = Math.max(0, Math.min(Math.PI / 2, -this.pitch));
    const tip = Math.min(FP_HEAD_TIP_MAX, Math.max(0, this.pitch) * FP_HEAD_TIP);
    const back = look > 0 ? FP_NECK_BACK * Math.cos(look) + FP_NECK_DROP * Math.sin(look) : FP_NECK_BACK * Math.cos(tip) - FP_NECK_DROP * Math.sin(tip);
    const drop = FP_NECK_DROP * Math.cos(tip) + FP_NECK_BACK * Math.sin(tip);
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const clamp = (v2, lo, hi) => Math.max(lo, Math.min(hi, v2));
    const dx = clamp(this.eye.x - fx * back - at.x, -PIN_ACROSS, PIN_ACROSS);
    const dz = clamp(this.eye.z - fz * back - at.z, -PIN_ACROSS, PIN_ACROSS);
    const dy = clamp(this.eye.y - drop - at.y, -0.25, PIN_UP);
    this.headShadow.position.set(at.x + dx, at.y + dy + this.headSize * 0.7, at.z + dz);
    this.headShadow.rotation.y = this.yaw;
    h.position.set(h.position.x + dx, h.position.y + dy, h.position.z + dz);
    h.computeWorldMatrix(true);
    for (const n of h.getDescendants(false)) if (n instanceof TransformNode && !(n instanceof AbstractMesh)) n.computeWorldMatrix(true);
  }
  dispose() {
    this.anim.setFirstPerson(null);
    for (const m of this.forearms) m.dispose();
    for (const m of this.headless.cuts) m.dispose();
    for (const m of this.headless.hidden) if (!m.isDisposed()) m.setEnabled(true);
    this.headShadow.material?.dispose();
    this.headShadow.dispose();
  }
}
function fitFirstPersonBody(ch, holder) {
  ch.root.parent = holder;
  ch.root.rotation.y = 0;
  const { min, max } = ch.root.getHierarchyBoundingVectors(true);
  const h = max.y - min.y;
  if (h > 0.5) ch.root.scaling.scaleInPlace(PLAYER.height * ch.root.scaling.y / h);
}
function refreshDown(node, top) {
  const chain = [];
  for (let n = node; n; n = n.parent) {
    chain.push(n);
    if (n === top) break;
  }
  for (let i = chain.length - 1; i >= 0; i--) chain[i].computeWorldMatrix(true);
}
function boneShares(m, on) {
  const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if (!bi || !bw || !m.skeleton) return null;
  const bix = m.getVerticesData(VertexBuffer.MatricesIndicesExtraKind);
  const bwx = m.getVerticesData(VertexBuffer.MatricesWeightsExtraKind);
  const pick = m.skeleton.bones.map((b) => on(b.getTransformNode(), b.getTransformNode()?.name ?? b.name));
  const n = m.getTotalVertices();
  const share = new Float32Array(n);
  for (let v2 = 0; v2 < n; v2++) {
    let w = 0;
    for (let k = 0; k < 4; k++) {
      if (pick[bi[v2 * 4 + k]]) w += bw[v2 * 4 + k];
      if (bix && bwx && pick[bix[v2 * 4 + k]]) w += bwx[v2 * 4 + k];
    }
    share[v2] = w;
  }
  return share;
}
function copyTriangles(m, kept2, suffix) {
  const vd = VertexData.ExtractFromMesh(m, false, true);
  vd.indices = kept2;
  const fm = new Mesh(`${m.name}_${suffix}`, m.getScene());
  vd.applyToMesh(fm);
  fm.parent = m.parent;
  fm.position.copyFrom(m.position);
  if (m.rotationQuaternion) fm.rotationQuaternion = m.rotationQuaternion.clone();
  else fm.rotation.copyFrom(m.rotation);
  fm.scaling.copyFrom(m.scaling);
  fm.skeleton = m.skeleton;
  fm.numBoneInfluencers = m.numBoneInfluencers;
  fm.material = m.material;
  fm.sideOrientation = m.sideOrientation;
  fm.hasVertexAlpha = m.hasVertexAlpha;
  fm.useVertexColors = m.useVertexColors;
  fm.receiveShadows = m.receiveShadows;
  fm.isPickable = false;
  fm.alwaysSelectAsActiveMesh = true;
  fm.renderingGroupId = m.renderingGroupId;
  return fm;
}
const usable = (m) => m instanceof Mesh && !m.isDisposed() && !m.isBlocked && !!m.skeleton && !m.morphTargetManager && m.getTotalVertices() > 0 && !!m.getIndices();
function forearmMeshes(ch) {
  const out = [];
  for (const m of ch.meshes) {
    if (!usable(m)) continue;
    const share = boneShares(m, (_j, name) => FOREARM.test(name));
    const indices = m.getIndices();
    if (!share) continue;
    const kept2 = [];
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
      if (share[a] + share[b] + share[c] > 1.5) kept2.push(a, b, c);
    }
    if (!kept2.length) continue;
    const fm = copyTriangles(m, kept2, "fpForearms");
    fm.renderingGroupId = 1;
    fm.metadata = { castsNoShadow: true };
    out.push(fm);
  }
  return out;
}
const HEAD_SHARE = 0.3;
const ABOVE_NECK = 0.12;
function aboveNeck(m) {
  const bones = m.skeleton?.bones ?? [];
  const find = (re) => bones.find((b) => re.test(b.getTransformNode()?.name ?? b.name));
  const neck = find(/^(neck_01|Head)$/);
  const hips = find(/^pelvis$/);
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  if (!neck || !hips || !pos) return null;
  const at = (b) => {
    const inv = b.getAbsoluteInverseBindMatrix();
    return inv.clone().invert().getTranslation();
  };
  const n0 = at(neck);
  const spine = n0.subtract(at(hips));
  const len2 = spine.length();
  if (len2 < 1e-6) return null;
  const up = spine.scale(1 / len2);
  const arms = boneShares(m, (_j, name) => /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/.test(name));
  const out = new Uint8Array(pos.length / 3);
  for (let v2 = 0; v2 < out.length; v2++) {
    const h = (pos[v2 * 3] - n0.x) * up.x + (pos[v2 * 3 + 1] - n0.y) * up.y + (pos[v2 * 3 + 2] - n0.z) * up.z;
    if (h > ABOVE_NECK * len2 && (!arms || arms[v2] < 0.5)) out[v2] = 1;
  }
  return out;
}
const PAD_OUT = 0.33;
const PAD_ALONG = 0.45;
function shoulderPads(m) {
  const bones = m.skeleton?.bones ?? [];
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  if (!pos) return null;
  const at = (name) => {
    const b = bones.find((x) => (x.getTransformNode()?.name ?? x.name) === name);
    return b ? b.getAbsoluteInverseBindMatrix().clone().invert().getTranslation() : null;
  };
  const sides = ["l", "r"].map((side) => {
    const a = at(`upperarm_${side}`);
    const e = at(`lowerarm_${side}`);
    const share = boneShares(m, (_j, name) => name === `upperarm_${side}` || name === `clavicle_${side}`);
    return a && e && share ? { a, axis: e.subtract(a), share } : null;
  });
  if (!sides.some((x) => x)) return null;
  const out = new Uint8Array(pos.length / 3);
  for (let v2 = 0; v2 < out.length; v2++) {
    for (const sd of sides) {
      if (!sd || sd.share[v2] < 0.5) continue;
      const len2 = sd.axis.lengthSquared();
      const dx = pos[v2 * 3] - sd.a.x;
      const dy = pos[v2 * 3 + 1] - sd.a.y;
      const dz = pos[v2 * 3 + 2] - sd.a.z;
      const t = (dx * sd.axis.x + dy * sd.axis.y + dz * sd.axis.z) / len2;
      if (t > PAD_ALONG) continue;
      const px = dx - sd.axis.x * t;
      const py = dy - sd.axis.y * t;
      const pz = dz - sd.axis.z * t;
      if (px * px + py * py + pz * pz > PAD_OUT * PAD_OUT * len2) out[v2] = 1;
    }
  }
  return out;
}
function cutHead(ch, neck) {
  const onHead = /* @__PURE__ */ new Set([neck, ...neck.getDescendants(false).filter((n) => n instanceof TransformNode && !(n instanceof AbstractMesh))]);
  const hidden = [];
  const cuts = [];
  let shrink = false;
  for (const m of ch.meshes) {
    if (m.isDisposed() || m instanceof Mesh && m.isBlocked) continue;
    if (!m.skeleton) {
      if (m.parent && onHead.has(m.parent)) hidden.push(m);
      continue;
    }
    const share = usable(m) ? boneShares(m, (j) => !!j && onHead.has(j)) : null;
    if (!share) {
      shrink = true;
      continue;
    }
    const high = aboveNeck(m);
    const pads = shoulderPads(m);
    const off = (v2) => share[v2] >= HEAD_SHARE || !!high && high[v2] === 1 || !!pads && pads[v2] === 1;
    const indices = m.getIndices();
    const kept2 = [];
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
      if (!off(a) && !off(b) && !off(c)) kept2.push(a, b, c);
    }
    if (kept2.length === indices.length) continue;
    hidden.push(m);
    if (kept2.length) cuts.push(copyTriangles(m, kept2, "fpBody"));
  }
  return { hidden, cuts, shrink };
}
function takeOverViewmodel(old, copy) {
  copy.parent = old.parent;
  copy.setEnabled(old.isEnabled(false));
}
const GUN_FOV = 1.07;
const GUN_LENS = Math.tan(HIP_FOV / 2) / Math.tan(GUN_FOV / 2);
function hasGunLens(def) {
  return def.kind !== "melee" && !def.offhand && def.view.viewOffset[0] !== 0;
}
function gunLens(def, ads) {
  if (!hasGunLens(def)) return 1;
  const a = Math.max(0, Math.min(1, ads));
  return 1 + (GUN_LENS - 1) * (1 - a) * (1 - a);
}
function shieldPlace(offset, up, raise = 0, bash = NO_BASH, tuck = 0) {
  const r = raise;
  const v2 = SHIELD_RAISED_VIEW;
  const k = SHIELD_TUCK;
  const x = offset[0] + (v2.offset[0] - offset[0]) * r - bash.across + k.offset[0] * tuck;
  const y = offset[1] + (v2.offset[1] - offset[1]) * r - (1 - up) * PAIR_AWAY_DROP + k.offset[1] * tuck;
  const z = offset[2] + (v2.offset[2] - offset[2]) * r + bash.out + k.offset[2] * tuck;
  const yaw = SHIELD_ARM_TURN.yaw + (v2.yaw - SHIELD_ARM_TURN.yaw) * r + k.yaw * tuck;
  const pitch = SHIELD_ARM_TURN.pitch + (v2.pitch - SHIELD_ARM_TURN.pitch) * r + k.pitch * tuck;
  const roll = SHIELD_ARM_TURN.roll + (v2.roll - SHIELD_ARM_TURN.roll) * r;
  return { x, y, z, yaw: SHIELD_FACE_YAW + (yaw - SHIELD_FACE_YAW) * (1 - bash.face), pitch: pitch * (1 - bash.face) - (1 - up) * 0.5, roll: roll * (1 - bash.face) };
}
const SHIELD_RAISED_VIEW = { offset: [0.2, -0.34, 0.6], yaw: SHIELD_FACE_YAW, pitch: 0.05, roll: 0 };
const NO_BASH = { out: 0, across: 0, face: 0 };
const SHIELD_BASH_SECONDS = 0.5;
function shieldBash(t) {
  if (!(t > 0 && t < 1)) return NO_BASH;
  const smooth2 = (k2) => k2 * k2 * (3 - 2 * k2);
  if (t < 0.12) return { out: -0.05 * smooth2(t / 0.12), across: 0, face: 0 };
  if (t < 0.32) {
    const k2 = smooth2((t - 0.12) / 0.2);
    return { out: -0.05 + 0.41 * k2, across: 0.14 * k2, face: k2 };
  }
  if (t < 0.45) return { out: 0.36, across: 0.14, face: 1 };
  const k = smooth2((t - 0.45) / 0.55);
  return { out: 0.36 * (1 - k), across: 0.14 * (1 - k), face: 1 - k };
}
const SHIELD_TUCK = { offset: [0.16, -0.22, -0.06], yaw: -0.4, pitch: -0.25 };
function shieldTuck(u) {
  if (u === null || !(u > 0 && u < 1)) return 0;
  const smooth2 = (k) => k * k * (3 - 2 * k);
  if (u < 0.2) return smooth2(u / 0.2);
  if (u < 0.6) return 1;
  if (u < 0.9) return 1 - smooth2((u - 0.6) / 0.3);
  return 0;
}
function shieldHold(hold) {
  return { ...hold, handle: "y" };
}
const SHIELD_INSIDE_BACK = 6e-3;
const SHIELD_WINDOW_BACK = 0.014;
const SHIELD_WINDOW_MASK = "shieldWindowMask";
const INSIDE_LEATHER = new Color3(0.13, 0.08, 0.045);
const INSIDE_POLYMER = new Color3(0.05, 0.055, 0.06);
const INSIDE_POLYMER_TINT = new Color3(0.5, 0.52, 0.56);
function addShieldInside(node, scene) {
  const meshes = node.getChildMeshes(false).filter((m) => m instanceof Mesh);
  const lods = /* @__PURE__ */ new Set();
  for (const m of meshes) for (const l of m.getLODLevels()) if (l.mesh) lods.add(l.mesh);
  const glass = meshes.some((m) => m.material && (m.material.needAlphaBlending() || /glass/i.test(m.material.name)));
  const colour = glass ? INSIDE_POLYMER : INSIDE_LEATHER;
  const source = meshes.find((m) => m.material && !m.material.needAlphaBlending())?.material;
  const mat2 = insideMaterial(source, `${node.name}_inside`, colour, scene, glass);
  let lined = 0;
  const mask = new StandardMaterial(`${node.name}_window`, scene);
  mask.disableColorWrite = true;
  mask.disableLighting = true;
  mask.backFaceCulling = false;
  let covers = 0;
  for (const m of meshes) {
    if (lods.has(m) || !m.material || !(m.material.needAlphaBlending() || /glass/i.test(m.material.name))) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    const idx = m.getIndices();
    const outline = pos && idx ? windowOutline(pos, idx) : null;
    if (!pos || !idx || !outline) continue;
    const { hull, zNear } = outline;
    const [cx, cy] = hull.reduce(([x, y], p) => [x + p[0] / hull.length, y + p[1] / hull.length], [0, 0]);
    const positions = [cx, cy, zNear, ...hull.flatMap(([x, y]) => [x, y, zNear])];
    const indices = hull.flatMap((_, i) => [0, 1 + i, 1 + (i + 1) % hull.length]);
    const w = partBeside(m, SHIELD_WINDOW_MASK, scene, { positions, indices });
    w.material = mask;
    nearer(w, node, SHIELD_WINDOW_BACK);
    covers++;
    const stray = [];
    for (let t = 0; t < outline.window.length; t++) if (!outline.window[t]) stray.push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]);
    if (stray.length) {
      const normals = m.getVerticesData(VertexBuffer.NormalKind);
      const plug = partBeside(m, `${m.name}_plug`, scene, { positions: Array.from(pos), indices: stray, ...normals ? { normals: Array.from(normals) } : {} });
      plug.material = mat2;
      lined++;
    }
  }
  if (!covers) mask.dispose();
  for (const m of meshes) {
    if (lods.has(m) || m.getTotalVertices() === 0 || !m.material || m.material.needAlphaBlending() || /glass/i.test(m.material.name)) continue;
    const c = m.clone(`${m.name}_inside`, m.parent, true);
    if (!c) continue;
    for (const l of c.getLODLevels().slice()) c.removeLODLevel(l.mesh);
    c.material = mat2;
    nearer(c, node, SHIELD_INSIDE_BACK);
    c.isPickable = false;
    lined++;
  }
  if (!lined) mat2.dispose();
  return lined;
}
function partBeside(beside, name, scene, data) {
  const part = new Mesh(name, scene);
  part.parent = beside.parent;
  part.position.copyFrom(beside.position);
  if (beside.rotationQuaternion) part.rotationQuaternion = beside.rotationQuaternion.clone();
  else part.rotation.copyFrom(beside.rotation);
  part.scaling.copyFrom(beside.scaling);
  const vd = new VertexData();
  vd.positions = data.positions;
  vd.indices = data.indices;
  if (data.normals) vd.normals = data.normals;
  vd.applyToMesh(part);
  part.renderingGroupId = beside.renderingGroupId;
  part.isPickable = false;
  return part;
}
function windowOutline(pos, glass, share = 0.3) {
  const tris = Math.floor(glass.length / 3);
  if (!tris) return null;
  const parent = Array.from({ length: tris }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const byCorner = /* @__PURE__ */ new Map();
  const area = new Float64Array(tris);
  const v2 = (i, k) => pos[glass[i] * 3 + k];
  for (let t = 0; t < tris; t++) {
    const a = t * 3;
    const [ux, uy, uz] = [v2(a + 1, 0) - v2(a, 0), v2(a + 1, 1) - v2(a, 1), v2(a + 1, 2) - v2(a, 2)];
    const [wx, wy, wz] = [v2(a + 2, 0) - v2(a, 0), v2(a + 2, 1) - v2(a, 1), v2(a + 2, 2) - v2(a, 2)];
    area[t] = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
    for (let k = 0; k < 3; k++) {
      const key = `${Math.round(v2(a + k, 0) * 1e4)},${Math.round(v2(a + k, 1) * 1e4)},${Math.round(v2(a + k, 2) * 1e4)}`;
      const o = byCorner.get(key);
      if (o === void 0) byCorner.set(key, t);
      else parent[find(t)] = find(o);
    }
  }
  const sums = /* @__PURE__ */ new Map();
  for (let t = 0; t < tris; t++) sums.set(find(t), (sums.get(find(t)) ?? 0) + area[t]);
  const biggest = Math.max(...sums.values());
  const window2 = Array.from({ length: tris }, (_, t) => sums.get(find(t)) >= biggest * share);
  const pts = [];
  let zNear = Infinity;
  for (let t = 0; t < tris; t++) {
    if (!window2[t]) continue;
    for (let k = 0; k < 3; k++) {
      pts.push([v2(t * 3 + k, 0), v2(t * 3 + k, 1)]);
      zNear = Math.min(zNear, v2(t * 3 + k, 2));
    }
  }
  return { hull: convexHull(pts), zNear, window: window2 };
}
function convexHull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross2 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower2 = [];
  const upper = [];
  for (const p of pts) {
    while (lower2.length >= 2 && cross2(lower2[lower2.length - 2], lower2[lower2.length - 1], p) <= 0) lower2.pop();
    lower2.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower2.slice(0, -1).concat(upper.slice(0, -1));
}
function nearer(c, node, by) {
  const parent = c.parent;
  const back = Vector3.TransformNormal(new Vector3(0, 0, -by), freshWorld(node));
  c.position.addInPlace(parent ? Vector3.TransformNormal(back, freshWorld(parent).clone().invert()) : back);
}
function insideMaterial(source, name, colour, scene, textured = false) {
  if (source instanceof PBRMaterial) {
    const m2 = new PBRMaterial(name, scene);
    m2.albedoColor = colour;
    if (textured && source.albedoTexture) {
      m2.albedoTexture = source.albedoTexture;
      m2.albedoColor = INSIDE_POLYMER_TINT;
      if (source.bumpTexture) m2.bumpTexture = source.bumpTexture;
    }
    m2.metallic = 0;
    m2.roughness = 0.75;
    m2.environmentIntensity = source.environmentIntensity;
    m2.directIntensity = source.directIntensity;
    return m2;
  }
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = colour;
  m.emissiveColor = colour.scale(0.5);
  m.specularColor = new Color3(0.04, 0.04, 0.04);
  return m;
}
const wearStageOf = (left) => left === void 0 ? 0 : shieldWearStage(left / 100);
const WOODEN = /* @__PURE__ */ new Set(["core.zulu_shield", "core.gladiator_shield"]);
function shieldWearSound(def, k) {
  const wood = !!def && WOODEN.has(def.id);
  if (k === 3) return wood ? [{ id: "break.crate", gain: 1.1 }] : [{ id: "break.crate", gain: 0.7, rate: 1.25 }, { id: "impact.metal", gain: 0.9 }];
  return wood ? [{ id: "break.crate", gain: k === 2 ? 0.55 : 0.4, rate: k === 2 ? 1.15 : 1.3 }] : [{ id: "glass.crack", gain: k === 2 ? 1.2 : 0.9 }];
}
function shieldDebrisColour(def) {
  switch (def?.id) {
    case "core.riot_shield":
      return "#2e3338";
    case "core.gladiator_shield":
      return "#8a6838";
    case "core.zulu_shield":
      return "#cbbda3";
    default:
      return "#8d96a3";
  }
}
const paleFace = (def) => !!def && !WOODEN.has(def.id);
const SHIELD_WEAR_MESH = "shieldWear";
function series(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) % 1e5 / 1e5;
  };
}
const GRID = 28;
function surfaceOf(node) {
  const meshes = node.getChildMeshes(false).filter((m) => m.name !== SHIELD_WEAR_MESH && !m.name.endsWith("_inside") && m.name !== "shieldWindowMask" && m.getTotalVertices() > 0);
  const lods = /* @__PURE__ */ new Set();
  for (const m of meshes) if (m instanceof Mesh) {
    for (const l of m.getLODLevels()) if (l.mesh) lods.add(l.mesh);
  }
  const toNode = freshWorld(node).clone().invert();
  const tris = [];
  const v2 = new Vector3();
  for (const m of meshes) {
    if (lods.has(m)) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    if (!pos) continue;
    const k = freshWorld(m).multiply(toNode);
    const local = [];
    for (let i = 0; i < pos.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], k, v2);
      local.push(v2.x, v2.y, v2.z);
    }
    const idx = m.getIndices() ?? Array.from({ length: local.length / 3 }, (_, i) => i);
    for (const i of idx) tris.push(local[i * 3], local[i * 3 + 1], local[i * 3 + 2]);
  }
  if (tris.length < 27) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tris.length; i += 3) for (let j = 0; j < 3; j++) {
    min[j] = Math.min(min[j], tris[i + j]);
    max[j] = Math.max(max[j], tris[i + j]);
  }
  const ext = [0, 1, 2].map((j) => max[j] - min[j]);
  const thin = ext[0] <= ext[1] && ext[0] <= ext[2] ? 0 : ext[1] <= ext[2] ? 1 : 2;
  const [a, b] = [0, 1, 2].filter((j) => j !== thin);
  const front = new Float32Array(GRID * GRID).fill(-Infinity);
  const back = new Float32Array(GRID * GRID).fill(Infinity);
  const du = (max[a] - min[a]) / GRID, dv = (max[b] - min[b]) / GRID;
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const x0 = tris[i + a], y0 = tris[i + b], z0 = tris[i + thin];
    const x1 = tris[i + 3 + a], y1 = tris[i + 3 + b], z1 = tris[i + 3 + thin];
    const x2 = tris[i + 6 + a], y2 = tris[i + 6 + b], z2 = tris[i + 6 + thin];
    const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(det) < 1e-12) continue;
    const u0 = Math.max(0, Math.floor((Math.min(x0, x1, x2) - min[a]) / du - 0.5));
    const u1 = Math.min(GRID - 1, Math.ceil((Math.max(x0, x1, x2) - min[a]) / du - 0.5));
    const w0 = Math.max(0, Math.floor((Math.min(y0, y1, y2) - min[b]) / dv - 0.5));
    const w1 = Math.min(GRID - 1, Math.ceil((Math.max(y0, y1, y2) - min[b]) / dv - 0.5));
    for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) {
      const px = min[a] + (u + 0.5) * du, py = min[b] + (w + 0.5) * dv;
      const l0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / det;
      const l1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / det;
      const l2 = 1 - l0 - l1;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
      const z = l0 * z0 + l1 * z1 + l2 * z2;
      const c = w * GRID + u;
      front[c] = Math.max(front[c], z);
      back[c] = Math.min(back[c], z);
    }
  }
  return { thin, a, b, min, max, n: GRID, front, back };
}
function cell(x, y, min, max, a, b) {
  const u = Math.max(0, Math.min(GRID - 1, Math.floor((x - min[a]) / Math.max(1e-6, max[a] - min[a]) * GRID)));
  const w = Math.max(0, Math.min(GRID - 1, Math.floor((y - min[b]) / Math.max(1e-6, max[b] - min[b]) * GRID)));
  return w * GRID + u;
}
function onSurface(s, u, v2, side, lift, lined = true) {
  if (Math.abs(u) > 0.97 || Math.abs(v2) > 0.97) return null;
  const x = s.min[s.a] + (u + 1) / 2 * (s.max[s.a] - s.min[s.a]);
  const y = s.min[s.b] + (v2 + 1) / 2 * (s.max[s.b] - s.min[s.b]);
  const c = cell(x, y, s.min, s.max, s.a, s.b);
  const d = side > 0 ? s.front[c] : s.back[c];
  if (!Number.isFinite(d)) return null;
  const cu = c % GRID, cw = Math.floor(c / GRID);
  for (const [du, dw] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nu = cu + du, nw = cw + dw;
    if (nu < 0 || nw < 0 || nu >= GRID || nw >= GRID || !Number.isFinite(s.front[nw * GRID + nu])) return null;
  }
  const t = d + side * (lift + (side < 0 && lined ? SHIELD_INSIDE_BACK + 2e-3 : 0));
  const p = [0, 0, 0];
  p[s.a] = x;
  p[s.b] = y;
  p[s.thin] = t;
  return new Vector3(p[0], p[1], p[2]);
}
function wearPattern(stage, seed) {
  const rnd = series(seed * 7919 + stage);
  const cracks = [];
  const dents = [];
  const hubs = [[(rnd() - 0.5) * 0.6, (rnd() - 0.3) * 0.6]];
  if (stage === 2) hubs.push([(rnd() - 0.5) * 0.9, -0.2 - rnd() * 0.5], [(rnd() - 0.5) * 0.8, 0.3 + rnd() * 0.4]);
  for (const [hx, hy] of hubs) {
    const spokes = stage === 1 ? 4 : 6;
    for (let i = 0; i < spokes; i++) {
      const ang = i / spokes * Math.PI * 2 + rnd() * 0.8;
      const reach = (stage === 1 ? 0.45 : 0.75) + rnd() * 0.35;
      const steps = 6 + Math.floor(rnd() * 3);
      const line = [[hx, hy]];
      let a = ang;
      for (let k = 1; k <= steps; k++) {
        a += (rnd() - 0.5) * 0.7;
        const r = reach * k / steps;
        line.push([hx + Math.cos(ang) * r * 0.7 + Math.cos(a) * r * 0.3, hy + Math.sin(ang) * r * 0.7 + Math.sin(a) * r * 0.3]);
        if (stage === 2 && k > 2 && rnd() < 0.35) {
          const [bx, by] = line[line.length - 1];
          const ba = a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.6);
          cracks.push([[bx, by], [bx + Math.cos(ba) * 0.12, by + Math.sin(ba) * 0.12], [bx + Math.cos(ba + 0.3) * 0.22, by + Math.sin(ba + 0.3) * 0.22]]);
        }
      }
      cracks.push(line);
    }
    dents.push([hx, hy, stage === 1 ? 0.07 : 0.1]);
  }
  for (let i = 0; i < (stage === 1 ? 2 : 5); i++) dents.push([(rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.4, 0.04 + rnd() * 0.04]);
  return { cracks, dents, width: stage === 1 ? 0.016 : 0.022 };
}
function markMaterial(scene, name, colour, alpha) {
  const found = scene.getMaterialByName(name);
  if (found instanceof StandardMaterial) return found;
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = colour;
  m.emissiveColor = colour;
  m.specularColor = new Color3(0, 0, 0);
  m.disableLighting = true;
  m.backFaceCulling = false;
  m.alpha = alpha;
  m.zOffset = -2;
  return m;
}
function drawShieldWear(node, stage, seed, scene, def) {
  for (const m of node.getChildMeshes(false)) if (m.name === SHIELD_WEAR_MESH) m.dispose();
  if (!stage) return 0;
  const s = surfaceOf(node);
  if (!s) return 0;
  const { cracks, dents, width } = wearPattern(stage, seed);
  const span = Math.min(s.max[s.a] - s.min[s.a], s.max[s.b] - s.min[s.b]);
  const lift = Math.max(4e-3, (s.max[s.thin] - s.min[s.thin]) * 0.02);
  const groups2 = /* @__PURE__ */ new Map();
  const put = (key, quad) => {
    const g = groups2.get(key) ?? (groups2.set(key, { pos: [], idx: [] }), groups2.get(key));
    const base = g.pos.length / 3;
    for (const p of quad) g.pos.push(p.x, p.y, p.z);
    for (let i = 1; i + 1 < quad.length; i++) g.idx.push(base, base + i, base + i + 1);
  };
  let marks = 0;
  const lined = !def?.view.faceFlip;
  const w = width / Math.max(0.05, span);
  for (const side of [1, -1]) {
    for (const line of cracks) {
      for (let i = 0; i + 1 < line.length; i++) {
        const [x0, y0] = line[i];
        const [x1, y1] = line[i + 1];
        const len2 = Math.hypot(x1 - x0, y1 - y0) || 1;
        const t0 = w * (1 - 0.6 * i / line.length), t1 = w * (1 - 0.6 * (i + 1) / line.length);
        const nx = -(y1 - y0) / len2, ny = (x1 - x0) / len2;
        const q2 = [
          onSurface(s, x0 + nx * t0, y0 + ny * t0, side, lift, lined),
          onSurface(s, x1 + nx * t1, y1 + ny * t1, side, lift, lined),
          onSurface(s, x1 - nx * t1, y1 - ny * t1, side, lift, lined),
          onSurface(s, x0 - nx * t0, y0 - ny * t0, side, lift, lined)
        ];
        if (q2.some((p) => !p)) continue;
        put(side > 0 || !lined ? "crack" : "crackIn", q2);
        marks++;
      }
    }
    for (const [cx, cy, r] of dents) {
      const ring = [];
      const centre = onSurface(s, cx, cy, side, lift * 0.8, lined);
      if (!centre) continue;
      for (let k = 0; k <= 10; k++) {
        const a = k / 10 * Math.PI * 2;
        const p = onSurface(s, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, side, lift * 0.8, lined);
        if (p) ring.push(p);
      }
      if (ring.length < 6) continue;
      put(side > 0 || !lined ? "dent" : "dentIn", [centre, ...ring]);
      marks++;
    }
  }
  const look = {
    // On a dark face (the riot shield's polymer, the space shield) the cracks show pale, as stressed polymer whitens;
    // on wood, bronze and hide, dark.
    crack: paleFace(def) ? markMaterial(scene, "shieldWearCrackPale", new Color3(0.62, 0.64, 0.66), 1) : markMaterial(scene, "shieldWearCrack", new Color3(0.035, 0.028, 0.022), 1),
    dent: paleFace(def) ? markMaterial(scene, "shieldWearDentPale", new Color3(0.5, 0.52, 0.55), 0.35) : markMaterial(scene, "shieldWearDent", new Color3(0.02, 0.02, 0.02), 0.4),
    // The inside (what you see in first person) is dark: its cracks show pale, as split wood and stressed polymer do.
    crackIn: markMaterial(scene, "shieldWearCrackIn", new Color3(0.5, 0.46, 0.4), 1),
    dentIn: markMaterial(scene, "shieldWearDentIn", new Color3(0.42, 0.4, 0.37), 0.35)
  };
  const group = node.getChildMeshes(false).find((m) => m.name !== SHIELD_WEAR_MESH)?.renderingGroupId ?? 0;
  for (const [key, g] of groups2) {
    const mesh = new Mesh(SHIELD_WEAR_MESH, scene);
    const data = new VertexData();
    data.positions = g.pos;
    data.indices = g.idx;
    data.applyToMesh(mesh);
    mesh.parent = node;
    mesh.position.setAll(0);
    mesh.rotationQuaternion = null;
    mesh.rotation.setAll(0);
    mesh.scaling.setAll(1);
    mesh.material = look[key];
    mesh.isPickable = false;
    mesh.renderingGroupId = group;
    mesh.alwaysSelectAsActiveMesh = true;
  }
  return marks;
}
function scaleShieldModel(node, def, firstPerson = false) {
  scaleWeaponModel(node, def, firstPerson);
}
const SIGHT_FITS = {
  "core.amarillo": { eye: [4e-5, 0.1214, -0.52], rear: [4e-5, 0.11802, -0.1456], front: [4e-5, 0.11509, 0.178], kind: "post" },
  "core.apc9": { eye: [95e-5, 0.13125, -0.51], rear: [48e-5, 0.12826, -0.0932], front: [8e-5, 0.12576, 0.2548], kind: "notch" },
  "core.auto_shotgun": { eye: [0, 0.11128, -0.69], rear: [0, 0.10969, -0.1348], front: [0, 0.108, 0.455], kind: "post", corrected: true },
  "core.bubble_blaster": { eye: [0, 0.126, -0.625], rear: [0, 0.126, -0.165], front: [0, 0.126, 0.195], kind: "post", corrected: true },
  "core.burst_rifle": { eye: [-22e-5, 0.14174, -0.63], rear: [-2e-5, 0.13737, -0.14], front: [18e-5, 0.13306, 0.344], kind: "notch" },
  "core.compact_carbine": { eye: [101e-5, 0.14998, -0.53], rear: [-12e-5, 0.12765, 0.0952], front: [-52e-5, 0.11973, 0.3168], kind: "post" },
  "core.covert_pistol": { eye: [-2e-5, 0.04885, -0.42], rear: [-2e-5, 0.05036, -0.0508], front: [-2e-5, 0.05086, 0.074], kind: "notch" },
  "core.disc_launcher": { eye: [0, 0.18993, -0.625], rear: [0, 0.166, -0.06], front: [0, 0.148, 0.365], kind: "aperture", corrected: true },
  "core.duty_pistol": { eye: [-57e-5, 0.05763, -0.42], rear: [-12e-5, 0.05765, -0.073], front: [8e-5, 0.05766, 0.0818], kind: "notch" },
  "core.flamethrower": { eye: [-43e-5, 0.13412, -0.675], rear: [-43e-5, 0.12602, -0.213], front: [-43e-5, 0.11883, 0.1966], kind: "notch" },
  "core.flare_gun": { eye: [0, 0.08393, -0.42], rear: [0, 0.08129, -0.0612], front: [0, 0.07994, 0.1232], kind: "post" },
  "core.flintlock_pistol": { eye: [-893e-5, 0.03904, -0.48], rear: [-882e-5, 0.04039, -0.0804], front: [-872e-5, 0.04156, 0.266], kind: "bead" },
  "core.freeze_ray": { eye: [-15e-5, 0.08965, -0.42], rear: [-15e-5, 0.08772, -0.1108], front: [-15e-5, 0.08625, 0.126], kind: "post" },
  "core.gilded_pistol": { eye: [28e-5, 0.05193, -0.42], rear: [3e-5, 0.0517, -0.0628], front: [-7e-5, 0.05161, 0.0788], kind: "notch" },
  "core.hand_cannon": { eye: [-2e-5, 0.06907, -0.42], rear: [-2e-5, 0.06714, -0.113], front: [-2e-5, 0.06564, 0.1266], kind: "post" },
  "core.heart_taser": { eye: [-2e-4, 0.07877, -0.42], rear: [-2e-4, 0.07071, 0.0304], front: [-2e-4, 0.06883, 0.1356], kind: "post" },
  "core.laser_blaster": { eye: [-2e-5, 0.10054, -0.42], rear: [-2e-5, 0.09689, -0.091], front: [-2e-5, 0.095, 0.0794], kind: "post" },
  "core.launcher": { eye: [3e-5, 0.10546, -0.625], rear: [3e-5, 0.11571, -0.095], front: [3e-5, 0.12507, 0.389], kind: "post" },
  "core.m1_garand": { eye: [-0.01417, 0.1123, -0.75], rear: [-0.0145, 0.10899, -0.1844], front: [-0.0149, 0.105, 0.4984], kind: "post" },
  "core.machine_pistol": { eye: [-16e-5, 0.09188, -0.42], rear: [-4e-5, 0.09254, -0.1424], front: [6e-5, 0.0931, 0.0932], kind: "notch" },
  "core.nailgun": { eye: [-2e-5, 0.17487, -0.55], rear: [-2e-5, 0.17154, -0.1384], front: [-2e-5, 0.16828, 0.2648], kind: "bead" },
  "core.oil_slicker": { eye: [-18e-5, 0.12701, -0.625], rear: [-18e-5, 0.12724, -0.0554], front: [-18e-5, 0.12739, 0.3278], kind: "bead" },
  "core.pistol": { eye: [0, 0.0621, -0.42], rear: [0, 0.0621, -0.086], front: [0, 0.0621, 0.088], kind: "post", corrected: true },
  "core.pulse_pistol": { eye: [-2e-4, 0.07997, -0.42], rear: [-4e-5, 0.07256, -0.0968], front: [6e-5, 0.06809, 0.098], kind: "notch" },
  "core.revolver": { eye: [-4e-5, 0.07159, -0.42], rear: [-4e-5, 0.07364, -0.0708], front: [-4e-5, 0.07499, 0.1588], kind: "post" },
  "core.rifle": { eye: [-976e-5, 0.14044, -0.64], rear: [-998e-5, 0.12872, 0.0784], front: [-0.01008, 0.1235, 0.398], kind: "notch" },
  "core.rockets": { eye: [-0.16, 0.1, -0.75], rear: [-0.16, 0.1, -0.14], front: [-0.16, 0.1, 0.3], kind: "post", corrected: true },
  "core.runebreaker": { eye: [-0.01138, 0.15197, -0.7], rear: [-0.01138, 0.15075, 0.0288], front: [-0.01138, 0.15001, 0.468], kind: "post" },
  "core.shotgun": { eye: [278e-5, 0.10544, -0.7], rear: [259e-5, 0.09819, -0.1412], front: [239e-5, 0.09039, 0.4608], kind: "notch" },
  "core.smg": { eye: [-26e-5, 0.10684, -0.5], rear: [-13e-5, 0.10298, -0.153], front: [-3e-5, 0.09984, 0.1294], kind: "notch" },
  "core.squad_rifle": { eye: [546e-5, 0.10289, -0.8], rear: [546e-5, 0.10807, -0.16], front: [546e-5, 0.11341, 0.4996], kind: "post" },
  "core.swarm": { eye: [6e-5, 0.17515, -0.675], rear: [6e-5, 0.17593, -0.111], front: [6e-5, 0.17666, 0.4194], kind: "bead" },
  "core.woodland_smg": { eye: [-815e-5, 0.10116, -0.57], rear: [-815e-5, 0.10407, -0.058], front: [-815e-5, 0.10628, 0.33], kind: "post" }
};
const SIGHT_EXCLUDED = {
  "core.arc_caster": "no iron sights: its own scope tube stands on its top: aims through the tube, its window in content/optics.json",
  "core.arena_disc": "aims through its holographic sight (content/optics.json): the disc crossbow's low rail nubs are not offered as a sight (weapon replacements batch 4)",
  "core.baseball_bat": "melee or a tool: no aiming down sights",
  "core.battle_axe": "melee or a tool: no aiming down sights",
  "core.battle_rifle": "optic: the eye goes to the eyepiece of the model's own scope (view.optic)",
  "core.blast_rockets": "a tube launcher, aimed over the tube: the RPG's leaf sights are not fitted (content/optics.json none)",
  "core.blaster_x42": "its own scope sits over the receiver with no sights under it: aims through the scope, its window in content/optics.json",
  "core.builder": "melee or a tool: no aiming down sights",
  "core.crossbow": "scope: the view is the scope overlay, the gun is hidden",
  "core.desert_carbine": "its sights are its own holographic sight and a front post with no rear sight: aims through the holographic sight, its window in content/optics.json",
  "core.flak": "no sights on the model: the heavy flak cannon's flat top (aims through its holographic sight, content/optics.json)",
  "core.gladiator_shield": "melee or a tool: no aiming down sights",
  "core.gladius": "melee or a tool: no aiming down sights",
  "core.goo_gun": "aims through its red dot (content/optics.json): the Pink Bubble Blaster model's rail nubs are not offered as a sight (weapon replacements batch 4; the model the Goo Gun's since 2026-12-02)",
  "core.grapple": "melee or a tool: no aiming down sights",
  "core.guided": "a tube launcher, steered after the shot: the RPG's leaf sights are not fitted (content/optics.json none)",
  "core.heat_rpg": "a tube launcher whose rocket homes: the RPG's leaf sights are not fitted (content/optics.json none)",
  "core.hornet": "the Hornet Needler's spiked crest stands over its whole top: no sight line along it (weapons replacements batch 5)",
  "core.jungle_carbine": "its carry-handle rear sight and the front post's ears block the line the fit looks along (blocked): aims through a red dot on its rail (content/optics.json `mount`; no irons offered)",
  "core.katana": "melee or a tool: no aiming down sights",
  "core.knife": "melee or a tool: no aiming down sights",
  "core.laser_rifle": "no sights on the model: a flat-topped kit gun",
  "core.lever_action": "scope: the view is the scope overlay, the gun is hidden",
  "core.lmg": "a rotary gun held at the hip: the nubs on its top rail stand well above the barrels, not a sight line for them",
  "core.marksman": "scope: the view is the scope overlay, the gun is hidden",
  "core.medi_beam": "melee or a tool: no aiming down sights",
  "core.medkit": "melee or a tool: no aiming down sights",
  "core.micro_uzi": "its rear sight sits at the back of the receiver over the folding stock's hinge (rear-on-stock): aims through a red dot on its rail (content/optics.json `mount`; no irons offered)",
  "core.mount_mg": "mounted: never held in the hand",
  "core.mount_rockets": "mounted: never held in the hand",
  "core.nova6": "scope: the view is the scope overlay, the gun is hidden",
  "core.p90": "a bullpup: its top rail's rear stands over the stock (rear-on-stock): aims through a red dot on its rail (content/optics.json `mount`; no irons offered)",
  "core.plasma": "a holographic sight stands on its top rail (content/optics.json): the low flip-up nubs at the rail's ends are not used",
  "core.railgun": "scope: the view is the scope overlay, the gun is hidden",
  "core.riot_shield": "melee or a tool: no aiming down sights",
  "core.sawed_off": "no rear sight on the model: a bare top rail with a bead at its front end, carrying the red dot",
  "core.scimitar": "melee or a tool: no aiming down sights",
  "core.scorpion_evo": "its rail's flip-ups stand behind a tall handguard lip (blocked): aims through a red dot on its rail (content/optics.json `mount`; no irons offered)",
  "core.sentry_arc": "mounted: never held in the hand",
  "core.sentry_gun": "mounted: never held in the hand",
  "core.singularity": "no sights on the model: a flat top rail with flush nubs, carrying a red dot or holographic sight",
  "core.sniper": "scope: the view is the scope overlay, the gun is hidden",
  "core.space_shield": "melee or a tool: no aiming down sights",
  "core.spear": "melee or a tool: no aiming down sights",
  "core.speeder_guns": "mounted: never held in the hand",
  "core.tank_cannon": "mounted: never held in the hand",
  "core.twin_rifle": "its own red dot is the only sight, with no posts: aims through it, its window in content/optics.json",
  "core.zulu_shield": "melee or a tool: no aiming down sights"
};
const ADS_FOV = 0.72;
const UNFITTED_OVER = 6e-3;
const STOCK_AHEAD = 0.2;
const SIGHT_TOLERANCE_DEG = 0.1;
function turned(p, pitch, yaw) {
  const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
  const y = p[1] * cp - p[2] * sp;
  const z1 = p[1] * sp + p[2] * cp;
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  return [p[0] * cy + z1 * sy, y, -p[0] * sy + z1 * cy];
}
function placed(p, at) {
  const t = turned(p, at.pitch, at.yaw);
  return [t[0] + at.x, t[1] + at.y, t[2] + at.z];
}
function sightPlacement(fit) {
  const d = [fit.front[0] - fit.eye[0], fit.front[1] - fit.eye[1], fit.front[2] - fit.eye[2]];
  const pitch = Math.atan2(d[1], d[2]);
  const yaw = -Math.atan2(d[0], Math.hypot(d[1], d[2]));
  const e = turned(fit.eye, pitch, yaw);
  return { x: -e[0], y: -e[1], z: -e[2], pitch, yaw };
}
function unfittedPlacement(def, bounds) {
  return { x: 0, y: -(bounds.sightTop + UNFITTED_OVER), z: Math.max(def.view.viewOffset[2], STOCK_AHEAD - bounds.stockZ), pitch: 0, yaw: 0 };
}
function glassPlacement(def, optic, bounds) {
  const c = glassCentre(optic);
  const eye = optic.window ? void 0 : optic.mount?.eye;
  return { x: -c[0], y: -c[1], z: eye !== void 0 ? -eye : unfittedPlacement(def, bounds).z, pitch: 0, yaw: 0 };
}
function aimPlacement(def, bounds, fitted = true, carried = opticOf(def)) {
  const optic = fitted || def.view.optic ? eyepieceOf(def, carried) : void 0;
  if (optic) return { x: -optic.eye[0], y: -optic.eye[1], z: (optic.relief ?? DEFAULT_RELIEF) - optic.eye[2], pitch: 0, yaw: 0 };
  if (fitted && hasGlass(carried)) return glassPlacement(def, carried, bounds);
  const fit = fitted ? SIGHT_FITS[def.id] : void 0;
  return fit ? sightPlacement(fit) : unfittedPlacement(def, bounds);
}
function sightPicture(def, at, carried = opticOf(def)) {
  if (eyepieceOf(def, carried) || def.view.zoomFov) return 1;
  if (hasGlass(carried)) return pictureScale(carried, glassCentre(carried)[2] + at.z, HIP_FOV * ADS_FOV);
  const fit = SIGHT_FITS[def.id];
  return fit && carried?.kind.housing === "none" ? ironsPicture(placed(fit.rear, at)[2]) : 1;
}
function blendPlacement(def, aim, ads) {
  const [vx, vy, vz] = def.view.viewOffset;
  return { x: vx + (aim.x - vx) * ads, y: vy + (aim.y - vy) * ads, z: vz + (aim.z - vz) * ads, pitch: aim.pitch * ads, yaw: aim.yaw * ads };
}
function offAxis(p) {
  return Math.atan2(Math.hypot(p[0], p[1]), p[2]) * 180 / Math.PI;
}
function sightError(fit, at) {
  return Math.max(offAxis(placed(fit.rear, at)), offAxis(placed(fit.front, at)));
}
function scrubCompiledEffects(engine) {
  const table = engine._compiledEffects;
  if (!table) return 0;
  let n = 0;
  for (const effect of Object.values(table)) {
    if (!effect || !effect.isReady()) continue;
    const e = effect;
    e._processCodeAfterIncludes = void 0;
    e._processFinalCode = null;
    e._fallbacks = null;
    effect.onCompiled = null;
    effect.onError = null;
    n++;
  }
  return n;
}
const DEBRIS_LIFE = 6;
const DEBRIS_MAX = 160;
const TURRET_TURN = 2.5;
useShieldArm3p(SHIELD_ARM_3P);
const INDOOR_FIXTURES = /* @__PURE__ */ new Set(["ceiling", "chandelier", "candle"]);
const REMOTE_FLASH_RANGE = 45;
const ZAP_LENGTH = 6;
const ZAP_TUBES = ["Zap", "ZapExtra"];
const ZAP_PARTS = ["Zap", "ZapExtra", "ZapSphere", "ZapGlow"];
const MAX_REMOTE_RIGS = 8;
const OWN_FLASH_SCALE = 1.6;
const OWN_FLASH_AHEAD = 0.05;
const ROUND_40MM_MODEL = "guns/round_40mm.glb";
const MICRO_ROCKET_MODEL = "guns/micro_rocket.glb";
const PG7_ROCKET_MODEL = "guns/pg7_rocket.glb";
const THROWN_KINDS = new Map(Object.values(THROWABLE_DEFS).flatMap((t) => t.view && !t.view.handOnly && t.kind !== "mine" ? [[t.projectile.visual, t.kind]] : []));
const THROW_HOLD = { style: "pistol", grip: [0, -0.012, -0.012], support: [-0.03, -0.022, 0], rake: 0 };
const THROW_HOLD_AT = [0.14, -0.16, 0.34];
const SPEAR_TIP_AHEAD = 0.52;
const SLOT_COLORS = ["#e6544a", "#4aa3e6", "#f2c14e", "#5cc77a", "#b276e0", "#f28f3b", "#46c9c0", "#e872b0"];
const SHIELD_RAISE_RATE = 7;
const SHIELD_LOWER_RATE = 5;
const slotColor = (slot) => SLOT_COLORS[slot % SLOT_COLORS.length];
const DEFAULT_FOV = 1.35;
const CALM_MOMENT = { scale: 0.8, gain: 0.55 };
const SPIRIT_GAIN = 0.45;
const SHIELD_SHIMMER = 0.32;
const SHIELD_GLOW = new Color3(0.35, 0.7, 1);
const SHIELD_GLOW_PEAK = 0.08;
const PAIR_UP_3P = 0.3;
const EMERGE_MS = 650;
const EMERGE_DEPTH = 1.7;
const BODIES_PREF_KEY = "cs.bodies";
function bodiesPreference() {
  try {
    return localStorage.getItem(BODIES_PREF_KEY) === "fade" ? "fade" : "stay";
  } catch {
    return "stay";
  }
}
const MAX_CORPSES = 32;
const MAX_CORPSES_KEPT = 96;
const DEATH_START_MS = 4;
const PUSH_KEEP_MS = 1200;
const PUSH_KEEP_FRAMES = 3;
const INSIGNIA_FULL_SIZE_M = 14;
const INSIGNIA_MAX_GROW = 2.5;
const isEnemyTag = (color) => color.toLowerCase() === "#ff3b3b";
const SMOKE_FOG = new Color3(0.42, 0.44, 0.46);
const SMOKE_FOG_DENSITY = 0.42;
const BLAST_FOG = new Color3(0.2, 0.19, 0.18);
const facingOf = (a) => ({ x: Math.sin(a.root.rotation.y), y: 0, z: Math.cos(a.root.rotation.y) });
const RETIRE_MS = 1.5;
const BUILD_CATCH_UP_MS = 250;
const CONTEXT_REBUILD_REPORT_MS = 6e4;
const START_SLICE_MS = 8;
const RAGDOLL_PREWARM_BODIES = 12;
const ANIM_LOD_CROWD = 24;
const CROWD_SHADOW_REACH = 30;
const SHADOW_CHARACTERS = 12;
const SHADOW_ALWAYS = 10;
const CHAR_TEX_EVERY = 4;
const CULL_RADIUS = 2.5;
function inView(planes, x, y, z, r) {
  for (const p of planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.d < -r) return false;
  return true;
}
const CORPSE_STAY = 30;
const CORPSE_SINK = 3;
const MODEL_YAW = 0;
function fitCharacter(ch) {
  ch.root.rotation.y = MODEL_YAW;
  const { min, max } = ch.root.getHierarchyBoundingVectors(true);
  const h = max.y - min.y;
  if (h > 0.5) ch.root.scaling.scaleInPlace(PLAYER.height * ch.root.scaling.y / h);
}
class GameView {
  scene;
  /** Draw every body's hit shapes over it (Options → Display → Show hitboxes, a dev and test setting). */
  showHitboxes = false;
  camera;
  models;
  /** City facades and building/street tile models. */
  city;
  skyEffects;
  /** The match's weather (map format v34; weatherVisuals.ts): set by the session once it knows the rules (setWeather). */
  weather;
  /** The sky the map was built under and the low ground its fog banks lie on (for setWeather). */
  weatherSky = null;
  weatherGround = 0;
  scenario;
  characters;
  /** Characters' maps by distance (content/characterTextures.ts); null with `?perfoff=chartex`. */
  charTextures;
  creatures;
  /** Which downloads go first while a match loads: the characters' (content/loadOrder.ts). */
  loadOrder = new LoadOrder();
  avatars = /* @__PURE__ */ new Map();
  /** More remote players than ANIM_LOD_CROWD (the last updateAvatars): big-match savings apply. */
  crowd = false;
  /** The most remote players and NPCs seen at once this match (the body pool's size: bodyPool.ts). */
  mostPoses = 0;
  /** updateAvatars calls so far: the animation LOD's frame count (animLod.ts). */
  avatarFrame = 0;
  /** The living characters in view this frame, as squared distances, nearest first (updateAvatars). */
  nearInView = [];
  pickups = /* @__PURE__ */ new Map();
  /** The pickups' shapes and models as thin instances (pickupBatch.ts; `?perfoff=pickupbatch`: GPU instances, as before). */
  pickupBatch = null;
  /** When pickups were last updated (ms; their glows ease by the time since). */
  pickupsAt = 0;
  /** Weapons the fallen dropped (snapshot `dw`), by drop ID: drawn lying where they fell. */
  drops = /* @__PURE__ */ new Map();
  /** When updateDrops last ran (ms). */
  dropsAt = 0;
  /** `at`: where the host has it (sampled); `stream`: a stream's piece, drawn from its shooter's muzzle (streamBlend.ts). */
  projectiles = /* @__PURE__ */ new Map();
  /** Placed props by entity index (breakable ones disappear when broken). */
  props = /* @__PURE__ */ new Map();
  /** Breakable props a round can hole (propHoles.ts): their roots and collision boxes in the roots' frames. */
  propHoleTargets = [];
  effects = [];
  /** Binbun's hit and explosion effects (godotVfx.ts), once their packs are in. */
  vfx;
  /** Lightning with flashing reduced: a steady beam per source instead of crackling bolts (steadyArcs.ts). */
  steadyArcs;
  /** Sniper glints: what you see of a sniper scope aimed your way (scopeGlint.ts). */
  glints;
  /** Pack effects that last while something burns or glows (fires, flares), the nearest drawn first. */
  lasting;
  /** Pack auras round other characters with a status (statusFx.ts). */
  statusFx;
  /** Fire props' open flames (content/props.json `flame`), drawn with Flame FX near the camera. */
  propFlames;
  /** Each placement's surface (stone, metal, wood …) for where rounds land (fxMap.ts), made with the map. */
  surfaces = null;
  sunLight;
  zoneVisuals;
  viewRoot;
  foliage;
  /** The environment renderer (environment/environmentVisuals.ts; off with ?env=0): made with the first map that has species. */
  environment = null;
  viewmodel;
  viewWeapon;
  /** The effects warmed before the start (a lean range's: fxMap.ts rangeEffects); null: every one the map can play. */
  effectsWanted = null;
  /** The weapon in your hands as drawn (its ID), or null. */
  get heldWeapon() {
    return this.viewWeapon ?? null;
  }
  /** Your own character's arms in first person, gripping the viewmodel. */
  fpArms;
  /**
   * Dual wielding (pairView.ts; docs/GUNPLAY_SPEC.md "Akimbo / Dual Wield"): the second gun, in the left hand. It
   * and its arm hang under `pairRoot`, the camera's space seen in a mirror, so the gun is the first one mirrored and
   * the arm is the same character's right arm made a left one, holding it by the ordinary grip code. All made on
   * the first pair, never before.
   */
  pairRoot;
  viewRoot2;
  /** Second copies of the first-person guns you have paired, by weapon id (null while one loads), and the model each was made from. */
  viewmodels2 = /* @__PURE__ */ new Map();
  viewmodel2;
  /** The weapon the second gun shown is a copy of. */
  pairWeapon;
  /** The second gun's rise: 0 away, 1 up beside the first (pairView.ts stepPairUp). */
  pairUp = 0;
  /** The first gun is held in one hand now (the other has the second gun). */
  pairSolo = false;
  fpArms2;
  /**
   * The shield arm (docs/ARSENAL.md, "The shield arm"): a shield worn on your left arm, by itself (the shield in hand:
   * the right hand is free) or beside a one-handed blade. Drawn as the pair's second gun is, under its own mirror of
   * the camera's space with your look's arms made a left arm, at the shield's `viewOffset` there (out to the left, its
   * rim in view, the middle of the screen clear). Made on the first shield, never before.
   */
  shieldRoot;
  shieldView;
  shieldModel;
  shieldUp = 0;
  /** How far your shield is raised in front (0..1, eased toward the second trigger: shared sim/offhand.ts). */
  shieldRaise = 0;
  /** Your shield's health left (whole percent, your snapshot's `sw`; undefined: whole) and the wear stage drawn on it (-1: not yet). */
  shieldLeft;
  shieldStage = -1;
  /** When your shield's bash started (performance.now(); null: none under way). */
  bashAt = null;
  /** Pictures of the shield arm (the sight sheet's way of trying a place): a place and turn over the shield's own. */
  shieldTune;
  /** A shield is worn now: full-body first person keeps the arms meanwhile (updateAvatars). */
  shieldWorn = false;
  fpArms3;
  flashRig2;
  flash2;
  kickAmount2 = 0;
  flashUntil2 = 0;
  starFlash2 = false;
  /** Reduce flashing: a pair's two guns share one flash (pairView.ts). */
  flashGate = new PairFlashGate();
  /** Your own flashes drawn and left out so far, by gun (tests). */
  ownFlashes = { right: 0, left: 0, skipped: 0 };
  /** Your own look (setLocalLook): its arms are built when first person needs them. */
  localLook;
  /** First person: your whole character from its eyes, or arms only (Options → Display). */
  fpMode = loadFirstPersonMode();
  /** Full-body first person: your own avatar seen from its eyes, while it is (firstPersonBody.ts). */
  fpBody;
  /** The camera is your own eyes this frame (not a vehicle's view, the kill cam or a spectator's): set by the session. */
  firstPersonEye = false;
  /** The gun is hidden this frame (scoped, third person, dead): the full body is too. */
  viewHidden = true;
  /** Between the camera and the gun: squashed across the view axis through an optic (setOptic). */
  opticRoot;
  /** The held gun's own lens this frame (gunLens.ts): how much larger it is drawn about the view axis. */
  gunLensNow = 1;
  /** The second gun of a pair under its own lens (gunLens.ts), inside the mirror. */
  pairLens;
  /** The depth-only disc on an optic's glass (the gun's rendering group draws it first). */
  opticMask = null;
  /** How far the eye is onto the optic (0..1; opticView.ts). */
  opticBlend = 0;
  /**
   * Looking through the held gun's optic (opticView.ts): `squash` across the view axis for the gun (the camera's
   * field of view is the session's), `blend` how far the eye is onto it; null or blend 0: the plain sights.
   */
  setOptic(o) {
    const def = this.viewWeapon ? getWeapon(this.viewWeapon) : void 0;
    const optic = def ? eyepieceOf(def, this.viewOptic) : void 0;
    const on = !!o && o.blend > 0 && !!optic;
    this.opticBlend = on ? o.blend : 0;
    if (on) this.opticRoot.scaling.set(o.squash * this.gunLensNow, o.squash * this.gunLensNow, 1);
    if (on && optic && !this.opticMask) {
      const mask = CreateDisc("opticMask", { radius: 1, tessellation: 48, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
      const mat2 = new StandardMaterial("opticMaskMat", this.scene);
      mat2.disableColorWrite = true;
      mat2.disableLighting = true;
      mask.material = mat2;
      mask.renderingGroupId = 1;
      mask.isPickable = false;
      mask.parent = this.viewRoot;
      this.opticMask = mask;
    }
    if (this.opticMask) {
      this.opticMask.setEnabled(on && !this.viewHidden);
      if (on && optic) {
        this.opticMask.position.set(optic.eye[0], optic.eye[1], optic.eye[2]);
        this.opticMask.scaling.setAll(optic.radius);
      }
    }
  }
  /** The camera before any shake (the full body stands under the steady eye). */
  steadyEye = { pos: new Vector3(), yaw: 0, pitch: 0 };
  viewLoad = 0;
  /** First-person guns built so far, by weapon ID, with their measurements (see setViewmodel). */
  viewmodels = /* @__PURE__ */ new Map();
  /** The optic the shown first-person gun carries (your loadout's pick: optics.ts opticFor). */
  viewOptic = null;
  /** The optic choices' version the kept first-person guns were checked at (refreshOptics). */
  viewOpticsSeen = -1;
  /** First-person holds of long melee weapons (meleeView.ts firstPersonHold), one object per weapon and length, so a re-grip is a no-op. */
  fpHolds = /* @__PURE__ */ new Map();
  /** Your own long melee swing in first person: when it started (ms; meleeView.ts), null: none. */
  swingAt = null;
  /** Front of the loaded viewmodel along its forward axis, for the muzzle flash. */
  muzzleZ = 0.2;
  /** Barrel height of the loaded viewmodel (the same estimate as remote guns: the bounds include the grip). */
  muzzleY = 0.02;
  muzzleX = 0;
  kickAmount = 0;
  /** The last kick was a melee weapon's barrel going off (a gun's recoil, heavier), not a swing. */
  kickShot = false;
  /** Smoke clouds from your own shots so far (tests). */
  smokeClouds = { local: 0, remote: 0 };
  bobPhase = 0;
  /** Weapon bob strength (0..1), eased so starting or stopping doesn't pop the gun. */
  bobAmount = 0;
  flash;
  flashUntil = 0;
  /** Your gun's flash from the pack (muzzleFlash.ts); the star `flash` stays for the railgun and until the pack has loaded. */
  flashRig;
  /** Remote players' flash rigs alive (at most MAX_REMOTE_RIGS). */
  remoteRigs = 0;
  starFlash = false;
  /** The ambient light (its colour tints the effects). Shots no longer brighten it: that lit every wall on the map, indoors and out. */
  hemi;
  /** Shadows, tone mapping and post effects (Options → Graphics). */
  atmosphere;
  brass;
  /** The map's static props, batched (buildMap; null with `?perfoff=propbatch`). */
  propBatches = null;
  /** The level's draw merge in progress (buildMap), and its outcome: draws before and after (null: not merged). */
  levelMerge = null;
  /** Level meshes before and after the merge, and the per-style meshes merged (by name; tests). */
  levelDraws = null;
  constructor(engine) {
    installAnimationPatches();
    installMaterialWalk();
    this.scene = new Scene(engine);
    installDeviceBudget(engine);
    trackAnimatedTargets(this.scene);
    if (perfOn("meshsel")) {
      selectLiveCandidates(this.scene);
      freezeStaticMaterials(this.scene, (m) => {
        if (!m.isWorldMatrixFrozen || m.skeleton) return false;
        let root = m;
        while (root.parent) root = root.parent;
        return /^(map_|prop_|static_)/.test(root.name);
      });
    }
    this.scene.clearColor = new Color4(0.52, 0.62, 0.72, 1);
    this.scene.skipPointerMovePicking = true;
    this.camera = createViewCamera("camera", this.scene);
    this.camera.minZ = 0.1;
    this.camera.maxZ = 4e3;
    this.camera.fov = DEFAULT_FOV;
    this.camera.inputs.clear();
    this.models = new ModelLibrary(this.scene);
    this.city = new CityVisuals(this.models);
    this.scenario = new ScenarioVisuals(this.scene);
    this.zoneVisuals = new ZoneVisuals(this.scene);
    this.characters = new CharacterLibrary(this.scene, { atlas: true });
    setInstanceWrap(freshMaterials);
    configureGovernor(typeof location === "undefined" ? "" : location.search, !!testMode() || typeof navigator !== "undefined" && navigator.webdriver === true);
    this.charTextures = perfOn("chartex") ? new CharacterTextures(this.scene, () => {
      const cap = currentCap();
      return cap === null || cap > CHARACTER_TEXTURE_FAR;
    }) : null;
    this.scenario.characters = this.characters;
    const turns = [];
    let lastTurn = performance.now();
    this.characters.turn = () => new Promise((go) => turns.push(go));
    this.scene.onBeforeRenderObservable.add(() => {
      const now2 = performance.now();
      const dt = now2 - lastTurn;
      for (let n = dt < BUILD_CATCH_UP_MS ? 1 : Math.floor(dt / 16); n > 0 && turns.length; n--) {
        turns.shift()();
        if (perfProbe.on) perfProbe.n[COUNT.built]++;
      }
      lastTurn = now2;
    });
    this.creatures = new CreatureLibrary(this.scene);
    this.characters.order = this.creatures.order = this.models.order = this.loadOrder;
    useLoadOrder(this.scene, this.loadOrder);
    this.foliage = new FoliageVisuals(this.scene, this.models);
    this.splats = new Splats(this.scene, () => this.physics);
    this.splats.layerMask = this.camera.layerMask;
    this.zoneVisuals.splats = this.splats;
    this.fires = new PatchFires(this.scene, this.splats);
    this.fires.lightHost = () => this.scenario.lightContainer;
    this.flashLights = new FlashLights(this.scene);
    this.flashLights.host = () => this.scenario.lightContainer;
    this.flashLights.room = () => maskRoom(this.scenario.lightMask, FIRE_LIGHTS_MAX);
    this.glowLights = new GlowLights(this.scene);
    this.glowLights.host = () => this.scenario.lightContainer;
    this.glowLights.room = () => maskRoom(this.scenario.lightMask, FIRE_LIGHTS_MAX + FLASH_LIGHT.pool.high);
    this.zoneVisuals.fires = this.fires;
    this.blastMarks = new BlastMarks({
      raycast: (from, dir, max) => this.physics?.raycast(from, dir, max) ?? null,
      surface: (at) => {
        const s = this.surfaceUnder({ x: at.x, y: at.y + 0.2, z: at.z });
        if (!s) return null;
        const st = impactStyle(s);
        return { chip: st.chip, dust: st.dust, glass: st.surface === "glass" };
      },
      scorch: (at, normal, size, from, optional) => this.splats.land("scorch", at, normal, size, { from, wall: false, optional }),
      burn: (key, splat, middle, radius, from, seconds) => this.fires.start(key, { splat, middle, radius, from, left: seconds, timed: true }),
      drift: (key, o) => this.fires.drift(key, o),
      debris: (at, color, size, count, speed) => this.debris(at, color, size, count, speed),
      puff: (at, color, size) => this.impacts.puff(at, color, size, 1.4, 0.5),
      grass: (x, z, reach, strength) => this.environment?.materials.blast(x, z, reach, strength),
      oilNear: (at, reach) => this.zoneVisuals.oilNear(at, reach)
    });
    this.blood = new BloodVisuals(this.scene, () => this.physics, this.splats);
    this.impacts = new ImpactVisuals(this.scene, () => this.physics);
    const lost = engine.onContextLostObservable.add(() => noteContextLost());
    const back = engine.onContextRestoredObservable.add(() => this.contextRestored());
    this.scene.onDisposeObservable.addOnce(() => {
      engine.onContextLostObservable.remove(lost);
      engine.onContextRestoredObservable.remove(back);
    });
    this.scenario.onBlockReset = (body) => this.impacts.clearHolesOn(body);
    this.throwArc = new ThrowArc(this.scene);
    this.blood.enabled = bloodPreference();
    this.blood.onFx = (key, at) => this.bloodFx(key, at);
    const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, 0.1), this.scene);
    hemi.intensity = 0.8;
    hemi.groundColor = new Color3(0.35, 0.33, 0.3);
    this.hemi = hemi;
    const sun = new DirectionalLight("sun", new Vector3(-0.4, -1, 0.3), this.scene);
    this.sunLight = sun;
    sun.intensity = 0.6;
    this.opticRoot = new TransformNode("opticRoot", this.scene);
    this.opticRoot.parent = this.camera;
    this.viewRoot = new TransformNode("viewRoot", this.scene);
    this.splats.exclude = [this.viewRoot];
    this.viewRoot.parent = this.opticRoot;
    this.scene.setRenderingOrder(1, (a, b) => {
      const ma = a.getMesh() === this.opticMask || a.getMesh().name === CLIP_NAME || a.getMesh().name === SHIELD_WINDOW_MASK;
      const mb = b.getMesh() === this.opticMask || b.getMesh().name === CLIP_NAME || b.getMesh().name === SHIELD_WINDOW_MASK;
      return ma === mb ? RenderingGroup.PainterSortCompare(a, b) : ma ? -1 : 1;
    });
    this.atmosphere = new Atmosphere(this.scene, this.camera, sun, this.viewRoot);
    this.skyEffects = new SkyEffects(this.scene, this.camera, this.atmosphere.quality);
    const envSize = perfOn("skyenv") ? environmentSize(this.atmosphere.quality, currentCap()) : 0;
    if (envSize > 0) {
      this.skyEnvironment = new SkyEnvironment(
        this.scene,
        envSize,
        () => this.backdropVisuals?.skyBoxes() ?? [],
        () => this.roofOver(this.camera.globalPosition),
        reduceFlashing
      );
      weaponsReflectSky(this.scene);
    }
    this.weather = new WeatherVisuals(this.scene, this.atmosphere.quality, (at) => !!this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: 1, z: 0 }, 40));
    this.flash = createStarFlash(this.scene, "muzzleFlash", 0.32);
    this.flash.renderingGroupId = 1;
    this.flash.billboardMode = Mesh.BILLBOARDMODE_NONE;
    void loadMuzzleFlashes();
    installFlashHold();
    this.vfx = new GodotVfx(this.scene);
    this.steadyArcs = new SteadyArcs(this.scene);
    this.glints = new ScopeGlints(this.scene);
    this.scene.onBeforeRenderObservable.add(() => this.followMuzzles(performance.now()));
    this.vfx.quality = this.atmosphere.quality;
    this.lasting = new LastingFx(this.vfx);
    this.statusFx = new StatusFx(this.lasting);
    this.propFlames = new PropFlames(this.lasting, this.atmosphere.quality !== "low");
    this.zoneVisuals.lasting = this.lasting;
    this.scenario.lasting = this.lasting;
    void GodotVfx.preload(...mappedPacks());
    this.flashRig = new MuzzleFlashRig(this.scene, "muzzleFlashRig", { renderingGroupId: 1 });
    this.flashRig.root.parent = this.viewRoot;
    this.brass = new StandardMaterial("brassMat", this.scene);
    this.brass.diffuseColor = new Color3(0.78, 0.6, 0.22);
    this.brass.specularColor = new Color3(0.9, 0.8, 0.5);
    instrumentRender(this.scene);
    Effect.PersistentMode = true;
  }
  /** A free camera made the active one, for map screenshots (tools/content/capture-map-shots.mjs). */
  photoCamera() {
    const cam = new FreeCamera("photo", this.camera.globalPosition.clone(), this.scene);
    cam.minZ = 0.1;
    cam.maxZ = 2e3;
    this.scene.activeCameras = [cam];
    this.scene.activeCamera = cam;
    return cam;
  }
  buildMap(doc, boxes) {
    this.ziplines = mapZiplines(doc.entities);
    const styler = new MapStyler(this.scene);
    styler.terrainDrawStep = loadGraphicsQuality() === "low" ? 2 : 1;
    styler.terrainBlend = loadGraphicsQuality() !== "low";
    const walls = cachedWallSections(doc, boxes);
    styler.build(doc, boxes, "map", walls.length ? (b) => b.breakWall !== void 0 : void 0);
    this.breakWalls?.dispose();
    this.breakWalls = null;
    if (walls.length) {
      this.breakWalls = new BreakWallVisuals(this.scene, styler);
      this.breakWalls.build(doc, [...boxes, ...buildMapDecor(doc)].filter((b) => b.breakWall === void 0));
    }
    const engine = this.scene.getEngine();
    if (perfOn("levelmerge") && !engine.isWebGPU && (engine.webGLVersion ?? 1) >= 2) {
      this.levelMerge = styler.merge("map", levelMipBias(window.devicePixelRatio || 1, renderRatio(loadRenderScale()))).catch((e) => {
        console.warn("level merge skipped:", e);
        return null;
      });
      void this.levelMerge.then((r) => this.levelDraws = r);
    }
    buildRoadMeshes(this.scene, doc, styler);
    mergePathMeshes(buildPathMeshes(this.scene, doc, doc.terrain, styler));
    const cycle = this.dayCycleSetup;
    const lookDoc = cycle ? { ...doc, timeOfDay: cycle.start } : doc;
    this.dayCycle?.dispose();
    this.dayCycle = null;
    this.eye?.dispose();
    this.eye = null;
    const backdropVisuals = new BackdropVisuals(this.scene, styler, this.models);
    backdropVisuals.cycling = !!cycle;
    this.backdropVisuals = backdropVisuals;
    const backdrop = backdropVisuals.build(lookDoc, boxes);
    if (backdropVisuals.sky) this.skyEffects.apply(lookDoc, backdrop, backdropVisuals.sky, !!cycle);
    this.weatherSky = backdropVisuals.sky;
    const t = doc.terrain;
    this.weatherGround = t ? t.baseY + [...t.heights].sort((a, b) => a - b)[Math.floor(t.heights.length * 0.2)] / 100 : 0;
    this.border?.dispose();
    this.border = new BorderVisuals(this.scene, styler, this.models);
    this.border.cycling = !!cycle;
    this.border.update(lookDoc, boxes);
    this.city.setMap(doc);
    this.liquids = mapLiquids(doc.entities);
    this.surfaces = surfaceMap(doc);
    this.physics?.free();
    this.fires.clear();
    this.flashLights.clear();
    this.splats.clear();
    try {
      this.physics = new EffectsWorld(boxes, mapTerrainMesh(doc), environmentShapes(doc));
      for (const w of walls) this.physics.addWallRemains(w.k, w.remains);
      this.physics.prewarm(RAGDOLL_PREWARM, RAGDOLL_PREWARM_BODIES);
    } catch {
      this.physics = null;
    }
    const blood = doc.blood ?? DEFAULT_BLOOD;
    this.blood.setLook(blood.color, blood.amount);
    this.scenario.surface = (m, t2) => styler.surfaceMaterial(doc, m, t2);
    this.scenario.liquids.levelBoxes = boxes;
    void this.foliage.grow(doc.terrain, boxes, doc.metadata.id, this.liquids.filter((l) => l.liquid === "water" || l.liquid === "swamp"));
    {
      const pickups = doc.entities.filter((e) => e.kind === "pickup" && !isAmmoBoxPickup(e));
      const solid2 = pickups.length ? [...boxes, ...blockBoxes(doc), ...propBoxes(doc)] : [];
      this.pickupBatch?.dispose();
      this.pickupBatch = pickups.length && perfOn("pickupbatch") ? new PickupBatch(this.scene) : null;
      for (const e of pickups) this.addPickup(e, e.item, pickupRoom(e.position, solid2));
    }
    const carried = new Set(doc.entities.flatMap((e) => e.kind === "mover" ? e.props ?? [] : []));
    const env = envBatchedOn() ? doc.entities.filter((e) => e.kind === "prop" && !carried.has(e.id) && EnvironmentVisuals.draws(e) && !isBreakableProp(e)) : [];
    if (env.length) {
      this.environment ??= new EnvironmentVisuals(this.scene, loadGraphicsQuality(), { shadowSets: perfOn("smallcasters") && loadGraphicsQuality() !== "low" });
      void this.environment.setPlacements(env, doc.terrain);
    }
    const drawnAsEnv = new Set(env.map((e) => e.id));
    const flush = propFlushLifts(doc, PROP_CONTACTS, boxes);
    this.propBatches?.dispose();
    const merge = perfOn("propmerge");
    this.propBatches = perfOn("propbatch") ? new PropBatches(this.scene, (path) => this.models.staticSources(path), SMALL_CASTER_REACH, perfOn("smallcasters") && loadGraphicsQuality() !== "low", merge, false, perfOn("propfade")) : null;
    const batches = this.propBatches;
    const copies = /* @__PURE__ */ new Map();
    const modelKey = (e) => `${e.model}|${e.variant ?? ""}`;
    for (const e of doc.entities) if (e.kind === "prop" && !drawnAsEnv.has(e.id) && !carried.has(e.id)) copies.set(modelKey(e), (copies.get(modelKey(e)) ?? 0) + 1);
    const indoor = perfOn("indoorshadow") ? indoorProps(doc, boxes) : () => false;
    const breakBatched = perfOn("breakbatch");
    const spawns = doc.entities.filter((e) => e.kind === "spawn").map((e) => e.position);
    for (const i of perfOn("propfade") ? propLoadOrder(doc.entities, spawns) : doc.entities.keys()) {
      const e = doc.entities[i];
      if (e.kind !== "prop" || drawnAsEnv.has(e.id)) continue;
      const breakable = isBreakableProp(e, !!doc.metadata.destruction);
      const n = copies.get(modelKey(e)) ?? 0;
      const batch = batches && (joinsPropBatch(n, breakable, !!getProp(e.model)?.breakable, breakBatched) || merge && !breakable) ? batches : null;
      const node = createPropNode(this.scene, this.models, e, `prop_${e.id}`, !carried.has(e.id), true, doc.terrain, batch, !carried.has(e.id) && indoor(e), breakable, n);
      if (!carried.has(e.id)) node.position.y += hungPropLift(boxes, e);
      const lift = flush.get(e.id);
      if (lift) node.position.addInPlaceFromFloats(lift[0], lift[1], lift[2]);
      this.props.set(i, node);
      const flame = getProp(e.model)?.flame;
      if (flame) this.propFlames.add(e.id, node, flame, e.scale, carried.has(e.id));
    }
    {
      const index = new Map(doc.entities.map((e, i) => [e.id, i]));
      const model = new Map(doc.entities.map((e) => [e.id, e.kind === "prop" ? e.model : ""]));
      this.propHoleTargets = propHoleTargets(
        propBoxes(doc, true),
        (id) => {
          const i = index.get(id);
          return i === void 0 ? void 0 : this.props.get(i);
        },
        (id) => model.get(id) ? propSurface(model.get(id)) : null,
        (id) => isRoundProp(model.get(id) ?? "")
      );
    }
    this.scenario.outdoorLamp = cycle ? /* @__PURE__ */ ((covered) => (e) => !INDOOR_FIXTURES.has(e.fixture ?? "ceiling") && !covered(e.position))(underCover(doc, boxes)) : null;
    this.scenario.build(doc.entities, doc);
    {
      const moving = new Set(doc.entities.flatMap((e) => e.kind === "mover" ? e.blocks : []));
      let pieces = glowPieces(doc.entities, (l) => LIQUID_LOOKS[l], null, moving);
      if (pieces.length) pieces = glowPieces(doc.entities, (l) => LIQUID_LOOKS[l], underCover(doc, boxes), moving);
      this.glowLights.setPieces(pieces);
      this.glowLights.setNight(1);
    }
    const border = this.border;
    this.cycleParts = {
      scene: this.scene,
      setTime: (look, sun) => {
        const sky = backdropVisuals.setTime(lookDoc, look, sun);
        this.weatherSky = sky;
        return sky;
      },
      relight: (sky) => {
        this.skyEffects.retime(sky, true);
        this.weather.relight(sky);
      },
      sunTurned: () => this.atmosphere.sunTurned(),
      holdShadows: (on) => this.atmosphere.holdShadowLight(on),
      // Low has no shadows: its light keeps the 5 s steps (the cheapest); Medium and High move it every frame.
      smooth: this.atmosphere.quality !== "low",
      setGlow: (k) => {
        backdropVisuals.setNightGlow(k);
        border?.setNightGlow(k);
        this.scenario.setDayLamps(k);
        this.glowLights.setNight(k);
      },
      calm: () => reduceFlashing()
    };
    this.cycleDoc = doc;
    if (cycle) this.dayCycle = new DayCycleView(this.cycleParts, cycle.start, cycle.minutes, doc);
    this.entrances = doc.entities.filter((e) => e.kind === "encounter" && (e.entrance ?? "none") !== "none");
    for (const m of [ROUND_40MM_MODEL, MICRO_ROCKET_MODEL, PG7_ROCKET_MODEL]) void this.models.load(m);
    for (const m of pickedAttachmentModels()) void this.models.load(m);
    void loadMuzzleFlashes().then(() => {
      if (this.scene.isDisposed) return;
      const ids = new Set(WEAPONS_BY_SLOT.map((w) => muzzleEffectFor(w)?.id).filter((id) => !!id));
      MuzzleFlashRig.warm(this.scene, [...ids]);
    });
    this.blood.warm();
    this.splats.warm();
    this.fires.warm();
    this.impacts.warm();
    void GodotVfx.preload(...mappedPacks()).then(() => {
      if (this.scene.isDisposed) return;
      const fx = this.effectsWanted ?? mappedEffects();
      if (!perfOn("startslices")) for (const r of fx) this.vfx.warm(r.pack, r.effect);
      else void sliced(fx, (r) => this.vfx.warm(r.pack, r.effect), START_SLICE_MS, () => this.scene.isDisposed);
    });
  }
  /** Guns warmed out of sight in play (a lean range's racks): as held in the world and as yours, a few frames, then freed. */
  async prewarmGuns(guns) {
    const stage = new TransformNode("prewarm_later", this.scene);
    stage.position.set(0, -1e4, 0);
    const copies = await Promise.all(
      guns.flatMap((path, i) => [
        ...[true, false].map((instanced, k) => (instanced ? this.models.instantiateWhole(path, `prewarm_later_${i}_${k}`) : this.models.instantiate(path, `prewarm_later_${i}_${k}`)).then((n) => (n.parent = stage, n), () => void 0)),
        this.models.instantiate(path, `prewarm_later_${i}_view`).then(
          (n) => {
            n.parent = this.viewRoot;
            n.position.set(0, -1e4, 0);
            for (const m of n.getChildMeshes()) m.renderingGroupId = 1;
            return n;
          },
          () => void 0
        )
      ])
    );
    if (this.scene.isDisposed) return 0;
    for (const c of copies) for (const m of c?.getChildMeshes() ?? []) m.alwaysSelectAsActiveMesh = true;
    await this.afterFrames(3, 2e3);
    if (!this.scene.isDisposed) await Promise.race([this.scene.whenReadyAsync(), new Promise((r) => setTimeout(r, 8e3))]);
    for (const c of copies) c?.dispose();
    stage.dispose();
    return this.scene.isDisposed ? 0 : this.shaderCount();
  }
  /**
   * The loading gate's shader warm-up (session.prepareMatch waits for it): a character of each look in the
   * match is built out of sight, every effect the map can play plays once out of sight, and the scene waits
   * until every shader they and the map need (shadow-map ones too) is built. Effect.PersistentMode (set in the
   * constructor) keeps those programs when the samples go, so the first sight of a model or an effect mid-match
   * doesn't stall on a shader build. Resolves with how many shader programs were built by then.
   */
  async prewarm(specs, guns = [], veiled = () => false, filesIn = () => {
  }, o = {}) {
    const t0 = performance.now();
    if (o.gunsOnly) return this.prewarmGuns(guns);
    if (this.levelMerge) await Promise.race([this.levelMerge, new Promise((r) => setTimeout(r, 15e3))]);
    if (this.propBatches) {
      await Promise.race([this.propBatches.settled(), new Promise((r) => setTimeout(r, 15e3))]);
      this.propBatches.live = true;
      await this.afterFrames(2, 1500);
    }
    const ready = () => this.scene.isDisposed ? Promise.resolve() : Promise.race([this.scene.whenReadyAsync(), new Promise((r) => setTimeout(r, 8e3))]);
    this.scenario.liquids.fx.warm(4e3);
    const stage = new TransformNode("prewarm", this.scene);
    stage.position.set(0, -1e4, 0);
    const place2 = this.scene.onBeforeRenderObservable.add(() => {
      const cam = this.scene.activeCamera;
      if (!cam || !veiled()) return void stage.position.set(0, -1e4, 0);
      const f = cam.getDirection(Vector3.Forward());
      const flat = Math.hypot(f.x, f.z) || 1;
      const c = cam.globalPosition;
      stage.position.set(c.x + f.x / flat * 7, c.y - 1.6, c.z + f.z / flat * 7);
      stage.rotation.y = Math.atan2(f.x, f.z) + Math.PI;
    });
    const spot = (n, i, row) => n.position.set((i % 8 - 3.5) * 0.9, 0, row + Math.floor(i / 8) * 1.2);
    const gunCopies = guns.flatMap((path, i) => [
      ...[true, false].map(
        (instanced, k) => (
          // As a crowd's hands and the pickups hold them (merged instances), and as a copy of its own.
          (instanced ? this.models.instantiateWhole(path, `prewarm_gun_${i}_${k}`) : this.models.instantiate(path, `prewarm_gun_${i}_${k}`)).then(
            (node) => {
              if (stage.isDisposed()) return void node.dispose();
              node.parent = stage;
              spot(node, i * 2 + k, 4.5);
              node.position.y = 1.2;
              return node;
            },
            () => void 0
          )
        )
      ),
      // And as your own first-person gun: under the view root, drawn over the world and catching no shadows (another
      // program than a copy in the world; the first gun of a kind in your hands built its own mid-match).
      this.models.instantiate(path, `prewarm_gun_${i}_view`).then(
        (node) => {
          if (stage.isDisposed()) return void node.dispose();
          node.parent = this.viewRoot;
          node.position.set(0, -1e4, 0);
          for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
          return node;
        },
        () => void 0
      )
    ]);
    const tracer = CreateLines("prewarm_tracer", { points: [new Vector3(0, 1, 0), new Vector3(0, 1.5, 3)] }, this.scene);
    tracer.color = Color3.White();
    tracer.isPickable = false;
    tracer.parent = stage;
    const canopies = [CHUTE_PARACHUTE, CHUTE_GLIDER].map((kind, i) => {
      const node = createCanopy(this.scene, `prewarm_canopy_${kind}`, kind);
      node.parent = stage;
      node.position.set((i - 0.5) * 6, 0, 9);
      return { node, kind };
    });
    const making = Promise.all(
      specs.slice(0, 32).map(
        (spec, i) => this.characters.create(spec, `prewarm_${i}`).then(
          (ch) => {
            if (stage.isDisposed()) return void ch.dispose();
            ch.root.parent = stage;
            spot(ch.root, i, 0);
            for (const g of ch.clips.values()) g.stop();
            return ch;
          },
          () => void 0
        )
      )
    );
    let effects = 0;
    try {
      await GodotVfx.preload(...mappedPacks());
      const ends = [];
      const start = (r) => {
        const end = this.vfx.warm(r.pack, r.effect, true);
        if (end) ends.push(end);
      };
      const fx = this.effectsWanted ?? mappedEffects();
      if (perfOn("startslices")) await sliced(fx, start, START_SLICE_MS, () => this.scene.isDisposed);
      else for (const r of fx) start(r);
      effects = ends.length;
      await this.afterFrames(4, 2500);
      await ready();
      for (const end of ends) end();
    } catch {
    }
    if (this.scene.isDisposed) return 0;
    const [made, held] = await Promise.all([making, Promise.all(gunCopies)]);
    if (this.auraWarm)
      for (const [i, ch] of made.entries()) {
        if (!ch || i > 3) continue;
        for (const m of ch.root.getChildMeshes()) {
          m.renderOutline = i % 2 === 0;
          m.renderOverlay = i % 2 === 1 || i === 2;
        }
      }
    filesIn();
    if (this.scene.isDisposed) return 0;
    for (const m of [...stage.getChildMeshes(), ...held.flatMap((g) => g?.getChildMeshes() ?? [])]) m.alwaysSelectAsActiveMesh = true;
    await this.afterFrames(3, 2e3);
    await ready();
    place2.remove();
    for (const c of canopies) {
      c.node.parent = null;
      for (const m of c.node.getChildMeshes()) m.alwaysSelectAsActiveMesh = false;
      releaseCanopy(this.scene, c.node, c.kind);
    }
    for (const ch of made) ch?.dispose();
    for (const g of held) g?.dispose();
    stage.dispose();
    this.prewarmed = { ms: Math.round(performance.now() - t0), shaders: this.shaderCount(), characters: made.filter(Boolean).length, effects, guns: held.filter(Boolean).length };
    return this.prewarmed.shaders;
  }
  /** What the loading gate's warm-up did (tests and perf96): how long it took, shader programs by then, samples. */
  prewarmed = null;
  /** After `n` rendered frames (or `ms` at most: a hidden tab renders none). */
  afterFrames(n, ms) {
    return new Promise((done) => {
      let left = n;
      const end = () => {
        this.scene.onAfterRenderObservable.remove(obs);
        clearTimeout(timer);
        done();
      };
      const obs = this.scene.onAfterRenderObservable.add(() => void (--left <= 0 && end()));
      const timer = setTimeout(end, ms);
    });
  }
  /** Cliffs, city blocks, fence, forest or shore along the boundary (built with the map). */
  border = null;
  /** Client-only physics for ragdolls, debris and blood (built with the map). */
  physics = null;
  blood;
  /** Wrapped splats (blood, oil, goo, scorch), laid over what they land on (splatDecals.ts). */
  splats;
  /** Burning patches' fires (patchFire.ts): their flames, smoke, embers and light. */
  fires;
  /** Short-lived lamps for shots and blasts (flashLights.ts; docs/LOOK.md, "Light from shots and blasts"). */
  flashLights;
  /** Steady lamps for glowing surfaces (glowLights.ts; docs/LOOK.md, "Light from glowing surfaces"). */
  glowLights;
  /** How hard each recently hit player was pushed (shots and blasts), for the ragdoll's throw. */
  pushes = /* @__PURE__ */ new Map();
  lastFrame = performance.now();
  /** `scale`: a chunk's own size (an instance of the unit debris box), which its shrinking away multiplies. */
  debrisBodies = [];
  /** The unit box every debris chunk is an instance of (one draw a pass however many lie about), white: each chunk's colour is its own. */
  debrisBase = null;
  impacts;
  /** Squads that come in through a vent, hatch, burrow or breach (their NPCs get an entrance). */
  entrances = [];
  throwArc;
  corpses = [];
  /** Players whose body is lying as a corpse and who haven't respawned yet. */
  lyingDead = /* @__PURE__ */ new Set();
  bodies = bodiesPreference();
  /** Bodies stay where they fall whatever the Bodies setting, and more of them (owner, 2026-11-11: Zombies' dead remain). The session sets it by mode. */
  keepBodies = false;
  /** Remember a push on a player (from a hit or a blast) so their ragdoll flies the right way if it kills them. */
  pushPlayer(slot, v2, max = 3.5) {
    const now2 = performance.now();
    const old = this.pushes.get(slot);
    const keep = old && now2 - old.t < 250 ? old.v : { x: 0, y: 0, z: 0 };
    const sum = { x: keep.x + v2.x, y: keep.y + v2.y, z: keep.z + v2.z };
    const flat = Math.hypot(sum.x, sum.z);
    const k = flat > max ? max / flat : 1;
    this.pushes.set(slot, { v: { x: sum.x * k, y: Math.min(sum.y, max * 0.9), z: sum.z * k }, t: now2, f: this.scene.getFrameId() });
    const anim = this.avatars.get(slot)?.anim;
    if (anim instanceof CreatureAnimator) anim.flinch();
  }
  /**
   * A round or blow landed on a player: their body flinches at the part hit
   * (head, torso, legs), harder for heavier hits, and a heavy hit plays the
   * hit reaction on the upper body (characterAnimator flinch).
   */
  flinchPlayer(slot, dir, zone, strength) {
    const a = this.avatars.get(slot);
    const anim = a?.anim;
    if (!a || !(anim instanceof CharacterAnimator)) return;
    const k = Math.min(1, strength / 2);
    anim.flinch(zone, dir, 0.45 + 0.55 * k, reduceFlashing());
    const eye = this.scene.activeCamera?.globalPosition;
    const near = !eye || Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z) <= SHOT_OVERLAY_REACH;
    if (strength >= 1.3 && near) anim.trigger(zone === 1 ? "hit_head" : "hit");
  }
  /** The low-health warning's grey (lowHealth.ts): colour taken off the world grade's saturation (`delta` ≤ 0). */
  setGradeSaturation(delta) {
    const c = this.scene.imageProcessingConfiguration.colorCurves;
    if (!c) return;
    const v2 = WORLD_GRADE.saturation + Math.round(delta * 2) / 2;
    if (c.globalSaturation !== v2) c.globalSaturation = v2;
  }
  cameraPosition() {
    const p = this.camera.position;
    return { x: p.x, y: p.y, z: p.z };
  }
  /**
   * A blast throws anyone near it, so the ones it kills fly up and away from
   * it with its force (shaped like the game's own throw, sim/impact.ts
   * blastThrow: out, and up harder from below).
   */
  blast(at, radius) {
    const force = Math.min(16, 6 + radius * 1.4);
    for (const [slot, a] of this.avatars) {
      const d = { x: a.root.position.x - at.x, y: a.root.position.y + 1 - at.y, z: a.root.position.z - at.z };
      const dist2 = Math.hypot(d.x, d.y, d.z);
      if (dist2 > radius * 1.5) continue;
      const speed = force * (1 - 0.6 * (dist2 / (radius * 1.5)));
      const flat = Math.hypot(d.x, d.z) || 1;
      const out = speed * 0.85;
      const up = speed * Math.max(0.5, 0.9 + 0.35 * (d.y / Math.max(0.3, dist2)));
      this.pushPlayer(slot, { x: d.x / flat * out, y: up, z: d.z / flat * out }, force);
    }
  }
  /** Where a player's chest is drawn (for blood on kills). */
  chestOf(slot) {
    const a = this.avatars.get(slot);
    if (!a) return null;
    return { x: a.root.position.x, y: a.root.position.y + 1.1, z: a.root.position.z };
  }
  /**
   * A fresh death becomes a dead body of the tier its place calls for (near or
   * in view: a full ragdoll; far: a cheap one; out of view: laid down), fitted
   * into the budget of awake ragdoll bodies: farther ragdolls drop a tier
   * first (ragdollBudget.ts). Every death ends up on the ground.
   */
  startRagdoll(slot, a, planes) {
    const root = a.anim?.skeletonRoot;
    if (!(a.anim instanceof CharacterAnimator) || !root || !this.physics) return;
    const push2 = this.pushes.get(slot);
    const died = a.diedAt ?? performance.now();
    const diedFrame = a.diedFrame ?? this.scene.getFrameId();
    const kept2 = !!push2 && (Math.abs(died - push2.t) < PUSH_KEEP_MS || Math.abs(diedFrame - push2.f) <= PUSH_KEEP_FRAMES);
    const fresh = kept2 ? push2.v : { x: 0, y: 0, z: 0 };
    this.deathPush.set(slot, Math.round(Math.hypot(fresh.x, fresh.y, fresh.z) * 10) / 10);
    const v2 = { x: a.vel.x * 0.6 + fresh.x, y: 0.5 + fresh.y, z: a.vel.z * 0.6 + fresh.z };
    const p = a.root.position;
    const cam = this.scene.activeCamera?.globalPosition;
    const dist2 = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 0;
    const view = planes ?? (this.scene.activeCamera ? Frustum.GetPlanes(this.scene.activeCamera.getTransformationMatrix()) : null);
    const seen = !view || inView(view, p.x, p.y + 0.9, p.z, CULL_RADIUS);
    const moving = this.movingRagdolls();
    const fov = this.scene.activeCamera?.fov ?? DEFAULT_FOV;
    const fit = fitBudget(tierFor(dist2, seen, governedShare(screenShare(dist2, fov))), dist2, moving.map((m) => ({ tier: m.body.tier, dist: m.dist })));
    for (const i of fit.drop) this.dropTier(moving[i].a);
    this.ragdollTiers[fit.tier]++;
    this.lastDeath = { slot, tier: fit.tier, dist: Math.round(dist2 * 10) / 10, seen };
    try {
      if (fit.tier === "posed") this.layDown(a, v2);
      else {
        a.anim.ragdoll(fit.tier === "cheap" ? "limp" : "stop");
        a.ragdoll = new Ragdoll(this.physics, a.anim.ch.joints, root, v2, fit.tier, facingOf(a));
      }
    } catch {
      a.ragdoll = void 0;
    }
  }
  /** The fresh deaths that may start their bodies this frame: the nearest RAGDOLL_BUDGET.startsPerFrame. */
  deathsToStart(poses, eye) {
    const fresh = [];
    for (const p of poses) {
      if (p.alive) continue;
      const a = this.avatars.get(p.slot);
      if (!a?.wasAlive || !(a.anim instanceof CharacterAnimator) || a.ragdoll) continue;
      fresh.push([p.slot, eye ? (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 : 0]);
    }
    if (fresh.length > RAGDOLL_BUDGET.startsPerFrame) fresh.sort((x, y) => x[1] - y[1]);
    return new Set(fresh.slice(0, RAGDOLL_BUDGET.startsPerFrame).map((f) => f[0]));
  }
  /** The last death's tier, distance from the camera and whether it was in view (tests). */
  lastDeath = null;
  /** The push (m/s) each player's last body started with (tests: a blast's dead fly with it). */
  deathPush = /* @__PURE__ */ new Map();
  /** Deaths so far by the tier they got (tests and the perf check read these). */
  ragdollTiers = { full: 0, cheap: 0, posed: 0 };
  /** Ragdolls still simulating, with their distance from the camera. */
  movingRagdolls() {
    const cam = this.scene.activeCamera?.globalPosition;
    const out = [];
    const add2 = (a) => {
      const r = a.ragdoll;
      if (!(r instanceof Ragdoll) || r.frozen) return;
      const p = a.root.position;
      out.push({ a, body: r, dist: cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 0 });
    };
    for (const a of this.avatars.values()) add2(a);
    for (const c of this.corpses) add2(c.a);
    return out;
  }
  /**
   * The nearest dead body along a ray whose ragdoll has come to rest (frozen), tested against a sphere at
   * its pelvis and one at its chest (it lies on the ground, so these cover most of it).
   */
  restingBodyOnRay(from, dir, len2) {
    let best = null;
    const test = (a) => {
      const r = a.ragdoll;
      if (!(r instanceof Ragdoll) || !r.frozen || !(a.anim instanceof CharacterAnimator)) return;
      for (const name of ["pelvis", "spine_02"]) {
        const j = a.anim.ch.joints.get(name);
        if (!j) continue;
        const c = j.getAbsolutePosition();
        const t = (c.x - from.x) * dir.x + (c.y - from.y) * dir.y + (c.z - from.z) * dir.z;
        if (t < 0 || t > len2 + 0.4) continue;
        const px = from.x + dir.x * t - c.x, py = from.y + dir.y * t - c.y, pz = from.z + dir.z * t - c.z;
        if (px * px + py * py + pz * pz > 0.3 * 0.3) continue;
        if (!best || t < best.t) best = { a, at: { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }, t };
      }
    };
    for (const c of this.corpses) test(c.a);
    for (const a of this.avatars.values()) test(a);
    return best ? { a: best.a, at: best.at } : null;
  }
  /** A resting body hit again: a ragdoll from the pose it lies in, if the budget has room (else it stays as it is). */
  rewake(a, push2) {
    const root = a.anim?.skeletonRoot;
    if (!(a.anim instanceof CharacterAnimator) || !root || !this.physics) return false;
    const p = a.root.position;
    const cam = this.scene.activeCamera?.globalPosition;
    const dist2 = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 0;
    const moving = this.movingRagdolls();
    const fit = fitBudget(tierFor(dist2, true), dist2, moving.map((m) => ({ tier: m.body.tier, dist: m.dist })));
    if (fit.tier === "posed") return false;
    for (const i of fit.drop) this.dropTier(moving[i].a);
    try {
      a.ragdoll?.dispose();
      a.anim.thawPose();
      a.anim.ragdoll(fit.tier === "cheap" ? "limp" : "stop");
      a.ragdoll = new Ragdoll(this.physics, a.anim.ch.joints, root, push2, fit.tier, facingOf(a));
      return true;
    } catch {
      return false;
    }
  }
  /** Past the budget: a full ragdoll carries on as a cheap one (same motion); a cheap one freezes where it is. */
  dropTier(a) {
    const r = a.ragdoll;
    const root = a.anim?.skeletonRoot;
    if (!(r instanceof Ragdoll) || !(a.anim instanceof CharacterAnimator)) return;
    if (r.tier === "cheap" || !root || !this.physics) {
      r.freeze();
      a.anim.freezePose();
      return;
    }
    const v2 = r.velocity;
    r.dispose();
    a.anim.ragdoll("limp");
    a.ragdoll = new Ragdoll(this.physics, a.anim.ch.joints, root, v2, "cheap", facingOf(a));
  }
  /** Out of view: no simulation; the body lies on the ground along the hit, in the death's final pose. */
  layDown(a, v2) {
    const anim = a.anim;
    const p = a.root.position;
    const hit = this.physics?.raycast({ x: p.x, y: p.y + 1, z: p.z }, { x: 0, y: -1, z: 0 }, 60);
    if (hit) p.y = p.y + 1 - hit.dist;
    if (Math.hypot(v2.x, v2.z) > 0.3) a.root.rotation.y = Math.atan2(-v2.x, -v2.z);
    a.root.rotation.x = 0;
    anim.lieDown();
    a.ragdoll = new PosedBody();
  }
  /** Dead bodies now: by tier, frozen, and physics bodies awake (the perf check reads these). */
  ragdollStats() {
    const out = { full: 0, cheap: 0, posed: 0, frozen: 0, awakeBodies: 0, pooled: this.physics?.pooledOut ?? 0, deaths: { ...this.ragdollTiers } };
    const add2 = (a) => {
      const r = a.ragdoll;
      if (!r) return;
      out[r.tier]++;
      if (r.frozen) out.frozen++;
      out.awakeBodies += r.bodies;
    };
    for (const a of this.avatars.values()) add2(a);
    for (const c of this.corpses) add2(c.a);
    return out;
  }
  /** Where a body that died without a ragdoll comes to rest: the first solid thing below it. */
  startFall(x, y, z) {
    const hit = this.physics?.raycast({ x, y: y + 0.3, z }, { x: 0, y: -1, z: 0 }, 200);
    return { y, vy: 0, ground: hit ? y + 0.3 - hit.dist : y };
  }
  stepFall(a, dt) {
    const f = a.fall;
    if (f.y <= f.ground) return;
    f.vy -= PLAYER.gravity * dt;
    f.y = Math.max(f.ground, f.y + f.vy * dt);
    a.root.position.y = f.y;
  }
  /** The fallen body becomes a corpse that outlives the player's respawn. */
  toCorpse(slot, a) {
    this.avatars.delete(slot);
    this.atmosphere.shadowless.delete(a.root);
    this.lyingDead.add(slot);
    a.tag?.node.dispose(false, a.tag.node instanceof Mesh);
    a.tag = void 0;
    a.aura?.setEnabled(false);
    a.jet?.setEnabled(false);
    a.trolley?.setEnabled(false);
    a.crown?.setEnabled(false);
    a.hitbox?.hide();
    this.dropCanopy(a);
    a.flash?.setEnabled(false);
    a.flashRig?.hide();
    this.dropAvatarPair(a);
    this.corpses.push({ a, slot, born: performance.now() });
    while (this.corpses.length > (this.keepBodies ? MAX_CORPSES_KEPT : MAX_CORPSES)) this.retireAvatar(this.corpses.shift().a);
  }
  /** Ray test against the level's static shapes (null before the map is built). */
  raycastLevel(from, dir, maxDist) {
    return this.physics?.raycast(from, dir, maxDist) ?? null;
  }
  /** Bodies currently lying in the level (for tests). */
  corpseCount() {
    return this.corpses.length;
  }
  /** Remove every body (a new round). */
  clearCorpses() {
    for (const c of this.corpses) this.retireAvatar(c.a);
    this.corpses = [];
    this.lyingDead.clear();
  }
  // ---------------------------------------------------------------- shots
  /** World position of your own gun's muzzle (the viewmodel), or null while it isn't shown. */
  localMuzzle(off = false) {
    if (!this.viewmodel || !this.viewRoot.isEnabled(false)) return null;
    const root = off && this.pairShown() ? this.viewRoot2 : this.viewRoot;
    root.computeWorldMatrix(true);
    const p = Vector3.TransformCoordinates(new Vector3(this.muzzleX, this.muzzleY, this.muzzleZ + 0.02), root.getWorldMatrix());
    return { x: p.x, y: p.y, z: p.z };
  }
  /** Whether the left arm of a pair has loaded (tests). */
  hasPairArm() {
    return !!this.fpArms2?.anim;
  }
  /** Whether the second gun of a pair is drawn in your left hand now. */
  pairShown() {
    return !!this.viewRoot2 && this.pairUp > 0 && !!this.viewmodel2 && this.viewmodel2.isEnabled(false) && this.viewRoot2.isEnabled(false);
  }
  /** World position of a remote player's muzzle, or null when their gun isn't drawn (or not yet in their hands). */
  muzzleOf(slot, off = false) {
    const a = this.avatars.get(slot);
    const m = off && a?.pair?.muzzle && a.pair.up > 0 ? a.pair.muzzle : a?.muzzle;
    if (!m || m.node.isDisposed() || !m.node.isEnabled(false)) return null;
    m.node.computeWorldMatrix(true);
    const p = Vector3.TransformCoordinates(m.local, m.node.getWorldMatrix());
    return { x: p.x, y: p.y, z: p.z };
  }
  /**
   * The muzzle an effect leaves, asked each frame it draws (muzzleAnchor.ts): yours (`local`) is the first-person
   * gun's, else your character's held gun in third person (`slot`, yours); anyone else's is their character's held
   * gun. Null when there's no gun to follow (a turret, a fence).
   */
  muzzleAnchor(o) {
    const slot = o.slot !== void 0 && o.slot >= 0 ? o.slot : null;
    if (o.local) return () => this.localMuzzle(o.off) ?? (slot === null || (this.avatars.get(slot)?.hiddenSelf ?? true) ? null : this.muzzleOf(slot, o.off));
    return slot === null ? null : () => this.muzzleOf(slot, o.off);
  }
  /**
   * Draw one round of a shot: it leaves the muzzle, flies to where the game
   * says it landed, and then the target reacts: blood on a body (strength by
   * damage, more on a head), or a hole, sparks and dust on a wall. Bodies
   * lying in the way take the hit too and are knocked about.
   */
  shotVisual(o) {
    if (o.def?.view.beam) {
      const anchor2 = this.muzzleAnchor(o);
      const from2 = anchor2?.() ?? o.muzzle ?? { x: o.eye.x, y: o.eye.y - 0.08, z: o.eye.z };
      if (reduceFlashing() && o.def.fireIntervalTicks <= 15) this.steadyArcs.hit(`beam:${o.local ? o.off ? "me2" : "me" : `${o.slot ?? "other"}${o.off ? ":2" : ""}`}`, [from2, o.to], o.def.view.tracer, void 0, anchor2);
      else this.addShot(o.def, from2, o.to, o.color, void 0, anchor2);
      this.landOwn(o);
      return;
    }
    const anchor = this.muzzleAnchor(o);
    const from = o.muzzle ?? anchor?.() ?? { x: o.eye.x, y: o.eye.y - 0.1, z: o.eye.z };
    this.impacts.fire(from, o.to, o.color, o.land === false ? void 0 : () => this.landOwn(o), o.local ? 1.5 : 0, { ...o.speed ? { speed: o.speed } : {}, ...o.tracer === false ? { tracer: false } : {}, start: anchor });
  }
  /**
   * A round lands as shotVisual drew it. Your own (`round`, ownRounds.ts): nothing when the match has already said it
   * went elsewhere, else its hole is kept with it for the match's word.
   */
  landOwn(o) {
    if (o.round?.dropped) return;
    const hole = this.landRound(o);
    if (o.round) landed(o.round, hole);
  }
  /** What happens where a round lands (see shotVisual): the hole it left, if any. */
  landRound(o) {
    const d = { x: o.to.x - o.eye.x, y: o.to.y - o.eye.y, z: o.to.z - o.eye.z };
    const len2 = Math.hypot(d.x, d.y, d.z) || 1;
    const dir = { x: d.x / len2, y: d.y / len2, z: d.z / len2 };
    const hit = this.physics?.raycastRagdoll(o.eye, dir, len2);
    const owner = hit ? this.movingRagdolls().find((m) => m.body.owns(hit.body)) : void 0;
    const body = owner ? hit : null;
    if (body) {
      const at = { x: o.eye.x + dir.x * body.dist, y: o.eye.y + dir.y * body.dist, z: o.eye.z + dir.z * body.dist };
      body.body.applyImpulseAtPoint({ x: dir.x * 4 * o.strength, y: dir.y * 4 * o.strength + 0.4, z: dir.z * 4 * o.strength }, at, true);
      this.blood.hit(at, dir, o.strength, owner?.a.blood);
      owner?.body.kick();
    } else {
      const rest = this.restingBodyOnRay(o.eye, dir, len2);
      if (rest) {
        const push2 = { x: dir.x * 2.5 * o.strength, y: 0.6 + dir.y * 2.5 * o.strength, z: dir.z * 2.5 * o.strength };
        if (this.rewake(rest.a, push2)) this.blood.hit(rest.at, dir, o.strength, rest.a.blood);
      }
    }
    if (o.victim !== null && o.zone === SHIELD_ZONE) {
      const calm2 = reduceFlashing();
      const code = this.avatars.get(o.victim)?.shieldCode;
      const style = impactStyle(code && weaponByCode(code)?.id === "core.zulu_shield" ? "wood" : "metal");
      this.impacts.wallImpact(o.to, { x: -dir.x, y: -dir.y, z: -dir.z }, Math.min(1.2, 0.6 + o.strength * 0.3), { ...style, hole: false, calm: calm2 });
      if (!calm2 || style.sparks === 0) this.accent(style.accent, o.to, { x: -dir.x, y: -dir.y, z: -dir.z });
      return null;
    }
    if (o.victim !== null) {
      this.blood.hit(o.to, dir, o.zone === 1 ? o.strength * 1.8 : o.strength, this.bloodKind(o.victim));
      this.accent(impactStyle("flesh").accent, o.to);
      return null;
    }
    const pane = this.scenario.glass.strike(o.eye, o.to);
    if (pane) {
      this.impacts.glassChips(pane.point, pane.normal, 4);
      return null;
    }
    const calm = reduceFlashing();
    const block = this.scenario.strikeBlock(o.eye, o.to);
    if (block) {
      const style = impactStyle(materialSurface(block.material ?? ""));
      const size = Math.min(1.6, 0.7 + o.strength * 0.4);
      this.impacts.wallImpact(block.point, block.normal, size, { ...style, hole: false, calm });
      const hole = style.hole !== false ? this.impacts.holeOn(block.body, block.local.point, block.local.normal, size, style.surface) : null;
      if (!calm || style.sparks === 0) this.accent(style.accent, block.point, block.normal);
      return hole;
    }
    const prop = strikeProp(this.propHoleTargets, o.eye, o.to);
    if (prop) {
      const style = impactStyle(prop.surface ?? "concrete");
      const size = Math.min(1.6, 0.7 + o.strength * 0.4);
      this.impacts.wallImpact(prop.point, prop.normal, size, { ...style, hole: false, calm });
      const hole = style.hole !== false ? this.impacts.holeOnProp(prop.node, prop.local.point, prop.local.normal, size, prop.surface) : null;
      if (!calm || style.sparks === 0) this.accent(style.accent, prop.point, prop.normal);
      return hole;
    }
    const wall = this.impacts.surfaceHit(o.eye, o.to);
    if (wall) {
      const style = impactStyle(wall.surface ?? surfaceOfFace(wall.box, wall.normal, wall.point, this.surfaces));
      const hole = this.impacts.wallImpact(wall.point, wall.normal, Math.min(1.6, 0.7 + o.strength * 0.4), { ...style, calm });
      if (!calm || style.sparks === 0) this.accent(style.accent, wall.point, wall.normal);
      return hole;
    }
    return null;
  }
  /**
   * A projectile with no blast of its own landed (protocol `land`; projectileLand.ts has each look's style): the Blaster
   * X-42's energy splash and scorch, a nail's or arrow's mark as a round of its weight, a slime's splat; on a body its
   * blood and hit puff. Calm under Reduce flashing (an unlit, dimmer, slower puff, fewer sparks). Returns what it drew
   * (tests and the flicker check): 'surface', 'body' or null.
   */
  projectileLand(o) {
    const style = landStyle(o.look, reduceFlashing());
    if (!style) return null;
    this.landsDrawn++;
    const d = { x: o.to.x - o.from.x, y: o.to.y - o.from.y, z: o.to.z - o.from.z };
    const len2 = Math.hypot(d.x, d.y, d.z) || 1;
    const dir = { x: d.x / len2, y: d.y / len2, z: d.z / len2 };
    if (o.victim !== null) {
      if (style.body.blood > 0) this.blood.hit(o.to, dir, style.body.blood, this.bloodKind(o.victim));
      const g2 = style.body.glow;
      if (g2) this.impacts.puff(o.to, g2.hex, g2.size, g2.life, g2.rise, g2.glow);
      return "body";
    }
    const surface = style.surface;
    if ("round" in surface) {
      this.landRound({ eye: { x: o.to.x - dir.x * 0.6, y: o.to.y - dir.y * 0.6, z: o.to.z - dir.z * 0.6 }, to: { x: o.to.x + dir.x * 0.1, y: o.to.y + dir.y * 0.1, z: o.to.z + dir.z * 0.1 }, victim: null, zone: 0, strength: o.bounce ? surface.round * 0.5 : surface.round });
      return "surface";
    }
    const eye = { x: o.to.x - dir.x * 0.6, y: o.to.y - dir.y * 0.6, z: o.to.z - dir.z * 0.6 };
    const wall = this.impacts.surfaceHit(eye, { x: o.to.x + dir.x * 0.1, y: o.to.y + dir.y * 0.1, z: o.to.z + dir.z * 0.1 });
    const at = wall?.point ?? o.to;
    const n = wall?.normal ?? { x: -dir.x, y: -dir.y, z: -dir.z };
    if (surface.sparks > 0 || surface.scorch > 0 && wall && !o.bounce) this.impacts.wallImpact(at, n, surface.scorch || 1, { sparks: surface.sparks, dust: null, dustSize: 0, hole: !!wall && !o.bounce && surface.scorch > 0 });
    const g = surface.glow;
    if (g) this.impacts.puff({ x: at.x + n.x * 0.06, y: at.y + n.y * 0.06, z: at.z + n.z * 0.06 }, g.hex, g.size, g.life, g.rise, g.glow);
    return "surface";
  }
  /** Projectile landings drawn (tests, the flicker check). */
  landsDrawn = 0;
  /** Whether a roof or the floor above covers `at` (straight up, within 40 m; the weather's and the indoor fill's test): a blast there rings in the room echo (sessionAudio). */
  roofOver(at) {
    return !!this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: 1, z: 0 }, 40);
  }
  /**
   * The room at `at` (audio/roomEcho.ts; null: not indoors): a level box straight overhead within 40 m (terrain and
   * trees' limbs aren't a roof) and walls on most of eight level sides within ROOM.reach. Nine ray casts; the
   * listener's room is probed four times a second, sounds' rooms through RoomCache.
   */
  roomShape(at) {
    const w = this.physics;
    return w ? probeRoom((from, dir, max) => w.raycast(from, dir, max), at) : null;
  }
  /** The surface type a round from `from` landing at `to` struck in the level (null: nothing there, or a body). */
  surfaceStruck(from, to) {
    const block = this.scenario.strikeBlock(from, to);
    if (block) return materialSurface(block.material ?? "");
    const prop = strikeProp(this.propHoleTargets, from, to);
    if (prop) return prop.surface;
    const wall = this.impacts.surfaceHit(from, to);
    return wall ? wall.surface ?? surfaceOfFace(wall.box, wall.normal, wall.point, this.surfaces) : null;
  }
  /**
   * The surface type under feet at `at` (footsteps; looked up from the map on this machine, nothing is sent): the first
   * level surface within a metre below, else null (in the air, or no map yet).
   */
  surfaceUnder(at) {
    const hit = this.physics?.raycast({ x: at.x, y: at.y + 0.4, z: at.z }, { x: 0, y: -1, z: 0 }, 1.4);
    if (!hit) return null;
    return hit.surface ?? surfaceOfFace(hit.box, hit.normal, at, this.surfaces);
  }
  /** The accent of a surface hit somewhere other than the level (a round going into water). */
  surfaceAccent(surface, at) {
    this.accent(impactStyle(surface).accent, at);
  }
  /** A minor effect near the camera (an impact's accent): skipped far away and when many effects are playing. */
  accent(fx, at, up) {
    if (!fx) return;
    const cam = this.scene.activeCamera?.globalPosition;
    if (cam && Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) > ACCENT_RANGE) return;
    this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale: fx.scale, minor: true, ...up ? { up: new Vector3(up.x, up.y, up.z) } : {} });
  }
  /** `at` moved `by` metres toward the camera (an effect on a body: on its near side, not inside it). */
  towardCamera(at, by) {
    const cam = this.scene.activeCamera?.globalPosition;
    if (!cam) return at;
    const d = Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z);
    if (d < by * 2) return at;
    const k = by / d;
    return { x: at.x + (cam.x - at.x) * k, y: at.y + (cam.y - at.y) * k, z: at.z + (cam.z - at.z) * k };
  }
  /**
   * A size for a burst at `at` that keeps it as big on screen as it is 3 m off (fxMap.ts farFxSize: 1 nearer, at most 4): a pickup's sparkle or a streak's burst seen across a room reads, and one beside you is no bigger.
   */
  farSize(at) {
    const cam = this.scene.activeCamera?.globalPosition;
    if (!cam) return 1;
    return farFxSize(Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z));
  }
  /** What a slot's character bleeds (its look's `blood`; null: the map's, or nobody drawn there). */
  bloodKind(slot) {
    return this.avatars.get(slot)?.blood ?? null;
  }
  /** When each blood effect last played (performance.now ms), for Reduce flashing's one a second. */
  bloodFxAt = /* @__PURE__ */ new Map();
  /** Blood effects started (the `flashing` flow's `blood` moment reads it). */
  bloodFxPlayed = 0;
  /**
   * A blood kind's pack effect at a hit (content/vfx.json map.gameplay `blood.oil` sparks, `blood.spirit` wisp): minor
   * (dropped when many effects play, past the accents' range). Reduce flashing: smaller and dimmer, eased in, and at
   * most one of each a second (no crackle under a machine gun's stream).
   */
  bloodFx(key, at) {
    const fx = gameplayFx(key);
    if (!fx) return;
    const cam = this.scene.activeCamera?.globalPosition;
    if (cam && Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) > ACCENT_RANGE) return;
    const calm = reduceFlashing();
    const now2 = performance.now();
    if (now2 - (this.bloodFxAt.get(key) ?? -Infinity) < (calm ? 1e3 : 60)) return;
    this.bloodFxAt.set(key, now2);
    this.bloodFxPlayed++;
    const near = this.towardCamera(at, 0.3);
    const soft = key === "blood.spirit" ? SPIRIT_GAIN : 1;
    this.vfx.play(fx.pack, fx.effect, new Vector3(near.x, near.y, near.z), { scale: fx.scale * (calm ? CALM_MOMENT.scale : 1), minor: true, ...fx.tint ? { tint: fx.tint } : {}, ...calm ? { gain: CALM_MOMENT.gain * soft, fadeIn: BLAST_FADE_IN } : soft < 1 ? { gain: soft, fadeIn: BLAST_FADE_IN } : {} });
  }
  /** A moment of play's effect (content/vfx.json map.gameplay: `pickup.health`, `spawn`, `portal`, `pad`, `trap.shock`, `zipline` …). */
  playGameplayFx(key, at, o = {}) {
    const fx = gameplayFx(key);
    if (!fx) return false;
    const cam = this.scene.activeCamera?.globalPosition;
    if (cam && Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) > ACCENT_RANGE * 2) return false;
    const calm = !!o.calmable && reduceFlashing();
    return this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale: fx.scale * (o.size ?? 1) * (calm ? CALM_MOMENT.scale : 1), minor: !o.calmable, ...fx.tint ? { tint: fx.tint } : {}, ...calm ? { gain: CALM_MOMENT.gain, fadeIn: BLAST_FADE_IN } : {} });
  }
  /**
   * A stylised hit from Binbun's Hit FX (godotVfx.ts; content/vfx.json map.weaponImpacts): `melee` on a body, else
   * where a round of `def` lands when that weapon has an impact of its own (the railgun). False when it has none or the pack isn't in.
   */
  hitFx(at, kind) {
    const fx = kind === "melee" ? meleeImpact(Math.random() < 0.5) : weaponImpact(kind);
    return !!fx && this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale: fx.scale });
  }
  /** A brief muzzle flash on a remote player's gun: the pack's flash for that weapon (muzzleFlash.ts), else the plain star. */
  remoteFlash(slot, def, alt = false, off = false, gated = false, together = false) {
    const a = this.avatars.get(slot);
    if (!a?.muzzle) return;
    const pair = a.pair?.muzzle && a.pair.up > 0 ? a.pair : null;
    if (pair && def && !gated && !pair.gate.allow({ tick: Math.round(performance.now() / (1e3 / TICK_RATE)), gun: off ? "left" : "right", interval: def.fireIntervalTicks, paired: true, calm: reduceFlashing(), together })) {
      this.remotePairFlashes.skipped++;
      return;
    }
    if (pair) this.remotePairFlashes[off ? "left" : "right"]++;
    const set = off && pair ? pair : a;
    const barrel = alt ? def?.view.altShot : void 0;
    const fm = def && !alt ? attachmentModsFor(def, slot).flash ?? 1 : 1;
    if (fm <= 0) return;
    const mult = reduceFlashing() ? Math.min(1, fm) : fm;
    if (set.muzzle) this.flashLights.muzzle(`p${slot}${set === a ? "" : "b"}`, this.muzzleAt(set.muzzle), Math.min(1, mult));
    const fx = barrel ? { id: barrel.flash.effect, scale: barrel.flash.scale ?? 0.2 } : def ? muzzleEffectFor(def) : null;
    if (barrel?.smoke && set.muzzle) {
      set.muzzle.node.computeWorldMatrix(true);
      const m = set.muzzle.node.getWorldMatrix();
      const at = Vector3.TransformCoordinates(set.muzzle.local, m);
      const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
      this.muzzleSmoke(at, fwd, barrel.smoke);
      this.smokeClouds.remote++;
    }
    const near = Vector3.DistanceSquared(a.root.position, this.camera.globalPosition) < REMOTE_FLASH_RANGE * REMOTE_FLASH_RANGE;
    if (fx && near && MuzzleFlashRig.ready() && (set.flashRig || this.remoteRigs < MAX_REMOTE_RIGS)) {
      if (!set.flashRig) {
        set.flashRig = new MuzzleFlashRig(this.scene, `${a.root.name}_flashRig${set === a ? "" : "2"}`);
        this.remoteRigs++;
      }
      const calm = reduceFlashing();
      if (set.flashRig.fire(fx.id, fx.scale * 1.25 * mult * (calm ? SAFE_MUZZLE.scale : 1), calm ? SAFE_MUZZLE.opacity : 1)) {
        this.placeRemoteFlash(set);
        return;
      }
    }
    set.flash ??= this.createFlash(`${a.root.name}${set === a ? "" : "_2"}`);
    set.flashUntil = performance.now() + 55;
    kickFlash(set.flash, mult * (reduceFlashing() ? SAFE_MUZZLE.scale : 1), reduceFlashing() ? SAFE_MUZZLE.opacity : 1);
  }
  /** Other players' pairs' flashes (tests, the flicker check): drawn per gun, and left out by the shared flash's gate. */
  remotePairFlashes = { right: 0, left: 0, skipped: 0 };
  /** Put a remote flash rig at the muzzle, pointing down the barrel. */
  /** A gun's muzzle in the world (its node's matrix as last drawn), for its flash's light. */
  muzzleAt(m) {
    return Vector3.TransformCoordinatesToRef(m.local, m.node.getWorldMatrix(), this.muzzleScratch);
  }
  muzzleScratch = new Vector3();
  placeRemoteFlash(a) {
    if (!a.flashRig || !a.muzzle) return;
    a.muzzle.node.computeWorldMatrix(true);
    const m = a.muzzle.node.getWorldMatrix();
    const at = Vector3.TransformCoordinates(a.muzzle.local, m);
    const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
    a.flashRig.root.position.copyFrom(at);
    a.flashRig.root.lookAt(at.add(fwd));
  }
  createFlash(name) {
    return createStarFlash(this.scene, `${name}_flash`, 0.55);
  }
  /** Step the effects physics and everything riding on it. */
  updateEffects() {
    const now2 = performance.now();
    const wall = Math.min(1, (now2 - this.lastFrame) / 1e3);
    const dt = Math.min(0.1, wall);
    this.lastFrame = now2;
    const prof = perfProbe.on;
    let t = prof ? now2 : 0;
    this.propFlames.want(this.camera.globalPosition);
    if (prof) t = perfProbe.add(SYS.flames, t);
    {
      const cam = this.scene.activeCamera;
      const planes = cam ? Frustum.GetPlanes(cam.getTransformationMatrix()) : null;
      this.lasting.update(this.camera.globalPosition, planes ? (at, r) => inView(planes, at.x, at.y, at.z, r) : void 0);
    }
    if (prof) t = perfProbe.add(SYS.fx, t);
    this.propFlames.show();
    if (prof) t = perfProbe.add(SYS.flames, t);
    if (this.vfx.count) {
      if (this.sunLight) this.vfx.setLight(this.sunLight.direction.clone(), this.sunLight.diffuse.scale(this.sunLight.intensity), (this.hemi?.diffuse ?? Color3.White()).scale((this.hemi?.intensity ?? 0.8) * 0.7));
      this.vfx.update(dt * 1e3);
    }
    this.impacts.update(wall);
    if (prof) t = perfProbe.add(SYS.fx, t);
    for (const a of this.avatars.values()) if (a.fall && !a.ragdoll) this.stepFall(a, dt);
    for (const c of this.corpses) if (c.a.fall && !c.a.ragdoll) this.stepFall(c.a, dt);
    if (this.physics) {
      this.physics.step(dt);
      const settle = (a) => {
        if (!a.ragdoll || a.ragdoll.frozen) return;
        if (prof) perfProbe.n[COUNT.ragdolls]++;
        if (a.ragdoll.update() && a.anim instanceof CharacterAnimator) a.anim.freezePose();
      };
      for (const a of this.avatars.values()) settle(a);
      const eye = this.camera.globalPosition;
      this.corpses = this.corpses.filter((c) => {
        settle(c.a);
        if (this.crowd && Math.hypot(c.a.root.position.x - eye.x, c.a.root.position.z - eye.z) > governed(CROWD_SHADOW_REACH, 0.4)) this.atmosphere.shadowless.add(c.a.root);
        else this.atmosphere.shadowless.delete(c.a.root);
        if (this.bodies !== "fade" || this.keepBodies) return true;
        const age = (now2 - c.born) / 1e3 - CORPSE_STAY;
        if (age <= 0) return true;
        if (age >= CORPSE_SINK) {
          this.retireAvatar(c.a);
          return false;
        }
        if (c.a.ragdoll) {
          c.a.ragdoll.dispose();
          c.a.ragdoll = void 0;
          if (c.a.anim instanceof CharacterAnimator) c.a.anim.thawPose();
        }
        c.a.root.position.y -= dt * 0.5;
        return true;
      });
      this.debrisBodies = this.debrisBodies.filter((d) => {
        const age = (now2 - d.born) / 1e3;
        if (age > DEBRIS_LIFE || this.physics.belowWorld(d.body.translation().y)) {
          d.mesh.dispose();
          this.physics.remove(d.body);
          return false;
        }
        const t2 = d.body.translation();
        const r = d.body.rotation();
        d.mesh.position.set(t2.x, t2.y, t2.z);
        d.mesh.rotationQuaternion = new Quaternion(r.x, r.y, r.z, r.w);
        if (age > DEBRIS_LIFE - 0.6) d.mesh.scaling.setAll((d.scale ?? 1) * Math.max(0.01, (DEBRIS_LIFE - age) / 0.6));
        return true;
      });
    }
    if (prof) t = perfProbe.add(SYS.ragdoll, t);
    this.blood.update(wall);
    this.fires.update(this.camera.globalPosition);
    this.flashLights.update(this.camera.globalPosition);
    this.glowLights.update(this.camera.globalPosition);
    this.splats.update();
    if (prof) {
      perfProbe.add(SYS.fx, t);
      perfProbe.n[COUNT.lasting] = this.lasting.count;
      perfProbe.n[COUNT.effects] = this.vfx.count + this.effects.length;
    }
  }
  dropCanopy(a) {
    if (a.canopy) releaseCanopy(this.scene, a.canopy.node, a.canopy.kind);
    a.canopy = void 0;
  }
  localCanopy;
  /** Your own slot (from updateAvatars): your first-person parachute wears its colours, as others see it. */
  canopySlot = 0;
  /** Your own canopy in first person (overhead, where looking up shows it); null packs it away. */
  updateLocalCanopy(pos, yaw, kind) {
    if (this.localCanopy && (this.localCanopy.kind !== kind || !pos)) {
      releaseCanopy(this.scene, this.localCanopy.node, this.localCanopy.kind);
      this.localCanopy = void 0;
    }
    if (!pos || !kind) return;
    this.localCanopy ??= { node: createCanopy(this.scene, "canopy_local", kind, this.canopySlot), kind };
    placeCanopy(this.localCanopy.node, pos, yaw, performance.now(), 0);
  }
  /** A jetpack flame (a glowing cone pointing down behind the shoulders). */
  /** The map's ziplines (riders' poses name one by index). */
  ziplines = [];
  localTrolley;
  /**
   * A zipline trolley: a steel block with two grooved wheels riding the
   * cable and a T-bar hanging down to the rider's hands. Built at the origin
   * with the cable along +Z at y 0; `parent` places it.
   */
  createTrolley(name, parent, y) {
    const root = new TransformNode(name, this.scene);
    root.parent = parent;
    root.position.y = y;
    const steel = glow(this.scene, "trolleySteel", "#3a3f46", 0.15);
    const bright = glow(this.scene, "trolleyBright", "#c9ccd0", 0.2);
    const part = (m, x, py, z) => {
      m.parent = root;
      m.position.set(x, py, z);
      m.isPickable = false;
      return m;
    };
    part(CreateBox(`${name}_body`, { width: 0.07, height: 0.18, depth: 0.36 }, this.scene), 0.06, -0.02, 0).material = steel;
    for (const z of [-0.12, 0.12]) {
      const wheel = part(CreateCylinder(`${name}_wheel`, { diameter: 0.11, height: 0.05, tessellation: 12 }, this.scene), 0, 0.03, z);
      wheel.rotation.z = Math.PI / 2;
      wheel.material = bright;
    }
    const rod = part(CreateCylinder(`${name}_rod`, { diameter: 0.03, height: 0.3, tessellation: 6 }, this.scene), 0.06, -0.26, 0);
    rod.material = steel;
    const bar = part(CreateCylinder(`${name}_bar`, { diameter: 0.035, height: 0.5, tessellation: 6 }, this.scene), 0.06, -0.41, 0);
    bar.rotation.z = Math.PI / 2;
    bar.material = bright;
    return root;
  }
  /** Your own trolley in first person (overhead, where looking up shows it); null puts it away. */
  updateLocalTrolley(pos, zip, scale = 1) {
    const line = zip !== void 0 ? this.ziplines[zip] : void 0;
    if (!pos || !line) {
      this.localTrolley?.setEnabled(false);
      return;
    }
    this.localTrolley ??= this.createTrolley("trolley_local", null, 0);
    this.localTrolley.setEnabled(true);
    this.localTrolley.position.set(pos.x, pos.y + hangDepth(scale), pos.z);
    this.localTrolley.rotation.y = Math.atan2(line.dir.x, line.dir.z);
    this.localTrolley.rotation.x = -Math.asin(line.dir.y);
  }
  createJetFlame(parent) {
    const flame = CreateCylinder("jetFlame", { diameterTop: 0.22, diameterBottom: 0.02, height: 0.8, tessellation: 10 }, this.scene);
    flame.parent = parent;
    flame.position.set(0, 0.75, -0.28);
    flame.material = glow(this.scene, "jetFlameMat", "#ffa040");
    flame.isPickable = false;
    return flame;
  }
  /**
   * Under the surface of a liquid the view is hazed in its colour (the backdrop's haze comes back on the way out).
   * Reduce flashing: the haze comes and goes over a third of a second, so bobbing at the surface doesn't flicker the
   * whole screen between the two.
   */
  updateUnderwater() {
    const l = this.liquids.length ? liquidAt(this.liquids, this.camera.position) : null;
    const kind = l?.liquid ?? null;
    if (kind !== this.underLiquid) {
      if (this.underLiquid === null && this.underHaze === 0) this.dryFog = { mode: this.scene.fogMode, color: this.scene.fogColor.clone(), density: this.scene.fogDensity };
      this.underLiquid = kind;
      if (kind) this.underLook = { color: Color3.FromHexString(LIQUID_LOOKS[kind].color).scale(0.6), density: kind === "water" ? 0.09 : 0.5 };
    }
    const now2 = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now2 - (this.underAt || now2)) / 1e3));
    this.underAt = now2;
    const want = kind ? 1 : 0;
    const was = this.underHaze;
    this.underHaze = reduceFlashing() ? ease(was, want, dt, 3) : want;
    if (this.underHaze === was && (want === was || !this.dryFog)) return;
    const dry = this.dryFog;
    const look = this.underLook;
    if (!dry || !look) return;
    const k = this.underHaze;
    if (k <= 0) {
      this.scene.fogMode = dry.mode;
      this.scene.fogColor = dry.color;
      this.scene.fogDensity = dry.density;
      return;
    }
    this.scene.fogMode = 2;
    const dryDensity = dry.mode === 2 ? dry.density : 0;
    this.scene.fogColor = Color3.Lerp(dry.color, look.color, k);
    this.scene.fogDensity = dryDensity + (look.density - dryDensity) * k;
  }
  /** How far into a liquid's haze the view is (0 dry, 1 under), eased with flashing reduced. */
  underHaze = 0;
  underAt = 0;
  underLook = null;
  liquids = [];
  underLiquid = null;
  dryFog = null;
  /** Place the view. `roll` is only ever set riding a vehicle (its gentle lean); on foot the view is always level. */
  setCamera(eye, yaw, pitch, fov, roll = 0) {
    this.camera.position.set(eye.x, eye.y, eye.z);
    this.steadyEye.pos.set(eye.x, eye.y, eye.z);
    this.steadyEye.yaw = yaw;
    this.steadyEye.pitch = pitch;
    if (this.hitKickState) {
      const k = kickAt(this.hitKickState, performance.now() / 1e3);
      if (k.pitch === 0 && k.yaw === 0) this.hitKickState = null;
      yaw += k.yaw;
      pitch += k.pitch;
    }
    const shake = this.currentShake();
    if (shake > 0) {
      const t = performance.now() / 1e3;
      const k = shake * shake;
      poseCamera(this.camera, yaw + Math.sin(t * 47 + 1.3) * 0.035 * k, pitch - Math.sin(t * 61) * 0.035 * k, roll + Math.sin(t * 53 + 2.1) * 0.025 * k);
      this.camera.position.y += Math.sin(t * 71) * 0.06 * k;
    } else poseCamera(this.camera, yaw, pitch, roll);
    this.camera.fov = fov;
    this.lodZoom = Math.tan(DEFAULT_FOV / 2) / Math.tan(fov / 2);
    setCharacterLodZoom(this.lodZoom);
    this.foliage.update(this.camera.position);
    this.environment?.update(this.camera.position);
    this.updateUnderwater();
    this.updateSmokeFog();
    this.updateEffects();
  }
  // ---------------------------------------------------------------- viewmodel
  /** Show the held weapon in first person (undefined hides it, e.g. while dead or scoped). */
  /** Viewmodel's top (where a sight sits) and rear, in its own space: placing it for aiming down the sights. */
  sightTop = 0.1;
  stockZ = -0.3;
  /** Where the shown viewmodel sits at full aim (sightPose.ts), worked out when first needed after it is shown. */
  aimAt = null;
  /** How much larger the shown gun is drawn at full aim (sightPose.ts sightPicture: a glass, a long gun's iron sights), worked out with `aimAt`. */
  aimPicture = 1;
  /** The shown gun's sight-window clip (opticHousing.ts CLIP_NAME), found with `aimAt`. */
  aimClip = null;
  /** The hold the first-person hands take on `def`'s viewmodel: a long melee weapon's two-handed one (meleeView.ts), else its own. */
  heldHold(def) {
    if (!isLongMelee(def)) return holdWith(def, def.view.hold);
    const v2 = this.viewmodels.get(def.id);
    const key = `${def.id} ${v2?.tipZ ?? ""} ${v2?.rearZ ?? ""} ${v2?.edgeY ?? ""}`;
    let hold = this.fpHolds.get(key);
    if (!hold) this.fpHolds.set(key, hold = firstPersonHold(def, v2?.tipZ, v2?.rearZ, v2?.edgeY));
    return hold;
  }
  setViewmodel(def) {
    if (def?.id === this.viewWeapon) return;
    this.swingAt = null;
    this.viewWeapon = def?.id;
    const load = ++this.viewLoad;
    this.viewmodel?.setEnabled(false);
    this.viewmodel = void 0;
    if (!def) return;
    const carried = opticFor(def);
    const att = attachmentSig(def);
    const show = (v2) => {
      ({ muzzleX: this.muzzleX, muzzleZ: this.muzzleZ, muzzleY: this.muzzleY, sightTop: this.sightTop, stockZ: this.stockZ } = v2);
      this.viewOptic = v2.optic;
      this.aimAt = null;
      v2.node.setEnabled(true);
      this.viewmodel = v2.node;
      this.fpArms?.anim?.gripExternal(v2.node, this.heldHold(def), this.soloFor(def.id));
      if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(v2.node, this.heldHold(def), this.soloFor(def.id));
    };
    const kept2 = this.viewmodels.get(def.id);
    if (kept2 && kept2.optic?.id === carried?.id && (kept2.att ?? "///") === att) return show(kept2);
    if (kept2) this.dropViewmodel(def.id);
    void this.models.instantiate(def.view.model, `view_${def.id}`).then((node) => {
      const bounds = node.getHierarchyBoundingVectors(true);
      node.parent = this.viewRoot;
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      const at = muzzlePoint(node, def.view.muzzleAt, def.view.model);
      attachOptic(this.scene, node, def, true, carried, this.opticModels, this.atmosphere.quality);
      attachAttachments(node, def, true, attachmentsFor(def), this.opticModels);
      const v2 = { node, muzzleX: at.x, muzzleZ: at.z + muzzleReach(def), muzzleY: at.y, sightTop: bounds.max.y, stockZ: bounds.min.z, tipZ: bounds.max.z, rearZ: bounds.min.z, edgeY: edgeAlongY(bounds.max.subtract(bounds.min)), optic: carried, att };
      if (this.viewmodels.has(def.id)) this.dropViewmodel(def.id);
      this.viewmodels.set(def.id, v2);
      this.viewmodelPaths.set(def.id, def.view.model);
      node.setEnabled(false);
      if (load === this.viewLoad) show(v2);
      void this.spentFor(def, node);
      const held = heldModel(def, this.heldTier);
      if (held) this.sharpenViewmodel(def, v2, held);
    });
  }
  /** The copy of a gun for your own hands (docs/ARSENAL.md, "Texture tiers"): High's is Medium's under a device's texture cap (deviceBudget.ts). */
  get heldTier() {
    return heldQuality(this.atmosphere.quality, currentCap());
  }
  /** Which copy of each kept first-person gun is drawn (tests): the model path. */
  viewmodelPaths = /* @__PURE__ */ new Map();
  /** A scope model of our own for a gun's optic (opticHousing.ts attachOptic: a kind's `scopeModel`). */
  opticModels = (path) => this.models.instantiate(path, "opticScope");
  /**
   * Your own gun's fired look (view.spent: the grapple gun without its claw) for `ms`, then back to its loaded one.
   * The spent model is built in the loaded one's frame, so it hangs under the kept viewmodel as it is: the hands,
   * muzzle and bob carry over. Made once per kept copy (a sharper copy swapped in takes it along when disposed).
   */
  spendViewmodel(def, ms) {
    const v2 = this.viewmodels.get(def.id);
    const made = v2 && this.spentFor(def, v2.node);
    if (!v2 || !made) return;
    const host = v2.node;
    const shown = (fired, model) => {
      if (host.isDisposed() || model.isDisposed()) return;
      for (const m of host.getChildMeshes()) if (!m.isDescendantOf(model)) m.isVisible = !fired;
      model.setEnabled(fired);
      if (fired) this.spentShown = def.id;
    };
    const until = performance.now() + ms;
    this.spentUntil.set(host, until);
    void made.then(
      (model) => {
        shown(true, model);
        setTimeout(() => {
          if (this.spentUntil.get(host) === until) shown(false, model);
        }, Math.max(0, until - performance.now()));
      },
      () => void 0
    );
  }
  /**
   * The spent model hung, hidden, under a kept viewmodel `host` (made when the gun is drawn, so the first shot swaps
   * at once), and the claw it fires loaded too. Null for a gun without `view.spent`.
   */
  spentFor(def, host) {
    const spent = def.view.spent;
    if (!spent) return null;
    let made = this.spentViews.get(host);
    if (made) return made;
    if (def.view.hookModel) void this.models.load(def.view.hookModel).catch(() => void 0);
    const quality = this.heldTier;
    const path = quality !== "low" && spent.held?.[quality] || spent.model;
    made = this.models.instantiate(path, `view_${def.id}_spent`).then((node) => {
      if (host.isDisposed()) {
        node.dispose();
        throw new Error(`${def.id}: its viewmodel went before the spent model came in`);
      }
      node.parent = host;
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      node.setEnabled(false);
      return node;
    });
    made.catch(() => void 0);
    this.spentViews.set(host, made);
    host.onDisposeObservable.addOnce(() => {
      this.spentViews.delete(host);
      this.spentUntil.delete(host);
    });
    return made;
  }
  /** The last gun whose spent model was shown (tests). */
  spentShown = null;
  /** The spent model under each kept viewmodel (spendViewmodel), and until when it shows. */
  spentViews = /* @__PURE__ */ new Map();
  spentUntil = /* @__PURE__ */ new Map();
  /**
   * Guns no longer carried (dropped, or the match changed hands) leave the kept first-person guns, and a sharper held
   * copy's maps leave the GPU with them: held copies at High are about 30 MB of video memory each, so only the guns
   * you carry keep theirs (docs/ARSENAL.md, "Texture tiers"). `carried`: weapon ids.
   */
  trimViewmodels(carried) {
    for (const id of [...this.viewmodels.keys()]) if (!carried.has(id) && id !== this.viewWeapon) this.dropViewmodel(id);
  }
  /** A kept first-person gun goes (with its second copy and its sharper maps). */
  dropViewmodel(id) {
    const v2 = this.viewmodels.get(id);
    if (!v2) return;
    if (this.viewmodel === v2.node) this.viewmodel = void 0;
    this.dropSecond(id);
    v2.node.dispose();
    this.viewmodels.delete(id);
    const path = this.viewmodelPaths.get(id);
    this.viewmodelPaths.delete(id);
    const def = CORE_WEAPONS[id];
    if (path && def?.view.held && path !== def.view.model) this.models.release(path);
  }
  /**
   * Your optic choices changed (opticPrefs.ts, the loadout): kept first-person guns built with another optic go, and
   * the gun in hand is built again with the one you picked. Cheap when nothing changed (a version check).
   */
  refreshOptics() {
    if (this.viewOpticsSeen === opticsVersion()) return;
    this.viewOpticsSeen = opticsVersion();
    for (const [id, v2] of [...this.viewmodels]) {
      const def = CORE_WEAPONS[id];
      if (!def || opticFor(def)?.id === v2.optic?.id && (v2.att ?? "///") === attachmentSig(def)) continue;
      const shown = id === this.viewWeapon;
      this.dropViewmodel(id);
      if (shown) {
        this.viewWeapon = void 0;
        this.setViewmodel(def);
      }
    }
  }
  // ---------------------------------------------------------------- throw hold
  /** Your own throwable in your hands while you line up a throw (setThrowHold). */
  throwHold = null;
  /** Each throwable's model in your hands, made once and kept (hidden) like the guns you have held. */
  throwModels = /* @__PURE__ */ new Map();
  throwRoot = null;
  /**
   * Lining up a throw (G held) with `kind`, or null when not: the gun goes away and the throwable's model
   * (content/throwables.json `view`) comes up in both hands, held like a pistol's grip with the support hand round
   * it; let go and the same model flies off. Throwables drawn in code (no model) leave the gun in hand.
   */
  setThrowHold(kind) {
    const path = kind ? throwableModel(kind, this.setLook) : null;
    if (this.throwHold?.kind === kind && this.throwHold?.path === path) return;
    if (this.throwHold) {
      this.throwHold.node?.setEnabled(false);
      this.throwHold = null;
      this.restoreGrip();
    }
    if (!kind || !path) return;
    const hold = { kind, path, node: null };
    this.throwHold = hold;
    void this.throwModel(path).then((node) => {
      if (this.throwHold !== hold || !node) return;
      hold.node = node;
      node.setEnabled(true);
      this.viewmodel?.setEnabled(false);
      this.fpArms?.anim?.gripExternal(node, THROW_HOLD);
      if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(node, THROW_HOLD);
    });
  }
  /** The model of the throwable in your hands now, or null (tests). */
  throwHoldShown() {
    return this.throwHold?.node?.isEnabled() ? this.throwHold.path : null;
  }
  throwModel(path) {
    let p = this.throwModels.get(path);
    if (!p) {
      if (!this.throwRoot) {
        this.throwRoot = new TransformNode("throwRoot", this.scene);
        this.throwRoot.parent = this.camera;
        this.throwRoot.position.set(...THROW_HOLD_AT);
      }
      const root = this.throwRoot;
      p = this.models.instantiate(path, `throwHold_${this.throwModels.size}`).then(
        (node) => {
          node.parent = root;
          if (path === AMMO_BOX_MODEL) node.scaling.setAll(AMMO_BOX_KIT_HAND_SCALE);
          for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
          node.setEnabled(false);
          return node;
        },
        () => null
      );
      this.throwModels.set(path, p);
    }
    return p;
  }
  /** The hands back on the gun after a throw hold. */
  restoreGrip() {
    const def = this.viewWeapon ? getWeapon(this.viewWeapon) : void 0;
    const node = def ? this.viewmodel ?? null : null;
    node?.setEnabled(true);
    this.fpArms?.anim?.gripExternal(node, def ? this.heldHold(def) : null, this.soloFor(def?.id));
    if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(node, def ? this.heldHold(def) : null, this.soloFor(def?.id));
  }
  /**
   * Swap a kept first-person gun for its sharper copy (view.held: the same mesh with bigger maps, docs/ARSENAL.md
   * "Texture tiers"): fetched only for the guns you hold, drawn the moment it is in; until then (or if it fails) the
   * copy everyone else sees stays in your hands. Same mesh, so the muzzle, sight and hold numbers carry over.
   */
  sharpenViewmodel(def, v2, path) {
    void this.models.instantiate(path, `view_${def.id}_held`).then(
      (node) => {
        if (this.viewmodels.get(def.id) !== v2 || this.scene.isDisposed) return node.dispose();
        for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
        attachOptic(this.scene, node, def, true, v2.optic ?? null, this.opticModels, this.atmosphere.quality);
        attachAttachments(node, def, true, attachmentsFor(def), this.opticModels);
        const old = v2.node;
        takeOverViewmodel(old, node);
        v2.node = node;
        this.viewmodelPaths.set(def.id, path);
        void this.spentFor(def, node);
        if (this.viewmodel === old) {
          this.viewmodel = node;
          this.aimAt = null;
          this.fpArms?.anim?.gripExternal(node, this.heldHold(def), this.soloFor(def.id));
          if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(node, this.heldHold(def), this.soloFor(def.id));
        }
        this.dropSecond(def.id);
        old.dispose();
      },
      () => void 0
    );
  }
  /**
   * Show your own character's arms in first person, holding the viewmodel.
   * The arms hang from the camera at shoulder height; the gun keeps its
   * viewmodel placement (bob, recoil, reload dip) and the hands follow it by IK.
   */
  /** The match's weapon set (sim/weaponSets.ts), whose looks grenades wear in hands, in flight and as pickups. */
  setLook;
  /** The match's weapon set (the session, on joining and when the host changes it): grenades drawn from now on wear its looks. */
  setWeaponSetLook(set) {
    this.setLook = set;
  }
  setLocalLook(look) {
    this.localLook = look;
    if (this.fpMode === "arms") this.buildFpArms();
  }
  /** First person: your whole character ('body') or arms only ('arms'); applies from the next frame. */
  setFirstPersonMode(mode) {
    this.fpMode = mode;
    if (mode === "arms") this.buildFpArms();
  }
  get firstPersonMode() {
    return this.fpMode;
  }
  /** Whether your own whole body is drawn in first person now (tests). */
  hasFirstPersonBody() {
    return !!this.fpBody;
  }
  /** The shield on your own body's left arm in full-body first person (tests): its weapon id, or null. */
  fpBodyShield() {
    const code = this.fpBody?.a.shieldCode;
    return code && weaponByCode(code)?.id || null;
  }
  /** Build your look's first-person arms (arms-only first person, and full body's fallback in a seat). */
  buildFpArms() {
    const look = this.localLook;
    if (!look || this.fpArms?.look === look) return;
    this.fpArms?.anim?.dispose();
    this.fpArms?.root.dispose();
    const root = new TransformNode("fpArms", this.scene);
    root.parent = this.camera;
    const arms = { look, anim: null, root };
    this.fpArms = arms;
    void this.characters.create({ look: armsLookFor(look), armsOnly: true }, "fpArmsChar").then((ch) => {
      if (this.fpArms !== arms) return ch.dispose();
      fitFirstPersonArms(ch, root);
      for (const m of ch.meshes) {
        m.renderingGroupId = 1;
        m.receiveShadows = false;
      }
      arms.anim = new CharacterAnimator(this.scene, ch);
      if (this.viewmodel && this.viewWeapon) arms.anim.gripExternal(this.viewmodel, this.heldHold(getWeapon(this.viewWeapon)), this.soloFor(this.viewWeapon));
    });
  }
  /** Your own quick melee in first person: since when (ms), and a punch or a kick. */
  strikeMotion = null;
  /** Your own punches and kicks so far (tests). */
  strikes = { punch: 0, kick: 0 };
  /** Your boot, seen for a kick (made on first need). */
  boot;
  /**
   * Your own punch or kick (quick melee) in first person: for a punch the
   * gun dips aside and the arms throw a jab or a cross; for a kick the gun
   * dips and your boot comes up into view and snaps forward.
   */
  localStrike(kind, jab) {
    this.strikeMotion = { kind, t0: performance.now() };
    this.strikes[kind]++;
    if (kind === "punch") this.fpArms?.anim?.trigger(jab ? "jab" : "melee");
    if (kind === "punch") this.fpBody?.a.anim?.trigger(jab ? "jab" : "melee");
    if (kind === "kick" && !this.boot) {
      const boot = CreateBox("fpBoot", { width: 0.13, height: 0.11, depth: 0.3 }, this.scene);
      const mat2 = new StandardMaterial("fpBootMat", this.scene);
      mat2.diffuseColor = new Color3(0.16, 0.13, 0.11);
      mat2.specularColor = new Color3(0.05, 0.05, 0.05);
      boot.material = mat2;
      boot.isPickable = false;
      boot.parent = this.camera;
      boot.renderingGroupId = this.viewRoot.getChildMeshes()[0]?.renderingGroupId ?? 0;
      boot.setEnabled(false);
      this.boot = boot;
    }
  }
  /** 0..1..0 over a strike: quick out, slower back. */
  strikeAmount(now2, seconds) {
    const m = this.strikeMotion;
    if (!m) return 0;
    const t = (now2 - m.t0) / 1e3 / seconds;
    if (t >= 1) return 0;
    return t < 0.3 ? Math.sin(t / 0.3 * (Math.PI / 2)) : Math.cos((t - 0.3) / 0.7 * (Math.PI / 2));
  }
  /**
   * Recoil kick and muzzle flash for a predicted shot (`alt`: the second trigger). `gun`: which gun fired it and
   * when (dual wielding: `off` the second gun, `paired` a pair is in hand, `together` both fired on this `tick`),
   * so each gun of a pair kicks, flashes and throws its case by itself.
   */
  kick(def, alt = false, slot, gun) {
    const barrel = alt ? def.view.altShot : void 0;
    const calm = reduceFlashing();
    let gateSays;
    const flashes = () => gateSays ??= !gun || this.flashGate.allow({ tick: gun.tick, gun: gun.off ? "left" : "right", interval: def.fireIntervalTicks, paired: gun.paired, calm, together: !!gun.together });
    const thirdPerson = slot !== void 0 && !this.viewRoot.isEnabled(false);
    if (thirdPerson && def.kind === "melee" && !barrel) this.avatars.get(slot)?.anim?.trigger("melee");
    if (thirdPerson && (def.kind !== "melee" || alt) && !def.view.beam) {
      const a = this.avatars.get(slot);
      if (a?.muzzle && !a.hiddenSelf && (barrel || def.kind === "melee" || flashes())) this.remoteFlash(slot, def, alt, !!gun?.off, true);
    }
    this.kickShot = !!barrel;
    const fm = alt ? 1 : attachmentModsFor(def).flash ?? 1;
    const size = calm ? SAFE_MUZZLE.scale * Math.min(1, fm) : fm;
    const opacity = calm ? SAFE_MUZZLE.opacity : 1;
    if (barrel) {
      this.kickAmount = 1;
      this.flashUntil = performance.now() + 60;
      this.starFlash = !this.flashRig.fire(barrel.flash.effect, (barrel.flash.scale ?? 0.2) * OWN_FLASH_SCALE * size, opacity);
      if (this.starFlash) kickFlash(this.flash, 1.8 * size, opacity);
      const at = this.localMuzzle();
      if (at && barrel.smoke) {
        const m = this.viewRoot.getWorldMatrix();
        const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
        this.muzzleSmoke(at, fwd, barrel.smoke);
        this.smokeClouds.local++;
      }
      return;
    }
    const rail = def.id === "core.railgun";
    const visual = gunplayOf(def).kick?.visual;
    const left = !!gun?.off && this.pairShown();
    if (isLongMelee(def) && !left) this.swingAt = performance.now();
    if (def.offhand && def.kind === "melee" && !alt) this.bashAt = performance.now();
    const amount = def.kind === "melee" ? 0.9 : visual !== void 0 ? Math.min(1, visual * 0.75) : rail || def.pellets > 1 || def.projectile ? 1 : 0.45;
    if (left) this.kickAmount2 = Math.min(1, this.kickAmount2 + amount);
    else this.kickAmount = Math.min(1, this.kickAmount + amount);
    if (rail) {
      this.flashUntil = performance.now() + 80;
      this.starFlash = true;
      kickFlash(this.flash, 2 * size, opacity);
      return;
    }
    if (def.kind === "melee" || def.view.beam) return;
    if (!flashes() || size <= 0) this.ownFlashes.skipped++;
    else {
      this.ownFlashes[left ? "left" : "right"]++;
      if (!thirdPerson) {
        const at = this.localMuzzle(left);
        if (at) this.flashLights.muzzle(left ? "me2" : "me", at, Math.min(1, size));
      }
      const fx = muzzleEffectFor(def);
      const star = (def.pellets > 1 || def.damage >= 60 ? 1.5 : def.damage < 15 ? 0.7 : 1) * size;
      if (left) {
        this.flashUntil2 = performance.now() + 45;
        this.starFlash2 = !(fx && this.flashRig2.fire(fx.id, fx.scale * OWN_FLASH_SCALE * size, opacity));
        if (this.starFlash2) kickFlash(this.flash2, star, opacity);
      } else {
        this.flashUntil = performance.now() + 45;
        this.starFlash = !(fx && this.flashRig.fire(fx.id, fx.scale * OWN_FLASH_SCALE * size, opacity));
        if (this.starFlash) kickFlash(this.flash, star, opacity);
      }
    }
    if (def.kind === "hitscan" && def.ammo) {
      const size2 = def.pellets > 1 ? 1.6 : def.damage >= 60 ? 1.4 : 1;
      const drawn = thirdPerson ? this.avatars.get(slot) : void 0;
      const fromGun = drawn && !drawn.hiddenSelf ? gun?.off && drawn.pair?.muzzle && drawn.pair.up > 0 ? drawn.pair.muzzle : drawn.muzzle : void 0;
      if (fromGun) this.ejectCasingFrom(fromGun, size2, !!gun?.off);
      else if (!thirdPerson) this.ejectCasing(size2, left);
    }
  }
  /**
   * Black-powder smoke: a cloud of grey-white puffs rolling out along the barrel from the
   * muzzle, thinning and rising as it hangs in the air. `amount` 1 is a blunderbuss.
   */
  muzzleSmoke(at, dir, amount) {
    const n = Math.round(7 * amount);
    for (let i = 0; i < n; i++) {
      const t = 0.1 + i / n * 0.9 * amount + Math.random() * 0.15;
      const j = () => (Math.random() - 0.5) * 0.18 * (1 + t);
      const p = { x: at.x + dir.x * t + j(), y: at.y + dir.y * t + j() * 0.6, z: at.z + dir.z * t + j() };
      const speed = (1 - i / n) * 2.6 + 0.4;
      this.impacts.puff(p, i % 3 === 0 ? "#bdb7ad" : "#dcd8d0", (0.45 + Math.random() * 0.35) * amount * (0.7 + t * 0.4), 1.6 + Math.random() * 1.4, 0.25 + Math.random() * 0.3, false, { x: dir.x * speed, y: dir.y * speed + 0.1, z: dir.z * speed });
    }
  }
  /**
   * A spent case flips out of the right side of your gun and rattles on the floor (`left`: out of the second gun
   * of a pair, to the left: its frame is the first gun's in a mirror, so each gun throws away from the other).
   */
  ejectCasing(size, left = false) {
    if (!this.physics || !this.viewmodel) return;
    const root = left && this.viewRoot2 ? this.viewRoot2 : this.viewRoot;
    this.ownCasings[casingSide(left ? "left" : "right") < 0 ? "left" : "right"]++;
    root.computeWorldMatrix(true);
    const m = root.getWorldMatrix();
    this.throwCasing(Vector3.TransformCoordinates(new Vector3(0.04, 0.05, this.muzzleZ * 0.35), m), m, size);
  }
  /**
   * Third person: a spent case out of your character's gun as drawn, `muzzle` its gun and muzzle point (a pair's
   * second gun for its rounds): from its ejection port, a little behind the muzzle, out of the gun's right side. A
   * pair's guns are the same gun in either hand (not mirrored, as first person's are), so both throw to the right.
   */
  ejectCasingFrom(muzzle, size, left) {
    if (!this.physics || muzzle.node.isDisposed()) return;
    this.ownCasings[left ? "left3p" : "right3p"]++;
    muzzle.node.computeWorldMatrix(true);
    const m = muzzle.node.getWorldMatrix();
    const at = Vector3.TransformCoordinates(new Vector3(muzzle.local.x + 0.02, muzzle.local.y, muzzle.local.z * 0.35), m);
    this.throwCasing(at, m, size);
  }
  /** A spent case thrown from `at` out of the right side of a gun whose frame is `m`, rattling on the floor. */
  throwCasing(at, m, size) {
    if (!this.physics) return;
    const right = Vector3.TransformNormal(new Vector3(1, 0, 0), m).normalize();
    const up = Vector3.TransformNormal(new Vector3(0, 1, 0), m).normalize();
    const back = Vector3.TransformNormal(new Vector3(0, 0, -1), m).normalize();
    const v2 = right.scale(2.2 + Math.random()).add(up.scale(1.6 + Math.random())).add(back.scale(0.6));
    const shell = CreateCylinder("casing", { height: 0.03 * size, diameter: 0.011 * size, tessellation: 6 }, this.scene);
    shell.material = this.brass;
    shell.isPickable = false;
    shell.position.copyFrom(at);
    const body = this.physics.addBody({ kind: "box", half: { x: 6e-3 * size, y: 0.015 * size, z: 6e-3 * size } }, at, { x: 0, y: 0, z: 0, w: 1 }, "debris", { vel: v2, spin: { x: Math.random() * 20, y: Math.random() * 20, z: 15 }, density: 2 });
    this.debrisBodies.push({ mesh: shell, body, born: performance.now(), shared: true });
    while (this.debrisBodies.filter((d) => d.shared).length > 40) {
      const i = this.debrisBodies.findIndex((d2) => d2.shared);
      const d = this.debrisBodies.splice(i, 1)[0];
      d.mesh.dispose();
      this.physics.remove(d.body);
    }
  }
  /** Whether the first gun `id` is held in one hand now (its pair's second gun is up). */
  soloFor(id) {
    return this.pairSolo && !!id && id === this.pairWeapon || this.shieldWorn && !!id && !!getWeapon(id).withShield;
  }
  /** The second copy of a first-person gun goes (no longer carried, or its first copy changed). */
  dropSecond(id) {
    const second = this.viewmodels2.get(id);
    if (!second) return;
    this.viewmodels2.delete(id);
    if (second.node && this.viewmodel2 === second.node) this.viewmodel2 = void 0;
    second.node?.dispose();
  }
  /**
   * The second gun of a pair, each frame (before the first gun is placed): made on the first pair (the mirror, the
   * copy of the gun, the left arm, its flash), brought up over the pair's raise and put away when the pair ends
   * (the fire-mode key: one gun; a switch to another weapon; at once when the guns are hidden or you die). Returns
   * how far up it is, eased (0: no pair to draw).
   */
  stepPair(dt, def, pair, hidden) {
    if (!this.viewRoot2 && !pair) return 0;
    if (!def || !this.viewmodel) {
      this.pairUp = 0;
      this.kickAmount2 = 0;
      this.flashGate.reset();
    }
    if (pair && def && this.viewmodel) {
      if (!this.viewRoot2) {
        this.pairRoot = new TransformNode("pairRoot", this.scene);
        this.pairRoot.parent = this.camera;
        this.pairRoot.scaling.x = MIRROR_X;
        this.pairLens = new TransformNode("pairLens", this.scene);
        this.pairLens.parent = this.pairRoot;
        this.viewRoot2 = new TransformNode("viewRoot2", this.scene);
        this.viewRoot2.parent = this.pairLens;
        this.flashRig2 = new MuzzleFlashRig(this.scene, "muzzleFlashRig2", { renderingGroupId: 1 });
        this.flashRig2.root.parent = this.viewRoot2;
        this.flash2 = createStarFlash(this.scene, "muzzleFlash2", 0.32);
        this.flash2.renderingGroupId = 1;
        this.flash2.billboardMode = Mesh.BILLBOARDMODE_NONE;
        this.flash2.parent = this.viewRoot2;
        this.flash2.setEnabled(false);
      }
      const path = this.viewmodelPaths.get(def.id) ?? def.view.model;
      let second = this.viewmodels2.get(def.id);
      if (!second) {
        const made = { node: null, path };
        second = made;
        this.viewmodels2.set(def.id, made);
        const root = this.viewRoot2;
        void this.models.instantiate(path, `view2_${def.id}`).then(
          (node) => {
            if (this.viewmodels2.get(def.id) !== made || this.scene.isDisposed) return node.dispose();
            node.parent = root;
            for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
            attachOptic(this.scene, node, def, true, this.viewmodels.get(def.id)?.optic ?? opticFor(def), this.opticModels, this.atmosphere.quality);
            node.setEnabled(false);
            made.node = node;
          },
          () => void this.viewmodels2.delete(def.id)
        );
      }
      if (second.node && this.viewmodel2 !== second.node) {
        this.viewmodel2?.setEnabled(false);
        this.viewmodel2 = second.node;
        second.node.setEnabled(true);
        this.pairWeapon = def.id;
        this.fpArms2?.anim?.gripExternal(second.node, def.view.hold, true);
      }
      this.buildFpArms2();
    }
    const on = !!pair && !!def && !!this.viewmodel2 && this.pairWeapon === def.id;
    this.pairUp = stepPairUp(this.pairUp, on, dt, pair?.raise ?? 0);
    const shown = this.pairUp > 0 && !hidden && !!def && !!this.viewmodel2;
    this.viewRoot2?.setEnabled(shown);
    if (this.pairUp === 0 && this.viewmodel2 && !on) {
      this.viewmodel2.setEnabled(false);
      this.viewmodel2 = void 0;
      this.pairWeapon = void 0;
      this.flashRig2?.hide();
      this.flash2?.setEnabled(false);
    }
    const solo = this.pairUp > 0;
    if (solo !== this.pairSolo) {
      this.pairSolo = solo;
      if (def && this.viewmodel && !this.throwHold?.node) {
        this.fpArms?.anim?.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
        if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
      }
    }
    const arms2 = this.fpArms2;
    const armsOn = shown && this.opticBlend === 0;
    arms2?.root.setEnabled(armsOn);
    if (armsOn && arms2?.anim) arms2.anim.update(dt, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    return shown ? easeUp(this.pairUp) : 0;
  }
  /** The left arm of a pair: your look's first-person arms again, under the mirror, its right arm on the second gun. */
  buildFpArms2() {
    const look = this.localLook;
    if (!look || !this.pairRoot || this.fpArms2?.look === look) return;
    this.fpArms2?.anim?.dispose();
    this.fpArms2?.root.dispose();
    const root = new TransformNode("fpArms2", this.scene);
    root.parent = this.pairRoot;
    const arms = { look, anim: null, root };
    this.fpArms2 = arms;
    void this.characters.create({ look: armsLookFor(look), armsOnly: true }, "fpArms2Char").then((ch) => {
      if (this.fpArms2 !== arms) return ch.dispose();
      fitFirstPersonArms(ch, root);
      for (const m of ch.meshes) {
        m.renderingGroupId = 1;
        m.receiveShadows = false;
      }
      arms.anim = new CharacterAnimator(this.scene, ch);
      if (this.viewmodel2 && this.pairWeapon) arms.anim.gripExternal(this.viewmodel2, getWeapon(this.pairWeapon).view.hold, true);
    });
  }
  /**
   * The shield arm each frame: its mirror and arm made on the first shield, its model (the sharper held copy where
   * there is one) swapped when the shield changes, up over its raise and down quickly when it goes. Returns how far
   * up it is (0: none drawn).
   */
  stepShield(dt, sdef, hidden) {
    if (!sdef && !this.shieldRoot) return 0;
    if (sdef && !this.shieldRoot) {
      this.shieldRoot = new TransformNode("shieldRoot", this.scene);
      this.shieldRoot.parent = this.camera;
      this.shieldRoot.scaling.x = MIRROR_X;
      this.shieldView = new TransformNode("shieldView", this.scene);
      this.shieldView.parent = this.shieldRoot;
    }
    if (sdef && this.shieldModel?.id !== sdef.id) {
      this.shieldModel?.node?.dispose();
      const made = { id: sdef.id, node: null };
      this.shieldModel = made;
      this.shieldUp = 0;
      const view = this.shieldView;
      void this.models.instantiate(heldModel(sdef, this.heldTier) ?? sdef.view.model, `shield_${sdef.id}`).then(
        (node2) => {
          if (this.shieldModel !== made || this.scene.isDisposed) return node2.dispose();
          node2.parent = view;
          scaleShieldModel(node2, sdef, true);
          if (!sdef.view.faceFlip) addShieldInside(node2, this.scene);
          for (const m of node2.getChildMeshes()) m.renderingGroupId = 1;
          made.node = node2;
          this.shieldStage = -1;
          this.fpArms3?.anim?.gripExternal(node2, shieldHold(sdef.view.hold), true);
        },
        () => {
          if (this.shieldModel === made) this.shieldModel = void 0;
        }
      );
    }
    if (sdef) this.buildFpArms3();
    const node = this.shieldModel?.node ?? null;
    const stage = wearStageOf(this.shieldLeft);
    if (node && sdef && this.shieldModel?.id === sdef.id && stage !== this.shieldStage) {
      this.shieldStage = stage;
      drawShieldWear(node, stage, 1, this.scene, sdef);
    }
    const on = !!sdef && !!node && this.shieldModel?.id === sdef.id;
    this.shieldUp = stepPairUp(this.shieldUp, on, dt, sdef ? Math.max(0.05, sdef.raiseTicks / TICK_RATE) : 0);
    const shown = this.shieldUp > 0 && !hidden && !!node;
    this.shieldView?.setEnabled(shown);
    const armsOn = shown && this.opticBlend === 0;
    this.fpArms3?.root.setEnabled(armsOn);
    if (armsOn && this.fpArms3?.anim) this.fpArms3.anim.update(dt, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    if (!sdef && this.shieldUp === 0 && this.shieldModel) {
      this.shieldModel.node?.dispose();
      this.shieldModel = void 0;
      this.fpArms3?.anim?.gripExternal(null, null);
    }
    return shown ? easeUp(this.shieldUp) : 0;
  }
  /** The shield arm: your look's first-person arms again, under the shield's mirror, its right arm on the shield. */
  buildFpArms3() {
    const look = this.localLook;
    if (!look || !this.shieldRoot || this.fpArms3?.look === look) return;
    this.fpArms3?.anim?.dispose();
    this.fpArms3?.root.dispose();
    const root = new TransformNode("fpArms3", this.scene);
    root.parent = this.shieldRoot;
    const arms = { look, anim: null, root };
    this.fpArms3 = arms;
    void this.characters.create({ look: armsLookFor(look), armsOnly: true }, "fpArms3Char").then((ch) => {
      if (this.fpArms3 !== arms) return ch.dispose();
      fitFirstPersonArms(ch, root);
      for (const m of ch.meshes) {
        m.renderingGroupId = 1;
        m.receiveShadows = false;
      }
      arms.anim = new CharacterAnimator(this.scene, ch);
      const node = this.shieldModel?.node;
      if (node && this.shieldModel) arms.anim.gripExternal(node, shieldHold(getWeapon(this.shieldModel.id).view.hold), true);
    });
  }
  /** Whether a shield is drawn on your left arm now (tests), and which. */
  shieldShown() {
    return this.shieldView && this.shieldUp > 0 && this.shieldView.isEnabled(false) && this.shieldModel?.node ? this.shieldModel.id : null;
  }
  /** Spent cases thrown from your own guns so far, by the side they went (tests). */
  ownCasings = { right: 0, left: 0, right3p: 0, left3p: 0 };
  /**
   * Position the viewmodel: offset, bob while moving, recoil, and dips for raising/reloading. `pair`: a pair is in
   * hand (dual wielding): the second gun's raise time (s) and how far into its own reload dip it is (0..1; `reload`
   * is then the first gun's own, each gun dipping out of view by itself).
   */
  updateViewmodel(dt, o) {
    if (this.viewmodel) setBraced(this.viewmodel.getChildTransformNodes(true).find((n) => n.name.startsWith("attachments_")), !!o.braced);
    const def = this.viewWeapon ? getWeapon(this.viewWeapon) : void 0;
    const free = !!def?.offhand;
    this.viewRoot.setEnabled(!o.hidden && !!def && !free);
    this.viewHidden = o.hidden || !def;
    const pair = def && o.pair && !this.throwHold?.node ? o.pair : null;
    const up = this.stepPair(dt, def, pair, o.hidden);
    const shieldDef = this.throwHold?.node ? void 0 : free ? def : o.shield ? getWeapon(o.shield) : void 0;
    this.shieldLeft = o.shieldLeft;
    this.stepShield(dt, shieldDef, o.hidden);
    const worn = !!shieldDef && !o.hidden;
    if (worn !== this.shieldWorn) {
      this.shieldWorn = worn;
      if (def && this.viewmodel && !this.throwHold?.node && !free) {
        this.fpArms?.anim?.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
        if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
      }
    }
    const arms = !o.hidden && !!def && !free && !this.fpBody && this.opticBlend === 0;
    this.fpArms?.root.setEnabled(arms);
    if (arms && this.fpArms?.anim) this.fpArms.anim.update(dt, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    if (!def) return;
    this.kickAmount = Math.max(0, this.kickAmount - dt * 6);
    const pace = o.moving ? o.speed === void 0 ? 1 : Math.min(1.5, o.speed / PLAYER.runSpeed) : 0;
    this.bobPhase += dt * 9 * pace;
    this.bobAmount += (Math.min(1, pace) - this.bobAmount) * Math.min(1, dt * 8);
    const ads = up > 0 ? 0 : o.ads ?? 0;
    const still = 1 - this.opticBlend;
    if (!this.aimAt) {
      this.aimAt = aimPlacement(def, { sightTop: this.sightTop, stockZ: this.stockZ }, true, this.viewOptic);
      this.aimPicture = sightPicture(def, this.aimAt, this.viewOptic);
      this.aimClip = this.viewmodel?.getChildMeshes().find((m) => m.name === CLIP_NAME) ?? null;
    }
    if (this.aimClip && !this.aimClip.isDisposed()) this.aimClip.setEnabled(ads > 0.7);
    const aim = blendPlacement(def, this.aimAt, ads);
    const { x, y: y0, z } = up > 0 ? pairPlace(def.view.viewOffset, up) : aim;
    const y = y0 / gunLens(def, ads);
    const dip = pairReloadDip(o.reload);
    const drop = o.reload * 0.08 * (1 - up) + dip.drop * up;
    const tip = o.reload * 0.6 * (1 - up) + dip.pitch * up;
    const roll = o.reload * 0.4 * (1 - up) + dip.roll * up;
    this.gunLensNow = gunLens(def, ads);
    const picture = (1 + (this.aimPicture - 1) * ads * ads * (3 - 2 * ads)) * this.gunLensNow;
    if (this.opticBlend === 0) this.opticRoot.scaling.set(picture, picture, 1);
    const bob = this.bobAmount * (1 - ads * 0.8) * still / picture;
    const melee = def.kind === "melee" && !this.kickShot;
    const heavy = this.kickShot ? 2.6 : 1;
    const kick = this.kickAmount * still / picture;
    this.viewRoot.position.set(
      x + Math.sin(this.bobPhase) * 0.012 * bob,
      y + Math.abs(Math.cos(this.bobPhase)) * 0.01 * bob - o.raise * 0.25 - drop,
      z - kick * (melee ? -0.25 : 0.06 * heavy) * (1 - ads * 0.5)
    );
    this.viewRoot.rotation.set(aim.pitch - kick * (melee ? -0.6 : 0.12 * heavy) + tip, aim.yaw + (melee ? kick * 0.5 : 0), roll);
    if (isLongMelee(def) && up === 0) {
      const since = this.swingAt === null ? null : (performance.now() - this.swingAt) / 1e3 / swingSeconds(def);
      if (since !== null && since >= 1) this.swingAt = null;
      const shot = this.kickShot ? kick : 0;
      const vm = this.viewmodels.get(def.id);
      const p = meleePlacement(def, { tipZ: vm?.tipZ, edgeY: vm?.edgeY, swing: since !== null && since < 1 ? since : null, raise: o.raise, level: Math.min(1, shot * 1.5) });
      this.viewRoot.position.set(
        p.x + Math.sin(this.bobPhase) * 0.012 * bob,
        p.y + Math.abs(Math.cos(this.bobPhase)) * 0.01 * bob,
        p.z - shot * 0.06 * heavy
      );
      this.viewRoot.rotation.set(p.pitch - shot * 0.12 * heavy, p.yaw, p.roll);
    }
    const now2 = performance.now();
    const kicking = this.strikeMotion?.kind === "kick";
    const strike = this.strikeAmount(now2, kicking ? 0.5 : 0.36);
    if (strike > 0) {
      this.viewRoot.position.y -= strike * (kicking ? 0.1 : 0.14);
      this.viewRoot.position.x += strike * (kicking ? 0 : 0.06);
      this.viewRoot.rotation.z += strike * (kicking ? 0.1 : 0.45);
    } else if (this.strikeMotion && now2 - this.strikeMotion.t0 > 600) this.strikeMotion = null;
    if (this.boot) {
      this.boot.setEnabled(kicking && strike > 0);
      if (kicking && strike > 0) {
        this.boot.position.set(0.12, -0.95 + strike * 0.55, 0.35 + strike * 0.6);
        this.boot.rotation.set(-0.5 + strike * 0.4, 0, 0);
      }
    }
    if (this.viewRoot2 && this.pairUp > 0) {
      this.kickAmount2 = Math.max(0, this.kickAmount2 - dt * 6);
      const place2 = pairPlace(def.view.viewOffset, 1);
      const lens2 = gunLens(def, 0);
      this.pairLens?.scaling.set(lens2, lens2, 1);
      place2.y /= lens2;
      const dip2 = pairReloadDip(pair?.reload ?? 0);
      const away = (1 - up) * PAIR_AWAY_DROP;
      this.viewRoot2.position.set(
        place2.x - Math.sin(this.bobPhase) * 0.012 * bob,
        place2.y + Math.abs(Math.sin(this.bobPhase)) * 0.01 * bob - o.raise * 0.25 - dip2.drop - away,
        place2.z - this.kickAmount2 * 0.06
      );
      this.viewRoot2.rotation.set(-this.kickAmount2 * 0.12 + dip2.pitch + (1 - up) * 0.5, 0, dip2.roll);
      if (strike > 0) {
        this.viewRoot2.position.y -= strike * (kicking ? 0.1 : 0.14);
        this.viewRoot2.position.x += strike * (kicking ? 0 : 0.06);
        this.viewRoot2.rotation.z += strike * (kicking ? 0.1 : 0.45);
      }
      const flashing2 = now2 < this.flashUntil2;
      this.flash2.setEnabled(flashing2 && this.starFlash2);
      this.flashRig2.root.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + OWN_FLASH_AHEAD);
      this.flashRig2.update();
      if (flashing2) this.flash2.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + 0.08);
    }
    if (this.shieldView && this.shieldUp > 0 && shieldDef) {
      this.shieldRaise = ease(this.shieldRaise, o.shieldUp ? 1 : 0, dt, SHIELD_RAISE_RATE, SHIELD_LOWER_RATE);
      const since = this.bashAt === null ? null : (performance.now() - this.bashAt) / 1e3 / SHIELD_BASH_SECONDS;
      if (since !== null && since >= 1) this.bashAt = null;
      const bash = free && since !== null ? shieldBash(since) : void 0;
      const swing = !free && def && this.swingAt !== null && isLongMelee(def) ? (performance.now() - this.swingAt) / 1e3 / swingSeconds(def) : null;
      const s = { ...shieldPlace(this.shieldTune?.offset ?? shieldDef.view.viewOffset, easeUp(this.shieldUp), easeUp(this.shieldRaise), bash, shieldTuck(swing)), ...this.shieldTune?.turn };
      this.shieldView.position.set(
        s.x - Math.sin(this.bobPhase) * 0.012 * bob,
        s.y + Math.abs(Math.sin(this.bobPhase)) * 0.01 * bob - (free ? o.raise * 0.25 : 0) - drop * (free ? 1 : 0),
        s.z
      );
      this.shieldView.rotation.set(s.pitch, s.yaw, s.roll);
      if (strike > 0) {
        this.shieldView.position.y -= strike * (kicking ? 0.1 : 0.14);
        this.shieldView.rotation.z -= strike * (kicking ? 0.1 : 0.45);
      }
    }
    const flashing = performance.now() < this.flashUntil;
    this.flash.setEnabled(flashing && this.starFlash);
    this.flashRig.root.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + OWN_FLASH_AHEAD);
    this.flashRig.update();
    if (flashing) {
      this.flash.parent = this.viewRoot;
      this.flash.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + 0.08);
    }
  }
  // ---------------------------------------------------------------- avatars
  /**
   * Update remote player and NPC avatars from interpolated poses. Each one is
   * a capsule until its character model has loaded, then an animated character.
   */
  updateAvatars(poses, localSlot, spec, celebrate = false, allyColor = () => null, seated = /* @__PURE__ */ new Set(), sitting = /* @__PURE__ */ new Map()) {
    const now2 = performance.now();
    this.canopySlot = localSlot;
    this.avatarFrame++;
    const crowd = poses.length > ANIM_LOD_CROWD;
    this.crowd = crowd;
    if (poses.length > this.mostPoses) this.mostPoses = poses.length;
    setCharacterLodCrowd(crowd);
    const planes = crowd && this.scene.activeCamera ? Frustum.GetPlanes(this.scene.activeCamera.getTransformationMatrix()) : null;
    const fov = this.scene.activeCamera?.fov ?? DEFAULT_FOV;
    const eye = this.scene.activeCamera?.globalPosition;
    let shadowCut = Infinity;
    const near = this.nearInView;
    near.length = 0;
    if (eye) {
      for (const p of poses) {
        if (p.slot === localSlot || !p.alive) continue;
        if (planes && !inView(planes, p.x, p.y + 0.9, p.z, CULL_RADIUS)) continue;
        near.push((p.x - eye.x) ** 2 + (p.z - eye.z) ** 2);
      }
      near.sort(byNumber);
      const casting = governedShadowCharacters(SHADOW_CHARACTERS);
      if (near.length > casting) shadowCut = near[casting - 1];
    }
    const crowdRule = crowd && near.length > CROWD_KEEP && perfOn("animcrowd") && perfOn("animlod4");
    const crowdShadowReach = governed(CROWD_SHADOW_REACH, 0.4);
    const seen = /* @__PURE__ */ new Set();
    let deathMs = 0;
    let deathsStarted = 0;
    this.retiring.run();
    const starting = this.deathsToStart(poses, eye);
    if (this.restoringSince !== null && this.avatarFrame % 10 === 0) this.checkRebuilt();
    for (const p of poses) {
      if (p.slot === localSlot) {
        if (!p.alive) continue;
        seen.add(p.slot);
        const want2 = spec(p.slot);
        const key2 = JSON.stringify(want2);
        let a2 = this.avatars.get(p.slot);
        if (a2 && a2.specKey !== key2) {
          this.disposeAvatar(a2);
          a2 = void 0;
        }
        if (!a2) this.avatars.set(p.slot, a2 = this.createAvatar(p.slot, want2, key2));
        a2.hiddenSelf = true;
        a2.wasAlive = true;
        const bodyOk = (!want2.look || getLook(want2.look).whole?.body !== false) && !this.shieldWorn;
        if (this.fpMode === "body" && bodyOk && this.firstPersonEye && !seated.has(p.slot) && a2.anim instanceof CharacterAnimator) {
          this.endShadowSelf(a2);
          a2.last = void 0;
          a2.vel = { x: 0, z: 0 };
          this.showFpBody(a2, p, now2);
          continue;
        }
        if (this.fpBody) this.dropFpBody();
        if (this.fpMode === "arms" || !bodyOk || !this.firstPersonEye || seated.has(p.slot)) this.buildFpArms();
        if (wantsShadowSelf({ shadows: this.atmosphere.castsShadows, switchOn: perfOn("selfshadow") })) {
          this.showShadowSelf(a2, p, now2, seated.has(p.slot), sitting.get(p.slot));
          continue;
        }
        this.endShadowSelf(a2);
        a2.last = void 0;
        a2.vel = { x: 0, z: 0 };
        a2.root.setEnabled(false);
        a2.root.position.set(p.x, p.y, p.z);
        a2.root.rotation.y = p.yaw;
        if (a2.anim instanceof CharacterAnimator) a2.anim.setDormant(true);
        continue;
      }
      seen.add(p.slot);
      if (p.alive) this.lyingDead.delete(p.slot);
      else if (this.lyingDead.has(p.slot) && !this.avatars.has(p.slot)) continue;
      let a = this.avatars.get(p.slot);
      const want = spec(p.slot);
      const key = JSON.stringify(want);
      if (a && a.specKey !== key) {
        this.retireAvatar(a);
        a = void 0;
      }
      if (!a) {
        a = this.createAvatar(p.slot, want, key);
        this.avatars.set(p.slot, a);
        if (want.npc && p.alive) this.arrive(a, p, now2);
      }
      const dt = a.last ? (now2 - a.last.t) / 1e3 : 0;
      if (a.last && dt > 0) {
        const k = Math.min(1, dt * 12);
        a.vel.x += ((p.x - a.last.x) / dt - a.vel.x) * k;
        a.vel.z += ((p.z - a.last.z) / dt - a.vel.z) * k;
        if (Math.hypot(p.x - a.last.x, p.z - a.last.z) > 4) a.vel = { x: 0, z: 0 };
      }
      if (a.last) {
        a.last.x = p.x;
        a.last.y = p.y;
        a.last.z = p.z;
        a.last.t = now2;
      } else a.last = { x: p.x, y: p.y, z: p.z, t: now2 };
      const d2 = eye ? (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 : 0;
      if (crowd && d2 > crowdShadowReach ** 2 || p.alive && d2 > shadowCut && d2 > SHADOW_ALWAYS ** 2) this.atmosphere.shadowless.add(a.root);
      else this.atmosphere.shadowless.delete(a.root);
      if (a.hiddenSelf) {
        if (this.fpBody?.a === a) this.dropFpBody();
        this.endShadowSelf(a);
        a.hiddenSelf = false;
        a.root.setEnabled(!a.culled);
        if (a.anim instanceof CharacterAnimator) {
          a.anim.setDormant(!!a.culled);
          a.anim.settleSeat(sitting.has(p.slot));
        }
      }
      if (a.wasAlive && !p.alive && a.anim instanceof CreatureAnimator) {
        a.anim.update(0, { speed: 0, moveAngle: 0, airborne: false, alive: false, pitch: 0, celebrate: false });
        a.fall = this.startFall(a.root.position.x, a.root.position.y, a.root.position.z);
        this.toCorpse(p.slot, a);
        continue;
      }
      if (p.alive && !a.wasAlive) a.spawnedAt = now2;
      a.alive = p.alive;
      if (p.alive) a.diedAt = a.diedFrame = void 0;
      else if (a.wasAlive && a.diedAt === void 0) {
        a.diedAt = now2;
        a.diedFrame = this.scene.getFrameId();
      }
      if (a.wasAlive && !p.alive && a.anim && this.physics && !a.ragdoll) {
        if (deathsStarted > 0 && deathMs > DEATH_START_MS || !starting.has(p.slot)) continue;
        deathsStarted++;
        const t0 = performance.now();
        this.startRagdoll(p.slot, a, planes);
        deathMs += performance.now() - t0;
        if (a.ragdoll) {
          this.toCorpse(p.slot, a);
          continue;
        }
      }
      if (p.alive && a.ragdoll) {
        a.ragdoll.dispose();
        a.ragdoll = void 0;
        if (a.anim instanceof CharacterAnimator) a.anim.thawPose();
      }
      a.wasAlive = p.alive;
      if (!a.ragdoll) {
        if (p.alive) a.fall = void 0;
        else a.fall ??= this.startFall(p.x, p.y, p.z);
        a.root.position.set(p.x, a.fall ? a.fall.y : p.y, p.z);
        if (a.emergeAt !== void 0) {
          const t = (now2 - a.emergeAt) / EMERGE_MS;
          if (t >= 1) a.emergeAt = void 0;
          else a.root.position.y -= EMERGE_DEPTH * (1 - t) * (1 - t);
        }
        const sitAt = sitting.get(p.slot);
        a.root.rotation.y = sitAt ? seatDrawnYaw(p.yaw, sitAt.yaw) : p.yaw;
      }
      if (this.showHitboxes && p.alive && !a.ragdoll) {
        const h = hitboxForSpec(want);
        (a.hitbox ??= new BodyHitbox(this.scene)).show(a.root, h.box, p.stance ?? 0, h.scale, p.lean ?? 0);
      } else a.hitbox?.hide();
      const out = !!planes && !a.ragdoll && !inView(planes, p.x, p.y + 0.9, p.z, CULL_RADIUS);
      if (out !== !!a.culled) {
        a.culled = out;
        a.root.setEnabled(!out);
        if (a.anim instanceof CharacterAnimator) a.anim.setDormant(out);
      }
      a.placeholder.setEnabled(p.alive && (!a.anim || !!a.rebuilding));
      const glowColor = p.alive ? bodyGlowColor(p.powerups) : null;
      const glowScale = bodyGlowScale(p.powerups, now2 / 1e3, reduceFlashing());
      const glowKey = `${glowColor}|${glowScale}|${a.anim ? 1 : 0}`;
      const reglow = a.glowKey !== glowKey;
      a.glowKey = glowKey;
      if (reglow) setGlow(a.mat, glowColor ? Color3.FromHexString(glowColor).scale(glowScale) : Color3.Black());
      const size = a.root.scaling.y || 1;
      const shielded = p.alive && (p.status & FX_PROTECTED) !== 0;
      if (shielded && !reduceFlashing() && !a.culled) this.lasting.want(`shield:${p.slot}`, "shield.spawn", { x: p.x, y: p.y + 0.95 * size, z: p.z }, { size, level: SHIELD_SHIMMER });
      const aura = p.alive && !a.culled && !(p.status & FX_PHANTOM) ? p.powerups & POWERUP_DAMAGE_BIT ? "aura.damage" : p.powerups & POWERUP_SPEED_BIT ? "aura.speed" : null : null;
      if (aura) this.lasting.want(`aura:${p.slot}`, aura, { x: p.x, y: p.y + 0.02, z: p.z }, { size, level: 0.85 });
      const shieldGlow = shielded ? 1 : 0;
      a.shieldGlow = a.culled ? shieldGlow : ease(a.shieldGlow ?? 0, shieldGlow, dt, 4, 3);
      const step = Math.round(a.shieldGlow * 10);
      if (step !== (a.shieldStep ?? 0) || reglow) {
        a.shieldStep = step;
        const k = step / 10 * SHIELD_GLOW_PEAK;
        const base = glowColor ? Color3.FromHexString(glowColor).scale(glowScale) : Color3.Black();
        setGlow(a.mat, base.add(SHIELD_GLOW.scale(k)));
        const lit = !!glowColor || step > 0;
        const touch = lit || !!a.charGlow;
        a.charGlow = lit;
        if (touch && a.anim instanceof CharacterAnimator) {
          for (const m of a.anim.ch.meshes) if (m.material && "emissiveColor" in m.material) setGlow(m.material, (glowColor ? Color3.FromHexString(glowColor).scale(glowScale * 0.64) : Color3.Black()).add(SHIELD_GLOW.scale(k)));
        }
      }
      if (a.anim) {
        const sit = sitting.get(p.slot);
        const speed = seated.has(p.slot) ? 0 : Math.hypot(a.vel.x, a.vel.z);
        const far = eye && p.alive ? Math.hypot(p.x - eye.x, p.z - eye.z) : 0;
        a.animDt = (a.animDt ?? 0) + dt;
        let run;
        let stepped;
        if (a.anim instanceof CharacterAnimator && !a.culled) {
          const share = governedShare(screenShare(far, fov));
          const banded = perfOn("animlod4") ? animStepByShare(share) : animStep(far, perfOn("animlod2"));
          const step2 = crowdRule ? crowdStep(banded, rankIn(near, d2), share, near.length) : banded;
          run = a.anim.stepAt(now2, step2, this.avatarFrame, p.slot * 37 % 100);
          stepped = step2.frames > 1;
          if (run && perfProbe.on) perfProbe.n[COUNT.animated]++;
          const unposed = !a.anim.posed;
          if (unposed !== !!a.awaitingPose) {
            a.awaitingPose = unposed;
            a.anim.ch.root.setEnabled(!unposed);
          }
        } else if (a.anim instanceof CreatureAnimator && perfOn("animlod2")) {
          const step2 = animStep(far);
          run = a.anim.stepAt(now2, step2, this.avatarFrame, p.slot * 37 % 100, !!a.culled);
          stepped = step2.frames > 1 || !!a.culled;
          if (a.culled) {
            a.animFrame = ((a.animFrame ?? 0) + 1) % 8;
            run = a.animFrame === 0;
          } else if (run && perfProbe.on) perfProbe.n[COUNT.animated]++;
        } else {
          const every = a.culled ? 8 : far > ANIM_LOD_FAR ? 4 : far > ANIM_LOD_NEAR ? 2 : 1;
          if (a.anim instanceof CharacterAnimator) a.anim.stepAt(now2);
          a.animFrame = ((a.animFrame ?? 0) + 1) % every;
          run = a.animFrame === 0;
          stepped = every > 1;
        }
        const animDt = Math.min(stepped ? 0.25 : 0.1, a.animDt);
        if (run) a.animDt = 0;
        if (run) a.anim.update(animDt, {
          speed,
          moveAngle: speed > 0.3 ? angleDelta(p.yaw, Math.atan2(a.vel.x, a.vel.z)) : 0,
          airborne: !p.grounded && !seated.has(p.slot),
          alive: p.alive,
          pitch: p.pitch,
          ...p.aimYaw ? { aimYaw: p.aimYaw } : {},
          celebrate: (celebrate || !!p.emote) && p.alive,
          stance: (setBraced(a.attach, (p.stance ?? 0) > 0), p.stance ?? 0),
          sprinting: !!p.sprinting,
          ...p.sliding ? { sliding: true } : {},
          ...p.dodge ? { dodge: p.dodge, dodgePhase: Math.min(1, (p.dodgeTicks ?? 0) / dodgeTicks(p.dodge, 1 / TICK_RATE)) } : {},
          ...p.lean ? { lean: p.lean } : {},
          ...sit ? { seated: true, legDrop: sit.legDrop, straddle: sit.straddle ?? 0, seatFacing: angleDelta(seatDrawnYaw(p.yaw, sit.yaw), sit.yaw) } : {}
        });
        if (reglow && a.anim instanceof CharacterAnimator) {
          for (const m of a.anim.ch.meshes) if (m.material && "emissiveColor" in m.material) setGlow(m.material, glowColor ? Color3.FromHexString(glowColor).scale(0.35) : Color3.Black());
        }
      }
      if (p.weapon !== a.weaponSlot) this.setAvatarWeapon(a, p.weapon);
      else if (a.opticSeen !== opticsVersion() && !this.crowd) {
        a.opticSeen = opticsVersion();
        const def = p.weapon > 0 ? weaponByCode(p.weapon) : void 0;
        if (def && a.muzzle && avatarOpticKey(def, a.slot) !== (a.optic ?? null)) this.setAvatarWeapon(a, p.weapon);
      }
      this.setAvatarPair(a, p, now2);
      this.setAvatarShield(a, p);
      if (a.shieldCode && a.anim instanceof CharacterAnimator) {
        a.shieldRaise = ease(a.shieldRaise ?? 0, p.shieldUp ? 1 : 0, dt, SHIELD_RAISE_RATE, SHIELD_LOWER_RATE);
        a.anim.shieldPose(easeUp(a.shieldRaise));
      }
      if (p.status && p.alive && !a.culled && eye && !(p.status & (FX_CLOAK | FX_PHANTOM))) this.statusFx.ask(p.slot, p.status, p, a.root.scaling.y || 1, eye);
      if (p.status || a.aura) {
        a.aura ??= createAura(this.scene, a.root);
        setAura(this.scene, a.aura, p.alive ? plainStatus(p.status, this.statusFx.worn(p.slot)) : 0);
      }
      const jetting = p.alive && (p.status & FX_JET) !== 0;
      if (jetting || a.jet) {
        a.jet ??= this.createJetFlame(a.root);
        a.jet.setEnabled(jetting);
        if (jetting) a.jet.scaling.set(1, 0.8 + Math.random() * 0.5, 1);
      }
      const line = p.alive && p.zip !== void 0 ? this.ziplines[p.zip] : void 0;
      if (line || a.trolley) {
        a.trolley ??= this.createTrolley(`trolley_${p.slot}`, a.root, hangDepth());
        a.trolley.setEnabled(!!line);
        if (line) a.trolley.rotation.y = Math.atan2(line.dir.x, line.dir.z) - p.yaw;
      }
      const chute = p.alive && !seated.has(p.slot) ? p.chute ?? 0 : 0;
      if (a.canopy && a.canopy.kind !== chute) this.dropCanopy(a);
      if (chute) {
        a.canopy ??= { node: createCanopy(this.scene, `canopy_${p.slot}`, chute, p.slot), kind: chute };
        placeCanopy(a.canopy.node, a.root.position, p.yaw, now2, p.slot, a.canopy.harness ??= canopyHarness(hitboxForSpec(want)));
      }
      if (!a.ragdoll) {
        const glide = chute === CHUTE_GLIDER;
        a.root.rotation.x = glide ? 1.1 : 0;
        if (glide) a.root.position.set(a.root.position.x - Math.sin(p.yaw) * 0.9, a.root.position.y + 0.8, a.root.position.z - Math.cos(p.yaw) * 0.9);
      }
      if (this.auraOf) this.applyAura(a, p.alive ? this.auraOf(p.slot) : null);
      const tag = p.alive ? allyColor(p.slot) : null;
      const cloaked = p.alive && (p.status & FX_CLOAK) !== 0;
      const enemy = !tag || tag.toLowerCase() === "#ff3b3b";
      a.phantom = easePhantom(a.phantom ?? 0, p.alive && (p.status & FX_PHANTOM) !== 0 ? 1 : 0, dt);
      const ghost = a.phantom > 0 ? 1 + (phantomShown(now2 / 1e3, enemy, reduceFlashing()) - 1) * a.phantom : 1;
      const phantom = a.phantom > 0.5;
      const shown = Math.min(cloaked ? enemy ? 0.06 : 0.35 : 1, Math.round(ghost * 100) / 100);
      const smoked = enemy && !!tag && this.smoke.length > 0 && this.smokeHides({ x: a.root.position.x, y: a.root.position.y + 1.4, z: a.root.position.z });
      this.setTag(a, (cloaked || phantom || smoked) && enemy ? null : tag, tag ? this.insigniaOf?.(p.slot) ?? null : null);
      if (a.tag?.ins) {
        const c = this.camera.position, r = a.root.position;
        const up = this.rankUps.get(p.slot);
        const g = up === void 0 ? null : rankGlow((now2 - up) / 1e3, reduceFlashing());
        if (up !== void 0 && !g) this.rankUps.delete(p.slot);
        this.setRankHalo(a, g?.glow ?? 0);
        const k = Math.min(INSIGNIA_MAX_GROW, Math.max(1, Math.hypot(r.x - c.x, r.y - c.y, r.z - c.z) / INSIGNIA_FULL_SIZE_M)) * (g?.scale ?? 1);
        if (a.tag.node.scaling.x !== k) {
          a.tag.node.scaling.setAll(k);
          a.tag.node.position.y = PLAYER.height + 0.35 + (k - 1) * INSIGNIA_HALF;
        }
      }
      const leads = p.alive && !cloaked && this.leaderSlots.has(p.slot);
      if (leads || a.crown) {
        a.crown ??= this.createCrown(a.root);
        a.crown.setEnabled(leads);
      }
      if (shown !== 1 || (a.shown ?? 1) !== 1) {
        a.shown = shown;
        for (const m of a.root.getChildMeshes()) {
          if (m.isAnInstance) m.isVisible = shown === 1;
          else {
            m.visibility = shown;
            seeThrough(m, shown < 1);
          }
        }
      }
    }
    this.statusFx.flush(now2, reduceFlashing());
    for (const [slot, a] of this.avatars) {
      if (!seen.has(slot)) {
        this.retireAvatar(a);
        this.avatars.delete(slot);
      }
    }
    this.drawTags();
    this.sharpenNear(localSlot);
    if (now2 - this.poseCheckAt >= POSE_CHECK_EVERY_MS) {
      this.poseCheckAt = now2;
      if (poseCheckOn()) this.checkPoses(now2);
    }
  }
  /** Characters' maps by distance (content/characterTextures.ts): the bodies handed to it, reused frame to frame. */
  charTexBodies = [];
  charTexFrame = 0;
  /** How much the view magnifies now (1 unzoomed), as given to setCharacterLodZoom. */
  lodZoom = 1;
  /** Every few frames: your own body and the near ones get their sharp maps, the far ones 1024 (characterTextures.ts). */
  sharpenNear(localSlot) {
    const t = this.charTextures;
    const eye = this.scene.activeCamera?.globalPosition;
    if (!t || !eye || ++this.charTexFrame % CHAR_TEX_EVERY !== 0) return;
    const list = this.charTexBodies;
    let n = 0;
    for (const a of this.avatars.values()) {
      if (!(a.anim instanceof CharacterAnimator)) continue;
      const v2 = list[n] ??= { meshes: [], root: a.anim.ch.root, own: false, drawn: false };
      v2.meshes = a.anim.ch.meshes;
      v2.root = a.anim.ch.root;
      v2.own = a.slot === localSlot;
      v2.drawn = !a.hiddenSelf && !a.culled && a.root.isEnabled();
      n++;
    }
    list.length = n;
    t.update(list, eye, this.lodZoom, this.scene.getEngine().getRenderHeight());
  }
  /** The pose check (poseCheck.ts): this match's watcher and when it last looked. */
  poseWatch = new PoseWatch();
  poseCheckAt = 0;
  /** The pose check's report: a player's name, the slot the spectator camera follows (-1: none) and the match (the session sets them). */
  poseCheckName = (slot) => `slot ${slot}`;
  poseCheckWatched = () => -1;
  poseCheckCamera = () => "";
  poseCheckMatch = "";
  /**
   * The pose check: every third-person character body drawn now (the living and the dead, not your own hidden one), on
   * screen or not, handed to the watcher; it reports one drawn in its bind pose or never posed for more than a moment.
   */
  checkPoses(now2) {
    const cam = this.scene.activeCamera;
    if (!cam) return;
    const planes = Frustum.GetPlanes(cam.getTransformationMatrix());
    const samples = [];
    const add2 = (a, corpse) => {
      const anim = a.anim;
      if (!(anim instanceof CharacterAnimator) || a.hiddenSelf || this.fpBody?.a === a) return;
      const at = anim.ch.root.getAbsolutePosition();
      const visible = a.root.isEnabled() && anim.ch.root.isEnabled() && !a.culled && (a.shown ?? 1) > 0.2 && inView(planes, at.x, at.y + 0.9, at.z, 1);
      const alive = !corpse && !!a.alive;
      const bind = visible ? anim.drawnBindPose() : null;
      samples.push({
        key: a,
        visible,
        alive,
        bind: bind ? bind.arms : null,
        poses: anim.poses,
        details: () => this.poseDetails(a, anim, corpse, now2, bind)
      });
    };
    for (const a of this.avatars.values()) add2(a, false);
    for (const c of this.corpses) add2(c.a, true);
    for (const r of this.poseWatch.observe(now2, samples, this.scene.getFrameId())) recordPoseReport(r);
  }
  /** What a pose check report says of a body (only built when one is written). */
  poseDetails(a, anim, corpse, now2, bind) {
    let spec = {};
    try {
      spec = JSON.parse(a.specKey);
    } catch {
    }
    const cam = this.scene.activeCamera;
    const at = anim.ch.root.getAbsolutePosition();
    let lod = "none";
    for (const m of anim.ch.meshes) {
      if (!(m instanceof Mesh) || !m.getLODLevels().length || !cam) continue;
      lod = m.getLOD(cam) === m ? "near" : "far";
      break;
    }
    const watched = this.poseCheckWatched();
    const state = corpse || !a.alive ? "dead" : a.spawnedAt !== void 0 && now2 - a.spawnedAt < 3e3 ? "spawning" : "alive";
    return {
      who: this.poseCheckName(a.slot),
      slot: a.slot,
      look: spec.look ?? null,
      body: anim.ch.body,
      character: anim.ch.root.name,
      npc: !!spec.npc,
      state,
      spectated: watched === a.slot,
      camera: this.poseCheckCamera(),
      match: this.poseCheckMatch,
      fromPool: !!a.fromPool,
      lives: anim.lives,
      lod,
      bindLegs: bind?.legs ?? null,
      gun: !!a.weaponNode,
      weaponSlot: a.weaponSlot,
      awaitingPose: !!a.awaitingPose,
      ragdoll: !!a.ragdoll,
      sinceSpawnMs: a.spawnedAt !== void 0 ? Math.round(now2 - a.spawnedAt) : null,
      sinceDeathMs: a.diedAt !== void 0 ? Math.round(now2 - a.diedAt) : null,
      sinceBodyMs: a.bodyAt !== void 0 ? Math.round(now2 - a.bodyAt) : null,
      distance: cam ? Math.round(Vector3.Distance(cam.globalPosition, at) * 10) / 10 : null,
      position: [Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10, Math.round(at.z * 10) / 10],
      animator: anim.poseState(),
      skins: anim.skinState()
    };
  }
  /**
   * Roulette (sim/roulette.ts): each player's outline (its Teams variant: their team's colour, strong, so random looks
   * still show the sides) and glow (a jackpot life: a steady gold overlay, never a flash). Null: none.
   */
  auraOf = null;
  /** A player's rank badge (Options → Ranks & badges; insignia.ts): their marker is drawn as it, in the marker's colour; null keeps the arrow. */
  insigniaOf = null;
  /** Rank-ups being shown over heads: when each began (ms). */
  rankUps = /* @__PURE__ */ new Map();
  /** A player ranked up: their badge over the head swells and glows for about a second (rankGlow.ts). */
  rankUp(slot) {
    this.rankUps.set(slot, performance.now());
  }
  /** The soft halo behind a badge in a rank-up, in the marker's colour (`level` 0: none). */
  setRankHalo(a, level) {
    if (level <= 2e-3) {
      if (a.rankHalo) {
        a.rankHalo.dispose(false, true);
        a.rankHalo = void 0;
      }
      return;
    }
    if (!a.tag) return;
    if (!a.rankHalo || a.rankHalo.parent !== a.tag.node) {
      a.rankHalo?.dispose(false, true);
      const m = CreateDisc(`${a.root.name}_rankHalo`, { radius: INSIGNIA_HALF * 1.9, tessellation: 24 }, this.scene);
      const mat2 = new StandardMaterial(`${a.root.name}_rankHaloMat`, this.scene);
      mat2.emissiveColor = Color3.FromHexString(a.tag.color);
      mat2.diffuseColor = Color3.Black();
      mat2.specularColor = Color3.Black();
      mat2.disableLighting = true;
      mat2.backFaceCulling = false;
      mat2.disableDepthWrite = true;
      m.material = mat2;
      m.isPickable = false;
      m.parent = a.tag.node;
      m.position.z = 0.012;
      a.rankHalo = m;
    }
    a.rankHalo.visibility = level;
  }
  /** Roulette: the loading gate's warm-up also draws its samples outlined and glowing (their shaders built before play). */
  auraWarm = false;
  applyAura(a, aura) {
    const key = aura ? `${aura.outline}|${aura.glow}|${a.anim ? 1 : 0}|${a.specKey}` : "";
    if (a.auraKey === key) return;
    a.auraKey = key;
    const outline = aura?.outline ? Color3.FromHexString(aura.outline) : null;
    const glow2 = aura?.glow ? Color3.FromHexString(aura.glow) : null;
    for (const m of a.root.getChildMeshes()) {
      if (m.isAnInstance || m === a.placeholder) continue;
      m.renderOutline = !!outline;
      if (outline) {
        m.outlineColor = outline;
        m.outlineWidth = 0.025;
      }
      m.renderOverlay = !!glow2;
      if (glow2) {
        m.overlayColor = glow2;
        m.overlayAlpha = 0.22;
      }
    }
  }
  /** Floaty ragdolls (Lunar) and the gravity storm: the effects world's gravity, a multiple of the usual. */
  setEffectsGravity(scale) {
    this.physics?.setGravityScale(scale);
  }
  /** Play an upper-body action on a remote avatar (shooting, melee). */
  avatarAction(slot, action) {
    const a = this.avatars.get(slot);
    if (!a?.anim) return;
    const eye = this.scene.activeCamera?.globalPosition;
    if (action === "shoot" && eye && Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z) > SHOT_OVERLAY_REACH) return;
    a.anim.trigger(action);
  }
  /**
   * Where hands are DRAWN on guns now (tests; handProbe.ts): your own in first person (full body or arms), and
   * every character in view holding a gun, nearest first, with its distance. For each: model metres from each
   * hand's skin to its point on the gun, and how its shooting hand lies on the grip (`aheadR`, `sideR`).
   */
  /** The meshes the main camera drew in its last pass (tests; recorded from the first call on). */
  mainDrawn = null;
  /**
   * What the main camera drew last frame. The scene's active-mesh list, read between frames, is whatever the last
   * evaluation left in it, and it was often empty there (the grip checks then saw nobody drawn: "0 of 0" bots, an Imp
   * with no report). So it is copied right after the main camera's own evaluation, once something asks for it.
   */
  drawnByCamera() {
    if (!this.mainDrawn) {
      this.mainDrawn = /* @__PURE__ */ new Set();
      this.scene.onAfterActiveMeshesEvaluationObservable.add(() => {
        if (this.scene.activeCamera !== this.camera) return;
        const am2 = this.scene.getActiveMeshes();
        this.mainDrawn = new Set(am2.data.slice(0, am2.length));
      });
      const am = this.scene.getActiveMeshes();
      return new Set(am.data.slice(0, am.length));
    }
    return this.mainDrawn;
  }
  /**
   * Of a body's meshes, the ones the main camera drew (`active`), each at the level of detail it was drawn at: the
   * near mesh, or its low-detail copy far off. The active list names the near mesh either way, and a whole-body
   * character's low-detail copy has its own skeleton: only the one drawn is posed each frame (the other's matrices
   * are left as they were, or never set), so measuring the near mesh of a far character read a stale pose.
   */
  drawnLevels(meshes, active) {
    const out = [];
    for (const m of meshes) {
      if (active.has(m)) {
        const level = m.getLOD(this.camera);
        if (level) out.push(level);
      } else for (const l of m.getLODLevels?.() ?? []) if (l.mesh && active.has(l.mesh)) out.push(l.mesh);
    }
    return out;
  }
  gripReport() {
    const active = this.drawnByCamera();
    let local = null;
    if (this.fpBody?.a.anim instanceof CharacterAnimator) {
      const g = this.fpBody.a.anim.drawnGrip([...this.fpBody.rig.drawnMeshes, ...this.fpBody.a.anim.ch.meshes]);
      if (g) local = { mode: "body", ...g };
    } else if (this.fpArms?.anim && this.fpArms.root.isEnabled()) {
      const g = this.fpArms.anim.drawnGrip();
      if (g) local = { mode: "arms", ...g };
    }
    const cam = this.scene.activeCamera?.globalPosition ?? Vector3.Zero();
    const remote = [];
    for (const [slot, a] of this.avatars) {
      if (a.hiddenSelf || a.culled || !a.root.isEnabled() || !(a.anim instanceof CharacterAnimator)) continue;
      const drawn = this.drawnLevels(a.anim.ch.meshes, active);
      const g = drawn.length ? a.anim.drawnGrip(drawn) : null;
      if (g) remote.push({ slot, dist: Math.hypot(a.root.position.x - cam.x, a.root.position.z - cam.z), ...g });
    }
    remote.sort((x, y) => x.dist - y.dist);
    const creatures = [];
    for (const [slot, a] of this.avatars) {
      if (a.hiddenSelf || !(a.anim instanceof CreatureAnimator) || !a.root.isEnabled()) continue;
      const drawn = this.drawnLevels(a.anim.ch.meshes, active);
      creatures.push({ slot, report: drawn.length ? a.anim.drawnGrip(drawn) : null });
    }
    return { local, remote, creatures };
  }
  /** Your hidden body's shadow (for tests): drawn into the shadow map only, and how many of its meshes are masked from the camera. */
  selfShadow() {
    const a = [...this.avatars.values()].find((x) => x.hiddenSelf);
    if (!a) return null;
    const meshes = a.root.getChildMeshes(false).filter((m) => m.isEnabled() && m.getTotalVertices() > 0);
    return { on: !!a.shadowSelf, enabled: a.root.isEnabled(), meshes: meshes.length, masked: meshes.filter((m) => m.layerMask === 0).length, posed: a.anim instanceof CharacterAnimator ? a.anim.posed : false };
  }
  /** Whether your own first-person arms (or full body) have loaded and hold the gun (for tests). */
  hasFirstPersonArms() {
    return !!this.fpArms?.anim || !!this.fpBody;
  }
  /**
   * Full-body first person, each frame: your own character (`p` is where prediction has you) under the steady
   * eye, its legs walking, running, crouching and jumping with you and its hands on the viewmodel. Hidden with
   * the gun (scoped, dead).
   */
  showFpBody(a, p, now2) {
    const anim = a.anim;
    let fp = this.fpBody;
    if (fp?.a !== a) {
      this.dropFpBody();
      anim.hold(null);
      a.weaponSlot = -1;
      a.weaponNode?.dispose();
      a.weaponNode = void 0;
      fp = { a, rig: new FirstPersonBodyRig(this.scene, anim.ch, anim, a.root), vel: { x: 0, z: 0 } };
      this.fpBody = fp;
      if (this.viewmodel && this.viewWeapon) anim.gripExternal(this.viewmodel, this.heldHold(getWeapon(this.viewWeapon)), this.soloFor(this.viewWeapon));
      this.fpArms?.root.setEnabled(false);
    }
    this.setAvatarShield(a, p);
    const shown = !this.viewHidden && this.opticBlend === 0;
    a.root.setEnabled(shown);
    fp.rig.setEnabled(shown);
    anim.setDormant(!shown);
    if (!shown) return;
    const dt = fp.last ? Math.min(0.1, (now2 - fp.last.t) / 1e3) : 0;
    if (fp.last && dt > 0) {
      const k = Math.min(1, dt * 12);
      fp.vel.x += ((p.x - fp.last.x) / dt - fp.vel.x) * k;
      fp.vel.z += ((p.z - fp.last.z) / dt - fp.vel.z) * k;
      if (Math.hypot(p.x - fp.last.x, p.z - fp.last.z) > 4) fp.vel = { x: 0, z: 0 };
    }
    fp.last = { x: p.x, z: p.z, t: now2 };
    const { pos, yaw, pitch } = this.steadyEye;
    fp.rig.base.set(p.x, p.y, p.z);
    fp.rig.yaw = yaw;
    fp.rig.eye.copyFrom(pos);
    fp.rig.pitch = pitch;
    a.root.position.set(p.x, p.y, p.z);
    a.root.rotation.set(0, yaw, 0);
    const speed = Math.hypot(fp.vel.x, fp.vel.z);
    anim.stepAt(now2);
    anim.update(dt, {
      speed,
      moveAngle: speed > 0.3 ? angleDelta(yaw, Math.atan2(fp.vel.x, fp.vel.z)) : 0,
      airborne: !p.grounded,
      alive: true,
      pitch,
      celebrate: false,
      stance: p.stance ?? 0,
      sprinting: !!p.sprinting
    });
  }
  /**
   * Your hidden body's shadow (Arms only, a shield worn, a hat or cape that fills the view, seated; docs/LOOK.md, "Your
   * shadow in first person"), each frame: the body stays in the scene where prediction has you, animated as anyone's
   * (walking, crouching, jumping, seated in its seat, the gun and the shield in its hands), every mesh of it drawn into
   * the shadow map only (shadowOnly: no camera draws it). Full body's head ball does the same for its head.
   */
  showShadowSelf(a, p, now2, seated, sit) {
    const anim = a.anim;
    const first = !a.shadowSelf;
    a.shadowSelf = true;
    a.root.setEnabled(true);
    if (anim instanceof CharacterAnimator) {
      anim.setDormant(false);
      if (first) anim.settleSeat(!!sit);
    }
    const dt = a.last ? Math.min(0.1, Math.max(0, (now2 - a.last.t) / 1e3)) : 0;
    if (a.last && dt > 0) {
      const k = Math.min(1, dt * 12);
      a.vel.x += ((p.x - a.last.x) / dt - a.vel.x) * k;
      a.vel.z += ((p.z - a.last.z) / dt - a.vel.z) * k;
      if (Math.hypot(p.x - a.last.x, p.z - a.last.z) > 4) a.vel = { x: 0, z: 0 };
    }
    if (first) a.vel = { x: 0, z: 0 };
    a.last = { x: p.x, y: p.y, z: p.z, t: now2 };
    a.root.position.set(p.x, p.y, p.z);
    a.root.rotation.set(0, sit ? seatDrawnYaw(p.yaw, sit.yaw) : p.yaw, 0);
    a.placeholder.setEnabled(!anim);
    if (anim) {
      const speed = seated ? 0 : Math.hypot(a.vel.x, a.vel.z);
      if (anim instanceof CharacterAnimator) anim.stepAt(now2);
      anim.update(dt, {
        speed,
        moveAngle: speed > 0.3 ? angleDelta(p.yaw, Math.atan2(a.vel.x, a.vel.z)) : 0,
        airborne: !p.grounded && !seated,
        alive: true,
        pitch: p.pitch,
        celebrate: false,
        stance: p.stance ?? 0,
        sprinting: !!p.sprinting,
        ...p.sliding ? { sliding: true } : {},
        ...p.lean ? { lean: p.lean } : {},
        ...sit ? { seated: true, legDrop: sit.legDrop, straddle: sit.straddle ?? 0, seatFacing: angleDelta(seatDrawnYaw(p.yaw, sit.yaw), sit.yaw) } : {}
      });
    }
    if (p.weapon !== a.weaponSlot) this.setAvatarWeapon(a, p.weapon);
    this.setAvatarShield(a, p);
    if (a.shieldCode && anim instanceof CharacterAnimator) {
      a.shieldRaise = ease(a.shieldRaise ?? 0, p.shieldUp ? 1 : 0, dt, SHIELD_RAISE_RATE, SHIELD_LOWER_RATE);
      anim.shieldPose(easeUp(a.shieldRaise));
    }
    shadowOnly(a.root);
  }
  /** Your hidden body leaves the shadow map (full body, third person, no shadows): its meshes back on their masks. */
  endShadowSelf(a) {
    if (!a.shadowSelf) return;
    a.shadowSelf = false;
    shadowOnlyEnd(a.root);
  }
  /** Leave full-body first person: the head comes back and the body is hidden or drawn as anyone's. */
  dropFpBody() {
    const fp = this.fpBody;
    if (!fp) return;
    this.fpBody = void 0;
    fp.rig.dispose();
    if (fp.a.anim instanceof CharacterAnimator) fp.a.anim.gripExternal(null, null);
    fp.a.root.setEnabled(false);
  }
  /** Remote avatars currently shown as animated characters (for tests and the stats overlay). */
  characterCount() {
    return [...this.avatars.values()].filter((a) => a.anim && !a.hiddenSelf).length;
  }
  /** Avatars drawn with a creature body of this kind (tests: zombies in the zombie body). */
  creatureCount(kind) {
    return [...this.avatars.values()].filter((a) => !a.hiddenSelf && a.anim instanceof CreatureAnimator && a.anim.ch.kind === kind).length;
  }
  /**
   * Dual wielding in third person (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield", step 4): a character holding a pair
   * (RemotePose.pair: the snapshot's `dw`, or your own in third person) gets a second copy of the gun in its left hand
   * (CharacterAnimator.holdPair), coming up over PAIR_UP_3P and going down as fast when the pair is put away, with its
   * own muzzle and flash. Only a character holding the first gun already (a capsule stand-in, or a crowd's far
   * character still loading its gun, draws one gun). Your own reload dips the gun whose turn it is (`pairDip`).
   */
  setAvatarPair(a, p, now2) {
    const anim = a.anim instanceof CharacterAnimator ? a.anim : null;
    const want = !!p.pair && p.alive && !a.unarmed && !!anim && !!a.muzzle && a.weaponSlot === p.weapon && p.weapon > 0;
    let pair = a.pair;
    if (!pair && !want) return;
    if (pair && pair.code !== p.weapon) {
      this.dropAvatarPair(a);
      pair = void 0;
      if (!want) return;
    }
    if (!pair) {
      const def = weaponByCode(p.weapon);
      if (!def || !anim) return;
      pair = a.pair = { code: p.weapon, up: 0, at: now2, on: true, gate: new PairFlashGate() };
      const made = pair;
      void (this.crowd ? this.models.instantiateWhole(def.view.model, `held2_${p.weapon}`) : this.models.instantiate(def.view.model, `held2_${p.weapon}`)).then((node) => {
        if (a.pair !== made || a.root.isDisposed() || a.anim !== anim) return node.dispose();
        castSmall(node);
        made.muzzle = { node, local: muzzlePoint(node, def.view.muzzleAt, def.view.model) };
        if (!this.crowd) attachOptic(this.scene, node, def, false, opticFor(def, a.slot), this.opticModels);
        anim.holdPair(node);
      });
    }
    pair.on = want;
    const dt = Math.min(0.1, Math.max(0, (now2 - pair.at) / 1e3));
    pair.at = now2;
    pair.up = pair.muzzle ? stepPairUp(pair.up, want, dt, PAIR_UP_3P) : 0;
    if (!want && pair.up <= 0) return this.dropAvatarPair(a);
    anim?.pairPose(easeUp(pair.up), p.pairDip?.[0] ?? 0, p.pairDip?.[1] ?? 0);
  }
  /**
   * The shield arm in third person (docs/ARSENAL.md, "The shield arm"): a character's shield on its left arm
   * (CharacterAnimator.holdShield), the shield in hand or the one worn beside the blade in hand (RemotePose.shield: the
   * snapshot's `oh`, or your own from prediction). Only on a character, alive.
   */
  setAvatarShield(a, p) {
    const anim = a.anim instanceof CharacterAnimator ? a.anim : null;
    const inHand = p.weapon > 0 ? weaponByCode(p.weapon) : void 0;
    const want = anim && p.alive && !a.unarmed ? inHand?.offhand ? p.weapon : p.shield ? weaponCode(p.shield) : 0 : 0;
    const stage = want ? wearStageOf(p.shieldLeft) : 0;
    if ((a.shieldCode ?? 0) === want) {
      if (want && a.shieldNode && (a.shieldStage ?? 0) !== stage) {
        a.shieldStage = stage;
        drawShieldWear(a.shieldNode, stage, a.slot + 1, this.scene, weaponByCode(want));
      }
      return;
    }
    a.shieldCode = want;
    a.shieldNode = void 0;
    a.shieldStage = 0;
    anim?.holdShield(null, null);
    const def = want ? weaponByCode(want) : void 0;
    if (!def || !anim) return;
    void (this.crowd ? this.models.instantiateWhole(def.view.model, `shield_${want}`) : this.models.instantiate(def.view.model, `shield_${want}`)).then((node) => {
      if (a.shieldCode !== want || a.root.isDisposed() || a.anim !== anim) return node.dispose();
      castSmall(node);
      scaleShieldModel(node, def);
      anim.holdShield(node, def.view.hold);
      a.shieldNode = node;
      a.shieldStage = stage;
      if (stage) drawShieldWear(node, stage, a.slot + 1, this.scene, def);
    });
  }
  /** A character's pair ends: the second gun, its muzzle and its flash go. */
  dropAvatarPair(a) {
    const pair = a.pair;
    if (!pair) return;
    a.pair = void 0;
    pair.flash?.material?.dispose();
    pair.flash?.dispose();
    if (pair.flashRig) {
      pair.flashRig.dispose();
      this.remoteRigs--;
    }
    if (a.anim instanceof CharacterAnimator && a.anim.pairWeapon === pair.muzzle?.node) a.anim.holdPair(null);
    else pair.muzzle?.node.dispose();
  }
  setAvatarWeapon(a, slot) {
    a.weaponSlot = slot;
    a.opticSeen = opticsVersion();
    a.weaponNode?.dispose();
    a.weaponNode = void 0;
    a.muzzle = void 0;
    this.dropAvatarPair(a);
    a.anim?.hold(null);
    const def = slot > 0 && !a.unarmed ? weaponByCode(slot) : void 0;
    if (!def) return;
    if (def.offhand && a.anim instanceof CharacterAnimator) return;
    void (this.crowd ? this.models.instantiateWhole(def.view.model, `held_${slot}`) : this.models.instantiate(def.view.model, `held_${slot}`)).then((node) => {
      if (a.weaponSlot !== slot || a.root.isDisposed()) return node.dispose();
      scaleWeaponModel(node, def);
      castSmall(node);
      a.muzzle = { node, local: muzzlePoint(node, def.view.muzzleAt, def.view.model) };
      const optic = opticFor(def, a.slot);
      a.optic = avatarOpticKey(def, a.slot);
      if (!this.crowd) attachOptic(this.scene, node, def, false, optic, this.opticModels);
      a.attach = this.crowd ? null : attachAttachments(node, def, false, attachmentsFor(def, a.slot), this.opticModels);
      if (a.attach) a.muzzle.local.z += muzzleReach(def, a.slot);
      if (a.anim) {
        a.anim.hold(node, this.crowd ? def.view.hold : holdWith(def, def.view.hold, a.slot));
        return;
      }
      node.parent = a.placeholder;
      node.position.set(0.3, 0.25, 0.35);
      a.weaponNode = node;
    });
  }
  /**
   * A new NPC by a squad's entrance makes its entrance: it climbs out of a
   * hatch or burrow, and dust or debris bursts from the vent, hole or breach.
   */
  arrive(a, p, now2) {
    for (const e of this.entrances) {
      const out = e.entrance === "breach" ? 0.8 : 0;
      const mx = e.position[0] + Math.sin(e.yaw) * out;
      const mz = e.position[2] + Math.cos(e.yaw) * out;
      const dy = p.y - e.position[1];
      if (Math.hypot(p.x - mx, p.z - mz) > 1.4 || dy < -0.5 || dy > (e.ventHeight ?? 3.5)) continue;
      const floor = { x: mx, y: e.position[1] + 0.2, z: mz };
      switch (e.entrance) {
        case "vent":
          this.impacts.puff({ x: e.position[0], y: e.position[1] + (e.ventHeight ?? 3.5) - 0.3, z: e.position[2] }, "#6b6760", 1.1, 0.9, -0.6);
          break;
        case "hatch":
          a.emergeAt = now2;
          this.impacts.puff(floor, "#5d5955", 0.9, 0.7, 0.8);
          break;
        case "burrow":
          a.emergeAt = now2;
          this.impacts.puff(floor, "#6e5440", 1.4, 1.1, 0.9);
          this.impacts.puff(floor, "#4a3828", 0.8, 0.6, 1.4);
          break;
        case "breach":
          this.impacts.puff({ x: e.position[0], y: e.position[1] + 1, z: e.position[2] }, "#a29d93", 1.3, 1, 0.5);
          break;
      }
      return;
    }
  }
  createAvatar(slot, spec, specKey) {
    const root = new TransformNode(`avatar_${slot}`, this.scene);
    const placeholder = CreateCapsule(`avatarcap_${slot}`, { height: PLAYER.height, radius: PLAYER.radius, tessellation: 12, subdivisions: 2 }, this.scene);
    placeholder.parent = root;
    placeholder.position.y = PLAYER.height / 2;
    const mat2 = solid(this.scene, `avatar_${slot}_mat`, spec.npc?.color ?? slotColor(slot));
    placeholder.material = mat2;
    placeholder.isPickable = false;
    const a = { slot, root, placeholder, mat: mat2, weaponSlot: -1, specKey, vel: { x: 0, z: 0 }, blood: lookBlood(spec.look ?? (spec.creature ? `${NPC_LOOK_PREFIX}${spec.creature}` : void 0)), ...spec.npc?.zombie ? { unarmed: true } : {} };
    if (spec.creature) {
      void this.creatures.create(spec.creature, `creature_${slot}`).then((ch) => {
        if (root.isDisposed()) return ch.dispose();
        ch.root.parent = root;
        if (spec.size && spec.size !== 1) ch.root.scaling.setAll(spec.size);
        if (spec.armed) {
          fitPlayerSkin(ch, PLAYER.height);
        }
        a.anim = new CreatureAnimator(this.scene, ch, !!spec.armed);
        placeholder.setEnabled(false);
        const slotNow = a.weaponSlot;
        a.weaponSlot = -1;
        if (spec.armed && slotNow >= 0) this.setAvatarWeapon(a, slotNow);
      });
      return a;
    }
    const kept2 = this.bodyPool.get(specKey)?.pop();
    if (kept2) {
      bodyPoolStats.reused++;
      this.pooled.delete(kept2);
      kept2.ch.root.parent = root;
      kept2.ch.root.setEnabled(true);
      kept2.setDormant(false);
      kept2.lives++;
      a.fromPool = true;
      a.bodyAt = performance.now();
      a.anim = kept2;
      placeholder.setEnabled(false);
      return a;
    }
    bodyPoolStats.built++;
    void this.characters.create(spec, `char_${slot}`).then((ch) => {
      if (root.isDisposed()) return ch.dispose();
      ch.root.parent = root;
      fitCharacter(ch);
      if (spec.size && spec.size !== 1) ch.root.scaling.scaleInPlace(spec.size);
      const anim = new CharacterAnimator(this.scene, ch);
      anim.torsoLook = specKey;
      a.bodyAt = performance.now();
      a.anim = anim;
      if (a.culled) a.anim.setDormant(true);
      placeholder.setEnabled(false);
      const slotNow = a.weaponSlot;
      a.weaponSlot = -1;
      if (slotNow >= 0) this.setAvatarWeapon(a, slotNow);
    });
    return a;
  }
  /** Since when the characters' maps are being rebuilt after a lost context came back (null: not now). */
  restoringSince = null;
  /** After a lost context (tests): still waiting on characters' maps, how many wait, how many bodies are in, and the report's line. */
  contextState() {
    let rebuilding = 0;
    let bodies = 0;
    for (const a of this.avatars.values()) {
      if (a.rebuilding) rebuilding++;
      if (a.anim) bodies++;
    }
    return { restoring: this.restoringSince !== null, rebuilding, bodies, losses: contextLossCount(), line: contextLossLine() };
  }
  /**
   * A lost WebGL context came back. Babylon rebuilds every buffer, shader and texture, but each character's KTX2
   * maps are transcoded again from their files on the way (seconds on a slow machine, more with many looks), and
   * a mesh whose maps aren't in isn't drawn at all: every character vanished until then (2026-11-27). Meanwhile each
   * one's capsule stands in, as while its files first load; the bullet holes' buffers are set again whole
   * (ImpactVisuals.restored) and the static shadow cache's depth copy made again (its framebuffers were the old
   * context's: ShadowCache.restored). The performance report records the loss (contextLosses.ts).
   */
  contextRestored() {
    noteContextRestored();
    this.impacts.restored();
    this.atmosphere.restored();
    this.restoringSince = performance.now();
    this.checkRebuilt();
  }
  /**
   * While restoring: which characters' bodies can be drawn again (their maps in). Done when all can; the report
   * notes the time then, or after CONTEXT_REBUILD_REPORT_MS how many still wait (they keep their capsule till then).
   */
  checkRebuilt() {
    if (this.restoringSince === null) return;
    let waiting = 0;
    for (const a of this.avatars.values()) {
      a.rebuilding = !!a.anim && !bodyDrawable(a.anim);
      if (a.rebuilding) waiting++;
    }
    if (!waiting || performance.now() - this.restoringSince > CONTEXT_REBUILD_REPORT_MS) noteBodiesBack(waiting);
    if (!waiting) this.restoringSince = null;
  }
  /** Show a teammate marker in the team colour over the avatar (null hides it). */
  /** Slots leading their teams (rules.leaders), from the latest snapshot. */
  leaderSlots = /* @__PURE__ */ new Set();
  setLeaders(slots) {
    this.leaderSlots = slots;
  }
  createCrown(root) {
    const mesh = CreateDisc(`${root.name}_crown`, { radius: 0.16, tessellation: 5 }, this.scene);
    const mat2 = new StandardMaterial(`${root.name}_crownmat`, this.scene);
    mat2.emissiveColor = Color3.FromHexString("#ffd23f");
    mat2.disableLighting = true;
    mesh.material = mat2;
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.parent = root;
    mesh.position.y = PLAYER.height + 0.68;
    mesh.isPickable = false;
    return mesh;
  }
  setTag(a, color, ins = null) {
    if (a.tag && (a.tag.color !== color || a.tag.ins !== ins)) {
      a.tag.node.dispose(false, a.tag.node instanceof Mesh);
      a.tag = void 0;
    }
    if (!color || a.tag) return;
    const node = this.crowd ? new TransformNode(`${a.root.name}_tag`, this.scene) : this.tagDisc(`${a.root.name}_tag`, color, true, ins);
    if (this.crowd) {
      this.tagBatch(color, ins);
      if (isEnemyTag(color) && !ins) node.rotation.z = -Math.PI / 2;
    }
    node.billboardMode = Mesh.BILLBOARDMODE_ALL;
    node.parent = a.root;
    node.position.y = PLAYER.height + 0.35;
    if (node instanceof Mesh) node.isPickable = false;
    a.tag = { node, color, ins };
  }
  /**
   * A marker disc in a team colour. Allies: a diamond; enemies (red by default): a downward triangle, so the two read
   * apart at a glance. A soldier's is their rank badge instead (insigniaMesh.ts), on both sides, in the same colour.
   */
  tagDisc(name, color, turned2 = true, ins = null) {
    if (ins) return createInsigniaMesh(name, ins, color, this.scene);
    const enemy = isEnemyTag(color);
    const mesh = CreateDisc(name, { radius: enemy ? 0.13 : 0.11, tessellation: enemy ? 3 : 4 }, this.scene);
    if (enemy && turned2) mesh.rotation.z = -Math.PI / 2;
    const mat2 = new StandardMaterial(`${name}mat`, this.scene);
    mat2.emissiveColor = Color3.FromHexString(color);
    mat2.disableLighting = true;
    mesh.material = mat2;
    return mesh;
  }
  /** Per colour, the disc every crowd marker of that colour is a thin instance of, and their matrices. */
  tagBatches = /* @__PURE__ */ new Map();
  /** A crowd marker's batch: by colour, and badge (a soldier's) or none (the arrow). */
  tagBatch(color, ins) {
    const key = ins ? `${color}|${ins}` : color;
    let b = this.tagBatches.get(key);
    if (!b) {
      const mesh = this.tagDisc(`tag_${key}`, color, false, ins);
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.metadata = { castsNoShadow: true };
      const matrices = new Float32Array(16 * 16);
      mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
      mesh.setEnabled(false);
      this.tagBatches.set(key, b = { mesh, matrices, count: 0 });
    }
    return b;
  }
  /**
   * Each frame after the avatars: every crowd marker drawn where its node is, as its own disc was (hidden with its
   * body, and while its player is see-through, as instances were; never your own).
   */
  drawTags() {
    if (!this.tagBatches.size) return;
    for (const b of this.tagBatches.values()) b.count = 0;
    for (const a of this.avatars.values()) {
      const t = a.tag;
      if (!t || t.node instanceof Mesh || a.hiddenSelf || (a.shown ?? 1) !== 1 || !t.node.isEnabled()) continue;
      const b = this.tagBatches.get(t.ins ? `${t.color}|${t.ins}` : t.color);
      if (!b) continue;
      if (b.matrices.length < (b.count + 1) * 16) {
        const more = new Float32Array(b.matrices.length * 2);
        more.set(b.matrices);
        b.matrices = more;
        b.mesh.thinInstanceSetBuffer("matrix", b.matrices, 16, false);
      }
      t.node.computeWorldMatrix(true).copyToArray(b.matrices, 16 * b.count++);
    }
    for (const b of this.tagBatches.values()) {
      b.mesh.setEnabled(b.count > 0);
      if (!b.count) continue;
      b.mesh.thinInstanceCount = b.count;
      b.mesh.thinInstanceBufferUpdated("matrix");
    }
  }
  /** Going characters' remaining steps (retireAvatar), RETIRE_MS of them a frame. */
  retiring = new FrameSpread(RETIRE_MS);
  /** Characters still being put away (tests). */
  retiringSteps() {
    return this.retiring.size;
  }
  /**
   * An avatar going (a body past MAX_CORPSES or sunk away, a new round, a look changed, a player gone): hidden and out
   * of every list at once, its ragdoll and the rest that ties it to the scene dropped; then over the next frames
   * (RETIRE_MS a frame) its character back in the body pool (thawing its frozen pose recomputes every joint) or
   * disposed, and its node tree. A frame that lost several bodies paid for every one (`?perfoff=bodyspread`: so again).
   */
  retireAvatar(a) {
    if (!perfOn("bodyspread") || this.scene.isDisposed) return this.disposeAvatar(a);
    if (this.fpBody?.a === a) this.dropFpBody();
    this.atmosphere.shadowless.delete(a.root);
    a.root.setEnabled(false);
    a.hitbox?.dispose();
    a.hitbox = void 0;
    a.flash?.material?.dispose();
    a.flash?.dispose();
    a.flash = void 0;
    if (a.flashRig) {
      a.flashRig.dispose();
      a.flashRig = void 0;
      this.remoteRigs--;
    }
    this.dropAvatarPair(a);
    a.ragdoll?.dispose();
    a.ragdoll = void 0;
    this.dropCanopy(a);
    this.retiring.push(
      () => {
        if (a.anim instanceof CharacterAnimator && this.keepBody(a.specKey, a.anim)) a.anim = void 0;
      },
      () => {
        a.anim?.dispose();
        a.anim = void 0;
      },
      () => {
        a.weaponNode?.dispose();
        a.weaponNode = void 0;
        disposeTree(a.root, true);
      }
    );
  }
  disposeAvatar(a) {
    if (this.fpBody?.a === a) this.dropFpBody();
    a.hitbox?.dispose();
    this.atmosphere.shadowless.delete(a.root);
    a.flash?.material?.dispose();
    a.flash?.dispose();
    if (a.flashRig) {
      a.flashRig.dispose();
      this.remoteRigs--;
    }
    this.dropAvatarPair(a);
    a.ragdoll?.dispose();
    if (a.anim instanceof CharacterAnimator && this.keepBody(a.specKey, a.anim)) a.anim = void 0;
    a.anim?.dispose();
    a.weaponNode?.dispose();
    this.dropCanopy(a);
    disposeTree(a.root, true);
  }
  /** Characters kept for the next avatar of their look (BODY_POOL_PER_LOOK), by spec key. */
  bodyPool = /* @__PURE__ */ new Map();
  /** Every kept body with its spec key, longest-kept first (bodyPoolTotal). */
  pooled = /* @__PURE__ */ new Map();
  /** Keep a going avatar's character for reuse (taken off the avatar, hidden, its clips paused); false: pool full. */
  keepBody(key, anim) {
    if (this.scene.isDisposed || anim.firstPerson || anim.ch.root.isDisposed()) return false;
    let list = this.bodyPool.get(key);
    if (!list) this.bodyPool.set(key, list = []);
    if (list.length >= BODY_POOL_PER_LOOK) {
      bodyPoolStats.refused++;
      return false;
    }
    anim.standBy();
    anim.ch.root.parent = null;
    anim.ch.root.setEnabled(false);
    list.push(anim);
    this.pooled.set(anim, key);
    bodyPoolStats.kept++;
    const total = bodyPoolStats.size = bodyPoolTotal(this.mostPoses);
    while (this.pooled.size > total) {
      bodyPoolStats.evicted++;
      const [oldest, itsKey] = this.pooled.entries().next().value;
      this.pooled.delete(oldest);
      const its = this.bodyPool.get(itsKey);
      const i = its ? its.indexOf(oldest) : -1;
      if (i >= 0) its.splice(i, 1);
      if (its && !its.length) this.bodyPool.delete(itsKey);
      oldest.dispose();
    }
    return true;
  }
  // ---------------------------------------------------------------- pickups
  addPickup(e, item = e.item, room = Infinity) {
    const root = createPickupVisual(this.scene, this.models, item, `pickup_${e.id}`, true, false, this.setLook, room, this.pickupBatch ?? void 0);
    const baseY = e.position[1] + PICKUP_HOVER;
    root.position.set(e.position[0], baseY, e.position[2]);
    this.pickups.set(e.id, { root, baseY, phase: (e.position[0] * 7 + e.position[2] * 3) % (Math.PI * 2), item, placed: e.item, glowKey: lootGlowKey(item), glow: 0, room });
  }
  /** Tests (the flicker check's ring contrast, the effects checks): no pickup asks for a floor glow while this is set. */
  holdLootGlows = false;
  /** Tests: draw no dark outline under the glows (how they looked before it). */
  lootOutlines = true;
  /** Tests (ring contrast): pickups' own models hidden, their glows and outlines kept. */
  hidePickupModels = false;
  /** The glow's dark outline (lootGlow.ts): as dark as the glow is up, at the floor under the pickup; hidden with no glow. */
  placeLootOutline(id, p, calm) {
    const a = this.lootOutlines && p.glowKey ? lootOutlineAlpha(p.glow, calm) : 0;
    if (a <= 5e-3) {
      if (p.outline?.isEnabled()) p.outline.setEnabled(false);
      return;
    }
    if (!p.outline || p.outlineKey !== p.glowKey) {
      p.outline?.dispose(false, false);
      const radii = lootOutlineRadii(p.glowKey, lastingFx(p.glowKey)?.scale ?? 1);
      if (!radii) return;
      p.outline = createLootOutline(this.scene, radii[0], radii[1], `lootOutline_${id}`);
      p.outlineKey = p.glowKey;
    }
    p.outline.setEnabled(true);
    p.outline.position.set(p.root.position.x, p.baseY - PICKUP_HOVER + 0.015, p.root.position.z);
    p.outline.visibility = a;
  }
  /** How many pickups' floor glows are drawn now (tests). */
  pickupGlows() {
    let n = 0;
    for (const id of this.pickups.keys()) if (this.lasting.drawn(`loot:${id}`)) n++;
    return n;
  }
  /** The item a pickup is drawn as now (tests: a random pickup shows its roll). */
  pickupItem(id) {
    return this.pickups.get(id)?.item;
  }
  /**
   * Spin and bob pickups; hide the ones currently taken. `items`: random pickups holding something other than
   * what was placed (the snapshot's `pw`); a pickup whose item changed is drawn again as the new one.
   */
  updatePickups(taken, now2, items) {
    const dt = Math.min(0.1, Math.max(0, (now2 - this.pickupsAt) / 1e3));
    this.pickupsAt = now2;
    const cam = this.camera.globalPosition;
    const calm = reduceFlashing();
    for (const [id, p] of this.pickups) {
      const want = items?.get(id) ?? p.placed;
      if (want !== p.item) {
        const at = p.root.position.clone();
        p.root.dispose(false, false);
        p.root = createPickupVisual(this.scene, this.models, want, `pickup_${id}`, true, false, this.setLook, p.room, this.pickupBatch ?? void 0);
        p.root.position.copyFrom(at);
        p.item = want;
        p.glowKey = lootGlowKey(want);
      }
      p.root.setEnabled(!taken.has(id) && !this.hidePickupModels);
      const pos = p.root.position;
      const glowId = `loot:${id}`;
      if (p.glowKey && !this.holdLootGlows && !taken.has(id) && (pos.x - cam.x) ** 2 + (p.baseY - cam.y) ** 2 + (pos.z - cam.z) ** 2 < LOOT_GLOW_RANGE ** 2) {
        p.glow = lootGlowLevel(p.glow, this.lasting.drawn(glowId), dt, calm);
        this.lasting.want(glowId, p.glowKey, { x: pos.x, y: p.baseY - PICKUP_HOVER + 0.02, z: pos.z }, { level: p.glow, steady: calm });
      } else p.glow = 0;
      this.placeLootOutline(id, p, calm);
      p.root.rotation.y = now2 * 15e-4 + p.phase;
      p.root.position.y = p.baseY + Math.sin(now2 * 3e-3 + p.phase) * 0.08;
    }
    this.pickupBatch?.update();
  }
  /** Whether a pickup's part (its gun: `_gun`) is drawn now, as a mesh of its own or in the pickups' batch (tests). */
  pickupPartDrawn(id, part) {
    const p = this.pickups.get(id);
    if (!p) return false;
    if (this.pickupBatch) return this.pickupBatch.draws(p.root, part);
    return p.root.getChildMeshes(false).some((m) => m.name.startsWith(`${p.root.name}${part}`) && m.getTotalVertices() > 0);
  }
  /** The pickups' batch meshes and the parts they draw (tests and the perf probe; null without the batch). */
  pickupBatchStats() {
    return this.pickupBatch?.stats() ?? null;
  }
  /**
   * Weapons dropped by the fallen, as the latest snapshot lists them ([drop ID, item ID, x, y, z, yaw, and for a
   * moment after it landed the height it fell from]): new ones appear and fall to where the server put them (a short
   * fall under gravity, from where their owner died), one whose spot drops (what it lay on gone) falls to it, gone ones
   * are removed. `now`: ms (performance.now()).
   */
  updateDrops(drops, now2 = performance.now()) {
    if (!drops.length && !this.drops.size) return;
    const dt = Math.min(0.1, Math.max(0, (now2 - this.dropsAt) / 1e3));
    this.dropsAt = now2;
    const live = /* @__PURE__ */ new Set();
    for (const [id, item, x, y, z, yaw, from] of drops) {
      live.add(id);
      let d = this.drops.get(id);
      if (!d || d.item !== item) {
        d?.root.dispose(false, false);
        const root = createPickupVisual(this.scene, this.models, item, `drop_${id}`, true, true);
        root.rotation.y = yaw;
        d = { root, item, y: from !== void 0 && from > y ? from : y, vy: 0 };
        this.drops.set(id, d);
      }
      dropFall(d, y, dt);
      d.root.position.set(x, d.y + DROP_LIE_HEIGHT, z);
    }
    for (const [id, d] of this.drops) {
      if (live.has(id)) continue;
      d.root.dispose(false, false);
      this.drops.delete(id);
    }
  }
  /** Dropped weapons' heights drawn now, above the ground they lie on (tests): [drop ID, y]. */
  dropHeights() {
    return [...this.drops].map(([id, d]) => [id, d.y]);
  }
  /** Dropped weapons drawn now: [drop ID, item ID] (tests). */
  dropsDrawn() {
    return [...this.drops].map(([id, d]) => [id, d.item]);
  }
  // ---------------------------------------------------------------- projectiles & effects
  /** Breakable props follow the replicated state (already broken when you join). */
  applyPropStates(states) {
    for (const [i, node] of this.props) {
      const s = states.get(i);
      if (s) this.setPropShown(node, s[0] > 0);
    }
    this.breakWalls?.apply(states, this.physics);
  }
  /** Play's breakable walls (breakWallVisuals.ts), drawn apart from the level; null on a map without any. */
  breakWalls = null;
  /** A breakable prop drawn or not: its node, and its copy in a prop batch (PropBatches.shown) when it changes. */
  setPropShown(node, on) {
    if (node.isEnabled(false) === on) return;
    this.impacts.clearPropHoles(node);
    node.setEnabled(on);
    this.propBatches?.shown(node);
  }
  /** Props carried by movers follow them (`tick` fractional, like the blocks they ride). */
  applyMoverProps(movers, tick) {
    for (const t of movers.propTransforms(tick)) {
      const node = this.props.get(t.prop.i);
      if (!node) continue;
      node.position.set(t.position.x, t.position.y, t.position.z);
      const q2 = node.rotationQuaternion ??= new Quaternion();
      q2.set(t.rot.x, t.rot.y, t.rot.z, t.rot.w);
    }
  }
  /** A broken prop vanishes (the session adds its debris). */
  breakProp(index) {
    const node = this.props.get(index);
    if (node) this.setPropShown(node, false);
  }
  /** `localSlot`: yours, so a stream you fire leaves your first-person gun (streamBlend.ts). */
  updateProjectiles(positions, localSlot = -1) {
    const now2 = performance.now();
    for (const [id, pos] of positions) {
      let p = this.projectiles.get(id);
      if (!p) {
        const visual = PROJECTILE_VISUALS[pos[3]] ?? "grenade";
        p = { node: this.createProjectile(id, visual), look: pos[3], born: now2, at: new Vector3(pos[0], pos[1], pos[2]) };
        const shooter = pos[4];
        if (shooter >= 0 && STREAM_VISUALS.has(visual)) p.stream = streamStart({ x: pos[0], y: pos[1], z: pos[2] }, this.muzzleAnchor({ local: shooter === localSlot, slot: shooter }), now2);
        this.projectiles.set(id, p);
      }
      const prev = p.at.clone();
      p.at.set(pos[0], pos[1], pos[2]);
      p.node.position.copyFrom(p.at);
      const look = PROJECTILE_VISUALS[p.look];
      if (look === "flare") this.lasting.want(`proj:${id}`, "fire.flare", { x: pos[0], y: pos[1], z: pos[2] });
      else if (look === "flareShot") this.flareShotFx(id, p, pos, now2);
      if (look && ARSENAL_LOOKS.has(look)) animateArsenalProjectile(p.node, look, now2, p.node.position.subtract(prev), p.born);
      else if (look === "frag" || look === "vortexNade" || look === "smoke") {
        if (p.node.position.subtract(prev).lengthSquared() > 1e-6) p.node.rotation.x += 0.3;
      } else if (look === "rocket" || look === "grenade") {
        const md = p.node.metadata ??= {};
        if (pointAlong(p.node, p.node.position.subtract(prev))) {
          md.aimed = true;
          p.node.setEnabled(true);
        } else if (!md.aimed) p.node.setEnabled(false);
      } else if (look === "mine") {
        const light = p.node.getChildMeshes().find((m) => m.name.endsWith("_light"));
        if (light) {
          const blink = indicator(now2 / 1e3, 1e3 / 700);
          light.setEnabled(now2 - p.born > 1200 && blink.on);
          light.visibility = blink.level;
        }
      } else p.node.scaling.setAll(1 + Math.sin(now2 * 0.03) * 0.12);
    }
    for (const [id, p] of this.projectiles) {
      if (!positions.has(id)) {
        this.zoneVisuals.hint(p.node.position);
        p.node.dispose();
        this.projectiles.delete(id);
      }
    }
  }
  /**
   * The Airstrike Flare's shot, in flight and where it lands to mark the strike: the pack's flame as a steady point of
   * light, a thin column of its smoke rising off it, and a few sparks fizzing (Reduce flashing: a steady glow; the sparks
   * fewer and slower, never a flash).
   */
  flareShotFx(id, p, pos, now2) {
    const at = { x: pos[0], y: pos[1], z: pos[2] };
    this.lasting.want(`proj:${id}`, "fire.flare", at);
    this.lasting.want(`smoke:${id}`, "smoke.flare", at);
    const every = reduceFlashing() ? 420 : 140;
    if (now2 - (p.spark ?? 0) >= every) {
      p.spark = now2;
      this.impacts.sparkBurst(at, reduceFlashing() ? 1 : 2, 1.6);
    }
  }
  createProjectile(id, look) {
    if (look === "spear") return this.spearProjectile(id);
    if (look === "slime") return this.slimeProjectile(id);
    if (look === "swarm") return this.swarmProjectile(id);
    const kind = THROWN_KINDS.get(look);
    const thrown = kind ? throwableModel(kind, this.setLook) : null;
    if (thrown) return this.thrownProjectile(id, look, thrown);
    if (ARSENAL_LOOKS.has(look)) return createArsenalProjectile(this.scene, id, look);
    const node = new TransformNode(`proj_${id}`, this.scene);
    const model = look === "grenade" ? ROUND_40MM_MODEL : null;
    if (model) {
      void this.models.instantiate(model, `${look}_${id}`).then((m) => {
        if (node.isDisposed()) return m.dispose();
        m.parent = node;
      });
    } else if (look === "rocket") {
      const body = CreateCylinder(`rocket_${id}`, { diameter: 0.14, height: 0.6, tessellation: 10 }, this.scene);
      body.rotation.x = Math.PI / 2;
      body.material = solid(this.scene, "rocketMat", "#6e7a5c");
      body.parent = node;
      const tip = CreateSphere(`rocketTip_${id}`, { diameter: 0.15, segments: 6 }, this.scene);
      tip.position.z = 0.3;
      tip.material = solid(this.scene, "rocketTipMat", "#c8342a");
      tip.parent = node;
      const flame = CreateSphere(`rocketFlame_${id}`, { diameter: 0.28, segments: 6 }, this.scene);
      flame.position.z = -0.38;
      flame.scaling.z = 2;
      flame.material = glow(this.scene, "rocketFlameMat", "#ffb347", 1);
      flame.parent = node;
      void this.models.instantiate(PG7_ROCKET_MODEL, `rocketModel_${id}`, true).then((m) => {
        if (node.isDisposed()) return m.dispose();
        m.parent = node;
        body.setEnabled(false);
        tip.setEnabled(false);
        flame.position.z = -0.5;
      }, () => void 0);
    } else if (look === "mine") {
      const disc = CreateCylinder(`mine_${id}`, { diameter: 0.34, height: 0.09, tessellation: 16 }, this.scene);
      disc.material = solid(this.scene, "mineMat", "#3c4038");
      disc.parent = node;
      void this.models.instantiate("guns/at_mine.glb", `mineModel_${id}`).then((model2) => {
        if (node.isDisposed()) return model2.dispose();
        model2.parent = node;
        disc.setEnabled(false);
      }, () => void 0);
      const light = CreateSphere(`mine_${id}_light`, { diameter: 0.07, segments: 6 }, this.scene);
      light.position.y = 0.1;
      light.material = glow(this.scene, "mineLightMat", "#ff3b3b", 1);
      light.parent = node;
      light.setEnabled(false);
    } else if (look === "frost") {
      const ball = CreateSphere(`frost_${id}`, { diameter: 0.34, segments: 8 }, this.scene);
      ball.material = solid(this.scene, "frostCoreMat", "#e6f8ff");
      ball.parent = node;
      const shell = CreateSphere(`frost_${id}_shell`, { diameter: 0.56, segments: 8 }, this.scene);
      shell.material = glow(this.scene, "frostShellMat", "#9fe8ff", 0.35);
      shell.parent = node;
    } else {
      const ball = CreateSphere(`${look}_${id}`, { diameter: look === "orb" ? 0.55 : 0.2, segments: 8 }, this.scene);
      ball.material = glow(this.scene, `${look}Mat`, look === "orb" ? "#9b7dff" : "#7dffb0", 1);
      ball.parent = node;
    }
    for (const m of node.getChildMeshes()) m.isPickable = false;
    return node;
  }
  /**
   * A thrown grenade, in flight and where it lies: its throwable's model (instanced: a bot match throws dozens), the
   * shapes drawn in code until it loads (and if it can't). The sticky grenade keeps its blinking light on top.
   */
  thrownProjectile(id, look, model) {
    const coded = ARSENAL_LOOKS.has(look);
    const node = coded ? createArsenalProjectile(this.scene, id, look) : new TransformNode(`proj_${id}`, this.scene);
    const shapes = node.getChildMeshes().filter((m) => !m.name.endsWith("_light"));
    void this.models.instantiate(model, `thrown_${id}`, true).then(
      (m) => {
        if (node.isDisposed()) return m.dispose();
        const size = m.getHierarchyBoundingVectors(true);
        const longest = Math.max(size.max.x - size.min.x, size.max.y - size.min.y, size.max.z - size.min.z);
        if (!(longest > 0.05 && longest < 5)) return m.dispose();
        m.parent = node;
        if (model === AMMO_BOX_MODEL) m.scaling.setAll(AMMO_BOX_KIT_SCALE);
        if (look === "sheep") m.position.y = (THROWABLE_DEFS.sheep.view?.fit ?? 0) / 2;
        for (const s of shapes) s.setEnabled(false);
        const light = node.getChildMeshes().find((c) => c.name.endsWith("_light"));
        if (light) {
          const b = m.getHierarchyBoundingVectors(true);
          light.position.y = (b.max.y - b.min.y) / 2 + 0.01;
        }
      },
      () => void 0
    );
    for (const m of node.getChildMeshes()) m.isPickable = false;
    return node;
  }
  /** How many grenades in flight or lying are drawn with their throwable's model (tests). */
  thrownModelsDrawn() {
    let n = 0;
    for (const p of this.projectiles.values()) if (p.node.getChildren((c) => c.name.startsWith("thrown_"), true).length) n++;
    return n;
  }
  /** How tall (m) each grenade in flight or lying is drawn by its throwable's model, by its look (tests). */
  thrownModelSizes() {
    const out = [];
    for (const p of this.projectiles.values()) {
      const m = p.node.getChildren((c) => c.name.startsWith("thrown_"), true)[0];
      if (!m) continue;
      for (const c of m.getChildMeshes()) if (c.skeleton) c.refreshBoundingInfo({ applySkeleton: true, applyMorph: false });
      const b = m.getHierarchyBoundingVectors(true);
      out.push({ look: PROJECTILE_VISUALS[p.look] ?? "?", tall: +(b.max.y - b.min.y).toFixed(3) });
    }
    return out;
  }
  /**
   * A thrown spear, in flight and stuck where it lands: the Spear's own model (instanced: spears-only matches throw
   * dozens), its tip where the plain shapes' tip is (a little ahead of the point the sim moves); the shapes until it loads.
   */
  spearProjectile(id) {
    const node = createArsenalProjectile(this.scene, id, "spear");
    const shapes = node.getChildMeshes();
    void this.models.instantiate(getWeapon("core.spear").view.model, `spearModel_${id}`, true).then((model) => {
      if (node.isDisposed()) return model.dispose();
      scaleWeaponModel(model, getWeapon("core.spear"));
      const tip = model.getHierarchyBoundingVectors(true).max.z;
      model.parent = node;
      model.position.z = SPEAR_TIP_AHEAD - tip;
      for (const m of shapes) m.setEnabled(false);
    }, () => void 0);
    return node;
  }
  /**
   * The Heart Taser's healing slime in flight: its model (the Meshy community slime, guns/slime.glb), a soft pink blob
   * until it loads. Steady, no glow or flicker (Reduce flashing has nothing to calm).
   */
  slimeProjectile(id) {
    const node = createArsenalProjectile(this.scene, id, "slime");
    const shapes = node.getChildMeshes();
    void this.models.instantiate("guns/slime.glb", `slimeModel_${id}`, true).then((model) => {
      if (node.isDisposed()) return model.dispose();
      model.parent = node;
      for (const m of shapes) m.setEnabled(false);
    }, () => void 0);
    return node;
  }
  /**
   * A Swarm Launcher rocket in flight: the owner's Micro Swarm Rocket model (instanced: a volley is several), its
   * exhaust kept from the shapes drawn in code (steady, no flicker), the coded body until it loads.
   */
  swarmProjectile(id) {
    const node = createArsenalProjectile(this.scene, id, "swarm");
    const body = node.getChildMeshes().filter((m) => !m.name.startsWith("swarmFlame_"));
    void this.models.instantiate(MICRO_ROCKET_MODEL, `swarmModel_${id}`, true).then((model) => {
      if (node.isDisposed()) return model.dispose();
      model.parent = node;
      for (const m of body) m.setEnabled(false);
    }, () => void 0);
    return node;
  }
  /** How many thrown spears are drawn with their model (tests). */
  spearModelsDrawn() {
    let n = 0;
    for (const p of this.projectiles.values()) if (p.node.getChildren((c) => c.name.startsWith("spearModel_"), true).length) n++;
    return n;
  }
  /**
   * How strongly a blast at `at` shows (0..1): 1, or with flashing reduced less the nearer it is to the camera (a blast
   * filling the view is the full-screen flash the setting caps; reduceFlashing.ts blastStrength).
   */
  blastStrength(at, radius) {
    if (!reduceFlashing()) return 1;
    const cam = this.camera.globalPosition;
    return blastStrength(Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z), radius);
  }
  /**
   * How big a blast at `at` is drawn (times its usual): 1, or with flashing reduced smaller the nearer it is to the
   * camera, so the camera never sits inside its fireball (reduceFlashing.ts blastSize).
   */
  blastSize(at, radius) {
    if (!reduceFlashing()) return 1;
    const cam = this.camera.globalPosition;
    return blastSize(Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z), radius);
  }
  /** The Binbun explosion for a blast (content/vfx.json map.explosions: by weapon, its projectile, the kind), sized to its radius. */
  blastFx(at, radius, weapon, kind, minScale) {
    const airborne = kind !== "vehicle" && !this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, 2.2);
    const fx = explosionFor(weapon, airborne ? "air" : kind, (id) => CORE_WEAPONS[id]);
    const y = airborne ? at.y : at.y - 0.3;
    const calm = reduceFlashing() ? { gain: this.blastStrength(at, radius), fadeIn: BLAST_FADE_IN } : {};
    const scale = Math.max(minScale, radius * fx.scale) * this.blastSize(at, radius);
    const played = this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, y, at.z), { scale, ...calm });
    if (played) this.blastHaze.push({ x: at.x, y: y + scale * 0.6, z: at.z, radius: scale * BLAST_HAZE.reach, born: performance.now() });
    return played;
  }
  /** Blasts whose smoke hazes the view from inside (updateSmokeFog, blastHaze.ts), newest last. */
  blastHaze = [];
  /** What blasts leave: scorch, small fires, smoke, debris, dust, bent grass (blastMarks.ts). */
  blastMarks;
  /** A blast's weapon sets fire (an incendiary, a molotov, a flare). */
  incendiary(weapon) {
    if (!weapon) return false;
    const def = CORE_WEAPONS[weapon];
    if (def?.projectile?.ignites || def?.alt?.projectile?.ignites) return true;
    const t = Object.values(THROWABLE_DEFS).find((x) => weapon === x.kind || weapon.endsWith(`.${x.kind}`) || weapon.endsWith(`:${x.kind}`));
    return !!t?.projectile?.ignites;
  }
  explosion(at, radius, weapon) {
    this.zoneVisuals.hint(at);
    const airborne = !this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, 2.2);
    this.blastMarks.blast(at, radius, { incendiary: this.incendiary(weapon), airborne });
    this.flashLights.blast(at, radius, reduceFlashing() ? this.blastStrength(at, radius) : 1);
    if (this.blastFx(at, radius, weapon, null, 0.5)) return;
    const ball = this.plainBlast().clone("boom");
    ball.setEnabled(true);
    ball.position.set(at.x, at.y, at.z);
    const strength = this.blastStrength(at, radius);
    const size = this.blastSize(at, radius);
    const rise = strength < 1 || reduceFlashing() ? 0.3 : 0;
    const shown = (f) => 0.85 * strength * (1 - f) * (rise ? Math.min(1, f / rise) : 1);
    ball.visibility = shown(0);
    this.effects.push({
      mesh: ball,
      born: performance.now(),
      ttl: 380,
      shared: true,
      update: (f) => {
        ball.scaling.setAll(radius * 2 * size * (0.3 + 0.7 * Math.sqrt(f)));
        ball.visibility = shown(f);
      }
    });
  }
  /** The plain fireball every fallback blast copies (out of the scene's drawing itself), made on first use. */
  plainBall = null;
  plainBlast() {
    if (this.plainBall && !this.plainBall.isDisposed()) return this.plainBall;
    const ball = CreateSphere("boomBase", { diameter: 1, segments: 12 }, this.scene);
    ball.material = glow(this.scene, "boomMat", "#ffb347", 1);
    ball.isPickable = false;
    ball.setEnabled(false);
    return this.plainBall = ball;
  }
  /**
   * A vehicle blowing up, in layers: a white-hot flash, a fireball that
   * swells past the blast radius with smaller balls of flame bursting round
   * it, a shockwave ring racing out along the ground, a spray of sparks,
   * charred chunks thrown out on the effects physics, and a column of black
   * smoke. Nearby cameras shake (the caller does that and the sound).
   */
  vehicleExplosion(at, radius) {
    const now2 = performance.now();
    this.blastFx(at, radius, void 0, "vehicle", 0.8);
    this.blastMarks.blast(at, radius, { incendiary: true });
    this.flashLights.blast(at, radius * 1.3, reduceFlashing() ? this.blastStrength(at, radius) : 1);
    const calm = reduceFlashing();
    const strength = this.blastStrength(at, radius);
    const ball = (name, hex, centre, size, delay, ttl, a0) => {
      const alpha = a0 * strength;
      const mesh = CreateSphere(name, { diameter: 1, segments: 10 }, this.scene);
      const mat2 = glow(this.scene, `${name}Mat`, hex, 1);
      mesh.material = mat2;
      mesh.position.set(centre.x, centre.y, centre.z);
      mesh.isPickable = false;
      mesh.scaling.setAll(0.01);
      this.effects.push({
        mesh,
        born: now2 + delay,
        ttl,
        update: (f) => {
          if (f < 0) return void mesh.scaling.setAll(0.01);
          mesh.scaling.setAll(size * (0.25 + 0.75 * Math.sqrt(f)));
          mesh.position.y = centre.y + f * size * 0.25;
          mat2.alpha = alpha * (1 - f) * (1 - f * 0.3) * (calm ? Math.min(1, f / 0.25) : 1);
        }
      });
    };
    if (!calm) ball("boomFlash", "#fff4c8", at, radius * 1.1, 0, 160, 1);
    ball("boomCore", "#ffb347", at, radius * 1.6, 20, 650, 0.9);
    ball("boomOuter", "#e8541c", at, radius * 2.1, 60, 900, 0.55);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + Math.random();
      const d = radius * (0.35 + Math.random() * 0.4);
      ball("boomBurst", i % 2 ? "#ff8a2a" : "#ffcf5a", { x: at.x + Math.cos(a) * d, y: at.y + Math.random() * radius * 0.5, z: at.z + Math.sin(a) * d }, radius * (0.6 + Math.random() * 0.4), 80 + i * 55, 520, 0.85);
    }
    const ring = CreateTorus("boomRing", { diameter: 1, thickness: 0.06, tessellation: 40 }, this.scene);
    const ringMat = glow(this.scene, "boomRingMat", "#fff1d6", 1);
    ring.material = ringMat;
    ring.isPickable = false;
    ring.position.set(at.x, at.y - 0.3, at.z);
    this.effects.push({
      mesh: ring,
      born: now2,
      ttl: 480,
      update: (f) => {
        const r = radius * 0.5 + radius * 3 * Math.sqrt(f);
        ring.scaling.set(r, 1 + 6 * (1 - f), r);
        ringMat.alpha = 0.7 * strength * (1 - f);
      }
    });
    this.impacts.sparkBurst(at, 40, 9);
    vehicleDebris(radius).forEach((b, i) => this.debris(at, i ? "#6b2a12" : "#26221f", b.size, b.count, b.speed));
    for (let i = 0; i < 10; i++) {
      const p = { x: at.x + (Math.random() - 0.5) * radius, y: at.y + Math.random() * radius * 0.6, z: at.z + (Math.random() - 0.5) * radius };
      this.impacts.puff(p, i % 3 ? "#1b1917" : "#3a3633", radius * (0.5 + Math.random() * 0.4), 2.2 + Math.random() * 1.5, 1.6 + Math.random());
    }
  }
  hitKickState = null;
  /**
   * You were hit (owner, 2026-11-16): the view kicks a little, up and away from the round (`side`: -1 it came from
   * the left .. 1 the right), by `power` (stopping power times the hit's share). Calmer with Reduce flashing on.
   */
  hitKick(power, side) {
    const amount = shakeScale();
    if (amount <= 0) return;
    this.hitKickState = addKick(this.hitKickState, performance.now() / 1e3, power, side, reduceFlashing(), amount);
  }
  // Camera shake: kicks add up (to 1) and settle over SHAKE_MS (cameraShake.ts).
  shakeAmount = 0;
  shakeAt = 0;
  /** Shake the camera (0..1; explosions and crashes near you, a heavy round leaving the barrel), by the Camera shake setting. */
  shake(amount) {
    this.shakeAmount = addShake(this.currentShake(), amount);
    this.shakeAt = performance.now();
  }
  currentShake() {
    return shakeLeft(this.shakeAmount, performance.now() - this.shakeAt);
  }
  /**
   * A breakable wall giving way (shared sim/breakWalls.ts): chunks in its colour along the hole, low and spread, and
   * the wall's sound from the session. Nothing bright: Reduce flashing has nothing to calm (the chunks are the wall's
   * colour, unlit by the blast).
   */
  wallBreak(wall, color) {
    const b = wall.bounds;
    const alongX = b.half.x >= b.half.z;
    const span = Math.max(0.5, (alongX ? b.half.x : b.half.z) - 0.8);
    const foot = b.center.y - b.half.y;
    const n = Math.max(2, Math.min(5, Math.round(span)));
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0 : -span + 2 * span * k / (n - 1);
      const at = { x: b.center.x + (alongX ? u : 0), y: foot + 1.2, z: b.center.z + (alongX ? 0 : u) };
      this.debris(at, color, 0.6, 7, 1.1);
    }
  }
  /**
   * A worn shield broke (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): it bursts into chunks of its own colour
   * where it was (cosmetic bodies that bounce and settle: debris), sized to it. No flash, no light: Reduce flashing has
   * nothing to calm.
   */
  shieldBreak(at, def) {
    const size = def?.guard ? Math.max(def.guard.size[0], def.guard.size[1]) * 0.45 : 0.4;
    this.debris(at, shieldDebrisColour(def), size, 14, 1.15);
  }
  /** Chunks flying out of a broken crate, barrel or wall: real little bodies that bounce and settle (falls back to a canned arc without physics). */
  debris(at, color, size, count = 10, speed = 1) {
    for (const c of debrisBurst(at, size, count, speed)) {
      const s = c.size;
      const chunk = this.debrisChunk(color, s);
      const v2 = new Vector3(c.vel.x, c.vel.y, c.vel.z);
      const spin = new Vector3(c.spin.x, c.spin.y, c.spin.z);
      if (this.physics) {
        const p = this.physics.clearOfGround(at, c.start, s / 2);
        const body = this.physics.addBody({ kind: "box", half: { x: s / 2, y: s / 2, z: s / 2 } }, p, { x: 0, y: 0, z: 0, w: 1 }, "debris", { vel: v2, spin, density: 0.6 });
        chunk.position.set(p.x, p.y, p.z);
        this.debrisBodies.push({ mesh: chunk, body, born: performance.now(), scale: s });
        continue;
      }
      const start = new Vector3(c.start.x, c.start.y, c.start.z);
      this.effects.push({
        mesh: chunk,
        born: performance.now(),
        ttl: 900,
        shared: true,
        update: (f) => {
          const t = f * 0.9;
          chunk.position.set(start.x + v2.x * t, Math.max(0.05 + at.y - size, start.y + v2.y * t - 10 * t * t), start.z + v2.z * t);
          chunk.rotation.set(spin.x * t, spin.y * t, spin.z * t);
          chunk.scaling.setAll(s * (f > 0.7 ? (1 - f) / 0.3 : 1));
        }
      });
    }
    const over = debrisOverCap(this.debrisBodies, DEBRIS_MAX);
    if (over.length) {
      const gone = new Set(over);
      for (const i of over) {
        const d = this.debrisBodies[i];
        d.mesh.dispose();
        this.physics?.remove(d.body);
      }
      this.debrisBodies = this.debrisBodies.filter((_, i) => !gone.has(i));
    }
  }
  /**
   * One debris chunk of `size` m in `color`: an instance of the unit debris box (its colour per instance, as blood's
   * drops are), so every chunk lying about is drawn in one call a pass, not one each with a material of its own.
   */
  debrisChunk(color, size) {
    let base = this.debrisBase;
    if (!base || base.isDisposed()) {
      base = CreateBox("debrisBase", { size: 1 }, this.scene);
      base.material = solid(this.scene, "debrisMat", "#ffffff");
      base.isPickable = false;
      base.scaling.setAll(0);
      base.alwaysSelectAsActiveMesh = true;
      base.registerInstancedBuffer("color", 4);
      base.instancedBuffers.color = new Color4(1, 1, 1, 1);
      this.debrisBase = base;
    }
    const chunk = base.createInstance("debris");
    const c = Color3.FromHexString(color);
    chunk.instancedBuffers.color = new Color4(c.r, c.g, c.b, 1);
    chunk.scaling.setAll(size);
    chunk.isPickable = false;
    return chunk;
  }
  /**
   * A pane of glass shattering: flat, see-through shards spread over the
   * pane's whole face (not from one point), falling mostly straight down with
   * a little outward burst, and a glint of sparkle. One shared material.
   */
  glassShards(box, tint) {
    const h = box.half;
    const thin = h.z <= h.x && h.z <= h.y ? "z" : h.x <= h.y ? "x" : "y";
    const [ua, va] = thin === "z" ? ["x", "y"] : thin === "x" ? ["z", "y"] : ["x", "z"];
    const area = h[ua] * h[va] * 4;
    const count = Math.round(Math.min(16, 6 + area * 3));
    const q2 = box.rot ? new Quaternion(box.rot.x, box.rot.y, box.rot.z, box.rot.w) : Quaternion.RotationYawPitchRoll(box.yaw, 0, 0);
    const axis = (k) => new Vector3(k === "x" ? 1 : 0, k === "y" ? 1 : 0, k === "z" ? 1 : 0).rotateByQuaternionToRef(q2, new Vector3());
    const U = axis(ua);
    const V = axis(va);
    const N = axis(thin);
    const mat2 = this.scene.getMaterialByName(`glassShardMat_${tint}`) ?? glassShardMaterial(this.scene, tint);
    const centre = new Vector3(box.center.x, box.center.y, box.center.z);
    for (let k = 0; k < count; k++) {
      const w = 0.08 + Math.random() * Math.min(0.3, h[ua] * 0.35);
      const l = 0.06 + Math.random() * Math.min(0.26, h[va] * 0.4);
      const shard = CreateBox("glassShard", { width: w, height: l, depth: 0.012 }, this.scene);
      shard.material = mat2;
      shard.isPickable = false;
      const start = centre.add(U.scale((Math.random() * 2 - 1) * h[ua] * 0.9)).add(V.scale((Math.random() * 2 - 1) * h[va] * 0.9));
      const out = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 1.4);
      const v2 = N.scale(out).add(new Vector3((Math.random() - 0.5) * 0.8, Math.random() * 1.2, (Math.random() - 0.5) * 0.8));
      const spin = new Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      const rot = q2.multiply(Quaternion.RotationYawPitchRoll(Math.random() * 0.6, Math.random() * 0.6, Math.random() * Math.PI));
      shard.rotationQuaternion = rot;
      shard.position.copyFrom(start);
      if (this.physics) {
        const body = this.physics.addBody({ kind: "box", half: { x: w / 2, y: l / 2, z: 6e-3 } }, start, { x: rot.x, y: rot.y, z: rot.z, w: rot.w }, "debris", { vel: v2, spin, density: 2.5 });
        this.debrisBodies.push({ mesh: shard, body, born: performance.now(), shared: true });
        continue;
      }
      this.effects.push({
        mesh: shard,
        born: performance.now(),
        ttl: 1200,
        shared: true,
        update: (f) => {
          const t = f * 1.2;
          shard.position.set(start.x + v2.x * t, Math.max(box.center.y - h.y - 1, start.y + v2.y * t - 10 * t * t), start.z + v2.z * t);
          shard.scaling.setAll(f > 0.7 ? (1 - f) / 0.3 : 1);
        }
      });
    }
    this.impacts.sparkBurst(box.center, 6, 2);
  }
  /** Screen position (CSS px) of a world point, or null when it is behind the camera. */
  project(p) {
    const engine = this.scene.getEngine();
    const w = engine.getRenderWidth();
    const h = engine.getRenderHeight();
    const v2 = Vector3.Project(new Vector3(p.x, p.y, p.z), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(w, h));
    if (v2.z < 0 || v2.z > 1) return null;
    const canvas = engine.getRenderingCanvas();
    const scale = canvas ? canvas.clientWidth / w : 1;
    return { x: v2.x * scale, y: v2.y * scale };
  }
  mountNodes = /* @__PURE__ */ new Map();
  /**
   * Turrets, sentries and vehicles at their smoothed poses; turret guns follow the aim. `manned` (the turret you are
   * gunning) is drawn too: you stand behind it and look along its gun, which turns with your own view (not the
   * smoothed aim the match sends back, which would trail your crosshair); ducked below its top it is left out.
   */
  updateMounts(mounts, manned = null) {
    let cockpit = null;
    for (const m of mounts) {
      let node = this.mountNodes.get(m.index);
      if (!node) {
        node = createMountNode(this.scene, this.models, m.model, `mount_${m.index}`, m.tint);
        this.mountNodes.set(m.index, node);
      }
      const now2 = performance.now();
      const fade = m.wreckGoneAt ? (now2 - m.wreckGoneAt) / (MOUNT_WRECK_FADE_SECONDS * 1e3) : 1;
      const shown = m.alive || m.wreck || fade < 1;
      const ducked = m.index === manned && this.steadyEye.pos.y - m.shown.pos.y < m.def.half[1] * 2 + 0.03;
      node.setEnabled(shown && !ducked);
      node.position.set(m.shown.pos.x, m.shown.pos.y, m.shown.pos.z);
      this.charMount(m.index, node, !m.alive && shown, m.alive ? 1 : m.wreck ? 1 : Math.max(0, 1 - fade));
      this.mountDamageFx(m, now2);
      if (m.alive && m.def.vehicle && this.liquids.length) this.wake(m, now2);
      node.rotation.y = m.shown.yaw;
      if (m.def.kind === "vehicle" && m.alive && !m.def.airplane) this.suspend(m, node);
      else if (!m.alive && shown) {
        node.rotation.x = 0.05;
        node.rotation.z = 0.07;
        node.position.y -= 0.15 + (m.wreck ? 0 : Math.min(1, fade) * 0.9);
      }
      this.cullCockpit(m.index, node, m.index === this.cockpit && m.alive);
      if (m.index === this.cockpit && m.alive && shown && m.index !== manned) cockpit = { m, node };
      if (m.def.kind !== "vehicle") {
        const gun = mountGun(node);
        if (gun) {
          let rel = m.shown.aimYaw - m.shown.yaw;
          const seat2 = m.index === manned && m.alive ? m.def.seats[0] : void 0;
          if (seat2) {
            const arc = seat2.arc ?? Math.PI;
            const own = this.steadyEye.yaw - m.shown.yaw;
            rel = Math.max(-arc, Math.min(arc, Math.atan2(Math.sin(own), Math.cos(own))));
          }
          gun.rotation.y = rel;
          const [ox, , oz] = seat2?.offset ?? [0, 0, 0];
          gun.position.set(ox - (ox * Math.cos(rel) + oz * Math.sin(rel)), 0, oz - (-ox * Math.sin(rel) + oz * Math.cos(rel)));
        }
      } else if (m.def.turret && m.alive) this.turnTurret(m, node);
      if (m.def.glow) this.arcSentryGlow(m, node, now2);
    }
    let drive = null;
    if (cockpit) {
      const { m } = cockpit;
      drive = { steer: this.sprung.get(m.index)?.steer ?? 0, speed: m.vel.x * Math.sin(m.shown.yaw) + m.vel.z * Math.cos(m.shown.yaw) };
    }
    this.cockpitInterior.update(cockpit?.m.index ?? null, cockpit?.node ?? null, cockpit?.m.def ?? null, drive);
  }
  /**
   * A point of a mount (`offset` in its frame: +X right, +Y up, +Z forward) where its model is drawn this frame: its
   * shown pose with the suspension's height, pitch and roll (call after updateMounts). Null: not drawn yet.
   */
  seatPoint(mount, offset) {
    const node = this.mountNodes.get(mount);
    if (!node) return null;
    const m = node.computeWorldMatrix(true).m;
    const [x, y, z] = offset;
    return { x: x * m[0] + y * m[4] + z * m[8] + m[12], y: x * m[1] + y * m[5] + z * m[9] + m[13], z: x * m[2] + y * m[6] + z * m[10] + m[14] };
  }
  /** Each turning-gun vehicle's drawn turret yaw and barrel pitch (radians, in the vehicle's frame), by mount index. */
  turretAims = /* @__PURE__ */ new Map();
  /**
   * A vehicle that turns its own gun (MountDef.turret, the Tank): the turret follows its seat's aim about the upright,
   * within the seat's arc, and the barrel its pitch within `turret.pitch`; with nobody in that seat both ease back to
   * straight ahead. Eased (TURRET_TURN rad/s), so snapshot steps don't jerk it.
   */
  turnTurret(m, node) {
    const parts = mountTurret(node);
    if (!parts) return;
    const spec = m.def.turret;
    const seat2 = m.def.seats[spec.seat];
    const gunner = (m.seats[spec.seat] ?? -1) >= 0;
    const byDriver = !gunner && !!seat2?.driverFires && m.def.seats.some((s, i) => s.role === "driver" && (m.seats[i] ?? -1) >= 0);
    const manned = gunner || byDriver;
    const arc = (byDriver ? seat2?.driverArc ?? seat2?.arc : seat2?.arc) ?? Math.PI;
    const rel = Math.atan2(Math.sin(m.shown.aimYaw - m.shown.yaw - (seat2?.facing ?? 0)), Math.cos(m.shown.aimYaw - m.shown.yaw - (seat2?.facing ?? 0)));
    const [lo, hi] = spec.pitch ?? [-0.5, 0.75];
    const want = manned ? { yaw: (seat2?.facing ?? 0) + Math.max(-arc, Math.min(arc, rel)), pitch: Math.max(lo, Math.min(hi, m.shown.aimPitch)) } : { yaw: 0, pitch: 0 };
    let aim = this.turretAims.get(m.index);
    if (!aim) this.turretAims.set(m.index, aim = { ...want });
    const now2 = performance.now();
    const dt = Math.min(0.1, (now2 - (this.turretAt.get(m.index) ?? now2)) / 1e3);
    this.turretAt.set(m.index, now2);
    const step = TURRET_TURN * dt;
    const turn = Math.atan2(Math.sin(want.yaw - aim.yaw), Math.cos(want.yaw - aim.yaw));
    aim.yaw += Math.max(-step, Math.min(step, turn));
    aim.pitch += Math.max(-step, Math.min(step, want.pitch - aim.pitch));
    parts.turret.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), -aim.yaw);
    if (parts.barrel) parts.barrel.rotationQuaternion = Quaternion.RotationAxis(Vector3.Right(), -aim.pitch);
  }
  turretAt = /* @__PURE__ */ new Map();
  /** Arc sentries' charge orbs (over the gun, where their arc starts), by mount index: the plain sphere stands in when the pack's ball can't play. */
  chargeOrbs = /* @__PURE__ */ new Map();
  /** Arc sentries' balls of lightning (Electric FX, content/vfx.json map.lasting `charge.<mount>`) and their drawn size, by mount index. */
  chargeBalls = /* @__PURE__ */ new Map();
  /**
   * An arc sentry's tell: its body glows brighter through a wind-up and a ball of its colour grows over the gun
   * (where the arc will start), then both hold, flickering, while the arc is locked on. Idle: a faint glow, no ball.
   * Reduce flashing: no flicker, and the plain ball of light instead of the pack's crackling one.
   */
  arcSentryGlow(m, node, now2) {
    const glow2 = m.def.glow;
    const windUp = (m.def.sentry?.arc?.windUpSeconds ?? 0.75) * 1e3;
    const calm = reduceFlashing();
    const flicker = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now2 * 0.045);
    const charge = m.alive && m.charging ? Math.min(1, (now2 - m.charging) / windUp) : 0;
    const level = !m.alive ? 0 : m.arcing ? 0.8 + 0.2 * flicker : charge ? charge * (0.75 + 0.25 * flicker) : 0;
    setMountGlow(node, glow2, level);
    let orb = this.chargeOrbs.get(m.index);
    if (!orb) {
      orb = CreateSphere(`charge_${m.index}`, { diameter: 1, segments: 8 }, this.scene);
      const mat2 = new StandardMaterial(`charge_${m.index}`, this.scene);
      mat2.disableLighting = true;
      mat2.emissiveColor = Color3.FromHexString(glow2);
      mat2.alpha = 0.75;
      orb.material = mat2;
      orb.isPickable = false;
      this.chargeOrbs.set(m.index, orb);
    }
    const size = m.arcing ? 0.3 + 0.08 * flicker : charge ? 0.08 + 0.32 * charge : 0;
    const shown = size > 0 && node.isEnabled();
    const at = new Vector3(m.shown.pos.x, m.shown.pos.y + m.def.half[1] * 2 + 0.2, m.shown.pos.z);
    let ball = this.chargeBalls.get(m.index);
    if (!ball) this.chargeBalls.set(m.index, ball = { fx: null, size: 0 });
    const ref = calm ? null : lastingFx(`charge.${m.def.id}`);
    if (shown && ref && (!ball.fx || ball.fx.done)) ball.fx = this.vfx.start(ref.pack, ref.effect, at, { scale: size * ref.scale });
    else if ((!shown || !ref) && ball.fx) {
      ball.fx.stop();
      ball.fx = null;
    }
    if (ref) ball.fx?.move(at, { scale: size * ref.scale });
    ball.size = shown ? size : 0;
    orb.setEnabled(shown);
    orb.material.alpha = ball.fx ? 0.35 : 0.75;
    if (size > 0) {
      orb.scaling.setAll(size);
      orb.position.copyFrom(at);
    }
  }
  /** What starting each lasting effect costs (tools/perf/perf96.mjs): each started at `at` and stopped at once, in ms. */
  lastingProbe(at) {
    const out = {};
    for (const key of lastingKeys()) {
      const ref = lastingFx(key);
      const t0 = performance.now();
      const h = this.vfx.start(ref.pack, ref.effect, new Vector3(at.x, at.y, at.z), { scale: ref.scale });
      out[`lasting ${key}`] = Math.round((performance.now() - t0) * 10) / 10;
      h?.stop();
    }
    return out;
  }
  /** An arc sentry's charge orb as drawn now (tests): its size (0: hidden), or null (not an arc sentry). */
  chargeOrb(index) {
    const ball = this.chargeBalls.get(index);
    return ball ? ball.size : null;
  }
  /** The ridden vehicle's in-house cockpit (content/cockpits.ts), drawn only in your cockpit view. */
  cockpitInteriorRef = null;
  get cockpitInterior() {
    return this.cockpitInteriorRef ??= new CockpitInterior(this.scene);
  }
  /** Whether a vehicle's cockpit interior is drawn now (tests: shown in the cockpit view, never in the chase view). */
  cockpitInteriorShown() {
    return this.cockpitInteriorRef?.isShown() ?? false;
  }
  /** The cockpit drawn now (tests): triangles, the steering wheel's turn (radians), needle readings, body cut. */
  cockpitInteriorState() {
    return this.cockpitInteriorRef?.state() ?? null;
  }
  /** The vehicle you are looking out of in the cockpit view (its inner faces are culled), or null. */
  cockpit = null;
  culled = /* @__PURE__ */ new Map();
  cullMats = /* @__PURE__ */ new Map();
  /** Set (or clear) the vehicle the cockpit view looks out of; applied with the next updateMounts. */
  setCockpit(index) {
    this.cockpit = index;
  }
  /**
   * Most vehicle models are drawn double-sided, so from a seat inside a closed
   * body you would look at the inside of its roof and doors. In the cockpit
   * the ridden vehicle gets one-sided copies of its materials (shared per
   * source material): the hood, bonnet and frame in front of you still show,
   * the shell around your head doesn't. Put back when you leave the cockpit.
   */
  cullCockpit(index, node, on) {
    const done = this.culled.get(index);
    if (!on) {
      if (!done) return;
      for (const { mesh, mat: mat2 } of done) mesh.material = mat2;
      this.culled.delete(index);
      return;
    }
    if (done) return;
    const meshes = node.getChildMeshes().filter((mesh) => !("sourceMesh" in mesh) && mesh.material);
    if (!meshes.length) return;
    const list = meshes.map((mesh) => ({ mesh, mat: mesh.material }));
    for (const { mesh, mat: mat2 } of list) {
      if (!mat2 || mat2.backFaceCulling) continue;
      let one = this.cullMats.get(mat2);
      if (!one) {
        one = mat2.clone(`${mat2.name}_cockpit`) ?? mat2;
        one.backFaceCulling = true;
        this.cullMats.set(mat2, one);
      }
      mesh.material = one;
    }
    this.culled.set(index, list);
  }
  /** A vehicle's drawn tilt (its model's rotation.x, + nose down, and rotation.z), for the cockpit camera. */
  mountTilt(index) {
    const node = this.mountNodes.get(index);
    return node ? { pitch: node.rotation.x, roll: node.rotation.z } : { pitch: 0, roll: 0 };
  }
  /** A point in a mount's own frame (+Z forward), where its model is drawn now (tilt and springs included). */
  mountPoint(index, local) {
    const node = this.mountNodes.get(index);
    if (!node) return null;
    const p = Vector3.TransformCoordinates(new Vector3(local[0], local[1], local[2]), node.computeWorldMatrix(true));
    return { x: p.x, y: p.y, z: p.z };
  }
  /** Each charred mount's meshes and the materials they had (put back when it respawns). */
  charred = /* @__PURE__ */ new Map();
  charMats = /* @__PURE__ */ new Map();
  /**
   * Burn a wreck black: every mesh swaps to a darkened copy of its material
   * (shared per source material, so other vehicles of the model keep their
   * paint), and `visibility` fades it out. Undone when the mount is back.
   */
  charMount(index, node, on, visibility) {
    const done = this.charred.get(index);
    if (!on) {
      if (!done) return;
      for (const { mesh, mat: mat2 } of done) {
        mesh.material = mat2;
        mesh.visibility = 1;
      }
      this.charred.delete(index);
      return;
    }
    let list = done;
    if (!list) {
      const meshes = node.getChildMeshes().filter((mesh) => !("sourceMesh" in mesh));
      if (!meshes.length) return;
      list = meshes.map((mesh) => ({ mesh, mat: mesh.material }));
      for (const { mesh, mat: mat2 } of list) {
        if (!mat2) continue;
        let dark = this.charMats.get(mat2);
        if (!dark) {
          dark = mat2.clone(`${mat2.name}_charred`) ?? mat2;
          const d = dark;
          d.albedoColor?.scaleInPlace(0.12);
          d.diffuseColor?.scaleInPlace(0.12);
          d.emissiveColor?.scaleInPlace(0);
          if (d.roughness !== void 0) d.roughness = 1;
          this.charMats.set(mat2, dark);
        }
        mesh.material = dark;
      }
      this.charred.set(index, list);
    }
    for (const { mesh } of list) mesh.visibility = visibility;
  }
  mountFxAt = /* @__PURE__ */ new Map();
  wakeAt = /* @__PURE__ */ new Map();
  /**
   * A vehicle moving at the surface of water or swamp (riding on it, or
   * wading through the shallows) throws white spray off its stern and
   * sides, more the faster it goes. Drawing only.
   */
  wake(m, now2) {
    if ((this.wakeAt.get(m.index) ?? 0) > now2) return;
    const p = m.shown.pos;
    const top = floatSurface(this.liquids, p, 0.6);
    if (top === null || p.y < top - 1.2) return;
    const speed = Math.hypot(m.vel.x, m.vel.z);
    if (speed < 3) return;
    const [hx, , hz] = m.def.half;
    const f = { x: Math.sin(m.shown.yaw), z: Math.cos(m.shown.yaw) };
    const r = { x: f.z, z: -f.x };
    const k = Math.min(1, speed / 25);
    const at = (along2, side) => ({ x: p.x + f.x * along2 + r.x * side, y: top + 0.05, z: p.z + f.z * along2 + r.z * side });
    this.impacts.puff(at(-hz * 0.95, (Math.random() - 0.5) * hx), "#e4f0ee", 0.5 + k * 0.9, 0.7, 0.6);
    const s = Math.random() < 0.5 ? -1 : 1;
    this.impacts.puff(at(hz * (0.2 + Math.random() * 0.5), s * hx * 1.05), "#f4faf9", 0.35 + k * 0.5, 0.45, 1.2);
    this.wakeAt.set(m.index, now2 + 110 - k * 60);
  }
  /**
   * Damage you can read from across the map: light grey smoke under 60%
   * health, thick black smoke and sparks under 35%, flames under 15% (or set
   * alight); the wreck smoulders black. Drawing only.
   */
  mountDamageFx(m, now2) {
    const state = m.wreck ? "wreck" : m.alive ? mountDamageState(m.health / 100, m.burning) : "gone";
    if (state === "intact" || state === "gone") return;
    const [hx, hy, hz] = m.def.half;
    const p = m.shown.pos;
    let fire = false;
    if (state === "burning" || state === "wreck") {
      const id = `mount:${m.index}`;
      this.lasting.want(id, state === "burning" ? "fire.vehicle" : "fire.wreck", { x: p.x, y: p.y + hy * 2 - 0.25, z: p.z }, { size: Math.max(0.8, Math.min(2.2, (hx + hz) * 0.6)) });
      fire = this.lasting.drawn(id) || this.lasting.pending(id);
    }
    let smoke = false;
    if (state === "heavy" || state === "burning" || state === "wreck") {
      const id = `mountSmoke:${m.index}`;
      this.lasting.want(id, "smoke.wreck", { x: p.x, y: p.y + hy * 2, z: p.z }, { size: Math.max(0.8, Math.min(2.2, (hx + hz) * 0.6)) });
      smoke = this.lasting.drawn(id) || this.lasting.pending(id);
    }
    if ((this.mountFxAt.get(m.index) ?? 0) > now2) return;
    const spot = (spread) => ({ x: p.x + (Math.random() - 0.5) * hx * spread, y: p.y + hy * 2 - 0.1, z: p.z + (Math.random() - 0.5) * hz * spread });
    const size = Math.max(0.8, Math.min(2, (hx + hz) * 0.5));
    if (state === "smoking") {
      this.impacts.puff(spot(0.8), "#8c8884", size * 0.8, 1.8, 1.6);
      this.mountFxAt.set(m.index, now2 + 240);
    } else if (state === "heavy") {
      if (!smoke) this.impacts.puff(spot(0.9), "#2a2725", size * 1.2, 2.2, 2);
      if (Math.random() < 0.3) this.impacts.sparkBurst(spot(1.4), 6, 2.5);
      this.mountFxAt.set(m.index, now2 + 120);
    } else if (state === "burning") {
      if (!fire) {
        this.impacts.puff(spot(1.1), "#ff7a1a", size * 0.7, 0.45, 1.8, true);
        this.impacts.puff(spot(0.8), Math.random() < 0.5 ? "#ffb347" : "#e8541c", size * 0.5, 0.35, 2.2, true);
      }
      if (!smoke) this.impacts.puff(spot(0.9), "#151312", size * 1.5, 2.6, 2.4);
      if (Math.random() < 0.35) this.impacts.sparkBurst(spot(1.2), 8, 3);
      this.mountFxAt.set(m.index, now2 + 70);
    } else {
      if (!smoke) this.impacts.puff(spot(0.7), "#151312", size * 1.4, 3.2, 2.2);
      if (!fire && Math.random() < 0.4) this.impacts.puff(spot(1), "#ff6a14", size * 0.4, 0.4, 1.2, true);
      this.mountFxAt.set(m.index, now2 + 160);
    }
  }
  /** Per vehicle: drawn tilt, landing bounce and the last pose (to read speed, acceleration and turning). */
  suspension = /* @__PURE__ */ new Map();
  /**
   * Visual suspension: the body settles to the slope under its wheels (or
   * pads), squats when it accelerates and dives when it brakes, leans out of
   * turns, and bounces on its springs when it lands. Drawing only; the
   * simulation's collision box stays level.
   */
  suspend(m, node) {
    if (m.susp) {
      this.suspendSprung(m, node);
      return;
    }
    this.sprung.delete(m.index);
    const now2 = performance.now();
    const p = m.shown.pos;
    let st = this.suspension.get(m.index);
    if (!st) this.suspension.set(m.index, st = { pitch: 0, roll: 0, bounce: 0, bounceVel: 0, pos: { ...p }, yaw: m.shown.yaw, speed: 0, accel: 0, t: now2, air: false });
    const dt = Math.min(0.1, Math.max(1e-3, (now2 - st.t) / 1e3));
    const fwd = { x: Math.sin(m.shown.yaw), z: Math.cos(m.shown.yaw) };
    const speed = m.vel.x * fwd.x + m.vel.z * fwd.z;
    st.accel += ((speed - st.speed) / dt - st.accel) * Math.min(1, dt * 4);
    const accel = st.accel;
    const yawRate = m.spin;
    const fell = -m.vel.y;
    const [hx, , hz] = m.def.half;
    const side = { x: Math.cos(m.shown.yaw), z: -Math.sin(m.shown.yaw) };
    const groundAt = (f, r) => {
      const o = { x: p.x + fwd.x * f + side.x * r, y: p.y + 1.5, z: p.z + fwd.z * f + side.z * r };
      const hit = this.raycastLevel(o, { x: 0, y: -1, z: 0 }, 4);
      return hit ? o.y - hit.dist : null;
    };
    const front = groundAt(hz * 0.8, 0);
    const back = groundAt(-hz * 0.8, 0);
    const left = groundAt(0, -hx * 0.8);
    const rightG = groundAt(0, hx * 0.8);
    const under = groundAt(0, 0);
    const air = !m.def.vehicle?.hover && (under === null || p.y - under > 0.35);
    let pitch = 0;
    let roll = 0;
    if (!air) {
      if (front !== null && back !== null) pitch = -Math.atan2(front - back, hz * 1.6);
      if (left !== null && rightG !== null) roll = Math.atan2(rightG - left, hx * 1.6);
    } else pitch = st.pitch * 0.98;
    const hover = !!m.def.vehicle?.hover;
    const fly = !!m.def.vehicle?.fly;
    pitch += Math.max(-0.08, Math.min(0.08, -accel * 6e-3));
    if (fly) pitch += Math.max(-0.25, Math.min(0.25, -m.vel.y * 0.04));
    const bank = fly ? 0.3 : 0.12;
    roll += Math.max(-bank, Math.min(bank, yawRate * speed * (hover ? fly ? -0.012 : -6e-3 : 4e-3)));
    if (st.air && !air) st.bounceVel -= Math.min(4, Math.max(1, fell * 0.25));
    st.bounceVel += (-st.bounce * 90 - st.bounceVel * 9) * dt;
    st.bounce += st.bounceVel * dt;
    const k = Math.min(1, dt * 10);
    st.pitch += (pitch - st.pitch) * k;
    st.roll += (roll - st.roll) * k;
    node.rotation.x = st.pitch;
    node.rotation.z = st.roll;
    node.position.y += Math.max(-0.25, Math.min(0.15, st.bounce)) + (hover ? Math.sin(now2 / 260 + m.index) * 0.04 : 0);
    st.pos = { ...p };
    st.yaw = m.shown.yaw;
    st.speed = speed;
    st.t = now2;
    st.air = air;
    this.turnWheels(m, node, dt, null);
  }
  /** Per vehicle with server suspension: the drawn (eased) body and wheels, the wheels' roll, and when it was drawn. */
  sprung = /* @__PURE__ */ new Map();
  /**
   * The body as the simulation's raycast suspension holds it (snapshot `ms`: height, pitch, roll, steering and each
   * wheel's spring), eased toward the latest values like the pose is (nothing here reads frame-to-frame movement).
   */
  suspendSprung(m, node) {
    const now2 = performance.now();
    const want = m.susp;
    let st = this.sprung.get(m.index);
    if (!st) this.sprung.set(m.index, st = { h: want.h, p: want.p, r: want.r, steer: want.steer, wheel: [...want.wheel], t: now2 });
    const dt = Math.min(0.1, Math.max(1e-3, (now2 - st.t) / 1e3));
    st.t = now2;
    const k = Math.min(1, dt * 18);
    st.h += (want.h - st.h) * k;
    st.p += Math.atan2(Math.sin(want.p - st.p), Math.cos(want.p - st.p)) * k;
    st.r += Math.atan2(Math.sin(want.r - st.r), Math.cos(want.r - st.r)) * k;
    st.steer += (want.steer - st.steer) * k;
    want.wheel.forEach((w, i) => st.wheel[i] = (st.wheel[i] ?? w) + (w - (st.wheel[i] ?? w)) * k);
    node.rotation.x = -st.p;
    node.rotation.z = -st.r;
    node.position.y += st.h;
    this.turnWheels(m, node, dt, st);
  }
  /** Each wheel's roll angle (radians) per vehicle. */
  wheelRoll = /* @__PURE__ */ new Map();
  /**
   * Drawn wheels (MountDef.wheels, or a model's own on a vehicle with suspension): they roll with the vehicle's
   * speed (its tick-based velocity), the front ones steer, and each rides its spring (the body's height and tilt
   * are on the parent already, so a wheel's offset is along the body's up).
   */
  turnWheels(m, node, dt, st) {
    const wheels = wheelsOf(node);
    if (!wheels.length) return;
    const setup = suspensionOf(m.def);
    const radius = m.def.wheels?.radius ?? setup?.hubY ?? m.def.wheels?.at[0]?.[1] ?? 0.4;
    const speed = m.vel.x * Math.sin(m.shown.yaw) + m.vel.z * Math.cos(m.shown.yaw);
    const roll = ((this.wheelRoll.get(m.index) ?? 0) + speed * dt / radius) % (Math.PI * 2);
    this.wheelRoll.set(m.index, roll);
    const lock = setup?.steer ?? 0;
    for (const w of wheels) {
      w.pivot.rotation.x = roll;
      w.pivot.rotation.y = w.front && st ? st.steer * lock : 0;
      w.pivot.position.y = w.rest + (st && w.slot >= 0 ? st.wheel[w.slot] ?? 0 : 0);
    }
  }
  /** Ground hazards and fields from the latest snapshot. */
  updateZones(zones, now2) {
    this.zoneVisuals.apply(zones, now2);
    this.smoke = this.zoneVisuals.smokeClouds();
  }
  /** The smoke clouds drawn now (smoke grenades): enemy markers behind one aren't drawn; inside one, grey fog. */
  smoke = [];
  /** How deep in smoke your eye is, eased (0 clear, 1 thick): the fog follows it, so it never jumps. */
  smokeFog = 0;
  /** The haze is a blast's (BLAST_FOG), not a smoke grenade's. */
  smokeBlast = 0;
  smokeFogAt = 0;
  smokeDryFog = null;
  /**
   * Inside a smoke cloud you see a couple of metres (the match's sight checks let a body SMOKE.opaque m off show):
   * the scene's fog turns a steady mid grey and thickens as your eye goes deeper, eased in and out over about two
   * thirds of a second. No flash, no white-out and no flicker. Under water, the water's fog wins.
   */
  updateSmokeFog() {
    const now2 = performance.now();
    const dt = Math.min(0.1, (now2 - (this.smokeFogAt || now2)) / 1e3);
    this.smokeFogAt = now2;
    let deep = 0;
    const eye = this.camera.position;
    for (const c of this.smoke) {
      const dx = (eye.x - c.x) / c.radius;
      const dy = (eye.y - c.y) / (c.radius * SMOKE.squash);
      const dz = (eye.z - c.z) / c.radius;
      deep = Math.max(deep, Math.min(1, (1 - Math.sqrt(dx * dx + dy * dy + dz * dz)) * 2.5));
    }
    if (this.blastHaze.length) this.blastHaze = this.blastHaze.filter((b) => now2 - b.born < BLAST_HAZE.seconds * 1e3);
    const blast = this.blastHaze.length ? blastHazeDepth(eye, this.blastHaze, now2) : 0;
    if (blast > deep) this.smokeBlast = 1;
    else if (deep > 0) this.smokeBlast = 0;
    deep = Math.max(deep, blast);
    const rise = blast >= deep && reduceFlashing() ? BLAST_HAZE.calmRise : 1.5;
    this.smokeFog += Math.max(-dt * 1.5, Math.min(dt * rise, deep - this.smokeFog));
    if (this.underLiquid) return;
    if (this.smokeFog < 5e-3) {
      this.smokeFog = 0;
      if (this.smokeDryFog) {
        this.scene.fogMode = this.smokeDryFog.mode;
        this.scene.fogColor = this.smokeDryFog.color;
        this.scene.fogDensity = this.smokeDryFog.density;
        this.smokeDryFog = null;
      }
      this.smokeSkyBack();
      return;
    }
    this.smokeDryFog ??= { mode: this.scene.fogMode, color: this.scene.fogColor.clone(), density: this.scene.fogDensity };
    const dry = this.smokeDryFog;
    const grey = Math.min(1, this.smokeFog * 1.5);
    this.scene.fogMode = 2;
    this.scene.fogColor = Color3.Lerp(dry.color, this.smokeBlast ? BLAST_FOG : SMOKE_FOG, grey);
    this.scene.fogDensity = dry.density + (SMOKE_FOG_DENSITY - dry.density) * this.smokeFog;
    const sky = this.scene.getMaterialByName("backdrop_skyMat");
    if (sky instanceof StandardMaterial && sky.reflectionTexture) {
      if (this.smokeSky?.mat !== sky) {
        this.smokeSkyBack();
        this.smokeSky = { mat: sky, level: sky.reflectionTexture.level, glow: sky.emissiveColor.clone() };
      }
      sky.reflectionTexture.level = this.smokeSky.level * (1 - grey);
      sky.emissiveColor = Color3.Lerp(this.smokeSky.glow, this.scene.fogColor, grey);
    }
  }
  /** The sky as it was before smoke faded it (updateSmokeFog), and how bright it was then. */
  smokeSky = null;
  /** The sky back as it was, out of the smoke. */
  smokeSkyBack() {
    const s = this.smokeSky;
    if (!s) return;
    this.smokeSky = null;
    if (s.mat.reflectionTexture) s.mat.reflectionTexture.level = s.level;
    s.mat.emissiveColor = s.glow;
  }
  /** Whether smoke hides a point from your eye (tests, and enemy markers). */
  smokeHides(at) {
    if (!this.smoke.length) return false;
    const e = this.camera.position;
    return smokeBlocks({ x: e.x, y: e.y, z: e.z }, at, this.smoke);
  }
  /** A solid beam (lasers, rails, freeze rays) that thins away; `anchor`: its start stays on that gun's muzzle (muzzleAnchor.ts). */
  addBeam(from, to, color, width = 0.05, ttlMs = 110, anchor) {
    const mesh = createBeam(this.scene, color, width);
    const start = following(from, anchor);
    layBeam(mesh, start(), to);
    if (anchor) {
      const lay = () => mesh.isDisposed() ? this.onMuzzle.delete(lay) : layBeam(mesh, start(), to);
      this.onMuzzle.add(lay);
    }
    this.effects.push({
      mesh,
      born: performance.now(),
      ttl: ttlMs,
      update: (f) => {
        mesh.scaling.x = mesh.scaling.z = 1 - f * 0.8;
      }
    });
  }
  /** Where the last rope (a grapple's) started when it was first drawn, world, and whether that was a gun's muzzle (tests). */
  lastRope = null;
  /**
   * A grapple's rope from a gun's muzzle to the hook, kept on the muzzle as it moves (you're pulled in along it).
   * `from` gives the muzzle each frame (null while no gun is drawn: then `fallback`, where the shot left).
   */
  addRope(from, fallback, to, color, width, ttlMs, hook) {
    const mesh = CreateCylinder("rope", { diameter: width, height: 1, tessellation: 6 }, this.scene);
    const mat2 = new StandardMaterial("ropeMat", this.scene);
    mat2.emissiveColor = Color3.FromHexString(color);
    mat2.diffuseColor = Color3.Black();
    mat2.disableLighting = true;
    mesh.material = mat2;
    mesh.isPickable = false;
    mesh.rotationQuaternion = Quaternion.Identity();
    const b = new Vector3(to.x, to.y, to.z);
    let last = fallback;
    const place2 = () => {
      last = from() ?? last;
      const a = new Vector3(last.x, last.y, last.z);
      const d = b.subtract(a);
      const len2 = Math.max(0.01, d.length());
      mesh.position.copyFrom(a.add(b).scale(0.5));
      mesh.scaling.y = len2;
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), d.scale(1 / len2), mesh.rotationQuaternion);
    };
    const muzzle = from();
    place2();
    this.lastRope = { from: { ...last }, muzzle: !!muzzle };
    if (hook) {
      const dir = b.subtract(new Vector3(last.x, last.y, last.z)).normalize();
      void this.models.instantiate(hook, "grapple_hook").then(
        (node) => {
          if (mesh.isDisposed()) return node.dispose();
          node.position.copyFrom(b.subtract(dir.scale(0.27)));
          node.rotationQuaternion = Quaternion.FromLookDirectionLH(dir, Math.abs(dir.y) > 0.98 ? Vector3.Forward() : Vector3.Up());
          mesh.onDisposeObservable.addOnce(() => node.dispose());
        },
        () => void 0
      );
    }
    const follow = () => mesh.isDisposed() ? this.onMuzzle.delete(follow) : place2();
    this.onMuzzle.add(follow);
    this.effects.push({
      mesh,
      born: performance.now(),
      ttl: ttlMs,
      update: (f) => {
        mesh.scaling.x = mesh.scaling.z = 1 - f * 0.6;
      }
    });
  }
  /**
   * Chain lightning through the points it jumped: a bolt of Binbun's Electric FX along each jump, rooted where it
   * lands, and a crackle where the last one lands (content/vfx.json map.arcs, by source: an arc sentry, an electric
   * fence or a gun). Each bolt plays a few times faster than the pack's, to last about as long as the game's gap
   * between arcs. Where the pack can't play (not in yet, or too many effects at once) the plain jagged line does.
   */
  addArc(pts, color = "#9fd8ff", source = "default", key, anchor) {
    const muzzle = anchor?.();
    if (muzzle && pts.length > 1) pts = [muzzle, ...pts.slice(1)];
    if (reduceFlashing()) {
      const first = pts[0];
      this.steadyArcs.hit(key ?? (source === "fence" && first ? `fence:${Math.round(first.x)},${Math.round(first.z)}` : source), pts, color, void 0, anchor ?? null);
      return;
    }
    const fx = arcFx(source);
    const plain = [];
    let drawn = 0;
    const cam = this.camera.globalPosition;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const d = new Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
      const len2 = d.length();
      const ok = !!fx && len2 > 0.2 && Math.hypot(cam.x - b.x, cam.y - b.y, cam.z - b.z) <= ACCENT_RANGE * 2 && this.vfx.play(fx.zap.pack, fx.zap.effect, new Vector3(b.x, b.y, b.z), {
        scale: fx.zap.scale,
        up: d.scale(1 / Math.max(len2, 1e-3)),
        speed: fx.speed,
        only: ZAP_PARTS,
        stretch: { nodes: ZAP_TUBES, by: len2 / (ZAP_LENGTH * fx.zap.scale) }
      });
      if (ok) drawn++;
      else plain.push([a, b]);
    }
    const end = pts[pts.length - 1];
    if (drawn && fx?.hit && end) this.accent(fx.hit, end);
    for (const seg of plain) {
      this.effects.push({ mesh: createArc(this.scene, seg, color), born: performance.now(), ttl: 140 });
      this.effects.push({ mesh: createArc(this.scene, seg, "#ffffff"), born: performance.now(), ttl: 70 });
    }
  }
  /** A shot's trail: beam weapons draw beams (kept on `anchor`'s muzzle), everything else tracers. */
  addShot(def, from, to, color, ttlMs = 90, anchor) {
    if (def?.id === "core.railgun") {
      this.addBeam(from, to, def.view.tracer, 0.14, 750, anchor);
      this.addBeam(from, to, "#ffffff", 0.04, 220, anchor);
    } else if (def?.view.beam) this.addBeam(from, to, def.view.tracer, 0.04, 90, anchor);
    else this.addTracer(from, to, color, ttlMs);
  }
  addTracer(from, to, color, ttlMs = 90) {
    const mesh = CreateLines("tracer", { points: [new Vector3(from.x, from.y - 0.08, from.z), new Vector3(to.x, to.y, to.z)] }, this.scene);
    mesh.color = Color3.FromHexString(color);
    mesh.isPickable = false;
    this.effects.push({ mesh, born: performance.now(), ttl: ttlMs });
  }
  /** The engine's draw-call counter (Babylon only resets it per frame when asked: `countDraws`). */
  get drawCounter() {
    return this.scene.getEngine()._drawCalls;
  }
  /** Other players and NPCs drawn as characters (for the performance report). */
  get avatarCount() {
    return this.avatars.size;
  }
  /** Shader programs the engine has built so far (one built mid-match is a first-sight stall; perfRecorder). */
  shaderCount() {
    const fx = this.scene.getEngine()._compiledEffects;
    return fx ? Object.keys(fx).length : 0;
  }
  /** Start counting this frame's draw calls (before `render`), for the performance overlay. */
  countDraws() {
    this.drawCounter?.fetchNewFrame();
  }
  /** What the frame just rendered drew, for the performance overlay (after `countDraws` and `render`). */
  perfCounts() {
    const counter = this.drawCounter;
    counter?.addCount(0, true);
    let characters = 0;
    for (const a of this.avatars.values()) if (a.anim && !a.culled) characters++;
    return { draws: counter?.current ?? 0, meshes: this.scene.getActiveMeshes().length, casters: this.atmosphere.casterCount, characters, effects: this.vfx.count + this.effects.length };
  }
  /** Beams laid from a gun's muzzle again each frame (addBeam with an anchor); each goes with its mesh. */
  onMuzzle = /* @__PURE__ */ new Set();
  /** Scratch point for stream pieces (followMuzzles). */
  streamAt = { x: 0, y: 0, z: 0 };
  /**
   * Everything drawn on a gun's muzzle, placed where the guns are this frame: beams (addBeam's, and the steady ones
   * of Reduce flashing) and other players' flashes. Run just before the frame is drawn (the scene's before-render),
   * once the camera, your first-person gun and the characters' held guns have all been placed: the characters put
   * the gun in their hands after their animations, inside the scene's render. Run earlier (with the effects'
   * physics, in setCamera) it used the guns of the frame before, and a beam's start lagged behind the muzzle.
   */
  followMuzzles(now2) {
    for (const lay of this.onMuzzle) lay();
    this.impacts.settleStarts(this.scene.getFrameId());
    for (const p of this.projectiles.values()) {
      if (!p.stream) continue;
      const at = streamPoint(p.stream, p.at, now2, this.streamAt);
      p.node.position.set(at.x, at.y, at.z);
      if (now2 - p.stream.born > 1e3) p.stream = void 0;
    }
    this.steadyArcs.update(now2);
    for (const a of this.avatars.values()) {
      this.followFlash(a, now2);
      if (a.pair) this.followFlash(a.pair, now2);
    }
  }
  /** A character's gun's flash kept on its muzzle as drawn this frame (followMuzzles). */
  followFlash(a, now2) {
    if (a.flashRig?.update(now2)) this.placeRemoteFlash(a);
    if (!a.flash) return;
    const on = now2 < (a.flashUntil ?? 0) && !!a.muzzle;
    a.flash.setEnabled(on);
    if (on && a.muzzle) {
      a.muzzle.node.computeWorldMatrix(true);
      a.flash.position.copyFrom(Vector3.TransformCoordinates(a.muzzle.local, a.muzzle.node.getWorldMatrix()));
    }
  }
  /** Rooms without lamp light (phones on Low): see render. */
  indoorFill = null;
  /** The sky's reflections on metal and glossy surfaces (Medium and High; skyEnvironment.ts). */
  skyEnvironment = null;
  render() {
    const now2 = performance.now();
    const cam = this.scene.activeCamera;
    if (this.propBatches && cam) this.propBatches.update(cam.globalPosition);
    if (this.scenario.lampsDropped && this.hemi && cam) {
      this.indoorFill ??= new IndoorFill(this.hemi, () => {
        const at = cam.globalPosition;
        return !!this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: 1, z: 0 }, 40);
      });
      this.indoorFill.update(now2);
    }
    this.skyEnvironment?.update(now2);
    this.effects = this.effects.filter((fx) => {
      const f = (now2 - fx.born) / fx.ttl;
      if (f >= 1) {
        if (!fx.shared) fx.mesh.material?.dispose();
        fx.mesh.dispose();
        return false;
      }
      fx.update?.(f);
      return true;
    });
    if (cam && this.physics) (this.eye ??= eyeFor(this.scene.imageProcessingConfiguration, () => this.physics, () => ({ cycle: this.dayCycle, backdrop: this.backdropVisuals }), this.atmosphere.quality)).update(now2, cam);
    try {
      this.scene.render();
    } catch (e) {
      if (!this.atmosphere.renderFailed(e)) throw e;
      this.scene.getEngine().restoreDefaultFramebuffer();
    }
  }
  /**
   * The match's weather (map/weather.ts matchWeather: the host's choice, else the map's), fixed while it plays.
   * `quality`: draw it as another graphics setting would (the flicker check draws High's on its Low page).
   */
  /** The match's day cycle (session: from the rules and the map; null: the time fixed). Set before buildMap. */
  dayCycleSetup = null;
  /** The day cycle at work (dayCycleView.ts), once the map is built under one. */
  dayCycle = null;
  /** Eye adaptation (eyeAdaptation.ts; tests and the pictures read it): see render. */
  eye = null;
  /** The backdrop of the map built last (the day cycle moves its sky). */
  backdropVisuals = null;
  setDayCycle(setup) {
    this.dayCycleSetup = setup && setup.minutes > 0 ? setup : null;
  }
  /** The day cycle's parts and the map they were built for (buildMap), for changeDayCycle. */
  cycleParts = null;
  cycleDoc = null;
  /**
   * The match's day cycle changed on the map already built: the host's Host tab or Match setup changed it for the next
   * match on this map (a restart or the next round: no new welcome, no new build). Before this the sun stayed put
   * (owner, 2026-12-01: "i set the map to 24 min day cycle and nothing seemed to move"). Another length goes on from
   * the same clock; off holds the start time; on over a map built without a cycle, the sun, moon, sky, light and haze
   * move from now (the sky's two kept boxes made now), while lit windows and outdoor lamps keep the look they were
   * built with until the next map. The clock is still the match's tick, so every player sees the same time.
   */
  changeDayCycle(setup) {
    const next = setup && setup.minutes > 0 ? setup : null;
    const parts = this.cycleParts;
    const doc = this.cycleDoc;
    if (!parts || !doc || !this.backdropVisuals) {
      this.setDayCycle(next);
      return;
    }
    const cur = this.dayCycle;
    const change = dayCycleChange(cur, next);
    if (change === "none") return;
    this.dayCycleSetup = next;
    if (cur) {
      cur.dispose();
      this.dayCycle = null;
    }
    if (change === "off" || !next) {
      const start = cur.start;
      const sky = parts.setTime(start, start);
      if (sky) parts.relight(sky);
      parts.sunTurned();
      parts.setGlow(lightsOnAt(start) ? 1 : 0);
      return;
    }
    this.backdropVisuals.startCycling();
    this.dayCycle = new DayCycleView(parts, next.start, next.minutes, doc);
  }
  setWeather(w, quality) {
    this.weather.set(w, this.weatherSky, this.weatherGround, quality);
  }
  dispose() {
    this.retiring.flush();
    this.flashLights.dispose();
    this.glowLights.dispose();
    this.dayCycle?.dispose();
    this.dayCycle = null;
    this.weather.dispose();
    setCharacterLodCrowd(false);
    this.charTextures?.dispose();
    for (const list of this.bodyPool.values()) for (const anim of list) anim.dispose();
    this.bodyPool.clear();
    this.pooled.clear();
    this.atmosphere.dispose();
    this.skyEnvironment?.dispose();
    this.skyEnvironment = null;
    this.propBatches?.dispose();
    this.pickupBatch?.dispose();
    this.blood.dispose();
    this.splats.dispose();
    this.impacts.dispose();
    this.environment?.dispose();
    const engine = this.scene.getEngine();
    this.scene.dispose();
    scrubCompiledEffects(engine);
    this.physics?.free();
    this.physics = null;
  }
}
let flashHoldInstalled = false;
function installFlashHold() {
  if (flashHoldInstalled) return;
  flashHoldInstalled = true;
  Object.defineProperty(window, "__flashHold", { configurable: true, set: (v2) => MuzzleFlashRig.hold = v2, get: () => MuzzleFlashRig.hold });
}
function instrumentRender(scene) {
  const skin = (t0) => {
    perfProbe.add(SYS.skin, t0);
    perfProbe.n[COUNT.skinned]++;
  };
  scene.onBeforeAnimationsObservable.add(() => void (CharacterAnimator.skinProbe = perfProbe.on ? skin : null), void 0, true);
  scene.onDisposeObservable.addOnce(() => void (CharacterAnimator.skinProbe = null));
  let anim = 0;
  let cull = 0;
  let skin0 = 0;
  let targets = 0;
  let post = 0;
  const on = () => perfProbe.on;
  scene.onBeforeAnimationsObservable.add(() => void (anim = on() ? performance.now() : 0), void 0, true);
  scene.onBeforeRenderObservable.add(() => {
    if (anim && on()) perfProbe.add(SYS.anim, anim);
    anim = 0;
  }, void 0, true);
  scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
    cull = on() ? performance.now() : 0;
    skin0 = perfProbe.sys[SYS.skin];
  }, void 0, true);
  scene.onAfterActiveMeshesEvaluationObservable.add(() => {
    if (!cull || !on()) return;
    perfProbe.add(SYS.cull, cull);
    perfProbe.sys[SYS.cull] -= perfProbe.sys[SYS.skin] - skin0;
    cull = 0;
  }, void 0, true);
  scene.onBeforeRenderTargetsRenderObservable.add(() => void (targets = on() ? performance.now() : 0), void 0, true);
  scene.onAfterRenderTargetsRenderObservable.add(() => {
    if (targets && on()) perfProbe.add(SYS.shadow, targets);
    targets = 0;
  }, void 0, true);
  scene.onAfterDrawPhaseObservable.add(() => void (post = on() ? performance.now() : 0), void 0, true);
  scene.onAfterCameraRenderObservable.add(() => {
    if (post && on()) perfProbe.add(SYS.post, post);
    post = 0;
  }, void 0, true);
}
function solid(scene, name, hex) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(0.1, 0.1, 0.1);
  return m;
}
function glow(scene, name, hex, strength = 1) {
  const m = solid(scene, name, hex);
  m.emissiveColor = Color3.FromHexString(hex).scale(strength);
  return m;
}
function glassShardMaterial(scene, tint) {
  const m = new StandardMaterial(`glassShardMat_${tint}`, scene);
  m.diffuseColor = Color3.FromHexString(tint);
  m.emissiveColor = Color3.FromHexString(tint).scale(0.15);
  m.specularColor = new Color3(1, 1, 1);
  m.specularPower = 200;
  m.alpha = 0.55;
  m.backFaceCulling = false;
  return m;
}
const ghostMaterials = /* @__PURE__ */ new WeakMap();
const ghostOf = /* @__PURE__ */ new WeakMap();
function seeThrough(m, on) {
  const mat2 = m.material;
  if (!mat2) return;
  if (on) {
    if (ghostOf.has(mat2) || mat2.transparencyMode !== 0) return;
    let g = ghostMaterials.get(mat2);
    if (!g) {
      g = mat2.clone(`${mat2.name}_ghost`) ?? void 0;
      if (!g) return;
      g.transparencyMode = 2;
      ghostMaterials.set(mat2, g);
      ghostOf.set(g, mat2);
    }
    m.material = g;
  } else {
    const own = ghostOf.get(mat2);
    if (own) m.material = own;
  }
}
function avatarOpticKey(def, slot) {
  return `${opticFor(def, slot)?.id ?? ""}|${attachmentSig(def, slot)}`;
}
export {
  ADS_FOV as A,
  BLOOD_PREF_KEY as B,
  swayAt as C,
  DEFAULT_FOV as D,
  EYE_BOX as E,
  FirstPersonBodyRig as F,
  GameView as G,
  freshEyeBox as H,
  stepEyeBox as I,
  BULLET_SPEED as J,
  shotStops as K,
  blastReach as L,
  blastShake as M,
  NIGHT_CUE_LOOKS as N,
  OwnRounds as O,
  CRASH_REACH as P,
  crashShake as Q,
  NIGHT_CUE_SOUNDS as R,
  SIGHT_FITS as S,
  nightCueVoice as T,
  stepZoom as U,
  zoomSteps as V,
  statusColor as W,
  shotShake as X,
  SIGHT_EXCLUDED as a,
  SIGHT_TOLERANCE_DEG as b,
  createViewCamera as c,
  aimPlacement as d,
  blendPlacement as e,
  fitFirstPersonArms as f,
  sightError as g,
  placed as h,
  fitFirstPersonBody as i,
  edgeAlongY as j,
  isLongMelee as k,
  firstPersonHold as l,
  meleePlacement as m,
  muzzlePoint as n,
  offAxis as o,
  poseCamera as p,
  slotColor as q,
  stepScopeFade as r,
  sightPicture as s,
  eyeBoxShade as t,
  contextLossLine as u,
  shieldWearSound as v,
  BODIES_PREF_KEY as w,
  freshBreath as x,
  rollScale as y,
  stepBreath as z
};

const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/kernelBlur.fragment-BAcq3uo-.js","assets/babylon-ovio-Tqh.js","assets/kernelBlurVaryingDeclaration-C2OgiMix.js","assets/packingFunctions-DFYZ4e90.js","assets/kernelBlur.vertex-DKkrII0e.js","assets/kernelBlur.fragment-20tqGvY_.js","assets/kernelBlurVaryingDeclaration-hLuaXJrO.js","assets/packingFunctions-Ci4mlDRW.js","assets/kernelBlur.vertex-I1XvAwYu.js","assets/shadowMap.fragment-CaoTMjOa.js","assets/clipPlaneFragment-BwL9rJ_t.js","assets/shadowMap.vertex-yvvar8fF.js","assets/bonesVertex-Dv5DmO4Z.js","assets/instancesVertex-C5Q69_QD.js","assets/morphTargetsVertex-CKt3DVg5.js","assets/helperFunctions-BYdRwI5L.js","assets/sceneUboDeclaration-CkUiCs7y.js","assets/meshUboDeclaration-Biq-WpT8.js","assets/clipPlaneVertex-DKr8i7nC.js","assets/depthBoxBlur.fragment-CTB3kDSE.js","assets/shadowMapFragmentSoftTransparentShadow-Do7l_mDy.js","assets/shadowMap.fragment-H09_OhYj.js","assets/clipPlaneFragment-DuPLf1U-.js","assets/shadowMap.vertex-CDPDWAUB.js","assets/bakedVertexAnimation-BOPBLkFc.js","assets/morphTargetsVertex-CUn9wSC-.js","assets/helperFunctions-D8yl5-hh.js","assets/sceneVertexDeclaration-C4hdx6xS.js","assets/sceneUboDeclaration-DkYmjf9y.js","assets/meshUboDeclaration-DjEL0Tpc.js","assets/clipPlaneVertex-CYNw6lH9.js","assets/depthBoxBlur.fragment-CDkb1fSY.js","assets/shadowMapFragmentSoftTransparentShadow-BO78k9J3.js"])))=>i.map(i=>d[i]);
import { N as NC } from "./rapier-BmnBVapV.js";
import { g as getProp, y as boxQuat, A as propTilts, w as groundNormal } from "./settle-CKvnYytC.js";
import { P as PLAYER, ap as hypot, bh as terrainHeightAt, cp as freeIfSceneGone, bB as GLB, v as versioned } from "./index-ooCRoUEi.js";
import { i as isEnvModel, k as kitModelFile, e as envModelFile } from "./kitProps-Dq_L4wNd.js";
import { RegisterThinInstanceMesh } from "./thinInstanceMesh.pure-Cp7mEkCK.js";
import { T as TransformNode, c as Color3, Q as Quaternion, V as Vector3, g as Mesh, i as VertexData, n as VertexBuffer, bv as LoadAssetContainerAsync, ac as EffectWrapper, _ as __vitePreload, I as EngineStore, j as Texture, aa as __runInitializers, y as SerializationHelper, ai as PostProcess, a9 as __esDecorate, ca as serializeAsVector2, bn as serialize, G as RegisterClass, aJ as SceneComponentConstants, X as Observable, M as Matrix, cb as RegisterRenderTargetTexture, aI as RenderTargetTexture, cc as FloatingOriginCurrentScene, C as Color4, cd as RenderingManager, a3 as Vector2, bp as DrawWrapper, az as Light, O as TmpVectors, s as BindBonesParameters, x as BindMorphTargetParameters, t as BindClipPlane, B as BindSceneUniformBuffer, z as EffectFallbacks, p as PrepareDefinesAndAttributesForMorphTargets, q as PrepareStringDefinesForClipPlanes, o as PushAttributesForInstances, A as AddClipPlaneUniforms, ce as GetFullOffsetViewProjectionToRef, $ as _WarnImport } from "./babylon-ovio-Tqh.js";
import { d as ENV_WIND_KIND, b as ENV_LOOK_KIND } from "./envMaterials-JhCId8W0.js";
import { A as AddParser } from "./babylonFileParser.function-CbkFZ5Hm.js";
const simProfile = {
  on: false,
  /** Milliseconds per section, summed since reset(). */
  ms: /* @__PURE__ */ new Map(),
  /** Calls per counter, summed since reset(). */
  n: /* @__PURE__ */ new Map(),
  reset() {
    this.ms.clear();
    this.n.clear();
  },
  add(key, ms) {
    this.ms.set(key, (this.ms.get(key) ?? 0) + ms);
  },
  count(key, by = 1) {
    this.n.set(key, (this.n.get(key) ?? 0) + by);
  }
};
function propShotFile(e) {
  if (!e.solid || isEnvModel(e.model)) return null;
  const def = getProp(e.model);
  if (!def?.collision) return null;
  return kitModelFile(e.model, e.variant) ?? def.file;
}
function propShotFiles(map) {
  const out = /* @__PURE__ */ new Set();
  for (const e of map.entities) {
    if (e.kind !== "prop") continue;
    const f = propShotFile(e);
    if (f) out.add(f);
  }
  return [...out].sort();
}
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readAccessor(g, bin, index) {
  const a = g.accessors[index];
  const n = COMPONENTS[a.type] ?? 1;
  const out = new Float32Array(a.count * n);
  if (a.bufferView === void 0) return out;
  const v = g.bufferViews[a.bufferView];
  const size = a.componentType === 5126 || a.componentType === 5125 ? 4 : a.componentType === 5122 || a.componentType === 5123 ? 2 : 1;
  const stride = v.byteStride || size * n;
  const base = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < n; k++) {
      const at = base + i * stride + k * size;
      let x;
      switch (a.componentType) {
        case 5126:
          x = bin.getFloat32(at, true);
          break;
        case 5125:
          x = bin.getUint32(at, true);
          break;
        case 5123:
          x = bin.getUint16(at, true);
          if (a.normalized) x /= 65535;
          break;
        case 5122:
          x = bin.getInt16(at, true);
          if (a.normalized) x = Math.max(x / 32767, -1);
          break;
        case 5121:
          x = bin.getUint8(at);
          if (a.normalized) x /= 255;
          break;
        default:
          x = bin.getInt8(at);
          if (a.normalized) x = Math.max(x / 127, -1);
      }
      out[i * n + k] = x;
    }
  }
  return out;
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
function nodeMatrix(n) {
  if (n.matrix) return n.matrix;
  const [tx = 0, ty = 0, tz = 0] = n.translation ?? [];
  const [x = 0, y = 0, z = 0, w = 1] = n.rotation ?? [];
  const [sx = 1, sy = 1, sz = 1] = n.scale ?? [];
  return [
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + z * w) * sx,
    2 * (x * z - y * w) * sx,
    0,
    2 * (x * y - z * w) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + x * w) * sy,
    0,
    2 * (x * z + y * w) * sz,
    2 * (y * z - x * w) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    tx,
    ty,
    tz,
    1
  ];
}
function glbShotMesh(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || dv.getUint32(0, true) !== 1179937895) return null;
  let json = null;
  let bin = null;
  for (let at = 12; at + 8 <= bytes.byteLength; ) {
    const len = dv.getUint32(at, true);
    const type = dv.getUint32(at + 4, true);
    if (type === 1313821514) json = JSON.parse(new TextDecoder().decode(bytes.subarray(at + 8, at + 8 + len)));
    else if (type === 5130562) bin = new DataView(bytes.buffer, bytes.byteOffset + at + 8, len);
    at += 8 + len + (4 - len % 4) % 4;
  }
  if (!json || !bin) return null;
  const g = json;
  const positions = [];
  const indices = [];
  const walk = (index, parent) => {
    const n = g.nodes?.[index];
    if (!n || (n.extras?.lod ?? 0) > 0) return;
    const m = mul(parent, nodeMatrix(n));
    const mesh = n.mesh !== void 0 ? g.meshes?.[n.mesh] : void 0;
    if (mesh && !((mesh.extras?.lod ?? 0) > 0)) {
      for (const p of mesh.primitives) {
        if ((p.mode ?? 4) !== 4 || p.attributes.POSITION === void 0) continue;
        const pos = readAccessor(g, bin, p.attributes.POSITION);
        const first = positions.length / 3;
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i];
          const y = pos[i + 1];
          const z = pos[i + 2];
          positions.push(-(m[0] * x + m[4] * y + m[8] * z + m[12]), m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        }
        if (p.indices !== void 0) for (const i of readAccessor(g, bin, p.indices)) indices.push(first + i);
        else for (let i = 0; i < pos.length / 3; i++) indices.push(first + i);
      }
    }
    for (const c of n.children ?? []) walk(c, m);
  };
  for (const root of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(root, IDENTITY);
  if (indices.length < 3) return null;
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices.slice(0, indices.length - indices.length % 3)) };
}
class PropShotShapes {
  world = new NC.World({ x: 0, y: 0, z: 0 });
  byFile = /* @__PURE__ */ new Map();
  /** Triangles in all the shapes (the memory they take is about 100 bytes each: docs/perf). */
  triangles = 0;
  /** Files that could not be read or had no triangles (their props stay boxes to shots). */
  missing = [];
  freed = false;
  /**
   * The shapes for every model the map's solid props are drawn with. `read` gives a model file's bytes (relative to
   * the client's public folder) or its triangles already read, or null when it can't (those props stay boxes).
   */
  static build(map, read) {
    const s = new PropShotShapes();
    for (const f of propShotFiles(map)) {
      let mesh = null;
      try {
        const got = read(f);
        mesh = !got ? null : got instanceof Uint8Array ? glbShotMesh(got) : got;
      } catch {
        mesh = null;
      }
      if (mesh) s.add(f, mesh);
      else s.missing.push(f);
    }
    return s;
  }
  /** Add one model's shape (tests, and `build`). */
  add(file, mesh) {
    if (this.freed || this.byFile.has(file)) return;
    const c = this.world.createCollider(NC.ColliderDesc.trimesh(mesh.positions, mesh.indices));
    this.byFile.set(file, c);
    this.triangles += mesh.indices.length / 3;
  }
  /** A model file's shape, or undefined (no shape: its props stay boxes). */
  get(file) {
    return this.byFile.get(file);
  }
  get models() {
    return this.byFile.size;
  }
  free() {
    if (this.freed) return;
    this.freed = true;
    this.byFile.clear();
    this.world.free();
  }
}
function envColliderDesc(sh) {
  if (sh.kind === "capsule") {
    const d = { x: sh.b[0] - sh.a[0], y: sh.b[1] - sh.a[1], z: sh.b[2] - sh.a[2] };
    const len = Math.hypot(d.x, d.y, d.z);
    const c = { x: (sh.a[0] + sh.b[0]) / 2, y: (sh.a[1] + sh.b[1]) / 2, z: (sh.a[2] + sh.b[2]) / 2 };
    const desc = NC.ColliderDesc.capsule(Math.max(1e-4, len / 2), sh.r).setTranslation(c.x, c.y, c.z);
    if (len > 1e-6) {
      const ux = d.x / len;
      const uy = d.y / len;
      const uz = d.z / len;
      const w = 1 + uy;
      if (w < 1e-6) desc.setRotation({ x: 1, y: 0, z: 0, w: 0 });
      else {
        const q = { x: uz, y: 0, z: -ux, w };
        const ql = Math.hypot(q.x, q.y, q.z, q.w);
        desc.setRotation({ x: q.x / ql, y: 0, z: q.z / ql, w: q.w / ql });
      }
    }
    return desc;
  }
  if (sh.kind === "hull") return NC.ColliderDesc.convexHull(new Float32Array(sh.points));
  return NC.ColliderDesc.trimesh(new Float32Array(sh.positions), new Uint32Array(sh.indices));
}
let initPromise;
function initPhysics() {
  initPromise ??= NC.init();
  return initPromise;
}
const GROUP_WORLD = 1;
const GROUP_PLAYER = 2;
const GROUP_FIELD = 4;
const GROUP_TERRAIN = 8;
const groups = (membership, filter) => (membership << 16 | filter) >>> 0;
const GROUP_LATTICE = 128;
const GROUP_LOOSE = 512;
const LATTICE_COLLIDER_GROUPS = groups(GROUP_LATTICE, 65535);
const WORLD_COLLIDER_GROUPS = groups(GROUP_WORLD, 65535);
const TERRAIN_COLLIDER_GROUPS = groups(GROUP_TERRAIN, 65535);
const PLAYER_COLLIDER_GROUPS = groups(GROUP_PLAYER, 65535);
const WORLD_ONLY_QUERY = groups(65535, GROUP_WORLD | GROUP_TERRAIN | GROUP_LATTICE);
const FIELD_COLLIDER_GROUPS = groups(GROUP_FIELD, 65535);
const GROUP_GLASS = 16;
const GROUP_ARMOR_GLASS = 32;
const GLASS_COLLIDER_GROUPS = groups(GROUP_GLASS, 65535);
const ARMOR_GLASS_COLLIDER_GROUPS = groups(GROUP_ARMOR_GLASS, 65535);
const GROUP_SHOTS_ONLY = 64;
const SHOTS_ONLY_COLLIDER_GROUPS = groups(GROUP_SHOTS_ONLY, 65535);
const MOVE_QUERY = groups(65535, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
const SHOT_QUERY = groups(65535, GROUP_WORLD | GROUP_TERRAIN | GROUP_ARMOR_GLASS | GROUP_SHOTS_ONLY | GROUP_LATTICE | GROUP_LOOSE);
const BOT_SHOT_QUERY = groups(65535, GROUP_WORLD | GROUP_TERRAIN | GROUP_ARMOR_GLASS | GROUP_SHOTS_ONLY | GROUP_LOOSE);
const SIGHT_QUERY = groups(65535, GROUP_WORLD | GROUP_TERRAIN | GROUP_SHOTS_ONLY);
const GROUND_QUERY = groups(65535, GROUP_WORLD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
const DROP_QUERY = groups(65535, GROUP_WORLD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS);
const GROUP_HULL = 256;
const HULL_COLLIDER_GROUPS = groups(GROUP_HULL, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
const LOOSE_COLLIDER_GROUPS = groups(GROUP_LOOSE, 65535);
const GROUP_LOOSE_BODY = 1024;
const LOOSE_BODY_GROUPS = groups(GROUP_LOOSE_BODY, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE | GROUP_LOOSE | GROUP_LOOSE_BODY | GROUP_PLAYER);
const PLAYER_MOVE_QUERY = groups(65535, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE | GROUP_LOOSE);
const PLAYER_MOVE_NO_TERRAIN_QUERY = groups(65535, GROUP_WORLD | GROUP_FIELD | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE | GROUP_LOOSE);
const DOWN = { x: 0, y: -1, z: 0 };
const MAX_SLOPE_TAN = Math.tan(PLAYER.maxSlopeDegrees * Math.PI / 180);
function mergeBoxes(boxes, sources) {
  const out = [];
  const from = (b) => sources?.get(b) ?? [b];
  let flat = [];
  for (const b of boxes) (b.yaw || b.pitch || b.roll ? out : flat).push(b);
  const k = (n) => Math.round(n * 1e4);
  for (const axis of [0, 2]) {
    const other = axis === 0 ? 2 : 0;
    const groups2 = /* @__PURE__ */ new Map();
    for (const b of flat) {
      const key = `${k(b.min[1])},${k(b.max[1])},${k(b.min[other])},${k(b.max[other])}${b.lattice ? ",l" : ""}${b.bodyOnly ? ",b" : ""}`;
      let g = groups2.get(key);
      if (!g) groups2.set(key, g = []);
      g.push(b);
    }
    const merged = [];
    for (const g of groups2.values()) {
      g.sort((a, b) => a.min[axis] - b.min[axis]);
      let cur = null;
      for (const b of g) {
        if (cur && b.min[axis] <= cur.max[axis] + 1e-4) {
          if (b.max[axis] > cur.max[axis]) cur.max[axis] = b.max[axis];
          if (sources) sources.get(cur).push(...from(b));
        } else {
          if (cur) merged.push(cur);
          cur = { ...b, min: [...b.min], max: [...b.max] };
          if (sources) sources.set(cur, [...from(b)]);
        }
      }
      if (cur) merged.push(cur);
    }
    flat = merged;
  }
  return [...out, ...flat];
}
const CAPSULE_HALF_HEIGHT = (PLAYER.height - PLAYER.radius * 2) / 2;
const CONTROLLER_OFFSET = 0.02;
const START_LIFT = CONTROLLER_OFFSET / 2;
const CHASSIS_TOUCH = 0.03;
const MAX_PROP_PASSES = 12;
const SPAN_PAD = 1e-3;
function boxSpan(ox, oy, oz, d, c, s, hx, hy, hz) {
  const lo = [ox * c - oz * s, oy, ox * s + oz * c];
  const ld = [d.x * c - d.z * s, d.y, d.x * s + d.z * c];
  const h = [hx, hy, hz];
  let t0 = -Infinity;
  let t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const o = lo[i];
    const v = ld[i];
    const e = h[i];
    if (Math.abs(v) < 1e-12) {
      if (o < -e || o > e) return null;
      continue;
    }
    let a = (-e - o) / v;
    let b = (e - o) / v;
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  return t1 < 0 ? null : [t0, t1];
}
class PhysicsWorld {
  world;
  controller;
  /** Sweeps rigid vehicle hulls (sweepChassis). */
  chassisController;
  /** Set when a movable world collider changed; queries need a broad-phase update first. */
  dirty = false;
  /** The level box behind each static collider (bullets read what it is made of). */
  staticBoxes = /* @__PURE__ */ new Map();
  /**
   * Bumped when a world collider appears, goes, or is switched on or off (a door, a
   * breakable, a built piece): caches of sight lines start over (see SightCache).
   */
  structureVersion = 0;
  /**
   * A collider shots pass through while set (raycastHit and raycastNormal): the vehicle a rider fires from, so
   * rounds leave through its own body. The match sets it around one shot or projectile step and clears it.
   */
  shotSkip = null;
  /** One ray for every cast (queries are synchronous): no allocation per sight line or shot. */
  ray = new NC.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  /** Static colliders with a prop's box in them: the boxes each was made from (mergeBoxes merges neighbours). */
  propBoxSources = /* @__PURE__ */ new Map();
  /** Breakable props' colliders (the scenario's: registerPropCollider), their placement and box. */
  scenarioProps = /* @__PURE__ */ new Map();
  /**
   * Colliders that shots test against their props' shot shapes (usePropShots): each one's prop boxes with the
   * placement in it. Empty without shot shapes: every shot query is then the plain box cast it always was.
   */
  propParts = /* @__PURE__ */ new Map();
  propShapes = null;
  propMap = null;
  propById = /* @__PURE__ */ new Map();
  /** The ray in a prop model's own frame (shotCast). */
  modelRay = new NC.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  /** The environment shape behind each environment collider (map/environment.ts): its placement and surface. */
  staticShapes = /* @__PURE__ */ new Map();
  /** `shapes`: the map's environment colliders (map/environment.ts `environmentShapes`), next to its boxes. */
  constructor(boxes, terrain = null, shapes = []) {
    this.world = new NC.World({ x: 0, y: 0, z: 0 });
    if (terrain) this.world.createCollider(NC.ColliderDesc.trimesh(terrain.positions, terrain.indices).setCollisionGroups(TERRAIN_COLLIDER_GROUPS));
    for (const sh of shapes) {
      const desc = envColliderDesc(sh);
      if (!desc) continue;
      desc.setCollisionGroups(sh.blocks === "all" ? WORLD_COLLIDER_GROUPS : SHOTS_ONLY_COLLIDER_GROUPS);
      this.staticShapes.set(this.world.createCollider(desc).handle, { sourceId: sh.sourceId, surface: sh.surface });
    }
    const sources = /* @__PURE__ */ new Map();
    for (const b of mergeBoxes(boxes.some((x) => x.breakWall !== void 0) ? boxes.filter((x) => x.breakWall === void 0) : boxes, sources)) {
      const hx = (b.max[0] - b.min[0]) / 2;
      const hy = (b.max[1] - b.min[1]) / 2;
      const hz = (b.max[2] - b.min[2]) / 2;
      const desc = NC.ColliderDesc.cuboid(hx, hy, hz).setTranslation(b.min[0] + hx, b.min[1] + hy, b.min[2] + hz).setCollisionGroups(b.bodyOnly ? FIELD_COLLIDER_GROUPS : b.lattice ? LATTICE_COLLIDER_GROUPS : WORLD_COLLIDER_GROUPS);
      if (b.pitch || b.roll) desc.setRotation(boxQuat(b.yaw, b.pitch, b.roll));
      else if (b.yaw) desc.setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) });
      const handle = this.world.createCollider(desc).handle;
      this.staticBoxes.set(handle, b);
      const from = sources.get(b) ?? [b];
      if (from.some((x) => x.kind === "prop")) this.propBoxSources.set(handle, from);
    }
    this.controller = this.world.createCharacterController(CONTROLLER_OFFSET);
    this.controller.enableAutostep(PLAYER.maxStepHeight, 0.15, false);
    this.controller.enableSnapToGround(PLAYER.maxStepHeight);
    this.controller.setMaxSlopeClimbAngle(PLAYER.maxSlopeDegrees * Math.PI / 180);
    this.controller.setApplyImpulsesToDynamicBodies(false);
    this.chassisController = this.world.createCharacterController(CONTROLLER_OFFSET);
    this.chassisController.disableAutostep();
    this.chassisController.disableSnapToGround();
    this.chassisController.setMaxSlopeClimbAngle(Math.PI / 3);
    this.chassisController.setMinSlopeSlideAngle(Math.PI / 2);
    this.chassisController.setApplyImpulsesToDynamicBodies(false);
    this.world.step();
  }
  createPlayerCollider() {
    const desc = NC.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, PLAYER.radius).setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false);
    return this.world.createCollider(desc);
  }
  /**
   * A world collider that scenario objects (doors, crates) move, enable and
   * disable. It blocks movement, shots and line of sight like static geometry.
   * `yaw` turns the box about the vertical axis (see viewDirection()).
   * A `field` box (force field) blocks movement only: shots, grenades, line
   * of sight and every other query pass through it.
   */
  createBox(center, half, yaw = 0, rotation, field = false) {
    const desc = NC.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z).setRotation(rotation ?? { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(field ? FIELD_COLLIDER_GROUPS : WORLD_COLLIDER_GROUPS);
    this.dirty = true;
    this.structureVersion++;
    return this.world.createCollider(desc);
  }
  /**
   * An environment shape the scenario switches on and off like a box (a breakable log's hull: setBoxEnabled). Not
   * part of the level (shapeAt and the level-only queries don't know it). Null when Rapier can't make it.
   */
  createShape(sh) {
    const desc = envColliderDesc(sh);
    if (!desc) return null;
    desc.setCollisionGroups(sh.blocks === "all" ? WORLD_COLLIDER_GROUPS : SHOTS_ONLY_COLLIDER_GROUPS);
    this.dirty = true;
    this.structureVersion++;
    return this.world.createCollider(desc);
  }
  /**
   * A glass pane (sim/glass.ts): it stops movement and never sight; a
   * `reinforced` pane also stops shots (raycastHit and raycastNormal hit it,
   * raycastWorld and lineOfSight don't).
   */
  createGlassBox(center, half, yaw = 0, reinforced = false, rotation) {
    const desc = NC.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z).setRotation(rotation ?? { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(reinforced ? ARMOR_GLASS_COLLIDER_GROUPS : GLASS_COLLIDER_GROUPS);
    this.dirty = true;
    if (reinforced) this.armorGlass++;
    return this.world.createCollider(desc);
  }
  /** How many bulletproof panes the world has (bots only check shot lines when there are some). */
  armorGlass = 0;
  /**
   * True when a shot from a to b isn't stopped by anything static (sight
   * lines go through bulletproof glass; shots don't).
   */
  shotLine(a, b) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len = hypot(d.x, d.y, d.z);
    if (len < 1e-6) return true;
    return this.raycastHit(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len) === null;
  }
  moveBox(collider, center) {
    const t = collider.translation();
    if (t.x === center.x && t.y === center.y && t.z === center.z) return;
    collider.setTranslation(center);
    this.dirty = true;
  }
  /** Move and turn a box (vehicles, turning turrets). */
  setBoxPose(collider, center, yaw) {
    collider.setTranslation(center);
    collider.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    this.dirty = true;
  }
  /** Move and turn a box to any orientation (movers carrying tilted or hinged blocks). */
  setBoxTransform(collider, center, rotation) {
    const t = collider.translation();
    const r = collider.rotation();
    if (t.x === center.x && t.y === center.y && t.z === center.z && r.x === rotation.x && r.y === rotation.y && r.z === rotation.z && r.w === rotation.w) return;
    collider.setTranslation(center);
    collider.setRotation(rotation);
    this.dirty = true;
  }
  /** A probe capsule that carries a vehicle over the ground (it collides with the world only, never players). */
  createVehicleProbe(radius) {
    const halfHeight = Math.max(0.05, 0.5 - radius * 0.2);
    const probe = this.world.createCollider(NC.ColliderDesc.capsule(halfHeight, radius).setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false));
    this.probeCenter.set(probe, halfHeight + radius);
    return probe;
  }
  /** How high over its feet each vehicle probe's centre sits (the low probe is no capsule, so it can't be read off the shape). */
  probeCenter = /* @__PURE__ */ new WeakMap();
  /** A vehicle probe's height over its feet (m). */
  probeHeight(probe) {
    return 2 * (this.probeCenter.get(probe) ?? 0);
  }
  /**
   * The low probe for a vehicle whose probe capsule stands taller than its hull (`height`, m): the same round bottom
   * as the capsule of `radius` (so it rides the ground just the same), cut off flat at the hull's top. A vehicle
   * moves with it under a ceiling the capsule's dome would catch on (a deck, a beam, a low roof), as far as the hull
   * itself fits (Match.moveVehicleProbe). Null when the capsule is no taller than the hull.
   */
  createLowVehicleProbe(radius, height) {
    const tall = 2 * (Math.max(0.05, 0.5 - radius * 0.2) + radius);
    if (height >= tall - 0.05) return null;
    const pts = [];
    const c = height / 2;
    pts.push(0, -c, 0);
    const SEG = 24;
    const ring = (y, r) => {
      for (let k = 0; k < SEG; k++) pts.push(Math.cos(k / SEG * Math.PI * 2) * r, y - c, Math.sin(k / SEG * Math.PI * 2) * r);
    };
    for (let i = 1; i <= 10; i++) {
      const a = i / 10 * (Math.PI / 2);
      const y = radius - radius * Math.cos(a);
      if (y >= height) break;
      ring(y, radius * Math.sin(a));
    }
    ring(height, height >= radius ? radius : Math.sqrt(radius * radius - (radius - height) ** 2));
    const desc = NC.ColliderDesc.convexHull(new Float32Array(pts));
    if (!desc) return null;
    const probe = this.world.createCollider(desc.setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false));
    this.probeCenter.set(probe, c);
    return probe;
  }
  /**
   * Whether anything a vehicle moves against (level, built pieces, other vehicles, glass, fields; not `body`, its
   * own hull) is in the band from `from` to `to` metres over `feet`, within `radius` of it: a ceiling over the hull
   * that its tall probe would catch on.
   */
  overhead(feet, from, to, radius, body) {
    const half = (to - from) / 2;
    if (half <= 5e-3) return false;
    const shape = new NC.Cylinder(half, Math.max(0.05, radius - 0.03));
    const hit = this.world.intersectionWithShape({ x: feet.x, y: feet.y + from + half, z: feet.z }, { x: 0, y: 0, z: 0, w: 1 }, shape, NC.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, body);
    return hit !== null;
  }
  /** Whether a vehicle probe with its base at `feet` overlaps anything it moves against (not its own hull). */
  probeOverlaps(probe, feet, centerY, body) {
    return this.world.intersectionWithShape({ x: feet.x, y: feet.y + centerY, z: feet.z }, probe.rotation(), probe.shape, NC.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, body) !== null;
  }
  /**
   * Move a vehicle probe (its base at `feet`) by `delta`, sliding along the
   * world and climbing gentle slopes, ignoring the vehicle's own body.
   *
   * Each move starts `lift` (5 cm) up and asks to come down by as much. Pinched between two contacts it can slide
   * along neither (a doorway or gap narrower than the probe: its jambs; a beam and the floor), the controller moves it
   * nowhere at all, not even down, and the lift stayed: the vehicle rose 5 cm a tick, up the door into its lintel
   * and the roof over it, and stuck there (a Hauler at the top of Midnight Keel's stairs, in the 3 m door under the
   * deck's roof). A move the controller refuses now keeps the vehicle where it was, resting (it still falls when it
   * can: the drop is tried on its own), so it can be driven back out the way it came; and a move that creeps up
   * into something over the probe (the controller lets it, climbing a sill under a lintel) keeps its height.
   * `ground` false (flyers) leaves both out: a flyer climbs its own way out (Match.driveVehicle's climbAssist).
   */
  moveVehicle(probe, body, feet, delta, ground = true) {
    const centerY = this.probeCenter.get(probe) ?? 0;
    const lift = 0.05;
    const skip = (c) => c.handle !== body.handle;
    probe.setTranslation({ x: feet.x, y: feet.y + lift + centerY, z: feet.z });
    this.controller.computeColliderMovement(probe, { x: delta.x, y: delta.y - lift, z: delta.z }, NC.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, skip);
    let m = this.controller.computedMovement();
    let grounded = this.controller.computedGrounded();
    let start = lift;
    const want = hypot(delta.x, delta.z);
    const refused = ground && hypot(m.x, m.z) < 1e-4 && m.y > -1e-3 && m.y < lift * 0.5 && (want > 1e-6 || delta.y - lift < -1e-6);
    if (refused) {
      start = 0;
      probe.setTranslation({ x: feet.x, y: feet.y + centerY, z: feet.z });
      this.controller.computeColliderMovement(probe, { x: 0, y: Math.min(0, delta.y), z: 0 }, NC.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, skip);
      const down = this.controller.computedMovement();
      m = { x: 0, y: Math.min(0, down.y), z: 0 };
      grounded = m.y > -1e-6 || this.controller.computedGrounded();
    }
    let next = { x: feet.x + m.x, y: feet.y + start + m.y, z: feet.z + m.z };
    if (ground && next.y > feet.y + 1e-4 && this.probeOverlaps(probe, next, centerY, body) && !this.probeOverlaps(probe, feet, centerY, body)) {
      const level = { x: next.x, y: feet.y, z: next.z };
      next = this.probeOverlaps(probe, level, centerY, body) ? { ...feet } : level;
      m = { x: next.x - feet.x, y: 0, z: next.z - feet.z };
    }
    probe.setTranslation({ x: next.x, y: next.y + centerY, z: next.z });
    const got = hypot(m.x, m.z);
    return { feet: next, grounded, blocked: want > 1e-6 ? 1 - got / want : 0 };
  }
  setBoxEnabled(collider, enabled) {
    if (collider.isEnabled() === enabled) return;
    collider.setEnabled(enabled);
    this.dirty = true;
    this.structureVersion++;
  }
  /** Bring scene queries up to date after boxes moved. Cheap when nothing changed. */
  commit() {
    if (!this.dirty) return;
    this.dirty = false;
    const t0 = simProfile.on ? performance.now() : 0;
    const w = this.world;
    if (typeof w.physicsPipeline?.step === "function" && "softBodies" in w) {
      w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
    } else this.world.step();
    if (simProfile.on) simProfile.add("commit", performance.now() - t0);
  }
  removeCollider(collider) {
    this.propParts.delete(collider.handle);
    this.scenarioProps.delete(collider.handle);
    this.world.removeCollider(collider, false);
    this.structureVersion++;
  }
  /**
   * Move a player capsule (feet position) by `delta`, sliding along static
   * geometry. Other players never block movement, which keeps client
   * prediction independent of remote player positions.
   */
  moveCharacter(collider, feet, delta, height = PLAYER.height, radius = PLAYER.radius, ground) {
    if (!simProfile.on) return this.moveCharacterNow(collider, feet, delta, height, radius, ground);
    const t0 = performance.now();
    const r = this.moveCharacterNow(collider, feet, delta, height, radius, ground);
    simProfile.add("move", performance.now() - t0);
    simProfile.count(ground ? "moveCoarse" : "move");
    return r;
  }
  /**
   * With `ground` (a coarse move, for bots on foot in big matches: Match.relaxedMove)
   * the controller leaves the terrain out, the costliest thing it collides with
   * (about four times a move on flat boxes), and the terrain's height function
   * stands in for it: feet are kept on it, stepped down onto it, and slopes too
   * steep to climb stop the move.
   */
  moveCharacterNow(collider, feet, delta, height, radius, ground) {
    const query = ground ? PLAYER_MOVE_NO_TERRAIN_QUERY : PLAYER_MOVE_QUERY;
    const half = Math.max(0.01, (height - radius * 2) / 2);
    const shape = collider.shape;
    if (Math.abs(shape.halfHeight - half) > 1e-4 || Math.abs(shape.radius - radius) > 1e-4) collider.setShape(new NC.Capsule(half, radius));
    const centerY = height / 2;
    const startY = feet.y + START_LIFT;
    collider.setTranslation({ x: feet.x, y: startY + centerY, z: feet.z });
    this.controller.computeColliderMovement(collider, { x: delta.x, y: delta.y - START_LIFT, z: delta.z }, NC.QueryFilterFlags.EXCLUDE_SENSORS, query);
    const m = this.controller.computedMovement();
    let next = { x: feet.x + m.x, y: startY + m.y, z: feet.z + m.z };
    if (!this.headroom(next, height, radius, query) && this.headroom(feet, height, radius, query)) {
      const upright = { x: feet.x, y: next.y, z: feet.z };
      next = this.headroom(upright, height, radius, query) ? upright : { ...feet };
    }
    let grounded = this.controller.computedGrounded();
    let movedY = m.y + START_LIFT;
    const g1 = ground?.(next.x, next.z) ?? null;
    if (ground && g1 !== null) {
      let at = g1;
      const run = hypot(next.x - feet.x, next.z - feet.z);
      const g0 = ground(feet.x, feet.z) ?? g1;
      if (g1 > feet.y + 0.02 && run > 1e-6 && (g1 - g0) / run > MAX_SLOPE_TAN) {
        next = { x: feet.x, y: next.y, z: feet.z };
        at = g0;
      }
      if (next.y < at || !grounded && delta.y <= 0 && next.y - at < PLAYER.maxStepHeight + START_LIFT) {
        movedY += at - next.y;
        next.y = at;
        grounded = true;
      }
    }
    collider.setTranslation({ x: next.x, y: next.y + centerY, z: next.z });
    return { feet: next, grounded, movedY };
  }
  /** Whether a player body `height` tall fits standing at `feet` (room to stand or crouch up). */
  headroom(feet, height, radius = PLAYER.radius, query = PLAYER_MOVE_QUERY) {
    const r = radius - 0.03;
    const half = Math.max(0.01, height / 2 - r);
    const hit = this.world.intersectionWithShape({ x: feet.x, y: feet.y + height / 2 + 0.03, z: feet.z }, { x: 0, y: 0, z: 0, w: 1 }, new NC.Capsule(half, r), void 0, query);
    return !hit;
  }
  /** The level box a static collider was built from (undefined for terrain and scenario bodies). */
  boxAt(handle) {
    return this.staticBoxes.get(handle);
  }
  /** The environment placement and surface behind a collider (undefined for everything else). */
  shapeAt(handle) {
    return this.staticShapes.get(handle);
  }
  /** How many environment colliders the world has (tests, diagnostics). */
  get environmentColliders() {
    return this.staticShapes.size;
  }
  /** Like raycastWorld, but also returns the collider handle that was hit (shots: bulletproof glass stops them too). */
  raycastHit(origin, dir, maxDist) {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, void 0, false);
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, SHOT_QUERY, this.shotSkip ?? void 0);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }
  /**
   * As raycastHit, but a ray that starts inside a prop's box counts as struck there (at 0), as a plain box would be:
   * where a round comes out of what it went into (Match.exitPoint), so a prop too thick to probe through stays solid.
   */
  raycastHitFromInside(origin, dir, maxDist) {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, void 0, false, true);
    return this.raycastHit(origin, dir, maxDist);
  }
  /** As raycastHit, against the boxes alone (props as their boxes, never their shot shapes): tests, measures. */
  raycastBoxes(origin, dir, maxDist) {
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, SHOT_QUERY, this.shotSkip ?? void 0);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }
  /** A bot's check that a round fired along `dir` gets `maxDist` (bots/brain.ts clearShot): as raycastHit, through lattices' gaps. */
  botShotHit(origin, dir, maxDist) {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, BOT_SHOT_QUERY, void 0, false);
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, BOT_SHOT_QUERY, this.shotSkip ?? void 0);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }
  /** As shotLine, through lattices' gaps (bots: whether someone seen through bars is worth a round). */
  botShotLine(a, b) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len = hypot(d.x, d.y, d.z);
    if (len < 1e-6) return true;
    return this.botShotHit(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len) === null;
  }
  /** Like raycastHit, passing through `through` as well (an open vehicle's hull, to the riders inside it). */
  raycastHitPast(origin, dir, maxDist, through) {
    const h = through.handle;
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, (c) => c.handle !== h, false);
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, SHOT_QUERY, this.shotSkip ?? void 0, void 0, (c) => c.handle !== h);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }
  /** Like raycastHit, plus the surface normal (for bouncing grenades and sticking mines). */
  raycastNormal(origin, dir, maxDist) {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, void 0, true);
    const hit = this.world.castRayAndGetNormal(this.rayFrom(origin, dir), maxDist, true, void 0, SHOT_QUERY, this.shotSkip ?? void 0);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle, normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z } } : null;
  }
  /** Distance along a normalised ray to the first static surface, or null within maxDist. */
  raycastWorld(origin, dir, maxDist) {
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, WORLD_ONLY_QUERY);
    return hit ? hit.timeOfImpact : null;
  }
  /**
   * Distance along a normalised ray to the first thing a body walks into or stands on (the level, terrain, glass,
   * force fields: what moves collide with), or null within maxDist. The navigation audit's falls and drop links.
   */
  moveRay(origin, dir, maxDist) {
    if (this.dirty) this.commit();
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, MOVE_QUERY);
    return hit ? hit.timeOfImpact : null;
  }
  /**
   * Straight down from `origin` to the first walkable top surface (no steeper than a player can stand on) of what
   * stays put: map geometry, terrain, glass, scenario boxes; never a collider `skip` names (vehicles and turrets,
   * which move or go: a gun dropped by a rider lay on the Hauler's bed and hung in the air when it drove off), never
   * lattices' rails, fields or shots-only shapes. Undersides and slopes on the way are passed through. The distance,
   * or null within maxDist. Weapon drops (sim/match.ts dropWeapon).
   */
  dropGround(origin, maxDist, skip) {
    if (this.dirty) this.commit();
    const minUp = Math.cos(PLAYER.maxSlopeDegrees * Math.PI / 180);
    const inside = /* @__PURE__ */ new Set();
    const pred = (c) => !inside.has(c.handle) && !skip?.(c.handle);
    let travelled = 0;
    for (let i = 0; i < 12 && travelled < maxDist; i++) {
      const from = { x: origin.x, y: origin.y - travelled, z: origin.z };
      const hit = this.world.castRayAndGetNormal(this.rayFrom(from, DOWN), maxDist - travelled, true, NC.QueryFilterFlags.EXCLUDE_SENSORS, DROP_QUERY, void 0, void 0, pred);
      if (!hit) return null;
      if (hit.timeOfImpact < 1e-4) inside.add(hit.collider.handle);
      else if (hit.normal.y >= minUp) return travelled + hit.timeOfImpact;
      else travelled += hit.timeOfImpact + 0.02;
    }
    return null;
  }
  /**
   * Straight down from `origin` to the first thing a vehicle stands on (map geometry, terrain, glass, other
   * mounts), leaving out `skip` (the vehicle's own box): the distance, or null within maxDist. Suspension rays.
   */
  groundBelow(origin, maxDist, skip) {
    const hit = this.world.castRay(this.rayFrom(origin, DOWN), maxDist, true, void 0, GROUND_QUERY, skip);
    return hit ? hit.timeOfImpact : null;
  }
  /**
   * From `origin` along `dir` (unit) to the first thing a vehicle stands on or drives into (as groundBelow), leaving
   * out `skip`: the distance and the surface normal there (facing back along the ray), or null within maxDist.
   * Rigid vehicles' wheel and hull rays (sim/wheelPhysics.ts).
   */
  groundRay(origin, dir, maxDist, skip) {
    const hit = this.world.castRayAndGetNormal(this.rayFrom(origin, dir), maxDist, true, void 0, GROUND_QUERY, skip);
    if (!hit) return null;
    const n = hit.normal;
    const terrain = hit.collider.collisionGroups() >>> 16 === GROUP_TERRAIN;
    if (n.x === 0 && n.y === 0 && n.z === 0) return { dist: hit.timeOfImpact, normal: { x: -dir.x, y: -dir.y, z: -dir.z }, terrain };
    return { dist: hit.timeOfImpact, normal: { x: n.x, y: n.y, z: n.z }, terrain };
  }
  /**
   * The queries a rigid vehicle's step makes (wheelPhysics.ts ChassisWorld), against everything but its own box.
   * With `chassis` (driving physics 4) its hull is a Rapier body (`solve`); without, the step's own hull contacts and
   * the capsule sweep (driving physics 3: `?drive=own`).
   */
  chassisWorld(probe, body, chassis) {
    return {
      ray: (o, d, len) => this.groundRay(o, d, len, body),
      sweep: (c, q, d) => probe ? this.sweepChassis(probe, body, c, q, d) : { moved: d, normals: [] },
      ...chassis ? { solve: (pose, dt) => this.solveChassis(chassis, body, pose, dt) } : {}
    };
  }
  /**
   * A rigid vehicle's hull as a Rapier dynamic body (driving physics 4): a rounded convex hull (`points`, x y z in the
   * body's frame, its origin the vehicle's feet), unit mass with its centre of mass `com` over the feet and principal
   * inertia `inertia` (per kg, as wheelPhysics.ts's forces are accelerations), `friction` against what it meets. Off
   * (disabled) except while solveChassis steps it, so the match's other steps and every query leave it alone.
   */
  createChassisBody(points, border, com, inertia, friction) {
    const body = this.world.createRigidBody(
      NC.RigidBodyDesc.dynamic().setCanSleep(false).setLinearDamping(0).setAngularDamping(0).setGravityScale(0).setAdditionalMassProperties(1, { x: 0, y: com, z: 0 }, { x: inertia[0], y: inertia[1], z: inertia[2] }, { x: 0, y: 0, z: 0, w: 1 }).setSoftCcdPrediction(0.3).setEnabled(false)
    );
    const desc = (border > 0 ? NC.ColliderDesc.roundConvexHull(new Float32Array(points), border) : NC.ColliderDesc.convexHull(new Float32Array(points))).setDensity(0).setFriction(friction).setFrictionCombineRule(NC.CoefficientCombineRule.Min).setRestitution(0).setRestitutionCombineRule(NC.CoefficientCombineRule.Min).setCollisionGroups(HULL_COLLIDER_GROUPS).setActiveHooks(NC.ActiveHooks.FILTER_CONTACT_PAIRS);
    const hull = this.world.createCollider(desc, body);
    return { body, hull };
  }
  removeChassisBody(c) {
    this.world.removeRigidBody(c.body);
  }
  /** The solver's hooks and event queue for solveChassis (one hull at a time: `own` is its vehicle's box). */
  chassisOwn = -1;
  chassisEvents = null;
  chassisHooks = {
    filterContactPair: (c1, c2) => c1 === this.chassisOwn || c2 === this.chassisOwn ? null : NC.SolverFlags.COMPUTE_IMPULSE,
    filterIntersectionPair: () => true
  };
  /**
   * Step a rigid vehicle's hull body by `dt` from `pose` (written in), with Rapier resolving its contacts against the
   * world (not `own`, the vehicle's own box), and read the pose back. Only this body is on while it steps (every other
   * hull is switched off; the rest of the world is static), and it is switched on afresh each step, so no contact cache
   * carries over: a step depends only on the pose and the world, which the driver's prediction replays as the host ran
   * it. Deterministic: the same pose and world give the same result.
   */
  solveChassis(c, own, pose, dt) {
    const t0 = simProfile.on ? performance.now() : 0;
    const { body, hull } = c;
    body.setEnabled(true);
    body.setTranslation(pose.pos, true);
    body.setRotation(pose.q, true);
    body.setLinvel(pose.vel, true);
    body.setAngvel(pose.spin, true);
    const w = this.world;
    const ip = w.integrationParameters;
    const dt0 = ip.dt;
    const it0 = ip.numSolverIterations;
    ip.dt = dt;
    ip.numSolverIterations = 8;
    this.chassisOwn = own.handle;
    this.chassisEvents ??= new NC.EventQueue(false);
    w.physicsPipeline.step(w.gravity, ip, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver, this.chassisEvents, this.chassisHooks);
    ip.dt = dt0;
    ip.numSolverIterations = it0;
    this.chassisEvents.clear();
    const p = body.translation();
    const q = body.rotation();
    const v = body.linvel();
    const a = body.angvel();
    pose.pos = { x: p.x, y: p.y, z: p.z };
    pose.q = { x: q.x, y: q.y, z: q.z, w: q.w };
    pose.vel = { x: v.x, y: v.y, z: v.z };
    pose.spin = { x: a.x, y: a.y, z: a.z };
    const out = { touching: false, normals: [] };
    this.world.contactPairsWith(hull, (other) => {
      if (other.handle === own.handle) return;
      this.world.contactPair(hull, other, (m, flipped) => {
        let near = false;
        for (let i = 0, n2 = m.numContacts(); i < n2 && !near; i++) near = m.contactDist(i) < CHASSIS_TOUCH;
        if (!near) return;
        const n = m.normal();
        const k = flipped ? 1 : -1;
        out.touching = true;
        out.normals.push({ x: n.x * k, y: n.y * k, z: n.z * k });
      });
    });
    body.setEnabled(false);
    if (simProfile.on) simProfile.add("chassis", performance.now() - t0);
    return out;
  }
  /**
   * A loose object's stand-in where it lies (sim/barrels.ts): an upright cylinder (`halfHeight`, `radius`) centred at
   * `center`, turned by `rotation`. It stops players, shots and thrown things and other loose bodies (GROUP_LOOSE);
   * the scenario switches it on and off like a box (setBoxEnabled) and moves it with setBoxTransform.
   */
  createLooseCylinder(center, halfHeight, radius, rotation) {
    const desc = NC.ColliderDesc.cylinder(halfHeight, radius).setTranslation(center.x, center.y, center.z).setRotation(rotation).setCollisionGroups(LOOSE_COLLIDER_GROUPS);
    this.dirty = true;
    this.structureVersion++;
    return this.world.createCollider(desc);
  }
  /**
   * A loose object's body (sim/barrels.ts): a rounded cylinder of `mass` kg, off (disabled) except while stepLoose
   * steps it, so the chassis steps, commits and queries never move or see it. Its own damping; gravity is added by
   * stepLoose (the world has none).
   */
  createLooseBody(halfHeight, radius, mass, friction, restitution) {
    const body = this.world.createRigidBody(
      NC.RigidBodyDesc.dynamic().setCanSleep(false).setLinearDamping(0.05).setAngularDamping(0.25).setGravityScale(0).setCcdEnabled(true).setEnabled(false)
    );
    const border = Math.min(0.04, radius * 0.2);
    const collider = this.world.createCollider(
      NC.ColliderDesc.roundCylinder(halfHeight - border, radius - border, border).setMass(mass).setFriction(friction).setRestitution(restitution).setCollisionGroups(LOOSE_BODY_GROUPS),
      body
    );
    return { body, collider };
  }
  /**
   * Step loose bodies one tick (sim/barrels.ts): each `step` body switched on at its pose and speed (its own stand-in
   * `proxy` switched off, so it doesn't meet itself), `players` (their capsules, where the last move left them) on as
   * obstacles, the pipeline stepped by `dt`, and everything switched back. Reads nothing back: the caller reads the
   * bodies. No structureVersion bump (loose objects aren't in sight lines).
   */
  stepLoose(step, players, dt, contacts) {
    const t0 = simProfile.on ? performance.now() : 0;
    for (const s of step) {
      s.proxy.setEnabled(false);
      s.body.setEnabled(true);
    }
    for (const p of players) p.setEnabled(true);
    const w = this.world;
    const ip = w.integrationParameters;
    const dt0 = ip.dt;
    ip.dt = dt;
    w.physicsPipeline.step(w.gravity, ip, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
    ip.dt = dt0;
    for (const s of step) {
      const c = s.body.collider(0);
      this.world.contactPairsWith(c, (other) => {
        this.world.contactPair(c, other, (m, flipped) => {
          let near = false;
          for (let i = 0, n2 = m.numContacts(); i < n2 && !near; i++) near = m.contactDist(i) < 0.03;
          if (!near) return;
          const n = m.normal();
          const k = flipped ? -1 : 1;
          contacts(s.body, other, { x: n.x * k, y: n.y * k, z: n.z * k });
        });
      });
    }
    for (const p of players) p.setEnabled(false);
    for (const s of step) {
      s.body.setEnabled(false);
      s.proxy.setEnabled(true);
    }
    this.dirty = true;
    if (simProfile.on) simProfile.add("loose", performance.now() - t0);
  }
  /** A rigid vehicle's hull for sweeps (sweepChassis): a capsule along its length (local +Z), out of the broad phase. */
  createChassisProbe(radius, halfLength) {
    return this.world.createCollider(NC.ColliderDesc.capsule(Math.max(0.05, halfLength), radius).setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false));
  }
  /**
   * Sweep a chassis probe from `centre` (its middle) turned by `rot` (the vehicle's; the capsule lies along its +Z) by
   * `delta`, sliding along whatever it meets (level, built pieces, other vehicles, fields; not `body`, its own box).
   * The movement it got and the normals it met (pointing away from what it hit).
   */
  sweepChassis(probe, body, centre, rot, delta) {
    const s = Math.SQRT1_2;
    const q = { x: rot.w * s + rot.x * s, y: rot.y * s + rot.z * s, z: rot.z * s - rot.y * s, w: rot.w * s - rot.x * s };
    probe.setTranslation(centre);
    probe.setRotation(q);
    const skip = (c) => c.handle !== body.handle;
    this.chassisController.computeColliderMovement(probe, delta, NC.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, skip);
    const m = this.chassisController.computedMovement();
    const normals = [];
    const n = this.chassisController.numComputedCollisions();
    for (let i = 0; i < n; i++) {
      const c = this.chassisController.computedCollision(i);
      if (c?.normal1) normals.push({ x: -c.normal1.x, y: -c.normal1.y, z: -c.normal1.z });
    }
    return { moved: { x: m.x, y: m.y, z: m.z }, normals };
  }
  /**
   * Bullets hit props by their real shape (sim/propShotShapes.ts): from now on the shot queries (raycastHit,
   * raycastNormal, raycastHitPast, shotLine, botShotHit, botShotLine) test a prop box they strike against the model's
   * shared triangles. Movement, sight lines, the navmesh and every other query keep the boxes. A collider merged from
   * a prop's box and something else (a wall of the same size end to end) stays a box. `map` gives the placements.
   */
  usePropShots(shapes, map) {
    this.propShapes = shapes;
    if (this.propMap !== map) {
      this.propMap = map;
      this.propById = /* @__PURE__ */ new Map();
      for (const e of map.entities) if (e.kind === "prop") this.propById.set(e.id, e);
    }
    this.propParts.clear();
    const byId = this.propById;
    for (const [handle, from] of this.propBoxSources) {
      const parts = [];
      for (const b of from) {
        const e = b.kind === "prop" ? byId.get(b.sourceId) : void 0;
        const part = e && !b.pitch && !b.roll ? this.shotPart(e, { center: { x: (b.min[0] + b.max[0]) / 2, y: (b.min[1] + b.max[1]) / 2, z: (b.min[2] + b.max[2]) / 2 }, half: { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 }, yaw: b.yaw ?? 0 }) : null;
        if (!part) {
          parts.length = 0;
          break;
        }
        parts.push(part);
      }
      if (parts.length) this.propParts.set(handle, parts);
    }
    for (const [handle, p] of this.scenarioProps) {
      const part = this.shotPart(p.e, p.box);
      if (part) this.propParts.set(handle, [...this.propParts.get(handle) ?? [], part]);
    }
  }
  /** Look again after shapes were added to the shapes in use (a model's shape arrived): its props are tested by it from now on. */
  refreshPropShots() {
    if (this.propShapes && this.propMap) this.usePropShots(this.propShapes, this.propMap);
  }
  /** Back to boxes for every shot (the shapes are about to be freed). */
  clearPropShots() {
    this.propShapes = null;
    this.propParts.clear();
  }
  /** A breakable prop's collider (the scenario's), so shots test it by its shot shape too (one call per box). */
  registerPropCollider(collider, e, box) {
    this.scenarioProps.set(collider.handle, { e, box });
    const part = this.propShapes ? this.shotPart(e, box) : null;
    if (part) this.propParts.set(collider.handle, [...this.propParts.get(collider.handle) ?? [], part]);
  }
  /** How many colliders shots test by a prop's shot shape (tests, measures). */
  get propShotColliders() {
    return this.propParts.size;
  }
  shotPart(e, box) {
    const file = propShotFile(e);
    const shape = file ? this.propShapes?.get(file) : void 0;
    if (!shape || !(e.scale > 0)) return null;
    return {
      cx: box.center.x,
      cy: box.center.y,
      cz: box.center.z,
      hx: box.half.x,
      hy: box.half.y,
      hz: box.half.z,
      bc: Math.cos(box.yaw),
      bs: Math.sin(box.yaw),
      px: e.position[0],
      py: e.position[1],
      pz: e.position[2],
      pc: Math.cos(e.yaw ?? 0),
      ps: Math.sin(e.yaw ?? 0),
      scale: e.scale,
      shape
    };
  }
  /**
   * A shot query with props' shot shapes: the first collider along the ray as ever; when it is a prop's box, the ray
   * is tested against the prop's triangles inside that box, and the cast goes on past the box (nearer hits only)
   * until something nearer than the best triangle hit stops it, or nothing does. Ordered by distance throughout: a
   * ray through a chair's gap reaches the wall, the player test or the next prop behind it.
   * `fromInside`: a ray starting inside a prop's box is struck there at 0 (raycastHitFromInside).
   */
  shotCast(origin, dir, maxDist, groups2, predicate, normal, fromInside = false) {
    const first = normal ? this.world.castRayAndGetNormal(this.rayFrom(origin, dir), maxDist, true, void 0, groups2, this.shotSkip ?? void 0, void 0, predicate) : this.world.castRay(this.rayFrom(origin, dir), maxDist, true, void 0, groups2, this.shotSkip ?? void 0, void 0, predicate);
    if (!first) return null;
    if (!this.propParts.has(first.collider.handle)) {
      const n = normal ? first.normal : null;
      return { dist: first.timeOfImpact, handle: first.collider.handle, ...n ? { normal: { x: n.x, y: n.y, z: n.z } } : {} };
    }
    let limit = maxDist;
    let best = null;
    let passed = null;
    const pred = predicate ? (c) => predicate(c) && !passed?.has(c.handle) : (c) => !passed.has(c.handle);
    for (let i = 0; i < MAX_PROP_PASSES; i++) {
      const ray2 = this.rayFrom(origin, dir);
      const p = passed || predicate ? pred : void 0;
      const hit2 = normal ? this.world.castRayAndGetNormal(ray2, limit, true, void 0, groups2, this.shotSkip ?? void 0, void 0, p) : this.world.castRay(ray2, limit, true, void 0, groups2, this.shotSkip ?? void 0, void 0, p);
      if (!hit2) return best;
      const handle = hit2.collider.handle;
      const parts = this.propParts.get(handle);
      if (!parts) {
        const n = normal ? hit2.normal : null;
        return { dist: hit2.timeOfImpact, handle, ...n ? { normal: { x: n.x, y: n.y, z: n.z } } : {} };
      }
      const m = this.partsHit(parts, origin, dir, limit, fromInside);
      if (m) {
        best = { dist: m.dist, handle, ...normal ? { normal: m.normal } : {} };
        limit = m.dist;
      }
      (passed ??= /* @__PURE__ */ new Set()).add(handle);
    }
    const ray = this.rayFrom(origin, dir);
    const hit = this.world.castRayAndGetNormal(ray, limit, true, void 0, groups2, this.shotSkip ?? void 0, void 0, pred);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle, ...normal ? { normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z } } : {} } : best;
  }
  /** The nearest hit on any of `parts`' triangles within its box and `limit` (world distance, normal against the ray). */
  partsHit(parts, o, d, limit, fromInside) {
    let best = null;
    for (const p of parts) {
      const span = boxSpan(o.x - p.cx, o.y - p.cy, o.z - p.cz, d, p.bc, p.bs, p.hx, p.hy, p.hz);
      if (!span) continue;
      const t0 = Math.max(0, span[0] - SPAN_PAD);
      const t1 = Math.min(best ? best.dist : limit, span[1] + SPAN_PAD);
      if (t1 < t0) continue;
      if (fromInside && span[0] <= 0) return { dist: 0, normal: { x: -d.x, y: -d.y, z: -d.z } };
      const sx = o.x + d.x * t0 - p.px;
      const sy = o.y + d.y * t0 - p.py;
      const sz = o.z + d.z * t0 - p.pz;
      const k = 1 / p.scale;
      const r = this.modelRay;
      r.origin.x = (sx * p.pc - sz * p.ps) * k;
      r.origin.y = sy * k;
      r.origin.z = (sx * p.ps + sz * p.pc) * k;
      r.dir.x = d.x * p.pc - d.z * p.ps;
      r.dir.y = d.y;
      r.dir.z = d.x * p.ps + d.z * p.pc;
      const hit = p.shape.castRayAndGetNormal(r, (t1 - t0) * k, false);
      if (!hit) continue;
      const dist = t0 + hit.timeOfImpact * p.scale;
      if (best && dist >= best.dist) continue;
      const n = hit.normal;
      let nx = n.x * p.pc + n.z * p.ps;
      let ny = n.y;
      let nz = -n.x * p.ps + n.z * p.pc;
      if (nx * d.x + ny * d.y + nz * d.z > 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      best = { dist, normal: { x: nx, y: ny, z: nz } };
    }
    return best;
  }
  /** The shared ray, set to `origin` and `dir`. */
  rayFrom(origin, dir) {
    const r = this.ray;
    r.origin.x = origin.x;
    r.origin.y = origin.y;
    r.origin.z = origin.z;
    r.dir.x = dir.x;
    r.dir.y = dir.y;
    r.dir.z = dir.z;
    return r;
  }
  /**
   * True when no world collider (level, door, crate, built piece; not `skip`) overlaps the upright box. `levelOnly`:
   * only the level itself counts (its boxes, environment shapes and terrain; not vehicles, doors or built pieces).
   * `yaw` turns the box about the vertical (a vehicle's hull along its heading: bots/vehicles.ts hullFits).
   */
  boxClear(center, half, skip, levelOnly = false, yaw = 0) {
    if (this.dirty) this.commit();
    const shape = new NC.Cuboid(Math.max(0.01, half.x), Math.max(0.01, half.y), Math.max(0.01, half.z));
    const level = levelOnly ? (c) => this.staticBoxes.has(c.handle) || this.staticShapes.has(c.handle) || c.collisionGroups() >>> 16 === GROUP_TERRAIN : void 0;
    const rot = yaw ? { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) } : { x: 0, y: 0, z: 0, w: 1 };
    return !this.world.intersectionWithShape(center, rot, shape, void 0, WORLD_ONLY_QUERY, skip, void 0, level);
  }
  /** True when nothing static blocks the segment a -> b. */
  lineOfSight(a, b) {
    if (!simProfile.on) return this.lineOfSightNow(a, b);
    const t0 = performance.now();
    const r = this.lineOfSightNow(a, b);
    simProfile.add("los", performance.now() - t0);
    simProfile.count("los");
    return r;
  }
  lineOfSightNow(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-6) return true;
    const r = this.ray;
    r.origin.x = a.x;
    r.origin.y = a.y;
    r.origin.z = a.z;
    r.dir.x = dx / len;
    r.dir.y = dy / len;
    r.dir.z = dz / len;
    return !this.world.castRay(r, len, true, void 0, SIGHT_QUERY);
  }
  free() {
    this.world.free();
  }
}
RegisterThinInstanceMesh();
function createPropNode(scene, models, e, name, frozen = true, instanced = false, terrain = null, batches = null, indoor = false, breakable = false, copies = Infinity) {
  const root = new TransformNode(name, scene);
  root.position.set(e.position[0], e.position[1], e.position[2]);
  root.scaling.setAll(e.scale);
  orientProp(root, e, terrain);
  const def = getProp(e.model);
  if (!def) return root;
  const small = isSmallProp(def.size, !!def.collision, e.scale);
  const file = kitModelFile(e.model, e.variant) ?? envModelFile(e.model, e.variant) ?? def.file;
  const batched = batches && frozen ? batches.add(file, root, small, e.tint ?? null, indoor, breakable, copies) : Promise.resolve(false);
  const model = batched.then((ok) => ok ? null : instanced && !e.tint ? models.instantiateStatic(file, `${name}_model`) : models.instantiate(file, `${name}_model`, false));
  void model.then((node) => {
    if (!node) return;
    if (root.isDisposed()) return node.dispose();
    node.parent = root;
    for (const m of node.getChildMeshes()) {
      if (e.tint && m.material) {
        const mat = m.material.clone(`${m.material.name}_${e.tint}`);
        if (mat && "albedoColor" in mat) mat.albedoColor = (mat.albedoColor ?? Color3.White()).multiply(Color3.FromHexString(e.tint));
        else if (mat && "diffuseColor" in mat) mat.diffuseColor = mat.diffuseColor.multiply(Color3.FromHexString(e.tint));
        if (mat) {
          m.material = mat;
          owned(root).push(mat);
        }
      }
      if (frozen) m.freezeWorldMatrix();
      if (small) m.metadata = { ...m.metadata, smallCaster: true };
      if (indoor) m.metadata = { ...m.metadata, castsNoShadow: true };
      if (breakable) m.metadata = { ...m.metadata, breakable: true };
    }
  });
  return root;
}
function isSmallProp(size, collides, scale) {
  const h = (size[1] ?? 0) * scale;
  return h < 0.75 || !collides && h < 1.2;
}
const ownMaterials = /* @__PURE__ */ new WeakMap();
function owned(root) {
  let list = ownMaterials.get(root);
  if (!list) ownMaterials.set(root, list = []);
  return list;
}
function disposePropNode(root) {
  const mats = ownMaterials.get(root) ?? [];
  ownMaterials.delete(root);
  root.dispose(false, false);
  for (const m of mats) m.dispose();
}
function orientProp(root, e, terrain) {
  const yaw = Quaternion.RotationAxis(Vector3.Up(), e.yaw);
  const ground = terrain ? terrainHeightAt(terrain, e.position[0], e.position[2]) : null;
  const onGround = ground !== null && Math.abs(e.position[1] - ground) < 0.6;
  const n = terrain && onGround && propTilts(e.model) ? groundNormal(terrain, e.position[0], e.position[2], Math.max(0.4, (getProp(e.model)?.size[0] ?? 1) * e.scale * 0.5)) : null;
  if (n && n.y < 0.9995) {
    const lean = new Quaternion();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), new Vector3(n.x, n.y, n.z), lean);
    root.rotationQuaternion = lean.multiply(yaw);
  } else root.rotationQuaternion = yaw;
}
class LoadOrder {
  constructor(share = 2, now = () => performance.now()) {
    this.share = share;
    this.now = now;
  }
  share;
  now;
  /** Character files on their way. */
  firsts = 0;
  /** When the hold ends at the latest, and before when it lasts even with no character file on its way (ms). */
  until = 0;
  graceUntil = 0;
  running = 0;
  /** Past the match's start (settle): character files asked for from now on hold nothing back. */
  settled = false;
  /** Waiting downloads, the map's before the rest, each in the order asked. */
  waiting = [];
  timer = null;
  /** Hold other downloads behind the characters' from now, for `ms` at most; at least `grace` ms (the roster's looks may come in a moment later). */
  hold(ms, grace = 3e3) {
    const t = this.now();
    this.settled = false;
    this.until = Math.max(this.until, t + ms);
    this.graceUntil = Math.max(this.graceUntil, t + Math.min(grace, ms));
    this.pump();
  }
  /**
   * The match has started: the character files on their way still hold the rest back (a slow line's bots), but none
   * asked for from now on does (a bot's new look mid-match, a joining player): their guns came in two at a time
   * behind every new look, and bots stood unarmed.
   */
  settle() {
    this.settled = true;
    this.graceUntil = 0;
    this.pump();
  }
  /** End the hold now (everything waiting starts). */
  release() {
    this.until = this.graceUntil = 0;
    this.pump();
  }
  /** Whether other downloads are held back now. */
  get held() {
    const t = this.now();
    return t < this.until && (this.firsts > 0 || t < this.graceUntil);
  }
  /** How many other downloads wait for their turn (tests, the performance report). */
  get queued() {
    return this.waiting.length;
  }
  /**
   * A character file's download: it starts at once, and while its bytes come in others are held (during a hold).
   * `start` is handed `bytesIn`, to call once the file's bytes are all in (its parse and texture transcoding don't use
   * the line: a slow machine's transcodes held the guns back half a minute); else the hold lasts till it settles.
   */
  first(start) {
    if (this.settled) return start(() => {
    });
    this.firsts++;
    let counted = true;
    const done = () => {
      if (!counted) return;
      counted = false;
      this.firsts--;
      this.pump();
    };
    let p;
    try {
      p = start(done);
    } catch (e) {
      p = Promise.reject(e);
    }
    p.then(done, done);
    return p;
  }
  /**
   * Any other download: started now, or when its turn comes while the characters' are held first. Rank 0 (the map's
   * own props, kit and plants: small, and the level looks bare without them) goes before rank 1 (guns, vehicles, the
   * rest: the bulk of the bytes).
   */
  other(start, rank = 1) {
    if (!this.held && !this.waiting.length) return start();
    return new Promise((resolve, reject) => {
      const go = () => {
        this.running++;
        const done = () => {
          this.running--;
          this.pump();
        };
        let p;
        try {
          p = start();
        } catch (e) {
          p = Promise.reject(e);
        }
        p.then(done, done);
        p.then(resolve, reject);
      };
      let at = this.waiting.length;
      while (at > 0 && this.waiting[at - 1].rank > rank) at--;
      this.waiting.splice(at, 0, { rank, go });
      this.pump();
    });
  }
  pump() {
    const held = this.held;
    while (this.waiting.length && (!held || this.running < this.share)) this.waiting.shift().go();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.waiting.length && held) {
      const next = this.firsts > 0 ? this.until : Math.min(this.until, this.graceUntil);
      this.timer = setTimeout(() => (this.timer = null, this.pump()), Math.max(0, next - this.now()) + 5);
    }
  }
}
const orders = /* @__PURE__ */ new WeakMap();
function useLoadOrder(scene, order) {
  orders.set(scene, order);
}
const otherLoad = (scene, start, rank = 1) => orders.get(scene)?.other(start, rank) ?? start();
async function loadEnvModel(scene, file) {
  const container = await otherLoad(scene, () => scene.isDisposed ? new Promise(() => {
  }) : LoadAssetContainerAsync(versioned(`${"/"}${file}`), scene, GLB), 0).then(freeIfSceneGone(scene));
  const byLevel = /* @__PURE__ */ new Map();
  for (const m of container.meshes) {
    if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
    const extras = m.metadata?.gltf?.extras ?? m.parent?.metadata?.gltf?.extras;
    const lod = extras?.lod ?? 0;
    let level = byLevel.get(lod);
    if (!level) byLevel.set(lod, level = { distance: extras?.distance ?? 0, crossed: !!extras?.crossed, parts: [] });
    m.computeWorldMatrix(true);
    const data = VertexData.ExtractFromMesh(m, true, true);
    data.transform(m.getWorldMatrix());
    const uv2 = m.getVerticesData(VertexBuffer.UV2Kind);
    const material = m.material?.name ?? "env.bark";
    const tex = m.material?.albedoTexture ?? null;
    level.parts.push({ material, data, wind: uv2 ? Float32Array.from(uv2) : null, sideOrientation: m.sideOrientation, texture: tex });
  }
  for (const m of [...container.meshes]) m.dispose(false, false);
  const levels = [...byLevel.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
  return { levels, triangles: levels.map((l) => l.parts.reduce((n, p) => n + (p.data.indices?.length ?? 0) / 3, 0)) };
}
function partMesh(scene, name, part, materials, looks = []) {
  const mesh = new Mesh(name, scene);
  part.data.applyToMesh(mesh, false);
  if (part.wind) mesh.setVerticesData(ENV_WIND_KIND, part.wind, false, 2);
  const verts = (part.data.positions?.length ?? 0) / 3;
  looks.forEach((l, i) => mesh.setVerticesData(`${ENV_LOOK_KIND}${i + 1}`, Float32Array.from(l.data.colors), false, verts ? l.data.colors.length / verts : 4));
  mesh.sideOrientation = part.sideOrientation;
  mesh.material = materials.get(part.material, part.texture, looks.length);
  mesh.isPickable = false;
  mesh.setEnabled(false);
  mesh.metadata = { castsNoShadow: true, envTemplate: true };
  return mesh;
}
const SMALL_REACH_IN = 20;
const SMALL_REACH_OUT = 24;
function smallCasts(distance, was) {
  if (distance <= SMALL_REACH_IN) return true;
  if (distance > SMALL_REACH_OUT) return false;
  return was;
}
const SMALL_ENV_CATEGORIES = /* @__PURE__ */ new Set(["plant", "groundcover", "rock"]);
const NEAR_CASCADES = 3;
const FAR_CASCADES = 4;
const ALL_CASCADES = 7;
function castsInLayer(mask, layer) {
  return mask === void 0 || (mask & 1 << layer) !== 0;
}
function envShadowSets(levels, small = false) {
  const casting = [];
  const cut = Math.max(2, levels.length - 1);
  for (let i = 0; i < levels.length && i < cut; i++) if (!levels[i].crossed) casting.push(i);
  if (!casting.length) return [];
  const near = casting[0];
  if (small) return [{ level: near, mask: NEAR_CASCADES }];
  const far = casting[casting.length - 1];
  if (near === far) return [{ level: near, mask: ALL_CASCADES }];
  return [
    { level: near, mask: NEAR_CASCADES },
    { level: far, mask: FAR_CASCADES }
  ];
}
function envShadowSector(mask) {
  return mask === FAR_CASCADES ? 256 : 64;
}
function squareKey(x, z, size) {
  return `${Math.floor(x / size)}:${Math.floor(z / size)}`;
}
function bySquare(copies, size) {
  const out = /* @__PURE__ */ new Map();
  for (const c of copies) {
    const k = squareKey(c.x, c.z, size);
    let list = out.get(k);
    if (!list) out.set(k, list = []);
    list.push(c);
  }
  return out;
}
function castsAtDepth(depth, radius, shadowLength, prevFar, prevLength, blend) {
  const startsAt = prevFar - prevLength * blend - 1;
  return depth + radius + shadowLength >= startsAt;
}
const MAX_SHADOW_REACH = 16;
function shadowReach(radius, lightY) {
  const up = Math.abs(lightY);
  const flat = Math.sqrt(Math.max(0, 1 - up * up));
  return Math.min(MAX_SHADOW_REACH, up < 1e-3 ? MAX_SHADOW_REACH : 2 * radius * flat / up);
}
class ThinBlurPostProcess extends EffectWrapper {
  _gatherImports(useWebGPU, list) {
    if (useWebGPU) {
      this._webGPUReady = true;
      list.push(Promise.all([__vitePreload(() => import("./kernelBlur.fragment-BAcq3uo-.js"), true ? __vite__mapDeps([0,1,2,3]) : void 0), __vitePreload(() => import("./kernelBlur.vertex-DKkrII0e.js"), true ? __vite__mapDeps([4,1,2]) : void 0)]));
    } else {
      list.push(Promise.all([__vitePreload(() => import("./kernelBlur.fragment-20tqGvY_.js"), true ? __vite__mapDeps([5,1,6,7]) : void 0), __vitePreload(() => import("./kernelBlur.vertex-I1XvAwYu.js"), true ? __vite__mapDeps([8,1,6]) : void 0)]));
    }
  }
  /**
   * Constructs a new blur post process
   * @param name Name of the effect
   * @param engine Engine to use to render the effect. If not provided, the last created engine will be used
   * @param direction Direction in which to apply the blur
   * @param kernel Kernel size of the blur
   * @param options Options to configure the effect
   */
  constructor(name, engine = null, direction, kernel, options) {
    const blockCompilationFinal = !!options?.blockCompilation;
    super({
      ...options,
      name,
      engine: engine || EngineStore.LastCreatedEngine,
      useShaderStore: true,
      useAsPostProcess: true,
      fragmentShader: ThinBlurPostProcess.FragmentUrl,
      uniforms: ThinBlurPostProcess.Uniforms,
      samplers: ThinBlurPostProcess.Samplers,
      vertexUrl: ThinBlurPostProcess.VertexUrl,
      blockCompilation: true
    });
    this._packedFloat = false;
    this._staticDefines = "";
    this.textureWidth = 0;
    this.textureHeight = 0;
    this._staticDefines = options ? Array.isArray(options.defines) ? options.defines.join("\n") : options.defines || "" : "";
    this.options.blockCompilation = blockCompilationFinal;
    if (direction !== void 0) {
      this.direction = direction;
    }
    if (kernel !== void 0) {
      this.kernel = kernel;
    }
  }
  /**
   * Sets the length in pixels of the blur sample region
   */
  set kernel(v) {
    if (this._idealKernel === v) {
      return;
    }
    v = Math.max(v, 1);
    this._idealKernel = v;
    this._kernel = this._nearestBestKernel(v);
    if (!this.options.blockCompilation) {
      this._updateParameters();
    }
  }
  /**
   * Gets the length in pixels of the blur sample region
   */
  get kernel() {
    return this._idealKernel;
  }
  /**
   * Sets whether or not the blur needs to unpack/repack floats
   */
  set packedFloat(v) {
    if (this._packedFloat === v) {
      return;
    }
    this._packedFloat = v;
    if (!this.options.blockCompilation) {
      this._updateParameters();
    }
  }
  /**
   * Gets whether or not the blur is unpacking/repacking floats
   */
  get packedFloat() {
    return this._packedFloat;
  }
  bind(noDefaultBindings = false) {
    super.bind(noDefaultBindings);
    this._drawWrapper.effect.setFloat2("delta", 1 / this.textureWidth * this.direction.x, 1 / this.textureHeight * this.direction.y);
  }
  /** @internal */
  _updateParameters(onCompiled, onError) {
    const n = this._kernel;
    const centerIndex = (n - 1) / 2;
    let offsets = [];
    let weights = [];
    let totalWeight = 0;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const w = this._gaussianWeight(u * 2 - 1);
      offsets[i] = i - centerIndex;
      weights[i] = w;
      totalWeight += w;
    }
    for (let i = 0; i < weights.length; i++) {
      weights[i] /= totalWeight;
    }
    const linearSamplingWeights = [];
    const linearSamplingOffsets = [];
    const linearSamplingMap = [];
    for (let i = 0; i <= centerIndex; i += 2) {
      const j = Math.min(i + 1, Math.floor(centerIndex));
      const singleCenterSample = i === j;
      if (singleCenterSample) {
        linearSamplingMap.push({ o: offsets[i], w: weights[i] });
      } else {
        const sharedCell = j === centerIndex;
        const weightLinear = weights[i] + weights[j] * (sharedCell ? 0.5 : 1);
        const offsetLinear = offsets[i] + 1 / (1 + weights[i] / weights[j]);
        if (offsetLinear === 0) {
          linearSamplingMap.push({ o: offsets[i], w: weights[i] });
          linearSamplingMap.push({ o: offsets[i + 1], w: weights[i + 1] });
        } else {
          linearSamplingMap.push({ o: offsetLinear, w: weightLinear });
          linearSamplingMap.push({ o: -offsetLinear, w: weightLinear });
        }
      }
    }
    for (let i = 0; i < linearSamplingMap.length; i++) {
      linearSamplingOffsets[i] = linearSamplingMap[i].o;
      linearSamplingWeights[i] = linearSamplingMap[i].w;
    }
    offsets = linearSamplingOffsets;
    weights = linearSamplingWeights;
    const maxVaryingRows = this.options.engine.getCaps().maxVaryingVectors - (this.options.shaderLanguage === 1 ? 1 : 0);
    const freeVaryingVec2 = Math.max(maxVaryingRows, 0) - 1;
    let varyingCount = Math.min(offsets.length, freeVaryingVec2);
    let defines = "";
    defines += this._staticDefines;
    if (this._staticDefines.indexOf("DOF") != -1) {
      defines += `#define CENTER_WEIGHT ${this._glslFloat(weights[varyingCount - 1])}
`;
      varyingCount--;
    }
    for (let i = 0; i < varyingCount; i++) {
      defines += `#define KERNEL_OFFSET${i} ${this._glslFloat(offsets[i])}
`;
      defines += `#define KERNEL_WEIGHT${i} ${this._glslFloat(weights[i])}
`;
    }
    let depCount = 0;
    for (let i = freeVaryingVec2; i < offsets.length; i++) {
      defines += `#define KERNEL_DEP_OFFSET${depCount} ${this._glslFloat(offsets[i])}
`;
      defines += `#define KERNEL_DEP_WEIGHT${depCount} ${this._glslFloat(weights[i])}
`;
      depCount++;
    }
    if (this.packedFloat) {
      defines += `#define PACKEDFLOAT 1`;
    }
    this.options.blockCompilation = false;
    this.updateEffect(defines, null, null, {
      varyingCount,
      depCount
    }, onCompiled, onError);
  }
  /**
   * Best kernels are odd numbers that when divided by 2, their integer part is even, so 5, 9 or 13.
   * Other odd kernels optimize correctly but require proportionally more samples, even kernels are
   * possible but will produce minor visual artifacts. Since each new kernel requires a new shader we
   * want to minimize kernel changes, having gaps between physical kernels is helpful in that regard.
   * The gaps between physical kernels are compensated for in the weighting of the samples
   * @param idealKernel Ideal blur kernel.
   * @returns Nearest best kernel.
   */
  _nearestBestKernel(idealKernel) {
    const v = Math.round(idealKernel);
    for (const k of [v, v - 1, v + 1, v - 2, v + 2]) {
      if (k % 2 !== 0 && Math.floor(k / 2) % 2 === 0 && k > 0) {
        return Math.max(k, 3);
      }
    }
    return Math.max(v, 3);
  }
  /**
   * Calculates the value of a Gaussian distribution with sigma 3 at a given point.
   * @param x The point on the Gaussian distribution to sample.
   * @returns the value of the Gaussian function at x.
   */
  _gaussianWeight(x) {
    const sigma = 1 / 3;
    const denominator = Math.sqrt(2 * Math.PI) * sigma;
    const exponent = -(x * x / (2 * sigma * sigma));
    const weight = 1 / denominator * Math.exp(exponent);
    return weight;
  }
  /**
   * Generates a string that can be used as a floating point number in GLSL.
   * @param x Value to print.
   * @param decimalFigures Number of decimal places to print the number to (excluding trailing 0s).
   * @returns GLSL float string.
   */
  _glslFloat(x, decimalFigures = 8) {
    return x.toFixed(decimalFigures).replace(/0+$/, "");
  }
}
ThinBlurPostProcess.VertexUrl = "kernelBlur";
ThinBlurPostProcess.FragmentUrl = "kernelBlur";
ThinBlurPostProcess.Uniforms = ["delta", "direction"];
ThinBlurPostProcess.Samplers = ["circleOfConfusionSampler"];
let BlurPostProcess = (() => {
  var _a;
  let _classSuper = PostProcess;
  let _instanceExtraInitializers = [];
  let _get_direction_decorators;
  let _set_kernel_decorators;
  let _set_packedFloat_decorators;
  return _a = class BlurPostProcess extends _classSuper {
    /** The direction in which to blur the image. */
    get direction() {
      return this._effectWrapper.direction;
    }
    set direction(value) {
      this._effectWrapper.direction = value;
    }
    /**
     * Sets the length in pixels of the blur sample region
     */
    set kernel(v) {
      this._effectWrapper.kernel = v;
    }
    /**
     * Gets the length in pixels of the blur sample region
     */
    get kernel() {
      return this._effectWrapper.kernel;
    }
    /**
     * Sets whether or not the blur needs to unpack/repack floats
     */
    set packedFloat(v) {
      this._effectWrapper.packedFloat = v;
    }
    /**
     * Gets whether or not the blur is unpacking/repacking floats
     */
    get packedFloat() {
      return this._effectWrapper.packedFloat;
    }
    /**
     * Gets a string identifying the name of the class
     * @returns "BlurPostProcess" string
     */
    getClassName() {
      return "BlurPostProcess";
    }
    /**
     * Creates a new instance BlurPostProcess
     * @param name The name of the effect.
     * @param direction The direction in which to blur the image.
     * @param kernel The size of the kernel to be used when computing the blur. eg. Size of 3 will blur the center pixel by 2 pixels surrounding it.
     * @param options The required width/height ratio to downsize to before computing the render pass. (Use 1.0 for full size)
     * @param camera The camera to apply the render pass to.
     * @param samplingMode The sampling mode to be used when computing the pass. (default: 0)
     * @param engine The engine which the post process will be applied. (default: current engine)
     * @param reusable If the post process can be reused on the same frame. (default: false)
     * @param textureType Type of textures used when performing the post process. (default: 0)
     * @param defines
     * @param blockCompilation If compilation of the shader should not be done in the constructor. The updateEffect method can be used to compile the shader at a later time. (default: false)
     * @param textureFormat Format of textures used when performing the post process. (default: TEXTUREFORMAT_RGBA)
     */
    constructor(name, direction, kernel, options, camera = null, samplingMode = Texture.BILINEAR_SAMPLINGMODE, engine, reusable, textureType = 0, defines = "", blockCompilation = false, textureFormat = 5) {
      const blockCompilationFinal = typeof options === "number" ? blockCompilation : !!options.blockCompilation;
      const localOptions = {
        uniforms: ThinBlurPostProcess.Uniforms,
        samplers: ThinBlurPostProcess.Samplers,
        size: typeof options === "number" ? options : void 0,
        camera,
        samplingMode,
        engine,
        reusable,
        textureType,
        vertexUrl: ThinBlurPostProcess.VertexUrl,
        indexParameters: { varyingCount: 0, depCount: 0 },
        textureFormat,
        defines,
        ...options,
        blockCompilation: true
      };
      super(name, ThinBlurPostProcess.FragmentUrl, {
        effectWrapper: typeof options === "number" || !options.effectWrapper ? new ThinBlurPostProcess(name, engine, void 0, void 0, localOptions) : void 0,
        ...localOptions
      });
      __runInitializers(this, _instanceExtraInitializers);
      this._effectWrapper.options.blockCompilation = blockCompilationFinal;
      this.direction = direction;
      this.onApplyObservable.add(() => {
        this._effectWrapper.textureWidth = this._outputTexture ? this._outputTexture.width : this.width;
        this._effectWrapper.textureHeight = this._outputTexture ? this._outputTexture.height : this.height;
      });
      this.kernel = kernel;
    }
    /**
     * Updates the effect with the current post process compile time values and recompiles the shader
     * @param _defines the post process defines
     * @param _uniforms the post process uniforms
     * @param _samplers the post process samplers
     * @param _indexParameters the index parameters
     * @param onCompiled callback called when the shader is compiled
     * @param onError callback called if there is an error
     */
    updateEffect(_defines = null, _uniforms = null, _samplers = null, _indexParameters, onCompiled, onError) {
      this._effectWrapper._updateParameters(onCompiled, onError);
    }
    /**
     * @internal
     */
    static _Parse(parsedPostProcess, targetCamera, scene, rootUrl) {
      return SerializationHelper.Parse(() => {
        return new _a(parsedPostProcess.name, parsedPostProcess.direction, parsedPostProcess.kernel, parsedPostProcess.options, targetCamera, parsedPostProcess.renderTargetSamplingMode, scene.getEngine(), parsedPostProcess.reusable, parsedPostProcess.textureType, void 0, false);
      }, parsedPostProcess, scene, rootUrl);
    }
  }, (() => {
    const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
    _get_direction_decorators = [serializeAsVector2()];
    _set_kernel_decorators = [serialize()];
    _set_packedFloat_decorators = [serialize()];
    __esDecorate(_a, null, _get_direction_decorators, { kind: "getter", name: "direction", static: false, private: false, access: { has: (obj) => "direction" in obj, get: (obj) => obj.direction }, metadata: _metadata }, null, _instanceExtraInitializers);
    __esDecorate(_a, null, _set_kernel_decorators, { kind: "setter", name: "kernel", static: false, private: false, access: { has: (obj) => "kernel" in obj, set: (obj, value) => {
      obj.kernel = value;
    } }, metadata: _metadata }, null, _instanceExtraInitializers);
    __esDecorate(_a, null, _set_packedFloat_decorators, { kind: "setter", name: "packedFloat", static: false, private: false, access: { has: (obj) => "packedFloat" in obj, set: (obj, value) => {
      obj.packedFloat = value;
    } }, metadata: _metadata }, null, _instanceExtraInitializers);
    if (_metadata) Object.defineProperty(_a, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
  })(), _a;
})();
let _Registered$1 = false;
function RegisterBlurPostProcess() {
  if (_Registered$1) {
    return;
  }
  _Registered$1 = true;
  RegisterClass("BABYLON.BlurPostProcess", BlurPostProcess);
}
class ShadowGeneratorSceneComponent {
  /**
   * Creates a new instance of the component for the given scene
   * @param scene Defines the scene to register the component in
   */
  constructor(scene) {
    this.name = SceneComponentConstants.NAME_SHADOWGENERATOR;
    this.scene = scene;
  }
  /**
   * Registers the component in a given scene
   */
  register() {
    this.scene._gatherRenderTargetsStage.registerStep(SceneComponentConstants.STEP_GATHERRENDERTARGETS_SHADOWGENERATOR, this, this._gatherRenderTargets);
  }
  /**
   * Rebuilds the elements related to this component in case of
   * context lost for instance.
   */
  rebuild() {
  }
  /**
   * Serializes the component data to the specified json object
   * @param serializationObject The object to serialize to
   */
  serialize(serializationObject) {
    serializationObject.shadowGenerators = [];
    const lights = this.scene.lights;
    for (const light of lights) {
      if (light.doNotSerialize) {
        continue;
      }
      const shadowGenerators = light.getShadowGenerators();
      if (shadowGenerators) {
        const iterator = shadowGenerators.values();
        for (let key = iterator.next(); key.done !== true; key = iterator.next()) {
          const shadowGenerator = key.value;
          if (shadowGenerator.doNotSerialize) {
            continue;
          }
          serializationObject.shadowGenerators.push(shadowGenerator.serialize());
        }
      }
    }
  }
  /**
   * Adds all the elements from the container to the scene
   * @param container the container holding the elements
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  addFromContainer(container) {
  }
  /**
   * Removes all the elements in the container from the scene
   * @param container contains the elements to remove
   * @param dispose if the removed element should be disposed (default: false)
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  removeFromContainer(container, dispose) {
  }
  /**
   * Rebuilds the elements related to this component in case of
   * context lost for instance.
   */
  dispose() {
  }
  _gatherRenderTargets(renderTargets) {
    const scene = this.scene;
    if (this.scene.shadowsEnabled) {
      for (let lightIndex = 0; lightIndex < scene.lights.length; lightIndex++) {
        const light = scene.lights[lightIndex];
        const shadowGenerators = light.getShadowGenerators();
        if (light.isEnabled() && light.shadowEnabled && shadowGenerators) {
          const iterator = shadowGenerators.values();
          for (let key = iterator.next(); key.done !== true; key = iterator.next()) {
            const shadowGenerator = key.value;
            const shadowMap = shadowGenerator.getShadowMap();
            if (scene.textures.indexOf(shadowMap) !== -1) {
              renderTargets.push(shadowMap);
            }
          }
        }
      }
    }
  }
}
let _Registered = false;
function RegisterShadowGeneratorSceneComponent(shadowGeneratorClass) {
  if (_Registered) {
    return;
  }
  _Registered = true;
  AddParser(SceneComponentConstants.NAME_SHADOWGENERATOR, (parsedData, scene) => {
    if (parsedData.shadowGenerators !== void 0 && parsedData.shadowGenerators !== null) {
      for (let index = 0, cache = parsedData.shadowGenerators.length; index < cache; index++) {
        const parsedShadowGenerator = parsedData.shadowGenerators[index];
        if (shadowGeneratorClass._CascadedShadowGeneratorParser && parsedShadowGenerator.className === "CascadedShadowGenerator") {
          shadowGeneratorClass._CascadedShadowGeneratorParser(parsedShadowGenerator, scene);
        } else {
          shadowGeneratorClass.Parse(parsedShadowGenerator, scene);
        }
      }
    }
  });
  shadowGeneratorClass._SceneComponentInitialization = (scene) => {
    let component = scene._getComponent(SceneComponentConstants.NAME_SHADOWGENERATOR);
    if (!component) {
      component = new ShadowGeneratorSceneComponent(scene);
      scene._addComponent(component);
    }
  };
}
class ShadowGenerator {
  /**
   * Gets the bias: offset applied on the depth preventing acnea (in light direction).
   */
  get bias() {
    return this._bias;
  }
  /**
   * Sets the bias: offset applied on the depth preventing acnea (in light direction).
   */
  set bias(bias) {
    this._bias = bias;
  }
  /**
   * Gets the normalBias: offset applied on the depth preventing acnea (along side the normal direction and proportional to the light/normal angle).
   */
  get normalBias() {
    return this._normalBias;
  }
  /**
   * Sets the normalBias: offset applied on the depth preventing acnea (along side the normal direction and proportional to the light/normal angle).
   */
  set normalBias(normalBias) {
    this._normalBias = normalBias;
  }
  /**
   * Gets the blur box offset: offset applied during the blur pass.
   * Only useful if useKernelBlur = false
   */
  get blurBoxOffset() {
    return this._blurBoxOffset;
  }
  /**
   * Sets the blur box offset: offset applied during the blur pass.
   * Only useful if useKernelBlur = false
   */
  set blurBoxOffset(value) {
    if (this._blurBoxOffset === value) {
      return;
    }
    this._blurBoxOffset = value;
    this._disposeBlurPostProcesses();
  }
  /**
   * Gets the blur scale: scale of the blurred texture compared to the main shadow map.
   * 2 means half of the size.
   */
  get blurScale() {
    return this._blurScale;
  }
  /**
   * Sets the blur scale: scale of the blurred texture compared to the main shadow map.
   * 2 means half of the size.
   */
  set blurScale(value) {
    if (this._blurScale === value) {
      return;
    }
    this._blurScale = value;
    this._disposeBlurPostProcesses();
  }
  /**
   * Gets the blur kernel: kernel size of the blur pass.
   * Only useful if useKernelBlur = true
   */
  get blurKernel() {
    return this._blurKernel;
  }
  /**
   * Sets the blur kernel: kernel size of the blur pass.
   * Only useful if useKernelBlur = true
   */
  set blurKernel(value) {
    if (this._blurKernel === value) {
      return;
    }
    this._blurKernel = value;
    this._disposeBlurPostProcesses();
  }
  /**
   * Gets whether the blur pass is a kernel blur (if true) or box blur.
   * Only useful in filtered mode (useBlurExponentialShadowMap...)
   */
  get useKernelBlur() {
    return this._useKernelBlur;
  }
  /**
   * Sets whether the blur pass is a kernel blur (if true) or box blur.
   * Only useful in filtered mode (useBlurExponentialShadowMap...)
   */
  set useKernelBlur(value) {
    if (this._useKernelBlur === value) {
      return;
    }
    this._useKernelBlur = value;
    this._disposeBlurPostProcesses();
  }
  /**
   * Gets the depth scale used in ESM mode.
   */
  get depthScale() {
    return this._depthScale !== void 0 ? this._depthScale : this._light.getDepthScale();
  }
  /**
   * Sets the depth scale used in ESM mode.
   * This can override the scale stored on the light.
   */
  set depthScale(value) {
    this._depthScale = value;
  }
  _validateFilter(filter) {
    return filter;
  }
  /**
   * Gets the current mode of the shadow generator (normal, PCF, ESM...).
   * The returned value is a number equal to one of the available mode defined in ShadowMap.FILTER_x like _FILTER_NONE
   */
  get filter() {
    return this._filter;
  }
  /**
   * Sets the current mode of the shadow generator (normal, PCF, ESM...).
   * The returned value is a number equal to one of the available mode defined in ShadowMap.FILTER_x like _FILTER_NONE
   */
  set filter(value) {
    value = this._validateFilter(value);
    if (this._light.needCube()) {
      if (value === ShadowGenerator.FILTER_BLUREXPONENTIALSHADOWMAP) {
        this.useExponentialShadowMap = true;
        return;
      } else if (value === ShadowGenerator.FILTER_BLURCLOSEEXPONENTIALSHADOWMAP) {
        this.useCloseExponentialShadowMap = true;
        return;
      } else if (value === ShadowGenerator.FILTER_PCF || value === ShadowGenerator.FILTER_PCSS) {
        this.usePoissonSampling = true;
        return;
      }
    }
    if (value === ShadowGenerator.FILTER_PCF || value === ShadowGenerator.FILTER_PCSS) {
      if (!this._scene.getEngine()._features.supportShadowSamplers) {
        this.usePoissonSampling = true;
        return;
      }
    }
    if (this._filter === value) {
      return;
    }
    this._filter = value;
    this._disposeBlurPostProcesses();
    this._applyFilterValues();
    this._light._markMeshesAsLightDirty();
  }
  /**
   * Gets if the current filter is set to Poisson Sampling.
   */
  get usePoissonSampling() {
    return this.filter === ShadowGenerator.FILTER_POISSONSAMPLING;
  }
  /**
   * Sets the current filter to Poisson Sampling.
   */
  set usePoissonSampling(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_POISSONSAMPLING);
    if (!value && this.filter !== ShadowGenerator.FILTER_POISSONSAMPLING) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets if the current filter is set to ESM.
   */
  get useExponentialShadowMap() {
    return this.filter === ShadowGenerator.FILTER_EXPONENTIALSHADOWMAP;
  }
  /**
   * Sets the current filter is to ESM.
   */
  set useExponentialShadowMap(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_EXPONENTIALSHADOWMAP);
    if (!value && this.filter !== ShadowGenerator.FILTER_EXPONENTIALSHADOWMAP) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets if the current filter is set to filtered ESM.
   */
  get useBlurExponentialShadowMap() {
    return this.filter === ShadowGenerator.FILTER_BLUREXPONENTIALSHADOWMAP;
  }
  /**
   * Gets if the current filter is set to filtered  ESM.
   */
  set useBlurExponentialShadowMap(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_BLUREXPONENTIALSHADOWMAP);
    if (!value && this.filter !== ShadowGenerator.FILTER_BLUREXPONENTIALSHADOWMAP) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets if the current filter is set to "close ESM" (using the inverse of the
   * exponential to prevent steep falloff artifacts).
   */
  get useCloseExponentialShadowMap() {
    return this.filter === ShadowGenerator.FILTER_CLOSEEXPONENTIALSHADOWMAP;
  }
  /**
   * Sets the current filter to "close ESM" (using the inverse of the
   * exponential to prevent steep falloff artifacts).
   */
  set useCloseExponentialShadowMap(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_CLOSEEXPONENTIALSHADOWMAP);
    if (!value && this.filter !== ShadowGenerator.FILTER_CLOSEEXPONENTIALSHADOWMAP) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets if the current filter is set to filtered "close ESM" (using the inverse of the
   * exponential to prevent steep falloff artifacts).
   */
  get useBlurCloseExponentialShadowMap() {
    return this.filter === ShadowGenerator.FILTER_BLURCLOSEEXPONENTIALSHADOWMAP;
  }
  /**
   * Sets the current filter to filtered "close ESM" (using the inverse of the
   * exponential to prevent steep falloff artifacts).
   */
  set useBlurCloseExponentialShadowMap(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_BLURCLOSEEXPONENTIALSHADOWMAP);
    if (!value && this.filter !== ShadowGenerator.FILTER_BLURCLOSEEXPONENTIALSHADOWMAP) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets if the current filter is set to "PCF" (percentage closer filtering).
   */
  get usePercentageCloserFiltering() {
    return this.filter === ShadowGenerator.FILTER_PCF;
  }
  /**
   * Sets the current filter to "PCF" (percentage closer filtering).
   */
  set usePercentageCloserFiltering(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_PCF);
    if (!value && this.filter !== ShadowGenerator.FILTER_PCF) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets the PCF or PCSS Quality.
   * Only valid if usePercentageCloserFiltering or usePercentageCloserFiltering is true.
   */
  get filteringQuality() {
    return this._filteringQuality;
  }
  /**
   * Sets the PCF or PCSS Quality.
   * Only valid if usePercentageCloserFiltering or usePercentageCloserFiltering is true.
   */
  set filteringQuality(filteringQuality) {
    if (this._filteringQuality === filteringQuality) {
      return;
    }
    this._filteringQuality = filteringQuality;
    this._disposeBlurPostProcesses();
    this._applyFilterValues();
    this._light._markMeshesAsLightDirty();
  }
  /**
   * Gets if the current filter is set to "PCSS" (contact hardening).
   */
  get useContactHardeningShadow() {
    return this.filter === ShadowGenerator.FILTER_PCSS;
  }
  /**
   * Sets the current filter to "PCSS" (contact hardening).
   */
  set useContactHardeningShadow(value) {
    const filter = this._validateFilter(ShadowGenerator.FILTER_PCSS);
    if (!value && this.filter !== ShadowGenerator.FILTER_PCSS) {
      return;
    }
    this.filter = value ? filter : ShadowGenerator.FILTER_NONE;
  }
  /**
   * Gets the Light Size (in shadow map uv unit) used in PCSS to determine the blocker search area and the penumbra size.
   * Using a ratio helps keeping shape stability independently of the map size.
   *
   * It does not account for the light projection as it was having too much
   * instability during the light setup or during light position changes.
   *
   * Only valid if useContactHardeningShadow is true.
   */
  get contactHardeningLightSizeUVRatio() {
    return this._contactHardeningLightSizeUVRatio;
  }
  /**
   * Sets the Light Size (in shadow map uv unit) used in PCSS to determine the blocker search area and the penumbra size.
   * Using a ratio helps keeping shape stability independently of the map size.
   *
   * It does not account for the light projection as it was having too much
   * instability during the light setup or during light position changes.
   *
   * Only valid if useContactHardeningShadow is true.
   */
  set contactHardeningLightSizeUVRatio(contactHardeningLightSizeUVRatio) {
    this._contactHardeningLightSizeUVRatio = contactHardeningLightSizeUVRatio;
  }
  /** Gets or sets the actual darkness of a shadow */
  get darkness() {
    return this._darkness;
  }
  set darkness(value) {
    this.setDarkness(value);
  }
  /**
   * Returns the darkness value (float). This can only decrease the actual darkness of a shadow.
   * 0 means strongest and 1 would means no shadow.
   * @returns the darkness.
   */
  getDarkness() {
    return this._darkness;
  }
  /**
   * Sets the darkness value (float). This can only decrease the actual darkness of a shadow.
   * @param darkness The darkness value 0 means strongest and 1 would means no shadow.
   * @returns the shadow generator allowing fluent coding.
   */
  setDarkness(darkness) {
    if (darkness >= 1) {
      this._darkness = 1;
    } else if (darkness <= 0) {
      this._darkness = 0;
    } else {
      this._darkness = darkness;
    }
    return this;
  }
  /** Gets or sets the ability to have transparent shadow */
  get transparencyShadow() {
    return this._transparencyShadow;
  }
  set transparencyShadow(value) {
    this.setTransparencyShadow(value);
  }
  /**
   * Sets the ability to have transparent shadow (boolean).
   * @param transparent True if transparent else False
   * @returns the shadow generator allowing fluent coding
   */
  setTransparencyShadow(transparent) {
    this._transparencyShadow = transparent;
    return this;
  }
  /**
   * Gets the main RTT containing the shadow map (usually storing depth from the light point of view).
   * @returns The render target texture if present otherwise, null
   */
  getShadowMap() {
    return this._shadowMap;
  }
  /**
   * Gets the RTT used during rendering (can be a blurred version of the shadow map or the shadow map itself).
   * @returns The render target texture if the shadow map is present otherwise, null
   */
  getShadowMapForRendering() {
    if (this._shadowMap2) {
      return this._shadowMap2;
    }
    return this._shadowMap;
  }
  /**
   * Gets the class name of that object
   * @returns "ShadowGenerator"
   */
  getClassName() {
    return ShadowGenerator.CLASSNAME;
  }
  /**
   * Helper function to add a mesh and its descendants to the list of shadow casters.
   * @param mesh Mesh to add
   * @param includeDescendants boolean indicating if the descendants should be added. Default to true
   * @returns the Shadow Generator itself
   */
  addShadowCaster(mesh, includeDescendants = true) {
    if (!this._shadowMap) {
      return this;
    }
    if (!this._shadowMap.renderList) {
      this._shadowMap.renderList = [];
    }
    if (this._shadowMap.renderList.indexOf(mesh) === -1) {
      this._shadowMap.renderList.push(mesh);
    }
    if (includeDescendants) {
      for (const childMesh of mesh.getChildMeshes()) {
        if (this._shadowMap.renderList.indexOf(childMesh) === -1) {
          this._shadowMap.renderList.push(childMesh);
        }
      }
    }
    return this;
  }
  /**
   * Helper function to remove a mesh and its descendants from the list of shadow casters
   * @param mesh Mesh to remove
   * @param includeDescendants boolean indicating if the descendants should be removed. Default to true
   * @returns the Shadow Generator itself
   */
  removeShadowCaster(mesh, includeDescendants = true) {
    if (!this._shadowMap || !this._shadowMap.renderList) {
      return this;
    }
    const index = this._shadowMap.renderList.indexOf(mesh);
    if (index !== -1) {
      this._shadowMap.renderList.splice(index, 1);
    }
    if (includeDescendants) {
      for (const child of mesh.getChildren()) {
        this.removeShadowCaster(child);
      }
    }
    return this;
  }
  /**
   * Returns the associated light object.
   * @returns the light generating the shadow
   */
  getLight() {
    return this._light;
  }
  /**
   * Gets the shader language used in this generator.
   */
  get shaderLanguage() {
    return this._shaderLanguage;
  }
  _getCamera() {
    return this._camera ?? this._scene.activeCamera;
  }
  /**
   * Gets or sets the size of the texture what stores the shadows
   */
  get mapSize() {
    return this._mapSize;
  }
  set mapSize(size) {
    this._mapSize = size;
    this._light._markMeshesAsLightDirty();
    this.recreateShadowMap();
  }
  /**
   * Gets or sets the light that is casting the shadows
   */
  get light() {
    return this._light;
  }
  set light(light) {
    if (this._light === light) {
      return;
    }
    this.dispose(false);
    this._light = light;
    this._createInstance();
  }
  /**
   * Gets or sets a value indicating whether the shadow map should use full float texture type (instead of half float, which is the default).
   * Use this option when you need more precision (for self shadowing, for instance).
   */
  get useFloat32TextureType() {
    return this._usefullFloatFirst;
  }
  set useFloat32TextureType(useFloat32TextureType) {
    if (this._usefullFloatFirst === useFloat32TextureType) {
      return;
    }
    this.dispose(false);
    this._usefullFloatFirst = useFloat32TextureType;
    this._createInstance();
  }
  /**
   * Gets or sets the camera associated with this shadow generator.
   * When null, the scene's active camera is used at render time.
   */
  get camera() {
    return this._camera;
  }
  set camera(camera) {
    if (this._camera === camera) {
      return;
    }
    this.dispose(false);
    this._camera = camera;
    this._createInstance();
  }
  /**
   * Gets or sets a value indicating whether the shadow map should use a red-channel-only texture format.
   * Using a single-channel format reduces memory usage when color data is not needed.
   */
  get useRedTextureFormat() {
    return this._useRedTextureType;
  }
  set useRedTextureFormat(useRedTextureFormat) {
    if (this._useRedTextureType === useRedTextureFormat) {
      return;
    }
    this.dispose(false);
    this._useRedTextureType = useRedTextureFormat;
    this._createInstance();
  }
  /**
   * Creates a ShadowGenerator object.
   * A ShadowGenerator is the required tool to use the shadows.
   * Each light casting shadows needs to use its own ShadowGenerator.
   * Documentation : https://doc.babylonjs.com/features/featuresDeepDive/lights/shadows
   * @param mapSize The size of the texture what stores the shadows. Example : 1024.
   * @param light The light object generating the shadows.
   * @param usefullFloatFirst By default the generator will try to use half float textures but if you need precision (for self shadowing for instance), you can use this option to enforce full float texture.
   * @param camera Camera associated with this shadow generator (default: null). If null, takes the scene active camera at the time we need to access it
   * @param useRedTextureType Forces the generator to use a Red instead of a RGBA type for the shadow map texture format (default: false)
   * @param forceGLSL defines a boolean indicating if the shader must be compiled in GLSL even if we are using WebGPU
   */
  constructor(mapSize, light, usefullFloatFirst, camera, useRedTextureType, forceGLSL = false) {
    this.onBeforeShadowMapRenderObservable = new Observable();
    this.onAfterShadowMapRenderObservable = new Observable();
    this.onBeforeShadowMapRenderMeshObservable = new Observable();
    this.onAfterShadowMapRenderMeshObservable = new Observable();
    this.doNotSerialize = false;
    this._bias = 5e-5;
    this._normalBias = 0;
    this._blurBoxOffset = 1;
    this._blurScale = 2;
    this._blurKernel = 1;
    this._useKernelBlur = false;
    this._filter = ShadowGenerator.FILTER_NONE;
    this._filteringQuality = ShadowGenerator.QUALITY_HIGH;
    this._contactHardeningLightSizeUVRatio = 0.1;
    this._darkness = 0;
    this._transparencyShadow = false;
    this.enableSoftTransparentShadow = false;
    this.useOpacityTextureForTransparentShadow = false;
    this.frustumEdgeFalloff = 0;
    this._shaderLanguage = 0;
    this.forceBackFacesOnly = false;
    this._lightDirection = Vector3.Zero();
    this._viewMatrix = Matrix.Zero();
    this._projectionMatrix = Matrix.Zero();
    this._transformMatrix = Matrix.Zero();
    this._cachedPosition = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE);
    this._cachedDirection = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE);
    this._currentFaceIndex = 0;
    this._currentFaceIndexCache = 0;
    this._defaultTextureMatrix = Matrix.Identity();
    this._shadersLoaded = false;
    this._mapSize = mapSize;
    this._light = light;
    this._usefullFloatFirst = !!usefullFloatFirst;
    this._scene = light.getScene();
    this._camera = camera ?? null;
    this._useRedTextureType = !!useRedTextureType;
    this._forceGLSL = forceGLSL;
    this._createInstance();
  }
  _createInstance() {
    this._initShaderSourceAsync(this._forceGLSL);
    let shadowGenerators = this._light._shadowGenerators;
    if (!shadowGenerators) {
      shadowGenerators = this._light._shadowGenerators = /* @__PURE__ */ new Map();
    }
    shadowGenerators.set(this._camera, this);
    this.id = this._light.id;
    this._useUBO = this._scene.getEngine().supportsUniformBuffers;
    if (this._useUBO) {
      this._sceneUBOs = [this._scene.createSceneUniformBuffer(`Scene for Shadow Generator (light "${this._light.name}")`, { forceMono: true })];
    }
    RegisterShadowGeneratorSceneComponent(ShadowGenerator);
    ShadowGenerator._SceneComponentInitialization(this._scene);
    RegisterRenderTargetTexture();
    const caps = this._scene.getEngine().getCaps();
    if (!this._usefullFloatFirst) {
      if (caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering) {
        this._textureType = 2;
      } else if (caps.textureFloatRender && caps.textureFloatLinearFiltering) {
        this._textureType = 1;
      } else {
        this._textureType = 0;
      }
    } else {
      if (caps.textureFloatRender && caps.textureFloatLinearFiltering) {
        this._textureType = 1;
      } else if (caps.textureHalfFloatRender && caps.textureHalfFloatLinearFiltering) {
        this._textureType = 2;
      } else {
        this._textureType = 0;
      }
    }
    this._initializeGenerator();
    this._applyFilterValues();
  }
  _initializeGenerator() {
    this._light._markMeshesAsLightDirty();
    this._initializeShadowMap();
  }
  _createTargetRenderTexture() {
    const engine = this._scene.getEngine();
    this._shadowMap?.dispose();
    if (engine._features.supportDepthStencilTexture) {
      this._shadowMap = new RenderTargetTexture(this._light.name + "_shadowMap", this._mapSize, this._scene, false, true, this._textureType, this._light.needCube(), void 0, false, false, void 0, this._useRedTextureType ? 6 : 5);
      this._shadowMap.createDepthStencilTexture(engine.useReverseDepthBuffer ? 516 : 513, true, void 0, void 0, void 0, `DepthStencilForShadowGenerator-${this._light.name}`);
    } else {
      this._shadowMap = new RenderTargetTexture(this._light.name + "_shadowMap", this._mapSize, this._scene, false, true, this._textureType, this._light.needCube());
    }
    this._shadowMap.noPrePassRenderer = true;
  }
  _initializeShadowMap() {
    this._createTargetRenderTexture();
    if (this._shadowMap === null) {
      return;
    }
    this._shadowMap.wrapU = Texture.CLAMP_ADDRESSMODE;
    this._shadowMap.wrapV = Texture.CLAMP_ADDRESSMODE;
    this._shadowMap.anisotropicFilteringLevel = 1;
    this._shadowMap.updateSamplingMode(Texture.BILINEAR_SAMPLINGMODE);
    this._shadowMap.renderParticles = false;
    this._shadowMap.ignoreCameraViewport = true;
    if (this._storedUniqueId) {
      this._shadowMap.uniqueId = this._storedUniqueId;
    }
    this._shadowMap.customRenderFunction = (opaqueSubMeshes, alphaTestSubMeshes, transparentSubMeshes, depthOnlySubMeshes) => this._renderForShadowMap(opaqueSubMeshes, alphaTestSubMeshes, transparentSubMeshes, depthOnlySubMeshes);
    this._shadowMap.customIsReadyFunction = (mesh, _refreshRate, preWarm) => {
      if (!preWarm || !mesh.subMeshes) {
        return true;
      }
      let isReady = true;
      for (const subMesh of mesh.subMeshes) {
        const renderingMesh = subMesh.getRenderingMesh();
        const scene = this._scene;
        const engine2 = scene.getEngine();
        const material = subMesh.getMaterial();
        if (!material || subMesh.verticesCount === 0 || this.customAllowRendering && !this.customAllowRendering(subMesh)) {
          continue;
        }
        const batch = renderingMesh._getInstancesRenderList(subMesh._id, !!subMesh.getReplacementMesh());
        if (batch.mustReturn) {
          continue;
        }
        const hardwareInstancedRendering = engine2.getCaps().instancedArrays && (batch.visibleInstances[subMesh._id] !== null && batch.visibleInstances[subMesh._id] !== void 0 || renderingMesh.hasThinInstances);
        const isTransparent = material.needAlphaBlendingForMesh(renderingMesh);
        isReady = this.isReady(subMesh, hardwareInstancedRendering, isTransparent) && isReady;
      }
      return isReady;
    };
    const engine = this._scene.getEngine();
    this._shadowMap.onBeforeBindObservable.add(() => {
      this._currentSceneUBO = this._scene.getSceneUniformBuffer();
      if (engine._enableGPUDebugMarkers) {
        engine._debugPushGroup?.(`Shadow map generation for pass id ${engine.currentRenderPassId}`);
      }
    });
    this._shadowMap.onBeforeRenderObservable.add((faceIndex) => {
      if (this._sceneUBOs) {
        this._scene.setSceneUniformBuffer(this._sceneUBOs[0]);
      }
      this._currentFaceIndex = faceIndex;
      if (this._filter === ShadowGenerator.FILTER_PCF) {
        engine.setColorWrite(false);
      }
      this.getTransformMatrix();
      FloatingOriginCurrentScene.eyeAtCamera = false;
      this._scene.setTransformMatrix(this._viewMatrix, this._projectionMatrix);
      if (this._sceneUBOs) {
        this._scene.getSceneUniformBuffer().unbindEffect();
        this._scene.finalizeSceneUbo();
      }
    });
    this._shadowMap.onAfterUnbindObservable.add(() => {
      if (this._sceneUBOs) {
        this._scene.setSceneUniformBuffer(this._currentSceneUBO);
      }
      FloatingOriginCurrentScene.eyeAtCamera = true;
      this._scene.updateTransformMatrix();
      if (this._filter === ShadowGenerator.FILTER_PCF) {
        engine.setColorWrite(true);
      }
      if (!this.useBlurExponentialShadowMap && !this.useBlurCloseExponentialShadowMap) {
        engine._debugPopGroup?.();
        return;
      }
      const shadowMap = this.getShadowMapForRendering();
      if (shadowMap) {
        this._scene.postProcessManager.directRender(this._blurPostProcesses, shadowMap.renderTarget, true);
        engine.unBindFramebuffer(shadowMap.renderTarget, true);
      }
      if (engine._enableGPUDebugMarkers) {
        engine._debugPopGroup?.();
      }
    });
    const clearZero = new Color4(0, 0, 0, 0);
    const clearOne = new Color4(1, 1, 1, 1);
    this._shadowMap.onClearObservable.add((engine2) => {
      if (this._filter === ShadowGenerator.FILTER_PCF) {
        engine2.clear(clearOne, false, true, false);
      } else if (this.useExponentialShadowMap || this.useBlurExponentialShadowMap) {
        engine2.clear(clearZero, true, true, false);
      } else {
        engine2.clear(clearOne, true, true, false);
      }
    });
    this._shadowMap.onResizeObservable.add((rtt) => {
      this._storedUniqueId = this._shadowMap.uniqueId;
      this._mapSize = rtt.getRenderSize();
      this._light._markMeshesAsLightDirty();
      this.recreateShadowMap();
    });
    for (let i = RenderingManager.MIN_RENDERINGGROUPS; i < RenderingManager.MAX_RENDERINGGROUPS; i++) {
      this._shadowMap.setRenderingAutoClearDepthStencil(i, false);
    }
  }
  async _initShaderSourceAsync(forceGLSL = false) {
    const engine = this._scene.getEngine();
    if (engine.isWebGPU && !forceGLSL && !ShadowGenerator.ForceGLSL) {
      this._shaderLanguage = 1;
      await Promise.all([
        __vitePreload(() => import("./shadowMap.fragment-CaoTMjOa.js").then((n) => n.a), true ? __vite__mapDeps([9,1,3,10]) : void 0),
        __vitePreload(() => import("./shadowMap.vertex-yvvar8fF.js").then((n) => n.a), true ? __vite__mapDeps([11,1,12,13,14,15,16,17,18]) : void 0),
        __vitePreload(() => import("./depthBoxBlur.fragment-CTB3kDSE.js"), true ? __vite__mapDeps([19,1]) : void 0),
        __vitePreload(() => import("./shadowMapFragmentSoftTransparentShadow-Do7l_mDy.js"), true ? __vite__mapDeps([20,1]) : void 0)
      ]);
    } else {
      await Promise.all([
        __vitePreload(() => import("./shadowMap.fragment-H09_OhYj.js").then((n) => n.a), true ? __vite__mapDeps([21,1,7,22]) : void 0),
        __vitePreload(() => import("./shadowMap.vertex-CDPDWAUB.js").then((n) => n.a), true ? __vite__mapDeps([23,1,24,25,26,27,28,29,30]) : void 0),
        __vitePreload(() => import("./depthBoxBlur.fragment-CDkb1fSY.js"), true ? __vite__mapDeps([31,1]) : void 0),
        __vitePreload(() => import("./shadowMapFragmentSoftTransparentShadow-BO78k9J3.js"), true ? __vite__mapDeps([32,1]) : void 0)
      ]);
    }
    this._shadersLoaded = true;
  }
  _initializeBlurRTTAndPostProcesses() {
    const engine = this._scene.getEngine();
    const targetSize = this._mapSize / this.blurScale;
    if (!this.useKernelBlur || this.blurScale !== 1) {
      this._shadowMap2 = new RenderTargetTexture(this._light.name + "_shadowMap2", targetSize, this._scene, false, true, this._textureType, void 0, void 0, false);
      this._shadowMap2.wrapU = Texture.CLAMP_ADDRESSMODE;
      this._shadowMap2.wrapV = Texture.CLAMP_ADDRESSMODE;
      this._shadowMap2.updateSamplingMode(Texture.BILINEAR_SAMPLINGMODE);
    }
    if (this.useKernelBlur) {
      this._kernelBlurXPostprocess = new BlurPostProcess(this._light.name + "KernelBlurX", new Vector2(1, 0), this.blurKernel, 1, null, Texture.BILINEAR_SAMPLINGMODE, engine, false, this._textureType);
      this._kernelBlurXPostprocess.width = targetSize;
      this._kernelBlurXPostprocess.height = targetSize;
      this._kernelBlurXPostprocess.externalTextureSamplerBinding = true;
      this._kernelBlurXPostprocess.onApplyObservable.add((effect) => {
        effect.setTexture("textureSampler", this._shadowMap);
      });
      this._kernelBlurYPostprocess = new BlurPostProcess(this._light.name + "KernelBlurY", new Vector2(0, 1), this.blurKernel, 1, null, Texture.BILINEAR_SAMPLINGMODE, engine, false, this._textureType);
      this._kernelBlurXPostprocess.autoClear = false;
      this._kernelBlurYPostprocess.autoClear = false;
      if (this._textureType === 0) {
        this._kernelBlurXPostprocess.packedFloat = true;
        this._kernelBlurYPostprocess.packedFloat = true;
      }
      this._blurPostProcesses = [this._kernelBlurXPostprocess, this._kernelBlurYPostprocess];
    } else {
      this._boxBlurPostprocess = new PostProcess(this._light.name + "DepthBoxBlur", "depthBoxBlur", ["screenSize", "boxOffset"], [], 1, null, Texture.BILINEAR_SAMPLINGMODE, engine, false, "#define OFFSET " + this._blurBoxOffset, this._textureType, void 0, void 0, void 0, void 0, this._shaderLanguage);
      this._boxBlurPostprocess.externalTextureSamplerBinding = true;
      this._boxBlurPostprocess.onApplyObservable.add((effect) => {
        effect.setFloat2("screenSize", targetSize, targetSize);
        effect.setTexture("textureSampler", this._shadowMap);
      });
      this._boxBlurPostprocess.autoClear = false;
      this._blurPostProcesses = [this._boxBlurPostprocess];
    }
  }
  _renderForShadowMap(opaqueSubMeshes, alphaTestSubMeshes, transparentSubMeshes, depthOnlySubMeshes) {
    let index;
    if (depthOnlySubMeshes.length) {
      for (index = 0; index < depthOnlySubMeshes.length; index++) {
        this._renderSubMeshForShadowMap(depthOnlySubMeshes.data[index]);
      }
    }
    for (index = 0; index < opaqueSubMeshes.length; index++) {
      this._renderSubMeshForShadowMap(opaqueSubMeshes.data[index]);
    }
    for (index = 0; index < alphaTestSubMeshes.length; index++) {
      this._renderSubMeshForShadowMap(alphaTestSubMeshes.data[index]);
    }
    if (this._transparencyShadow) {
      for (index = 0; index < transparentSubMeshes.length; index++) {
        this._renderSubMeshForShadowMap(transparentSubMeshes.data[index], true);
      }
    } else {
      for (index = 0; index < transparentSubMeshes.length; index++) {
        transparentSubMeshes.data[index].getEffectiveMesh()._internalAbstractMeshDataInfo._isActiveIntermediate = false;
      }
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _bindCustomEffectForRenderSubMeshForShadowMap(subMesh, effect, mesh) {
    effect.setMatrix("viewProjection", this.getTransformMatrix());
  }
  _renderSubMeshForShadowMap(subMesh, isTransparent = false) {
    const renderingMesh = subMesh.getRenderingMesh();
    const effectiveMesh = subMesh.getEffectiveMesh();
    const scene = this._scene;
    const engine = scene.getEngine();
    const material = subMesh.getMaterial();
    effectiveMesh._internalAbstractMeshDataInfo._isActiveIntermediate = false;
    if (!material || subMesh.verticesCount === 0 || subMesh._renderId === scene.getRenderId()) {
      return;
    }
    const useRHS = scene.useRightHandedSystem;
    const detNeg = effectiveMesh._getWorldMatrixDeterminant() < 0;
    let sideOrientation = material._getEffectiveOrientation(renderingMesh);
    if (detNeg && !useRHS || !detNeg && useRHS) {
      sideOrientation = sideOrientation === 0 ? 1 : 0;
    }
    const reverseSideOrientation = sideOrientation === 0;
    engine.setState(material.backFaceCulling, void 0, void 0, reverseSideOrientation, material.cullBackFaces);
    const batch = renderingMesh._getInstancesRenderList(subMesh._id, !!subMesh.getReplacementMesh());
    if (batch.mustReturn) {
      return;
    }
    const hardwareInstancedRendering = engine.getCaps().instancedArrays && (batch.visibleInstances[subMesh._id] !== null && batch.visibleInstances[subMesh._id] !== void 0 || renderingMesh.hasThinInstances);
    if (this.customAllowRendering && !this.customAllowRendering(subMesh)) {
      return;
    }
    if (this.isReady(subMesh, hardwareInstancedRendering, isTransparent)) {
      subMesh._renderId = scene.getRenderId();
      const shadowDepthWrapper = material.shadowDepthWrapper;
      const drawWrapper = shadowDepthWrapper?.getEffect(subMesh, this, engine.currentRenderPassId) ?? subMesh._getDrawWrapper();
      const effect = DrawWrapper.GetEffect(drawWrapper);
      engine.enableEffect(drawWrapper);
      if (!hardwareInstancedRendering) {
        renderingMesh._bind(subMesh, effect, material.fillMode);
      }
      this.getTransformMatrix();
      effect.setFloat3("biasAndScaleSM", this.bias, this.normalBias, this.depthScale);
      if (this.getLight().getTypeID() === Light.LIGHTTYPEID_DIRECTIONALLIGHT) {
        effect.setVector3("lightDataSM", this._cachedDirection);
      } else {
        effect.setVector3("lightDataSM", this._cachedPosition.subtractToRef(this._scene.floatingOriginOffset, TmpVectors.Vector3[0]));
      }
      const camera = this._getCamera();
      effect.setFloat2("depthValuesSM", this.getLight().getDepthMinZ(camera), this.getLight().getDepthMinZ(camera) + this.getLight().getDepthMaxZ(camera));
      if (isTransparent && this.enableSoftTransparentShadow) {
        effect.setFloat2("softTransparentShadowSM", effectiveMesh.visibility * material.alpha, this._opacityTexture?.getAlphaFromRGB ? 1 : 0);
      }
      if (shadowDepthWrapper) {
        subMesh._setMainDrawWrapperOverride(drawWrapper);
        if (shadowDepthWrapper.standalone) {
          shadowDepthWrapper.baseMaterial.bindForSubMesh(effectiveMesh.getWorldMatrix(), renderingMesh, subMesh);
        } else {
          material.bindForSubMesh(effectiveMesh.getWorldMatrix(), renderingMesh, subMesh);
        }
        subMesh._setMainDrawWrapperOverride(null);
      } else {
        if (this._opacityTexture) {
          effect.setTexture("diffuseSampler", this._opacityTexture);
          effect.setMatrix("diffuseMatrix", this._opacityTexture.getTextureMatrix() || this._defaultTextureMatrix);
        }
        BindBonesParameters(renderingMesh, effect);
        BindMorphTargetParameters(renderingMesh, effect);
        if (renderingMesh.morphTargetManager && renderingMesh.morphTargetManager.isUsingTextureForTargets) {
          renderingMesh.morphTargetManager._bind(effect);
        }
        const bvaManager = subMesh.getMesh().bakedVertexAnimationManager;
        if (bvaManager && bvaManager.isEnabled) {
          bvaManager.bind(effect, hardwareInstancedRendering);
        }
        BindClipPlane(effect, material, scene);
      }
      if (!this._useUBO && !shadowDepthWrapper) {
        this._bindCustomEffectForRenderSubMeshForShadowMap(subMesh, effect, effectiveMesh);
      }
      BindSceneUniformBuffer(effect, this._scene.getSceneUniformBuffer());
      this._scene.getSceneUniformBuffer().bindUniformBuffer();
      const world = effectiveMesh.getWorldMatrix();
      if (hardwareInstancedRendering) {
        effectiveMesh.getMeshUniformBuffer().bindToEffect(effect, "Mesh");
        effectiveMesh.transferToEffect(world);
      }
      if (this.forceBackFacesOnly) {
        engine.setState(true, 0, false, true, material.cullBackFaces);
      }
      this.onBeforeShadowMapRenderMeshObservable.notifyObservers(renderingMesh);
      this.onBeforeShadowMapRenderObservable.notifyObservers(effect);
      renderingMesh._processRendering(effectiveMesh, subMesh, effect, material.fillMode, batch, hardwareInstancedRendering, (isInstance, worldOverride) => {
        if (effectiveMesh !== renderingMesh && !isInstance) {
          renderingMesh.getMeshUniformBuffer().bindToEffect(effect, "Mesh");
          renderingMesh.transferToEffect(worldOverride);
        } else {
          effectiveMesh.getMeshUniformBuffer().bindToEffect(effect, "Mesh");
          effectiveMesh.transferToEffect(isInstance ? worldOverride : world);
        }
      });
      if (this.forceBackFacesOnly) {
        engine.setState(true, 0, false, false, material.cullBackFaces);
      }
      this.onAfterShadowMapRenderObservable.notifyObservers(effect);
      this.onAfterShadowMapRenderMeshObservable.notifyObservers(renderingMesh);
    } else {
      if (this._shadowMap) {
        this._shadowMap.resetRefreshCounter();
      }
    }
  }
  _applyFilterValues() {
    if (!this._shadowMap) {
      return;
    }
    if (this.filter === ShadowGenerator.FILTER_NONE || this.filter === ShadowGenerator.FILTER_PCSS) {
      this._shadowMap.updateSamplingMode(Texture.NEAREST_SAMPLINGMODE);
    } else {
      this._shadowMap.updateSamplingMode(Texture.BILINEAR_SAMPLINGMODE);
    }
  }
  /**
   * Forces all the attached effect to compile to enable rendering only once ready vs. lazily compiling effects.
   * @param onCompiled Callback triggered at the and of the effects compilation
   * @param options Sets of optional options forcing the compilation with different modes
   */
  forceCompilation(onCompiled, options) {
    const localOptions = {
      useInstances: false,
      ...options
    };
    const shadowMap = this.getShadowMap();
    if (!shadowMap) {
      if (onCompiled) {
        onCompiled(this);
      }
      return;
    }
    const renderList = shadowMap.renderList;
    if (!renderList) {
      if (onCompiled) {
        onCompiled(this);
      }
      return;
    }
    const subMeshes = [];
    for (const mesh of renderList) {
      subMeshes.push(...mesh.subMeshes);
    }
    if (subMeshes.length === 0) {
      if (onCompiled) {
        onCompiled(this);
      }
      return;
    }
    let currentIndex = 0;
    const checkReady = () => {
      if (!this._scene || !this._scene.getEngine()) {
        return;
      }
      while (this.isReady(subMeshes[currentIndex], localOptions.useInstances, subMeshes[currentIndex].getMaterial()?.needAlphaBlendingForMesh(subMeshes[currentIndex].getMesh()) ?? false)) {
        currentIndex++;
        if (currentIndex >= subMeshes.length) {
          if (onCompiled) {
            onCompiled(this);
          }
          return;
        }
      }
      setTimeout(checkReady, 16);
    };
    checkReady();
  }
  /**
   * Forces all the attached effect to compile to enable rendering only once ready vs. lazily compiling effects.
   * @param options Sets of optional options forcing the compilation with different modes
   * @returns A promise that resolves when the compilation completes
   */
  async forceCompilationAsync(options) {
    return await new Promise((resolve) => {
      this.forceCompilation(() => {
        resolve();
      }, options);
    });
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _isReadyCustomDefines(defines, subMesh, useInstances) {
  }
  _prepareShadowDefines(subMesh, useInstances, defines, isTransparent) {
    defines.push("#define SM_LIGHTTYPE_" + this._light.getClassName().toUpperCase());
    defines.push("#define SM_FLOAT " + (this._textureType !== 0 ? "1" : "0"));
    defines.push("#define SM_ESM " + (this.useExponentialShadowMap || this.useBlurExponentialShadowMap ? "1" : "0"));
    defines.push("#define SM_DEPTHTEXTURE " + (this.usePercentageCloserFiltering || this.useContactHardeningShadow ? "1" : "0"));
    const mesh = subMesh.getMesh();
    defines.push("#define SM_NORMALBIAS " + (this.normalBias && mesh.isVerticesDataPresent(VertexBuffer.NormalKind) ? "1" : "0"));
    defines.push("#define SM_DIRECTIONINLIGHTDATA " + (this.getLight().getTypeID() === Light.LIGHTTYPEID_DIRECTIONALLIGHT ? "1" : "0"));
    defines.push("#define SM_USEDISTANCE " + (this._light.needCube() ? "1" : "0"));
    defines.push("#define SM_SOFTTRANSPARENTSHADOW " + (this.enableSoftTransparentShadow && isTransparent ? "1" : "0"));
    this._isReadyCustomDefines(defines, subMesh, useInstances);
    return defines;
  }
  /**
   * Determine whether the shadow generator is ready or not (mainly all effects and related post processes needs to be ready).
   * @param subMesh The submesh we want to render in the shadow map
   * @param useInstances Defines whether will draw in the map using instances
   * @param isTransparent Indicates that isReady is called for a transparent subMesh
   * @returns true if ready otherwise, false
   */
  isReady(subMesh, useInstances, isTransparent) {
    if (!this._shadersLoaded) {
      return false;
    }
    const material = subMesh.getMaterial(), shadowDepthWrapper = material?.shadowDepthWrapper;
    this._opacityTexture = null;
    if (!material) {
      return false;
    }
    const defines = [];
    this._prepareShadowDefines(subMesh, useInstances, defines, isTransparent);
    if (shadowDepthWrapper) {
      if (!shadowDepthWrapper.isReadyForSubMesh(subMesh, defines, this, useInstances, this._scene.getEngine().currentRenderPassId)) {
        return false;
      }
    } else {
      const subMeshEffect = subMesh._getDrawWrapper(void 0, true);
      let effect = subMeshEffect.effect;
      let cachedDefines = subMeshEffect.defines;
      const attribs = [VertexBuffer.PositionKind];
      const mesh = subMesh.getMesh();
      let useNormal = false;
      let uv1 = false;
      let uv2 = false;
      const color = false;
      if (this.normalBias && mesh.isVerticesDataPresent(VertexBuffer.NormalKind)) {
        attribs.push(VertexBuffer.NormalKind);
        defines.push("#define NORMAL");
        useNormal = true;
        if (mesh.nonUniformScaling) {
          defines.push("#define NONUNIFORMSCALING");
        }
      }
      const needAlphaTesting = material.needAlphaTestingForMesh(mesh);
      if (needAlphaTesting || material.needAlphaBlendingForMesh(mesh)) {
        if (this.useOpacityTextureForTransparentShadow) {
          this._opacityTexture = material.opacityTexture;
        } else {
          this._opacityTexture = material.getAlphaTestTexture();
        }
        if (this._opacityTexture) {
          if (!this._opacityTexture.isReady()) {
            return false;
          }
          const alphaCutOff = material.alphaCutOff ?? ShadowGenerator.DEFAULT_ALPHA_CUTOFF;
          defines.push("#define ALPHATEXTURE");
          if (needAlphaTesting) {
            defines.push(`#define ALPHATESTVALUE ${alphaCutOff}${alphaCutOff % 1 === 0 ? "." : ""}`);
          }
          if (mesh.isVerticesDataPresent(VertexBuffer.UVKind)) {
            attribs.push(VertexBuffer.UVKind);
            defines.push("#define UV1");
            uv1 = true;
          }
          if (mesh.isVerticesDataPresent(VertexBuffer.UV2Kind)) {
            if (this._opacityTexture.coordinatesIndex === 1) {
              attribs.push(VertexBuffer.UV2Kind);
              defines.push("#define UV2");
              uv2 = true;
            }
          }
        }
      }
      const fallbacks = new EffectFallbacks();
      if (mesh.useBones && mesh.computeBonesUsingShaders && mesh.skeleton) {
        attribs.push(VertexBuffer.MatricesIndicesKind);
        attribs.push(VertexBuffer.MatricesWeightsKind);
        if (mesh.numBoneInfluencers > 4) {
          attribs.push(VertexBuffer.MatricesIndicesExtraKind);
          attribs.push(VertexBuffer.MatricesWeightsExtraKind);
        }
        const skeleton = mesh.skeleton;
        defines.push("#define NUM_BONE_INFLUENCERS " + mesh.numBoneInfluencers);
        if (mesh.numBoneInfluencers > 0) {
          fallbacks.addCPUSkinningFallback(0, mesh);
        }
        if (skeleton.isUsingTextureForMatrices) {
          defines.push("#define BONETEXTURE");
        } else {
          defines.push("#define BonesPerMesh " + (skeleton.bones.length + 1));
        }
      } else {
        defines.push("#define NUM_BONE_INFLUENCERS 0");
      }
      const numMorphInfluencers = mesh.morphTargetManager ? PrepareDefinesAndAttributesForMorphTargets(
        mesh.morphTargetManager,
        defines,
        attribs,
        mesh,
        true,
        // usePositionMorph
        useNormal,
        // useNormalMorph
        false,
        // useTangentMorph
        uv1,
        // useUVMorph
        uv2,
        // useUV2Morph
        color
        // useColorMorph
      ) : 0;
      PrepareStringDefinesForClipPlanes(material, this._scene, defines);
      if (useInstances) {
        defines.push("#define INSTANCES");
        PushAttributesForInstances(attribs);
        if (subMesh.getRenderingMesh().hasThinInstances) {
          defines.push("#define THIN_INSTANCES");
        }
      }
      if (this.customShaderOptions) {
        if (this.customShaderOptions.defines) {
          for (const define of this.customShaderOptions.defines) {
            if (defines.indexOf(define) === -1) {
              defines.push(define);
            }
          }
        }
      }
      const bvaManager = mesh.bakedVertexAnimationManager;
      if (bvaManager && bvaManager.isEnabled) {
        defines.push("#define BAKED_VERTEX_ANIMATION_TEXTURE");
        if (useInstances) {
          attribs.push("bakedVertexAnimationSettingsInstanced");
        }
      }
      const join = defines.join("\n");
      if (cachedDefines !== join) {
        cachedDefines = join;
        let shaderName = "shadowMap";
        const uniforms = [
          "world",
          "mBones",
          "viewProjection",
          "diffuseMatrix",
          "lightDataSM",
          "depthValuesSM",
          "biasAndScaleSM",
          "morphTargetInfluences",
          "morphTargetCount",
          "boneTextureInfo",
          "softTransparentShadowSM",
          "morphTargetTextureInfo",
          "morphTargetTextureIndices",
          "bakedVertexAnimationSettings",
          "bakedVertexAnimationTextureSizeInverted",
          "bakedVertexAnimationTime",
          "bakedVertexAnimationTexture"
        ];
        const samplers = ["diffuseSampler", "boneSampler", "morphTargets", "bakedVertexAnimationTexture"];
        const uniformBuffers = ["Scene", "Mesh"];
        AddClipPlaneUniforms(uniforms);
        if (this.customShaderOptions) {
          shaderName = this.customShaderOptions.shaderName;
          if (this.customShaderOptions.attributes) {
            for (const attrib of this.customShaderOptions.attributes) {
              if (attribs.indexOf(attrib) === -1) {
                attribs.push(attrib);
              }
            }
          }
          if (this.customShaderOptions.uniforms) {
            for (const uniform of this.customShaderOptions.uniforms) {
              if (uniforms.indexOf(uniform) === -1) {
                uniforms.push(uniform);
              }
            }
          }
          if (this.customShaderOptions.samplers) {
            for (const sampler of this.customShaderOptions.samplers) {
              if (samplers.indexOf(sampler) === -1) {
                samplers.push(sampler);
              }
            }
          }
        }
        const engine = this._scene.getEngine();
        effect = engine.createEffect(shaderName, {
          attributes: attribs,
          uniformsNames: uniforms,
          uniformBuffersNames: uniformBuffers,
          samplers,
          defines: join,
          fallbacks,
          onCompiled: null,
          onError: null,
          indexParameters: { maxSimultaneousMorphTargets: numMorphInfluencers },
          shaderLanguage: this._shaderLanguage
        }, engine);
        subMeshEffect.setEffect(effect, cachedDefines);
      }
      if (!effect.isReady()) {
        return false;
      }
    }
    if (this.useBlurExponentialShadowMap || this.useBlurCloseExponentialShadowMap) {
      if (!this._blurPostProcesses || !this._blurPostProcesses.length) {
        this._initializeBlurRTTAndPostProcesses();
      }
    }
    if (this._kernelBlurXPostprocess && !this._kernelBlurXPostprocess.isReady()) {
      return false;
    }
    if (this._kernelBlurYPostprocess && !this._kernelBlurYPostprocess.isReady()) {
      return false;
    }
    if (this._boxBlurPostprocess && !this._boxBlurPostprocess.isReady()) {
      return false;
    }
    return true;
  }
  /**
   * Prepare all the defines in a material relying on a shadow map at the specified light index.
   * @param defines Defines of the material we want to update
   * @param lightIndex Index of the light in the enabled light list of the material
   */
  prepareDefines(defines, lightIndex) {
    const scene = this._scene;
    const light = this._light;
    if (!scene.shadowsEnabled || !light.shadowEnabled) {
      return;
    }
    defines["SHADOW" + lightIndex] = true;
    if (this.useContactHardeningShadow) {
      defines["SHADOWPCSS" + lightIndex] = true;
      if (this._filteringQuality === ShadowGenerator.QUALITY_LOW) {
        defines["SHADOWLOWQUALITY" + lightIndex] = true;
      } else if (this._filteringQuality === ShadowGenerator.QUALITY_MEDIUM) {
        defines["SHADOWMEDIUMQUALITY" + lightIndex] = true;
      }
    } else if (this.usePercentageCloserFiltering) {
      defines["SHADOWPCF" + lightIndex] = true;
      if (this._filteringQuality === ShadowGenerator.QUALITY_LOW) {
        defines["SHADOWLOWQUALITY" + lightIndex] = true;
      } else if (this._filteringQuality === ShadowGenerator.QUALITY_MEDIUM) {
        defines["SHADOWMEDIUMQUALITY" + lightIndex] = true;
      }
    } else if (this.usePoissonSampling) {
      defines["SHADOWPOISSON" + lightIndex] = true;
    } else if (this.useExponentialShadowMap || this.useBlurExponentialShadowMap) {
      defines["SHADOWESM" + lightIndex] = true;
    } else if (this.useCloseExponentialShadowMap || this.useBlurCloseExponentialShadowMap) {
      defines["SHADOWCLOSEESM" + lightIndex] = true;
    }
    if (light.needCube()) {
      defines["SHADOWCUBE" + lightIndex] = true;
    }
  }
  /**
   * Binds the shadow related information inside of an effect (information like near, far, darkness...
   * defined in the generator but impacting the effect).
   * @param lightIndex Index of the light in the enabled light list of the material owning the effect
   * @param effect The effect we are binding the information for
   */
  bindShadowLight(lightIndex, effect) {
    const light = this._light;
    const scene = this._scene;
    if (!scene.shadowsEnabled || !light.shadowEnabled) {
      return;
    }
    const camera = this._getCamera();
    const shadowMap = this.getShadowMap();
    if (!shadowMap) {
      return;
    }
    if (!light.needCube()) {
      const offset = scene.floatingOriginOffset;
      const transform = this.getTransformMatrix();
      const lightMatrix = scene.floatingOriginMode ? GetFullOffsetViewProjectionToRef(offset, this._viewMatrix, this._projectionMatrix, TmpVectors.Matrix[0]) : transform;
      effect.setMatrix("lightMatrix" + lightIndex, lightMatrix);
    }
    const shadowMapForRendering = this.getShadowMapForRendering();
    if (this._filter === ShadowGenerator.FILTER_PCF) {
      effect.setDepthStencilTexture("shadowTexture" + lightIndex, shadowMapForRendering);
      light._uniformBuffer.updateFloat4("shadowsInfo", this.getDarkness(), shadowMap.getSize().width, 1 / shadowMap.getSize().width, this.frustumEdgeFalloff, lightIndex);
    } else if (this._filter === ShadowGenerator.FILTER_PCSS) {
      effect.setDepthStencilTexture("shadowTexture" + lightIndex, shadowMapForRendering);
      effect.setTexture("depthTexture" + lightIndex, shadowMapForRendering);
      light._uniformBuffer.updateFloat4("shadowsInfo", this.getDarkness(), 1 / shadowMap.getSize().width, this._contactHardeningLightSizeUVRatio * shadowMap.getSize().width, this.frustumEdgeFalloff, lightIndex);
    } else {
      effect.setTexture("shadowTexture" + lightIndex, shadowMapForRendering);
      light._uniformBuffer.updateFloat4("shadowsInfo", this.getDarkness(), this.blurScale / shadowMap.getSize().width, this.depthScale, this.frustumEdgeFalloff, lightIndex);
    }
    light._uniformBuffer.updateFloat2("depthValues", this.getLight().getDepthMinZ(camera), this.getLight().getDepthMinZ(camera) + this.getLight().getDepthMaxZ(camera), lightIndex);
  }
  /**
   * Gets the view matrix used to render the shadow map.
   */
  get viewMatrix() {
    return this._viewMatrix;
  }
  /**
   * Gets the projection matrix used to render the shadow map.
   */
  get projectionMatrix() {
    return this._projectionMatrix;
  }
  /**
   * Gets the transformation matrix used to project the meshes into the map from the light point of view.
   * (eq to shadow projection matrix * light transform matrix)
   * @returns The transform matrix used to create the shadow map
   */
  getTransformMatrix() {
    const scene = this._scene;
    if (this._currentRenderId === scene.getRenderId() && this._currentFaceIndexCache === this._currentFaceIndex) {
      return this._transformMatrix;
    }
    this._currentRenderId = scene.getRenderId();
    this._currentFaceIndexCache = this._currentFaceIndex;
    let lightPosition = this._light.position;
    if (this._light.computeTransformedInformation()) {
      lightPosition = this._light.transformedPosition;
    }
    Vector3.NormalizeToRef(this._light.getShadowDirection(this._currentFaceIndex), this._lightDirection);
    if (Math.abs(Vector3.Dot(this._lightDirection, Vector3.Up())) === 1) {
      this._lightDirection.z = 1e-13;
    }
    if (this._light.needProjectionMatrixCompute() || !this._cachedPosition || !this._cachedDirection || !lightPosition.equals(this._cachedPosition) || !this._lightDirection.equals(this._cachedDirection)) {
      this._cachedPosition.copyFrom(lightPosition);
      this._cachedDirection.copyFrom(this._lightDirection);
      Matrix.LookAtLHToRef(lightPosition, lightPosition.add(this._lightDirection), Vector3.Up(), this._viewMatrix);
      const shadowMap = this.getShadowMap();
      if (shadowMap) {
        const renderList = shadowMap.renderList;
        if (renderList) {
          this._light.setShadowProjectionMatrix(this._projectionMatrix, this._viewMatrix, renderList);
        }
      }
      this._viewMatrix.multiplyToRef(this._projectionMatrix, this._transformMatrix);
    }
    return this._transformMatrix;
  }
  /**
   * Recreates the shadow map dependencies like RTT and post processes. This can be used during the switch between
   * Cube and 2D textures for instance.
   */
  recreateShadowMap() {
    const shadowMap = this._shadowMap;
    if (!shadowMap) {
      return;
    }
    const renderList = shadowMap.renderList;
    this._disposeRTTandPostProcesses();
    this._initializeGenerator();
    this.filter = this._filter;
    this._applyFilterValues();
    if (renderList) {
      if (!this._shadowMap.renderList) {
        this._shadowMap.renderList = [];
      }
      for (const mesh of renderList) {
        this._shadowMap.renderList.push(mesh);
      }
    } else {
      this._shadowMap.renderList = null;
    }
  }
  _disposeBlurPostProcesses() {
    if (this._shadowMap2) {
      this._shadowMap2.dispose();
      this._shadowMap2 = null;
    }
    if (this._boxBlurPostprocess) {
      this._boxBlurPostprocess.dispose();
      this._boxBlurPostprocess = null;
    }
    if (this._kernelBlurXPostprocess) {
      this._kernelBlurXPostprocess.dispose();
      this._kernelBlurXPostprocess = null;
    }
    if (this._kernelBlurYPostprocess) {
      this._kernelBlurYPostprocess.dispose();
      this._kernelBlurYPostprocess = null;
    }
    this._blurPostProcesses = [];
  }
  _disposeRTTandPostProcesses() {
    if (this._shadowMap) {
      this._shadowMap.dispose();
      this._shadowMap = null;
    }
    this._disposeBlurPostProcesses();
  }
  _disposeSceneUBOs() {
    if (this._sceneUBOs) {
      for (const ubo of this._sceneUBOs) {
        ubo.dispose();
      }
      this._sceneUBOs = [];
    }
  }
  /**
   * Disposes the ShadowGenerator.
   * @param clearObservables Defines whether to clear the observables or not (true by default).
   * Returns nothing.
   */
  dispose(clearObservables = true) {
    this._disposeRTTandPostProcesses();
    this._disposeSceneUBOs();
    if (this._light) {
      if (this._light._shadowGenerators) {
        const iterator = this._light._shadowGenerators.entries();
        for (let entry = iterator.next(); entry.done !== true; entry = iterator.next()) {
          const [camera, shadowGenerator] = entry.value;
          if (shadowGenerator === this) {
            this._light._shadowGenerators.delete(camera);
          }
        }
        if (this._light._shadowGenerators.size === 0) {
          this._light._shadowGenerators = null;
        }
      }
      this._light._markMeshesAsLightDirty();
    }
    if (clearObservables) {
      this.onBeforeShadowMapRenderMeshObservable.clear();
      this.onBeforeShadowMapRenderObservable.clear();
      this.onAfterShadowMapRenderMeshObservable.clear();
      this.onAfterShadowMapRenderObservable.clear();
    }
  }
  /**
   * Serializes the shadow generator setup to a json object.
   * @returns The serialized JSON object
   */
  serialize() {
    const serializationObject = {};
    const shadowMap = this.getShadowMap();
    if (!shadowMap) {
      return serializationObject;
    }
    serializationObject.className = this.getClassName();
    serializationObject.lightId = this._light.id;
    serializationObject.cameraId = this._camera?.id;
    serializationObject.id = this.id;
    serializationObject.mapSize = shadowMap.getRenderSize();
    serializationObject.forceBackFacesOnly = this.forceBackFacesOnly;
    serializationObject.darkness = this.getDarkness();
    serializationObject.transparencyShadow = this._transparencyShadow;
    serializationObject.frustumEdgeFalloff = this.frustumEdgeFalloff;
    serializationObject.bias = this.bias;
    serializationObject.normalBias = this.normalBias;
    serializationObject.usePercentageCloserFiltering = this.usePercentageCloserFiltering;
    serializationObject.useContactHardeningShadow = this.useContactHardeningShadow;
    serializationObject.contactHardeningLightSizeUVRatio = this.contactHardeningLightSizeUVRatio;
    serializationObject.filteringQuality = this.filteringQuality;
    serializationObject.useExponentialShadowMap = this.useExponentialShadowMap;
    serializationObject.useBlurExponentialShadowMap = this.useBlurExponentialShadowMap;
    serializationObject.useCloseExponentialShadowMap = this.useCloseExponentialShadowMap;
    serializationObject.useBlurCloseExponentialShadowMap = this.useBlurCloseExponentialShadowMap;
    serializationObject.usePoissonSampling = this.usePoissonSampling;
    serializationObject.depthScale = this.depthScale;
    serializationObject.blurBoxOffset = this.blurBoxOffset;
    serializationObject.blurKernel = this.blurKernel;
    serializationObject.blurScale = this.blurScale;
    serializationObject.useKernelBlur = this.useKernelBlur;
    serializationObject.renderList = [];
    if (shadowMap.renderList) {
      for (let meshIndex = 0; meshIndex < shadowMap.renderList.length; meshIndex++) {
        const mesh = shadowMap.renderList[meshIndex];
        serializationObject.renderList.push(mesh.id);
      }
    }
    return serializationObject;
  }
  /**
   * Parses a serialized ShadowGenerator and returns a new ShadowGenerator.
   * @param parsedShadowGenerator The JSON object to parse
   * @param scene The scene to create the shadow map for
   * @param constr A function that builds a shadow generator or undefined to create an instance of the default shadow generator
   * @returns The parsed shadow generator
   */
  static Parse(parsedShadowGenerator, scene, constr) {
    const light = scene.getLightById(parsedShadowGenerator.lightId);
    const camera = parsedShadowGenerator.cameraId !== void 0 ? scene.getCameraById(parsedShadowGenerator.cameraId) : null;
    const shadowGenerator = constr ? constr(parsedShadowGenerator.mapSize, light, camera) : new ShadowGenerator(parsedShadowGenerator.mapSize, light, void 0, camera);
    const shadowMap = shadowGenerator.getShadowMap();
    if (parsedShadowGenerator.renderList.length && shadowMap) {
      const renderSet = new Set(parsedShadowGenerator.renderList);
      let renderList = shadowMap.renderList;
      if (!renderList) {
        renderList = shadowMap.renderList = [];
      }
      const meshes = scene.meshes;
      for (const mesh of meshes) {
        if (renderSet.has(mesh.id)) {
          renderList.push(mesh);
        }
      }
    }
    if (parsedShadowGenerator.id !== void 0) {
      shadowGenerator.id = parsedShadowGenerator.id;
    }
    shadowGenerator.forceBackFacesOnly = !!parsedShadowGenerator.forceBackFacesOnly;
    if (parsedShadowGenerator.darkness !== void 0) {
      shadowGenerator.setDarkness(parsedShadowGenerator.darkness);
    }
    if (parsedShadowGenerator.transparencyShadow) {
      shadowGenerator.setTransparencyShadow(true);
    }
    if (parsedShadowGenerator.frustumEdgeFalloff !== void 0) {
      shadowGenerator.frustumEdgeFalloff = parsedShadowGenerator.frustumEdgeFalloff;
    }
    if (parsedShadowGenerator.bias !== void 0) {
      shadowGenerator.bias = parsedShadowGenerator.bias;
    }
    if (parsedShadowGenerator.normalBias !== void 0) {
      shadowGenerator.normalBias = parsedShadowGenerator.normalBias;
    }
    if (parsedShadowGenerator.usePercentageCloserFiltering) {
      shadowGenerator.usePercentageCloserFiltering = true;
    } else if (parsedShadowGenerator.useContactHardeningShadow) {
      shadowGenerator.useContactHardeningShadow = true;
    } else if (parsedShadowGenerator.usePoissonSampling) {
      shadowGenerator.usePoissonSampling = true;
    } else if (parsedShadowGenerator.useExponentialShadowMap) {
      shadowGenerator.useExponentialShadowMap = true;
    } else if (parsedShadowGenerator.useBlurExponentialShadowMap) {
      shadowGenerator.useBlurExponentialShadowMap = true;
    } else if (parsedShadowGenerator.useCloseExponentialShadowMap) {
      shadowGenerator.useCloseExponentialShadowMap = true;
    } else if (parsedShadowGenerator.useBlurCloseExponentialShadowMap) {
      shadowGenerator.useBlurCloseExponentialShadowMap = true;
    } else if (parsedShadowGenerator.useVarianceShadowMap) {
      shadowGenerator.useExponentialShadowMap = true;
    } else if (parsedShadowGenerator.useBlurVarianceShadowMap) {
      shadowGenerator.useBlurExponentialShadowMap = true;
    }
    if (parsedShadowGenerator.contactHardeningLightSizeUVRatio !== void 0) {
      shadowGenerator.contactHardeningLightSizeUVRatio = parsedShadowGenerator.contactHardeningLightSizeUVRatio;
    }
    if (parsedShadowGenerator.filteringQuality !== void 0) {
      shadowGenerator.filteringQuality = parsedShadowGenerator.filteringQuality;
    }
    if (parsedShadowGenerator.depthScale) {
      shadowGenerator.depthScale = parsedShadowGenerator.depthScale;
    }
    if (parsedShadowGenerator.blurScale) {
      shadowGenerator.blurScale = parsedShadowGenerator.blurScale;
    }
    if (parsedShadowGenerator.blurBoxOffset) {
      shadowGenerator.blurBoxOffset = parsedShadowGenerator.blurBoxOffset;
    }
    if (parsedShadowGenerator.useKernelBlur) {
      shadowGenerator.useKernelBlur = parsedShadowGenerator.useKernelBlur;
    }
    if (parsedShadowGenerator.blurKernel) {
      shadowGenerator.blurKernel = parsedShadowGenerator.blurKernel;
    }
    return shadowGenerator;
  }
}
ShadowGenerator.CLASSNAME = "ShadowGenerator";
ShadowGenerator.ForceGLSL = false;
ShadowGenerator.FILTER_NONE = 0;
ShadowGenerator.FILTER_EXPONENTIALSHADOWMAP = 1;
ShadowGenerator.FILTER_POISSONSAMPLING = 2;
ShadowGenerator.FILTER_BLUREXPONENTIALSHADOWMAP = 3;
ShadowGenerator.FILTER_CLOSEEXPONENTIALSHADOWMAP = 4;
ShadowGenerator.FILTER_BLURCLOSEEXPONENTIALSHADOWMAP = 5;
ShadowGenerator.FILTER_PCF = 6;
ShadowGenerator.FILTER_PCSS = 7;
ShadowGenerator.QUALITY_HIGH = 0;
ShadowGenerator.QUALITY_MEDIUM = 1;
ShadowGenerator.QUALITY_LOW = 2;
ShadowGenerator.DEFAULT_ALPHA_CUTOFF = 0.5;
ShadowGenerator._SceneComponentInitialization = (_) => {
  throw _WarnImport("ShadowGeneratorSceneComponent");
};
ShadowGenerator._CascadedShadowGeneratorParser = null;
export {
  BlurPostProcess as B,
  LoadOrder as L,
  PhysicsWorld as P,
  RegisterBlurPostProcess as R,
  SMALL_ENV_CATEGORIES as S,
  ThinBlurPostProcess as T,
  envShadowSector as a,
  bySquare as b,
  ShadowGenerator as c,
  createPropNode as d,
  envShadowSets as e,
  PropShotShapes as f,
  propShotFiles as g,
  envColliderDesc as h,
  initPhysics as i,
  smallCasts as j,
  SMALL_REACH_IN as k,
  loadEnvModel as l,
  castsInLayer as m,
  castsAtDepth as n,
  shadowReach as o,
  partMesh as p,
  disposePropNode as q,
  orientProp as r,
  simProfile as s,
  useLoadOrder as u
};

import { isLight, lightLimit } from '../lightSquares.ts';
import type { Scene } from '@babylonjs/core/scene';
import { ifChanged } from './atRest.ts';
import { MadeDoors, type LeafModels } from './madeDoorVisuals.ts';
import type { LastingFx, LastingPlace } from './lastingFx.ts';
import { LIGHT_AREA_KEY, areaPlace, gravityLift } from './areaFx.ts';
import { TRAP_RING_AT, ringPlace } from './fireFx.ts';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { perfOn } from './perfSwitches.ts';
import { tellTriangles } from './sideCopies.ts';
import type { CharacterLibrary, Clip } from '../content/characters.ts';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/core/Rendering/edgesRenderer';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { Material } from '@babylonjs/core/Materials/material';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import '@babylonjs/core/Lights/Clustered/clusteredLightingSceneComponent';
import { dropLamps, hangStill, makeLightContainer, maskRows } from './clusteredLights.ts';
import { FIRE_LIGHTS_MAX } from './patchFire.ts';
import { ROOM_LIGHTS_EVENT, roomLightsOn } from './roomLights.ts';
import {
  LIGHT_FLASH,
  LIGHT_ON,
  boxQuat,
  carriedTransform,
  dynamicBlockIds,
  lightBlinkOf,
  logicTargets,
  quatRotate,
  type MapDocument,
  type MoverEntity,
  type Movers,
  BUTTON,
  DESTRUCTIBLE_SPECS,
  rosterSize,
  mapLiquids,
  GLASS,
  DOOR,
  doorHeight,
  doorMake,
  doorMotion,
  doorWidth,
  ELECTRIC_FENCE,
  TRAP_ACTIVE,
  TRAP_ENABLED,
  TRAP_SPECS,
  TRAP_SPENT,
  TRAP_WARNING,
  type AirplaneEntity,
  type LightEntity,
  type Liquid,
  type MapEntity,
  cablePoint,
  mapZiplines,
  buildMapGeometry,
  fixtureGap,
  type WorldBox,
  type Vec3,
  BODY_SIZES,
  getLook,
  type FigurePose,
  TARGET_PARTS,
  isPhysicalBarrel,
  riverLines,
} from '@tiletrigger/shared';
import { BT_COLORS, createBombsiteModel, createFlagBase, createFlagModel, createHillModel, createSectorModel, createTargetModel } from './flagVisuals.ts';
import { buildFence } from '../borderVisuals.ts';
import { GLASS_MIDDLE, GlassVisuals, glassMaterial } from './glassVisuals.ts';
import { WaterVisuals } from './waterVisuals.ts';
import { rayBoxLocalHit, type LocalHit } from './blockHoles.ts';
import { loadGraphicsQuality } from './atmosphere.ts';
import { SAFE_LIGHT, blinkLevel, ease, reduceFlashing } from './reduceFlashing.ts';
import { FIXTURE_FX, PAD_FX_RANGE, PAD_MOTION, PORTAL_FX_RANGE, PORTAL_GATE, PORTAL_WHITE_CALM, fixtureLevel, padChevrons, padRings, portalBlink, portalCover, portalEffect, portalPlace } from './fixtureFx.ts';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';

/** How each liquid looks: colour, glow, surface and depth opacity, shine and how fast it flows. */
export const LIQUID_LOOKS: Record<Liquid, { color: string; glow: number; alpha: number; depthAlpha: number; shine: number; flow: number }> = {
  water: { color: '#3f8fb0', glow: 0.08, alpha: 0.62, depthAlpha: 0.28, shine: 0.8, flow: 0.02 },
  swamp: { color: '#5a6a32', glow: 0.05, alpha: 0.88, depthAlpha: 0.55, shine: 0.25, flow: 0.006 },
  acid: { color: '#8aff3a', glow: 0.45, alpha: 0.78, depthAlpha: 0.4, shine: 0.5, flow: 0.015 },
  lava: { color: '#ff5a1a', glow: 1, alpha: 0.97, depthAlpha: 0.85, shine: 0.2, flow: 0.01 },
};

/**
 * Procedural models for scenario entities: doors, buttons, crates, barrels,
 * breakable walls, traps and (editor only) zones. Built from simple shapes in
 * code, like the map materials, and shared by the game and MapMaker so both
 * show the same thing. `apply` animates them from replicated state.
 */

type Kind = Exclude<MapEntity['kind'], 'spawn' | 'pickup' | 'prop' | 'mount'>;
export const SCENARIO_KINDS: readonly Kind[] = ['door', 'button', 'destructible', 'zone', 'trap', 'pad', 'block', 'water', 'flag', 'hill', 'ladder', 'bombsite', 'hostage', 'rescue', 'light', 'mover', 'portal', 'zipline', 'sector', 'objective', 'figure', 'target', 'prize'];

/**
 * Place an entity's visual root: at its position, turned to its facing.
 * Tilted blocks turn about their centre (as in physics), so the root (at the
 * base) is offset to match; movers draw their route in world offsets, unturned.
 */
export function placeScenarioNode(node: TransformNode, e: MapEntity): void {
  node.position.set(e.position[0], e.position[1], e.position[2]);
  if (e.kind === 'block' && (e.pitch || e.roll)) {
    const q = boxQuat(e.yaw, e.pitch, e.roll);
    const h = e.size[1] / 2;
    const [ox, oy, oz] = quatRotate(q, 0, h, 0);
    node.position.set(e.position[0] - ox, e.position[1] + h - oy, e.position[2] - oz);
    node.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
  } else if ('yaw' in e && e.kind !== 'mover') {
    node.rotationQuaternion = null;
    node.rotation.y = e.yaw;
  }
}
/** The clip each Figure pose plays, looped (FIGURE_POSES). */
const FIGURE_POSE_CLIPS: Record<FigurePose, Clip> = { stand: 'idle', cheer: 'cheer', dance: 'dance', crouch: 'crouch_idle' };

/** How far a knocked-down Practice Target lies back (radians; a little short of flat, so it reads as down from the line). */
const TARGET_DOWN = 1.35;

/** Scenario kinds whose visual never changes once built when it has no `update` (merged in the game: mergeStill). */
const STILL_KINDS: ReadonlySet<string> = new Set(['ladder', 'pad', 'bombsite', 'rescue', 'zipline']);
/** Static decorations are merged per square of this many metres. */
const STILL_SECTOR = 64;

export const isScenarioEntity = (e: MapEntity): e is Extract<MapEntity, { kind: Kind }> => (SCENARIO_KINDS as readonly string[]).includes(e.kind);

interface Visual {
  root: TransformNode;
  /** Animate from replicated state [a, b] (see ScenarioSnapshot) and wall-clock time. */
  update?: (a: number, b: number, now: number, dt: number, index: number) => void;
  /** A destructible in the game: its meshes become GPU thin instances shared with every other one (see batchDestructibles). */
  batch?: { base: string };
  /** A Practice Target took a round (ScenarioVisuals.targetHit): it rocks on its hinge. */
  hit?: (zone: number) => void;
  /** A physics barrel (sim/barrels.ts): half its height (its root is its base, its pose its middle). */
  barrel?: number;
  /** A batched physics barrel's parts follow a pose (its middle and turn), or go back where placed (null). */
  pose?: (pos: Vec3 | null, rot?: Quaternion) => void;
}

/** One shape and material that destructibles share: every copy is a thin instance of `mesh`. */
interface DestructibleBatch {
  mesh: Mesh;
  matrices: Float32Array;
  /** Per-instance colour (bodies only: they darken with damage). */
  colors: Float32Array | null;
}

export interface VisualOptions {
  /** MapMaker view: zones are drawn, traps show their danger area, nothing animates. */
  editor?: boolean;
}

/**
 * A river's own colour on Low, whose plain surface is lit all over and streaked with white: darker, so it reads as deep as
 * the same colour does in the drawn water of Medium and High.
 */
export function plainRiverColor(tint: string): string {
  return Color3.FromHexString(tint).scale(0.6).toHexString().toLowerCase();
}

export class ScenarioVisuals {
  /** Pack effects that last (a flame trap's fire: content/vfx.json map.lasting `fire.trap`), set by the game view. */
  lasting: LastingFx | null = null;
  private readonly visuals = new Map<number, Visual>();
  /** The visuals that animate from a state (index, visual), gathered on the first apply after a build: apply walks only these. */
  private animated: { i: number; v: Visual }[] | null = null;
  /** Jump pads in the game (their meshes are merged; game/fixtureFx.ts): where each stands and its lift's level now. */
  private pads: { id: string; at: { x: number; y: number; z: number }; level: number; world: Matrix }[] = [];
  /** Jump pads' motion (fixtureFx.ts padChevrons, padRings): every pad's gliding chevrons and rising rings, two thin-instanced meshes. */
  private padMotion: { chev: Mesh; ring: Mesh; chevBuf: Float32Array; ringBuf: Float32Array } | null = null;
  private readonly mats = new Map<string, StandardMaterial>();
  private last = performance.now();

  constructor(
    private readonly scene: Scene,
    private readonly opts: VisualOptions = {},
  ) {
    this.glass = new GlassVisuals(scene);
    this.madeDoors = new MadeDoors(scene);
    // MapMaker shows the medium look (no mirror, no extra depth pass).
    this.liquids = new WaterVisuals(scene, opts.editor ? 'medium' : loadGraphicsQuality(), !!opts.editor);
  }

  /** Liquid surfaces (water shader, lava and acid flow), splashes and ripples. */
  readonly liquids: WaterVisuals;

  /** Solid blocks the scenario drives (logic, movers, hidden at start): drawn here, not in the level mesh. */
  dynamicBlocks: ReadonlySet<string> = new Set();

  /** Every pane of glass (windows, glass blocks, Window pane destructibles), instanced; see glassVisuals.ts. */
  readonly glass: GlassVisuals;

  /** Blocks the scenario drives that a round can hole (breakable, crumbling, trapdoor, logic-driven, carried): their bodies as drawn. */
  private holeTargets: { body: Mesh; half: Vec3; material: string | null }[] = [];

  /** A block that had holes came back whole (respawned, or hidden by logic): the game view clears its holes. */
  onBlockReset: ((body: Mesh) => void) | null = null;

  /**
   * The block the scenario drives that a round from `from` stopped on at `to` (blockHoles.ts), as drawn now: its body,
   * the point and face normal in the body's frame and in the world, and its material. Null: none (the level's static
   * shapes are EffectsWorld's).
   */
  strikeBlock(from: Vec3, to: Vec3): { body: Mesh; local: LocalHit; point: Vec3; normal: Vec3; material: string | null } | null {
    let best: { body: Mesh; local: LocalHit; material: string | null } | null = null;
    for (const t of this.holeTargets) {
      if (!t.body.isEnabled() || t.body.isDisposed()) continue;
      const hit = rayBoxLocalHit(from, to, t.body.computeWorldMatrix(true), t.half);
      if (hit && (!best || hit.dist < best.local.dist)) best = { body: t.body, local: hit, material: t.material };
    }
    if (!best) return null;
    const world = best.body.getWorldMatrix();
    const p = Vector3.TransformCoordinates(best.local.point, world);
    const n = Vector3.TransformNormal(best.local.normal, world).normalize();
    return { ...best, point: { x: p.x, y: p.y, z: p.z }, normal: { x: n.x, y: n.y, z: n.z } };
  }

  /** Blocks movers carry (they follow their mover, so they can't be instanced with the static glass). */
  private carriedBlocks: ReadonlySet<string> = new Set();

  /** What light fixtures hang from (the level and the blocks that stay put; settle.ts fixtureGap). MapMaker sets it. */
  ceilings: readonly WorldBox[] = [];

  /** (Re)build visuals for every scenario entity in the list. Indices match map.entities. */
  build(entities: readonly MapEntity[], map?: MapDocument): void {
    this.clear();
    this.dynamicBlocks = map ? dynamicBlockIds(map) : new Set();
    this.ceilings = map && entities.some((e) => e.kind === 'light') ? buildMapGeometry(map) : [];
    this.lampCount = entities.filter((e) => e.kind === 'light').length;
    this.fitLightMask();
    // Lights nothing ever changes (no logic aims at them, not off or blinking at the start) share their
    // glow material, and their fixtures are merged into a few meshes below.
    const targets = map && !this.opts.editor ? logicTargets(map.logic) : null;
    this.fixedLights = new Set(targets ? entities.filter((e) => e.kind === 'light' && !targets.has(e.id) && !e.off && !e.blink).map((e) => e.id) : []);
    // Day cycle: the steady outdoor lamps (no logic aims at them) switch at dusk and dawn, so each has its own glow.
    this.dayLampIds = new Set(this.outdoorLamp ? entities.filter((e): e is LightEntity => e.kind === 'light' && this.fixedLights.has(e.id) && this.outdoorLamp!(e)).map((e) => e.id) : []);
    for (const id of this.dayLampIds) this.fixedLights.delete(id);
    this.dayLamps = [];
    const fixtures: Mesh[] = [];
    const still: Mesh[] = [];
    // Glass blocks a mover carries move with it, so they are drawn one by one (block()); every other pane is instanced.
    this.carriedBlocks = new Set(map ? map.entities.flatMap((e) => (e.kind === 'mover' ? e.blocks : [])) : []);
    if (map) this.glass.build(map, { windowsOnly: !!this.opts.editor, skip: this.carriedBlocks });
    if (map) {
      this.liquids.map = map;
      this.liquids.fx.liquids = mapLiquids(map.entities, map.terrain, map.paths);
    }
    entities.forEach((e, i) => {
      if (!isScenarioEntity(e)) return;
      const v = this.create(e, `sc_${e.id}`);
      placeScenarioNode(v.root, e);
      if (!this.opts.editor && e.kind === 'door') mergeRigidParts(v.root);
      for (const m of v.root.getChildMeshes()) m.isPickable = false;
      if (this.fixedLights.has(e.id)) for (const m of v.root.getChildMeshes()) if (m instanceof Mesh && !m.skeleton) fixtures.push(m);
      // Decorations nothing ever changes (a ladder's rails and rungs, a jump pad, a bomb site's ring): merged below.
      if (!this.opts.editor && !v.update && !v.batch && STILL_KINDS.has(e.kind)) for (const m of v.root.getChildMeshes()) if (m instanceof Mesh) still.push(m);
      this.visuals.set(i, v);
      // The lift stands on the plate, under the chevrons' tops (they show through it).
      if (e.kind === 'pad' && !this.opts.editor) this.pads.push({ id: `pad:${e.id}`, at: { x: e.position[0], y: e.position[1] + 0.13, z: e.position[2] }, level: 0, world: v.root.computeWorldMatrix(true).clone() });
    });
    if (this.pads.length) this.makePadMotion();
    this.mergeFixtures(fixtures);
    this.mergeStill(still);
    // Doors of one style are the same few merged parts at every doorway, buttons the same post and plate: each shape and
    // material one GPU instance source. (Only kinds whose updates move nodes, not these meshes: a button's cap, its own
    // material, stays a mesh.)
    if (!this.opts.editor && perfOn('doorinst')) {
      const doors: TransformNode[] = [];
      entities.forEach((e, i) => {
        const v = this.visuals.get(i);
        if ((e.kind === 'door' || e.kind === 'button') && v) doors.push(v.root);
      });
      this.partSources.push(...instanceRigidParts(doors, this.scene));
    }
    this.madeDoors.hang(this.models);
    this.batchDestructibles([...this.visuals.values()].filter((v) => v.batch));
    this.animated = null;
  }

  private batches: Mesh[] = [];

  /**
   * Destructibles are 3–6 small meshes each (a pane and its frame, a crate and
   * its bands): a map with a hundred of them was several hundred draw calls,
   * each mesh culled and drawn one by one. In the game every part of the same
   * shape and material becomes a GPU thin instance of one mesh (one draw for
   * all of them). A body darkens with damage through its instance colour; a
   * broken one's instances collapse to nothing. MapMaker keeps them as meshes.
   */
  private batchDestructibles(list: Visual[]): void {
    const groups = new Map<string, { meshes: Mesh[]; body: boolean }>();
    const owner = new Map<Mesh, Visual>();
    for (const v of list) {
      v.root.computeWorldMatrix(true);
      for (const m of v.root.getChildMeshes(false)) {
        if (!(m instanceof Mesh) || !m.material) continue;
        const body = m.name.endsWith('_body');
        const pos = m.getVerticesData('position');
        if (!pos) continue;
        // Same shape: same vertices (each part is built from its own box or cylinder).
        let h = pos.length;
        for (let k = 0; k < pos.length; k++) h = (Math.imul(h, 31) + Math.round(pos[k]! * 1000)) | 0;
        const key = `${m.material.uniqueId}|${body ? 1 : 0}|${pos.length}|${h}`;
        let g = groups.get(key);
        if (!g) groups.set(key, (g = { meshes: [], body }));
        g.meshes.push(m);
        owner.set(m, v);
      }
    }
    const slots = new Map<Visual, { batch: DestructibleBatch; index: number; body: boolean; matrix: Float32Array }[]>();
    for (const [key, g] of groups) {
      const first = g.meshes[0]!;
      const mesh = first.clone(`sc_destructibles_${this.batches.length}`, null, true, false)!;
      mesh.parent = null;
      mesh.position.setAll(0);
      mesh.rotationQuaternion = null;
      mesh.rotation.setAll(0);
      mesh.scaling.setAll(1);
      mesh.isPickable = false;
      const n = g.meshes.length;
      const batch: DestructibleBatch = { mesh, matrices: new Float32Array(n * 16), colors: g.body ? new Float32Array(n * 4).fill(1) : null };
      g.meshes.forEach((m, i) => {
        const w = m.computeWorldMatrix(true);
        w.copyToArray(batch.matrices, i * 16);
        const v = owner.get(m)!;
        let list = slots.get(v);
        if (!list) slots.set(v, (list = []));
        list.push({ batch, index: i, body: g.body, matrix: batch.matrices.slice(i * 16, i * 16 + 16) });
      });
      mesh.thinInstanceSetBuffer('matrix', batch.matrices, 16, false);
      if (batch.colors) mesh.thinInstanceSetBuffer('color', batch.colors, 4, false);
      mesh.thinInstanceRefreshBoundingInfo(false);
      mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
      mesh.metadata = { key };
      this.batches.push(mesh);
    }
    for (const m of owner.keys()) m.dispose(false, false);
    const zero = new Float32Array(16);
    for (const [v, parts] of slots) {
      let last = 100;
      const dirty = new Set<DestructibleBatch>();
      // Where each part is drawn while whole: where it was placed, or where its physics barrel's pose puts it.
      const now = parts.map((p) => p.matrix);
      if (v.barrel !== undefined) {
        // Each part in the barrel's own frame (its root: the base), so a pose can carry it.
        const rootInv = v.root.getWorldMatrix().clone().invert();
        const local = parts.map((p) => Matrix.FromArray(p.matrix).multiply(rootInv));
        const world = new Matrix();
        const out = new Matrix();
        const half = v.barrel;
        for (const p of parts) p.batch.mesh.alwaysSelectAsActiveMesh = true;
        v.pose = (pos, rot) => {
          if (!pos || !rot) parts.forEach((p, k) => (now[k] = p.matrix));
          else {
            const up = new Vector3(0, half, 0).applyRotationQuaternion(rot);
            Matrix.ComposeToRef(Vector3.OneReadOnly, rot, new Vector3(pos.x - up.x, pos.y - up.y, pos.z - up.z), world);
            parts.forEach((p, k) => {
              local[k]!.multiplyToRef(world, out);
              const m = (now[k] = now[k] === p.matrix ? new Float32Array(16) : now[k]!);
              out.copyToArray(m);
            });
          }
          if (last <= 0) return;
          parts.forEach((p, k) => {
            p.batch.matrices.set(now[k]!, p.index * 16);
            dirty.add(p.batch);
          });
          for (const b of dirty) b.mesh.thinInstanceBufferUpdated('matrix');
          dirty.clear();
        };
      }
      v.update = (health) => {
        if (health === last) return;
        const was = last;
        last = health;
        const shade = 0.45 + 0.55 * (health / 100);
        for (const [k, p] of parts.entries()) {
          if ((health > 0) !== (was > 0)) {
            p.batch.matrices.set(health > 0 ? now[k]! : zero, p.index * 16);
            dirty.add(p.batch);
          }
          if (p.body && p.batch.colors) {
            // The body's own colour times this (diffuse only, as the per-pane material did before).
            p.batch.colors.set([shade, shade, shade, 1], p.index * 4);
            dirty.add(p.batch);
          }
        }
        for (const b of dirty) {
          b.mesh.thinInstanceBufferUpdated('matrix');
          if (b.colors) b.mesh.thinInstanceBufferUpdated('color');
        }
        dirty.clear();
      };
    }
  }

  /** Where the leaves of doors made of parts come from: the view's model library, set before `build` (null: plain leaves). */
  models: LeafModels | null = null;
  private readonly madeDoors: MadeDoors;
  /** Which side a door opened to (ScenarioState.doorSide), from the latest `apply`. */
  private doors: { doorSide(index: number): 1 | -1 } | null = null;

  /** The doors' shared part shapes (instanceRigidParts), parked out of sight: their instances draw. */
  private partSources: Mesh[] = [];

  /** Lights nothing changes (see build). */
  private fixedLights = new Set<string>();
  private merged: Mesh[] = [];

  /**
   * Static decorations (STILL_KINDS without anything to animate) are many small meshes each: a ladder is two rails and
   * a rung every 30 cm (Shingle Point's six ladders were 86 meshes and 86 draws a frame), a bomb site a ring of posts.
   * In the game their plain meshes are merged in world space per material and STILL_SECTOR square (each square culled
   * on its own); billboards, skinned and instanced parts stay as they are. Nothing collides with these meshes.
   */
  // mergeRigidParts (below the class) does the same for a door's parts that move together.

  private mergeStill(meshes: Mesh[]): void {
    const groups = new Map<string, Mesh[]>();
    // A material there is little of is one mesh, not one a square (lightSquares.ts). Its shadow is cut by squares all the
    // same: the shadow proxies sort by triangle (shadowProxy.ts).
    const limit = lightLimit(loadGraphicsQuality());
    const much = new Map<number, { triangles: number; squares: Set<string> }>();
    const squareOf = (m: Mesh): string => {
      const c = m.computeWorldMatrix(true).getTranslation();
      return `${Math.floor(c.x / STILL_SECTOR)}:${Math.floor(c.z / STILL_SECTOR)}`;
    };
    for (const m of meshes) {
      if (m.isDisposed()) continue;
      const id = m.material?.uniqueId ?? -1;
      let e = much.get(id);
      if (!e) much.set(id, (e = { triangles: 0, squares: new Set() }));
      e.triangles += m.getTotalIndices() / 3;
      e.squares.add(squareOf(m));
    }
    for (const m of meshes) {
      if (m.isDisposed() || m.skeleton || m.morphTargetManager || m.hasInstances || m.hasThinInstances || m.billboardMode !== Mesh.BILLBOARDMODE_NONE || !m.getTotalVertices()) continue;
      const e = much.get(m.material?.uniqueId ?? -1)!;
      const whole = isLight(e.triangles, 0, e.squares.size, limit);
      const key = `${m.material?.uniqueId ?? -1}|${whole ? 'whole' : squareOf(m)}`;
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(m);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const mat = list[0]!.material;
      let one: Mesh | null = null;
      try {
        one = Mesh.MergeMeshes(list, false, true);
      } catch {
        // Meshes that can't be merged (different vertex layouts) stay as they are.
      }
      if (!one) continue;
      for (const m of list) m.dispose();
      one.name = `sc_still_${mat?.name ?? 'plain'}`;
      tellTriangles(one);
      one.material = mat;
      one.isPickable = false;
      one.freezeWorldMatrix();
      this.merged.push(one);
    }
  }

  /**
   * Light fixtures are a few small meshes each (a panel and its rim, a shade and
   * its plate, a sign's letters and tubes): a hundred lights were three hundred
   * draw calls. Fixed ones are merged into one mesh per material.
   */
  private mergeFixtures(meshes: Mesh[]): void {
    const byMat = new Map<Material | null, Mesh[]>();
    for (const m of meshes) {
      let list = byMat.get(m.material);
      if (!list) byMat.set(m.material, (list = []));
      list.push(m);
    }
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      for (const m of list) m.computeWorldMatrix(true);
      let one: Mesh | null = null;
      try {
        one = Mesh.MergeMeshes(list, false, true);
      } catch {
        // Meshes that can't be merged (different vertex layouts) stay as they are.
      }
      if (!one) continue;
      for (const m of list) m.dispose();
      one.name = `sc_fixtures_${mat?.name ?? 'plain'}`;
      tellTriangles(one);
      one.material = mat;
      one.isPickable = false;
      one.freezeWorldMatrix();
      this.merged.push(one);
    }
  }

  /**
   * Carried blocks follow their movers. `tick` is fractional (drawing runs
   * between ticks); the game passes your own predicted tick so a platform
   * stays under your feet.
   */
  applyMovers(movers: Movers, tick: number): void {
    movers.defs.forEach((def, k) => {
      const pose = movers.pose(k, tick);
      for (const block of def.blocks) {
        const v = this.visuals.get(block.i);
        if (!v) continue;
        const t = carriedTransform(def, block, pose);
        // The visual's root is the block's base centre in its own frame.
        const [ox, oy, oz] = quatRotate(t.rot, 0, block.half.y, 0);
        v.root.position.set(t.center.x - ox, t.center.y - oy, t.center.z - oz);
        const q = (v.root.rotationQuaternion ??= new Quaternion());
        q.set(t.rot.x, t.rot.y, t.rot.z, t.rot.w);
      }
    });
  }

  /** A standalone visual for one entity (MapMaker keeps its own per-entity nodes). */
  createNode(e: Extract<MapEntity, { kind: Kind }>, name: string): TransformNode {
    const v = this.create(e, name);
    if (e.kind === 'door' && doorMake(e.style)) this.madeDoors.hang(this.models, () => this.onFigureReady?.());
    for (const m of v.root.getChildMeshes()) m.isPickable = false;
    return v.root;
  }

  /** Root node of an entity's visual (editor selection highlighting). */
  node(index: number): TransformNode | undefined {
    return this.visuals.get(index)?.root;
  }

  /** Animate from the latest entity states (index -> [a, b]). Entities without a state keep their start pose. */
  apply(states: ReadonlyMap<number, readonly [number, number]>, doors: { doorSide(index: number): 1 | -1 } | null = null): void {
    this.doors = doors;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // Only the visuals that animate (a door, a light, a breakable), not every one each frame as [index, visual] pairs.
    if (!this.animated) {
      this.animated = [];
      for (const [i, v] of this.visuals) if (v.update) this.animated.push({ i, v });
    }
    for (let k = 0; k < this.animated.length; k++) {
      const { i, v } = this.animated[k]!;
      const s = states.get(i);
      if (s) v.update!(s[0], s[1], now, dt, i);
    }
    // Jump pads: their chevrons glide and rings rise (motion at one brightness, with Reduce flashing on too: slower).
    if (this.padMotion) this.movePads(now / 1000, reduceFlashing());
    // Jump pads: a column of light rising off each (map.lasting `pad`); the plate and its ring stay as they are.
    if (this.lasting && this.pads.length) {
      const calm = reduceFlashing();
      for (const p of this.pads) {
        p.level = fixtureLevel('pad', p.level, this.lasting.drawn(p.id), dt, calm);
        this.lasting.want(p.id, 'pad', p.at, { level: p.level, steady: calm, range: PAD_FX_RANGE });
      }
    }
    this.glass.apply(states);
  }

  /** Physics barrels posed last frame (entity indices): one missing now goes back where it was placed. */
  private posedBarrels = new Set<number>();

  /**
   * Physics barrels off their place (ScenarioState.barrelPoses: entity index → middle, turn, lit fuse): their parts
   * follow, and a lit fuse burns on top (a small torch flame; held still with Reduce flashing on).
   */
  applyBarrels(poses: ReadonlyMap<number, { pos: Vec3; rot: { x: number; y: number; z: number; w: number }; lit: boolean }>): void {
    const q = (this.barrelRot ??= new Quaternion());
    for (const i of this.posedBarrels) if (!poses.has(i)) this.visuals.get(i)?.pose?.(null);
    this.posedBarrels.clear();
    const calm = reduceFlashing();
    for (const [i, p] of poses) {
      const v = this.visuals.get(i);
      if (!v?.pose) continue;
      q.set(p.rot.x, p.rot.y, p.rot.z, p.rot.w);
      v.pose(p.pos, q);
      this.posedBarrels.add(i);
      if (p.lit && this.lasting && v.barrel !== undefined) {
        const up = new Vector3(0, v.barrel + 0.08, 0).applyRotationQuaternion(q);
        this.lasting.want(`barrel_fuse_${i}`, 'flame.torch', { x: p.pos.x + up.x, y: p.pos.y + up.y, z: p.pos.z + up.z }, { size: 0.8, steady: calm });
      }
    }
  }

  private barrelRot: Quaternion | null = null;

  clear(): void {
    this.posedBarrels.clear();
    this.holeTargets = [];
    this.madeDoors.clear();
    for (const v of this.visuals.values()) v.root.dispose(false, false);
    this.visuals.clear();
    this.animated = null;
    this.pads = [];
    this.padMotion?.chev.dispose();
    this.padMotion?.ring.dispose();
    this.padMotion = null;
    for (const m of this.merged) m.dispose();
    this.merged = [];
    for (const m of this.partSources) m.dispose();
    this.partSources = [];
    for (const m of this.batches) m.dispose();
    this.batches = [];
    this.glass.dispose();
  }

  dispose(): void {
    this.clear();
    this.madeDoors.dispose();
    this.liquids.dispose();
    this.lights?.dispose();
    this.lights = undefined;
    for (const m of this.mats.values()) m.dispose();
    this.mats.clear();
    for (const f of this.flowing) f.tex.dispose();
    this.flowing = [];
  }

  // ---------------------------------------------------------------- materials

  private mat(key: string, hex: string, opts: { emissive?: number; alpha?: number; spec?: number } = {}): StandardMaterial {
    const k = `${key}|${hex}|${opts.emissive ?? 0}|${opts.alpha ?? 1}`;
    let m = this.mats.get(k);
    if (!m) {
      m = new StandardMaterial(`scmat_${this.mats.size}`, this.scene);
      const c = Color3.FromHexString(hex);
      m.diffuseColor = c;
      m.specularColor = new Color3(opts.spec ?? 0.15, opts.spec ?? 0.15, opts.spec ?? 0.15);
      if (opts.emissive) m.emissiveColor = c.scale(opts.emissive);
      if (opts.alpha !== undefined && opts.alpha < 1) {
        m.alpha = opts.alpha;
        m.backFaceCulling = false;
      }
      this.mats.set(k, m);
    }
    return m;
  }

  /** A per-visual material we tint at runtime (lights, damage). */
  private ownMat(hex: string, emissive = 0): StandardMaterial {
    const m = new StandardMaterial(`scown_${Math.random().toString(36).slice(2, 8)}`, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.2, 0.2, 0.2);
    m.emissiveColor = Color3.FromHexString(hex).scale(emissive);
    return m;
  }

  private box(name: string, parent: TransformNode, size: [number, number, number], pos: [number, number, number], mat: StandardMaterial): Mesh {
    const m = CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, this.scene);
    m.parent = parent;
    m.position.set(...pos);
    m.material = mat;
    return m;
  }

  // ---------------------------------------------------------------- builders

  private create(e: Extract<MapEntity, { kind: Kind }>, name: string): Visual {
    switch (e.kind) {
      case 'door':
        return this.door(name, e);
      case 'button':
        return this.button(name);
      case 'destructible':
        return this.destructible(name, e);
      case 'zone':
        return this.zone(name, e);
      case 'trap':
        return this.trap(name, e);
      case 'encounter':
        return this.encounter(name, e);
      case 'pad':
        return this.pad(name);
      case 'ladder':
        return this.ladder(name, e);
      case 'block':
        return this.block(name, e);
      case 'water':
        return this.water(name, e);
      case 'flag':
      case 'hill':
      case 'bombsite':
      case 'hostage':
      case 'rescue':
        return this.objective(name, e);
      case 'sector':
      case 'objective':
        return this.breakthrough(name, e);
      case 'light':
        return this.light(name, e);
      case 'airplane':
        return this.airplane(name, e);
      case 'mover':
        return this.mover(name, e);
      case 'portal':
        return this.portal(name, e);
      case 'zipline':
        return this.zipline(name, e);
      case 'figure':
        return this.figure(name, e);
      case 'target':
        return this.target(name, e);
      case 'prize':
        return this.prize(name, e);
    }
  }

  /**
   * An area of light under `root` (game/areaFx.ts), asked for every frame in play, never in MapMaker: `place` says how
   * this frame (Reduce flashing read then; null: none now), `lift` how far over the root's origin it sits.
   */
  private areaFx(id: string, root: TransformNode, key: string, place: (calm: boolean) => LastingPlace | null, lift = 0.04): void {
    if (this.opts.editor) return;
    const local = new Vector3(0, lift, 0);
    const spot = new Vector3();
    const at = { x: 0, y: 0, z: 0 };
    const obs = this.scene.onBeforeRenderObservable.add(() => {
      if (!this.lasting || !root.isEnabled()) return;
      const p = place(reduceFlashing());
      if (!p) return;
      Vector3.TransformCoordinatesToRef(local, root.getWorldMatrix(), spot);
      at.x = spot.x;
      at.y = spot.y;
      at.z = spot.z;
      this.lasting.want(id, key, at, p);
    });
    root.onDisposeObservable.add(() => this.scene.onBeforeRenderObservable.remove(obs));
  }

  /** Portals in play: where each stands, and when someone last stepped through it (its blink). */
  private portalMouths: { x: number; z: number; blink: { at: number } }[] = [];

  /**
   * Someone stepped through a portal at `at` (either end: game/gameplayFxWatch.ts): the nearest within 3 m shuts and
   * opens again (fixtureFx.ts portalBlink), the teleport's moment. False if no portal is there.
   */
  passedPortal(at: Vec3): boolean {
    let best: { blink: { at: number } } | null = null;
    let d = 3;
    for (const q of this.portalMouths) {
      const dq = Math.hypot(q.x - at.x, q.z - at.z);
      if (dq >= d) continue;
      best = q;
      d = dq;
    }
    if (!best) return false;
    best.blink.at = performance.now();
    return true;
  }

  /** Prize bubbles by the unlock they hold (to hide the ones you found). */
  private prizeRoots = new Map<string, TransformNode[]>();

  /** You found this unlock's prize (or had already): its bubbles go from your view. */
  prizeFound(unlock: string): void {
    for (const r of this.prizeRoots.get(unlock) ?? []) r.setEnabled(false);
  }

  /**
   * A prize bubble (PrizeEntity, map v58; net/unlocks.ts): a clear soap-bubble sphere around a small gold gift, floating
   * where it was placed. Steady: no glow pulse, no sparkle (nothing for Reduce flashing to calm). MapMaker draws it the
   * same, with a ring on the ground under it.
   */
  private prize(name: string, e: Extract<MapEntity, { kind: 'prize' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const shell = CreateSphere(`${name}_bubble`, { diameter: 0.9, segments: 16 }, this.scene);
    shell.parent = root;
    shell.material = this.mat('prizeBubble', '#9fe8ff', { alpha: 0.28, emissive: 0.25, spec: 0.9 });
    const gift = this.box(`${name}_gift`, root, [0.3, 0.3, 0.3], [0, 0, 0], this.mat('prizeGift', '#f2b632', { emissive: 0.3, spec: 0.4 }));
    gift.rotation.set(0.35, 0.6, 0.2);
    const ribbon = this.box(`${name}_ribbon`, root, [0.32, 0.06, 0.32], [0, 0.0, 0], this.mat('prizeRibbon', '#d2404a', { emissive: 0.2 }));
    ribbon.rotation.copyFrom(gift.rotation);
    if (this.opts.editor) {
      const ring = CreateCylinder(`${name}_base`, { diameter: 0.9, height: 0.03, tessellation: 24 }, this.scene);
      ring.parent = root;
      ring.position.y = -1.18;
      ring.material = this.mat('prizeBase', '#9fe8ff', { spec: 0.05 });
    }
    if (e.unlock) {
      const list = this.prizeRoots.get(e.unlock) ?? [];
      list.push(root);
      this.prizeRoots.set(e.unlock, list);
      root.onDisposeObservable.addOnce(() => this.prizeRoots.set(e.unlock, (this.prizeRoots.get(e.unlock) ?? []).filter((r) => r !== root)));
    }
    return { root };
  }

  /** A Practice Target took a round (the `thit` event): it rocks back on its hinge (a standing one only rocks). */
  targetHit(index: number, zone: number): void {
    this.visuals.get(index)?.hit?.(zone);
  }

  /**
   * A Practice Target (TargetEntity, map v55): painted steel on a dark stand, its face to local +Z. The silhouette's head
   * is amber and its body and legs warm white, so the zones read through a scope at 200 m; the round plate is amber on a
   * post. It falls back flat on its hinge while down (state 0) and stands up again; a hit rocks it a few degrees.
   * Motion only, at one brightness: nothing flashes (Reduce flashing has nothing to calm here).
   */
  private target(name: string, e: Extract<MapEntity, { kind: 'target' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const stand = this.mat('targetStand', '#3a3d42', { spec: 0.2 });
    // A little of their own light (steady), so a target's painted face reads in its own shade (the sun behind it).
    const white = this.mat('targetWhite', '#ebe5d6', { spec: 0.25, emissive: 0.35 });
    const amber = this.mat('targetAmber', '#e39a33', { spec: 0.25, emissive: 0.35 });
    const hinge = new TransformNode(`${name}_hinge`, this.scene);
    hinge.parent = root;
    const parts = TARGET_PARTS[e.style];
    const base = Math.min(...parts.map((p) => p.center.y - p.half.y));
    if (e.style === 'silhouette') {
      // A low stand: a foot bar across and two struts back, the hinge just above the ground.
      this.box(`${name}_foot`, root, [0.9, 0.06, 0.12], [0, 0.03, -0.02], stand);
      this.box(`${name}_strutL`, root, [0.05, 0.05, 0.5], [-0.32, 0.03, -0.25], stand);
      this.box(`${name}_strutR`, root, [0.05, 0.05, 0.5], [0.32, 0.03, -0.25], stand);
      this.box(`${name}_axle`, root, [0.5, 0.05, 0.05], [0, base, -0.06], stand);
    } else {
      // A post with the hinge bracket at the plate's foot.
      const post = CreateCylinder(`${name}_post`, { diameter: 0.06, height: base, tessellation: 10 }, this.scene);
      post.parent = root;
      post.position.set(0, base / 2, -0.07);
      post.material = stand;
      this.box(`${name}_foot`, root, [0.6, 0.06, 0.6], [0, 0.03, -0.07], stand);
      this.box(`${name}_bracket`, root, [0.16, 0.05, 0.1], [0, base, -0.05], stand);
    }
    hinge.position.set(0, base, 0);
    for (const p of parts) {
      const mat = p.zone === 1 || e.style === 'plate' ? amber : white;
      const local: [number, number, number] = [p.center.x, p.center.y - base, p.center.z];
      if (p.zone === 1 || e.style === 'plate') {
        // Round: the head and the plate are discs facing the shooter.
        const disc = CreateCylinder(`${name}_z${p.zone}`, { diameter: p.half.x * 2, height: p.half.z * 2, tessellation: 24 }, this.scene);
        disc.parent = hinge;
        disc.rotation.x = Math.PI / 2;
        disc.position.set(...local);
        disc.material = mat;
        if (e.style === 'silhouette') this.box(`${name}_neck`, hinge, [0.1, 0.12, p.half.z * 2], [0, p.center.y - base - p.half.y, 0], white);
      } else if (p.zone === 0) {
        // Shoulders: the torso narrows to the neck.
        this.box(`${name}_z0`, hinge, [p.half.x * 2, p.half.y * 2, p.half.z * 2], local, mat);
        this.box(`${name}_shoulders`, hinge, [p.half.x * 1.5, 0.08, p.half.z * 2], [0, p.center.y - base + p.half.y + 0.04, 0], mat);
      } else {
        this.box(`${name}_z${p.zone}`, hinge, [p.half.x * 2, p.half.y * 2, p.half.z * 2], local, mat);
      }
    }
    if (this.opts.editor) return { root };
    // Falls back (its top away from the shooter) about the hinge; rocks with a damped spring when hit.
    let angle = 0;
    let rock = 0;
    let rockV = 0;
    const tilt = ifChanged((by: number) => void (hinge.rotation.x = -by));
    return {
      root,
      update: (a, _b, _now, dt) => {
        const down = a <= 0;
        const want = down ? TARGET_DOWN : 0;
        // Down fast (a round knocks it over), up steadily (a spring pushing it back).
        angle += (want - angle) * Math.min(1, dt * (down ? 16 : 7));
        if (Math.abs(want - angle) < 1e-4) angle = want;
        rockV += (-rock * 160 - rockV * 12) * dt;
        rock += rockV * dt;
        if (Math.abs(rock) < 1e-4 && Math.abs(rockV) < 1e-3) rock = rockV = 0;
        tilt(angle + rock);
      },
      hit: (zone) => {
        // Harder at the top (the head) than low down (the legs): a lever about the hinge.
        rockV += zone === 1 ? 2.6 : zone === 2 ? 0.9 : 1.8;
      },
    };
  }

  /**
   * Where Figures' characters come from: the game view hands over its own library (the rig and shared files load once);
   * MapMaker gets one of its own the first time a map has a figure.
   */
  characters: CharacterLibrary | null = null;
  /** A figure's character arrived (MapMaker draws only when something changes: it asks for a frame). */
  onFigureReady: (() => void) | null = null;

  /**
   * A Figure (FigureEntity): the roster character it wears, at the look's body size, playing its pose's clip over and over. The
   * character arrives a moment after the map (its files load once per look); in MapMaker a small base ring shows where it
   * stands until then and stays under it.
   */
  private figure(name: string, e: Extract<MapEntity, { kind: 'figure' }>): Visual {
    const root = new TransformNode(name, this.scene);
    if (this.opts.editor) {
      const ring = CreateCylinder(`${name}_base`, { diameter: 0.9, height: 0.04, tessellation: 24 }, this.scene);
      ring.parent = root;
      ring.position.y = 0.02;
      ring.material = this.mat('figureBase', '#c9a26b', { spec: 0.05 });
    }
    const look = getLook(e.look);
    const clip = FIGURE_POSE_CLIPS[e.pose] ?? 'idle';
    void (async () => {
      const lib = this.characters ?? (this.characters = new (await import('../content/characters.ts')).CharacterLibrary(this.scene));
      const inst = await lib.create({ look: look.id }, `${name}_body`);
      if (root.isDisposed() || this.scene.isDisposed) return inst.dispose();
      inst.root.parent = root;
      inst.root.scaling.setAll(BODY_SIZES[look.size ?? 'standard'].scale);
      (inst.clips.get(clip) ?? inst.clips.get('idle'))?.start(true);
      root.onDisposeObservable.addOnce(() => inst.dispose());
      this.onFigureReady?.();
    })().catch(() => undefined);
    return { root };
  }

  /**
   * A zipline: a timber post at each end (a pole on a footing, a short arm
   * out toward the line and a pulley block where the cable ties on) and the
   * steel cable between them, drooping as riders feel it (zipline.ts
   * cablePoint). Drawn in the entity's frame: the start post's foot at the
   * origin, the far post at `end`.
   */
  private zipline(name: string, e: Extract<MapEntity, { kind: 'zipline' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const line = mapZiplines([e])[0];
    const wood = this.mat('zipPost', '#7a5532', { spec: 0.05 });
    const stone = this.mat('zipFooting', '#8a8478', { spec: 0.05 });
    const steel = this.mat('zipCable', '#4a4f55', { spec: 0.6 });
    const [ox, oy, oz] = e.position;
    const posts: [number, number, number][] = [[0, 0, 0], e.end];
    posts.forEach(([x, y, z], k) => {
      const h = e.height + 0.35;
      const pole = CreateCylinder(`${name}_pole${k}`, { diameterTop: 0.2, diameterBottom: 0.28, height: h, tessellation: 8 }, this.scene);
      pole.parent = root;
      pole.position.set(x, y + h / 2, z);
      pole.material = wood;
      this.box(`${name}_footing${k}`, root, [0.7, 0.25, 0.7], [x, y + 0.12, z], stone);
      if (!line) return;
      // The arm and pulley block lean out toward the line's other end.
      const toward = k === 0 ? 1 : -1;
      const yaw = Math.atan2(line.dir.x * toward, line.dir.z * toward);
      const arm = this.box(`${name}_arm${k}`, root, [0.14, 0.14, 0.7], [x + Math.sin(yaw) * 0.25, y + e.height + 0.12, z + Math.cos(yaw) * 0.25], wood);
      arm.rotation.y = yaw;
      const block = this.box(`${name}_pulley${k}`, root, [0.16, 0.22, 0.22], [x + Math.sin(yaw) * 0.45, y + e.height, z + Math.cos(yaw) * 0.45], steel);
      block.rotation.y = yaw;
    });
    if (line) {
      const n = Math.max(8, Math.min(32, Math.ceil(line.len / 3)));
      const path: Vector3[] = [];
      for (let i = 0; i <= n; i++) {
        const p = cablePoint(line, (line.len * i) / n);
        path.push(new Vector3(p.x - ox, p.y - oy, p.z - oz));
      }
      const cable = CreateTube(`${name}_cable`, { path, radius: 0.025, tessellation: 6 }, this.scene);
      cable.parent = root;
      cable.material = steel;
    }
    return { root };
  }

  /**
   * A portal (Style Packs 03 and 09): a stone frame round a swirling disc of
   * light in the pair's colour, spinning and pulsing (a stylised effect: no
   * view through it). Switched off, the swirl drains away and the frame
   * stays. Its back is plain stone: portals are one-sided.
   */
  private portal(name: string, e: Extract<MapEntity, { kind: 'portal' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const [w, h] = e.size;
    const colour = e.color ?? '#3aa8ff';
    const stone = this.mat('portalFrame', '#cbb48a', { spec: 0.1 });
    const dark = this.mat('portalBack', '#3a3026');
    const t = 0.35;
    // Posts, lintel and sill, set back so the front of the disc is the portal's surface.
    for (const side of [-1, 1]) this.box(`${name}_post${side}`, root, [t, h + t, 0.5], [side * (w / 2 + t / 2), (h + t) / 2, -0.2], stone);
    this.box(`${name}_lintel`, root, [w + t * 2 + 0.2, t + 0.1, 0.6], [0, h + t / 2 + 0.05, -0.2], stone);
    this.box(`${name}_sill`, root, [w + t * 2, 0.08, 0.5], [0, 0.04, -0.2], stone);
    this.box(`${name}_back`, root, [w, h, 0.06], [0, h / 2, -0.42], dark);
    // The swirl: an emissive disc with a spiral painted on it, turning; a glowing rim.
    const tex = new DynamicTexture(`${name}_swirl`, { width: 256, height: 256 }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const c = Color3.FromHexString(colour);
    const rgb = (k: number, a: number) => `rgba(${Math.round(Math.min(255, c.r * 255 * k))},${Math.round(Math.min(255, c.g * 255 * k))},${Math.round(Math.min(255, c.b * 255 * k))},${a})`;
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    grad.addColorStop(0, rgb(1.6, 1));
    grad.addColorStop(0.55, rgb(1, 0.9));
    grad.addColorStop(1, rgb(0.5, 0.0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.lineWidth = 7;
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) {
        const u = k / 60;
        const a = arm * (Math.PI / 2) + u * Math.PI * 2.2;
        const r = 10 + u * 112;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = `rgba(255,255,255,${0.55 - arm * 0.06})`;
      ctx.stroke();
    }
    tex.update();
    tex.hasAlpha = true;
    const swirlMat = new StandardMaterial(`${name}_swirlMat`, this.scene);
    swirlMat.diffuseTexture = tex;
    swirlMat.emissiveTexture = tex;
    swirlMat.opacityTexture = tex;
    swirlMat.disableLighting = true;
    swirlMat.backFaceCulling = false;
    const disc = CreatePlane(`${name}_disc`, { width: w, height: h }, this.scene);
    disc.parent = root;
    disc.position.set(0, h / 2, -0.12);
    disc.rotation.y = Math.PI;
    disc.material = swirlMat;
    const rim = this.mat(`portalRim${colour}`, colour, { emissive: 1 });
    for (const side of [-1, 1]) this.box(`${name}_rim${side}`, root, [0.08, h, 0.08], [side * (w / 2 - 0.04), h / 2, -0.06], rim);
    this.box(`${name}_rimTop`, root, [w, 0.08, 0.08], [0, h - 0.04, -0.06], rim);
    let on = e.startEnabled ? 1 : 0;
    let shown = on;
    // The pack's swirl (map.lasting `portal`: the shape and look MapMaker gives it, else a gate in the pair's colour)
    // over the painted one while it has a place; the frame and the rim in the pair's colour stay, so which pair it is
    // reads either way. It opens as it comes up and shuts as it is switched off (the pack's open_amount), and shuts and
    // opens again as someone steps through (passedPortal; fixtureFx.ts portalBlink).
    const fxId = `portal:${name}`;
    const fit = portalPlace(w, h, e.shape, e.look);
    const stretch = { nodes: PORTAL_GATE.parts, by: fit.stretch };
    const effect = portalEffect(e.shape, e.look);
    // A Look plays in the pack's own colours; none, the effect tinted the pair's colour (as before Looks).
    const look = e.look ? { effect } : { ...(effect !== 'gate_portal_vfx_01' ? { effect } : {}), tint: colour };
    const blink = { at: -Infinity };
    let level = 0;
    const spin = this.opts.editor ? null : this.scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.1, this.scene.getEngine().getDeltaTime() / 1000);
      shown += Math.sign(on - shown) * Math.min(Math.abs(on - shown), dt * 2);
      tex.wAng += dt * 1.8;
      const pulse = 0.85 + Math.sin(performance.now() / 260) * 0.15;
      const calm = reduceFlashing();
      const open = portalBlink(performance.now() - blink.at, calm);
      // `swirl: painted` (a mouse hole) keeps the painted spiral and never asks for the pack's.
      if (this.lasting && e.swirl !== 'painted') {
        // Switched off it shuts as it fades (asked for until it is down), rather than going at once.
        const f = FIXTURE_FX.portal;
        level = on > 0 ? fixtureLevel('portal', level, this.lasting.drawn(fxId), dt, calm) : Math.max(0, level - dt * (calm ? f.calmRise : f.rise));
        if (on > 0 || level > 0.01) {
          const m = root.getWorldMatrix();
          const at = Vector3.TransformCoordinates(new Vector3(0, h / 2, 0.04), m);
          const face = Vector3.TransformNormal(new Vector3(0, 0, 1), m);
          // Look 09 (white) is dimmer again with Reduce flashing on.
          const shownLevel = calm && e.look === 9 ? level * PORTAL_WHITE_CALM : level;
          this.lasting.want(fxId, 'portal', at, { size: fit.size, yaw: Math.atan2(face.x, face.z), ...look, level: shownLevel, open: portalCover(level, calm) * open, steady: calm, stretch, range: PORTAL_FX_RANGE });
        }
      }
      const plain = shown * pulse * open * (1 - portalCover(level, calm));
      swirlMat.alpha = plain;
      disc.isVisible = plain > 0.02;
    });
    if (spin) root.onDisposeObservable.add(() => this.scene.onBeforeRenderObservable.remove(spin));
    const mouth = { x: e.position[0], z: e.position[2], blink };
    if (!this.opts.editor) this.portalMouths.push(mouth);
    root.onDisposeObservable.add(() => {
      tex.dispose();
      swirlMat.dispose();
      this.portalMouths = this.portalMouths.filter((q) => q !== mouth);
    });
    return {
      root,
      update: (a) => {
        on = a > 0 ? 1 : 0;
      },
    };
  }

  /**
   * MapMaker's view of a mover: its hinge marker, the route its blocks take
   * (numbered stops) and, for drawbridges, the hinge axis. In play the blocks
   * themselves move; the mover draws nothing.
   */
  private mover(name: string, e: MoverEntity): Visual {
    const root = new TransformNode(name, this.scene);
    if (!this.opts.editor) return { root };
    const teal = this.mat('moverMark', '#2ec4b6', { emissive: 0.6 });
    this.box(`${name}_hub`, root, [0.5, 0.5, 0.5], [0, 0.25, 0], teal);
    const colour = new Color4(0.18, 0.77, 0.71, 1);
    const pts = e.points.map(([x, y, z]) => new Vector3(x, y + 0.3, z));
    if (e.mode === 'loop' && pts.length > 2) pts.push(pts[0]!.clone());
    const route = CreateLines(`${name}_route`, { points: pts, colors: pts.map(() => colour) }, this.scene);
    route.parent = root;
    e.points.forEach(([x, y, z], k) => this.box(`${name}_stop${k}`, root, [0.3, 0.3, 0.3], [x, y + 0.3, z], teal));
    if (e.angles?.some((a) => a !== 0)) {
      const ax = new Vector3(Math.cos(e.yaw), 0, -Math.sin(e.yaw)).scale(2.5);
      const hinge = CreateLines(`${name}_hinge`, { points: [ax.scale(-1), ax], colors: [colour, colour] }, this.scene);
      hinge.parent = root;
    }
    return { root };
  }

  /**
   * MapMaker's view of a transport plane (in play the plane itself is a
   * mount): a marker on the ground at its anchor, a mast up to its flying
   * height and its route drawn in the sky, with the direction it flies.
   */
  private airplane(name: string, e: AirplaneEntity): Visual {
    const root = new TransformNode(name, this.scene);
    const orange = this.mat('planeMark', '#e2703a', { emissive: 0.5 });
    this.box(`${name}_base`, root, [1.6, 0.2, 1.6], [0, 0.1, 0], this.mat('planeBase', '#2a2f3a'));
    if (e.craft === 'dropship') {
      // A little dropship on the marker: a broad hull and its two engine pods.
      const hull = this.mat('dropshipMark', '#9fb3c4', { emissive: 0.4 });
      this.box(`${name}_body`, root, [0.8, 0.3, 1.5], [0, 0.55, 0], hull);
      for (const s of [-1, 1]) this.box(`${name}_pod${s}`, root, [0.25, 0.25, 0.7], [s * 0.6, 0.6, -0.2], orange);
    } else {
      // A little plane on the marker: fuselage and wings.
      this.box(`${name}_body`, root, [0.35, 0.3, 1.6], [0, 0.55, 0], orange);
      this.box(`${name}_wing`, root, [1.8, 0.08, 0.45], [0, 0.6, 0.1], orange);
      this.box(`${name}_tail`, root, [0.7, 0.08, 0.25], [0, 0.65, -0.65], orange);
    }
    const y = e.altitude;
    const pts = e.route.map(([x, z]) => new Vector3(x, y, z));
    if (e.closed && pts.length > 2) pts.push(pts[0]!.clone());
    const colour = new Color4(1, 0.55, 0.25, 1);
    const route = CreateLines(`${name}_route`, { points: pts, colors: pts.map(() => colour) }, this.scene);
    route.parent = root;
    const mast = CreateLines(`${name}_mast`, { points: [new Vector3(0, 0.8, 0), new Vector3(0, y, 0), ...(pts[0] ? [pts[0]] : [])], colors: [colour, colour, colour].slice(0, pts[0] ? 3 : 2) }, this.scene);
    mast.parent = root;
    // Arrow heads half-way along each leg show which way it flies.
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const mid = a.add(b).scale(0.5);
      const dir = b.subtract(a).normalize();
      const side = new Vector3(dir.z, 0, -dir.x);
      const back = mid.subtract(dir.scale(4));
      const arrow = CreateLines(`${name}_arrow${i}`, { points: [back.add(side.scale(3)), mid, back.subtract(side.scale(3))], colors: [colour, colour, colour] }, this.scene);
      arrow.parent = root;
    }
    return { root };
  }

  // ---------------------------------------------------------------- lights

  /**
   * Every map light goes into one clustered container, so a building full of
   * lamps costs about what one light does (each material sees the sun, the sky
   * and the container). Without clustered lighting (old GPUs) the fixtures
   * glow but cast no light.
   */
  private lights: ClusteredLightContainer | null | undefined;

  /**
   * Day cycle (game/dayCycleView.ts; set before build): which lights are outdoor lamps, lit only from dusk to dawn
   * (null: none switch, as without a cycle).
   */
  outdoorLamp: ((e: LightEntity) => boolean) | null = null;
  private dayLampIds: Set<string> = new Set();
  private dayLamps: ((k: number) => void)[] = [];
  private dayLampLevel = 1;
  /** How many lights switch with the day cycle (tests). */
  get dayLampCount(): number {
    return this.dayLamps.length;
  }

  /** Day cycle: the outdoor lamps' level (0 by day, 1 at night; eased by the caller). */
  setDayLamps(k: number): void {
    this.dayLampLevel = k;
    for (const f of this.dayLamps) f(k);
  }

  /** The lamps of the map being built (the light mask is sized to them: clusteredLights.ts). */
  private lampCount = 0;
  /** How the light mask is laid out (tests and the performance report read it). */
  lightMask: { lamps: number; perLayer: number; verticalTiles: number; maxTexture: number; on: boolean; dropped?: boolean } | null = null;

  /** Phones on Low: the map's lamps light nothing (the fixtures glow; the game view's indoorFill.ts lights rooms instead). */
  get lampsDropped(): boolean {
    return !!this.lightMask?.dropped;
  }

  private container(): ClusteredLightContainer | null {
    if (this.lights === undefined && !this.opts.editor && dropLamps(this.scene, loadGraphicsQuality(), this.lampCount)) {
      this.lights = null;
      this.lightMask = { lamps: this.lampCount, perLayer: 0, verticalTiles: 0, maxTexture: 0, on: false, dropped: true };
    }
    if (this.lights === undefined) {
      // Sized to the map's lamps, so a phone's exact one-lamp layers fit the texture limit (clusteredLights.ts).
      // (With room for burning patches' lights: patchFire.ts.)
      const made = makeLightContainer(this.scene, this.lampCount + FIRE_LIGHTS_MAX);
      this.lights = made?.container ?? null;
      if (made) {
        this.lightMask = { lamps: this.lampCount, ...made.plan, maxTexture: made.maxTexture, on: roomLightsOn() };
        made.container.setEnabled(roomLightsOn());
        // Room lights (roomLights.ts): off, the fixtures glow but light nothing; applied at once.
        if (typeof window !== 'undefined') {
          const apply = () => {
            if (!this.lights || this.lights !== made.container) return;
            this.lights.setEnabled(roomLightsOn());
            if (this.lightMask) this.lightMask.on = roomLightsOn();
          };
          window.addEventListener(ROOM_LIGHTS_EVENT, apply);
          made.container.onDisposeObservable.addOnce(() => window.removeEventListener(ROOM_LIGHTS_EVENT, apply));
        }
      }
    }
    return this.lights;
  }

  /**
   * The container for a map with glowing pieces but no lamps (Grid Rings, Void Yard, Sky Islands' lava pool): only a
   * lamp made one, so their glow lit nothing (glowLights.ts found no host). Made as a lamp's would be, sized for the
   * map's lamps and the fire's (`container`); null where there is none (no clustered lighting, the editor's, phones
   * on Low).
   */
  lightContainerForGlow(): ClusteredLightContainer | null {
    // (The editor makes none; a phone on Low, where a map's lamps are dropped, adds none for glow either.)
    if (this.opts.editor || (this.lights === undefined && dropLamps(this.scene, loadGraphicsQuality(), 1))) return this.lights ?? null;
    return this.container();
  }

  /** The map's clustered light container, if one was made (burning patches' lights go in it: patchFire.ts). */
  get lightContainer(): ClusteredLightContainer | null {
    return this.lights ?? null;
  }

  /** A rebuild with more (or fewer) lamps than the container was made for (MapMaker): its tile rows fit them again. */
  private fitLightMask(): void {
    if (!this.lights || !this.lightMask || this.lightMask.lamps === this.lampCount) return;
    this.lightMask.lamps = this.lampCount;
    this.lightMask.verticalTiles = maskRows(this.lampCount + FIRE_LIGHTS_MAX, this.lightMask.perLayer, this.lightMask.maxTexture);
    this.lights.verticalTiles = this.lightMask.verticalTiles;
  }

  private light(name: string, e: LightEntity): Visual {
    const root = new TransformNode(name, this.scene);
    const color = Color3.FromHexString(e.color);
    const glow = this.mat('lightfix', e.color, { emissive: 1.4 });
    glow.disableLighting = true;
    const housing = this.mat('lighthousing', '#3a3f48');
    // The light hangs just in front of its fixture, so it lights the room and not the wall behind.
    let offset = new Vector3(0, 0, 0);
    /** Signs and billboards: their lettered face, lit with the light (and dark when it is off). */
    let face: { mesh: Mesh; mat: StandardMaterial } | null = null;
    // How far the fixture's top is under the ceiling over it (settle.ts fixtureGap): it's drawn fastened there.
    const gap = fixtureGap(this.ceilings, e);
    switch (e.fixture) {
      case 'ceiling': {
        const panel = CreateBox(`${name}_panel`, { width: 1.2, height: 0.06, depth: 1.2 }, this.scene);
        panel.material = glow;
        const rim = CreateBox(`${name}_rim`, { width: 1.32, height: 0.05, depth: 1.32 }, this.scene);
        rim.position.y = 0.04;
        rim.material = housing;
        panel.parent = rim.parent = root;
        // Fastened to the ceiling over it (a panel placed a little under one would float).
        panel.position.y += gap;
        rim.position.y += gap;
        offset = new Vector3(0, -0.4, 0);
        break;
      }
      case 'wall': {
        const plate = CreateBox(`${name}_plate`, { width: 0.32, height: 0.42, depth: 0.06 }, this.scene);
        plate.material = housing;
        const shade = CreateCylinder(`${name}_shade`, { diameterTop: 0.22, diameterBottom: 0.34, height: 0.26, tessellation: 12 }, this.scene);
        shade.material = glow;
        shade.position.set(0, 0.05, 0.18);
        plate.parent = shade.parent = root;
        offset = new Vector3(0, 0, 0.5);
        break;
      }
      case 'bulb': {
        // The cord reaches up to the ceiling over it.
        const cord = CreateCylinder(`${name}_cord`, { diameter: 0.03, height: 0.6 + gap, tessellation: 6 }, this.scene);
        cord.material = housing;
        cord.position.y = (0.6 + gap) / 2;
        const bulb = CreateSphere(`${name}_bulb`, { diameter: 0.18, segments: 8 }, this.scene);
        bulb.material = glow;
        cord.parent = bulb.parent = root;
        break;
      }
      case 'strip': {
        const tube = CreateBox(`${name}_tube`, { width: 2.4, height: 0.07, depth: 0.14 }, this.scene);
        tube.material = glow;
        tube.parent = root;
        tube.position.y = gap;
        offset = new Vector3(0, -0.3, 0);
        break;
      }
      case 'sign':
      case 'billboard': {
        // A neon sign (lit letters on a dark box, a tube round the edge) or a holographic billboard
        // (a glowing, flickering screen of the words over bands of colour), facing +Z like a wall lamp.
        const board = e.fixture === 'billboard';
        const [w, h] = e.size ?? (board ? [6, 3.4] : [2.4, 0.8]);
        const back = CreateBox(`${name}_back`, { width: w + 0.12, height: h + 0.12, depth: board ? 0.25 : 0.14 }, this.scene);
        back.material = housing;
        back.parent = root;
        back.position.z = board ? 0.125 : 0.07;
        face = this.signFace(name, e.text ?? (board ? 'TILE TRIGGER' : 'OPEN'), w, h, e.color, board);
        face.mesh.parent = root;
        face.mesh.position.z = (board ? 0.25 : 0.14) + 0.012;
        if (!board) {
          // The neon tube border.
          for (const [bw, bh, x, y] of [[w, 0.05, 0, h / 2 - 0.05], [w, 0.05, 0, -h / 2 + 0.05], [0.05, h, w / 2 - 0.05, 0], [0.05, h, -w / 2 + 0.05, 0]] as const) {
            const tube = CreateBox(`${name}_tube`, { width: bw, height: bh, depth: 0.05 }, this.scene);
            tube.material = glow;
            tube.parent = root;
            tube.position.set(x, y, 0.17);
          }
        }
        offset = new Vector3(0, 0, board ? 1.5 : 0.8);
        break;
      }
      case 'candle':
      case 'chandelier': {
        // A three-branch candelabrum standing where the light is, or a brass ring of candles hanging below it.
        const brass = this.mat('candleBrass', '#b08d3a', { spec: 0.6 });
        const wax = this.mat('candleWax', '#efe6cf');
        const hanging = e.fixture === 'chandelier';
        const spots: [number, number, number][] = [];
        if (hanging) {
          // The chain reaches up to the ceiling over it.
          const chain = CreateCylinder(`${name}_chain`, { diameter: 0.05, height: 0.7 + gap, tessellation: 6 }, this.scene);
          chain.material = brass;
          chain.position.y = (gap - 0.7) / 2;
          chain.parent = root;
          const ring = CreateCylinder(`${name}_ring`, { diameter: 1.3, height: 0.06, tessellation: 20 }, this.scene);
          ring.material = brass;
          ring.position.y = -0.8;
          ring.parent = root;
          for (let i = 0; i < 6; i++) spots.push([Math.cos((i / 6) * Math.PI * 2) * 0.6, -0.77, Math.sin((i / 6) * Math.PI * 2) * 0.6]);
          offset = new Vector3(0, -0.6, 0);
        } else {
          this.box(`${name}_stem`, root, [0.05, 0.36, 0.05], [0, 0.18, 0], brass);
          this.box(`${name}_arm`, root, [0.46, 0.04, 0.04], [0, 0.36, 0], brass);
          for (const x of [-0.22, 0, 0.22]) spots.push([x, 0.38, 0]);
          offset = new Vector3(0, 0.6, 0);
        }
        spots.forEach(([x, y, z], i) => {
          this.box(`${name}_wax${i}`, root, [0.05, 0.16, 0.05], [x, y + 0.08, z], wax);
          const flame = CreateSphere(`${name}_flame${i}`, { diameter: 0.06, segments: 4 }, this.scene);
          flame.scaling.y = 1.8;
          flame.position.set(x, y + 0.2, z);
          flame.material = glow;
          flame.parent = root;
        });
        break;
      }
      case 'none':
        if (this.opts.editor) {
          const marker = CreateSphere(`${name}_marker`, { diameter: 0.35, segments: 8 }, this.scene);
          marker.material = this.mat('lightmarker', e.color, { emissive: 1, alpha: 0.5 });
          marker.parent = root;
        }
        break;
    }
    // An area of light (MapMaker's Area of Light; game/areaFx.ts): in play the pack's area in the light's colour, lit
    // and blinking with it; MapMaker shows where it lies, a faint disc of its size.
    const area = e.area ? { level: e.off ? 0 : 1, tint: e.color } : null;
    if (e.area && this.opts.editor) {
      const disc = CreateDisc(`${name}_area`, { radius: e.areaSize ?? 1.5, tessellation: 32 }, this.scene);
      disc.material = this.mat('lightarea', e.color, { emissive: 0.8, alpha: 0.3 });
      disc.parent = root;
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.03;
      disc.isPickable = false;
    } else if (e.area && area) {
      const look = e.area;
      this.areaFx(`area:${name}`, root, LIGHT_AREA_KEY[look], (calm) => (area.level > 0.02 ? areaPlace('light', e.areaSize ?? 1.5, calm, { tint: area.tint, strength: area.level, pillar: look === 'pillar' }) : null));
    }
    // Without clustered lighting the fixture still glows, but casts no light: dozens of plain point lights
    // would each go into every material's shader (too big to compile, too slow to run).
    // Lights logic drives get their own glow material, so one can change colour, dim or blink alone.
    const ownGlow = this.opts.editor || this.fixedLights.has(e.id) ? null : this.ownMat(e.color, 1.4);
    if (ownGlow) {
      ownGlow.disableLighting = true;
      for (const m of root.getChildMeshes()) if (m.material === glow) m.material = ownGlow;
    }
    const container = this.container();
    let light: PointLight | null = null;
    // Candles flicker; blinking candles gutter and flare at random (seeded by the light, so each one is its own).
    const candle = e.fixture === 'candle' || e.fixture === 'chandelier';
    const seed = [...e.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7);
    // Reduce flashing (reduceFlashing.ts): blinking is a gentle pulse at most once a second, a "Flash" flares less,
    // and the level and colour shown ease toward what's wanted, so a light never jumps from one frame to the next.
    let shown = -1;
    const shownColor = new Color3();
    let shownAt = 0;
    const update = (flags: number, rgb: number, now: number) => {
      const calm = reduceFlashing();
      const blink = lightBlinkOf(flags);
      const lit = (flags & LIGHT_ON) !== 0;
      const flash = (flags & LIGHT_FLASH) !== 0;
      const c = new Color3(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
      const want = flash ? (calm ? SAFE_LIGHT.flash : 2.5) : !lit ? 0 : candle ? candleFlicker(now / 1000, blink, seed, calm) : blinkLevel(now / 1000, blink, calm);
      const dt = Math.min(0.1, Math.max(0, (now - shownAt) / 1000));
      shownAt = now;
      if (!calm || shown < 0) {
        shown = want;
        shownColor.copyFrom(c);
      } else {
        shown = ease(shown, want, dt, SAFE_LIGHT.rate);
        Color3.LerpToRef(shownColor, c, Math.min(1, dt * SAFE_LIGHT.rate), shownColor);
      }
      const level = shown;
      const col = calm ? shownColor : c;
      if (area) {
        area.level = Math.min(1, level);
        area.tint = c.toHexString().toLowerCase();
      }
      // Off, a fixture keeps a faint glow; eased, the glow never dips below it on the way.
      const glowK = calm ? Math.max(0.08, 1.4 * Math.min(level, 1.6)) : level ? 1.4 * Math.min(level, 1.6) : 0.08;
      const faceK = calm ? Math.max(0.06, Math.min(level, 1.6)) : level ? Math.min(level, 1.6) : 0.06;
      if (ownGlow) {
        ownGlow.emissiveColor = col.scale(glowK);
        ownGlow.diffuseColor = col.clone();
      }
      if (face) face.mat.emissiveColor = col.scale(faceK);
      if (light) {
        light.diffuse = col.clone();
        light.specular = col.scale(0.25);
        light.intensity = e.intensity * level;
      }
    };
    if (this.dayLampIds.has(e.id)) {
      // Dusk to dawn: the lamp's light and glow at the cycle's level (its fixture keeps a faint glow by day).
      const set = (k: number) => {
        if (light) light.intensity = e.intensity * k;
        if (ownGlow) ownGlow.emissiveColor = color.scale(Math.max(0.08, 1.4 * k));
      };
      this.dayLamps.push(set);
      root.onDisposeObservable.addOnce(() => (this.dayLamps = this.dayLamps.filter((f) => f !== set)));
      queueMicrotask(() => set(this.dayLampLevel));
    }
    if (!container) return { root, update };
    light = new PointLight(`${name}_light`, offset, this.scene);
    light.parent = root;
    light.diffuse = color;
    light.specular = color.scale(0.25);
    light.intensity = e.intensity;
    light.range = e.range;
    if (!ClusteredLightContainer.IsLightSupported(light)) {
      light.dispose();
      light = null;
      return { root, update };
    }
    container.addLight(light);
    if (!this.opts.editor) hangStill(light);
    const lit = light;

    root.onDisposeObservable.addOnce(() => {
      container.removeLight(lit);
      lit.dispose();
    });
    // Off or blinking from the start: show that before the first update arrives.
    if (e.off || e.blink || candle) update((e.off ? 0 : LIGHT_ON) | (Math.round((e.blink ?? 0) * 10) << 2), parseInt(e.color.slice(1), 16), performance.now());
    return { root, update };
  }

  /**
   * The face of a sign or billboard: the words in white on black (the light's
   * colour tints it through the emissive colour, so logic can recolour, dim or
   * blink it). Billboards add bands of colour and scanlines, drawn a little
   * see-through like a hologram.
   */
  private signFace(name: string, text: string, w: number, h: number, color: string, board: boolean): { mesh: Mesh; mat: StandardMaterial } {
    const px = 512;
    const py = Math.max(64, Math.min(512, Math.round((px * h) / w / 16) * 16));
    const tex = new DynamicTexture(`${name}_facetex`, { width: px, height: py }, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, px, py);
    if (board) {
      for (let y = 0; y < py; y += 4) {
        const v = Math.round(40 + 40 * Math.sin((y / py) * Math.PI * 3));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, px, 2);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, px - 16, py - 16);
    }
    const words = text.toUpperCase();
    let size = Math.floor(py * (board ? 0.42 : 0.62));
    ctx.font = `bold ${size}px sans-serif`;
    while (size > 12 && ctx.measureText(words).width > px * 0.88) {
      size -= 4;
      ctx.font = `bold ${size}px sans-serif`;
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words, px / 2, py / 2 + size * 0.04);
    tex.update();
    const mat = new StandardMaterial(`${name}_facemat`, this.scene);
    mat.diffuseColor = Color3.Black();
    mat.specularColor = Color3.Black();
    mat.emissiveTexture = tex;
    mat.emissiveColor = Color3.FromHexString(color);
    mat.disableLighting = true;
    if (board) mat.alpha = 0.92;
    this.mats.set(mat.name, mat);
    const mesh = CreatePlane(`${name}_face`, { width: w, height: h, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
    // Planes face -Z; turn it to face +Z, out from the wall like a wall lamp.
    mesh.rotation.y = Math.PI;
    mesh.material = mat;
    return { mesh, mat };
  }

  /** Team colours for flag bases (MapMaker). */
  teamColor: (team: string) => string = () => '#888888';

  /**
   * Editor-only markers for mode objectives: a flag base with its flag in the
   * team's colour, or a hill's area. In a match the mode draws these itself
   * (and only in its own mode).
   */
  private objective(name: string, e: Extract<MapEntity, { kind: 'flag' | 'hill' | 'bombsite' | 'hostage' | 'rescue' }>): Visual {
    // Bomb sites and rescue zones always show (part of the level in every mode, like painted markings).
    // In play an area of light marks each too (game/areaFx.ts): ripples on a bomb site, a dimmed pillar over a rescue zone.
    if (e.kind === 'bombsite') {
      const root = createBombsiteModel(this.scene, e.radius, e.label, name);
      this.areaFx(`area:${name}`, root, 'area.bombsite', (calm) => areaPlace('bombsite', e.radius, calm));
      return { root };
    }
    if (e.kind === 'rescue') {
      const root = createBombsiteModel(this.scene, e.radius, 'EXIT', name, '#3ddc84');
      this.areaFx(`area:${name}`, root, 'area.rescue', (calm) => areaPlace('rescue', e.radius, calm));
      return { root };
    }
    // Hostages themselves are drawn by the mode in a match; MapMaker shows where they start.
    if (e.kind === 'hostage') return this.opts.editor ? { root: createBombsiteModel(this.scene, 0.6, 'H', name, '#e8d8a0') } : { root: new TransformNode(name, this.scene) };
    if (!this.opts.editor) return { root: new TransformNode(name, this.scene) };
    if (e.kind === 'hill') return { root: createHillModel(this.scene, e.radius, name) };
    const color = this.teamColor(e.team);
    const root = createFlagBase(this.scene, color, name);
    createFlagModel(this.scene, color, `${name}_flag`).parent = root;
    return { root };
  }

  /**
   * Breakthrough's pieces, MapMaker only: a sector's line across the map with its order and the way the attackers
   * push; an objective's area in its kind's colour with its label (a target with its demolition point). In a match
   * the mode draws the objectives in play itself (ModeVisuals), and a sector's line is never drawn.
   */
  private breakthrough(name: string, e: Extract<MapEntity, { kind: 'sector' | 'objective' }>): Visual {
    if (!this.opts.editor) return { root: new TransformNode(name, this.scene) };
    if (e.kind === 'sector') return { root: createSectorModel(this.scene, e.order, name) };
    if (e.objective === 'target') return { root: createTargetModel(this.scene, e.radius, e.label, name) };
    return { root: createBombsiteModel(this.scene, e.radius, e.label, name, BT_COLORS[e.objective]) };
  }

  /** Materials for free blocks (the map's library materials; set by the game and MapMaker views). */
  surface: ((material: string | null, tint: string | null) => Material) | null = null;

  /**
   * A free block that can go away: breakable, crumbling or a trapdoor (solid
   * blocks are part of the level mesh, so only MapMaker draws those here, as
   * a pick target). Crumbling blocks shake when stood on, then drop and break
   * up; trapdoors swing down on their hinge; all come back when respawned.
   */
  private block(name: string, e: Extract<MapEntity, { kind: 'block' }>): Visual {
    if (e.field && e.behaviour === 'solid') return this.field(name, e);
    if (e.glass && e.behaviour === 'solid') return this.glassBlock(name, e);
    const root = new TransformNode(name, this.scene);
    const driven = this.dynamicBlocks.has(e.id);
    if (e.behaviour === 'solid' && !this.opts.editor && !driven) return { root };
    const [w, h, d] = e.size;
    // Trapdoors hinge on their -X edge.
    const hinge = new TransformNode(`${name}_hinge`, this.scene);
    hinge.parent = root;
    hinge.position.x = e.behaviour === 'trapdoor' ? -w / 2 : 0;
    const body = CreateBox(`${name}_body`, { width: w, height: h, depth: d }, this.scene);
    body.parent = hinge;
    body.position.set(e.behaviour === 'trapdoor' ? w / 2 : 0, h / 2, 0);
    body.material = this.surface?.(e.material, e.tint) ?? this.mat('block', '#8a8f98');
    // A coloured lip tells the behaviour apart: amber crumbles, red drops away, grey breaks.
    const lip = e.behaviour === 'crumble' ? '#ffb03b' : e.behaviour === 'trapdoor' ? '#ff5a4f' : e.behaviour === 'breakable' ? '#c9ccd2' : null;
    if (lip) {
      // A thin frame round the top edge, so the surface itself still shows its material.
      const t = Math.min(0.12, w / 6, d / 6);
      const lipMat = this.mat(`lip${lip}`, lip, { emissive: 0.35 });
      for (const [sx, sz, px, pz] of [[w + 0.02, t, 0, d / 2 - t / 2], [w + 0.02, t, 0, -d / 2 + t / 2], [t, d + 0.02, w / 2 - t / 2, 0], [t, d + 0.02, -w / 2 + t / 2, 0]] as const) {
        const strip = CreateBox(`${name}_lip`, { width: sx, height: 0.03, depth: sz }, this.scene);
        strip.parent = body;
        strip.position.set(px, h / 2 + 0.012, pz);
        strip.material = lipMat;
      }
    }
    // Solid blocks are already in the level mesh: in MapMaker this copy is only an invisible pick target.
    // Logic-driven and carried ones are drawn here (in MapMaker too: they are not in its level mesh either).
    if (e.behaviour === 'solid' && !driven && !(this.opts.editor && (e.startHidden || e.pitch || e.roll))) {
      body.visibility = 0;
      return { root };
    }
    if (e.behaviour === 'solid') {
      if (this.opts.editor) {
        if (e.startHidden) body.visibility = 0.45;
        return { root };
      }
      this.holeTargets.push({ body, half: { x: w / 2, y: h / 2, z: d / 2 }, material: e.material });
      return {
        root,
        update: (a) => {
          // Gone (logic hid it): its holes go with it, so it comes back whole.
          if (a <= 0 && hinge.isEnabled(false)) this.onBlockReset?.(body);
          hinge.setEnabled(a > 0);
        },
      };
    }
    if (!this.opts.editor) this.holeTargets.push({ body, half: { x: w / 2, y: h / 2, z: d / 2 }, material: e.material });
    let gone = 0;
    let broken = false;
    // Whole and still since the last update: nothing of it set again (ifChanged).
    let whole = false;
    return {
      root,
      update: (a, b, now, dt) => {
        if (a > 0) {
          // Back after breaking (respawned): whole again, no holes.
          if (broken) this.onBlockReset?.(body);
          if (whole && !b) return;
          whole = !b;
          broken = false;
          gone = 0;
          hinge.setEnabled(true);
          hinge.rotation.z = 0;
          body.scaling.setAll(1);
          // Giving way: a nervous shake.
          const shake = b ? 0.035 : 0;
          body.position.set((e.behaviour === 'trapdoor' ? w / 2 : 0) + Math.sin(now * 0.07) * shake, h / 2 - (b ? 0.02 : 0), Math.cos(now * 0.09) * shake);
          return;
        }
        // (Gone from sight: it stays where it is until it's back.)
        if (broken && !hinge.isEnabled(false)) return;
        gone += dt;
        broken = true;
        whole = false;
        if (e.behaviour === 'trapdoor') hinge.rotation.z = -Math.min(Math.PI / 2, gone * 7);
        else {
          body.position.y = h / 2 - gone * gone * 9;
          body.scaling.setAll(Math.max(0.01, 1 - gone * 1.4));
        }
        hinge.setEnabled(gone < (e.behaviour === 'trapdoor' ? 2.5 : 0.75));
      },
    };
  }

  /**
   * A glass block. In play the instanced glass draws it (GlassVisuals), unless
   * a mover carries it; then, and in MapMaker, it is its own box in the shared
   * glass material (its own tint if it has one), frosting as bulletproof glass
   * cracks, gone when breakable glass shatters.
   */
  private glassBlock(name: string, e: Extract<MapEntity, { kind: 'block' }>): Visual {
    const root = new TransformNode(name, this.scene);
    if (!this.opts.editor && !this.carriedBlocks.has(e.id)) return { root };
    const [w, h, d] = e.size;
    const body = CreateBox(`${name}_body`, { width: w, height: h, depth: d }, this.scene);
    body.parent = root;
    body.position.y = h / 2;
    body.material = glassMaterial(this.scene, e.tint ?? undefined);
    let shown = 100;
    return {
      root,
      update: (a) => {
        if (a === shown) return;
        shown = a;
        body.setEnabled(a > 0);
        const c = Math.max(0, Math.min(1, 1 - a / 100));
        body.material = c > 0.05 ? this.frosted(e.tint ?? undefined, c) : glassMaterial(this.scene, e.tint ?? undefined);
      },
    };
  }

  /** Cracked glass, in four steps of frosting (shared per step and tint). */
  private frosted(tint: string | undefined, c: number): Material {
    const step = Math.min(4, Math.ceil(c * 4));
    const key = `frost|${tint ?? ''}|${step}`;
    let m = this.mats.get(key);
    if (!m) {
      m = glassMaterial(this.scene, tint).clone(`glassFrost_${tint ?? 'clear'}_${step}`) as StandardMaterial;
      m.alpha = (0.1 + step * 0.12) * (0.32 / GLASS_MIDDLE);
      m.diffuseColor = m.diffuseColor.add(new Color3(0.08, 0.08, 0.08).scale(step));
      this.mats.set(key, m);
    }
    return m;
  }

  /** Water, lava, acid or swamp: a rippling surface over a tinted volume. */
  private water(name: string, e: Extract<MapEntity, { kind: 'water' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const [w, h, d] = e.size;
    const look = e.tint ? { ...LIQUID_LOOKS[e.liquid], color: e.tint } : LIQUID_LOOKS[e.liquid];
    if (e.lake) {
      // A lake (map/lakes.ts): one surface over the cells its flood reaches, at its level; no volume (the ground holds it).
      const l = this.liquids.lake(e);
      // MapMaker: a float at its point, so a lake (a dry one too) can be seen and picked there.
      if (this.opts.editor) {
        const float = CreateCylinder(`${name}_point`, { diameter: 0.9, height: 0.5, tessellation: 12 }, this.scene);
        float.parent = root;
        float.position.y = h;
        float.material = this.mat(`lakePoint${e.liquid}`, look.color, { emissive: 0.5 });
      }
      if (!l) return { root };
      const [bx, by, bz] = l.box.position;
      let mesh: Mesh;
      if (this.liquids.shaded(e.liquid)) mesh = this.liquids.surface(name, l.box, look.color, l).mesh;
      else {
        mesh = new Mesh(`${name}_surface`, this.scene);
        this.liquids.lakeGeometry(l).applyToMesh(mesh);
        mesh.material = this.liquidMat(e.liquid, l.box.size[0], l.box.size[2], e.tint);
      }
      mesh.parent = root;
      // (The root sits at the lake's point; the surface is laid out round its box's own centre.)
      mesh.position.set(bx - e.position[0], by - e.position[1], bz - e.position[2]);
      return { root };
    }
    if (this.liquids.shaded(e.liquid)) {
      // Medium and high graphics: the liquid shader (waves, reflection, depth colour, foam; lava and acid flow).
      const { mesh } = this.liquids.surface(name, e, look.color);
      mesh.parent = root;
      // The volume, for side views (a tank behind glass, a pool's wall): lava and acid glow; water and swamp leave out
      // the top, which the surface shader colours by depth. Same draw count as before the shader.
      const body = CreateBox(`${name}_body`, { width: w - 0.02, height: h - 0.06, depth: d - 0.02, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
      if (e.liquid === 'water' || e.liquid === 'swamp') dropBoxTop(body);
      body.parent = root;
      body.position.y = h / 2 - 0.03;
      body.material = this.mat(`liquidBody${e.liquid}`, look.color, { emissive: look.glow * 0.6, alpha: look.depthAlpha });
      body.isPickable = false;
      return { root };
    }
    const surface = CreateGround(`${name}_surface`, { width: w, height: d, subdivisions: 1 }, this.scene);
    surface.parent = root;
    surface.position.y = h - 0.03;
    surface.material = this.liquidMat(e.liquid, w, d, e.tint);
    const body = CreateBox(`${name}_body`, { width: w - 0.02, height: h - 0.06, depth: d - 0.02, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
    body.parent = root;
    body.position.y = h / 2 - 0.03;
    body.material = this.mat(`liquidBody${e.liquid}`, look.color, { emissive: look.glow * 0.6, alpha: look.depthAlpha });
    return { root };
  }

  private riverMeshes: Mesh[] = [];

  /**
   * The map's rivers (map/rivers.ts) drawn again: each a ribbon of water along its path. `ground` is the ground the
   * rivers' lines are read from: the map's own terrain (as played in the game, as made in MapMaker, where the paths
   * still lay).
   */
  rivers(doc: MapDocument, ground: MapDocument['terrain'], name = 'river'): void {
    for (const m of this.riverMeshes) m.dispose();
    this.riverMeshes = riverLines(ground, doc.paths).map((r) => {
      const look = LIQUID_LOOKS[r.liquid];
      return this.liquids.river(`${name}_${r.path.id}`, r, r.path.river?.tint ?? look.color, this.liquids.shaded(r.liquid) ? undefined : this.liquidMat(r.liquid, r.path.width + 1.6, 6, r.path.river?.tint && plainRiverColor(r.path.river.tint)));
    });
  }

  /** A liquid's surface; `tint` overrides its colour (green acid, murky sewer water). */
  private liquidMat(liquid: Liquid, w: number, d: number, tint?: string): StandardMaterial {
    const look = tint ? { ...LIQUID_LOOKS[liquid], color: tint } : LIQUID_LOOKS[liquid];
    const m = new StandardMaterial(`liquid_${liquid}_${this.mats.size}`, this.scene);
    const t = this.surfaceTexture('ripples');
    t.uScale = w / 6;
    t.vScale = d / 6;
    m.diffuseTexture = t;
    m.diffuseColor = Color3.FromHexString(look.color);
    m.emissiveColor = Color3.FromHexString(look.color).scale(look.glow);
    m.specularColor = new Color3(look.shine, look.shine, look.shine);
    m.specularPower = 96;
    m.alpha = look.alpha;
    m.backFaceCulling = false;
    this.flowing.push({ tex: t, speed: look.flow });
    this.startFlow();
    this.mats.set(m.name, m);
    return m;
  }

  /**
   * A surface's own scrolling texture (its own uScale/vScale and offsets), made from a pattern's pixels: a soft ripple
   * (liquids), horizontal bands (force fields) or scattered motes (gravity zones). The pixels are made once; each
   * surface gets its own RawTexture from them rather than a clone: Babylon's RawTexture.clone() makes and caches an
   * engine texture, then drops it for the source's without releasing it, one leaked per clone until the page closes.
   * The textures go with this class (dispose).
   */
  private surfaceTexture(kind: SurfacePattern): Texture {
    // Built while the match is being left: the scene (and its engine textures) are already gone.
    if (this.scene.isDisposed) return new Texture(null, this.scene);
    let p = this.patternPixels.get(kind);
    if (!p) this.patternPixels.set(kind, (p = surfacePatternPixels(kind)));
    const tex = RawTexture.CreateRGBATexture(p.px, p.n, p.n, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
    return tex;
  }

  /** Scroll every flowing texture each frame (liquids drift both ways; fields and gravity motes only along v). */
  private startFlow(): void {
    if (this.flowStarted) return;
    this.flowStarted = true;
    this.scene.onBeforeRenderObservable.add(() => {
      const dt = this.scene.getEngine().getDeltaTime() / 1000;
      for (const f of this.flowing) {
        if (!f.vOnly) f.tex.uOffset = (f.tex.uOffset + dt * f.speed) % 1;
        f.tex.vOffset = (f.tex.vOffset + dt * f.speed * (f.vOnly ? 1 : 0.6)) % 1;
      }
    });
  }

  private flowStarted = false;
  private readonly patternPixels = new Map<SurfacePattern, { px: Uint8Array; n: number }>();
  /** Every surface texture (liquids, fields, gravity motes), scrolled each frame and disposed with this class. */
  private flowing: { tex: Texture; speed: number; vOnly?: boolean }[] = [];

  /**
   * A force field: a glowing sheet of scrolling bands between two emitter
   * posts, in the block's tint (cyan by default). Shots and sight pass
   * through it; players and vehicles don't. Logic switches it off and on.
   */
  private field(name: string, e: Extract<MapEntity, { kind: 'block' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const [w, h, d] = e.size;
    const color = e.tint ?? '#5ad8ff';
    const sheet = CreateBox(`${name}_sheet`, { width: w, height: h, depth: d }, this.scene);
    sheet.parent = root;
    sheet.position.y = h / 2;
    const m = new StandardMaterial(`${name}_fieldmat`, this.scene);
    const tex = this.surfaceTexture('bands');
    tex.uScale = Math.max(1, Math.round(Math.max(w, d) / 3));
    tex.vScale = Math.max(1, Math.round(h / 3));
    m.diffuseColor = Color3.Black();
    m.emissiveColor = Color3.FromHexString(color);
    m.emissiveTexture = tex;
    m.opacityTexture = tex;
    m.alpha = 0.55;
    m.disableLighting = true;
    m.backFaceCulling = false;
    this.mats.set(m.name, m);
    this.flowing.push({ tex, speed: 0.35, vOnly: true });
    this.startFlow();
    sheet.material = m;
    sheet.enableEdgesRendering();
    sheet.edgesWidth = 3;
    sheet.edgesColor = Color3.FromHexString(color).toColor4(0.9);
    // Emitter posts at both ends of its long side.
    const post = this.mat('fieldPost', '#2a2f3a');
    const core = this.mat('fieldCore', color, { emissive: 1.2 });
    const long = w >= d;
    const along = (long ? w : d) / 2;
    for (const sgn of [-1, 1]) {
      const at: [number, number, number] = long ? [sgn * (along + 0.12), h / 2, 0] : [0, h / 2, sgn * (along + 0.12)];
      this.box(`${name}_post${sgn}`, root, [0.24, h + 0.3, 0.24], at, post);
      this.box(`${name}_core${sgn}`, root, [0.1, h, 0.1], [at[0] * 0.995, h / 2, at[2] * 0.995], core).position.addInPlace(long ? new Vector3(-sgn * 0.08, 0, 0) : new Vector3(0, 0, -sgn * 0.08));
    }
    if (this.opts.editor) {
      if (e.startHidden) sheet.visibility = 0.35;
      return { root };
    }
    if (e.startHidden) sheet.setEnabled(false);
    return { root, update: (a) => sheet.setEnabled(a > 0) };
  }

  /** A low-gravity zone in play: a faint column of motes drifting up (MapMaker draws every zone as a box). */
  private gravityColumn(name: string, e: Extract<MapEntity, { kind: 'zone' }>, root: TransformNode): void {
    const [sx, sy, sz] = e.size;
    const heavy = (e.gravity ?? 1) > 1;
    const vol = CreateBox(`${name}_motes`, { width: sx, height: sy, depth: sz, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
    vol.parent = root;
    vol.position.y = sy / 2;
    vol.isPickable = false;
    const m = new StandardMaterial(`${name}_gravmat`, this.scene);
    const tex = this.surfaceTexture('motes');
    tex.uScale = Math.max(1, Math.round(Math.max(sx, sz) / 4));
    tex.vScale = Math.max(1, Math.round(sy / 4));
    const color = Color3.FromHexString(heavy ? '#ff9a5a' : '#8fc4ff');
    m.diffuseColor = Color3.Black();
    m.emissiveColor = color;
    m.emissiveTexture = tex;
    m.opacityTexture = tex;
    m.alpha = 0.5;
    m.disableLighting = true;
    m.backFaceCulling = false;
    this.mats.set(m.name, m);
    // Motes rise where gravity is light and sink where it is heavy.
    this.flowing.push({ tex, speed: heavy ? 0.12 : -0.06, vOnly: true });
    this.startFlow();
    vol.material = m;
  }

  /** Jump pad: a glowing ring on a dark plate with a chevron pointing where it throws you. */
  /** Two wooden rails and rungs every 30 cm, standing just off the wall. */
  private ladder(name: string, e: Extract<MapEntity, { kind: 'ladder' }>): Visual {
    const root = new TransformNode(name, this.scene);
    if (e.style === 'vines') return this.vines(name, e, root);
    const wood = this.mat('ladderWood', '#8a5d33');
    const h = e.height + 0.9;
    for (const x of [-e.width / 2, e.width / 2]) this.box(`${name}_rail${x}`, root, [0.08, h, 0.08], [x, h / 2, 0.1], wood);
    for (let y = 0.3, i = 0; y < h - 0.1; y += 0.3, i++) this.box(`${name}_rung${i}`, root, [e.width, 0.05, 0.05], [0, y, 0.1], wood);
    return { root };
  }

  /** Climbing vines: twisting strands across the ladder's width, thick with leaves, hugging the wall. */
  private vines(name: string, e: Extract<MapEntity, { kind: 'ladder' }>, root: TransformNode): Visual {
    const stem = this.mat('vineStem', '#2e5a1a');
    const leafMats = [this.mat('vineLeaf', '#3c7a24'), this.mat('vineLeafLight', '#5a9a30'), this.mat('vineLeafDark', '#24561a')];
    const h = e.height + 0.6;
    const strands = Math.max(3, Math.round(e.width / 0.3));
    let n = 0;
    for (let k = 0; k < strands; k++) {
      const x0 = -e.width / 2 + (k + 0.5) * (e.width / strands);
      for (let y = 0; y < h - 0.05; y += 0.4, n++) {
        const seg = this.box(`${name}_v${n}`, root, [0.05, 0.44, 0.05], [x0 + Math.sin(y * 2.3 + k) * 0.08, y + 0.2, 0.06], stem);
        seg.rotation.z = Math.cos(y * 2.3 + k) * 0.25;
        if ((n + k) % 2 === 0) {
          const leaf = this.box(`${name}_l${n}`, root, [0.22, 0.02, 0.14], [x0 + (n % 3 === 0 ? 0.1 : -0.1), y + 0.25, 0.12], leafMats[n % 3]!);
          leaf.rotation.set(-0.6, n * 0.9, 0.3);
        }
      }
    }
    return { root };
  }

  private pad(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    const plate = CreateCylinder(`${name}_plate`, { diameter: 2.2, height: 0.12, tessellation: 24 }, this.scene);
    plate.parent = root;
    plate.position.y = 0.06;
    plate.material = this.mat('padPlate', '#2a2f3a');
    const ring = CreateCylinder(`${name}_ring`, { diameter: 1.8, height: 0.14, tessellation: 24 }, this.scene);
    ring.parent = root;
    ring.position.y = 0.07;
    ring.material = this.mat('padGlow', '#36d6ff', { emissive: 1 });
    const core = CreateCylinder(`${name}_core`, { diameter: 1.4, height: 0.16, tessellation: 24 }, this.scene);
    core.parent = root;
    core.position.y = 0.08;
    core.material = this.mat('padCore', '#1a2a3a', { emissive: 0.2 });
    // In the game the chevrons move (makePadMotion); MapMaker draws two still ones.
    for (const [i, z] of (this.opts.editor ? [0.1, 0.45] : []).entries()) {
      // Two chevrons pointing the way the pad throws you (+Z in its frame: movement.ts mapPads): each bar leans in to
      // meet the other at the front. (They leaned out, so the arrows pointed backwards: the owner, 2026-11-12.)
      const a = this.box(`${name}_chev${i}a`, root, [0.12, 0.05, 0.5], [-0.17, 0.18, z], this.mat('padGlow', '#36d6ff', { emissive: 1 }));
      a.rotation.y = 0.7;
      const b = this.box(`${name}_chev${i}b`, root, [0.12, 0.05, 0.5], [0.17, 0.18, z], this.mat('padGlow', '#36d6ff', { emissive: 1 }));
      b.rotation.y = -0.7;
    }
    return { root };
  }

  /**
   * Every jump pad's moving chevrons and rings: one chevron bar and one ring mesh, thin-instanced over all the pads
   * (two draws whatever the number of pads), placed each frame by movePads.
   */
  private makePadMotion(): void {
    const chev = CreateBox('pad_chevrons', { width: 0.12, height: 0.05, depth: 0.5 }, this.scene);
    chev.material = this.mat('padGlow', '#36d6ff', { emissive: 1 });
    const ring = CreateTorus('pad_rings', { diameter: 2, thickness: 0.05, tessellation: 40 }, this.scene);
    // Softer than the plate's glow (nothing bright: docs/LOOK.md, "Reduce flashing"), and see-through.
    ring.material = this.mat('padRing', '#36d6ff', { emissive: 0.55, alpha: 0.45 });
    const chevBuf = new Float32Array(this.pads.length * PAD_MOTION.chevrons * 2 * 16);
    const ringBuf = new Float32Array(this.pads.length * PAD_MOTION.rings * 16);
    for (const m of [chev, ring]) {
      m.isPickable = false;
      // The instances move every frame: the meshes are always drawn (two draws), never culled on stale bounds.
      m.alwaysSelectAsActiveMesh = true;
    }
    chev.thinInstanceSetBuffer('matrix', chevBuf, 16, false);
    ring.thinInstanceSetBuffer('matrix', ringBuf, 16, false);
    this.padMotion = { chev, ring, chevBuf, ringBuf };
    this.movePads(0, reduceFlashing());
  }

  private readonly padScale = new Vector3();
  private readonly padPos = new Vector3();
  private readonly padTurn = new Quaternion();
  private readonly padLocal = new Matrix();
  private readonly padOut = new Matrix();

  /** Place every pad's chevrons and rings for `t` seconds (fixtureFx.ts): in each pad's frame, then its place. */
  private movePads(t: number, calm: boolean): void {
    const pm = this.padMotion!;
    const chevrons = padChevrons(t, calm);
    const rings = padRings(t, calm);
    const put = (buf: Float32Array, at: number, world: Matrix) => {
      Matrix.ComposeToRef(this.padScale, this.padTurn, this.padPos, this.padLocal);
      this.padLocal.multiplyToRef(world, this.padOut);
      this.padOut.copyToArray(buf, at * 16);
    };
    let c = 0;
    let r = 0;
    for (const pad of this.pads) {
      for (const ch of chevrons) {
        for (const side of [-1, 1]) {
          // Each bar leans in to meet the other at the front (as MapMaker's still chevrons), grown by `s`.
          this.padScale.set(ch.s, 1, ch.s);
          Quaternion.RotationYawPitchRollToRef(-side * 0.7, 0, 0, this.padTurn);
          this.padPos.set(side * 0.17 * ch.s, 0.18, ch.z);
          put(pm.chevBuf, c++, pad.world);
        }
      }
      for (const ring of rings) {
        this.padScale.set(ring.r * ring.s, ring.s, ring.r * ring.s);
        this.padTurn.set(0, 0, 0, 1);
        this.padPos.set(0, ring.y, 0);
        put(pm.ringBuf, r++, pad.world);
      }
    }
    pm.chev.thinInstanceBufferUpdated('matrix');
    pm.ring.thinInstanceBufferUpdated('matrix');
  }

  /** Faction colours for encounter markers (MapMaker). */
  factionColor: (faction: string) => string = () => '#d04a3a';

  /** Editor-only marker: the spawn area in the faction's colour, a flag, and one figure per first-wave member. */
  private encounter(name: string, e: Extract<MapEntity, { kind: 'encounter' }>): Visual {
    const root = new TransformNode(name, this.scene);
    if (e.entrance && e.entrance !== 'none') this.entrance(name, root, e);
    if (!this.opts.editor) return { root };
    const color = this.factionColor(e.faction);
    // Squads with an entrance come out of it, not across an area.
    const disc = CreateCylinder(`${name}_area`, { diameter: e.radius * 2, height: 0.04, tessellation: 32 }, this.scene);
    disc.parent = root;
    disc.position.y = 0.03;
    disc.material = this.mat('encArea', color, { emissive: 0.4, alpha: 0.18 });
    disc.setEnabled((e.entrance ?? 'none') === 'none');
    this.box(`${name}_pole`, root, [0.08, 2.6, 0.08], [0, 1.3, 0], this.mat('pole', '#3a3f48'));
    this.box(`${name}_flag`, root, [0.7, 0.45, 0.03], [0.35, 2.3, 0], this.mat('encFlag', color, { emissive: 0.5 }));
    const count = Math.min(8, rosterSize(e.roster));
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2;
      const fig = CreateCylinder(`${name}_fig${i}`, { diameterTop: 0.35, diameterBottom: 0.5, height: 1.2, tessellation: 8 }, this.scene);
      fig.parent = root;
      fig.position.set(Math.cos(a) * Math.min(1.2, e.radius * 0.6), 0.6, Math.sin(a) * Math.min(1.2, e.radius * 0.6));
      fig.material = this.mat('encFig', color);
    }
    return { root };
  }

  /**
   * The way a squad comes in, built where the players can see it (local +z is
   * the squad's facing): a kicked-open ceiling vent, an open floor hatch, a
   * dug-out burrow, or a hole smashed through the wall behind the point with
   * its rubble spilling out.
   */
  private entrance(name: string, root: TransformNode, e: Extract<MapEntity, { kind: 'encounter' }>): void {
    const dark = this.mat('entranceDark', '#07080a');
    const steel = this.mat('entranceSteel', '#5d646d', { spec: 0.3 });
    // Fixed scatter, so every player sees the same rubble.
    let seed = 0;
    for (const c of e.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const lump = (i: number, mat: StandardMaterial, x: number, y: number, z: number, size: number) => {
      const m = this.box(`${name}_lump${i}`, root, [size * (0.8 + rnd() * 0.6), size * (0.5 + rnd() * 0.5), size * (0.8 + rnd() * 0.6)], [x, y, z], mat);
      m.rotation.set(rnd() * 0.6, rnd() * Math.PI, rnd() * 0.6);
    };
    switch (e.entrance) {
      case 'vent': {
        const h = e.ventHeight ?? 3.5;
        this.box(`${name}_shaft`, root, [1.1, 0.04, 1.1], [0, h - 0.02, 0], dark);
        for (const s of [-1, 1]) {
          this.box(`${name}_frameX${s}`, root, [1.3, 0.08, 0.1], [0, h - 0.04, s * 0.6], steel);
          this.box(`${name}_frameZ${s}`, root, [0.1, 0.08, 1.3], [s * 0.6, h - 0.04, 0], steel);
        }
        // The grate, kicked open, hanging from its hinge.
        const hinge = new TransformNode(`${name}_hinge`, this.scene);
        hinge.parent = root;
        hinge.position.set(0, h - 0.08, -0.55);
        hinge.rotation.x = 1.25;
        for (let i = 0; i < 6; i++) this.box(`${name}_slat${i}`, hinge, [1.05, 0.03, 0.06], [0, 0, 0.1 + i * 0.18], steel);
        for (const x of [-0.5, 0.5]) this.box(`${name}_grateSide${x}`, hinge, [0.05, 0.04, 1.05], [x, 0, 0.52], steel);
        break;
      }
      case 'hatch': {
        this.box(`${name}_pit`, root, [1.0, 0.04, 1.0], [0, 0.02, 0], dark);
        for (const s of [-1, 1]) {
          this.box(`${name}_rimX${s}`, root, [1.2, 0.08, 0.1], [0, 0.04, s * 0.55], steel);
          this.box(`${name}_rimZ${s}`, root, [0.1, 0.08, 1.2], [s * 0.55, 0.04, 0], steel);
        }
        const hinge = new TransformNode(`${name}_hinge`, this.scene);
        hinge.parent = root;
        hinge.position.set(0, 0.08, -0.55);
        hinge.rotation.x = -1.85;
        this.box(`${name}_lid`, hinge, [1.05, 0.06, 1.05], [0, 0, 0.52], steel);
        this.box(`${name}_wheel`, hinge, [0.4, 0.05, 0.4], [0, 0.05, 0.52], this.mat('entranceHandle', '#a33a2a'));
        break;
      }
      case 'burrow': {
        const dirt = this.mat('entranceDirt', '#4e3a2a', { spec: 0 });
        const hole = CreateCylinder(`${name}_hole`, { diameter: 1.5, height: 0.03, tessellation: 18 }, this.scene);
        hole.parent = root;
        hole.position.y = 0.015;
        hole.material = this.mat('entranceHole', '#120c08');
        // A ring of thrown-up earth, low and rounded.
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2 + rnd() * 0.3;
          const d = 0.75 + rnd() * 0.3;
          const clod = CreateSphere(`${name}_clod${i}`, { diameter: 1, segments: 5 }, this.scene);
          clod.parent = root;
          clod.position.set(Math.cos(a) * d, 0.02, Math.sin(a) * d);
          clod.scaling.set(0.3 + rnd() * 0.25, 0.1 + rnd() * 0.12, 0.3 + rnd() * 0.25);
          clod.rotation.y = rnd() * Math.PI;
          clod.material = dirt;
        }
        break;
      }
      case 'breach': {
        // The point stands against the wall; the hole's face is just in front of it and reaches back into the wall. Rubble spills out towards +z.
        const concrete = this.mat('entranceConcrete', '#9a958c');
        this.box(`${name}_gap`, root, [1.3, 2.1, 0.7], [0, 1.05, -0.27], dark);
        for (let i = 0; i < 9; i++) {
          // Broken edges round the gap.
          const side = i % 3;
          const t = rnd();
          const [x, y] = side === 0 ? [-0.7, 0.3 + t * 1.8] : side === 1 ? [0.7, 0.3 + t * 1.8] : [-0.6 + t * 1.2, 2.15];
          const chunk = this.box(`${name}_edge${i}`, root, [0.25 + rnd() * 0.2, 0.25 + rnd() * 0.25, 0.3], [x, y, 0.02], concrete);
          chunk.rotation.z = rnd() * Math.PI;
        }
        for (let i = 0; i < 12; i++) lump(100 + i, concrete, (rnd() - 0.5) * 1.6, 0.06, 0.1 + rnd() * 0.8, 0.14 + rnd() * 0.2);
        break;
      }
    }
  }

  /** A door made of parts (madeDoorVisuals.ts), eased towards the replicated opening as every door is. */
  private madeDoor(name: string, e: Extract<MapEntity, { kind: 'door' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const place = this.madeDoors.door(name, root, e);
    const speed = 1.5 / doorMotion(e)[0]!.seconds;
    let shown = e.startOpen ? 1 : 0;
    return {
      root,
      update: (a, _b, _now, dt, i) => {
        const target = a / 100;
        shown += Math.sign(target - shown) * Math.min(Math.abs(target - shown), dt * speed);
        place(shown, this.doors?.doorSide(i) ?? 1);
      },
    };
  }

  private door(name: string, e: Extract<MapEntity, { kind: 'door' }>): Visual {
    const style = e.style ?? 'sliding';
    if (doorMake(style)) return this.madeDoor(name, e);
    if (style === 'saloon' || style === 'vault' || style === 'oak' || style === 'painted') return this.swingDoor(name, e, style);
    if (style === 'portcullis') return this.portcullis(name, e);
    if (style === 'arched') return this.archedDoor(name, e);
    const root = new TransformNode(name, this.scene);
    const w = doorWidth(e) / 2;
    const H = doorHeight(e);
    const blast = style === 'blast';
    // Blast doors (Style Pack 01): thicker, darker, chevroned, in a heavy frame, and slower to move.
    const steel = blast ? this.mat('blastDoor', '#4c535b', { spec: 0.5 }) : this.mat('door', '#6f7884', { spec: 0.4 });
    const stripe = this.mat('hazard', '#e3b021');
    const dark = this.mat('doorRib', '#4b525c');
    const thick = blast ? DOOR.thickness + 0.2 : DOOR.thickness;
    const leaves = [-1, 1].map((side) => {
      const leaf = new TransformNode(`${name}_leaf${side}`, this.scene);
      leaf.parent = root;
      this.box(`${name}_panel${side}`, leaf, [w, H, thick], [0, H / 2, 0], steel);
      if (blast) {
        for (const y of [0.35, H - 0.35]) {
          this.box(`${name}_band${side}${y}`, leaf, [w - 0.06, 0.4, thick + 0.02], [0, y, 0], stripe);
          for (let k = 0; k < 3; k++) this.box(`${name}_chev${side}${y}${k}`, leaf, [0.12, 0.56, thick + 0.04], [-w / 2 + 0.3 + k * 0.3 * w, y, 0], dark).rotation.z = 0.7 * side;
        }
        for (const y of [1.1, 1.9]) this.box(`${name}_bolt${side}${y}`, leaf, [0.22, 0.22, thick + 0.08], [side * -(w / 2 - 0.2), y, 0], dark);
      } else {
        this.box(`${name}_stripe${side}`, leaf, [w - 0.1, 0.18, DOOR.thickness + 0.02], [0, 1.1, 0], stripe);
        this.box(`${name}_rib${side}`, leaf, [0.08, H - 0.3, DOOR.thickness + 0.03], [side * -(w / 2 - 0.1), H / 2, 0], dark);
      }
      return { leaf, side };
    });
    if (blast) {
      // The frame: posts either side and a lintel, hazard-striped.
      const frame = this.mat('blastFrame', '#3a3f45', { spec: 0.3 });
      for (const side of [-1, 1]) {
        this.box(`${name}_post${side}`, root, [0.35, H + 0.4, thick + 0.3], [side * (w + 0.17), (H + 0.4) / 2, 0], frame);
        this.box(`${name}_postStripe${side}`, root, [0.37, 0.25, thick + 0.32], [side * (w + 0.17), 0.8, 0], stripe);
      }
      this.box(`${name}_lintel`, root, [2 * w + 0.7, 0.4, thick + 0.3], [0, H + 0.2, 0], frame);
    }
    const lamp = CreateSphere(`${name}_lamp`, { diameter: 0.22, segments: 8 }, this.scene);
    lamp.parent = root;
    lamp.position.set(0, H + 0.25, 0);
    const lampMat = this.ownMat(e.locked ? '#e0412f' : '#3fd26b', 0.9);
    lamp.material = lampMat;
    // Shut, the leaves meet each other and the walls (no light between them); open, they stand 1 cm inside the wall.
    const place = ifChanged((open: number) => {
      for (const { leaf, side } of leaves) leaf.position.x = side * (w / 2 + open * (w + 0.01));
    });
    const lit = ifChanged((b: number) => {
      const c = Color3.FromHexString(b ? '#e0412f' : e.auto ? '#3fd26b' : '#f2c14e');
      lampMat.diffuseColor = c;
      lampMat.emissiveColor = c.scale(0.9);
    });
    place(e.startOpen ? 1 : 0);
    let shown = e.startOpen ? 1 : 0;
    return {
      root,
      update: (a, b, _now, dt) => {
        // Ease toward the replicated opening so 30 Hz updates look smooth.
        const target = a / 100;
        shown += Math.sign(target - shown) * Math.min(Math.abs(target - shown), dt * (blast ? 1.8 : 2.5));
        place(shown);
        lit(b ? 1 : 0);
      },
    };
  }

  /**
   * The Arched door (v52, doors that fit themselves): a round-headed oak double door with iron straps, each leaf on its
   * own post's hinges, its planks rising to the curve of its Arched doorway (content/tiles/edges.json `door_arched`:
   * springing at 2.1 m, its crown at the door's height). The doorway frames it: the door has no frame of its own.
   */
  private archedDoor(name: string, e: Extract<MapEntity, { kind: 'door' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const oak = this.mat('archDoorOak', '#76502f');
    const dark = this.mat('archDoorDark', '#4c321e');
    const iron = this.mat('archDoorIron', '#34302e', { spec: 0.4 });
    const r = DOOR.width / 2;
    const top = doorHeight(e);
    const spring = top - r;
    const planks = 8;
    const leafW = r - 0.03;
    const hinges: { node: TransformNode; dir: number }[] = [];
    for (const side of [-1, 1]) {
      // Hinged at the post (x = side · r); the leaf reaches in to the middle.
      const hinge = new TransformNode(`${name}_hinge${side}`, this.scene);
      hinge.parent = root;
      hinge.position.set(side * r, 0, 0);
      for (let k = 0; k < planks; k++) {
        // (The boards touch, and the two leaves in the middle: no light through a shut door.)
        const w = r / planks;
        // Plank k's middle, from the post in; its top on the arch at its inner edge (its outer corner stands in the
        // stone, so nothing shows over the steps).
        const from = k * w;
        const inner = r - from - w;
        const h = spring + Math.sqrt(r * r - inner * inner);
        this.box(`${name}_plank${side}${k}`, hinge, [w, h, 0.12], [-side * (from + w / 2), h / 2, 0], k % 2 ? oak : dark);
      }
      for (const y of [0.5, 1.65]) this.box(`${name}_strap${side}${y}`, hinge, [leafW * 0.85, 0.11, 0.15], [-side * (leafW * 0.85) / 2, y, 0], iron);
      const ring = CreateCylinder(`${name}_ring${side}`, { diameter: 0.16, height: 0.04, tessellation: 10 }, this.scene);
      ring.parent = hinge;
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-side * (leafW - 0.22), 1.1, -0.1);
      ring.material = iron;
      hinges.push({ node: hinge, dir: -side });
    }
    const swing = doorMotion(e)[0]!.travel;
    const place = ifChanged((open: number) => {
      for (const h of hinges) h.node.rotation.y = h.dir * open * swing;
    });
    let shown = e.startOpen ? 1 : 0;
    place(shown);
    return {
      root,
      update: (a, _b, _now, dt) => {
        const target = a / 100;
        shown += Math.sign(target - shown) * Math.min(Math.abs(target - shown), dt * 3);
        place(shown);
      },
    };
  }

  /**
   * A portcullis (Style Pack 03): an iron grille that winds up into a stone
   * lintel between two piers. Its body rises as it is drawn
   * (sim/scenarioDefs.ts doorMotion).
   */
  private portcullis(name: string, e: Extract<MapEntity, { kind: 'door' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const w = doorWidth(e);
    const H = doorHeight(e);
    const iron = this.mat('portcullisIron', '#4a4440', { spec: 0.4 });
    const stone = this.mat('portcullisStone', '#cbb48a', { spec: 0.1 });
    const grille = new TransformNode(`${name}_grille`, this.scene);
    grille.parent = root;
    for (let i = 0; i < 7; i++) {
      const x = -w / 2 + 0.2 + (i * (w - 0.4)) / 6;
      this.box(`${name}_bar${i}`, grille, [0.09, H, 0.09], [x, H / 2, 0], iron);
      // Spiked feet.
      this.box(`${name}_spike${i}`, grille, [0.05, 0.25, 0.05], [x, -0.1, 0], iron);
    }
    for (const y of [0.6, 1.5, 2.4]) this.box(`${name}_rail${y}`, grille, [w - 0.2, 0.08, 0.12], [0, y, 0], iron);
    for (const side of [-1, 1]) this.box(`${name}_pier${side}`, root, [0.45, H + 0.6, 0.7], [side * (w / 2 + 0.22), (H + 0.6) / 2, 0], stone);
    this.box(`${name}_lintel`, root, [w + 0.9, 0.6, 0.7], [0, H + 0.3, 0], stone);
    // (As its body moves: sim/scenarioDefs.ts.)
    const [m] = doorMotion(e);
    const place = ifChanged((open: number) => {
      grille.position.y = open * m!.travel;
      grille.getChildMeshes().forEach((x) => (x.isVisible = true));
    });
    let shown = e.startOpen ? 1 : 0;
    place(shown);
    return {
      root,
      update: (a, _b, _now, dt) => {
        const target = a / 100;
        shown += Math.sign(target - shown) * Math.min(Math.abs(target - shown), (dt * 1.5) / m!.seconds);
        place(shown);
      },
    };
  }

  /**
   * Doors that swing on hinges (Style Pack 02): `saloon` louvred half-doors
   * hinged at both posts, a round `vault` door or an `oak` one hinged on one
   * side, a house's `painted` one. Their bodies swing as they are drawn
   * (sim/scenarioDefs.ts doorMotion).
   */
  private swingDoor(name: string, e: Extract<MapEntity, { kind: 'door' }>, style: 'saloon' | 'vault' | 'oak' | 'painted'): Visual {
    const root = new TransformNode(name, this.scene);
    const W = doorWidth(e);
    const w = W / 2;
    const H = doorHeight(e);
    const hinges: { node: TransformNode; dir: number }[] = [];
    let lampMat: StandardMaterial | null = null;
    if (style === 'oak') {
      // Style Pack 10: an oak plank door, iron straps and a ring handle, hung from one post in an oak frame.
      const oak = this.mat('oakDoor', '#7a5232');
      const dark = this.mat('oakDoorDark', '#4e3420');
      const iron = this.mat('oakDoorIron', '#3a3634', { spec: 0.4 });
      for (const side of [-1, 1]) this.box(`${name}_post${side}`, root, [0.25, H + 0.25, 0.4], [side * (w + 0.12), (H + 0.25) / 2, 0], dark);
      this.box(`${name}_lintel`, root, [W + 0.5, 0.25, 0.4], [0, H + 0.12, 0], dark);
      const hinge = new TransformNode(`${name}_hinge`, this.scene);
      hinge.parent = root;
      hinge.position.set(w, 0, 0);
      const leafW = W - 0.06;
      // (The boards touch each other, the posts and the lintel: no light through a shut door.)
      const planks = Math.round(W * 2);
      for (let k = 0; k < planks; k++) this.box(`${name}_plank${k}`, hinge, [W / planks, H, 0.12], [(-(k + 0.5) * W) / planks, H / 2, 0], k % 2 ? oak : dark);
      for (const y of [0.45, H / 2, H - 0.45]) this.box(`${name}_strap${y}`, hinge, [leafW * 0.8, 0.12, 0.15], [-leafW * 0.4 - 0.03, y, 0], iron);
      const ring = CreateCylinder(`${name}_ringHandle`, { diameter: 0.18, height: 0.04, tessellation: 10 }, this.scene);
      ring.parent = hinge;
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-leafW + 0.3, 1.1, -0.1);
      ring.material = iron;
      hinges.push({ node: hinge, dir: 1 });
    } else if (style === 'painted') {
      this.paintedLeaves(name, root, W, H, hinges);
    } else if (style === 'saloon') {
      const wood = this.mat('saloonDoor', '#8a5a32');
      const slat = this.mat('saloonSlat', '#5e3c20');
      for (const side of [-1, 1]) {
        const hinge = new TransformNode(`${name}_hinge${side}`, this.scene);
        hinge.parent = root;
        hinge.position.x = side * w;
        const leafW = w - 0.06;
        const cx = -side * (leafW / 2 + 0.03);
        this.box(`${name}_rail${side}a`, hinge, [leafW, 0.12, 0.06], [cx, 0.75, 0], wood);
        this.box(`${name}_rail${side}b`, hinge, [leafW, 0.12, 0.06], [cx, 2.05, 0], wood);
        this.box(`${name}_stile${side}a`, hinge, [0.1, 1.42, 0.06], [cx - leafW / 2 + 0.05, 1.4, 0], wood);
        this.box(`${name}_stile${side}b`, hinge, [0.1, 1.42, 0.06], [cx + leafW / 2 - 0.05, 1.4, 0], wood);
        for (let k = 0; k < 8; k++) this.box(`${name}_slat${side}${k}`, hinge, [leafW - 0.16, 0.05, 0.03], [cx, 0.9 + k * 0.145, 0], slat).rotation.x = 0.5;
        hinges.push({ node: hinge, dir: side });
      }
    } else {
      // A round steel door in a square frame, its locking wheel on the front.
      const steel = this.mat('vaultDoor', '#8c939b', { spec: 0.7 });
      const dark = this.mat('vaultDark', '#41464c', { spec: 0.5 });
      const brass = this.mat('vaultBrass', '#b08d3a', { spec: 0.6 });
      for (const side of [-1, 1]) this.box(`${name}_post${side}`, root, [0.3, H + 0.3, 0.7], [side * (w + 0.15), (H + 0.3) / 2, 0], dark);
      this.box(`${name}_lintel`, root, [W + 0.6, 0.3, 0.7], [0, H + 0.15, 0], dark);
      const hinge = new TransformNode(`${name}_hinge`, this.scene);
      hinge.parent = root;
      hinge.position.set(w, 0, 0);
      const slab = CreateCylinder(`${name}_slab`, { diameter: H - 0.05, height: 0.55, tessellation: 28 }, this.scene);
      slab.parent = hinge;
      slab.rotation.x = Math.PI / 2;
      slab.position.set(-w, H / 2, 0);
      slab.scaling.x = (W - 0.05) / (H - 0.05);
      slab.material = steel;
      const ring = CreateCylinder(`${name}_ring`, { diameter: H * 0.62, height: 0.12, tessellation: 24 }, this.scene);
      ring.parent = hinge;
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-w, H / 2, -0.33);
      ring.material = dark;
      for (let k = 0; k < 3; k++) this.box(`${name}_spoke${k}`, hinge, [W / 2, 0.09, 0.09], [-w, H / 2, -0.42], brass).rotation.z = (k * Math.PI) / 3;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        this.box(`${name}_bolt${k}`, hinge, [0.14, 0.14, 0.62], [-w + (Math.cos(a) * 1.25 * W) / DOOR.width, H / 2 + (Math.sin(a) * 1.25 * H) / DOOR.height, 0], brass);
      }
      hinges.push({ node: hinge, dir: 1 });
      const lamp = CreateSphere(`${name}_lamp`, { diameter: 0.22, segments: 8 }, this.scene);
      lamp.parent = root;
      lamp.position.set(0, H + 0.45, 0);
      lampMat = this.ownMat(e.locked ? '#e0412f' : '#3fd26b', 0.9);
      lamp.material = lampMat;
    }
    // Saloon doors swing both halves out; the vault and oak doors swing wide on their one hinge. (As their bodies do.)
    const swing = doorMotion(e)[0]!.travel;
    const place = ifChanged((open: number) => {
      for (const h of hinges) h.node.rotation.y = h.dir * open * swing;
    });
    const lit = ifChanged((b: number) => {
      if (!lampMat) return;
      const c = Color3.FromHexString(b ? '#e0412f' : e.auto ? '#3fd26b' : '#f2c14e');
      lampMat.diffuseColor = c;
      lampMat.emissiveColor = c.scale(0.9);
    });
    place(e.startOpen ? 1 : 0);
    let shown = e.startOpen ? 1 : 0;
    return {
      root,
      update: (a, b, _now, dt) => {
        const target = a / 100;
        shown += Math.sign(target - shown) * Math.min(Math.abs(target - shown), dt * 4);
        place(shown);
        lit(b ? 1 : 0);
      },
    };
  }

  /**
   * A house's painted door (the kit's Painted Door as one that opens: content/kitprops/door.json `kit.door.painted`): a
   * framed leaf with two panels, a brass knob each side and a letter plate, in a white lining as deep as a thin wall. One
   * leaf at the `room` size, two at the full one.
   */
  private paintedLeaves(name: string, root: TransformNode, W: number, H: number, hinges: { node: TransformNode; dir: number }[]): void {
    const paint = this.mat('paintedDoor', '#4d8a72', { spec: 0.35 });
    const panel = this.mat('paintedDoorPanel', '#417662', { spec: 0.35 });
    const white = this.mat('paintedDoorFrame', '#e6e2d6', { spec: 0.2 });
    const brass = this.mat('paintedDoorBrass', '#b08d3c', { spec: 0.6 });
    const f = 0.06;
    for (const side of [-1, 1]) this.box(`${name}_jamb${side}`, root, [f, H, 0.2], [side * (W / 2 - f / 2), H / 2, 0], white);
    this.box(`${name}_head`, root, [W, f, 0.2], [0, H - f / 2, 0], white);
    const leaves = W > 2.5 ? [-1, 1] : [1];
    const lw = (W - 2 * f) / leaves.length;
    const lh = H - f;
    for (const side of leaves) {
      const hinge = new TransformNode(`${name}_hinge${side}`, this.scene);
      hinge.parent = root;
      hinge.position.set(side * (W / 2 - f), 0, 0);
      const part = (id: string, w: number, h: number, d: number, from: number, y: number, m: StandardMaterial) => this.box(`${name}_${id}${side}`, hinge, [w, h, d], [-side * (from + w / 2), y + h / 2, 0], m);
      // The leaf's middle set back, its stiles and rails standing round two panels.
      part('panel', lw, lh, 0.05, 0, 0, panel);
      const stile = 0.16;
      const [low, lock, high] = [0.26, 0.2, 0.16];
      const mid = lh * 0.4;
      part('stileA', stile, lh, 0.09, 0, 0, paint);
      part('stileB', stile, lh, 0.09, lw - stile, 0, paint);
      part('railA', lw - 2 * stile, low, 0.09, stile, 0, paint);
      part('railB', lw - 2 * stile, lock, 0.09, stile, mid, paint);
      part('railC', lw - 2 * stile, high, 0.09, stile, lh - high, paint);
      part('fieldA', lw - 2 * stile - 0.16, mid - low - 0.16, 0.07, stile + 0.08, low + 0.08, paint);
      part('fieldB', lw - 2 * stile - 0.16, lh - high - mid - lock - 0.16, 0.07, stile + 0.08, mid + lock + 0.08, paint);
      part('plate', 0.3, 0.07, 0.1, lw / 2 - 0.15, mid + lock / 2 - 0.035, brass);
      part('rose', 0.09, 0.09, 0.1, lw - stile / 2 - 0.045, mid + lock / 2 - 0.045, brass);
      for (const face of [-1, 1]) {
        const knob = CreateSphere(`${name}_knob${side}${face}`, { diameter: 0.075, segments: 8 }, this.scene);
        knob.parent = hinge;
        knob.position.set(-side * (lw - stile / 2), mid + lock / 2, face * 0.1);
        knob.material = brass;
      }
      // (To the side the oak door swings to, both leaves.)
      hinges.push({ node: hinge, dir: side });
    }
  }

  private button(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    this.box(`${name}_post`, root, [0.3, BUTTON.height - 0.15, 0.3], [0, (BUTTON.height - 0.15) / 2, 0], this.mat('post', '#3a3f48'));
    this.box(`${name}_plate`, root, [0.45, 0.5, 0.1], [0, BUTTON.height, 0.12], this.mat('plate', '#c9ccd2', { spec: 0.5 }));
    const cap = CreateCylinder(`${name}_cap`, { diameter: 0.24, height: 0.08, tessellation: 16 }, this.scene);
    cap.parent = root;
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, BUTTON.height, 0.2);
    const capMat = this.ownMat('#3fd26b', 0.7);
    cap.material = capMat;
    // 0: off, 1: ready, 2: pressed.
    const show = ifChanged((state: number) => {
      const c = Color3.FromHexString(state === 2 ? '#ffffff' : state ? '#3fd26b' : '#5a5f68');
      capMat.diffuseColor = c;
      capMat.emissiveColor = c.scale(state ? 0.8 : 0);
      cap.position.z = state === 2 ? 0.17 : 0.2;
    });
    return {
      root,
      update: (enabled, lit) => show(lit ? 2 : enabled ? 1 : 0),
    };
  }

  private destructible(name: string, e: Extract<MapEntity, { kind: 'destructible' }>): Visual {
    const root = new TransformNode(name, this.scene);
    // The game draws every destructible's parts as shared thin instances (batchDestructibles): bodies
    // share one material per colour and darken through their instance colour; MapMaker's each own one.
    const batched = !this.opts.editor;
    const bodyMaterial = (hex: string) => (batched ? this.mat('destructBody', hex, { spec: 0.2 }) : this.ownMat(hex));
    const spec = DESTRUCTIBLE_SPECS[e.model];
    const h = spec.half;
    let body: Mesh;
    let bodyMat: StandardMaterial;
    let base: string;
    if (e.model === 'crate') {
      base = '#9a6b3d';
      bodyMat = bodyMaterial(base);
      body = this.box(`${name}_body`, root, [h.x * 2, h.y * 2, h.z * 2], [0, h.y, 0], bodyMat);
      const plank = this.mat('plank', '#6e4a28');
      for (const s of [-1, 1]) {
        this.box(`${name}_bandz${s}`, root, [h.x * 2 + 0.02, 0.14, 0.04], [0, h.y + s * (h.y - 0.15), h.z], plank);
        this.box(`${name}_bandzb${s}`, root, [h.x * 2 + 0.02, 0.14, 0.04], [0, h.y + s * (h.y - 0.15), -h.z], plank);
      }
      const diag = this.box(`${name}_diag`, root, [0.14, h.y * 2.6, 0.04], [0, h.y, h.z + 0.01], plank);
      diag.rotation.z = Math.PI / 4;
    } else if (e.model === 'barrel') {
      base = '#c23b2a';
      bodyMat = bodyMaterial(base);
      body = CreateCylinder(`${name}_body`, { diameter: h.x * 2, height: h.y * 2, tessellation: 18 }, this.scene);
      body.parent = root;
      body.position.y = h.y;
      body.material = bodyMat;
      for (const y of [0.3, 1.0]) {
        const band = CreateCylinder(`${name}_band${y}`, { diameter: h.x * 2 + 0.04, height: 0.1, tessellation: 18 }, this.scene);
        band.parent = root;
        band.position.y = y;
        band.material = this.mat('barrelBand', '#f2c14e');
      }
    } else if (e.model === 'glass') {
      // A pane in a window: in play the instanced glass draws it with its frame (GlassVisuals); MapMaker draws it here.
      if (!this.opts.editor) return { root };
      const lift = spec.lift ?? 0;
      base = GLASS.tint;
      bodyMat = glassMaterial(this.scene, base);
      body = this.box(`${name}_body`, root, [h.x * 2, h.y * 2, h.z * 2], [0, lift + h.y, 0], bodyMat);
      const frame = this.mat('paneFrame', '#d9d6cf');
      this.box(`${name}_mullion`, root, [0.05, h.y * 2, h.z * 2 + 0.02], [0, lift + h.y, 0], frame);
      this.box(`${name}_transom`, root, [h.x * 2, 0.05, h.z * 2 + 0.02], [0, lift + h.y, 0], frame);
      return { root, update: (health) => root.setEnabled(health > 0) };
    } else if (e.model === 'boards') {
      // Planks nailed across a doorway at slight angles.
      base = '#8a5d33';
      bodyMat = bodyMaterial(base);
      body = this.box(`${name}_body`, root, [h.x * 2, 0.32, h.z * 2], [0, 0.55, 0], bodyMat);
      const plank = this.mat('boardPlank', '#9a6b3d');
      for (const [y, r] of [[1.3, 0.06], [2.05, -0.05], [2.7, 0.04]] as const) this.box(`${name}_plank${y}`, root, [h.x * 2 + 0.1, 0.3, h.z * 2], [0, y, 0], plank).rotation.z = r;
      this.box(`${name}_cross`, root, [0.25, h.y * 2.4, h.z * 2 + 0.02], [0, h.y, 0], plank).rotation.z = 0.55;
    } else if (e.model === 'gas') {
      base = '#d8d8d0';
      bodyMat = bodyMaterial(base);
      body = CreateCylinder(`${name}_body`, { diameter: h.x * 2, height: h.y * 2 - 0.2, tessellation: 16 }, this.scene);
      body.parent = root;
      body.position.y = h.y - 0.1;
      body.material = bodyMat;
      const dome = CreateCylinder(`${name}_valve`, { diameter: 0.14, height: 0.2, tessellation: 10 }, this.scene);
      dome.parent = root;
      dome.position.y = h.y * 2 - 0.1;
      dome.material = this.mat('gasValve', '#5a6066');
      this.box(`${name}_band`, root, [h.x * 2 + 0.02, 0.12, h.z * 2 + 0.02], [0, h.y * 1.3, 0], this.mat('gasBand', '#d8483a', { emissive: 0.2 }));
    } else if (e.model === 'generator') {
      base = '#5a6066';
      bodyMat = bodyMaterial(base);
      body = this.box(`${name}_body`, root, [h.x * 2, h.y * 2 - 0.2, h.z * 2], [0, h.y - 0.1, 0], bodyMat);
      this.box(`${name}_panel`, root, [0.7, 0.45, 0.04], [-0.4, h.y, h.z + 0.01], this.mat('genPanel', '#e3b021', { emissive: 0.35 }));
      this.box(`${name}_fan`, root, [0.6, 0.6, 0.04], [0.45, h.y, h.z + 0.01], this.mat('genFan', '#2a2e34'));
      this.box(`${name}_exhaust`, root, [0.2, 0.5, 0.2], [-0.6, h.y * 2, -0.3], this.mat('genFan', '#2a2e34'));
      this.box(`${name}_skid`, root, [h.x * 2 + 0.2, 0.12, h.z * 2 + 0.1], [0, 0.06, 0], this.mat('genSkid', '#e3b021'));
    } else {
      base = '#9b9a94';
      bodyMat = bodyMaterial(base);
      body = this.box(`${name}_body`, root, [h.x * 2, h.y * 2, h.z * 2], [0, h.y, 0], bodyMat);
      const crack = this.mat('crack', '#44433f');
      for (const [x, y, r, len] of [
        [-0.4, 1.9, 0.6, 1.1],
        [0.5, 1.1, -0.9, 0.9],
        [0.1, 0.6, 0.3, 0.7],
      ] as const) {
        const c = this.box(`${name}_crack${x}`, root, [0.05, len, h.z * 2 + 0.02], [x, y, 0], crack);
        c.rotation.z = r;
      }
      if (e.explosiveOnly) this.box(`${name}_mark`, root, [0.9, 0.9, h.z * 2 + 0.03], [0, 1.5, 0], this.mat('reinforced', '#e3b021'));
    }
    if (batched) return { root, batch: { base }, ...(isPhysicalBarrel(e) ? { barrel: h.y } : {}) };
    return {
      root,
      update: (health) => {
        root.setEnabled(health > 0);
        // Darken as it takes damage.
        bodyMat.diffuseColor = Color3.FromHexString(base).scale(0.45 + 0.55 * (health / 100));
        body.scaling.y = 1;
      },
    };
  }

  private zone(name: string, e: Extract<MapEntity, { kind: 'zone' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const gravity = e.gravity !== undefined && e.gravity !== 1;
    if (!this.opts.editor) {
      if (gravity) {
        this.gravityColumn(name, e, root);
        // A lift of light (game/areaFx.ts): rising off the floor where gravity is light, sinking from the top where heavy.
        const heavy = (e.gravity ?? 1) > 1;
        this.areaFx(`area:${name}`, root, 'area.gravity', (calm) => gravityLift(e.gravity ?? 1, e.size, calm).place, heavy ? e.size[1] - 0.04 : 0.04);
      }
      return { root };
    }
    const [sx, sy, sz] = e.size;
    // Gravity zones are blue-violet in MapMaker, trigger zones cyan.
    const hue = gravity ? '#8f7bff' : '#36d6ff';
    const m = this.box(`${name}_vol`, root, [sx, sy, sz], [0, sy / 2, 0], this.mat('zone', hue, { emissive: 0.4, alpha: 0.16 }));
    m.enableEdgesRendering();
    m.edgesWidth = 2;
    m.edgesColor = Color3.FromHexString(hue).toColor4(0.9);
    return { root };
  }

  private trap(name: string, e: Extract<MapEntity, { kind: 'trap' }>): Visual {
    switch (e.trap) {
      case 'spikes':
        return this.spikes(name);
      case 'flames':
        return this.flames(name);
      case 'crusher':
        return e.style === 'rockfall' ? this.rockfall(name) : this.crusher(name);
      case 'mine':
        return this.mine(name);
      case 'laser':
        return this.laser(name);
      case 'shock':
        return this.shockFence(name, e);
    }
  }

  /** A placed electric fence: posts every 4 m along its run, live wires that glow while it is on. */
  private shockFence(name: string, e: Extract<MapEntity, { kind: 'trap' }>): Visual {
    const root = new TransformNode(name, this.scene);
    const len = e.length ?? ELECTRIC_FENCE.defaultLength;
    const fence = buildFence(this.scene, name, [{ a: [-len / 2, 0], b: [len / 2, 0], ground: () => 0 }]);
    for (const m of fence.meshes) m.parent = root;
    root.onDisposeObservable.add(() => fence.materials.forEach((m) => m.dispose()));
    if (this.opts.editor) {
      const h = TRAP_SPECS.shock.hazard;
      this.box(`${name}_danger`, root, [len + 0.2, h.half[1] * 2, h.half[2] * 2], h.center, this.mat('danger', '#ff4040', { emissive: 0.5, alpha: 0.12 }));
    }
    fence.animate(0, true);
    return {
      root,
      update: (flags, _b, now) => fence.animate(now, !!(flags & TRAP_ACTIVE)),
    };
  }

  /** Editor-only danger area so creators see what a trap covers. */
  private dangerArea(name: string, root: TransformNode, kind: keyof typeof TRAP_SPECS): void {
    if (!this.opts.editor) return;
    const r = TRAP_SPECS[kind].trigger ?? TRAP_SPECS[kind].hazard;
    this.box(`${name}_danger`, root, [r.half[0] * 2, r.half[1] * 2, r.half[2] * 2], r.center, this.mat('danger', '#ff4040', { emissive: 0.5, alpha: 0.12 }));
  }

  private spikes(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    this.box(`${name}_plate`, root, [3, 0.08, 3], [0, 0.04, 0], this.mat('spikePlate', '#3d4249', { spec: 0.4 }));
    const parts: Mesh[] = [];
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        const c = CreateCylinder(`${name}_s`, { diameterTop: 0, diameterBottom: 0.16, height: 0.8, tessellation: 6 }, this.scene);
        c.position.set(x * 0.6, 0.4, z * 0.6);
        parts.push(c);
      }
    }
    const spikes = Mesh.MergeMeshes(parts, true)!;
    spikes.name = `${name}_spikes`;
    spikes.parent = root;
    spikes.material = this.mat('spike', '#b9bec6', { spec: 0.8 });
    this.dangerArea(name, root, 'spikes');
    const hidden = -0.78;
    spikes.position.y = this.opts.editor ? -0.3 : hidden;
    let y = hidden;
    return {
      root,
      update: (flags, _b, now, dt) => {
        const target = !(flags & TRAP_ENABLED) ? hidden : flags & TRAP_ACTIVE ? 0 : flags & TRAP_WARNING ? hidden + 0.12 + Math.sin(now * 0.08) * 0.03 : hidden;
        // Spikes shoot up fast and sink slowly.
        y += Math.sign(target - y) * Math.min(Math.abs(target - y), dt * (target > y ? 14 : 2));
        spikes.position.y = y;
      },
    };
  }

  private flames(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    this.box(`${name}_base`, root, [0.6, 0.5, 0.6], [0, 0.25, 0], this.mat('nozzleBase', '#3a3f48'));
    const nozzle = CreateCylinder(`${name}_nozzle`, { diameterTop: 0.2, diameterBottom: 0.32, height: 0.5, tessellation: 12 }, this.scene);
    nozzle.parent = root;
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 1.1, 0.25);
    nozzle.material = this.mat('nozzle', '#2a2d33', { spec: 0.5 });
    const flame = CreateCylinder(`${name}_flame`, { diameterTop: 1.4, diameterBottom: 0.25, height: 5, tessellation: 14 }, this.scene);
    flame.parent = root;
    flame.rotation.x = Math.PI / 2;
    flame.position.set(0, 1.1, 3);
    flame.material = this.mat('flame', '#ff8a2a', { emissive: 1, alpha: 0.72 });
    const core = CreateCylinder(`${name}_core`, { diameterTop: 0.7, diameterBottom: 0.12, height: 4.4, tessellation: 10 }, this.scene);
    core.parent = root;
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.1, 2.7);
    core.material = this.mat('flameCore', '#ffe08a', { emissive: 1, alpha: 0.85 });
    const pilot = CreateSphere(`${name}_pilot`, { diameter: 0.18, segments: 6 }, this.scene);
    pilot.parent = root;
    pilot.position.set(0, 1.1, 0.55);
    pilot.material = this.mat('pilot', '#4aa3ff', { emissive: 1 });
    this.dangerArea(name, root, 'flames');
    const on = (v: boolean) => {
      flame.setEnabled(v);
      core.setEnabled(v);
    };
    on(!!this.opts.editor);
    return {
      root,
      update: (flags, _b, now) => {
        const active = !!(flags & TRAP_ACTIVE);
        // The pack's fire roaring out of the nozzle along the jet while it's on.
        if (active && this.lasting) {
          const w = root.getWorldMatrix();
          const at = Vector3.TransformCoordinates(new Vector3(0, 1.1, 0.7), w);
          const dir = Vector3.TransformNormal(new Vector3(0, 0.35, 1), w).normalize();
          this.lasting.want(`trap:${name}`, 'fire.trap', at, { up: dir });
          // A burning ring where the jet licks the floor (Fire VFX's fire_area; fireFx.ts).
          const ring = Vector3.TransformCoordinates(new Vector3(TRAP_RING_AT.x, TRAP_RING_AT.y, TRAP_RING_AT.z), w);
          this.lasting.want(`trapring:${name}`, 'fire.trapring', ring, ringPlace(1, 1, reduceFlashing()));
        }
        // The pack's fire stands in for the painted jet where it's drawn (the jet stays where it isn't).
        on(active && !this.lasting?.drawn(`trap:${name}`));
        pilot.setEnabled(!!(flags & TRAP_ENABLED));
        if (active) {
          const f = 1 + Math.sin(now * 0.05) * 0.06 + Math.sin(now * 0.031) * 0.05;
          flame.scaling.set(f, 1, f);
          core.scaling.set(1 / f, 1, 1 / f);
        }
        pilot.scaling.setAll(flags & TRAP_WARNING ? 2.2 : 1);
      },
    };
  }

  private crusher(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    this.box(`${name}_floor`, root, [3, 0.03, 3], [0, 0.015, 0], this.mat('hazard', '#e3b021'));
    for (const s of [-1, 1]) this.box(`${name}_rail${s}`, root, [0.2, 3.8, 0.2], [s * 1.6, 1.9, 0], this.mat('rail', '#4b525c'));
    const block = new TransformNode(`${name}_blockRoot`, this.scene);
    block.parent = root;
    this.box(`${name}_block`, block, [3, 0.8, 3], [0, 0.4, 0], this.mat('crusher', '#5e636b', { spec: 0.5 }));
    this.box(`${name}_teeth`, block, [2.8, 0.1, 2.8], [0, -0.05, 0], this.mat('teeth', '#2a2d33'));
    this.dangerArea(name, root, 'crusher');
    const top = 3.0;
    const bottom = 0.1;
    block.position.y = top;
    let y = top;
    return {
      root,
      update: (flags, _b, now, dt) => {
        const active = !!(flags & TRAP_ACTIVE);
        const target = active ? bottom : top;
        y += Math.sign(target - y) * Math.min(Math.abs(target - y), dt * (active ? 24 : 1.5));
        // Shudder before it drops.
        block.position.x = flags & TRAP_WARNING ? Math.sin(now * 0.09) * 0.03 : 0;
        block.position.y = y;
      },
    };
  }

  /** Falling rocks: boulders lodged overhead that shudder, drop when it fires and are back up there once it rearms. */
  private rockfall(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    const rocks = new TransformNode(`${name}_rocks`, this.scene);
    rocks.parent = root;
    const rock = [this.mat('rockfall', '#767261'), this.mat('rockfallDark', '#5e5e48')];
    for (const [i, [x, z, d]] of ([[-0.8, -0.5, 1.3], [0.7, -0.3, 1.1], [0.1, 0.7, 1.4], [-0.6, 0.9, 0.9], [0.9, 0.9, 0.8]] as const).entries()) {
      const r = CreateSphere(`${name}_rock${i}`, { diameter: d, segments: 3 }, this.scene);
      r.scaling.set(1, 0.75, 0.9);
      r.rotation.y = i;
      r.position.set(x, d * 0.35, z);
      r.material = rock[i % 2]!;
      r.parent = rocks;
    }
    for (const [x, z] of [[-1.2, 1.1], [1.0, -1.2], [0.3, 0.2]] as const) this.box(`${name}_scree${x}`, root, [0.4, 0.12, 0.3], [x, 0.06, z], rock[1]!);
    if (this.opts.editor) this.dangerArea(name, root, 'crusher');
    const top = 3.2;
    rocks.position.y = top;
    let y = top;
    return {
      root,
      update: (flags, _b, now, dt) => {
        const active = !!(flags & TRAP_ACTIVE);
        // Down fast when it fires; once it rearms the rocks are simply back up there.
        y = active ? Math.max(0.05, y - dt * 18) : top;
        rocks.position.x = flags & TRAP_WARNING ? Math.sin(now * 0.07) * 0.05 : 0;
        rocks.position.y = y;
      },
    };
  }

  private mine(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    const disc = CreateCylinder(`${name}_disc`, { diameter: 0.55, height: 0.12, tessellation: 16 }, this.scene);
    disc.parent = root;
    disc.position.y = 0.06;
    disc.material = this.mat('mine', '#3b4033', { spec: 0.3 });
    const light = CreateSphere(`${name}_light`, { diameter: 0.1, segments: 6 }, this.scene);
    light.parent = root;
    light.position.y = 0.14;
    const lightMat = this.ownMat('#ff2a2a', 1);
    light.material = lightMat;
    this.dangerArea(name, root, 'mine');
    return {
      root,
      update: (flags, _b, now) => {
        root.setEnabled(!(flags & TRAP_SPENT) && !(flags & TRAP_ACTIVE));
        const period = flags & TRAP_WARNING ? 90 : 900;
        // Reduce flashing: a gentle pulse, at most once a second, instead of the blink (fast when it's about to go).
        const armed = !!(flags & TRAP_ENABLED);
        const level = !armed ? 0 : reduceFlashing() ? blinkLevel(now / 1000, 1000 / period, true) : now % period < period * 0.4 ? 1 : 0;
        lightMat.emissiveColor = level ? Color3.FromHexString('#ff2a2a').scale(level) : Color3.Black();
      },
    };
  }

  private laser(name: string): Visual {
    const root = new TransformNode(name, this.scene);
    for (const s of [-1, 1]) this.box(`${name}_post${s}`, root, [0.16, 2.1, 0.16], [s * 1.58, 1.05, 0], this.mat('laserPost', '#2a2d33', { spec: 0.6 }));
    const beams: Mesh[] = [];
    for (const y of [0.4, 0.85, 1.3, 1.75]) beams.push(this.box(`${name}_beam${y}`, root, [3.0, 0.03, 0.03], [0, y, 0], this.mat('laserBeam', '#ff2040', { emissive: 1 })));
    this.dangerArea(name, root, 'laser');
    const show = (v: boolean) => beams.forEach((b) => b.setEnabled(v));
    show(!!this.opts.editor);
    return {
      root,
      update: (flags, _b, now) => {
        const active = !!(flags & TRAP_ACTIVE);
        const warn = !!(flags & TRAP_WARNING);
        // Reduce flashing: the warning shows the beams steady and faint instead of strobing them.
        const calm = reduceFlashing();
        show(active || (warn && (calm || now % 120 < 50)));
        for (const b of beams) b.visibility = calm && warn && !active ? 0.4 : 1;
      },
    };
  }
}

/**
 * Candle light: a gentle flicker round full brightness; with `blink` (per
 * second) it gutters, dropping near dark and flaring back at random moments.
 * With flashing reduced (`calm`) only a slow, slight sway, and no guttering.
 */
function candleFlicker(t: number, blink: number, seed: number, calm = false): number {
  if (calm) return 0.93 + 0.04 * Math.sin(t * 1.7 + seed);
  let k = 0.9 + 0.06 * Math.sin(t * 13 + seed) + 0.04 * Math.sin(t * 31 + seed * 2);
  if (blink) {
    const step = Math.floor(t * blink * 3);
    const r = Math.abs(Math.sin(step * 12.9898 + seed * 78.233) * 43758.5453) % 1;
    k *= r < 0.45 ? 0.08 + 0.25 * r : 1.1;
  }
  return k;
}

/**
 * Leave out a box's top face (CreateBox: six faces of two triangles each, the
 * fifth is +Y; double-sided boxes repeat the list back-facing).
 */
function dropBoxTop(box: Mesh): void {
  const idx = box.getIndices();
  const pos = box.getVerticesData('position');
  if (!idx || !pos) return;
  const keep: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]!;
    const b = idx[t + 1]!;
    const c = idx[t + 2]!;
    // A triangle whose corners are all at the top.
    const top = pos[a * 3 + 1]! > 0 && pos[b * 3 + 1]! > 0 && pos[c * 3 + 1]! > 0;
    if (!top) keep.push(a, b, c);
  }
  box.setIndices(keep);
}

/**
 * A door is a dozen or more boxes (planks, straps, a frame, posts and a lintel), each its own draw in the view and in
 * every shadow cascade: St. Jasper's oak doors were about 50 draws in view and as many again in the shadows. Parts that
 * move together (the same parent node: a leaf, a hinge, the frame) and share a material are merged into one mesh under
 * that node, in its space: the same triangles, moving the same way. The game only; MapMaker keeps the parts.
 */
export function mergeRigidParts(root: TransformNode): void {
  const groups = new Map<string, Mesh[]>();
  for (const m of root.getChildMeshes(false)) {
    if (!(m instanceof Mesh) || !m.parent || !m.material || m.skeleton || m.morphTargetManager || m.hasInstances || m.hasThinInstances) continue;
    if (m.billboardMode !== Mesh.BILLBOARDMODE_NONE || !m.getTotalVertices()) continue;
    const key = `${m.parent.uniqueId}|${m.material.uniqueId}`;
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const first = list[0]!;
    const parent = first.parent as TransformNode;
    const mat = first.material;
    const name = first.name;
    const toParent = parent.computeWorldMatrix(true).clone().invert();
    for (const m of list) m.computeWorldMatrix(true);
    let one: Mesh | null = null;
    try {
      one = Mesh.MergeMeshes(list, false, true);
    } catch {
      // Parts that can't be merged (different vertex layouts) stay as they are.
    }
    if (!one) continue;
    for (const m of list) m.dispose();
    // Merged in world space: back into the parent's space, under the parent, so it moves with it.
    one.bakeTransformIntoVertices(toParent);
    one.parent = parent;
    one.name = `${name}_parts`;
    one.material = mat;
    one.isPickable = false;
  }
}

/**
 * Doors of one style are the same merged parts at every doorway (mergeRigidParts: an oak door's frame, its dark and light
 * planks and its iron; a portcullis's grille and stone), and buttons the same post and plate: each was a draw of its own
 * in the view and in the shadow map, 40-odd draws for Flavius Rule's 28 gates and 24 for its 8 buttons. Parts with the same shape and material, wherever they hang, become GPU
 * instances of one source (parked out of sight), placed where the part was under the same node, so they swing and slide
 * as before: one draw a shape and material for every door in view. Parts with their own material (a door's lamp) stay
 * as they are. Returns the sources (the caller disposes them with the map). The game only; MapMaker keeps the parts.
 */
export function instanceRigidParts(roots: readonly TransformNode[], scene: Scene): Mesh[] {
  const groups = new Map<string, Mesh[]>();
  for (const root of roots) {
    for (const m of root.getChildMeshes(false)) {
      if (!(m instanceof Mesh) || m.isDisposed() || !m.material || m.skeleton || m.morphTargetManager || m.hasInstances || m.hasThinInstances) continue;
      if (m.billboardMode !== Mesh.BILLBOARDMODE_NONE || !m.getTotalVertices() || m.subMeshes?.length !== 1) continue;
      const key = partShapeKey(m);
      if (!key) continue;
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(m);
    }
  }
  const sources: Mesh[] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const first = list[0]!;
    const src = new Mesh(`sc_part_${sources.length}_${first.name}`, scene);
    VertexData.ExtractFromMesh(first, true, true).applyToMesh(src, false);
    src.material = first.material;
    src.sideOrientation = first.sideOrientation;
    src.isPickable = false;
    src.receiveShadows = first.receiveShadows;
    // Parked out of sight: only its instances draw.
    src.position.y = -10000;
    src.freezeWorldMatrix();
    const copies: InstancedMesh[] = [];
    // Its instances by name: the static shadow cache keeps the source (and so every copy) in a cascade's cached depth
    // while none of those that stand in it moves (stillCasters.ts).
    src.metadata = { stillCopies: copies };
    for (const m of list) {
      const inst = src.createInstance(m.name);
      copies.push(inst);
      inst.parent = m.parent;
      inst.position.copyFrom(m.position);
      if (m.rotationQuaternion) inst.rotationQuaternion = m.rotationQuaternion.clone();
      else inst.rotation.copyFrom(m.rotation);
      inst.scaling.copyFrom(m.scaling);
      inst.isPickable = false;
      inst.isVisible = m.isVisible;
      inst.setEnabled(m.isEnabled(false));
      m.dispose();
    }
    sources.push(src);
  }
  return sources;
}

/** A part's shape and material as a key: the same vertices, normals, UVs and triangles (hashed) and the same material. */
function partShapeKey(m: Mesh): string | null {
  const pos = m.getVerticesData('position');
  const idx = m.getIndices();
  if (!pos || !idx) return null;
  const norm = m.getVerticesData('normal');
  const uv = m.getVerticesData('uv');
  let h = 17;
  const add = (a: ArrayLike<number> | null) => {
    if (!a) {
      h = Math.imul(h, 31) | 0;
      return;
    }
    for (let k = 0; k < a.length; k++) h = (Math.imul(h, 31) + Math.round(a[k]! * 1000)) | 0;
  };
  add(pos);
  add(norm);
  add(uv);
  add(idx);
  const kinds = m.getVerticesDataKinds().sort().join(',');
  return `${m.material!.uniqueId}|${m.sideOrientation}|${kinds}|${pos.length}|${idx.length}|${h}`;
}

type SurfacePattern = 'ripples' | 'bands' | 'motes';

/** A surface pattern's pixels (RGBA, n × n, tiling): white on black, the scrolling texture's look (surfaceTexture). */
function surfacePatternPixels(kind: SurfacePattern): { px: Uint8Array; n: number } {
  if (kind === 'ripples') {
    const n = 128;
    const px = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const a = (x / n) * Math.PI * 2;
        const b = (y / n) * Math.PI * 2;
        const v = 0.5 + 0.18 * Math.sin(a * 3 + Math.sin(b * 2) * 1.5) + 0.14 * Math.sin(b * 5 + Math.cos(a * 2) * 2) + 0.08 * Math.sin((a + b) * 7);
        const i = (y * n + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = Math.round(Math.max(0, Math.min(1, 0.72 + (v - 0.5) * 0.9)) * 255);
        px[i + 3] = 255;
      }
    }
    return { px, n };
  }
  const n = 64;
  const px = new Uint8Array(n * n * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const motes = kind === 'motes' ? Array.from({ length: 22 }, () => [rnd() * n, rnd() * n, 1 + rnd() * 1.6] as const) : [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let v: number;
      if (kind === 'bands') v = 0.35 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin((y / n) * Math.PI * 2 * 6), 6) + 0.3 * Math.pow(0.5 + 0.5 * Math.sin((y / n) * Math.PI * 2 * 1 + x * 0.05), 12);
      else v = Math.max(0, ...motes.map(([mx, my, r]) => 1 - Math.hypot(Math.min(Math.abs(x - mx), n - Math.abs(x - mx)), Math.min(Math.abs(y - my), n - Math.abs(y - my))) / r));
      const i = (y * n + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = Math.round(Math.min(1, v) * 255);
      px[i + 3] = Math.round(Math.min(1, kind === 'bands' ? 0.5 + v * 0.5 : v) * 255);
    }
  }
  return { px, n };
}

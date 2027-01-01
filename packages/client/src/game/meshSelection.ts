import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { isParked } from '../content/parked.ts';
import type { HiddenMeshes } from './hiddenMeshes.ts';
import type { OneWall } from './oneWall.ts';

/**
 * Active-mesh candidates (docs/PERF_96.md, "Performance round 2"). Babylon walks every mesh in the scene twice a
 * frame (once for world matrices, once to pick what the camera draws), and a 48-player match has some 3,300: pooled
 * effect instances (sparks, chips, dust, blood drops, kept hidden for reuse), parked effect sources, characters out of
 * view or kept for reuse, and the shadow proxies only the shadow map draws. About half are switched off at any moment.
 * Each frame, once, the candidates are the meshes that are switched on (the same test Babylon makes first, read
 * straight off the node), less the frozen ones no camera draws (layer mask 0: the shadow proxies). Both walks then
 * skip the rest; what they do with each candidate is unchanged. With `skipParked` (`?perfoff=parkedsel` turns it off), the
 * parked instance sources too (content/parked.ts): a static model's merged meshes and levels, only ever drawn through
 * their instances, which activate them themselves. `walls` (oneWall.ts; `?perfoff=bodywalls`): each camera leaves out the bodies
 * that one wall of the level hides from it, too. `hidden` (hiddenMeshes.ts; `?perfoff=behindwalls`): and everything else that
 * stands wholly behind the level's walls, but what a fighter wears or holds.
 */

/** Babylon 9 keeps a node's own and its parents' enabled state here (Node.isEnabled reads the same two). */
interface NodeFlags {
  _nodeDataStorage?: { _isEnabled: boolean; _isParentEnabled: boolean };
}

export function selectLiveCandidates(scene: Scene, skipParked = false, bodies?: BodyCull, walls: () => OneWall | null = () => null, hidden: () => HiddenMeshes | null = () => null): () => void {
  const list: AbstractMesh[] = [];
  const view = { data: list, length: 0 };
  // Per camera (bodies): the frame's candidates less the skinned meshes of bodies out of that camera's view, or behind a wall.
  const owners: (BodyEntry | undefined)[] = [];
  const kept: AbstractMesh[] = [];
  const keptView = { data: kept, length: 0 };
  let picking = false;
  let frame = -1;
  const original = scene.getActiveMeshCandidates;
  const before = scene.onBeforeActiveMeshesEvaluationObservable.add(() => (picking = true));
  const after = scene.onAfterActiveMeshesEvaluationObservable.add(() => (picking = false));
  scene.getActiveMeshCandidates = () => {
    const f = scene.getFrameId();
    if (f !== frame) {
      frame = f;
      const all = scene.meshes;
      let n = 0;
      for (let i = 0; i < all.length; i++) {
        const m = all[i]!;
        const flags = (m as unknown as NodeFlags)._nodeDataStorage;
        if (flags ? !flags._isEnabled || !flags._isParentEnabled : !m.isEnabled()) continue;
        if (m.layerMask === 0 && m.isWorldMatrixFrozen) continue;
        // Parked instance sources (content/parked.ts): their instances activate them; the walk only found them out of view.
        if (skipParked && isParked(m)) continue;
        list[n++] = m;
      }
      list.length = n;
      view.length = n;
      if (bodies) {
        owners.length = n;
        const any = bodies.bodies.size > 0;
        for (let i = 0; i < n; i++) {
          const m = list[i]!;
          owners[i] = any && m.skeleton && m.alwaysSelectAsActiveMesh ? bodies.owner(m) : undefined;
        }
      }
    }
    const planes = scene.frustumPlanes;
    if (!picking || !planes?.length) return view as unknown as ReturnType<Scene['getActiveMeshCandidates']>;
    const camera = scene.activeCamera;
    const transform = scene.getTransformMatrix().m;
    let out = 0;
    if (bodies) {
      bodies.left = 0;
      if (bodies.bodies.size) {
        const level = walls();
        out = bodies.test(planes, level?.ready && camera && level.look(camera, transform) ? level : undefined);
      }
    }
    const rest = hidden();
    const hiding = rest && camera && rest.look(camera, transform) ? rest : null;
    if (!out && !hiding) return view as unknown as ReturnType<Scene['getActiveMeshCandidates']>;
    let k = 0;
    for (let i = 0; i < view.length; i++) {
      if (owners[i]?.out) {
        bodies!.left++;
        continue;
      }
      const m = list[i]!;
      // (What a fighter wears or holds goes with them.)
      if (hiding?.leaves(m) && !(m.parent && bodies?.owner(m))) continue;
      kept[k++] = m;
    }
    kept.length = k;
    keptView.length = k;
    return keptView as unknown as ReturnType<Scene['getActiveMeshCandidates']>;
  };
  return () => {
    scene.getActiveMeshCandidates = original;
    scene.onBeforeActiveMeshesEvaluationObservable.remove(before);
    scene.onAfterActiveMeshesEvaluationObservable.remove(after);
  };
}

/**
 * A mesh whose material never changes once it is built, for freezeStaticMaterials (the root's name says what it is):
 * - the level and the props (`map_`, `prop_`, `static_`), with a frozen world matrix;
 * - (core-feel pass, speed, 2026-12-12; `tools/perf/frozen-census.mjs`) trees and shrubs (`env_`, their hidden templates
 *   `env_tpl_` and their shadow-only stand-ins `envshadow_` too: all three share the bark and leaf materials), grass and flowers (`foliage_`), paths (`path_`) and the backdrop's props (`backdrop_merged_`,
 *   `backdrop_batch_`, `backdrop_shadow_`, `backdrop_fade_`: propBatches.ts makes them exactly as it makes the level's
 *   `static_` ones, and they share materials such as `kit_stone` with those).
 *   Wind, fading at range and the grass bending are their plugins' uniforms and per-copy buffers, bound on every draw
 *   whether the material is frozen or not; nothing sets their colours, textures or alpha after they are made.
 * Not: anything skinned; the sky box and the clouds (the day cycle and smoke change them); characters and held guns
 * (hit flashes, fades, finishes); set pieces' fixtures; glass; effects.
 */
export function neverChangesMaterial(m: AbstractMesh): boolean {
  if (m.skeleton || m.infiniteDistance) return false;
  let root: { name: string; parent: unknown } = m;
  while (root.parent) root = root.parent as typeof root;
  if (/^(env_|envshadow_|foliage_|path_|backdrop_(merged|batch|shadow|fade)_)/.test(root.name)) return true;
  return m.isWorldMatrixFrozen && /^(map_|prop_|static_)/.test(root.name);
}

/** Frames a static mesh's material waits after the mesh comes (shadows and the like are set on it in its first frames). */
const SETTLE_FRAMES = 120;
/** Materials are looked at for freezing this often (frames). */
const FREEZE_EVERY = 60;
/**
 * Milliseconds of a frame spent freezing. Babylon walks every mesh of the scene for each material it freezes, so all of
 * them at once held one frame of a big map 100 to 250 ms, two seconds into play (docs/perf/2026-12-26-first-minute).
 */
export const FREEZE_BUDGET_MS = 2;

interface Freezable {
  isFrozen: boolean;
  freeze(): void;
  unfreeze(): void;
  getClassName(): string;
}

/**
 * Static materials frozen (docs/PERF_96.md, "Performance round 2"): a frozen material skips working out its shader
 * defines and most of its uniforms on every draw. Frozen are the materials that only static meshes (`isStatic`: the
 * level and the props) use, once those have been in the scene SETTLE_FRAMES; nothing changes those materials after
 * they are made, and every map light is in the clustered container, so each mesh sees the same lights. A new mesh
 * drawn with a frozen material thaws it; it freezes again once that mesh has settled. Those found ready wait in a line
 * and freeze a few a frame (FREEZE_BUDGET_MS, one at the least); a new mesh takes its material out of the line, and each
 * look makes the line again from what the scene then holds.
 */
export function freezeStaticMaterials(scene: Scene, isStatic: (m: AbstractMesh) => boolean, now: () => number = () => performance.now()): () => void {
  const born = new WeakMap<AbstractMesh, number>();
  const frozen = new Set<Freezable>();
  const waiting = new Set<Freezable>();
  const added = scene.onNewMeshAddedObservable.add((m) => {
    born.set(m, scene.getFrameId());
    const mat = m.material as Freezable | null;
    if (mat) waiting.delete(mat);
    if (mat && frozen.has(mat)) {
      mat.unfreeze();
      frozen.delete(mat);
    }
  });
  const look = (frame: number) => {
    const ok = new Map<Freezable, boolean>();
    for (const m of scene.meshes) {
      const mat = m.material as Freezable | null;
      if (!mat || mat.isFrozen) continue;
      const kind = mat.getClassName();
      const fine = (kind === 'StandardMaterial' || kind === 'PBRMaterial') && isStatic(m) && frame - (born.get(m) ?? -Infinity) > SETTLE_FRAMES;
      ok.set(mat, (ok.get(mat) ?? true) && fine);
    }
    waiting.clear();
    for (const [mat, fine] of ok) if (fine) waiting.add(mat);
  };
  const tick = scene.onAfterRenderObservable.add(() => {
    const frame = scene.getFrameId();
    if (frame % FREEZE_EVERY === 0) look(frame);
    if (!waiting.size) return;
    const start = now();
    for (const mat of waiting) {
      waiting.delete(mat);
      if (mat.isFrozen) continue;
      mat.freeze();
      frozen.add(mat);
      if (now() - start >= FREEZE_BUDGET_MS) break;
    }
  });
  return () => {
    added.remove();
    tick.remove();
    for (const m of frozen) m.unfreeze();
    frozen.clear();
    waiting.clear();
  };
}

/**
 * Bodies left out of the views that can't see them (docs/perf/2026-12-13-split-baseline.md, "Per-camera body culling").
 * A skinned body's meshes are drawn without a bounds test (`alwaysSelectAsActiveMesh`: their bind-pose bounds don't
 * follow the pose), so every camera drew every body, and with two seats each view drew 6 to 15 it couldn't see. Here
 * each body gets a fixed, generous box round where it stands (sized from its own bind pose, scaled look included, and
 * grown for any pose: reaching up a ladder, lying prone, sliding, aiming a long gun), and a camera's candidates leave out
 * the skinned meshes of the bodies whose box is wholly outside that camera's frustum. Only during a camera's own pick of
 * what it draws: shadow maps keep their own lists and still draw them. Held guns and the rest under the body keep
 * Babylon's own bounds test. The view registers only bodies that may be left out: not a seat's own body, not riders, not
 * your own hidden body, not under a canopy or on a zipline. The fallen go by a room of their own (`lay`,
 * fallenBodies.ts). `?perfoff=bodycull`.
 */
export interface BodyExtents {
  /** Bind pose, from the body's feet (its root): the highest point, the lowest (≤ 0 below the feet), the farthest sideways. */
  top: number;
  bottom: number;
  reach: number;
}

/** How much a pose can reach past the bind pose's height (arms up a ladder, a jump's tuck) and past its span (prone, a slide). */
export const BODY_POSE_UP = 1.35;
export const BODY_POSE_OUT = 1.25;
/** Lying down reaches about the body's height from its feet. */
export const BODY_LIE = 0.75;
/** Metres added all round. */
export const BODY_MARGIN = 0.4;

/** The box's half width, height above the feet and depth below them, from the bind pose's extents. */
export function bodyBox(e: BodyExtents): { half: number; up: number; down: number } {
  const top = Math.max(e.top, 0.5);
  return {
    half: Math.max(e.reach, BODY_LIE * top) * BODY_POSE_OUT + BODY_MARGIN,
    up: top * BODY_POSE_UP + BODY_MARGIN,
    down: Math.max(0, -e.bottom) + 0.25 * top + BODY_MARGIN,
  };
}

/**
 * How far from its pelvis any point of a fallen body can be, however physics bends and flings its limbs: as far as it is tall, or its
 * arms are wide if that is more, and the margin. Worked out for each of the 195 characters and the mannequin, skin and bones, with
 * every joint free to turn any way: 1.04 m (the smallest) to 1.87 m (the biggest), and at least half a metre under this.
 */
export const fallenReach = (e: BodyExtents): number => Math.max(e.top, e.reach, 0.5) + BODY_MARGIN;

/** Planes as Babylon keeps them (a point is inside when normal·p + d ≥ 0 for all). */
interface PlaneLike {
  normal: { x: number; y: number; z: number };
  d: number;
}

/** Whether an axis-aligned box touches a frustum (its farthest corner along each plane's normal is tested). */
export function boxInFrustum(planes: readonly PlaneLike[], minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): boolean {
  for (const p of planes) {
    const n = p.normal;
    const x = n.x >= 0 ? maxX : minX;
    const y = n.y >= 0 ? maxY : minY;
    const z = n.z >= 0 ? maxZ : minZ;
    if (n.x * x + n.y * y + n.z * z + p.d < 0) return false;
  }
  return true;
}

interface BodyEntry {
  x: number;
  y: number;
  z: number;
  half: number;
  up: number;
  down: number;
  out: boolean;
  /** This frame: a camera drew it; a wall hid it from one that would have. */
  seen: boolean;
  walled: boolean;
  /** It lies dead (`lay`: physics moves it), or is no fighter at all (`around`): its pose never waits. */
  fallen: boolean;
}

/** The bodies that may be left out this frame (filled by the view before the frame is drawn, cleared each frame). */
export class BodyCull {
  readonly bodies = new Map<object, BodyEntry>();
  /** The bodies of the frame before that the level's walls hid from every camera they stood before (their poses may wait: view.ts). */
  readonly behind = new Set<object>();
  private pool: BodyEntry[] = [];
  private used = 0;
  /** Skinned meshes left out by the last camera (for the perf tools). */
  left = 0;
  clear(): void {
    this.behind.clear();
    for (const [root, b] of this.bodies) if (b.walled && !b.seen && !b.fallen) this.behind.add(root);
    this.bodies.clear();
    this.used = 0;
  }
  /** A body whose root (the node its meshes hang under) stands at x, y, z (its feet). */
  place(root: object, x: number, y: number, z: number, e: BodyExtents): void {
    const b = bodyBox(e);
    this.put(root, x, y, z, b.half, b.up, b.down, false);
  }
  /** A fallen body whose pelvis is at `at`; with `also`, it is on its way between there and that place (its feet). */
  lay(root: object, at: { x: number; y: number; z: number }, e: BodyExtents, also: { x: number; y: number; z: number } = at): void {
    const r = fallenReach(e);
    const up = Math.abs(at.y - also.y) / 2 + r;
    this.put(root, (at.x + also.x) / 2, (at.y + also.y) / 2, (at.z + also.z) / 2, Math.max(Math.abs(at.x - also.x), Math.abs(at.z - also.z)) / 2 + r, up, up, true);
  }
  /** Something skinned that isn't a person (a sheep grenade), all of it within `reach` of `at`. */
  around(root: object, at: { x: number; y: number; z: number }, reach: number): void {
    this.put(root, at.x, at.y, at.z, reach, reach, reach, true);
  }
  private put(root: object, x: number, y: number, z: number, half: number, up: number, down: number, fallen: boolean): void {
    // (Asked for again before the next `clear`, a picture drawn twice: its place is written over.)
    const entry = this.bodies.get(root) ?? (this.pool[this.used++] ??= { x: 0, y: 0, z: 0, half: 0, up: 0, down: 0, out: false, seen: false, walled: false, fallen: false });
    entry.x = x;
    entry.y = y;
    entry.z = z;
    entry.half = half;
    entry.up = up;
    entry.down = down;
    entry.out = entry.seen = entry.walled = false;
    entry.fallen = fallen;
    this.bodies.set(root, entry);
  }
  /** Marks each body in or out of a camera's frustum, out too if one wall hides it (`walls`); how many are out. */
  test(planes: readonly PlaneLike[], walls?: OneWall): number {
    let out = 0;
    for (const [root, b] of this.bodies) {
      const before = boxInFrustum(planes, b.x - b.half, b.y - b.down, b.z - b.half, b.x + b.half, b.y + b.up, b.z + b.half);
      const walled = before && !!walls?.hides(root, b);
      b.out = !before || walled;
      if (walled) b.walled = true;
      if (b.out) out++;
      else b.seen = true;
    }
    return out;
  }
  /** The body a mesh belongs to (its nearest registered ancestor), or undefined. */
  owner(m: { parent: unknown }): BodyEntry | undefined {
    let n = m.parent as { parent: unknown } | null;
    for (let depth = 0; n && depth < 16; depth++) {
      const b = this.bodies.get(n);
      if (b) return b;
      n = n.parent as { parent: unknown } | null;
    }
    return undefined;
  }
}

/** A body's extents from its skinned meshes' bind-pose bounds, measured from its root (where its feet are). */
export function measureBody(meshes: readonly AbstractMesh[], root: TransformNode): BodyExtents | null {
  root.computeWorldMatrix(true);
  const { x, y, z } = root.absolutePosition;
  let top = -Infinity;
  let bottom = Infinity;
  let reach = 0;
  const chain: TransformNode[] = [];
  for (const m of meshes) {
    if (!m.skeleton || m.isDisposed()) continue;
    // Its parents' matrices first, from the root down (they may not have been worked out this frame yet).
    chain.length = 0;
    for (let n = m.parent; n && n !== root; n = n.parent) chain.push(n as TransformNode);
    for (let i = chain.length - 1; i >= 0; i--) chain[i]!.computeWorldMatrix(true);
    m.computeWorldMatrix(true);
    for (const v of m.getBoundingInfo().boundingBox.vectorsWorld) {
      if (v.y - y > top) top = v.y - y;
      if (v.y - y < bottom) bottom = v.y - y;
      const r = Math.hypot(v.x - x, v.z - z);
      if (r > reach) reach = r;
    }
  }
  return top > -Infinity ? { top, bottom, reach } : null;
}

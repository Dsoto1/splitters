import type { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Node } from '@babylonjs/core/node';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { perfOn } from './perfSwitches.ts';

/**
 * A node's world matrix brought up to date, as `computeWorldMatrix(true)` does, without working out again what is
 * already up to date (docs/CHARACTERS.md, "Hand fitting: the same fit for less").
 *
 * Babylon's forced compute works out the whole chain above the node again, every time: for a finger joint that is
 * 15 to 20 matrices (the fingers, hand, arm, spine, hips, the glTF root and the body's holders). Fitting the hands
 * reads and turns joints a few hundred times a frame (a palm's side, a knuckle, a joint's turn in the skeleton's
 * space), so your own first-person hands worked out about 3,000 world matrices a frame, most of them unchanged since
 * the read before (measured 2026-11-23).
 *
 * Here only the stale part of the chain is worked out, top down: a node is stale when its own place, turn or scale
 * changed since it was last worked out (Babylon's own dirty flags, `isSynchronized`), or its parent was worked out
 * again since. Every matrix comes out as the forced compute makes it (the same inputs, the same sums), which the
 * `characters` e2e checks (`__freshCheck`). A camera with no parent may top the chain (the arms-only first-person view
 * hangs from the eye); a chain with anything else but plain transform nodes in it (a camera with a parent, a frozen
 * matrix, a billboard, a mesh in the stale part) takes the forced compute as before. `?perfoff=gripfit` turns it off.
 */
export function freshWorld(n: TransformNode): Matrix {
  if (!gripFitOn()) return n.computeWorldMatrix(true);
  try {
    return fresh(n);
  } finally {
    // Emptied after every use: a chain left here held the last body's nodes, and through them its whole scene, after
    // the match ended (a MapMaker Test's ended match stayed in memory until the next: docs/PERF_EDITOR_IDLE_2026-11-24.md).
    // (Its places stay: with `length = 0` every call grew a new list, some hundred a picture in a fight.)
    while (chained > 0) CHAIN[--chained] = undefined;
  }
}

/** A node up to date with everything above it, all of which stands still for now (settledUnder). */
let settled: TransformNode | null = null;

/**
 * `work`, in which nothing from `base` up is moved: a chain that comes to `base` needn't be looked at any further. The hands
 * are placed under a chest that is done for this picture, and every look at a finger went on up through the spine, the hips
 * and the body's holders: in a fight of 64 the looking alone was 0.48 ms a picture, more than the matrices worked out
 * (docs/perf/2026-12-28-parts-at-rest).
 */
export function settledUnder(base: TransformNode, work: () => void): void {
  const was = settled;
  if (gripFitOn()) {
    freshWorld(base);
    settled = base;
  }
  try {
    work();
  } finally {
    settled = was;
  }
}

function fresh(n: TransformNode): Matrix {
  const chain = CHAIN;
  let p: unknown = n;
  // A camera with no parent at the top (the arms-only first-person view hangs from the eye): brought up to date by its
  // own cache (a change counts up its `_childUpdateId`), then the chain under it as under any parent. Before
  // 2026-12-07 every read under the eye took the forced compute of the whole chain, which made the first-person pistol
  // hold's seam measures 9 ms a frame (docs/perf/2026-12-07-hands-cost.md).
  let top: Inside | null = null;
  while (p) {
    if (p === settled) {
      top = p as unknown as Inside;
      break;
    }
    if (!(p instanceof TransformNode)) {
      if (!(p instanceof Camera) || p.parent) return forced(n);
      p.getWorldMatrix();
      top = p as unknown as Inside;
      break;
    }
    chain[chained++] = p;
    p = p.parent;
  }
  // Top down: the first stale node, then everything under it, worked out again; a node whose parent was worked out
  // again is stale too (its `_parentUpdateId` would no longer match).
  let redo = false;
  for (let i = chained - 1; i >= 0; i--) {
    const node = chain[i]!;
    const t = node as unknown as Inside;
    if (!redo) {
      const parent = (i + 1 < chained ? (chain[i + 1] as unknown as Inside) : null) ?? top;
      const synced = !t._isDirty && t._isSynchronized() && (!parent || (!parent._isDirty && t._parentUpdateId === parent._childUpdateId));
      if (synced) continue;
      redo = true;
    }
    // (Only plain transform nodes are worked out one at a time: a mesh's own compute does more, a frozen or billboard
    // matrix isn't the plain sum.)
    if (!plain(node)) return forced(n);
    t._isDirty = true;
    node.computeWorldMatrix(false);
  }
  if (check) checkFresh(n);
  return n.getWorldMatrix();
}

/**
 * Everything under `top` that has moved with it: `top` and each node below it worked out once, a parent before its
 * children, to the same matrices as a forced compute of each (a mesh's own matrix is left to its drawing, as before).
 * Forced one by one, each of a body's joints worked its whole chain out again: some 700 matrices for 70 joints, every
 * picture you see your own body in (docs/perf/2026-12-28-own-body-joints).
 */
export function freshDown(top: TransformNode): void {
  top.computeWorldMatrix(true);
  if (!gripFitOn()) {
    for (const n of top.getDescendants(false)) if (n instanceof TransformNode && !(n instanceof AbstractMesh)) n.computeWorldMatrix(true);
  } else down(top);
}

function down(parent: TransformNode): void {
  const children = (parent as unknown as Family)._children;
  if (!children) return;
  for (let i = 0; i < children.length; i++) {
    const n = children[i]!;
    if (!(n instanceof TransformNode)) continue;
    if (!(n instanceof AbstractMesh)) {
      const t = n as unknown as Inside;
      // (What hangs from a mesh finds its parent not worked out here: the forced compute sees to that one too.)
      if (parent instanceof AbstractMesh || !plain(n)) n.computeWorldMatrix(true);
      else {
        t._isDirty = true;
        n.computeWorldMatrix(false);
      }
    }
    down(n);
  }
}

/** Is its matrix the plain sum of its place, turn and scale under its parent (not frozen, not a billboard, no mesh)? */
function plain(n: TransformNode): boolean {
  const t = n as unknown as Inside;
  return !t._isWorldMatrixFrozen && !t._transformToBoneReferal && n.billboardMode === 0 && !n.infiniteDistance && n.getClassName() === 'TransformNode';
}

let on: boolean | null = null;
/** Whether the hand fitting's savings are on (`?perfoff=gripfit` turns them off): this, and slideSupport's. */
export function gripFitOn(): boolean {
  return (on ??= perfOn('gripfit'));
}
/**
 * Tests and measurements: the savings on or off in this page (null: as `?perfoff=` says). `window.__gripFit(on)` does
 * the same from a page (tools: the same build measured both ways, turn about, in one page).
 */
export function setGripFit(v: boolean | null): void {
  on = v;
}
(globalThis as unknown as { __gripFit: typeof setGripFit }).__gripFit = setGripFit;

/** Babylon's own bookkeeping, read here (the public `isSynchronized` asks the same of every ancestor again, each call). */
type Inside = { _isDirty: boolean; _isSynchronized(): boolean; _parentUpdateId: number; _childUpdateId: number; _isWorldMatrixFrozen: boolean; _transformToBoneReferal: unknown };

/** Babylon's own list of what hangs from a node (`getDescendants` makes a new one, of everything below, each call). */
type Family = { _children: Node[] | null };

const CHAIN: (TransformNode | undefined)[] = [];
/** How many of its places the call under way uses. */
let chained = 0;

/** Tests: nodes still held from the last call (always 0: nothing kept after a call). */
export function freshChainHeld(): number {
  return CHAIN.filter(Boolean).length;
}

function forced(n: TransformNode): Matrix {
  return n.computeWorldMatrix(true);
}

/**
 * The check (`window.__freshCheck = true` before a match or the grip page starts; the `characters` e2e): every matrix
 * freshWorld gives compared with the forced compute's, number for number. Counts in `window.__freshCheck` afterwards.
 */
const check = typeof window !== 'undefined' && !!(window as { __freshCheck?: unknown }).__freshCheck;
const stats = { calls: 0, differing: 0, worst: 0 };
if (check) (window as unknown as { __freshCheck: typeof stats }).__freshCheck = stats;

function checkFresh(n: TransformNode): void {
  const mine = n.getWorldMatrix().asArray().slice();
  const theirs = n.computeWorldMatrix(true).asArray();
  stats.calls++;
  let worst = 0;
  for (let i = 0; i < 16; i++) worst = Math.max(worst, Math.abs(mine[i]! - theirs[i]!));
  if (worst > 0) {
    stats.differing++;
    stats.worst = Math.max(stats.worst, worst);
  }
}

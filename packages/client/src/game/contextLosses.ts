import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Node } from '@babylonjs/core/node';
import type { Scene } from '@babylonjs/core/scene';

/**
 * The WebGL context's losses this session, for the performance report (Pause → Settings → Copy performance report):
 * when it went, when it came back, and when every character was drawn again. A lost context (the GPU reset, or ran
 * out of memory) takes every texture, buffer and shader with it; Babylon rebuilds them on its return, and the
 * characters' KTX2 maps are transcoded again from their files first (GameView.contextRestored).
 */
interface Loss {
  /** Wall-clock time it went (ms since 1970). */
  at: number;
  /** How long until the context came back (ms), and then until every character was drawn again (ms). */
  back?: number;
  bodies?: number;
  /** Characters still waiting for their maps when the wait stopped (0: all back). */
  missing?: number;
  /** The next loss came while its characters were still coming back (that one's line tells the rest). */
  interrupted?: boolean;
}

const losses: Loss[] = [];
let lostAt = 0;
let restoredAt = 0;

const now = () => performance.now();

export function noteContextLost(): void {
  const prev = losses[losses.length - 1];
  if (prev && prev.back !== undefined && prev.bodies === undefined) prev.interrupted = true;
  losses.push({ at: Date.now() });
  lostAt = now();
}

export function noteContextRestored(): void {
  const l = losses[losses.length - 1];
  restoredAt = now();
  if (l) l.back = Math.round(restoredAt - lostAt);
}

/** Every character drawn again since the last restore (`missing` still waiting when the wait gave up). */
export function noteBodiesBack(missing = 0): void {
  const l = losses[losses.length - 1];
  if (l && l.bodies === undefined) {
    l.bodies = Math.round(now() - restoredAt);
    l.missing = missing;
  }
}

export function contextLossCount(): number {
  return losses.length;
}

const clock = (t: number) => new Date(t).toISOString().slice(11, 19);
const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** The report's line: "not lost", or each loss with its time and how long things took to come back. */
export function contextLossLine(): string {
  if (!losses.length) return 'WebGL context not lost';
  const each = losses.map((l) => {
    const parts = [`at ${clock(l.at)} UTC`];
    parts.push(l.back === undefined ? 'not back yet' : `back after ${sec(l.back)}`);
    if (l.back !== undefined) parts.push(l.interrupted ? 'lost again before every character was drawn' : l.bodies === undefined ? 'characters still coming back' : l.missing ? `${l.missing} characters still undrawn after ${sec(l.bodies)}` : `characters drawn again after ${sec(l.bodies)}`);
    return parts.join(', ');
  });
  return `WebGL context lost ${losses.length} time${losses.length === 1 ? '' : 's'}: ${each.join('; ')}`;
}

/** Tests: forget the session's losses. */
export function resetContextLosses(): void {
  losses.length = 0;
  lostAt = restoredAt = 0;
}

/**
 * Whether a character's body can be drawn: every map on its shown meshes is in. After a lost context came back its
 * KTX2 maps are transcoded again, and until then Babylon skips the mesh (GameView.contextRestored). A mesh counts by its
 * own switch and its parts' within the body, not by the body's or the character's: a character out of view in a crowd
 * (its node switched off), or one not posed yet, is still waiting, and keeps its capsule when it comes back into view
 * (GPT graphics-recovery audit GR02: it was counted as drawn, and came back with neither body nor capsule). A part the
 * body hides itself (a low-detail copy not shown) doesn't hold it back.
 */
export function bodyDrawable(anim: { ch?: { root: TransformNode } } | object): boolean {
  const root = (anim as { ch?: { root?: TransformNode } }).ch?.root;
  if (!root) return true;
  for (const m of root.getChildMeshes(false)) {
    if (!shownInBody(m, root) || !m.isVisible || !m.material || m.getTotalVertices() === 0) continue;
    for (const t of m.material.getActiveTextures()) if (!t.isReady()) return false;
  }
  return true;
}

/** Whether `node` and its parents below `root` are switched on (`root` and what is above it aside). */
function shownInBody(node: Node, root: Node): boolean {
  for (let n: Node | null = node; n && n !== root; n = n.parent) if (!n.isEnabled(false)) return false;
  return true;
}

/** What a Babylon buffer offers here (Buffer and VertexBuffer alike). */
interface Refillable {
  isUpdatable(): boolean;
}

/**
 * After a lost context came back: every mesh's thin-instance buffers filled again from the arrays Babylon keeps for
 * them (no copy made: the matrices and colours are in the page already). Babylon rebuilds a buffer from the data it
 * kept, but an updatable buffer updated for its first N copies (thinInstanceBufferUpdated, which every batch, the
 * environment's trees and rocks and the glass do as copies come and go) keeps none: it came back the size it was and
 * all zeros, every copy collapsed to nothing (Maple Court: 183 of 690 meshes, the trees and the prop batches with levels
 * of detail; GPT graphics-recovery audit GR01, where the thin instances were thought unaffected). Static buffers keep
 * their data and are left to Babylon. Returns how many meshes it filled.
 */
export function refillThinInstances(scene: Scene): number {
  let filled = 0;
  for (const m of scene.meshes) {
    if (m.isDisposed()) continue;
    const store = (m as unknown as { _thinInstanceDataStorage?: { instancesCount: number; matrixData: Float32Array | null; matrixBuffer: (Refillable & { updateDirectly(d: Float32Array, o: number, n?: number): void }) | null; previousMatrixData?: Float32Array | null; previousMatrixBuffer?: (Refillable & { updateDirectly(d: Float32Array, o: number, n?: number): void }) | null } })._thinInstanceDataStorage;
    const count = store?.instancesCount ?? 0;
    if (!store || !count) continue;
    let any = false;
    if (store.matrixBuffer?.isUpdatable() && store.matrixData) {
      store.matrixBuffer.updateDirectly(store.matrixData, 0, count);
      any = true;
    }
    if (store.previousMatrixBuffer?.isUpdatable() && store.previousMatrixData) store.previousMatrixBuffer.updateDirectly(store.previousMatrixData, 0, count);
    const user = (m as unknown as { _userThinInstanceBuffersStorage?: { data: Record<string, Float32Array>; vertexBuffers: Record<string, (Refillable & { updateDirectly(d: Float32Array, o: number): void }) | undefined> } })._userThinInstanceBuffersStorage;
    for (const kind in user?.vertexBuffers ?? {}) {
      const vb = user!.vertexBuffers[kind];
      const data = user!.data[kind];
      if (!vb?.isUpdatable() || !data) continue;
      vb.updateDirectly(data, 0);
      any = true;
    }
    if (any) filled++;
  }
  return filled;
}

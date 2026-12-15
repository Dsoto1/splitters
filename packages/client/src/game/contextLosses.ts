import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Node } from '@babylonjs/core/node';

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

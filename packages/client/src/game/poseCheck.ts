/**
 * The pose check (owner, 2026-11-22, "add a quiet check"): a third-person body drawn standing in its bind pose (the
 * T-pose) for more than a moment, or never posed since it was shown, is noticed and written down, once per body per
 * match, so the next game that shows one says which body it was and why (docs/CHARACTERS.md, "The pose check").
 *
 * The owner saw one once (St. Jasper's, Team Deathmatch, spectating with the free camera: a green-hooded ranger standing
 * in a T on a white ring, no gun) and it couldn't be reproduced (`wip/fix-tpose-1122`). The check is cheap: GameView
 * hands it its on-screen characters POSE_CHECK_EVERY_MS apart (a few times a second), and each body costs a comparison
 * of a few of its drawn skin matrices (CharacterAnimator.drawnBindPose) and a counter (CharacterAnimator.poses).
 *
 * Quiet: nothing on screen. A report goes to the console (`[pose-check]`), to `window.__poseReports`, to this
 * browser's storage (POSE_REPORTS_KEY, the last POSE_REPORTS_KEPT) and into the performance report (Pause → Settings →
 * Copy performance report). Off in `?test=1` runs unless a test turns it on (`window.__poseCheck = true`).
 */

import { testMode } from '../testMode.ts';

/** How often GameView looks (ms). */
export const POSE_CHECK_EVERY_MS = 250;
/** Drawn in the bind pose, on screen, for this long (ms): a report. */
export const BIND_HOLD_MS = 600;
/** Alive and on screen this long (ms) without a single evaluated pose since it was shown or given to a player: a report. */
export const UNPOSED_HOLD_MS = 1000;
/**
 * And for at least this many drawn frames (both reasons): on a slow page (a frame a second) a far character's animation
 * steps every few frames (animLod.ts, up to every 12th, after waiting for its own phase), so time alone called bodies
 * that were simply waiting for their next evaluation "never posed".
 */
export const HOLD_FRAMES = 30;
/** Reports kept in this browser (newest last). */
export const POSE_REPORTS_KEPT = 20;
export const POSE_REPORTS_KEY = 'tt.poseReports';
/** Reports a match writes at most in play (one body per report). */
export const POSE_REPORTS_PER_MATCH = 8;
/** And apart from those: reports in the match's first moments (STARTUP_MS) and of palettes that aren't a pose (A02). */
export const POSE_REPORTS_STARTUP = 4;
export const POSE_REPORTS_INVALID = 2;
/** The match's first moments (ms from the check's first look): bodies still loading and taking their first pose. */
export const STARTUP_MS = 5000;

/** What GameView knows of one drawn character body, each look. */
export interface PoseSample {
  /** The body's identity for this match (one avatar's life with this body). */
  key: object;
  /** Drawn and on screen (enabled, in the camera's view, not your own hidden body). */
  visible: boolean;
  alive: boolean;
  /** Its drawn skin is the bind pose (CharacterAnimator.drawnBindPose: the arms set as the chest is); null: can't tell. */
  bind: boolean | null;
  /** Evaluated poses so far (CharacterAnimator.poses). */
  poses: number;
  /**
   * Frames the body was really drawn in a view since the last look (CharacterAnimator.submissions; GPT audit A02).
   * A hold is counted over these frames only, and a body not drawn since the last look counts as not shown, whatever
   * `visible` says. Undefined (older callers, tests): every scene frame counts, as before.
   */
  submitted?: number;
  /** Its skin isn't a pose at all (zero or not-a-number matrices): reported apart from the bind pose, if at all. */
  invalid?: boolean;
  /** The details written down when it is reported (only then). */
  details: () => Record<string, unknown>;
}

export type PoseReason = 'bind' | 'unposed' | 'invalid';

export interface PoseReport {
  reason: PoseReason;
  /** How long it had been so when reported (ms). */
  forMs: number;
  at: string;
  [k: string]: unknown;
}

interface Track {
  /** When it was last seen not visible → visible, and its pose count then. */
  shownAt: number;
  shownFrame: number;
  posesAtShow: number;
  /** Since when its skin has been the bind pose while visible (-1: not). */
  bindSince: number;
  bindFrame: number;
  /** Frames drawn in a view while shown, and while in the bind pose (with `submitted`; else scene frames). */
  shownDrawn: number;
  bindDrawn: number;
  invalidSince: number;
  reported: boolean;
  seen: boolean;
}

/** Whether the check runs on this page: always in play, off in `?test=1` unless a test sets `window.__poseCheck`. */
export function poseCheckOn(): boolean {
  const flag = (globalThis as { __poseCheck?: boolean }).__poseCheck;
  if (typeof flag === 'boolean') return flag;
  return !testMode();
}

/**
 * One match's watcher. `observe` takes the bodies GameView draws now and returns the ones to report (each at most
 * once); bodies it no longer sees are forgotten.
 */
export class PoseWatch {
  private readonly tracks = new Map<object, Track>();
  /** Reports written: in play, in the match's first moments, and of palettes that aren't a pose (each its own budget). */
  private readonly written = { play: 0, startup: 0, invalid: 0 };
  private firstLook = -1;
  private lastFrame = -1;

  constructor(private readonly limit = POSE_REPORTS_PER_MATCH) {}

  /** `frame`: the scene's drawn frames so far (a count that goes up by one a frame). */
  observe(now: number, samples: Iterable<PoseSample>, frame = Infinity): PoseReport[] {
    const out: PoseReport[] = [];
    poseCheckStats.checks++;
    if (this.firstLook < 0) this.firstLook = now;
    const startup = now - this.firstLook < STARTUP_MS;
    // Scene frames since the last look: what a body without a `submitted` count is taken to have been drawn in.
    const sceneFrames = Number.isFinite(frame) && this.lastFrame >= 0 ? Math.max(0, frame - this.lastFrame) : 0;
    this.lastFrame = Number.isFinite(frame) ? frame : this.lastFrame;
    for (const t of this.tracks.values()) t.seen = false;
    for (const s of samples) {
      let t = this.tracks.get(s.key);
      if (!t) this.tracks.set(s.key, (t = { shownAt: -1, shownFrame: 0, posesAtShow: s.poses, bindSince: -1, bindFrame: 0, shownDrawn: 0, bindDrawn: 0, invalidSince: -1, reported: false, seen: true }));
      t.seen = true;
      // Shown means drawn: a body the camera never drew since the last look (masked, culled) isn't on screen (A02).
      const drawn = s.submitted ?? sceneFrames;
      const visible = s.visible && (s.submitted === undefined || s.submitted > 0);
      if (visible) poseCheckStats.onScreen++;
      if (!visible) {
        t.shownAt = -1;
        t.bindSince = -1;
        t.invalidSince = -1;
        continue;
      }
      if (t.shownAt < 0) {
        t.shownAt = now;
        t.shownFrame = frame;
        t.posesAtShow = s.poses;
        t.shownDrawn = 0;
      } else t.shownDrawn += drawn;
      if (s.invalid) {
        if (t.invalidSince < 0) t.invalidSince = now;
        t.bindSince = -1;
      } else {
        t.invalidSince = -1;
        if (s.bind) {
          if (t.bindSince < 0) {
            t.bindSince = now;
            t.bindFrame = frame;
            t.bindDrawn = 0;
          } else t.bindDrawn += drawn;
        } else t.bindSince = -1;
      }
      if (t.reported) continue;
      // (Held: for long enough, and over enough frames really drawn; with no `submitted`, scene frames, as before.)
      const held = (since: number, sinceFrame: number, drawnSince: number, ms: number) => now - since >= ms && (s.submitted === undefined ? !(frame - sinceFrame < HOLD_FRAMES) : drawnSince >= HOLD_FRAMES);
      let reason: PoseReason | null = null;
      let since = 0;
      if (t.invalidSince >= 0 && held(t.invalidSince, t.shownFrame, t.shownDrawn, BIND_HOLD_MS)) {
        reason = 'invalid';
        since = t.invalidSince;
      } else if (t.bindSince >= 0 && held(t.bindSince, t.bindFrame, t.bindDrawn, BIND_HOLD_MS)) {
        reason = 'bind';
        since = t.bindSince;
      } else if (s.alive && s.poses === t.posesAtShow && held(t.shownAt, t.shownFrame, t.shownDrawn, UNPOSED_HOLD_MS)) {
        reason = 'unposed';
        since = t.shownAt;
      }
      if (!reason) continue;
      // Each kind has its own budget: palettes that aren't a pose and the first moments never use play's slots.
      const budget = reason === 'invalid' ? 'invalid' : startup ? 'startup' : 'play';
      const cap = budget === 'invalid' ? POSE_REPORTS_INVALID : budget === 'startup' ? Math.min(POSE_REPORTS_STARTUP, this.limit) : this.limit;
      if (this.written[budget] >= cap) continue;
      t.reported = true;
      this.written[budget]++;
      const frames = reason === 'bind' ? frame - t.bindFrame : frame - t.shownFrame;
      const drawnFrames = s.submitted === undefined ? undefined : reason === 'bind' ? t.bindDrawn : t.shownDrawn;
      out.push({ reason, phase: startup ? 'startup' : 'play', forMs: Math.round(now - since), ...(Number.isFinite(frames) ? { forFrames: frames } : {}), ...(drawnFrames !== undefined ? { drawnFrames } : {}), at: new Date().toISOString(), ...s.details() });
    }
    for (const [k, t] of this.tracks) if (!t.seen) this.tracks.delete(k);
    return out;
  }
}

/** Since the page loaded: how many times the check looked, and at how many bodies on screen in all (tests). */
export const poseCheckStats = { checks: 0, onScreen: 0 };
(globalThis as unknown as { __poseCheckStats: typeof poseCheckStats }).__poseCheckStats = poseCheckStats;

/** Every report this page has written (newest last), as `window.__poseReports` shows them. */
export const poseReports: PoseReport[] = [];
(globalThis as unknown as { __poseReports: PoseReport[] }).__poseReports = poseReports;

/** Reports written since the page loaded (the list above keeps only the last few; the match recording counts these). */
export const poseReportCount = { n: 0 };

/** Write a report down: the console, the page's list and this browser's storage. */
export function recordPoseReport(r: PoseReport): void {
  poseReportCount.n++;
  poseReports.push(r);
  if (poseReports.length > POSE_REPORTS_KEPT) poseReports.splice(0, poseReports.length - POSE_REPORTS_KEPT);
  console.warn(`[pose-check] a body drawn ${r.reason === 'bind' ? 'in its bind pose (T-pose)' : r.reason === 'invalid' ? 'with a skin that is no pose (zero or not-a-number matrices)' : 'never posed'} for ${r.forMs} ms`, r);
  try {
    const kept = JSON.parse(localStorage.getItem(POSE_REPORTS_KEY) ?? '[]') as PoseReport[];
    kept.push(r);
    localStorage.setItem(POSE_REPORTS_KEY, JSON.stringify(kept.slice(-POSE_REPORTS_KEPT)));
  } catch {
    // Storage blocked or full: the console and the page's list still have it.
  }
}

/** The reports kept in this browser (from earlier games too), oldest first. */
export function keptPoseReports(): PoseReport[] {
  try {
    const kept = JSON.parse(localStorage.getItem(POSE_REPORTS_KEY) ?? '[]') as unknown;
    return Array.isArray(kept) ? (kept as PoseReport[]) : [];
  } catch {
    return [];
  }
}

/** The performance report's lines (perfOverlay.ts): the kept reports, one a line. */
export function poseReportLines(): string[] {
  const kept = keptPoseReports();
  if (!kept.length) return ['pose check: no body seen in a T-pose'];
  return [`pose check: ${kept.length} report${kept.length === 1 ? '' : 's'} (newest last)`, ...kept.map((r) => `  ${JSON.stringify(r)}`)];
}

/**
 * Whether a skin's drawn matrices are its bind pose: every probed bone's skin matrix turns as the first one's does
 * (a skin at rest has every matrix the identity, or one rigid move of the whole if its root joint moved). Rotation parts
 * only, each entry within `eps`. `slots` are the bones' places in the matrix array (16 floats each); unknown places
 * (negative, or past the end) are skipped, and fewer than two left can't tell (null).
 */
/**
 * Whether a skin's matrices at `slots` are a pose at all: every entry a number, and each probed matrix's rotation part
 * not all zero (a skin not yet worked out, or a broken one). A zero or not-a-number palette also looks "rigid" to
 * rigidAlike, so the bind check alone called it a T-pose (A02).
 */
export function palettePlausible(m: ArrayLike<number>, slots: readonly number[]): boolean {
  for (const s of slots) {
    if (s < 0 || (s + 1) * 16 > m.length) continue;
    let sum = 0;
    for (let i = 0; i < 16; i++) {
      const v = m[s * 16 + i]!;
      if (!Number.isFinite(v)) return false;
      if (i < 11 && i % 4 < 3) sum += Math.abs(v);
    }
    if (sum < 1e-6) return false;
  }
  return true;
}

export function rigidAlike(m: ArrayLike<number>, slots: readonly number[], eps = 0.02): boolean | null {
  const ok = slots.filter((s) => s >= 0 && (s + 1) * 16 <= m.length);
  if (ok.length < 2) return null;
  const ref = ok[0]! * 16;
  for (let k = 1; k < ok.length; k++) {
    const o = ok[k]! * 16;
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) if (Math.abs(m[o + i]! - m[ref + i]!) > eps) return false;
  }
  return true;
}

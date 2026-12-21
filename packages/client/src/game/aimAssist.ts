// Aim assist (GUNPLAY_SPEC §20; owner, 2026-12-13): the player's strength, what it plays as on their input and under
// the host's rule, and the two things it does: a small pull toward a target near the crosshair and, on a controller,
// a slower stick while the crosshair is on one. Light on purpose: the menu's Options read it (docs/LOADING.md).
import type { AimAssistRule } from '@tiletrigger/shared';

/** The strengths; `standard` is what the old on/off option's "on" was. */
export const AIM_ASSIST_LEVELS = ['off', 'low', 'standard', 'high'] as const;
export type AimAssistLevel = (typeof AIM_ASSIST_LEVELS)[number];
/** The player's choice: a strength, or `auto` (Standard on a controller, Off with a mouse or touch). */
export const AIM_ASSIST_CHOICES = ['auto', ...AIM_ASSIST_LEVELS] as const;
export type AimAssistChoice = (typeof AIM_ASSIST_CHOICES)[number];
export const AIM_ASSIST_LABELS: Record<AimAssistChoice, string> = { auto: 'Auto', off: 'Off', low: 'Low', standard: 'Standard', high: 'High' };
/** Each level's multiplier on the pull and on the stick slowdown: Standard is the old "on". */
export const AIM_ASSIST_STRENGTH: Record<AimAssistLevel, number> = { off: 0, low: 0.5, standard: 1, high: 1.5 };
/** How much slower the right stick turns while the crosshair is on an enemy, at Standard (a third). */
export const STICK_SLOWDOWN = 1 / 3;

/**
 * A saved aim assist value as a choice. The new setting saves a word ('auto', 'off', 'low', 'standard', 'high'); the
 * old on/off option saved a boolean, which is how the two are told apart. The old `true` is Standard. The old `false`
 * is Auto (owner, 2026-12-13): the old Options saved it for anyone who changed any mouse or stick setting, so it says
 * nothing about aim assist; only an Off chosen with the new setting stays Off. Nothing saved is Auto; anything
 * unknown is Off.
 */
export function aimAssistChoice(v: unknown): AimAssistChoice {
  if (v === true) return 'standard';
  if (v === false || v === undefined || v === null) return 'auto';
  return typeof v === 'string' && (AIM_ASSIST_CHOICES as readonly string[]).includes(v) ? (v as AimAssistChoice) : 'off';
}

/**
 * The strength that plays: the host's rule first (`off`: nobody; `controllers`: only a player on a controller), then
 * the player's choice, Auto meaning Standard on a controller and Off otherwise. `onPad`: what they play with now
 * (session.ts: the first seat's last input, a controller-only seat always).
 */
export function aimAssistIn(choice: AimAssistChoice, onPad: boolean, rule?: AimAssistRule): AimAssistLevel {
  if (rule === 'off' || (rule === 'controllers' && !onPad)) return 'off';
  return choice === 'auto' ? (onPad ? 'standard' : 'off') : choice;
}

/**
 * The share of the way to a target the sights move this frame: a little faster the closer the target already is
 * (`off`: how far off the crosshair, out of `cone`), times the level's strength. Never more than all the way.
 */
export function aimAssistPull(dt: number, off: number, cone: number, level: AimAssistLevel): number {
  return Math.min(1, dt * (2 + 4 * (1 - off / cone)) * AIM_ASSIST_STRENGTH[level]);
}

/** The right stick's turn speed multiplier while the crosshair is on a target: 2/3 at Standard, 5/6 Low, 1/2 High, 1 Off. */
export function stickSlowdown(level: AimAssistLevel): number {
  return 1 - STICK_SLOWDOWN * AIM_ASSIST_STRENGTH[level];
}

/** Within the pull's cone (radians off the crosshair), and the closer cone where the stick slows: about a body's width. */
export const ASSIST_CONE = 0.12;
export const onTargetCone = (dist: number): number => Math.min(ASSIST_CONE, Math.max(0.03, 0.6 / dist));

/** A split-screen seat's own choice (seats after the first; the first seat's is in the mouse settings). */
const seatKey = (index: number) => `tiletrigger.aimAssist.seat${index + 1}`;

export function loadSeatAimAssist(index: number): AimAssistChoice {
  try {
    return aimAssistChoice(localStorage.getItem(seatKey(index)) ?? undefined);
  } catch {
    return 'auto';
  }
}

export function saveSeatAimAssist(index: number, choice: AimAssistChoice): void {
  try {
    localStorage.setItem(seatKey(index), choice);
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

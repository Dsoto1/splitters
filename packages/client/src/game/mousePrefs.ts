// The player's mouse and stick settings, kept between sessions (Options → Controls; the match's input reads them).
// Apart from input.ts so the menu's first JS doesn't carry the match's input code (docs/LOADING.md, "The budget").

import { aimAssistChoice, type AimAssistChoice } from './aimAssist.ts';
import { STICK_FEEL_DEFAULT, stickFeelOf, type StickFeel } from './stickFeel.ts';

const MOUSE_PREF_KEY = 'tiletrigger.mouse';
/** How far a stick must move before it counts, unless the player set their own. */
export const STICK_DEADZONE = 0.15;

/** The player's mouse settings, kept between sessions. */
export interface MousePrefs {
  /** Multiplier on look speed (0.2–4). */
  sensitivity: number;
  /** Multiplier on look speed while aiming down the sights or scoped (0.2–3), on top of the zoom's own 1:1 scaling. */
  zoomSensitivity: number;
  /** The right stick's look speed (0.2–3), apart from the mouse's: it does not follow `sensitivity`. */
  padLook: number;
  /** The right stick's look speed while aiming (0.2–3), as `zoomSensitivity` is the mouse's. */
  padZoom: number;
  /** How far a stick must move before it counts (0.05–0.3). */
  padDeadzone: number;
  /** How the right stick turns the view (stickFeel.ts). */
  padFeel: StickFeel;
  invertY: boolean;
  /** Aim assist's strength (aimAssist.ts), or Auto (Standard on a controller, Off with a mouse); saved as a word, while the old option's boolean reads `true` Standard, `false` Auto. */
  aimAssist: AimAssistChoice;
}

export function loadMousePrefs(): MousePrefs {
  try {
    const p = JSON.parse(localStorage.getItem(MOUSE_PREF_KEY) ?? '{}') as Partial<Record<keyof MousePrefs, unknown>>;
    return {
      sensitivity: Math.min(4, Math.max(0.2, Number(p.sensitivity) || 1)),
      zoomSensitivity: Math.min(3, Math.max(0.2, Number(p.zoomSensitivity) || 1)),
      padLook: Math.min(3, Math.max(0.2, Number(p.padLook) || 1)),
      padZoom: Math.min(3, Math.max(0.2, Number(p.padZoom) || 1)),
      padDeadzone: Math.min(0.3, Math.max(0.05, Number(p.padDeadzone) || STICK_DEADZONE)),
      padFeel: stickFeelOf(p.padFeel),
      invertY: p.invertY === true,
      aimAssist: aimAssistChoice(p.aimAssist),
    };
  } catch {
    return { sensitivity: 1, zoomSensitivity: 1, padLook: 1, padZoom: 1, padDeadzone: STICK_DEADZONE, padFeel: STICK_FEEL_DEFAULT, invertY: false, aimAssist: 'auto' };
  }
}

export function saveMousePrefs(p: MousePrefs): void {
  try {
    localStorage.setItem(MOUSE_PREF_KEY, JSON.stringify(p));
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

/** The stick settings each split-screen seat keeps for itself (docs/SPLIT_SCREEN.md, section 9). */
export type SeatStickPrefs = Pick<MousePrefs, 'padLook' | 'padZoom' | 'padDeadzone' | 'padFeel' | 'invertY'>;

/**
 * A seat's stick settings from what was saved for it (`raw`, parsed JSON or nothing): each one clamped as the first
 * player's are; one never saved is the first player's (`from`), so a new seat starts where the first player's
 * controller is, as before seats had their own.
 */
export function seatStickPrefs(raw: unknown, from: SeatStickPrefs): SeatStickPrefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof SeatStickPrefs, unknown>>;
  const num = (v: unknown, lo: number, hi: number, dflt: number) => (v === undefined || v === null || !Number.isFinite(Number(v)) ? dflt : Math.min(hi, Math.max(lo, Number(v))));
  return {
    padLook: num(p.padLook, 0.2, 3, from.padLook),
    padZoom: num(p.padZoom, 0.2, 3, from.padZoom),
    padDeadzone: num(p.padDeadzone, 0.05, 0.3, from.padDeadzone),
    padFeel: p.padFeel === undefined ? from.padFeel : stickFeelOf(p.padFeel),
    invertY: typeof p.invertY === 'boolean' ? p.invertY : from.invertY,
  };
}

/** Where a split-screen seat's stick settings are kept (`index`: the seat, 1 for the second player). */
const seatStickKey = (index: number) => `tiletrigger.stick.seat${index + 1}`;

/** Seat `index`'s own stick settings (seats after the first; the first seat's are its mouse settings). */
export function loadSeatStickPrefs(index: number, from: SeatStickPrefs): SeatStickPrefs {
  try {
    const saved = localStorage.getItem(seatStickKey(index));
    return seatStickPrefs(saved ? JSON.parse(saved) : null, from);
  } catch {
    return seatStickPrefs(null, from);
  }
}

export function saveSeatStickPrefs(index: number, p: SeatStickPrefs): void {
  try {
    localStorage.setItem(seatStickKey(index), JSON.stringify({ padLook: p.padLook, padZoom: p.padZoom, padDeadzone: p.padDeadzone, padFeel: p.padFeel, invertY: p.invertY }));
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

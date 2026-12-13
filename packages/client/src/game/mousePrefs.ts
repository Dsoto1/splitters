// The player's mouse and stick settings, kept between sessions (Options → Controls; the match's input reads them).
// Apart from input.ts so the menu's first JS doesn't carry the match's input code (docs/LOADING.md, "The budget").

import { aimAssistChoice, type AimAssistChoice } from './aimAssist.ts';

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
      invertY: p.invertY === true,
      aimAssist: aimAssistChoice(p.aimAssist),
    };
  } catch {
    return { sensitivity: 1, zoomSensitivity: 1, padLook: 1, padZoom: 1, padDeadzone: STICK_DEADZONE, invertY: false, aimAssist: 'auto' };
  }
}

export function saveMousePrefs(p: MousePrefs): void {
  try {
    localStorage.setItem(MOUSE_PREF_KEY, JSON.stringify(p));
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

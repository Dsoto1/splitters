/**
 * The player's mouse and controller look settings, kept between sessions (Options → Controls, and the match's own
 * sensitivity keys). Apart from input.ts, which re-exports them, so the menu's Options read and save them without
 * loading the match's input code (docs/LOADING.md).
 */
const MOUSE_PREF_KEY = 'tiletrigger.mouse';
/** How far a stick must move before it counts, unless the player set their own (input.ts's default deadzone). */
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
  /** Gently pulls the sights onto enemies near the crosshair (touchpads, controllers). */
  aimAssist: boolean;
}

export function loadMousePrefs(): MousePrefs {
  try {
    const p = JSON.parse(localStorage.getItem(MOUSE_PREF_KEY) ?? '{}') as Partial<MousePrefs>;
    return {
      sensitivity: Math.min(4, Math.max(0.2, Number(p.sensitivity) || 1)),
      zoomSensitivity: Math.min(3, Math.max(0.2, Number(p.zoomSensitivity) || 1)),
      padLook: Math.min(3, Math.max(0.2, Number(p.padLook) || 1)),
      padZoom: Math.min(3, Math.max(0.2, Number(p.padZoom) || 1)),
      padDeadzone: Math.min(0.3, Math.max(0.05, Number(p.padDeadzone) || STICK_DEADZONE)),
      invertY: p.invertY === true,
      aimAssist: p.aimAssist === true,
    };
  } catch {
    return { sensitivity: 1, zoomSensitivity: 1, padLook: 1, padZoom: 1, padDeadzone: STICK_DEADZONE, invertY: false, aimAssist: false };
  }
}

export function saveMousePrefs(p: MousePrefs): void {
  try {
    localStorage.setItem(MOUSE_PREF_KEY, JSON.stringify(p));
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

// The player's mouse and stick settings, kept between sessions (Options → Controls; the match's input reads them).
// Apart from input.ts so the menu's first JS doesn't carry the match's input code (docs/LOADING.md, "The budget").

const MOUSE_PREF_KEY = 'tiletrigger.mouse';
/** How far a stick must move before it counts, unless the player set their own. */
export const STICK_DEADZONE = 0.15;

/**
 * How strongly aim assist works (owner, 2026-12-13: "controller aim slowdown strength"). It was an on/off option;
 * `standard` is what "on" was, so a player who had it on feels no change. Off stays the default.
 */
export const AIM_ASSIST_LEVELS = ['off', 'low', 'standard', 'high'] as const;
export type AimAssistLevel = (typeof AIM_ASSIST_LEVELS)[number];
export const AIM_ASSIST_LABELS: Record<AimAssistLevel, string> = { off: 'Off', low: 'Low', standard: 'Standard', high: 'High' };
/** Each level's multiplier on the assist's pull rate (`aimAssistPull`): Standard is the old "on". */
export const AIM_ASSIST_STRENGTH: Record<AimAssistLevel, number> = { off: 0, low: 0.5, standard: 1, high: 1.5 };

/** A saved aim assist value as a level: the old `true` is Standard, `false` or anything unknown is Off. */
export function aimAssistLevel(v: unknown): AimAssistLevel {
  if (v === true) return 'standard';
  return typeof v === 'string' && (AIM_ASSIST_LEVELS as readonly string[]).includes(v) ? (v as AimAssistLevel) : 'off';
}

/**
 * The share of the way to a target the sights move this frame: a little faster the closer the target already is
 * (`off`: how far off the crosshair, out of `cone`), times the level's strength. Never more than all the way.
 */
export function aimAssistPull(dt: number, off: number, cone: number, level: AimAssistLevel): number {
  return Math.min(1, dt * (2 + 4 * (1 - off / cone)) * AIM_ASSIST_STRENGTH[level]);
}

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
  /** How strongly the sights are pulled onto enemies near the crosshair (touchpads, controllers); a saved `true` is Standard. */
  aimAssist: AimAssistLevel;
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
      aimAssist: aimAssistLevel(p.aimAssist),
    };
  } catch {
    return { sensitivity: 1, zoomSensitivity: 1, padLook: 1, padZoom: 1, padDeadzone: STICK_DEADZONE, invertY: false, aimAssist: 'off' };
  }
}

export function saveMousePrefs(p: MousePrefs): void {
  try {
    localStorage.setItem(MOUSE_PREF_KEY, JSON.stringify(p));
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

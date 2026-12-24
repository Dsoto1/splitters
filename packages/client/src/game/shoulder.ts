import { BUTTON_CAMERA_ROOM, BUTTON_SHOULDER_CUT, BUTTON_SHOULDER_LEFT } from '@tiletrigger/shared';

/**
 * The third-person camera's shoulder, each player's own (docs/design/2026-12-24-shoulder-swap.md): the side they start a
 * match on, whether a swap in a match is kept for the next, and whether the camera slides across or changes at once.
 */
export interface ShoulderPrefs {
  left: boolean;
  /** A swap in a match (J, or L3 while aiming) is kept as the side to start on. */
  keep: boolean;
  slide: boolean;
}

export const DEFAULT_SHOULDER: Readonly<ShoulderPrefs> = { left: false, keep: true, slide: true };

/** Shoulder settings from what was saved; anything missing or malformed is `from`'s. */
export function shoulderPrefs(raw: unknown, from: Readonly<ShoulderPrefs> = DEFAULT_SHOULDER): ShoulderPrefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const on = (k: keyof ShoulderPrefs) => (typeof p[k] === 'boolean' ? (p[k] as boolean) : from[k]);
  return { left: on('left'), keep: on('keep'), slide: on('slide') };
}

/** Where seat `index`'s are kept (0: the first player). */
const key = (index: number) => `tiletrigger.shoulder${index ? `.seat${index + 1}` : ''}`;

export function loadShoulderPrefs(index = 0): ShoulderPrefs {
  try {
    return shoulderPrefs(JSON.parse(localStorage.getItem(key(index)) ?? 'null'));
  } catch {
    return { ...DEFAULT_SHOULDER };
  }
}

export function saveShoulderPrefs(p: ShoulderPrefs, index = 0): void {
  try {
    localStorage.setItem(key(index), JSON.stringify(shoulderPrefs(p)));
  } catch {
    // Private windows: the setting lasts for this session.
  }
}

/** One player's shoulder in a match. */
export class Shoulder {
  /** The side wanted now. */
  left: boolean;

  constructor(
    public prefs: ShoulderPrefs,
    /** Keep changed settings (localStorage; a couch guest's record too). */
    private readonly save: (p: ShoulderPrefs) => void,
  ) {
    this.left = prefs.left;
  }

  /** A new match: the side they start on. */
  start(): void {
    this.left = this.prefs.left;
  }

  /** Swap in the match, kept for the next one when they asked for that. */
  swap(): void {
    this.left = !this.left;
    if (this.prefs.keep) this.set({ left: this.left });
  }

  /** Change the settings (a side chosen there is the side now, too). */
  set(patch: Partial<ShoulderPrefs>): void {
    this.prefs = { ...this.prefs, ...patch };
    if (patch.left !== undefined) this.left = patch.left;
    this.save(this.prefs);
  }

  /** What to send with BUTTON_THIRD_PERSON: nothing to a host that doesn't know the left shoulder (`known`), which aims from the right, by the older rule beside walls. */
  buttons(known: boolean): number {
    return known ? BUTTON_CAMERA_ROOM | (this.left ? BUTTON_SHOULDER_LEFT : 0) | (this.prefs.slide ? 0 : BUTTON_SHOULDER_CUT) : 0;
  }

  /** What the swap key does and says (`key`: its name), in third person or not. */
  press(thirdPerson: boolean, known: boolean, keys: { swap: string; view: string }): string {
    if (!thirdPerson) return `The shoulder changes in third person (${keys.view})`;
    if (!known) return 'This server keeps the camera over the right shoulder';
    this.swap();
    return `Camera over the ${this.left ? 'left' : 'right'} shoulder (${keys.swap} to go back)`;
  }
}

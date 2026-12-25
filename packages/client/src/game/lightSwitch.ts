import { BUTTON_LIGHT_OFF, type WeaponDefinition } from '@tiletrigger/shared';
import { attachmentsFor } from './attachments.ts';

/**
 * The switch of a gun's Rail Light, each player's own (docs/design/2026-12-25-rail-light-switch.md): on until they switch
 * it off, then off on every gun, life and match until they switch it on. Off is off for everybody who looks: the page
 * tells the host with every input (BUTTON_LIGHT_OFF), the host everyone else (PlayerSnapshot `lo`). What the light looks
 * like, and that it can't be made to flash by switching it fast, is the light's own side.
 */

/** Where seat `index`'s is kept (0: the first player). */
const key = (index: number) => `tiletrigger.light${index ? `.seat${index + 1}` : ''}`;

export function loadLightOn(index = 0): boolean {
  try {
    return localStorage.getItem(key(index)) !== 'off';
  } catch {
    return true;
  }
}

export function saveLightOn(on: boolean, index = 0): void {
  try {
    localStorage.setItem(key(index), on ? 'on' : 'off');
  } catch {
    // Private windows: the switch lasts for this session.
  }
}

/** Whether `def` in the hands of the player in `slot` (no slot: the first player here) carries a light. */
export const carriesLight = (def: Pick<WeaponDefinition, 'id'> | null | undefined, slot?: number): boolean => !!def && attachmentsFor(def, slot).side?.beam === 'light';

/** One player's switch. */
export class LightSwitch {
  constructor(
    public on: boolean,
    /** Keep it (localStorage; a couch guest's record too). */
    private readonly save: (on: boolean) => void,
  ) {}

  set(on: boolean): void {
    this.on = on;
    this.save(on);
  }

  /** What to send with every input, in play or not: a paused or waiting player's light stays as they left it. */
  get buttons(): number {
    return this.on ? 0 : BUTTON_LIGHT_OFF;
  }

  /** The key (`key`: its name, '' for a touch screen's button) pressed with a gun that has a light (`carries`) or without: what the page says, null for nothing. */
  press(carries: boolean, key: string): string | null {
    if (!carries) return null;
    this.set(!this.on);
    return this.on ? 'Light on' : `Light off${key ? ` (${key} for on)` : ''}`;
  }
}

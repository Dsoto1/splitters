/**
 * The gunplay readouts' options (combatReadouts.ts has what they switch): auto-reload, damage numbers and the spray
 * pattern panel. Apart from the readouts so Options on the menu loads only these.
 */
const AUTO_RELOAD_KEY = 'tiletrigger.autoReload';
const DAMAGE_NUMBERS_KEY = 'tiletrigger.damageNumbers';
const SPRAY_KEY = 'tiletrigger.sprayReadout';
const NOTICED_CUE_KEY = 'tiletrigger.noticedCue';

function read(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

function write(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Lasts for this page.
  }
}

/** Auto-reload: on unless switched off. Read each input (cheap), so a change applies at once. */
export const autoReloadOn = (): boolean => read(AUTO_RELOAD_KEY, true);
export const saveAutoReload = (on: boolean): void => write(AUTO_RELOAD_KEY, on);
/** Damage numbers: off unless switched on. */
export const damageNumbersOn = (): boolean => read(DAMAGE_NUMBERS_KEY, false);
export const saveDamageNumbers = (on: boolean): void => write(DAMAGE_NUMBERS_KEY, on);
/** The spray pattern panel: off unless switched on. */
export const sprayReadoutOn = (): boolean => read(SPRAY_KEY, false);
export const saveSprayReadout = (on: boolean): void => write(SPRAY_KEY, on);
/** The noticed cue (noticedCue.ts): an eye toward a bot that is noticing you; on unless switched off. */
export const noticedCueOn = (): boolean => read(NOTICED_CUE_KEY, true);
export const saveNoticedCue = (on: boolean): void => write(NOTICED_CUE_KEY, on);

/**
 * Controller vibration (Options → Accessibility: Controller vibration and its strength; combatPrefs.ts): a short
 * rumble through the Gamepad API's `vibrationActuator` where the browser has it (Chromium browsers), or a pulse of
 * the older `hapticActuators` (Firefox, where enabled); not every browser can, and one that can't or refuses simply
 * doesn't rumble. For firing, taking hits and blasts near you. Only a controller that is in use rumbles, and only
 * while the setting is on; the strength scales every effect.
 *
 * Split screen: each player's rumble goes to their own controller (`choice`, the seat's: seatPad.ts), and the
 * keyboard and mouse's player has none (before, the first controller found rumbled, whoever held it).
 */
import { combatPrefs } from './combatPrefs.ts';
import type { PadChoice } from '../seatPad.ts';

interface Actuator {
  playEffect?: (type: string, params: { duration: number; startDelay?: number; strongMagnitude: number; weakMagnitude: number }) => Promise<unknown>;
}

/** The older haptics (one motor, `pulse(value, ms)`). */
interface Haptic {
  pulse?: (value: number, duration: number) => Promise<unknown>;
}

type Pad = { connected?: boolean; mapping?: string; vibrationActuator?: Actuator; hapticActuators?: readonly Haptic[] };

/** Whether this browser can vibrate a controller at all (the setting is hidden where it can't). */
export function vibrationSupported(): boolean {
  try {
    return typeof Gamepad !== 'undefined' && ('vibrationActuator' in Gamepad.prototype || 'hapticActuators' in Gamepad.prototype);
  } catch {
    return false;
  }
}

/** One rumble: how long (ms) and how hard the heavy (strong) and light (weak) motors run, 0..1 before the strength. */
export interface RumbleEffect {
  duration: number;
  strong: number;
  weak: number;
}

/** A shot of a weapon with visual kick `kick` (0..1.5: a pistol's 0.5, the revolver's 1.2). */
export function fireRumble(kick: number, auto: boolean): RumbleEffect {
  const k = Math.max(0, Math.min(1.5, kick));
  // Automatics a short buzz each round, so a spray doesn't blur into one long drone; heavy single shots a thump.
  return auto ? { duration: 45, strong: 0.1 * k, weak: 0.35 + 0.15 * k } : { duration: 70 + 50 * k, strong: 0.25 + 0.4 * k, weak: 0.3 + 0.2 * k };
}

/** A hit taken with stopping power `power` (a pellet its share). */
export function hitRumble(power: number): RumbleEffect {
  const p = Math.max(0, Math.min(1.2, power));
  return { duration: 90 + 80 * p, strong: 0.35 + 0.5 * p, weak: 0.25 };
}

/** A blast or crash `near` (0..1: 1 on top of you). */
export function blastRumble(near: number): RumbleEffect {
  const n = Math.max(0, Math.min(1, near));
  return { duration: 160 + 320 * n, strong: 0.25 + 0.75 * n, weak: 0.2 + 0.5 * n };
}

/** The effect at the player's strength, or null when vibration is off or too faint to feel. */
export function scaledRumble(e: RumbleEffect, prefs = combatPrefs()): RumbleEffect | null {
  if (!prefs.vibration) return null;
  const s = prefs.vibrationStrength;
  const strong = Math.min(1, e.strong * s);
  const weak = Math.min(1, e.weak * s);
  if (strong < 0.02 && weak < 0.02) return null;
  return { duration: Math.round(e.duration), strong, weak };
}

/**
 * Which of the browser's controllers a seat's rumble goes to (`choice`, as the seat reads it: seatPad.ts): the first
 * connected one with the standard layout (`'first'`, one seat), that seat's own by its index, or none.
 */
export function rumblePads<T>(pads: readonly (T | null | undefined)[], choice: PadChoice): readonly (T | null | undefined)[] {
  return choice === 'none' ? [] : choice === 'first' ? pads : [pads[choice]];
}

/** The controller in use, if it can vibrate, and how: the dual-rumble actuator, or else the older single pulse. */
function activePad(choice: PadChoice): { dual: Actuator } | { pulse: Haptic } | null {
  let pads: readonly (Pad | null)[] = [];
  try {
    pads = typeof navigator !== 'undefined' ? ((navigator.getGamepads?.() ?? []) as unknown as readonly (Pad | null)[]) : [];
  } catch {
    return null;
  }
  for (const g of rumblePads(pads, choice)) {
    if (!g?.connected || g.mapping !== 'standard') continue;
    const a = g.vibrationActuator;
    if (a?.playEffect) return { dual: a };
    const h = g.hapticActuators?.[0];
    if (h?.pulse) return { pulse: h };
  }
  return null;
}

/**
 * Rumble the controller in use (`padActive`: one has been used this page), if the setting allows. `choice`: whose
 * (split screen: the seat's own pad; one seat: the first connected).
 */
export function rumble(e: RumbleEffect, padActive: boolean, choice: PadChoice = 'first'): void {
  if (!padActive) return;
  const s = scaledRumble(e);
  if (!s) return;
  const pad = activePad(choice);
  if (!pad) return;
  // A new effect replaces the one playing; a browser that refuses just doesn't rumble.
  try {
    const done = 'dual' in pad
      ? pad.dual.playEffect!('dual-rumble', { duration: s.duration, startDelay: 0, strongMagnitude: s.strong, weakMagnitude: s.weak })
      : pad.pulse.pulse!(Math.max(s.strong, s.weak), s.duration);
    done?.catch?.(() => {});
  } catch {
    // Unsupported here after all: no rumble.
  }
}

/** The couch screen's test of a controller (Controls → Vibration, A): a short, clear buzz of both motors. */
export const TEST_RUMBLE: RumbleEffect = { duration: 250, strong: 0.6, weak: 0.6 };

/** How a test rumble went: it buzzed, the setting is off, or the controller (or browser) can't vibrate. */
export type RumbleTest = 'ok' | 'off' | 'none';

/**
 * Rumble controller `pad` once for a test, at the player's strength (Options → Accessibility), and say how it went.
 * `on`: that player's own Vibration line.
 */
export function testRumble(pad: number, on: boolean): RumbleTest {
  if (!on || !scaledRumble(TEST_RUMBLE)) return 'off';
  if (!activePad(pad)) return 'none';
  rumble(TEST_RUMBLE, true, pad);
  return 'ok';
}

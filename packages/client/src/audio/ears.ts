import type { Vec3 } from '@tiletrigger/shared';

/**
 * Split screen's sound (docs/SPLIT_SCREEN.md, "Sound"): one pair of speakers, several players. A sound in the world is
 * heard by the player nearest to it, and placed as that player hears it: as far away, and to the same side of the way
 * they face. The audio system keeps one listener (the first player's), so a sound another player hears is put where
 * it sounds the same from the first player's head (`heardAs`).
 *
 * Angles are the game's: yaw 0 faces +Z and turns towards +X, pitch up is positive (Babylon's left-handed world).
 */
export interface Ear {
  pos: Readonly<Vec3>;
  yaw: number;
  pitch: number;
  /** Under water: the world sounds muffled to them (AudioSystem.setUnder says it of the listener). */
  under?: boolean;
}

/**
 * Which ear is nearest to `at` and how far it is (m): 0 is `first` (the listener), k + 1 is `others[k]`. A tie goes to
 * the earlier one, so a sound the same distance from two players stays the first's.
 */
export function nearestEar(at: Readonly<Vec3>, first: Readonly<Vec3>, others: readonly Ear[]): { ear: number; dist: number } {
  let dist = Math.hypot(at.x - first.x, at.y - first.y, at.z - first.z);
  let ear = 0;
  for (let i = 0; i < others.length; i++) {
    const p = others[i]!.pos;
    const d = Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z);
    if (d < dist) {
      dist = d;
      ear = i + 1;
    }
  }
  return { ear, dist };
}

/**
 * Where to put a sound at `at` so that `listener` hears it as `hearer` does: the same distance, the same direction
 * relative to the way each faces (right, up and ahead of `hearer` become right, up and ahead of `listener`).
 */
export function heardAs(at: Readonly<Vec3>, hearer: Ear, listener: Ear, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const dx = at.x - hearer.pos.x;
  const dy = at.y - hearer.pos.y;
  const dz = at.z - hearer.pos.z;
  // The hearer's right, up and ahead.
  let sy = Math.sin(hearer.yaw);
  let cy = Math.cos(hearer.yaw);
  let sp = Math.sin(hearer.pitch);
  let cp = Math.cos(hearer.pitch);
  const right = dx * cy - dz * sy;
  const up = -dx * sy * sp + dy * cp - dz * cy * sp;
  const ahead = dx * sy * cp + dy * sp + dz * cy * cp;
  // The same three, from the listener.
  sy = Math.sin(listener.yaw);
  cy = Math.cos(listener.yaw);
  sp = Math.sin(listener.pitch);
  cp = Math.cos(listener.pitch);
  out.x = listener.pos.x + right * cy - up * sy * sp + ahead * sy * cp;
  out.y = listener.pos.y + up * cp + ahead * sp;
  out.z = listener.pos.z - right * sy - up * cy * sp + ahead * cy * cp;
  return out;
}

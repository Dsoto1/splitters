import { SHOT_TRIGGER, gunplayOf, stoppingPower, type Vec3, type WeaponDefinition } from '@tiletrigger/shared';
import { shotShake } from './cameraShake.ts';
import type { OwnRounds } from './ownRounds.ts';
import type { PredictedShot } from './prediction.ts';
import type { GameView } from './view.ts';

/**
 * What a shot does for the player who fired it and the player it hits, one rule for every player on the screen
 * (session.ts for the first, seatPlayer.ts for the others; docs/SPLIT_SCREEN.md, "Their own rounds").
 *
 * Before, only the first player's rounds were drawn as they fired: a further player's gun kicked, flashed and
 * sounded at once, but the round itself, its streak and its hole waited for the match's word, as a stranger's do, and
 * left their character's gun instead of the one in their hands; a heavy shot didn't shake their view and their
 * controller never rumbled.
 */

/** The part of the view a shot is drawn with (the view's current seat is the shooter's). */
export type ShotView = Pick<GameView, 'localMuzzle' | 'shotVisual' | 'shake'>;

/** A round's push on what it hits, by its weapon's damage (the second trigger's own). */
export function shotStrength(def: WeaponDefinition, alt = false): number {
  return Math.min(2.5, Math.max(0.6, ((alt ? def.alt?.damage : undefined) ?? def.damage) / 25));
}

/** A shot's visual kick (GUNPLAY_SPEC §29): the weapon's own, the second trigger's own, a swing's none. */
export function shotKick(shot: Pick<PredictedShot, 'def' | 'alt'>): number {
  return shot.alt ? (shot.def.alt?.kick?.visual ?? 0) : shot.def.kind === 'melee' ? 0 : (gunplayOf(shot.def).kick?.visual ?? 0);
}

/**
 * A shot their prediction just fired, drawn at once: each round leaves the gun in their own hands as drawn (first
 * person's muzzle, the second gun's for its own rounds; their character's in third person: view.shotVisual) at its
 * real speed (only tracer rounds draw a streak; the rest still land) and lands where their prediction says, a record
 * of each kept for the match's word on where it really went (ownRounds.ts: one shot, one hole). Mechanical recoil is
 * in the prediction; on top, only a big single kick (the revolver, rifles that slam, shotguns) shakes their camera,
 * and briefly: automatics would blur the target. Returns the visual kick (their controller's rumble goes by it).
 */
export function drawOwnShot(view: ShotView, rounds: OwnRounds, shot: PredictedShot, o: { eye: Vec3; slot: number; now: number }): number {
  const muzzle = view.localMuzzle(!!shot.off);
  const strength = shotStrength(shot.def, !!shot.alt);
  const drawn = shot.seq !== undefined ? rounds.fired(shot.seq, shot.alt ? SHOT_TRIGGER.alt : shot.off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary, shot.ends, o.now) : [];
  shot.ends.forEach((end, i) =>
    view.shotVisual({
      eye: o.eye,
      muzzle,
      to: end,
      color: shot.def.view.tracer,
      victim: null,
      zone: 0,
      strength,
      def: shot.def,
      local: true,
      slot: o.slot,
      ...(drawn[i] ? { round: drawn[i] } : {}),
      ...(shot.off ? { off: true } : {}),
      ...(shot.charge !== undefined ? { charge: shot.charge } : {}),
      ...(shot.speed ? { speed: shot.speed, time: shot.times?.[i] ?? 0, tracer: shot.tracer !== false } : {}),
    }),
  );
  const visual = shotKick(shot);
  const jolt = shotShake(visual);
  if (jolt > 0) view.shake(jolt);
  return visual;
}

/**
 * A round of `def` fired from `from` hit a player whose camera is at `eye`, looking along `yaw`: the kick of their
 * view (view.hitKick's `power` and `side`: + when it came from their right) and their controller's thump (a pellet
 * its share of the blast).
 */
export function hitKickOf(def: WeaponDefinition, from: { x: number; z: number }, eye: { x: number; z: number }, yaw: number): { power: number; side: number; rumble: number } {
  const dx = from.x - eye.x;
  const dz = from.z - eye.z;
  const len = Math.hypot(dx, dz) || 1;
  // Right of the view is (cos yaw, -sin yaw).
  const side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / len;
  const power = stoppingPower(def) / Math.max(1, def.pellets);
  return { power, side, rumble: power * Math.max(1, Math.min(3, def.pellets / 3)) };
}

/** How near a blast or crash at `at`, felt out to `reach` metres, is to a camera at `eye`: 0 (out of reach) to 1 (on top of it). */
export function nearness(eye: Vec3, at: Vec3, reach: number): number {
  return Math.max(0, 1 - Math.hypot(eye.x - at.x, eye.y - at.y, eye.z - at.z) / reach);
}

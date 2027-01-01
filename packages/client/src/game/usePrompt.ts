import { CHUTE, CHUTE_GLIDER, grabZipline, heightAboveGround, oneHanded, pickUsable, weaponByCode, type MapDocument, type MountDef } from '@tiletrigger/shared';
import type { AmmoBoxState } from './ammoBoxState.ts';
import type { CoverState } from './coverState.ts';
import type { ClientMount, MountState } from './mountState.ts';
import type { LocalPlayer } from './prediction.ts';
import type { ScenarioState } from './scenarioState.ts';
import { VehicleCamera, type VehicleView } from './vehicleCamera.ts';

/**
 * What Use would do for a player where they stand and look, as their HUD says it (the prompt under the crosshair):
 * get out, let go of the zipline, grab it, take back a planted shield, resupply, get in, open a parachute, press a
 * button, open a door. One rule for every player on the screen: the first player's (session.ts) and each further
 * one's (seatPlayer.ts, split screen), each from their own place, aim, team and seat.
 */

/** The match's world as the prompt needs it: the same for everyone on the screen. */
export interface UseWorld {
  readonly map: MapDocument;
  readonly scenario: ScenarioState;
  readonly covers?: CoverState | undefined;
  readonly ammoBoxes?: AmmoBoxState | undefined;
  readonly mounts?: MountState | undefined;
  /** A rigid vehicle on its side or roof (jump rolls it back). */
  tipped(m: ClientMount, local: LocalPlayer): boolean;
}

/** The player the prompt is for. */
export interface UsePlayer {
  readonly local: LocalPlayer;
  readonly slot: number;
  readonly yaw: number;
  readonly pitch: number;
  /** Their team's id (co-op: 'players'), or null. */
  readonly team: string | null;
  /** Seated in a mount: [its index, the seat, …] (the snapshot's `mo`), or null. */
  readonly seat: readonly number[] | null;
  /** A hold to use is running (its ring is up: no prompt over it). */
  readonly holding: boolean;
  /** What a hint shows for an action: their key, or their controller's button. */
  key(action: string): string;
  /** The move keys as a hint reads them ("WASD", "the left stick"). */
  moveKeys(): string;
  /** They play with a controller: the canopy's line is a short one (it would lie over the health in split screen). */
  readonly pad?: boolean;
  /** Driving: which view their vehicle camera has of this vehicle (the hint offers the other), where they have one. */
  vehicleView?(def: MountDef): VehicleView;
}

export interface UsePromptLine {
  /** The prompt, or null for none. */
  text: string | null;
  /** Use does nothing here (locked, full, out of supplies): shown without the key. */
  denied: boolean;
  /** Use does nothing for it and nothing is refused either (the parachute's lines): shown without the key. */
  plain?: boolean;
  /** A second key beside it (the vehicle camera, Flip back). */
  hint?: { key: string; text: string };
  /** Use acts on something here (touch's Use button shows). */
  useHere: boolean;
}

export function usePrompt(w: UseWorld, p: UsePlayer): UsePromptLine {
  const { map, scenario: sc, mounts } = w;
  const { local, seat } = p;
  const alive = local.alive;
  const feet = local.state.pos;
  // Get out, get in, or the button or door in front of the player.
  const target = alive ? pickUsable(map, local.eye, p.yaw, p.pitch, (i) => sc.usable(i, p.team)) : null;
  const e = target === null ? undefined : map.entities[target];
  // Your planted shield beside you: Use takes it back (before the rest, as the server asks it first: Match.takeShield).
  const shield = alive && !seat ? (w.covers?.mineInReach(p.slot, feet) ?? null) : null;
  const box = alive && !seat ? (w.ammoBoxes?.inReach(feet) ?? null) : null;
  const supply = alive && !seat && !box ? (mounts?.resupplyInReach(feet) ?? null) : null;
  const enter = alive && !seat && !supply && !box ? mounts?.enterable(feet) : null;
  const zipHere = (): boolean => !seat && !enter && local.ziplines.length > 0 && !!grabZipline(local.ziplines, feet, p.yaw, local.team());
  // (Touch's Use button: anything Use acts on here. A full vehicle or a locked door it can't, so it stays away.)
  const useHere = alive && (!!seat || local.state.zip !== undefined || target !== null || !!shield || !!box || !!supply || !!enter || zipHere());
  const line = (text: string | null, denied = false, hint?: { key: string; text: string }): UsePromptLine => ({ text, denied, ...(hint ? { hint } : {}), useHere });

  let full: ClientMount | null = null;
  if (alive && seat) {
    const m = mounts?.mounts.get(seat[0]!);
    const drives = !!m && m.def.kind === 'vehicle' && !m.def.airplane && VehicleCamera.drives(m.def, seat[1]!);
    // A rigid vehicle on its side or roof: jump rolls it back onto its wheels (wheelPhysics.ts tippedOver).
    const hint = drives && w.tipped(m, local) ? { key: p.key('vehicleUp'), text: 'Flip back' } : drives && p.vehicleView ? { key: p.key('vehicleCamera'), text: p.vehicleView(m.def) === 'cockpit' ? 'Chase camera' : 'Cockpit view' } : undefined;
    return line(m?.def.airplane ? `Jump out (${p.key('use')} or ${p.key('vehicleUp')}), then ${p.key('jump')} to open your parachute` : `Get out of the ${m?.def.displayName ?? 'vehicle'}`, false, hint);
  }
  if (alive && local.state.zip !== undefined) {
    const two = local.weapon && !oneHanded(local.weapon);
    const off = `${p.key('jump')} or ${p.key('use')}`;
    return line(two ? `Zipline: ${off} to let go (sidearm or blade to shoot)` : `Zipline: ${off} to let go`);
  }
  if (alive && local.ziplines.length && zipHere()) return line('Grab the zipline');
  if (shield) return line(`Take back your ${weaponByCode(shield.kind)?.displayName ?? 'shield'}`);
  // Beside an ammo box: Use resupplies (the server's rule, Match.resupplyAtBox).
  if (box) return line(p.holding ? null : `Hold to resupply from the ammo box (${box.uses} left)`);
  // At the Supply Buggy's back: Use resupplies instead of getting in (the server's rule, Match.resupplyAtMount).
  if (supply) return line(p.holding ? null : supply.supply > 0 ? `Hold to resupply from the ${supply.def.displayName} (${supply.supply} left)` : `The ${supply.def.displayName} is out of supplies`, supply.supply <= 0);
  if (enter) {
    const s = enter.mount.def.seats[enter.seat]!;
    const verb = s.role === 'driver' ? (enter.mount.def.kind === 'vehicle' ? 'Drive' : 'Use') : s.role === 'gunner' ? 'Man the gun on' : 'Ride in';
    return line(`${verb} the ${enter.mount.def.displayName}`);
  }
  // In reach but every seat is taken: say so (Use does nothing here).
  if (alive && !seat && (full = mounts?.fullInReach(feet) ?? null)) return line(`The ${full.def.displayName} is full`, true);
  if (alive && !local.state.grounded && !local.state.chute && local.state.velY < -CHUTE.armSpeed && local.jetFuel === null && heightAboveGround(local.physics, feet, CHUTE.minHeight) === null) {
    return { ...line(local.glider ? `Open your glider (${p.key('jump')})` : `Open your parachute (${p.key('jump')})`), plain: true };
  }
  if (local.state.chute && p.pad) return { ...line(local.state.chute === CHUTE_GLIDER ? `Glider: left stick · ${p.key('crouch')}: let go` : `Left stick: steer · ${p.key('crouch')}: cut away`), plain: true };
  if (local.state.chute) return { ...line(local.state.chute === CHUTE_GLIDER ? `Gliding: ${p.key('forward')} faster, ${p.key('back')} slower, ${p.key('crouch')} to let go` : `Parachute: steer with ${p.moveKeys()}, ${p.key('crouch')} to cut away`), plain: true };
  if (e?.kind === 'button') return line(sc.state(target!)?.[0] === 0 ? 'Not working' : e.label || 'Press', sc.state(target!)?.[0] === 0);
  if (e?.kind === 'door') {
    const locked = sc.state(target!)?.[1] ?? 0;
    // (What Use will do: by the way it was set going, not how far it got.)
    // (Told to shut and held open by somebody in it: Use lets it stay.)
    return line(locked ? 'Locked' : sc.doorOpens(target!) ? 'Close' : sc.doorWaits(target!) ? 'Keep open' : 'Open', locked === 1);
  }
  return line(null);
}

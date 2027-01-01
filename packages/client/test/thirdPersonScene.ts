import {
  BUTTON_CAMERA_ROOM, BUTTON_THIRD_PERSON, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, thirdPersonCamera, viewDirection, type MapEntity, type PlayerInput, type Vec3,
} from '@tiletrigger/shared';
import { Match, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { cameraRoom } from '../src/game/ownBody.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

/** A host and a page side by side, on foot in third person beside a wall (cameraReach.test.ts, thirdPersonWayOut.test.ts). */

export const EAST = Math.PI / 2;
export const TP = BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM;
type V3 = [number, number, number];
export const block = (id: string, position: V3, size: V3): MapEntity => ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 100000 });
/** A wall `off` m beside a player facing east that begins a metre behind them: on the left (+z) or the right (-z). */
export const wallBeside = (off: number, side: 'left' | 'right') => block('w', [3, 0, side === 'left' ? off + 0.15 : -off - 0.15], [8, 3, 0.3]);

export function scene(extra: MapEntity[]) {
  const tiles = [];
  for (let x = -2; x <= 6; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x + 2}_${y + 2}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const match = new Match({ ...map, entities: [...map.entities, ...extra] }, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 30, scoreLimit: 0 });
  const me = match.addHuman('me')!;
  match.step();
  me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const hear = () => local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, me.lastSeq, match.privateState(me.slot));
  hear();
  const ray = (o: Vec3, d: Vec3, max: number) => local.physics.raycastWorld(o, d, max);
  /** The camera as the page draws it, a share `alpha` of the way to the next tick; `free`: with nothing keeping it back but the walls. */
  const camera = (yaw: number, pitch: number, alpha = 1, free = false) => thirdPersonCamera(ray, local.eye, yaw, pitch, local.shoulder, cameraRoom(local, true), free ? undefined : local.reachAt(alpha));
  const make = (yaw: number, pitch: number, buttons: number, say?: number, weapon = 0) => local.tick({ forward: 0, right: 0, buttons, ...(say === undefined ? {} : { say }) }, yaw, pitch, weapon, 0).input;
  const play = (input: PlayerInput | null) => {
    if (input) match.queueInputs(me.slot, [input]);
    return match.step();
  };
  /** How far apart host and page would send a round fired with this input. */
  const apart = (input: PlayerInput) => {
    const h = (match as unknown as { aimOf(c: Combatant): Vec3 }).aimOf(me);
    const p = (local as unknown as { shotAim(i: PlayerInput): { yaw: number; pitch: number } }).shotAim(input);
    const v = viewDirection(p.yaw, p.pitch);
    return Math.hypot(h.x - v.x, h.y - v.y, h.z - v.z);
  };
  return { match, me, local, hear, camera, make, play, apart, ray };
}

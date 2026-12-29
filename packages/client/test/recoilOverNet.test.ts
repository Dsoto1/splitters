import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, parseClientMessage, viewDirection, weaponCode, type MapDocument, type PlayerInput, type Vec3 } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

/**
 * Pulling the mouse down against a gun's recoil: the page takes that movement off its own recoil and sends how much it
 * was (`rc`), and the host takes the same off its copy (gunplay.ts counterRecoil), so the rounds go where the crosshair
 * is. Someone who joined over the network sends their inputs as text, which the host reads with parseClientMessage.
 */
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});

type HostAim = { aimOf(c: Combatant): Vec3 };
type PageAim = { shotAim(i: PlayerInput): { yaw: number; pitch: number } };

/** The two ways an input gets to the match: the host's own (and a couch player's) as it is, a guest's as a message. */
const WAYS = {
  host: (i: PlayerInput): PlayerInput[] => [i],
  guest: (i: PlayerInput): PlayerInput[] => {
    const msg = parseClientMessage(JSON.stringify({ t: 'input', inputs: [i] }));
    if (msg?.t !== 'input') throw new Error('not an input message');
    return msg.inputs;
  },
};

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x < 12; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x + 1}_${y + 2}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0]]);
}

/**
 * One magazine with the trigger held, `pull` of the recoil taken out with the mouse on every input: the rounds fired, how
 * far from the crosshair they leave at worst, and how high the recoil stands at the end on the page (degrees).
 */
function spray(way: keyof typeof WAYS, id: string, pull: number) {
  const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  const def = getWeapon(id);
  me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  me.fireCooldown = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, me.lastSeq, match.privateState(me.slot));
  const view = { yaw: Math.PI / 2, pitch: 0 };
  const out = { rounds: 0, worst: 0, climb: 0 };
  for (let t = 0; t < 400 && me.weapons.get(me.current)!.mag > 0; t++) {
    view.yaw -= local.gun.ry * pull;
    view.pitch -= local.gun.rp * pull;
    const { input, shot, absorbed } = local.tick({ forward: 0, right: 0, buttons: BUTTON_FIRE }, view.yaw, view.pitch, me.current, 0);
    // (As session.ts: what brought the recoil down didn't turn the view.)
    if (absorbed) {
      view.pitch += absorbed[0];
      view.yaw += absorbed[1];
    }
    match.queueInputs(me.slot, WAYS[way](input));
    match.step();
    const h = (match as unknown as HostAim).aimOf(me);
    const p = (local as unknown as PageAim).shotAim(input);
    const v = viewDirection(p.yaw, p.pitch);
    out.worst = Math.max(out.worst, (Math.acos(Math.min(1, h.x * v.x + h.y * v.y + h.z * v.z)) * 180) / Math.PI);
    if (shot) out.rounds++;
    out.climb = (local.gun.rp * 180) / Math.PI;
  }
  match.destroy();
  return out;
}

describe('recoil pulled down with the mouse', () => {
  for (const id of ['core.rifle', 'core.smg', 'core.compact_carbine'])
    it(`${id}: the rounds go where the crosshair is, for the host's own player and for one who joined`, () => {
      for (const way of ['host', 'guest'] as const)
        // In full, lightly (a tenth of it on every input) and not at all.
        for (const pull of [1, 0.1, 0]) {
          const s = spray(way, id, pull);
          expect(s.rounds, `${way}, pull ${pull}: rounds`).toBeGreaterThan(10);
          expect(s.worst, `${way}, pull ${pull}: degrees off the crosshair`).toBeLessThan(0.05);
          if (pull) expect(s.climb, `${way}, pull ${pull}: held down`).toBeLessThan(2);
          else expect(s.climb, `${way}: climbs when nobody pulls`).toBeGreaterThan(5);
        }
    });

  it('everything an input can carry reaches the host from someone who joined', () => {
    // (Required: a field added to PlayerInput and not here doesn't compile; without its line in parseClientMessage it fails here.)
    const all: Required<PlayerInput> = { seq: 7, forward: 1, right: -1, yaw: 0.5, pitch: -0.25, buttons: BUTTON_FIRE, weapon: 3, viewTick: 41, lf: 2, say: 1, build: 5, fireMode: 1, rc: [0.01, -0.02], sp: 1 };
    expect(WAYS.guest(all)).toEqual([all]);
  });

  it('nonsense in place of a pull is left out', () => {
    const read = (rc: unknown) => WAYS.guest({ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, rc } as PlayerInput)[0]!.rc;
    expect(read([0.01, -0.02])).toEqual([0.01, -0.02]);
    for (const bad of [undefined, 'x', 3, null, {}, [1], [1, 2, 3], ['a', 'b'], [0.1, null]]) expect(read(bad)).toBeUndefined();
  });
});

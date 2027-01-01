import { describe, expect, it } from 'vitest';
import { PLAYER, type MapDocument, type MountSnapshot } from '@tiletrigger/shared';
import { MountState } from '../src/game/mountState.ts';
import { usePrompt, type UsePlayer, type UseWorld } from '../src/game/usePrompt.ts';

/**
 * The prompt under the crosshair, one rule for every player on the screen (game/usePrompt.ts): each from their own
 * place, aim, team and seat, with their own keys or controller buttons in it.
 */

const physics = { createBox: () => ({ translation: () => ({ x: NaN, y: NaN, z: NaN }) }), setBoxEnabled: () => {}, setBoxPose: () => {}, commit: () => {} } as never;
const BUGGY = 0;
const DOOR = 1;
const BUTTON = 2;
const SUPPLY = 3;
const map = {
  entities: [
    { id: 'buggy', kind: 'mount', model: 'gun_jeep', position: [0, 0, 0], yaw: 0 },
    { id: 'door', kind: 'door', position: [40, 0, 0], yaw: 0, auto: false, locked: false },
    { id: 'button', kind: 'button', position: [60, 0, 0], yaw: 0, label: 'Open the gate' },
    { id: 'supply', kind: 'mount', model: 'supply_buggy', position: [0, 0, 60], yaw: 0 },
  ],
} as unknown as MapDocument;

/** A match's world: the two vehicles, a door and a button. `doors`: [open %, locked] by entity. */
function world(over: Partial<UseWorld> = {}, doors: Record<number, readonly [number, number]> = {}): UseWorld & { mounts: MountState } {
  const mounts = new MountState(map, physics);
  return {
    map,
    scenario: { usable: (i: number) => i === DOOR || i === BUTTON, state: (i: number) => doors[i], doorOpens: (i: number) => (doors[i]?.[0] ?? 0) > 50, doorWaits: () => false } as never,
    mounts,
    tipped: () => false,
    ...over,
  } as UseWorld & { mounts: MountState };
}

/** A snapshot row for a mount: who sits where (-1: nobody). */
const seats = (index: number, at: readonly [number, number, number], who: number[], supply?: number): MountSnapshot => [index, at[0], at[1], at[2], 0, 0, 0, 100, 1, ...who, ...(supply === undefined ? [] : [supply])];

const KEYS: Record<string, string> = { use: 'E', jump: 'Space', vehicleUp: 'Space', vehicleCamera: 'V', crouch: 'C', forward: 'W', back: 'S' };
const PAD: Record<string, string> = { use: 'RB', jump: 'A', vehicleUp: 'A', vehicleCamera: 'R3', crouch: 'B', forward: 'Stick up', back: 'Stick down' };

/** A player standing at `at`, looking along `yaw`. */
function player(slot: number, at: readonly [number, number, number], over: Partial<UsePlayer> = {}, state: Record<string, unknown> = {}): UsePlayer {
  const pos = { x: at[0], y: at[1], z: at[2] };
  const local = { alive: true, state: { pos, grounded: true, velY: 0, ...state }, eye: { x: pos.x, y: pos.y + PLAYER.eyeHeight, z: pos.z }, ziplines: [], team: () => 0, weapon: null, jetFuel: null, glider: false, physics: null };
  return { local: local as never, slot, yaw: 0, pitch: 0, team: null, seat: null, holding: false, key: (a) => KEYS[a] ?? a, moveKeys: () => 'WASD', ...over };
}
const pad = (over: Partial<UsePlayer> = {}): Partial<UsePlayer> => ({ key: (a) => PAD[a] ?? a, moveKeys: () => 'the left stick', pad: true, ...over });

describe('the use prompt', () => {
  it('is each player\'s own: beside the buggy it offers the driver\'s seat, across the yard nothing', () => {
    const w = world();
    const near = usePrompt(w, player(0, [2, 0, 0]));
    const far = usePrompt(w, player(1, [20, 0, 20], pad()));
    expect(near).toEqual({ text: 'Drive the Gun Buggy', denied: false, useHere: true });
    expect(far).toEqual({ text: null, denied: false, useHere: false });
  });

  it('offers the next free seat, and says a full vehicle is full', () => {
    const w = world();
    w.mounts.apply([seats(BUGGY, [0, 0, 0], [0, -1, -1])], 1);
    expect(usePrompt(w, player(1, [2, 0, 0], pad())).text).toBe('Man the gun on the Gun Buggy');
    w.mounts.apply([seats(BUGGY, [0, 0, 0], [0, 2, -1])], 2);
    expect(usePrompt(w, player(1, [2, 0, 0], pad())).text).toBe('Ride in the Gun Buggy');
    w.mounts.apply([seats(BUGGY, [0, 0, 0], [0, 2, 3])], 3);
    expect(usePrompt(w, player(1, [2, 0, 0], pad()))).toEqual({ text: 'The Gun Buggy is full', denied: true, useHere: false });
  });

  it('in a seat it says how to get out, with the camera hint only for a player who has that camera', () => {
    const w = world();
    w.mounts.apply([seats(BUGGY, [0, 0, 0], [0, 1, -1])], 1);
    // The first player (their vehicle camera can swap views): the other view on their key.
    const one = usePrompt(w, player(0, [0, 0, 0], { seat: [BUGGY, 0, 0], vehicleView: () => 'chase' }));
    expect(one).toEqual({ text: 'Get out of the Gun Buggy', denied: false, hint: { key: 'V', text: 'Cockpit view' }, useHere: true });
    expect(usePrompt(w, player(0, [0, 0, 0], { seat: [BUGGY, 0, 0], vehicleView: () => 'cockpit' })).hint).toEqual({ key: 'V', text: 'Chase camera' });
    // A player with no vehicle camera of their own gets no hint for one.
    expect(usePrompt(w, player(1, [0, 0, 0], pad({ seat: [BUGGY, 0, 0] })))).toEqual({ text: 'Get out of the Gun Buggy', denied: false, useHere: true });
    // The gunner doesn't drive: no camera hint either way.
    expect(usePrompt(w, player(1, [0, 0, 0], { seat: [BUGGY, 1, 0], vehicleView: () => 'chase' })).hint).toBeUndefined();
  });

  it('on its roof the driver is offered Flip back on their own jump: a key for one, a button for the other', () => {
    const w = world({ tipped: () => true });
    expect(usePrompt(w, player(0, [0, 0, 0], { seat: [BUGGY, 0, 0], vehicleView: () => 'chase' })).hint).toEqual({ key: 'Space', text: 'Flip back' });
    expect(usePrompt(w, player(1, [0, 0, 0], pad({ seat: [BUGGY, 0, 0] }))).hint).toEqual({ key: 'A', text: 'Flip back' });
  });

  it('at the Supply Buggy\'s back it offers a resupply instead of a seat, and says when it is out', () => {
    const w = world();
    const back: [number, number, number] = [0, 0, 60 - 2.6];
    expect(usePrompt(w, player(1, back, pad())).text).toBe('Hold to resupply from the Supply Buggy (10 left)');
    // The hold's ring is up: no prompt over it.
    expect(usePrompt(w, player(1, back, pad({ holding: true })))).toEqual({ text: null, denied: false, useHere: true });
    w.mounts.apply([seats(SUPPLY, [0, 0, 60], [-1, -1], 0)], 1);
    expect(usePrompt(w, player(1, back, pad()))).toEqual({ text: 'The Supply Buggy is out of supplies', denied: true, useHere: true });
    // At its door, a seat as usual.
    expect(usePrompt(w, player(1, [-2, 0, 60.5], pad())).text).toBe('Drive the Supply Buggy');
  });

  it('beside an ammo box it offers the resupply, with what is left in it', () => {
    const w = world({ ammoBoxes: { inReach: (feet: { x: number }) => (feet.x > 99 ? { uses: 3, deployed: false } : null) } as never });
    expect(usePrompt(w, player(1, [100, 0, 0], pad())).text).toBe('Hold to resupply from the ammo box (3 left)');
    expect(usePrompt(w, player(1, [100, 0, 0], pad({ holding: true }))).text).toBeNull();
    expect(usePrompt(w, player(0, [90, 0, 0])).text).toBeNull();
  });

  it('their own planted shield comes before anything else on foot, and only for the one who planted it', () => {
    const w = world({ covers: { mineInReach: (slot: number) => (slot === 1 ? { kind: -1 } : null) } as never });
    expect(usePrompt(w, player(1, [2, 0, 0], pad())).text).toBe('Take back your shield');
    expect(usePrompt(w, player(0, [2, 0, 0])).text).toBe('Drive the Gun Buggy');
  });

  it('a door or a button answers to the player looking at it', () => {
    const w = world({}, { [DOOR]: [0, 0] });
    // The door is to the east of the player (+X): yaw 0 looks along +Z, a quarter turn looks at it.
    const yaw = Math.PI / 2;
    expect(usePrompt(w, player(1, [38.5, 0, 0], pad({ yaw }))).text).toBe('Open');
    // Their back to it: nothing (and the other player, looking at it, still has it).
    expect(usePrompt(w, player(1, [38.5, 0, 0], pad({ yaw: -yaw }))).text).toBeNull();
    expect(usePrompt(w, player(0, [38.5, 0, 0], { yaw }))).toEqual({ text: 'Open', denied: false, useHere: true });
    expect(usePrompt(world({}, { [DOOR]: [100, 0] }), player(1, [38.5, 0, 0], pad({ yaw }))).text).toBe('Close');
    expect(usePrompt(world({}, { [DOOR]: [0, 1] }), player(1, [38.5, 0, 0], pad({ yaw })))).toEqual({ text: 'Locked', denied: true, useHere: true });
    expect(usePrompt(w, player(1, [59, 0, 0], pad({ yaw }))).text).toBe('Open the gate');
    expect(usePrompt(world({}, { [BUTTON]: [0, 0] }), player(1, [59, 0, 0], pad({ yaw })))).toEqual({ text: 'Not working', denied: true, useHere: true });
  });

  it('a line that names its own buttons, or none, says so: no Use key goes in front of it', () => {
    const w = world();
    const up: [number, number, number] = [200, 30, 0];
    for (const state of [{ chute: 1, grounded: false }, { chute: 2, grounded: false }, { chute: 0, grounded: false, velY: -20 }]) {
      const p = player(0, up, {}, state);
      Object.assign(p.local, { physics: { raycastWorld: () => null } });
      const said = usePrompt(w, p);
      expect(said.text, JSON.stringify(state)).toMatch(/parachute|glid/i);
      expect(said.plain, said.text!).toBe(true);
    }
    expect(usePrompt(w, player(0, [2, 0, 0])).plain).toBeFalsy();
  });

  it('hanging from a zipline or a parachute it names their own buttons', () => {
    const w = world();
    expect(usePrompt(w, player(0, [200, 30, 0], {}, { zip: 0, grounded: false })).text).toBe('Zipline: Space or E to let go');
    expect(usePrompt(w, player(1, [200, 30, 0], pad(), { zip: 0, grounded: false })).text).toBe('Zipline: A or RB to let go');
    expect(usePrompt(w, player(0, [200, 30, 0], {}, { chute: 1, grounded: false })).text).toBe('Parachute: steer with WASD, C to cut away');
    expect(usePrompt(w, player(1, [200, 30, 0], pad(), { chute: 1, grounded: false })).text).toBe('Left stick: steer · B: cut away');
    expect(usePrompt(w, player(1, [200, 30, 0], pad(), { chute: 2, grounded: false })).text).toBe('Glider: left stick · B: let go');
  });

  it('a player who is down gets no prompt, wherever they fell', () => {
    const w = world();
    const p = player(1, [2, 0, 0], pad());
    (p.local as unknown as { alive: boolean }).alive = false;
    expect(usePrompt(w, p)).toEqual({ text: null, denied: false, useHere: false });
  });
});

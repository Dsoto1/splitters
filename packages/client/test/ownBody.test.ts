import { describe, expect, it } from 'vitest';
import { ownAim, ownBodyDrawn, ownPairDip, ownPose, type OwnBodySource } from '../src/game/ownBody.ts';
import { reloadDipAmount } from '../src/game/pairView.ts';

const base = { alive: true, seated: false, rideView: null, thirdPerson: false, tpClose: false } as const;

describe('ownBodyDrawn', () => {
  it('on foot: drawn in third person only, and not with the camera squeezed against a wall', () => {
    expect(ownBodyDrawn(base)).toBe(false);
    expect(ownBodyDrawn({ ...base, thirdPerson: true })).toBe(true);
    expect(ownBodyDrawn({ ...base, thirdPerson: true, tpClose: true })).toBe(false);
  });

  it('in a seat: drawn in the chase view, whatever the on-foot view', () => {
    for (const thirdPerson of [false, true]) {
      expect(ownBodyDrawn({ ...base, seated: true, rideView: 'chase', thirdPerson })).toBe(true);
      // tpClose is the on-foot camera's (left over from before you got in): it doesn't hide a rider.
      expect(ownBodyDrawn({ ...base, seated: true, rideView: 'chase', thirdPerson, tpClose: true })).toBe(true);
    }
  });

  it('in a seat: hidden in the cockpit and the seat views (your own eyes), even with third person on', () => {
    for (const rideView of ['cockpit', 'seat'] as const) {
      expect(ownBodyDrawn({ ...base, seated: true, rideView })).toBe(false);
      expect(ownBodyDrawn({ ...base, seated: true, rideView, thirdPerson: true })).toBe(false);
    }
    // Just got in, before the vehicle camera has set its view.
    expect(ownBodyDrawn({ ...base, seated: true, rideView: null, thirdPerson: true })).toBe(false);
  });

  it('dead: never drawn, seated or not, in any view (the kill cam and spectating watch others)', () => {
    for (const seated of [false, true])
      for (const rideView of ['cockpit', 'chase', 'seat', null] as const) expect(ownBodyDrawn({ ...base, alive: false, seated, rideView, thirdPerson: true })).toBe(false);
  });
});

/** A local player as their own drawn character needs them (prediction.ts LocalPlayer's part). */
function player(over: Partial<OwnBodySource> = {}): OwnBodySource {
  return {
    state: { pos: { x: 1, y: 2, z: 3 }, velY: 0, grounded: true },
    eye: { x: 0, y: 0, z: 0 },
    held: 4,
    paired: false,
    weapon: undefined,
    reloadTicks: 0,
    reload: null,
    reloadTicks2: 0,
    reload2: null,
    pairReloading: () => [false, false],
    // (Open ground: nothing behind the camera, nothing in front of the crosshair.)
    physics: { raycastWorld: () => null, roomWorld: () => null },
    ...over,
  };
}

describe('ownPose', () => {
  it('stands the character where the prediction has it, looking where the view looks', () => {
    const p = ownPose(player(), { x: 10, y: 0.5, z: -4 }, 1.2, -0.3);
    expect(p).toMatchObject({ x: 10, y: 0.5, z: -4, yaw: 1.2, pitch: -0.3, stance: 0, grounded: true, weapon: 4, chute: 0, sprinting: false, sliding: false, lean: 0, zipSpeed: 0, pair: false });
    expect(p.dodge).toBeUndefined();
    expect(p.zip).toBeUndefined();
    expect(p.pairDip).toBeUndefined();
  });

  it('carries the moves of the prediction: stance, sprint, slide, lean, a dodge or a roll, a zipline, a canopy', () => {
    const moving = ownPose(player({ state: { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: false, stance: 1, sprint: true, slide: 7, lean: -2, dodge: 5, chute: 2, zip: 3, zv: -9 } }), { x: 0, y: 0, z: 0 }, 0, 0);
    expect(moving).toMatchObject({ stance: 1, grounded: false, sprinting: true, sliding: true, lean: -2, dodge: 1, dodgeTicks: 5, chute: 2, zip: 3, zipSpeed: 9 });
    const rolling = ownPose(player({ state: { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true, dodge: 3, roll: true } }), { x: 0, y: 0, z: 0 }, 0, 0);
    expect(rolling).toMatchObject({ dodge: 2, dodgeTicks: 3 });
  });
});

describe('ownPairDip', () => {
  const gun = { reloadTicks: 60 } as OwnBodySource['weapon'];

  it('nothing to dip without a pair in hand, or while neither gun reloads', () => {
    expect(ownPairDip(player({ weapon: gun }))).toBeUndefined();
    expect(ownPairDip(player({ paired: true }))).toBeUndefined();
    expect(ownPairDip(player({ paired: true, weapon: gun }))).toBeUndefined();
  });

  it('only the gun whose turn it is goes down (one hand reloads at a time)', () => {
    const first = ownPairDip(player({ paired: true, weapon: gun, reloadTicks: 30, reload: { total: 60 }, pairReloading: () => [true, false] }));
    expect(first).toEqual([reloadDipAmount(30, 60), 0]);
    expect(first![0]).toBeGreaterThan(0);
    const second = ownPairDip(player({ paired: true, weapon: gun, reloadTicks2: 30, reload2: { total: 60 }, pairReloading: () => [false, true] }));
    expect(second).toEqual([0, reloadDipAmount(30, 60)]);
    // (A reload with no run of its own: the weapon's reload time.)
    expect(ownPairDip(player({ paired: true, weapon: gun, reloadTicks: 30, pairReloading: () => [true, false] }))).toEqual([reloadDipAmount(30, 60), 0]);
  });
});

describe('ownAim', () => {
  /** A wall across the view at z = `z` (the view looks along +z from the origin). */
  const wall = (z: number): OwnBodySource['physics'] => ({ roomWorld: () => null, raycastWorld: (o, d, max) => (d.z > 1e-6 && (z - o.z) / d.z <= max ? (z - o.z) / d.z : null) });

  it('the gun turns from the view onto what the crosshair is on: right and up, to the camera over the right shoulder', () => {
    // The camera is 3 m back, 0.6 m right and 0.35 m up: its centre ray meets the wall 5 m out at (0.6, 0.35, 5).
    const aim = ownAim(player({ physics: wall(5) }), 0, 0);
    expect(aim.aimYaw).toBeCloseTo(Math.atan2(0.6, 5), 4);
    expect(aim.pitch).toBeCloseTo(Math.atan2(0.35, Math.hypot(0.6, 5)), 4);
  });

  it('far off the turn is next to nothing, and it is the same turn whichever way the body faces', () => {
    const open = ownAim(player(), 0, 0);
    expect(open.aimYaw).toBeGreaterThan(0);
    expect(open.aimYaw).toBeLessThan(0.005);
    expect(Math.abs(open.pitch)).toBeLessThan(0.005);
    // (Turned a quarter round, in the open: the same small turn to the right.)
    expect(ownAim(player(), Math.PI / 2, 0).aimYaw).toBeCloseTo(open.aimYaw, 6);
  });

  it('a crosshair point right in front of the eye cannot be aimed at from it: along the view', () => {
    // (The wall is 0.2 m in front of the eye: the camera's ray meets it beside the head.)
    const aim = ownAim(player({ physics: wall(0.2) }), 0, 0.1);
    expect(aim.aimYaw).toBeCloseTo(0, 6);
    expect(aim.pitch).toBeCloseTo(0.1, 6);
  });
});

import { describe, expect, it } from 'vitest';
import { MOUNT_DEFS, PLAYER, STANCES, cockpitEye, mountToWorld, type MountDef, type Vec3 } from '@tiletrigger/shared';
import { rideCast, rideFrame, seatHands, vehicleBars, type SeatRide } from '../src/game/rideSeat.ts';

/** A ride standing at `pos`, facing `yaw`, with `seats` taken by those slots (-1: free). */
function ride(def: MountDef, over: Partial<SeatRide> = {}): SeatRide {
  const pos = over.pos ?? { x: 10, y: 0, z: 20 };
  const yaw = over.yaw ?? 0.6;
  return { def, index: 4, pos, yaw, vel: { x: 0, y: 0, z: 0 }, shown: { pos, yaw }, seats: def.seats.map(() => -1), body: { handle: 77 }, ...over };
}

/** The model drawn level, as the pose has it (no springs). */
const level = (r: SeatRide) => ({ mountTilt: () => ({ pitch: 0, roll: 0 }), mountPoint: (_i: number, o: readonly [number, number, number]) => mountToWorld(r.shown.pos, r.shown.yaw, o) });

describe('seatHands: what the rider of a seat has in hand', () => {
  const buggy = MOUNT_DEFS.gun_jeep!;
  const tank = MOUNT_DEFS.tank!;

  it('on foot: their own weapon', () => {
    expect(seatHands(undefined, 0, 3)).toEqual({ gunSeat: null, seatGun: undefined, handsBusy: false, unarmed: false });
    // (A seat the vehicle doesn't have: as on foot.)
    expect(seatHands(ride(buggy), 9, 3).handsBusy).toBe(false);
  });

  it("the Gun Buggy: the driver's hands are on the wheel, the gunner's on its gun, the passenger's are free", () => {
    const r = ride(buggy, { seats: [3, 5, 6] });
    expect(seatHands(r, 0, 3)).toMatchObject({ gunSeat: null, seatGun: undefined, handsBusy: true, unarmed: true });
    const gunner = seatHands(r, 1, 5);
    expect(gunner).toMatchObject({ gunSeat: 1, handsBusy: true, unarmed: false });
    expect(gunner.seatGun?.id).toBe('core.mount_mg');
    expect(seatHands(r, 2, 6)).toEqual({ gunSeat: null, seatGun: undefined, handsBusy: false, unarmed: false });
  });

  it("the Tank: a driver alone fires the cannon; with someone at it, they don't", () => {
    const alone = seatHands(ride(tank, { seats: [3, -1, -1] }), 0, 3);
    expect(alone).toMatchObject({ gunSeat: 1, handsBusy: true, unarmed: false });
    expect(alone.seatGun?.id).toBe('core.tank_cannon');
    // Another player on this screen took the cannon: the driver has no gun, the gunner has it.
    const crewed = ride(tank, { seats: [3, 5, -1] });
    expect(seatHands(crewed, 0, 3)).toMatchObject({ gunSeat: null, seatGun: undefined, unarmed: true });
    expect(seatHands(crewed, 1, 5).seatGun?.id).toBe('core.tank_cannon');
    // (The machine gun beside it is its own seat's.)
    expect(seatHands(ride(tank, { seats: [3, -1, 6] }), 2, 6).seatGun?.id).toBe('core.mount_mg');
  });

  it('a turret: its gun', () => {
    const t = MOUNT_DEFS.turret_mg!;
    expect(seatHands(ride(t, { seats: [2] }), 0, 2)).toMatchObject({ gunSeat: 0, handsBusy: true, unarmed: false });
  });

  it('the transport plane: nobody fires anything', () => {
    const plane = { ...MOUNT_DEFS.troop_truck!, airplane: true } as unknown as MountDef;
    for (const seat of [0, 1, 4]) expect(seatHands(ride(plane, { seats: [1, 2, -1, -1, 3, -1] }), seat, seat === 4 ? 3 : seat + 1)).toMatchObject({ handsBusy: true, unarmed: true });
  });
});

describe('rideFrame: the ride as the vehicle camera reads it', () => {
  const truck = MOUNT_DEFS.troop_truck!;

  /** The same place, to a hair (the sums go another way round). */
  const same = (a: Vec3, b: Vec3) => {
    for (const k of ['x', 'y', 'z'] as const) expect(a[k]).toBeCloseTo(b[k], 9);
  };

  it("the driver's eye rides the model as drawn; the level eye and the pivot take its height, not its nose or lean", () => {
    const r = ride(truck);
    // The body stands 0.3 m over the vehicle's feet (they just dropped off a kerb), its nose up.
    const up = (o: readonly [number, number, number]): Vec3 => mountToWorld({ ...r.shown.pos, y: r.shown.pos.y + 0.3 + o[2] * 0.1 }, r.shown.yaw, o);
    const bounced = { mountTilt: () => ({ pitch: 0.1, roll: -0.05 }), mountPoint: (_i: number, o: readonly [number, number, number]): Vec3 => up(o) };
    const f = rideFrame(r, 0, bounced, false);
    const pos = { ...r.shown.pos, y: r.shown.pos.y + 0.3 };
    expect(f).toMatchObject({ def: truck, index: 4, seat: 0, pos, yaw: r.shown.yaw, tilt: { pitch: 0.1, roll: -0.05 } });
    const eye = cockpitEye(truck, 0);
    same(f.cockpitEye, up(eye));
    same(f.levelEye!, mountToWorld(pos, r.shown.yaw, eye));
    // A standing place at the back goes down with the tail, as the match has it (Match.seatFeet).
    const at = truck.seats[4]!.offset;
    same(rideFrame(r, 4, bounced, false).seatEye, { ...up(at), y: up(at).y + PLAYER.eyeHeight });
    // (The model not drawn yet: the level pose stands in.)
    const bare = rideFrame(r, 0, { mountTilt: () => ({ pitch: 0, roll: 0 }), mountPoint: () => null }, false);
    expect(bare.pos).toEqual(r.shown.pos);
    expect(bare.cockpitEye).toEqual(bare.levelEye);
  });

  it('the pose drawn is the one read, not the last snapshot (a predicted vehicle is ahead of it)', () => {
    const r = ride(truck, { pos: { x: 0, y: 0, z: 0 }, yaw: 0, shown: { pos: { x: 3, y: 0.2, z: -4 }, yaw: 1.1 } });
    const f = rideFrame(r, 1, level(r), false);
    expect(f.pos).toEqual({ x: 3, y: 0.2, z: -4 });
    expect(f.yaw).toBe(1.1);
    same(f.seatEye, mountToWorld(r.shown.pos, 1.1, cockpitEye(truck, 1)));
  });

  it('a real seat: a seated head over the cushion; a standing place: standing, or ducked where they stand', () => {
    const r = ride(truck);
    // Seat 1 is a seat beside the driver; seats 2 to 5 are standing places on the bed.
    expect(truck.seats[1]!.seated).toBe(true);
    expect(truck.seats[2]!.seated).toBeFalsy();
    same(rideFrame(r, 1, level(r), true).seatEye, mountToWorld(r.shown.pos, r.shown.yaw, cockpitEye(truck, 1)));
    const feet = mountToWorld(r.shown.pos, r.shown.yaw, truck.seats[2]!.offset);
    same(rideFrame(r, 2, level(r), false).seatEye, { x: feet.x, y: feet.y + PLAYER.eyeHeight, z: feet.z });
    same(rideFrame(r, 2, level(r), true).seatEye, { x: feet.x, y: feet.y + STANCES[1].eye, z: feet.z });
  });

  it("the Gun Buggy's gunner stands at the gun and may duck", () => {
    const buggy = MOUNT_DEFS.gun_jeep!;
    const r = ride(buggy);
    const feet = mountToWorld(r.shown.pos, r.shown.yaw, buggy.seats[1]!.offset);
    expect(rideFrame(r, 1, level(r), false).seatEye.y).toBeCloseTo(feet.y + PLAYER.eyeHeight, 6);
    expect(rideFrame(r, 1, level(r), true).seatEye.y).toBeCloseTo(feet.y + STANCES[1].eye, 6);
  });
});

describe("rideCast: the chase camera's ray passes through its own ride", () => {
  const buggy = MOUNT_DEFS.gun_jeep!;
  const r = ride(buggy, { pos: { x: 0, y: 0, z: 0 }, yaw: 0, shown: { pos: { x: 0, y: 0, z: 0 }, yaw: 0 } });
  const back = { x: 0, y: 0, z: -1 };
  /** A world with the ride's own box (z from -half to +half) and, maybe, a wall across z = `wall`. */
  const world = (wall: number | null) => (from: Vec3, dir: Vec3, len: number) => {
    const hits: { dist: number; handle: number }[] = [];
    const half = buggy.half[2];
    // (Only rays straight back along -z are asked here.)
    const box = from.z > half ? from.z - half : from.z > -half ? 0 : null;
    if (box !== null && box <= len) hits.push({ dist: box, handle: 77 });
    if (wall !== null && from.z > wall && from.z - wall <= len) hits.push({ dist: from.z - wall, handle: 5 });
    void dir;
    return hits.sort((a, b) => a.dist - b.dist)[0] ?? null;
  };

  it('nothing behind it: clear', () => {
    expect(rideCast(world(null), r)({ x: 0, y: 1, z: 0 }, back, 8)).toBeNull();
  });

  it('a wall behind it: the distance to the wall, through the ride', () => {
    const d = rideCast(world(-5), r)({ x: 0, y: 1, z: 0 }, back, 8);
    expect(d).not.toBeNull();
    expect(d!).toBeCloseTo(5, 5);
  });

  it('a wall nearer than the ride (the camera is outside its box): the wall', () => {
    const d = rideCast(world(4), r)({ x: 0, y: 1, z: 6 }, back, 10);
    expect(d!).toBeCloseTo(2, 5);
  });

  it('a wall past the reach: clear', () => {
    expect(rideCast(world(-20), r)({ x: 0, y: 1, z: 0 }, back, 8)).toBeNull();
  });
});

describe('vehicleBars: health bars over damaged vehicles in sight', () => {
  const def = MOUNT_DEFS.gun_jeep!;
  const at = (index: number, x: number, health: number, alive = true) => ({ index, def, alive, health, shown: { pos: { x, y: 0, z: 0 } } });
  const project = (p: Vec3) => (p.x < 0 ? null : { x: p.x * 10, y: p.y * 10 });
  const cam = { x: 0, y: 1, z: 0 };

  it('damaged ones in view within 50 m, over their tops; not the one they ride', () => {
    const mounts = [at(1, 5, 60), at(2, 8, 100), at(3, 12, 40), at(4, 70, 30), at(5, -6, 30), at(6, 9, 0, false), at(7, 20, 10)];
    expect(vehicleBars(mounts, { index: 3 }, cam, project)).toEqual([
      { id: 1, x: 50, y: (def.half[1] * 2 + 0.6) * 10, pct: 60 },
      { id: 7, x: 200, y: (def.half[1] * 2 + 0.6) * 10, pct: 10 },
    ]);
    // On foot, the one they rode has its bar like the rest.
    expect(vehicleBars(mounts, undefined, cam, project).map((b) => b.id)).toEqual([1, 3, 7]);
  });
});

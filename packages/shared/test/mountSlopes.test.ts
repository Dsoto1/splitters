// The Ramp tool's verdict for vehicles (docs/MAPMAKER_TERRAIN.md, T2): each ground vehicle driven up a terrain ramp in
// the sim, so the numbers MapMaker shows (sim/mountSlopes.ts) stay what the driving really does.
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_USE, DEFAULT_DEATHMATCH_RULES, MOUNT_DEFS, VEHICLE_CLIMB_DEGREES, groundVehicles, initPhysics, newTerrain, rampInfo, rampVehicleVerdict, vehicleClimbDegrees, vehiclesStoppedBy, type MapDocument, type MapEntity, type MatchRules, type PlayerInput } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 };
/** The ramp: 30 m along the ground from x = 0, level before and after. */
const LEN = 30;

function world(model: string, degrees: number, back: number): MapDocument {
  const t = newTerrain(160, 2);
  const heights = t.heights.slice();
  const k = Math.tan((degrees * Math.PI) / 180);
  for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) heights[r * t.cols + c] = Math.round(Math.max(0, Math.min(LEN, t.origin[0] + c * t.spacing)) * k * 100);
  const map = makeMap([], [[-60, 0, -60]]);
  return { ...map, terrain: { ...t, heights }, entities: [...map.entities, { id: 'mount_0', kind: 'mount', position: [-back, 0, 0], model, yaw: Math.PI / 2, faction: null, respawnSeconds: null } as MapEntity] };
}

/** Full throttle from a standstill at the ramp's foot: over the top within 25 s? */
function climbs(model: keyof typeof MOUNT_DEFS, degrees: number): boolean {
  const match = new Match(world(model, degrees, 3 + MOUNT_DEFS[model].half[2]), rules, 1);
  const c = match.addHuman('driver')! as Combatant;
  match.step();
  const m = (match as unknown as { mounts: { pos: { x: number; y: number; z: number } }[] }).mounts[0]!;
  c.move = { pos: { x: m.pos.x, y: m.pos.y, z: m.pos.z - 2.5 }, velY: 0, grounded: true };
  let seq = 0;
  const send = (i: Partial<PlayerInput>) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0, ...i }]);
  send({ buttons: BUTTON_USE });
  match.step();
  send({});
  match.step();
  expect(c.mount?.index, `${model}: the driver got in`).toBeDefined();
  for (let k = 0; k < 60 * 25; k++) {
    send({ forward: 1 });
    match.step();
    if (m.pos.x > LEN + 4) return true;
  }
  return false;
}

describe("the Ramp tool's verdict for vehicles", () => {
  it('covers the ground vehicles and hovercraft, not turrets or flyers', () => {
    const ids = groundVehicles().map((v) => v.def.id).sort();
    expect(ids).toEqual(['armored_rover', 'gun_jeep', 'hauler', 'hover_bike', 'snow_sled', 'speeder', 'supply_buggy', 'tank', 'troop_buggy', 'troop_truck']);
    expect(vehicleClimbDegrees(MOUNT_DEFS.skyfighter)).toBeNull();
    expect(vehicleClimbDegrees(MOUNT_DEFS.troop_buggy)).toBe(VEHICLE_CLIMB_DEGREES.rigid);
    expect(vehicleClimbDegrees(MOUNT_DEFS.tank)).toBe(VEHICLE_CLIMB_DEGREES.other);
  });

  it('every ground vehicle drives up the slope MapMaker says it can, and not one a little past its measured limit', () => {
    for (const { def, climbDegrees } of groundVehicles()) {
      const id = def.id as keyof typeof MOUNT_DEFS;
      expect(climbs(id, climbDegrees), `${def.id} up ${climbDegrees}°`).toBe(true);
      // (Measured limits 2026-12-15: 39° the rigid Troop Buggy, 64° the others. A few degrees over those.)
      const past = climbDegrees === VEHICLE_CLIMB_DEGREES.rigid ? 45 : 70;
      expect(climbs(id, past), `${def.id} up ${past}°`).toBe(false);
    }
  }, 240_000);

  it("is in the ramp's numbers and its words", () => {
    const t = newTerrain(160, 2);
    const at = (rise: number) => rampInfo(t, { from: [0, 0], to: [20, 0], width: 6, fromY: 0, toY: rise })!;
    const gentle = at(6);
    expect(gentle.slopeDegrees).toBeLessThan(VEHICLE_CLIMB_DEGREES.rigid);
    expect([gentle.vehiclesStopped, gentle.noVehicles]).toEqual([[], false]);
    expect(rampVehicleVerdict(gentle)).toBe('vehicles can drive it');
    const steep = at(20);
    expect(steep.slopeDegrees).toBe(45);
    expect([steep.vehiclesStopped, steep.noVehicles]).toEqual([['Troop Buggy'], false]);
    expect(rampVehicleVerdict(steep)).toBe('too steep for the Troop Buggy (over 37°), other vehicles can drive it');
    const wall = at(40);
    expect(wall.noVehicles).toBe(true);
    expect(wall.vehiclesStopped.length).toBe(10);
    expect(rampVehicleVerdict(wall)).toBe('too steep for vehicles (over 60°)');
    expect(vehiclesStoppedBy(37)).toEqual({ names: [], all: false });
  });
});

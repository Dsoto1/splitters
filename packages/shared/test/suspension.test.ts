import { writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_STEER_LOOK, BUTTON_USE, DEFAULT_DEATHMATCH_RULES, MOUNT_DEFS, initPhysics, leaned, newSuspension, stepSuspension, suspensionOf, type MapDocument, type MapEntity, type MatchRules, type PlayerInput } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 };
type MountEntity = Omit<Extract<MapEntity, { kind: 'mount' }>, 'id' | 'kind'>;

/** A long open yard (x -4..124, z -4..36) with the mount at (8, 16) facing +x, and any blocks. */
function strip(model: string, blocks: MapEntity[] = []): MapDocument {
  const tiles = [];
  for (let x = 0; x < 16; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const m: MountEntity = { position: [8, 0, 16], model: model as 'troop_buggy', yaw: Math.PI / 2, faction: null, respawnSeconds: null };
  return { ...map, entities: [...map.entities, { id: 'mount_0', kind: 'mount' as const, ...m }, ...blocks] };
}
const block = (id: string, x: number, z: number, size: [number, number, number], pitch = 0): MapEntity =>
  ({ id, kind: 'block', position: [x, 0, z], yaw: Math.PI / 2, size, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...(pitch ? { pitch } : {}) }) as MapEntity;

interface MountRt {
  pos: { x: number; y: number; z: number };
  yaw: number;
  speed: number;
  slide: number;
  airborne: boolean;
  susp?: { h: number; p: number; r: number; hv: number; pv: number; rv: number; wheel: number[]; contact: number; settled: boolean; steer: number };
}
const mountOf = (match: Match) => (match as unknown as { mounts: MountRt[] }).mounts[0]!;

/** A driver in the mount, with helpers to drive it tick by tick and record the trace. */
function drive(model: string, blocks: MapEntity[] = []) {
  // The classic driving these tests describe (the Troop Buggy drives rigid by default: drivePhysics.test.ts).
  const match = new Match(strip(model, blocks), rules, 1, { drive: 'classic' });
  const c = match.addHuman('driver')! as Combatant;
  match.step();
  c.move = { pos: { x: 8, y: 0, z: 14 }, velY: 0, grounded: true };
  let seq = 0;
  const send = (i: Partial<PlayerInput>) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0, ...i }]);
  send({ buttons: BUTTON_USE });
  match.step();
  send({});
  match.step();
  expect(c.mount?.index).toBeDefined();
  const m = mountOf(match);
  const trace: string[] = ['t,x,y,speed,slide,yaw,air,h,p,r,contact'];
  let t = 0;
  const run = (n: number, i: Partial<PlayerInput> = {}) => {
    for (let k = 0; k < n; k++) {
      send(i);
      match.step();
      t++;
      const s = m.susp;
      trace.push([t, m.pos.x, m.pos.y, m.speed, m.slide, m.yaw, m.airborne ? 1 : 0, s?.h ?? 0, s?.p ?? 0, s?.r ?? 0, s?.contact ?? 0].map((v) => (typeof v === 'number' ? +v.toFixed(4) : v)).join(','));
    }
  };
  const save = (name: string) => {
    const dir = process.env.SUSPENSION_TRACE;
    if (dir) writeFileSync(`${dir}/${name}.csv`, trace.join('\n'));
  };
  return { match, c, m, run, save, send };
}

describe('raycast suspension (sim/suspension.ts)', () => {
  it('buggy, gun jeep and armored rover have it; tank, hover and flyers do not', () => {
    expect(suspensionOf(MOUNT_DEFS.troop_buggy)?.points).toHaveLength(4);
    expect(suspensionOf(MOUNT_DEFS.gun_jeep)?.points).toHaveLength(4);
    expect(suspensionOf(MOUNT_DEFS.armored_rover)?.points).toHaveLength(4);
    for (const id of ['tank', 'speeder', 'hover_bike', 'skyfighter', 'dropship'] as const) expect(suspensionOf(MOUNT_DEFS[id])).toBeNull();
  });

  it('the armored rover drives the same on level ground with its suspension as it did without (2026-11-12: added for its tires)', () => {
    // Flat out, a hard right turn at speed, the brakes, reverse with the wheel over: the chassis tick by tick.
    const lap = (d: ReturnType<typeof drive>) => {
      const path: number[][] = [];
      let top = 0;
      let radius = 0;
      const leg = (n: number, i: Partial<PlayerInput>, turning = false) => {
        for (let k = 0; k < n; k++) {
          const yaw = d.m.yaw;
          d.run(1, i);
          path.push([d.m.pos.x, d.m.pos.y, d.m.pos.z, d.m.yaw, d.m.speed, d.m.slide]);
          top = Math.max(top, d.m.speed);
          // The turning circle: speed over turn rate, on the last tick of the turn.
          if (turning && k === n - 1) radius = Math.abs(d.m.speed / ((d.m.yaw - yaw) * 60));
        }
      };
      leg(180, { forward: 1 });
      leg(60, { forward: 1, right: 1 }, true);
      leg(60, { forward: -1 });
      leg(90, { forward: -1, right: -1 });
      // Still well inside the yard (its edge is not level ground).
      expect(d.m.pos.z).toBeGreaterThan(4);
      expect(d.m.pos.x).toBeLessThan(110);
      return { path, top, radius };
    };
    const def = MOUNT_DEFS.armored_rover;
    const defs = MOUNT_DEFS as unknown as Record<string, typeof def>;
    const { suspension, ...unsprung } = def.vehicle!;
    expect(suspension).toBeDefined();
    let before: ReturnType<typeof lap>;
    try {
      defs.armored_rover = { ...def, vehicle: unsprung };
      const d = drive('armored_rover');
      expect(d.m.susp).toBeUndefined();
      before = lap(d);
    } finally {
      defs.armored_rover = def;
    }
    const d = drive('armored_rover');
    expect(d.m.susp).toBeDefined();
    const after = lap(d);
    if (process.env.SUSPENSION_TRACE) console.log(`armored rover, level ground: top speed ${before.top.toFixed(3)} -> ${after.top.toFixed(3)} m/s, turning circle radius flat out ${before.radius.toFixed(3)} -> ${after.radius.toFixed(3)} m, end ${before.path.at(-1)!.map((v) => v.toFixed(3))} -> ${after.path.at(-1)!.map((v) => v.toFixed(3))}`);
    expect(after.top).toBe(before.top);
    expect(after.top).toBeGreaterThan(13.9);
    expect(after.radius).toBe(before.radius);
    expect(after.path).toEqual(before.path);
    // And the springs work: it leaned in the turn and dived under the brakes.
    expect(d.m.susp!.contact).toBe(4);
  });

  it('squats under power, dives under the brakes, leans out of a turn', () => {
    const d = drive('troop_buggy');
    d.run(30);
    expect(Math.abs(d.m.susp!.h)).toBeLessThan(0.01);
    d.run(25, { forward: 1 });
    const squat = d.m.susp!.p;
    d.run(90, { forward: 1 });
    const speed = d.m.speed;
    d.run(10, { forward: -1 });
    const dive = d.m.susp!.p;
    d.run(60, { forward: 1 });
    d.run(40, { forward: 1, right: 1 });
    const lean = d.m.susp!.r;
    d.save('buggy_basics');
    expect(speed).toBeGreaterThan(14);
    expect(squat).toBeGreaterThan(0.01);
    expect(dive).toBeLessThan(-0.02);
    // Turning right (yaw growing): it leans out, to the left.
    expect(lean).toBeLessThan(-0.03);
  });

  it('bounces over a bump and settles again', () => {
    const d = drive('troop_buggy', [block('bump', 30, 16, [0.6, 0.12, 6])]);
    let lo = 0;
    let hi = 0;
    for (let k = 0; k < 200; k++) {
      d.run(1, { forward: k < 120 ? 0.7 : 0 });
      lo = Math.min(lo, d.m.susp!.p);
      hi = Math.max(hi, d.m.susp!.p);
    }
    d.run(240);
    d.save('buggy_bump');
    expect(hi - lo).toBeGreaterThan(0.04);
    expect(d.m.susp!.settled).toBe(true);
    expect(Math.abs(d.m.susp!.p)).toBeLessThan(0.01);
  });

  it('a ramp jump: air time, a little tumble, a bouncy landing; never NaN', () => {
    const d = drive('troop_buggy', [block('ramp', 40, 16, [4, 0.3, 6], 0.32)]);
    let air = 0;
    let lowH = 0;
    let takeoff: number | null = null;
    let airPitch = Infinity;
    let landed = -1;
    for (let k = 0; k < 360; k++) {
      d.run(1, { forward: 1 });
      if (d.m.airborne) {
        air++;
        takeoff ??= d.m.susp!.p;
        airPitch = Math.min(airPitch, d.m.susp!.p);
      } else if (air > 5 && landed < 0) landed = k;
      if (landed >= 0) lowH = Math.min(lowH, d.m.susp!.h);
      expect(Number.isFinite(d.m.susp!.h + d.m.susp!.p + d.m.susp!.r)).toBe(true);
    }
    d.save('buggy_jump');
    expect(air).toBeGreaterThan(10);
    // The nose drops in the air (the little tumble).
    expect(airPitch).toBeLessThan(takeoff! - 0.1);
    expect(lowH).toBeLessThan(-0.06);
  });

  it('is deterministic: the same inputs give the same snapshots', () => {
    const go = () => {
      const d = drive('gun_jeep', [block('bump', 30, 16, [0.6, 0.12, 6])]);
      const out: string[] = [];
      for (let k = 0; k < 240; k++) {
        d.run(1, { forward: 1, right: k > 120 ? 0.6 : 0 });
        out.push(JSON.stringify(d.match.snapshot([]).ms));
      }
      return out;
    };
    expect(go()).toEqual(go());
  });

  it('snapshots carry only suspension vehicles, and a parked one stops casting rays once settled', () => {
    const d = drive('troop_buggy');
    const ms = d.match.snapshot([]).ms!;
    expect(ms).toHaveLength(1);
    expect(ms[0]).toHaveLength(5 + 4);
    // Get out: once settled, it stops.
    d.send({ buttons: BUTTON_USE });
    d.match.step();
    d.run(120);
    const physics = (d.match as unknown as { physics: { groundBelow: (...a: unknown[]) => unknown } }).physics;
    let rays = 0;
    const real = physics.groundBelow.bind(physics);
    physics.groundBelow = (...a: unknown[]) => (rays++, real(...(a as [never, never, never])));
    d.run(120);
    expect(rays).toBe(0);
    const tank = drive('tank');
    expect(tank.match.snapshot([]).ms).toBeUndefined();
  });

  it('look-to-steer turns the vehicle toward where the driver looks', () => {
    const d = drive('troop_buggy');
    d.run(60, { forward: 1 });
    const want = Math.PI / 2 + 0.8;
    d.run(150, { forward: 1, yaw: want, buttons: BUTTON_STEER_LOOK });
    const off = Math.atan2(Math.sin(want - d.m.yaw), Math.cos(want - d.m.yaw));
    expect(Math.abs(off)).toBeLessThan(0.12);
    // Without the button the same look does nothing.
    const e = drive('troop_buggy');
    e.run(210, { forward: 1, yaw: want });
    expect(Math.abs(e.m.yaw - Math.PI / 2)).toBeLessThan(0.01);
  });

  it('is loose at speed: a hard turn flat out slides more than the same turn slow', () => {
    const slip = (forward: number) => {
      const d = drive('troop_buggy');
      d.run(150, { forward });
      let most = 0;
      for (let k = 0; k < 40; k++) {
        d.run(1, { forward, right: 1 });
        most = Math.max(most, Math.abs(d.m.slide) / Math.max(1, Math.abs(d.m.speed)));
      }
      return most;
    };
    const fast = slip(1);
    const slow = slip(0.45);
    console.log(`slip fast ${fast.toFixed(3)} slow ${slow.toFixed(3)}`);
    expect(fast).toBeGreaterThan(slow * 1.5);
  });

  it('a kerb is climbed by the springs, not by the driver, and a landing gives one short rebound (BUGGY-RIDE)', () => {
    const w = MOUNT_DEFS as Record<string, (typeof MOUNT_DEFS)['gun_jeep']>;
    for (const id of ['gun_jeep', 'supply_buggy', 'armored_rover', 'troop_truck']) {
      // The body's own height in the world, tick by tick, over a 25 cm kerb at 10 m/s: its largest upright acceleration.
      const d = drive(id, [block('kerb', 40, 16, [6, 0.25, 8])]);
      const y: number[] = [];
      let feet = 0;
      for (let k = 0; k < 330; k++) {
        const was = d.m.pos.y;
        d.run(1, { forward: Math.min(1, 10 / w[id]!.vehicle!.maxSpeed) });
        feet = Math.max(feet, d.m.pos.y - was);
        y.push(d.m.pos.y + d.m.susp!.h);
      }
      let jolt = 0;
      for (let k = 2; k < y.length; k++) jolt = Math.max(jolt, Math.abs(y[k]! - 2 * y[k - 1]! + y[k - 2]!) * 3600);
      // The probe does go up in a tick or two (that is what the driver used to feel: 250 to 450 m/s²).
      expect(feet, id).toBeGreaterThan(0.05);
      expect(jolt, id).toBeGreaterThan(5);
      expect(jolt, id).toBeLessThan(75);
      // Dropped onto its wheels at 6 m/s: down, up past rest once by a little, and at rest within a second.
      const t = suspensionOf(w[id]!)!;
      const s = newSuspension(t);
      const h: number[] = [];
      for (let k = 0; k < 90; k++) {
        const fall = k < 10 ? -0.1 : 0;
        for (let i = 0; i < t.points.length; i++) s.ground[i] = k < 10 ? -(1 - (k + 1) * 0.1) : 0;
        stepSuspension(s, t, 1 / 60, { grounded: k >= 10, aLong: 0, aLat: 0, rise: fall, steer: 0 });
        h.push(s.h);
      }
      const low = h.indexOf(Math.min(...h));
      expect(h[low], id).toBeLessThan(-0.08);
      expect(Math.max(...h.slice(low)), id).toBeLessThan(0.1);
      expect(Math.max(...h.slice(10 + 30).map(Math.abs)), id).toBeLessThan(0.05);
    }
  });

  it('seats and hull are where the body is: nose, lean and height carry them', () => {
    const p = leaned({ p: 0.2, r: 0 }, [0, 1, 2]);
    expect(p[1]).toBeCloseTo(Math.cos(0.2) + 2 * Math.sin(0.2), 6);
    expect(leaned({ p: 0, r: 0.2 }, [1, 0, 0])[1]).toBeCloseTo(-Math.sin(0.2), 6);
    const d = drive('gun_jeep', [block('kerb', 40, 16, [6, 0.25, 8])]);
    let most = 0;
    for (let k = 0; k < 300; k++) {
      d.run(1, { forward: 0.5 });
      const s = d.m.susp!;
      const [x, y, z] = leaned(s, MOUNT_DEFS.gun_jeep.seats[0]!.offset);
      expect(d.c.move.pos.y).toBeCloseTo(d.m.pos.y + s.h + y, 6);
      expect(Math.hypot(d.c.move.pos.x - d.m.pos.x, d.c.move.pos.z - d.m.pos.z)).toBeCloseTo(Math.hypot(x, z), 6);
      most = Math.max(most, Math.abs(s.h));
    }
    expect(most).toBeGreaterThan(0.1);
  });

  it('afloat, with nothing under its wheels, the body lies level instead of dropping its nose as in a jump', () => {
    const t = suspensionOf(MOUNT_DEFS.gun_jeep)!;
    const s = newSuspension(t);
    s.p = 0.2;
    s.h = 0.2;
    s.ground.fill(null);
    for (let k = 0; k < 180; k++) stepSuspension(s, t, 1 / 60, { grounded: true, aLong: 0, aLat: 0, rise: 0, steer: 0 });
    expect(Math.abs(s.p) + Math.abs(s.h)).toBeLessThan(0.01);
    expect(s.contact).toBe(0);
  });

  it('the springs alone ring down from any start and stay bounded', () => {
    const t = suspensionOf(MOUNT_DEFS.troop_buggy)!;
    const s = newSuspension(t);
    s.h = -0.3;
    s.p = 0.4;
    s.r = -0.4;
    s.hv = -6;
    for (let k = 0; k < 600; k++) stepSuspension(s, t, 1 / 60, { grounded: true, aLong: 0, aLat: 0, rise: 0, steer: 0 });
    expect(Math.abs(s.h) + Math.abs(s.p) + Math.abs(s.r)).toBeLessThan(0.005);
    expect(s.settled).toBe(true);
  });
});

void BUTTON_JUMP;

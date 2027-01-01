import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MOUNT_DEFS, type MountDef } from '@tiletrigger/shared';
import type { ClientMount } from '../src/game/mountState.ts';
import { wheelsOf } from '../src/game/mountVisuals.ts';
import { GameView } from '../src/game/view.ts';

/**
 * A vehicle is told its place in every picture: pose, springs, wheels, a turned gun. Parked, nothing of it is set again,
 * so nothing of it is worked out anew (game/atRest.ts; docs/perf/2026-12-28-parts-at-rest); driving, it goes as before.
 */
const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

const all = Object.values(MOUNT_DEFS) as MountDef[];
const CAR = all.find((d) => d.kind === 'vehicle' && d.vehicle?.suspension && d.wheels)!;
const TANK = all.find((d) => d.kind === 'vehicle' && d.turret)!;
const GUN = all.find((d) => d.kind !== 'vehicle' && !d.glow)!;

const mount = (index: number, def: MountDef, o: Partial<ClientMount> = {}): ClientMount =>
  ({
    index, def, model: def.id, pos: { x: 0, y: 0, z: 0 }, yaw: 0, aimYaw: 0, aimPitch: 0, health: 100, alive: true, wreck: false, burning: false, off: false, charging: 0, arcing: false,
    wreckGoneAt: 0, seats: def.seats.map(() => -1), supply: 0, tint: null, shown: { pos: { x: index * 10, y: 1, z: 5 }, yaw: 0.7, aimYaw: 0.7, aimPitch: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: 0, tick: 0, at: 0,
    body: {}, susp: null, rideY: 0, ridden: 0, lift: 0, ...o,
  }) as unknown as ClientMount;

function world() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  let clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const part = (name: string, parent: TransformNode) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    return n;
  };
  const car = new TransformNode('mount_1', scene);
  const wheel = part('mount_1_pivot0', car);
  part('mount_1_wheel0', wheel);
  wheelsOf(car).push({ pivot: wheel, rest: 0.4, front: true, slot: 0 });
  const tank = new TransformNode('mount_2', scene);
  const turret = part('mount_2_model_turret', tank);
  const barrel = part('mount_2_model_barrel', turret);
  const gun = new TransformNode('mount_3', scene);
  part('mount_3_gun', gun);
  const hulk = new TransformNode('mount_4', scene);
  const none = () => {};
  const seat = { cockpit: null, cockpitInteriorRef: { update: none } };
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    scene, seat, seats: [seat], avatars: new Map(), mountNodes: new Map([[1, car], [2, tank], [3, gun], [4, hulk]]), liquids: [], heatHaze: null,
    charMount: none, mountDamageFx: none, cullCockpit: none, manGuns: none, raycastLevel: () => null,
    suspension: new Map(), sprung: new Map(), wheelRoll: new Map(), turretAims: new Map(), turretAt: new Map(), mountPose: { y: 0, nose: 0, lean: 0 },
  });
  const moved = new Set<string>();
  const nodes = scene.transformNodes;
  for (const n of nodes) n.onAfterWorldMatrixUpdateObservable.add(() => moved.add(n.name));
  /** `pictures` pictures of these: whose place was worked out in the last of them. */
  const run = (mounts: ClientMount[], pictures: number) => {
    for (let k = 0; k < pictures; k++) {
      clock += 1000 / 60;
      scene.incrementRenderId();
      moved.clear();
      view.updateMounts(mounts);
      for (const n of nodes) n.computeWorldMatrix();
    }
    return [...moved].sort();
  };
  return { run, car, wheel, tank, turret, barrel, gun, hulk };
}

describe('a parked vehicle', () => {
  it('is worked out once, not in every picture: body, wheels, turret, gun and hulk', () => {
    const w = world();
    const springs = { h: 0.12, p: 0.05, r: -0.03, steer: 0.2, wheel: [0.02, 0, 0, 0] };
    const things = [mount(1, CAR, { susp: springs, rideY: 1.12 }), mount(2, TANK, { susp: springs, rideY: 1.12 }), mount(3, GUN), mount(4, CAR, { alive: false, wreck: true })];
    w.run(things, 1);
    expect(w.run(things, 300)).toEqual([]);
    // And stands as its springs have it.
    expect([w.car.position.x, w.car.position.z, w.car.rotation.y]).toEqual([10, 5, 0.7]);
    expect(w.car.position.y).toBeCloseTo(1.12, 9);
    expect([w.car.rotation.x, w.car.rotation.z]).toEqual([-0.05, 0.03]);
    expect(w.wheel.position.y).toBeCloseTo(0.42, 9);
    expect(w.wheel.rotation.y).not.toBe(0);
    expect([w.hulk.position.y, w.hulk.rotation.x, w.hulk.rotation.z]).toEqual([0.85, 0.05, 0.07]);
  });

  it('moves again the moment it is driven, aimed or hit', () => {
    const w = world();
    const car = mount(1, CAR, { susp: { h: 0, p: 0, r: 0, steer: 0, wheel: [0, 0, 0, 0] } });
    const tank = mount(2, TANK);
    const gun = mount(3, GUN);
    const things = [car, tank, gun];
    w.run(things, 300);
    car.shown.pos.x += 0.1;
    car.vel = { x: 6 * Math.sin(0.7), y: 0, z: 6 * Math.cos(0.7) };
    tank.seats[TANK.turret!.seat] = 7;
    tank.shown.aimYaw += 0.4;
    tank.shown.aimPitch = 0.1;
    gun.shown.aimYaw += 0.3;
    expect(w.run(things, 1)).toEqual(['mount_1', 'mount_1_pivot0', 'mount_1_wheel0', 'mount_2_model_barrel', 'mount_2_model_turret', 'mount_3_gun']);
    expect(w.car.position.x).toBeCloseTo(10.1, 9);
    const roll = w.wheel.rotation.x;
    w.run(things, 10);
    expect(w.wheel.rotation.x).not.toBe(roll);
    w.run(things, 200);
    // Turned to its gunner's aim, and still again there.
    expect(2 * Math.asin(w.turret.rotationQuaternion!.y)).toBeCloseTo(-0.4, 6);
    expect(2 * Math.asin(w.barrel.rotationQuaternion!.x)).toBeCloseTo(-0.1, 6);
    expect(w.run([tank, gun], 1)).toEqual([]);
  });
});

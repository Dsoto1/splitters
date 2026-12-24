import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_CAMERA_ROOM, BUTTON_SHOULDER_LEFT, BUTTON_THIRD_PERSON, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, TP_OUT_TICKS, initPhysics, parseClientMessage, stepReach, thirdPersonCamera, thirdPersonNear,
  viewDirection, type MapEntity, type PlayerInput, type Vec3,
} from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { cameraRoom, cameraSpace } from '../src/game/ownBody.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

/**
 * THIRD-PERSON-CORNER: turning past a wall's end the third-person camera went from right behind the head all the way
 * back within one frame, and the crosshair jumped with it. It comes in at once, still, and goes out over some inputs,
 * at the same place on the page and on the host at every one of them.
 */
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});

const EAST = Math.PI / 2;
const TP = BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM;
type V3 = [number, number, number];
const block = (id: string, position: V3, size: V3): MapEntity => ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 100000 });
/** A wall `off` m beside a player facing east that begins a metre behind them: on the left (+z) or the right (-z). */
const wallBeside = (off: number, side: 'left' | 'right') => block('w', [3, 0, side === 'left' ? off + 0.15 : -off - 0.15], [8, 3, 0.3]);

function scene(extra: MapEntity[]) {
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
  const make = (yaw: number, pitch: number, buttons: number) => local.tick({ forward: 0, right: 0, buttons }, yaw, pitch, 0, 0).input;
  const play = (input: PlayerInput | null) => {
    if (input) match.queueInputs(me.slot, [input]);
    match.step();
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

/** Whether anything solid is in the picture's near edge at `cam`, or between the camera and it (a wide hip view). */
function cutOpen(s: ReturnType<typeof scene>, cam: Vec3, yaw: number, pitch: number): boolean {
  const [fov, aspect] = [1.35, 21 / 9];
  const near = thirdPersonNear(fov, aspect, cameraSpace(s.local, cam, yaw, pitch) === 'open');
  const f = viewDirection(yaw, pitch);
  const r = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const u = { x: f.y * r.z - f.z * r.y, y: f.z * r.x - f.x * r.z, z: f.x * r.y - f.y * r.x };
  const h = near * Math.tan(fov / 2);
  const cs = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => {
    const at = (k: 'x' | 'y' | 'z') => cam[k] + f[k] * near + r[k] * a! * h * aspect + u[k] * b! * h;
    return { x: at('x'), y: at('y'), z: at('z') };
  });
  return cs.some((c, i) => between(s, cam, c) || between(s, c, cs[(i + 1) % 4]!));
}
function between(s: ReturnType<typeof scene>, a: Vec3, b: Vec3): boolean {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const l = Math.hypot(d.x, d.y, d.z);
  return s.ray(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l) !== null;
}

/** Turning to and fro past the wall's end, some of it fast, some of it resting. */
const turns = (way: number) => Array.from({ length: 180 }, (_, t) => ({ yaw: EAST + way * (0.35 + 0.35 * Math.sin(t / 14)), pitch: -0.05 + 0.1 * Math.sin(t / 9) }));

describe('turning past a wall\'s end', () => {
  for (const off of [0.6, 1])
    for (const side of ['right', 'left'] as const)
      it(`${off} m beside it, over the ${side} shoulder: in at once, out over some inputs, never cut open or behind it, host and page alike`, () => {
        const s = scene([wallBeside(off, side)]);
        const buttons = TP | (side === 'left' ? BUTTON_SHOULDER_LEFT : 0);
        const out: number[] = [];
        const free: number[] = [];
        for (const { yaw, pitch } of turns(side === 'right' ? -1 : 1)) {
          const input = s.make(yaw, pitch, buttons);
          s.play(input);
          expect(s.me.cameraReach, `input ${input.seq}`).toBe(s.local.cameraReach);
          expect(s.apart(input), `input ${input.seq}`).toBeLessThan(1e-6);
          for (const alpha of [0, 0.5, 1]) {
            const cam = s.camera(yaw, pitch, alpha).pos;
            expect(between(s, s.local.eye, cam), `behind the wall, input ${input.seq}`).toBe(false);
            expect(cutOpen(s, cam, yaw, pitch), `cut open, input ${input.seq}`).toBe(false);
          }
          out.push(s.camera(yaw, pitch).dist);
          free.push(s.camera(yaw, pitch, 1, true).dist);
        }
        const most = (d: number[]) => Math.max(...d.slice(1).map((x, i) => x - d[i]!));
        // (The scene shows the fault: with nothing but the walls to hold it, it went out two metres in one input.)
        expect(most(free)).toBeGreaterThan(1.9);
        // (A step, and up to 10 cm where it passes the very end of the wall, which its picture would graze there.)
        expect(most(out)).toBeLessThan(0.35);
        // In at once: never further out than there is room. And it gets all the way.
        expect(out.every((d, i) => d <= free[i]! + 1e-9)).toBe(true);
        expect(Math.min(...out)).toBeLessThan(1.3);
        expect(out.some((d, i) => i > 60 && d > 2.9 && d === free[i])).toBe(true);
        s.match.destroy();
      });

  it('all the way in 150 to 300 ms, and in the open nothing holds it, however fast the view goes up and down', () => {
    expect((TP_OUT_TICKS / 60) * 1000).toBeGreaterThanOrEqual(150);
    expect((TP_OUT_TICKS / 60) * 1000).toBeLessThanOrEqual(300);
    let reach = 0;
    for (let i = 0; i < TP_OUT_TICKS + 1; i++) reach = stepReach(reach, 1);
    expect(reach).toBe(1);
    expect(stepReach(1, 0.2)).toBe(0.2);
    expect(stepReach(undefined, 0.9)).toBe(0.9);
    const s = scene([]);
    for (let t = 0; t < 40; t++) {
      const pitch = -0.3 + 0.6 * Math.sin(t);
      s.play(s.make(EAST + t, pitch, TP));
      expect(s.camera(EAST + t, pitch)).toEqual(s.camera(EAST + t, pitch, 1, true));
    }
    s.match.destroy();
  });

  it('played over the net and late: the host has the page\'s place at every input, and playing inputs again steps nothing', () => {
    const s = scene([wallBeside(0.6, 'right')]);
    const LAG = 6;
    const up: PlayerInput[] = [];
    const down: Parameters<LocalPlayer['reconcile']>[] = [];
    const made = new Map<number, number | undefined>();
    let moving = 0;
    for (const { yaw, pitch } of turns(-1)) {
      const input = s.make(yaw, pitch, TP);
      made.set(input.seq, s.local.cameraReach);
      const msg = parseClientMessage(JSON.stringify({ t: 'input', inputs: [input] }));
      if (msg?.t !== 'input') throw new Error('not an input message');
      up.push(msg.inputs[0]!);
      s.play(up.length > LAG ? up.shift()! : null);
      if (made.has(s.me.lastSeq)) {
        expect(s.me.cameraReach, `input ${s.me.lastSeq}`).toBe(made.get(s.me.lastSeq));
        if (s.me.cameraReach! < 1) moving++;
      }
      down.push([s.match.playerSnapshots().find((p) => p.s === s.me.slot)!, s.me.lastSeq, s.match.privateState(s.me.slot)]);
      if (down.length > LAG) {
        const before = [s.local.cameraReach, s.local.reachAt(0.5)];
        s.local.reconcile(...down.shift()!);
        expect([s.local.cameraReach, s.local.reachAt(0.5)]).toEqual(before);
      }
    }
    expect(moving).toBeGreaterThan(40);
    s.match.destroy();
  });

  it('a host or a page that doesn\'t know it: no way out of its own, and both aim as before', () => {
    const s = scene([wallBeside(0.6, 'right')]);
    for (const { yaw, pitch } of turns(-1)) {
      const input = s.make(yaw, pitch, BUTTON_THIRD_PERSON);
      s.play(input);
      expect([s.me.cameraReach, s.local.cameraReach, s.local.reachAt(0.5)]).toEqual([undefined, undefined, 1]);
      expect(s.apart(input)).toBeLessThan(1e-6);
    }
    s.match.destroy();
  });
});

describe('where it starts', () => {
  const near = EAST - 0.5;
  const clear = EAST;
  /** Squeezed in beside the wall, then one input with the view clear of it: still on its way out. */
  function squeezed() {
    const s = scene([wallBeside(0.6, 'right')]);
    for (let t = 0; t < 5; t++) s.play(s.make(near, 0, TP));
    expect(s.local.cameraReach).toBeLessThan(0.5);
    return s;
  }
  const all = (s: ReturnType<typeof scene>) => expect([s.me.cameraReach, s.local.cameraReach, s.local.reachAt(0)]).toEqual([1, 1, 1]);

  it('(on its way out, one input after a squeeze)', () => {
    const s = squeezed();
    s.play(s.make(clear, 0, TP));
    expect(s.local.cameraReach).toBeLessThan(0.5);
    expect(s.me.cameraReach).toBe(s.local.cameraReach);
    s.match.destroy();
  });

  it('third person taken up again: as far out as there is room; first person has none', () => {
    const s = squeezed();
    s.play(s.make(clear, 0, 0));
    expect([s.me.cameraReach, s.local.cameraReach]).toEqual([undefined, undefined]);
    s.play(s.make(clear, 0, TP));
    all(s);
    s.match.destroy();
  });

  it('a new life', () => {
    const s = squeezed();
    (s.match as unknown as { kill(c: Combatant, by: null, weapon: string): void }).kill(s.me, null, 'core.respawn');
    for (let t = 0; t < 10; t++) {
      s.play(s.make(clear, 0, TP));
      s.hear();
    }
    expect([s.me.alive, s.me.cameraReach, s.local.cameraReach]).toEqual([false, undefined, undefined]);
    for (let t = 0; t < 200 && !s.local.alive; t++) {
      s.play(s.make(clear, 0, TP));
      s.hear();
    }
    s.play(s.make(clear, 0, TP));
    all(s);
    s.match.destroy();
  });

  it('a new life in the same tick as the last one (a new round)', () => {
    const s = squeezed();
    (s.match as unknown as { spawn(c: Combatant): void }).spawn(s.me);
    s.match.step();
    s.hear();
    s.play(s.make(clear, 0, TP));
    all(s);
    s.match.destroy();
  });

  it('out of a seat', () => {
    const s = scene([wallBeside(0.6, 'right'), { id: 'm', kind: 'mount', position: [18, 0, 0], model: 'tank', yaw: 0, faction: null, respawnSeconds: null } as MapEntity]);
    for (let t = 0; t < 5; t++) s.play(s.make(near, 0, TP));
    const mount = (s.match as unknown as { mounts: { seats: (number | null)[] }[] }).mounts[0]!;
    mount.seats[0] = s.me.slot;
    s.me.mount = { index: 0, seat: 0 };
    s.hear();
    s.play(s.make(near, 0, TP));
    expect([s.me.cameraReach, s.local.cameraReach]).toEqual([undefined, undefined]);
    mount.seats[0] = null;
    s.me.mount = undefined;
    s.me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    s.hear();
    s.play(s.make(clear, 0, TP));
    all(s);
    s.match.destroy();
  });

  it('a new host and its page', () => {
    const s = squeezed();
    const next = scene([wallBeside(0.6, 'right')]);
    next.play(next.make(clear, 0, TP));
    all(next);
    s.match.destroy();
    next.match.destroy();
  });
});

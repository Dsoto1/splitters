import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_CAMERA_ROOM, BUTTON_SHOULDER_LEFT, BUTTON_THIRD_PERSON, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, TP_NEAR, TP_SWAP_TICKS, initPhysics, parseClientMessage, sanitizeInput, thirdPersonCamera,
  thirdPersonNear, viewDirection, type MapDocument, type MapEntity, type PlayerInput, type Vec3,
} from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { cameraRoom, cameraSpace, ownAim } from '../src/game/ownBody.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { DEFAULT_SHOULDER, Shoulder } from '../src/game/shoulder.ts';

/**
 * THIRD-PERSON-WALL: the third-person camera never stands where its picture's near edge is cut by a wall, a ceiling, a
 * door frame or a post (you saw into the next room), and the host aims from the same camera, whichever page or host is older.
 */
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});

type V3 = [number, number, number];
const block = (id: string, position: V3, size: V3): MapEntity => ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 100000 });
function deck(extra: MapEntity[]): MapDocument {
  const tiles = [];
  for (let x = -2; x <= 6; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x + 2}_${y + 2}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...extra] };
}
function world(extra: MapEntity[]) {
  const match = new Match(deck(extra), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  match.step();
  return new PhysicsWorld(match.geometry);
}
const EAST = Math.PI / 2;
/** The hip view and a strong scope, on a phone held upright to a very wide screen. */
const VIEWS = [1.35, 0.2].flatMap((fov) => [0.46, 16 / 9, 21 / 9, 32 / 9].map((aspect) => [fov, aspect] as const));

/** The four corners of the picture's near edge. */
function corners(cam: Vec3, yaw: number, pitch: number, fov: number, aspect: number, near = thirdPersonNear(fov, aspect)): Vec3[] {
  const f = viewDirection(yaw, pitch);
  const r = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const u = { x: f.y * r.z - f.z * r.y, y: f.z * r.x - f.x * r.z, z: f.x * r.y - f.y * r.x };
  const h = near * Math.tan(fov / 2);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => {
    const at = (k: 'x' | 'y' | 'z') => cam[k] + f[k] * near + r[k] * a! * h * aspect + u[k] * b! * h;
    return { x: at('x'), y: at('y'), z: at('z') };
  });
}
/** Whether anything solid is between the camera and its picture's corners, or across that picture. */
function cut(w: PhysicsWorld, cam: Vec3, cs: Vec3[]): boolean {
  const line = (a: Vec3, b: Vec3) => {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const l = Math.hypot(d.x, d.y, d.z);
    return w.raycastWorld(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l) !== null;
  };
  return cs.some((c, i) => line(cam, c) || line(c, cs[(i + 1) % 4]!));
}
const camera = (w: PhysicsWorld, eye: Vec3, yaw: number, pitch: number, side: number, room = true) =>
  thirdPersonCamera((o, d, max) => w.raycastWorld(o, d, max), eye, yaw, pitch, side, cameraRoom({ physics: w }, room));

const EYE = { x: 0, y: 1.6, z: 0 };
/** Every place tried: the side, the turn off the wall's line, up and down. */
function* looks() {
  for (const side of [1, 0.4, 0, -0.4, -1]) for (let turn = -30; turn <= 30; turn += 5) for (const pitch of [-0.5, -0.1, 0, 0.1, 0.5]) yield { side, yaw: EAST + (turn * Math.PI) / 180, pitch };
}

describe('the picture beside something solid', () => {
  const scenes: [string, MapEntity[], Vec3?][] = [];
  for (const d of [0.4, 0.5, 0.6, 0.7, 0.8]) {
    scenes.push([`a wall ${d} m to the left`, [block('w', [0, 0, d + 0.15], [12, 3, 0.3])]]);
    scenes.push([`a wall ${d} m to the right`, [block('w', [0, 0, -d - 0.15], [12, 3, 0.3])]]);
  }
  scenes.push(['a low ceiling', [block('c', [0, 1.85, 0], [12, 0.3, 6])]]);
  scenes.push(['a door frame behind', [block('l', [-2.9, 0, 0.8], [0.3, 3, 0.3]), block('r', [-2.9, 0, -0.8], [0.3, 3, 0.3]), block('t', [-2.9, 2, 0], [0.3, 0.4, 1.9])]]);
  scenes.push(['a thin post behind', [block('p', [-2.9, 0, 0.75], [0.15, 3, 0.15])]]);

  for (const [name, extra] of scenes)
    it(`${name}: never cut open`, () => {
      const w = world(extra);
      const bad: string[] = [];
      let before = 0;
      for (const { side, yaw, pitch } of looks()) {
        const cam = camera(w, EYE, yaw, pitch, side).pos;
        const open = cameraSpace({ physics: w }, cam, yaw, pitch) === 'open';
        for (const [fov, aspect] of VIEWS) if (cut(w, cam, corners(cam, yaw, pitch, fov, aspect, thirdPersonNear(fov, aspect, open)))) bad.push(`side ${side} yaw ${yaw.toFixed(2)} pitch ${pitch} fov ${fov} shape ${aspect.toFixed(2)}`);
        const old = camera(w, EYE, yaw, pitch, side, false).pos;
        if (cut(w, old, corners(old, yaw, pitch, 1.35, 16 / 9, 0.1))) before++;
      }
      expect(bad).toEqual([]);
      // (The camera before it was cut there: the scene is one that shows the fault. Past 0.7 m it was free along the wall.)
      expect(before).toBeGreaterThan(0);
    });

  it('in the open every number is the one without it, and it never stands further back', () => {
    const open = world([]);
    const walled = world([block('w', [0, 0, 0.65], [12, 3, 0.3])]);
    for (const { side, yaw, pitch } of looks()) {
      if (Math.abs(pitch) < 0.2) expect(camera(open, EYE, yaw, pitch, side)).toEqual(camera(open, EYE, yaw, pitch, side, false));
      expect(camera(walled, EYE, yaw, pitch, side).dist).toBeLessThanOrEqual(camera(walled, EYE, yaw, pitch, side, false).dist);
    }
  });

  it('a post it only passes on the way back leaves it where it was', () => {
    const w = world([block('p', [-1.15, 0, 0], [0.3, 3, 0.3])]);
    for (const side of [1, -1]) {
      expect(camera(w, EYE, EAST, 0, side).dist).toBeGreaterThan(3);
      expect(camera(w, EYE, EAST, 0, side)).toEqual(camera(w, EYE, EAST, 0, side, false));
    }
  });

  it('with room round the camera the picture starts as far ahead as in first person; beside a wall or a post, nearer', () => {
    const at = (w: PhysicsWorld, eye: Vec3, side: number) => cameraSpace({ physics: w }, camera(w, eye, EAST, 0, side).pos, EAST, 0);
    for (const side of [1, 0, -1]) expect(at(world([]), EYE, side)).toBe('open');
    const walled = world([block('w', [0, 0, -0.65], [12, 3, 0.3])]);
    expect([at(walled, EYE, 1), at(walled, EYE, -1)]).toEqual(['close', 'open']);
    expect(thirdPersonNear(1.35, 16 / 9, true)).toBeCloseTo(0.1, 9);
    expect(thirdPersonNear(0.2, 16 / 9, true)).toBeCloseTo(0.1, 9);
  });

  it('beside something the picture starts nearer than before on every screen, and no nearer than a very wide one needs', () => {
    expect(thirdPersonNear(1.35, 16 / 9)).toBe(TP_NEAR);
    expect(thirdPersonNear(1.35, 21 / 9)).toBeCloseTo(TP_NEAR, 9);
    expect(thirdPersonNear(1.35, 32 / 9)).toBeGreaterThan(0.03);
  });
});

describe('host and page beside a wall', () => {
  type HostAim = { aimOf(c: Combatant): Vec3 };
  type PageAim = { shotAim(i: PlayerInput): { yaw: number; pitch: number } };
  /** A run through a swap there and back with these bits from the page: how far apart their rounds go at most (radians), and the last aim. */
  function run(bits: number, toHost = (b: number) => b, overNet = false) {
    const extra = [block('w', [0, 0, 0.6], [12, 3, 0.3]), block('w2', [0, 0, -0.6], [12, 3, 0.3]), block('ahead', [2, 0, 0], [0.4, 3, 0.8])];
    const match = new Match(deck(extra), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, me.lastSeq, match.privateState(me.slot));
    let apart = 0;
    let yaw = 0;
    for (let t = 0; t < 3 * (TP_SWAP_TICKS + 4); t++) {
      const side = Math.floor(t / (TP_SWAP_TICKS + 4)) % 2 ? BUTTON_SHOULDER_LEFT : 0;
      const { input } = local.tick({ forward: 0, right: 0, buttons: bits | side }, EAST + 0.03 * Math.sin(t), -0.05, 0, 0);
      const sent = { ...input, buttons: toHost(input.buttons) };
      // (Someone who joined sends text, which the host copies field by field.)
      const msg = overNet ? parseClientMessage(JSON.stringify({ t: 'input', inputs: [sent] })) : null;
      if (overNet && msg?.t !== 'input') throw new Error('not an input message');
      match.queueInputs(me.slot, msg?.t === 'input' ? msg.inputs : [sent]);
      match.step();
      const h = (match as unknown as HostAim).aimOf(me);
      const p = (local as unknown as PageAim).shotAim(input);
      const drawn = ownAim(local, input.yaw, input.pitch, local.shoulder, (bits & BUTTON_CAMERA_ROOM) !== 0, local.reachAt(1));
      expect(drawn.pitch).toBeCloseTo(p.pitch, 9);
      const v = viewDirection(p.yaw, p.pitch);
      apart = Math.max(apart, Math.hypot(h.x - v.x, h.y - v.y, h.z - v.z));
      yaw = p.yaw;
    }
    match.destroy();
    return { apart, yaw };
  }

  it('aim at one point on every tick, with this page and with an older one, on the host\'s own machine and joined over the net', () => {
    for (const overNet of [false, true]) {
      expect(run(BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM, undefined, overNet).apart, `this page, over the net: ${overNet}`).toBeLessThan(1e-6);
      expect(run(BUTTON_THIRD_PERSON, undefined, overNet).apart, `an older page, over the net: ${overNet}`).toBeLessThan(1e-6);
    }
    // (The two rules differ here, so a host that took the wrong one would show.)
    expect(run(BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM, (b) => b & ~BUTTON_CAMERA_ROOM).apart).toBeGreaterThan(0.005);
  });

  it('the page asks for it only from a host that knows it', () => {
    const s = new Shoulder({ ...DEFAULT_SHOULDER }, () => {});
    expect(s.buttons(true) & BUTTON_CAMERA_ROOM).toBeTruthy();
    expect(s.buttons(false)).toBe(0);
    expect(sanitizeInput({ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_CAMERA_ROOM })?.buttons).toBe(BUTTON_CAMERA_ROOM);
  });
});

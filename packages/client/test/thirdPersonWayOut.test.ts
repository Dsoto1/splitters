import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_FIRE, BUTTON_SHOULDER_LEFT, PING, getWeapon, initPhysics, viewDirection, weaponCode, type Vec3 } from '@tiletrigger/shared';
import { initNavigation } from '@tiletrigger/shared/match';
import { ASSIST_CONE } from '../src/game/aimAssist.ts';
import { EAST, TP, block, scene, wallBeside } from './thirdPersonScene.ts';

/**
 * THIRD-PERSON-CORNER with ASSIST-, PING- and DISC-THIRD-PERSON: while the camera glides back out past a wall's end,
 * everything that asks what the crosshair is on starts where the picture is drawn from, not at the end of the way.
 */
type Look = { yaw: number; pitch: number; padSlow: number; padOnly: boolean; mouse: { aimAssist: 'standard' | 'off' } };
let GameSession: { prototype: object };
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
  // (The session's file wants a page as it loads; a match must not find one.)
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {}, addEventListener() {} });
  vi.stubGlobal('document', { getElementById: () => null, querySelector: () => null, addEventListener: () => undefined, createElement: el, documentElement: { dataset: {}, style: {} } });
  vi.stubGlobal('window', { performance, addEventListener: () => undefined, matchMedia: () => ({ matches: false, addEventListener: () => undefined }), location: { search: '' } });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  GameSession = (await import('../src/game/session.ts')).GameSession;
  vi.unstubAllGlobals();
  vi.stubGlobal('document', { getElementById: () => null, querySelector: () => null });
}, 60_000);
afterAll(() => vi.unstubAllGlobals());

const SIDES = [['right', TP, -1], ['left', TP | BUTTON_SHOULDER_LEFT, 1]] as const;
/** Something across the view to have the crosshair on. */
const ahead = block('ahead', [5, 0, 0], [0.4, 3, 8]);

/** Squeezed in beside a wall that begins a metre behind (0.7 m off: the crosshair's line passes it), then `ticks` inputs with the view clear of it: that far on the way out. */
function onTheWay(side: 'left' | 'right', bits: number, way: number, ticks: number) {
  const s = scene([wallBeside(0.7, side), ahead]);
  for (let t = 0; t < 5; t++) s.play(s.make(EAST + way * 0.5, 0, bits));
  for (let t = 0; t < ticks; t++) s.play(s.make(EAST, 0, bits));
  if (ticks < 9) expect(s.local.cameraReach).toBeLessThan(0.95);
  expect(s.me.cameraReach).toBe(s.local.cameraReach);
  return s;
}
/** Where the line through the picture's middle meets the level. */
function mark(s: ReturnType<typeof scene>): Vec3 {
  const cam = s.camera(EAST, 0).pos;
  const d = viewDirection(EAST, 0);
  const t = s.ray(cam, d, 100)!;
  return { x: cam.x + d.x * t, y: cam.y + d.y * t, z: cam.z + d.z * t };
}
const apart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('on the way out past a wall\'s end', () => {
  for (const [side, bits, way] of SIDES) {
    it(`a ping marks what the picture's crosshair is on (${side} shoulder)`, () => {
      for (const ticks of [1, 3, 6, 9, 20]) {
        const s = onTheWay(side, bits, way, ticks);
        // (What the player sees as they press.)
        const want = mark(s);
        const ev = s.play(s.make(EAST, 0, bits, PING)).find((e) => e.e === 'ping');
        if (ev?.e !== 'ping') throw new Error('no ping');
        expect(apart({ x: ev.p[0], y: ev.p[1], z: ev.p[2] }, want), `after ${ticks} inputs`).toBeLessThan(0.02);
        s.match.destroy();
      }
    });

    it(`a disc leaves toward it, as the page has it (${side} shoulder)`, () => {
      const disc = getWeapon('core.arena_disc');
      for (const ticks of [1, 3, 6, 9, 20]) {
        const s = onTheWay(side, bits, way, ticks);
        s.me.weapons.set(weaponCode(disc), { def: disc, mag: 1, reserve: 0, alt: 0 } as never);
        s.me.current = weaponCode(disc);
        s.me.raiseTicks = 0;
        const input = s.make(EAST, 0, bits | BUTTON_FIRE);
        s.play(input);
        const thrown = (s.match as unknown as { projectiles: { vel: Vec3 }[] }).projectiles;
        expect(thrown.length).toBe(1);
        const eye = s.local.eye;
        const to = mark(s);
        const l = apart(to, eye);
        const v = thrown[0]!.vel;
        const speed = Math.hypot(v.x, v.y, v.z);
        // (The disc has flown for one step: nothing bends it yet.)
        expect(apart({ x: v.x / speed, y: v.y / speed, z: v.z / speed }, { x: (to.x - eye.x) / l, y: (to.y - eye.y) / l, z: (to.z - eye.z) / l }), `after ${ticks} inputs`).toBeLessThan(0.002);
        s.match.destroy();
      }
    });

    it(`aim assist leaves a crosshair that is on an enemy where it is, for either player on the screen (${side} shoulder)`, () => {
      for (const ticks of [1, 3, 6, 9, 20])
        for (const slot of [0, 1]) {
          const s = onTheWay(side, bits, way, ticks);
          const cam = s.camera(EAST, 0).pos;
          const enemy = { slot: 7, alive: true, stance: 0, x: cam.x + 7, y: cam.y - 1.25, z: cam.z };
          const look = assisted(s, slot, [enemy])({ yaw: EAST, pitch: 0 });
          expect(Math.hypot(look.yaw - EAST, look.pitch), `after ${ticks} inputs, player ${slot + 1}`).toBeLessThan(1e-9);
          expect(look.padSlow).toBeLessThan(1);
          s.match.destroy();
        }
    });

    it(`with aim assist off nothing turns the view, and host and page aim alike all the way (${side} shoulder)`, () => {
      const s = onTheWay(side, bits, way, 0);
      const cam = s.camera(EAST, 0).pos;
      const step = assisted(s, 0, [{ slot: 7, alive: true, stance: 0, x: cam.x + 7, y: cam.y - 1.25, z: cam.z + 0.2 }], 'off');
      for (let t = 0; t < 20; t++) {
        const look = step({ yaw: EAST, pitch: 0 });
        expect([look.yaw, look.pitch, look.padSlow]).toEqual([EAST, 0, 1]);
        const input = s.make(look.yaw, look.pitch, bits);
        s.play(input);
        expect(s.me.cameraReach).toBe(s.local.cameraReach);
        expect(s.apart(input), `input ${t + 1}`).toBeLessThan(1e-9);
      }
      s.match.destroy();
    });

    it(`aim assist comes to rest there, the camera going in and out as it turns the view (${side} shoulder)`, () => {
      for (const start of [0.04, 0, -0.04]) {
        const s = onTheWay(side, bits, way, 1);
        // Someone just where the camera changes places: neither place has them in its middle.
        const turn = EAST + way * 0.414;
        const enemy = { slot: 7, alive: true, stance: 0, x: Math.sin(turn + way * -0.08) * 5, y: 0.6, z: Math.cos(turn + way * -0.09) * 5 };
        const step = assisted(s, 0, [enemy]);
        let look = { yaw: turn + start, pitch: 0 };
        let swing = 0;
        let turned = 0;
        for (let i = 0; i < 150; i++) {
          s.play(s.make(look.yaw, look.pitch, bits));
          const next = step(look);
          turned += Math.abs(next.yaw - look.yaw);
          if (i >= 110) swing += Math.abs(next.yaw - look.yaw);
          look = next;
        }
        expect(turned).toBeGreaterThan(0);
        expect(swing, `start ${start}`).toBeLessThan(1e-3);
        s.match.destroy();
      }
    });
  }

  it('in first person nothing of it is there: rounds go along the view, a ping from the eye', () => {
    const s = scene([wallBeside(0.6, 'right'), ahead]);
    for (const yaw of [EAST - 0.5, EAST, EAST + 0.2]) {
      const input = s.make(yaw, 0.05, 0);
      s.play(input);
      expect([s.me.cameraReach, s.local.cameraReach, s.local.reachAt(0.5)]).toEqual([undefined, undefined, 1]);
      expect((s.match as unknown as { aimOf(c: unknown): Vec3 }).aimOf(s.me)).toEqual(viewDirection(yaw, 0.05));
      expect(s.apart(input)).toBe(0);
    }
    s.play(s.make(EAST, 0, 0));
    const eye = s.local.eye;
    const ev = s.play(s.make(EAST, 0, 0, PING)).find((e) => e.e === 'ping');
    if (ev?.e !== 'ping') throw new Error('no ping');
    expect(apart({ x: ev.p[0], y: ev.p[1], z: ev.p[2] }, { ...eye, x: eye.x + s.ray(eye, viewDirection(EAST, 0), 100)! })).toBeLessThan(0.02);
    s.match.destroy();
  });
});

/** The session's own aim assist on a bare session whose player `slot` is the scene's: one frame of it from a view. */
function assisted(s: ReturnType<typeof scene>, slot: number, people: object[], strength: 'standard' | 'off' = 'standard') {
  const other = { shoulder: undefined, physics: s.local.physics };
  const at = (n: number) => (n === slot ? s.local : other);
  const session = Object.assign(Object.create(GameSession.prototype) as object, {
    seats: [{ slot: 0, hud: { team: () => undefined }, local: at(0) }], others: [{ slot: 1, seat: { local: at(1) } }],
    rules: null, knowsShoulder: true, interp: { sample: () => people }, view: { raycastLevel: () => null },
  }) as unknown as { aimAssist(input: Look, slot: number, eye: Vec3, dt: number, now: number): void };
  expect(ASSIST_CONE).toBeGreaterThan(0.05);
  return (v: { yaw: number; pitch: number }): Look => {
    const look: Look = { ...v, padSlow: 1, padOnly: true, mouse: { aimAssist: strength } };
    session.aimAssist(look, slot, s.local.eye, 1 / 60, 0);
    return look;
  };
}

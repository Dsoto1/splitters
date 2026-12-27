import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BUTTON_CAMERA_ROOM, BUTTON_SHOULDER_CUT, BUTTON_SHOULDER_LEFT, BUTTON_SPRINT, BUTTON_THIRD_PERSON, BUTTON_ZOOM, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, TP_SIDE, TP_SWAP_TICKS,
  initPhysics, sanitizeInput, stepShoulder, thirdPersonAim, thirdPersonCamera, viewDirection, type MapDocument, type MapEntity, type PlayerInput, type RayQuery, type Vec3,
} from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { ownAim } from '../src/game/ownBody.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { DEFAULT_SHOULDER, Shoulder, loadShoulderPrefs, saveShoulderPrefs, shoulderPrefs } from '../src/game/shoulder.ts';
import { guestControls, DEFAULT_CONTROLS } from '../src/couchGuests.ts';

/**
 * The third-person camera over either shoulder (docs/design/2026-12-24-shoulder-swap.md): the page and the host step the
 * side from the same inputs, so a round goes where the crosshair is on every tick of a swap; each player has their own.
 */
beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const none: RayQuery = () => null;
const RIGHT = BUTTON_THIRD_PERSON;
const LEFT = BUTTON_THIRD_PERSON | BUTTON_SHOULDER_LEFT;
const EAST = Math.PI / 2;

describe('the side (stepShoulder) and the camera on it', () => {
  it('slides across in TP_SWAP_TICKS inputs (150 to 200 ms), or changes at once, and starts on the side wanted', () => {
    expect((TP_SWAP_TICKS / 60) * 1000).toBeGreaterThanOrEqual(150);
    expect((TP_SWAP_TICKS / 60) * 1000).toBeLessThanOrEqual(200);
    let side = stepShoulder(undefined, RIGHT);
    expect(side).toBe(1);
    const seen: number[] = [];
    for (let i = 0; i < TP_SWAP_TICKS; i++) seen.push((side = stepShoulder(side, LEFT))!);
    expect(seen.every((s, i) => s < (i ? seen[i - 1]! : 1))).toBe(true);
    expect(seen.at(-2)!).toBeGreaterThan(-1);
    expect(seen.at(-1)).toBeCloseTo(-1, 9);
    expect(stepShoulder(side, LEFT)).toBe(-1);
    // Turned back half way: from where it is.
    expect(stepShoulder(0, RIGHT)).toBeCloseTo(2 / TP_SWAP_TICKS, 9);
    expect(stepShoulder(1, LEFT | BUTTON_SHOULDER_CUT)).toBe(-1);
    // First person forgets it: third person opens on the side wanted.
    expect(stepShoulder(0.3, BUTTON_SHOULDER_LEFT)).toBeUndefined();
    expect(stepShoulder(undefined, LEFT)).toBe(-1);
  });

  it('left mirrors right, back and up are the same, and with no side given every number is the right shoulder\'s', () => {
    const eye = { x: 3, y: 1.6, z: -2 };
    const fwd = viewDirection(0.4, -0.2);
    const [r, l, m] = [1, -1, 0].map((s) => thirdPersonCamera(none, eye, 0.4, -0.2, s).pos) as [Vec3, Vec3, Vec3];
    expect(thirdPersonCamera(none, eye, 0.4, -0.2).pos).toEqual(r);
    expect(thirdPersonAim(none, eye, 0.4, -0.2)).toEqual(thirdPersonAim(none, eye, 0.4, -0.2, undefined, 1));
    for (const k of ['x', 'y', 'z'] as const) expect((r[k] + l[k]) / 2).toBeCloseTo(m[k], 9);
    expect(Math.hypot(r.x - m.x, r.z - m.z)).toBeCloseTo(TP_SIDE, 9);
    // The right shoulder is to the right of the view.
    expect((r.x - m.x) * Math.cos(0.4) - (r.z - m.z) * Math.sin(0.4)).toBeCloseTo(TP_SIDE, 9);
    expect(fwd.y).toBeLessThan(0);
  });

  it('the bits are known to a host', () => {
    const i = sanitizeInput({ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_SHOULDER_LEFT | BUTTON_SHOULDER_CUT });
    expect(i?.buttons).toBe(BUTTON_SHOULDER_LEFT | BUTTON_SHOULDER_CUT);
  });
});

const block = (id: string, position: Vec3Tuple, size: Vec3Tuple): MapEntity => ({ id, kind: 'block', position, size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 100000 });
type Vec3Tuple = [number, number, number];
/** A wall close beside the player (facing east), on their left (+z) or right (-z), and another across the view to aim at. */
const beside = (z: number) => block('beside', [-1.9, 0, z], [5, 3, 0.3]);
const ahead = block('ahead', [8, 0, 0], [0.4, 3, 8]);

function deck(extra: MapEntity[]): MapDocument {
  const tiles = [];
  for (let x = -2; x <= 6; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x + 2}_${y + 2}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...extra] };
}

type HostAim = { aimOf(c: Combatant): Vec3 };
type PageAim = { shotAim(i: PlayerInput): { yaw: number; pitch: number } };

/** Host and page side by side: `step` plays one tick of `buttons` (`lost`: the host never gets it) and says how far apart their rounds would go (radians). */
function sideBySide(extra: MapEntity[]) {
  const match = new Match(deck(extra), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, me.lastSeq, match.privateState(me.slot));
  const step = (buttons: number, lost = false) => {
    const { input } = local.tick({ forward: 0, right: 0, buttons }, EAST, -0.05, 0, 0);
    if (!lost) match.queueInputs(me.slot, [input]);
    match.step();
    const h = (match as unknown as HostAim).aimOf(me);
    const p = (local as unknown as PageAim).shotAim(input);
    const v = viewDirection(p.yaw, p.pitch);
    return { apart: Math.hypot(h.x - v.x, h.y - v.y, h.z - v.z), host: me.shoulder, page: local.shoulder, yaw: p.yaw };
  };
  const dist = () => thirdPersonCamera((o, d, max) => local.physics.raycastWorld(o, d, max), local.eye, EAST, -0.05, local.shoulder).dist;
  return { match, me, local, step, dist };
}

describe('host and page', () => {
  for (const [name, extra, pulled] of [
    ['in the open', [ahead], null],
    ['with a wall close on the left', [ahead, beside(0.65)], 'left'],
    ['with a wall close on the right', [ahead, beside(-0.65)], 'right'],
  ] as const)
    for (const cut of [0, BUTTON_SHOULDER_CUT])
      it(`aim at the same point on every tick of a swap, there and back, ${cut ? 'at once' : 'sliding'}, ${name}`, () => {
        const s = sideBySide([...extra]);
        const yaws: number[] = [];
        const dists: Record<string, number> = {};
        for (const [side, bits] of [['right', RIGHT], ['left', LEFT], ['right', RIGHT]] as const) {
          for (let t = 0; t < TP_SWAP_TICKS + 4; t++) {
            const r = s.step(bits | cut);
            expect(r.host, `tick ${t} to the ${side}`).toBe(r.page);
            expect(r.apart, `tick ${t} to the ${side}`).toBeLessThan(1e-6);
          }
          yaws.push(s.step(bits | cut).yaw);
          dists[side] = s.dist();
        }
        // The side matters: the rounds turn the other way off the view.
        expect(yaws[0]! - EAST).toBeGreaterThan(0.01);
        expect(yaws[1]! - EAST).toBeLessThan(-0.01);
        expect(yaws[2]).toBeCloseTo(yaws[0]!, 9);
        // The camera is pulled in on the side of the wall only.
        if (pulled) expect(dists[pulled]!).toBeLessThan(dists[pulled === 'left' ? 'right' : 'left']! - 0.5);
        s.match.destroy();
      });

  it('agree again within a swap\'s length when the inputs of a swap are lost on the way', () => {
    const s = sideBySide([ahead]);
    for (let t = 0; t < 5; t++) s.step(RIGHT);
    for (let t = 0; t < 6; t++) s.step(LEFT, true);
    expect(s.me.shoulder).not.toBe(s.local.shoulder);
    let r = s.step(LEFT);
    for (let t = 1; t < TP_SWAP_TICKS; t++) r = s.step(LEFT);
    expect(r.apart).toBeLessThan(1e-6);
    s.match.destroy();
  });

  it('the slide runs to its end when the aim that started it is let go in the middle', () => {
    const s = sideBySide([ahead]);
    s.step(RIGHT | BUTTON_ZOOM);
    let r = s.step(LEFT | BUTTON_ZOOM);
    for (let t = 1; t < TP_SWAP_TICKS; t++) {
      expect(r.page!).toBeGreaterThan(-1);
      r = s.step(t < 4 ? LEFT | BUTTON_ZOOM : LEFT);
      expect(r.apart).toBeLessThan(1e-6);
    }
    expect(r.page).toBeCloseTo(-1, 9);
    s.match.destroy();
  });

  it('is stepped once per input made, never again as waiting inputs are played again after a snapshot', () => {
    const s = sideBySide([ahead]);
    const LAG = 6;
    const up: PlayerInput[] = [];
    const down: { snap: ReturnType<Match['playerSnapshots']>[number]; ack: number; me: ReturnType<Match['privateState']> }[] = [];
    // The side each input was made with, by its number: the host must have the same one when it plays that input.
    const made = new Map<number, number | undefined>();
    let replayed = 0;
    for (let t = 0; t < 60; t++) {
      // A swap every 14 ticks, so there is always one on the way or just over.
      const { input } = s.local.tick({ forward: 0, right: 0, buttons: Math.floor(t / 14) % 2 ? LEFT : RIGHT }, EAST, 0, 0, 0);
      made.set(input.seq, s.local.shoulder);
      up.push(input);
      if (up.length > LAG) s.match.queueInputs(s.me.slot, [up.shift()!]);
      s.match.step();
      if (made.has(s.me.lastSeq)) expect(s.me.shoulder, `input ${s.me.lastSeq}`).toBe(made.get(s.me.lastSeq));
      down.push({ snap: s.match.playerSnapshots().find((p) => p.s === s.me.slot)!, ack: s.me.lastSeq, me: s.match.privateState(s.me.slot) });
      if (down.length > LAG) {
        const d = down.shift()!;
        const before = [s.local.shoulder, s.local.shoulderAt(0.5, false)];
        s.local.reconcile(d.snap, d.ack, d.me);
        replayed += input.seq - d.ack;
        expect([s.local.shoulder, s.local.shoulderAt(0.5, false)]).toEqual(before);
      }
    }
    // (Inputs were waiting at every snapshot, about two lags' worth.)
    expect(replayed).toBeGreaterThan(300);
    s.match.destroy();
  });

  it('one player\'s swap moves nobody else\'s camera', () => {
    const s = sideBySide([ahead]);
    const other = s.match.addHuman('other')!;
    for (let t = 0; t < 12; t++) {
      s.match.queueInputs(other.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: RIGHT }]);
      s.step(LEFT);
    }
    expect([s.me.shoulder, other.shoulder]).toEqual([-1, 1]);
    s.match.destroy();
  });
});

describe('the page\'s own', () => {
  it('draws between two ticks of the slide, never between the sides of a change at once', () => {
    const s = sideBySide([ahead]);
    expect(s.local.shoulderAt(0.5, true)).toBe(-1);
    expect(s.local.shoulderAt(0.5, false)).toBe(1);
    s.step(RIGHT);
    s.step(LEFT);
    expect(s.local.shoulderAt(0, true)).toBe(1);
    expect(s.local.shoulderAt(1, true)).toBeCloseTo(0.8, 9);
    expect(s.local.shoulderAt(0.5, true)).toBeCloseTo(0.9, 9);
    s.step(RIGHT | BUTTON_SHOULDER_CUT);
    s.step(LEFT | BUTTON_SHOULDER_CUT);
    expect(s.local.shoulderAt(0.5, true)).toBe(-1);
    s.match.destroy();
  });

  it('the drawn gun turns onto the point as the rounds do, from either shoulder', () => {
    const local = { eye: { x: 0, y: 1.6, z: 0 }, physics: { raycastWorld: (o: Vec3, d: Vec3) => (d.z > 0 ? (5 - o.z) / d.z : null) } } as never;
    const [r, l] = [ownAim(local, 0, 0), ownAim(local, 0, 0, -1)];
    expect(l.aimYaw).toBeCloseTo(-r.aimYaw, 9);
    expect(Math.abs(r.aimYaw)).toBeGreaterThan(0.05);
  });

  it('a swap is kept for the next match or not, as chosen; a host that doesn\'t know the left shoulder is sent nothing', () => {
    const saved: boolean[] = [];
    const s = new Shoulder({ ...DEFAULT_SHOULDER }, (p) => saved.push(p.left));
    const keys = { swap: 'J', view: 'H' };
    expect(s.buttons(true)).toBe(BUTTON_CAMERA_ROOM);
    s.press(false, true, keys);
    expect([s.left, saved.length]).toEqual([false, 0]);
    expect(s.press(true, false, keys)).toContain('right shoulder');
    expect(s.left).toBe(false);
    s.press(true, true, keys);
    expect([s.left, s.buttons(true), s.buttons(false), saved.at(-1)]).toEqual([true, BUTTON_CAMERA_ROOM | BUTTON_SHOULDER_LEFT, 0, true]);
    s.start();
    expect(s.left).toBe(true);
    s.set({ keep: false, slide: false });
    s.swap();
    expect([s.left, s.buttons(true), saved.at(-1)]).toEqual([false, BUTTON_CAMERA_ROOM | BUTTON_SHOULDER_CUT, true]);
    s.start();
    expect(s.left).toBe(true);
  });

  it('each seat keeps its own settings, and a guest theirs on their record', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    saveShoulderPrefs({ left: true, keep: false, slide: false }, 1);
    expect(loadShoulderPrefs()).toEqual(DEFAULT_SHOULDER);
    expect(loadShoulderPrefs(1)).toEqual({ left: true, keep: false, slide: false });
    expect(loadShoulderPrefs(2)).toEqual(DEFAULT_SHOULDER);
    expect(shoulderPrefs('nonsense')).toEqual(DEFAULT_SHOULDER);
    expect(guestControls({ shoulder: { left: true } }, DEFAULT_CONTROLS).shoulder).toEqual({ left: true, keep: true, slide: true });
    expect('shoulder' in guestControls({}, DEFAULT_CONTROLS)).toBe(false);
  });

  it('L3 while aiming on foot in third person swaps and starts no sprint; otherwise it sprints', async () => {
    let now = 1000;
    const held = new Set<number>();
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, mapping: 'standard', axes: [0, -1, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.has(i), value: held.has(i) ? 1 : 0 })) }] });
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), { pointerLockElement: null }));
    const { InputState } = await import('../src/game/input.ts');
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    let swaps = 0;
    input.onAction.set('shoulder', () => swaps++);
    const [LT, L3] = [6, 10];
    const step = (...down: number[]) => {
      now += 16;
      held.clear();
      for (const d of down) held.add(d);
      input.frame(0.016);
      return input.sample().buttons & BUTTON_SPRINT;
    };
    // First person, aiming: as before, the sprint (which waits for the aim to end).
    step(LT);
    step(LT, L3);
    step(LT);
    expect([input.holdingBreath, swaps]).toEqual([false, 0]);
    expect(step()).toBe(BUTTON_SPRINT);
    step(L3);
    expect([step(), swaps]).toEqual([0, 0]);
    input.overShoulder = true;
    step(LT);
    step(LT, L3);
    step(LT, L3);
    expect([step(), swaps]).toEqual([0, 1]);
    // In third person without the aim: the sprint.
    step(L3);
    expect([step(), swaps]).toEqual([BUTTON_SPRINT, 1]);
    // Through a scope too it is the shoulder there, and no breath is held (scopeHold.test.ts has first person).
    step(L3);
    step();
    input.breathScope = true;
    step(LT);
    step(LT, L3);
    expect([input.holdingBreath, swaps]).toEqual([false, 2]);
    input.dispose();
  });
});

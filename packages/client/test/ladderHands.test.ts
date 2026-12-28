/**
 * Real bodies on a ladder (docs/CHARACTERS.md, "Ladder clips"): a small, a standard and a large one, drawn without a browser through a
 * whole climb. Their hands are on rungs, the same ones while the body goes by; the body is where the host has it; the gun is in the
 * hands while it is used and on the back otherwise.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BODY_SIZES, CLIMB_SPEED, HITBOX_MARGIN, PICKABLE_LOOKS, bodySizeOf, getWeapon, lookHitbox } from '@tiletrigger/shared';
import { CharacterLibrary } from '../src/content/characters.ts';
import { CharacterAnimator, loadLimbPass, palmOnGrip, palmWorld, useClimbPose, type Arm, type MotionState } from '../src/game/characterAnimator.ts';
import { CLIMB_PARTS, headShape, rungPlace } from '../src/game/ladderPose.ts';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = await orig<typeof import('@babylonjs/core/Loading/sceneLoader')>();
  return { ...real, LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts) };
});

const FRAME = 1 / 60;
let scene: Scene;
let bodies: CharacterLibrary;
let now = 1_000_000;
beforeAll(async () => {
  vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
  vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  scene = new Scene(new NullEngine({ renderWidth: 64, renderHeight: 64, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 }));
  scene.useConstantAnimationDeltaTime = true;
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 3, -8), scene);
  bodies = new CharacterLibrary(scene, { atlas: true });
  useClimbPose(CLIMB_PARTS);
  await loadLimbPass();
}, 60_000);
afterAll(() => {
  const engine = scene.getEngine();
  scene.dispose();
  engine.dispose();
  vi.restoreAllMocks();
});

const TALL = 6;
/** A ladder on a wall facing south (−z toward the wall is north: the climber looks along +z, its place 0.4 m out). */
const LADDER = { pos: { x: 0, y: 0, z: 0 }, yaw: Math.PI, width: 0.9, height: TALL };
/** How far off it: against its wall, and as far as one walking up to it is held (0.73 m in a match). */
const OUTS = [0.4, 0.73];
let OUT = OUTS[0]!;
const joints = (a: CharacterAnimator) => a as unknown as { arms: { r: Arm; l: Arm }; ch: { joints: Map<string, TransformNode> } };

async function climber(look: string) {
  const holder = new TransformNode('body', scene);
  const ch = await bodies.create({ look }, 'climber');
  ch.root.parent = holder;
  const scale = BODY_SIZES[bodySizeOf(look)].scale;
  holder.scaling.setAll(scale);
  const anim = new CharacterAnimator(scene, ch);
  const step = (height: number, vy: number, more: Partial<MotionState> = {}, on = true) => {
    now += FRAME * 1000;
    holder.position.set(0, height, -OUT);
    anim.stepAt(now);
    anim.update(FRAME, { speed: 0, moveAngle: 0, airborne: on, alive: true, pitch: 0, celebrate: false, yaw: 0, ...(on ? { climb: { ...LADDER, feet: { x: 0, y: height, z: -OUT }, vy } } : {}), ...more });
    scene.render();
  };
  return { anim, scale, step, ch, holder, dispose: () => (anim.dispose(), holder.dispose()) };
}

describe.each(['core.ottercaptain', 'core.visitor', 'core.knight', 'core.dapper'].flatMap((look) => OUTS.map((out) => [look, out] as const)))('%s on a ladder, %s m off its wall', (look, out) => {
  beforeEach(() => void (OUT = out));
  it('has its hands on the rungs all the way up', async () => {
    const c = await climber(look);
    const head = (h: number) => {
      const joint = joints(c.anim).ch.joints.get('Head')!;
      joint.computeWorldMatrix(true);
      return joint.getAbsolutePosition().subtract(new Vector3(0, h, -OUT));
    };
    for (let i = 0; i < 40; i++) c.step(1, 0, { airborne: false }, false);
    const stood = head(1);
    for (let i = 0; i < 30; i++) c.step(1, 0);
    const off: number[] = [];
    let away = 0;
    const feet: number[] = [];
    const { ankle } = (c.anim as unknown as { standAt: { ankle: number } }).standAt;
    for (let h = 1; h < TALL - 1; h += CLIMB_SPEED * FRAME) {
      c.step(h, CLIMB_SPEED);
      away = Math.max(away, Vector3.Distance(head(h), stood));
      for (const side of ['r', 'l'] as const) {
        const at = { ...LADDER, feet: { x: 0, y: h, z: -OUT }, vy: CLIMB_SPEED };
        const rung = rungPlace(`hand_${side}`, at, c.anim.climbReach, c.scale);
        const arm = joints(c.anim).arms[side];
        if (rung.holds) off.push(Vector3.Distance(palmWorld(arm), palmOnGrip(arm, rung.at.add(new Vector3(0, 0, -0.025)), c.scale)));
        const foot = joints(c.anim).ch.joints.get(`foot_${side}`)!;
        const step = rungPlace(`foot_${side}`, at, c.anim.climbReach, c.scale);
        if (step.holds) feet.push(Math.abs(foot.getAbsolutePosition().y - step.at.y - ankle * c.scale));
      }
    }
    off.sort((a, b) => a - b);
    feet.sort((a, b) => a - b);
    // (Short arms from as far out as a ladder holds a body come a palm's breadth short where a hold begins and ends.)
    expect(off.at(-1)!).toBeLessThan(OUT > 0.5 && c.scale < 1 ? 0.08 : 0.05);
    expect(off[Math.floor(off.length / 2)]!).toBeLessThan(0.02);
    expect(feet.at(-1)!).toBeLessThan(0.05);
    // The head's joint stays about where it is standing.
    expect(away).toBeLessThan(OUT > 0.5 ? 0.18 : 0.1);
    c.dispose();
  }, 60_000);
});

/** The burst rifle's hold (its place in the hands doesn't matter here: up, or on the back). */
const HOLD = getWeapon('core.burst_rifle')!.view.hold!;
const place = (n: TransformNode) => (n.computeWorldMatrix(true), n.getAbsolutePosition().clone());

describe.each(['core.dapper', 'core.visitor', 'core.knight'])('%s on a ladder with a gun', (look) => {
  beforeEach(() => void (OUT = 0.73));
  const armed = async () => {
    const c = await climber(look);
    const gun = new TransformNode('gun', scene);
    c.anim.hold(gun, HOLD);
    const joint = (n: string) => joints(c.anim).ch.joints.get(n)!;
    /** Over the feet, on the way to the wall. */
    const at = (n: TransformNode) => place(n).subtract(c.holder.position);
    return { ...c, gun, joint, at };
  };

  it('carries it on the back, brings it up to fire as on the floor, and puts it away again', async () => {
    const c = await armed();
    for (let i = 0; i < 60; i++) c.step(2, 0, { airborne: false }, false);
    c.anim.trigger('shoot');
    for (let i = 0; i < 20; i++) c.step(2, 0, { airborne: false }, false);
    const floor = { head: c.at(c.joint('Head')), gun: c.at(c.gun) };
    now += 5000;
    for (let i = 0; i < 30; i++) c.step(2, 0);
    expect(c.anim.climb).toMatchObject({ hands: 1, gun: 0 });
    // Behind the chest (the wall is ahead, +z).
    expect(c.at(c.gun).z).toBeLessThan(c.at(c.joint('spine_03')).z);
    /** So many frames holding on, and the furthest a hand goes in one of them. */
    const hold = (frames: number) => {
      let most = 0;
      for (let i = 0; i < frames; i++) {
        const was = [c.at(c.joint('hand_r')), c.at(c.joint('hand_l'))];
        c.step(2, 0);
        most = Math.max(most, Vector3.Distance(c.at(c.joint('hand_r')), was[0]!), Vector3.Distance(c.at(c.joint('hand_l')), was[1]!));
      }
      return most;
    };
    // A reload brings it up smoothly; a shot in the frame it is fired, which its flash and its round leave from.
    c.anim.trigger('reload');
    expect(hold(20)).toBeLessThan(0.3 * c.scale);
    expect(c.anim.climb).toMatchObject({ hands: 0, gun: 1 });
    now += 5000;
    for (let i = 0; i < 90; i++) c.step(2, 0);
    expect(c.anim.climb).toMatchObject({ hands: 1, gun: 0 });
    c.anim.trigger('shoot');
    c.step(2, 0);
    expect(c.anim.climb).toMatchObject({ hands: 0, gun: 1 });
    expect(c.at(c.gun).z).toBeGreaterThan(c.at(c.joint('spine_03')).z);
    hold(20);
    // Up in the hands, and it and the head where they are on the floor, but for the body drawn nearer to the rungs.
    expect(Vector3.Distance(c.at(c.gun), floor.gun)).toBeLessThan(0.25 * c.scale);
    expect(Math.abs(c.at(c.gun).y - floor.gun.y)).toBeLessThan(0.1 * c.scale);
    expect(Vector3.Distance(c.at(c.joint('Head')), floor.head)).toBeLessThan(0.2 * c.scale);
    now += 5000;
    expect(hold(20)).toBeLessThan(0.3 * c.scale);
    expect(c.anim.climb).toMatchObject({ hands: 1, gun: 0 });
    c.dispose();
  }, 60_000);

  it('rolled onto a ladder it is where it was once it is off again', async () => {
    const c = await armed();
    now += 5000;
    for (let i = 0; i < 30; i++) c.step(0, 0, { airborne: false }, false);
    const root = c.ch.root.position.clone();
    for (let i = 0; i < 12; i++) c.step(0, 0, { airborne: false, dodge: 2, dodgePhase: i / 24, speed: 5 } as Partial<MotionState>, false);
    expect(Vector3.Distance(c.ch.root.position, root)).toBeGreaterThan(0.01);
    for (let i = 0; i < 40; i++) c.step(1 + i * 0.05, CLIMB_SPEED);
    // Drawn nearer to the rungs meanwhile, or not at all: nothing of the roll left.
    expect(Math.abs(c.ch.root.position.y - root.y)).toBeLessThan(1e-6);
    for (let i = 0; i < 60; i++) c.step(0, 0, { airborne: false }, false);
    expect(Vector3.Distance(c.ch.root.position, root)).toBeLessThan(1e-6);
    c.dispose();
  }, 60_000);

  it('aiming down a sight keeps it up', async () => {
    const c = await armed();
    now += 5000;
    for (let i = 0; i < 30; i++) c.step(2, 0, { climb: { ...LADDER, feet: { x: 0, y: 2, z: -OUT }, vy: 0, aiming: true } });
    expect(c.anim.climb).toMatchObject({ hands: 0, gun: 1 });
    c.dispose();
  }, 60_000);

  it('gets on at the foot and off at the top, down and up, without a jump of the hands, and stands afterwards as before', async () => {
    const c = await armed();
    now += 5000;
    for (let i = 0; i < 60; i++) c.step(0, 0, { airborne: false }, false);
    const root = c.ch.root.position.clone();
    const stood = ['Head', 'hand_r', 'foot_l'].map((n) => c.at(c.joint(n)));
    let last: Vector3[] | null = null;
    let most = 0;
    const seen = new Set<string>();
    /** The hands' way in one frame past the body's own. */
    const go = (h: number, vy: number, on: boolean) => {
      c.step(h, vy, on ? {} : { airborne: false }, on);
      if (c.anim.climb.clip) seen.add(c.anim.climb.clip);
      const hands = [c.at(c.joint('hand_r')), c.at(c.joint('hand_l'))];
      if (last) for (const [i, p] of hands.entries()) most = Math.max(most, Vector3.Distance(p, last[i]!));
      last = hands;
    };
    const up = CLIMB_SPEED * FRAME;
    for (let h = 0.02; h < TALL; h += up) go(h, CLIMB_SPEED, true);
    for (let i = 0; i < 40; i++) go(TALL, 0, false);
    expect(c.anim.climb).toMatchObject({ clip: null, hands: 0 });
    for (let h = TALL - 0.02; h > 0; h -= up) go(h, -CLIMB_SPEED, true);
    for (let i = 0; i < 60; i++) go(0, 0, false);
    expect([...seen].sort()).toEqual(['clip_climb_finish', 'clip_climb_loop', 'clip_climb_slow', 'clip_climb_start']);
    // (A hand goes four rungs, 1.2 m, in a third of a round: up to 25 cm a frame as it goes up at this speed.)
    expect(most).toBeLessThan(0.3);
    expect(c.anim.climb).toMatchObject({ clip: null, hands: 0, gun: 0 });
    expect(Vector3.Distance(c.ch.root.position, root)).toBeLessThan(1e-6);
    expect(c.ch.root.rotation.y).toBe(0);
    for (const [i, n] of ['Head', 'hand_r', 'foot_l'].entries()) expect(Vector3.Distance(c.at(c.joint(n)), stood[i]!), n).toBeLessThan(0.05);
    c.dispose();
  }, 60_000);
});

/** The shortest arms there are, the longest snout, and two ordinary bodies. */
describe.each(['core.zencapybara', 'core.penguinking', 'core.tasmaniandevil', 'core.trex', 'core.visitor', 'core.dapper'])('%s’s head on a ladder', (look) => {
  it('is drawn within 12 cm of where the host tests a shot at it: hits come before hands', async () => {
    OUT = 0.73;
    const c = await climber(look);
    c.anim.hold(new TransformNode('gun', scene), HOLD);
    now += 5000;
    const shape = lookHitbox(look).box.stand.head!;
    const inJoint = headShape(c.ch, c.ch.clips.get('aim_idle'), c.ch.root.position)!.inJoint;
    /** How far the drawn head's middle is from the host's sphere, which turns with the aim (rayBody). */
    const away = (h: number, yaw: number) => {
      const head = joints(c.anim).ch.joints.get('Head')!;
      head.computeWorldMatrix(true);
      const at = new Vector3(shape.x * Math.cos(yaw) + shape.z * Math.sin(yaw), shape.y, shape.z * Math.cos(yaw) - shape.x * Math.sin(yaw)).scale(c.scale).add(new Vector3(0, h, -OUT));
      return Vector3.Distance(Vector3.TransformCoordinates(inJoint, head.getWorldMatrix()), at);
    };
    // Standing on the floor it is there but for the sway and the long gun's stance.
    for (let i = 0; i < 40; i++) c.step(0, 0, { airborne: false }, false);
    expect(away(0, 0)).toBeLessThan(HITBOX_MARGIN.head);
    let most = 0;
    const go = (h: number, vy: number, yaw = 0, on = true) => {
      c.holder.rotation.y = yaw;
      c.step(h, vy, { yaw }, on);
      most = Math.max(most, away(h, yaw));
    };
    const up = CLIMB_SPEED * FRAME;
    for (let h = 0.02; h < TALL; h += up) go(h, CLIMB_SPEED);
    for (let h = TALL - 0.02; h > 3; h -= up) go(h, -CLIMB_SPEED);
    // Holding on and looking about, then firing to either side.
    for (let i = 0; i <= 60; i++) go(3, 0, Math.sin(i / 8) * 1.4);
    for (let i = 0; i <= 60; i++) {
      if (i % 6 === 0) c.anim.trigger('shoot');
      go(3, 0, Math.sin(i / 8) * 1.4);
    }
    // (A shot's kick comes on top: up to a centimetre.)
    expect(most).toBeLessThan(0.13);
    c.dispose();
  }, 60_000);
});

it('a body that floats or rolls along has no climb', async () => {
  const odd = PICKABLE_LOOKS.filter((l) => l.locomotion).slice(0, 3);
  expect(odd.length).toBeGreaterThan(0);
  for (const { id: look } of odd) {
    const c = await climber(look);
    for (let i = 0; i < 20; i++) c.step(2, CLIMB_SPEED);
    expect(c.anim.climb, look).toMatchObject({ clip: null, hands: 0 });
    c.dispose();
  }
}, 60_000);

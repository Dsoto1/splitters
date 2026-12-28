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
import { BODY_SIZES, CLIMB_SPEED, bodySizeOf } from '@tiletrigger/shared';
import { CharacterLibrary } from '../src/content/characters.ts';
import { CharacterAnimator, loadLimbPass, palmOnGrip, palmWorld, useClimbPose, type Arm, type MotionState } from '../src/game/characterAnimator.ts';
import { CLIMB_PARTS, rungPlace } from '../src/game/ladderPose.ts';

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
    // The head is drawn about where the host tests a shot at it (HITBOX_MARGIN goes 12 cm round a head, 18 round a body).
    expect(away).toBeLessThan(OUT > 0.5 ? (c.scale < 1 ? 0.22 : 0.15) : 0.1);
    c.dispose();
  }, 60_000);
});

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import type { CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';
import type { AnimStep } from '../src/game/animLod.ts';

// The library's files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

/** 30 Hz, smoothed, the fingers kept (animLod.ts MID: a character 15-25 m away). */
const SMOOTHED: AnimStep = { ms: 1000 / 30, frames: 2, detail: 'cached', smooth: true };
/** Every frame, not smoothed (animLod.ts NEAR: 8-15 m). */
const NEAR: AnimStep = { ms: 0, frames: 1, detail: 'cached', smooth: false };

/**
 * characters3's far bots' hands (docs/FLAKES.md, Root-caused): a bot back in a smoothed band (stepping back past 15 m,
 * or the view's zoom coming off) after evaluations that weren't smoothed (nearer, every frame) drew its gun where the
 * last smoothed evaluation had left it, before those, while its skin showed the bones' newest pose: the hands 15-30 cm
 * off the gun until its next evaluation (a frame or two at 60 fps; on CI's 1-2 fps the frame the check read). A real
 * body, driven as GameView drives one.
 */
describe('a held gun back in a smoothed band', () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
  beforeAll(async () => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(function (this: BaseTexture) {
      return /skin_/.test(this.name) ? { width: 1024, height: 1024 } : /hair_/.test(this.name) ? { width: 512, height: 512 } : { width: 256, height: 256 };
    });
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(function (this: BaseTexture) {
      const { width, height } = this.getSize();
      return Promise.resolve(new Uint8Array(width * height * 4));
    });
    ({ CharacterAnimator } = await import('../src/game/characterAnimator.ts'));
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    new FreeCamera('cam', new Vector3(0, 1.5, -20), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene, { atlas: true });
  }, 120000);
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  it('stays in the hands as the last evaluation put it, not where the last smoothed one did', async () => {
    const ch = await lib.create({ look: 'core.dapper' }, 'smoothed_gun_return');
    const anim = new CharacterAnimator(scene, ch);
    const gun = new TransformNode('gun', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
    let now = 1000;
    let frame = 0;
    /** One frame as GameView runs it: stepped, the state machine on an evaluation, rendered. Returns whether it evaluated. */
    const tick = (step: AnimStep, pitch: number): boolean => {
      now += 1000 / 60;
      frame++;
      const run = anim.stepAt(now, step, frame, 0);
      if (run) anim.update(1 / 30, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch, celebrate: false });
      scene.render();
      return run;
    };
    // Smoothed, aiming level; then nearer (every frame, not smoothed), aiming well up: the gun goes up with the aim.
    for (let i = 0; i < 40; i++) tick(SMOOTHED, 0);
    expect(anim.smoothing).toBe(true);
    const level = gun.position.clone();
    // (Over 0.4 s of them: smoothing's longest step, past which the newest pose is drawn as it is. Shorter, both the
    // skin and the gun are drawn from the pose before for a step, as smoothing draws any.)
    for (let i = 0; i < 30; i++) tick(NEAR, 0.9);
    expect(anim.smoothing).toBe(false);
    const raised = gun.position.clone();
    const raisedRot = gun.rotationQuaternion.clone();
    expect(Vector3.Distance(level, raised)).toBeGreaterThan(0.1);
    // Back past the band's edge: its first frames there wait for its own frame of the band (not evaluated). The gun
    // stays where the hands (the bones' newest pose) have it.
    let skipped = 0;
    for (let i = 0; i < 4 && skipped === 0; i++) {
      if (tick(SMOOTHED, 0.9)) break;
      skipped++;
      expect(anim.smoothing).toBe(true);
      expect(Vector3.Distance(gun.position, raised)).toBeLessThan(0.001);
      expect(Math.abs(Quaternion.Dot(gun.rotationQuaternion, raisedRot))).toBeGreaterThan(0.9999);
      const drawn = anim.drawnGrip(ch.meshes.filter((m) => !/_lod/.test(m.name)));
      // The drawn shooting hand (its skin as drawn) on the gun's grip, as the e2e check measures it.
      expect(drawn?.r).toBeLessThan(0.09);
    }
    expect(skipped).toBeGreaterThan(0);
    // And from there on smoothed as before: never back down at the level aim's place.
    for (let i = 0; i < 12; i++) {
      tick(SMOOTHED, 0.9);
      expect(Vector3.Distance(gun.position, level)).toBeGreaterThan(0.05);
    }
    ch.dispose();
  }, 120000);

  it('a new gun shows in the hands on the next frame, however seldom the body is worked out, and the rate stays', async () => {
    // It is hidden until the hands take it (hold), and they took it at the band's next turn: a fighter far off, or one
    // of many in view, ran with empty hands for up to 12 frames after every change of weapon.
    const BANDS: AnimStep[] = [
      { ms: 1000 / 15, frames: 4, detail: 'coarse', smooth: true },
      { ms: 100, frames: 6, detail: 'full', smooth: true },
      { ms: 200, frames: 12, detail: 'coarse', smooth: true },
    ];
    for (const step of BANDS) {
      const ch = await lib.create({ look: 'core.dapper' }, `new_gun_${step.frames}`);
      const anim = new CharacterAnimator(scene, ch);
      const guns = ['core.rifle', 'core.pistol', 'core.shotgun'].map((id) => ({ node: new TransformNode(id, scene), hold: CORE_WEAPONS[id]!.view.hold }));
      let now = 1000;
      let frame = 0;
      const tick = (): boolean => {
        now += 1000 / 60;
        frame++;
        const run = anim.stepAt(now, step, frame, 37);
        if (run) anim.update(1 / 15, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
        scene.render();
        return run;
      };
      anim.hold(guns[0]!.node, guns[0]!.hold);
      for (let i = 0; i < 40; i++) tick();
      // Changed at every place within the band's turn.
      for (let wait = 1; wait <= step.frames; wait++) {
        for (let i = 0; i < 2 * step.frames + wait; i++) tick();
        const next = new TransformNode(`next_${wait}`, scene);
        anim.hold(next, guns[wait % 3]!.hold);
        expect(next.isEnabled(false)).toBe(false);
        expect(tick(), `${step.frames} frames, ${wait} in`).toBe(true);
        expect(next.isEnabled(false)).toBe(true);
        // In the hands, not at the feet.
        expect(next.position.y).toBeGreaterThan(0.7);
      }
      // The rate is the band's again.
      let runs = 0;
      for (let i = 0; i < 5 * step.frames; i++) if (tick()) runs++;
      expect(runs).toBeLessThanOrEqual(6);
      ch.dispose();
    }
  }, 120000);

  it("a shot between evaluations leaves the bones as the last evaluation left them", async () => {
    // A kept shot clip restarted (Babylon's goToFrame) wrote its first frame into the arms at once, past the animation
    // gate: the skin read from the bones before the next evaluation (coming into view, back into a smoothed band) drew
    // the hands off the gun.
    const ch = await lib.create({ look: 'core.dapper' }, 'smoothed_shot');
    const anim = new CharacterAnimator(scene, ch);
    const gun = new TransformNode('gun2', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
    let now = 1000;
    let frame = 0;
    const tick = (): boolean => {
      now += 1000 / 60;
      frame++;
      const run = anim.stepAt(now, SMOOTHED, frame, 0);
      if (run) anim.update(1 / 30, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0.5, celebrate: false });
      scene.render();
      return run;
    };
    for (let i = 0; i < 20; i++) tick();
    // A first shot starts the kept clip; let it play out.
    anim.trigger('shoot');
    for (let i = 0; i < 60; i++) tick();
    // A shot after each frame, evaluated or not (it comes between frames: whether the next one evaluates isn't known
    // then). Through every frame not evaluated after it the joints stay as they were.
    const joints = [...ch.joints.values()].filter((j) => j.rotationQuaternion);
    const moved = (before: Quaternion[]) => joints.filter((j, k) => Math.abs(Quaternion.Dot(j.rotationQuaternion!, before[k]!)) < 0.99999).map((j) => j.name);
    let checked = 0;
    let afterEvaluated = 0;
    let ran = tick();
    for (let i = 0; i < 16; i++) {
      const before = joints.map((j) => j.rotationQuaternion!.clone());
      anim.trigger('shoot');
      expect(moved(before)).toEqual([]);
      const wasRun = ran;
      ran = tick();
      if (ran) continue;
      expect(moved(before)).toEqual([]);
      checked++;
      if (wasRun) afterEvaluated++;
    }
    expect(afterEvaluated).toBeGreaterThan(0);
    expect(checked).toBeGreaterThan(0);
    ch.dispose();
  }, 120000);
});

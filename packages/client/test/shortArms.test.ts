/**
 * Short arms on long guns (SHORT-ARMS; lane B's check, 2026-12-30), measured on the game's own bodies without a browser:
 * full body, the support hand of a bare Assault Rifle stops before the magazine and its shoulder makes up the rest; third
 * person, a fist closes on the Submachine Gun's front handle and not beside it.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLAYER, getWeapon } from '@tiletrigger/shared';
import { CharacterLibrary } from '../src/content/characters.ts';
import { ModelLibrary } from '../src/content/models.ts';
import { createViewCamera, poseCamera } from '../src/game/cameraPose.ts';
import { CharacterAnimator, backToReach, loadLimbPass, type MotionState } from '../src/game/characterAnimator.ts';
import { FirstPersonBodyRig, fitFirstPersonBody } from '../src/game/firstPersonBody.ts';
import { guardOf } from '../src/game/guardUnderside.ts';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
/** A gun's file without its pictures (they can't be read without a browser, and its shape doesn't need them). */
function shapeOnly(b: Uint8Array): Uint8Array {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n)));
  for (const m of j.materials ?? []) {
    for (const o of [m, m.pbrMetallicRoughness ?? {}]) for (const k of Object.keys(o)) if (k.endsWith('Texture')) delete o[k];
    delete m.extensions;
  }
  for (const k of ['textures', 'images', 'samplers']) delete j[k];
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (j[k]) j[k] = j[k].filter((x: string) => x === 'KHR_mesh_quantization');
  const text = JSON.stringify(j);
  const head = new TextEncoder().encode(text.padEnd(text.length + ((4 - (text.length % 4)) % 4)));
  const out = new Uint8Array(20 + head.length + b.length - 20 - n);
  out.set(b.subarray(0, 20));
  out.set(head, 20);
  out.set(b.subarray(20 + n), 20 + head.length);
  const w = new DataView(out.buffer);
  w.setUint32(8, out.length, true);
  w.setUint32(12, head.length, true);
  return out;
}
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = await orig<typeof import('@babylonjs/core/Loading/sceneLoader')>();
  const read = (src: string) => {
    const b = new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, '')));
    return /models\/(weapons|guns)\//.test(src) ? shapeOnly(b) : b;
  };
  return { ...real, LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) => real.LoadAssetContainerAsync(read(src), scene, opts) };
});

const FRAME = 0.016;
/** How much further out (m) the gun is held than its bare view. */
const AHEAD = 0.1;
const STILL: MotionState = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
let scene: Scene;
let now = 1_000_000;

beforeAll(async () => {
  vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
  vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  scene = new Scene(new NullEngine());
  scene.useConstantAnimationDeltaTime = true;
  await loadLimbPass();
});
afterAll(() => {
  const engine = scene.getEngine();
  scene.dispose();
  engine.dispose();
  vi.restoreAllMocks();
});

function run(anim: CharacterAnimator, frames: number, each: () => void = () => {}): void {
  for (let i = 0; i < frames; i++) {
    now += FRAME * 1000;
    each();
    anim.stepAt(now);
    anim.update(FRAME, STILL);
    scene.render();
  }
}

it('a point comes back along the barrel only as far as the arm needs, and no further than its nearest', () => {
  const from = new Vector3(0, 0, 0);
  const ahead = new Vector3(0, 0, 1);
  expect(backToReach(from, new Vector3(0.3, 0, 0.3), ahead, 0.5)).toBe(0);
  expect(backToReach(from, new Vector3(0.3, 0, 0.6), ahead, 0.5)).toBeCloseTo(0.2, 6);
  expect(backToReach(from, new Vector3(0.6, 0, 0.2), ahead, 0.5)).toBeCloseTo(0.2, 6);
});

describe('short arms', () => {
  it('full body, bare Assault Rifle: the support hand stays off the magazine', async () => {
    const look = 'core.axolotl'; // (13 cm back and more before, on the magazine)
    const def = getWeapon('core.rifle');
    const eye = createViewCamera('eye', scene);
    scene.activeCamera = eye;
    const holder = new TransformNode('holder', scene);
    const ch = await new CharacterLibrary(scene, { atlas: true }).create({ look }, 'short_arms');
    fitFirstPersonBody(ch, holder);
    const viewRoot = new TransformNode('view', scene);
    viewRoot.parent = eye;
    const [x, y, z] = def.view.viewOffset;
    // (AHEAD further out: a match's hip hold asks more of the arm than this bare view does.)
    viewRoot.position.set(x, y, z + AHEAD);
    const gun = await new ModelLibrary(scene).instantiate(def.view.model, 'gun');
    gun.parent = viewRoot;
    const anim = new CharacterAnimator(scene, ch);
    anim.gripExternal(gun, def.view.hold);
    const rig = new FirstPersonBodyRig(scene, ch, anim, holder);
    eye.position.set(0, PLAYER.eyeHeight, 0);
    poseCamera(eye, 0, 0);
    run(anim, 40, () => rig.eye.copyFrom(eye.position));
    const guard = guardOf(gun, def.view.hold, def.view.hold.grip[2] + 0.05)!;
    expect(guard.clear).toBeLessThan(guard.back); // a magazine stands behind the handguard
    expect(anim.supportHold!.slid).toBeGreaterThan(0.045);
    expect(anim.supportHold!.slid).toBeLessThan(guard.clear + 0.001);
    expect(anim.gripMiss!.l).toBeLessThan(0.02);
    rig.dispose();
    anim.dispose();
    holder.dispose();
    eye.dispose();
  });

  it("third person: the fist is on the Submachine Gun's handle", async () => {
    const look = 'core.axolotl'; // (6.4 cm beside it before)
    const { view } = getWeapon('core.smg');
    const eye = createViewCamera('eye', scene);
    eye.position.set(0, 1.5, -4);
    scene.activeCamera = eye;
    const ch = await new CharacterLibrary(scene, { atlas: true }).create({ look }, 'short_arms');
    const { min, max } = ch.root.getHierarchyBoundingVectors(true);
    ch.root.scaling.scaleInPlace((PLAYER.height * ch.root.scaling.y) / Math.max(0.5, max.y - min.y));
    const anim = new CharacterAnimator(scene, ch);
    anim.closeUp = true;
    anim.hold(await new ModelLibrary(scene).instantiate(view.model, 'gun'), view.hold);
    run(anim, 60);
    const { atL, atR } = anim.drawnGrip()!;
    expect(Math.hypot(...atL!) * 100).toBeLessThan(3.5);
    expect(Math.hypot(...atR!) * 100).toBeLessThan(5);
    anim.dispose();
    ch.dispose();
    eye.dispose();
  });
});

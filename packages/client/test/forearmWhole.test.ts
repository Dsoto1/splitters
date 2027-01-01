/**
 * The support arm in full-body first person, whole while it swings (FOREARM-GAP, 2026-12-27): a bare forearm whose skin
 * follows the hand far up its length opened lengthwise as you walked or sprinted with a rifle, the gun showing through
 * the slit. The four looks that did take more of the hand's turn into the forearm (`fixes.grip.forearmL`). Drawn here
 * without a browser: the gun and the forearms the rig draws, skin seen from its outer side only (as the game draws it).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Matrix } from '@babylonjs/core/Maths/math.vector';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { PLAYER, STANCES, getWeapon } from '@tiletrigger/shared';
import { CharacterLibrary } from '../src/content/characters.ts';
import { ModelLibrary } from '../src/content/models.ts';
import { createViewCamera, poseCamera } from '../src/game/cameraPose.ts';
import { CharacterAnimator, loadLimbPass, type MotionState } from '../src/game/characterAnimator.ts';
import { FirstPersonBodyRig, fitFirstPersonBody } from '../src/game/firstPersonBody.ts';
import { gunLens } from '../src/game/gunLens.ts';
import { DEFAULT_FOV } from '../src/game/view.ts';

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
const W = 960;
const H = 540;
const STILL: MotionState = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
let scene: Scene;
let now = 1_000_000;

beforeAll(() => {
  vi.spyOn(BaseTexture.prototype, 'getSize').mockReturnValue({ width: 256, height: 256 });
  vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  scene = new Scene(new NullEngine({ renderWidth: W, renderHeight: H, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 }));
  scene.useConstantAnimationDeltaTime = true;
});
afterAll(() => {
  const engine = scene.getEngine();
  scene.dispose();
  engine.dispose();
  vi.restoreAllMocks();
});

const GUN = 1;
const ARM = 2;
/** What the eye sees at each pixel, gun or arm: the nearest triangle. `hidden`: arms' triangles wound this way (±1) left out. */
function draw(guns: AbstractMesh[], arms: AbstractMesh[], seen: Matrix, hidden: number): { tag: Uint8Array; depth: Float32Array } {
  const tag = new Uint8Array(W * H);
  const depth = new Float32Array(W * H).fill(Infinity);
  for (const [meshes, what] of [[guns, GUN], [arms, ARM]] as const) {
    for (const mesh of meshes) {
      const at = mesh.getPositionData(!!mesh.skeleton, true)!;
      const tris = mesh.getIndices()!;
      const m = mesh.computeWorldMatrix(true).multiply(seen).m;
      const on = (v: number) => {
        const [x, y, z] = [at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!];
        const row = (i: number) => x * m[i]! + y * m[i + 4]! + z * m[i + 8]! + m[i + 12]!;
        const w = row(3);
        return { x: (row(0) / w / 2 + 0.5) * W, y: (0.5 - row(1) / w / 2) * H, w };
      };
      for (let t = 0; t < tris.length; t += 3) {
        const [a, b, c] = [on(tris[t]!), on(tris[t + 1]!), on(tris[t + 2]!)];
        const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        if (Math.min(a.w, b.w, c.w) < 0.02 || Math.abs(area) < 1e-9 || (what === ARM && Math.sign(area) === hidden)) continue;
        for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y <= Math.min(H - 1, Math.max(a.y, b.y, c.y)); y++) {
          for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x <= Math.min(W - 1, Math.max(a.x, b.x, c.x)); x++) {
            const [px, py] = [x + 0.5, y + 0.5];
            const u = ((b.x - px) * (c.y - py) - (b.y - py) * (c.x - px)) / area;
            const v = ((c.x - px) * (a.y - py) - (c.y - py) * (a.x - px)) / area;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const d = 1 / (u / a.w + v / b.w + (1 - u - v) / c.w);
            if (d < depth[y * W + x]!) [depth[y * W + x], tag[y * W + x]] = [d, what];
          }
        }
      }
    }
  }
  return { tag, depth };
}
/** The picture as the game draws it: the skin's inner side (the winding seldom nearest to the eye) not drawn. */
function picture(guns: AbstractMesh[], arms: AbstractMesh[], seen: Matrix): Uint8Array {
  const all = draw(guns, arms, seen, 0);
  const near = [1, -1].map((hidden) => {
    const p = draw(guns, arms, seen, hidden);
    return { p, n: p.depth.reduce((n, d, k) => n + (all.tag[k] === ARM && d === all.depth[k] ? 1 : 0), 0) };
  });
  return (near[0]!.n > near[1]!.n ? near[0]! : near[1]!).p.tag;
}
/** The largest patch of gun with skin all round it but for a third at most (pixels). */
function throughTheArm(tag: Uint8Array): number {
  const done = new Uint8Array(W * H);
  let most = 0;
  for (let s = 0; s < W * H; s++) {
    if (tag[s] !== GUN || done[s]) continue;
    const patch = [s];
    done[s] = 1;
    let [skin, edge] = [0, 0];
    for (const k of patch) {
      for (const j of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) {
        const next = j < 0 || j >= W * H ? 0 : tag[j];
        if (next !== GUN) {
          edge++;
          if (next === ARM) skin++;
        } else if (!done[j]) {
          done[j] = 1;
          patch.push(j);
        }
      }
    }
    if (patch.length < 4000 && skin > edge * 0.7) most = Math.max(most, patch.length);
  }
  return most;
}

it('keeps the support arm whole at rest, walking and sprinting with a rifle', async () => {
  await loadLimbPass(); // (It gives the forearm its share; the game has it a moment after the first body.)
  const bodies = new CharacterLibrary(scene, { atlas: true });
  const eye = createViewCamera('eye', scene);
  eye.fov = DEFAULT_FOV;
  eye.minZ = 0.02;
  scene.activeCamera = eye;
  const def = getWeapon('core.burst_rifle');
  const lens = gunLens(def, 0);
  const optic = new TransformNode('optic', scene);
  optic.parent = eye;
  optic.scaling.set(lens, lens, 1);
  const held = new TransformNode('held', scene);
  held.parent = optic;
  const gun = await new ModelLibrary(scene).instantiate(def.view.model, 'gun');
  gun.parent = held;
  const guns = gun.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
  const [x, y, z] = def.view.viewOffset;

  const slits: Record<string, number> = {};
  for (const look of ['core.dale', 'core.teddy', 'core.larry', 'core.pharaoh']) {
    const holder = new TransformNode('body', scene);
    const ch = await bodies.create({ look }, 'fp');
    fitFirstPersonBody(ch, holder);
    const anim = new CharacterAnimator(scene, ch);
    anim.gripExternal(gun, def.view.hold);
    const rig = new FirstPersonBodyRig(scene, ch, anim, holder);
    const arms = (rig as unknown as { forearms: AbstractMesh[] }).forearms;
    expect(arms.length, look).toBeGreaterThan(0);
    let swing = 0;
    for (const [how, speed, pace, pictures] of [['at rest', 0, 0, 1], ['walking', 5.2, 1, 3], ['sprinting', 7.8, 1.5, 3]] as const) {
      let most = 0;
      for (let i = 0; i < 40 + pictures * 5; i++) {
        now += FRAME * 1000;
        swing += FRAME * 9 * pace; // (The view's bob: view.ts.)
        held.position.set(x + (Math.sin(swing) * 0.012 * Math.min(1, pace)) / lens, (y + Math.abs(Math.cos(swing)) * 0.01 * Math.min(1, pace)) / lens, z);
        eye.position.set(0, PLAYER.eyeHeight, 0);
        poseCamera(eye, 0, 0);
        eye.computeWorldMatrix();
        rig.eye.copyFrom(eye.position);
        rig.pitch = 0;
        anim.stepAt(now);
        anim.update(FRAME, { ...STILL, speed });
        scene.render();
        if (i >= 40 && i % 5 === 4) most = Math.max(most, throughTheArm(picture(guns, arms, eye.getViewMatrix(true).multiply(eye.getProjectionMatrix(true)))));
      }
      if (most > 8) slits[`${look} ${how}`] = most;
    }
    rig.dispose();
    anim.dispose();
    holder.dispose();
  }
  expect(slits).toEqual({});
}, 120_000);

/** Whether a mesh has each of its triangles from behind as well. */
function linedThrough(m: AbstractMesh): boolean {
  const is = m.getIndices()!;
  const all = new Set<string>();
  for (let t = 0; t < is.length; t += 3) for (const k of [0, 1, 2]) all.add([0, 1, 2].map((j) => is[t + ((k + j) % 3)]).join());
  for (let t = 0; t < is.length; t += 3) if (!all.has([is[t], is[t + 2], is[t + 1]].join())) return false;
  return true;
}

/** Pixels where you look into the body and out of it again: its skin's inner side is there, and nothing drawn before or behind. */
function throughTheBody(body: AbstractMesh[], seen: Matrix): number {
  const all = draw([], body, seen, 0);
  const sides = [1, -1].map((hidden) => {
    const p = draw([], body, seen, hidden);
    return { near: p.depth.reduce((n, d, k) => n + (all.tag[k] && d === all.depth[k] ? 1 : 0), 0), open: p.tag.reduce((n, t, k) => n + (all.tag[k] && !t ? 1 : 0), 0) };
  });
  return (sides[0]!.near > sides[1]!.near ? sides[0]! : sides[1]!).open; // (Seen from outside, the drawn winding is the nearest one.)
}

/**
 * The body without its head has no holes (the owner, 2027-01-01: the ground showed through the left arm and beside the
 * chest). Thick shoulders and the head were cut off and left the sleeve and the collar open; the shoulder is drawn in
 * and the collar closed. Where a sleeve folds or a trouser leg is open you see its lining (Frida, Churchill, the
 * goblin warlord, the magma juggernaut and the owl sniper had holes there). All 246 looks with every gun were measured once: docs/verify/2027-01-01-full-body-whole.
 */
it('shows no ground through your arm, shoulder or collar, from level to straight down', async () => {
  await loadLimbPass();
  const bodies = new CharacterLibrary(scene, { atlas: true });
  const eye = createViewCamera('eye2', scene);
  eye.fov = DEFAULT_FOV;
  eye.minZ = 0.02;
  scene.activeCamera = eye;
  const def = getWeapon('core.rifle');
  const lens = gunLens(def, 0);
  const optic = new TransformNode('optic', scene);
  optic.parent = eye;
  optic.scaling.set(lens, lens, 1);
  const gun = await new ModelLibrary(scene).instantiate(def.view.model, 'gun');
  gun.parent = optic;
  const [x, y, z] = def.view.viewOffset;
  gun.position.set(x / lens, y / lens, z);
  const open: Record<string, number> = {};
  for (const look of ['core.greyfang', 'core.knight', 'core.dale', 'core.spacemarine', 'core.frida', 'core.churchill', 'core.goblinwarlord', 'core.magmajuggernaut', 'core.owlsniper']) {
    const holder = new TransformNode('body', scene);
    const ch = await bodies.create({ look }, 'fp');
    fitFirstPersonBody(ch, holder);
    const anim = new CharacterAnimator(scene, ch);
    anim.gripExternal(gun, def.view.hold);
    const rig = new FirstPersonBodyRig(scene, ch, anim, holder);
    const arms = (rig as unknown as { forearms: AbstractMesh[] }).forearms;
    const drawn = [...rig.drawnMeshes, ...arms];
    expect(rig.drawnMeshes.length, look).toBeGreaterThan(0);
    // The body is lined; the forearms drawn over the world are not (their open end at the elbow was a dark ring on the sleeve).
    expect([rig.drawnMeshes, arms].map((set) => set.every(linedThrough)), look).toEqual([true, false]);
    for (const pitch of [0, -1.1, -1.5]) {
      for (let i = 0; i < 20; i++) {
        now += FRAME * 1000;
        eye.position.set(0, PLAYER.eyeHeight, 0);
        poseCamera(eye, 0, pitch);
        eye.computeWorldMatrix();
        rig.eye.copyFrom(eye.position);
        rig.pitch = pitch;
        anim.stepAt(now);
        anim.update(FRAME, { ...STILL, pitch });
        scene.render();
      }
      const n = throughTheBody(drawn, eye.getViewMatrix(true).multiply(eye.getProjectionMatrix(true)));
      if (n > W * H * 0.0005) open[`${look} ${pitch}`] = n;
    }
    rig.dispose();
    anim.dispose();
    holder.dispose();
  }
  expect(open).toEqual({});
}, 120_000);

/** A glider lying down stays upright (stanceFor lets it go prone): its body goes down with your eye, or you looked out from inside its chest. */
it('keeps a gliding body under your eye when you lie down', async () => {
  await loadLimbPass();
  scene.activeCamera = createViewCamera('eye3', scene);
  const bodies = new CharacterLibrary(scene, { atlas: true });
  for (const look of ['core.rollerbot', 'core.snowman']) {
    const holder = new TransformNode('body', scene);
    const ch = await bodies.create({ look }, 'fp');
    expect(ch.locomotion).toBe('roll');
    fitFirstPersonBody(ch, holder);
    const anim = new CharacterAnimator(scene, ch);
    const rig = new FirstPersonBodyRig(scene, ch, anim, holder);
    for (let i = 0; i < 40; i++) {
      now += FRAME * 1000;
      rig.eye.set(0, STANCES[2].eye, 0);
      anim.stepAt(now);
      anim.update(FRAME, { ...STILL, stance: 2 });
      scene.render();
    }
    const neck = ch.joints.get('neck_01')!;
    neck.computeWorldMatrix(true);
    expect(neck.getAbsolutePosition().y, look).toBeLessThan(STANCES[2].eye - 0.1);
    rig.dispose();
    anim.dispose();
    holder.dispose();
  }
}, 60_000);

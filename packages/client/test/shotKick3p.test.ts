/**
 * CQ01-RECOIL R2 (owner approved 2026-12-21; lane B's study docs/core-feel/2026-12-21-cq01-recoil.md, causes B and C):
 * a third-person shot kicks the gun. On every `trigger('shoot')` the gun goes back along its barrel and its muzzle
 * rises, by the weapon's own recoil numbers (a pistol, a rifle and a shotgun differ), the upper spine and the right
 * collarbone follow, and a spring brings it all back within about 0.2 s. Shots in a burst add up to a cap. The kick is
 * applied after the gun is aimed and before the hands are solved onto it, so the hands stay on their grip points.
 * Cosmetic only: the aim frame, first person and the mechanical recoil are not touched. A rig of plain joints.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS, type ModelPoint, type WeaponHold } from '@tiletrigger/shared';
import { CharacterAnimator, palmWorld, type Arm } from '../src/game/characterAnimator.ts';
import type { CharacterInstance } from '../src/content/characters.ts';
import { loadWeaponTable } from '../src/weaponTableLoader.ts';

let now = 1000;
beforeAll(async () => {
  await loadWeaponTable();
});
afterEach(() => vi.restoreAllMocks());

/** A body of plain joints facing +z (right +x, up +y), arms forward. */
function body() {
  const scene = new Scene(new NullEngine());
  new FreeCamera('cam', new Vector3(0, 1.5, 3), scene);
  const joints = new Map<string, TransformNode>();
  const joint = (name: string, parent: TransformNode | null, at: [number, number, number]) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    n.position.set(...at);
    n.rotationQuaternion = Quaternion.Identity();
    joints.set(name, n);
    return n;
  };
  const root = joint('root', null, [0, 0, 0]);
  const s1 = joint('spine_01', root, [0, 1.0, 0]);
  const s2 = joint('spine_02', s1, [0, 0.15, 0]);
  const s3 = joint('spine_03', s2, [0, 0.15, 0]);
  joint('neck_01', s3, [0, 0.2, 0]);
  for (const side of ['r', 'l'] as const) {
    const s = side === 'r' ? 1 : -1;
    const clav = joint(`clavicle_${side}`, s3, [s * 0.03, 0.12, 0]);
    const upper = joint(`upperarm_${side}`, clav, [s * 0.15, 0, 0]);
    const lower = joint(`lowerarm_${side}`, upper, [-s * 0.05, -0.12, 0.22]);
    const hand = joint(`hand_${side}`, lower, [-s * 0.05, 0, 0.22]);
    const knuckles: Record<string, [number, number, number]> = { index: [-s * 0.03, 0, 0.09], middle: [-s * 0.01, 0, 0.095], ring: [s * 0.01, 0, 0.09], pinky: [s * 0.03, 0, 0.08] };
    for (const [f, k] of Object.entries(knuckles)) {
      let p = joint(`${f}_01_${side}`, hand, k);
      p = joint(`${f}_02_${side}`, p, [0, 0, 0.04]);
      joint(`${f}_03_${side}`, p, [0, 0, 0.025]);
    }
    let t = joint(`thumb_01_${side}`, hand, [-s * 0.025, -0.02, 0.03]);
    t = joint(`thumb_02_${side}`, t, [-s * 0.01, -0.012, 0.03]);
    joint(`thumb_03_${side}`, t, [0, 0, 0.025]);
  }
  const ch: CharacterInstance = { root, joints, clips: new Map(), meshes: [], body: 'male', hands: {}, dispose: () => scene.dispose() };
  // What a clip writes every evaluation: here the rest pose (`clips` false: nothing does, as on a joint no clip drives).
  const rest = new Map([...joints.values()].map((n) => [n, n.rotationQuaternion!.clone()]));
  return { anim: new CharacterAnimator(scene, ch), joints, root, scene, rest, clips: true };
}

type Rig = ReturnType<typeof body>;
const pose = (b: Rig) => {
  if (b.clips) for (const [n, q] of b.rest) n.rotationQuaternion!.copyFrom(q);
  (b.anim as unknown as { pose: () => void }).pose();
  for (const n of b.joints.values()) n.computeWorldMatrix(true);
};

/** A body holding `id`'s gun as the match gives it (its view hold), posed once to settle. */
function holding(id: string, clips = true) {
  const b = body();
  b.clips = clips;
  const def = CORE_WEAPONS[id]!;
  const gun = new TransformNode(`held_${id}`, b.scene);
  b.anim.hold(gun, def.view.hold as WeaponHold);
  for (let i = 0; i < 4; i++) pose(b);
  return { ...b, gun, hold: def.view.hold as WeaponHold };
}

const at = (b: Rig, n: string) => {
  const t = b.joints.get(n)!;
  t.computeWorldMatrix(true);
  return t.getAbsolutePosition().clone();
};

/** The gun's muzzle region (half a metre ahead of the grip), its grip point, both palms' distance to their points. */
function measure(r: ReturnType<typeof holding>) {
  r.gun.computeWorldMatrix(true);
  const m = r.gun.getWorldMatrix();
  const p = (q: readonly number[]) => Vector3.TransformCoordinates(new Vector3(q[0], q[1], q[2]), m);
  const g = r.hold.grip;
  const arms = (r.anim as unknown as { arms: { r: Arm; l: Arm } }).arms;
  const muzzle = p([g[0], g[1], g[2] + 0.5]);
  const grip = p(g);
  return {
    muzzle,
    grip,
    handR: Vector3.Distance(palmWorld(arms.r), grip),
    handL: r.hold.support ? Vector3.Distance(palmWorld(arms.l), p(r.hold.support as ModelPoint)) : 0,
    clav: at(r, 'upperarm_r'),
    chest: at(r, 'neck_01'),
  };
}

const clock = () => {
  vi.spyOn(performance, 'now').mockImplementation(() => now);
};
/** Pose at `ms` from now on (each pose a 60 fps frame), returning each frame's measure. */
function run(r: ReturnType<typeof holding>, ms: number, shots: number[] = []) {
  const out: ReturnType<typeof measure>[] = [];
  const start = now;
  const due = [...shots];
  for (let t = 0; t <= ms; t += 1000 / 60) {
    now = start + t;
    while (due.length && due[0]! <= t + 1e-6) {
      due.shift();
      r.anim.trigger('shoot');
    }
    pose(r);
    out.push(measure(r));
  }
  return out;
}

const back = (a: ReturnType<typeof measure>, b: ReturnType<typeof measure>) => b.grip.z - a.grip.z;
const rise = (a: ReturnType<typeof measure>, b: ReturnType<typeof measure>) => a.muzzle.y - a.grip.y - (b.muzzle.y - b.grip.y);

/** The single shot's peak backward kick (m, the grip point) and muzzle rise (m, muzzle over grip), and the frames. */
function single(id: string) {
  clock();
  const r = holding(id);
  const base = measure(r);
  const frames = run(r, 400, [0]);
  return { r, base, frames, back: Math.max(...frames.map((f) => back(f, base))), rise: Math.max(...frames.map((f) => rise(f, base))) };
}

describe('third-person shot kick (CQ01-RECOIL R2)', () => {
  it('a rifle shot moves the gun back and its muzzle up, then it recovers within about 0.2 s', () => {
    const { base, frames, back: b, rise: u } = single('core.rifle');
    expect(b).toBeGreaterThan(0.02);
    expect(b).toBeLessThan(0.08);
    expect(u).toBeGreaterThan(0.005);
    // It shows on the frame the shot reaches the body (as the flash does), peaks early (by 60 ms), is back to within
    // 3 mm by 250 ms and has nothing left at 400 ms.
    expect(back(frames[0]!, base)).toBeGreaterThan(b * 0.4);
    const peakAt = frames.findIndex((f) => back(f, base) === b);
    expect(peakAt * (1000 / 60)).toBeLessThanOrEqual(60);
    const late = frames.filter((_, i) => i * (1000 / 60) >= 250);
    for (const f of late) expect(Vector3.Distance(f.muzzle, base.muzzle)).toBeLessThan(0.003);
    expect(Vector3.Distance(frames[frames.length - 1]!.muzzle, base.muzzle)).toBeLessThan(0.0005);
  });

  it('the shoulder and the upper body follow the gun, a fraction of it', () => {
    const { base, frames, back: b } = single('core.rifle');
    const shoulder = Math.max(...frames.map((f) => f.clav.z - base.clav.z).map((z) => -z));
    expect(shoulder).toBeGreaterThan(0.003);
    expect(shoulder).toBeLessThan(b);
    const chest = Math.max(...frames.map((f) => base.chest.z - f.chest.z));
    expect(chest).toBeGreaterThan(0.001);
  });

  it('is sized by the weapon: a shotgun kicks harder than a rifle, a pistol differs from both', () => {
    const rifle = single('core.rifle');
    const shotgun = single('core.shotgun');
    const pistol = single('core.pistol');
    expect(shotgun.back).toBeGreaterThan(rifle.back * 1.3);
    expect(shotgun.rise).toBeGreaterThan(rifle.rise * 1.3);
    expect(Math.abs(pistol.back - rifle.back) + Math.abs(pistol.rise - rifle.rise)).toBeGreaterThan(0.004);
  });

  it('every shot kicks, not just the first (cause B)', () => {
    clock();
    const r = holding('core.rifle');
    const base = measure(r);
    const shots = [0, 400, 800, 1200, 1600];
    const frames = run(r, 2000, shots);
    for (const s of shots) {
      const win = frames.slice(Math.round(s / (1000 / 60)), Math.round(s / (1000 / 60)) + 8);
      expect(Math.max(...win.map((f) => back(f, base)))).toBeGreaterThan(0.02);
    }
  });

  it('a burst builds up to a cap, never runs away, and recovers', () => {
    const one = single('core.rifle');
    clock();
    const r = holding('core.rifle');
    const base = measure(r);
    // 30 rounds every 100 ms (the rifle), then the same at 33 ms (the fastest gun's cadence).
    const slow = run(r, 3300, Array.from({ length: 30 }, (_, i) => i * 100));
    const fast = run(r, 1300, Array.from({ length: 30 }, (_, i) => i * 33.4));
    const peaks = [slow, fast].map((frames) => Math.max(...frames.map((f) => back(f, base))));
    // Builds past a single shot (more for the faster gun), never past the cap (1.8 single shots).
    expect(peaks[0]).toBeGreaterThan(one.back * 1.08);
    expect(peaks[1]).toBeGreaterThan(one.back * 1.5);
    for (const peak of peaks) expect(peak).toBeLessThan(one.back * 1.85);
    // Sustained: during the burst the gun stays kicked between rounds.
    const mid = slow.slice(60, 170).map((f) => back(f, base));
    expect(Math.min(...mid)).toBeGreaterThan(one.back * 0.2);
    // Recovers after the last round.
    expect(Vector3.Distance(fast[fast.length - 1]!.muzzle, base.muzzle)).toBeLessThan(0.003);
  });

  it('keeps both hands on the gun through a burst', () => {
    clock();
    const r = holding('core.rifle');
    const base = measure(r);
    const frames = run(r, 1200, Array.from({ length: 10 }, (_, i) => i * 100));
    for (const f of frames) {
      expect(Math.abs(f.handR - base.handR)).toBeLessThan(0.01);
      expect(Math.abs(f.handL - base.handL)).toBeLessThan(0.01);
    }
  });

  it('a chest the stock is fitted out onto (in steps, as the skin measures it) still lets the gun kick back, smoothly', () => {
    clock();
    const plain = single('core.rifle');
    clock();
    const r = holding('core.rifle');
    // A chest standing in front of the shoulder: the stock is pushed out along the barrel onto it (TorsoSurface's
    // clearance, which goes in steps as the skin's vertices come into the stock's line; here centimetre steps).
    const wallZ = at(r, 'upperarm_r').z + 0.12;
    (r.anim as unknown as { torso: unknown }).torso = {
      clearance: (butt: Vector3, dir: Vector3, _radius: number, margin: number) => Math.max(0, Math.ceil((wallZ - butt.z) / dir.z / 0.01) * 0.01 + margin),
    };
    for (let i = 0; i < 4; i++) pose(r);
    const base = measure(r);
    const frames = run(r, 400, [0]);
    const backs = frames.map((f) => back(f, base));
    // As far back as without the chest (the stock keeps its fit against the body through the kick), never forward of
    // where it was, and no frame-to-frame jump bigger than the kick's own.
    expect(Math.max(...backs)).toBeGreaterThan(plain.back * 0.85);
    expect(Math.min(...backs)).toBeGreaterThan(-0.001);
    const steps = (bs: number[]) => Math.max(...bs.slice(1).map((b, i) => Math.abs(b - bs[i]!)));
    expect(steps(backs)).toBeLessThan(steps(plain.frames.map((f) => back(f, plain.base))) + 0.003);
  });

  it('a two-handed pistol keeps both hands on it too', () => {
    const { base, frames, back: b, rise: u } = single('core.pistol');
    expect(b).toBeGreaterThan(0.01);
    expect(u).toBeGreaterThan(0.002);
    for (const f of frames) {
      expect(Math.abs(f.handR - base.handR)).toBeLessThan(0.01);
      expect(Math.abs(f.handL - base.handL)).toBeLessThan(0.01);
    }
  });

  it('on joints no clip drives, nothing builds up: the body and the gun come back to where they were', () => {
    clock();
    const r = holding('core.rifle', false);
    const base = measure(r);
    const frames = run(r, 1500, Array.from({ length: 8 }, (_, i) => i * 100));
    const last = frames[frames.length - 1]!;
    expect(Math.max(...frames.map((f) => back(f, base)))).toBeGreaterThan(0.02);
    expect(Vector3.Distance(last.clav, base.clav)).toBeLessThan(0.0005);
    expect(Vector3.Distance(last.chest, base.chest)).toBeLessThan(0.0005);
    expect(Vector3.Distance(last.muzzle, base.muzzle)).toBeLessThan(0.0005);
  });

  it('leaves your own body seen from its eyes alone (the view kicks its gun there)', () => {
    clock();
    const r = holding('core.rifle');
    const base = measure(r);
    (r.anim as unknown as { fp: unknown }).fp = {};
    const frames = run(r, 300, [0, 100]);
    (r.anim as unknown as { fp: unknown }).fp = null;
    for (const f of frames) expect(Vector3.Distance(f.grip, base.grip)).toBeLessThan(0.0005);
  });
});

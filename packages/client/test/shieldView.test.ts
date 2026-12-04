/**
 * The shield beside a blade in first person (owner, 2026-12-04, with a shield and a sword or spear: the shield looked
 * backwards, the right hand's fingers were mangled on the sword, the swing passed over the shield). Here: the shield
 * faces out (its face to the front, its inside toward you, as third person holds it), its grip is held as an upright
 * bar, it tucks out of a swing's way so the blade passes in front of it, and the right hand closes as a fist round a
 * blade's handle. The pictures are the driver's (docs/ARSENAL.md, "The shield arm").
 */
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { describe, expect, it } from 'vitest';
import { SHIELD_ARM_TURN, SHIELD_FACE_YAW, getWeapon, type WeaponDefinition } from '@tiletrigger/shared';
import { SHIELD_RAISED_VIEW, SHIELD_TUCK, shieldBash, shieldHold, shieldPlace, shieldTuck } from '../src/game/shieldView.ts';
import { meleePlacement, placedPoint, swingSeconds } from '../src/game/meleeView.ts';
import { MELEE_DIAGONAL, meleeFist } from '../src/game/meleeFist.ts';

const SHIELDS = ['core.gladiator_shield', 'core.riot_shield', 'core.zulu_shield', 'core.space_shield'].map((id) => getWeapon(id));
/** The blades a shield is worn beside that swing on meleeView's curve, with their models' front ends (model m, measured). */
const BLADES: [WeaponDefinition, number][] = [
  [getWeapon('core.gladius'), 0.33],
  [getWeapon('core.scimitar'), 0.45],
  [getWeapon('core.spear'), 1.0],
];

/** The camera-space frame of a shield placed by shieldPlace, drawn in the mirror (x flipped), as view.ts draws it. */
function shieldFrame(p: ReturnType<typeof shieldPlace>) {
  const q = Quaternion.RotationYawPitchRoll(p.yaw, p.pitch, p.roll);
  const mirror = (v: Vector3) => new Vector3(-v.x, v.y, v.z);
  return {
    centre: new Vector3(-p.x, p.y, p.z),
    right: mirror(new Vector3(1, 0, 0).applyRotationQuaternion(q)),
    up: mirror(new Vector3(0, 1, 0).applyRotationQuaternion(q)),
    face: mirror(new Vector3(0, 0, 1).applyRotationQuaternion(q)),
  };
}

describe('the shield faces out (owner, 2026-12-04: it looked backwards)', () => {
  it('no half turn: the models face +z as built and as third person holds them', () => {
    expect(SHIELD_FACE_YAW).toBe(0);
  });

  it('at rest, raised and in a bash its face points away from you, its inside toward you', () => {
    for (const s of SHIELDS) {
      for (const [raise, bash] of [[0, undefined], [1, undefined], [0, shieldBash(0.35)]] as const) {
        const f = shieldFrame(shieldPlace(s.view.viewOffset, 1, raise, bash));
        // The face's way and the way from the eye to the shield agree: you see its inside.
        expect(Vector3.Dot(f.face, f.centre.normalizeToNew()), `${s.id} raise ${raise}`).toBeGreaterThan(0.2);
      }
    }
    // Raised it is square to the front.
    expect(SHIELD_RAISED_VIEW.yaw).toBe(SHIELD_FACE_YAW);
    // At rest, turned a little toward the middle (its inner rim edge-on, a strip of its inside showing at the edge).
    expect(Math.abs(SHIELD_ARM_TURN.yaw - SHIELD_FACE_YAW)).toBeGreaterThan(0.2);
    expect(Math.abs(SHIELD_ARM_TURN.yaw - SHIELD_FACE_YAW)).toBeLessThan(Math.PI / 4);
  });

  it("the Gladiator Shield's measured dome bulges toward +z: +z is its face", async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    const doc = await io.read(join(__dirname, '../public/models', getWeapon('core.gladiator_shield').view.model));
    const pts: number[][] = [];
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh();
      if (!mesh) continue;
      const m = node.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION')!;
        const e: number[] = [];
        for (let i = 0; i < pos.getCount(); i++) {
          pos.getElement(i, e);
          const [x, y, z] = e as [number, number, number];
          pts.push([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]);
        }
      }
    }
    const r = Math.max(...pts.map((p) => Math.abs(p[0]!)));
    // The rim (the outer fifth) sits back from the face, toward -z.
    const rim = pts.filter((p) => Math.hypot(p[0]!, p[1]!) > r * 0.8);
    const rimZ = rim.reduce((t, p) => t + p[2]!, 0) / rim.length;
    expect(rimZ).toBeLessThan(-0.01);
  });

  it('its grip is held as an upright bar (a fist round it, not a gun grip)', () => {
    const h = shieldHold(getWeapon('core.gladiator_shield').view.hold);
    expect(h.handle).toBe('y');
    expect(h.grip).toEqual(getWeapon('core.gladiator_shield').view.hold.grip);
  });
});

describe("the swing passes in front of the shield (owner, 2026-12-04: it passed over it)", () => {
  it('the shield tucks out of the way for the cut and comes back', () => {
    expect(shieldTuck(null)).toBe(0);
    expect(shieldTuck(0)).toBe(0);
    expect(shieldTuck(1)).toBe(0);
    expect(shieldTuck(0.3)).toBe(1);
    expect(shieldTuck(0.5)).toBe(1);
    expect(shieldTuck(0.1)).toBeGreaterThan(0);
    expect(shieldTuck(0.8)).toBeGreaterThan(0);
    expect(shieldTuck(0.95)).toBe(0);
    // Down and out to the side, turned more edge-on.
    const at = getWeapon('core.gladiator_shield').view.viewOffset;
    const rest = shieldPlace(at, 1);
    const tucked = shieldPlace(at, 1, 0, undefined, 1);
    expect(tucked.y).toBeLessThan(rest.y - 0.1);
    expect(tucked.x).toBeGreaterThan(rest.x);
    expect(tucked.yaw).toBeCloseTo(rest.yaw + SHIELD_TUCK.yaw, 6);
  });

  it('no point of a blade beside any shield is behind the shield, all through the swing', () => {
    const behind: string[] = [];
    // Without the tuck the cut went through the shield (the owner's report): checked as a control.
    let untucked = 0;
    for (const s of SHIELDS) {
      const [w, h] = s.guard!.size;
      for (const [blade, tipZ] of BLADES) {
        for (let u = 0; u <= 1.0001; u += 0.02) {
          const p = meleePlacement(blade, { tipZ, swing: u });
          for (const tuck of [shieldTuck(u), 0]) {
            const f = shieldFrame(shieldPlace(s.view.viewOffset, 1, 0, undefined, tuck));
            let hidden = false;
            // Along the blade from its handle to its tip.
            for (let k = 0; k <= 20; k++) {
              const pt = new Vector3(...placedPoint(p, [0, 0, blade.view.hold.grip[2] + ((tipZ - blade.view.hold.grip[2]) * k) / 20]));
              // Where the line from the eye through the point meets the shield's plane, and whether that is on the shield.
              const nd = Vector3.Dot(f.face, pt);
              if (Math.abs(nd) < 1e-6) continue;
              const t = Vector3.Dot(f.face, f.centre) / nd;
              const hit = pt.scale(t).subtract(f.centre);
              const on = (Vector3.Dot(hit, f.right) / (w / 2)) ** 2 + (Vector3.Dot(hit, f.up) / (h / 2)) ** 2 <= 1;
              // On it and beyond the point (t > 1): the point is in front; on it and nearer (t < 1): hidden behind.
              if (on && t > 0 && t < 1) hidden = true;
            }
            if (!hidden) continue;
            if (tuck === 0 && shieldTuck(u) > 0) untucked++;
            else behind.push(`${blade.id} beside ${s.id} at ${u.toFixed(2)}`);
          }
        }
      }
    }
    expect(behind).toEqual([]);
    expect(untucked).toBeGreaterThan(0);
  });

  it('the swing curve the tuck follows is the blade’s own (swingSeconds)', () => {
    for (const [blade] of BLADES) expect(swingSeconds(blade)).toBeGreaterThan(0.2);
  });
});

describe("the right hand's fist on a blade (owner, 2026-12-04: mangled fingers)", () => {
  const axes = { right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), ahead: new Vector3(0, 0, 1) };
  it('a blade: palm against the handle from its side, fingers across it and a little up it, the thumb over the front', () => {
    const f = meleeFist(axes, {});
    // The palm faces the handle (square to it), from the model's +y side.
    expect(Vector3.Dot(f.palm, axes.ahead)).toBeCloseTo(0, 6);
    expect(Vector3.Dot(f.palm, axes.up)).toBeCloseTo(-1, 6);
    // The fingers run across the handle toward its edge, MELEE_DIAGONAL up it: the knuckles line up down the grip.
    expect(Vector3.Dot(f.fingers, axes.right)).toBeCloseTo(Math.cos(MELEE_DIAGONAL), 6);
    expect(Vector3.Dot(f.fingers, axes.ahead)).toBeCloseTo(Math.sin(MELEE_DIAGONAL), 6);
    expect(MELEE_DIAGONAL).toBeLessThan(Math.PI / 4);
    expect(Vector3.Dot(f.fingers, f.palm)).toBeCloseTo(0, 6);
    // The thumb goes on past the handle from the palm, toward the fingertips' side, a little down: over the fingers.
    expect(Vector3.Dot(f.thumb, f.palm)).toBeGreaterThan(0.2);
    expect(Vector3.Dot(f.thumb, axes.right)).toBeGreaterThan(0.5);
    expect(Vector3.Dot(f.thumb, axes.ahead)).toBeLessThan(0);
  });

  it('a blade whose edge runs along its y (turned a quarter about its length) gets the same fist in the view', () => {
    // meleeView's edgeOnY: the model turned by -90° about its length, so its y stands where another blade's x does.
    const q = Quaternion.RotationAxis(new Vector3(0, 0, 1), -Math.PI / 2);
    const turned = { right: axes.right.applyRotationQuaternion(q), up: axes.up.applyRotationQuaternion(q), ahead: axes.ahead.applyRotationQuaternion(q) };
    const plain = meleeFist(axes, {});
    const edgeY = meleeFist(turned, { edge: 'y' });
    for (const k of ['fingers', 'palm', 'thumb'] as const) expect(Vector3.Dot(plain[k], edgeY[k]), k).toBeCloseTo(1, 6);
  });

  it("a shield's upright bar: palm in toward the middle, fingers toward the face", () => {
    const f = meleeFist(axes, { handle: 'y' });
    expect(Vector3.Dot(f.palm, axes.right)).toBeCloseTo(-1, 6);
    expect(Vector3.Dot(f.palm, axes.up)).toBeCloseTo(0, 6);
    expect(Vector3.Dot(f.fingers, axes.ahead)).toBeGreaterThan(0.7);
  });
});

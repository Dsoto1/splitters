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
import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { describe, expect, it } from 'vitest';
import { SHIELD_ARM_TURN, SHIELD_FACE_YAW, getWeapon, type WeaponDefinition } from '@tiletrigger/shared';
import { SHIELD_RAISED_VIEW, SHIELD_TUCK, shieldBash, shieldHold, shieldPlace, shieldTuck } from '../src/game/shieldView.ts';
import { meleePlacement, placedPoint, swingSeconds } from '../src/game/meleeView.ts';
import { MELEE_DIAGONAL, meleeFist } from '../src/game/meleeFist.ts';
import { FACE_FLIP_NODE, scaleWeaponModel } from '../src/game/weaponScale.ts';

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

/** Every vertex of a weapon's built model (model m, glTF space: +z its built front). */
async function modelPoints(id: string): Promise<number[][]> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(__dirname, '../public/models', getWeapon(id).view.model));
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
  return pts;
}

/** The Zulu Shield's stick as built: its middle (x) and the depth it stands at (z, its front-most and back-most) at the middle height. */
async function zuluStick() {
  const pts = await modelPoints('core.zulu_shield');
  const ys = pts.map((p) => p[1]!);
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const band = pts.filter((p) => Math.abs(p[1]! - midY) < 0.25);
  const column = band.filter((p) => Math.abs(p[0]!) < 0.025);
  const beside = band.filter((p) => Math.abs(p[0]!) > 0.06 && Math.abs(p[0]!) < 0.12);
  return {
    midY,
    front: Math.max(...column.map((p) => p[2]!)),
    hideFront: Math.max(...beside.map((p) => p[2]!)),
    hideBack: Math.min(...beside.map((p) => p[2]!)),
    bandBack: Math.min(...band.filter((p) => Math.abs(p[0]!) < 0.12).map((p) => p[2]!)),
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
    // At rest, face forward and a little out from the body, never turned in toward the middle (owner, 2026-12-04: the
    // Roman shield read as turned in): as a right-hand item under the mirror, +yaw turns the face out to the side.
    expect(SHIELD_ARM_TURN.yaw).toBeGreaterThanOrEqual(SHIELD_FACE_YAW);
    expect(SHIELD_ARM_TURN.yaw - SHIELD_FACE_YAW).toBeLessThan(0.25);
    for (const s of SHIELDS) {
      const f = shieldFrame(shieldPlace(s.view.viewOffset, 1));
      // Its face points forward (along the view) and not across toward the middle: in the drawn (mirrored) frame the
      // middle of the screen is +x from a shield on the left.
      expect(f.face.z, s.id).toBeGreaterThan(0.95);
      expect(f.face.x, s.id).toBeLessThanOrEqual(0.01);
    }
  });

  it("the Gladiator Shield's measured dome bulges toward +z: +z is its face", async () => {
    const pts = await modelPoints('core.gladiator_shield');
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

describe('the Zulu Shield turned round (owner, 2026-12-04: its stick side toward the holder, the plain hide out)', () => {
  it('only the Zulu is turned, as a setting in its weapon file', () => {
    for (const sh of SHIELDS) expect(!!sh.view.faceFlip, sh.id).toBe(sh.id === 'core.zulu_shield');
  });

  it('as built its stick stands out on +z, and the other side is plain hide', async () => {
    const k = await zuluStick();
    // The stick a good 1.5 cm proud of the hide on +z; on -z nothing across the middle stands out past the hide.
    expect(k.front - k.hideFront).toBeGreaterThan(0.015);
    expect(k.bandBack).toBeGreaterThan(k.hideBack - 0.006);
  });

  it("in first person its stick side faces the eye at rest, raised and in a bash (the turn puts the built +z at the node's -z)", async () => {
    const z = getWeapon('core.zulu_shield');
    for (const [raise, bash] of [[0, undefined], [1, undefined], [0, shieldBash(0.35)]] as const) {
      const f = shieldFrame(shieldPlace(z.view.viewOffset, 1, raise, bash));
      // The node's face points away from the eye; the built front (the stick) is its -face, toward the eye.
      const stickSide = f.face.scale(-1);
      expect(Vector3.Dot(stickSide, f.centre.normalizeToNew()), `raise ${raise}`).toBeLessThan(-0.2);
    }
  });

  it('first person draws no plain inside for it (its own stick side shows)', () => {
    const view = readFileSync(join(__dirname, '../src/game/view.ts'), 'utf8');
    expect(view).toMatch(/if \(!sdef\.view\.faceFlip\) addShieldInside\(node, this\.scene\);/);
  });
});

describe("the left fist round the Zulu's stick (owner, 2026-12-04)", () => {
  it('the hold grips the stick at the middle height, in the turned frame', async () => {
    const k = await zuluStick();
    const g = getWeapon('core.zulu_shield').view.hold.grip;
    // Turned half round about the upright: built (x, y, z) is drawn at (-x, y, -z).
    const built = [-g[0], g[1], -g[2]];
    expect(Math.abs(built[0]!)).toBeLessThan(0.015);
    expect(Math.abs(built[1]! - k.midY)).toBeLessThan(0.1);
    // Within the stick's depth: between the hide's face and the stick's front.
    expect(built[2]!).toBeGreaterThan(k.hideFront);
    expect(built[2]!).toBeLessThan(k.front);
    // First person holds it as an upright bar (a fist): palm toward the middle, fingers toward the face.
    expect(shieldHold(getWeapon('core.zulu_shield').view.hold).handle).toBe('y');
  });

  it('every view turns the model inside its node: a part on the stick lands where the hold grips, on the holder\'s side', () => {
    const engine = new NullEngine();
    try {
      const scene = new Scene(engine);
      const z = getWeapon('core.zulu_shield');
      for (const firstPerson of [true, false]) {
        const node = new TransformNode('shield', scene);
        const g = z.view.hold.grip;
        // A part of the built model at the stick (built (-gx, gy, -gz)).
        const part = new TransformNode('stick', scene);
        part.parent = node;
        part.position.set(-g[0], g[1], -g[2]);
        scaleWeaponModel(node, z, firstPerson);
        // Once only.
        scaleWeaponModel(node, z, firstPerson);
        expect(node.getChildren().length).toBe(1);
        expect(node.getChildren()[0]!.name.endsWith(FACE_FLIP_NODE)).toBe(true);
        const world = node.computeWorldMatrix(true);
        const at = part.getAbsolutePosition();
        const grip = Vector3.TransformCoordinates(new Vector3(g[0], g[1], g[2]), world);
        expect(Vector3.Distance(at, grip)).toBeLessThan(1e-6);
        // Behind the face (-z of the node, toward the holder).
        expect(at.z).toBeLessThan(0);
        node.dispose();
      }
      // A shield not turned keeps its parts where they are.
      const node = new TransformNode('glad', scene);
      const part = new TransformNode('p', scene);
      part.parent = node;
      part.position.set(0, 0, 0.05);
      scaleWeaponModel(node, getWeapon('core.gladiator_shield'), true);
      expect(part.parent).toBe(node);
    } finally {
      engine.dispose();
    }
  });
});

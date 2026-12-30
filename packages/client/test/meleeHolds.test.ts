/**
 * Melee weapons held like guns, and the wrong size (owner, 2026-11-30): one-handed blades and axes in a ready guard in
 * the right hand (blade up and angled, the arm bent at the side), the spear two-handed and low (the front hand forward on
 * the shaft, the point forward and a little up), in Character Select, third person and first person; real sizes.
 * The poses on real bodies are checked in pictures (docs/pictures/melee-holds-*.jpg).
 */
import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { describe, expect, it } from 'vitest';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_LOOKS, CORE_WEAPONS, type WeaponDefinition } from '@tiletrigger/shared';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { BLADE_GUARD_3P, BLADE_READY_3P, FREE_ARM_3P, HAFT_GUARD_3P, SHIELD_ARM_3P, haftGuard, SPEAR_GUARD_3P, SPEAR_GUARD_KEPT_3P, SPEAR_SHIELD_3P, SPEAR_SHIELD_FIST_3P, fist3p, guardPlace, type MeleeGuard } from '../src/game/shieldArm3p.ts';
import { gunAxes } from '../src/game/characterAnimator.ts';
import { haftFist, meleeFist } from '../src/game/meleeFist.ts';
import { firstPersonHold, isLongMelee } from '../src/game/meleeView.ts';

const root = new URL('../../../', import.meta.url);
const guns = JSON.parse(readFileSync(new URL('content/guns.json', root), 'utf8')) as { models: { out: string; length: number }[] };
const melee = (Object.values(CORE_WEAPONS) as WeaponDefinition[]).filter((d) => d.category === 'melee' && !d.offhand);

/** Each melee weapon's real length (m, its model's along the blade; held items then take the body's size). */
const SIZES: Record<string, [number, number]> = {
  'core.spear': [2.0, 2.2],
  'core.gladius': [0.62, 0.75],
  'core.scimitar': [0.85, 0.95],
  'core.katana': [0.95, 1.05],
  'core.knife': [0.25, 0.35],
  'core.battle_axe': [0.75, 1.0],
  'core.baseball_bat': [0.8, 0.9],
};

describe('melee weapons are their real size', () => {
  it('every melee weapon has a pinned length, and its model is built to it', () => {
    expect(melee.map((d) => d.id).sort()).toEqual(Object.keys(SIZES).sort());
    for (const d of melee) {
      const m = guns.models.find((g) => g.out === d.view.model);
      expect(m, d.id).toBeDefined();
      const [lo, hi] = SIZES[d.id]!;
      expect(m!.length, d.id).toBeGreaterThanOrEqual(lo);
      expect(m!.length, d.id).toBeLessThanOrEqual(hi);
    }
  });
});

/** A body facing +z, its right shoulder at the origin, an arm's reach of 0.6 m. */
const place = (g: MeleeGuard) => {
  const { hand, rot } = guardPlace(g, Vector3.Zero(), Quaternion.Identity(), 0.6);
  return { hand, along: new Vector3(0, 0, 1).applyRotationQuaternion(rot) };
};

describe('melee guards in third person and Character Select', () => {
  it('hold a one-handed blade up and angled in at the side, not along the aim like a gun', () => {
    for (const g of [BLADE_READY_3P, BLADE_GUARD_3P]) {
      const { hand, along } = place(g);
      // The hand below the shoulder by the side (the arm bent), a little forward and out.
      expect(hand.y).toBeLessThan(-0.3);
      expect(hand.z).toBeGreaterThan(0.1);
      expect(hand.z).toBeLessThan(0.4);
      expect(hand.x).toBeGreaterThanOrEqual(0);
      // The blade up (more than 40 degrees above level), in across the body or straight up, never out.
      expect(Math.asin(along.y)).toBeGreaterThan(0.7);
      expect(along.x).toBeLessThanOrEqual(1e-9);
      // Not pointed along the aim (a gun's hold): well off the forward line.
      expect(along.z).toBeLessThan(0.7);
    }
  });

  it('beside a shield, the sword stands up with the elbow bent, its edge to the front and the hand outside the handle (owner, 2026-12-04)', () => {
    const { hand, along } = place(BLADE_GUARD_3P);
    // The hand at the waist and forward: about a right angle at the elbow, not hanging (down at most 0.6 of the reach).
    expect(BLADE_GUARD_3P.down).toBeLessThanOrEqual(0.6);
    expect(hand.z).toBeGreaterThan(0.25);
    // More upright than before (0.85 rad): over 65 degrees above level, a little forward, not across the body.
    expect(Math.asin(along.y)).toBeGreaterThan(1.1);
    expect(along.z).toBeGreaterThan(0);
    expect(Math.abs(along.x)).toBeLessThan(0.05);
    // Its edge (the model's x, the blade's width) to the front and back, its flat to the sides; the hand's side of the
    // handle (meleeFist: the model's +y for an edge along x) outward, so the palm faces in, the wrist straight.
    const { rot } = guardPlace(BLADE_GUARD_3P, Vector3.Zero(), Quaternion.Identity(), 0.6, { y: false });
    const edge = new Vector3(1, 0, 0).applyRotationQuaternion(rot);
    const handSide = new Vector3(0, 1, 0).applyRotationQuaternion(rot);
    expect(Math.abs(edge.z)).toBeGreaterThan(0.9);
    expect(Math.abs(edge.x)).toBeLessThan(0.1);
    expect(handSide.x).toBeGreaterThan(0.9);
    // The blade's direction is the same turned or not (a turn about its length).
    expect(new Vector3(0, 0, 1).applyRotationQuaternion(rot).subtract(along).length()).toBeLessThan(1e-6);
    // The third-person hand closes as a fist round a one-handed handle (meleeFist), as in first person.
    // Which way the edge runs, measured in the blade's own frame however the hand has turned and scaled it.
    const scene = new Scene(new NullEngine());
    for (const [w, h, edgeY] of [[0.06, 0.008, false], [0.008, 0.2, true]] as const) {
      const hand = new TransformNode('hand', scene);
      hand.rotation.set(0.7, -1.2, 0.4);
      hand.position.set(1, 2, 3);
      const weapon = new TransformNode('w', scene);
      weapon.parent = hand;
      weapon.rotationQuaternion = Quaternion.RotationYawPitchRoll(0.3, 1.1, Math.PI / 2);
      weapon.scaling.set(1.2, 1.2, 1.2);
      const blade = CreateBox('blade', { width: w, height: h, depth: 0.7 }, scene);
      blade.parent = weapon;
      expect(SHIELD_ARM_3P.edgeY(weapon)).toBe(edgeY);
    }
    scene.getEngine().dispose();
    // (The fist comes from the holds' module, loaded on demand: kept out of the menu's first JS, docs/LOADING.md.)
    const holds = readFileSync(new URL('packages/client/src/game/shieldArm3p.ts', root), 'utf8');
    expect(holds).toMatch(/const f = fistOn\(m\);\n\s*turnHand\(/);
    expect(holds).toMatch(/const fistOn = \(w: Matrix\) => \(wristOn \? fist3p\(w, kind, edgeY\) : this\.fist\(w, edgeY\)\);/);
    expect(readFileSync(new URL('packages/client/src/game/characterAnimator.ts', root), 'utf8')).toMatch(/shieldArm3p\.melee\(/);
    const m = Matrix.Compose(Vector3.One(), rot, Vector3.Zero());
    for (const edgeY of [false, true]) {
      const f = SHIELD_ARM_3P.fist(m, edgeY);
      const want = meleeFist(gunAxes(m), edgeY ? { edge: 'y' } : {});
      for (const k of ['fingers', 'palm', 'thumb'] as const) expect(f[k].subtract(want[k]).length()).toBeLessThan(1e-9);
    }
  });

  it('hold the spear low, the point forward and a little up; beside a shield, upright in the right hand', () => {
    // (Two-handed; since 2026-12-24 raised and turned in a little more, so that the front arm reaches the shaft: hold D.)
    for (const g of [SPEAR_GUARD_3P, SPEAR_GUARD_KEPT_3P]) {
      const { hand, along } = place(g);
      expect(hand.y).toBeLessThan(-0.35);
      expect(along.z).toBeGreaterThan(0.8);
      expect(along.y).toBeGreaterThan(0.05);
      expect(along.y).toBeLessThan(0.35);
    }
    // (Owner, 2026-12-04: level at the hip beside a shield it floated across the shield, and from the front read as a
    // stub.) The hand at the right side, below the shoulder; the shaft nearly upright, the point up and a little forward,
    // not across the body toward the shield.
    {
      const { hand, along } = place(SPEAR_SHIELD_3P);
      expect(hand.y).toBeLessThan(-0.3);
      expect(hand.x).toBeGreaterThan(0.08);
      expect(Math.asin(along.y)).toBeGreaterThan(1.15);
      expect(along.z).toBeGreaterThan(0);
      expect(along.x).toBeGreaterThanOrEqual(-0.01);
    }
    // Two-handed: the front hand ahead of the rear one on the shaft (the hold's support point).
    const spear = CORE_WEAPONS['core.spear']!;
    expect(spear.view.hold.style).toBe('melee');
    expect(spear.view.hold.support![2]).toBeGreaterThan(spear.view.hold.grip[2] + 0.3);
    // The free left hand beside a blade hangs low.
    expect(FREE_ARM_3P.down).toBeGreaterThan(0.8);
  });

  it("close the fist round an axe's, a Scimitar's and an upright spear's handle with the fingers forward, the wrist in line (2026-12-14)", () => {
    // (Owner, 2026-12-14, "those wrists though...": these kept their turn in the guard but took first person's fist for
    // a blade turned a quarter, so the fingers pointed back at the elbow, the palm out, and the wrist folded double.)
    // The facing is +z ahead and +x right; a right hand's palm faces in (-x) and its fingers go round the front.
    const cases: [MeleeGuard, string, boolean][] = [
      [BLADE_READY_3P, 'blade', true],
      [BLADE_GUARD_3P, 'bladeShield', true],
      [SPEAR_SHIELD_FIST_3P, 'spearShield', false],
    ];
    for (const [g, kind, edgeY] of cases) {
      const { rot } = guardPlace(g, Vector3.Zero(), Quaternion.Identity(), 0.6);
      const f = fist3p(Matrix.FromQuaternionToRef(rot, new Matrix()), kind, edgeY);
      expect(f.fingers.z, kind).toBeGreaterThan(0.3);
      expect(f.palm.x, kind).toBeLessThan(-0.5);
    }
    // A sword (edge along x) is turned edge-forward by guardPlace and keeps first person's fist.
    const { rot } = guardPlace(BLADE_READY_3P, Vector3.Zero(), Quaternion.Identity(), 0.6, { y: false });
    const m = Matrix.FromQuaternionToRef(rot, new Matrix());
    const f = fist3p(m, 'blade', false);
    const want = meleeFist(gunAxes(m), {});
    expect(f.fingers.subtract(want.fingers).length()).toBeLessThan(1e-9);
    // The spear beside a shield held in that fist: the hand up and forward of the old hang (the forearm reaches
    // forward under the fist), the shaft as upright as before.
    const hang = place(SPEAR_SHIELD_3P);
    const fist = place(SPEAR_SHIELD_FIST_3P);
    expect(fist.hand.y).toBeGreaterThan(hang.hand.y + 0.05);
    expect(fist.hand.z).toBeGreaterThan(hang.hand.z + 0.05);
    expect(fist.along.subtract(hang.along).length()).toBeLessThan(1e-9);
  });

  it('carries the axe across the body in both hands, a fist each side of the haft, its head below the face (owner, 2026-12-30: melee only)', () => {
    const hold = CORE_WEAPONS['core.battle_axe']!.view.hold;
    const { hand, along } = place(HAFT_GUARD_3P);
    // The right hand below its shoulder, by the hip and forward; the haft up, forward and in across the body.
    expect(hand.y).toBeLessThan(-0.3);
    expect(hand.z).toBeGreaterThan(0.15);
    expect(along.y).toBeGreaterThan(0.6);
    expect(along.x).toBeLessThan(-0.3);
    // The head's top no higher than the chin (some 15 cm over the shoulder).
    expect(hand.y + along.y * (0.4 - hold.grip[2])).toBeLessThan(0.18);
    // Both palms in, on their own side of the haft, the fingers round its front.
    const m = Matrix.FromQuaternionToRef(guardPlace(HAFT_GUARD_3P, Vector3.Zero(), Quaternion.Identity(), 0.6).rot, new Matrix());
    const [r, l] = [haftFist(gunAxes(m), 'r'), haftFist(gunAxes(m), 'l')];
    expect(r.palm.x).toBeLessThan(-0.3);
    // (The left hand reaches across from its own side: its wrist left of the haft, not bent back behind it.)
    expect(l.fingers.x).toBeGreaterThan(0);
    expect(r.fingers.x).toBeLessThan(-0.3);
    for (const f of [r, l]) {
      // Across the haft, not along it as on a gun's.
      expect(Math.abs(Vector3.Dot(f.fingers, gunAxes(m).ahead))).toBeLessThan(0.6);
    }
  });

  it('swings the axe in both hands: back over the shoulder, down ahead, and back to its guard', () => {
    expect(haftGuard(null)).toEqual(HAFT_GUARD_3P);
    expect(haftGuard(0)).toEqual(HAFT_GUARD_3P);
    const back = place(haftGuard(0.28));
    const hit = place(haftGuard(0.52));
    expect(back.along.z).toBeLessThan(-0.2);
    expect(back.along.y).toBeGreaterThan(0.7);
    expect(hit.along.z).toBeGreaterThan(0.8);
    expect(hit.hand.z).toBeGreaterThan(back.hand.z + 0.1);
    for (const k of ['ahead', 'down', 'out', 'tip', 'inward'] as const) expect(haftGuard(1)[k]).toBeCloseTo(HAFT_GUARD_3P[k], 9);
  });

  it('every melee weapon is held as melee, never in the gun aim pose; only the spear and the axe take both hands', () => {
    for (const d of melee) {
      expect(d.view.hold.style, d.id).toBe('melee');
      expect(!!d.view.hold.support, d.id).toBe(d.id === 'core.spear' || !!d.view.hold.haft);
    }
  });

  it('Character Select holds a thematic melee weapon in its guard (the holds loaded with it), not the gun aim pose', () => {
    // Looks whose Character Select weapon (their thematic loadout's last) is a melee weapon.
    const shown = CORE_LOOKS.map((l) => thematicLoadout(l.id)).filter((o): o is readonly string[] => !!o?.length).map((o) => CORE_WEAPONS[o[o.length - 1]!]!);
    const meleeShown = shown.filter((d) => d.kind === 'melee' && !d.offhand);
    expect(meleeShown.length).toBeGreaterThan(5);
    for (const d of meleeShown) expect(d.view.hold.style).toBe('melee');
    // The menu loads the holds for a melee hero before it takes the weapon (else the animator keeps the clip's aim).
    const src = readFileSync(new URL('packages/client/src/frontend/menuScene.ts', root), 'utf8');
    expect(src).toMatch(/w\.kind === 'melee'[^\n]*import\('\.\.\/game\/shieldArm3p\.ts'\)[^\n]*useShieldArm3p/);
  });
});

describe('melee in first person', () => {
  it('holds blades one-handed, the spear and the axe two-handed', () => {
    for (const d of melee.filter((x) => isLongMelee(x))) {
      const tipZ = d.view.hold.grip[2] + (d.id === 'core.spear' ? 1.4 : 0.6);
      const fp = firstPersonHold(d, tipZ);
      const two = d.id === 'core.spear' || !!d.view.hold.haft;
      expect(!!fp.support, d.id).toBe(two);
    }
  });
});

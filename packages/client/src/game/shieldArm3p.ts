import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SHIELD_HOLD_3P, gripHand, gunAxes, knuckleLine, palmOnGrip, palmWorld, solveArm, turnHand, type Arm, type ShieldArm3p, type SkeletonSpace } from './characterAnimator.ts';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { haftFist, meleeFist } from './meleeFist.ts';
// (Character Select takes the weapons' draw-time scale from here, with the holds: docs/LOADING.md.)
export { scaleWeaponModel } from './weaponScale.ts';
import { armReach } from './torsoSurface.ts';
import { freshWorld } from './freshWorld.ts';

let wristOn = true;
/** The 2026-12-14 wrist fix (the fist's turn, the elbow under the fist, the spear's raised hold) on or off: the grip sheet's before and after (`__grips.meleeWrist(false)`). */
export function setMeleeWrist(on: boolean): void {
  wristOn = on;
}

/**
 * Where the elbow goes for the hand's wrist to stay straight as it holds the weapon: back from the wrist along the line
 * the forearm takes with the hand at its rest on it. The arm's solve bends toward it, so the forearm follows the fist
 * (a spear stood up beside a shield, a blade low at the side) rather than leaving the wrist to fold. Null with the
 * wrist fix off, or a hand not on its forearm.
 */
function straightWristPole(arm: Arm, palmTarget: Vector3): Vector3 | null {
  const q = arm.hand.rotationQuaternion;
  if (!wristOn || !q || !arm.handRest || arm.hand.parent !== arm.lower || arm.hand.position.lengthSquared() < 1e-10) return null;
  const world = freshWorld(arm.hand);
  const wrist = arm.hand.getAbsolutePosition();
  const toPalm = palmWorld(arm).subtract(wrist);
  // The forearm's line in the hand's frame at rest, turned with the hand as it now is.
  const local = arm.hand.position.applyRotationQuaternion(Quaternion.Inverse(arm.handRest));
  const line = Vector3.TransformNormal(local, world);
  if (line.lengthSquared() < 1e-12) return null;
  freshWorld(arm.lower);
  const forearm = Vector3.Distance(arm.lower.getAbsolutePosition(), wrist);
  return palmTarget.subtract(toPalm).subtract(line.normalize().scale(forearm));
}

// The shield arm's and the melee holds' third-person parts (characterAnimator ShieldArm3p): the match's view installs
// them, and Character Select loads them when its hero holds a melee weapon or wears a shield, so they stay out of the
// menu's first load (docs/LOADING.md, "The budget").

/** The shield held raised in front, third person (the second trigger: shared sim/shieldShape.ts SHIELD_PLACE.raised is its hit shape). */
export const SHIELD_RAISED_3P = { ahead: 0.72, down: 0.12, out: -0.32, turn: -0.05 } as const;

/**
 * Where a melee weapon's grip goes from the right shoulder, in the arm's reaches (ahead, down, out to the right), and
 * the weapon's turn there (rad): `tip` up from level, `inward` across the body, `roll` about its own length.
 */
export interface MeleeGuard {
  ahead: number;
  down: number;
  out: number;
  tip: number;
  inward: number;
  roll?: number;
}

/**
 * A one-handed blade or axe beside a shield, third person (owner's lead, 2026-11-30: not held at face height like an
 * aimed gun; owner, 2026-12-04, Decimus Stonejaw: "his elbow isn't bent enough and the wrist is awkward", the blade
 * "more upright"): the right hand at the waist and forward, the elbow bent near square, the blade standing up and a
 * little forward, not across the body; its edge to the front (guardPlace's `edge`).
 */
export const BLADE_GUARD_3P: MeleeGuard = { ahead: 0.46, down: 0.58, out: 0.16, tip: 1.25, inward: 0 };
/**
 * A one-handed blade or axe on its own (owner, 2026-11-30, "Melee weapons held like guns"): a ready guard in the right
 * hand, the arm bent at the side, the hand at the waist a little forward, the blade up and angled in across the body
 * (never both hands on it, never pointed along the aim like a pistol); its edge to the front and the hand a fist round
 * the handle (2026-12-04). (Not stood up as beside a shield: an axe's head then sat by the face.)
 */
export const BLADE_READY_3P: MeleeGuard = { ahead: 0.4, down: 0.62, out: 0.12, tip: 1.0, inward: 0.35 };
/**
 * An axe swung in both hands (WeaponHold.haft; owner, 2026-12-30, melee only: until then it hung in the right hand, the
 * left palm open beside it): carried across the body at the ready, the right hand by the right hip, the left ahead of it
 * on the haft, the head up before the left shoulder, below the face.
 */
export const HAFT_GUARD_3P: MeleeGuard = { ahead: 0.42, down: 0.66, out: -0.12, tip: 0.85, inward: 0.8 };
/** Its swing in both hands (`at`: how far through, 0..1): the head drawn back over the right shoulder, chopped down ahead, and back. */
const HAFT_SWING_3P: readonly (MeleeGuard & { at: number })[] = [
  { ...HAFT_GUARD_3P, at: 0 },
  { at: 0.28, ahead: 0.34, down: 0.12, out: 0.05, tip: 2.0, inward: 0.3 },
  { at: 0.52, ahead: 0.7, down: 0.64, out: -0.14, tip: -0.12, inward: 0.22 },
  { ...HAFT_GUARD_3P, at: 1 },
];
/** The guard of an axe `u` (0..1) through its swing; null: at rest. */
export function haftGuard(u: number | null | undefined): MeleeGuard {
  const i = u == null ? 0 : HAFT_SWING_3P.findIndex((k) => u <= k.at);
  if (i <= 0) return HAFT_GUARD_3P;
  const [a, b] = [HAFT_SWING_3P[i - 1]!, HAFT_SWING_3P[i]!];
  const t = (u! - a.at) / (b.at - a.at);
  const s = t * t * (3 - 2 * t);
  const mix = (k: 'ahead' | 'down' | 'out' | 'tip' | 'inward') => a[k] + (b[k] - a[k]) * s;
  return { ahead: mix('ahead'), down: mix('down'), out: mix('out'), tip: mix('tip'), inward: mix('inward') };
}
/**
 * A spear held two-handed and low (owner, 2026-11-30: a spear guard, not shouldered like a rifle): the rear (right) hand
 * by the hip, the shaft forward across the body and up, the point ahead. The front (left) hand takes the shaft as it
 * takes a long gun's handguard: from the hold's `support`, its shoulder brought forward, then slid back as far as the arm
 * needs (slideBack). Hold D (owner, 2026-12-24; docs/design/characters/cq01-spear-hold/): before it that hand reached for
 * one fixed point with a straight arm and stood 11 cm off the shaft on the usual body, 29 at worst.
 */
export const SPEAR_GUARD_3P: MeleeGuard = { ahead: 0.28, down: 0.68, out: 0.05, tip: 0.35, inward: 0.45 };
/** The spear's guard before hold D, its front hand reaching for the hold's `support` and staying there (SPEAR_KEPT). */
export const SPEAR_GUARD_KEPT_3P: MeleeGuard = { ahead: 0.3, down: 0.72, out: 0.05, tip: 0.2, inward: 0.32 };
/**
 * The looks that keep it (owner, 2026-12-24): with hold D the gap between their front hand and the shaft is wider by
 * half a centimetre or more at rest, walking, running or crouched. Measured on all 231, an outfit by itself (T-350's
 * five are nearer with D, he is not): test/spearHold.test.ts with SPEAR_HOLD=all; run it for a new body or a change to
 * the hold. A body without a look (an NPC's mannequin) keeps it too: crouched, D sets its hand a centimetre further off.
 * (A creature has a hold of its own: creatureAnimator.ts.)
 */
export const SPEAR_KEPT: ReadonlySet<string> = new Set([
  'core.snowman', // Chilly Flakes
  'core.abyssalhunter', // Dredge Marrow
  'core.crewquartermaster', // Mags Petrov
  'core.turkeypilgrim', // Gobbles Plymouth
  'core.t350',
  'core.frida',
  'core.radishman', // Rad Rootley
  'core.crewphase', // Flicker
  'core.crewchronomage', // Lyra Vantis
  'core.witch', // Hazel Hexley
  'core.shiba',
  'core.larry',
  'core.crewcyborg', // Nova Kade
  'core.khan',
  'core.bonejack', // two of Dog Tag Doyle's outfits: Matey Doyle
  'core.zombiesoldier1', // and Vietnam Doyle
  'core.galloway', // (MapMaker's own)
]);
/**
 * A spear beside a shield: in the right hand alone at the side, the shaft standing nearly upright and a little forward,
 * the point above the head and the butt by the shin (owner, 2026-12-04: held level at the hip it read as a huge spear
 * floating across the shield, and seen from the front as a short dark stub in the hand).
 */
export const SPEAR_SHIELD_3P: MeleeGuard = { ahead: 0.24, down: 0.64, out: 0.2, tip: 1.3, inward: 0 };
/**
 * The same spear held in a fist (2026-12-14): the hand up and forward, the elbow bent and the forearm reaching forward
 * under the fist, as one holds a staff upright at the side. Held at the arm's full hang the fist had to fold its wrist
 * a quarter turn to close round an upright shaft.
 */
export const SPEAR_SHIELD_FIST_3P: MeleeGuard = { ahead: 0.42, down: 0.42, out: 0.2, tip: 1.3, inward: 0 };
/**
 * The free left arm beside a one-handed blade with no shield: the hand relaxed by the left thigh, a little forward
 * (from the left shoulder, in the arm's reach: ahead, down, out to the left).
 */
export const FREE_ARM_3P = { ahead: 0.16, down: 0.9, out: 0.14 } as const;

/**
 * The hand's place (world) for `g` from `shoulder`, and the weapon's turn there, about the body's `facing`. A blade
 * (`edge` given: its edge along the model's y, else its x) is turned about its length so its edge faces the front and
 * the back, its flat to the sides (owner, 2026-12-04: the gladius was held "sideways", its flat to the front), with
 * the hand's side of the handle (meleeFist: +y for an edge along x, -x for one along y) outward, so the right hand's
 * palm faces in and its thumb is up the handle: the wrist straight under a blade standing up.
 */
export function guardPlace(g: MeleeGuard, shoulder: Vector3, facing: Quaternion, reach: number, edge?: { y: boolean }): { hand: Vector3; rot: Quaternion } {
  const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
  const up = new Vector3(0, 1, 0).applyRotationQuaternion(facing);
  const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
  const hand = shoulder.add(ahead.scale(g.ahead * reach)).add(up.scale(-g.down * reach)).add(right.scale(g.out * reach));
  let rot = facing.multiply(Quaternion.RotationAxis(Vector3.Up(), -g.inward)).multiply(Quaternion.RotationAxis(Vector3.Right(), -g.tip));
  if (g.roll) rot = rot.multiply(Quaternion.RotationAxis(Vector3.Forward(), g.roll));
  if (edge) rot = edgeForward(rot, ahead, right, edge.y);
  return { hand, rot };
}

/** How far (model m) before the shaft's nearest point the front hand's slide comes to rest (slideBack). */
const SLIDE_SOFT = 0.05;

/**
 * How far (model m) a hand that would hold a shaft at `at` slides back along it (`along`, unit, toward the point) for an
 * arm held at `reach` from `shoulder` (world m; `scale`: the body's): as far as the arm needs, never past the shaft's
 * nearest point to the shoulder (behind it the hand only gets further off), and no more than `most`.
 * Close to that point centimetres of shaft bring the hand a millimetre nearer, so solved to the letter a breath of sway
 * threw it 3 cm along the shaft at a step and 8 cm on crouching: the slide ends softly, SLIDE_SOFT before the point,
 * and the arm gives the 2 mm it is then short from the bend it keeps.
 */
export function slideBack(shoulder: Vector3, at: Vector3, along: Vector3, reach: number, most: number, scale: number): number {
  const to = at.subtract(shoulder);
  const nearest = Vector3.Dot(to, along);
  // (Half the length of shaft inside the arm's reach, squared; none for an arm too short for the shaft.)
  const within = Math.max(0, reach * reach - (to.lengthSquared() - nearest * nearest));
  return Math.max(0, Math.min(most, (nearest - Math.sqrt(within + (SLIDE_SOFT * scale) ** 2)) / scale));
}

/** `rot` turned about the weapon's length by a quarter turn or more, so its edge faces `ahead` and the hand's side `right`. */
function edgeForward(rot: Quaternion, ahead: Vector3, right: Vector3, edgeY: boolean): Quaternion {
  let best = rot;
  let score = -Infinity;
  for (let k = 0; k < 4; k++) {
    const q = rot.multiply(Quaternion.RotationAxis(Vector3.Forward(), (k * Math.PI) / 2));
    const edgeAxis = (edgeY ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).applyRotationQuaternion(q);
    const handSide = (edgeY ? new Vector3(-1, 0, 0) : new Vector3(0, 1, 0)).applyRotationQuaternion(q);
    const s = Math.abs(Vector3.Dot(edgeAxis, ahead)) + Vector3.Dot(handSide, right);
    if (s > score) [best, score] = [q, s];
  }
  return best;
}

/**
 * The right hand's fist on a melee weapon in its third-person guard. A sword (its edge along the model's x) is turned
 * edge-forward by guardPlace, its hand's side (+y) outward, as first person turns it: meleeFist as it is. An axe, the
 * Scimitar (edge along y) and a spear keep their turn, so the hand's side of the handle is the weapon's -x, and its
 * front -y: the fist's fingers toward the front and its palm in. (Until 2026-12-14 they took first person's fist for a
 * blade turned a quarter, half a turn off here: the fingers back toward the elbow and the palm out, the wrist folded
 * double; owner, 2026-12-14: "those wrists though...", Kato Emberline's axe, Shaka Mpande's spear.)
 */
export function fist3p(weapon: Matrix, kind: string, edgeY: boolean): { fingers: Vector3; palm: Vector3; thumb: Vector3 } {
  const a = gunAxes(weapon);
  if (kind === 'haft') return haftFist(a, 'r');
  if ((kind === 'blade' || kind === 'bladeShield') && !edgeY) return meleeFist(a, {});
  return meleeFist({ up: a.up.scale(-1), ahead: a.ahead, right: a.right.scale(-1) }, { edge: 'y' });
}

/** Which way each held blade's edge runs (SHIELD_ARM_3P.edgeY), measured once per model. */
const edgeYOf = new WeakMap<TransformNode, boolean>();

export const SHIELD_ARM_3P: ShieldArm3p = {
  raised(r) {
    const lo = SHIELD_HOLD_3P;
    const hi = SHIELD_RAISED_3P;
    return { ahead: lo.ahead + (hi.ahead - lo.ahead) * r, down: lo.down + (hi.down - lo.down) * r, out: lo.out + (hi.out - lo.out) * r, turn: lo.turn + (hi.turn - lo.turn) * r };
  },
  melee(space, r, l, rAt, lAt, grip, facing, scale, ik, shield, weapon, look, swing) {
    // A one-handed blade or axe in the right hand at the side, blade up; a spear (a hold with a `support`) two-handed
    // and low, the left hand forward on the shaft. Beside a shield the shield arm is the left: the blade lower, the
    // spear one-handed.
    const haft = !!grip.haft && !shield;
    const spear = !!grip.support && !grip.haft;
    const kind = spear ? (shield ? 'spearShield' : !look || SPEAR_KEPT.has(look) ? 'spearKept' : 'spear') : shield ? 'bladeShield' : haft ? 'haft' : 'blade';
    let edgeY = false;
    if (weapon) {
      edgeY = edgeYOf.get(weapon) ?? this.edgeY(weapon);
      edgeYOf.set(weapon, edgeY);
    }
    // The hand turned onto the weapon's grip first (as on a gun's, from where the guard puts the weapon), then the arm
    // solved to it: the fist round the handle, not the clip's gun hand beside it. A blade's edge faces the front
    // (guardPlace), its edge along the model's y or x as measured when taken (edgeY).
    const fistOn = (w: Matrix) => (wristOn ? fist3p(w, kind, edgeY) : this.fist(w, edgeY));
    if (ik > 0) {
      const at = this.guard(space, r, rAt, grip.grip, facing, scale, 0, kind, edgeY, swing);
      const m = Matrix.FromQuaternionToRef(at.rot, new Matrix());
      gripHand(space, r, m, 'grip', ik);
      // A one-handed blade or axe in a fist round its handle, as in first person (meleeFist; owner, 2026-12-04: the
      // gun hand's turn bent the wrist under a blade standing up): palm in, thumb up the handle, the wrist straight.
      // So is a spear beside a shield, stood up in the right hand alone (a two-handed spear keeps the gun hand's turn,
      // its fingers along the shaft held low across the body).
      if (!spear || (shield && wristOn)) {
        const f = fistOn(m);
        turnHand(space, r, f.fingers, f.palm, ik);
      }
    }
    const gripped = this.guard(space, r, rAt, grip.grip, facing, scale, ik, kind, edgeY, swing);
    // The handle in the middle of the hand as solved (as a pistol's grip: the arm may stop short of the guard's place).
    if (ik > 0) gripped.pos = palmWorld(r).add(knuckleLine(r)).subtract(new Vector3(grip.grip[0], grip.grip[1], grip.grip[2]).scale(scale).applyRotationQuaternion(gripped.rot));
    if (!spear && !shield && !haft) this.rest(space, l, lAt, facing, scale, ik);
    return { gripped, support: (spear || haft) && !shield, slides: kind === 'spear' || haft, ...(spear && (!shield || !wristOn) ? {} : { thumb: fistOn(Matrix.FromQuaternionToRef(gripped.rot, new Matrix())).thumb }) };
  },
  slideBack,
  edgeY(weapon) {
    // Its meshes' corners in the weapon's own frame (at its own scale), however the hand has turned it: third person
    // turns a blade's edge to the front (guardPlace), and an edge along y (an axe's head, the Scimitar) keeps its turn.
    const into = weapon.computeWorldMatrix(true).clone().invert().multiply(Matrix.Scaling(weapon.scaling.x, weapon.scaling.y, weapon.scaling.z));
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = min.scale(-1);
    for (const m of weapon.getChildMeshes()) {
      const to = m.computeWorldMatrix(true).multiply(into);
      for (const v of m.getBoundingInfo().boundingBox.vectors) {
        const p = Vector3.TransformCoordinates(v, to);
        min.minimizeInPlace(p);
        max.maximizeInPlace(p);
      }
    }
    return max.y - min.y > max.x - min.x;
  },
  fist(weapon, edgeY) {
    // (Here, loaded with the holds, not in the menu's first JS: docs/LOADING.md.)
    return meleeFist(gunAxes(weapon), edgeY ? { edge: 'y' } : {});
  },
  guard(space, arm, shoulder, grip, facing, scale, ik, kind, edgeY = false, swing) {
    // The right arm bent at the side, the weapon held from there. Swings let go of the hold (the ik) and play their clip.
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    // (A sword: its edge along the model's x, the blade's width. A model whose edge runs along its y is an axe's head
    // or a blade stood on its edge (the Scimitar): turned edge-forward, an axe's head stood in front of the face, so
    // those keep their turn.)
    const blade = (kind === 'blade' || kind === 'bladeShield') && !edgeY;
    const g = kind === 'haft' ? haftGuard(swing) : kind === 'spear' ? SPEAR_GUARD_3P : kind === 'spearKept' ? SPEAR_GUARD_KEPT_3P : kind === 'spearShield' ? (wristOn ? SPEAR_SHIELD_FIST_3P : SPEAR_SHIELD_3P) : kind === 'bladeShield' ? BLADE_GUARD_3P : BLADE_READY_3P;
    const { hand, rot } = guardPlace(g, shoulder, facing, reach, blade ? { y: edgeY } : undefined);
    if (ik > 0) {
      const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
      const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
      const palm = palmOnGrip(arm, hand, scale);
      const side = shoulder.add(right.scale(0.35 * scale)).add(new Vector3(0, -0.45 * scale, 0)).add(ahead.scale(-0.25 * scale));
      const straight = straightWristPole(arm, palm);
      // (Kept to the side pole when the straight wrist's elbow lies on the shoulder's line to the hand: no plane to bend in.)
      const reachLine = palm.subtract(shoulder).normalize();
      const off = straight?.subtract(shoulder);
      const pole = straight && off && off.subtract(reachLine.scale(Vector3.Dot(off, reachLine))).length() > 0.03 * scale ? straight : side;
      solveArm(space, arm, palm, pole, ik);
    }
    return { rot, pos: hand.subtract(new Vector3(grip[0], grip[1], grip[2]).scale(scale).applyRotationQuaternion(rot)) };
  },
  rest(space: SkeletonSpace, arm: Arm, shoulder, facing, scale, ik) {
    // The free left hand down by the thigh, the elbow a little bent and back.
    if (ik <= 0) return;
    const reach = armReach(arm.upper, arm.lower, arm.hand, arm.palm);
    const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(facing);
    const right = new Vector3(1, 0, 0).applyRotationQuaternion(facing);
    const f = FREE_ARM_3P;
    const hand = shoulder.add(ahead.scale(f.ahead * reach)).add(new Vector3(0, -f.down * reach, 0)).add(right.scale(-f.out * reach));
    const pole = shoulder.add(right.scale(-0.2 * scale)).add(new Vector3(0, -0.3 * scale, 0)).add(ahead.scale(-0.4 * scale));
    solveArm(space, arm, hand, pole, ik);
  },
};

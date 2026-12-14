/**
 * A two-handed pistol or revolver in third person and on Character Select (characterAnimator `holdPistol3p`,
 * docs/CHARACTERS.md "A pistol in third person"): owner, 2026-12-08, Patton's Heavy Revolver and the pirate's pistol
 * on Character Select, both hands clasped under the gun, the grip not in the right palm, the gun above and ahead of
 * the hands. Third person kept the clips' hold: the shooting hand turned with its fingers straight ahead along the
 * barrel and the gun set on its palm. It is now held as first person holds it (gripPlaced): the knuckle line down the
 * raked grip, the palm on the grip's right side, the fingers round its far side, the index along the frame, the
 * support hand on the left round the shooting hand. A rig of plain joints (the rig's own hands: no measured frame).
 */
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS, type ModelPoint, type WeaponHold } from '@tiletrigger/shared';
import { CharacterAnimator, HELD_GUN_3P, SkeletonSpace, palmAnchor, palmWorld, setPistolTune, type Arm } from '../src/game/characterAnimator.ts';
import type { CharacterInstance } from '../src/content/characters.ts';
import { armReach } from '../src/game/torsoSurface.ts';

/** A body of plain joints facing +z (right +x, up +y), its arms forward in the clips' aim: hands ahead, fingers straight ahead. */
function body(fingers = 1) {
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
  const spine = joint('spine_03', root, [0, 1.4, 0]);
  for (const side of ['r', 'l'] as const) {
    const s = side === 'r' ? 1 : -1;
    const clav = joint(`clavicle_${side}`, spine, [s * 0.03, 0.05, 0]);
    const upper = joint(`upperarm_${side}`, clav, [s * 0.15, 0, 0]);
    const lower = joint(`lowerarm_${side}`, upper, [-s * 0.05, -0.08, 0.26]);
    const hand = joint(`hand_${side}`, lower, [-s * 0.05, 0, 0.24]);
    // A flat hand under the gun (the old hold as the owner saw it): fingers straight ahead, the palm down.
    const knuckles: Record<string, [number, number, number]> = { index: [-s * 0.03, 0, 0.09], middle: [-s * 0.01, 0, 0.095], ring: [s * 0.01, 0, 0.09], pinky: [s * 0.03, 0, 0.08] };
    for (const [f, k] of Object.entries(knuckles)) {
      let p = joint(`${f}_01_${side}`, hand, k);
      p = joint(`${f}_02_${side}`, p, [0, 0, 0.04 * fingers]);
      joint(`${f}_03_${side}`, p, [0, 0, 0.025 * fingers]);
    }
    let t = joint(`thumb_01_${side}`, hand, [-s * 0.025, -0.02, 0.03]);
    t = joint(`thumb_02_${side}`, t, [-s * 0.01, -0.012, 0.03]);
    joint(`thumb_03_${side}`, t, [0, 0, 0.025]);
  }
  const ch: CharacterInstance = { root, joints, clips: new Map(), meshes: [], body: 'male', hands: {}, dispose: () => scene.dispose() };
  return { anim: new CharacterAnimator(scene, ch), joints, root };
}

const at = (j: Map<string, TransformNode>, n: string) => {
  const t = j.get(n)!;
  t.computeWorldMatrix(true);
  return t.getAbsolutePosition().clone();
};

// The Heavy Revolver's hold (content/weapons/revolver.json): a long grip raked 26 degrees.
const REVOLVER: WeaponHold = { style: 'pistol', grip: [0, -0.042, -0.133], support: [-0.02, -0.052, -0.123], rake: 26 };

function hold(grip: WeaponHold, k = 1, fingers = 1, setup?: (anim: CharacterAnimator) => void) {
  const b = body(fingers);
  setup?.(b.anim);
  const arms = (b.anim as unknown as { arms: { r: Arm; l: Arm } }).arms;
  const space = new SkeletonSpace(b.root);
  // The gun level along the aim, its palm point where the clips' shooting palm is (placeWeapon); drawn `k` times its
  // model's size (third person's HELD_GUN_3P), its points with it.
  const anchor = palmAnchor(grip);
  const gripped = { rot: Quaternion.Identity(), pos: palmWorld(arms.r).subtract(new Vector3(...anchor).scale(k)) };
  (b.anim as unknown as { holdPistol3p: (...a: unknown[]) => void }).holdPistol3p(space, arms, grip, gripped, anchor, grip.support as ModelPoint, k, 1, 1);
  for (const n of b.joints.values()) n.computeWorldMatrix(true);
  const point = (p: readonly number[]) => gripped.pos.add(new Vector3(p[0], p[1], p[2]).scale(k));
  return { j: b.joints, arms, g: point(grip.grip), s: point(grip.support!), point };
}

describe('third-person pistol without trigger points: held as first person holds it', () => {
  const { j, arms, g, s } = hold(REVOLVER);
  const ahead = new Vector3(0, 0, 1);

  it('runs the shooting hand\'s knuckle line down the raked grip (not along the barrel)', () => {
    const line = at(j, 'pinky_01_r').subtract(at(j, 'index_01_r')).normalize();
    const a = (26 * Math.PI) / 180;
    const raked = new Vector3(0, -Math.cos(a), -Math.sin(a));
    expect(Vector3.Dot(line, raked)).toBeGreaterThan(0.85);
  });

  it('seats the grip in the shooting palm: the palm on the grip\'s right side, beside it', () => {
    const palm = palmWorld(arms.r).subtract(g);
    expect(palm.x).toBeGreaterThan(0.005);
    expect(palm.x).toBeLessThan(0.06);
    expect(Math.abs(palm.y)).toBeLessThan(0.04);
    expect(Math.abs(palm.z)).toBeLessThan(0.05);
  });

  it('closes the fingers round the grip to its far side, not straight out ahead under the gun', () => {
    const base = at(j, 'middle_01_r');
    const tip = at(j, 'middle_03_r');
    expect(tip.x).toBeLessThan(g.x);
    expect(Vector3.Dot(at(j, 'middle_02_r').subtract(base).normalize(), ahead)).toBeLessThan(0.7);
  });

  it('lays the index along the frame as a trigger finger', () => {
    const dir = at(j, 'index_03_r').subtract(at(j, 'index_01_r')).normalize();
    expect(Vector3.Dot(dir, ahead)).toBeGreaterThan(0.8);
  });

  it('puts the support hand on the grip\'s left, round the shooting hand', () => {
    const palm = palmWorld(arms.l);
    expect(palm.x).toBeLessThan(g.x);
    expect(Vector3.Distance(palm, s)).toBeLessThan(0.06);
  });
});

/**
 * Every pistol-style gun with its trigger, front strap and backstrap points (content/weapons, read off each model's
 * side view, 2026-12-09): the owner's check of 2026-12-09 (none of the 14 had a finger near its trigger; the guard a
 * hand ahead of the fingers, which hung under the grip). The rig's hand here is a person's (a 9 cm palm, 6.5 cm fingers).
 */
const POINTED = Object.values(CORE_WEAPONS).filter((w) => w.view.hold.style === 'pistol' && w.view.hold.support && w.view.hold.trigger);

describe('third-person pistol: the hand on each gun\'s trigger, strap and backstrap', () => {
  it('has the points for all 15 two-handed pistol-style guns', () => {
    expect(POINTED.map((w) => w.id.replace('core.', '')).sort()).toEqual(
      ['builder', 'covert_pistol', 'dragon_pistol', 'duty_pistol', 'flare_gun', 'flintlock_pistol', 'freeze_ray', 'gilded_pistol', 'hand_cannon', 'heart_taser', 'hornet', 'laser_blaster', 'pistol', 'pulse_pistol', 'revolver'],
    );
  });

  for (const [w, k] of [...POINTED.map((w) => [w, 1] as const), ...POINTED.filter((w) => ['core.pistol', 'core.revolver', 'core.flintlock_pistol'].includes(w.id)).map((w) => [w, HELD_GUN_3P] as const)]) {
    const h = w.view.hold;
    describe(`${w.id}${k === 1 ? '' : ` drawn ${k} times its size`}`, () => {
      const { j, point } = hold(h, k);
      const trigger = point(h.trigger!);
      // The index finger's last segment, carried on to its tip (the rig's last joint is the distal one).
      const i2 = at(j, 'index_02_r');
      const i3 = at(j, 'index_03_r');
      const tip = i3.add(i3.subtract(i2).normalize().scale(0.02));
      const nearest = (p: Vector3, a: Vector3, b: Vector3) => {
        const ab = b.subtract(a);
        const t = Math.max(0, Math.min(1, Vector3.Dot(p.subtract(a), ab) / ab.lengthSquared()));
        return Vector3.Distance(p, a.add(ab.scale(t)));
      };
      // The owner's target is the pad within ~1.5 cm. On skinned hands the browser measures it (__grips.trigger(),
      // docs/CHARACTERS.md); on this rig of plain joints the knuckle sits on the strap's line, nearer the trigger than
      // a person's (its middle joint lands on the trigger, the pad past it), so the pad is held to 3.5 cm here: it was
      // 7 to 12 cm ahead or below before (the hand at the butt). Bringing it to 1.5 cm is open: docs/QUEUE.md.
      it('brings the index finger\'s pad to the trigger (the pad within 3.5 cm, the finger within 1.5 cm)', () => {
        expect(nearest(trigger, i3, tip)).toBeLessThan(0.035);
        expect(Math.min(nearest(trigger, at(j, 'index_01_r'), i2), nearest(trigger, i2, i3), nearest(trigger, i3, tip))).toBeLessThan(0.015);
      });
      // (3 cm at the model's size; a gun drawn bigger spreads its points with it, the hand keeps its size.)
      it('sets the web of the hand on the backstrap under the hammer or slide (within 3 cm, at the model\'s size)', () => {
        const web = Vector3.Lerp(at(j, 'thumb_01_r'), at(j, 'index_01_r'), 0.5);
        expect(Vector3.Distance(web, point(h.web!))).toBeLessThan(0.03 * k);
      });
      it('lays the shooting thumb toward the frame\'s left side over the trigger (not up along the slide)', () => {
        const t3 = at(j, 'thumb_03_r');
        expect(t3.x).toBeLessThan(point(h.strap!).x);
        expect(t3.y).toBeLessThan(point(h.web!).y + 0.03);
      });
      // Owner, 2026-12-09 (Patton's and Dale's pictures): the support fingers stood straight out ahead under the trigger
      // guard, past the frame. They now wrap round the front of the shooting fingers to the grip's right (wrapSupport).
      it('wraps the support fingers round the front of the shooting hand to the grip\'s right, under the trigger guard', () => {
        const strap = point(h.strap!);
        for (const f of ['index', 'middle', 'ring', 'pinky']) {
          const s2 = at(j, `${f}_02_l`);
          const s3 = at(j, `${f}_03_l`);
          const tipL = s3.add(s3.subtract(s2).scale(0.6));
          // Round to the grip's right (past the strap by 2 cm), no more than 5.5 cm ahead of it, every joint below it.
          expect(tipL.x - strap.x).toBeGreaterThan(0.02);
          expect(tipL.z - strap.z).toBeLessThan(0.055);
          for (const p of [s2, s3, tipL]) expect(p.y).toBeLessThan(strap.y);
        }
      });
      it('wraps the middle finger round the front strap below the trigger guard', () => {
        // (Its knuckle no higher than the trigger: the guard's bar is below that, the strap point just under it.)
        expect(at(j, 'middle_01_r').y).toBeLessThan(trigger.y + 0.001);
        expect(at(j, 'middle_01_r').y).toBeLessThan(at(j, 'index_01_r').y);
        expect(at(j, 'middle_03_r').x).toBeLessThan(point(h.strap!).x);
      });
    });
  }
});

// Owner, 2026-12-09 (Patton's pictures, again): shown close, the support palm is pushed out off the shooting fingertips
// (palmOnTips, measured on the skin), and a short-fingered hand's fingers ended round the front of the grip, short of
// its right. The hand turns its knuckles back round by what its fingers fall short; a long hand doesn't turn.
describe('third-person pistol shown close: a short-fingered support hand turned round to reach the grip\'s right', () => {
  const PISTOL_GUN = Object.values(CORE_WEAPONS).find((w) => w.id === 'core.pistol')!.view.hold;
  const pushed = (fingers: number, turn: number) => {
    const was = setPistolTune({}).strapTurn;
    setPistolTune({ strapTurn: turn });
    try {
      const r = hold(PISTOL_GUN, HELD_GUN_3P, fingers, (anim) => {
        anim.closeUp = true;
        (anim as unknown as { palmOnTips: () => number }).palmOnTips = () => -0.02;
      });
      const strap = r.point(PISTOL_GUN.strap!);
      const tips = ['middle', 'ring'].map((f) => {
        const s2 = at(r.j, `${f}_02_l`);
        const s3 = at(r.j, `${f}_03_l`);
        return s3.add(s3.subtract(s2).scale(0.6)).x - strap.x;
      });
      return { tips, knuckle: at(r.j, 'middle_01_l').x - strap.x };
    } finally {
      setPistolTune({ strapTurn: was });
    }
  };
  it('turns a short hand\'s knuckles round the front, its fingertips further to the grip\'s right', () => {
    const before = pushed(0.6, 0);
    const after = pushed(0.6, 1);
    expect(after.knuckle - before.knuckle).toBeGreaterThan(0.005);
    after.tips.forEach((t, i) => expect(t).toBeGreaterThan(before.tips[i]! + 0.003));
  });
  it('leaves a long hand as it was', () => {
    const before = pushed(1.4, 0);
    const after = pushed(1.4, 1);
    expect(Math.abs(after.knuckle - before.knuckle)).toBeLessThan(0.001);
  });
});

// Owner, 2026-12-09: "some characters hold their arms raised up unnaturally" (Ziggy, Patton, Cai): the clips' aim put
// the hands 5-13 cm over the shoulders, the arms near straight. The shooting palm now goes a tenth of the arm's reach
// under the shoulder, and no further from it than nine tenths of the reach (handsLowered).
describe('third-person pistol: the hands under the shoulders, the arms not locked straight', () => {
  const b = body();
  const arms = (b.anim as unknown as { arms: { r: Arm; l: Arm } }).arms;
  const lowered = (p: Vector3, aim = Quaternion.Identity()) => (b.anim as unknown as { handsLowered: (a: Arm, p: Vector3, q: Quaternion) => Vector3 }).handsLowered(arms.r, p, aim);
  const shoulder = at(b.joints, 'upperarm_r');
  const reach = armReach(arms.r.upper, arms.r.lower, arms.r.hand, arms.r.palm);
  it('lowers a palm held above the shoulder to under it, keeping it ahead', () => {
    const p = lowered(shoulder.add(new Vector3(0, 0.08, 0.4)));
    expect(p.y - shoulder.y).toBeLessThan(-0.08 * reach);
    expect(p.z - shoulder.z).toBeGreaterThan(0.3);
  });
  it('brings a palm at full stretch back along the aim to bend the elbow', () => {
    const p = lowered(shoulder.add(new Vector3(0, -0.1 * reach, reach)));
    expect(Vector3.Distance(p, shoulder)).toBeLessThan(0.92 * reach);
    expect(p.x).toBeCloseTo(shoulder.x, 5);
  });
  it('leaves a palm already low and bent where it is', () => {
    const q = shoulder.add(new Vector3(0, -0.2, 0.25));
    expect(Vector3.Distance(lowered(q), q)).toBeLessThan(1e-6);
  });
});

describe('a held gun in third person', () => {
  it('is drawn HELD_GUN_3P times its model if a pistol (a long gun or a melee weapon at its own size), once', () => {
    const b = body();
    const gun = new TransformNode('gun', b.root.getScene());
    b.anim.hold(gun, REVOLVER);
    expect(HELD_GUN_3P).toBeGreaterThanOrEqual(1.1);
    expect(HELD_GUN_3P).toBeLessThanOrEqual(1.15);
    expect(gun.scaling.x).toBeCloseTo(HELD_GUN_3P, 6);
    b.anim.hold(null);
    const again = new TransformNode('gun2', b.root.getScene());
    again.metadata = { heldScale: HELD_GUN_3P };
    b.anim.hold(again, REVOLVER);
    expect(again.scaling.x).toBeCloseTo(1, 6);
    const blade = new TransformNode('blade', b.root.getScene());
    b.anim.hold(blade, { style: 'melee', grip: [0, 0, 0] } as WeaponHold);
    expect(blade.scaling.x).toBeCloseTo(1, 6);
    // (A long gun's handguard must stay in reach: drawn bigger it went past shorter arms, CI 2026-12-09.)
    const rifle = new TransformNode('rifle', b.root.getScene());
    b.anim.hold(rifle, { style: 'long', grip: [0, -0.05, 0], support: [0, -0.03, 0.3] } as WeaponHold);
    expect(rifle.scaling.x).toBeCloseTo(1, 6);
  });
});
